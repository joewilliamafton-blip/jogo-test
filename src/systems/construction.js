// Construção: prévia no terreno, validação, encaixe de cercas, fogo com combustível, armazenamento, água da chuva e abrigo.
import { ORDER } from '../render/order.js';
import { Mesh, Matrix4, Vector3, Quaternion, DoubleSide } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { makeMat, propMat } from '../render/materials.js';
import { vegMat, vegU } from '../world/veg-material.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { buildGeo } from './build-models.js';
import { BUILDS, CASA, ITEMS, RECIPES } from './items.js';
import { Casa } from './house.js';
import { Inventory } from './inventory.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { clamp, damp, list, num, rnd } from '../utils/math.js';

const box = (hx, hy, hz, x, y, z, rz = 0) => ({ t: 'box', hx, hy, hz, x, y, z, rz });
const cyl = (h, r, x, y, z) => ({ t: 'cyl', h, r, x, y, z });
const POSTS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => cyl(0.7, 0.05, x * 0.64, 0.7, z * 0.64));
// align: acompanha a inclinação do chão. half: caixa de teste de espaço livre
const DEF = {
  fogueira: { parts: ['fogueira', 'lenha'], cols: [cyl(0.07, 0.5, 0, 0.05, 0)], thin: 1, align: 1, half: [0.5, 0.35, 0.5], fire: { max: 900, rate: 1, y: 0.26, r: 20, c: [17, 6.3, 1.6], heat: 1, s: 1 }, start: 200 },
  cama: { parts: ['cama'], leaf: 1, cols: [box(0.5, 0.06, 1.0, 0, 0.07, 0)], thin: 1, align: 1, half: [0.5, 0.35, 1.0] },
  abrigo: { parts: ['abrigo'], leaf: 1, cols: [box(0.05, 1.08, 1.36, -0.63, 0.90, 0, -0.60), box(0.05, 1.08, 1.36, 0.63, 0.90, 0, 0.60), box(0.62, 0.55, 0.05, 0, 0.55, -1.3)], half: [1.0, 0.7, 1.25], roof: [1.05, 1.35, 1.8] },
  caixa: { parts: ['caixa', 'tampa'], cols: [box(0.46, 0.25, 0.28, 0, 0.25, 0)], align: 1, half: [0.46, 0.25, 0.3], slots: 20 },
  bancada: { parts: ['bancada'], cols: [box(0.80, 0.44, 0.33, 0, 0.44, 0)], half: [0.8, 0.4, 0.36] },
  forno: { parts: ['forno'], cols: [cyl(0.5, 0.66, 0, 0.45, 0), cyl(0.25, 0.2, 0, 1.18, 0)], half: [0.62, 0.55, 0.7], fire: { max: 900, rate: 0.8, y: 0.30, z: 0.10, r: 11, c: [9.5, 3.3, 0.75], heat: 0.5, s: 0.62, vent: 1.45, inner: 1 }, start: 150 },
  coletor: { parts: ['coletor'], cols: [cyl(0.21, 0.28, 0, 0.21, 0), ...POSTS], half: [0.68, 0.6, 0.68], tank: 20 },
  poste: { parts: ['poste'], cols: [cyl(0.78, 0.07, 0, 0.78, 0)], half: [0.15, 0.6, 0.15], fire: { max: 700, rate: 0.4, y: 1.56, r: 16, c: [9.5, 3.9, 1.1], heat: 0.12, s: 0.55 }, start: 260 },
  cerca: { parts: ['cerca'], cols: [box(1.06, 0.55, 0.07, 0, 0.5, 0)], shear: 1, half: [0.85, 0.4, 0.12] },
};
const inBox = (dx, dy, dz, yaw, hx, hz, h) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return Math.abs(c * dx - s * dz) < hx && Math.abs(s * dx + c * dz) < hz && dy > -0.6 && dy < h;
};
const FUEL = ['madeira', 'galho', 'galhoG', 'carvao', 'casca', 'tabua', 'folhas', 'resina'];

