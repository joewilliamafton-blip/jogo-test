// Árvores: entalhe progressivo, queda física com dobradiça na base, tronco no chão cortado em toras, toco e rebrota.
import { Mesh, Vector3, Matrix4, Quaternion } from 'three';
import { RAPIER, GROUP, FREEZE } from '../physics/physics-world.js';
import { SPECIES } from '../world/tree-models.js';
import { vegMat } from '../world/veg-material.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { clipTree, trunkProfile, sliceTrunk, across, Casca } from '../utils/clip-geo.js';
import { CROWN, SHAKE, ITEMS } from './items.js';
import { roll } from './inventory.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, list, rnd, TAU } from '../utils/math.js';

export const CUT = 0.72; // altura do corte em metros
const SIDE = 0.8; // até este ângulo o golpe cai no entalhe já aberto
const LEAFC = { ipe: [0.95, 0.72, 0.08], bananeira: [0.22, 0.42, 0.08], pinheiro: [0.05, 0.14, 0.07], lumina: [0.35, 0.18, 0.62], carbonizada: [0.05, 0.045, 0.04], acacia: [0.28, 0.27, 0.12] };
const BARKC = [0.24, 0.17, 0.11];

export class Trees {
  constructor(g) {
    this.g = g;
    this.v = g.veg;
    this.hp = new Map(); // t -> [vida, direção do entalhe, dano no segundo entalhe, direção do segundo]
    this.heroes = new Map();
    this.falling = new Set();
    this.logs = new Set();
    this.stumps = new Map();
    this.cutDay = new Map(); // t -> dia em que foi derrubada
    this.shook = new Map();
    this.sgeo = new Map();
    this.stT = 0;
    // Tronco cortado: mesmo material de vegetação, sem entalhe
    this.logMat = this.mat();
  }
  mat() {
    return vegMat({ name: 'arvore-viva', hero: true });
  }
  sp(t) {
    return SPECIES[this.v.tk[t]];
  }
  add(geo, mat, refl) {
    const m = new Mesh(geo, mat);
    cast(m, true, true);
    if (refl) m.layers.enable(LAYER_REFL);
    this.g.scene.add(m);
    return m;
  }
  drop(m) {
    uncast(m);
    this.g.scene.remove(m);
  }

  // Troca a instância por uma malha própria que mostra o entalhe
  hero(t) {
    let h = this.heroes.get(t);
    if (h) {
      h.t = 40;
      return h;
    }
    const v = this.v, k = v.tk[t], m = this.add(v.geo[k][0], this.mat(), true), s = v.ts[t];
    m.position.set(v.tx[t], v.ty[t], v.tz[t]);
    m.rotation.y = v.ta[t];
    m.scale.setScalar(s);
    m.updateMatrix();
    m.updateMatrixWorld(true);
    h = { m, t: 40, shake: 0, u: m.material.uniforms, i: t };
    h.u.uHero.value.set(v.te[t], v.tw[t], 0, 0);
    h.u.vWR.value.setFromMatrix4(new Matrix4().makeRotationY(v.ta[t]));
    this.heroes.set(t, h);
    v.setTree(t, 2);
    v.tst[t] = 2;
    this.g.phys.refresh();
    this.collide(t);
    return h;
  }
  // Colisor próprio enquanto a árvore está em modo detalhado
  collide(t) {
    this.g.phys.addStatic('H' + t, this.v.tx[t], this.v.tz[t], 1, (ph, info) => ph.trunk(t, info), { type: 'tree', i: t });
  }
  unhero(t, st) {
    const h = this.heroes.get(t);
    if (!h) return;
    this.drop(h.m);
    h.m.material.dispose();
    this.heroes.delete(t);
    this.g.phys.removeStatic('H' + t);
    this.v.setTree(t, st);
    this.g.phys.refresh();
  }

