// Recursos, materiais, comidas e objetos achados. Mesma convenção das armas: origem onde a mão segura.
import { Geo, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { gnoise3 } from '../utils/noise.js';
import { TINTA as T, cabo, voltas, no, punho, tira, sorte, spline, poliedro, planosDe, barra, betume, cruz } from './craft-geo.js';
import { pena } from './weapon-models.js';

const linha = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const n3 = (d, k, s = 0) => gnoise3(d[0] * k + s, d[1] * k + s * 0.7, d[2] * k);
const C = { casca: srgb(0x6b4f36), cascaC: srgb(0x8a7257), cerne: srgb(0xc79a63), verde: srgb(0x4f7f2c), folha: srgb(0x4a8a30), pedra: srgb(0x8f8b83), preto: srgb(0x17181a), vermelho: srgb(0xb12a20), cobre: srgb(0xb9683a), papel: srgb(0xe6dcc2) };

// Folha com nervura, dobrada ao meio e caindo na ponta. w: largura, l: comprimento
export function folha(g, w, l, o = {}) {
  const col = o.col ?? C.folha, q = o.q ?? 0.32, cai = o.cai ?? 0.25;
  g.set(col, L.VEINS, o.rough ?? 0.9);
  return g.sheet(4, o.n ?? 8, (u, v) => {
    const s = (u - 0.5) * 2, h = Math.pow(Math.sin(Math.PI * Math.pow(v * 0.985 + 0.01, o.p ?? 0.72)), 0.85) * w * 0.5, x = s * h * (1 + (o.rec ?? 0) * Math.sin(v * 46));
    return [x, Math.abs(s) * h * q - cai * l * v * v + (o.onda ?? 0.004) * Math.sin(v * 13 + s * 2), v * l];
  }, { two: true, rect: [0, 0, 1, o.rep ?? 1], tint: (u, v) => (0.86 + 0.24 * v) * (1 - 0.12 * Math.abs(u - 0.5)) });
}
const talo = (g, P, r0, r1, col = C.verde, seg = 6) => g.set(col, L.BAMBOO, 1).tube(P, (t) => r0 + (r1 - r0) * t, seg, { us: 0.3, vs: 5, cap1: true });

// Minério: rocha partida com o metal aparecendo nas faces
const minerio = (rocha, metal, mt, seed, brilho = 0.8) => {
  const g = new Geo();
  g.set(rocha, L.ROCK, 1);
  poliedro(g, planosDe(seed, 22, 1, 0.82, 0.9, 0.78), { s: 0.058, esc: 9, seed, varia: 0.3 });
  const R = sorte(seed + 5);
  for (let i = 0; i < 9; i++) {
    const y = 1 - (2 * (i + 0.5)) / 9, r = Math.sqrt(1 - y * y), a = i * 2.4 + R(), d = [Math.cos(a) * r, y, Math.sin(a) * r], k = 0.047 + R() * 0.006;
    g.set(metal, L.CRYSTAL, brilho, mt).push(d[0] * k, d[1] * k * 0.82, d[2] * k * 0.9, a, i, R() * 3);
    poliedro(g, planosDe(seed + i * 3, 10, 1, 0.7, 0.85, 0.65), { s: 0.0135 + R() * 0.008, esc: 20, seed: i, varia: 0.5 });
    g.pop();
  }
  return g;
};
const lingote = (col) => {
  const g = new Geo();
  for (const [x, y, r] of [[-0.024, -0.012, 0.03], [0.026, -0.012, -0.04], [0.002, 0.021, 0.34]]) {
    g.push(x, y, 0, 0, r, 0).set(col, L.STEEL, 1.05, 0.95);
    // Tronco de pirâmide, como sai da forma de areia
    const S = (z, k) => [[0.0235 * k, -0.0155], [0.0175 * k, 0.0125], [0.0155 * k, 0.0155], [-0.0155 * k, 0.0155], [-0.0175 * k, 0.0125], [-0.0235 * k, -0.0155]].map(([a, b]) => [a, b, z * (b > 0 ? 0.93 : 1)]);
    const g2 = [S(-0.075, 0.94), S(-0.070, 1), S(0.070, 1), S(0.075, 0.94)];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
      const a = g2[i][j], b = g2[i][(j + 1) % 6], c = g2[i + 1][j], d = g2[i + 1][(j + 1) % 6], nx = b[1] - a[1], ny = -(b[0] - a[0]), l = Math.hypot(nx, ny), q = [a, b, c, d].map((p) => g.v(...p, nx / l, ny / l, i === 0 ? -0.35 : i === 2 ? 0.35 : 0, p[0] * 9, p[2] * 9));
      g.i.push(q[0], q[1], q[2], q[1], q[3], q[2]);
    }
    for (const [s, k] of [[g2[0], -1], [g2[3], 1]]) {
      const c = g.v(0, 0, s[0][2], 0, 0, k), id = s.map((p) => g.v(...p, 0, 0, k, p[0] * 9, p[1] * 9));
      for (let j = 0; j < 6; j++) k > 0 ? g.i.push(c, id[j], id[(j + 1) % 6]) : g.i.push(c, id[(j + 1) % 6], id[j]);
    }
    // Marca do molde
    g.set([col[0] * 0.55, col[1] * 0.55, col[2] * 0.55], L.STEEL, 1.4, 0.9).push(0, 0.0152, 0).box(0.012, 0.0012, 0.05, { bevel: 0.0005 }).pop().pop();
  }
  return g;
};
// Bife alto: contorno orgânico, capa de gordura, osso e marmoreio
const bife = (assado) => {
  const g = new Geo(), carne = srgb(assado ? 0x5d3018 : 0x9c2f2a), gord = srgb(assado ? 0xb07a3e : 0xe6cfb4), M = 26, H = 0.0145;
  const R = (a) => 0.060 * (1 + 0.20 * Math.cos(a - 0.4) + 0.10 * Math.cos(2 * a + 0.8) + 0.05 * Math.cos(3 * a + 2)), perf = [[0.0, 1], [0.35, 1], [0.7, 1.0], [0.88, 0.94], [0.97, 0.6], [1, 0], [0.97, -0.6], [0.88, -0.94], [0.6, -1], [0, -1]], base = g.count;
  perf.forEach(([k, h], i) => {
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * 6.28319, r = R(a) * k, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.78, y = h * H * (1 + 0.16 * gnoise3(x * 30, h * 2, z * 30)), rim = k > 0.93 && Math.cos(a - 0.4) > 0.05 && h > -0.7;
      const mar = Math.max(0, gnoise3(x * 55 + 3, 1, z * 38 + x * 40)) * 1.5, f = Math.min(1, (rim ? 1 : 0) + (mar > 0.42 ? 0.62 : 0)), gr = assado && Math.abs(Math.sin((x + z * 0.45) * 190)) > 0.86 && k < 0.9 ? 0.38 : 1;
      g.set([0, 1, 2].map((c) => (carne[c] + (gord[c] - carne[c]) * f) * gr), L.SKIN, assado ? 0.95 : 0.55);
      const e = i === 0 || i === perf.length - 1 ? [0, h, 0] : [Math.cos(a) * k * k * (1 - Math.abs(h) * 0.8), h * 0.9, Math.sin(a) * k * k * (1 - Math.abs(h) * 0.8)];
      g.v(x, y, z, ...e, x * 12, z * 12, 1);
    }
  });
  for (let i = 0; i < perf.length - 1; i++) for (let j = 0; j < M; j++) {
    const a = base + i * (M + 1) + j, b = a + M + 1;
    g.i.push(a, a + 1, b, a + 1, b + 1, b);
  }
  // Osso cortado, com o tutano no meio
  g.push(-0.034, 0, -0.012);
  g.set(srgb(assado ? 0xc9b088 : 0xe9dec6), L.SMOOTH, 0.7).push(0, -H * 1.12, 0).tube([[0, 0, 0], [0, H * 2.24, 0]], (t, a) => 0.0125 * (1 + 0.10 * Math.cos(a * 2)), 12, { us: 1, vs: 4, cap0: true, cap1: true }).pop();
  g.set(srgb(assado ? 0x4a2414 : 0xa8443a), L.SKIN, 0.8).push(0, H * 1.12, 0).lathe([[0.0001, 0.0008], [0.0062, 0.0006]], 10).pop();
  return g.pop();
};
// Fruta de casca firme, com cabinho. f: forma por direção
const fruta = (g, rx, ry, rz, col, f, o = {}) => g.set(col, o.layer ?? L.PLASTIC, o.rough ?? 0.8, 0, o.glow ?? 0).ball(rx, ry, rz, o.seg ?? 16, o.an ?? 12, f, { us: 2, vs: 1.4, tint: o.tint, ao: o.ao });