const FUMES = { ...FX.smoke, s0: 0.13, s1: 1.25, a: 0.13, life: 4.2, col: [0.22, 0.21, 0.21] }, STEAMY = { ...FX.smoke, s0: 0.2, s1: 1.7, a: 0.24, life: 4.2, col: [0.62, 0.62, 0.64] };
export class Construction {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.uid = 0;
    this.stamp = 0;
    this.mode = null;
    this.roofs = [];
    this.leafMat = vegMat({ name: 'construcao', hero: true });
    // Lenha em brasa
    this.emberMat = propMat({
      varyings: 'varying float vLy;\n', vert: 'vLy = pos.y; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
      frag: 'float eb = texture2D(uNoise, vWP.xz * 1.7 + vec2(0.0, vWP.y * 2.1)).r; float ek = smoothstep(0.30, 0.02, vLy + (eb - 0.5) * 0.22); s.alb *= mix(1.0, 0.18, ek); s.emis += vec3(5.5, 1.25, 0.16) * ek * smoothstep(0.42, 0.75, eb + 0.12 * sin(uTime * 2.3 + vWP.x * 19.0)) * 1.6;',
    });
    this.ghostU = { uGhost: { value: new Vector3() }, uFA: vegU.uFA };
    this.ghostMat = makeMat({
      name: 'previa', transparent: true, depthWrite: true, unlit: true, side: DoubleSide, uniforms: this.ghostU,
      varyings: 'varying vec2 vUv;\nvarying vec4 vMat;\n', vpars: 'attribute vec4 aMat;', vert: 'vUv = uv; vMat = aMat; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
      fpars: 'uniform vec3 uGhost; uniform sampler2D uFA;',
      frag: 'if (vMat.x < -0.5 && texture2D(uFA, vUv).a < 0.42) discard; float rm = pow(1.0 - abs(dot(ng, V)), 2.0), ln = 0.75 + 0.25 * sin(vWP.y * 60.0 - uTime * 5.0); s.emis = uGhost * (ambient(vec3(0.0, 1.0, 0.0)) * uAmbK * 1.1 + 0.03) * (0.6 + rm * 1.6) * ln; s.alpha = 0.40 + rm * 0.35;',
    });
    this.casa = new Casa(g, this);
  }

  // ---- Modo de posicionamento ----
  start(k, t) {
    if (CASA[k]) return this.casa.start(k, t);
    this.cancel(true);
    const d = DEF[k];
    this.mode = { k, rot: 0, ok: false, why: null, x: 0, y: 0, z: 0, yaw: 0, M: new Matrix4(), m: [] };
    for (const p of d.parts) {
      const m = new Mesh(buildGeo(p), this.ghostMat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = ORDER.PREVIA;
      this.g.scene.add(m);
      this.mode.m.push(m);
    }
    this.mt = 0;
    bus.emit('buildMode', { k });
  }
  rotate(s = 1) {
    if (this.mode?.casa) return this.casa.gira(s);
    if (this.mode) this.mode.rot += s * 0.2618;
  }
  cancel(quiet) {
    if (!this.mode) return;
    for (const m of this.mode.m) this.g.scene.remove(m);
    this.mode = null;
    if (!quiet) bus.emit('buildMode', { k: null });
  }
  // Extremos livres de cercas próximas
  fenceEnd(x, z) {
    let b = null, bd = 1.7;
    for (const f of this.list) if (f.k === 'cerca') for (const s of [-1, 1]) {
      const ex = f.x + Math.cos(f.yaw) * s, ez = f.z - Math.sin(f.yaw) * s, d = Math.hypot(ex - x, ez - z);
      if (d < bd) {
        bd = d;
        b = { x: ex, z: ez };
      }
    }
    return b;
  }
  matrix(k, x, y, z, yaw, out, cave) {
    const d = DEF[k], g = this.g, plano = !cave && this.casa.piso(x, z, y) !== null, H = (a, b) => (plano ? y : cave ? g.caves.floorNear(x + a, z + b, y) ?? y : this.ground(x + a, z + b, y));
    if (d.shear) {
      const c = Math.cos(yaw), s = Math.sin(yaw), a = H(-c, s), b = H(c, -s), k2 = (b - a) / 2;
      return out.set(c, 0, s, x, k2, 1, 0, (a + b) / 2, -s, 0, c, z, 0, 0, 0, 1);
    }
    _q.setFromAxisAngle(_y, yaw);
    if (d.align) {
      const e = Math.max(0.35, d.half[0]);
      _n.set(H(-e, 0) - H(e, 0), 2 * e, H(0, -e) - H(0, e)).normalize();
      _q.premultiply(_q2.setFromUnitVectors(_y, _n));
    }
    return out.compose(_v.set(x, y, z), _q, _one);
  }
  // Altura do piso: casa, terreno ou chão de caverna
  ground(x, z, near) {
    const g = this.g, h = g.world.heightAt(x, z);
    if (!g.player.ctrl.inCave) return this.casa.piso(x, z, near) ?? h;
    const f = g.phys.floor(x, near + 1.2, z, 4);
    return f ? f.y : h;
  }
  check(m) {
    const g = this.g, d = DEF[m.k], b = BUILDS[m.k], w = g.world, p = g.player.ctrl;
    if (!g.inv.has(b.need)) return 'Faltam materiais';
    if (this.list.filter((q) => !q.fixed).length >= 160) return 'Limite de construções atingido';
    const chao = p.inCave ? null : this.casa.chao(m.x, m.z, m.y);
    if (chao) {
      if (m.k === 'fogueira' && ['palha', 'bambu', 'madeira'].includes(chao.t)) return 'Fogo em piso que queima não dá. Use piso de pedra ou de ferro';
      // O móvel inteiro precisa caber no piso
      const [a, , c] = d.half, s = Math.sin(m.yaw), k = Math.cos(m.yaw);
      for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (this.casa.piso(m.x + (a * i * k + c * j * s) * 0.9, m.z + (c * j * k - a * i * s) * 0.9, m.y) !== m.y) return 'Passa da borda do piso';
    } else if (!p.inCave) {
      const l = w.waterLevel(m.x, m.z);
      if (l > m.y - 0.04 || m.y < 0.45) return 'Não dá para construir na água';
      if (w.lavaLevel(m.x, m.z) > -900) return 'Quente demais aqui';
    } else if (!['fogueira', 'cama', 'caixa', 'poste', 'bancada'].includes(m.k)) return 'Só ao ar livre';
    const r = Math.max(0.45, Math.min(b.r, 1.4)), hs = [[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, c]) => this.ground(m.x + a, m.z + c, m.y));
    if (!chao && Math.max(...hs) - Math.min(...hs) > 2 * r * b.slope) return 'Terreno inclinado demais';
    if (Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 0.5) return 'Perto demais de você';
    // Espaço livre: árvores, rochas, ruínas e outras construções
    const [hx, hy, hz] = d.half;
    m.M.decompose(_v, _q, _s);
    _v.y += hy + 0.22;
    const c = g.phys.rw.intersectionWithShape(_v, _q, new RAPIER.Cuboid(hx * 0.92, hy, hz * 0.92), undefined, GROUP.Q_SOLID, undefined, undefined, (k) => {
      const t = g.phys.info.get(k.handle);
      return t && t.type !== 'terrain' && !(m.k === 'cerca' && t.b?.k === 'cerca');
    });
    if (c) return 'Algo está no caminho';
    for (const q of this.list) if (Math.hypot(q.x - m.x, q.z - m.z) < 0.35) return 'Já existe algo aqui';
    if (m.k !== 'cerca' && g.farm.plots.some((q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.6 + b.r * 0.6)) return 'Há um canteiro aqui';
    return null;
  }
  preview(dt) {
    if (this.mode.casa) return this.casa.preview(dt);
    const m = this.mode, g = this.g, c = g.player.ctrl, P = g.player.cam, b = BUILDS[m.k];
    if (g.dead || c.swim) return this.cancel();
    const y = P.yaw + Math.PI;
    let r = b.r + 1.35;
    if (P.k1 > 0.5) r = clamp(1.6 / Math.max(0.12, Math.tan(clamp(-P.pitch + 0.02, 0.05, 1.4))), b.r + 0.55, 4.2);
    let x = c.pos.x + Math.sin(y) * r, z = c.pos.z + Math.cos(y) * r, yaw = y + Math.PI + m.rot;
    if (m.k === 'cerca') {
      yaw = y + m.rot;
      const e = this.fenceEnd(x, z);
      if (e) {
        const a = Math.round(Math.atan2(-(z - e.z), x - e.x) / 0.1309) * 0.1309 + m.rot;
        x = e.x + Math.cos(a);
        z = e.z - Math.sin(a);
        yaw = a;
      }
    }
    m.x = damp(m.x || x, x, 22, dt);
    m.z = damp(m.z || z, z, 22, dt);
    m.yaw = yaw;
    m.y = this.ground(m.x, m.z, c.pos.y);
    this.matrix(m.k, m.x, m.y, m.z, yaw, m.M);
    this.mt -= dt;
    if (this.mt <= 0) {
      this.mt = 0.12;
      m.why = this.check(m);
      m.ok = !m.why;
    }
    this.ghostU.uGhost.value.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2]));
    DEF[m.k].parts.forEach((p, i) => {
      m.m[i].matrix.copy(m.M);
      if (p === 'tampa') m.m[i].matrix.multiply(LID0);
      m.m[i].matrixWorld.copy(m.m[i].matrix);
    });
  }
  confirm() {
    const m = this.mode, g = this.g;
    if (m?.casa) return this.casa.confirm();
    if (!m || g.busy) return;
    m.why = this.check(m);
    if (m.why) {
      m.ok = false;
      bus.emit('buildDeny', { why: m.why });
      return;
    }
    const { k, x, y, z, yaw } = m, need = BUILDS[k].need;
    g.act('build', {
      faceYaw: Math.atan2(x - g.player.ctrl.pos.x, z - g.player.ctrl.pos.z),
      hit: () => {
        if (!g.inv.has(need)) return;
        for (const [id, n] of need) g.inv.take(id, n);
        const b = this.spawn(k, x, y, z, yaw, { grow: 1, cave: g.player.ctrl.inCave });
        for (let i = 0; i < 4; i++) g.parts.dust(x + rnd(-1, 1) * DEF[k].half[0], y, z + rnd(-1, 1) * DEF[k].half[2], g.soil(x, z), 0.8);
        g.stats.built++;
        bus.emit('built', { b, x, y, z, k });
        // Cercas e tochas continuam no modo para colocar em sequência
        if (!(k === 'cerca' || k === 'poste') || !g.inv.has(need)) this.cancel();
      },
    });
  }

  // ---- Objetos prontos ----
  spawn(k, x, y, z, yaw, o = {}) {
    const d = DEF[k], g = this.g, b = { id: o.id || 'b' + ++this.uid, k, x, y, z, yaw, hp: BUILDS[k].hp, fuel: o.fuel ?? d.start ?? 0, lit: false, w: 0, m: [], M: new Matrix4(), t: 0, sm: 0, grow: o.grow ? 0 : 1, fixed: !!o.fixed, cave: o.cave ? 1 : 0, open: 0, seed: rnd(9), wetT: 0 };
    this.matrix(k, x, y, z, yaw, b.M, o.cave);
    b.inv = d.slots ? new Inventory(d.slots, false) : null;
    for (const p of d.parts) {
      const m = new Mesh(buildGeo(p), d.leaf ? this.leafMat : g.itemMat);
      m.matrixAutoUpdate = false;
      cast(m, true, k === 'abrigo');
      m.layers.enable(LAYER_REFL);
      g.scene.add(m);
      b.m.push(m);
    }
    if (d.tank) {
      const m = (b.water = new Mesh(buildGeo('aguaC'), g.itemMat));
      m.matrixAutoUpdate = false;
      m.visible = false;
      g.scene.add(m);
    }
    this.pose(b);
    this.collide(b);
    if (!g.player.ctrl.inCave && !o.cave && this.casa.piso(x, z, y) === null) g.zones.add(b.id, x, z, k === 'cerca' ? 0.35 : k === 'poste' ? 0.3 : Math.max(d.half[0], d.half[2]) + 0.15);
    for (const [id, n] of (b.inv && o.items) || []) b.inv.add(id, n);
    if (b.fixed) b.s0 = this.state(b);
    this.list.push(b);
    this.stamp++;
    return b;
  }
  state(b) {
    const r = (v) => +v.toFixed(3);
    return { h: r(b.hp), f: r(b.fuel), l: b.lit ? 1 : 0, w: r(b.w), i: b.inv ? b.inv.save().s : undefined };
  }
  pose(b) {
    const s = b.grow < 1 ? 0.6 + 0.4 * b.grow + Math.sin(b.grow * Math.PI) * 0.08 : 1;
    DEF[b.k].parts.forEach((p, i) => {
      const M = b.m[i].matrix.copy(b.M);
      if (p === 'tampa') M.multiply(LID0).multiply(_m.makeRotationX(-b.open * 1.75));
      if (s !== 1) M.scale(_v.set(1, s, 1));
      b.m[i].matrixWorld.copy(M);
    });
  }
  collide(b) {
    const d = DEF[b.k];
    b.M.decompose(_v, _q, _s);
    if (d.shear) {
      _q.setFromAxisAngle(_y, b.yaw).multiply(_q2.setFromAxisAngle(_zx, Math.atan(b.M.elements[1])));
      _v.set(b.M.elements[12], b.M.elements[13], b.M.elements[14]);
    }
    const P = _v.clone(), Q = _q.clone();
    this.g.phys.addStatic(b.id, b.x, b.z, 2, (ph, info) => d.cols.map((c) => {
      const o = new Vector3(c.x, c.y, c.z).applyQuaternion(Q).add(P), r = Q.clone();
      if (c.rz) r.multiply(new Quaternion().setFromAxisAngle(_zx, c.rz));
      const D = c.t === 'box' ? RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz) : RAPIER.ColliderDesc.cylinder(c.h, c.r);
      return ph.collider(D.setTranslation(o.x, o.y, o.z).setRotation(r).setFriction(0.85), info, d.thin ? GROUP.THIN : GROUP.STATIC);
    }), { type: 'build', b, mat: b.k === 'forno' ? 'stone' : 'wood' });
  }
  remove(b, back = 0) {
    const g = this.g, i = this.list.indexOf(b);
    if (i < 0) return;
    this.list.splice(i, 1);
    for (const m of [...b.m, b.water]) if (m) {
      uncast(m);
      g.scene.remove(m);
    }
    g.phys.removeStatic(b.id);
    g.zones.remove(b.id);
    this.stamp++;
    if (back) {
      const l = BUILDS[b.k].need.map(([id, n]) => [id.split('|')[0], Math.floor(n * back)]).filter(([, n]) => n > 0);
      if (b.inv) for (const s of b.inv.s) if (s) g.drops.spawn(s.id, s.n, b.x, b.y + 0.4, b.z, [rnd(-1, 1), 2, rnd(-1, 1)], s);
      g.drops.scatter(l, b.x, b.y + 0.4, b.z, 0.4, 1.8);
      for (let q = 0; q < 5; q++) g.parts.dust(b.x + rnd(-0.6, 0.6), b.y, b.z + rnd(-0.6, 0.6), [0.4, 0.33, 0.25], 1);
    }
  }
  blocks(x, z, r) {
    return this.list.some((b) => {
      const d = DEF[b.k].half;
      return Math.hypot(b.x - x, b.z - z) < Math.max(d[0], d[2]) + r * 0.7;
    }) || this.casa.ocupa(x, z, r * 0.7);
  }

  // ---- Fogo ----
  hasFuel() {
    return FUEL.find((id) => this.g.inv.count(id) > 0);
  }
  addFuel(b) {
    const g = this.g, f = DEF[b.k].fire, held = g.inv.held;
    const id = held && FUEL.includes(held.id) ? held.id : this.hasFuel();
    if (!id) return bus.emit('toast', { t: 'Você não tem nada para queimar.', k: 'warn' });
    let n = 0;
    while (b.fuel < f.max - ITEMS[id].fuel * 0.5 && g.inv.count(id) && n < 3) {
      g.inv.take(id, 1);
      b.fuel = Math.min(f.max, b.fuel + ITEMS[id].fuel);
      n++;
    }
    if (n && b.lit) g.parts.burst(8, b.x, b.y + f.y, b.z, 0.2, 0.5, 1.6, FX.ember);
    bus.emit('fuel', { x: b.x, y: b.y, z: b.z, lit: b.lit, n });
  }
  ignite(b) {
    const g = this.g;
    if (b.fuel <= 0) return this.addFuel(b);
    if (!g.equip.lit) {
      const t = ['fibra', 'casca', 'folhas', 'resina'].find((k) => g.inv.count(k));
      if (!t) return bus.emit('toast', { t: 'Precisa de fibra, casca ou folhas secas para acender.', k: 'warn' });
      g.inv.take(t, 1);
    }
    if (g.weather.rain > 0.35 && !this.covered(b.x, b.y, b.z)) return bus.emit('toast', { t: 'A chuva apaga a faísca. Cubra o fogo ou espere.', k: 'warn' });
    this.light(b, true);
  }
  light(b, on) {
    if (b.lit === on) return;
    b.lit = on;
    b.wetT = 0;
    const f = DEF[b.k].fire;
    if (b.k === 'fogueira') b.m[1].material = on ? this.emberMat : this.g.itemMat;
    if (on) this.g.parts.burst(10, b.x, b.y + f.y, b.z, 0.12, 0.4, 1.5, FX.ember);
    else for (let i = 0; i < 5; i++) this.g.parts.smoke(b.x, b.y + f.y, b.z, 0.8, [0.6, 0.6, 0.62]);
    bus.emit(on ? 'fireOn' : 'fireOff', { x: b.x, y: b.y, z: b.z, k: b.k });
  }
  // Calor recebido em um ponto (0..1)
  heatAt(p) {
    let h = 0;
    for (const b of this.list) {
      if (!b.lit) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z);
      if (d < 6) h += DEF[b.k].fire.heat * clamp(1.25 - d / 5) ** 1.5;
    }
    return Math.min(1, h);
  }
  nearFire(x, z, r) {
    return this.list.some((b) => b.lit && (b.x - x) ** 2 + (b.z - z) ** 2 < r * r);
  }
  // O que cada obra oferece agora: bancada sempre, fogo e forno só acesos
  offers(b, st) {
    return st === 'bancada' ? b.k === st : b.lit && (b.k === 'forno' || (st === 'fogo' && b.k === 'fogueira'));
  }
  // Estação mais próxima de um tipo
  station(st, p, r) {
    let o = null;
    for (const b of this.list) if (this.offers(b, st) && Math.abs(b.y - p.y) < 2.5) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d <= r) r = d, o = b;
    }
    return o;
  }
  stationsNear(p, r) {
    return new Set(['bancada', 'fogo', 'forno'].filter((st) => this.station(st, p, r)));
  }
  // Ponto protegido da chuva por abrigo ou telhado de estrutura
  covered(x, y, z) {
    const t = (cx, cy, cz, yaw, hx, hz, h) => inBox(x - cx, y - cy, z - cz, yaw, hx, hz, h);
    for (const b of this.list) {
      const r = DEF[b.k].roof;
      if (r && t(b.x, b.y, b.z, b.yaw, r[0], r[1], r[2])) return true;
    }
    return !!this.roofAt(x, y, z);
  }
  // Interior de uma casa ou de um lugar da ilha que contém o ponto
  roofAt(x, y, z) {
    return this.casa.teto(x, y, z) || this.roofs.find((r) => inBox(x - r.x, y - r.y, z - r.z, r.yaw, r.hx, r.hz, r.h));
  }

  // ---- Interação ----
  provide(p, add) {
    const g = this.g, h = g.held, ham = h?.tool?.kind === 'hammer', s = g.inv.held;
    this.casa.provide(p, add);
    for (const b of this.list) {
      const dx = b.x - p.x, dz = b.z - p.z;
      if (dx * dx + dz * dz > 14 || Math.abs(b.y - p.y) > 1.9) continue;
      const d = DEF[b.k], N = BUILDS[b.k].name, base = { x: b.x, y: b.y + Math.min(0.7, d.half[1]), z: b.z, r: Math.max(d.half[0], d.half[2]) + 1.55 };
      if (ham && !b.fixed) {
        if (b.hp < BUILDS[b.k].hp * 0.9) add({ ...base, text: `Consertar ${N.toLowerCase()}`, item: 'martelo', clip: 'build', pr: 0.3, fn: () => this.repair(b) });
        add({ ...base, key: 'use', text: `Desmontar ${N.toLowerCase()}`, clip: 'build', pr: 0.5, fn: () => {
          bus.emit('dismantle', { x: b.x, y: b.y, z: b.z });
          this.remove(b, 0.6);
        } });
        if (b.k !== 'caixa' && b.k !== 'cama') continue;
      }
      if (d.fire) {
        const f = d.fire, low = b.fuel < f.max * 0.6;
        if (b.fuel <= 1) add({ ...base, text: 'Colocar lenha', item: 'madeira', clip: 'pick', fn: () => this.addFuel(b), off: this.hasFuel() ? null : 'Você não tem nada para queimar.' });
        else if (!b.lit) add({ ...base, text: `Acender ${N.toLowerCase()}`, item: 'tocha', clip: 'ignite', pr: 0.1, fn: () => this.ignite(b) });
        else if (b.k !== 'poste') {
          add({ ...base, text: b.k === 'forno' ? 'Usar o forno' : 'Cozinhar', item: b.k === 'forno' ? 'lingote' : 'peixeA', fn: () => bus.emit('open', { menu: 'craft', st: b.k === 'forno' ? 'forno' : 'fogo' }) });
          if (h?.tool?.cap && s.w > 0 && s.q) add({ ...base, key: 'use', text: 'Ferver a água', item: h.id, off: s.q === 'sal' ? 'Ferver não tira o sal da água do mar.' : null, fn: () => this.boil() });
          else if (low && this.hasFuel()) add({ ...base, key: 'use', text: 'Colocar lenha', clip: 'pick', fn: () => this.addFuel(b) });
          else if (b.k === 'fogueira') add({ ...base, key: 'use', text: 'Sentar', fn: () => g.sit(b) });
        } else add({ ...base, text: low ? 'Alimentar tocha' : 'Apagar tocha', clip: 'pick', fn: () => (low && this.hasFuel() ? this.addFuel(b) : this.light(b, false)) });
      } else if (b.k === 'cama') {
        add({ ...base, text: g.time.night || g.surv.rest < 55 ? 'Dormir' : 'Deitar e salvar', fn: () => g.sleep(b) });
      } else if (b.k === 'caixa') add({ ...base, text: 'Abrir caixa', item: 'caixaI', fn: () => this.openBox(b) });
      else if (b.k === 'bancada') add({ ...base, text: 'Usar bancada', item: 'martelo', fn: () => bus.emit('open', { menu: 'craft', st: 'bancada' }) });
      else if (d.tank) {
        const cap = h?.tool?.cap;
        if (b.w < 1) add({ ...base, text: 'Coletor vazio', off: 'Junta água quando chove. Orvalho rende um pouco por noite.', pr: -0.4 });
        else if (cap && (s.w || 0) < cap) add({ ...base, text: `Encher (${Math.floor(b.w)} de água limpa)`, item: h.id, clip: 'fill', fn: () => {
          const n = Math.min(cap - (s.q ? 0 : s.w || 0), Math.floor(b.w));
          s.w = (s.q ? 0 : s.w || 0) + n;
          s.q = undefined;
          b.w -= n;
          g.inv.changed();
          bus.emit('fill', { x: b.x, y: b.y, z: b.z });
        } });
        else add({ ...base, text: `Beber (${Math.floor(b.w)} de água limpa)`, clip: 'drinkHands', fn: () => {
          b.w -= 1;
          g.surv.drink(24);
          bus.emit('drink', {});
        } });
      }
    }
  }
  // Com o recipiente na mão, ferve direto no fogo, sem abrir a tela de criação
  boil() {
    const e = this.g.craft.craft(RECIPES.find((r) => r.boil));
    if (e) bus.emit('toast', { t: e, k: 'warn' });
  }
  openBox(b) {
    b.opened = true;
    bus.emit('boxOpen', { x: b.x, y: b.y, z: b.z });
    bus.emit('open', { menu: 'box', box: b });
  }
  repair(b) {
    const g = this.g, id = b.k === 'forno' ? 'pedra' : g.inv.count('galho') ? 'galho' : g.inv.count('madeira') ? 'madeira' : 'fibra';
    if (!g.inv.count(id)) return bus.emit('toast', { t: `Precisa de ${ITEMS[id].name.toLowerCase()} para consertar.`, k: 'warn' });
    g.inv.take(id, 1);
    g.inv.use(g.inv.sel, 1);
    b.hp = Math.min(BUILDS[b.k].hp, b.hp + 45);
    bus.emit('repair', { x: b.x, y: b.y, z: b.z });
  }
  hurt(b, n) {
    if (b.fixed) return;
    b.hp -= n;
    this.g.parts.chips(b.x, b.y + 0.5, b.z, 0, 0, [0.5, 0.36, 0.2], 5, b.y);
    if (b.hp <= 0) {
      bus.emit('collapse', { x: b.x, y: b.y, z: b.z, k: b.k });
      bus.emit('toast', { t: `${BUILDS[b.k].name}: desabou.`, k: 'warn' });
      this.remove(b, 0.4);
    }
  }

  // secs: tempo de fogo decorrido; hours: horas do jogo
  update(dt, hours, secs = dt) {
    const g = this.g, W = g.weather, p = g.player.ctrl.pos, parts = g.parts;
    if (this.mode) this.preview(dt);
    this.lights = [];
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], d = DEF[b.k], D = Math.hypot(b.x - p.x, b.z - p.z), vis = D < 220;
      for (const m of b.m) m.visible = vis;
      if (b.grow < 1) {
        b.grow = Math.min(1, b.grow + dt * 3.2);
        this.pose(b);
      }
      if (b.inv) {
        const o = damp(b.open, b.opened ? 1 : 0, 7, dt);
        if (Math.abs(o - b.open) > 1e-4) {
          b.open = o;
          this.pose(b);
        }
      }
      if (d.tank) {
        b.w = clamp(b.w + hours * (W.rain > 0.08 ? W.rain * 9 : g.time.h > 3 && g.time.h < 7 ? 0.5 : 0) - (W.temp > 33 ? hours * 0.15 : 0), 0, d.tank);
        b.water.visible = vis && b.w > 0.3;
        if (b.water.visible) {
          b.water.matrix.copy(b.M).multiply(_m.makeTranslation(0, 0.09 + (b.w / d.tank) * 0.30, 0));
          b.water.matrixWorld.copy(b.water.matrix);
        }
      }
      if (W.wind > 1.15 && !b.fixed && (b.k === 'abrigo' || b.k === 'coletor' || b.k === 'cerca') && b.hp > BUILDS[b.k].hp * 0.25) b.hp -= hours * 6;
      const f = d.fire;
      if (!f || !b.lit) continue;
      b.fuel -= secs * f.rate;
      if (W.rain > 0.3 && !f.inner && !(b.cov ??= this.covered(b.x, b.y, b.z) || !!b.cave)) b.wetT += secs * W.rain;
      else b.wetT = Math.max(0, b.wetT - secs);
      if (b.fuel <= 0 || b.wetT > (b.k === 'poste' ? 70 : 32)) {
        const wet = b.fuel > 0;
        b.fuel = Math.max(0, b.fuel);
        this.light(b, false);
        // Sobra carvão no fundo da fogueira
        if (!wet && b.k === 'fogueira' && Math.random() < 0.7) g.drops.spawn('carvao', 1 + (Math.random() < 0.5 ? 1 : 0), b.x + 0.3, b.y + 0.25, b.z, [0.3, 0.6, 0]);
        if (D < 40) bus.emit('toast', { t: wet ? 'A chuva apagou o fogo.' : 'O fogo se apagou.', k: 'info' });
        continue;
      }
      const k = clamp(b.fuel / 90, 0.35, 1) * (1 - clamp(b.wetT / 40) * 0.6), n = 0.82 + 0.10 * Math.sin(g.t * 11 + b.seed * 9) + 0.08 * Math.sin(g.t * 23.3 + b.seed * 5), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), fz = f.z || 0;
      const fx = b.x + sy * (f.inner ? 0.75 : 0), fzz = b.z + cy * (f.inner ? 0.75 : 0);
      if (D < 90) this.lights.push({ x: fx + Math.sin(g.t * 9 + b.seed) * 0.03, y: b.y + f.y + (f.inner ? 0.15 : 0.8 * f.s), z: fzz + Math.cos(g.t * 7.3) * 0.03, r: f.r, c: [f.c[0] * k * n, f.c[1] * k * n, f.c[2] * k * n], d: D });
      if (D > 75) continue;
      // Chama: na fogueira nasce no meio da lenha; no forno, dentro da boca
      g.flames.fire(b.x + sy * fz, b.y + f.y - (f.inner ? 0.05 : 0.2 * f.s), b.z + cy * fz, f.s * (f.inner ? 0.8 : 1), k, D, { seed: b.seed, wind: f.inner ? 0 : 1 });
      b.t -= dt;
      if (b.t <= 0) {
        b.t = (D < 25 ? 0.05 : 0.11) / parts.k;
        if (Math.random() < 0.14 && D < 40) parts.spawn(b.x + sy * fz, b.y + f.y + 0.15, b.z + cy * fz, rnd(-0.3, 0.3), rnd(1, 2), rnd(-0.3, 0.3), FX.ember);
        // Coluna de fumaça: muitos fiapos finos que se abrem ao subir, mais grossa com lenha molhada
        if (Math.random() < 0.34) parts.spawn(b.x + rnd(-0.08, 0.08), b.y + (f.vent || f.y + 0.95 * f.s), b.z + rnd(-0.08, 0.08), rnd(-0.12, 0.12), rnd(0.8, 1.3), rnd(-0.12, 0.12), W.rain > 0.2 || b.wetT > 4 ? STEAMY : FUMES);
      }
      // Encostar no fogo queima
      if (!f.inner && b.k === 'fogueira' && D < 0.42 && Math.abs(p.y - b.y) < 0.6 && !g.dead) g.surv.tick('burn', dt, 0.6, () => g.surv.damage(4, 'fogo'));
    }
    this.casa.update(dt, hours);
  }
  refreshCover() {
    for (const b of this.list) b.cov = undefined;
  }

  // ---- Persistência ----
  save() {
    const r = (v) => +v.toFixed(3), fx = {};
    for (const b of this.list) if (b.fixed) fx[b.id] = this.state(b);
    return { l: this.list.filter((b) => !b.fixed).map((b) => ({ k: b.k, p: [r(b.x), r(b.y), r(b.z), r(b.yaw)], c: b.cave ? 1 : 0, ...this.state(b) })), fx, h: this.casa.save() };
  }
  load(d) {
    for (const b of [...this.list]) if (!b.fixed) this.remove(b);
    // A casa vem antes: os móveis se apoiam no piso dela
    this.casa.load(d?.h);
    const put = (b, s) => {
      if (Number.isFinite(s.h)) b.hp = clamp(s.h, 1, BUILDS[b.k]?.hp || 999);
      b.fuel = num(s.f, 0, 0, 999);
      b.w = num(s.w, 0, 0, 999);
      if (b.inv) b.inv.load({ s: Array.isArray(s.i) ? s.i : [] });
      if (b.lit) this.light(b, false);
      if (s.l && DEF[b.k].fire) this.light(b, true);
    };
    for (const s of list(d?.l)) if (DEF[s.k] && Array.isArray(s.p) && s.p.length > 3 && s.p.every((v) => Number.isFinite(v) && Math.abs(v) < 3000)) {
      const b = this.spawn(s.k, ...s.p, { cave: s.c });
      put(b, s);
    }
    // As estruturas da ilha voltam ao estado original quando não há registro delas
    for (const b of this.list) if (b.fixed) put(b, d?.fx?.[b.id] || b.s0 || {});
  }
}
const LID0 = new Matrix4().makeTranslation(0, 0.485, -0.30);
const _v = new Vector3(), _s = new Vector3(), _n = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _y = new Vector3(0, 1, 0), _zx = new Vector3(0, 0, 1), _one = new Vector3(1, 1, 1), _m = new Matrix4();
