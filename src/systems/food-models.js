// Comidas, frutos, sementes, peixes e objetos achados. Mesma convenção das armas: origem onde a mão segura.
import { Geo, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { gnoise3 } from '../utils/noise.js';
import { TINTA as T, cabo, voltas, no, tira, sorte, lascada } from './craft-geo.js';
import { folha, RECURSOS } from './resource-models.js';

const linha = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const n3 = (d, k, s = 0) => gnoise3(d[0] * k + s, d[1] * k + s * 0.7, d[2] * k);
const C = { verde: srgb(0x4f7f2c), folha: srgb(0x4a8a30), preto: srgb(0x17181a), vermelho: srgb(0xb12a20), cobre: srgb(0xb9683a), papel: srgb(0xe6dcc2), aco: srgb(0xb9bfc4), latao: srgb(0xc79a48) };
const talo = (g, P, r0, r1, col = C.verde, seg = 6) => g.set(col, L.BAMBOO, 1).tube(P, (t) => r0 + (r1 - r0) * t, seg, { us: 0.3, vs: 5, cap1: true });
const anel = (g, r, t, y, o = {}) => g.tube(linha(o.n ?? 14, (u) => [Math.cos(u * 6.28319) * r, y, Math.sin(u * 6.28319) * r]), t, o.seg ?? 6, { up: [0, 1, 0], us: 0.4, vs: 6 });

// Peixe: corpo com boca, guelra, linha lateral e nadadeiras de raios
const nada = (g, P, col, dobra = 0) => {
  // P: contorno [[z, y]...] em leque a partir da base; dobra: curva lateral
  g.set(col, L.SCALE, 0.6);
  const n = P.length - 1;
  return g.sheet(n * 2, 3, (u, v) => {
    const k = u * n, i = Math.min(n - 1, Math.floor(k)), t = k - i, A = P[i], B = P[i + 1], b = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], e = [A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t], r = 1 - 0.05 * (Math.round(u * n * 2) % 2) * v;
    return [dobra * v * v + 0.0012 * (Math.round(u * n * 2) % 2 ? 1 : -1) * v, b[1] + (e[1] - b[1]) * v * r, b[0] + (e[0] - b[0]) * v * r];
  }, { two: true, rect: [0, 0, 1, 0.5], tint: (u, v) => (0.72 + 0.4 * (Math.round(u * n * 2) % 2)) * (1 - 0.25 * v) });
};
const fishGeo = (o) => {
  const g = new Geo(), l = o.l, h = o.h, w = o.w, n = 18, seg = 14, F = o.fin || o.top;
  const prof = (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.985 + 0.012), o.f ?? 0.62)), 0.8) * (1 - 0.15 * t) + 0.02;
  const base = g.count, mix = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = l * (0.5 - t * 0.84), k = t > 0.97 ? 0.13 : prof(t), guelra = Math.exp(-(((t - 0.215) / 0.012) ** 2));
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * 6.28319, sy = Math.sin(a), cx = Math.cos(a), q = 1 - 0.05 * guelra * (Math.abs(cx) > 0.35 ? 1 : 0), y = sy * h * k * 0.5 * q, x = Math.sign(cx) * Math.pow(Math.abs(cx), 0.86) * w * k * 0.5 * q, top = (sy + 1) / 2;
      let c = top > 0.66 ? mix(o.side, o.top, Math.min(1, (top - 0.66) * 7)) : top > 0.26 ? mix(o.belly, o.side, Math.min(1, (top - 0.26) * 5)) : o.belly;
      if (o.bars && top > 0.25) c = mix(c, o.bar, Math.max(0, Math.min(1, (Math.sin(t * o.bars + sy * 0.5) - 0.3) * 3)) * 0.85);
      if (o.band) c = mix(c, o.band, Math.max(0, 1 - Math.abs(top - 0.52) / 0.12) * 0.9);
      if (!o.band && Math.abs(top - 0.56) < 0.03 && t > 0.22) c = c.map((v) => v * 0.62);
      if (guelra > 0.4 && Math.abs(cx) > 0.35) c = c.map((v) => v * 0.5);
      g.set(c, t < 0.2 ? L.SKIN : L.SCALE, t < 0.2 ? 0.42 : 0.5, 0.12);
      g.v(x, y, z, cx * h, sy * w, i === 0 ? 0.02 : t < 0.2 ? 0.012 : -0.004, (j / seg) * 1.0, t * 2.4, 0.62 + top * 0.38);
    }
  }
  const W = seg + 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
    const a = base + i * W + j;
    g.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
  }
  // Boca: dois lábios e a fenda escura
  g.set([0.02, 0.012, 0.012], L.SKIN, 0.6).push(0, -h * 0.012, l * 0.497).ball(w * 0.13, h * 0.028, l * 0.016, 8, 5).pop();
  for (const s of [1, -1]) g.set(mix(o.side, o.belly, 0.5).map((v) => v * 0.8), L.SKIN, 0.5).tube(linha(7, (t) => [Math.cos(t * Math.PI) * w * 0.15, -h * 0.012 + s * h * 0.026, l * (0.485 + 0.020 * Math.sin(t * Math.PI))]), h * 0.017, 5);
  const tz = l * -0.335, R = o.tail || 1, Dd = o.dorsal || 1;
  nada(g, [[tz + l * 0.02, h * 0.055, tz - l * 0.175, h * 0.56 * R], [tz + l * 0.01, h * 0.03, tz - l * 0.135, h * 0.30 * R], [tz, 0, tz - l * 0.10, 0], [tz + l * 0.01, -h * 0.03, tz - l * 0.135, -h * 0.30 * R], [tz + l * 0.02, -h * 0.055, tz - l * 0.175, -h * 0.56 * R]], F);
  nada(g, [[l * 0.17, h * 0.42, l * 0.11, h * (0.50 + 0.22 * Dd)], [l * 0.08, h * 0.44, l * 0.02, h * (0.50 + 0.33 * Dd)], [-l * 0.03, h * 0.38, -l * 0.10, h * (0.46 + 0.24 * Dd)], [-l * 0.14, h * 0.25, -l * 0.21, h * (0.34 + 0.12 * Dd)]], F);
  nada(g, [[-l * 0.05, -h * 0.34, -l * 0.09, -h * 0.66], [-l * 0.13, -h * 0.25, -l * 0.18, -h * 0.48], [-l * 0.19, -h * 0.17, -l * 0.23, -h * 0.30]], F);
  for (const s of [1, -1]) {
    g.push(s * w * 0.44, -h * 0.10, l * 0.26, 0, s * -0.65, s * 0.35);
    nada(g, [[0, h * 0.07, -l * 0.10, h * 0.17], [0, 0, -l * 0.155, 0], [0, -h * 0.07, -l * 0.11, -h * 0.17]], F, s * 0.004);
    g.pop();
    g.push(s * w * 0.18, -h * 0.43, l * 0.10, 0, s * -0.3, s * 0.5);
    nada(g, [[0, h * 0.02, -l * 0.06, -h * 0.16], [-l * 0.03, 0, -l * 0.09, -h * 0.06]], F);
    g.pop();
    // Olho: órbita, íris dourada e pupila
    const p = prof(0.115) * 0.5, ex = s * w * p * 0.80;
    g.set(mix(o.top, o.side, 0.5).map((v) => v * 0.55), L.SKIN, 0.6).push(ex * 0.97, h * 0.075, l * 0.403).ball(w * 0.075, h * 0.098, h * 0.098, 12, 8).pop();
    g.set([0.72, 0.60, 0.22], L.PLASTIC, 0.12).push(ex * 1.03, h * 0.075, l * 0.404).ball(w * 0.075, h * 0.080, h * 0.080, 12, 8).pop();
    g.set([0.008, 0.008, 0.01], L.PLASTIC, 0.06).push(ex * 1.10, h * 0.075, l * 0.405).ball(w * 0.062, h * 0.046, h * 0.046, 10, 6).pop();
  }
  return g;
};
export const FISH_LOOK = {
  tucunare: { l: 0.46, h: 0.15, w: 0.075, top: srgb(0x55682a), side: srgb(0xc4a63a), belly: srgb(0xe8d9a0), bars: 15, bar: srgb(0x26301a), fin: srgb(0xa5512a) },
  tilapia: { l: 0.32, h: 0.15, w: 0.06, top: srgb(0x4a5a5e), side: srgb(0x8fa0a0), belly: srgb(0xd8d8cc), bars: 22, bar: srgb(0x5f7072) },
  traira: { l: 0.40, h: 0.09, w: 0.07, top: srgb(0x3d3524), side: srgb(0x6d5f40), belly: srgb(0xc9bd98), f: 0.5 },
  piaba: { l: 0.17, h: 0.055, w: 0.026, top: srgb(0x5f7d8a), side: srgb(0xc9d6da), belly: srgb(0xf0f0ea), band: srgb(0x2f8fb5), fin: srgb(0xc9553a) },
  truta: { l: 0.38, h: 0.10, w: 0.06, top: srgb(0x4b5a3c), side: srgb(0xb5a98f), belly: srgb(0xe9e2d0), band: srgb(0xc9685a), f: 0.55 },
  robalo: { l: 0.52, h: 0.13, w: 0.075, top: srgb(0x51625c), side: srgb(0xb9c2b8), belly: srgb(0xeeeee6), band: srgb(0x1f2624), fin: srgb(0xbfa24a), f: 0.56 },
  sardinha: { l: 0.20, h: 0.05, w: 0.026, top: srgb(0x1f4a66), side: srgb(0xb9ccd6), belly: srgb(0xf2f5f5) },
  papagaio: { l: 0.36, h: 0.15, w: 0.065, top: srgb(0x1f8f8a), side: srgb(0x35b5a0), belly: srgb(0x6fd0c0), fin: srgb(0xe06a8a), band: srgb(0xe08a5a) },
  baiacu: { l: 0.24, h: 0.13, w: 0.12, top: srgb(0x6b5a2a), side: srgb(0xc9a83a), belly: srgb(0xf2ecd8), f: 0.6, tail: 0.6, dorsal: 0.3 },
  garoupa: { l: 0.58, h: 0.19, w: 0.12, top: srgb(0x5a3422), side: srgb(0x94603c), belly: srgb(0xc9a27c), bars: 9, bar: srgb(0x3f2416) },
  lumi: { l: 0.28, h: 0.09, w: 0.045, top: srgb(0x3a2a6a), side: srgb(0x6a4fc0), belly: srgb(0xb9a5f0), band: srgb(0x7af0ff), fin: srgb(0xb060f0) },
};
const saquinho = (col, n = 7, s = [0.0085, 0.006, 0.011]) => {
  const g = new Geo(), R = sorte(5), pano = srgb(0xa98f62);
  // Saquinho de pano amarrado na boca, com as sementes derramadas ao lado
  g.set(pano, L.CLOTH, 1).ball(0.042, 0.044, 0.039, 20, 14, (d) => (1 + 0.06 * n3(d, 2.2) + 0.03 * Math.cos(Math.atan2(d[2], d[0]) * 7) * Math.max(0, d[1])) * (d[1] > 0.5 ? 1 - (d[1] - 0.5) * 0.98 : d[1] < -0.72 ? 1 + (d[1] + 0.72) * 0.75 : 1), { us: 4, vs: 2.6, tint: (p) => 0.86 + 0.2 * n3(p, 40) });
  g.set(pano, L.CLOTH, 1).push(0, 0.024, 0).sheet(28, 3, (u, v) => {
    const a = u * 6.28319, r = 0.0135 + v * 0.0145 + 0.0036 * v * Math.cos(a * 7);
    return [Math.cos(a) * r, v * 0.017 + 0.0022 * v * Math.sin(a * 5), Math.sin(a) * r];
  }, { two: true, rect: [0, 0, 3, 0.4], tint: (u, v) => 0.75 + 0.3 * v }).pop();
  voltas(g, { y0: 0.0195, y1: 0.0265, n: 2.4, rx: 0.0158, w: 0.0044, t: 0.0018, cordao: true, col: T.corda, layer: L.ROPE, seed: 3 });
  no(g, 0.016, 0.022, 0.006, 0.0044, { a: 1.1, l: 0.026, col: T.corda, layer: L.ROPE });
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.3, r = 0.010 + Math.sqrt(i / n) * 0.026;
    g.set(col.map((v) => v * (0.8 + 0.4 * R())), L.SMOOTH, 0.7).push(0.062 + Math.cos(a) * r * 0.8, -0.0365 + (i % 3 === 2 ? 0.004 : 0), Math.sin(a) * r, 0.2 * R(), R() * 6, 0).ball(...s, 9, 6, (d) => 1 - 0.18 * Math.max(0, d[2])).pop();
  }
  return g;
};
const vara = (up) => {
  const g = new Geo(), H = up ? 2.15 : 1.9, z = (t) => Math.sin(t * 1.5) * 0.02, nos = [0.12, 0.24, 0.35, 0.46, 0.57, 0.67, 0.77, 0.86, 0.94];
  // Haste de bambu com os nós; a reforçada é envernizada e tem emendas de metal
  g.set(up ? srgb(0x7a4a24) : srgb(0xb59a58), up ? L.GRAIN : L.BAMBOO, up ? 0.7 : 1).tube(linha(28, (t) => [0, -0.32 + t * (H + 0.32), z(t)]), (t) => 0.0125 * (1 - t * 0.78) * (up ? 1 : 1 + 0.13 * nos.reduce((s, q) => s + Math.exp(-(((t - q) / 0.007) ** 2)), 0)), 8, { us: 0.35, vs: 2.6, cap0: true, cap1: true, tint: up ? undefined : (t) => 1 - 0.35 * nos.reduce((s, q) => s + Math.exp(-(((t - q) / 0.010) ** 2)), 0) });
  const R = (y) => 0.0125 * (1 - ((y + 0.32) / (H + 0.32)) * 0.78), Z = (y) => z((y + 0.32) / (H + 0.32));
  for (let i = 1; i < 6; i++) {
    const y = 0.30 + ((H - 0.32) * i) / 5, r = R(y), k = 0.012 - i * 0.0014;
    g.set(up ? C.aco : srgb(0x8c7a5a), L.STEEL, up ? 0.5 : 0.9, 1).push(0, y, Z(y) + r + k + 0.003, 1.5708, 0, 0);
    anel(g, k, 0.0011, 0, { n: 12, seg: 5 });
    g.pop();
    for (const s of [1, -1]) g.tube([[0, y + s * 0.0010, Z(y) + r + 0.0035], [0, y + s * 0.016, Z(y) + r * 0.95]], 0.0011, 4);
    voltas(g, { y0: y - 0.017, y1: y + 0.017, n: 7, rx: r + 0.0003, cz: Z(y), w: 0.0052, t: 0.0008, col: up ? srgb(0x7a1f1a) : T.corda, layer: up ? L.PLASTIC : L.ROPE, seed: i, seg: 6 });
  }
  if (up) {
    // Emendas de latão, cabo de cortiça e molinete com manivela
    for (const y of [0.62, 1.34]) g.set(C.latao, L.STEEL, 0.6, 1).push(0, y, Z(y)).cyl(R(y) + 0.0016, R(y) + 0.0012, 0.05, 10).pop();
    g.set(srgb(0xb58a5c), L.CONCRETE, 1).push(0, -0.30, 0.001).lathe([[0.0145, 0], [0.0185, 0.006], [0.0178, 0.09], [0.0195, 0.17], [0.0175, 0.25], [0.0185, 0.33], [0.0135, 0.345]], 12, { us: 1, vs: 5 }).pop();
    g.set(C.preto, L.PLASTIC, 1).push(0, -0.318, 0).cyl(0.0165, 0.0165, 0.02, 12).pop();
    g.push(0, 0.10, 0.046);
    g.set(srgb(0x2a2d31), L.PAINT, 0.7, 0.6).push(-0.024, 0, 0, 0, 0, -1.5708).cyl(0.036, 0.036, 0.006, 20).pop().push(0.018, 0, 0, 0, 0, -1.5708).cyl(0.036, 0.036, 0.006, 20).pop();
    g.set(C.latao, L.STEEL, 0.6, 1).push(0.0245, 0, 0, 0, 0, -1.5708).lathe([[0.030, 0], [0.028, 0.002], [0.010, 0.003], [0.009, 0.007], [0.0001, 0.008]].reverse().map(([r, y]) => [r, y]), 16).pop();
    g.set(srgb(0xd5dedc), L.PLASTIC, 0.5).push(-0.018, 0, 0, 0, 0, -1.5708).tube(linha(60, (t) => [Math.cos(t * 6.283 * 9) * 0.0255, 0.002 + t * 0.034, Math.sin(t * 6.283 * 9) * 0.0255]), 0.0021, 4, { up: [0, 1, 0], us: 0.2, vs: 6 }).pop();
    for (let i = 0; i < 6; i++) g.set(C.aco, L.STEEL, 0.6, 1).push(-0.004, Math.cos(i * 1.047) * 0.033, Math.sin(i * 1.047) * 0.033, 0, 0, 1.5708).push(0, -0.02, 0).cyl(0.0014, 0.0014, 0.04, 5).pop().pop();
    g.set(C.aco, L.STEEL, 0.6, 1).push(0.034, 0, 0, 0.6, 0, 0).box(0.003, 0.062, 0.008, { bevel: 0.001 }).pop();
    for (const s of [1, -1]) g.set(srgb(0x4a2c18), L.GRAIN, 0.8).push(0.0355, s * 0.0215, s * 0.0148, 0, 0, -1.5708).cyl(0.0048, 0.0062, 0.018, 8).pop();
    g.set(C.aco, L.STEEL, 0.6, 1).push(-0.003, 0, -0.033).box(0.030, 0.012, 0.010, { bevel: 0.002 }).pop();
    g.pop();
    g.set(C.aco, L.STEEL, 0.7, 1).push(0, 0.10, 0.0145).box(0.012, 0.085, 0.004, { bevel: 0.0015 }).pop();
  } else {
    // Cabo de corda e carretel de madeira amarrado na haste
    voltas(g, { y0: -0.27, y1: -0.05, n: 24, rx: 0.0128, w: 0.0098, t: 0.0032, cordao: true, col: T.corda, layer: L.ROPE, seed: 9, seg: 9 });
    g.push(0, 0.10, 0.0275);
    for (const s of [1, -1]) g.set(T.freixo, L.GRAIN, 1).push(0, s * 0.040, 0).cyl(0.0185, 0.0185, 0.0055, 12, { capMat: [T.freixo, L.RINGS, 1] }).pop();
    g.set(T.corda, L.ROPE, 1).tube(linha(64, (t) => [Math.cos(t * 6.283 * 11) * 0.0105, -0.033 + t * 0.070, Math.sin(t * 6.283 * 11) * 0.0105]), 0.0036, 4, { up: [0, 1, 0], us: 0.4, vs: 9 });
    g.pop();
    voltas(g, { y0: 0.045, y1: 0.056, n: 3, rx: 0.0135, w: 0.0044, t: 0.0014, seed: 13 });
  }
  return g;
};

