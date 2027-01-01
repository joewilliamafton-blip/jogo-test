// Modelos do que leva às alturas: escada de mão, escada de corda, degraus pregados no tronco e ponte de corda.
// Cada um é feito sob medida. Origem na beirada do piso (ou na primeira ponta da ponte), +z para fora, y para cima.
import { Geo } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { COR, amarra, caibro, h01, tora, varia } from './house-kit.js';

export const PASSO = 0.30; // entre um degrau e outro
export const MAO = { incl: 1 / 6, fora: 0.055, larg: 0.215, acima: 0.42 }; // escada de mão: inclinação, folga da beirada, meia largura e o que sobra acima do piso
export const CORDA = { fora: 0.10, larg: 0.20 };
export const PONTE = { larg: 0.43, mao: 0.92 };

const corda = (g, P, r = 0.014, seg = 5) => g.set(COR.corda, L.ROPE, 1).tube(P, r, seg, { us: 1, vs: 3.2 });
const pau = (g, a, b, r, k) => {
  g.set(varia(COR.casca, 0.95 + 0.3 * h01(a[1], b[0], k)), L.BARK, 1);
  const m = [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + (h01(a[i], b[i], k + i) - 0.5) * r * 0.7);
  g.tube([a, m, b], (t) => r * (1 - 0.14 * t), 7, { us: 0.8, vs: 1.4, cap0: true, cap1: true, capMat: [[0.45, 0.30, 0.16], L.RINGS, 1] });
};

// Escada de mão encostada na beirada: alt = do piso até onde ela pisa
export function escadaMao(alt) {
  const g = new Geo(), z = (y) => MAO.fora - MAO.incl * y, pe = -alt - 0.12;
  for (const s of [1, -1]) pau(g, [s * (MAO.larg + 0.015), pe, z(pe)], [s * MAO.larg, MAO.acima, z(MAO.acima)], 0.036, 7 + s);
  for (let k = 0, y = 0; y > -alt + 0.14; k++, y = -PASSO * k) {
    pau(g, [-MAO.larg - 0.07, y, z(y)], [MAO.larg + 0.07, y + 0.004 * (h01(k, 3) - 0.5), z(y)], 0.0195, 20 + k);
    for (const s of [1, -1]) g.push(s * MAO.larg, y, z(y), 0, 0, Math.PI / 2 - 0.2 * s), amarra(g, 0, 0, 0, 0.030, 0.042, 0.055), g.pop();
  }
  // Presa na beirada do piso
  for (const s of [1, -1]) corda(g, [[s * MAO.larg, -0.05, z(-0.05) + 0.04], [s * (MAO.larg + 0.05), -0.03, 0.02], [s * (MAO.larg + 0.03), 0.018, -0.10], [s * (MAO.larg - 0.02), 0.018, -0.12], [s * (MAO.larg - 0.05), -0.03, 0.02], [s * MAO.larg, -0.05, z(-0.05) + 0.042]], 0.011);
  return g.build();
}

// Escada de corda pendurada: alt = do piso até a ponta de baixo
export function escadaCorda(alt) {
  const g = new Geo(), z = CORDA.fora, w = CORDA.larg;
  // Travessa deitada no piso, onde as cordas dão a volta
  pau(g, [-0.44, 0.038, -0.13], [0.44, 0.042, -0.13], 0.036, 5);
  for (const s of [1, -1]) {
    const P = [[s * w, 0.05, -0.17], [s * w, 0.084, -0.13], [s * w, 0.066, -0.06], [s * w, 0.030, 0.035], [s * w, -0.06, z]];
    for (let y = -0.30, k = 0; y > -alt; y -= PASSO, k++) P.push([s * (w + 0.006 * Math.sin(k * 2.1 + s)), y, z + 0.006 * Math.cos(k * 1.7)]);
    P.push([s * (w - 0.01), -alt, z + 0.02]);
    corda(g, P, 0.0125);
    // Ponta desfiada
    corda(g, [[s * (w - 0.01), -alt + 0.02, z + 0.02], [s * (w - 0.015), -alt - 0.05, z + 0.022]], 0.022, 6);
  }
  for (let y = -PASSO, k = 0; y > -alt + 0.1; y -= PASSO, k++) {
    pau(g, [-w - 0.06, y, z], [w + 0.06, y, z], 0.0195, 40 + k);
    for (const s of [1, -1]) g.push(s * w, y, z), amarra(g, 0, 0, 0, 0.028, 0.028, 0.04), g.pop();
  }
  return g.build();
}

// Degraus pregados na casca. F(y) -> [x, z, giro, para fora] do lugar do degrau na altura y; origem na base do tronco
export function degraus(Y, F, g = new Geo()) {
  Y.forEach((y, k) => {
    const [x, z, a] = F(y), w = 0.48 + 0.05 * h01(k, 7), t = (h01(k, 8) - 0.5) * 0.05;
    g.push(x, y, z, 0, a, 0);
    caibro(g, 0, 0, 0.022, w, 0.082, 0.044, 0.95, 0, t);
    // Pregos
    g.set(COR.acoE, L.STEEL, 1, 0.7);
    for (const s of [1, -1]) g.push(s * 0.10, 0.006 * s, 0.046, Math.PI / 2, 0, 0).cyl(0.011, 0.011, 0.008, 7).pop();
    g.pop();
  });
  return g.build();
}

