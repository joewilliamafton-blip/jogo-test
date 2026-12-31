// Oficina primitiva: patinete de madeira, bicicleta de bambu, carro a vela e carrinho de mão. Tudo de tábua, vara, fibra e couro.
import { Geo } from '../utils/geo.js';
import { L, COR, FIBRA, CLARA, TAU, HALF, srgb, mix, cl, ss, arco, cx, barra, tubo, eixo, parafuso, amarra, corda, prancha, perfil, vara, junta, rodaPau, rodaRaio, cesto } from './kit.js';

// Eixo de direção inclinado: passa por p e deita t para trás. na(y, d): ponto nele à altura y, d à frente
const inclina = (p, t) => ({ p, t, na: (y, d = 0) => [0, y + d * Math.sin(t), p[2] - (y - p[1]) * Math.tan(t) + d * Math.cos(t)] });

// ---- Patinete ----
export const PATIN = { r: 0.10, f: 0.46, t: -0.47, alt: 0.128, dir: inclina([0, 0.16, 0.452], 0.17), guia: 1.03, larga: 0.205 };
// Empunhadura de couro com a costura, no eixo x
function punhoX(g, x, y, z, w, r, ry = 0) {
  g.push(x, y, z, 0, ry, 0).set(COR.couro, L.LEATHER, 1);
  eixo(g, 0, 0, 0, r, w, 10, { us: 1.6, vs: 5 });
  g.set(FIBRA, L.ROPE, 1);
  for (const s of [-1, 1]) for (const k of [0, 0.007]) eixo(g, s * (w / 2 - 0.006 - k), 0, 0, r + 0.0035, 0.006, 10);
  return g.pop();
}
export function patinCorpo() {
  const g = new Geo(), y = PATIN.alt;
  // Prancha dos pés: uma tábua só, de ponta estreita, com couro pregado onde se pisa
  g.set(COR.madeira, L.GRAIN, 1);
  prancha(g, 0, y - 0.013, 0, [[-0.375, -0.052], [-0.355, -0.072], [0.18, -0.076], [0.30, -0.060], [0.345, -0.038], [0.345, 0.038], [0.30, 0.060], [0.18, 0.076], [-0.355, 0.072], [-0.375, 0.052]], 0.026, { us: 1.5 });
  g.set(COR.couro.map((v) => v * 0.9), L.LEATHER, 1);
  prancha(g, 0, y + 0.0025, 0, [[-0.30, -0.054], [0.16, -0.058], [0.16, 0.058], [-0.30, 0.054]], 0.006, { us: 5 });
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
  for (const z of [-0.285, -0.13, 0.02, 0.145]) for (const s of [-1, 1]) parafuso(g, s * 0.050, y + 0.005, z, 0.0052, -HALF);
  // Duas faces de tábua por baixo da prancha, que seguram o eixo de trás
  g.set(COR.escura, L.GRAIN, 1);
  for (const s of [-1, 1]) perfil(g, s * 0.041, 0, 0, [[-0.53, 0.085], [-0.515, 0.122], [-0.43, 0.134], [-0.365, y - 0.026], [0.22, y - 0.026], [0.27, y - 0.034], [0.18, 0.066], [-0.40, 0.064], [-0.505, 0.066]], 0.022, { us: 2 });
  g.set(COR.escura.map((v) => v * 0.8), L.GRAIN, 1);
  for (const z of [-0.29, 0.02, 0.17]) cx(g, 0, y - 0.045, z, 0.062, 0.034, 0.045, { bevel: 0.004, us: 2 });
  g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
  eixo(g, 0, PATIN.r, PATIN.t, 0.0085, 0.13, 10);
  for (const s of [-1, 1]) g.push(s * 0.056, PATIN.r, PATIN.t, 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.013, 0.012, 0.010, 6).pop().pop();
  // Pescoço: sobe logo atrás da roda e segura o guidão em dois mancais de madeira com cinta de couro
  const D = PATIN.dir;
  g.set(COR.madeira.map((v) => v * 0.92), L.GRAIN, 1);
  barra(g, [0, y - 0.03, 0.315], [0, 0.50, 0.352], 0.024, { seg: 8, us: 1, vs: 2, flat: 1.5 });
  for (const s of [-1, 1]) barra(g, [s * 0.052, y, 0.06], [s * 0.012, 0.36, 0.330], 0.0125, { seg: 7, us: 0.6, vs: 2 });
  for (const yb of [0.29, 0.455]) {
    const q = D.na(yb);
    g.set(COR.escura, L.GRAIN, 1);
    cx(g, 0, yb, (q[2] + 0.335) / 2, 0.050, 0.042, q[2] - 0.335 + 0.026, { bevel: 0.006, us: 2 });
    g.set(COR.couro, L.LEATHER, 1).push(0, yb, q[2], -D.t, 0, 0).lathe([[0.024, -0.017], [0.030, -0.015], [0.030, 0.015], [0.024, 0.017]], 12, { us: 2, vs: 4 }).pop();
    amarra(g, 0, yb, 0.343, 0.033, { n: 3, rx: HALF });
  }
  amarra(g, 0, 0.375, 0.337, 0.030, { n: 4, rx: HALF });
  return g;
}
// Garfo, haste e guidão. Origem em PATIN.dir.p
export function patinGuidao() {
  const g = new Geo(), D = PATIN.dir, p = D.p, q = (y, d) => D.na(y, d);
  g.push(0, -p[1], -p[2]);
  // Garfo: bloco em cima da roda e duas faces até o eixo
  const c = q(0.235);
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, c[1], c[2], 0.108, 0.040, 0.066, { bevel: 0.007, us: 2, rx: -D.t });
  for (const s of [-1, 1]) {
    perfil(g, s * 0.043, 0, 0, [[c[2] - 0.034, 0.245], [c[2] + 0.028, 0.255], [PATIN.f + 0.026, 0.118], [PATIN.f + 0.020, 0.078], [PATIN.f - 0.020, 0.074], [PATIN.f - 0.030, 0.11]], 0.018, { us: 2 });
    g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
    parafuso(g, s * 0.053, 0.232, c[2], 0.008, 0, s * HALF);
    g.push(s * 0.052, PATIN.r, PATIN.f, 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.013, 0.012, 0.010, 6).pop().pop();
    g.set(COR.escura, L.GRAIN, 1);
  }
  g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
  eixo(g, 0, PATIN.r, PATIN.f, 0.0085, 0.11, 10);
  // Haste de galho reto, descascado, e travessa amarrada
  const t = q(PATIN.guia + 0.035);
  g.set(CLARA, L.GRAIN, 0.8).tube([q(0.235), q(0.5), q(0.8), t], [0.0195, 0.0185, 0.0178, 0.0172], 9, { cap0: true, cap1: true, us: 0.5, vs: 2.2, capMat: [COR.madeira, L.RINGS, 1] });
  const h = q(PATIN.guia);
  g.set(COR.escura, L.BARK, 1);
  tubo(g, [[-PATIN.larga - 0.012, h[1] + 0.010, h[2] - 0.032], [-0.11, h[1] + 0.003, h[2] + 0.004], [0, h[1], h[2] + 0.019], [0.11, h[1] + 0.003, h[2] + 0.004], [PATIN.larga + 0.012, h[1] + 0.010, h[2] - 0.032]], 0.0125, { seg: 8, us: 0.5, vs: 2 });
  for (const s of [-1, 1]) punhoX(g, s * 0.158, h[1] + 0.0075, h[2] - 0.0155, 0.105, 0.0158, s * 0.32);
  amarra(g, 0, h[1], h[2] + 0.006, 0.030, { n: 4, rz: 0.8 });
  amarra(g, 0, h[1], h[2] + 0.006, 0.030, { n: 4, rz: -0.8 });
  // Tira de pano amarrada, que balança com o vento do caminho
  g.set(srgb(0x9c3f2c), L.CLOTH, 1);
  for (const s of [-1, 1]) tubo(g, [[s * 0.020, h[1] - 0.012, h[2] - 0.016], [s * 0.034, h[1] - 0.05, h[2] - 0.032], [s * 0.030, h[1] - 0.10, h[2] - 0.028]], 0.0075, { flat: 0.2, seg: 6, us: 0.6, vs: 6 });
  return g.pop();
}
export function patinRoda() {
  const g = new Geo();
  return rodaPau(g, PATIN.r, 0.046, { cinta: 0.009, trav: 0, seg: 6, volta: 24 });
}
// Freio de pé: aba de tábua com sola de couro, dobradiça em (0, .148, -.355)
export function patinFreio() {
  const g = new Geo();
  g.set(COR.madeira, L.GRAIN, 1);
  cx(g, 0, 0.036, -0.062, 0.070, 0.013, 0.155, { rx: 0.42, bevel: 0.004, us: 2 });
  g.set(COR.couro, L.LEATHER, 1);
  cx(g, 0, 0.032, -0.092, 0.044, 0.010, 0.075, { rx: 0.42, bevel: 0.003, us: 5 });
  g.set(COR.couro, L.LEATHER, 1);
  cx(g, 0, 0.004, 0.004, 0.066, 0.006, 0.040, { bevel: 0.002, us: 5, rx: 0.15 });
  return g;
}
// Descanso: vareta do lado esquerdo. Origem na articulação
export function descanso(l) {
  const g = new Geo();
  g.set(COR.escura, L.BARK, 1).tube([[0, 0.01, 0], [0, -l * 0.5, 0], [0, -l, 0]], [0.0105, 0.009, 0.008], 6, { cap0: true, cap1: true, us: 0.4, vs: 2 });
  amarra(g, 0, 0, 0, 0.016, { n: 3 });
  return g;
}

