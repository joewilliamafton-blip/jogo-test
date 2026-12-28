// O avião da abertura em cena: malhas, passageiros, máscaras, bagagem, clarão pelas janelas e nuvens que passam.
import { Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Matrix4, Vector3, Quaternion, Euler, AdditiveBlending, DoubleSide } from 'three';
import { propMat, makeMat, dropMat } from '../render/materials.js';
import { cabinLight } from '../render/cabin-light.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { ORDER } from '../render/order.js';
import { People } from '../render/people.js';
import { Site } from '../world/pois/parts.js';
import { glowMat, glassMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { flareMesh } from '../world/beams.js';
import { plane, screens, screenRect, seatZ, winZ, BINS, ROWS, ROW, FL, PITCH, Z0, Z1, NOSE, CARD } from '../world/pois/plane-set.js';
import { Geo, srgb } from '../utils/geo.js';
import { Rng } from '../utils/noise.js';
import { LAYER as L } from '../render/textures.js';
import { clamp } from '../utils/math.js';

export { seatZ, winZ, FL, ROW, Z0, Z1, NOSE, CARD };
const _p = new Vector3(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(1, 1, 1), _m = new Matrix4(), _n = new Matrix4();
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => _n.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s));

// Acessórios modelados na pose de repouso e presos à cabeça ou ao peito
const ring = (y, rx, rz, z0 = 0, a0 = 0, a1 = Math.PI * 2, n = 20, tilt = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [Math.sin(a) * rx, y + Math.cos(a) * tilt, z0 + Math.cos(a) * rz];
});
const eyeMask = (c) => (add) => add(new Geo().set(srgb(c), L.CLOTH, 0.9).tube(ring(1.712, 0.090, 0.108, 0.004), 0.007, 5).push(0, 1.708, 0.098, 0.05, 0, 0).ball(0.074, 0.030, 0.020, 14, 8).pop(), 'head');
const phones = (c) => (add) => add(new Geo().set(srgb(c), L.PLASTIC, 0.6).tube(Array.from({ length: 13 }, (_, i) => {
  const a = -1.45 + (2.9 * i) / 12;
  return [Math.sin(a) * 0.106, 1.715 + Math.cos(a) * 0.112, -0.004];
}), 0.010, 6).push(0.102, 1.695, 0, 0, 0, 0).ball(0.022, 0.042, 0.036, 12, 8).pop().push(-0.102, 1.695, 0).ball(0.022, 0.042, 0.036, 12, 8).pop(), 'head');
const cap = (c) => (add) => add(new Geo().set(srgb(c), L.CLOTH, 0.95).push(0, 1.752, -0.006, -0.12, 0, 0).ball(0.103, 0.082, 0.118, 18, 10).pop().push(0, 1.752, 0.122, 0.22, 0, 0).ball(0.075, 0.009, 0.066, 16, 6).pop(), 'head');
const scarf = (c, k = 1) => (add) => add(new Geo().set(srgb(c), L.CLOTH, 0.9).tube(ring(1.487, 0.071 * k, 0.076 * k, -0.004, 0, Math.PI * 2, 22, -0.012), 0.017, 7).push(0.012, 1.462, 0.076, 0.3, 0, 0.35).ball(0.024, 0.020, 0.017, 10, 7).pop().push(0.034, 1.425, 0.090, 0.12, 0, 0.42).box(0.030, 0.075, 0.010, { bevel: 0.004 }).pop(), 'chest');
const stripes = (n) => (add) => {
  const g = new Geo();
  for (const s of [1, -1]) {
    g.set(srgb(0x14202c), L.CLOTH, 0.9).push(s * 0.142, 1.468, -0.012, 0, 0, -s * 0.22).box(0.085, 0.010, 0.052, { bevel: 0.003 });
    for (let i = 0; i < n; i++) g.set(srgb(0xd9a93a), L.RUST, 0.4, 0.8).push(s * (0.026 - i * 0.017), 0.007, 0).box(0.008, 0.004, 0.050, { bevel: 0 }).pop();
    g.pop();
  }
  add(g, 'chest');
};
const headset = (add) => {
  phones(0x1a1d20)(add);
  add(new Geo().set(srgb(0x1a1d20), L.PLASTIC, 0.6).tube([[0.108, 1.685, 0.02], [0.094, 1.650, 0.075], [0.045, 1.628, 0.118]], 0.0045, 5).push(0.040, 1.627, 0.120).ball(0.011, 0.009, 0.009, 8, 6).pop(), 'head');
};
const both = (...f) => (add) => f.forEach((k) => k(add));

