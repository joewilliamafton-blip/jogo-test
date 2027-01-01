// Mineração: rachaduras progressivas, lascas, fragmentos físicos e minério que exige ferramenta melhor.
import { Mesh } from 'three';
import { RAPIER, GROUP, hullOf } from '../physics/physics-world.js';
import { ROCKS } from '../world/tree-models.js';
import { cast, uncast } from '../render/shadows.js';
import { propMat } from '../render/materials.js';
import { Geo } from '../utils/geo.js';
import { LAYER } from '../render/layers.js';
import { bus } from '../utils/events.js';
import { clamp, list, rnd, TAU } from '../utils/math.js';

const MATS = { pedra: 'pedra', pedra2: 'pedra', granito: 'granito', basalto: 'basalto', arenito: 'arenito', ferro: 'metal', cobre: 'metal', enxofre: 'enxofre', cristal: 'cristal', cristalG: 'cristal', carvao: 'pedra', obsidiana: 'cristal' };
export class Mining {
  constructor(g) {
    this.g = g;
    this.v = g.veg;
    this.hp = new Map();
    this.gone = new Map(); // rocha -> dia em que acabou
    this.shards = new Set();
    this.sg = {};
  }
  type(k) {
    return ROCKS[this.v.rk[k]];
  }
  // Golpe de picareta. Devolve { left } ou { hard: true }
  hit(k, d, p, n, pow, tier) {
    const g = this.g, v = this.v, r = this.type(k), max = r.hp * Math.pow(v.rs[k], 1.2), mat = MATS[r.id];
    if (tier < r.need) {
      g.parts.sparks(p.x, p.y, p.z, -d.x, -d.z, 6);
      bus.emit('mine', { x: p.x, y: p.y, z: p.z, mat, hard: true });
      return { hard: true };
    }
    const a = this.hp.get(k) ?? max, b = a - pow * rnd(0.9, 1.1), f0 = 1 - a / max, f1 = clamp(1 - b / max);
    this.hp.set(k, b);
    const gy = g.floorY(p.x, p.z), tint = r.tint;
    g.parts.chips(p.x, p.y, p.z, -d.x, -d.z, tint, 9, gy);
    g.parts.dust(p.x, p.y, p.z, tint.map((c) => c * 0.9 + 0.1), 0.6);
    if (!r.crystal) g.parts.sparks(p.x, p.y, p.z, -d.x, -d.z, r.metal ? 9 : 3);
    // Estágios: a cada quarto do dano solta um fragmento
    const st = Math.floor(f1 * 4) - Math.floor(f0 * 4);
    if (b > 0) {
      v.setRock(k, f1, false);
      if (st > 0) {
        this.fragment(k, p, d, 1 + (v.rs[k] > 1 ? 1 : 0));
        this.shard(k, p, d, 2, 0.6);
      }
      bus.emit('mine', { x: p.x, y: p.y, z: p.z, mat, left: b / max, crack: st > 0 });
      return { left: b / max, stage: Math.floor(f1 * 4) };
    }
    this.hp.delete(k);
    this.gone.set(k, g.time.total / 24);
    v.setRock(k, 1, true);
    g.phys.unlive('R' + k);
    const c = { x: v.rx[k], y: v.ry[k] + 0.35 * v.rs[k], z: v.rz[k] };
    this.fragment(k, c, { x: 0, z: 0 }, 99);
    this.shard(k, c, { x: 0, z: 0 }, 7, 1);
    g.parts.dust(c.x, c.y, c.z, tint.map((q) => q * 0.8 + 0.15), 2.6);
    g.player.cam.shake(0.25);
    g.stats.rocks++;
    bus.emit('rockBreak', { x: c.x, y: c.y, z: c.z, mat, big: v.rs[k] * r.r > 1.2, id: r.id });
    return { left: 0, done: true };
  }
  // Pedaços recolhíveis saem ao longo do trabalho e o resto na quebra
  fragment(k, p, d, n) {
    const r = this.type(k), s = this.v.rs[k], tot = r.drop.map(([id, q]) => [id, Math.max(1, Math.round(q * Math.pow(s, 0.9)))]), given = (this.given ??= new Map()), g0 = given.get(k) || {};
    const pool = [];
    for (const [id, q] of tot) for (let i = g0[id] || 0; i < q; i++) pool.push(id);
    pool.sort(() => Math.random() - 0.5);
    for (const id of pool.slice(0, n)) {
      g0[id] = (g0[id] || 0) + 1;
      const a = rnd(TAU);
      this.g.drops.spawn(id, 1, p.x - d.x * 0.25 + Math.cos(a) * 0.18, p.y + 0.15, p.z - d.z * 0.25 + Math.sin(a) * 0.18, [-d.x * rnd(0.6, 2) + Math.cos(a) * 1.1, rnd(1, 2.6), -d.z * rnd(0.6, 2) + Math.sin(a) * 1.1]);
    }
    n > 50 ? given.delete(k) : given.set(k, g0);
  }
  // Lascas grandes só visuais, com física de detrito
  shard(k, p, d, n, sc) {
    const g = this.g, r = this.type(k), key = r.id;
    this.sg[key] ??= [0, 1, 2].map((i) => {
      const q = new Geo().set(r.crystal ? [0.6, 0.32, 0.9] : r.tint.map((c) => c * 0.95 + 0.05), r.crystal ? LAYER.CRYSTAL : LAYER.ROCK, 1, 0, r.crystal ? 0.4 : 0);
      r.crystal ? q.crystal(0.06, 0.26, 6, {}) : q.rock(0.15, 0.10, 0.12, 70 + i, 8, { cuts: 8 });
      const b = q.build();
      return [b, hullOf(b.attributes.position.array, 20)];
    });
    n = Math.round(n * g.parts.k);
    for (let i = 0; i < n; i++) {
      const [geo, h] = this.sg[key][i % 3], m = new Mesh(geo, (this.mat ??= propMat())), s = rnd(0.55, 1.35) * sc * Math.sqrt(this.v.rs[k]), a = rnd(TAU);
      m.scale.setScalar(s);
      cast(m, true, false);
      g.scene.add(m);
      const o = { m, t: 0, s };
      this.shards.add(o);
      o.b = g.phys.addBody({ mesh: m, desc: [RAPIER.ColliderDesc.convexHull(h.map((c) => c * s)).setDensity(2400).setFriction(0.8).setRestitution(0.12)], pos: [p.x + Math.cos(a) * 0.3 * sc, p.y + rnd(0, 0.4), p.z + Math.sin(a) * 0.3 * sc], vel: [Math.cos(a) * rnd(0.8, 2.4) - d.x, rnd(0.8, 2.8), Math.sin(a) * rnd(0.8, 2.4) - d.z], ang: [rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)], group: GROUP.DEBRIS, kind: 'debris', life: 9, float: { pts: [[0, 0, 0]], r: 0.1, reach: 1, dens: 2.6 } });
    }
  }
  update(dt) {
    for (const o of this.shards) {
      o.t += dt;
      if (o.t > 7.6) o.m.scale.setScalar(o.s * clamp((9 - o.t) / 1.4, 0.01, 1));
      if (o.b.gone || o.t > 9) {
        this.g.phys.removeBody(o.b);
        uncast(o.m);
        this.g.scene.remove(o.m);
        this.shards.delete(o);
      }
    }
  }
  // Outra pedra aflora depois de nove dias, longe dos olhos do jogador
  daily(day) {
    const p = this.g.player.ctrl.pos, v = this.v;
    for (const [k, d] of [...this.gone]) if (day - d > 9 && (v.rx[k] - p.x) ** 2 + (v.rz[k] - p.z) ** 2 > 3600) {
      this.gone.delete(k);
      v.setRock(k, 0, false);
      this.g.phys.refresh();
    }
  }
  save() {
    return { hp: [...this.hp].map(([k, h]) => [k, +h.toFixed(2)]), gone: [...this.gone].map(([k, d]) => [k, +d.toFixed(2)]) };
  }
  load(d) {
    const v = this.v;
    for (const k of this.gone.keys()) v.setRock(k, 0, false);
    for (const k of this.hp.keys()) v.setRock(k, 0, false);
    this.hp.clear();
    this.gone.clear();
    this.given?.clear();
    const ok = (q) => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < v.nr && Number.isFinite(q[1]);
    for (const [k, h] of list(d?.hp, ok)) {
      this.hp.set(k, h);
      v.setRock(k, clamp(1 - h / (this.type(k).hp * Math.pow(v.rs[k], 1.2))), false);
    }
    for (const [k, t] of list(d?.gone, ok)) {
      this.gone.set(k, t);
      v.setRock(k, 1, true);
    }
    this.g.phys.refresh();
  }
}
