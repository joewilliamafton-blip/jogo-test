// Veículos de terra: jipe da expedição de 1978, carrinho de rolimã e trenó. Origem no chão, entre os eixos; frente em +z, esquerda em +x.
import { Geo, norm, cross } from '../utils/geo.js';
import { sorte } from '../systems/craft-geo.js';
import { L, srgb, spline, COR, TAU, HALF, mix, cl, arco, circulo, chapa, tubo, barra, cx, eixo, parafuso, disco, anel, pneu, aro, banco, amarra, corda, rolo } from './kit.js';

// ---- Jipe ----
export const JIPE = { ef: 0.95, er: -1.08, r: 0.355, bit: 0.62, lar: 0.17, capo: [0, 1.02, 0.38], volante: [0.36, 1.05, 0.06], inc: 0.62 };
const VERDE = srgb(0x5f6b48), CREME = srgb(0xd8ceb0), POEIRA = srgb(0x8a7c5e);
// Pintura: inteira depois do conserto; antes, desbotada com ferrugem nas partes baixas
const tinta = (g, st, c, sujo = 0.5, r = 0.62, m = 0.12) => (st.velho && sujo > 0.55 ? g.set([0, 1, 2].map((i) => mix(c[i], COR.ferrugem[i], sujo * 0.75)), L.RUST, 0.95, 0.05) : g.set(st.velho ? [0, 1, 2].map((i) => mix(c[i], POEIRA[i], 0.35)) : c, L.PLASTIC, st.velho ? 1.5 : r * 1.6, m * 0.6));

export function jipeCapo(st = {}) {
  const g = new Geo(), Z = JIPE.capo[2], meia = [[1, -0.225], [1, -0.10], [0.985, -0.038], [0.93, -0.008], [0.6, 0.014], [0, 0.024]], pt = (u) => {
    const s = Math.abs(u * 2 - 1), k = (1 - s) * (meia.length - 1), i = Math.min(meia.length - 2, Math.floor(k)), f = k - i;
    return [mix(meia[i][0], meia[i + 1][0], f) * (u < 0.5 ? -1 : 1), mix(meia[i][1], meia[i + 1][1], f)];
  };
  tinta(g, st, VERDE, 0.4).sheet(20, 8, (u, v) => {
    const p = pt(u), w = mix(0.612, 0.486, v);
    return [p[0] * w, p[1] - 0.012 * v, mix(0.385, 1.425, v) - Z];
  }, { two: true, rect: [0, 0, 1.4, 1.1] });
  // Vinco do meio, dobradiças e travas
  tinta(g, st, VERDE, 0.3);
  cx(g, 0, 0.026, 0.52, 0.028, 0.012, 1.0, { bevel: 0.005 });
  for (const s of [-1, 1]) {
    g.set(COR.ferro, L.BRUSHED, 0.9, 0.5);
    cx(g, s * 0.4, 0.012, 0.012, 0.10, 0.012, 0.05, { bevel: 0.004 });
    cx(g, s * 0.512, -0.12, 0.92, 0.012, 0.07, 0.03, { bevel: 0.004 });
    // Veneziana lateral para o calor sair
    g.set(COR.escuro, L.PAINT, 0.9);
    for (let i = 0; i < 5; i++) cx(g, s * mix(0.606, 0.56, i / 9 + 0.12), -0.14, 0.17 + i * 0.075, 0.012, 0.09, 0.022, { bevel: 0.003, ry: s * -0.12 });
  }
  // Estepe de lona e corda enrolada em cima do capô não: visão livre para dirigir
  return g;
}

export function jipeVolante() {
  const g = new Geo();
  g.set(COR.escuro, L.PLASTIC, 0.8);
  anel(g, 0, 0, 0, 0.2, 0.0135, { n: 30, seg: 8 });
  g.set(COR.ferro, L.BRUSHED, 0.7, 0.6);
  for (let i = 0; i < 3; i++) {
    const a = HALF + (i / 3) * TAU, c = Math.cos(a), s = Math.sin(a);
    barra(g, [c * 0.03, s * 0.03, 0.012], [c * 0.197, s * 0.197, 0], 0.0062, { seg: 6 });
  }
  g.set(COR.escuro, L.PLASTIC, 0.7).push(0, 0, -0.012, HALF, 0, 0).lathe([[0.034, 0], [0.036, 0.014], [0.026, 0.03], [0.001, 0.034]], 14).pop();
  return g;
}
export function jipeRoda(st = {}) {
  const g = new Geo();
  pneu(g, JIPE.r, JIPE.lar, 0.205, { garras: 22 });
  aro(g, 0.205, JIPE.lar, { cor: st.velho ? srgb(0x9a8a68) : CREME, layer: st.velho ? L.RUST : L.PAINT });
  return g;
}
const LENTE = srgb(0xe9ecdf);
export function jipeLuz() {
  const g = new Geo();
  g.set(srgb(0xfff0c8), L.SMOOTH, 0.4, 0, 9);
  for (const s of [-1, 1]) g.push(s * 0.352, 0.845, 1.462).ball(0.074, 0.074, 0.016, 14, 8).pop();
  g.set(srgb(0xff2a16), L.SMOOTH, 0.4, 0, 5);
  for (const s of [-1, 1]) g.push(s * 0.62, 0.70, -1.655).ball(0.036, 0.036, 0.01, 10, 6).pop();
  return g;
}
export function jipeVidro() {
  const g = new Geo();
  g.set(srgb(0xb9c6c0), 0, 0.2, 0, 0.13);
  g.push(0, 1.045, 0.30, -0.13, 0, 0);
  for (const s of [-1, 1]) {
    const x0 = s * 0.02, x1 = s * 0.672, y0 = 0.03, y1 = 0.572;
    g.quad(g.v(Math.min(x0, x1), y0, 0, 0, 0, 1, 0, 0), g.v(Math.max(x0, x1), y0, 0, 0, 0, 1, 1, 0), g.v(Math.max(x0, x1), y1, 0, 0, 0, 1, 1, 1), g.v(Math.min(x0, x1), y1, 0, 0, 0, 1, 0, 1));
  }
  return g.pop();
}