// Quem viaja: aparência, para onde está virado e em que poltronas aparece [fileira, lado, corredor?]
const WHO = [
  { o: { fino: true, pele: 0x6b4230, cabelo: 0x120c0a, estilo: 'coque', jaqueta: 0x7a3550, camisa: 0xd8c8b0, calca: 0x2b2f3a, olhar: [0.42, -0.42], dorme: 1 }, at: [[5, -1, 1], [10, 1, 0]] },
  { o: { pele: 0xc68a63, cabelo: 0x8a8680, estilo: 'curto', barba: true, jaqueta: 0x46505a, camisa: 0xb9c4c8, calca: 0x3a3630, olhar: [-0.1, -0.1] }, at: [[2, -1, 1], [8, 1, 1]] },
  { o: { fino: true, pele: 0x8a5638, cabelo: 0x1c120d, estilo: 'longo', jaqueta: 0x2f6a58, camisa: 0xe2d6c2, calca: 0x24303c, olhar: [-0.34, -0.36], dorme: 1, extra: eyeMask(0x27324a) }, at: [[4, 1, 1], [9, -1, 1]] },
  { o: { pele: 0x3f281d, cabelo: 0x0d0a09, estilo: 'curto', jaqueta: 0x9a4a2c, camisa: 0x2b2b2b, calca: 0x2a3038, olhar: [0.05, -0.30], extra: phones(0xd9d4c8) }, at: [[4, -1, 1], [7, 1, 0]] },
  { o: { fino: true, pele: 0xd9a47c, cabelo: 0x6b4226, estilo: 'longo', jaqueta: 0x3a4a78, camisa: 0xc8b8d0, calca: 0x3a3f4a, olhar: [0.5, -0.25] }, at: [[3, 1, 1], [6, 1, 0], [11, -1, 1]] },
  { o: { pele: 0x5a3726, cabelo: 0x1a1210, estilo: 'sem', barba: true, jaqueta: 0x8a7a4a, camisa: 0x3b4a3a, calca: 0x2e2a26, olhar: [0.12, -0.46], dorme: 1, extra: cap(0x24485a) }, at: [[2, 1, 1], [7, -1, 1]] },
  { o: { fino: true, pele: 0xb9794f, cabelo: 0x3a2416, estilo: 'coque', jaqueta: 0xb8a88c, camisa: 0x7a4a68, calca: 0x4a4038, olhar: [-0.4, -0.2] }, at: [[1, 1, 0], [6, 1, 1], [10, -1, 0]] },
];
const MARINA = { pele: 0x7d4c34, cabelo: 0x17100d, estilo: 'coque', fino: true, jaqueta: 0x1f4b63, camisa: 0xf0ead8, calca: 0x1b2a3a, couro: 0x17181a, extra: scarf(0xe07b2a) };