  // Golpe de machado. d: direção do golpe no plano; p: ponto de contato
  chop(t, d, p, pow) {
    const g = this.g, v = this.v;
    if (v.tst[t] === 1 || v.tst[t] === 3) return 0;
    g.alto?.avisa(t);
    const s = this.sp(t), h = this.hero(t), max = s.hp * v.ts[t];
    const a = Math.atan2(-d.x, -d.z), rec = this.hp.get(t) || [max, a, 0], dm = pow * rnd(0.9, 1.1);
    if (this.side(rec, a)) {
      rec[2] += dm;
      rec[3] ??= a;
    }
    rec[0] -= dm;
    this.hp.set(t, rec);
    h.shake = Math.min(1, 0.35 + pow * 0.2);
    this.notch(h, rec);
    const soft = s.id === 'bananeira', col = s.id === 'carbonizada' ? [0.06, 0.055, 0.05] : soft ? [0.5, 0.6, 0.3] : [0.62, 0.42, 0.22];
    g.parts.chips(p.x, p.y, p.z, -d.x, -d.z, col, 10, v.ty[t]);
    g.parts.chips(p.x, p.y, p.z, -d.x, -d.z, BARKC, 4, v.ty[t]);
    const top = v.ty[t] + s.h * v.ts[t] * 0.72, lc = LEAFC[s.id] || [0.16, 0.34, 0.07];
    if (s.id !== 'carbonizada') g.parts.leaves(v.tx[t], top, v.tz[t], s.crown * v.ts[t] * 0.6, lc, 5, v.ty[t], s.id === 'ipe' ? 'petal' : 'leaf0');
    bus.emit('chop', { x: p.x, y: p.y, z: p.z, k: s.id, soft, left: Math.max(0, rec[0] / max), big: s.r > 0.35 });
    if (rec[0] <= 0) this.fell(t, d);
    return rec[0] / max;
  }
  // Contorno do tronco na altura do corte e nas bordas do maior entalhe possível
  outline(t) {
    const v = this.v, G = (this.outs ??= new Map());
    let o = G.get(t);
    if (o?.sc === v.ts[t]) return o;
    if (G.size > 40) G.clear();
    const sc = v.ts[t], c = CUT / sc, r = this.sp(t).r, y = [c, c - 0.25 / sc - r * 0.3, c + 0.25 / sc + r * 0.3];
    G.set(t, (o = { sc, y, S: sliceTrunk(v.geo[v.tk[t]][0], y) }));
    return o;
  }
  // Distância do eixo da árvore até a casca na direção a (ângulo do mundo, do tronco para fora)
  girth(t, a, n = 0) {
    const v = this.v, q = a - v.ta[t];
    return (across(this.outline(t).S[n], 0, 0, Math.sin(q), Math.cos(q))?.[1] ?? this.sp(t).r) * v.ts[t];
  }
  // De um ponto do mundo, olhando na direção a: quanto falta até a casca na altura do corte
  toBark(t, x, z, a) {
    const v = this.v, sc = v.ts[t], c = Math.cos(v.ta[t]), s = Math.sin(v.ta[t]), dx = (x - v.tx[t]) / sc, dz = (z - v.tz[t]) / sc, q = a - v.ta[t];
    const h = across(this.outline(t).S[0], dx * c - dz * s, dx * s + dz * c, Math.sin(q), Math.cos(q));
    return h ? h[0] * sc : null;
  }
  // Cada lado golpeado abre o próprio entalhe, no máximo dois. r = [vida, direção 1, dano no 2º, direção 2]
  side(r, a) {
    const p = Math.abs(angDiff(r[1], a));
    if (p < SIDE) return 0;
    return r[3] === undefined || Math.abs(angDiff(r[3], a)) < p ? 1 : 0;
  }
  // Fundo do entalhe n, em metros a partir da casca
  deep(t, r, n) {
    const a = r[n ? 3 : 1];
    if (a === undefined) return 0;
    const max = this.sp(t).hp * this.v.ts[t], b = r[2] || 0;
    return (this.girth(t, a) + this.girth(t, a + Math.PI)) * 0.72 * clamp((n ? b : max - r[0] - b) / max) + 0.02;
  }
  // Quanto a lâmina já entra na madeira para quem bate vindo da direção a
  cutDepth(t, a) {
    const r = this.hp.get(t);
    if (!r) return 0;
    const n = this.side(r, a);
    return Math.abs(angDiff(r[n ? 3 : 1] ?? a + 3, a)) < SIDE ? this.deep(t, r, n) : 0;
  }
  notch(h, rec) {
    const v = this.v, t = h.i, sc = v.ts[t], o = this.outline(t), N = h.u.uNotch.value, D = [0, 1, 0, 1], G = h.u.uGir.value;
    for (const n of [0, 1]) {
      const a = rec[n ? 3 : 1], d = this.deep(t, rec, n), w = d / 0.72, H = 0.05 + 0.2 * clamp(w * 1.5) * clamp(w / 0.6) + w * 0.125;
      N[n * 4 + 3] = a === undefined ? 0 : 1;
      if (a === undefined) continue;
      N[n * 4] = (this.girth(t, a) - d) / sc;
      N[n * 4 + 1] = d / H;
      N[n * 4 + 2] = (H + 0.05) / sc;
      D[n * 2] = Math.sin(a - v.ta[t]);
      D[n * 2 + 1] = Math.cos(a - v.ta[t]);
    }
    h.u.uNotchD.value.set(...D);
    h.u.uGirY.value.set(o.y[0], o.y[1], 1 / (o.y[2] - o.y[1]));
    // Raiz que nasce logo abaixo do corte não conta como tronco
    for (let i = 0; i < 24; i++) {
      const q = (i / 24) * TAU + v.ta[t], m = this.girth(t, q) * 1.2;
      for (const n of [0, 1]) G[i * 2 + n] = Math.min(m, this.girth(t, q, n + 1)) / sc;
    }
  }