// st: { velho, bateria, correia, semRoda:[i…] (só o aro no lugar), galao }
export function jipeCorpo(st = {}) {
  const g = new Geo(), T = (c, sujo, r, m) => tinta(g, st, c, sujo, r, m), { ef, er, bit } = JIPE;
  // Longarinas, eixos, diferenciais, feixes de mola e escapamento
  T(COR.escuro, 0.7, 0.9, 0.2);
  for (const s of [-1, 1]) {
    cx(g, s * 0.34, 0.47, 0, 0.06, 0.09, 3.3, { bevel: 0.008 });
    for (const z of [ef, er]) {
      g.sheet(1, 10, (u, v) => [s * 0.5 + (u - 0.5) * 0.05, 0.36 + 0.10 * ((v * 2 - 1) ** 2), z + (v - 0.5) * 0.86], { two: true });
      cx(g, s * 0.5, 0.345, z, 0.06, 0.035, 0.34, { bevel: 0.004 });
      barra(g, [s * 0.44, 0.36, z - 0.05], [s * 0.36, 0.62, z - 0.1], 0.018);
    }
  }
  for (const z of [ef, er]) {
    eixo(g, 0, JIPE.r, z, 0.036, bit * 2 - 0.1, 10);
    g.push(0.12, JIPE.r, z).ball(0.12, 0.125, 0.13, 12, 8).pop();
  }
  barra(g, [0.12, 0.36, er + 0.1], [0.08, 0.44, 0.1], 0.024);
  barra(g, [0.12, 0.36, ef - 0.1], [0.08, 0.44, 0.1], 0.02);
  cx(g, 0.04, 0.44, 0.2, 0.3, 0.16, 0.46, { bevel: 0.03 });
  T(COR.ferro, 0.9, 0.9, 0.3);
  tubo(g, [[-0.3, 0.5, 0.7], [-0.42, 0.42, 0.3], [-0.42, 0.40, -0.5], [-0.42, 0.42, -1.3], [-0.46, 0.44, -1.66]], 0.024);
  eixo(g, 0, 0, 0, 0, 0.0001, 3);
  g.push(-0.42, 0.40, -0.62, HALF, 0, 0).cyl(0.062, 0.062, 0.4, 12).pop();

  // Assoalho, painel corta-fogo e laterais com o vão de entrada e o arco da roda
  T(VERDE, 0.5);
  cx(g, 0, 0.515, -0.115, 1.5, 0.03, 0.96, { bevel: 0.004, us: 0.8 });
  cx(g, 0, 0.515, -1.095, 0.98, 0.03, 1.01, { bevel: 0.004, us: 0.8 });
  const lado = [[-1.60, 0.50], [-1.51, 0.50], ...arco(er, 0.355, 0.435, Math.PI - 0.34, 0.34, 14), [-0.60, 0.50], [0.38, 0.50], [0.38, 1.005], [0.25, 1.005], [0.185, 0.965], [0.135, 0.80], [0.08, 0.715], [0.02, 0.695], [-0.36, 0.695], [-0.42, 0.715], [-0.475, 0.80], [-0.53, 0.945], [-0.60, 0.985], [-1.60, 0.985]];
  for (const s of [-1, 1]) {
    T(VERDE, 0.42);
    g.push(s * 0.765, 0, 0, 0, -HALF, 0);
    chapa(g, lado, 0.026, { us: 0.8 });
    g.pop();
    // Borda enrolada e estribo
    tubo(g, [[s * 0.765, 0.985, -1.58], [s * 0.765, 0.987, -1.1], [s * 0.765, 0.985, -0.62], [s * 0.765, 0.94, -0.53], [s * 0.765, 0.80, -0.475], [s * 0.765, 0.715, -0.41], [s * 0.765, 0.695, -0.3], [s * 0.765, 0.695, 0.0], [s * 0.765, 0.72, 0.08], [s * 0.765, 0.80, 0.135], [s * 0.765, 0.965, 0.185], [s * 0.765, 1.006, 0.26]], 0.0155, { n: 40, seg: 6 });
    // Caixa da roda de trás, que serve de banco
    T(VERDE, 0.35);
    cx(g, s * 0.625, 0.825, er, 0.27, 0.02, 0.98, { bevel: 0.004 });
    g.push(s * 0.49, 0, 0, 0, -HALF, 0);
    chapa(g, [[er - 0.49, 0.52], [er + 0.49, 0.52], [er + 0.49, 0.82], [er - 0.49, 0.82]], 0.02);
    g.pop();
    for (const z of [er - 0.48, er + 0.48]) cx(g, s * 0.625, 0.67, z, 0.27, 0.3, 0.016, { bevel: 0.002 });
    // Interior escuro do arco
    g.set(COR.escuro, L.PAINT, 1).push(s * 0.5, 0, 0, 0, s > 0 ? HALF : -HALF, 0);
    disco(g, s > 0 ? -er : er, 0.5, 0.004, 0.40, 16);
    g.pop();
    // Alça de apoio e estribo
    g.set(COR.ferro, L.BRUSHED, 0.9, 0.5);
    tubo(g, [[s * 0.785, 0.90, -0.70], [s * 0.815, 0.90, -0.72], [s * 0.815, 0.90, -0.92], [s * 0.785, 0.90, -0.94]], 0.009, { n: 10, seg: 5 });
    T(COR.escuro, 0.8, 0.9, 0.2);
    cx(g, s * 0.80, 0.44, -0.16, 0.12, 0.018, 0.5, { bevel: 0.004 });
    for (const z of [-0.34, 0.02]) barra(g, [s * 0.76, 0.52, z], [s * 0.81, 0.445, z], 0.009, { seg: 5 });
  }
  T(VERDE, 0.5);
  g.push(0, 0, -1.6);
  chapa(g, [[-0.765, 0.50], [0.765, 0.50], [0.765, 0.985], [-0.765, 0.985]], 0.026, { us: 0.8 });
  g.pop();
  // Vincos da tampa traseira
  for (const y of [0.62, 0.86]) cx(g, 0, y, -1.617, 1.2, 0.03, 0.014, { bevel: 0.006 });
  barra(g, [-0.765, 0.985, -1.6], [0.765, 0.985, -1.6], 0.0155, { seg: 6 });
  cx(g, 0, 0.75, 0.375, 1.5, 0.5, 0.02, { bevel: 0.003 });

  // Painel com mostradores
  T(VERDE, 0.2);
  g.sheet(1, 5, (u, v) => [(u * 2 - 1) * 0.764, 1.005 + 0.022 * v, mix(0.205, 0.40, v)], { two: true });
  cx(g, 0, 0.935, 0.212, 1.49, 0.145, 0.018, { bevel: 0.006 });
  cx(g, 0, 1.0, 0.2, 1.49, 0.02, 0.035, { bevel: 0.009 });
  g.set(COR.escuro, L.PAINT, 0.7);
  cx(g, 0.02, 0.935, 0.2, 0.5, 0.118, 0.01, { bevel: 0.004 });
  for (const [x, r] of [[0.02, 0.046], [-0.10, 0.026], [0.14, 0.026], [-0.17, 0.026], [0.21, 0.026]]) {
    g.set(COR.pano, L.PAPER, 0.8);
    disco(g, x, 0.935, 0.1935, r, 18, { ry: Math.PI });
    g.set(COR.aco, L.BRUSHED, 0.6, 0.8);
    anel(g, x, 0.935, 0.193, r, 0.0036, { n: 16, seg: 5 });
    g.set(srgb(0x30302c), L.PAINT, 0.7);
    const a = x * 5 + 0.7;
    barra(g, [x, 0.935, 0.1915], [x + Math.cos(a) * r * 0.75, 0.935 + Math.sin(a) * r * 0.75, 0.1915], 0.0016, { seg: 4 });
  }
  // Coluna de direção, alavancas e pedais
  g.set(COR.escuro, L.PAINT, 0.7, 0.3);
  barra(g, [0.36, 0.66, 0.60], [0.36, 1.035, 0.075], 0.017);
  for (const [x, z, y] of [[0.02, -0.02, 0.86], [-0.06, -0.10, 0.78], [-0.12, -0.10, 0.76]]) {
    barra(g, [x, 0.53, z + 0.12], [x, y, z], 0.0085, { seg: 6 });
    g.push(x, y + 0.012, z).ball(0.022, 0.024, 0.022, 10, 7).pop();
  }
  for (const x of [0.48, 0.36, 0.24]) {
    barra(g, [x, 0.70, 0.36], [x, 0.60, 0.345], 0.008, { seg: 5 });
    cx(g, x, 0.592, 0.335, x < 0.3 ? 0.045 : 0.065, 0.012, x < 0.3 ? 0.12 : 0.055, { bevel: 0.004, rx: 0.7 });
  }
  // Bancos
  for (const s of [-1, 1]) {
    g.push(s * 0.36, 0.53, -0.34);
    banco(g, 0.44, 0.44, 0.27, 0.42, { inc: 0.22 });
    g.pop();
  }
  g.push(0, 0.53, -1.02);
  banco(g, 0.88, 0.36, 0.34, 0.34, { inc: 0.16 });
  g.pop();

  // Frente: grade de barras deitadas, faróis, para-lamas, para-choque e guincho
  T(VERDE, 0.35);
  g.push(0, 0, 1.432);
  const cant = [[-0.486, 0.56], [0.486, 0.56], [0.486, 0.955], ...arco(0.44, 0.955, 0.046, 0, HALF, 4).slice(1), [-0.44, 1.001], ...arco(-0.44, 0.955, 0.046, HALF, Math.PI, 4).slice(1)];
  chapa(g, cant, 0.028, { us: 0.8, furos: [...[0.66, 0.725, 0.79, 0.855, 0.92].map((y) => [[-0.235, y - 0.021], [0.235, y - 0.021], [0.235, y + 0.021], [-0.235, y + 0.021]]), circulo(-0.352, 0.845, 0.088, 18), circulo(0.352, 0.845, 0.088, 18)] });
  g.pop();
  g.set(COR.escuro, L.PAINT, 0.9, 0.2);
  cx(g, 0, 0.78, 1.36, 0.56, 0.40, 0.07, { bevel: 0.01 });
  for (const s of [-1, 1]) {
    g.set(COR.aco, L.BRUSHED, 0.5, 0.85);
    anel(g, s * 0.352, 0.845, 1.449, 0.09, 0.011, { n: 22, seg: 6 });
    g.set(COR.aco, L.SMOOTH, 0.2, 0.9).push(s * 0.352, 0.845, 1.44, -HALF, 0, 0).lathe([[0.082, 0, 0.8], [0.06, 0.03, 0.6], [0.02, 0.045, 0.5], [0.001, 0.046, 0.5]], 16).pop();
    g.set(LENTE, L.SMOOTH, 0.14).push(s * 0.352, 0.845, 1.449).ball(0.082, 0.082, 0.02, 18, 8).pop();
    // Lanterna de trás
    g.set(COR.escuro, L.PAINT, 0.8);
    g.push(s * 0.62, 0.70, -1.612, -HALF, 0, 0).cyl(0.05, 0.046, 0.032, 14).pop();
    g.set(srgb(0x8c1d14), L.SMOOTH, 0.3).push(s * 0.62, 0.70, -1.643).ball(0.04, 0.04, 0.012, 12, 6).pop();
    // Para-lama achatado com aba virada
    T(VERDE, 0.5);
    const F = [[0.40, 0.50], [0.455, 0.62], [0.55, 0.77], [0.68, 0.87], [0.86, 0.905], [1.10, 0.908], [1.32, 0.905], [1.50, 0.872], [1.61, 0.78], [1.665, 0.645]], X = [[0.485, 0], [0.62, 0.004], [0.755, 0], [0.785, -0.012], [0.79, -0.045]];
    g.sheet(4, 26, (u, v) => {
      const i = Math.min(F.length - 2, Math.floor(v * (F.length - 1))), f = v * (F.length - 1) - i, p0 = F[Math.max(0, i - 1)], p1 = F[i], p2 = F[i + 1], p3 = F[Math.min(F.length - 1, i + 2)], c = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f ** 3), q = X[Math.round(u * 4)];
      return [s * q[0], c(1) + q[1], c(0)];
    }, { two: true, rect: [0, 0, 0.4, 1.8] });
    // Avental entre para-lama e capô
    g.push(s * 0.487, 0, 0, 0, -HALF, 0);
    chapa(g, [[0.40, 0.56], [1.42, 0.56], [1.42, 0.90], [0.40, 0.90]], 0.014);
    g.pop();
    T(COR.escuro, 0.75, 0.85, 0.2);
    cx(g, s * 0.34, 0.53, 1.58, 0.07, 0.10, 0.18, { bevel: 0.008 });
    // Gancho de reboque
    g.set(COR.ferro, L.RUST, 0.9, 0.3);
    tubo(g, [[s * 0.34, 0.60, 1.66], [s * 0.34, 0.60, 1.73], [s * 0.34, 0.55, 1.75], [s * 0.34, 0.51, 1.72]], 0.011, { n: 9, seg: 6 });
    cx(g, s * 0.52, 0.50, -1.66, 0.34, 0.09, 0.05, { bevel: 0.01 });
  }
  T(VERDE, 0.62, 0.8);
  cx(g, 0, 0.535, 1.665, 1.46, 0.13, 0.042, { bevel: 0.012 });
  g.set(COR.ferro, L.BRUSHED, 0.9, 0.5);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) parafuso(g, x, 0.535, 1.688, 0.012);
  eixo(g, 0, 0.635, 1.575, 0.035, 0.4, 10);
  for (const s of [-1, 1]) eixo(g, s * 0.19, 0.635, 1.575, 0.07, 0.014, 14);
  g.push(0.175, 0.635, 1.575, 0, 0, HALF).set(COR.corda, L.ROPE, 1).tube(Array.from({ length: 90 }, (_, i) => {
    const a = i * 0.7, r = 0.05 + (i % 45 > 22 ? 0.006 : 0);
    return [Math.cos(a) * r, (Math.abs(((i / 45) % 2) - 1)) * 0.34, Math.sin(a) * r];
  }), 0.0085, 5, { us: 0.4, vs: 5 }).pop();
  // Placa da expedição
  g.set(CREME, L.PAINT, 0.7);
  cx(g, -0.46, 0.675, 1.672, 0.30, 0.10, 0.008, { bevel: 0.003 });

  // Motor de quatro cilindros
  const M = (c, r = 0.9, m = 0.3) => g.set(st.velho ? [0, 1, 2].map((i) => mix(c[i], COR.ferrugem[i], 0.45)) : c, st.velho ? L.RUST : L.PAINT, r, m);
  M(srgb(0x5d6a5a));
  cx(g, 0.02, 0.68, 0.83, 0.26, 0.26, 0.56, { bevel: 0.014 });
  M(srgb(0x4c5250));
  cx(g, 0.02, 0.83, 0.83, 0.24, 0.07, 0.58, { bevel: 0.012 });
  cx(g, 0.02, 0.56, 0.84, 0.20, 0.10, 0.48, { bevel: 0.02 });
  for (let i = 0; i < 4; i++) {
    const z = 0.63 + i * 0.135;
    M(COR.ferro);
    g.push(0.02, 0.86, z).cyl(0.018, 0.016, 0.02, 6).pop();
    if (!st.vela) continue;
    g.set(srgb(0xe8e4da), L.SMOOTH, 0.3).push(0.02, 0.875, z).cyl(0.009, 0.007, 0.04, 8).pop();
    g.set(COR.escuro, L.PLASTIC, 0.8);
    tubo(g, [[0.02, 0.915, z], [0.05, 0.95, z], [0.15, 0.90, z - 0.02], [0.18, 0.80, 0.72]], 0.0055, { n: 10, seg: 5 });
  }
  M(srgb(0x6a4f3c));
  tubo(g, [[-0.12, 0.72, 1.05], [-0.19, 0.72, 1.04], [-0.20, 0.70, 0.83], [-0.20, 0.66, 0.62], [-0.28, 0.52, 0.66]], 0.028, { n: 14 });
  M(COR.escuro);
  g.push(-0.26, 0.74, 0.92).cyl(0.085, 0.085, 0.13, 14).pop();
  tubo(g, [[-0.24, 0.89, 0.92], [-0.16, 0.92, 0.88], [-0.09, 0.88, 0.84], [-0.09, 0.80, 0.82]], 0.026, { n: 10 });
  g.push(0.19, 0.66, 0.72).cyl(0.032, 0.026, 0.16, 10).pop();
  // Ventoinha, polias, mangueira e radiador
  g.set(COR.ferro, L.PAINT, 0.8, 0.4);
  g.push(0.02, 0.74, 1.14, HALF, 0, 0).cyl(0.055, 0.055, 0.03, 14).pop();
  g.push(0.02, 0.58, 1.14, HALF, 0, 0).cyl(0.07, 0.07, 0.03, 14).pop();
  g.push(0.17, 0.70, 1.14, HALF, 0, 0).cyl(0.038, 0.038, 0.03, 12).pop();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    g.push(0.02, 0.74, 1.20, 0, 0, a).push(0.11, 0, 0, 0.5, 0, 0).box(0.17, 0.075, 0.006, { bevel: 0.002 }).pop().pop();
  }
  if (st.correia) {
    g.set(srgb(0x232221), L.PLASTIC, 0.9);
    tubo(g, [[0.076, 0.75, 1.155], [0.02, 0.797, 1.155], [-0.035, 0.75, 1.155], [-0.05, 0.60, 1.155], [-0.02, 0.51, 1.155], [0.07, 0.52, 1.155], [0.15, 0.64, 1.155], [0.207, 0.69, 1.155], [0.19, 0.735, 1.155]], 0.009, { n: 40, seg: 5, fecha: 1 });
  }
  g.set(COR.escuro, L.PLASTIC, 0.9);
  tubo(g, [[0.02, 0.87, 1.06], [0.02, 0.93, 1.12], [0.04, 0.95, 1.24], [0.06, 0.94, 1.33]], 0.022, { n: 10 });
  // Bandeja e bateria
  M(COR.escuro);
  cx(g, 0.32, 0.655, 0.6, 0.20, 0.014, 0.27, { bevel: 0.003 });
  if (st.bateria) {
    g.set(srgb(0x24262a), L.PLASTIC, 0.6);
    cx(g, 0.32, 0.755, 0.6, 0.17, 0.18, 0.24, { bevel: 0.01 });
    g.set(srgb(0xd9b13a), L.PAINT, 0.7);
    cx(g, 0.32, 0.76, 0.6, 0.173, 0.05, 0.243, { bevel: 0.008 });
    g.set(COR.aco, L.BRUSHED, 0.6, 0.8);
    for (const z of [0.52, 0.68]) g.push(0.32, 0.845, z).cyl(0.012, 0.011, 0.022, 8).pop();
    g.set(srgb(0x8c1d14), L.PLASTIC, 0.7);
    tubo(g, [[0.32, 0.866, 0.52], [0.30, 0.90, 0.48], [0.20, 0.84, 0.50], [0.17, 0.70, 0.60]], 0.0085, { n: 10, seg: 5 });
    g.set(COR.escuro, L.PLASTIC, 0.7);
    tubo(g, [[0.32, 0.866, 0.68], [0.36, 0.90, 0.72], [0.44, 0.78, 0.76], [0.46, 0.62, 0.78]], 0.0085, { n: 10, seg: 5 });
  }

  // Quadro do para-brisa, com o montante do meio e limpadores
  T(VERDE, 0.3);
  g.push(0, 1.03, 0.30, -0.13, 0, 0);
  const q = [[-0.70, 0.0, 0], [-0.70, 0.55, 0], [-0.655, 0.60, 0], [0.655, 0.60, 0], [0.70, 0.55, 0], [0.70, 0.0, 0]];
  tubo(g, q, 0.0175, { reto: 1, seg: 7 });
  barra(g, [-0.70, 0.035, 0], [0.70, 0.035, 0], 0.016);
  barra(g, [0, 0.03, 0], [0, 0.60, 0], 0.010);
  g.set(COR.escuro, L.PAINT, 0.8, 0.3);
  for (const s of [-1, 1]) {
    barra(g, [s * 0.34, 0.595, 0.02], [s * 0.40, 0.34, 0.012], 0.004, { seg: 4 });
    cx(g, s * 0.40, 0.33, 0.008, 0.008, 0.24, 0.008, { bevel: 0.002, rz: s * -0.22 });
    // Borboletas de fixar
    g.push(s * 0.72, 0.02, 0).ball(0.018, 0.026, 0.018, 8, 6).pop();
  }
  // Retrovisor
  tubo(g, [[0.70, 0.12, 0], [0.80, 0.16, 0.01], [0.84, 0.24, 0.01]], 0.006, { n: 8, seg: 5 });
  g.push(0.85, 0.29, 0.012, 0, 0.12, 0);
  cx(g, 0, 0, 0.006, 0.12, 0.09, 0.012, { bevel: 0.006 });
  g.set(srgb(0xaebcc4), L.PLASTIC, 0.12, 0.95);
  cx(g, 0, 0, -0.003, 0.108, 0.078, 0.006, { bevel: 0.002 });
  g.pop().pop();

  // Traseira: estepe à direita, galão à esquerda; pá e machado na lateral
  g.push(-0.36, 0.80, -1.72, 0, HALF, 0);
  const R = jipeRoda(st);
  g.add(R);
  g.pop();
  g.set(COR.ferro, L.PAINT, 0.9, 0.3);
  cx(g, 0.40, 0.60, -1.70, 0.40, 0.02, 0.18, { bevel: 0.004 });
  galao(g, 0.40, 0.61, -1.70, 0.34, 0.44, 0.15);
  g.set(COR.couro, L.LEATHER, 1);
  cx(g, 0.40, 0.84, -1.70, 0.36, 0.03, 0.165, { bevel: 0.004 });
  g.push(0.797, 0.90, -1.12, HALF, 0, 0).set(COR.madeira, L.GRAIN, 1).cyl(0.016, 0.015, 0.92, 8).pop();
  g.set(COR.ferro, L.BRUSHED, 0.9, 0.5);
  g.push(0.80, 0.90, -1.22, 0, 0, 0);
  chapa(g.push(0, 0, 0, 0, -HALF, 0), [[-0.26, -0.03], [-0.03, -0.10], [0.03, -0.08], [0.03, 0.08], [-0.03, 0.10], [-0.26, 0.03]], 0.007);
  g.pop().pop();
  g.set(COR.couro, L.LEATHER, 1);
  for (const z of [-1.05, -0.45]) cx(g, 0.80, 0.90, z, 0.026, 0.05, 0.025, { bevel: 0.004 });
  // Rodas que faltam: aro nu com o cubo no toco
  for (const i of st.semRoda || []) {
    const s = i % 2 ? -1 : 1, z = i < 2 ? ef : er;
    g.push(s * bit, JIPE.r, z);
    aro(g, 0.205, JIPE.lar, { cor: srgb(0x8c7a58), layer: L.RUST });
    g.pop();
    // Toco que segura o eixo
    g.set(COR.casca, L.BARK, 1).push(s * (bit - 0.16), -0.06, z).cyl(0.13, 0.12, 0.36, 10, { us: 2, capMat: [COR.madeira, L.RINGS, 1] }).pop();
  }
  if (st.velho) {
    // Anos parado: folhas e areia acumuladas no assoalho, musgo na lataria e cipó subindo por tudo
    g.set(srgb(0x7a6a48), L.ROCK, 1.2);
    for (const [x, z, r, h] of [[0.5, -0.6, 0.2, 0.05], [-0.42, -1.2, 0.26, 0.07], [-0.55, 0.1, 0.18, 0.05], [0.1, -1.4, 0.24, 0.06]]) g.push(x, 0.53, z).ball(r, h, r * 0.8, 10, 6).pop();
    g.set(srgb(0x4f6a2c), L.PILE, 1.2);
    for (const [x, y, z, a, b, rz] of [[0.42, 1.045, 1.10, 0.17, 0.24, -0.05], [-0.30, 1.05, 0.62, 0.14, 0.20, 0.04], [0.66, 0.905, 1.28, 0.10, 0.22, 0], [-0.66, 0.905, 0.86, 0.10, 0.28, 0], [0.765, 0.995, -1.42, 0.04, 0.20, 0], [-0.765, 0.995, -0.98, 0.04, 0.24, 0]]) g.push(x, y, z, 0, 0, rz).ball(a, 0.014, b, 12, 5).pop();
    cipo(g, [[0.98, -0.02, -1.55], [0.90, 0.34, -1.42], [0.815, 0.72, -1.30], [0.79, 1.02, -1.12], [0.60, 1.04, -0.92], [0.42, 0.90, -0.70], [0.44, 1.08, -0.52], [0.40, 1.10, -0.20]], 34, 3);
    cipo(g, [[-0.96, -0.02, 1.72], [-0.88, 0.40, 1.70], [-0.72, 0.86, 1.52], [-0.40, 1.03, 1.30], [-0.10, 1.09, 0.92], [0.18, 1.10, 0.60], [0.36, 1.12, 0.38], [0.45, 1.36, 0.27], [0.30, 1.66, 0.23], [-0.05, 1.67, 0.23], [-0.42, 1.665, 0.23]], 52, 8);
    cipo(g, [[-0.95, 0, -0.30], [-0.86, 0.36, -0.22], [-0.80, 0.70, -0.06], [-0.79, 0.98, 0.16], [-0.70, 1.20, 0.26], [-0.69, 1.52, 0.23]], 26, 5);
    cipo(g, [[0.30, 0.10, 1.95], [0.34, 0.50, 1.78], [0.20, 0.72, 1.66], [0.10, 0.98, 1.58], [0.24, 1.07, 1.24]], 20, 12);
  }
  return g;
}
// Cipó que cresceu por cima: caule fino e folhas em pares, viradas para fora
function cipo(g, P, n, semente) {
  const Q = spline(P, n + 1), r = sorte(semente), c = srgb(0x5d8037);
  g.set(srgb(0x5b5a34), L.BARK, 1).tube(Q, (t) => 0.0095 * (1 - t * 0.7), 5, { us: 0.3, vs: 5 });
  for (let i = 2; i <= n; i++) for (const s of [-1, 1]) {
    if (r() < 0.16) continue;
    const p = Q[i], q = Q[Math.max(0, i - 1)], d = norm([p[0] - q[0], p[1] - q[1], p[2] - q[2]]), up = Math.abs(d[1]) > 0.8 ? [Math.sign(p[0]) || 1, 0, 0] : [0, 1, 0], L0 = norm(cross(d, up)), N = norm(cross(L0, d)), k = 0.055 + r() * 0.05, w = k * 0.42, a = 0.25 + r() * 0.5, tint = 0.72 + r() * 0.5;
    const dir = norm([0, 1, 2].map((j) => L0[j] * s + d[j] * (0.3 + r() * 0.4) + N[j] * a)), lado = norm(cross(dir, N)), face = norm(cross(lado, dir));
    g.set(c.map((v) => v * tint), L.LEAF, 0.9).sheet(2, 3, (u, v) => {
      const e = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.06)) ** 0.7 * w * (u * 2 - 1), h = -Math.abs(u * 2 - 1) * w * -0.5 - v * v * k * 0.3;
      return [0, 1, 2].map((j) => p[j] + dir[j] * v * k * 1.5 + lado[j] * e + face[j] * h);
    }, { two: true, rect: [0.1, 0.1, 0.5, 0.6] });
  }
}
// Galão de combustível: caixa com vincos em X, três alças e bocal
export function galao(g, x, y, z, w = 0.34, h = 0.44, d = 0.15, cor = srgb(0x7a2e22)) {
  g.push(x, y, z).set(cor, L.PLASTIC, 0.85, 0.12);
  cx(g, 0, h * 0.46, 0, w, h * 0.92, d, { bevel: 0.03 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) barra(g, [-w * 0.34, h * (k > 0 ? 0.14 : 0.72), s * (d / 2 - 0.002)], [w * 0.34, h * (k > 0 ? 0.72 : 0.14), s * (d / 2 - 0.002)], 0.009, { seg: 5 });
  for (const k of [-0.035, 0, 0.035]) tubo(g, [[-w * 0.24, h * 0.9, k], [-w * 0.20, h * 0.99, k], [w * 0.10, h * 0.99, k], [w * 0.14, h * 0.9, k]], 0.007, { n: 10, seg: 5 });
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.5).push(w * 0.32, h * 0.88, 0, 0, 0, -0.35).cyl(0.026, 0.024, 0.06, 10).pop();
  return g.pop();
}