export class Plane {
  constructor(g) {
    this.g = g;
    this.G = new Group();
    this.G.matrixAutoUpdate = false;
    this.G.visible = false;
    this.parts = {};
    this.dyn = {};
    this.meshes = [];
    this.mats = [];
    this.pos = new Vector3();
    this.vel = new Vector3();
    this.sway = [0, 0, 0]; // empurrão da turbulência nos corpos: lados, frente, altura
    this.maskK = 0;
    this.t = 0;
    this.it = this.build();
  }
  mat(m) {
    this.mats.push(m);
    return m;
  }
  put(geo, mat, par, o = {}) {
    const q = o.n ? new InstancedMesh(geo, mat, o.n) : new Mesh(geo, mat);
    q.matrixAutoUpdate = false;
    q.renderOrder = o.order ?? -20; // antes do mundo: quase tudo lá fora fica escondido atrás da cabine
    if (o.shade !== false) cast(q, true, false);
    if (o.refl) q.layers.enable(LAYER_REFL);
    if (o.n) q.frustumCulled = false;
    par.add(q);
    this.meshes.push(q);
    return q;
  }
  *build() {
    const g = this.g, S = new Site({ heightAt: () => -60 }, 'voo', { x: 0, y: 0, z: 0, r: 30 }, { seed: 417 });
    for (const _ of plane(S)) yield;
    const L0 = (this.light = cabinLight(winZ(0))), U0 = (this.u = { ...L0.u, uBr: { value: 0 } });
    const inn = (this.inner = this.mat(propMat({ fpars: L0.fpars, frag: L0.frag, uniforms: L0.u })));
    const crew = this.mat(propMat({
      vpars: 'attribute vec3 aP2; attribute vec3 aN2; uniform float uBr; uniform mat4 uCaI;\n', fpars: L0.fpars, frag: L0.frag, uniforms: U0,
      // Cada um se abaixa a seu tempo
      vert: `vec3 oc = (uCaI * M[3]).xyz; float bk = smoothstep(0.0, 1.0, clamp(uBr * 1.7 - fract(oc.x * 3.7 + oc.z * 2.3) * 0.7, 0.0, 1.0));
        pos = mix(position, aP2, bk); pos.y += sin(bk * PI) * 0.02; nor = normalize(mix(normal, aN2, bk)); wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);`,
    }));
    const out = this.mat(propMat()), glass = this.mat(glassMat()), dec = decalMat();
    const all = (c, par, m, refl) => {
      if (c.g.count) this.put(c.g.build(), m, par, { refl });
      if (c.em.count) {
        const w = this.mat(glowMat());
        this.put(c.em.build(), w, par, { shade: false, refl });
        par.userData.glow = w.userData.u;
      }
      if (c.dc.count) this.put(c.dc.build(), dec, par, { shade: false, order: -19 });
      if (c.gl.count) this.put(c.gl.build(), glass, par, { shade: false, order: ORDER.VIDRO });
    };
    for (const [i, k] of ['cabine', 'cockpit', 'fora'].entries()) {
      const q = (this.parts[k] = new Group());
      q.matrixAutoUpdate = false;
      this.G.add(q);
      all(S.parts[i], q, i === 2 ? out : inn, true);
      yield;
    }
    const nar = new Set(['bussola', 'telas', 'alarme']);
    for (const d of S.dyns) {
      if (d.id === 'poltrona' || d.id === 'mascara') continue;
      const q = new Group();
      q.matrixAutoUpdate = false;
      q.matrix.copy(d.M);
      this.parts[nar.has(d.id) ? 'cockpit' : 'cabine'].add(q);
      all(d.c, q, inn);
      this.dyn[d.id] = { q, M0: d.M.clone(), glow: q.userData.glow };
    }
    const geoOf = (id) => S.dyns.find((d) => d.id === id).c.g.build(), cab = this.parts.cabine;
    // Poltronas repetidas na placa de vídeo
    const seats = this.put(geoOf('poltrona'), inn, cab, { n: ROWS * 2 });
    for (let r = 0, i = 0; r < ROWS; r++) for (const s of [1, -1]) seats.setMatrixAt(i++, at(s * 1.14, 0, seatZ(r)));
    yield;
    // Máscaras: duas por par de poltronas, recolhidas até a despressurização
    const R = new Rng(63);
    this.masks = [];
    for (let r = 0; r < ROWS; r++) for (const s of [1, -1]) for (const x of [0.94, 1.36]) this.masks.push({ x: s * (x + R.range(-0.03, 0.03) + (r === ROW && s < 0 && x < 1 ? 0.20 : 0)), z: seatZ(r) + R.range(0.12, 0.26) + (r === ROW && s < 0 ? 0.12 : 0), d: R.range(0, 0.5), a: 0, va: 0, b: 0, vb: 0, l: R.range(0.80, 1.06), w: R.range(0.85, 1.2) });
    this.maskM = this.put(geoOf('mascara'), inn, cab, { n: this.masks.length });
    this.maskM.visible = false;
    // Passageiros
    const P = (this.people = new People(g));
    this.pax = [];
    for (const w of WHO) {
      const geo = P.still({ ...w.o, pose: 'seat', pose2: 'brace' });
      for (const [r, s, aisle] of w.at) {
        const m = this.put(geo, crew, cab), k = R.range(0.93, 1.02);
        this.pax.push({ m, x: s * (aisle ? 0.895 : 1.385), z: seatZ(r) - 0.03, k, ph: R.range(0, 6), yaw: R.range(-0.05, 0.05) });
      }
      yield;
    }
    const suit = { camisa: 0xf2f2ee, jaqueta: 0xf2f2ee, calca: 0x1c2430, couro: 0x17181a, pose: 'manche' };
    for (const [o, x] of [[{ pele: 0xa86c48, cabelo: 0x77736c, estilo: 'curto', barba: true, olhar: [-0.12, -0.12], extra: both(stripes(4), headset) }, 0.72], [{ fino: true, pele: 0x5a3828, cabelo: 0x120d0a, estilo: 'coque', olhar: [0.18, -0.2], extra: both(stripes(3), headset) }, -0.72]]) {
      const m = this.put(P.still({ ...suit, ...o }), inn, this.parts.cockpit);
      this.pax.push({ m, x, z: NOSE + 1.60, k: 1, ph: x * 4, yaw: 0, nar: 1 });
      yield;
    }
    // Davi e Marina têm esqueleto e atuam
    const cabM = { uniforms: L0.u, fpars: L0.fpars, frag: L0.frag };
    this.davi = new People(g, g.quality ? 'davi0' : 'davi1').actor({ barba: true, pose: 'seat', mat: cabM });
    yield;
    this.marina = P.actor({ ...MARINA, mat: cabM });
    for (const a of [this.davi, this.marina]) {
      this.mats.push(a.mat);
      a.mesh.renderOrder = -20;
      a.mesh.visible = false;
      a.c.view.set(0, 0, 0);
    }
    yield;
    this.panel();
    this.outside();
    this.fl = flareMesh([{ p: [-13.5, 0.12, -2.7], c: [0.1, 1.5, 0.5], s: 0.28 }, { p: [13.5, 0.12, -2.7], c: [1.9, 0.16, 0.10], s: 0.28 }, { p: [-13.4, 0.12, -3.1], c: [2.6, 2.7, 3.0], s: 0.42, w: 1 }, { p: [13.4, 0.12, -3.1], c: [2.6, 2.7, 3.0], s: 0.42, w: 1 }, { p: [0, 6.75, -10.4], c: [2.0, 2.0, 2.2], s: 0.26, w: 1 }]);
    this.fl.matrixAutoUpdate = false;
    this.parts.fora.add(this.fl);
    this.mats.push(this.fl.material);
    g.scene.add(this.G);
    this.ready = true;
  }
  finish() {
    for (const _ of this.it);
  }
  // Telas e cartão da bússola: uma textura só, desenhada na hora
  panel() {
    this.tex = screens();
    const mk = (o) => this.mat(makeMat({
      name: 'tela', unlit: true, noSea: true, noFog: true, shadow: false, uniforms: { uTela: { value: this.tex }, ...o }, varyings: 'varying vec2 vUv;\n', fpars: 'uniform sampler2D uTela; uniform float uPow, uGl;\n', vert: 'vUv = uv; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
      frag: /* glsl */ `
        float ln = floor(vUv.y * 90.0), tk = floor(uTime * 22.0), r = fract(sin(ln * 12.9898 + tk * 78.233) * 43758.5453), r2 = fract(sin(floor(vUv.y * 11.0) * 39.3 + tk * 11.7) * 24634.6);
        vec2 q = vUv; q.x += (r - 0.5) * 0.10 * uGl * step(0.45, r2); vec3 t = texture2D(uTela, q).rgb; t = mix(t, t.gbr + vec3(0.25, 0.05, 0.5) * r, uGl * step(0.72, r2));
        s.emis = (t * t + vec3(0.0015, 0.002, 0.003)) * uPow * (0.92 + 0.08 * sin(vUv.y * 1100.0)) * (1.0 - 0.75 * uGl * step(0.8, r));`,
    }));
    const quad = (list) => {
      const p = [], n = [], u = [], i = [];
      list.forEach(([x, k], j) => {
        const [u0, v0, u1, v1] = screenRect(k), w = 0.115, h = 0.125;
        p.push(x + w, 0.02 + h, -0.0115, x - w, 0.02 + h, -0.0115, x - w, 0.02 - h, -0.0115, x + w, 0.02 - h, -0.0115);
        for (let q = 0; q < 4; q++) n.push(0, 0, -1);
        u.push(u0, v0, u1, v0, u1, v1, u0, v1);
        i.push(j * 4, j * 4 + 2, j * 4 + 1, j * 4, j * 4 + 3, j * 4 + 2);
      });
      return mesh(p, n, u, i);
    };
    const mesh = (p, n, u, i) => {
      const b = new BufferGeometry();
      b.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      b.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
      b.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2));
      b.setIndex(i);
      return b;
    };
    this.scr = { uPow: { value: 1 }, uGl: { value: 0 } };
    const T = this.dyn.telas.q;
    this.put(quad([[0.92, 'pfd'], [0.62, 'mapa'], [0.18, 'motor'], [-0.18, 'mapa'], [-0.62, 'mapa'], [-0.92, 'pfd']]), mk(this.scr), T, { shade: false });
    // Cartão da bússola: cilindro com as marcas por fora
    const [u0, v0, u1, v1] = screenRect('cartao'), p = [], n = [], u = [], i = [], N = 40;
    for (let k = 0; k <= N; k++) for (const y of [0, 1]) {
      const a = Math.PI + (k / N) * Math.PI * 2;
      p.push(Math.sin(a) * 0.036, (y - 0.5) * 0.046, Math.cos(a) * 0.036);
      n.push(Math.sin(a), 0, Math.cos(a));
      u.push(u0 + (u1 - u0) * (k / N), y ? v0 : v1);
      if (k < N && !y) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    this.card = { uPow: { value: 1.2 }, uGl: { value: 0 } };
    const cm = mk(this.card);
    cm.side = DoubleSide;
    this.put(mesh(p, n, u, i), cm, this.dyn.bussola.q, { shade: false });
  }
  // Feixes que entram pelas janelas e farrapos de nuvem do lado de fora
  outside() {
    const p = [], u = [], e = [], ix = [], V = this.u;
    for (let r = 0; r < ROWS; r++) for (let k = -2; k <= 2; k++) {
      const b = p.length / 3, z = winZ(r) + k * 0.052;
      for (const [t, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        p.push(1.79, 0.15 + v * 0.39, z);
        u.push(t, v);
        e.push(k / 2.6);
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const G = (P, A) => {
      const b = new BufferGeometry();
      b.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
      for (const [k, a, n] of A) b.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
      return b;
    };
    const bg = G(p, [['uv', u, 2], ['aE', e, 1]]);
    bg.setIndex(ix);
    this.beam = this.put(bg, this.mat(makeMat({
      name: 'feixe-janela', noNormal: true, unlit: true, noSea: true, noFog: true, shadow: false, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, noFlip: true,
      uniforms: { uCaV: V.uCaV, uCaD: V.uCaD, uBe: (this.uBe = { value: 1 }) }, varyings: 'varying vec3 vB;\n', vpars: 'attribute float aE; uniform vec4 uCaV, uCaD;', fpars: 'uniform vec4 uCaV; uniform float uBe;\n',
      vert: 'vB = vec3(uv, aE); vec3 q = pos; q.x *= uCaV.w; q += uCaD.xyz / abs(uCaD.x) * uv.x * 2.7; wp = (M * vec4(q, 1.0)).xyz; wn = vec3(0.0, 1.0, 0.0);',
      frag: /* glsl */ `
        float n = texture2D(uNoise, vec2(vB.x * 0.9 + vWP.x * 0.21, vB.y * 0.7 + vWP.y * 0.4) + uTime * vec2(0.02, 0.012)).r, v = abs(vB.y - 0.5) * 2.0;
        s.emis = uCaV.rgb; s.alpha = pow(1.0 - vB.x, 1.4) * smoothstep(0.0, 0.06, vB.x) * (1.0 - v * v) * (1.0 - vB.z * vB.z) * (0.35 + 1.3 * n) * 0.075 * uBe;`,
    })), this.parts.cabine, { shade: false, order: ORDER.LUZ });
    this.beam.frustumCulled = false;
    // Nuvens: folhas macias que correm para trás
    const P = [], A = [], B = [], I = [], R = new Rng(5);
    for (let i = 0; i < 22; i++) {
      const b = P.length / 3, x = R.range(7, 42), a = [R.range(0, 1), R.range(-7, 5) - x * 0.16, R.range(5, 13) * (0.6 + x * 0.03), R.range(0.75, 1.3)];
      for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(-x, w, q);
        A.push(...a);
        B.push(R.s % 97);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const cg = G(P, [['aC', A, 4], ['aS', B, 1]]);
    cg.setIndex(I);
    this.uCl = { uRun: { value: 0 }, uClK: { value: 0 }, uClV: { value: new Vector3() } };
    this.cloud = this.put(cg, this.mat(makeMat({
      name: 'farrapo', noNormal: true, unlit: true, noSea: true, noFog: true, shadow: false, transparent: true, depthWrite: false, side: DoubleSide, noFlip: true, uniforms: this.uCl,
      varyings: 'varying vec3 vB;\n', vpars: 'attribute vec4 aC; attribute float aS; uniform float uRun;', fpars: 'uniform float uClK; uniform vec3 uClV;\n',
      vert: 'float z = 60.0 - mod(aC.x * 120.0 + uRun * aC.w, 120.0); vB = vec3(pos.z, pos.y, aS); wp = (M * vec4(pos.x, aC.y + pos.y * aC.z * 0.32, z + pos.z * aC.z, 1.0)).xyz; wn = vec3(0.0, 1.0, 0.0);',
      frag: /* glsl */ `
        vec2 q = vB.xy; float n = texture2D(uNoise, q * vec2(0.16, 0.07) + vB.z * 0.137).r, m = texture2D(uNoise, q * vec2(0.42, 0.19) + vB.z * 0.31).g;
        float f = 1.0 - smoothstep(0.25, 1.0, length(q)); s.emis = uSunCol * (0.10 + 0.25 * m) + (uAmb[2] + uAmb[3]) * 0.9 + uClV * (0.4 + m);
        s.alpha = clamp(f * smoothstep(0.34, 0.86, n * 0.75 + m * 0.35 + f * 0.16) * uClK, 0.0, 0.85);`,
    })), this.parts.fora, { shade: false, order: ORDER.PLUMA });
    this.cloud.frustumCulled = false;
  }

  // ---- Movimento ----
  fly(x, y, z, yaw, pitch, roll, v = 0) {
    this.pos.set(x, y, z);
    this.G.matrix.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-pitch, yaw, roll, 'YXZ')), _s.set(1, 1, 1));
    this.G.matrixWorldNeedsUpdate = true;
    this.vel.set(0, 0, v).applyQuaternion(_q);
    this.u.uCaI.value.copy(this.G.matrix).invert();
  }
  // Ponto da cabine em coordenadas do mundo
  pt(x, y, z) {
    return _p.set(x, y, z).applyMatrix4(this.G.matrix).toArray();
  }
  power(id, k) {
    const q = this.dyn[id].glow;
    if (q) q.uPow.value = k;
  }
  door(r, k) {
    const d = this.dyn['tampa' + r], s = BINS.find((b) => b[1] === r)[0];
    d.q.matrix.copy(d.M0).multiply(_m.makeRotationZ(s * 1.25 * k));
    d.q.matrixWorldNeedsUpdate = true;
  }
  bag(i, x, y, z, rx, ry, rz) {
    const d = this.dyn['mala' + i];
    d.q.matrix.copy(at(x, y, z, rx, ry, rz));
    d.q.matrixWorldNeedsUpdate = true;
  }
  spin(a) {
    const d = this.dyn.bussola;
    d.q.matrix.copy(d.M0).multiply(_m.makeRotationY(a));
    d.q.matrixWorldNeedsUpdate = true;
  }
  show(k) {
    this.G.visible = true;
    this.parts.cabine.visible = k === 'cabine' || k === 'fora';
    this.parts.cockpit.visible = k === 'cockpit' || k === 'fora';
    this.parts.fora.visible = true;
    this.davi.mesh.visible = this.marina.mesh.visible = k === 'cabine';
  }
  update(dt) {
    this.t += dt;
    const t = this.t, [sx, sz, sy] = this.sway;
    for (const p of this.pax) if (p.m.parent.visible) {
      const a = Math.sin(t * 7.3 + p.ph), b = Math.sin(t * 9.1 + p.ph * 1.7);
      p.m.matrix.copy(at(p.x, FL + 0.004 + Math.abs(sy) * 0.03 * (0.5 + 0.5 * a), p.z, sz * 0.10 + b * Math.abs(sy) * 0.03, p.yaw, sx * 0.10 + a * Math.abs(sy) * 0.03, p.k));
      p.m.matrixWorldNeedsUpdate = true;
    }
    // Máscaras: caem, quicam no fim da mangueira e balançam como pêndulos
    const M = this.maskM;
    M.visible = this.maskK > 0.001;
    if (M.visible) {
      this.masks.forEach((m, i) => {
        const T = this.maskK - m.d, y = T <= 0 ? 0 : 1 - Math.exp(-T * 5) * Math.cos(T * 15);
        for (const [k, v, f] of [['a', 'va', sz], ['b', 'vb', -sx]]) {
          m[v] += (-(m[k] - f * 0.55) * 24 * m.w - m[v] * 1.6 + (i % 7 - 3) * Math.abs(sy) * Math.sin(t * 13 + i) * 1.6) * dt;
          m[k] = clamp(m[k] + m[v] * dt, -1.2, 1.2);
        }
        _n.compose(_p.set(m.x, 0.945, m.z), _q.setFromEuler(_e.set(-m.a, 0, m.b)), _s.set(1, Math.max(0.001, y) * m.l, 1));
        M.setMatrixAt(i, _n);
      });
      M.instanceMatrix.needsUpdate = true;
    }
    this.beam.visible = this.u.uCaV.value.x + this.u.uCaV.value.y + this.u.uCaV.value.z > 0.01;
    this.cloud.visible = this.uCl.uClK.value > 0.01;
  }
  // Ator preso à cabine: x, z no chão do corredor ou da poltrona
  actor(a, dt, x, z, y = FL) {
    a.update(dt, _m.multiplyMatrices(this.G.matrix, at(x, y, z)));
  }
  dispose() {
    const seen = new Set();
    for (const m of this.meshes) {
      uncast(m);
      if (!seen.has(m.geometry)) m.geometry.dispose();
      seen.add(m.geometry);
      if (m.isInstancedMesh) m.dispose();
    }
    this.davi?.dispose();
    this.marina?.dispose();
    this.fl?.geometry.dispose();
    this.tex?.dispose();
    for (const m of this.mats) dropMat(m);
    this.g.scene.remove(this.G);
  }
}
export { MARINA };
