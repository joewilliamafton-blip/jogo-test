// Lugares da ilha: silhuetas distantes sempre presentes, versão detalhada montada aos poucos quando o jogador se aproxima,
// colisores em blocos, recipientes que abrem, papéis que podem ser lidos, luzes, fumaça e áreas cobertas.
import { ORDER } from '../render/order.js';
import { Group, Mesh, Vector3, Quaternion, Matrix4 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { Site } from '../world/pois/parts.js';
import { siteMat, glassMat, glowMat, stainMat, crystalMat, poolMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { moundMat } from '../world/terrain.js';
import { SITES } from '../world/pois/index.js';
import { LOOT, lootGeo, noteGeo } from './loot-models.js';
import { itemGeo } from './item-models.js';
import { ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { damp, list, rnd } from '../utils/math.js';
import { xf } from '../utils/geo.js';
import { FX } from '../world/particles.js';

const NEAR = [120, 165, 205], CELL = 22;
const SURF = { metal: 'metal', wood: 'wood', stone: 'rock', cloth: 'leaves', sand: 'sand', rubber: 'dirt', dirt: 'dirt', ice: 'ice', gravel: 'gravel' };
const _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _m = new Matrix4(), _a = new Vector3();

export class Pois {
  constructor(g) {
    this.g = g;
    this.sites = new Map();
    this.opened = new Set();
    this.loot = [];
    this.papers = [];
    this.lamps = [];
    this.smokes = [];
    this.t = 0;
    this.job = null;
    this.busyK = 0;
    this.glass = glassMat();
    this.stain = stainMat();
    this.water = poolMat();
    this.mound = moundMat(g.terrain);
    this.decal = null;
    for (const [id, d] of Object.entries(SITES)) {
      const s = d.cave ? g.caves.site(id) : g.world.meta.sites[id];
      // Dentro da caverna o chão é o piso dela, não o relevo lá em cima
      if (s) this.sites.set(id, { id, d, s, st: 0, grp: null, mat: siteMat(d.cover, d), w: s.w || g.world });
    }
  }
  // Silhuetas, clareiras, telhados e estruturas fixas: tudo que existe mesmo longe
  *prepare() {
    const g = this.g;
    for (const o of this.sites.values()) {
      const S = new Site(o.w, o.id, o.s, { ...o.d.o, lite: true });
      for (const _ of o.d.f(S, g));
      o.spots = S.spots;
      o.papel = S.notes.map((n) => n.id);
      o.R = o.d.R || o.s.r;
      if (S.f.count && !o.d.cave) {
        const m = (o.far = new Mesh(S.f.build(), o.mat));
        m.position.set(o.s.x, o.s.y, o.s.z);
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        m.updateMatrixWorld(true);
        cast(m, false, true);
        m.layers.enable(LAYER_REFL);
        g.scene.add(m);
      }
      for (const r of S.roofs) g.build.roofs.push(r);
      if (!o.d.cave) S.zones.forEach((z, i) => g.zones.add(`L${o.id}${i}`, z[0], z[1], z[2], false));
      for (const f of S.fixed) g.build.spawn(f.k, f.x, f.y, f.z, f.yaw, { fixed: true, ...f });
      yield o.id;
    }
  }
  spot(site, id) {
    return this.sites.get(site)?.spots?.[id] || null;
  }

  // ---- Montagem gradual ----
  *make(o) {
    const P = this, g = this.g, S = new Site(o.w, o.id, o.s, o.d.o), M = [], cave = !!o.d.cave;
    for (const _ of o.d.f(S, g)) {
      // Malhas de tamanho parecido: sobem rápido para a placa de vídeo e somem da conta quando ficam atrás da câmera
      if (S.g.count > 12000) S.part();
      yield;
    }
    S.part();
    const G = (o.grp = new Group());
    G.position.set(o.s.x, o.s.y, o.s.z);
    G.updateMatrixWorld(true);
    G.visible = false;
    g.scene.add(G);
    let livre = false;
    const put = (geo, mat, sh, order = 0, par = G) => {
      const m = new Mesh(geo.build(), mat);
      m.matrixAutoUpdate = false;
      if (par === G) {
        m.matrixWorld.copy(G.matrixWorld);
        m.matrixWorldAutoUpdate = false;
      }
      m.renderOrder = order;
      // Debaixo da terra não há sol para fazer sombra, mas a água e o gelo espelham tudo
      if (cave) m.layers.enable(LAYER_REFL);
      else if (sh) cast(m, true, false);
      par.add(m);
      M.push(m);
      // Desenha zero triângulos por enquanto: assim cada malha sobe para a placa de vídeo num quadro diferente, sem aparecer pela metade
      m.geometry.setDrawRange(0, 0);
      m.frustumCulled = false;
      if (!livre && !cave) livre = G.visible = true;
      return m;
    };
    // Materiais acesos ficam guardados: descartá-los obrigaria a recompilar o shader na próxima visita
    o.own ??= {};
    [o.glow, o.crys] = o.own._ ??= [glowMat(), crystalMat()];
    const all = function* (c, par, em, cr) {
      const L = [[c.g, o.mat, true, 0], [c.cr, cr, true, 0], [c.mo, P.mound, true, 4], [c.gd, P.stain, false, -2], [c.wa, P.water, false, 5], [c.gl, P.glass, false, ORDER.VIDRO], [c.em, em, false, 0], [c.dc, null, false, 1]];
      for (const [geo, mat, sh, order] of L) if (geo.count) {
        put(geo, mat || (P.decal ??= decalMat()), sh, order, par);
        yield;
      }
    };
    for (const p of S.parts) {
      S.shelter(p);
      yield;
      yield* all(p, G, o.glow, o.crys);
    }
    // Peças móveis: grupo próprio, com brilho independente quando pedido
    o.dyn = {};
    for (const d of S.dyns) {
      const q = new Group(), own = d.own ? (o.own[d.id] ??= [glowMat(), crystalMat()]) : null;
      q.matrixAutoUpdate = false;
      q.matrix.copy(d.M);
      q.matrixWorldNeedsUpdate = true;
      G.add(q);
      yield* all(d.c, q, own ? own[0] : o.glow, own ? own[1] : o.crys);
      o.dyn[d.id] = { q, M: d.M, M0: d.M.clone(), glow: own?.[0].userData.u, crys: own?.[1].userData.u };
    }
    o.pools = S.pools;
    o.mesh = M;
    this.collide(o, S.cols);
    yield;
    for (const b of S.loot) this.addLoot(o, b);
    for (const n of S.notes) this.addNote(o, n);
    o.lamps = S.lamps.map((l) => ({ x: o.s.x + l.p[0], y: o.s.y + l.p[1], z: o.s.z + l.p[2], r: l.r, c0: l.c, c: [...l.c], k: l.k, on: l.on, fl: l.fl ?? 0.12, ph: rnd(9) }));
    g.lights.extra.push(...o.lamps);
    o.smokes = S.smokes.map((l) => ({ ...l, x: o.s.x + l.p[0], y: o.s.y + l.p[1], z: o.s.z + l.p[2], t: rnd(0.4) }));
    o.S = S;
    S.parts = S.cols = S.dyns = null;
    for (const m of M) {
      m.geometry.setDrawRange(0, Infinity);
      m.frustumCulled = true;
    }
    G.visible = !cave || this.inView(o);
    o.far?.layers.disable(0);
    o.st = 2;
    o.d.ready?.(g, o, S);
  }
  // Colisores agrupados por célula: só os próximos do jogador existem na física
  collide(o, cols) {
    const g = this.g, C = new Map(), { x, y, z } = o.s;
    for (const c of cols) {
      if (c.m) c.m.decompose(_p, _q, _s);
      else _p.set(...c.c);
      const k = `${Math.floor(_p.x / CELL)},${Math.floor(_p.z / CELL)}`;
      if (!C.has(k)) C.set(k, []);
      c.x = _p.x;
      c.z = _p.z;
      C.get(k).push(c);
    }
    o.cells = [];
    for (const [k, l] of C) {
      let r = 0;
      const cx = l.reduce((a, c) => a + c.x, 0) / l.length, cz = l.reduce((a, c) => a + c.z, 0) / l.length;
      for (const c of l) r = Math.max(r, Math.hypot(c.x - cx, c.z - cz) + (c.t === 'b' ? Math.hypot(c.hx, c.hz) : c.t === 'c' ? c.r + c.h : 5));
      const id = `L${o.id}:${k}`;
      o.cells.push(id);
      g.phys.addStatic(id, x + cx, z + cz, r, (ph) => l.map((c) => {
        const info = { type: 'site', site: o.id, surface: SURF[c.mat] || 'rock', mat: c.mat }, gr = c.thin ? GROUP.THIN : GROUP.STATIC;
        let d;
        if (c.t === 'b' || c.t === 'c') {
          c.m.decompose(_p, _q, _s);
          d = (c.t === 'b' ? RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz) : RAPIER.ColliderDesc.cylinder(c.h, c.r)).setTranslation(x + _p.x, y + _p.y, z + _p.z).setRotation(_q);
        } else if (c.t === 'h') d = RAPIER.ColliderDesc.convexHull(c.p)?.setTranslation(x, y, z);
        else d = RAPIER.ColliderDesc.trimesh(c.p, c.i).setTranslation(x, y, z);
        return d ? ph.collider(d.setFriction(0.8), info, gr) : null;
      }).filter(Boolean));
    }
    g.phys.refresh();
  }
  dispose(o) {
    const g = this.g;
    if (this.job?.o === o) this.job = null;
    o.d.gone?.(g, o);
    for (const m of o.mesh || []) {
      uncast(m);
      m.geometry.dispose();
    }
    if (o.grp) {
      // Tudo sai junto da lista de sombras: um papel esquecido nela seguraria o lugar inteiro na memória
      o.grp.traverse(uncast);
      g.scene.remove(o.grp);
    }
    for (const id of o.cells || []) g.phys.removeStatic(id);
    for (const b of this.loot) if (b.o === o) this.dropLoot(b);
    this.loot = this.loot.filter((b) => b.o !== o);
    this.papers = this.papers.filter((b) => b.o !== o);
    if (o.lamps) g.lights.extra = g.lights.extra.filter((l) => !o.lamps.includes(l));
    o.grp = o.mesh = o.cells = o.lamps = o.smokes = o.S = o.dyn = o.pools = null;
    o.far?.layers.enable(0);
    o.st = 0;
  }
  dist(o, x, z) {
    const b = o.s.bb;
    if (b) return Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[2] - z, 0, z - b[5]));
    return Math.hypot(o.s.x - x, o.s.z - z) - o.R;
  }
  // Conteúdo de caverna só aparece quando a rocha dela está sendo desenhada
  inView(o) {
    const c = this.g.caves.cur;
    return c?.id === o.id && !!c.gpu?.group.visible;
  }
  start(o) {
    o.st = 1;
    this.job = { o, it: this.make(o) };
  }
  // Monta na hora tudo que está por perto (nova partida, carregar, renascer)
  sync(x, z, r = 70) {
    if (this.job) {
      for (const _ of this.job.it);
      this.job = null;
    }
    for (const o of this.sites.values()) if (!o.st && this.dist(o, x, z) < r) for (const _ of this.make(o));
    this.t = 0;
  }

  // ---- Recipientes ----
  addLoot(o, b) {
    const g = this.g, x = o.s.x + b.p[0], y = o.s.y + b.p[1], z = o.s.z + b.p[2], done = this.opened.has(b.id);
    const L = { ...b, o, x, y, z, k: done ? 1 : 0, open: done, m: [] };
    this.loot.push(L);
    if (b.kind === 'solto') {
      if (!done) this.showLoose(L);
      return;
    }
    const T = (L.T = LOOT[b.kind]);
    const add = (part) => {
      const m = new Mesh(lootGeo(b.kind, part, b.col || 0, b.look), g.itemMat);
      m.matrixAutoUpdate = false;
      cast(m, true, false);
      o.grp.add(m);
      L.m.push(m);
      return m;
    };
    add('body').matrix.compose(_p.set(...b.p), _q.setFromAxisAngle(_a.set(0, 1, 0), b.yaw), _s.set(1, 1, 1));
    L.m[0].matrixWorldNeedsUpdate = true;
    add('lid');
    this.pose(L);
    // Bagagem de mão não atrapalha o passo; só volumes grandes colidem
    if (T.col[1] < 0.2) return;
    const c = T.col, id = `B${b.id}`;
    L.cell = id;
    g.phys.addStatic(id, x, z, 1.5, (ph) => ph.collider(RAPIER.ColliderDesc.cuboid(...c).setTranslation(x, y + c[1], z).setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) }), { type: 'site', surface: 'wood', mat: 'wood' }, GROUP.THIN));
  }
  showLoose(L) {
    const g = this.g;
    L.items.forEach(([id, n], i) => {
      const geo = itemGeo(ITEMS[id].model);
      geo.boundingBox || geo.computeBoundingBox();
      const B = geo.boundingBox;
      for (let k = 0; k < Math.min(3, n); k++) {
        const m = new Mesh(geo, g.itemMat), a = L.yaw + k * 2.1 + i;
        // Deita o objeto sobre o menor lado
        const sx = B.max.x - B.min.x, sy = B.max.y - B.min.y, lie = sy > sx * 1.4;
        m.position.set(L.p[0] + Math.sin(a) * k * 0.17, L.p[1] + (lie ? -B.min.x : -B.min.y) - 0.012, L.p[2] + Math.cos(a) * k * 0.17);
        m.rotation.set(0, a, lie ? -Math.PI / 2 : 0, 'YXZ');
        cast(m, true, false);
        L.o.grp.add(m);
        L.m.push(m);
      }
    });
  }
  dropLoot(L) {
    for (const m of L.m) {
      uncast(m);
      m.parent?.remove(m);
    }
    L.m.length = 0;
    if (L.cell) this.g.phys.removeStatic(L.cell);
  }
  pose(L) {
    const T = L.T, h = T.hinge, e = 1 - (1 - L.k) ** 3;
    _m.compose(_p.set(...L.p), _q.setFromAxisAngle(_a.set(0, 1, 0), L.yaw), _s.set(1, 1, 1));
    L.m[1].matrix.copy(_m).multiply(_m.compose(_p.set(...h), _q.setFromAxisAngle(T.axis === 'x' ? _a.set(1, 0, 0) : _a.set(0, 1, 0), T.open * e), _s.set(1, 1, 1)));
    L.m[1].matrixWorldNeedsUpdate = true;
  }
  addNote(o, n) {
    const m = new Mesh(noteGeo(n.model), this.g.itemMat);
    m.position.set(...n.p);
    m.rotation.set(n.rx || 0, n.yaw, n.rz || 0, 'YXZ');
    cast(m, true, false);
    o.grp.add(m);
    this.papers.push({ ...n, o, m, x: o.s.x + n.p[0], y: o.s.y + n.p[1], z: o.s.z + n.p[2] });
  }
  take(L) {
    const g = this.g;
    if (this.opened.has(L.id)) return;
    this.opened.add(L.id);
    L.open = true;
    if (L.kind === 'solto') {
      g.grab.add(L.items[0][0], L.x, L.y + 0.05, L.z);
      this.dropLoot(L);
    } else {
      bus.emit('boxOpen', { x: L.x, y: L.y, z: L.z, kind: L.T.snd });
      if (L.T.snd === 'pedra') g.parts.burst(8, L.x, L.y + 0.6, L.z, 0.4, 0.3, 0.9, { tile: 'smoke0', s0: 0.15, s1: 0.6, life: 1, a: 0.3, drag: 3, col: [0.6, 0.57, 0.5] });
    }
    for (const [id, n] of L.items) g.res.give(id, n, L.x, L.y + (L.T?.y || 0), L.z);
    if (L.fact) bus.emit('fact', { id: L.fact });
    bus.emit('loot', { id: L.id, site: L.o.id });
  }
  provide(p, add) {
    const g = this.g;
    for (const L of this.loot) {
      if (L.open) continue;
      const dx = L.x - p.x, dz = L.z - p.z;
      if (dx * dx + dz * dz > 6) continue;
      const loose = L.kind === 'solto', h = loose ? 0.05 : L.T.y, y = L.y + h, it = ITEMS[L.items[0][0]];
      const o = { x: L.x, y, z: L.z, r: 2.1, pr: 0.22, item: loose ? L.items[0][0] : undefined, clip: y - p.y > 0.55 ? 'reach' : 'pick', seq: loose, text: loose ? `Pegar ${it.name}${L.items[0][1] > 1 ? ' ×' + L.items[0][1] : ''}` : L.text || L.T.text, fn: () => this.take(L) };
      if (L.lock && !g.inv.count(L.lock) && !(ITEMS[L.lock + 'F'] && g.inv.count(L.lock + 'F'))) o.off = L.lockText || `Emperrada. Um ${ITEMS[L.lock].name.toLowerCase()} deve abrir.`;
      else if (L.lock) {
        o.clip = 'build';
        o.fn = () => {
          const ice = L.o.d.cover === 'neve';
          bus.emit('clank', { x: L.x, y, z: L.z, mat: ice ? 'ice' : 'metal' });
          if (ice) g.parts.burst(26, L.x, y, L.z, 0.45, 1.6, 2.2, { ...FX.chip, col: [0.62, 0.82, 0.95] });
          else g.parts.sparks?.(L.x, y, L.z, 0, 1, 0);
          this.take(L);
        };
      }
      add(o);
    }
    for (const n of this.papers) {
      const dx = n.x - p.x, dz = n.z - p.z;
      if (dx * dx + dz * dz > 6) continue;
      const read = g.story?.read.has(n.id);
      add({ x: n.x, y: n.y + 0.05, z: n.z, r: 2, pr: read ? -0.45 : 0.3, text: read ? 'Reler' : n.text || 'Ler', clip: n.model === 'placa' ? undefined : n.y - p.y > 0.55 ? 'reach' : 'pick', fn: () => bus.emit('readNote', { id: n.id }) });
    }
    for (const o of this.sites.values()) if (o.st === 2) o.d.provide?.(g, o, p, add);
  }

  update(dt) {
    const g = this.g, p = g.player.ctrl.pos;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.4;
      const R = NEAR[g.reach];
      let best = null, bd = 1e9;
      for (const o of this.sites.values()) {
        const d = this.dist(o, p.x, p.z);
        if (o.st === 2 && d > R + 55) this.dispose(o);
        else if (!o.st && d < R && d < bd) {
          bd = d;
          best = o;
        }
      }
      if (best && !this.job) this.start(best);
    }
    if (this.job) {
      const t0 = performance.now(), lim = this.dist(this.job.o, p.x, p.z) < 25 ? 10 : 3;
      let r;
      do r = this.job?.it.next();
      while (r && !r.done && performance.now() - t0 < lim);
      if (!r || r.done) this.job = null;
    }
    for (const L of this.loot) if (L.open && L.k < 1 && L.T) {
      L.k = Math.min(1, L.k + dt / (L.T.snd === 'pedra' ? 1.5 : 0.7));
      this.pose(L);
    }
    const n = g.sky.night || 0;
    for (const o of this.sites.values()) {
      if (o.st !== 2) continue;
      if (o.d.cave) o.grp.visible = this.inView(o);
      o.d.update?.(g, o, dt);
      for (const l of o.lamps) {
        const w = l.k * (l.on ? l.on(g) : 1) * (1 - l.fl * (0.5 + 0.5 * Math.sin(g.t * 11 + l.ph) * Math.sin(g.t * 7.3 + l.ph * 2)));
        l.v = damp(l.v ?? w, w, 5, dt);
        for (let i = 0; i < 3; i++) l.c[i] = l.c0[i] * l.v;
      }
      if (this.smokeOn(o)) for (const s of o.smokes) if ((s.t -= dt) <= 0) {
        const far = Math.hypot(s.x - p.x, s.z - p.z);
        s.t = (far > 90 ? 0.55 : 0.3) / (s.k || 1);
        if (far < 230 && !g.lite) g.parts.smoke(s.x + rnd(-s.r, s.r) * 0.5, s.y, s.z + rnd(-s.r, s.r) * 0.5, (1.5 + rnd(0.8)) * (s.k || 1), s.col || [0.20, 0.19, 0.19]);
      }
    }
    void n;
  }
  // Gira ou desloca uma peça móvel em relação à posição original
  turn(o, id, rx, ry, rz, x = 0, y = 0, z = 0) {
    const d = o.dyn?.[id];
    if (!d) return;
    d.q.matrix.copy(d.M0).multiply(xf(x, y, z, rx, ry, rz));
    d.q.matrixWorldNeedsUpdate = true;
  }
  // Piscina cuja lâmina cobre o ponto
  poolOver(x, z) {
    for (const o of this.sites.values()) if (o.st === 2 && o.pools.length) for (const q of o.pools) if ((q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r) return q;
    return null;
  }
  smokeOn(o) {
    return o.d.smoke ? o.d.smoke(this.g) : true;
  }

  // ---- Persistência ----
  save() {
    return { o: [...this.opened] };
  }
  load(d) {
    this.opened = new Set(list(d?.o, (k) => typeof k === 'string'));
    for (const L of this.loot) {
      const done = this.opened.has(L.id);
      if (L.kind === 'solto') {
        if (done && L.m.length) this.dropLoot(L);
        else if (!done && !L.m.length) this.showLoose(L);
      } else {
        L.k = done ? 1 : 0;
        this.pose(L);
      }
      L.open = done;
    }
  }
}