// ---- Carrinho de rolimã ----
export const ROLIMA = { ef: 0.44, er: -0.46, bit: 0.31, r: 0.046, alt: 0.125 };
// Rolamento de aço: anel de fora, anel de dentro e esferas. No eixo x
export function rolamento(g, x, y, z) {
  const r = ROLIMA.r;
  g.push(x, y, z, 0, 0, HALF).set(COR.aco, L.BRUSHED, 0.5, 0.85);
  g.lathe([[r - 0.012, -0.012], [r - 0.002, -0.012], [r, -0.009], [r, 0.009], [r - 0.002, 0.012], [r - 0.012, 0.012]], 18, { us: 3 });
  g.lathe([[0.012, -0.012, 0.8], [0.021, -0.012], [0.021, 0.012], [0.012, 0.012, 0.8]], 14, { us: 2 });
  g.set(COR.escuro, L.PAINT, 0.7, 0.3).lathe([[0.02, -0.004], [r - 0.011, -0.004], [r - 0.011, 0.004], [0.02, 0.004]], 14);
  g.set(COR.aco, L.SMOOTH, 0.15, 0.95);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.push(Math.cos(a) * 0.0275, 0, Math.sin(a) * 0.0275).ball(0.0068, 0.0068, 0.0068, 6, 5).pop();
  }
  return g.pop();
}
// Eixo de madeira com um rolamento em cada ponta
function eixoRolima(g, z) {
  const y = ROLIMA.r, b = ROLIMA.bit;
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, y + 0.012, z, b * 2 - 0.05, 0.056, 0.06, { bevel: 0.006, us: 2 });
  g.set(COR.escura, L.GRAIN, 1);
  for (const s of [-1, 1]) {
    eixo(g, s * (b - 0.005), y, z, 0.0125, 0.07, 9);
    rolamento(g, s * b, y, z);
    g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
    barra(g, [s * (b + 0.024), y - 0.018, z], [s * (b + 0.024), y + 0.018, z], 0.0025, { seg: 4 });
    g.set(COR.escura, L.GRAIN, 1);
  }
}
export function rolimaCorpo() {
  const g = new Geo(), y = ROLIMA.alt;
  // Tábua de sentar: três ripas largas e duas travessas
  for (const [x, c, z0, z1] of [[-0.125, 0.98, -0.64, 0.40], [0, 1.1, -0.66, 0.62], [0.125, 0.9, -0.63, 0.41]]) {
    g.set(COR.madeira.map((v) => v * c), L.PLANK, 1);
    cx(g, x, y, (z0 + z1) / 2, 0.121, 0.024, z1 - z0, { bevel: 0.005, us: 1.5, ou: x * 4 });
  }
  g.set(COR.escura, L.GRAIN, 1);
  for (const z of [-0.46, 0.02, 0.33]) cx(g, 0, y - 0.03, z, 0.36, 0.036, 0.06, { bevel: 0.005, us: 2 });
  eixoRolima(g, ROLIMA.er);
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, y - 0.05, ROLIMA.er, 0.34, 0.04, 0.07, { bevel: 0.004 });
  // Encosto baixo e almofada de couro
  for (const s of [-1, 1]) barra(g, [s * 0.15, y, -0.60], [s * 0.155, y + 0.24, -0.67], 0.015);
  g.set(COR.madeira, L.PLANK, 1);
  cx(g, 0, y + 0.20, -0.645, 0.38, 0.09, 0.02, { bevel: 0.005, us: 1.6, rx: -0.28 });
  g.set(COR.couro, L.LEATHER, 1);
  cx(g, 0, y + 0.026, -0.36, 0.32, 0.034, 0.34, { bevel: 0.015, us: 5 });
  // Freio de alavanca com sola de borracha, do lado direito
  g.set(COR.escura, L.GRAIN, 1);
  barra(g, [-0.205, 0.05, -0.30], [-0.215, 0.36, -0.12], 0.015);
  g.set(COR.borracha, L.PLASTIC, 1);
  cx(g, -0.203, 0.036, -0.31, 0.05, 0.03, 0.08, { bevel: 0.006, rx: 0.3 });
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
  for (const [x, z] of [[0, 0.44], [-0.125, 0.33], [0.125, 0.33], [-0.125, -0.46], [0.125, -0.46], [0, -0.46]]) parafuso(g, x, y + 0.014, z, 0.011, -HALF);
  amarra(g, 0, y - 0.03, 0.18, 0.055, { n: 3, rx: HALF });
  return g;
}
// Eixo da frente, que gira com os pés; a corda sai das pontas
export function rolimaEixo() {
  const g = new Geo();
  g.push(0, 0, -ROLIMA.ef);
  eixoRolima(g, ROLIMA.ef);
  g.set(COR.madeira, L.GRAIN, 1);
  cx(g, 0, ROLIMA.r + 0.055, ROLIMA.ef, 0.60, 0.03, 0.075, { bevel: 0.006, us: 2 });
  g.set(COR.borracha, L.PLASTIC, 1);
  for (const s of [-1, 1]) {
    cx(g, s * 0.22, ROLIMA.r + 0.075, ROLIMA.ef, 0.13, 0.012, 0.085, { bevel: 0.004 });
    amarra(g, s * 0.285, ROLIMA.r + 0.055, ROLIMA.ef, 0.03, { n: 3, rz: HALF, ch: 1.5 });
  }
  return g.pop();
}