export const RECURSOS = {
  galho: () => {
    const g = new Geo(), P = [[0.012, -0.32, 0.004, 0.0150, 0.0155], [-0.006, -0.2, -0.004, 0.0160, 0.0150], [0.008, -0.05, 0.004, 0.0145, 0.0140], [-0.004, 0.12, -0.002, 0.0125, 0.0125], [0.010, 0.27, 0.006, 0.0100, 0.0098], [0.004, 0.375, -0.006, 0.0070, 0.0068]];
    cabo(g, P, { col: C.cascaC, layer: L.BARK, us: 0.55, vs: 3.2, seed: 3, n: 15, seg: 8, tosco: 0.06, topo: [C.cerne, L.RINGS, 1] });
    cabo(g, [[0.004, 0.06, 0.004, 0.0085, 0.0085], [0.036, 0.13, 0.018, 0.0068, 0.0066], [0.050, 0.20, 0.034, 0.0050, 0.0050], [0.074, 0.262, 0.036, 0.0028, 0.0028]], { col: C.cascaC, layer: L.BARK, us: 0.35, vs: 4, seed: 5, n: 7, seg: 6, topo: [C.cerne, L.RINGS, 1] });
    cabo(g, [[-0.002, -0.10, 0, 0.0085, 0.0085], [-0.030, -0.055, -0.012, 0.0062, 0.0062], [-0.044, -0.030, -0.016, 0.0056, 0.0056]], { col: C.cascaC, layer: L.BARK, us: 0.35, vs: 4, seed: 6, n: 5, seg: 6, topo: [C.cerne, L.RINGS, 1] });
    // Lasca da ponta quebrada
    g.set(C.cerne, L.GRAIN, 1);
    for (const [x, z, h] of [[0.007, 0.004, 0.022], [-0.004, 0.007, 0.014], [0.002, -0.006, 0.018]]) g.push(0.012 + x, -0.322, 0.004 + z, Math.PI + x * 12, 0, z * 14).tube([[0, 0, 0], [0, h, 0]], [0.0052, 0.0004], 4, { us: 0.3, vs: 5 }).pop();
    return g;
  },
  galhoG: () => {
    const g = new Geo();
    cabo(g, [[0.010, -0.58, 0, 0.0195, 0.0190], [-0.006, -0.30, 0.006, 0.0190, 0.0188], [0.008, 0.0, -0.004, 0.0178, 0.0176], [-0.006, 0.32, 0.004, 0.0158, 0.0158], [0.004, 0.68, 0, 0.0132, 0.0130]], { col: C.casca, layer: L.SMOOTH, us: 0.6, vs: 2.2, seed: 8, n: 19, seg: 9, tosco: 0.04, topo: [C.cerne, L.RINGS, 1] });
    // Nós onde os galhos finos foram podados
    for (const [y, a] of [[-0.36, 0.4], [-0.12, 2.6], [0.14, 4.4], [0.36, 1.2], [0.54, 3.3]]) g.push(Math.sin(a) * 0.013, y, Math.cos(a) * 0.013, 0, a, 0).push(0, 0, 0, 0.9).set(C.casca, L.SMOOTH, 1).tube([[0, -0.006, 0], [0, 0.012, 0]], [0.0105, 0.0078], 7, { us: 0.4, vs: 4, cap1: true, capMat: [C.cerne, L.RINGS, 1] }).pop().pop();
    return g;
  },
  // Feixe de colmos cortados: ocos, com um nó por palmo, amarrados com cipó
  bambu: () => {
    const g = new Geo();
    [[0.027, -0.012, 0.0265, -0.55, 0.52, 0xb9a04e, 0.1], [-0.027, -0.010, 0.0245, -0.50, 0.57, 0x9aa04a, 0.45], [0.001, 0.034, 0.0225, -0.57, 0.48, 0xc4aa62, 0.75]].forEach(([x, z, r, a, b, c, v0], k) => {
      const e = 0.006 * (k - 1);
      g.set(srgb(c), L.CANA, 0.85).tube([[x, a, z], [x * 1.04, 0, z * 1.04], [x + e, b, z]], (t) => r * (1.03 - 0.08 * t), 10, { us: 1, vs: 3.1, v0 });
      // Boca serrada: anel claro da parede e o oco escuro
      for (const s of [-1, 1]) {
        g.push(s > 0 ? x + e : x, s > 0 ? b : a, z, s > 0 ? 0 : Math.PI, 0, 0);
        const R = r * (s > 0 ? 0.95 : 1.03);
        g.set(srgb(0xe2d3a0), L.SMOOTH, 1).lathe([[R * 0.70, 0.0004], [R, 0.0]], 10);
        g.set(srgb(0x4a3c22), L.SMOOTH, 1.1).lathe([[0.0001, -0.012, 0.35], [R * 0.72, 0.0002, 0.8]], 10);
        g.pop();
      }
    });
    for (const y of [-0.30, 0.27]) {
      g.set(srgb(0xa98d58), L.ROPE, 1);
      for (let i = 0; i < 3; i++) g.push(0.001, y + i * 0.0085, 0.003, 0, 0, 0.03 * (i - 1)).tube(Array.from({ length: 13 }, (_, q) => {
        const t = (q / 12) * Math.PI * 2, R = 0.0555 + 0.005 * Math.cos(3 * t - 1.57);
        return [Math.cos(t) * R, 0, Math.sin(t) * R];
      }), 0.0046, 5, { us: 0.3, vs: 22 }).pop();
    }
    // Um ramo que ficou no nó, com folhas de lança
    g.set(srgb(0x8f9a4a), L.BAMBOO, 1).tube([[-0.045, 0.36, -0.018], [-0.075, 0.42, -0.03], [-0.095, 0.50, -0.036]], [0.0045, 0.0032, 0.002], 5, { us: 0.3, vs: 6 });
    for (const [y, a, q, w] of [[0.41, 3.6, 0.4, 0.15], [0.455, 5.0, 0.7, 0.13], [0.50, 4.3, 1.0, 0.16]]) g.push(-0.080 - (y - 0.41) * 0.16, y, -0.032, -q, a, 0, 1), folha(g, 0.021, w, { col: srgb(0x6f9a3a), p: 0.55, cai: 0.3, n: 5 }), g.pop();
    return g;
  },
  pedra: () => {
    const g = new Geo();
    g.set(C.pedra, L.ROCK, 1).rock(0.054, 0.040, 0.047, 5, 16, { cuts: 6, rough: 0.34, us: 1.6, vs: 1 });
    return g;
  },
  obsidiana: () => {
    const g = new Geo().set(T.obsidiana, L.FLINT, 0.24);
    poliedro(g, planosDe(11, 17, 1, 0.8, 0.9, 0.62), { s: 0.056, esc: 7, seed: 2, varia: 0.5 });
    g.push(0.046, -0.026, 0.028, 0.4, 1.1, 0.3);
    poliedro(g, planosDe(19, 12, 1, 0.6, 0.8, 0.55), { s: 0.024, esc: 9, seed: 4, varia: 0.5 });
    return g.pop();
  },
  fibra: () => {
    const g = new Geo(), R = sorte(3);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, r = 0.004 + Math.sqrt(i / 22) * 0.017, k = 1.2 + R() * 1.6, l = 0.36 + R() * 0.07, dy = (R() - 0.5) * 0.04, P = linha(7, (t) => {
        const q = t - 0.5, e = r * (1 + Math.abs(q) ** 1.5 * 5 * k);
        return [Math.cos(a + q * 0.5) * e, dy + q * l, Math.sin(a + q * 0.5) * e];
      });
      g.set([0.30 + R() * 0.12, 0.33 + R() * 0.12, 0.12 + R() * 0.06], L.BAMBOO, 1);
      tira(g, P, P.map((p) => [p[0] + 1e-4, 0.12, p[2]]), 0.0072, 0.0014, { fina: true, vs: 3, us: 0.12 });
    }
    voltas(g, { y0: -0.012, y1: 0.012, n: 5, rx: 0.0225, w: 0.0062, t: 0.0018, col: srgb(0x9a8a4c), seed: 4 });
    return no(g, 0.022, 0, 0.006, 0.006, { a: 1.2, l: 0.045, col: srgb(0x9a8a4c) });
  },
  folhas: () => {
    const g = new Geo();
    for (const [a, w, l, h, s] of [[0.1, 0.115, 0.27, 0, 1], [1.35, 0.105, 0.25, 0.006, 0.86], [2.6, 0.12, 0.26, 0.012, 1.1], [3.9, 0.10, 0.24, 0.018, 0.92], [5.1, 0.11, 0.25, 0.024, 1.02]]) {
      g.push(0, h - 0.01, 0, -0.16, a, 0.05);
      folha(g, w, l, { col: [C.folha[0] * s, C.folha[1] * s, C.folha[2] * s], rec: 0.02 });
      talo(g, [[0, 0, 0.004], [0, -0.004, -0.02], [0, -0.002, -0.05]], 0.0032, 0.0024, srgb(0x7d8f3e), 5);
      g.pop();
    }
    return g;
  },
  corda: () => {
    const g = new Geo(), P = [];
    for (let i = 0; i <= 118; i++) {
      const t = i / 118, a = t * 6.28319 * 6.3, r = 0.076 + 0.006 * Math.sin(t * 23) - 0.004 * (Math.floor(t * 6.3) % 2);
      P.push([Math.cos(a) * r, -0.034 + t * 0.068 + 0.004 * Math.sin(a * 1.3), Math.sin(a) * r]);
    }
    g.set(T.corda, L.ROPE, 1).tube(P, 0.0088, 7, { up: [0, 1, 0], us: 0.5, vs: 7, cap0: true, cap1: true });
    // Laçada que fecha o rolo
    g.push(0.075, 0, 0.004, 0, 0, Math.PI / 2);
    voltas(g, { y0: -0.014, y1: 0.016, n: 4, rx: 0.049, rz: 0.0175, w: 0.0085, cordao: true, col: T.corda, layer: L.ROPE, p: 3, seed: 5 });
    return g.pop();
  },
  linha: () => {
    const g = new Geo();
    g.set(T.nogueira, L.GRAIN, 0.9).lathe([[0.0001, -0.036], [0.030, -0.036], [0.0335, -0.033], [0.0335, -0.029], [0.030, -0.026], [0.020, -0.024]].reverse().map(([r, y]) => [r, y]), 20, { us: 3, vs: 8 });
    g.set(T.nogueira, L.GRAIN, 0.9).lathe([[0.0001, 0.036], [0.030, 0.036], [0.0335, 0.033], [0.0335, 0.029], [0.030, 0.026], [0.020, 0.024]], 20, { us: 3, vs: 8 });
    const P = linha(150, (t) => [Math.cos(t * 6.283 * 17) * (0.0238 + 0.0012 * Math.sin(t * 9)), -0.0245 + t * 0.049, Math.sin(t * 6.283 * 17) * (0.0238 + 0.0012 * Math.sin(t * 9))]);
    g.set(srgb(0xd5dedc), L.PLASTIC, 0.5).tube(P, 0.0016, 4, { up: [0, 1, 0], us: 0.2, vs: 8 });
    return g.tube([[0.0238, 0.02, 0], [0.034, 0.010, 0.012], [0.042, -0.02, 0.018], [0.05, -0.036, 0.03]], 0.0008, 3, {});
  },
  isca: () => {
    const g = new Geo();
    for (const [x, z, s, f] of [[0, 0, 1, 0], [0.012, 0.028, 0.75, 2]]) g.push(x, 0, z, 0, f, 0, s).set(srgb(0xb06a5c), L.SKIN, 0.55).tube(linha(30, (t) => [Math.sin(t * 8 + f) * 0.017, Math.cos(t * 6.5 + f) * 0.008, (t - 0.5) * 0.11]), (t) => 0.0062 * Math.pow(Math.sin(Math.PI * Math.min(0.985, t * 0.96 + 0.02)), 0.3) * (1 + 0.07 * Math.sin(t * 150)) * (t > 0.24 && t < 0.36 ? 1.22 : 1), 8, { us: 0.5, vs: 14, cap0: true, cap1: true, tint: (t) => (t > 0.24 && t < 0.36 ? 1.35 : 0.85 + 0.25 * Math.sin(t * 150)) }).pop();
    return g;
  },
  madeira: () => {
    const g = new Geo(), R = sorte(9);
    // Lenha rachada: quartos de tora, com casca só do lado de fora
    for (const [x, y, rz, k, s] of [[-0.056, -0.02, 0.5, 0, 1], [0.052, -0.024, -0.4, 1, 0.96], [0.0, 0.045, 2.2, 2, 0.92], [-0.004, -0.052, 3.4, 3, 0.8]]) {
      const ab = 1.55 + R() * 0.3, n = 6, P = [[0.004, 0.002]];
      for (let i = 0; i <= n; i++) {
        const a = -ab / 2 + (ab * i) / n + Math.PI / 2;
        P.push([Math.cos(a) * 0.066 * s, Math.sin(a) * 0.066 * s]);
      }
      const M = P.reduce((q, p) => [q[0] + p[0] / P.length, q[1] + p[1] / P.length], [0, 0]);
      g.push(x, y, (R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.16, rz);
      barra(g, P.map((p) => [p[0] - M[0], p[1] - M[1]]), -0.19, 0.19, { nz: 4, esc: 5, escZ: 2.4, centro: [-M[0], -M[1]], raio: 0.069 * s, torto: (t) => [0.002 * Math.sin(t * 7 + k), 0.002 * Math.cos(t * 6 + k)], liso: (j) => j > 0 && j <= n, mat: (j) => (j > 0 && j <= n ? [C.casca, L.BARK, 1] : [srgb(0xcfa56e), L.GRAIN, 1.1]), topo: [srgb(0xd1a970), L.RINGS, 1] });
      g.pop();
    }
    return g;
  },
  tora: () => {
    const g = new Geo();
    g.set(C.casca, L.BARK, 1).tube(linha(9, (t) => [0.006 * Math.sin(t * 5), 0.004 * Math.cos(t * 4), -0.5 + t]), (t, a) => 0.137 * (1 + 0.05 * gnoise3(Math.cos(a) * 1.6, t * 4, Math.sin(a) * 1.6) + 0.02 * Math.sin(a * 5 + t * 6)), 18, { us: 2, vs: 1.4 });
    for (const s of [-1, 1]) {
      const o = 0.5 * s, y = 0.004 * Math.cos(s > 0 ? 4 : 0), x = 0.006 * Math.sin(s > 0 ? 5 : 0);
      g.push(x, y, o, s > 0 ? 0 : Math.PI, 0, 0);
      // Anel de casca e miolo serrado
      g.set(srgb(0x4a3524), L.BARK, 1).sheet(18, 1, (u, v) => [Math.cos(u * 6.28319) * (0.139 - v * 0.013), Math.sin(u * 6.28319) * (0.139 - v * 0.013), 0.0], {});
      g.set(srgb(0xcfa468), L.RINGS, 1).push(0, 0, 0, 1.5708).lathe([[0.0001, 0.002], [0.126, 0.002]], 18).pop();
      const m = g.count - 38;
      for (let i = 0; i < 19; i++) for (const r of [0, 1]) {
        const a = (i / 18) * 6.28319, k = r ? 0.47 : 0;
        g.u[(m + r * 19 + i) * 2] = 0.5 + Math.cos(a) * k;
        g.u[(m + r * 19 + i) * 2 + 1] = 0.5 + Math.sin(a) * k;
      }
      g.pop();
    }
    // Toco de galho serrado
    g.push(0.05, 0.115, 0.16, 0.2, 0, -0.42).set(C.casca, L.BARK, 1).cyl(0.036, 0.031, 0.045, 9, { us: 0.6, vs: 3, capMat: [srgb(0xcfa468), L.RINGS, 1] }).pop();
    return g;
  },
  tabua: () => {
    const g = new Geo();
    for (const [x, y, r, c, k] of [[-0.063, -0.026, 0.012, 0xb98d58, 0], [0.064, -0.027, -0.018, 0xa97c49, 1], [0.004, 0.0, 0.05, 0xc39862, 2], [-0.006, 0.0255, -0.075, 0xb08450, 3]]) {
      g.push(x, y, 0.01 * (k - 1.5), 0, r, 0);
      barra(g, [[0.059, -0.0085], [0.059, 0.0085], [0.056, 0.0115], [-0.056, 0.0115], [-0.059, 0.0085], [-0.059, -0.0085], [-0.056, -0.0115], [0.056, -0.0115]], -0.28, 0.28, { esc: 4.2, escZ: 1.5, nz: 1, mat: () => [srgb(c), L.GRAIN, 1.1], topo: [srgb(c), L.RINGS, 1.1], raio: 0.16, centro: [0.02, -0.12] });
      // Furos de prego e marca da serra
      for (const z of [-0.24, 0.24]) g.set(srgb(0x3a2a1c), L.GRAIN, 1).push(0.03 * (k % 2 ? 1 : -1), 0.0117, z).lathe([[0.0001, 0], [0.0032, 0]].reverse(), 7).pop();
      g.pop();
    }
    return g;
  },
  casca: () => {
    const g = new Geo();
    for (const [x, y, z, r, s, k] of [[0, 0, 0, 0, 1, 0], [0.035, 0.028, 0.02, 0.7, 0.8, 3]]) {
      const f = (e) => (u, v) => {
        const a = (u - 0.5) * 2.7, R = 0.062 - e, w = 1 + 0.10 * Math.sin(v * 9 + k) * Math.abs(u - 0.5) * 2;
        return [Math.sin(a * w) * R, Math.cos(a * w) * R - 0.045, (v - 0.5) * (0.235 + 0.03 * Math.sin(u * 17 + k)) + 0.006 * Math.sin(u * 40)];
      };
      g.push(x, y, z, 0.05 * k, r, 0.1 * k, s);
      g.set(C.casca, L.BARK, 1).sheet(10, 8, f(0), { rect: [0, 0, 1.2, 1.6] });
      const b = g.i.length;
      g.set(srgb(0xb07a4a), L.GRAIN, 1).sheet(10, 8, f(0.0065), { normal: (p, n) => n.map((q) => -q), rect: [0, 0, 0.6, 0.5] });
      for (let i = b; i < g.i.length; i += 3) [g.i[i], g.i[i + 1]] = [g.i[i + 1], g.i[i]];
      // Borda entre a casca e o miolo
      for (const v of [0, 1]) g.set(srgb(0x8a5d38), L.GRAIN, 1).sheet(10, 1, (u, t) => {
        const a = f(0)(u, v), c = f(0.0065)(u, v);
        return a.map((q, i) => q + (c[i] - q) * t);
      }, { two: true });
      for (const u of [0, 1]) g.set(srgb(0x8a5d38), L.GRAIN, 1).sheet(8, 1, (v, t) => {
        const a = f(0)(u, v), c = f(0.0065)(u, v);
        return a.map((q, i) => q + (c[i] - q) * t);
      }, { two: true });
      g.pop();
    }
    return g;
  },
  resina: () => {
    const g = new Geo();
    for (const [x, y, z, r, s] of [[0, 0, 0, 0.034, 1], [0.031, -0.012, 0.012, 0.021, 3], [-0.022, -0.016, 0.022, 0.018, 5], [0.006, 0.026, -0.006, 0.019, 7]]) g.set(srgb(0x8a3f08), L.PLASTIC, 0.16, 0, 0.10).push(x, y, z).ball(r, r * 0.86, r * 0.95, 14, 10, (d) => 1 + 0.16 * n3(d, 1.8, s), { tint: (p) => 0.8 + 0.7 * Math.max(0, p[1] / r) }).pop();
    // Lascas de casca presas na seiva
    g.set(C.casca, L.BARK, 1);
    for (let i = 0; i < 5; i++) g.push(Math.cos(i * 2.4) * 0.030, Math.sin(i * 1.7) * 0.016 - 0.006, Math.sin(i * 2.4) * 0.029, i, i * 2, 0.4).box(0.016, 0.0035, 0.009, { bevel: 0.001, us: 9 }).pop();
    return g;
  },
  concha: () => {
    const g = new Geo();
    // Vieira: leque de gomos que nasce no umbo, com as duas orelhas
    const f = (e) => (u, v) => {
      const a = (u - 0.5) * 2.25, gomo = Math.cos(u * 6.28319 * 9), r = 0.002 + v * 0.070 * (1 + 0.028 * gomo * v), b = Math.sin(Math.min(1, v * 1.02) * Math.PI * 0.86);
      return [Math.sin(a) * r, b * 0.020 * (1 - 0.35 * (a / 1.1) ** 2) + gomo * 0.0018 * Math.min(1, v * 2) - e, Math.cos(a) * r - 0.034];
    };
    const cor = (u, v) => 0.72 + 0.32 * (0.5 + 0.5 * Math.sin(v * 27)) * (0.75 + 0.25 * Math.cos(u * 6.28319 * 9));
    g.set(srgb(0xd58d6c), L.SMOOTH, 0.62).sheet(54, 12, f(0), { tint: cor, two: false });
    g.set(srgb(0xf0ddca), L.SMOOTH, 0.35).sheet(54, 8, f(0.0022), { two: true, tint: () => 1 });
    for (const s of [-1, 1]) g.set(srgb(0xcf9a7c), L.SMOOTH, 0.7).sheet(4, 3, (u, v) => [s * (0.002 + u * 0.022), 0.003 + 0.002 * Math.sin(u * 9), -0.037 + v * 0.013 * (0.4 + u * 0.6)], { two: true, tint: (u) => 0.85 + 0.2 * Math.sin(u * 20) });
    return g;
  },
  ferro: () => minerio(srgb(0x6b5044), srgb(0x9b5b3c), 0.55, 21, 2.6),
  cobre: () => minerio(srgb(0x62665c), srgb(0x2f9a7c), 0.15, 22, 2.4),
  enxofre: () => minerio(srgb(0x7f7862), srgb(0xd8c02a), 0, 23, 2.2),
  lingote: () => lingote(srgb(0x8f959b)),
  lingoteC: () => lingote(srgb(0xb9683a)),
  carvao: () => {
    const g = new Geo();
    for (const [x, y, z, s, k] of [[0, 0, 0, 0.044, 31], [0.05, -0.014, 0.018, 0.028, 37], [-0.036, -0.018, 0.034, 0.024, 41], [0.014, 0.034, -0.014, 0.021, 43]]) {
      g.set(srgb(0x1e1b1a), L.CRYSTAL, 3.2, 0).push(x, y, z, k, k * 2, k * 3);
      poliedro(g, planosDe(k, 18, 1, 0.74, 0.85, 0.66), { s, esc: 12, seed: k, varia: 0.7 });
      g.pop();
    }
    return g;
  },
  couro: () => {
    const g = new Geo();
    // Pele esticada: pescoço, quatro patas e cauda ainda no contorno
    const R = (a) => {
      const p = (c, w, h) => h * Math.exp(-(Math.atan2(Math.sin(a - c), Math.cos(a - c)) ** 2) / w);
      return 0.105 + p(0, 0.045, 0.055) + p(Math.PI, 0.02, 0.05) + p(0.85, 0.022, 0.075) + p(-0.85, 0.022, 0.075) + p(2.35, 0.022, 0.080) + p(-2.35, 0.022, 0.080);
    };
    const f = (e) => (u, v) => {
      const a = u * 6.28319, r = R(a) * v, x = Math.sin(a) * r * 0.86, z = Math.cos(a) * r;
      return [x, 0.012 * Math.sin(x * 22) + 0.010 * Math.cos(z * 19 + x * 9) + 0.034 * v ** 5 * (0.6 + 0.4 * Math.sin(a * 5)) - e, z];
    };
    const m = (p) => [p[0] * 6.5, p[2] * 6.5];
    for (const [e, c, l, s] of [[0, 0x9a6a42, L.LEATHER, 1], [0.0042, 0xc7a27a, L.CANVAS, -1]]) {
      const b = g.count, ib = g.i.length;
      g.set(srgb(c), l, 1).sheet(40, 7, f(e), { normal: (p, n) => (n[1] * s < 0 ? n.map((q) => -q) : n), tint: (u, v) => 0.8 + 0.3 * v });
      for (let i = b; i < g.count; i++) [g.u[i * 2], g.u[i * 2 + 1]] = m([g.p[i * 3], 0, g.p[i * 3 + 2]]);
      // Confere o sentido das faces
      for (let i = ib; i < g.i.length; i += 3) {
        const [A, B, D] = [g.i[i], g.i[i + 1], g.i[i + 2]].map((k) => [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]]), ny = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]);
        if (ny * s < 0) [g.i[i + 1], g.i[i + 2]] = [g.i[i + 2], g.i[i + 1]];
      }
    }
    return g.set(srgb(0x8a5c38), L.LEATHER, 1).sheet(40, 1, (u, t) => f(0.0042 * t)(u, 1), { two: true });
  },
  carne: () => bife(false),
  carneA: () => bife(true),
  coco: () => {
    const g = new Geo();
    fruta(g, 0.074, 0.083, 0.074, srgb(0x6a4527), (d) => 1 + 0.035 * n3(d, 3) + 0.03 * Math.cos(Math.atan2(d[2], d[0]) * 3) * (1 - d[1] * d[1]), { layer: L.HAIR, rough: 1.8, seg: 20, an: 14, tint: (p) => 0.85 + 0.3 * n3(p, 40) });
    for (let i = 0; i < 3; i++) g.set(srgb(0x2a1a10), L.SMOOTH, 1).push(Math.cos(i * 2.094) * 0.019, 0.0785, Math.sin(i * 2.094) * 0.019).ball(0.0085, 0.0035, 0.0085, 9, 5).pop();
    // Fios soltos da casca
    const R = sorte(4);
    g.set(srgb(0x8a6238), L.HAIR, 1);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, h = 0.075 - i * 0.0095, r = Math.sqrt(Math.max(0.05, 1 - (h / 0.083) ** 2)) * 0.075;
      g.tube([[Math.cos(a) * r, h, Math.sin(a) * r], [Math.cos(a + 0.15) * (r + 0.006 + R() * 0.005), h + 0.014, Math.sin(a + 0.15) * (r + 0.006)], [Math.cos(a + 0.3) * (r + 0.004), h + 0.03, Math.sin(a + 0.3) * (r + 0.004)]], [0.0007, 0.0006, 0.0002], 3);
    }
    return g;
  },
  cuia: (full) => {
    const g = new Geo(), f = (a) => 1 + 0.02 * Math.cos(a * 3);
    const base = g.count, P = [[0.004, -0.046, 0.7], [0.022, -0.0435, 0.8], [0.040, -0.034, 0.95], [0.053, -0.016, 1], [0.0585, 0.006, 1], [0.057, 0.024, 1], [0.0535, 0.036, 1]], I = [[0.0535, 0.036, 1], [0.0515, 0.0385, 1], [0.0490, 0.0365, 0.9]], Q = [[0.0490, 0.0365, 0.8], [0.0525, 0.020, 0.7], [0.0525, 0.004, 0.6], [0.046, -0.016, 0.5], [0.030, -0.031, 0.42], [0.002, -0.036, 0.4]];
    g.set(srgb(0x5b3a22), L.HAIR, 1.5).lathe(P, 22, { us: 3, vs: 6 });
    g.set(srgb(0xd9c4a0), L.SMOOTH, 0.8).lathe(I, 22, { us: 3, vs: 6 });
    g.set(srgb(0x3b2416), L.GRAIN, 0.8).lathe(Q, 22, { us: 1, vs: 3 });
    for (let i = base; i < g.count; i++) {
      const a = Math.atan2(g.p[i * 3 + 2], g.p[i * 3]);
      g.p[i * 3] *= f(a);
      g.p[i * 3 + 2] *= f(a);
    }
    // Furo com alça de cordão
    g.set(T.corda, L.ROPE, 1).tube(linha(12, (t) => [0.052 + 0.020 * Math.sin(t * Math.PI) , 0.026 - 0.045 * Math.sin(t * Math.PI) * t, -0.010 + t * 0.020]), 0.0022, 5, { us: 0.4, vs: 12 });
    if (full) g.set([0.16, 0.36, 0.38], L.PLASTIC, 0.08).push(0, 0.026, 0).lathe([[0.0001, 0, 1], [0.051, 0, 1]].reverse(), 20, {}).pop();
    return g;
  },
  figo: () => {
    const g = new Geo(), gota = (d) => 1 + 0.42 * Math.max(0, d[1]) ** 2.2 * 0.6 - 0.18 * Math.max(0, d[1]) + 0.018 * Math.cos(Math.atan2(d[2], d[0]) * 12) * (1 - d[1] * d[1]);
    fruta(g, 0.033, 0.036, 0.033, srgb(0x4b2a4c), gota, { rough: 1.1, layer: L.SMOOTH, seg: 24, an: 14, tint: (p) => 0.75 + 0.5 * Math.max(0, p[1] / 0.04) + 0.12 * Math.cos(Math.atan2(p[2], p[0]) * 12) });
    talo(g, [[0, 0.036, 0], [0.002, 0.050, 0.001], [0.006, 0.060, 0.003]], 0.0056, 0.0038, srgb(0x7f8f4a));
    // Metade aberta ao lado: polpa cheia de sementes
    g.push(0.052, -0.010, 0.020, -0.35, 0.5, 0.2);
    g.set(srgb(0x4b2a4c), L.SMOOTH, 1).ball(0.030, 0.030, 0.030, 18, 10, (d) => (d[1] > 0 ? Math.sqrt(1 - d[1] * d[1]) < 1 ? 1 - d[1] : 1 : 1), {});
    g.set(srgb(0xe7d3b0), L.SMOOTH, 0.8).push(0, 0.0004, 0).lathe([[0.0235, 0], [0.0298, 0]].reverse(), 18).pop();
    g.set(srgb(0xb0394a), L.SKIN, 0.5).push(0, 0.0008, 0).lathe([[0.0001, -0.003], [0.012, -0.001], [0.0238, 0]].reverse(), 18).pop();
    const R = sorte(6);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / 26) * 0.021;
      g.set(srgb(0xe6c078), L.SMOOTH, 0.6).push(Math.cos(a) * r, 0.0006 - (1 - r / 0.021) * 0.002, Math.sin(a) * r, 0, R() * 6, 0).ball(0.0014, 0.001, 0.0021, 5, 3).pop();
    }
    return g.pop();
  },
  cactoF: () => {
    const g = new Geo(), R = sorte(8);
    for (const [x, y, z, rz, s] of [[0, 0, 0, 0.1, 1], [0.052, -0.012, 0.018, -0.5, 0.82]]) {
      g.push(x, y, z, 0.1, x * 20, rz, s);
      fruta(g, 0.031, 0.048, 0.031, srgb(0xb52a4c), (d) => (1 + 0.03 * n3(d, 3)) * (d[1] > 0.72 ? 1 - (d[1] - 0.72) * 0.62 : 1), { rough: 1, layer: L.SMOOTH, seg: 18, an: 14, tint: (p) => 0.78 + 0.45 * Math.max(0, -p[1] / 0.05) + 0.2 * Math.max(0, p[1] / 0.05) });
      g.set(srgb(0x8d6a3a), L.SMOOTH, 1).push(0, 0.0375, 0).lathe([[0.0001, -0.004], [0.010, -0.003], [0.0165, 0.002], [0.0175, 0.0]].reverse(), 14).pop();
      // Tufos de espinho fino
      for (let i = 0; i < 26; i++) {
        const h = 0.75 - i * 0.056, a = i * 2.4, r = Math.sqrt(1 - h * h), p = [Math.cos(a) * r * 0.0312, h * 0.048, Math.sin(a) * r * 0.0312];
        g.set(srgb(0xdcc07a), L.SMOOTH, 1).push(...p).ball(0.0019, 0.0019, 0.0019, 5, 3).pop();
        if (i % 2 === 0) for (let k = 0; k < 3; k++) g.tube([p, [p[0] * (1.18 + R() * 0.1), p[1] + (k - 1) * 0.005, p[2] * (1.18 + R() * 0.1)]], [0.00045, 0.0001], 3);
      }
      g.pop();
    }
    return g;
  },
  fruta: () => {
    const g = new Geo();
    // Fruto de lumina: gomos translúcidos que brilham por dentro, com sépalas
    fruta(g, 0.033, 0.038, 0.033, srgb(0x3fcfc6), (d) => 1 + 0.07 * Math.cos(Math.atan2(d[2], d[0]) * 6) * (1 - d[1] * d[1]) - 0.10 * Math.max(0, Math.abs(d[1]) - 0.85) * 5, { rough: 0.3, glow: 0.75, seg: 24, an: 14, tint: (p) => 0.7 + 0.5 * (0.5 + 0.5 * Math.cos(Math.atan2(p[2], p[0]) * 6)) });
    for (let i = 0; i < 5; i++) {
      g.push(0, 0.034, 0, 0.55, i * 1.2566, 0);
      folha(g, 0.018, 0.034, { col: srgb(0x2f7f72), n: 5, cai: 0.5 });
      g.pop();
    }
    return talo(g, [[0, 0.034, 0], [0.002, 0.048, 0], [0.007, 0.060, 0.002]], 0.0035, 0.0024, srgb(0x2f6f5c));
  },
  cogumelo: (glow) => {
    const g = new Geo(), ch = glow ? srgb(0x2fbf98) : srgb(0x8a4a28), pe = glow ? srgb(0xbfe8d8) : srgb(0xdccdb0), br = glow ? 0.8 : 0;
    for (const [x, z, s, r, k] of [[0, 0, 1, 0.08, 1], [0.037, 0.020, 0.72, -0.3, 2], [-0.030, 0.028, 0.56, 0.32, 3]]) {
      g.push(x, -0.045, z, 0.1 * (k - 2), k, r, s);
      g.set(pe, L.GRAIN, 1.1).tube(linha(7, (t) => [0.003 * Math.sin(t * 4 + k), t * 0.062, 0]), (t, a) => (0.0125 - 0.0045 * Math.sin(t * 2.6)) * (1 + 0.05 * Math.sin(a * 5)), 11, { us: 0.6, vs: 4, cap0: true });
      // Anel do véu, lamelas embaixo e chapéu com escamas claras
      g.set(pe, L.CLOTH, 1).push(0, 0.040, 0).lathe([[0.0085, 0.004], [0.0125, 0.0015], [0.0155, -0.0035], [0.0125, 0.0005], [0.0085, 0.002]], 14).pop();
      g.set(glow ? srgb(0x9ff0dc) : srgb(0xc9a986), L.SMOOTH, 1, 0, br * 0.6);
      for (let i = 0; i < 22; i++) g.push(0, 0.058, 0, 0, (i / 22) * 6.283, 0).sheet(1, 2, (u, v) => [0.008 + v * 0.028, 0.0105 - v * v * 0.0095 - u * (0.0065 * (1 - v * 0.6)), 0], { two: true }).pop();
      g.set(ch, L.SMOOTH, 0.7, 0, br).push(0, 0.058, 0).lathe([[0.034, -0.0005, 0.6], [0.0385, 0.0005, 0.85], [0.0395, 0.005], [0.0365, 0.014], [0.0290, 0.0225], [0.0175, 0.0285], [0.0001, 0.0305]].reverse(), 22, { us: 3, vs: 14 });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, q = Math.sqrt((i + 0.6) / 9) * 0.031, h = 0.0305 - (q / 0.0395) ** 2.4 * 0.024;
        g.set(glow ? srgb(0xe0fff4) : srgb(0xe6d2b0), L.SMOOTH, 1, 0, br).push(Math.cos(a) * q, h, Math.sin(a) * q).ball(0.0034, 0.0014, 0.0034, 6, 3).pop();
      }
      g.pop().pop();
    }
    return g;
  },
  cogumeloV: () => RECURSOS.cogumelo(true),
  pena: () => {
    const g = new Geo();
    g.push(0, 0.012, 0.105, -1.5708, 0, 0);
    pena(g, 0, 0, 0, 0.22, 0, { w: 0.021, col: srgb(0xd9d2c2) });
    return g.pop();
  },
  tecido: () => {
    const g = new Geo();
    // Pano dobrado em camadas: cada dobra é um meio círculo e o tecido tem espessura
    for (const [w, d, y, c, r] of [[0.17, 0.12, -0.026, 0xc3b596, 0], [0.155, 0.112, 0.006, 0x8c9a92, 0.12]]) {
      const P = [], n = 4, h = 0.0074, e = 0.0027;
      for (let k = 0; k < n; k++) {
        const s = k % 2 ? -1 : 1, L0 = d * 0.5 - h * 0.5;
        for (let i = 0; i <= 5; i++) P.push([(-1 + (2 * i) / 5) * s * (i === 0 && k === 0 ? d * 0.5 : L0), k * h + 0.0006 * Math.sin(i * 2 + k), 0, i === 0 || i === 5 ? 0 : 1]);
        if (k < n - 1) for (let i = 1; i < 6; i++) {
          const a = (i / 6) * Math.PI;
          P.push([s * (L0 + Math.sin(a) * h * 0.5), k * h + (1 - Math.cos(a)) * h * 0.5]);
        }
      }
      const N = P.map((_, i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      });
      g.push(0, y, 0, 0, r, 0).set(srgb(c), L.CLOTH, 1);
      const borda = (q) => P.map((p, i) => [p[0] + N[i][0] * e * q, p[1] + N[i][1] * e * q]);
      const A = borda(1), B = borda(-1);
      for (const [Q, q] of [[A, 1], [B, -1]]) g.sheet(5, P.length - 1, (u, v) => {
        const p = Q[Math.round(v * (P.length - 1))];
        return [(u - 0.5) * w * q, p[1], p[0]];
      }, { two: true, rect: [0, 0, w * 9, P.length * 0.09] });
      // Barra costurada dos lados
      for (const q of [1, -1]) g.set(srgb(c).map((v) => v * 0.8), L.CLOTH, 1).sheet(P.length - 1, 1, (u, v) => {
        const i = Math.round(u * (P.length - 1)), p = v ? A[i] : B[i];
        return [q * w * 0.5, p[1], p[0]];
      }, { two: true, rect: [0, 0, 3, 0.1] });
      g.pop();
    }
    return g;
  },
  sucata: () => {
    const g = new Geo();
    // Chapa da fuselagem rasgada, com rebites e tinta descascada
    const f = (u, v) => [(u - 0.5) * 0.19 * (1 + 0.10 * Math.sin(v * 9)), Math.sin(u * 4.2) * 0.020 + v * u * 0.034 - 0.01, (v - 0.5) * 0.135 * (1 + 0.14 * Math.sin(u * 11 + 1))];
    for (const e of [0, 0.0022]) g.set(e ? srgb(0x9aa0a4) : srgb(0xd4d7d8), L.PAINT, e ? 1 : 0.9, e ? 0.8 : 0.25).sheet(9, 7, (u, v) => f(u, v).map((q, i) => q - (i === 1 ? e : 0)), { two: true, rect: [0, 0, 1.0, 0.7] });
    g.set(srgb(0xb9bfc4), L.STEEL, 0.9, 0.9);
    for (let i = 0; i < 7; i++) {
      const p = f(0.1 + i * 0.135, 0.12);
      g.push(p[0], p[1] + 0.001, p[2]).ball(0.0032, 0.0018, 0.0032, 7, 4).pop();
    }
    // Longarina em L, mola e dois parafusos
    g.push(0.012, 0.030, 0.004, 0.25, 0.85, 0.16);
    barra(g, [[-0.014, -0.012], [0.014, -0.012], [0.014, -0.009], [-0.011, -0.009], [-0.011, 0.014], [-0.014, 0.014]], -0.07, 0.07, { mat: () => [srgb(0x7f8a5a), L.PAINT, 1, 0.35], topo: [srgb(0x9aa0a4), L.STEEL, 1, 0.9] });
    for (const z of [-0.045, 0, 0.045]) g.set(srgb(0x23262a), L.STEEL, 1, 0.6).push(0.003, -0.0088, z).lathe([[0.0048, 0], [0.0001, 0.0001]], 8).pop();
    g.pop();
    for (const [x, z, a] of [[-0.052, 0.026, 0.5], [-0.034, 0.048, 1.9]]) {
      g.push(x, 0.018, z, 1.35, a, 0);
      g.set(srgb(0x8c8f92), L.STEEL, 1, 0.95).push(0, -0.004, 0).cyl(0.0085, 0.0085, 0.0065, 6, {}).pop().cyl(0.0042, 0.0040, 0.034, 8, {});
      g.pop();
    }
    return g;
  },
  bateria: () => {
    const g = new Geo();
    // Bateria de aeronave: caixa de aço, tampa com respiros, alça e conector
    g.set(srgb(0x30363a), L.PAINT, 1.1, 0.4).push(0, -0.008, 0).box(0.152, 0.086, 0.092, { bevel: 0.005, us: 4 }).pop();
    g.set(srgb(0x3d4448), L.PAINT, 1.1, 0.4).push(0, 0.041, 0).box(0.156, 0.014, 0.096, { bevel: 0.004, us: 4 }).pop();
    for (const s of [-1, 1]) {
      g.set(srgb(0x9aa0a4), L.STEEL, 0.9, 0.95).push(s * 0.0775, 0.024, 0).box(0.005, 0.030, 0.022, { bevel: 0.002 }).pop();
      g.tube([[s * 0.082, 0.030, -0.016], [s * 0.092, 0.012, -0.016], [s * 0.092, 0.012, 0.016], [s * 0.082, 0.030, 0.016]], 0.0024, 6, { us: 0.2, vs: 4 });
      g.set(s > 0 ? srgb(0xb12a20) : srgb(0x1c1e20), L.PLASTIC, 0.9).push(s * 0.045, 0.047, -0.018).cyl(0.0135, 0.0120, 0.010, 12).pop();
      g.set(srgb(0xb9bfc4), L.STEEL, 0.7, 1).push(s * 0.045, 0.057, -0.018).cyl(0.0055, 0.005, 0.012, 8).pop();
    }
    for (let i = 0; i < 6; i++) g.set(srgb(0x15181a), L.PLASTIC, 1).push(-0.05 + i * 0.02, 0.0482, 0.024).cyl(0.0062, 0.0062, 0.003, 9).pop();
    // Etiqueta amarela com faixas de aviso
    g.set(srgb(0xd9a51e), L.PAPER, 1).push(-0.012, -0.010, 0.0466).box(0.096, 0.046, 0.0012, { bevel: 0.0004 }).pop();
    for (let i = 0; i < 3; i++) g.set(C.preto, L.PAPER, 1).push(-0.012, 0.002 - i * 0.010, 0.0475).box(0.078 - i * 0.018, 0.0042, 0.0008, { bevel: 0.0002 }).pop();
    g.set(C.vermelho, L.PAPER, 1).push(0.054, -0.010, 0.0466).box(0.022, 0.046, 0.0012, { bevel: 0.0004 }).pop();
    // Cabos cortados
    for (const [x, c] of [[0.045, 0xb12a20], [-0.045, 0x1c1e20]]) g.set(srgb(c), L.PLASTIC, 0.8).tube([[x, 0.062, -0.018], [x + 0.006, 0.078, -0.03], [x * 1.3, 0.070, -0.055], [x * 1.45, 0.045, -0.066]], 0.0042, 7, { us: 0.3, vs: 6 }).set(C.cobre, L.STEEL, 0.8, 1).tube([[x * 1.45, 0.045, -0.066], [x * 1.48, 0.036, -0.068]], 0.0026, 6, { cap1: true });
    return g;
  },
  circuito: () => {
    const g = new Geo(), R = sorte(14);
    g.set(srgb(0x14583a), L.PLASTIC, 0.6).box(0.158, 0.0036, 0.104, { bevel: 0.0008, us: 5 });
    // Trilhas de cobre
    for (let i = 0; i < 15; i++) {
      const x = -0.068 + i * 0.0095, l = 0.018 + R() * 0.06, z = (R() - 0.5) * 0.03;
      g.set(srgb(0x2f9a62), L.PLASTIC, 0.4, 0.2).push(x, 0.0021, z).box(0.0014, 0.0006, l, { bevel: 0.0001 }).pop();
    }
    for (const [x, z, w, d, p] of [[-0.034, -0.014, 0.034, 0.030, 1], [0.028, 0.018, 0.026, 0.020, 1], [0.030, -0.026, 0.040, 0.013, 0]]) {
      g.set(srgb(0x1b1d20), L.PLASTIC, 0.8).push(x, 0.0052, z).box(w, 0.0062, d, { bevel: 0.0008 }).pop();
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) g.set(srgb(0xc9ced2), L.STEEL, 0.7, 1).push(p ? x - w / 2 + (w * (i + 0.5)) / 8 : x - w / 2 + (w * (i + 0.5)) / 8, 0.0032, z + s * (d / 2 + 0.0016)).box(0.0016, 0.0022, 0.0036, { bevel: 0.0003 }).pop();
    }
    for (const [x, z, c, h] of [[-0.062, 0.030, 0x2a4a8a, 0.016], [-0.044, 0.034, 0x2a4a8a, 0.013], [-0.064, 0.008, 0x23262a, 0.018], [0.062, 0.004, 0xb4b9bd, 0.012]]) g.set(srgb(c), L.PLASTIC, 0.8).push(x, 0.0018, z).cyl(0.0062, 0.0062, h, 11).pop().set(srgb(0xd5dadd), L.STEEL, 0.7, 1).push(x, 0.0018 + h, z).lathe([[0.0055, 0.0002], [0.0001, 0.0002]], 11).pop();
    for (let i = 0; i < 6; i++) g.set(srgb([0xc9a46a, 0x7fa0c0][i % 2]), L.PLASTIC, 0.7).push(-0.008 + (i % 3) * 0.012, 0.0042, 0.034 - ((i / 3) | 0) * 0.012, 0, 0, 1.5708).push(0, -0.004, 0).cyl(0.0019, 0.0019, 0.008, 7).pop().pop();
    // Conector dourado e furos de fixação
    for (let i = 0; i < 12; i++) g.set(srgb(0xd8ae4a), L.STEEL, 0.6, 1).push(-0.036 + i * 0.0065, 0.0022, -0.0485).box(0.0038, 0.0008, 0.010, { bevel: 0.0001 }).pop();
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.set(srgb(0xd8ae4a), L.STEEL, 0.7, 1).push(x * 0.073, 0.002, z * 0.046).lathe([[0.0042, 0.0003], [0.0020, 0.0003]], 9).pop();
    return g;
  },
  bandagem: () => {
    const g = new Geo(), P = [];
    // Rolo de gaze: a tira enrola em espiral e a ponta fica solta
    for (let i = 0; i <= 96; i++) {
      const t = i / 96, a = t * 6.28319 * 6, r = 0.0075 + t * 0.0225;
      P.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
    }
    for (let i = 1; i <= 8; i++) P.push([0.030 + 0.004 * Math.sin(i * 0.5), -i * 0.0085 + 0.0006 * i * i, 0]);
    g.push(0, 0.004, 0);
    for (const q of [1, -1]) g.set(srgb(0xe6ddca), L.CLOTH, 1).sheet(2, P.length - 1, (u, v) => {
      const p = P[Math.round(v * (P.length - 1))], l = Math.hypot(p[0], p[1]) || 1, e = q > 0 ? 0.0011 : -0.0011;
      return [p[0] + (p[0] / l) * e, p[1] + (p[1] / l) * e, (u - 0.5) * 0.062 * q];
    }, { two: true, rect: [0, 0, 1.4, 14] });
    for (const q of [1, -1]) g.push(0, 0, q * 0.0308, q > 0 ? 1.5708 : -1.5708, 0, 0).set(srgb(0xcfc4ac), L.CLOTH, 1).lathe(linha(19, (t) => [0.0302 - t * 0.0300, t * 18 % 2 < 1 ? 0.0004 : -0.0006, t * 18 % 2 < 1 ? 1 : 0.6]), 20, { us: 5, vs: 9 }).pop();
    g.set(C.vermelho, L.CLOTH, 1);
    for (const [w, h] of [[0.020, 0.0065], [0.0065, 0.020]]) g.push(-0.0098, 0.0302, 0, 0, 0, 0.32).box(h, 0.0014, w, { bevel: 0.0004, us: 9 }).pop();
    // Presilha de metal
    g.set(srgb(0xc9ced2), L.STEEL, 0.7, 1).push(0.0312, 0.006, 0, 0, 0, 0.1).box(0.0016, 0.010, 0.018, { bevel: 0.0005 }).pop();
    return g.pop();
  },
  barra: () => {
    const g = new Geo();
    // Embalagem com as pontas prensadas
    const S = (z) => {
      const e = Math.min(1, (0.075 - Math.abs(z)) / 0.016), k = Math.pow(Math.max(0.06, e), 0.7);
      return { x: 0.0225 + (1 - k) * 0.0035, y: 0.0102 * k };
    };
    g.set(srgb(0xa85f1e), L.PAINT, 0.55, 0.45).sheet(16, 22, (u, v) => {
      const z = (v - 0.5) * 0.15, s = S(z), a = u * 6.28319, c = Math.cos(a), d = Math.sin(a), p = 4;
      const r = Math.pow(Math.abs(c) ** p + Math.abs(d) ** p, -1 / p);
      return [c * r * s.x, d * r * s.y + 0.0006 * Math.sin(z * 260 + a * 2) * (1 - Math.abs(z) / 0.09), z];
    }, { two: true, rect: [0, 0, 0.35, 0.7], tint: (u, v) => (Math.abs(v - 0.5) > 0.44 ? (Math.floor(v * 180) % 2 ? 1.5 : 0.8) : 1) });
    g.set(srgb(0xe9dcc0), L.PAPER, 1).push(0, 0.0104, 0).box(0.030, 0.0008, 0.072, { bevel: 0.0002 }).pop();
    g.set(srgb(0x5c2f14), L.PAPER, 1).push(0, 0.0109, 0.012).box(0.022, 0.0005, 0.030, { bevel: 0.0001 }).pop();
    return g.set(srgb(0x3c7a3a), L.PAPER, 1).push(0, 0.0109, -0.018).box(0.022, 0.0005, 0.010, { bevel: 0.0001 }).pop();
  },
  diario: () => {
    const g = new Geo(), W = 0.136, D = 0.19;
    for (const s of [-1, 1]) g.set(T.couro, L.LEATHER, 1).push(0, s * 0.0148, 0, 0, s > 0 ? 0.012 : 0, 0).box(W, 0.0046, D, { bevel: 0.0018, us: 16 }).pop();
    // Lombada arredondada com nervuras
    g.set(T.couroE, L.LEATHER, 1).sheet(6, 8, (u, v) => [-W / 2 - Math.sin(u * Math.PI) * 0.0085, (u - 0.5) * 0.0342, (v - 0.5) * D], { two: true, rect: [0, 0, 0.8, 3] });
    for (const z of [-0.06, -0.02, 0.02, 0.06]) g.set(T.couroE, L.LEATHER, 1).tube(linha(7, (u) => [-W / 2 - Math.sin(u * Math.PI) * 0.0095, (u - 0.5) * 0.034, z]), 0.0024, 5, { us: 0.3, vs: 14 });
    // Miolo de folhas irregulares
    g.set(srgb(0xd9c9a2), L.PAPER, 1).push(0.001, 0, 0).box(W - 0.010, 0.0245, D - 0.010, { bevel: 0.0006, us: 6 }).pop();
    for (let i = 0; i < 7; i++) g.set(srgb(i % 2 ? 0xc9b88e : 0xe3d6b4), L.PAPER, 1).push(0.0026 + (i % 3) * 0.0008, -0.0102 + i * 0.0034, (i % 2) * 0.0012).box(W - 0.0100, 0.0006, D - 0.0088, { bevel: 0.0001 }).pop();
    // Tira que fecha o caderno e marcador
    const P = linha(17, (t) => {
      const a = t * 6.28319;
      return [0.030, Math.sin(a) * 0.0188 * (Math.abs(Math.sin(a)) > 0.2 ? 1 : 0.9), Math.cos(a) * (D / 2 + 0.002)];
    });
    g.set(T.couroE, L.LEATHER, 1);
    const Q = [[0.030, 0.0186, 0.092], [0.030, 0.0188, 0.03], [0.030, 0.0188, -0.03], [0.030, 0.0186, -0.092], [0.030, 0.010, -0.0975], [0.030, -0.010, -0.0975], [0.030, -0.0186, -0.092], [0.030, -0.0188, 0.0], [0.030, -0.0186, 0.092], [0.030, -0.010, 0.0975], [0.030, 0.010, 0.0975], [0.030, 0.0186, 0.092]];
    tira(g, Q, Q.map((p) => [0, Math.abs(p[1]) > 0.0185 ? Math.sign(p[1]) : p[1] * 20, Math.abs(p[2]) > 0.095 ? Math.sign(p[2]) : 0]), 0.0095, 0.0016, { vs: 14, us: 0.25 });
    no(g, 0.030, 0.020, 0.010, 0.0052, { col: T.couroE, layer: L.LEATHER, a: 0.4, l: 0.03 });
    return P.length ? g : null;
  },
  mochilaG: () => {
    const g = new Geo();
    // Dois bolsos de couro com aba, costura e fivela
    for (const s of [-1, 1]) {
      g.push(s * 0.092, 0, 0);
      g.set(T.couro, L.LEATHER, 1).ball(0.060, 0.088, 0.044, 18, 12, (d) => {
        const p = 3.4, k = Math.pow(Math.abs(d[0]) ** p + Math.abs(d[1]) ** p + Math.abs(d[2]) ** p, -1 / p);
        return k * (1 + 0.03 * n3(d, 2, s) - 0.05 * Math.max(0, d[1]));
      }, { us: 7, vs: 4, tint: (p) => 0.86 + 0.16 * n3(p, 18) });
      // Aba que nasce atrás, passa por cima e desce pela frente, colada no corpo do bolso
      const f = (u, v) => {
        const x = (u - 0.5) * 2, a = -0.95 + v * (2.62 - 0.30 * Math.abs(x) ** 3), d = [x * 0.80, Math.cos(a), Math.sin(a)], m = Math.hypot(...d), e = d.map((q) => q / m), p = 3.4, k = Math.pow(Math.abs(e[0]) ** p + Math.abs(e[1]) ** p + Math.abs(e[2]) ** p, -1 / p) * (1 - 0.05 * Math.max(0, e[1]));
        return [e[0] * k * 0.0635, e[1] * k * 0.0915, e[2] * k * 0.0475];
      };
      g.set(T.couroE, L.LEATHER, 1).sheet(10, 14, f, { two: true, normal: (p) => [p[0] * 200, p[1] * 90, p[2] * 330].map((q, _, A) => q / Math.hypot(...A)), rect: [0, 0, 1.9, 2.6], tint: (u, v) => (v > 0.95 || Math.abs(u - 0.5) > 0.46 ? 0.7 : 1.15) });
      // Costura clara
      g.set(srgb(0xd7c08e), L.ROPE, 1);
      for (let i = 0; i < 9; i++) {
        const p = f(0.12 + i * 0.095, 0.925);
        g.push(p[0], p[1], p[2] + 0.0010).box(0.0068, 0.0013, 0.0012, { bevel: 0.0003 }).pop();
      }
      // Correia e fivela de latão
      const P = [[0, 0.050, 0.0505], [0, 0.020, 0.0520], [0, -0.012, 0.0490], [0, -0.034, 0.0470]];
      g.set(srgb(0x8a5a34), L.LEATHER, 1);
      tira(g, P, P.map(() => [0, 0, 1]), 0.013, 0.0022, { vs: 14, us: 0.3 });
      g.set(srgb(0xc79a48), L.STEEL, 0.7, 1).tube([[-0.0105, 0.004, 0.0535], [0.0105, 0.004, 0.0535], [0.0105, -0.012, 0.0525], [-0.0105, -0.012, 0.0525], [-0.0105, 0.004, 0.0535]], 0.0015, 5).tube([[0, -0.012, 0.0535], [0, 0.005, 0.0548]], 0.0011, 5, { cap1: true });
      g.pop();
    }
    return g;
  },
  sinalizador: () => {
    const g = new Geo();
    g.set(srgb(0xb3231c), L.PAPER, 0.9).push(0, -0.10, 0).cyl(0.0158, 0.0158, 0.172, 16, { us: 1, vs: 5 }).pop();
    // Cabo de madeira, rótulo, tampa com lixa e lacre
    g.set(T.freixo, L.GRAIN, 1).push(0, -0.150, 0).cyl(0.0118, 0.0130, 0.052, 14, { us: 1, vs: 3 }).pop();
    g.set(srgb(0xe9dfc6), L.PAPER, 1).lathe([[0.0161, 0.012], [0.0161, -0.046]].reverse(), 16, { us: 1, vs: 6 });
    for (let i = 0; i < 4; i++) g.set(C.preto, L.PAPER, 1).push(0, 0.002 - i * 0.011, 0).lathe([[0.0163, 0.0022], [0.0163, -0.0022]].reverse(), 16, { arc: 2.3 - i * 0.3, a0: 0.3 }).pop();
    g.set(C.preto, L.PLASTIC, 1).push(0, 0.066, 0).cyl(0.0178, 0.0174, 0.038, 16).pop();
    for (let i = 0; i < 16; i++) g.set(C.preto, L.PLASTIC, 1).push(Math.cos(i * 0.3927) * 0.0178, 0.080, Math.sin(i * 0.3927) * 0.0178, 0, -i * 0.3927, 0).box(0.0016, 0.022, 0.0028, { bevel: 0.0005 }).pop();
    g.set(srgb(0x6b4a34), L.CONCRETE, 1).push(0, 0.1042, 0).lathe([[0.0140, 0.0004], [0.0001, 0.0004]], 14).pop();
    return g.set(srgb(0xd9c26a), L.PAPER, 1).push(0, 0.064, 0).lathe([[0.0181, 0.004], [0.0181, -0.004]].reverse(), 16).pop();
  },
  tocha: () => {
    const g = new Geo();
    cabo(g, [[0, -0.20, 0, 0.0125, 0.0125], [0.004, -0.05, 0.003, 0.0165, 0.0160], [-0.003, 0.12, -0.002, 0.0170, 0.0172], [0, 0.30, 0, 0.0190, 0.0190], [0, 0.42, 0, 0.0165, 0.0165]], { col: C.casca, layer: L.BARK, us: 0.6, vs: 3, seed: 71, n: 13, seg: 9, tosco: 0.05, topo: [C.cerne, L.RINGS, 1] });
    // Estopa enrolada e encharcada de resina
    voltas(g, { y0: 0.300, y1: 0.452, n: 10, rx: (y) => 0.0245 + 0.0125 * Math.sin(Math.min(1, Math.max(0, (y - 0.295) / 0.16)) * 2.7), w: 0.0225, t: 0.0046, inc: 0.4, solta: 0.5, monte: 1.2, torto: 0.004, col: srgb(0x5b4630), layer: L.CLOTH, us: 0.5, vs: 9, seed: 73, seg: 12 });
    voltas(g, { y0: 0.448, y1: 0.306, n: 7, rx: (y) => 0.0290 + 0.0125 * Math.sin(Math.min(1, Math.max(0, (y - 0.295) / 0.16)) * 2.7), w: 0.0150, t: 0.0034, solta: 0.9, monte: 1.4, torto: 0.006, col: srgb(0x3f2f20), layer: L.CLOTH, us: 0.4, vs: 9, seed: 75, seg: 12 });
    betume(g, 0.451, 0.0290, 0.0290, 0.0150, { col: srgb(0x2a1a0e), rough: 0.6, seed: 9 });
    for (const [a, h] of [[0.6, 0.05], [2.4, 0.07], [4.2, 0.042], [5.4, 0.06]]) g.set(srgb(0x33200f), L.PLASTIC, 0.5).tube([[Math.cos(a) * 0.034, 0.415, Math.sin(a) * 0.034], [Math.cos(a) * 0.0385, 0.415 - h * 0.6, Math.sin(a) * 0.0385], [Math.cos(a) * 0.0375, 0.415 - h, Math.sin(a) * 0.0375]], [0.0034, 0.0028, 0.0042], 6, { cap1: true });
    voltas(g, { y0: 0.292, y1: 0.312, n: 4, rx: 0.0228, w: 0.0058, t: 0.0018, seed: 77 });
    cruz(g, { y: 0.375, h: 0.060, rx: 0.0395, rz: 0.0395, n: 1, w: 0.0052, t: 0.0018, p: 2, seed: 7 });
    punho(g, -0.07, 0.05, 0.0172, 0.0168, { seed: 79 });
    return g;
  },
  martelete: null,
};
delete RECURSOS.martelete;
export { linha, spline };
