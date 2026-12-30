// O avião da abertura em cena: malhas, passageiros, tripulação, máscaras, bagagem, fogo no motor e as partes que se desprendem.
// Tudo no referencial do avião (plane-set.js): z aponta para o nariz, +x é a esquerda de quem viaja, piso em FL.
import { Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Matrix4, Vector3, Quaternion, Euler, AdditiveBlending, DoubleSide } from 'three';
import { propMat, makeMat, dropMat } from '../render/materials.js';
import { cabinLight } from '../render/cabin-light.js';
import { Watch } from '../player/watch.js';
import { Trail } from '../render/blaze.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { ORDER } from '../render/order.js';
import { People } from '../render/people.js';
import { Site } from '../world/pois/parts.js';
import { glowMat, glassMat, crystalMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { flareMesh } from '../world/beams.js';
import { plane, painel, notebook, cartaoTex, telaRect, seatZ, winZ, zs, BIN, BINS, COL, ENG, FILAS, FL, MESA, MALAS, NOSE, PILOTO, RACHA, Z0 } from '../world/pois/plane-set.js';
import { asaEm, ASA, eixoTampa, psuY } from '../world/pois/airliner.js';
import { Geo, srgb } from '../utils/geo.js';
import { Rng } from '../utils/noise.js';
import { LAYER as L } from '../render/textures.js';
import { clamp } from '../utils/math.js';

export { seatZ, zs, BINS, COL, ENG, FL, MESA, MALAS, NOSE, PILOTO, RACHA };
const _p = new Vector3(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(1, 1, 1), _m = new Matrix4(), _n = new Matrix4(), _v2 = new Matrix4(), _v = new Vector3();
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => _n.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s));

// Acessórios modelados na pose de repouso e presos à cabeça ou ao peito
const ring = (y, rx, rz, z0 = 0, a0 = 0, a1 = Math.PI * 2, n = 20, tilt = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [Math.sin(a) * rx, y + Math.cos(a) * tilt, z0 + Math.cos(a) * rz];
});
const eyeMask = (c) => (add) => add(new Geo().set(srgb(c), L.CLOTH, 0.9).tube(ring(1.732, 0.088, 0.106, 0.002), 0.006, 5).push(0, 1.752, 0.090, -0.25, 0, 0).ball(0.070, 0.026, 0.018, 14, 8).pop(), 'head');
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

// Quem viaja: aparência, pose de pânico, para onde olha nela, e as poltronas [fileira, lado, assento a partir do corredor]
const WHO = [
  { o: { fino: true, pele: 0x6b4230, cabelo: 0x120c0a, estilo: 'coque', jaqueta: 0x7a3550, camisa: 0xd8c8b0, calca: 0x2b2f3a, olhar: [0.42, -0.42], dorme: 1 }, p: ['panicoA', [0.5, 0.05]], at: [[5, 1, 0], [9, -1, 2], [12, 1, 1]] },
  { o: { pele: 0xc68a63, cabelo: 0x8a8680, estilo: 'curto', barba: true, jaqueta: 0x46505a, camisa: 0xb9c4c8, calca: 0x3a3630, olhar: [-0.1, -0.1] }, p: ['panicoB', [0.9, 0.05]], at: [[6, -1, 0], [3, 1, 2], [11, -1, 1]] },
  { o: { fino: true, pele: 0x8a5638, cabelo: 0x1c120d, estilo: 'longo', jaqueta: 0x2f6a58, camisa: 0xe2d6c2, calca: 0x24303c, olhar: [-0.34, -0.36], dorme: 1, extra: eyeMask(0x27324a) }, p: ['panicoA', [-0.3, 0.2]], at: [[4, -1, 2], [8, 1, 0]] },
  { o: { pele: 0x3f281d, cabelo: 0x0d0a09, estilo: 'curto', jaqueta: 0x9a4a2c, camisa: 0x2b2b2b, calca: 0x2a3038, olhar: [0.05, -0.30], extra: phones(0xd9d4c8) }, p: ['panicoB', [1.0, 0.1]], at: [[7, -1, 0], [2, 1, 0], [13, 1, 2]] },
  { o: { fino: true, pele: 0xd9a47c, cabelo: 0x6b4226, estilo: 'longo', jaqueta: 0x3a4a78, camisa: 0xc8b8d0, calca: 0x3a3f4a, olhar: [0.5, -0.25] }, p: ['panicoA', [0.9, 0.1]], at: [[5, -1, 1], [10, 1, 1], [1, -1, 0]] },
  { o: { pele: 0x5a3726, cabelo: 0x1a1210, estilo: 'sem', barba: true, jaqueta: 0x8a7a4a, camisa: 0x3b4a3a, calca: 0x2e2a26, olhar: [0.12, -0.46], dorme: 1, extra: cap(0x24485a) }, p: ['panicoB', [-0.4, 0.15]], at: [[3, -1, 0], [9, 1, 2]] },
  { o: { fino: true, pele: 0xb9794f, cabelo: 0x3a2416, estilo: 'coque', jaqueta: 0xb8a88c, camisa: 0x7a4a68, calca: 0x4a4038, olhar: [-0.4, -0.2] }, p: ['panicoB', [0.7, 0.2]], at: [[4, 1, 0], [6, -1, 2], [2, -1, 2], [11, 1, 0]] },
];
const MARINA = { pele: 0x7d4c34, cabelo: 0x17100d, estilo: 'coque', fino: true, jaqueta: 0x1f4b63, camisa: 0xf0ead8, calca: 0x1b2a3a, couro: 0x17181a, extra: scarf(0xe07b2a) };
const PILOTOS = [
  { pele: 0xa86c48, cabelo: 0x77736c, estilo: 'curto', barba: true, extra: both(stripes(4), headset) },
  { fino: true, pele: 0x5a3828, cabelo: 0x120d0a, estilo: 'coque', extra: both(stripes(3), headset) },
];
// Onde cada peça solta mora
const LUGAR = { telas: 'cockpit', alarme: 'cockpit', coluna0: 'cockpit', coluna1: 'cockpit', volante0: 'cockpit', volante1: 'cockpit', janelas: 'fora', motorBom: 'fora', ventoinha: 'fora', motorRuim: 'fora', tiras: 'fora', ventRuim: 'fora', boca: 'fora', capoA: 'fora', capoB: 'fora', pa0: 'fora', pa1: 'fora', pa2: 'fora', pa3: 'fora', rasgoF: 'fora', estilhaco: 'fora', rasgoR: 'rabo' };