  profile(k) {
    return (this.prof ??= [])[k] ?? (this.prof[k] = trunkProfile(this.v.geo[k][0], SPECIES[k].h * 0.86));
  }
  // Superfície da madeira da espécie, com o relevo e a base dos galhos
  casca(k) {
    return ((this.cas ??= [])[k] ??= new Casca(this.v.geo[k][0], this.profile(k)));
  }
  // Colisores do tronco entre duas alturas (espaço local já escalado)
  trunkCols(k, sc, y0, y1, shift = 0, dens = 260) {
    const P = this.profile(k), out = [], n = Math.max(1, Math.min(5, Math.round((y1 - y0) / (SPECIES[k].h * 0.18))));
    const at = (y) => {
      let i = 0;
      while (i < P.length - 2 && P[i + 1].y < y) i++;
      const a = P[i], b = P[Math.min(P.length - 1, i + 1)], f = clamp((y - a.y) / Math.max(1e-3, b.y - a.y));
      return [(a.x + (b.x - a.x) * f) * sc, (y - shift) * sc, (a.z + (b.z - a.z) * f) * sc, (a.r + (b.r - a.r) * f) * sc];
    };
    for (let i = 0; i < n; i++) {
      const a = at(y0 + ((y1 - y0) * i) / n), b = at(y0 + ((y1 - y0) * (i + 1)) / n), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), r = Math.max(0.04, (a[3] + b[3]) / 2);
      _q.setFromUnitVectors(_y, _v.set(dx / L, dy / L, dz / L));
      out.push(RAPIER.ColliderDesc.cylinder(L / 2, r).setTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setFriction(0.9).setRestitution(0.08).setDensity(dens));
    }
    return out;
  }

  fell(t, d) {
    const g = this.g, v = this.v, s = this.sp(t), k = v.tk[t], sc = v.ts[t], c = CUT / sc;
    const x = v.tx[t], y = v.ty[t], z = v.tz[t], ya = v.ta[t], seed = v.te[t], snow = v.tw[t];
    this.unhero(t, 1);
    this.hp.delete(t);
    this.cutDay.set(t, g.time.total / 24);
    this.stT = 0;
    // A parte de cima vira um corpo rígido preso por uma dobradiça na altura do corte
    const geo = clipTree(v.geo[k][0], c, 1e4), m = this.add(geo, this.mat(), true);
    m.scale.setScalar(sc);
    m.material.uniforms.uHero.value.set(seed, snow, 0, 0);
    const top = this.profile(k).at(-1).y, desc = this.trunkCols(k, sc, c + s.r * 1.35, top);
    const cr = s.crown * sc;
    desc.push(RAPIER.ColliderDesc.ball(cr * 0.24).setTranslation(this.profile(k).at(-1).x * sc, top * sc, this.profile(k).at(-1).z * sc).setDensity(24).setFriction(1).setRestitution(0.02));
    const q = [0, Math.sin(ya / 2), 0, Math.cos(ya / 2)];
    const body = g.phys.addBody({ mesh: m, desc, pos: [x, y, z], rot: q, kind: 'log', adamp: 0.16, damp: 0.02, float: { pts: [0.15, 0.4, 0.65, 0.9].map((f) => [0, (c + (top - c) * f) * sc, 0]), r: s.r * sc, reach: top * sc + 2, dens: 0.6 } });
    const base = g.phys.rw.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }));
    // Eixo horizontal perpendicular à queda, no espaço da árvore
    const wx = d.z, wz = -d.x, ca = Math.cos(-ya), sa = Math.sin(-ya), ax = { x: ca * wx + sa * wz, y: 0, z: -sa * wx + ca * wz };
    const an = { x: 0, y: CUT, z: 0 }, j = g.phys.rw.createImpulseJoint(RAPIER.JointData.revolute(an, an, ax), base, body.rb, true);
    j.setContactsEnabled?.(false);
    const L = { t, k, sc, y0: c, y1: top, bare: false, segs: Math.max(1, s.logs), body, m, geo, seed, snow, len: top - c, prog: 0, need: s.logs ? 2 : 1 };
    body.log = L;
    this.falling.add({ L, base, j, w: { x: wx, z: wz }, d: { x: d.x, z: d.z }, t: 0, ang: 0, hit: false, x, y, z });
    this.logs.add(L);
    g.stats.trees++;
    bus.emit('treeFall', { x, y: y + 1, z, t, k: s.id, big: s.r > 0.35, h: s.h * sc });
  }

  updateFall(f, dt) {
    const g = this.g, L = f.L, rb = L.body.rb, s = SPECIES[L.k];
    f.t += dt;
    if (this.away(L, g.player.ctrl.pos) > 40) return this.settle(f);
    const q = rb.rotation();
    _q.set(q.x, q.y, q.z, q.w);
    _v.set(0, 1, 0).applyQuaternion(_q);
    const ang = Math.acos(clamp(_v.y, -1, 1)), av = rb.angvel(), sp = av.x * f.w.x + av.z * f.w.z;
    // Empurrão inicial: a gravidade assume quando a árvore se inclina
    if (f.j && ang < 0.35 && f.t < 7) {
      const w = 0.10 + f.t * 0.16;
      if (sp < w) rb.setAngvel({ x: f.w.x * w, y: 0, z: f.w.z * w }, true);
    }
    L.m.material.uniforms.uHero.value.z = clamp(sp * 0.9);
    const top = L.y1 * L.sc, p = L.m.position;
    // Quem estiver embaixo é atingido
    if (sp > 0.45 && !f.hurt) {
      const c = g.player.ctrl.pos, rx = c.x - p.x, ry = c.y + 1 - p.y, rz = c.z - p.z, u = clamp(rx * _v.x + ry * _v.y + rz * _v.z, 0, top), dx = rx - _v.x * u, dy = ry - _v.y * u, dz = rz - _v.z * u;
      if (u > CUT + 0.4 && dx * dx + dy * dy + dz * dz < (s.r * L.sc + 0.75) ** 2) {
        f.hurt = true;
        g.combat.hurt(18 + sp * u * 3.2, f.x, f.z, { kind: 'arvore', knock: 5 });
      }
      g.wild?.crush(p, _v, top, s.r * L.sc + 0.6, sp);
    }
    // Pancada no chão: velocidade cai de repente
    if (!f.hit && f.t > 0.4 && ((f.sp > 0.5 && sp < f.sp * 0.55) || (ang > 1.2 && sp < 0.12))) {
      f.hit = true;
      const E = clamp(f.sp * top * 0.06, 0.15, 1.4), lc = LEAFC[s.id] || [0.16, 0.34, 0.07];
      for (let i = 1; i <= 5; i++) {
        const u = (top * i) / 5, x = p.x + _v.x * u, z = p.z + _v.z * u, y = g.world.heightAt(x, z);
        if (g.world.waterLevel(x, z) > y + 0.1) g.parts.splash(x, g.world.waterLevel(x, z), z, E * 1.4);
        else g.parts.dust(x, y, z, g.soil(x, z), 1 + E * 1.6);
      }
      if (s.id !== 'carbonizada') g.parts.leaves(p.x + _v.x * top, p.y + _v.y * top + 0.6, p.z + _v.z * top, s.crown * L.sc * 0.7, lc, 34, g.world.heightAt(p.x + _v.x * top, p.z + _v.z * top), s.id === 'ipe' ? 'petal' : 'leaf0');
      const c = g.player.ctrl.pos, dd = Math.hypot(c.x - p.x - _v.x * top * 0.5, c.z - p.z - _v.z * top * 0.5);
      g.player.cam.shake(E * clamp(1.15 - dd / 34));
      bus.emit('treeImpact', { x: p.x + _v.x * top * 0.6, y: p.y, z: p.z + _v.z * top * 0.6, e: E, big: s.r > 0.35 });
    }
    f.sp = sp;
    // Presa em outra árvore: depois de um instante escorrega e segue caindo
    if (!L.slip && ang > 0.12 && ang < 1.25 && f.t > 1.2 && Math.abs(sp) < 0.12 && (f.stuck = (f.stuck || 0) + dt) > 0.8) {
      L.slip = true;
      f.hit = false;
      for (const k of L.body.cols) k.setCollisionGroups(GROUP.FALL);
      rb.wakeUp();
    }
    if (f.j && (ang > 1.22 || f.t > 9)) {
      g.phys.rw.removeImpulseJoint(f.j, true);
      f.j = null;
    }
    const lv = rb.linvel();
    // Encostada em outra árvore ainda não terminou de cair
    if (f.t > 2.5 && f.hit && (ang > 1.05 || L.slip) && (rb.isSleeping() || (Math.hypot(lv.x, lv.y, lv.z) < 0.12 && Math.abs(sp) < 0.08 && (f.calm = (f.calm || 0) + dt) > 0.7)) || f.t > 14) {
      this.release(f);
      L.m.material.uniforms.uHero.value.z = 0;
      L.rest = true;
    }
  }

  // Distância no chão entre o jogador e o ponto mais próximo do tronco
  away(L, p) {
    const o = L.m.position, e = this.at(L, L.y1, _e), dx = e.x - o.x, dz = e.z - o.z, k = clamp(((p.x - o.x) * dx + (p.z - o.z) * dz) / (dx * dx + dz * dz || 1));
    return Math.hypot(p.x - o.x - dx * k, p.z - o.z - dz * k);
  }
  release(f) {
    const w = this.g.phys.rw;
    if (f.j) w.removeImpulseJoint(f.j, true);
    f.j = null;
    w.removeRigidBody(f.base);
    this.falling.delete(f);
  }
  // Onde o tronco repousa quando a queda termina: gira na altura do corte até encostar no terreno
  lying(f) {
    const L = f.L, w = this.g.world, len = L.y1 * L.sc - CUT;
    let a = 0.6;
    for (; a < 2.1; a += 0.02) {
      let hit = false;
      for (const k of [0.35, 0.55, 0.75, 1]) {
        const u = len * k * Math.sin(a), y = f.y + CUT + len * k * Math.cos(a);
        if (y < w.heightAt(f.x + f.d.x * u, f.z + f.d.z * u) + 0.3) hit = true;
      }
      if (hit) break;
    }
    const q = _q.setFromAxisAngle(_v.set(f.w.x, 0, f.w.z).normalize(), a).multiply(_r.setFromAxisAngle(_y, this.v.ta[L.t])), o = _e.set(0, -CUT, 0).applyQuaternion(_q);
    return [[f.x + o.x, f.y + CUT + o.y, f.z + o.z], [q.x, q.y, q.z, q.w]];
  }
  // Ninguém por perto para ver o fim da queda: deita o tronco e encerra
  settle(f) {
    const L = f.L;
    this.release(f);
    L.body.place(...this.lying(f));
    L.m.material.uniforms.uHero.value.z = 0;
    L.rest = true;
  }

  // Refaz malha e colisores do tronco caído mantendo a posição
  rebuild(L) {
    const g = this.g, p = L.body.rb.translation(), q = L.body.rb.rotation(), v = this.v;
    g.phys.removeBody(L.body);
    L.m.geometry.dispose();
    L.m.geometry = clipTree(v.geo[L.k][0], L.y0, L.bare ? L.y1 : 1e4, { bare: L.bare });
    const desc = this.trunkCols(L.k, L.sc, L.y0, L.y1);
    if (!L.bare) {
      const e = this.profile(L.k).at(-1);
      desc.push(RAPIER.ColliderDesc.ball(SPECIES[L.k].crown * L.sc * 0.24).setTranslation(e.x * L.sc, e.y * L.sc, e.z * L.sc).setDensity(24));
    }
    L.body = g.phys.addBody({ mesh: L.m, desc, pos: [p.x, p.y, p.z], rot: [q.x, q.y, q.z, q.w], kind: 'log', group: L.slip ? GROUP.FALL : undefined, adamp: 0.5, damp: 0.1, float: { pts: [0.15, 0.4, 0.65, 0.9].map((f) => [0, (L.y0 + (L.y1 - L.y0) * f) * L.sc, 0]), r: SPECIES[L.k].r * L.sc, reach: L.y1 * L.sc + 2, dens: 0.6 } });
    L.body.log = L;
  }
  at(L, y, out) {
    return out.set(0, y * L.sc, 0).applyQuaternion(L.m.quaternion).add(L.m.position);
  }

  // Machado no tronco caído: primeiro limpa a copa, depois corta toras da ponta para a base
  cutLog(L, p, d, pow) {
    const g = this.g, s = SPECIES[L.k];
    if (!L.rest) return null;
    L.prog += pow;
    g.parts.chips(p.x, p.y, p.z, -d.x, -d.z, [0.62, 0.42, 0.22], 8, g.world.heightAt(p.x, p.z));
    bus.emit('chop', { x: p.x, y: p.y, z: p.z, k: s.id, log: true, left: 0.5 });
    if (!L.bare) {
      const e = this.at(L, L.y1, _v);
      g.parts.leaves(e.x, e.y + 0.5, e.z, s.crown * L.sc * 0.5, LEAFC[s.id] || [0.16, 0.34, 0.07], 8, g.world.heightAt(e.x, e.z), s.id === 'ipe' ? 'petal' : 'leaf0');
      if (L.prog < L.need) return { left: 1 - L.prog / L.need, what: 'copa' };
      L.prog = 0;
      L.bare = true;
      const list = (CROWN[s.id] || []).map(([id, a, b]) => [id, roll(a, b)]);
      const ex = e.clone();
      // Galhos e frutos caem onde estava a copa
      const small = list.map(([id, n]) => [id, Math.min(n, 3)]);
      g.drops.scatter(small, ex.x, ex.y + 0.5, ex.z, Math.min(1.6, s.crown * L.sc * 0.4), 2);
      let rest = '';
      for (const [id, n] of list) if (n > 3) {
        const l = g.inv.add(id, n - 3);
        if (l) g.drops.toss(id, l);
        rest = id;
      }
      bus.emit('crownCut', { x: ex.x, y: ex.y, z: ex.z, rest });
      if (!s.logs) this.vanish(L);
      else this.rebuild(L);
      return { left: 0, what: 'copa', done: true };
    }
    const need = 1.6 + s.r * L.sc * 4;
    if (L.prog < need) return { left: 1 - L.prog / need, what: 'tora' };
    L.prog = 0;
    this.sever(L);
    return { left: 0, what: 'tora', done: true };
  }
  vanish(L) {
    this.logs.delete(L);
    this.g.phys.removeBody(L.body);
    this.drop(L.m);
    L.m.geometry.dispose();
    if (L.m.material !== this.logMat) L.m.material.dispose();
  }
  sever(L) {
    const g = this.g, s = SPECIES[L.k], len = (L.y1 - L.y0) / L.segs, a = L.y1 - len, b = L.y1, v = this.v;
    const mid = this.at(L, (a + b) / 2, new Vector3()), q = L.m.quaternion;
    const geo = clipTree(v.geo[L.k][0], a, b, { bare: true, shift: (a + b) / 2 }), m = this.add(geo, this.logMat, false);
    m.scale.setScalar(L.sc);
    const desc = this.trunkCols(L.k, L.sc, a, b, (a + b) / 2);
    L.segs--;
    if (L.segs <= 0) this.vanish(L);
    else {
      L.y1 = a;
      this.rebuild(L);
    }
    const h = (len * L.sc) / 2;
    const body = g.phys.addBody({ mesh: m, desc, pos: [mid.x, mid.y + 0.04, mid.z], rot: [q.x, q.y, q.z, q.w], vel: [rnd(-0.5, 0.5), 0.9, rnd(-0.5, 0.5)], ang: [rnd(-0.4, 0.4), rnd(-0.5, 0.5), rnd(-0.4, 0.4)], kind: 'tora', adamp: 0.45, float: { pts: [[0, -h * 0.7, 0], [0, 0, 0], [0, h * 0.7, 0]], r: Math.max(0.08, s.r * L.sc * 0.8), reach: h + 1, dens: 0.6 }, impact: 200, info: { mat: 'madeira' } });
    const T = { body, m, k: L.k, n: Math.max(1, Math.round(s.wood * L.sc * 0.9)), a, b, sc: L.sc };
    body.tora = T;
    (this.toras ??= new Set()).add(T);
    bus.emit('logCut', { x: mid.x, y: mid.y, z: mid.z, r: s.r * L.sc });
  }
  takeTora(T) {
    const g = this.g, s = SPECIES[T.k];
    if (!this.toras.has(T)) return false;
    const left = g.inv.add('madeira', T.n);
    if (left === T.n) {
      bus.emit('toast', { t: 'Muito peso para carregar mais lenha.', k: 'warn' });
      return false;
    }
    if (Math.random() < 0.6 && s.id !== 'carbonizada') g.inv.add('casca', roll(1, 2));
    g.grab.add('madeira', T.m.position.x, T.m.position.y, T.m.position.z, T.m.quaternion);
    if (left) T.n = left;
    else this.dropTora(T);
    return true;
  }
  dropTora(T) {
    this.toras.delete(T);
    this.g.phys.removeBody(T.body);
    this.drop(T.m);
    T.m.geometry.dispose();
  }

  // Sacudir para derrubar frutas (uma vez por dia)
  canShake(t) {
    const s = SHAKE[this.sp(t).id];
    return s && this.v.tst[t] !== 1 && this.v.ts[t] > 0.5 && (this.shook.get(t) ?? -9) < Math.floor(this.g.time.total / 24) ? s : null;
  }
  shake(t) {
    const f = this.canShake(t);
    if (!f) return;
    const v = this.v, s = this.sp(t), h = this.hero(t), n = roll(f[1], f[2]);
    h.shake = 1;
    this.shook.set(t, Math.floor(this.g.time.total / 24)); // cada árvore dá frutos uma vez por dia
    const pr = this.profile(v.tk[t]).at(-1), ca = Math.cos(v.ta[t]), sa = Math.sin(v.ta[t]), tx = v.tx[t] + (ca * pr.x + sa * pr.z) * v.ts[t], tz = v.tz[t] + (-sa * pr.x + ca * pr.z) * v.ts[t], y = v.ty[t] + pr.y * v.ts[t] - 0.4;
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), r = 0.35 + v.treeRadius(t) + rnd(0.4);
      this.g.drops.spawn(f[0], 1, tx + Math.cos(a) * r, y, tz + Math.sin(a) * r, [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6]);
    }
    if (s.id !== 'carbonizada') this.g.parts.leaves(tx, y + 0.8, tz, s.crown * v.ts[t] * 0.5, LEAFC[s.id] || [0.16, 0.34, 0.07], 8, v.ty[t]);
    bus.emit('treeShake', { x: v.tx[t], y: v.ty[t] + 2, z: v.tz[t] });
  }

  stump(t) {
    const v = this.v, k = v.tk[t], c = Math.round((CUT / v.ts[t]) * 50) / 50, key = k + ':' + c;
    if (!this.sgeo.has(key)) this.sgeo.set(key, clipTree(v.geo[k][0], -1e4, c));
    const m = this.add(this.sgeo.get(key), this.logMat, false);
    m.position.set(v.tx[t], v.ty[t], v.tz[t]);
    m.rotation.y = v.ta[t];
    m.scale.setScalar(v.ts[t]);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    m.updateMatrixWorld(true);
    return m;
  }

  provide(p, add) {
    const g = this.g;
    if (this.toras) for (const T of this.toras) {
      const q = T.m.position, d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < 9) add({ x: q.x, y: q.y + 0.15, z: q.z, r: 2.4, text: `Recolher lenha ×${T.n}`, item: 'madeira', pr: 0.15, clip: 'pick', seq: 1, fn: () => this.takeTora(T) });
    }
    if (g.held?.tool?.kind === 'axe') return;
    this.v.treesNear(p.x, p.z, 2.2, (t, d2) => {
      const f = this.v.tst[t] !== 1 && this.canShake(t);
      if (f && d2 < (this.v.treeRadius(t) + 1.25) ** 2) add({ x: this.v.tx[t], y: this.v.ty[t] + 1.35, z: this.v.tz[t], r: 2.6, text: `Sacudir (${ITEMS[f[0]].name})`, item: f[0], pr: -0.4, clip: 'reach', fn: () => this.shake(t) });
    });
  }

  update(dt) {
    const g = this.g, v = this.v, p = g.player.ctrl.pos;
    for (const f of [...this.falling]) this.updateFall(f, dt);
    for (const [t, h] of this.heroes) {
      h.t -= dt;
      h.shake = Math.max(0, h.shake - dt * 2.4);
      h.u.uHero.value.z = h.shake;
      // Câmera no espaço da árvore, usada pelo entalhe
      _v.copy(g.camera.position).sub(h.m.position).applyAxisAngle(_y, -v.ta[t]).divideScalar(v.ts[t]);
      h.u.uCamL.value.copy(_v);
      if (h.t < 0 && (!this.hp.has(t) || (h.m.position.x - p.x) ** 2 + (h.m.position.z - p.z) ** 2 > 45 * 45)) this.unhero(t, 0);
    }
    for (const L of [...this.logs]) {
      if (L.body.gone) {
        this.vanish(L);
        continue;
      }
      const d = L.m.position.distanceToSquared(g.camera.position);
      L.m.visible = d < 160 * 160;
      if (L.rest) L.body.freeze(this.away(L, p) > FREEZE);
      if (d < 400) for (const f of [0.2, 0.5, 0.8]) {
        this.at(L, L.y0 + (L.y1 - L.y0) * f, _v);
        g.trample.press(_v.x, _v.z, 0.75, 0.95);
      }
    }
    if (this.toras) for (const T of [...this.toras]) {
      if (T.body.gone) {
        this.dropTora(T);
        continue;
      }
      const q = T.m.position;
      T.m.visible = q.distanceToSquared(g.camera.position) < 120 * 120;
      T.body.freeze((q.x - p.x) ** 2 + (q.z - p.z) ** 2 > FREEZE * FREEZE);
    }
    // Tocos visíveis e árvores marcadas perto do jogador
    this.stT -= dt;
    if (this.stT <= 0) {
      this.stT = 1.2;
      for (const [t] of this.cutDay) {
        const d = (v.tx[t] - p.x) ** 2 + (v.tz[t] - p.z) ** 2, on = d < 90 * 90 && v.tst[t] === 1;
        if (on && !this.stumps.has(t)) this.stumps.set(t, this.stump(t));
        else if (!on && this.stumps.has(t)) {
          this.drop(this.stumps.get(t));
          this.stumps.delete(t);
        }
      }
      for (const [t, r] of this.hp) if (!this.heroes.has(t) && v.tst[t] === 0 && (v.tx[t] - p.x) ** 2 + (v.tz[t] - p.z) ** 2 < 32 * 32) this.notch(this.hero(t), r);
    }
  }
  // Toco embaixo de um piso sai do chão de vez
  enterra(x, z, r) {
    const v = this.v;
    v.treesNear(x, z, r + 1, (t, q) => {
      if (v.tst[t] !== 1 || q > (r + v.treeRadius(t)) ** 2) return;
      v.setTree(t, 3);
      if (!this.stumps.has(t)) return;
      this.drop(this.stumps.get(t));
      this.stumps.delete(t);
    });
  }
  // Rebrota: depois de cinco dias o toco vira muda e cresce até o décimo primeiro
  daily(day) {
    const v = this.v, p = this.g.player.ctrl.pos;
    for (const [t, d] of [...this.cutDay]) {
      const age = day - d;
      if (age < 5) continue;
      // Debaixo de uma casa nada brota: o prazo recomeça quando ela sair
      if (this.g.build.blocks(v.tx[t], v.tz[t], 1.5)) {
        this.cutDay.set(t, day - 4.9);
        continue;
      }
      if (v.tst[t] === 1 && (v.tx[t] - p.x) ** 2 + (v.tz[t] - p.z) ** 2 < 1600 && age < 9) continue;
      if (this.stumps.has(t)) {
        this.drop(this.stumps.get(t));
        this.stumps.delete(t);
      }
      const full = v.grown.get(t) ?? v.ts[t], f = clamp((age - 4) / 7);
      if (f >= 1) {
        this.cutDay.delete(t);
        // O tronco esquecido na mata já virou terra
        for (const L of [...this.logs]) if (L.t === t && L.rest && this.away(L, p) > 60) this.vanish(L);
      }
      v.setTreeScale(t, full * (f >= 1 ? 1 : 0.25 + 0.75 * f));
      this.g.phys.refresh();
    }
  }
  save() {
    const r = (v) => +v.toFixed(3);
    const logs = [];
    const put = (L, p, q) => logs.push([L.t, r(L.sc), r(L.y1), L.bare ? 1 : 0, L.segs, r(L.seed), ...p.map(r), ...q.map(r)]);
    for (const L of this.logs) if (L.rest) put(L, L.m.position.toArray(), L.m.quaternion.toArray());
    // Árvore ainda caindo é guardada já deitada
    for (const f of this.falling) put(f.L, ...this.lying(f));
    const toras = [];
    if (this.toras) for (const T of this.toras) toras.push([T.k, r(T.sc), r(T.a), r(T.b), T.n, ...T.m.position.toArray().map(r), ...T.m.quaternion.toArray().map(r)]);
    return { hp: [...this.hp].map(([t, h]) => [t, ...h.map(r)]), cut: [...this.cutDay].map(([t, d]) => [t, r(d)]), shook: [...this.shook], logs, toras };
  }
  clear() {
    for (const f of [...this.falling]) this.release(f);
    for (const L of [...this.logs]) this.vanish(L);
    if (this.toras) for (const T of [...this.toras]) this.dropTora(T);
    for (const t of [...this.heroes.keys()]) this.unhero(t, 0);
    for (const m of this.stumps.values()) this.drop(m);
    this.stumps.clear();
    for (const t of this.cutDay.keys()) this.v.setTreeScale(t, this.v.grown.get(t) ?? this.v.ts[t]);
    this.hp.clear();
    this.cutDay.clear();
    this.shook.clear();
  }
  load(d) {
    this.clear();
    if (!d) return;
    // Só entram registros feitos inteiramente de números e que apontam para uma árvore que existe
    const v = this.v, nt = v.nt, linha = (n, m = nt) => (q) => Array.isArray(q) && q.length >= n && q.every((e) => typeof e === 'boolean' || Number.isFinite(e)) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < m && q.slice(1).every((e) => Math.abs(e) < 1e5);
    for (const [t, d0] of list(d.cut, linha(2))) {
      const age = Math.max(0, this.g.time.total / 24 - d0), f = clamp((age - 4) / 7);
      this.cutDay.set(t, this.g.time.total / 24 - age);
      if (age < 5) v.setTree(t, 1);
      else v.setTreeScale(t, v.ts[t] * (0.25 + 0.75 * f));
    }
    for (const [t, h, a, b, a2] of list(d.hp, linha(3))) this.hp.set(t, a2 === undefined ? [h, a, 0] : [h, a, Math.max(0, b), a2]);
    this.shook = new Map(list(d.shook, linha(2)));
    for (const [t, sc, y1, bare, segs, seed, x, y, z, a, b, c, w] of list(d.logs, linha(13))) {
      if (!(sc > 0.05 && sc < 9)) continue;
      const k = v.tk[t], m = this.add(clipTree(v.geo[k][0], CUT / sc, 1e4), this.mat(), true), s = SPECIES[k];
      m.scale.setScalar(sc);
      m.material.uniforms.uHero.value.set(seed, 0, 0, 0);
      const L = { t, k, sc, y0: CUT / sc, y1, bare: !!bare, segs, m, seed, snow: 0, prog: 0, need: s.logs ? 2 : 1, rest: true };
      L.body = this.g.phys.addBody({ mesh: m, desc: [RAPIER.ColliderDesc.ball(0.1)], pos: [x, y, z], rot: [a, b, c, w], kind: 'log' });
      this.logs.add(L);
      this.rebuild(L);
    }
    for (const [k, sc, a, b, n, x, y, z, q0, q1, q2, q3] of list(d.toras, linha(12, v.geo.length))) {
      if (!(sc > 0.05 && sc < 9 && b > a)) continue;
      const m = this.add(clipTree(v.geo[k][0], a, b, { bare: true, shift: (a + b) / 2 }), this.logMat, false), h = ((b - a) * sc) / 2;
      m.scale.setScalar(sc);
      const body = this.g.phys.addBody({ mesh: m, desc: this.trunkCols(k, sc, a, b, (a + b) / 2), pos: [x, y, z], rot: [q0, q1, q2, q3], kind: 'tora', adamp: 0.45, float: { pts: [[0, -h * 0.7, 0], [0, 0, 0], [0, h * 0.7, 0]], r: Math.max(0.08, SPECIES[k].r * sc * 0.8), reach: h + 1, dens: 0.6 }, info: { mat: 'madeira' } });
      const T = { body, m, k, n, a, b, sc };
      body.tora = T;
      (this.toras ??= new Set()).add(T);
    }
    this.stT = 0;
  }
}
const _v = new Vector3(), _e = new Vector3(), _y = new Vector3(0, 1, 0), _q = new Quaternion(), _r = new Quaternion();
