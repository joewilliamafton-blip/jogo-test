// Ultraleve da expedição de 1978: triciclo de tubos de alumínio pendurado numa asa delta de pano listrado, com motor de dois tempos e hélice empurrando.
// Origem no chão, entre os eixos; +z é a frente, +x a esquerda. A asa é uma peça solta, com a origem no ponto em que o triciclo se pendura.
import { Geo } from '../utils/geo.js';
import { L, COR, TAU, HALF, srgb, mix, ss, cx, barra, tubo, eixo, parafuso, disco, anel, pneu, aro, chapa } from './kit.js';
import { asaDelta, triangulo, pontoDoPano } from './models-ar.js';

export const ULTRA = { r: 0.18, f: 0.98, t: -0.80, bit: 0.82, alto: 2.42, helice: [0, 1.20, -1.27], R: 0.70, garfo: [0, 0.40, 0.98], pedal: [0.175, 0.345, 0.80], assento: [0, 0.45, -0.02] };
export const ASA = { H: 0, inc: 0.10, B: 4.9, nariz: 1.25, raiz: 2.9, ponta: 0.92, flecha: 0.50, bojo: 0.24, trava: 2.7, rabo: -1.90, mastro: 0.80, barra: [0.74, -1.36, 0.36], pega: 0.34, apoio: -1.5 };
const ALUM = srgb(0xb9bec1), FOSCO = srgb(0x918f87), CRU = srgb(0xe2dbc6), OURO = srgb(0xd6a03a), LARANJA = srgb(0xc7672c), TIJOLO = srgb(0x97392a), MARROM = srgb(0x54382a), AREIA = srgb(0xb59b74), PRETO = srgb(0x1f2021), LACRE = srgb(0xb2342a);
const FAIXA = [CRU, OURO, LARANJA, TIJOLO, MARROM, CRU];
// Panos que o tempo rasgou: [gomo, frente ou trás, lado]
const RASGOS = [[1, 1, 1], [3, 1, 1], [2, 1, -1]];

const alu = (st) => (st.velho ? FOSCO : ALUM);
const tubos = (g, st) => g.set(alu(st), L.BRUSHED, st.velho ? 0.95 : 0.5, st.velho ? 0.45 : 0.85);
const ferro = (g, st, c, r = 0.8, m = 0.35) => (st.velho ? g.set([0, 1, 2].map((i) => mix(c[i], COR.ferrugem[i], 0.4)), L.RUST, 0.95, 0.12) : g.set(c, L.PLASTIC, r, m));

// ---- A asa, com o triângulo de comando. Origem no ponto de pendurar ----
export function ultraAsa(st = {}) {
  const buraco = st.pano === 0, velho = (c) => (st.velho ? [0, 1, 2].map((i) => mix(c[i], AREIA[i], 0.34) * 0.94) : c);
  const g = asaDelta(ASA, { alum: alu(st), layer: L.SATIN, rug: 0.9, cor: (i) => velho(FAIXA[i]), rasga: buraco ? (i, j, s) => RASGOS.some((r) => r[0] === i && r[1] === j && r[2] === s) : null });
  triangulo(g, ASA, { alum: alu(st), punho: PRETO });
  // Encaixe de onde o triciclo pende
  g.set(COR.ferro, L.BRUSHED, 0.6, 0.6);
  cx(g, 0, -0.045, 0, 0.075, 0.085, 0.10, { bevel: 0.006 });
  eixo(g, 0, -0.065, 0, 0.011, 0.115, 8);
  if (!buraco) {
    // Remendos de couro costurados por cima dos rasgos
    for (const [i, , s] of RASGOS) {
      g.push(0, ASA.H, 0, -ASA.inc, 0, 0);
      for (const f of [1, -1]) g.set(srgb(0x8d5f3a), L.LEATHER, 1).sheet(5, 5, (a, b) => {
        const p = pontoDoPano(ASA, (i + 0.10 + (s * f > 0 ? a : 1 - a) * 0.80) / 6, 0.56 + b * 0.36, s);
        p[1] += f * 0.017 + 0.022 * Math.sin(Math.PI * (0.1 + a * 0.8)) * 0.8;
        return p;
      }, { rect: [0, 0, 3, 3] });
      g.set(srgb(0xe9e2cd), L.ROPE, 1);
      const beira = Array.from({ length: 25 }, (_, k) => {
        const t = (k / 24) * 4, l = Math.floor(t) % 4, q = t - Math.floor(t), A = l === 0 ? q : l === 1 ? 1 : l === 2 ? 1 - q : 0, B = l === 0 ? 0 : l === 1 ? q : l === 2 ? 1 : 1 - q, p = pontoDoPano(ASA, (i + 0.13 + A * 0.74) / 6, 0.58 + B * 0.32, s);
        return [p[0], p[1] + 0.026 + 0.018 * Math.sin(Math.PI * (0.13 + A * 0.74)), p[2]];
      });
      g.tube(beira, 0.0042, 4, { us: 0.5, vs: 9 });
      g.pop();
    }
  }
  return g;
}