// Retrato de cada um para a tela de construir
export function retrato(k) {
  if (k === 'escadaMao') return escadaMao(2.3);
  if (k === 'escadaCorda') return escadaCorda(2.3);
  if (k === 'ponte') return ponte(4.2, 0, [0, 0]);
  const g = new Geo();
  g.set(varia(COR.casca, 1.1), L.BARK, 1).tube([[0, -0.2, 0], [0.03, 0.9, 0], [0, 2.1, 0]], (t) => 0.24 - 0.05 * t, 14, { us: 2, vs: 0.8, cap0: true, cap1: true, capMat: [[0.45, 0.30, 0.16], L.RINGS, 1] });
  return degraus([0.15, 0.55, 0.95, 1.35, 1.75], () => [0, 0.21, 0], g);
}

// Curva da ponte: vão D na horizontal, desnível dy. Devolve a altura do piso a s do começo
export const barriga = (D) => Math.min(1.1, 0.045 * D + 0.04);
export const curva = (D, dy, s) => dy * (s / D) - 4 * barriga(D) * (s / D) * (1 - s / D);
// solo: [começo, fim] plantados no chão (senão, na beirada de um piso)
export function ponte(D, dy, solo) {
  const g = new Geo(), W = PONTE.larg, H = PONTE.mao, y = (s) => curva(D, dy, s), n = Math.max(4, Math.round(D / 0.245)), passo = D / n, N = Math.max(8, Math.round(D / 0.7));
  const mao = (s) => y(s) + H - 0.16 * 4 * (s / D) * (1 - s / D), P = (f, x) => Array.from({ length: N + 1 }, (_, i) => [x(i / N), f((i / N) * D), (i / N) * D]);
  for (const s of [1, -1]) {
    corda(g, P((d) => y(d) - 0.045, () => s * (W - 0.09)), 0.019);
    corda(g, P(mao, (u) => s * (W + 0.05 - 0.03 * Math.sin(u * Math.PI))), 0.017);
  }
  // Tábuas, cada uma um pouco diferente da outra
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * passo, k = h01(i, 61), a = Math.atan2(y(s + 0.05) - y(s - 0.05), 0.1), w = W * 2 - 0.02 + 0.05 * h01(i, 62);
    g.push((h01(i, 63) - 0.5) * 0.03, y(s) - 0.016, s, -a, (h01(i, 64) - 0.5) * 0.05, 0);
    g.set(varia(k > 0.8 ? COR.tabuaE : COR.tabua, 0.72 + 0.45 * k), L.GRAIN, 1);
    const c = g.count;
    g.push(0, 0, 0, 0, 0, Math.PI / 2).box(0.032, w, passo - 0.030 - 0.02 * h01(i, 65), { bevel: 0.005, us: 1, ou: k * 3, ov: h01(i, 66) * 3 }).pop();
    for (let q = c; q < g.count; q++) g.u[q * 2] *= 1.9, g.u[q * 2 + 1] *= 0.42;
    for (const q of [1, -1]) g.push(q * (W - 0.09), -0.004, 0, 0, Math.PI / 2, 0), amarra(g, 0, 0, 0, 0.040, 0.030, 0.05), g.pop();
    g.pop();
  }
  // Cordas em pé, do piso ao corrimão, em ziguezague
  const m = Math.max(2, Math.round(D / 0.85));
  for (let i = 0; i < m; i++) for (const s of [1, -1]) {
    const a = ((i + 0.1) / m) * D, b = ((i + 0.55) / m) * D, c = ((i + 1) / m) * D;
    corda(g, [[s * (W - 0.03), y(a) - 0.02, a], [s * (W + 0.03), mao(b), b], [s * (W - 0.03), y(c) - 0.02, c]], 0.0085, 4);
  }
  // Esteios nas pontas
  [[0, -1], [D, 1]].forEach(([s, f], e) => {
    const Y = y(s), z = s + f * (solo[e] ? 0.10 : 0.04);
    for (const q of [1, -1]) {
      const x = q * (W + 0.07);
      tora(g, [x, Y - (solo[e] ? 0.75 : 0.30), z], [x + q * 0.01, Y + H + 0.20, z + f * 0.02], solo[e] ? 0.068 : 0.050, 3 + q + e);
      for (const [h, r] of [[H, 0.060], [-0.045, 0.060]]) g.push(x, Y + h, z, 0, 0, Math.PI / 2), amarra(g, 0, 0, 0, solo[e] ? 0.078 : r, solo[e] ? 0.078 : r, 0.10), g.pop();
      corda(g, [[q * (W - 0.09), Y - 0.045, s], [x, Y - 0.045, z]], 0.019);
      // No chão, a corda segue até uma estaca atrás
      if (solo[e]) {
        corda(g, [[x, Y + H, z], [x + q * 0.10, Y + 0.02, z + f * 0.85]], 0.015);
        tora(g, [x + q * 0.10, Y - 0.35, z + f * 0.80], [x + q * 0.11, Y + 0.16, z + f * 0.92], 0.035, 9 + q);
      }
    }
    // Soleira
    if (solo[e]) caibro(g, 0, Y - 0.02, s + f * 0.10, W * 2 + 0.10, 0.05, 0.20);
  });
  return g.build();
}
