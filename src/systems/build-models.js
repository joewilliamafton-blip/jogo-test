// Modelos das construções: madeira roliça amarrada, pedra empilhada, folhas trançadas e pano esticado.
import { Geo, srgb } from '../utils/geo.js';
import { Rng, hash2 } from '../utils/noise.js';
import { LAYER as L } from '../render/layers.js';
import { COL as C, curve, wrap, ITEM_GEO } from './item-models.js';
import { strip, card } from '../world/tree-models.js';

const TAU = Math.PI * 2;
// Tora roliça entre dois pontos, com casca e topos cortados
function pole(g, a, b, r0, r1 = r0 * 0.88, o = {}) {
  const n = o.n ?? 6, w = o.wob ?? 0.012, s = (o.seed ?? a[0] * 3.1 + b[2] * 7.7) % 9;
  g.set(o.col || C.bark, o.layer ?? L.BARK, 1).tube(curve(n, (t) => [a[0] + (b[0] - a[0]) * t + Math.sin(t * 7 + s) * w, a[1] + (b[1] - a[1]) * t + Math.cos(t * 5 + s) * w * 0.6, a[2] + (b[2] - a[2]) * t + Math.cos(t * 8 + s * 2) * w]), (t, q) => (r0 + (r1 - r0) * t) * (1 + 0.07 * Math.sin(q * 3 + t * 11 + s)), o.seg ?? 8, { us: 0.8, vs: 1.6, cap0: true, cap1: true, capMat: [srgb(0xb58a58), L.RINGS, 1] });
  return g;
}
// Amarração de corda num ponto, ao redor de um eixo
function lash(g, x, y, z, r, o = {}) {
  g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
  wrap(g, 0, r, o.n ?? 4, C.rope, 0.013);
  g.pop();
  return g;
}
function plank(g, x, y, z, w, h, d, o = {}) {
  const k = hash2((x * 97) | 0, (z * 89 + y * 31) | 0, 7) / 4294967296;
  g.set((o.col || C.wood).map((v) => v * (0.82 + k * 0.36)), L.PLANK, 1).push(x, y, z, o.rx || 0, o.ry || 0, (o.rz || 0) + (k - 0.5) * (o.jit ?? 0.012)).box(w, h, d, { bevel: 0.006, us: 1.4, ou: k * 5, ov: k * 3, ao: o.ao ?? 1 }).pop();
  return g;
}
const ROCKS = [srgb(0x8d8a84), srgb(0x77736c), srgb(0x9a958b), srgb(0x6b6a68)];
const stone = (g, x, y, z, r, seed, o = {}) => g.set(o.col || ROCKS[(seed * 7) & 3], L.ROCK, 1).push(x, y, z, 0, seed * 1.7, 0).rock(r * (o.sx ?? 1.1), r * (o.sy ?? 0.72), r * (o.sz ?? 0.9), seed, o.d ?? 8, { cuts: 5, rough: 0.35, us: 1, vs: 0.7 }).pop();