// ---- O triciclo ----
const mastro = (y) => -0.70 + (0.64 * (y - 0.43)) / 1.93;
export function ultraCorpo(st = {}) {
  const g = new Geo(), T = () => tubos(g, st);
  // Longarina, mastro e tubos do trem de pouso
  T();
  barra(g, [0, 0.40, 0.97], [0, 0.42, -0.80], 0.027, { seg: 10 });
  barra(g, [0, 0.43, -0.70], [0, 2.36, -0.06], 0.029, { seg: 10 });
  for (const s of [1, -1]) {
    barra(g, [s * 0.02, 0.42, -0.76], [s * 0.76, 0.205, -0.80], 0.020, { seg: 8 });
    barra(g, [s * 0.02, 0.41, 0.24], [s * 0.74, 0.215, -0.77], 0.016, { seg: 8 });
    barra(g, [s * 0.025, 1.00, mastro(1.0)], [s * 0.75, 0.225, -0.79], 0.017, { seg: 8 });
  }
  // Chapas e parafusos dos nós
  g.set(COR.ferro, L.BRUSHED, 0.7, 0.55);
  cx(g, 0, 0.425, -0.735, 0.085, 0.085, 0.17, { bevel: 0.006 });
  cx(g, 0, 0.408, 0.24, 0.075, 0.066, 0.08, { bevel: 0.005 });
  cx(g, 0, 1.0, mastro(1.0), 0.078, 0.09, 0.075, { bevel: 0.005, rx: 0.32 });
  cx(g, 0, 2.325, -0.075, 0.066, 0.12, 0.075, { bevel: 0.006, rx: 0.32 });
  for (const s of [1, -1]) {
    cx(g, s * 0.755, 0.205, -0.79, 0.05, 0.085, 0.085, { bevel: 0.006 });
    eixo(g, s * 0.785, ULTRA.r, ULTRA.t, 0.011, 0.14, 8);
    for (const z of [-0.79, -0.69]) parafuso(g, s * 0.044, 0.44, z, 0.010, 0, s * HALF);
  }
  // Assento de fibra com almofada de lona, estrutura e cinto
  T();
  for (const s of [1, -1]) {
    tubo(g, [[s * 0.03, 0.42, 0.20], [s * 0.15, 0.405, 0.15], [s * 0.165, 0.405, -0.06], [s * 0.15, 0.43, -0.26], [s * 0.03, 0.47, mastro(0.47) + 0.02]], 0.011, { n: 16, seg: 6 });
  }
  g.set(st.velho ? srgb(0xa39a84) : srgb(0xd9d3c2), L.PLASTIC, 1.1);
  const casca = (u, v, e) => {
    const t = v * 1.0, x = (u * 2 - 1), z = t < 0.58 ? mix(0.19, -0.19, t / 0.58) : -0.19 - 0.075 * ss(0.58, 1, t), y = t < 0.58 ? 0.425 - 0.012 * Math.sin((t / 0.58) * Math.PI) : 0.425 + 0.30 * ((t - 0.58) / 0.42) ** 1.15, w = 0.205 - 0.018 * ss(0.7, 1, t);
    return [x * w, y + 0.052 * Math.abs(x) ** 3 * (1 - 0.5 * ss(0.55, 1, t)) + e * (t < 0.58 ? 1 : 0.2), z + (t < 0.58 ? 0 : 0.05 * Math.abs(x) ** 3 + e)];
  };
  g.sheet(10, 16, (u, v) => casca(u, v, 0), { two: true });
  g.set(st.velho ? srgb(0x6f6048) : srgb(0x39434d), L.CANVAS, 1);
  g.sheet(8, 14, (u, v) => {
    const p = casca(0.09 + u * 0.82, 0.04 + v * 0.90, 0.012), b = Math.sin(Math.PI * u) ** 0.4 * Math.sin(Math.PI * v) ** 0.3;
    return [p[0], p[1] + 0.018 * b, p[2] + 0.012 * b * (v > 0.6 ? 1 : 0)];
  }, { rect: [0, 0, 1.3, 2.2], vira: true, normal: (P, n) => (n[1] + (P[2] < -0.18 ? n[2] : 0) < 0 ? [-n[0], -n[1], -n[2]] : n) });
  g.set(PRETO, L.CLOTH, 1);
  for (const s of [1, -1]) tubo(g, [[s * 0.20, 0.44, -0.17], [s * 0.225, 0.40, -0.10], [s * 0.235, 0.33, -0.05], [s * 0.232, 0.28, -0.03]], 0.017, { n: 8, seg: 6, flat: 0.16 });
  g.set(COR.aco, L.BRUSHED, 0.5, 0.8);
  cx(g, 0.232, 0.272, -0.028, 0.014, 0.036, 0.044, { bevel: 0.003 });

  painel(g, st);
  tanque(g, st);
  motor(g, st);
  return g;
}
// Mostradores num poste baixo, virados para quem pilota: rotação, velocidade do ar e altura
function painel(g, st) {
  tubos(g, st);
  tubo(g, [[0, 0.42, 0.47], [0, 0.60, 0.50], [0, 0.80, 0.565]], 0.014, { n: 8, seg: 7 });
  g.push(0, 0.845, 0.575, 0.50, Math.PI, 0);
  g.set(st.velho ? srgb(0x4d4a43) : srgb(0x2b2f32), L.PLASTIC, 0.9);
  chapa(g, [[-0.165, -0.050], [-0.145, -0.072], [0.145, -0.072], [0.165, -0.050], [0.165, 0.030], [0.130, 0.066], [-0.130, 0.066], [-0.165, 0.030]], 0.030, { dobra: 0.4 });
  for (const [x, r, a] of [[0.103, 0.040, 2.2], [0, 0.048, 3.6], [-0.103, 0.040, 0.9]]) {
    g.set(srgb(0x101213), L.PAPER, 0.8);
    disco(g, x, -0.004, 0.0158, r, 20);
    g.set(srgb(0xe9e4d2), L.PAPER, 0.8);
    for (let i = 0; i < 9; i++) {
      const q = -0.6 + (i / 8) * 4.34;
      g.push(x, -0.004, 0.0163, 0, 0, q).push(r * 0.82, 0, 0).box(r * (i % 2 ? 0.14 : 0.24), 0.0024, 0.0006, { bevel: 0 }).pop().pop();
    }
    g.set(LACRE, L.PLASTIC, 0.7);
    barra(g, [x, -0.004, 0.0172], [x + Math.cos(a) * r * 0.72, -0.004 + Math.sin(a) * r * 0.72, 0.0172], 0.0014, { seg: 4 });
    g.set(COR.aco, L.BRUSHED, 0.5, 0.8);
    anel(g, x, -0.004, 0.0160, r, 0.0036, { n: 22, seg: 5 });
  }
  g.pop();
}
function tanque(g, st) {
  const y = 0.635, z = -0.795;
  g.set(st.velho ? srgb(0xb7a982) : srgb(0xdcd8c8), L.PLASTIC, 0.8);
  cx(g, 0, y + 0.05, z, 0.35, 0.16, 0.23, { bevel: 0.035 });
  // O combustível aparece através do plástico
  g.set(st.velho ? srgb(0x9a8656) : srgb(0xc79a52), L.PLASTIC, 0.8);
  cx(g, 0, y - 0.05, z, 0.348, 0.14, 0.228, { bevel: 0.034 });
  g.set(LACRE, L.PLASTIC, 0.8).push(0.105, y + 0.128, z).cyl(0.031, 0.029, 0.026, 14).pop();
  g.set(PRETO, L.CLOTH, 1);
  for (const x of [-0.095, 0.02]) for (const [w, h, d, Y, Z] of [[0.024, 0.006, 0.242, y + 0.131, z], [0.024, 0.258, 0.006, y + 0.003, z + 0.117], [0.024, 0.258, 0.006, y + 0.003, z - 0.117]]) cx(g, x, Y, Z, w, h, d, { bevel: 0.001 });
  tubos(g, st);
  for (const q of [-0.085, 0.085]) tubo(g, [[0.17, 0.50, z + q], [0, 0.497, z + q], [-0.17, 0.50, z + q]], 0.009, { seg: 6, reto: 1 });
  barra(g, [0, 0.42, z + 0.05], [0, 0.50, z + 0.05], 0.012, { seg: 6 });
  // Mangueira até o carburador
  g.set(srgb(0x8b7a4c), L.PLASTIC, 0.7);
  tubo(g, [[0.10, y - 0.09, z - 0.115], [0.19, y - 0.02, z - 0.16], [0.225, y + 0.16, z - 0.12], [0.215, 0.955, -0.845]], 0.0052, { n: 14, seg: 5 });
}
// Dois tempos, dois cilindros em linha, ventoinha na frente, escapamento de um lado e carburador do outro; correia leva a força para a hélice, mais acima
function motor(g, st) {
  const Y = 0.93, Z = -0.80;
  tubos(g, st);
  for (const s of [1, -1]) {
    barra(g, [s * 0.072, 0.822, mastro(0.82) + 0.03], [s * 0.072, 0.822, -1.03], 0.013, { seg: 7 });
    barra(g, [s * 0.072, 0.815, -1.00], [s * 0.02, 0.44, -0.79], 0.011, { seg: 7 });
  }
  g.set(COR.ferro, L.BRUSHED, 0.7, 0.5);
  cx(g, 0, 0.822, mastro(0.82), 0.17, 0.05, 0.075, { bevel: 0.006 });
  // Cárter
  ferro(g, st, srgb(0x8b8f90), 0.9, 0.45);
  cx(g, 0, Y - 0.018, Z, 0.185, 0.155, 0.31, { bevel: 0.032 });
  cx(g, 0, Y - 0.018, Z - 0.10, 0.200, 0.100, 0.03, { bevel: 0.01 });
  cx(g, 0, Y - 0.018, Z + 0.10, 0.200, 0.100, 0.03, { bevel: 0.01 });
  for (const s of [1, -1]) for (const z of [-0.11, 0.11]) g.push(s * 0.082, Y - 0.088, Z + z).cyl(0.017, 0.014, 0.02, 8).pop();
  for (const [i, dz] of [[0, 0.076], [1, -0.076]]) {
    const z = Z + dz;
    ferro(g, st, srgb(0x5d6163), 0.95, 0.35);
    g.push(0, Y + 0.05, z).cyl(0.050, 0.050, 0.19, 14).pop();
    for (let k = 0; k < 7; k++) cx(g, 0, Y + 0.075 + k * 0.0225, z, 0.158, 0.0065, 0.132, { bevel: 0.0022 });
    ferro(g, st, srgb(0x9a9ea0), 0.8, 0.5);
    cx(g, 0, Y + 0.246, z, 0.146, 0.026, 0.126, { bevel: 0.006 });
    for (let k = 0; k < 6; k++) cx(g, -0.062 + k * 0.0248, Y + 0.274, z, 0.0062, 0.036, 0.118, { bevel: 0.002 });
    // Vela com cachimbo e cabo, ou só o furo dela
    if (st.vela !== 0) {
      g.set(srgb(0xece8de), L.SMOOTH, 0.3).push(0.0, Y + 0.29, z).cyl(0.0075, 0.0065, 0.036, 8).pop();
      g.set(PRETO, L.PLASTIC, 0.8);
      tubo(g, [[0, Y + 0.322, z], [0.012, Y + 0.345, z], [0.05, Y + 0.342, z + 0.004], [0.108, Y + 0.27, z - dz * 0.3], [0.118, Y + 0.15, Z + 0.012 * (i ? -1 : 1)]], 0.0062, { n: 16, seg: 6 });
    } else {
      g.set(srgb(0x0e0e0e), L.PLASTIC, 1);
      cx(g, 0, Y + 0.262, z, 0.020, 0.002, 0.020, { bevel: 0 });
    }
  }
  // Ventoinha com grade e a partida de puxar
  const F = Z + 0.158;
  ferro(g, st, srgb(0x2c2f31), 0.9, 0.1);
  g.push(0, Y + 0.02, F, HALF, 0, 0).lathe([[0.001, 0.052, 0.9], [0.052, 0.052], [0.062, 0.046], [0.066, 0.034], [0.104, 0.030], [0.112, 0.020], [0.112, 0]], 22, { us: 3, vs: 2 }).pop();
  g.set(srgb(0x0d0e0e), L.PLASTIC, 1);
  for (let i = 0; i < 12; i++) g.push(0, Y + 0.02, F + 0.0325, 0, 0, (i / 12) * TAU).push(0.085, 0, 0).box(0.030, 0.0085, 0.004, { bevel: 0.001 }).pop().pop();
  g.set(LACRE, L.PLASTIC, 0.8);
  cx(g, 0.060, Y + 0.075, F + 0.058, 0.052, 0.014, 0.014, { bevel: 0.005, rz: 0.8 });
  // Carburador e filtro
  ferro(g, st, srgb(0xa8a69c), 0.7, 0.45);
  eixo(g, 0.118, Y + 0.105, Z, 0.022, 0.09, 10);
  g.push(0.150, Y + 0.075, Z).cyl(0.020, 0.024, 0.085, 10).pop();
  g.push(0.150, Y + 0.030, Z).cyl(0.018, 0.022, 0.045, 10).pop();
  g.set(st.velho ? srgb(0x6a5a44) : srgb(0x7f2f26), L.CLOTH, 1).push(0.165, Y + 0.105, Z, 0, 0, -HALF).lathe([[0.022, 0], [0.045, 0.012], [0.040, 0.075], [0.001, 0.080]], 16, { us: 2, vs: 2 }).pop();
  // Escapamento: dois ramos, câmara de expansão e silencioso
  g.set(st.velho ? COR.ferrugem : srgb(0x6b4a35), L.RUST, st.velho ? 1 : 0.8, 0.25);
  for (const dz of [0.076, -0.076]) tubo(g, [[-0.075, Y + 0.105, Z + dz], [-0.125, Y + 0.10, Z + dz], [-0.165, Y + 0.06, Z + dz * 0.4]], 0.021, { n: 10, seg: 9 });
  g.tube([[-0.165, Y + 0.075, Z + 0.02], [-0.185, Y + 0.03, Z + 0.02], [-0.215, Y - 0.05, Z + 0.03], [-0.235, Y - 0.14, Z + 0.02], [-0.238, Y - 0.22, Z - 0.03], [-0.232, Y - 0.265, Z - 0.10]], (t) => 0.026 + 0.032 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8, 11, { cap0: true, cap1: true, us: 1, vs: 1 });
  g.push(-0.228, Y - 0.268, Z - 0.09, -HALF, 0, 0).lathe([[0.001, 0], [0.046, 0.004], [0.052, 0.018], [0.052, 0.25], [0.046, 0.265], [0.016, 0.268], [0.016, 0.312], [0.012, 0.312], [0.012, 0.28]], 14, { us: 1.5, vs: 1 }).pop();
  // Suporte da redução, polias, correia e eixo da hélice
  const R = Z - 0.20, H = ULTRA.helice[1];
  g.set(alu(st), L.BRUSHED, 0.7, 0.6);
  g.push(0, 0, R + 0.012);
  chapa(g, [[-0.080, Y - 0.085], [0.080, Y - 0.085], [0.074, Y + 0.10], [0.056, H + 0.02], [0.034, H + 0.055], [-0.034, H + 0.055], [-0.056, H + 0.02], [-0.074, Y + 0.10]], 0.014, { dobra: 0.4 });
  g.pop();
  g.set(COR.ferro, L.BRUSHED, 0.55, 0.65);
  const polia = (y, r) => g.push(0, y, R - 0.008, -HALF, 0, 0).lathe([[0.001, 0.0], [r + 0.006, 0.0], [r + 0.006, 0.005], [r, 0.007], [r, 0.040], [r + 0.006, 0.042], [r + 0.006, 0.047], [r * 0.55, 0.047], [r * 0.5, 0.040], [0.001, 0.040]], 20).pop();
  polia(Y - 0.018, 0.043);
  polia(H, 0.086);
  g.push(0, H, R - 0.05, -HALF, 0, 0).cyl(0.018, 0.018, 0.185, 12).pop();
  g.push(0, H, ULTRA.helice[2] + 0.042, -HALF, 0, 0).cyl(0.050, 0.050, 0.014, 18).pop();
  if (st.correia !== 0) {
    // Correia lisa em volta das duas polias
    const a = Math.asin((0.086 - 0.043) / (H - Y + 0.018)), P = [];
    for (let i = 0; i <= 10; i++) {
      const q = -a + ((Math.PI + 2 * a) * i) / 10;
      P.push([Math.cos(q) * 0.0885, H + Math.sin(q) * 0.0885, R - 0.031]);
    }
    for (let i = 0; i <= 8; i++) {
      const q = Math.PI + a + ((Math.PI - 2 * a) * i) / 8;
      P.push([Math.cos(q) * 0.0455, Y - 0.018 + Math.sin(q) * 0.0455, R - 0.031]);
    }
    P.push(P[0]);
    g.set(srgb(0x232221), L.PLASTIC, 1).tube(P, 0.0165, 6, { flat: 0.18, up: [0, 0, 1], us: 0.4, vs: 1 });
  }
}
// Garfo da frente com a barra de pés: gira para virar no chão. Origem na ponta da longarina
export function ultraGarfo(st = {}) {
  const g = new Geo();
  tubos(g, st);
  g.push(0, -0.035, 0).cyl(0.022, 0.022, 0.085, 12).pop();
  for (const s of [1, -1]) barra(g, [s * 0.064, -0.03, 0], [s * 0.064, ULTRA.r - 0.40, 0], 0.0115, { seg: 8 });
  barra(g, [0, -0.032, -0.01], [0, ULTRA.pedal[1] - 0.40, ULTRA.pedal[2] - ULTRA.f + 0.02], 0.013, { seg: 8 });
  const y = ULTRA.pedal[1] - 0.40 - 0.004, z = ULTRA.pedal[2] - ULTRA.f;
  barra(g, [-0.255, y, z], [0.255, y, z], 0.0125, { seg: 8 });
  g.set(PRETO, L.PLASTIC, 1.1);
  for (const s of [1, -1]) eixo(g, s * 0.19, y, z, 0.0195, 0.13, 10);
  g.set(COR.ferro, L.BRUSHED, 0.7, 0.55);
  cx(g, 0, -0.036, 0, 0.158, 0.018, 0.05, { bevel: 0.004 });
  eixo(g, 0, ULTRA.r - 0.40, 0, 0.0085, 0.16, 8);
  // Para-lama
  g.set(st.velho ? srgb(0xa07a4a) : OURO, L.PLASTIC, 0.9).sheet(4, 12, (u, v) => {
    const a = mix(-0.35, 2.2, v), r = 0.212 - 0.018 * (u * 2 - 1) ** 2;
    return [(u - 0.5) * 0.112, ULTRA.r - 0.40 + Math.sin(a) * r, -Math.cos(a) * r];
  }, { two: true });
  return g;
}
export function ultraRoda(st = {}) {
  const g = new Geo();
  pneu(g, ULTRA.r, 0.098, 0.088, { garras: 16, seg: 22, cor: st.velho ? srgb(0x3a3833) : COR.borracha });
  aro(g, 0.088, 0.098, { cor: st.velho ? srgb(0x9d8f74) : srgb(0xd8d4c6), layer: st.velho ? L.RUST : L.PLASTIC });
  return g;
}
// Hélice de madeira de duas pás, torcidas; gira no eixo z
export function ultraHelice() {
  const g = new Geo(), R = ULTRA.R, passo = 0.52;
  for (const s of [1, -1]) {
    g.set(srgb(0x9a6434), L.GRAIN, 0.55).sheet(14, 16, (u, v) => {
      const r = 0.012 + v * (R - 0.012), a = u * TAU, c = (0.040 + 0.058 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.72 * (r / R))) ** 1.2) * (1 - 0.72 * ss(0.90, 1, r / R)), e = mix(0.026, 0.0052, ss(0.02, 0.55, r / R)), b = Math.atan2(passo, TAU * Math.max(0.10, r)) * ss(0.03, 0.16, r), x = Math.cos(a) * c, z = Math.sin(a) * e, C = Math.cos(b), S = Math.sin(b);
      return [s * (x * C - z * S), s * r, x * S + z * C];
    }, { rect: [0, 0, 0.35, 1.2], vira: true, normal: (P, n, u) => {
      const a = u * TAU, d = n[2] * Math.sin(a) + 0.2 * n[0] * s * Math.cos(a);
      return d < 0 ? [-n[0], -n[1], -n[2]] : n;
    }, tint: (u, v) => 0.92 + 0.10 * Math.sin(v * 21 + u * 3) });
  }
  // Pontas pintadas e cubo aparafusado
  for (const s of [1, -1]) for (const f of [1, -1]) g.set(f > 0 ? OURO : OURO, L.PLASTIC, 0.9).sheet(6, 4, (u, v) => {
    const r = R * mix(0.90, 0.992, v), q = f * s > 0 ? u * 2 - 1 : 1 - u * 2, c = (0.040 + 0.058 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.72 * (r / R))) ** 1.2) * (1 - 0.72 * ss(0.90, 1, r / R)) * 1.01, b = Math.atan2(passo, TAU * r), z = f * (0.0062 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.0006), x = q * c;
    return [s * (x * Math.cos(b) - z * Math.sin(b)), s * r, x * Math.sin(b) + z * Math.cos(b)];
  }, { vira: true, normal: (P, n) => (n[2] * f < 0 ? [-n[0], -n[1], -n[2]] : n) });
  g.set(COR.aco, L.BRUSHED, 0.6, 0.7).push(0, 0, -0.026, -HALF, 0, 0).lathe([[0.050, 0], [0.050, 0.007], [0.020, 0.010], [0.001, 0.010]], 18).pop();
  g.set(COR.ferro, L.BRUSHED, 0.7, 0.55);
  for (let i = 0; i < 6; i++) parafuso(g, Math.cos((i / 6) * TAU) * 0.036, Math.sin((i / 6) * TAU) * 0.036, -0.033, 0.0075, Math.PI, 0);
  return g;
}
// Hélice em rotação: disco quase transparente com a risca das pontas
export function ultraDisco() {
  const g = new Geo(), anelar = (r0, r1, c, a) => g.set(c, 0, 0.3, 0, a).sheet(40, 1, (u, v) => {
    const q = u * TAU, r = mix(r0, r1, v);
    return [Math.cos(q) * r, Math.sin(q) * r, 0];
  });
  g.push(...ULTRA.helice);
  anelar(0.06, ULTRA.R * 0.90, srgb(0x6d4a2c), 0.085);
  anelar(ULTRA.R * 0.90, ULTRA.R, OURO, 0.16);
  g.pop();
  return g;
}