export const COMIDAS = {
  vara,
  varaF: () => vara(true),
  cantil: () => {
    const g = new Geo(), az = srgb(0x35566b);
    // Cantil de alumínio pintado, amassado e gasto nas quinas, com cordão na tampa
    g.set(az, L.PAINT, 0.9, 0.45).tube(linha(24, (t) => [0, -0.095 + t * 0.176, 0]), (t, a) => {
      const y = -0.095 + t * 0.176, k = y < -0.086 ? 0.030 + (y + 0.095) * 0.78 : y < 0.048 ? 0.037 : 0.037 - 0.0215 * Math.pow((y - 0.048) / 0.033, 1.6);
      return Math.max(0.0155, k) * (1 - 0.055 * Math.max(0, gnoise3(Math.cos(a) * 1.5, y * 22, Math.sin(a) * 1.5 + 3)));
    }, 22, { us: 1, vs: 4, cap0: true, tint: (t) => (t < 0.06 || Math.abs(t - 0.80) < 0.02 ? 1.7 : 1) });
    g.set(C.aco, L.STEEL, 0.8, 0.95).push(0, 0.079, 0).lathe([[0.0162, 0.012], [0.0162, 0.006], [0.0178, 0.005], [0.0178, 0.001], [0.0155, 0]].reverse(), 18).pop();
    g.set(C.preto, L.PLASTIC, 1).push(0, 0.090, 0).cyl(0.0195, 0.0188, 0.024, 18).pop();
    for (let i = 0; i < 18; i++) g.push(Math.cos(i * 0.349) * 0.0195, 0.102, Math.sin(i * 0.349) * 0.0195, 0, -i * 0.349, 0).box(0.0018, 0.019, 0.0032, { bevel: 0.0006 }).pop();
    g.set(C.aco, L.STEEL, 0.6, 1).push(0, 0.1145, 0, 0, 0, 1.5708);
    anel(g, 0.0085, 0.0018, 0, { n: 12 });
    g.pop();
    // Correia de couro em volta do corpo e alça que cai do lado
    for (const y of [-0.055, 0.030]) voltas(g, { y0: y, y1: y, n: 1.02, rx: 0.0372, w: 0.0115, t: 0.0024, col: T.couro, layer: L.LEATHER, seed: 3, seg: 20, us: 0.4, vs: 12 });
    const P = [[0.038, -0.055, 0.004], [0.044, -0.01, 0.005], [0.043, 0.03, 0.005], [0.050, 0.075, 0.012], [0.044, 0.118, 0.022], [0.018, 0.135, 0.026], [-0.012, 0.128, 0.018]];
    g.set(T.couro, L.LEATHER, 1);
    tira(g, P, P.map((p) => [1, 0.2, 0.1 + p[1]]), 0.0115, 0.0024, { us: 0.4, vs: 12 });
    return g;
  },
  anzol: () => {
    const g = new Geo();
    g.set(C.aco, L.STEEL, 0.45, 1).tube(linha(26, (t) => (t < 0.42 ? [0, 0.052 - (t / 0.42) * 0.062, 0] : [0.0205 - Math.cos((t - 0.42) * 6.1) * 0.0205, -0.010 - Math.sin((t - 0.42) * 6.1) * 0.0255, 0])), (t) => 0.0026 * (t > 0.90 ? Math.max(0.05, (1 - t) / 0.10) : 1), 8, { cap0: true });
    g.tube([[0.0415, -0.006, 0], [0.0365, -0.009, 0], [0.0335, -0.0105, 0]], [0.0020, 0.0014, 0.0002], 5);
    g.push(0, 0.0555, 0, 1.5708, 0, 0);
    anel(g, 0.0058, 0.0021, 0, { n: 12 });
    g.pop();
    voltas(g, { y0: 0.026, y1: 0.046, n: 6, rx: 0.0028, w: 0.0036, t: 0.0008, col: srgb(0xa33a30), layer: L.CLOTH, seed: 3, seg: 6 });
    return g.set(srgb(0xd5dedc), L.PLASTIC, 0.4).tube([[0, 0.060, 0.002], [0.006, 0.078, 0.004], [-0.004, 0.092, 0.002], [0.012, 0.105, -0.004]], 0.0007, 4);
  },
  cristal: () => {
    const g = new Geo(), R = sorte(3);
    for (const [x, z, rx, rz, r, h, k] of [[0, 0, 0.02, 0.06, 0.0215, 0.165, 6], [0.024, 0.008, 0.18, -0.42, 0.0135, 0.115, 6], [-0.021, 0.004, -0.10, 0.44, 0.0125, 0.100, 6], [0.006, 0.024, 0.52, -0.10, 0.0110, 0.082, 6], [-0.008, -0.022, -0.50, 0.12, 0.0105, 0.075, 5], [0.034, -0.012, -0.3, -0.75, 0.0075, 0.055, 6], [-0.032, 0.016, 0.4, 0.80, 0.0070, 0.050, 5]]) g.set(srgb(0x8f45d8), L.CRYSTAL, 0.5, 0, 0.26 + R() * 0.12).push(x, -0.072, z, rx, R() * 6, rz).crystal(r, h, k, { tip: 0.24, phase: R() }).pop();
    // Base de rocha de onde os cristais nasceram
    return g.set(srgb(0x4a4354), L.ROCK, 1).push(0, -0.074, 0).rock(0.045, 0.018, 0.038, 7, 14, { cuts: 6 }).pop();
  },
  banana: () => {
    const g = new Geo();
    for (let i = 0; i < 6; i++) {
      const s = i < 4, a = s ? i * 0.52 - 0.78 : (i - 4) * 0.55 - 0.28, am = srgb(i % 2 ? 0xd8ac24 : 0xe2ba34);
      g.push(0, 0.05, s ? 0 : -0.012, s ? 0 : 0.20, a, 0);
      // Quinas da casca, ponta escura e pescoço verde
      g.set(am, L.SMOOTH, 0.75).tube(linha(15, (t) => [0, 0.022 - t * 0.150 + 0.018 * t * t, 0.014 + Math.sin(t * 2.5) * 0.050]), (t, q) => 0.0178 * Math.pow(Math.sin(Math.PI * Math.min(0.985, t * 0.90 + 0.075)), 0.5) * (1 + 0.055 * Math.cos(q * 5)), 10, { us: 0.6, vs: 2, cap0: true, cap1: true, tint: (t) => (t > 0.955 ? 0.16 : t < 0.12 ? 0.5 + t * 3 : 1 + 0.06 * Math.sin(t * 60)) });
      g.pop();
    }
    g.set(srgb(0x6f7a2c), L.BAMBOO, 1).push(0, 0.050, 0.008).cyl(0.0185, 0.0125, 0.030, 10).pop();
    return g.set(srgb(0x3a2c18), L.GRAIN, 1).push(0, 0.079, 0.008).cyl(0.0125, 0.0115, 0.012, 9).pop();
  },
  acai: () => {
    const g = new Geo(), R = sorte(9);
    // Cacho: ráquis com ramos finos e as frutinhas penduradas
    talo(g, [[0, 0.115, 0], [0.003, 0.075, 0.002], [0, 0.03, 0], [-0.002, -0.03, 0]], 0.0058, 0.0030, srgb(0x9a8f45));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 0.070 - i * 0.010, l = 0.050 + R() * 0.02, P = linha(6, (t) => [Math.cos(a) * 0.034 * Math.sin(t * 1.7), y - t * t * l, Math.sin(a) * 0.034 * Math.sin(t * 1.7)]);
      g.set(srgb(0x8f8440), L.BAMBOO, 1).tube(P, [0.0020, 0.0018, 0.0016, 0.0014, 0.0012, 0.0010], 4);
      for (let k = 0; k < 8; k++) {
        const p = P[Math.min(5, 1 + (k >> 1))], b = k * 2.4 + i, e = 0.0088 + R() * 0.0014;
        g.set(srgb(R() > 0.15 ? 0x24142f : 0x3f4a24), L.PLASTIC, 0.75).push(p[0] + Math.cos(b) * 0.0095, p[1] - 0.004 * (k % 2), p[2] + Math.sin(b) * 0.0095).ball(e, e, e, 7, 4, null, { tint: (q) => 0.8 + 0.5 * Math.max(0, q[1] / e) }).pop();
      }
    }
    return g;
  },
  tamara: () => {
    const g = new Geo(), R = sorte(12);
    talo(g, [[0, 0.115, 0], [0.002, 0.07, 0], [-0.002, 0.0, 0.002], [0, -0.05, 0]], 0.0050, 0.0026, srgb(0xc9a24a));
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, y = 0.066 - i * 0.0058, c = srgb([0x6f3a1a, 0x8a4c20, 0xa4642a][i % 3]);
      g.set(srgb(0xc9a24a), L.BAMBOO, 1).tube([[0, y + 0.012, 0], [Math.cos(a) * 0.013, y + 0.012, Math.sin(a) * 0.013]], 0.0011, 4);
      g.set(c, L.PLASTIC, 0.7).push(Math.cos(a) * 0.0215, y - 0.004, Math.sin(a) * 0.0215, Math.sin(a) * 0.30, 0, -Math.cos(a) * 0.30).ball(0.0112, 0.0195, 0.0112, 10, 8, (d) => 1 + 0.05 * Math.cos(Math.atan2(d[2], d[0]) * 6 + d[1] * 4 + R()) * (1 - d[1] * d[1]), { us: 2, vs: 2, tint: (p) => 0.8 + 0.3 * Math.max(0, p[1] / 0.02) }).pop();
      g.set(srgb(0xd9c08a), L.SMOOTH, 1).push(Math.cos(a) * 0.0165, y + 0.0135, Math.sin(a) * 0.0165).ball(0.0042, 0.0022, 0.0042, 7, 4).pop();
    }
    return g;
  },
  fio: () => {
    const g = new Geo();
    // Rolo de fio de cobre com capa vermelha descascada e presilhas
    for (const [n, c, l, r, m, y] of [[4, C.vermelho, L.PLASTIC, 0.053, 0, -0.010], [3, C.cobre, L.STEEL, 0.046, 0.95, 0.008]]) g.set(c, l, 0.6, m).tube(linha(n * 22, (t) => {
      const a = t * 6.28319 * n;
      return [Math.cos(a) * (r + 0.003 * Math.sin(t * 9)), y + (t - 0.5) * 0.026 + 0.002 * Math.sin(a * 2), Math.sin(a) * (r + 0.003 * Math.cos(t * 7))];
    }), 0.0036, 6, { up: [0, 1, 0], us: 0.3, vs: 6, cap0: true, cap1: true });
    g.set(C.cobre, L.STEEL, 0.6, 1).tube([[0.0530, -0.024, 0], [0.066, -0.026, 0.012], [0.078, -0.020, 0.018]], 0.0018, 5, { cap1: true });
    for (const a of [0.7, 2.8, 4.9]) {
      g.push(Math.cos(a) * 0.0500, -0.002, Math.sin(a) * 0.0500, 0, -a, 0).push(0, 0, 0, 1.5708, 0, 0);
      voltas(g, { y0: -0.004, y1: 0.004, n: 2, rx: 0.0095, rz: 0.0225, p: 2.6, w: 0.0052, t: 0.0014, col: C.preto, layer: L.PLASTIC, rough: 0.8, seed: a * 10, seg: 10 });
      g.pop().pop();
    }
    return g;
  },
  lente: () => {
    const g = new Geo();
    // Aro de bronze lavrado em volta de um cristal lapidado em facetas
    g.push(0, 0, 0, 1.5708, 0, 0);
    g.set(srgb(0xa9743a), L.STEEL, 0.85, 1).lathe([[0.0665, 0.008], [0.0720, 0.0095], [0.0790, 0.0060], [0.0805, 0], [0.0790, -0.0060], [0.0720, -0.0095], [0.0665, -0.008], [0.0655, 0], [0.0665, 0.008]].reverse(), 40, { us: 10, vs: 9 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.28319;
      for (const s of [1, -1]) g.set(srgb(0xc9964a), L.STEEL, 0.6, 1).push(Math.cos(a) * 0.0740, s * 0.0088, Math.sin(a) * 0.0740).ball(0.0028, 0.0018, 0.0028, 7, 4).pop();
    }
    for (let i = 0; i < 4; i++) g.set(srgb(0xa9743a), L.STEEL, 0.7, 1).push(Math.cos(i * 1.5708) * 0.0815, 0, Math.sin(i * 1.5708) * 0.0815, 0, -i * 1.5708, 0).box(0.012, 0.014, 0.018, { bevel: 0.003 }).pop();
    // Facetas dos dois lados
    const F = (s) => {
      const A = linha(17, (t) => t * 6.28319).slice(0, 16), P = (r, y, k) => [Math.cos(A[k % 16]) * r, y * s, Math.sin(A[k % 16]) * r], T1 = (a, b, c) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n), q = n[1] * s < 0 ? -1 : 1, N = n.map((e) => (e / l) * q), I = [a, b, c].map((p) => g.v(...p, ...N, p[0] * 6, p[2] * 6));
        q > 0 ? g.i.push(...I) : g.i.push(I[0], I[2], I[1]);
      };
      g.set(srgb(0x9adfe2), L.PLASTIC, 0.05, 0.12, 0.12);
      for (let k = 0; k < 16; k++) {
        const o1 = P(0.0665, 0.0025, k), o2 = P(0.0665, 0.0025, k + 1), m = [0, 1, 2].map((q) => (P(0.046, 0.0135, k)[q] + P(0.046, 0.0135, k + 1)[q]) / 2), m2 = [0, 1, 2].map((q) => (P(0.046, 0.0135, k + 1)[q] + P(0.046, 0.0135, k + 2)[q]) / 2), i1 = P(0.026, 0.0190, k), i2 = P(0.026, 0.0190, k + 1);
        T1(o1, m, o2);
        T1(o2, m, m2);
        T1(m, i2, m2);
        T1(m, i1, i2);
        T1(i1, [0, 0.0190 * s, 0], i2);
      }
    };
    F(1);
    F(-1);
    return g.pop();
  },
  antena: () => {
    const g = new Geo(), t1 = (y0, y1, r) => g.set(C.aco, L.STEEL, 0.6, 1).push(0, y0, 0).cyl(r, r, y1 - y0, 9).pop();
    // Haste telescópica com base de isolador e elementos presos por braçadeiras
    t1(-0.150, -0.02, 0.0075);
    t1(-0.02, 0.11, 0.0058);
    t1(0.11, 0.235, 0.0040);
    g.set(C.aco, L.STEEL, 0.5, 1).push(0, 0.238, 0).ball(0.0065, 0.0065, 0.0065, 9, 6).pop();
    g.set(srgb(0x6a2f1c), L.PLASTIC, 0.35).push(0, -0.205, 0).lathe([[0.0001, 0], [0.0145, 0.001], [0.0175, 0.008], [0.0125, 0.013], [0.0175, 0.021], [0.0125, 0.026], [0.0170, 0.034], [0.0110, 0.040], [0.0095, 0.056]], 14).pop();
    g.set(C.latao, L.STEEL, 0.6, 1).push(0, -0.222, 0).cyl(0.0065, 0.0065, 0.018, 6).pop();
    for (let i = 0; i < 4; i++) {
      const y = -0.075 + i * 0.078, l = 0.105 - i * 0.014;
      g.set(srgb(0x2a2d31), L.PLASTIC, 0.8).push(0, y, 0).box(0.021, 0.013, 0.021, { bevel: 0.003 }).pop();
      for (const s of [1, -1]) g.set(C.aco, L.STEEL, 0.6, 1).push(s * 0.009, y, 0, 0, 0, s * -1.5708 + (i === 2 && s > 0 ? 0.22 : 0)).cyl(0.0028, 0.0024, l, 7).pop();
    }
    return g.set(C.preto, L.PLASTIC, 0.8).tube([[0.010, -0.165, 0.006], [0.030, -0.180, 0.016], [0.038, -0.215, 0.010], [0.020, -0.238, 0.012]], 0.0030, 6, { cap1: true });
  },
  remedio: () => {
    const g = new Geo();
    // Frasco de vidro âmbar com rolha, rótulo de papel amarrado e o chá lá dentro
    g.set(srgb(0x6a2f0e), L.PLASTIC, 0.10).lathe([[0.0001, -0.052], [0.0240, -0.052], [0.0285, -0.0485], [0.0290, -0.043], [0.0290, 0.012], [0.0275, 0.021], [0.0200, 0.030], [0.0125, 0.0345], [0.0118, 0.046], [0.0145, 0.0475], [0.0145, 0.0515], [0.0118, 0.0525]], 22, { us: 1, vs: 3 });
    g.set(srgb(0xb58a5c), L.CONCRETE, 1).push(0, 0.049, 0).cyl(0.0108, 0.0125, 0.0155, 12).pop();
    g.set(srgb(0xe2d6b6), L.PAPER, 1).sheet(14, 3, (u, v) => [Math.cos(u * 4.1 - 0.5) * 0.0296, -0.038 + v * 0.043 + 0.0009 * Math.sin(u * 30), Math.sin(u * 4.1 - 0.5) * 0.0296], { two: true });
    g.set(srgb(0x2f7a5a), L.PAPER, 1);
    for (const [w, h] of [[0.0052, 0.020], [0.018, 0.0052]]) g.push(0.0090, -0.015, 0.0284, 0, 0.31, 0).box(w, h, 0.0010, { bevel: 0.0002 }).pop();
    voltas(g, { y0: 0.0365, y1: 0.0415, n: 3, rx: 0.0125, w: 0.0032, t: 0.0011, cordao: true, col: T.corda, layer: L.ROPE, seed: 4 });
    return no(g, 0.0135, 0.039, 0.003, 0.0034, { a: 1, l: 0.022, col: T.corda, layer: L.ROPE });
  },
  semente: () => saquinho(srgb(0xc9a46a)),
  sementeM: () => saquinho(srgb(0xe0b22e), 9, [0.0072, 0.0048, 0.0090]),
  sementeF: () => saquinho(srgb(0x5a2418), 8, [0.0078, 0.0062, 0.0120]),
  sementeP: () => saquinho(srgb(0xe2b878), 12, [0.0062, 0.0020, 0.0070]),
  sementeR: () => {
    const g = new Geo();
    // Bulbo de rosa-lume: camadas que se abrem, raízes finas e brilho por dentro
    g.set(srgb(0x6a50c0), L.VEINS, 0.8, 0, 0.35).ball(0.030, 0.040, 0.030, 20, 14, (d) => (1 + 0.05 * Math.cos(Math.atan2(d[2], d[0]) * 6)) * (d[1] > 0.4 ? 1 - (d[1] - 0.4) * 0.95 : d[1] < -0.8 ? 0.9 : 1), { us: 6, vs: 1, tint: (p) => 0.7 + 0.5 * Math.max(0, p[1] / 0.04) });
    for (let i = 0; i < 5; i++) g.set(srgb(0x8f74dc), L.VEINS, 0.8, 0, 0.18).push(0, -0.030, 0, 0, i * 1.2566, 0).sheet(4, 6, (u, v) => [(u - 0.5) * 0.034 * Math.sin(0.4 + v * 2.5), v * 0.060, 0.0165 + 0.017 * Math.sin(v * 2.4) - (u - 0.5) ** 2 * 0.018 + v * v * 0.006], { two: true, tint: (u, v) => 0.7 + 0.5 * v }).pop();
    talo(g, [[0, 0.018, 0], [0.002, 0.045, 0], [0.007, 0.068, 0.003]], 0.0052, 0.0014, srgb(0x9fd06a));
    for (let i = 0; i < 9; i++) g.set(srgb(0xd8ccb0), L.SMOOTH, 1).tube([[Math.cos(i * 2.4) * 0.008, -0.036, Math.sin(i * 2.4) * 0.008], [Math.cos(i * 2.4) * 0.016, -0.048, Math.sin(i * 2.4) * 0.016], [Math.cos(i * 2.4 + 0.5) * 0.022, -0.060, Math.sin(i * 2.4 + 0.5) * 0.022]], [0.0011, 0.0008, 0.0002], 4);
    return g;
  },
  batata: (assada) => {
    const g = new Geo(), R = sorte(6);
    for (const [x, y, z, s, r] of [[0, 0, 0, 1, 0.3], [0.070, -0.006, 0.020, 0.80, 1.4], [0.030, -0.010, 0.062, 0.62, 2.6]]) {
      const f = (d) => 1 + 0.13 * n3(d, 1.7, r * 5) + 0.05 * n3(d, 4, r);
      g.push(x - 0.028, y, z - 0.018, 0.1, r, 0.1, s);
      g.set(srgb(assada ? 0x5f3c1c : 0xa07a46), L.SMOOTH, assada ? 1 : 1.2).ball(0.037, 0.029, 0.049, 18, 13, f, { us: 3, vs: 2, tint: (p) => (0.86 + 0.32 * n3(p, 32, r)) * (assada && p[1] < -0.012 ? 0.45 : 1) });
      // Olhos da batata
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4, h = 0.7 - i * 0.26, q = Math.sqrt(1 - h * h), d = [Math.cos(a) * q, h, Math.sin(a) * q], k = f(d) * 0.985;
        g.set(srgb(assada ? 0x2e1a0c : 0x6b4c28), L.SMOOTH, 1).push(d[0] * 0.037 * k, d[1] * 0.029 * k, d[2] * 0.049 * k, 0, a + R(), 0).ball(0.0042, 0.0018, 0.0024, 7, 4).pop();
      }
      if (assada && s === 1) {
        // Aberta no meio, com a polpa clara à vista
        g.set(srgb(0xe6c878), L.SMOOTH, 1).push(0, 0.0275, 0, 0, 0.1, 0).ball(0.0092, 0.0042, 0.034, 12, 6, (d) => 1 + 0.14 * n3(d, 5), {}).pop();
        g.set(srgb(0x3c2410), L.SMOOTH, 1);
        for (const e of [1, -1]) g.tube(linha(7, (t) => [e * (0.0105 * Math.sin(t * Math.PI) + 0.0008), 0.0290 + 0.0012 * Math.sin(t * 9), (t - 0.5) * 0.070]), 0.0018, 5);
      }
      g.pop();
    }
    return g;
  },
  batataA: () => COMIDAS.batata(true),
  cenoura: () => {
    const g = new Geo();
    for (const [x, z, s, r] of [[0, 0, 1, 0], [0.034, 0.012, 0.82, 0.22]]) {
      g.push(x, 0, z, 0.06, x * 40, r, s);
      g.set(srgb(0xd8661c), L.SMOOTH, 0.9).tube(linha(20, (t) => [Math.sin(t * 3 + x * 30) * 0.004, 0.040 - t * 0.170, 0.003 * Math.sin(t * 5)]), (t, a) => (0.0235 * Math.pow(1 - t, 0.62) * (t < 0.06 ? 0.72 + t * 4.6 : 1) + 0.0008) * (1 - 0.05 * Math.max(0, Math.sin(t * 70 + 2 * Math.sin(a)))), 14, { us: 0.6, vs: 8, cap0: true, tint: (t, a) => 1 - 0.28 * Math.max(0, Math.sin(t * 70 + 2 * Math.sin(a))) ** 3 });
      // Ramas divididas em folhinhas
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + x * 9, P = [[Math.cos(a) * 0.005, 0.037, Math.sin(a) * 0.005], [Math.cos(a) * 0.017, 0.080, Math.sin(a) * 0.017], [Math.cos(a) * 0.043, 0.130, Math.sin(a) * 0.043]];
        talo(g, P, 0.0026, 0.0010, srgb(0x5f9a34), 5);
        for (let k = 0; k < 5; k++) {
          const t = 0.45 + k * 0.13, p = [0, 1, 2].map((q) => P[1][q] + (P[2][q] - P[1][q]) * Math.max(0, (t - 0.5) * 2));
          g.push(...p, -0.5, -a + 1.57 + (k % 2 ? 1 : -1) * 0.9, 0);
          folha(g, 0.011, 0.030, { col: srgb(0x4f8f30), n: 3, cai: 0.2 });
          g.pop();
        }
      }
      g.pop();
    }
    return g;
  },
  milho: (assado) => {
    const g = new Geo(), R = sorte(2), c = assado ? 0xb87a1c : 0xe2b426;
    const raio = (t) => 0.0228 * Math.pow(Math.sin(Math.PI * Math.min(0.99, t * 0.70 + 0.26)), 0.62);
    g.set(srgb(0xc9b27a), L.SMOOTH, 1).tube(linha(9, (t) => [0, -0.09 + t * 0.18, 0]), (t) => raio(t) * 0.93, 12, { cap0: true, cap1: true });
    // Grão por grão, em fileiras
    for (let i = 0; i < 22; i++) for (let j = 0; j < 12; j++) {
      const t = (i + 0.5) / 22, a = (j / 12) * 6.28319 + 0.05 * Math.sin(i * 0.8), r = raio(t), q = assado && R() > 0.72 ? 0.32 : 0.86 + R() * 0.26;
      g.set(srgb(c).map((v) => v * q), L.PLASTIC, 0.85).push(Math.cos(a) * r, -0.09 + t * 0.18, Math.sin(a) * r, 0, -a, 0).ball(0.0046, 0.0042, r * 0.262, 5, 3).pop();
    }
    if (!assado) for (let i = 0; i < 4; i++) {
      g.push(0, -0.092, 0, 0, i * 1.5708 + 0.4, 0);
      g.set(srgb(0x7f9f3c), L.VEINS, 1).sheet(6, 9, (u, v) => [(u - 0.5) * 0.058 * Math.sin(0.62 + v * 2.3), v * 0.165, 0.0278 + v ** 2.6 * 0.058 - (u - 0.5) ** 2 * 0.040 * (1 - v)], { two: true, rect: [0, 0, 1, 1.4], tint: (u, v) => 0.8 + 0.4 * v }).pop();
    }
    return talo(g, [[0, -0.088, 0], [0, -0.115, 0.002]], 0.0095, 0.0078, srgb(assado ? 0x8a6a34 : 0x9fae58), 9);
  },
  milhoA: () => COMIDAS.milho(true),
  feijao: () => {
    const g = new Geo();
    // Vagens com o relevo dos grãos; uma aberta mostra os feijões
    for (const [x, y, z, r, c] of [[-0.034, 0.002, 0, -0.35, 0x6b9634], [-0.012, 0.004, 0.006, -0.08, 0x86a840], [0.012, 0, -0.004, 0.22, 0x5f8a30]]) g.push(x, y, z, 0, r, 0.3).set(srgb(c), L.SMOOTH, 0.85).tube(linha(26, (t) => [Math.sin(t * 2.6) * 0.012, 0, (t - 0.5) * 0.168]), (t, a) => (0.0072 + 0.0024 * Math.abs(Math.sin(t * 22))) * Math.pow(Math.sin(Math.PI * Math.min(0.99, t * 0.95 + 0.025)), 0.42) * (1 - 0.30 * Math.abs(Math.sin(a))), 10, { us: 0.5, vs: 6, cap0: true, cap1: true, tint: (t) => 0.86 + 0.24 * Math.abs(Math.sin(t * 22)) }).pop();
    g.push(0.044, -0.002, 0.004, 0, 0.42, 0);
    for (const s of [1, -1]) g.set(srgb(0x7fa53c), L.SMOOTH, 0.9).sheet(4, 16, (u, v) => {
      const a = s * (0.5 + u * 1.25), w = 0.0108 * Math.pow(Math.sin(Math.PI * (0.02 + v * 0.96)), 0.45);
      return [Math.sin(a) * w, -Math.cos(a) * w + 0.002, (v - 0.5) * 0.158];
    }, { two: true, tint: (u) => 0.8 + 0.3 * u });
    for (let i = 0; i < 7; i++) g.set(srgb(0x6a2a1c), L.PLASTIC, 0.6).push(0, -0.0024, -0.058 + i * 0.0193).ball(0.0052, 0.0048, 0.0080, 10, 7).pop();
    return g.pop();
  },
  repolho: () => {
    const g = new Geo();
    g.set(srgb(0x9cc466), L.VEINS, 0.9).ball(0.060, 0.056, 0.060, 24, 16, (d) => 1 + 0.035 * Math.sin(Math.atan2(d[2], d[0]) * 4 + d[1] * 5) + 0.03 * n3(d, 3), { us: 5, vs: 1, tint: (p) => 0.85 + 0.3 * Math.max(0, p[1] / 0.06) });
    // Folhas soltas em volta, com a borda ondulada
    for (let i = 0; i < 9; i++) {
      const o = i < 4 ? 0 : 1, a = i * (o ? 1.2566 : 1.5708) + o * 0.5, R = o ? 0.066 : 0.0635;
      g.set(srgb(o ? 0x5f9440 : 0x86b356), L.VEINS, 0.9).push(0, -0.010, 0, 0, a, 0).sheet(8, 8, (u, v) => {
        const b = (u - 0.5) * 1.75 * Math.sin(0.75 + v * 1.75), h = -0.85 + v * (o ? 1.35 : 1.9), k = R + (o ? 0.022 * v ** 2.2 : 0.006 * v ** 3) + 0.0036 * v * Math.sin(u * 19 + i);
        return [Math.sin(b) * Math.cos(h) * k, Math.sin(h) * k * 0.94 + 0.010, Math.cos(b) * Math.cos(h) * k];
      }, { two: true, rect: [0, 0, 1, 1], tint: (u, v) => 0.72 + 0.42 * v }).pop();
    }
    return g.set(srgb(0xcfdca8), L.SMOOTH, 1).push(0, -0.070, 0).cyl(0.0135, 0.0165, 0.018, 10).pop();
  },
  pimenta: () => {
    const g = new Geo();
    for (const [x, z, ry, rz, s, c] of [[-0.024, 0, 0.3, 0.30, 1, 0xb81c10], [0.002, 0.012, 1.7, -0.05, 1.08, 0xc82818], [0.027, -0.002, 3.0, -0.34, 0.92, 0xa31a10], [0.010, -0.018, 4.2, 0.12, 0.8, 0xc8501a]]) {
      g.push(x, 0.008, z, 0.12, ry, rz, s);
      g.set(srgb(c), L.PLASTIC, 0.24).tube(linha(16, (t) => [Math.sin(t * 2.2) * 0.010, 0.026 - t * 0.092, 0.004 * Math.sin(t * 6)]), (t, a) => 0.0112 * Math.pow(Math.max(0, 1 - t), 0.52) * (t < 0.10 ? 0.62 + t * 3.8 : 1) * (1 + 0.05 * Math.cos(a * 3 + t * 5)) + 0.0005, 14, { us: 0.5, vs: 3, cap0: true, cap1: true });
      g.set(srgb(0x4f8a2c), L.SMOOTH, 1).push(0, 0.0245, 0).lathe([[0.0088, -0.0022], [0.0092, 0.0008], [0.0058, 0.0040], [0.0030, 0.0055]], 12).pop();
      talo(g, [[0, 0.028, 0], [0.002, 0.040, 0.001], [0.007, 0.050, 0.002]], 0.0027, 0.0022, srgb(0x4f8a2c));
      g.pop();
    }
    return g;
  },
  racao: () => {
    const g = new Geo();
    // Lata com friso nas bordas, corpo nervurado, rótulo impresso e argola na tampa
    const P = [[0.0001, -0.036], [0.0385, -0.036], [0.0405, -0.0385], [0.0428, -0.0375], [0.0430, -0.0335], [0.0405, -0.0320]];
    for (let i = 0; i <= 12; i++) P.push([0.0402 + (i % 2 ? 0.0010 : 0), -0.030 + i * 0.0050]);
    P.push([0.0405, 0.0320], [0.0430, 0.0335], [0.0428, 0.0375], [0.0405, 0.0385], [0.0388, 0.0350], [0.0340, 0.0345], [0.0325, 0.0358], [0.0300, 0.0345], [0.0001, 0.0345]);
    g.set(C.aco, L.STEEL, 0.7, 0.95).lathe(P, 28, { us: 5, vs: 8 });
    const faixa = (y0, y1, c, a0, arc, e = 0) => g.set(c, L.PAPER, 0.9).lathe([[0.0414 + e, y0], [0.0414 + e, y1]], Math.max(4, Math.round(arc * 5)), { a0, arc, us: 3, vs: 12 });
    faixa(-0.0275, 0.0275, srgb(0x9a2a1c), 0, 6.28319);
    faixa(0.0150, 0.0235, srgb(0xe6d9b4), 0, 6.28319, 0.0003);
    faixa(-0.0245, -0.0205, srgb(0xd9a42c), 0, 6.28319, 0.0003);
    faixa(-0.0165, 0.0115, srgb(0xe6d9b4), 0.85, 1.35, 0.0003);
    // Desenho do prato no rótulo
    for (let i = 0; i < 5; i++) faixa(-0.0120 + i * 0.0042, -0.0092 + i * 0.0042, srgb([0x7a4526, 0x4f7a3a, 0xd9772a, 0x7a4526, 0x4f7a3a][i]), 1.0 + 0.08 * Math.abs(i - 2), 1.05 - 0.16 * Math.abs(i - 2), 0.0006);
    g.set(C.aco, L.STEEL, 0.55, 1).push(0, 0.0362, 0.006, 0.09, 0, 0, [1, 1, 1.35]);
    anel(g, 0.0092, 0.0016, 0, { n: 16 });
    return g.pop().push(0, 0.0358, 0.020).cyl(0.0040, 0.0036, 0.0018, 9).pop();
  },
  agua: () => {
    const g = new Geo(), P = [[0.0001, -0.1015], [0.0140, -0.1000], [0.0250, -0.1040], [0.0315, -0.1010], [0.0340, -0.0940]];
    for (let i = 0; i <= 5; i++) P.push([0.0340 - (i % 2 ? 0.0016 : 0), -0.0880 + i * 0.0045]);
    P.push([0.0342, -0.0600], [0.0342, -0.0180]);
    for (let i = 0; i <= 7; i++) P.push([0.0338 - (i % 2 ? 0.0022 : 0) - 0.0012 * i * (i < 4 ? 1 : -0.6), -0.0140 + i * 0.0060]);
    P.push([0.0340, 0.036], [0.0325, 0.050], [0.0260, 0.066], [0.0175, 0.079], [0.0132, 0.086], [0.0130, 0.092], [0.0155, 0.0930], [0.0155, 0.0955], [0.0128, 0.0965]);
    g.set(srgb(0x9fcbd6), L.PLASTIC, 0.07).lathe(P, 24, { us: 1, vs: 4 });
    g.set(srgb(0x1f5f94), L.PLASTIC, 0.8).push(0, 0.0965, 0).cyl(0.0148, 0.0142, 0.0155, 16).pop();
    for (let i = 0; i < 16; i++) g.push(Math.cos(i * 0.3927) * 0.0147, 0.104, Math.sin(i * 0.3927) * 0.0147, 0, -i * 0.3927, 0).box(0.0012, 0.0125, 0.0022, { bevel: 0.0004 }).pop();
    const f = (y0, y1, c, a0, arc, e) => g.set(c, L.PAPER, 0.7).lathe([[0.0346 + e, y0], [0.0346 + e, y1]], Math.max(4, Math.round(arc * 4)), { a0, arc, us: 3, vs: 10 });
    f(-0.0580, -0.0195, srgb(0xe9f2f2), 0, 6.28319, 0);
    f(-0.0580, -0.0480, srgb(0x1f5f94), 0, 6.28319, 0.0003);
    // Montanha do rótulo
    for (const [a, w, h] of [[1.30, 0.62, 0.0205], [1.72, 0.50, 0.0150], [0.98, 0.42, 0.0120]]) for (let k = 0; k < 5; k++) f(-0.0480 + (k * h) / 5, -0.0480 + ((k + 1) * h) / 5, srgb(k > 3 ? 0xf4fafa : 0x5b93b5), a + (w * k) / 11, w * (1 - (k * 2) / 11), 0.0004 + 0.0002 * (w * 3));
    return g;
  },
  pagina: () => {
    const g = new Geo(), R = sorte(7);
    // Folha arrancada: borda rasgada, manchas e linhas escritas
    const f = (u, v) => [(u - 0.5) * 0.150 + (u < 0.02 ? 0.005 * Math.sin(v * 41) + 0.003 * Math.sin(v * 97) : 0), 0.010 * Math.sin(u * 3.6 + 0.4) + 0.006 * Math.sin(v * 5 + u * 2) + (u > 0.86 && v < 0.16 ? 0.020 * (u - 0.86) * 7 * (0.16 - v) * 6 : 0), (v - 0.5) * 0.205];
    g.set(C.papel, L.PAPER, 1).sheet(14, 16, f, { two: true, tint: (u, v) => 0.94 - 0.16 * Math.max(0, gnoise3(u * 3, v * 4, 2)) - (u < 0.06 || u > 0.95 || v < 0.04 || v > 0.96 ? 0.16 : 0) });
    g.set(srgb(0x2a2f45), L.PAPER, 1);
    for (let i = 0; i < 11; i++) {
      const v = 0.12 + i * 0.072, l = i === 10 ? 0.35 : 0.68 + R() * 0.16;
      g.sheet(9, 1, (u, t) => {
        const p = f(0.12 + u * l, v + t * 0.0110 + 0.004 * Math.sin(u * 60 + i));
        return [p[0], p[1] + 0.0009, p[2]];
      }, { tint: () => 1 });
    }
    return g;
  },
  obsidiana2: () => {
    const g = new Geo(), Q = new Geo();
    // Lâmina de pedra já lascada, pronta para encabar
    lascada(Q, { seed: 81, n: 23, th: 0.0125, cova: 0.62, serra: 0.0026, lente: 1.4, col: T.silex, clara: 0.2, cortex: 0.05, out: [[-0.060, -0.022, 1], [-0.030, -0.036], [0.010, -0.040], [0.045, -0.030], [0.075, -0.004, 1], [0.052, 0.024], [0.015, 0.038], [-0.025, 0.036], [-0.058, 0.022, 1]], eixo: [[-0.045, 0, 0.8], [0, 0, 1], [0.045, -0.002, 0.7]] });
    return g.push(0, 0, 0, 0, 0.5, Math.PI / 2).add(Q).pop();
  },
  cuiaC: () => RECURSOS.cuia(true),
  cuia2: () => {
    const g = RECURSOS.cuia(false), R = sorte(8);
    // Ensopado: caldo grosso, pedaços de carne, batata, cenoura e folhas
    g.set(srgb(0x7a3f14), L.PLASTIC, 0.22).push(0, 0.0235, 0).lathe([[0.0001, 0.0006], [0.030, 0.0010], [0.0505, 0]], 22).pop();
    for (const [x, z, c, s, f] of [[0.016, 0.012, 0xd0641c, [0.0100, 0.0070, 0.0100], 0], [-0.022, 0.010, 0xd8b26a, [0.0125, 0.0080, 0.0100], 1], [0.000, -0.022, 0x6a3318, [0.0130, 0.0085, 0.0105], 1], [0.028, -0.014, 0x743a1c, [0.0110, 0.0075, 0.0095], 1], [-0.030, -0.014, 0xd0641c, [0.0088, 0.0060, 0.0088], 0], [0.004, 0.031, 0xd8b26a, [0.0100, 0.0065, 0.0090], 1]]) g.set(srgb(c), L.SMOOTH, 0.7).push(x, 0.0250, z, R() * 0.5, R() * 6, 0).ball(...s, 10, 7, (d) => (f ? 1 + 0.18 * n3(d, 2, x * 99) : 1 - 0.12 * Math.abs(d[1])), {}).pop();
    for (let i = 0; i < 6; i++) {
      g.push(Math.cos(i * 2.4) * 0.030, 0.0268, Math.sin(i * 2.4) * 0.026, 0.05, R() * 6, 0);
      folha(g, 0.009, 0.015, { col: srgb(0x3f7a2a), n: 3, cai: 0.05 });
      g.pop();
    }
    // Colher de pau apoiada na borda
    cabo(g, [[0.018, 0.020, -0.012, 0.0042, 0.0042], [0.045, 0.050, -0.028, 0.0036, 0.0036], [0.074, 0.082, -0.045, 0.0044, 0.0044]], { col: T.nogueira, seed: 5, n: 6, seg: 7 });
    return g;
  },
  rosetaF: () => {
    const g = new Geo();
    for (let i = 0; i < 21; i++) {
      const t = i / 21, a = i * 2.4, l = 0.018 + t * 0.040;
      g.push(0, 0.022 - t * 0.024, 0, -0.95 + t * 0.95, a, 0).set([0.52 - t * 0.22, 0.13 + t * 0.12, 0.80], L.VEINS, 0.8, 0, 0.42 * (1 - t)).sheet(5, 6, (u, v) => {
        const w = 0.030 * (0.55 + t * 0.75) * Math.pow(Math.sin(Math.PI * Math.pow(0.03 + v * 0.95, 0.62)), 0.6), x = (u - 0.5) * 2;
        return [x * w * 0.5, 0.010 * Math.sin(v * 2.8) + Math.abs(x) * 0.006 * v - 0.012 * v * v * t, 0.002 + v * l];
      }, { two: true, rect: [0, 0, 1, 0.6], tint: (u, v) => 0.72 + 0.5 * v }).pop();
    }
    for (let i = 0; i < 9; i++) g.set(srgb(0xf0e08a), L.SMOOTH, 1, 0, 0.5).push(Math.cos(i * 2.4) * 0.004, 0.0265 + (i % 3) * 0.002, Math.sin(i * 2.4) * 0.004).ball(0.0014, 0.0016, 0.0014, 5, 4).pop();
    talo(g, [[0, 0.010, 0], [0.002, -0.025, 0.001], [-0.002, -0.062, 0.003]], 0.0042, 0.0048, srgb(0x4f8038));
    for (const [y, a] of [[-0.022, 0.6], [-0.040, 3.4]]) {
      g.push(0, y, 0, -0.35, a, 0);
      folha(g, 0.018, 0.045, { col: srgb(0x3f7a34), n: 5 });
      g.pop();
    }
    return g;
  },
  cachecol: () => {
    const g = new Geo(), pele = srgb(0x7a4c2c);
    // Gola de couro com pelo por dentro: duas voltas e a ponta que cai no peito
    const V = (k, y, r) => g.set(pele, L.FUR, 1).tube(linha(30, (t) => [Math.sin(t * 6.28319) * (0.086 + k * 0.006), y - Math.cos(t * 6.28319) * 0.013 + Math.sin(t * 12 + k) * 0.005, Math.cos(t * 6.28319) * (0.091 + k * 0.006)]), (t, a) => r * (1 + 0.09 * Math.sin(t * 40 + a * 2 + k) + 0.05 * Math.sin(a * 5)), 12, { up: [0, 1, 0], us: 2, vs: 8 });
    V(0, 0.012, 0.030);
    V(1, -0.024, 0.031);
    const P = [[-0.022, -0.020, 0.108], [-0.036, -0.070, 0.136], [-0.044, -0.130, 0.140], [-0.046, -0.200, 0.134], [-0.044, -0.262, 0.128]];
    g.set(T.couro, L.LEATHER, 1).tube(P, (t, a) => (0.034 + 0.004 * t) * (1 + 0.05 * Math.sin(t * 13 + a * 2)), 12, { flat: 0.34, up: [1, 0, 0], us: 3, vs: 9, cap1: true });
    g.set(pele, L.FUR, 1).tube([[-0.044, -0.246, 0.129], [-0.044, -0.276, 0.127]], [0.041, 0.037], 12, { flat: 0.46, up: [1, 0, 0], us: 2, vs: 8, cap1: true });
    // Costura e franjas
    for (let i = 0; i < 7; i++) g.set(srgb(0xd7c08e), L.ROPE, 1).push(-0.0445, -0.070 - i * 0.026, 0.1535, 0.05, 0, 0.7).box(0.014, 0.0022, 0.0020, { bevel: 0.0005 }).pop();
    for (let i = 0; i < 8; i++) g.set(T.couroE, L.LEATHER, 1).tube([[-0.074 + i * 0.0086, -0.270, 0.127], [-0.075 + i * 0.0088, -0.292, 0.128], [-0.074 + i * 0.0086 + 0.002 * Math.sin(i * 2), -0.314, 0.126]], [0.0026, 0.0024, 0.0014], 5, { cap1: true });
    return g;
  },
  chapeu: () => {
    const g = new Geo(), pal = srgb(0xc4a052);
    // Palha trançada em fitas espirais: copa com vinco, aba caída e borda desfiada
    const P = [[0.0001, 0.106], [0.030, 0.107], [0.058, 0.111], [0.080, 0.103], [0.091, 0.082], [0.0965, 0.052], [0.1000, 0.022], [0.1045, 0.0]];
    for (let i = 1; i <= 9; i++) P.push([0.1045 + i * 0.0122, -0.0035 * i - 0.00025 * i * i + (i % 2 ? 0.0008 : -0.0008)]);
    const b = g.count, F = P.map((p, i) => [p[0], p[1], i > 6 && i < 9 ? 0.8 : 1]).reverse();
    g.set(pal, L.WICKER, 1).lathe(F, 40, { us: 11, vs: 17 });
    g.set(pal.map((v) => v * 0.6), L.WICKER, 1).lathe(P.map(([r, y]) => [Math.max(0.0001, r - 0.0022), y - 0.0028, 0.55]), 40, { us: 11, vs: 17 });
    // Vinco no alto e aba ondulada
    for (let i = b; i < g.count; i++) {
      const x = g.p[i * 3], z = g.p[i * 3 + 2], y = g.p[i * 3 + 1], r = Math.hypot(x, z), a = Math.atan2(z, x);
      if (r > 0.105) g.p[i * 3 + 1] += (r - 0.105) * (0.13 * Math.cos(a * 2) + 0.05 * Math.sin(a * 3 + 1));
      else if (y > 0.09) g.p[i * 3 + 1] -= 0.020 * Math.exp(-((x / 0.022) ** 2)) * Math.max(0, 1 - (r / 0.085) ** 2);
    }
    // Fita de pano com nó e palhas soltas
    g.set(srgb(0x7f2a20), L.CLOTH, 1).lathe([[0.1062, 0.003], [0.1034, 0.030]], 36, { us: 7, vs: 20 });
    g.push(0.104, 0.017, 0.012).ball(0.008, 0.013, 0.010, 9, 7).pop();
    for (const s of [1, -1]) tira(g, [[0.106, 0.014, 0.014], [0.118, 0.004, 0.014 + s * 0.016], [0.128, -0.008, 0.014 + s * 0.028]], [[1, 0.6, 0], [1, 0.9, 0], [0.5, 1, 0]], 0.013, 0.0012, { fina: true, vs: 9 });
    const R = sorte(4);
    g.set(pal, L.THATCH, 1);
    for (let i = 0; i < 30; i++) {
      const a = i * 0.2094 + R() * 0.12, y = -0.0522 + 0.1098 * (0.13 * Math.cos(a * 2) + 0.05 * Math.sin(a * 3 + 1)), q = 0.012 + R() * 0.014;
      g.tube([[Math.cos(a) * 0.211, y, Math.sin(a) * 0.211], [Math.cos(a + 0.05) * (0.213 + q), y - 0.004 * R(), Math.sin(a + 0.05) * (0.213 + q)]], [0.0013, 0.0004], 3);
    }
    return g;
  },
};
for (const k in FISH_LOOK) COMIDAS[k] = () => fishGeo(FISH_LOOK[k]);
COMIDAS.peixeA = () => {
  // Peixe assado no espeto, com marcas de brasa
  const g = fishGeo({ l: 0.32, h: 0.11, w: 0.06, top: srgb(0x4a2812), side: srgb(0x9a6228), belly: srgb(0xb98a4a), bars: 26, bar: srgb(0x24140a), fin: srgb(0x3a2010) });
  return cabo(g, [[0, 0, -0.235, 0.0040, 0.0040], [0, 0.002, 0, 0.0042, 0.0042], [0, 0, 0.235, 0.0030, 0.0030]], { col: T.nogueira, seed: 4, n: 7, seg: 7 });
};
