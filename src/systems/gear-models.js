// Modelos da atualização 3.2.26: fogo, obra, eletricidade e veículos. Origem na empunhadura, +y = cabeça, +z = frente.
import { LAYER as L } from '../render/layers.js';
import { Geo, srgb } from '../utils/geo.js';
import { sorte, cabo, lascada, betume, voltas, no, punho, forja, TINTA } from './craft-geo.js';
import { gnoise3 } from '../utils/noise.js';

const C = {
  galho: srgb(0x8a6a48), galhoE: srgb(0x5d4430), cinza: srgb(0x2a211b), palha: srgb(0xb79a5e), fibra: srgb(0x9c8a4f), silex: srgb(0x5b5750), silexE: srgb(0x35332f), aco: srgb(0x8e959b), acoE: srgb(0x55595e), corda: srgb(0xb49862),
  barro: srgb(0x8a5a3c), barroE: srgb(0x5f3d2a), areia: srgb(0xd8c391), adobe: srgb(0xb88f64), tijolo: srgb(0xa8502f), tijoloE: srgb(0x7f3a24), folha: srgb(0x5c7a35), vidro: srgb(0xb9d8d0), vidroE: srgb(0x5f9a86),
  laranja: srgb(0xd8571f), prata: srgb(0xc9ced2), preto: srgb(0x1b1b1d), vermelho: srgb(0xb3231c),
};
export const M = {};
// Graveto liso da broca de mão, com a ponta queimada na base
M.graveto = () => {
  const g = new Geo();
  g.set(C.galho, L.GRAIN, 0.9).tube([[0, 0.012, 0], [0.002, 0.16, 0.001], [-0.001, 0.33, 0.001], [0, 0.5, 0]], [0.0068, 0.0078, 0.0072, 0.0062], 7, { cap0: true, cap1: true, vs: 4 });
  g.set(C.cinza, L.GRAIN, 1).tube([[0, 0, 0], [0, 0.028, 0]], [0.0055, 0.0077], 7, { cap0: true });
  return g;
};
// Tabuinha com o entalhe e o ninho de fibra seca que recebe a brasa
M.iscaF = () => {
  const g = new Geo(), r = sorte(41);
  g.set(C.galhoE, L.GRAIN, 1).push(0, 0.008, 0.015).box(0.24, 0.016, 0.055, { bevel: 0.005, us: 3 }).pop();
  g.set(C.cinza, L.GRAIN, 1).push(0, 0.0165, 0).cyl(0.011, 0.009, 0.0012, 9).pop();
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, R = 0.018 + r() * 0.052, y = 0.004 + r() * 0.03 * (1 - R / 0.09), b = a + 1.2 + r() * 1.4, l = 0.03 + r() * 0.05, cx = Math.cos(a) * R, cz = -0.045 + Math.sin(a) * R;
    g.set(r() < 0.5 ? C.palha : C.fibra, L.ROPE, 1.1).tube([[cx - Math.cos(b) * l, y, cz - Math.sin(b) * l], [cx, y + 0.008 + r() * 0.012, cz], [cx + Math.cos(b) * l, y * 0.7, cz + Math.sin(b) * l]], 0.0011, 3);
  }
  return g;
};
M.silexF = () => {
  const g = new Geo();
  g.set(C.silex, L.FLINT, 0.55).push(0, 0.012, 0.012, 0.3, 0.4, 0).rock(0.026, 0.034, 0.016, 23, 12, { cuts: 9 }).pop();
  g.set(C.silexE, L.FLINT, 0.4).push(0, 0.034, 0.014, 0.2, 0.9, 0.4).rock(0.016, 0.016, 0.010, 51, 9, { cuts: 9 }).pop();
  return g;
};
// Eslabão: o aço curvo que raspa a pedra
M.eslabao = () => {
  const g = new Geo(), n = 16, P = Array.from({ length: n }, (_, i) => {
    const a = -0.6 + (i / (n - 1)) * (Math.PI + 1.2);
    return [Math.cos(a) * 0.026, Math.sin(a) * 0.036, 0.018];
  });
  g.set(C.aco, L.STEEL, 0.5, 0.9).tube(P, 0.0035, 6, { cap0: true, cap1: true });
  g.push(0, 0.040, 0.018).box(0.05, 0.009, 0.005, { bevel: 0.002 }).pop();
  return g;
};
// Pederneira: a pedra e o aço presos no mesmo cordão
M.pederneira = () => {
  const g = new Geo();
  g.add(M.silexF());
  g.push(0.05, -0.02, 0, 0, 0, -0.5).add(M.eslabao()).pop();
  g.set(C.corda, L.ROPE, 1).tube([[0.004, -0.004, 0.014], [0.012, -0.045, 0.012], [0.036, -0.062, 0.016], [0.052, -0.050, 0.018]], 0.0024, 5, { cap0: true, cap1: true, vs: 30 });
  return g;
};
// Lupa: lente de vidro derretido num aro de galho verde, amarrada a um cabo
M.lupa = () => {
  const g = new Geo();
  g.set(C.vidro, L.CRYSTAL, 0.06).push(0, 0.050, 0, Math.PI / 2, 0, 0).ball(0.040, 0.0065, 0.040, 22, 8, () => 1, { us: 0.4, vs: 0.2 }).pop();
  g.set(C.galhoE, L.GRAIN, 0.8).tube(Array.from({ length: 21 }, (_, i) => [Math.sin((i / 20) * 2 * Math.PI) * 0.0425, 0.050 - Math.cos((i / 20) * 2 * Math.PI) * 0.0425, 0]), 0.0048, 7, { us: 1, vs: 8 });
  g.tube([[0, 0.006, 0], [0.002, -0.04, 0.001], [-0.001, -0.095, 0]], (t) => 0.0068 + 0.0014 * t, 8, { us: 1, vs: 4, cap0: true, cap1: true });
  g.set(C.corda, L.ROPE, 1);
  for (let i = 0; i < 4; i++) g.push(0, 0.006 - i * 0.0052, 0).tube(Array.from({ length: 11 }, (_, k) => [Math.cos((k / 10) * 2 * Math.PI) * 0.0092, k * 0.0004, Math.sin((k / 10) * 2 * Math.PI) * 0.0092]), 0.0026, 5, { vs: 20 }).pop();
  return g;
};
M.isqueiro = () => {
  const g = new Geo();
  g.set(C.laranja, L.PLASTIC, 0.35).push(0, -0.006, 0).box(0.024, 0.062, 0.0115, { bevel: 0.0045 }).pop();
  g.set(C.prata, L.STEEL, 0.35, 1).push(0, 0.0335, 0).box(0.0225, 0.017, 0.0108, { bevel: 0.002 }).pop();
  for (const x of [-0.006, 0, 0.006]) g.set(C.preto, L.STEEL, 0.9, 0.4).push(x, 0.036, 0.0052, Math.PI / 2, 0, 0).cyl(0.0013, 0.0013, 0.0008, 7).pop();
  g.set(C.acoE, L.STEEL, 0.6, 0.9).push(-0.0035, 0.044, 0.004, Math.PI / 2, 0, 0).push(0, -0.004, 0).cyl(0.0046, 0.0046, 0.008, 14).pop().pop();
  g.set(C.vermelho, L.PLASTIC, 0.5).push(0.0082, 0.0425, 0).box(0.0065, 0.005, 0.009, { bevel: 0.0015 }).pop();
  return g;
};
// ---- Obra: barro, blocos e pás ----
// Bola de barro amassada, com as marcas dos dedos
M.barro = () => {
  const g = new Geo(), dedo = [[0.5, 0.62, 0.6], [0.05, 0.72, 0.69], [-0.42, 0.66, 0.62], [0.2, 0.55, -0.8]];
  g.set(C.barro, L.ARGILA, 0.62).push(0, 0.052, 0).ball(0.088, 0.060, 0.074, 18, 13, (d) => 1 + 0.10 * gnoise3(d[0] * 2.1, d[1] * 2.1 + 5, d[2] * 2.1) + 0.03 * gnoise3(d[0] * 6, d[1] * 6, d[2] * 6 + 3) - dedo.reduce((s, q) => s + 0.17 * Math.exp(-((d[0] - q[0]) ** 2 + (d[1] - q[1]) ** 2 + (d[2] - q[2]) ** 2) * 26), 0), { us: 1.2, vs: 0.7, ao: (p) => 0.66 + 0.34 * Math.min(1, (p[1] + 0.05) * 14) }).pop();
  g.set(C.barroE, L.ARGILA, 0.55).push(0.082, 0.020, 0.040).ball(0.034, 0.022, 0.029, 10, 8, (d) => 1 + 0.16 * gnoise3(d[0] * 3, d[1] * 3, d[2] * 3 + 8), { us: 1, vs: 1 }).pop();
  return g;
};
// Montinho de areia em cima de uma folha larga
M.areia = () => {
  const g = new Geo();
  g.set(C.folha, L.LEAF, 0.8, 0).sheet(7, 11, (u, v) => {
    const w = 0.082 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)) ** 0.7, x = (u - 0.5) * 2, z = (v - 0.5) * 0.30;
    return [x * w, 0.006 + 0.034 * x * x + 0.05 * (z / 0.15) ** 4 * 0.6, z];
  }, { two: true });
  g.set(C.areia, L.ROCK, 1).push(0, 0.012, 0).ball(0.066, 0.052, 0.088, 18, 10, (d) => (d[1] < 0 ? 0.12 : 1) * (1 - 0.18 * Math.max(0, d[1]) ** 3) + 0.035 * gnoise3(d[0] * 5, d[1] * 5, d[2] * 5), { us: 4, vs: 3 }).pop();
  return g;
};
M.adobe = () => {
  const g = new Geo(), r = sorte(77);
  g.set(C.adobe, L.ARGILA, 1).push(0, 0.050, 0).box(0.25, 0.095, 0.125, { bevel: 0.010, us: 1.6 }).pop();
  // Palha misturada na massa: pontas saindo pelas faces
  for (let i = 0; i < 30; i++) {
    const topo = i % 3 === 0, x = (r() - 0.5) * 0.22, a = r() * 6.28, l = 0.010 + r() * 0.016;
    const c = topo ? [x, 0.0982, (r() - 0.5) * 0.10] : [x, 0.012 + r() * 0.076, (i % 2 ? 1 : -1) * 0.0632], d = topo ? [Math.cos(a) * l, 0.0004, Math.sin(a) * l] : [Math.cos(a) * l, Math.sin(a) * l * 0.7, 0];
    g.set(C.palha, L.ROPE, 1).tube([[c[0] - d[0], c[1] - d[1], c[2]], [c[0] + d[0], c[1] + d[1], c[2]]], 0.0011, 4);
  }
  return g;
};
M.tijolo = () => {
  const g = new Geo();
  for (const [x, y, z, a, c] of [[0, 0.030, 0, 0.05, C.tijolo], [0.012, 0.088, 0.006, -0.32, C.tijoloE]]) g.set(c, L.ARGILA, 0.95).push(x, y, z, 0, a, 0).box(0.215, 0.057, 0.102, { bevel: 0.0055, us: 2.2, ou: y * 9 }).pop();
  return g;
};
// Placa com a borda esverdeada, como todo vidro grosso
M.vidro = () => {
  const g = new Geo();
  for (const [i, a] of [[0, 0], [1, 0.16]]) {
    g.push(0, 0.012 + i * 0.012, 0, 0, a, 0);
    g.set(C.vidro, L.SMOOTH, 0.10, 0.25).box(0.24, 0.006, 0.19, { bevel: 0.001 });
    g.set(C.vidroE, L.CRYSTAL, 0.2, 0, 0.12);
    for (const s of [1, -1]) g.push(0, 0, s * 0.0955).box(0.242, 0.0062, 0.002, { bevel: 0 }).pop(), g.push(s * 0.1205, 0, 0).box(0.002, 0.0062, 0.19, { bevel: 0 }).pop();
    g.pop();
  }
  return g;
};
// Pá de pedra: lasca larga de sílex presa numa forquilha, com cabo comprido
M.pa = () => {
  const g = new Geo(), T = TINTA;
  cabo(g, [[0, -0.36, 0, 0.0178, 0.0185], [0, -0.32, 0, 0.0150, 0.0158], [0.004, -0.02, 0.002, 0.0150, 0.0160], [-0.003, 0.30, -0.002, 0.0158, 0.0168], [0, 0.55, 0, 0.0168, 0.0175], [0, 0.64, 0, 0.0150, 0.0120]], { seed: 45, n: 17, tosco: 0.034 });
  const Q = new Geo();
  lascada(Q, { seed: 52, n: 23, th: 0.0125, cova: 0.55, serra: 0.0026, col: T.silex, out: [[0.565, -0.030, 1], [0.600, -0.062], [0.680, -0.082], [0.770, -0.080], [0.845, -0.056], [0.880, -0.012], [0.878, 0.022], [0.840, 0.060], [0.765, 0.081], [0.675, 0.083], [0.602, 0.061], [0.565, 0.030, 1]], eixo: [[0.590, 0, 1], [0.700, 0, 1], [0.810, 0, 0.7]] });
  g.push(0, 0, 0.004, 0, Math.PI / 2, 0).add(Q).pop();
  betume(g, 0.602, 0.030, 0.022, 0.030, { seed: 12 });
  voltas(g, { y0: 0.545, y1: 0.592, n: 7, rx: 0.0205, rz: 0.0205, w: 0.0076, t: 0.0021, seed: 47 });
  // Amarração cruzada na lâmina
  for (const s of [1, -1]) g.set(T.tendao, L.ROPE, 1).tube([[-0.020 * s, 0.560, 0.017], [0.030 * s, 0.612, 0.018], [0.034 * s, 0.618, -0.012], [-0.020 * s, 0.566, -0.019]], 0.0034, 5, { vs: 30 });
  no(g, 0.021, 0.552, 0.010, 0.0074, { a: 1.0, l: 0.05 });
  punho(g, -0.055, 0.060, 0.0158, 0.0170, { seed: 26 });
  return g;
};
// Pá de ferro: folha forjada de bico redondo, soquete longo e punho em D
M.paF = () => {
  const g = new Geo(), T = TINTA, w = (v) => 0.104 * (v < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.40) ** 2))), y = (v) => 0.560 + v * 0.300;
  cabo(g, [[0, -0.30, 0, 0.0150, 0.0150], [0, -0.05, 0, 0.0152, 0.0160], [0, 0.30, 0, 0.0158, 0.0162], [0, 0.52, 0, 0.0152, 0.0152]], { seed: 61, n: 14, col: T.nogueira, tosco: 0.008 });
  // Folha: côncava, com a nervura do soquete entrando no meio e o fio polido na ponta
  for (const [v0, v1, cor, r] of [[0, 0.80, T.ferro, 0.62], [0.80, 1, T.aco, 0.34]]) g.set(cor, L.STEEL, r, 0.85).sheet(11, 9, (u, t) => {
    const v = v0 + (v1 - v0) * t, x = (u - 0.5) * 2, W = w(v), z = 0.020 - 0.020 * (1 - x * x) + 0.020 * v * v - 0.014 * Math.exp(-((x * W) ** 2) / 0.00030) * (1 - v) ** 1.4;
    return [x * W, y(v), z];
  }, { two: true });
  // Ombros dobrados para apoiar o pé
  for (const s of [1, -1]) g.set(T.ferro, L.STEEL, 0.6, 0.85).tube([[0.018 * s, 0.560, 0.004], [0.062 * s, 0.561, 0.010], [0.104 * s, 0.560, 0.020]], [0.0055, 0.0050, 0.0036], 7, { cap0: true, cap1: true, vs: 8 });
  g.set(T.ferro, L.STEEL, 0.62, 0.85).tube([[0, 0.400, 0], [0, 0.500, 0], [0, 0.565, 0.001], [0, 0.640, 0.004]], [0.0205, 0.0196, 0.0165, 0.0050], 12, { cap0: true, cap1: true, vs: 6 });
  for (const yy of [0.425, 0.485]) for (const s of [1, -1]) g.set(T.aco, L.STEEL, 0.5, 0.9).push(0, yy, 0.0195 * s, (s * Math.PI) / 2, 0, 0).ball(0.0052, 0.0028, 0.0052, 8, 5).pop();
  // Punho em D
  g.set(T.ferro, L.STEEL, 0.6, 0.85).tube([[-0.052, -0.392, 0], [-0.050, -0.350, 0], [-0.020, -0.312, 0], [0, -0.285, 0], [0.020, -0.312, 0], [0.050, -0.350, 0], [0.052, -0.392, 0]], 0.0062, 8, { cap0: true, cap1: true, vs: 8 });
  g.set(T.nogueira, L.GRAIN, 0.8).tube([[-0.056, -0.388, 0], [0, -0.389, 0], [0.056, -0.388, 0]], [0.0125, 0.0148, 0.0125], 10, { cap0: true, cap1: true, vs: 5 });
  forja(g, [[[-0.0155, 0.018, -0.0155], [0.0155, 0.018, -0.0155], [0.0155, 0.018, 0.0155], [-0.0155, 0.018, 0.0155]].map(([a, b, c]) => [a, b - 0.33, c]), [[-0.0160, 0, -0.0160], [0.0160, 0, -0.0160], [0.0160, 0, 0.0160], [-0.0160, 0, 0.0160]].map(([a, b, c]) => [a, b - 0.27, c])], [T.ferro, L.STEEL, 0.62, 0.85]);
  return g;
};
export const NOVOS = M;
