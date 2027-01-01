// Lugares da ilha: silhuetas distantes sempre presentes, versão detalhada montada aos poucos quando o jogador se aproxima,
// colisores em blocos, recipientes que abrem, peças que se quebram a golpes, papéis que podem ser lidos, luzes, fumaça e áreas cobertas.
import { ORDER } from '../render/order.js';
import { Euler, Group, Mesh, Vector3, Quaternion, Matrix4 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { Site } from '../world/pois/parts.js';
import { siteMat, glassMat, glowMat, stainMat, crystalMat, poolMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { moundMat } from '../world/terrain.js';
import { SITES } from '../world/pois/index.js';
import { LOOT, lootGeo, noteGeo, cadeadoGeo } from './loot-models.js';
import { itemGeo } from './item-models.js';
import { ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { damp, list, rnd } from '../utils/math.js';
import { xf } from '../utils/geo.js';
import { FX } from '../world/particles.js';

const NEAR = [120, 165, 205], CELL = 22, MIUDO = [17, 42, 70], MIOLO = [15, 22, 30]; // miúdo: até onde malas, papéis e peças soltas são desenhados; miolo: distância, além da própria caixa, em que o interior aparece
const SURF = { metal: 'metal', wood: 'wood', stone: 'rock', cloth: 'leaves', sand: 'sand', rubber: 'dirt', dirt: 'dirt', ice: 'ice', gravel: 'gravel' };
const _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _m = new Matrix4(), _a = new Vector3(), _n = new Matrix4(), _e = new Euler();

export class Pois {
  constructor(g) {
    this.g = g;
    this.sites = new Map();
    this.opened = new Set();
    this.broken = new Set();
    this.quebras = [];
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
  // Tira um lugar de vista sem desmontar: os destroços não podem estar na praia antes da queda
  oculta(id, on) {
    const o = this.sites.get(id);
    if (!o || !!o.oculto === on) return;
    o.oculto = on;
    for (const m of [o.far, o.grp]) if (m) m.visible = !on;
    if (on) for (const l of o.lamps || []) (l.v = 0), l.c.fill(0);
  }

  // ---- Montagem gradual ----
  *make(o) {
    const P = this, g = this.g, S = new Site(o.w, o.id, o.s, o.d.o), M = [], cave = !!o.d.cave;
    for (const _ of o.d.f(S, g)) {
      // Malhas de tamanho parecido: sobem rápido para a placa de vídeo e somem da conta quando ficam atrás da câmera
      if (S.g.count > 12000) S.part();
      yield;
    }
    S.secao();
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
      if (!livre && !cave) (livre = true), (G.visible = !o.oculto);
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
    o.miolo = [];
    for (const p of S.parts) {
      S.shelter(p);
      yield;
      const n = M.length;
      yield* all(p, G, o.glow, o.crys);
      if (p.miolo) o.miolo.push(...M.slice(n).map((m) => this.interior(m)));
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
    for (const b of S.quebras) this.addQuebra(o, b);
    o.lamps = S.lamps.map((l) => ({ x: o.s.x + l.p[0], y: o.s.y + l.p[1], z: o.s.z + l.p[2], r: l.r, c0: l.c, c: [...l.c], k: l.k, on: l.on, fl: l.fl ?? 0.12, ph: rnd(9) }));
    g.lights.extra.push(...o.lamps);
    o.smokes = S.smokes.map((l) => ({ ...l, x: o.s.x + l.p[0], y: o.s.y + l.p[1], z: o.s.z + l.p[2], t: rnd(0.4) }));
    o.S = S;
    S.parts = S.cols = S.dyns = null;
    for (const m of M) {
      m.geometry.setDrawRange(0, Infinity);
      m.frustumCulled = true;
    }
    this.miolos(o);
    G.visible = !o.oculto && (!cave || this.inView(o));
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
    for (const Q of this.quebras) if (Q.o === o) g.phys.removeStatic(Q.cell);
    this.quebras = this.quebras.filter((b) => b.o !== o);
    this.papers = this.papers.filter((b) => b.o !== o);
    if (o.lamps) g.lights.extra = g.lights.extra.filter((l) => !o.lamps.includes(l));
    o.grp = o.mesh = o.miolo = o.cells = o.lamps = o.smokes = o.S = o.dyn = o.pools = null;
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
  // Malha do interior de uma peça fechada: não faz sombra (a casca já faz) e só existe com a câmera por perto
  interior(m) {
    uncast(m);
    const B = (m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox)), e = m.matrixWorld.elements;
    return { m, a: B.min.clone().add(_a.set(e[12], e[13], e[14])), b: B.max.clone().add(_a) };
  }
  miolos(o) {
    if (!o.miolo?.length) return;
    const c = this.g.camera.position, R = MIOLO[this.g.reach] ** 2;
    for (const { m, a, b } of o.miolo) {
      const x = Math.max(a.x - c.x, 0, c.x - b.x), y = Math.max(a.y - c.y, 0, c.y - b.y), z = Math.max(a.z - c.z, 0, c.z - b.z);
      m.visible = x * x + y * y + z * z < R;
    }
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
    add('body').matrix.compose(_p.set(...b.p), L.q, _s.set(1, 1, 1));
    L.m[0].matrixWorldNeedsUpdate = true;
    add('lid');
    if (L.lock === 'cadeado') {
      // Aro preso aos trincos e corpo de latão pendurado: o corpo cai quando quebra
      L.hp = 2;
      L.qb = done ? 1 : 0;
      for (const part of ['arco', 'corpo']) {
        const m = new Mesh(cadeadoGeo(part), g.itemMat);
        m.matrixAutoUpdate = false;
        cast(m, true, false);
        o.grp.add(m);
        L.m.push(m);
      }
      _p.set(...T.cad).applyQuaternion(L.q);
      Object.assign(L, { cx: x + _p.x, cy: y + _p.y, cz: z + _p.z });
    }
    L.geo = [L.m[0].geometry, lootGeo(b.kind, 'fechada', b.col || 0, b.look)];
    this.pose(L);
    // Bagagem de mão não atrapalha o passo; só volumes grandes colidem
    if (T.col[1] < 0.2) return;
    const c = T.col, id = `B${b.id}`;
    L.cell = id;
    g.phys.addStatic(id, x, z, 1.5, (ph) => ph.collider(RAPIER.ColliderDesc.cuboid(...c).setTranslation(x, y + c[1], z).setRotation(L.q), { type: 'site', surface: 'wood', mat: 'wood' }, GROUP.THIN));
  }
  showLoose(L) {
    const g = this.g;
    L.items.forEach(([id, n], i) => {
      const geo = itemGeo(ITEMS[id].model);
      geo.boundingBox || geo.computeBoundingBox();
      const B = geo.boundingBox;
      for (let k = 0; k < Math.min(3, n); k++) {
        const m = new Mesh(geo, g.itemMat), a = L.yaw + k * 2.1 + i;
        if (L.pose) {
          // Pendurado num suporte: a posição vem pronta
          m.position.set(...L.p);
          m.quaternion.copy(L.q).multiply(_q.setFromEuler(_e.set(...L.pose)));
          cast(m, true, false);
          L.o.grp.add(m);
          L.m.push(m);
          break;
        }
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
  // Coisas pequenas somem ao longe: não dá para vê-las e cada uma custaria dois desenhos por quadro
  miudos() {
    const c = this.g.camera.position, R = MIUDO[this.g.reach] ** 2, perto = (q) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2 < R;
    for (const L of this.loot) {
      const v = perto(L);
      for (let i = 0; i < L.m.length; i++) L.m[i].visible = v && !(i === 1 && L.T && !(L.k > 0));
    }
    for (const n of this.papers) n.m.visible = perto(n);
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
    L.m[0].geometry = L.geo[L.k > 0 ? 0 : 1];
    _n.compose(_p.set(...L.p), L.q, _s.set(1, 1, 1));
    L.m[1].matrix.copy(_n).multiply(_m.compose(_p.set(...h), _q.setFromAxisAngle(T.axis === 'x' ? _a.set(1, 0, 0) : _a.set(0, 1, 0), T.open * e), _s.set(1, 1, 1)));
    L.m[1].matrixWorldNeedsUpdate = true;
    if (L.lock !== 'cadeado') return;
    // Cadeado: balança com o golpe e, partido, cai no chão ao lado da mala
    const q = L.qb || 0, [cx, cy, cz] = T.cad, t = q * q, s = (L.sh || 0) * Math.sin((L.sh || 0) * 21);
    for (const [i, part] of [[2, 'arco'], [3, 'corpo']]) {
      const c = part === 'corpo';
      _m.compose(_p.set(cx + (c ? 0.05 : -0.04) * q, cy + (0.024 - cy) * t, cz + (c ? 0.10 : 0.05) * Math.sqrt(q)), _q.setFromEuler(_e.set(-1.45 * q, (c ? 0.9 : -0.6) * q, s * 0.5 + (c ? 0.3 : -0.5) * q)), _s.set(1, 1, 1));
      L.m[i].matrix.copy(_n).multiply(_m);
      L.m[i].matrixWorldNeedsUpdate = true;
    }
  }
  addNote(o, n) {
    const m = new Mesh(noteGeo(n.model), this.g.itemMat);
    m.position.set(...n.p);
    m.quaternion.copy(n.q).multiply(_q.setFromEuler(_e.set(n.rx || 0, 0, n.rz || 0, 'YXZ')));
    _e.order = 'XYZ';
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
  // ---- Peças que se quebram a golpes ----
  addQuebra(o, b) {
    const c = b.c || [0, 0, 0], v = (q) => _p.set(...q).applyMatrix4(b.m), p = v(c).toArray(), a = v(b.alvo || c).toArray(), Q = { ...b, o, d: o.dyn[b.dyn], hp: b.hp ?? 3, hp0: b.hp ?? 3, k: 0, sh: 0, open: false, cell: `Q${b.id}`, p, x: o.s.x + a[0], y: o.s.y + a[1], z: o.s.z + a[2] };
    b.m.decompose(_p, _q, _s);
    Q.q = _q.clone();
    this.quebras.push(Q);
    this.setQ(Q);
  }
  // Põe a peça no estado guardado: inteira, com colisor, ou já caída
  setQ(Q) {
    const g = this.g, s = Q.o.s, done = this.broken.has(Q.id);
    Object.assign(Q, { open: done, k: done ? 1 : 0, sh: 0, hp: Q.hp0 });
    if (done) g.phys.removeStatic(Q.cell);
    else g.phys.addStatic(Q.cell, s.x + Q.p[0], s.z + Q.p[2], Math.hypot(...Q.col), (ph) => ph.collider(RAPIER.ColliderDesc.cuboid(...Q.col).setTranslation(s.x + Q.p[0], s.y + Q.p[1], s.z + Q.p[2]).setRotation(Q.q), { type: 'quebra', i: Q.id, surface: SURF[Q.mat] || 'metal', mat: Q.mat }));
    this.poseQ(Q);
  }
  poseQ(Q) {
    const T = Q.tomba || [0, 0, 0, 0, 0, 0], k = Q.k, r = k < 0.72 ? (k / 0.72) ** 2 : 1 - 0.07 * Math.sin(((k - 0.72) / 0.28) * Math.PI), m = Math.min(1, k * 1.5), w = Q.sh * Math.sin(Q.sh * 26), g = 1 - Q.hp / Q.hp0;
    // Cada golpe entorta mais um pouco antes de ceder
    Q.d.q.matrix.copy(Q.d.M0).multiply(xf(T[0] * m, T[1] * m, T[2] * m, T[3] * r + Math.sign(T[3]) * 0.05 * (k ? 0 : g) + w * 0.03, T[4] * r, T[5] * r + w * 0.02));
    Q.d.q.matrixWorldNeedsUpdate = true;
  }
  // Golpe numa peça: p é o ponto do contato e d a direção de quem bate
  hitQ(Q, pow, p, d) {
    if (Q.open) return { left: 0 };
    const g = this.g, metal = Q.mat === 'metal';
    Q.hp = Math.max(0, Q.hp - pow);
    Q.sh = 1;
    if (metal) g.parts.sparks(p.x, p.y, p.z, -d.x, -d.z, 9);
    else g.parts.chips(p.x, p.y, p.z, -d.x, -d.z, [0.42, 0.32, 0.22], 7, p.y - 1);
    bus.emit('arromba', { x: p.x, y: p.y, z: p.z, mat: Q.mat, fim: Q.hp <= 0.01 });
    if (Q.hp <= 0.01) {
      Q.hp = 0;
      Q.open = true;
      this.broken.add(Q.id);
      g.phys.removeStatic(Q.cell);
      g.parts.burst(14, p.x, p.y - 0.4, p.z, 0.5, 0.5, 1.0, { tile: 'smoke0', s0: 0.25, s1: 1.1, life: 1.3, a: 0.26, drag: 3, col: [0.62, 0.59, 0.52] });
      bus.emit('rompeu', { id: Q.id });
    }
    return { left: Q.hp / Q.hp0 };
  }
  // Golpe num cadeado: no segundo ele parte e a mala abre
  hitCad(L, pow, p) {
    if (L.open) return { left: 0 };
    L.hp -= Math.max(1, pow);
    L.sh = 1;
    this.g.parts.sparks(p.x, p.y, p.z, 0, 0, 8);
    bus.emit('cadeado', { x: p.x, y: p.y, z: p.z, fim: L.hp <= 0.01 });
    if (L.hp <= 0.01) this.take(L);
    return { left: Math.max(0, L.hp) / 2 };
  }
  // Alvos do machado: peças emperradas e cadeados. fn(x, y, z, raio, alvo)
  alvos(p, fn) {
    for (const Q of this.quebras) if (!Q.open && (Q.x - p.x) ** 2 + (Q.z - p.z) ** 2 < 16) fn(Q.x, Q.y, Q.z, 0.05, { type: 'quebra', i: Q.id, Q });
    for (const L of this.loot) if (L.lock === 'cadeado' && !L.open && (L.cx - p.x) ** 2 + (L.cz - p.z) ** 2 < 9) fn(L.cx, L.cy, L.cz, 0.03, { type: 'cadeado', i: L.id, L });
  }
  // Botão de contexto: empunha o machado que houver e golpeia. Sem machado, a chapa ainda cede aos chutes, bem mais devagar
  bate(t) {
    const g = this.g;
    if (g.equip.arma('axe')) return g.equip.golpeia(t);
    if (t.type !== 'quebra' || g.busy || !g.surv.spend(9, 5)) return;
    const c = g.player.ctrl, a = Math.atan2(t.x - c.pos.x, t.z - c.pos.z);
    g.act('punch', { faceYaw: a, hit: () => {
      bus.emit('progress', { left: this.hitQ(t.Q, 0.2, _a.set(t.x, t.y, t.z), { x: Math.sin(a), z: Math.cos(a) }).left, name: t.Q.nome });
      return 0.06;
    } });
  }

  provide(p, add) {
    const g = this.g;
    for (const Q of this.quebras) {
      if (Q.open || (Q.x - p.x) ** 2 + (Q.z - p.z) ** 2 > 7) continue;
      const t = { type: 'quebra', i: Q.id, Q, x: Q.x, y: Q.y, z: Q.z };
      add({ x: Q.x, y: Q.y, z: Q.z, r: 2.4, pr: 0.35, text: Q.texto || 'Arrombar', fn: () => this.bate(t) });
    }
    for (const L of this.loot) {
      if (L.open) continue;
      const dx = L.x - p.x, dz = L.z - p.z;
      if (dx * dx + dz * dz > 6) continue;
      if (L.lock === 'cadeado') {
        const t = { type: 'cadeado', i: L.id, L, x: L.cx, y: L.cy, z: L.cz };
        add({ x: L.x, y: L.y + L.T.y, z: L.z, r: 2.1, pr: 0.22, text: 'Quebrar o cadeado', off: g.inv.s.some((s) => s && ITEMS[s.id].tool?.kind === 'axe') ? '' : 'Trancada com cadeado. Um machado quebra a fechadura.', fn: () => this.bate(t) });
        continue;
      }
      const loose = L.kind === 'solto', h = loose ? 0.05 : L.T.y, y = L.y + h, it = ITEMS[L.items[0][0]];
      const o = { x: L.x, y, z: L.z, r: 2.1, pr: L.pr ?? 0.22, item: loose ? L.items[0][0] : undefined, clip: y - p.y > 0.55 ? 'reach' : 'pick', seq: loose, text: loose ? `Pegar ${it.name}${L.items[0][1] > 1 ? ' ×' + L.items[0][1] : ''}` : L.text || L.T.text, fn: () => this.take(L) };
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
    this.miudos();
    for (const L of this.loot) {
      if (!L.T) continue;
      const cad = L.lock === 'cadeado', mexe = cad && (L.sh > 0 || (L.open && L.qb < 1));
      if (mexe) {
        L.sh = Math.max(0, (L.sh || 0) - dt / 0.35);
        if (L.open) L.qb = Math.min(1, L.qb + dt / 0.32);
      }
      // A tampa espera o cadeado chegar ao chão
      if (L.open && L.k < 1 && !(cad && L.qb < 1)) L.k = Math.min(1, L.k + dt / (L.T.snd === 'pedra' ? 1.5 : 0.7));
      else if (!mexe) continue;
      this.pose(L);
    }
    for (const Q of this.quebras) if (Q.sh > 0 || (Q.open && Q.k < 1)) {
      Q.sh = Math.max(0, Q.sh - dt / 0.3);
      if (Q.open) Q.k = Math.min(1, Q.k + dt / 0.75);
      this.poseQ(Q);
    }
    for (const o of this.sites.values()) {
      if (o.st !== 2 || o.oculto) continue;
      if (o.d.cave) o.grp.visible = this.inView(o);
      this.miolos(o);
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
    if (o.oculto) return false;
    return o.d.smoke ? o.d.smoke(this.g) : true;
  }

  // ---- Persistência ----
  save() {
    return { o: [...this.opened], q: [...this.broken] };
  }
  load(d) {
    this.opened = new Set(list(d?.o, (k) => typeof k === 'string'));
    // Quem já vivia na ilha antes de o avião ter passagem emperrada não fica trancado do lado de fora
    this.broken = new Set(d && !Array.isArray(d.q) ? ['queda:saida'] : list(d?.q, (k) => typeof k === 'string'));
    for (const Q of this.quebras) this.setQ(Q);
    for (const L of this.loot) {
      const done = this.opened.has(L.id);
      if (L.kind === 'solto') {
        if (done && L.m.length) this.dropLoot(L);
        else if (!done && !L.m.length) this.showLoose(L);
      } else {
        L.k = L.qb = done ? 1 : 0;
        if (L.lock === 'cadeado') L.hp = 2;
        this.pose(L);
      }
      L.open = done;
    }
  }
}