// Peças que se repetem pela cabine numa malha só
const REPETE = new Set(['poltrona1', 'poltrona0', 'mascara', 'tampa']);

// Pose de quem segura alguma coisa: as mãos ficam no referencial dos pés e mudam a cada quadro
export const posePropria = () => ({
  raiz: 1, hip: [0.47, -0.06, -4], sp: [6, 0, 0], legs: { L: [0.13, 0.36, 6, 0], R: [-0.13, 0.38, -6, 0] }, knee: [0.1, 0.9, 0.4], elbow: [0.8, -0.6, -0.35], f: 0.3, dedos: { R: 0.3, L: 0.3 },
  hands: { R: [-0.1, 0.7, 0.3, 1, 0, 0, 0, -0.2, 0.98], L: [0.1, 0.7, 0.3, -1, 0, 0, 0, -0.2, 0.98] },
});

// Antes da queda a calça ainda está inteira: fecha o rasgo do joelho do modelo de quem já sofreu na ilha
function remenda(geo) {
  const { position: p, normal: n, color: c } = geo.attributes;
  let k = -1;
  for (let i = 0; i < p.count && k < 0; i++) if (Math.abs(p.getX(i) - 0.098) < 0.03 && Math.abs(p.getY(i) - 0.60) < 0.02 && p.getZ(i) > 0.055) k = i;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = x - 0.098, Z = z - 0.012, l = Math.hypot(X, Z);
    if (Z < 0.01 || ((x - 0.099) / 0.042) ** 2 + ((y - 0.512) / 0.036) ** 2 > 1) continue;
    if (l < 0.0665) p.setXYZ(i, 0.098 + (X / l) * 0.0665, y, 0.012 + (Z / l) * 0.0665);
    n.setXYZ(i, X / l, 0, Z / l);
    if (k >= 0) c.setXYZW(i, c.getX(k), c.getY(k), c.getZ(k), c.getW(k));
  }
}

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
    this.miolo = [];
    this.pos = new Vector3();
    this.vel = new Vector3();
    this.baixo = new Vector3(0, -1, 0); // para onde a gravidade puxa, visto de dentro do avião
    this.sway = [0, 0, 0]; // empurrão da turbulência nos corpos: lados, frente, altura
    this.maskK = 0;
    this.t = 0;
    this.livres = {};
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
    const [b0, b1] = BIN(0);
    const L0 = (this.light = cabinLight({ win0: winZ(0), passo: 0.533, alt: 0.351, centro: (NOSE + Z0) / 2, meia: (NOSE - Z0) / 2, x: 1.88, lamp: b0 + (b1 - b0) * 0.25, vao: b1 - b0 })), U0 = (this.u = { ...L0.u, uBr: { value: 0 }, uTr: { value: 0 } });
    const inn = (this.inner = this.mat(propMat({ fpars: L0.fpars, frag: L0.frag, uniforms: L0.u })));
    const crew = this.mat(propMat({
      vpars: 'attribute vec3 aP2, aN2, aP3, aN3; uniform float uBr, uTr; uniform mat4 uCaI;\n', fpars: L0.fpars, frag: L0.frag, uniforms: U0,
      // 0 sentado, 1 em pânico, 2 cabeça baixa. Cada um muda a seu tempo e, no pânico, ninguém fica parado
      vert: `vec3 oc = (uCaI * M[3]).xyz; float rd = fract(oc.x * 3.7 + oc.z * 2.3), a = smoothstep(0.0, 1.0, clamp(uBr * 1.7 - rd * 0.7, 0.0, 1.0)), b = smoothstep(0.0, 1.0, clamp((uBr - 1.0) * 1.7 - fract(rd * 7.3) * 0.7, 0.0, 1.0));
        a *= 1.0 - uTr * (0.20 + 0.20 * sin(uTime * (3.2 + rd * 3.0) + rd * 40.0) + 0.05 * sin(uTime * 19.0 + rd * 90.0));
        pos = mix(mix(position, aP2, a), aP3, b); pos.y += (a * (1.0 - a) + b * (1.0 - b)) * 0.05; nor = normalize(mix(mix(normal, aN2, a), aN3, b)); wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);`,
    }));
    const out = this.mat(propMat()), glass = this.mat(glassMat()), decF = this.mat(decalMat()), decD = this.mat(decalMat({ fpars: L0.fpars, frag: L0.frag, uniforms: L0.u }));
    const all = (c, par, m, o = {}) => {
      const l = [];
      if (c.g.count) l.push(this.put(c.g.build(), m, par, { refl: o.refl, n: o.n, shade: o.shade }));
      if (c.em.count) {
        const w = this.mat(glowMat(m === inn ? { fpars: L0.fpars, frag: L0.frag, uniforms: L0.u } : {}));
        l.push(this.put(c.em.build(), w, par, { shade: false, refl: o.refl }));
        par.userData.glow = w.userData.u;
      }
      if (c.cr.count) l.push(this.put(c.cr.build(), this.mat(crystalMat()), par, { shade: false }));
      if (c.dc.count) {
        // Peça só de letreiro com brilho: acende e apaga como as luzes
        const uPow = { value: 1 }, solo = !c.g.count && !c.em.count, md = solo ? this.mat(decalMat({ glow: uPow })) : m === inn ? decD : decF;
        l.push(this.put(c.dc.build(), md, par, { shade: false, order: -19, n: o.n }));
        if (solo) par.userData.glow = { uPow };
      }
      if (c.gl.count) l.push(this.put(c.gl.build(), glass, par, { shade: false, order: ORDER.VIDRO }));
      return l;
    };
    for (const [nome, a, b] of S.grupos) {
      const q = (this.parts[nome] = new Group()), dentro = nome === 'cabine' || nome === 'cockpit';
      q.matrixAutoUpdate = false;
      this.G.add(q);
      for (const p of S.parts.slice(a, b)) {
        // O casco já barra a lua: o recheio da cabine não precisa entrar no passe de sombra
        const l = all(p, q, dentro ? inn : out, { refl: !p.miolo, shade: !p.miolo });
        if (p.miolo) this.miolo.push(...l);
        yield;
      }
    }
    const cab = this.parts.cabine;
    for (const d of S.dyns) {
      if (REPETE.has(d.id)) continue;
      const q = new Group(), lugar = LUGAR[d.id] || 'cabine';
      q.matrixAutoUpdate = false;
      q.matrix.copy(d.M);
      this.parts[lugar].add(q);
      all(d.c, q, lugar === 'cabine' || lugar === 'cockpit' ? inn : out, { shade: lugar !== 'cabine' });
      this.dyn[d.id] = { q, M0: d.M.clone(), glow: q.userData.glow };
    }
    yield;
    const dynC = (id) => S.dyns.find((d) => d.id === id).c;
    // Poltronas repetidas na placa de vídeo: detalhadas em volta de Ethan, simples no fundo. As duas ao lado dele são peças únicas
    const perto = [], longe = [], ate = g.quality ? 8 : 7;
    for (let r = 1; r <= FILAS; r++) for (const s of [1, -1]) if (s < 0 || (r !== 5 && r !== 6)) (r > 1 && r < ate ? perto : longe).push([s, r]);
    for (const [id, l] of [['poltrona1', perto], ['poltrona0', longe]]) for (const m of all(dynC(id), cab, inn, { n: l.length, shade: false })) {
      l.forEach(([s, r], i) => m.setMatrixAt(i, at(s * COL[1], 0, seatZ(r))));
      this.miolo.push(m);
    }
    yield;
    // Máscaras: três por trio nas fileiras à vista, recolhidas até a despressurização. Cada caixa do teto solta a sua tampa antes
    const R = new Rng(63);
    this.masks = [];
    this.tampas = [];
    for (let r = 1; r <= FILAS; r++) for (const s of [1, -1]) {
      const T = R.range(0, 0.42);
      this.tampas.push({ M: eixoTampa(s, seatZ(r)), d: T, a: 0, k: R.range(1.38, 1.52), f: R.range(9, 13) });
      for (const x of r > 1 && r < 10 ? [1.03, 1.118, 1.206] : [1.07, 1.17]) {
        if (r === 6 && s > 0 && x > 1.06) continue; // a de Ethan é uma peça à parte, e as vizinhas ficariam em cima dos olhos dele
        this.masks.push({ x: s * (x + R.range(-0.012, 0.012)), z: seatZ(r) + R.range(0.165, 0.265), d: T + R.range(0.04, 0.16), a: 0, va: 0, b: 0, vb: 0, l: R.range(0.74, 1.0), w: R.range(0.85, 1.2) });
      }
    }
    [this.tampaM] = all(dynC('tampa'), cab, inn, { n: this.tampas.length, shade: false });
    this.miolo.push(this.tampaM);
    this.tampaK = -1;
    this.maskM = this.put(dynC('mascara').g.build(), inn, cab, { n: this.masks.length, shade: false });
    this.maskM.visible = false;
    // Passageiros
    const P = (this.people = new People(g));
    this.pax = [];
    for (const w of WHO) {
      const geo = P.still({ ...w.o, pose: 'seat', outras: [w.p, ['brace', [0, -0.6]]] });
      yield;
      for (const [r, s, c] of w.at) {
        const m = this.put(geo, crew, cab), k = R.range(0.93, 1.02);
        this.pax.push({ m, x: s * COL[c], z: seatZ(r) - 0.03, k, ph: R.range(0, 6), yaw: R.range(-0.05, 0.05) });
      }
      yield;
    }
    // Ethan, Marina e os dois pilotos têm esqueleto e atuam
    const cabM = { uniforms: L0.u, fpars: L0.fpars, frag: L0.frag };
    this.davi = new People(g, g.quality ? 'davi0' : 'davi1').actor({ barba: true, pose: 'seat', mat: cabM });
    remenda(this.davi.geo);
    this.relogio = new Watch(g, this.davi.rig, { mat: inn, film: true });
    this.relogio.visor.mostra(0, [['01', 'lua', '22°C', '0309', 1, 1]]);
    yield;
    this.marina = P.actor({ ...MARINA, mat: cabM });
    yield;
    this.pilotos = [];
    for (const o of PILOTOS) {
      const a = P.actor({ camisa: 0xf2f2ee, jaqueta: 0xf2f2ee, calca: 0x1c2430, couro: 0x17181a, pose: 'manche', ...o, mat: cabM });
      a.pose = Object.assign(posePropria(), { hip: [0.47, -0.06, -6], legs: { L: [0.15, 0.50, 4, 0], R: [-0.15, 0.50, -4, 0] } });
      a.an.setPose(a.pose);
      this.pilotos.push(a);
      yield;
    }
    this.davi.pose = posePropria();
    this.davi.an.setPose(this.davi.pose);
    this.atores = [this.davi, this.marina, ...this.pilotos];
    for (const a of this.atores) {
      this.mats.push(a.mat);
      a.mesh.renderOrder = -20;
      a.mesh.visible = false;
      a.c.view.set(0, 0, 0);
    }
    yield;
    this.panel();
    this.outside();
    this.fogo();
    for (const o of [this.G, ...this.atores.map((a) => a.mesh)]) o.userData.cena = true;
    g.scene.add(this.G);
    this.ready = true;
  }
  // Telas do painel, do notebook e o cartão de segurança: desenhados na hora
  panel() {
    const mk = (tex, o, side) => this.mat(makeMat({
      name: 'tela', unlit: true, noSea: true, noFog: true, shadow: false, side, noFlip: true, uniforms: { uTela: { value: tex }, ...o }, varyings: 'varying vec2 vUv;\n', fpars: 'uniform sampler2D uTela; uniform float uPow, uGl; uniform vec3 uTom;\n', vert: 'vUv = uv; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
      frag: /* glsl */ `
        float ln = floor(vUv.y * 90.0), tk = floor(uTime * 22.0), r = fract(sin(ln * 12.9898 + tk * 78.233) * 43758.5453), r2 = fract(sin(floor(vUv.y * 11.0) * 39.3 + tk * 11.7) * 24634.6);
        vec2 q = vUv; q.x += (r - 0.5) * 0.10 * uGl * step(0.45, r2); vec3 t = texture2D(uTela, q).rgb; t = mix(t, t.gbr + vec3(0.25, 0.05, 0.5) * r, uGl * step(0.72, r2));
        s.emis = (t * t + vec3(0.0015, 0.002, 0.003)) * uTom * uPow * (1.0 - 0.75 * uGl * step(0.8, r));`,
    })), U = (k) => ({ uPow: { value: k }, uGl: { value: 0 }, uTom: { value: new Vector3(1, 1, 1) } });
    // Retângulos virados para −z, com o lado direito de quem lê em −x
    const quads = (l) => {
      const p = [], n = [], u = [], i = [], b = new BufferGeometry();
      l.forEach(([x, y, z, w, h, [u0, v0, u1, v1]], j) => {
        p.push(x + w, y + h, z, x - w, y + h, z, x - w, y - h, z, x + w, y - h, z);
        for (let q = 0; q < 4; q++) n.push(0, 0, -1);
        u.push(u0, v0, u1, v0, u1, v1, u0, v1);
        i.push(j * 4, j * 4 + 2, j * 4 + 1, j * 4, j * 4 + 3, j * 4 + 2);
      });
      b.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      b.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
      b.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2));
      b.setIndex(i);
      return b;
    }, T = [0, 1, 1, 0];
    this.scr = U(1);
    this.tex = [painel(), (this.nota = notebook()), cartaoTex()];
    this.put(quads([[0.92, 'pfd'], [0.62, 'mapa'], [0.18, 'motor'], [-0.18, 'mapa'], [-0.62, 'mapa'], [-0.92, 'pfd']].map(([x, k]) => [x, 0.02, -0.0115, 0.115, 0.125, telaRect(k)])), mk(this.tex[0], this.scr), this.dyn.telas.q, { shade: false });
    this.nbU = U(1);
    this.put(quads([[0, 0.110, -0.0004, 0.148, 0.0962, T]]), mk(this.nota, this.nbU), this.dyn.nbTampa.q, { shade: false });
    // Cartão: papel plastificado de duas faces, clareado pela luz que houver na cabine
    this.cardU = U(0.1);
    const q = new Group();
    q.matrixAutoUpdate = false;
    this.parts.cabine.add(q);
    this.dyn.cartao = { q, M0: new Matrix4() };
    this.put(quads([[0, 0, 0, 0.123, 0.082, T]]), mk(this.tex[2], this.cardU, DoubleSide), q, { shade: false });
  }
  // Feixes que entram pelas janelas e farrapos de nuvem do lado de fora
  outside() {
    const p = [], u = [], e = [], ix = [], V = this.u, W = [];
    for (let k = 0; k < 19; k++) if (winZ(k) > Z0 + 0.3 && winZ(k) < NOSE - 1.9) W.push(winZ(k));
    for (const zc of W) for (let k = -1; k <= 1; k++) {
      const b = p.length / 3, z = zc + k * 0.06;
      for (const [t, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        p.push(1.85, 0.21 + v * 0.28, z);
        u.push(t, v);
        e.push(k / 1.8);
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
        s.emis = uCaV.rgb; s.alpha = pow(1.0 - vB.x, 1.4) * smoothstep(0.0, 0.10, vB.x) * (1.0 - v * v) * (1.0 - vB.z * vB.z) * (0.35 + 1.3 * n) * 0.075 * uBe * smoothstep(0.35, 1.5, length(vWP - uCam));`,
    })), this.parts.cabine, { shade: false, order: ORDER.LUZ });
    this.beam.frustumCulled = false;
    // Nuvens: folhas macias que correm para trás, do lado da janela de Ethan
    const P = [], A = [], B = [], I = [], R = new Rng(5);
    for (let i = 0; i < 20; i++) {
      const b = P.length / 3, x = R.range(9, 46), a = [R.range(0, 1), R.range(-9, 3) - x * 0.20, R.range(5, 13) * (0.6 + x * 0.03), R.range(0.75, 1.3)];
      for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(x, w, q);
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
  // Luzes de navegação, o clarão das explosões e os rastros de fumaça do motor e do rabo
  fogo() {
    const w = asaEm(ASA.ponta), zp = zs(w.le + 0.4), y = w.y, add = (l, par) => {
      const f = flareMesh(l);
      f.matrixAutoUpdate = false;
      this.parts[par].add(f);
      this.meshes.push(f);
      this.mats.push(f.material);
      return f;
    };
    add([{ p: [-ASA.ponta - 0.1, y, zp], c: [0.1, 1.5, 0.5], s: 0.28 }, { p: [-ASA.ponta, y, zp - 1.2], c: [2.6, 2.7, 3.0], s: 0.42, w: 1 }, { p: [0, 2.06, zs(12)], c: [2.2, 0.15, 0.08], s: 0.26, w: 1 }], 'fora');
    add([{ p: [ASA.ponta + 0.1, y, zp], c: [1.9, 0.16, 0.10], s: 0.28 }, { p: [ASA.ponta, y, zp - 1.2], c: [2.6, 2.7, 3.0], s: 0.42, w: 1 }], 'ponta');
    add([{ p: [0, 1.2, zs(37.5)], c: [2.0, 2.0, 2.2], s: 0.26 }], 'rabo');
    this.brilho = add([{ p: [0, 0, 0], c: [2.4, 0.9, 4.6], s: 0.55 }], 'fora'); // halo do estilhaço
    this.clarao = add([{ p: [ENG[0], ENG[1] + 0.2, ENG[2] + 0.4], c: [6, 2.7, 0.75], s: 1.9 }], 'fora'); // explosão
    this.rastro = new Trail(this.g.scene, { n: this.g.quality ? 56 : 40 });
    this.rastroR = new Trail(this.g.scene, { n: 30, w0: 1.1, passo: 0.11, k: 0.8 });
    for (const r of [this.rastro, this.rastroR]) this.mats.push(r.mesh.material);
  }

  // ---- Movimento ----
  fly(x, y, z, yaw, pitch, roll, v = 0, dir = null) {
    this.pos.set(x, y, z);
    this.G.matrix.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-pitch, yaw, roll, 'YXZ')), _s.set(1, 1, 1));
    this.G.matrixWorldNeedsUpdate = true;
    dir ? this.vel.copy(dir) : this.vel.set(0, 0, v).applyQuaternion(_q);
    this.baixo.set(0, -1, 0).applyQuaternion(_q.invert());
    this.u.uCaI.value.copy(this.G.matrix).invert();
  }
  // Ponto do avião em coordenadas do mundo
  pt(x, y, z) {
    return _p.set(x, y, z).applyMatrix4(this.G.matrix).toArray();
  }
  power(id, k) {
    const q = this.dyn[id].glow;
    if (q) q.uPow.value = k;
  }
  // Coloca uma peça solta: posição e giros no referencial do avião
  poe(id, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
    const q = this.dyn[id].q;
    q.matrix.copy(at(x, y, z, rx, ry, rz, s));
    q.matrixWorldNeedsUpdate = true;
  }
  // Peça de 1 m em +z (tira do cinto) ou +y (mangueira) esticada de a até b
  estica(id, a, b, eixo = 'z') {
    const q = this.dyn[id].q, d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1e-3;
    d.divideScalar(l);
    if (eixo === 'z') _m.lookAt(d, _p.set(0, 0, 0), _s.set(0, 1, 0));
    else _m.makeRotationFromQuaternion(_q.setFromUnitVectors(_s.set(0, 1, 0), d));
    q.matrix.copy(_m).scale(eixo === 'z' ? _s.set(1, 1, l) : _s.set(1, l, 1)).setPosition(a[0], a[1], a[2]);
    q.matrixWorldNeedsUpdate = true;
  }
  // Tubo de 1 m em +y dobrado numa curva de quatro pontos: a mangueira da máscara
  arco(id, a, b, c, d) {
    const q = this.dyn[id].q, m = q.children[0], A = m.geometry.attributes.position, N = m.geometry.attributes.normal, o = (this.tubo ??= { p: A.array.slice(), n: N.array.slice() }), P = [a, b, c, d];
    m.frustumCulled = false;
    q.matrix.identity();
    q.matrixWorldNeedsUpdate = true;
    for (let i = 0; i < A.count; i++) {
      const t = o.p[i * 3 + 1], v = 1 - t, w = [v * v * v, 3 * v * v * t, 3 * v * t * t, t * t * t], k = [-v * v, v * v - 2 * v * t, 2 * v * t - t * t, t * t];
      const pt = (w3, e) => P.reduce((s, r, j) => s + r[e] * w3[j], 0);
      _v.set(pt(k, 0), pt(k, 1), pt(k, 2)).normalize();
      _p.set(0.25, 0, 0.97).cross(_v).normalize();
      _s.crossVectors(_v, _p);
      for (const [R, O, z] of [[A.array, o.p, 1], [N.array, o.n, 0]]) {
        const x = O[i * 3], y = z ? 0 : O[i * 3 + 1], u = O[i * 3 + 2];
        for (let e = 0; e < 3; e++) R[i * 3 + e] = (z ? pt(w, e) : 0) + _p.getComponent(e) * x + _s.getComponent(e) * u + _v.getComponent(e) * y;
      }
    }
    _s.set(1, 1, 1);
    A.needsUpdate = N.needsUpdate = true;
  }
  mostra(on, ...ids) {
    for (const id of ids) this.dyn[id].q.visible = on;
  }
  folha(i, k) {
    const d = this.dyn['folha' + i];
    d.q.matrix.copy(d.M0).multiply(_m.makeRotationZ(BINS[i][0] * 1.35 * k));
    d.q.matrixWorldNeedsUpdate = true;
  }
  gira(a) {
    const d = this.dyn.ventoinha;
    d.q.matrix.copy(d.M0).multiply(_m.makeRotationY(a));
    d.q.matrixWorldNeedsUpdate = true;
  }
  // Manche do piloto i: puxa (rad) e giro do volante. Devolve onde as mãos agarram, no referencial da poltrona
  manche(i, puxa, giro) {
    const s = i ? -1 : 1, x = s * PILOTO.x, z = PILOTO.z, cs = Math.cos(-puxa), sn = Math.sin(-puxa), cy = 0.02 + 0.72 * cs + 0.315 * sn, cz = 0.72 + 0.72 * sn - 0.315 * cs, inc = -0.18 - puxa;
    const c = this.dyn['coluna' + i].q;
    c.matrix.makeRotationX(-puxa).setPosition(0, 0, 0);
    c.matrix.premultiply(_n.makeTranslation(x, FL + 0.02, z + 0.72)).multiply(_n.makeTranslation(0, -0.02, -0.72));
    c.matrixWorldNeedsUpdate = true;
    this.poe('volante' + i, x, FL + cy, z + cz, inc, 0, giro);
    const m = this.pilotos[i].pose.hands;
    _q.setFromEuler(_e.set(inc, 0, giro, 'YXZ'));
    for (const [k, q] of [['R', -1], ['L', 1]]) {
      _v.set(q * 0.176, 0.055, 0).applyQuaternion(_q);
      const t = _p.set(-q * 0.12, 0.96, -0.12).applyQuaternion(_q);
      m[k] = [_v.x, cy + _v.y, cz + _v.z, t.x, t.y, t.z, -q * 0.10, 0.12, 0.98];
    }
    this.pilotos[i].pose.dedos.R = this.pilotos[i].pose.dedos.L = 0.8;
  }
  // Desprende um grupo: ele segue sozinho, com velocidade e giro próprios, em volta do seu centro
  solta(id, c, dv, w) {
    if (this.livres[id]) return;
    const p = new Vector3(...c).applyMatrix4(this.G.matrix), q = new Quaternion().setFromRotationMatrix(this.G.matrix);
    this.livres[id] = { c: new Vector3(...c), p, q, v: this.vel.clone().add(new Vector3(...dv).applyQuaternion(q)), w: new Vector3(...w) };
  }
  junta() {
    this.livres = {};
    for (const id of ['rabo', 'ponta']) {
      this.parts[id].matrix.identity();
      this.parts[id].matrixWorldNeedsUpdate = true;
    }
  }
  // Passageiros e máscaras só existem para quem está dentro
  show(k) {
    const fora = k === 'fora', P = this.parts, cab = k === 'cabine';
    this.G.visible = true;
    P.cabine.visible = P.cockpit.visible = true;
    P.cabine.visible = cab || fora;
    P.cockpit.visible = k === 'cockpit' || fora;
    P.fora.visible = true;
    P.rabo.visible = P.ponta.visible = cab || fora;
    for (const m of this.miolo) m.visible = !fora;
    for (const p of this.pax) p.m.visible = cab;
    this.dyn.janelas.q.visible = fora;
    this.dyn.telas.q.visible = !fora;
    this.davi.mesh.visible = this.marina.mesh.visible = cab;
    for (const m of this.relogio.m) m.visible = cab;
    for (const a of this.pilotos) a.mesh.visible = k === 'cockpit';
  }
  update(dt) {
    this.t += dt;
    const t = this.t, [sx, sz, sy] = this.sway, g = this.baixo, inv = _m.copy(this.G.matrix).invert();
    // Os corpos pendem para o lado baixo do avião
    const pende = clamp(Math.atan2(g.x, -g.y) * 0.32, -0.3, 0.3), cai = clamp(Math.atan2(g.z, -g.y) * 0.28, -0.25, 0.25);
    for (const p of this.pax) if (p.m.visible) {
      const a = Math.sin(t * 7.3 + p.ph), b = Math.sin(t * 9.1 + p.ph * 1.7);
      p.m.matrix.copy(at(p.x, FL + 0.004 + Math.abs(sy) * 0.03 * (0.5 + 0.5 * a), p.z, sz * 0.10 + cai + b * Math.abs(sy) * 0.03, p.yaw, -pende + sx * 0.10 + a * Math.abs(sy) * 0.03, p.k));
      p.m.matrixWorldNeedsUpdate = true;
    }
    // Máscaras: caem, quicam no fim da mangueira e pendem para onde a gravidade puxa
    const M = this.maskM, a0 = Math.atan2(g.z, -g.y), b0 = Math.atan2(g.x, -g.y);
    M.visible = this.maskK > 0.001;
    if (M.visible) {
      this.masks.forEach((m, i) => {
        const T = this.maskK - m.d, y = T <= 0 ? 0 : 1 - Math.exp(-T * 5) * Math.cos(T * 15);
        for (const [k, v, f] of [['a', 'va', a0 + sz * 0.5], ['b', 'vb', b0 - sx * 0.5]]) {
          m[v] += (-(m[k] - f) * 24 * m.w - m[v] * 1.6 + (i % 7 - 3) * Math.abs(sy) * Math.sin(t * 13 + i) * 1.6) * dt;
          m[k] = clamp(m[k] + m[v] * dt, -1.2, 1.2);
        }
        _n.compose(_p.set(m.x, psuY(Math.abs(m.x)) + 0.004, m.z), _q.setFromEuler(_e.set(-m.a, 0, m.b)), _s.set(1, Math.max(0.001, y) * m.l, 1));
        M.setMatrixAt(i, _n);
      });
      M.instanceMatrix.needsUpdate = true;
    }
    _s.set(1, 1, 1);
    // Tampas das máscaras: fechadas no voo; soltam-se, batem no fim do curso e ficam balançando
    if (this.maskK !== this.tampaK) {
      this.tampas.forEach((m, i) => {
        const T = this.maskK - m.d + 0.05;
        this.tampaM.setMatrixAt(i, _n.copy(m.M).multiply(_v2.makeRotationX(T <= 0 ? 0 : -m.k * (1 - Math.exp(-T * 4.2) * Math.cos(T * m.f)) - 0.05 * Math.sin(t * 5 + i) * Math.abs(sy))));
      });
      this.tampaM.instanceMatrix.needsUpdate = true;
      this.tampaK = this.maskK;
    }
    // Partes soltas
    for (const id in this.livres) {
      const f = this.livres[id], q = this.parts[id];
      f.v.y -= 7 * dt;
      f.v.multiplyScalar(Math.exp(-0.22 * dt));
      f.p.addScaledVector(f.v, dt);
      const w = f.w.length() * dt;
      if (w > 1e-6) f.q.premultiply(_q.setFromAxisAngle(_v.copy(f.w).normalize(), w)).normalize();
      _n.compose(f.p, f.q, _s).multiply(at(-f.c.x, -f.c.y, -f.c.z)); // em volta do próprio centro
      _s.set(1, 1, 1);
      q.matrix.compose(f.p, f.q, _s).multiply(at(-f.c.x, -f.c.y, -f.c.z)).premultiply(inv);
      q.matrixWorldNeedsUpdate = true;
    }
    this.beam.visible = this.u.uCaV.value.x + this.u.uCaV.value.y + this.u.uCaV.value.z > 0.01;
    this.cloud.visible = this.uCl.uClK.value > 0.01;
  }
  // Ator preso ao avião: x, z no chão do corredor, da poltrona ou do cockpit
  actor(a, dt, x, z, y = FL, yaw = 0, rx = 0, rz = 0) {
    a.update(dt, _m.multiplyMatrices(this.G.matrix, at(x, y, z, rx, yaw, rz)));
    if (a === this.davi) this.relogio.prende(a.mesh.matrix, a.mesh.visible);
  }
  dispose() {
    const seen = new Set();
    for (const m of this.meshes) {
      uncast(m);
      if (!seen.has(m.geometry)) m.geometry.dispose();
      seen.add(m.geometry);
      if (m.isInstancedMesh) m.dispose();
    }
    this.relogio?.dispose();
    for (const a of this.atores || []) a.dispose();
    for (const r of [this.rastro, this.rastroR]) r?.dispose();
    for (const t of this.tex || []) t.dispose();
    for (const m of this.mats) dropMat(m);
    this.g.scene.remove(this.G);
  }
}
export { MARINA };
