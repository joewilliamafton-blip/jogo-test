// Itens soltos no mundo: corpos físicos de verdade que rolam, flutuam ou afundam e podem ser recolhidos.
import { Mesh } from 'three';
import { RAPIER, hullOf, GROUP, FREEZE } from '../physics/physics-world.js';
import { cast, uncast } from '../render/shadows.js';
import { itemGeo } from './item-models.js';
import { light } from '../utils/simplify.js';
import { ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { list, rnd, TAU } from '../utils/math.js';

const hulls = {};
export class Drops {
  constructor(g) {
    this.g = g;
    this.list = new Set();
    this.max = [50, 80, 110][g.quality];
  }
  // x: dados extras da pilha (durabilidade, água, peso)
  spawn(id, n, x, y, z, vel, extra = {}) {
    const it = ITEMS[id], geo = itemGeo(it.model), g = this.g;
    const m = new Mesh(geo, g.itemMat);
    cast(m, true, false);
    g.scene.add(m);
    const pts = (hulls[it.model] ??= hullOf(geo.attributes.position.array, 22)), den = it.den ?? 1;
    geo.boundingSphere || geo.computeBoundingSphere();
    const R = geo.boundingSphere.radius, c = geo.boundingSphere.center;
    const desc = (RAPIER.ColliderDesc.convexHull(pts) || RAPIER.ColliderDesc.ball(R * 0.6)).setFriction(0.85).setRestitution(0.18).setMass(Math.max(0.12, it.w));
    const a = rnd(TAU) / 2;
    const b = g.phys.addBody({
      mesh: m, desc: [desc], pos: [x, y, z], rot: [Math.sin(a) * 0.3, Math.sin(a) * 0.9, 0, Math.cos(a)].map((v, i, q) => v / Math.hypot(...q)),
      vel: vel || [rnd(-1, 1), rnd(0.6, 1.8), rnd(-1, 1)], ang: [rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)], kind: 'drop', group: GROUP.DYN, damp: 0.15, adamp: 0.9, ccd: R < 0.12, impact: it.w > 0.3 ? 14 : 0,
      float: { pts: [[c.x, c.y, c.z]], r: Math.max(0.05, R * 0.5), reach: R + 0.4, dens: den },
      info: { mat: it.snd || (den > 1.6 ? 'pedra' : 'madeira') },
    });
    const d = { id, n, body: b, mesh: m, geo, extra, age: 0 };
    b.drop = d;
    this.list.add(d);
    if (this.list.size > this.max) this.trim();
    return d;
  }
  // Solta um item à frente do jogador
  toss(id, n, extra) {
    const p = this.g.player, e = p.ctrl.view, y = p.ctrl.viewYaw, dx = Math.sin(y), dz = Math.cos(y);
    const it = ITEMS[id];
    // Pilhas grandes viram no máximo três volumes
    const parts = Math.min(3, Math.ceil(n / Math.max(4, it.max / 4)));
    for (let i = 0, left = n; i < parts; i++) {
      const k = i === parts - 1 ? left : Math.ceil(n / parts);
      left -= k;
      if (k > 0) this.spawn(id, k, e.x + dx * 0.55 + rnd(-0.1, 0.1), e.y + 1.05 + i * 0.12, e.z + dz * 0.55 + rnd(-0.1, 0.1), [dx * 2 + p.ctrl.vel.x, 1.2, dz * 2 + p.ctrl.vel.z], extra);
    }
  }
  scatter(list, x, y, z, r = 0.4, up = 1.6) {
    for (const [id, n] of list) for (let i = 0; i < n; i++) {
      const a = rnd(TAU), q = rnd(0.2, 1) * r;
      this.spawn(id, 1, x + Math.cos(a) * q, y + rnd(0, 0.3), z + Math.sin(a) * q, [Math.cos(a) * rnd(0.6, 1.8), rnd(0.5, 1) * up, Math.sin(a) * rnd(0.6, 1.8)]);
    }
  }
  remove(d) {
    this.list.delete(d);
    this.g.phys.removeBody(d.body);
    uncast(d.mesh);
    this.g.scene.remove(d.mesh);
  }
  trim() {
    const p = this.g.player.ctrl.pos, far = [...this.list].sort((a, b) => dist(b, p) - dist(a, p));
    for (const d of far.slice(0, this.list.size - this.max)) if (!ITEMS[d.id].key) this.remove(d);
  }
  take(d) {
    const left = this.g.inv.add(d.id, d.n, d.extra);
    if (left === d.n) {
      bus.emit('toast', { t: this.g.inv.s.every(Boolean) ? 'Mochila cheia.' : 'Muito peso. Solte algo antes.', k: 'warn' });
      return false;
    }
    const m = d.mesh;
    this.g.grab.add(d.id, m.position.x, m.position.y, m.position.z, m.quaternion);
    if (left) d.n = left;
    else this.remove(d);
    return true;
  }
  provide(p, add) {
    for (const d of this.list) {
      const q = d.mesh.position, dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (dd > 6 || Math.abs(q.y - p.y - 0.7) > 1.7) continue;
      const it = ITEMS[d.id];
      add({ x: q.x, y: q.y + 0.08, z: q.z, r: 2.1, text: `Pegar ${it.name}${d.n > 1 ? ' ×' + d.n : ''}`, item: d.id, pr: 0.25, clip: q.y - p.y > 0.7 ? 'reach' : 'pick', seq: 1, fn: () => this.list.has(d) && this.take(d) });
    }
  }
  update(dt) {
    const p = this.g.player.ctrl.pos;
    for (const d of [...this.list]) {
      d.age += dt;
      if (d.body.gone) {
        // Caiu para fora do mundo físico: volta ao chão naquele ponto, ou aos pés do jogador se for peça única
        const q = d.mesh.position, it = ITEMS[d.id], w = this.g.world, land = Math.abs(q.x) < 900 && Math.abs(q.z) < 900, at = it.key || !land ? p : { x: q.x, y: Math.max(w.heightAt(q.x, q.z), this.g.phys.waterAt(q.x, q.z)), z: q.z };
        this.remove(d);
        this.spawn(d.id, d.n, at.x, at.y + 0.5, at.z, [0, 0, 0], d.extra);
        continue;
      }
      const q = d.mesh.position, dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      d.body.freeze(dd > FREEZE * FREEZE);
      d.mesh.visible = dd < 45 * 45;
      // A sete metros o detalhe fino já não aparece
      d.mesh.geometry = dd > 49 ? light(d.geo) : d.geo;
      if (d.age > 900 && dd > 900 && !ITEMS[d.id].key) this.remove(d);
    }
  }
  save() {
    const r = [];
    for (const d of this.list) if (r.length < 60) r.push([d.id, d.n, ...d.mesh.position.toArray().map((v) => +v.toFixed(2)), d.extra]);
    return r;
  }
  load(l) {
    for (const d of [...this.list]) this.remove(d);
    for (const [id, n, x, y, z, e] of list(l, Array.isArray).slice(0, 60)) if (ITEMS[id] && n > 0 && [x, y, z].every((v) => Math.abs(v) < 3000)) this.spawn(id, Math.min(n, ITEMS[id].max || 1), x, y + 0.05, z, [0, 0, 0], e && typeof e === 'object' ? e : {});
  }
}
const dist = (d, p) => (d.mesh.position.x - p.x) ** 2 + (d.mesh.position.z - p.z) ** 2;
