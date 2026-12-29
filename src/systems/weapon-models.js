// Armas e ferramentas. Origem na empunhadura, +y = cabeça, +z = fio.
// Referências de forma: machados de pedra com cabo fendido, pontas lanceoladas de sílex, enxadas de lasca do Mississippi,
// lanças de obsidiana das ilhas do Almirantado, ferramentas forjadas de ferreiro e o machado de emergência de avião.
import { Geo, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { gnoise3 } from '../utils/noise.js';
import { TINTA as T, lascada, cabo, voltas, cruz, no, betume, forja, quina, punho, tira } from './craft-geo.js';

const linha = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const ACO = [T.aco, L.STEEL, 0.8, 1], FERRO = [T.ferro, L.STEEL, 1.15, 0.9], FIO = [T.fio, L.STEEL, 0.5, 1];

// Olho da peça forjada: seção que engorda em volta do cabo
const olho = (secs, m) => secs.map(([x, h, b, y, z, dz]) => quina(x, h, b, y, z, dz, m));

export const ARMAS = {
  machado: () => {
    const g = new Geo(), Y = 0.372;
    cabo(g, [[0, -0.205, -0.012, 0.0165, 0.0225], [0, -0.17, -0.006, 0.0135, 0.0175], [0, -0.05, 0.004, 0.0125, 0.0165], [0, 0.12, 0.002, 0.0135, 0.0175], [0, 0.27, -0.003, 0.0165, 0.0205], [0, 0.335, 0, 0.0215, 0.0235]], { seed: 2, p1: false, tint: (t) => 0.82 + 0.25 * t });
    // Cabo fendido: duas talas abraçam a pedra
    for (const s of [1, -1]) cabo(g, [[s * 0.007, 0.29, 0, 0.0125, 0.021], [s * 0.017, 0.34, 0, 0.0095, 0.021], [s * 0.0235, Y, 0, 0.0085, 0.0205], [s * 0.0215, 0.415, 0, 0.0085, 0.0185], [s * 0.0165, 0.447, 0, 0.0075, 0.015]], { seed: 4 + s, n: 9, seg: 8, tint: () => 0.98 });
    lascada(g, { seed: 14, n: 17, th: 0.0215, cova: 0.8, serra: 0.0036, cortex: 0.05, clara: 0.2, lente: 1.5, col: srgb(0x958c7d),
      out: [[Y - 0.052, 0.118, 1], [Y - 0.034, 0.127], [Y - 0.002, 0.1335], [Y + 0.03, 0.128], [Y + 0.05, 0.112, 1], [Y + 0.038, 0.07], [Y + 0.03, 0.02], [Y + 0.026, -0.036], [Y + 0.017, -0.058, 1], [Y - 0.016, -0.06, 1], [Y - 0.028, -0.034], [Y - 0.034, 0.02], [Y - 0.042, 0.07]],
      eixo: [[Y, -0.04, 0.8], [Y, 0.0, 1], [Y - 0.001, 0.055, 0.86], [Y - 0.001, 0.088, 0.5]],
      cego: (y, z) => (z < 0.045 ? 0.010 * Math.min(1, (0.045 - z) / 0.03) : 0), ao: (y, z) => (Math.abs(z) < 0.034 ? 0.55 : 1) });
    betume(g, Y, 0.0262, 0.0285, 0.034, { seed: 3 });
    // Tiras de couro cru: três voltas embaixo, três em cima e o X por cima da pedra
    voltas(g, { y0: 0.306, y1: 0.338, n: 6, rx: (y) => 0.0195 + (y - 0.30) * 0.22, rz: 0.0232, w: 0.0072, t: 0.0021, seed: 5 });
    voltas(g, { y0: 0.404, y1: 0.432, n: 5, rx: (y) => 0.0305 - (y - 0.40) * 0.11, rz: (y) => 0.0205 - (y - 0.40) * 0.05, w: 0.0072, t: 0.0021, seed: 7 });
    cruz(g, { y: Y, h: 0.034, rx: 0.0335, rz: 0.031, n: 3, w: 0.0076, t: 0.0022, p: 3.4, seed: 2 });
    no(g, 0.0235, 0.322, 0.014, 0.0072, { a: 0.9, l: 0.052 });
    punho(g, -0.125, -0.01, 0.0133, 0.0174, { cz: () => 0, seed: 3 });
    return g;
  },
  // Machado de emergência de avião: haste de aço, punho de borracha isolante, lâmina de um lado e bico do outro
  machadoE: () => {
    const g = new Geo(), Y = 0.378, VERM = [srgb(0xb4231b), L.PAINT, 0.55, 0.12], BORR = srgb(0x1d1e20);
    g.set(...VERM).push(0, 0.185, 0.001).box(0.0135, 0.40, 0.029, { bevel: 0.0045, us: 3 }).pop();
    g.set(BORR, L.PLASTIC, 0.95).push(0, -0.088, 0.001).box(0.026, 0.186, 0.0375, { bevel: 0.0115, us: 4 }).pop();
    for (let i = 0; i < 10; i++) g.push(0, -0.166 + i * 0.0165, 0.001).box(0.0292, 0.0072, 0.0408, { bevel: 0.0034, us: 4 }).pop();
    g.push(0, -0.192, 0.004).box(0.029, 0.024, 0.050, { bevel: 0.010, us: 4 }).pop().push(0, 0.006, 0.001).box(0.031, 0.013, 0.047, { bevel: 0.005, us: 4 }).pop();
    // Alça de pulso no pomo
    g.set(srgb(0xd8b23a), L.CLOTH, 1).tube([[0, -0.196, 0.020], [0.012, -0.226, 0.030], [0.006, -0.262, 0.024], [-0.010, -0.258, 0.010], [-0.012, -0.224, 0.012], [0, -0.197, 0.017]], 0.0026, 5, { flat: 1.8 });
    const curva = (k) => (q) => -k * q * q;
    forja(g, olho([
      [0.0150, 0.0300, 0.004, Y, -0.030], [0.0172, 0.0315, 0.004, Y, -0.004], [0.0158, 0.0305, 0.003, Y, 0.020], [0.0088, 0.0340, 0.002, Y - 0.002, 0.044], [0.0056, 0.0465, 0.0015, Y - 0.006, 0.074, curva(0.005)], [0.0040, 0.0560, 0.001, Y - 0.009, 0.092, curva(0.009)], [0.0005, 0.0590, 0.0002, Y - 0.010, 0.105, curva(0.013)],
    ], 4), [VERM, VERM, VERM, VERM, ACO, FIO], { ao: (p) => (Math.abs(p[2]) < 0.02 ? 0.9 : 1) });
    forja(g, olho([
      [0.0142, 0.0230, 0.004, Y, -0.029], [0.0108, 0.0165, 0.003, Y - 0.001, -0.055], [0.0076, 0.0118, 0.002, Y - 0.006, -0.082], [0.0044, 0.0066, 0.0012, Y - 0.014, -0.108], [0.0007, 0.0010, 0.0002, Y - 0.025, -0.130],
    ], 1), [VERM, VERM, ACO, FIO]);
    g.set(...ACO);
    for (const y of [-0.013, 0.013]) g.push(-0.0192, Y + y, -0.004, 0, 0, -Math.PI / 2).cyl(0.0048, 0.0048, 0.0384, 10).pop();
    return g;
  },
  machadoF: () => {
    const g = new Geo(), Y = 0.402;
    // Cabo curvo de nogueira com pé de corça
    cabo(g, [[0, -0.232, -0.026, 0.0155, 0.0245], [0, -0.20, -0.010, 0.0138, 0.0195], [0, -0.10, 0.008, 0.0125, 0.0165], [0, 0.06, 0.010, 0.0130, 0.0175], [0, 0.22, 0.001, 0.0135, 0.0195], [0, 0.36, -0.002, 0.0125, 0.0215], [0, 0.442, 0, 0.0115, 0.0205]], { col: T.nogueira, seed: 5, seg: 10, n: 16, tosco: 0.006, tint: (t) => 0.85 + 0.3 * t });
    // Cunha que abre a madeira no olho
    g.set(T.freixo, L.GRAIN, 1).push(0, 0.4435, 0).box(0.0035, 0.005, 0.034, { bevel: 0.001 }).pop();
    const curva = (k) => (q) => -k * q * q;
    forja(g, olho([
      [0.0135, 0.0215, 0.004, Y, -0.0465], [0.0165, 0.0255, 0.004, Y, -0.036], [0.0195, 0.027, 0.004, Y, -0.016], [0.0195, 0.0275, 0.004, Y, 0.012], [0.0135, 0.0275, 0.003, Y - 0.001, 0.031], [0.0085, 0.031, 0.002, Y - 0.004, 0.054, curva(0.002)], [0.0055, 0.041, 0.0015, Y - 0.010, 0.082, curva(0.006)], [0.0042, 0.0505, 0.001, Y - 0.0145, 0.1, curva(0.009)], [0.0006, 0.0555, 0.0004, Y - 0.0165, 0.1215, curva(0.015)],
    ], 4), [FERRO, FERRO, FERRO, FERRO, FERRO, FERRO, ACO, FIO], { ao: (p) => (Math.abs(p[2]) < 0.02 ? 0.85 : 1), tint: (p) => 0.86 + Math.max(0, p[2]) * 1.4 });
    // Tira de couro que protege o cabo logo abaixo da cabeça
    voltas(g, { y0: 0.318, y1: 0.366, n: 8, rx: 0.0133, rz: 0.0215, w: 0.0075, t: 0.0019, col: T.couroE, seed: 4 });
    punho(g, -0.155, 0.0, 0.0131, 0.0176, { col: T.couroE, cz: (y) => 0.0095 - Math.max(0, -y - 0.08) * 0.12, seed: 9 });
    return g;
  },
  picareta: () => {
    const g = new Geo(), Y = 0.408, arco = (z) => Y - 0.052 * Math.pow(Math.abs(z) / 0.215, 1.9);
    cabo(g, [[0, -0.245, -0.008, 0.018, 0.0225], [0, -0.21, -0.003, 0.0145, 0.018], [0, -0.06, 0.004, 0.0135, 0.0172], [0, 0.14, 0.0, 0.0148, 0.0185], [0, 0.31, -0.002, 0.0175, 0.021], [0, 0.372, 0, 0.0235, 0.0245]], { seed: 7, p1: false, tint: (t) => 0.8 + 0.25 * t });
    for (const s of [1, -1]) cabo(g, [[s * 0.008, 0.325, 0, 0.0135, 0.0225], [s * 0.0205, 0.372, 0, 0.0098, 0.0225], [s * 0.0285, Y, 0, 0.0088, 0.022], [s * 0.0265, 0.452, 0, 0.0085, 0.0195], [s * 0.020, 0.482, 0, 0.0075, 0.0155]], { seed: 9 + s, n: 9, seg: 8 });
    // Barra de basalto com uma ponta em bico e outra em cinzel
    const o = [], e = [];
    for (const z of [-0.150, -0.095, -0.04, 0.02, 0.08, 0.14]) o.push([arco(z) + 0.031 * Math.pow(1 - Math.abs(z) / 0.235, 0.55), z]);
    for (const z of [0.14, 0.08, 0.02, -0.04, -0.095, -0.150]) o.push([arco(z) - 0.030 * Math.pow(1 - Math.abs(z) / 0.235, 0.6), z]);
    o.splice(6, 0, [arco(0.2) + 0.008, 0.2], [arco(0.216), 0.2165, 1], [arco(0.2) - 0.008, 0.2]);
    o.push([arco(0.205) - 0.014, -0.205, 1], [arco(0.205) + 0.010, -0.209, 1]);
    for (const z of [-0.185, -0.11, -0.03, 0.03, 0.11, 0.185]) e.push([arco(z), z, z < -0.15 ? 0.42 : z > 0.15 ? 0.36 : Math.abs(z) > 0.08 ? 0.82 : 1]);
    lascada(g, { seed: 23, n: 24, th: 0.026, cova: 0.5, clara: 0.3, serra: 0.002, col: T.silexE, out: o, eixo: e, lente: 1.35, cortex: 0.05, cego: (y, z) => 0.008 * Math.max(0, 1 - Math.abs(z) / 0.12), ao: (y, z) => (Math.abs(z) < 0.036 ? 0.55 : 1) });
    betume(g, Y, 0.031, 0.034, 0.035, { seed: 8 });
    voltas(g, { y0: 0.338, y1: 0.374, n: 6, rx: (y) => 0.0225 + (y - 0.335) * 0.2, rz: 0.0248, w: 0.0078, t: 0.0022, seed: 15 });
    voltas(g, { y0: 0.438, y1: 0.468, n: 5, rx: (y) => 0.0355 - (y - 0.435) * 0.13, rz: (y) => 0.0222 - (y - 0.435) * 0.05, w: 0.0078, t: 0.0022, seed: 17 });
    cruz(g, { y: Y, h: 0.040, rx: 0.0395, rz: 0.034, n: 3, w: 0.0082, t: 0.0024, p: 3.4, seed: 12 });
    no(g, 0.028, 0.352, -0.012, 0.0078, { a: 2.2, l: 0.056 });
    punho(g, -0.165, -0.035, 0.0143, 0.0181, { seed: 13 });
    return g;
  },
  picaretaF: () => {
    const g = new Geo(), Y = 0.43;
    cabo(g, [[0, -0.262, -0.006, 0.0165, 0.0215], [0, -0.225, 0, 0.0143, 0.0182], [0, -0.05, 0.003, 0.0135, 0.0175], [0, 0.16, 0.001, 0.014, 0.0185], [0, 0.34, 0, 0.0155, 0.0215], [0, 0.462, 0, 0.0185, 0.0255]], { col: T.nogueira, seed: 12, seg: 10, n: 15, tosco: 0.006, tint: (t) => 0.85 + 0.3 * t });
    g.set(T.ferro, L.STEEL, 1, 0.9).push(0, 0.4625, 0).box(0.004, 0.005, 0.03, { bevel: 0.001 }).pop();
    const y = (z) => Y - 0.074 * Math.pow(Math.abs(z) / 0.25, 1.8);
    // Bico de um lado, cinzel do outro
    forja(g, olho([
      [0.0205, 0.0025, 0.0008, y(-0.246), -0.246], [0.0185, 0.0055, 0.0015, y(-0.225), -0.225], [0.0125, 0.0115, 0.003, y(-0.17), -0.17], [0.0115, 0.0155, 0.0035, y(-0.1), -0.1], [0.0145, 0.0195, 0.004, y(-0.055), -0.055], [0.0255, 0.0235, 0.004, Y, -0.03], [0.0275, 0.0245, 0.004, Y, 0], [0.0255, 0.0235, 0.004, Y, 0.03], [0.0145, 0.0195, 0.004, y(0.055), 0.055], [0.0118, 0.0155, 0.004, y(0.1), 0.1], [0.0098, 0.0118, 0.003, y(0.17), 0.17], [0.0055, 0.0062, 0.002, y(0.225), 0.225], [0.0012, 0.0014, 0.0004, y(0.2505), 0.2505],
    ]), [ACO, ACO, FERRO, FERRO, FERRO, FERRO, FERRO, FERRO, FERRO, FERRO, ACO, FIO], { tint: (p) => 0.86 + Math.abs(p[2]) * 0.8 });
    voltas(g, { y0: 0.345, y1: 0.392, n: 7, rx: (q) => 0.0158 + (q - 0.34) * 0.02, rz: (q) => 0.022 + (q - 0.34) * 0.03, w: 0.0078, t: 0.002, col: T.couroE, seed: 14 });
    punho(g, -0.18, -0.03, 0.0143, 0.0183, { col: T.couroE, seed: 19 });
    return g;
  },
  enxada: () => {
    const g = new Geo();
    // Cabo de galho com cotovelo natural: a lâmina é amarrada no toco curto
    cabo(g, [[0, -0.31, -0.004, 0.0165, 0.0195], [0, -0.27, 0, 0.0142, 0.0162], [0, 0.0, 0.006, 0.0140, 0.0158], [0.003, 0.33, -0.004, 0.0150, 0.0170], [0, 0.60, 0.0, 0.0165, 0.0195], [0, 0.690, 0.006, 0.0185, 0.0235]], { seed: 21, n: 17, tosco: 0.035, p1: false, tint: (t) => 0.82 + 0.25 * t });
    cabo(g, [[0, 0.650, -0.008, 0.0165, 0.0175], [0, 0.705, 0.004, 0.0195, 0.0205], [0, 0.708, 0.045, 0.0178, 0.0145], [0, 0.690, 0.092, 0.0150, 0.0110], [0, 0.676, 0.118, 0.0115, 0.0085]], { seed: 22, n: 10, seg: 9, tosco: 0.04 });
    const Q = new Geo();
    // Lasca larga em forma de pá, no plano y-z, deitada depois sob o toco
    lascada(Q, { seed: 31, n: 21, th: 0.0115, cova: 0.6, serra: 0.0026, col: T.silex, out: [[-0.028, -0.052, 1], [-0.034, 0.0], [-0.047, 0.06], [-0.044, 0.104], [-0.022, 0.126], [0.002, 0.130], [0.025, 0.125], [0.046, 0.102], [0.047, 0.055], [0.034, 0.0], [0.027, -0.052, 1]], eixo: [[0, -0.03, 1], [0, 0.03, 1], [0, 0.085, 0.72]], cego: (y, z) => (z < 0 ? 0.0055 : 0), clara: 0.12, ao: (y, z) => (z < 0.045 ? 0.6 : 1) });
    g.push(0, 0.6785, 0.032, 0.36, 0, 0).push(0, 0, 0, 0, 0, Math.PI / 2).add(Q).pop().pop();
    betume(g, 0.690, 0.022, 0.034, 0.013, { z: 0.052, seed: 11 });
    // Amarração em volta do toco e da lâmina
    g.push(0, 0.694, 0.052, 1.571 + 0.30, 0, 0);
    voltas(g, { y0: -0.032, y1: 0.030, n: 9, rx: 0.0325, rz: 0.0200, cz: 0.001, p: 2.3, w: 0.0074, t: 0.0021, seed: 33 });
    g.pop();
    voltas(g, { y0: 0.640, y1: 0.678, n: 6, rx: 0.0188, rz: 0.0232, w: 0.0074, t: 0.002, seed: 35 });
    no(g, 0.020, 0.655, 0.010, 0.0074, { a: 1.2, l: 0.05 });
    punho(g, -0.06, 0.06, 0.0147, 0.0166, { cz: 0.006, seed: 23 });
    return g;
  },
  clava: () => {
    const g = new Geo(), Y = 0.455;
    // Porrete de raiz: a haste nasce fina e termina no bulbo nodoso da própria árvore
    cabo(g, [[0, -0.155, 0, 0.0215, 0.0225], [0, -0.125, 0, 0.0162, 0.0172], [0.004, 0.02, 0.003, 0.0165, 0.0172], [0, 0.18, 0, 0.0195, 0.0205], [-0.004, 0.30, 0.002, 0.0245, 0.0255], [0, 0.375, 0, 0.034, 0.035]], { col: T.escura, seed: 31, n: 14, seg: 10, p1: false, tosco: 0.03, tint: (t) => 1.25 - 0.2 * t });
    g.set(T.escura, L.GRAIN, 1.05).push(0, Y, 0).ball(0.058, 0.088, 0.060, 16, 13, (d) => 1 + 0.17 * gnoise3(d[0] * 1.9 + 4, d[1] * 2.3, d[2] * 1.9) + 0.07 * gnoise3(d[0] * 5, d[1] * 5 + 2, d[2] * 5), { us: 2.2, vs: 0.5, tint: (p) => 1.05 + 0.25 * gnoise3(p[0] * 30, p[1] * 30, p[2] * 30) }).pop();
    // Puas de madeira endurecida no fogo, cravadas com betume
    for (let i = 0; i < 11; i++) {
      const a = i * 2.3999, h = 0.62 - i * 0.115, r = Math.sqrt(Math.max(0, 1 - h * h)), d = [Math.cos(a) * r, h, Math.sin(a) * r], p = [d[0] * 0.052, Y + d[1] * 0.080, d[2] * 0.054], l = 0.030 + (i % 3) * 0.005;
      betume(g, p[1], 0.0092, 0.0092, 0.0075, { x: p[0], z: p[2], seed: i });
      g.set(T.osso, L.SMOOTH, 0.75).tube([p, [p[0] + d[0] * l * 0.55, p[1] + d[1] * l * 0.55, p[2] + d[2] * l * 0.55], [p[0] + d[0] * l, p[1] + d[1] * l + 0.002, p[2] + d[2] * l]], [0.0068, 0.0046, 0.0004], 6, { us: 0.3, vs: 5, tint: (t) => 1 - 0.45 * t });
    }
    voltas(g, { y0: 0.318, y1: 0.366, n: 7, rx: (y) => 0.0265 + (y - 0.31) * 0.14, rz: (y) => 0.0272 + (y - 0.31) * 0.14, w: 0.0078, t: 0.0022, seed: 37 });
    no(g, 0.024, 0.335, 0.016, 0.0078, { a: 0.8, l: 0.06 });
    punho(g, -0.095, 0.06, 0.0172, 0.0180, { cx: 0.002, cz: 0.002, seed: 29 });
    // Alça de pulso
    const P = linha(12, (t) => [Math.sin(t * 6.283) * 0.026, -0.148 - 0.052 * (1 - Math.cos(t * 6.283)), 0.004 * Math.sin(t * 9)]);
    g.set(T.couro, L.LEATHER, 1);
    tira(g, P, P.map((p) => [p[0], p[1] + 0.2, 0.0]), 0.006, 0.002);
    return g;
  },
  faca: () => {
    const g = new Geo();
    // Lâmina: dorso grosso atrás, fio na frente e ponta caída
    const sec = (y, a, b, t) => [[-t, y, a], [t, y, a], [t * 0.92, y, a + (b - a) * 0.42], [0, y, b], [-t * 0.92, y, a + (b - a) * 0.42]];
    forja(g, [sec(0.004, -0.0125, 0.0145, 0.0019), sec(0.05, -0.0130, 0.0160, 0.0018), sec(0.10, -0.0130, 0.0165, 0.0017), sec(0.135, -0.0120, 0.0155, 0.0015), sec(0.158, -0.0075, 0.0118, 0.0011), sec(0.176, 0.0012, 0.0050, 0.0004)], [ACO, ACO, ACO, FIO, FIO]);
    g.set(...FERRO).push(0, 0.001, 0.002).box(0.020, 0.0075, 0.046, { bevel: 0.0025 }).pop();
    cabo(g, [[0, -0.118, -0.004, 0.0118, 0.0172], [0, -0.100, -0.001, 0.0102, 0.0145], [0, -0.055, 0.003, 0.0108, 0.0152], [0, -0.004, 0.001, 0.0095, 0.0142]], { col: T.nogueira, seed: 3, seg: 10, n: 8, tosco: 0.003 });
    g.set(...ACO);
    for (const y of [-0.028, -0.086]) g.push(-0.0118, y, 0.002, 0, 0, -Math.PI / 2).cyl(0.0026, 0.0026, 0.0236, 8).pop();
    return g;
  },
  lanca: () => {
    const g = new Geo();
    cabo(g, [[0, -0.735, 0, 0.0095, 0.0095], [0.004, -0.55, 0.002, 0.0125, 0.0125], [-0.003, -0.2, 0, 0.0132, 0.0132], [0.003, 0.2, -0.002, 0.013, 0.013], [-0.002, 0.6, 0.001, 0.0125, 0.0125], [0, 0.86, 0, 0.0128, 0.0135]], { seed: 41, n: 21, seg: 8, tosco: 0.03, p1: false, tint: (t) => 0.8 + 0.28 * t });
    for (const s of [1, -1]) cabo(g, [[s * 0.004, 0.84, 0, 0.0088, 0.013], [s * 0.0086, 0.885, 0, 0.0052, 0.0120], [s * 0.0086, 0.915, 0, 0.0036, 0.0090], [s * 0.0074, 0.934, 0, 0.0022, 0.0050]], { seed: 43 + s, n: 7, seg: 7 });
    // Ponta em folha com dois entalhes na base e canal no meio
    lascada(g, { seed: 47, n: 25, th: 0.0082, cova: 0.42, serra: 0.0014, onda: 0.0005, lente: 1.6, col: srgb(0x857d70), clara: 0.16, out: [[1.102, 0, 1], [1.065, 0.0145], [1.02, 0.0262], [0.972, 0.0312], [0.935, 0.0282], [0.916, 0.0215], [0.904, 0.0185], [0.888, 0.0218, 1], [0.878, 0.010], [0.8765, 0], [0.878, -0.010], [0.888, -0.0218, 1], [0.904, -0.0185], [0.916, -0.0215], [0.935, -0.0282], [0.972, -0.0312], [1.02, -0.0262], [1.065, -0.0145]], eixo: [[0.885, 0, 0.55], [0.93, 0, 0.82], [0.98, 0, 1], [1.05, 0, 0.72], [1.085, 0, 0.35]], cego: (y) => (y < 0.905 ? 0.0028 : 0) });
    betume(g, 0.922, 0.0112, 0.0215, 0.019, { seed: 5 });
    voltas(g, { y0: 0.846, y1: 0.922, n: 16, rx: (y) => 0.0135 + Math.max(0, y - 0.86) * 0.04, rz: (y) => 0.0142 + Math.max(0, y - 0.87) * 0.11, w: 0.0052, t: 0.0014, seed: 45, solta: 0.5 });
    cruz(g, { y: 0.908, h: 0.014, rx: 0.0152, rz: 0.0205, n: 2, w: 0.0052, t: 0.0014, seed: 6 });
    no(g, 0.0125, 0.856, 0.008, 0.0055, { a: 1, l: 0.05 });
    punho(g, -0.075, 0.075, 0.0137, 0.0137, { seed: 27 });
    // Duas penas que mostram o vento e a direção
    for (const [a, l] of [[2.4, 0.13], [3.4, 0.10]]) pena(g, Math.sin(a) * 0.014, 0.835, Math.cos(a) * 0.014, l, a);
    return g;
  },
  lancaF: () => {
    const g = new Geo();
    cabo(g, [[0, -0.76, 0, 0.0105, 0.0105], [0, -0.5, 0, 0.0132, 0.0132], [0.002, 0, 0, 0.0138, 0.0138], [0, 0.5, 0, 0.0132, 0.0132], [0, 0.885, 0, 0.0145, 0.0165]], { col: T.escura, seed: 51, n: 19, seg: 9, tosco: 0.008, p1: false, tint: (t) => 1.2 + 0.15 * Math.sin(t * 30) });
    // Lâmina comprida de vidro vulcânico, com farpas na base
    lascada(g, { seed: 53, n: 27, th: 0.0105, cova: 0.5, serra: 0.0016, onda: 0.0004, lente: 1.5, col: T.obsidiana, rough: 0.27, layer: L.FLINT, clara: 0.9, esc: 9, out: [[1.146, 0.002, 1], [1.128, 0.0095], [1.095, 0.0195], [1.04, 0.0305], [0.985, 0.0372], [0.948, 0.0415, 1], [0.940, 0.024], [0.905, 0.0165], [0.885, 0.013, 1], [0.885, -0.013, 1], [0.905, -0.0165], [0.940, -0.024], [0.948, -0.0415, 1], [0.985, -0.0372], [1.04, -0.0295], [1.095, -0.0180], [1.128, -0.0075]], eixo: [[0.895, 0, 0.7], [0.95, 0, 1], [1.02, 0, 1], [1.09, 0, 0.7], [1.13, 0.001, 0.3]], cego: (y) => (y < 0.93 ? 0.003 : 0) });
    // Soquete de resina entalhado, com sementes claras
    g.set(srgb(0x4a1d14), L.PLASTIC, 1).push(0, 0.905, 0).ball(0.0225, 0.046, 0.0265, 12, 9, (d) => 1 - 0.28 * Math.max(0, d[1]) + 0.05 * Math.sin(d[1] * 14), {}).pop();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, k = i % 2 ? 0.012 : -0.010;
      g.set(T.osso, L.SMOOTH, 0.6).push(Math.cos(a) * 0.0222, 0.903 + k, Math.sin(a) * 0.0262).ball(0.0034, 0.0046, 0.0034, 6, 4).pop();
    }
    voltas(g, { y0: 0.80, y1: 0.868, n: 12, rx: (y) => 0.0146 + (y - 0.8) * 0.03, rz: (y) => 0.0156 + (y - 0.8) * 0.05, w: 0.0062, t: 0.0017, col: T.couroE, seed: 55 });
    for (const [a, l, c] of [[0.6, 0.16, 0xb23a2a], [2.2, 0.13, 0x8f2a20], [4.1, 0.15, 0xb23a2a]]) {
      const P = linha(7, (t) => [Math.sin(a) * (0.0155 + Math.sin(t * 2.2) * 0.018), 0.812 - t * l, Math.cos(a) * (0.0155 + Math.sin(t * 2.2) * 0.018) + Math.sin(t * 6 + a) * 0.004]);
      g.set(srgb(c), L.CLOTH, 1);
      tira(g, P, P.map(() => [Math.sin(a), 0.1, Math.cos(a)]), 0.013, 0.0012, { fina: true, vs: 5 });
    }
    punho(g, -0.09, 0.09, 0.0143, 0.0143, { col: T.couroE, linha: srgb(0xb23a2a), seed: 57 });
    return g;
  },
  martelo: () => {
    const g = new Geo(), Y = 0.222;
    cabo(g, [[0, -0.155, 0, 0.0195, 0.0215], [0, -0.125, 0, 0.0150, 0.0170], [0, 0.0, 0.002, 0.0142, 0.0162], [0, 0.15, 0, 0.0158, 0.0178], [0, Y + 0.004, 0, 0.0168, 0.0192], [0, 0.262, 0, 0.0158, 0.0178]], { seed: 61, n: 12, tint: (t) => 0.82 + 0.25 * t });
    // Malho de seixo: sulco no meio para a amarração, faces gastas pelo uso
    g.set(srgb(0x82807b), L.ROCK, 0.9).push(0, Y, 0, 1.571).tube(linha(13, (t) => [0, (t - 0.5) * 0.132, 0]), (t, a) => {
      const z = (t - 0.5) * 2, r = 0.0335 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z), 4.2)), 0.42) * (1 - 0.24 * Math.exp(-(z * z) / 0.03));
      return r * (1 + 0.05 * gnoise3(Math.cos(a) * 1.4, z * 2.2, Math.sin(a) * 1.4 + 5)) + 0.004;
    }, 13, { us: 1.6, vs: 9, cap0: true, cap1: true, ao: (t) => 0.62 + 0.38 * Math.min(1, Math.abs(t - 0.5) * 5) }).pop();
    voltas(g, { y0: Y - 0.055, y1: Y - 0.026, n: 5, rx: 0.0172, rz: 0.0192, w: 0.0072, t: 0.002, seed: 63 });
    cruz(g, { y: Y, h: 0.031, rx: 0.0345, rz: 0.0225, n: 3, w: 0.0078, t: 0.0024, p: 2.6, seed: 64 });
    // Laçada que passa pelo sulco, por cima do cabo
    g.push(0, Y, 0, 0, 0, Math.PI / 2);
    for (const s of [1, -1]) voltas(g, { y0: s * 0.019, y1: s * 0.025, n: 1, rx: 0.0345, rz: 0.0205, w: 0.0072, t: 0.0024, p: 2.3, seed: 66 + s });
    g.pop();
    no(g, 0.0195, Y - 0.045, 0.01, 0.0072, { a: 1.1, l: 0.045 });
    punho(g, -0.095, 0.03, 0.0147, 0.0168, { seed: 67 });
    return g;
  },
};
// Pena com raque e barbas, usada em lanças e flechas
export function pena(g, x, y, z, l, a, o = {}) {
  const c = o.col ?? srgb(0xcfc7b4), w = o.w ?? 0.013;
  g.push(x, y, z, 0.22, a, 0.12);
  g.set(srgb(0x8f8468), L.SMOOTH, 1).tube([[0, 0, 0], [0, -l * 0.5, 0.004], [0, -l, 0.012]], [0.0012, 0.0010, 0.0003], 4, { us: 0.2, vs: 6 });
  for (const s of [1, -1]) g.set(c, L.HAIR, 1).sheet(2, 7, (u, v) => {
    const q = Math.pow(Math.sin(Math.PI * Math.pow(0.06 + v * 0.93, 0.75)), 0.6) * w;
    return [s * u * q, -l * (0.12 + v * 0.88) - u * q * 0.7, 0.012 * v * v + 0.001 - u * u * 0.003];
  }, { two: true, rect: [0, 0, 0.3, 0.6], tint: (u, v) => (Math.sin(v * 21) > 0.2 ? 0.55 : 1) * (0.8 + 0.2 * u) });
  return g.pop();
}