const M = {};
// ---- Fogueira ----
M.fogueira = () => {
  const g = new Geo();
  g.set(srgb(0x2c2824), L.ROCK, 1.2).push(0, 0.012, 0).lathe([[0.001, 0.018, 0.7], [0.2, 0.014, 0.6], [0.34, 0.002, 0.5], [0.46, -0.03, 0.4]].reverse().map((p) => p), 14, { us: 2, vs: 2 }).pop();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.1;
    stone(g, Math.cos(a) * 0.42, 0.055, Math.sin(a) * 0.42, 0.125 + (i % 3) * 0.018, i + 2, { d: 9 });
  }
  return g;
};
M.lenha = () => {
  const g = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3, r = 0.27 + (i % 2) * 0.04;
    pole(g, [Math.cos(a) * r, 0.03, Math.sin(a) * r], [Math.cos(a + 2.7) * 0.05, 0.34 + (i % 3) * 0.04, Math.sin(a + 2.7) * 0.05], 0.034, 0.026, { seg: 6, n: 4, seed: i });
  }
  pole(g, [-0.24, 0.045, 0.06], [0.25, 0.055, -0.03], 0.045, 0.04, { seg: 7, n: 4 });
  pole(g, [0.05, 0.05, -0.23], [-0.04, 0.10, 0.24], 0.04, 0.036, { seg: 7, n: 4 });
  return g;
};
// ---- Saco de dormir sobre esteira de folhas ----
M.cama = () => {
  const g = new Geo(), r = new Rng(12);
  for (const s of [-1, 1]) pole(g, [s * 0.43, 0.05, -1.0], [s * 0.45, 0.05, 1.0], 0.045, 0.04, { seg: 7 });
  for (let i = 0; i < 26; i++) {
    const z = -0.92 + (i / 25) * 1.85, s = i % 2 ? 1 : -1;
    strip(g, r, [s * 0.52, 0.045 + (i % 3) * 0.012, z], s > 0 ? Math.PI + r.range(-0.12, 0.12) : r.range(-0.12, 0.12), 0.10, 1.05, 0.26, i % 3 ? 'long' : 'banana', { droop: 0.22, seg: 3, fold: 0.05, flex: 0.05, ao0: 0.7, tint: [1.15, 0.98, 0.62], sss: 0.3 });
  }
  // Cobertor dobrado e travesseiro de folhas enroladas em pano
  const T = srgb(0x7b4a34);
  g.set(T, L.CLOTH, 1).sheet(10, 14, (u, v) => {
    const x = (u - 0.5) * 0.80, z = -0.34 + v * 1.26, e = Math.abs(u - 0.5) * 2;
    return [x, 0.135 - Math.pow(e, 5) * 0.07 + Math.sin(z * 9 + x * 6) * 0.008 + Math.sin(x * 17) * 0.004, z];
  }, { normal: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n), two: true });
  g.set(srgb(0xa8895a), L.CLOTH, 1).sheet(10, 2, (u, v) => [(u - 0.5) * 0.80, 0.147 - Math.pow(Math.abs(u - 0.5) * 2, 5) * 0.07, -0.36 + v * 0.16], { normal: () => [0, 1, 0], two: true });
  g.set(srgb(0xb9a47c), L.CLOTH, 1).push(0, 0.15, -0.70).ball(0.29, 0.075, 0.15, 14, 8, (d) => 1 + 0.06 * Math.sin(d[0] * 9)).pop();
  return g;
};
// ---- Abrigo de folhas: cumeeira, caibros e três fiadas de palha ----
M.abrigo = () => {
  const g = new Geo(), r = new Rng(5), H = 1.78, W = 1.22, D = 1.25;
  for (const z of [-D, D]) {
    for (const s of [-1, 1]) pole(g, [s * W, -0.25, z], [s * -0.10, H + 0.14, z * 0.985], 0.05, 0.038);
    lash(g, 0, H, z, 0.075, { rx: 0, n: 6 });
  }
  pole(g, [0, H + 0.015, -D - 0.28], [0, H + 0.03, D + 0.32], 0.05, 0.042, { n: 8 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const y = 0.32 + i * 0.40, x = s * W * (1 - y / H);
    pole(g, [x + s * 0.045, y, -D - 0.12], [x + s * 0.05, y, D + 0.14], 0.022, 0.018, { seg: 5, n: 5 });
  }
  // Folhas sobrepostas de baixo para cima
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) {
    const y = 0.62 + row * 0.42, n = 11;
    for (let i = 0; i < n; i++) {
      const z = -D - 0.12 + ((i + (row % 2) * 0.5) / (n - 1)) * (D * 2 + 0.24), x = s * W * (1 - y / H) + s * 0.07;
      strip(g, r, [x * 0.92, y + 0.06 + r.range(-0.02, 0.03), z], s > 0 ? r.range(-0.1, 0.1) : Math.PI + r.range(-0.1, 0.1), -0.93 + r.range(-0.05, 0.05), 0.86, 0.36, i % 3 === 0 ? 'banana' : 'coco', { droop: -0.12, seg: 3, fold: 0.05, flex: 0.10, ao0: 0.6, tint: [1.12, 0.96, 0.62], sss: 0.45 });
    }
  }
  // Fundo fechado
  for (let i = 0; i < 9; i++) {
    const x = -0.95 + (i / 8) * 1.9, top = H * (1 - Math.abs(x) / W) * 0.98 + 0.05;
    strip(g, r, [x, top, -D - 0.05], -Math.PI / 2 + r.range(-0.1, 0.1), -1.45, top + 0.05, 0.34, 'coco', { droop: 0.05, seg: 3, fold: 0.05, flex: 0.08, ao0: 0.7, tint: [1.05, 0.95, 0.65], sss: 0.4 });
  }
  // Palha no chão
  for (let i = 0; i < 12; i++) card(g, r, [r.range(-0.7, 0.7), 0.03 + i * 0.002, r.range(-1.0, 1.0)], [r.range(-0.08, 0.08), 1, r.range(-0.08, 0.08)], 0.75, 'twigs', [0, -1, 0], 1, { flex: 0, sss: 0.1, tint: [1.25, 1.02, 0.6], bow: 0.02 });
  return g;
};
// ---- Caixa ----
M.caixa = () => {
  const g = new Geo(), W = 0.92, H = 0.46, D = 0.56;
  for (let i = 0; i < 3; i++) {
    const y = 0.09 + i * 0.145;
    for (const s of [-1, 1]) {
      plank(g, 0, y, s * (D / 2 - 0.012), W - 0.02, 0.138, 0.024);
      plank(g, s * (W / 2 - 0.012), y, 0, 0.024, 0.138, D - 0.05);
    }
  }
  plank(g, 0, 0.035, 0, W - 0.05, 0.024, D - 0.05, { ao: 0.6 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) plank(g, x * (W / 2 - 0.045), H / 2 + 0.005, z * (D / 2 + 0.010), 0.062, H, 0.024, { col: C.woodD });
  for (const s of [-1, 1]) g.set(C.rope, L.ROPE, 1).tube(curve(11, (t) => [s * (W / 2 + 0.012 + Math.sin(t * Math.PI) * 0.055), 0.33 - Math.sin(t * Math.PI) * 0.085, -0.11 + t * 0.22]), 0.011, 6, { us: 0.5, vs: 9, cap0: true, cap1: true });
  g.set([0.02, 0.016, 0.012], L.SMOOTH, 1).push(0, 0.055, 0).box(W - 0.08, 0.004, D - 0.08, { bevel: 0, ao: 0.5 }).pop();
  return g;
};
// Tampa com a dobradiça em z = 0
M.tampa = () => {
  const g = new Geo(), W = 0.96, D = 0.60;
  for (let i = 0; i < 4; i++) plank(g, 0, 0.013, 0.074 + i * 0.149, W, 0.026, 0.142);
  for (const s of [-1, 1]) plank(g, s * 0.32, 0.036, D / 2, 0.066, 0.022, D - 0.06, { col: C.woodD });
  g.set(C.leather, L.LEATHER, 1).push(0, 0.012, D + 0.006).box(0.07, 0.13, 0.008, { bevel: 0.003, us: 4 }).pop();
  for (const s of [-1, 1]) g.set(C.leather, L.LEATHER, 1).push(s * 0.32, 0.0, 0.0).box(0.06, 0.05, 0.03, { bevel: 0.006, us: 4 }).pop();
  return g;
};
// ---- Bancada ----
M.bancada = () => {
  const g = new Geo(), H = 0.86;
  for (const s of [-1, 1]) {
    pole(g, [s * 0.68, -0.18, -0.30], [s * 0.60, H - 0.05, -0.20], 0.052, 0.044);
    pole(g, [s * 0.68, -0.18, 0.30], [s * 0.60, H - 0.05, 0.20], 0.052, 0.044);
    pole(g, [s * 0.64, H - 0.09, -0.36], [s * 0.64, H - 0.09, 0.36], 0.042, 0.038, { seg: 7 });
    lash(g, s * 0.615, H - 0.10, -0.21, 0.055, { n: 4 });
    lash(g, s * 0.615, H - 0.10, 0.21, 0.055, { n: 4 });
  }
  pole(g, [-0.72, 0.28, 0], [0.72, 0.30, 0], 0.036, 0.032, { seg: 7 });
  for (let i = 0; i < 4; i++) plank(g, (i % 2) * 0.012, H, -0.255 + i * 0.17, 1.62, 0.052, 0.163, { jit: 0.006 });
  // Bigorna de pedra, ferramentas e cordas sobre o tampo
  stone(g, 0.52, H + 0.09, -0.05, 0.16, 5, { sy: 0.55, d: 10 });
  g.set(C.wood, L.SMOOTH, 1).push(-0.42, H + 0.045, 0.10, 0, 0.5, Math.PI / 2).cyl(0.014, 0.013, 0.32, 7, {}).pop();
  stone(g, -0.565, H + 0.055, 0.185, 0.055, 8, { sy: 0.9, d: 7 });
  g.push(-0.1, H + 0.045, -0.14);
  wrap(g, 0, 0.065, 4, C.rope, 0.011);
  g.pop();
  g.set(srgb(0x9a7a4a), L.SMOOTH, 1).push(0.16, H + 0.035, 0.18, 0, 0.8, 0).box(0.24, 0.016, 0.05, { bevel: 0.003 }).pop();
  for (let i = 0; i < 9; i++) g.set(srgb(0xc49a62), L.SMOOTH, 1).push(0.05 + ((i * 37) % 40) / 100, H + 0.028, 0.02 + ((i * 53) % 24) / 100, 0, i, 0).box(0.03, 0.003, 0.012, { bevel: 0 }).pop();
  plank(g, 0, 0.34, 0, 1.2, 0.03, 0.40, { col: C.woodD, ao: 0.6 });
  stone(g, -0.35, 0.42, 0.02, 0.11, 3, {});
  stone(g, -0.12, 0.40, -0.06, 0.085, 9, {});
  return g;
};
// ---- Forno de pedra e barro ----
M.forno = () => {
  const g = new Geo(), clay = srgb(0x8a5a3c);
  g.set(clay, L.CONCRETE, 1.2).lathe([[0.60, -0.15, 0.5], [0.60, 0.10, 0.6], [0.55, 0.45, 1], [0.44, 0.78, 1], [0.27, 1.00, 1], [0.17, 1.10, 1], [0.155, 1.42, 1], [0.10, 1.43, 0.4], [0.10, 1.10, 0.1]], 18, { arc: TAU - 0.92, a0: Math.PI / 2 + 0.46, us: 4, vs: 1.4 });
  // Interior escuro e verga da boca
  g.set(srgb(0x1a1310), L.CONCRETE, 1.4).lathe([[0.10, 1.05, 0.2], [0.30, 0.85, 0.2], [0.44, 0.45, 0.25], [0.46, 0.08, 0.3], [0.001, 0.06, 0.3]], 14, { us: 3, vs: 1 });
  g.set(clay, L.CONCRETE, 1.2).push(0, 0.62, 0.44, -0.32, 0, 0).box(0.62, 0.34, 0.16, { bevel: 0.05, us: 1.6 }).pop();
  for (let ring = 0; ring < 5; ring++) {
    const y = 0.07 + ring * 0.165, rr = [0.62, 0.60, 0.555, 0.50, 0.42][ring], n = [13, 12, 11, 10, 8][ring];
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + 0.55 + ((i + (ring % 2) * 0.5) / n) * (TAU - (ring < 3 ? 1.1 : 0.2));
      if (ring < 3 && i === n - 1 && ring % 2) continue;
      stone(g, Math.cos(a) * rr, y, Math.sin(a) * rr, 0.125 - ring * 0.006, ring * 13 + i + 1, { d: 7, sy: 0.75 });
    }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) stone(g, s * 0.33, 0.11 + i * 0.19, 0.53, 0.115, 60 + i + s, { d: 7, sy: 0.85 });
  stone(g, 0, 0.50, 0.55, 0.21, 71, { d: 9, sx: 1.7, sy: 0.42, sz: 0.55 });
  g.set(srgb(0x5b5650), L.ROCK, 1).push(0, 0.02, 0.72).rock(0.40, 0.06, 0.22, 77, 9, { cuts: 4, rough: 0.3 }).pop();
  return g;
};
// ---- Coletor de chuva ----
M.coletor = () => {
  const g = new Geo(), H = 1.42;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pole(g, [x * 0.68, -0.22, z * 0.68], [x * 0.60, H, z * 0.60], 0.036, 0.028, { seg: 7 });
    lash(g, x * 0.605, H - 0.05, z * 0.605, 0.045, { n: 4 });
  }
  // Pano esticado com bojo no centro
  g.set(srgb(0x9a8a63), L.CANVAS, 1).sheet(14, 14, (u, v) => {
    const x = (u - 0.5) * 2, z = (v - 0.5) * 2, r = Math.min(1, Math.hypot(x, z) / 1.15), pull = 1 - 0.13 * (1 - Math.abs(x)) * Math.abs(z) - 0.13 * (1 - Math.abs(z)) * Math.abs(x);
    return [x * 0.60 * pull, H - 0.06 - Math.pow(1 - r, 1.25) * 0.52 + Math.sin(x * 9) * Math.sin(z * 8) * 0.008, z * 0.60 * pull];
  }, { two: true, normal: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
  // Pote de madeira escavada
  g.set(C.woodD, L.BARK, 1).lathe([[0.17, 0, 0.5], [0.235, 0.03, 0.7], [0.27, 0.22, 1], [0.255, 0.42, 1], [0.225, 0.425, 0.9], [0.235, 0.22, 0.4], [0.18, 0.07, 0.3], [0.001, 0.06, 0.3]], 16, { us: 3, vs: 1.6 });
  wrap(g, 0.34, 0.272, 3, C.rope, 0.014);
  return g;
};
M.aguaC = () => {
  const g = new Geo();
  g.set([0.10, 0.24, 0.27], L.PLASTIC, 0.06).lathe([[0.236, 0, 1], [0.12, 0, 1], [0.001, 0, 1]], 18, {});
  return g;
};
// ---- Tocha de chão ----
M.poste = () => {
  const g = new Geo();
  pole(g, [0, -0.35, 0], [0.012, 1.42, 0.008], 0.042, 0.036);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    pole(g, [Math.cos(a) * 0.036, 1.24, Math.sin(a) * 0.036], [Math.cos(a) * 0.105, 1.58, Math.sin(a) * 0.105], 0.013, 0.010, { seg: 5, n: 3, wob: 0.003 });
  }
  lash(g, 0.01, 1.30, 0.005, 0.052, { n: 5 });
  g.set(srgb(0x4d3a28), L.CLOTH, 1.2).push(0.012, 1.46, 0.008).ball(0.082, 0.095, 0.082, 10, 7, (d) => 1 + 0.14 * Math.sin(d[0] * 11 + d[1] * 9)).pop();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    stone(g, Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12, 0.075, i + 30, { d: 6 });
  }
  return g;
};
// ---- Tocha de parede: a origem fica na parede, +z para fora ----
M.tochaP = () => {
  const g = new Geo();
  // Chapa de madeira pregada, com um braço de galho que segura o cabo
  g.set(C.woodD, L.GRAIN, 1).push(0, 0, 0.014).box(0.105, 0.30, 0.028, { bevel: 0.006, us: 2.4 }).pop();
  for (const y of [-0.115, 0.115]) g.set(srgb(0x4b4a48), L.STEEL, 0.8, 0.6).push(0, y, 0.027, Math.PI / 2, 0, 0).lathe([[0.0125, 0], [0.011, 0.005], [0.0001, 0.007]], 8).pop();
  pole(g, [0, 0.05, 0.02], [0, 0.055, 0.135], 0.017, 0.015, { seg: 6, n: 3, wob: 0.002 });
  pole(g, [0, -0.095, 0.02], [0, 0.03, 0.115], 0.013, 0.012, { seg: 6, n: 3, wob: 0.002 });
  g.push(0, 0.03, 0.118, 0.34, 0, 0).add(ITEM_GEO.tocha());
  wrap(g, 0.03, 0.026, 4, C.rope, 0.008);
  g.pop();
  return g;
};
// ---- Cerca: 2 m entre os mourões, extremos em x = ±1 ----
M.cerca = () => {
  const g = new Geo();
  for (const x of [-1, 1]) pole(g, [x, -0.4, 0], [x + 0.01, 1.10, 0.01], 0.055, 0.048);
  for (let i = 0; i < 3; i++) {
    const y = 0.28 + i * 0.32;
    pole(g, [-1.12, y - 0.015, 0.062], [1.12, y + 0.02, 0.060], 0.030, 0.026, { seg: 6 });
    for (const x of [-1, 1]) lash(g, x, y, 0.028, 0.070, { n: 3 });
  }
  pole(g, [-0.95, 0.16, 0.10], [0.95, 0.98, 0.10], 0.022, 0.018, { seg: 5 });
  return g;
};

const cache = {};
export const buildGeo = (k) => (cache[k] ??= M[k]().build());
