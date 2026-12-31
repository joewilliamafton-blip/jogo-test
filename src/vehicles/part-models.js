// Peças de conserto e veículos que cabem nas costas: modelos da mão, do chão e dos ícones. Origem na pegada, +y para cima.
import { Geo } from '../utils/geo.js';
import { L, srgb, TAU, HALF, COR, mix, cx, barra, tubo, pneu, aro, parafuso } from './kit.js';
import { galao, rolamento } from './models-land.js';
import { planadorDobrado } from './models-ar.js';
import { inteiro } from './models.js';

const PRETO = srgb(0x232426), LOUCA = srgb(0xe9e4d6), CHUMBO = srgb(0x9aa0a4), VERMELHO = srgb(0xa8322a), NOGAL = srgb(0x7a4e2c), CLARA = srgb(0xb98a56);
const P = {};
// Dois rolamentos: um deitado e outro encostado nele
P.rolamento = () => {
  const g = new Geo();
  g.push(0, 0.013, 0, 0, 0, HALF);
  rolamento(g, 0, 0, 0);
  g.pop().push(0.030, 0.049, 0.052, 0.32, 0.5, 0);
  rolamento(g, 0, 0, 0);
  return g.pop();
};
// Pneu montado no aro, deitado
P.pneu = () => {
  const g = new Geo();
  g.push(0, 0.086, 0, 0, 0, HALF);
  pneu(g, 0.355, 0.17, 0.205, { garras: 22, seg: 24 });
  aro(g, 0.205, 0.17, { cor: srgb(0xb3a888), layer: L.PAINT });
  return g.pop();
};
// Vela de ignição: terminal, louça com anéis, sextavado, rosca e os dois eletrodos
P.vela = () => {
  const g = new Geo();
  g.set(COR.latao, L.BRUSHED, 0.5, 0.9).push(0, 0.072, 0).cyl(0.0052, 0.0046, 0.013, 10).pop();
  g.set(LOUCA, L.SMOOTH, 0.18).lathe([[0.0108, 0.002], [0.0104, 0.018], [0.0118, 0.021], [0.0100, 0.0245], [0.0114, 0.028], [0.0096, 0.0315], [0.0108, 0.035], [0.0090, 0.0385], [0.0072, 0.060], [0.0060, 0.072], [0.001, 0.0725]], 16, { us: 2, vs: 8 });
  g.set(COR.aco, L.BRUSHED, 0.45, 0.9).push(0, -0.013, 0).cyl(0.0148, 0.0148, 0.015, 6).pop();
  g.push(0, -0.018, 0).cyl(0.0125, 0.0125, 0.006, 16).pop();
  for (let i = 0; i < 6; i++) g.push(0, -0.0215 - i * 0.0028, 0).lathe([[0.0078, -0.0014], [0.0096, 0], [0.0078, 0.0014]], 14, { us: 2 }).pop();
  g.set(LOUCA, L.SMOOTH, 0.3).push(0, -0.043, 0).cyl(0.0024, 0.0034, 0.006, 8).pop();
  g.set(CHUMBO, L.BRUSHED, 0.6, 0.8);
  barra(g, [0, -0.047, 0], [0, -0.040, 0], 0.0011, { seg: 6 });
  tubo(g, [[0.0076, -0.036, 0], [0.0080, -0.046, 0], [0.0062, -0.0495, 0], [0, -0.0500, 0]], 0.0013, { n: 8, seg: 5 });
  return g;
};
// Bateria: caixa com nervuras, seis tampas, dois polos e a alça
P.batCarro = () => {
  const g = new Geo(), w = 0.25, h = 0.17, d = 0.17;
  g.set(PRETO, L.PLASTIC, 0.85);
  cx(g, 0, h / 2, 0, w, h, d, { bevel: 0.008, us: 2 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) cx(g, -w / 2 + 0.025 + i * 0.025, h * 0.46, s * (d / 2 + 0.0015), 0.008, h * 0.72, 0.004, { bevel: 0.0015 });
  g.set(srgb(0x34363a), L.PLASTIC, 0.7);
  cx(g, 0, h + 0.009, 0, w + 0.008, 0.022, d + 0.008, { bevel: 0.006, us: 2 });
  g.set(srgb(0xc9b25a), L.PLASTIC, 0.6);
  for (let i = 0; i < 6; i++) g.push(-0.0875 + i * 0.035, h + 0.019, -0.022).cyl(0.0115, 0.0105, 0.008, 10).pop();
  for (const [x, c] of [[-0.095, VERMELHO], [0.095, srgb(0x1c1d1f)]]) {
    g.set(c, L.PLASTIC, 0.6).push(x, h + 0.019, 0.050).cyl(0.0170, 0.0165, 0.003, 14).pop();
    g.set(CHUMBO, L.BRUSHED, 0.6, 0.8).push(x, h + 0.020, 0.050).cyl(0.0098, 0.0086, 0.020, 12).pop();
  }
  g.set(COR.escuro, L.LEATHER, 1);
  tubo(g, [[-w * 0.36, h + 0.012, 0.006], [-w * 0.30, h + 0.052, 0.006], [w * 0.30, h + 0.052, 0.006], [w * 0.36, h + 0.012, 0.006]], 0.0062, { n: 14, seg: 6, flat: 0.4 });
  // Etiqueta gasta
  g.set(srgb(0xb8ab88), L.PAPER, 1);
  cx(g, 0.012, h * 0.48, d / 2 + 0.0045, 0.12, 0.062, 0.0012, { bevel: 0 });
  g.set(VERMELHO, L.PAPER, 1);
  cx(g, 0.012, h * 0.56, d / 2 + 0.0054, 0.11, 0.012, 0.0010, { bevel: 0 });
  return g;
};
// Correia em V: volta frouxa com dentes por dentro
P.correia = () => {
  const g = new Geo(), n = 46, R = (a) => 0.118 * (1 + 0.20 * Math.cos(2 * a) + 0.05 * Math.cos(3 * a + 1)), C = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU;
    return [Math.cos(a) * R(a), 0.011 + 0.004 * Math.sin(a * 2 + 0.6), Math.sin(a) * R(a)];
  });
  g.set(COR.borracha, L.PLASTIC, 1).tube(C, 0.0095, 6, { us: 0.6, vs: 6, up: [0, 1, 0], flat: 0.7 });
  g.set(srgb(0x2c2c2b), L.PLASTIC, 1);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU, r = R(a) - 0.0085;
    g.push(Math.cos(a) * r, 0.011 + 0.004 * Math.sin(a * 2 + 0.6), Math.sin(a) * r, 0, -a, 0).box(0.006, 0.010, 0.0085, { bevel: 0.001 }).pop();
  }
  return g;
};
// Pá de hélice: perfil torcido, mais grosso junto do cubo
export function pasHelice(g, R, o = {}) {
  const c = o.c ?? 0.075, torce = o.torce ?? 0.62, pt = (u, v, s) => {
    const r = mix(0.05, R, v), w = c * Math.min(1, 0.55 + v * 2.2) * (v < 0.82 ? 1 : Math.sqrt(Math.max(0.02, 1 - ((v - 0.82) / 0.19) ** 2))), e = mix(0.022, 0.004, Math.min(1, v * 1.25)), t = (1 - v) * torce + 0.20;
    // Volta inteira do perfil: extradorso curvo e intradorso reto
    const a = u * TAU, x = Math.cos(a) * w * 0.5, z = Math.sin(a) * e * (Math.sin(a) > 0 ? 1 : 0.35) + e * 0.2 * (1 - (x / (w * 0.5 + 1e-4)) ** 2);
    return [s * (x * Math.cos(t) - z * Math.sin(t)), s * r, x * Math.sin(t) + z * Math.cos(t)];
  };
  for (const s of [1, -1]) {
    if (s < 0 && o.quebra) {
      // Pá partida: a madeira abre em lascas
      const q = o.quebra, f = (u) => q * (0.80 + 0.13 * Math.sin(u * 19) + 0.10 * Math.sin(u * 43 + 1));
      g.set(o.cor || NOGAL, L.GRAIN, 0.5).sheet(16, 8, (u, v) => pt(u, v * f(u), s), { rect: [0, 0, 1, 2.4] });
      g.set(CLARA, L.GRAIN, 1).sheet(16, 1, (u, v) => { const a = pt(u, f(u), s), b = pt(0.25, q * 0.80, s); return a.map((k, i) => k + (b[i] - k) * v); }, { two: true, rect: [0, 0, 1, 0.3] });
      continue;
    }
    g.set(o.cor || NOGAL, L.GRAIN, 0.42).sheet(12, 18, (u, v) => pt(u, v * 0.88, s), { rect: [0, 0, 1, 5] });
    g.set(o.ponta || CLARA, L.BRUSHED, 0.4, o.ponta ? 0 : 0.8).sheet(12, 5, (u, v) => pt(u, 0.88 + v * 0.12, s), { rect: [0, 0, 1, 1] });
  }
}
P.helice = () => {
  const g = new Geo();
  g.push(0, 0.02, 0, 0, 0, -0.62);
  pasHelice(g, 0.66);
  g.set(NOGAL, L.GRAIN, 0.5).push(0, 0, -0.026, HALF, 0, 0).cyl(0.062, 0.062, 0.056, 18, { us: 2, capMat: [CLARA, L.RINGS, 0.7] }).pop();
  g.set(COR.aco, L.BRUSHED, 0.45, 0.9).push(0, 0, 0.030, HALF, 0, 0).cyl(0.046, 0.046, 0.005, 18).pop();
  for (let i = 0; i < 6; i++) parafuso(g, Math.cos((i / 6) * TAU) * 0.033, Math.sin((i / 6) * TAU) * 0.033, 0.036, 0.0062);
  g.set(COR.escuro, L.PAINT, 0.9).push(0, 0, 0.036, HALF, 0, 0).cyl(0.011, 0.011, 0.002, 10).pop();
  return g.pop();
};
P.gasolina = () => {
  const g = new Geo();
  galao(g, 0, 0, 0, 0.26, 0.34, 0.13);
  return g;
};
// Os que se leva nas costas são o próprio veículo
for (const k of ['rolima', 'treno', 'patinete']) P[k] = () => inteiro(k);
P.planador = planadorDobrado;
export const PARTES = P;