// ---- Trenó ----
export const TRENO = { bit: 0.29, alt: 0.27, f: 0.86, t: -0.86 };
export function trenoCorpo() {
  const g = new Geo(), h = TRENO.alt;
  for (const s of [-1, 1]) {
    // Patim: tábua que sobe em curva na frente, com sola de ferro
    const P = [[-0.95, 0.03], [-0.6, 0.012], [0, 0.012], [0.5, 0.012], [0.78, 0.03], [0.98, 0.10], [1.12, 0.22], [1.18, 0.36], [1.14, 0.46]], n = 26, at = (t) => {
      const k = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)), f = k - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], r = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3);
      return [r(0), r(1)];
    }, X = s * TRENO.bit, fita = (dy, w, th, cor, layer, rough, met) => {
      g.set(cor, layer, rough, met);
      const A = [];
      for (let i = 0; i <= n; i++) A.push(at(i / n));
      for (const [lx, nx] of [[1, 1], [-1, -1]]) g.sheet(n, 1, (u, v) => {
        const p = A[Math.round(u * n)];
        return [X + (lx * w) / 2, p[1] + dy + (v - 0.5) * th, p[0]];
      }, { normal: () => [nx, 0, 0], vira: 1, rect: [0, 0, 2.2, 0.1] });
      for (const k of [1, -1]) g.sheet(n, 1, (u, v) => {
        const p = A[Math.round(u * n)];
        return [X + (v - 0.5) * w, p[1] + dy + (k * th) / 2, p[0]];
      }, { normal: (q, m) => (m[1] * k < 0 ? m.map((e) => -e) : m), vira: 1, rect: [0, 0, 2.2, 0.1] });
    };
    fita(0.032, 0.036, 0.055, COR.madeira, L.GRAIN, 1, 0);
    fita(0.002, 0.040, 0.008, COR.ferro, L.BRUSHED, 0.7, 0.6);
    // Pés e longarina
    for (const z of [-0.72, -0.2, 0.32, 0.76]) {
      g.set(COR.casca, L.BARK, 1);
      barra(g, [X, 0.05, z], [X * 0.94, h - 0.02, z], 0.0165, { us: 1 });
      amarra(g, X, 0.062, z, 0.026, { n: 3 });
      amarra(g, X * 0.94, h - 0.02, z, 0.032, { n: 3, rx: HALF });
    }
    g.set(COR.casca, L.BARK, 1);
    tubo(g, [[X * 0.94, h, -0.98], [X * 0.94, h, -0.4], [X * 0.94, h, 0.4], [X * 0.92, h + 0.02, 0.9], [X * 0.98, 0.455, 1.12]], 0.018, { us: 1 });
    // Encosto e corrimão de trás
    tubo(g, [[X * 0.94, h, -0.80], [X * 0.96, h + 0.26, -0.90], [X * 0.92, h + 0.52, -1.0]], 0.0165, { us: 1, n: 10 });
    barra(g, [X * 0.94, h + 0.30, -0.915], [X * 0.94, h + 0.02, -0.38], 0.012, { us: 1 });
  }
  g.set(COR.casca, L.BARK, 1);
  barra(g, [-0.31, h + 0.52, -1.0], [0.31, h + 0.52, -1.0], 0.017, { us: 1 });
  barra(g, [-0.30, 0.445, 1.13], [0.30, 0.445, 1.13], 0.017, { us: 1 });
  for (const z of [-0.95, -0.72, -0.2, 0.32, 0.76]) barra(g, [-0.31, h + 0.018, z], [0.31, h + 0.018, z], 0.0145, { us: 1 });
  // Ripas do assento, amarradas
  for (let i = 0; i < 5; i++) {
    const x = -0.22 + i * 0.11;
    g.set(COR.madeira.map((v) => v * (0.86 + ((i * 7) % 5) * 0.06)), L.PLANK, 1);
    cx(g, x, h + 0.042, -0.1, 0.092, 0.016, 1.72, { bevel: 0.004, us: 1.4, ou: i });
  }
  for (const z of [-0.72, 0.32, 0.76]) for (const x of [-0.165, 0.055, 0.165]) amarra(g, x, h + 0.03, z, 0.026, { n: 2, rz: 0.4, rx: HALF });
  // Pele no assento, com a borda irregular
  g.set(srgb(0x8d6f50), L.FUR, 1).sheet(12, 12, (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, k = 1 - 0.10 * Math.sin(Math.atan2(b, a) * 7) * Math.max(Math.abs(a), Math.abs(b));
    return [a * 0.28 * k, h + 0.066 + 0.018 * (1 - a * a) * (1 - b * b) - 0.05 * cl(Math.abs(a) - 0.86) * 5, -0.32 + b * 0.40 * k];
  }, { two: true, rect: [0, 0, 1.6, 2.2] });
  corda(g, [-0.28, 0.45, 1.13], [0.28, 0.45, 1.13], 0.008, 0.10);
  rolo(g, 0, h + 0.06, 0.55, 0.12, 4, 0.011);
  return g;
}