// ---- Bicicleta de bambu ----
export const BICI = {
  r: 0.33, f: 0.56, t: -0.47, mov: [0, 0.285, -0.035], biela: 0.165, sela: [0, 0.93, -0.235], dir: inclina([0, 0.78, 0.357], 0.332), guia: 1.03, larga: 0.275, coroa: 0.088, pinhao: 0.040, lado: -0.052, pedal: 0.105,
};
export function biciCorpo() {
  const g = new Geo(), M = BICI.mov, D = BICI.dir, eT = [0, BICI.r, BICI.t], cima = D.na(0.845), baixo = D.na(0.725), tS = [0, 0.755, -0.176], d = (a, b) => b.map((v, i) => v - a[i]), qm = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  // Quadro: cinco varas grossas e dois pares finos até o eixo de trás
  vara(g, qm(cima, tS, 0.02), tS, 0.0185, { no: 0.17 });
  vara(g, baixo, M, 0.0215, { no: 0.19 });
  vara(g, M, [0, 0.80, -0.190], 0.0190, { no: 0.18 });
  vara(g, D.na(0.70), D.na(0.875), 0.0245, { no: 0.09, seg: 9, cor: COR.bambu.map((v) => v * 0.82) });
  for (const s of [-1, 1]) {
    vara(g, [s * 0.016, M[1], M[2] - 0.02], [s * 0.050, eT[1], eT[2]], 0.0120, { no: 0.15, fina: 0.86, seg: 6 });
    vara(g, [s * 0.016, tS[1] - 0.012, tS[2] - 0.006], [s * 0.050, eT[1], eT[2]], 0.0098, { no: 0.16, fina: 0.9, seg: 6 });
  }
  // Encontros enrolados com fibra e resina
  junta(g, cima, [d(cima, tS), [0, 0.03, -0.01], [0, -0.03, 0.01]], 0.0195);
  junta(g, baixo, [d(baixo, M), [0, 0.03, -0.01], [0, -0.03, 0.01]], 0.0225);
  junta(g, M, [d(M, baixo), d(M, tS), [0.012, 0.005, -0.06], [-0.012, 0.005, -0.06]], 0.0205, { c: 0.075 });
  junta(g, tS, [d(tS, cima), d(tS, M), [0, 0.04, -0.012], [0.02, -0.05, -0.034], [-0.02, -0.05, -0.034]], 0.0190, { c: 0.058 });
  for (const s of [-1, 1]) junta(g, [s * 0.050, eT[1], eT[2]], [[-s * 0.002, -0.006, 0.05], [-s * 0.004, 0.05, 0.034]], 0.0112, { c: 0.05, seg: 7 });
  // Movimento central e eixo de trás
  g.set(COR.escura, L.GRAIN, 0.8);
  eixo(g, 0, M[1], M[2], 0.027, 0.066, 12);
  g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
  eixo(g, 0, eT[1], eT[2], 0.0075, 0.135, 8);
  for (const s of [-1, 1]) g.push(s * 0.061, eT[1], eT[2], 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.0125, 0.0115, 0.010, 6).pop().pop();
  // Canote e selim de couro sobre madeira
  const S = BICI.sela;
  g.set(CLARA, L.GRAIN, 0.8);
  barra(g, [0, 0.77, -0.181], [0, S[1] - 0.045, S[2] + 0.012], 0.0125, { seg: 8, vs: 2 });
  g.set(COR.couro, L.LEATHER, 0.85).sheet(18, 20, (u, v) => {
    const t = 0.5 - 0.5 * Math.cos((0.02 + 0.96 * v) * Math.PI), a = u * TAU, q = (0.080 * (1 - ss(0.22, 0.72, t)) + 0.021) * Math.sqrt(cl(1 - Math.abs(2 * t - 1) ** 2.6, 0.0004, 1));
    return [Math.cos(a) * q, S[1] - 0.012 + 0.010 * Math.sin(t * Math.PI * 1.1 + 0.6) - 0.012 * t * t + Math.sin(a) * q * (Math.sin(a) < 0 ? 0.34 : 0.42), S[2] - 0.118 + t * 0.262];
  }, { rect: [0, 0, 4, 1.4], vira: 1 });
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, S[1] - 0.040, S[2] + 0.004, 0.045, 0.018, 0.17, { bevel: 0.005, us: 2 });
  for (const s of [-1, 1]) {
    g.set(COR.ferro, L.BRUSHED, 0.7, 0.7).tube(Array.from({ length: 25 }, (_, i) => [s * 0.036 + Math.cos(i * 1.05) * 0.0125, S[1] - 0.052 + i * 0.00165, S[2] - 0.082 + Math.sin(i * 1.05) * 0.0125]), 0.0026, 4, { us: 0.2, vs: 2 });
  }
  // Paralama de casca, protegendo quem pedala da lama
  g.set(COR.casca, L.BARK, 1).push(0, 0, BICI.t).sheet(14, 2, (u, v) => {
    const a = mix(0.55, 2.35, u), R = BICI.r + 0.026 - Math.abs(v - 0.5) * 0.010;
    return [(v - 0.5) * 0.062, BICI.r + Math.sin(a) * R, Math.cos(a) * R];
  }, { two: true, rect: [0, 0, 3, 0.3] }).pop();
  g.set(CLARA, L.GRAIN, 1);
  for (const s of [-1, 1]) barra(g, [s * 0.052, eT[1] + 0.01, eT[2]], [s * 0.029, eT[1] + 0.352 * Math.sin(2.0), eT[2] + 0.352 * Math.cos(2.0)], 0.0036, { seg: 5 });
  // Correia de couro trançado, do lado direito
  const x = BICI.lado, a = [M[1], M[2]], b = [eT[1], eT[2]], dy = b[0] - a[0], dz = b[1] - a[1], q = Math.hypot(dy, dz), th = Math.atan2(dy, dz), be = Math.acos((BICI.coroa - BICI.pinhao) / q), pts = [];
  for (const [o, R, s0, s1, n] of [[a, BICI.coroa + 0.003, th + be, th + TAU - be, 18], [b, BICI.pinhao + 0.003, th - be, th + be, 9]]) for (let i = 0; i <= n; i++) {
    const w = mix(s0, s1, i / n);
    pts.push([x, o[0] + Math.sin(w) * R, o[1] + Math.cos(w) * R]);
  }
  pts.push(pts[0]);
  g.set(COR.couro.map((v) => v * 0.7), L.LEATHER, 1).tube(pts, 0.0058, 6, { us: 0.6, vs: 7, up: [1, 0, 0], flat: 0.7 });
  g.set(COR.madeira, L.RINGS, 0.9);
  eixo(g, x, b[0], b[1], BICI.pinhao, 0.013, 16, { capMat: [COR.madeira, L.RINGS, 0.9] });
  // Bagageiro curto, de vara fina
  for (const s of [-1, 1]) vara(g, [s * 0.050, 0.715, -0.21], [s * 0.056, 0.705, -0.62], 0.0072, { no: 0.13, seg: 6 });
  for (const z of [-0.33, -0.44, -0.55, -0.615]) vara(g, [-0.075, 0.716, z], [0.075, 0.716, z], 0.0062, { no: 0.2, seg: 5 });
  for (const s of [-1, 1]) vara(g, [s * 0.056, 0.705, -0.54], [s * 0.054, eT[1] + 0.02, eT[2] - 0.01], 0.0062, { no: 0.17, seg: 5 });
  for (const s of [-1, 1]) for (const z of [-0.33, -0.55]) amarra(g, s * 0.053, 0.711, z, 0.0115, { n: 2, ch: 0.6 });
  return g;
}
// Garfo, guidão curvo, cesto e campainha. Origem em BICI.dir.p
export function biciGuidao() {
  const g = new Geo(), D = BICI.dir, p = D.p, q = (y, d) => D.na(y, d);
  g.push(0, -p[1], -p[2]);
  // Coroa do garfo e duas lâminas curvadas para a frente
  const c = q(0.700);
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, c[1], c[2], 0.104, 0.034, 0.044, { rx: -D.t, bevel: 0.008, us: 2 });
  for (const s of [-1, 1]) {
    const P = [q(0.705), q(0.55, 0.002), q(0.42, 0.016), [0, BICI.r, BICI.f]].map((v, i) => [s * [0.039, 0.043, 0.046, 0.048][i], v[1], v[2]]);
    g.set(COR.bambu, L.BAMBOO, 0.75).tube([P[0], ...[1, 2].map((i) => P[i]), P[3]], [0.0125, 0.0118, 0.0106, 0.0098], 7, { cap0: true, cap1: true, us: 0.4, vs: 1.6 });
    junta(g, P[0], [[P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]]], 0.0128, { c: 0.05, seg: 7 });
    junta(g, P[3], [[P[2][0] - P[3][0], P[2][1] - P[3][1], P[2][2] - P[3][2]]], 0.0102, { c: 0.042, seg: 7 });
    g.set(COR.aco, L.BRUSHED, 0.5, 0.85).push(s * 0.060, BICI.r, BICI.f, 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.0125, 0.0115, 0.010, 6).pop().pop();
  }
  g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
  eixo(g, 0, BICI.r, BICI.f, 0.0075, 0.125, 8);
  // Haste e mesa
  const h = q(BICI.guia);
  g.set(CLARA, L.GRAIN, 0.8).tube([q(0.70), q(0.88), q(BICI.guia + 0.022)], 0.0145, 9, { cap1: true, us: 0.5, vs: 2, capMat: [COR.madeira, L.RINGS, 1] });
  // Guidão curvo, com as pontas voltadas para quem pedala
  const G = [[BICI.larga, h[1] + 0.006, h[2] - 0.115], [0.215, h[1] + 0.012, h[2] - 0.030], [0.10, h[1] + 0.006, h[2] + 0.016], [0, h[1], h[2] + 0.021]];
  g.set(COR.bambu.map((v) => v * 0.9), L.BAMBOO, 0.7);
  tubo(g, [...G.slice(0, 3).map(([x, y, z]) => [-x, y, z]), G[3], ...G.slice(0, 3).reverse()], 0.0115, { seg: 8, us: 0.4, vs: 1.6, n: 26 });
  for (const s of [-1, 1]) {
    const a = Math.atan2(0.085, 0.060);
    punhoX(g, s * 0.250, h[1] + 0.0085, h[2] - 0.0775, 0.098, 0.0152, s * a);
  }
  amarra(g, 0, h[1], h[2] + 0.010, 0.026, { n: 4, rz: 0.8 });
  amarra(g, 0, h[1], h[2] + 0.010, 0.026, { n: 4, rz: -0.8 });
  // Campainha de latão
  g.set(COR.latao, L.BRUSHED, 0.4, 0.95).push(0.118, h[1] + 0.017, h[2] + 0.010, -0.25, 0, 0).lathe([[0.001, 0.019], [0.012, 0.0175], [0.020, 0.011], [0.0235, 0.002], [0.0238, -0.001], [0.021, 0.002, 0.6], [0.001, 0.014, 0.4]], 16, { us: 1 });
  g.set(COR.aco, L.BRUSHED, 0.4, 0.9).push(0, 0.019, 0).ball(0.0042, 0.0036, 0.0042, 8, 6).pop().pop();
  // Cesto de vime na frente, preso no garfo e no guidão
  cesto(g, 0, 0.752, 0.520, 0.158, 0.205, { sz: 0.78 });
  g.set(CLARA, L.GRAIN, 1);
  for (const s of [-1, 1]) {
    barra(g, [s * 0.060, 0.765, 0.60], [s * 0.050, BICI.r + 0.03, BICI.f + 0.006], 0.0045, { seg: 5 });
    barra(g, [s * 0.075, 0.945, 0.408], [s * 0.095, h[1] - 0.004, h[2] + 0.020], 0.0055, { seg: 5 });
  }
  amarra(g, 0, 0.80, 0.392, 0.030, { n: 3, rz: 0.5 });
  return g.pop();
}
export const biciRoda = () => rodaRaio(new Geo(), BICI.r, 0.036, { n: 20, volta: 36 });
// Coroa e braços do pedal, no eixo x. O braço esquerdo aponta para cima
export function biciPedivela() {
  const g = new Geo(), x = BICI.lado, R = BICI.coroa, b = BICI.biela;
  g.set(COR.madeira, L.GRAIN, 0.9);
  // Coroa vazada: disco com cinco janelas
  const F = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU + 0.3, n = 6;
    return [...arco(0, 0, R * 0.76, a - 0.40, a + 0.40, n), ...arco(0, 0, R * 0.40, a + 0.26, a - 0.26, 3)];
  });
  perfil(g, x, 0, 0, arco(0, 0, R, 0, TAU, 26).slice(0, -1), 0.012, { furos: F, us: 3 });
  g.set(COR.escura, L.GRAIN, 0.8);
  for (const s of [1, -1]) {
    const q = s > 0 ? 0.062 : -0.068;
    perfil(g, q, 0, 0, [[-0.017, -0.012 * s], [-0.012, s * (b * 0.5)], [-0.011, s * (b + 0.004)], [0, s * (b + 0.015)], [0.011, s * (b + 0.004)], [0.012, s * (b * 0.5)], [0.017, -0.012 * s], [0, -0.022 * s]], 0.016, { us: 2 });
  }
  g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
  eixo(g, 0, 0, 0, 0.0095, 0.158, 10);
  for (const s of [1, -1]) eixo(g, s * 0.098, s * b, 0, 0.0055, 0.085, 8);
  return g;
}
export function biciPedal() {
  const g = new Geo();
  g.set(COR.madeira, L.GRAIN, 1);
  for (const z of [-0.027, 0.027]) cx(g, 0, 0, z, 0.080, 0.021, 0.026, { bevel: 0.004, us: 3 });
  g.set(COR.escura, L.GRAIN, 1);
  for (const s of [-1, 1]) cx(g, s * 0.032, 0, 0, 0.011, 0.016, 0.070, { bevel: 0.003, us: 3 });
  return g;
}

// ---- Carrinho de mão ----
export const CARRIN = { r: 0.19, eixo: 0.64, pega: [0.27, 0.560, -0.76], pe: -0.24 };
export function carrinCorpo() {
  const g = new Geo(), R = CARRIN.r, A = CARRIN.eixo, G = CARRIN.pega, at = (t, s, dy = 0) => [s * mix(0.075, G[0], t), mix(R + 0.012, G[1], t) + dy, mix(A + 0.05, G[2], t)];
  // Dois varais que vão da roda às mãos
  for (const s of [-1, 1]) {
    g.set(COR.casca.map((v) => v * 1.15), L.BARK, 1).tube([at(0, s), at(0.35, s), at(0.7, s), at(0.92, s, 0.006), at(1, s, 0.004)], [0.026, 0.0265, 0.025, 0.021, 0.0175], 9, { cap0: true, cap1: true, us: 0.6, vs: 2, capMat: [COR.madeira, L.RINGS, 1] });
    g.set(COR.couro, L.LEATHER, 1).tube([at(0.895, s, 0.005), at(0.95, s, 0.0055), at(0.992, s, 0.004)], 0.0215, 9, { cap0: true, cap1: true, us: 1.2, vs: 5 });
    // Mancal de madeira com cinta de ferro
    g.set(COR.escura, L.GRAIN, 1);
    cx(g, s * 0.082, R + 0.006, A, 0.034, 0.066, 0.095, { bevel: 0.008, us: 2, rx: 0.25 });
    g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
    for (const z of [-0.03, 0.03]) parafuso(g, s * 0.100, R + 0.024, A + z, 0.0068, 0, s * HALF);
  }
  g.set(COR.aco, L.BRUSHED, 0.55, 0.8);
  eixo(g, 0, R, A, 0.011, 0.215, 10);
  // Travessas e pés, com escora
  const y0 = (z) => mix(R + 0.012, G[1], (A + 0.05 - z) / (A + 0.05 - G[2])), xv = (z) => mix(0.075, G[0], (A + 0.05 - z) / (A + 0.05 - G[2]));
  g.set(COR.escura, L.GRAIN, 1);
  for (const z of [0.36, 0.06, CARRIN.pe]) cx(g, 0, y0(z) + 0.032, z, xv(z) * 2 + 0.11, 0.032, 0.052, { bevel: 0.005, us: 2, rx: 0.25 });
  for (const s of [-1, 1]) {
    const z = CARRIN.pe, x = xv(z) + 0.012;
    g.set(COR.escura, L.GRAIN, 1);
    barra(g, [s * x, y0(z) + 0.05, z], [s * (x + 0.035), 0.004, z - 0.045], 0.0195, { seg: 7, us: 0.8, vs: 2 });
    barra(g, [s * (x + 0.024), 0.14, z - 0.028], [s * xv(z - 0.27), y0(z - 0.27) - 0.012, z - 0.27], 0.0125, { seg: 6, us: 0.6, vs: 2 });
    amarra(g, s * (x + 0.002), y0(z) + 0.012, z, 0.034, { n: 4, rx: 0.3 });
  }
  g.set(COR.escura, L.GRAIN, 1);
  barra(g, [-(xv(CARRIN.pe) + 0.035), 0.12, CARRIN.pe - 0.03], [xv(CARRIN.pe) + 0.035, 0.12, CARRIN.pe - 0.03], 0.0125, { seg: 6, us: 0.6, vs: 2 });
  // Caçamba: fundo de quatro tábuas, laterais abertas e testeira alta
  g.push(0, y0(0.05) + 0.062, 0.05, 0.255, 0, 0);
  for (let i = 0; i < 4; i++) {
    g.set(COR.madeira.map((v) => v * [0.94, 1.08, 0.88, 1.02][i]), L.GRAIN, 1);
    cx(g, (i - 1.5) * 0.107, 0, 0, 0.103, 0.021, 0.70, { bevel: 0.004, us: 1.5, ou: i * 0.7 });
  }
  const lado = (s, n, w, c) => {
    g.push(s * 0.214, 0.012, 0, 0, 0, -s * 0.36);
    for (let i = 0; i < n; i++) {
      g.set(COR.madeira.map((v) => v * c[i]), L.GRAIN, 1);
      cx(g, 0, 0.060 + i * 0.118, 0, 0.020, 0.113, w + i * 0.055, { bevel: 0.004, us: 1.5, ov: i * 0.9 });
    }
    g.set(COR.escura, L.GRAIN, 1);
    for (const z of [-0.24, 0.10, 0.31]) cx(g, s * 0.017, 0.118, z, 0.017, 0.245, 0.040, { bevel: 0.004, us: 2 });
    g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
    for (const z of [-0.24, 0.10, 0.31]) for (const y of [0.06, 0.178]) parafuso(g, s * 0.027, y, z, 0.0062, 0, s * HALF);
    g.pop();
  };
  lado(1, 2, 0.70, [1.02, 0.9]);
  lado(-1, 2, 0.70, [0.92, 1.06]);
  g.push(0, 0.010, 0.352, 0.42, 0, 0);
  for (let i = 0; i < 3; i++) {
    g.set(COR.madeira.map((v) => v * [0.98, 0.86, 1.05][i]), L.GRAIN, 1);
    prancha(g, 0, 0.058 + i * 0.112, 0, [[-0.010, -0.215 - i * 0.043], [0.010, -0.215 - i * 0.043], [0.010, 0.215 + i * 0.043], [-0.010, 0.215 + i * 0.043]], 0.107, { us: 1.5 });
  }
  g.set(COR.escura, L.GRAIN, 1);
  for (const x of [-0.15, 0.15]) cx(g, x, 0.17, 0.018, 0.042, 0.35, 0.017, { bevel: 0.004, us: 2 });
  g.pop();
  g.push(0, 0.012, -0.350, -0.30, 0, 0).set(COR.madeira.map((v) => v * 0.96), L.GRAIN, 1);
  cx(g, 0, 0.060, 0, 0.455, 0.113, 0.020, { bevel: 0.004, us: 1.5 });
  g.pop().pop();
  return g;
}
export const carrinRoda = () => rodaPau(new Geo(), CARRIN.r, 0.056, { cinta: 0.012, ferro: 1, volta: 28 });
// O que aparece na caçamba conforme a carga: 1 pouca, 2 meia, 3 cheia
export function carrinCarga(n) {
  const g = new Geo(), Z = CARRIN;
  g.push(0, 0.445, 0.05, 0.255, 0, 0);
  const tora = (x, y, z, r, l, ry, i) => g.push(x, y, z, 0, ry, 0).set(COR.casca.map((v) => v * (0.9 + 0.2 * (i % 2))), L.BARK, 1).tube([[0, 0, -l / 2], [0.004, 0.003, 0], [0, 0, l / 2]], [r, r * 1.03, r * 0.96], 9, { cap0: true, cap1: true, us: 1, vs: 1.6, capMat: [COR.madeira, L.RINGS, 1] }).pop();
  for (let i = 0; i < 3; i++) tora((i - 1) * 0.125, 0.056, 0.02 - i * 0.02, 0.052, 0.60, 0.03 * (i - 1), i);
  if (n > 1) {
    for (let i = 0; i < 2; i++) tora((i - 0.5) * 0.13, 0.145, 0.05 + i * 0.03, 0.049, 0.56, -0.05 + 0.1 * i, i + 1);
    g.set(srgb(0x9a8660), L.CLOTH, 1).push(0.10, 0.165, -0.20, 0.2, 0.5, 0).ball(0.125, 0.085, 0.105, 14, 9, (d) => 1 + 0.10 * Math.sin(d[0] * 9 + d[1] * 5) * Math.sin(d[2] * 8), { us: 3, vs: 2 }).pop();
  }
  if (n > 2) {
    tora(-0.02, 0.232, 0.08, 0.050, 0.58, 0.09, 3);
    g.set(srgb(0x86755a), L.CLOTH, 1).push(-0.10, 0.215, -0.17, 0.1, -0.4, 0.15).ball(0.13, 0.092, 0.11, 14, 9, (d) => 1 + 0.10 * Math.sin(d[0] * 8 + d[2] * 6) * Math.sin(d[1] * 7), { us: 3, vs: 2 }).pop();
    corda(g, [-0.25, 0.22, 0.05], [0.25, 0.22, 0.05], 0.0065, -0.14);
  }
  g.pop();
  return Z && g;
}
