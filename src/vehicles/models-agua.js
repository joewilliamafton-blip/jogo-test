// Barcos primitivos: canoa cavada num tronco só, caiaque de couro esticado sobre varas e jangada de seis toras com vela triangular.
// Origem na quilha, no meio do casco; +z é a proa, +x o lado esquerdo.
import { Geo } from '../utils/geo.js';
import { L, COR, FIBRA, CLARA, TAU, HALF, srgb, mix, cl, ss, cx, barra, tubo, eixo, amarra, corda, rolo, perfil, prancha, vara, cesto } from './kit.js';

const URUCUM = srgb(0x96371f), BARRO = srgb(0xd9ccb0), OSSO = srgb(0xe0d6bd), CHAMUSCA = srgb(0x4c3827), COURO = srgb(0xb18a5b), PIUBA = srgb(0xb6966a);
const PANO = [srgb(0xd9cdae), srgb(0xc9b88f), srgb(0xe1d7bd), srgb(0xbfab80), srgb(0xd2c49f)];
const sorte = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// Superfície de casco, da popa à proa. F(t): { w: meia boca, q: altura da quilha, g: altura da borda }, com t de -1 (popa) a 1 (proa).
// S(a): seção, de 0 na quilha a 1 na borda, em frações de meia boca e de altura. o.dentro: o lado que se vê é o de dentro
function casco(g, c, F, S, nu, nv, o = {}) {
  const T = o.t || ((u) => -Math.cos(u * Math.PI)), e = o.folga || 0, us = o.us ?? 2, s0 = o.s0 ?? 1;
  const P = (u, v) => {
    const t = T(u), f = F(t), s = (o.dentro ? 2 * v - 1 : 1 - 2 * v) * s0, k = S(Math.abs(s));
    return [Math.sign(s) * k[0] * (f.w + e), f.q - e + k[1] * (f.g - f.q + e), (t * c) / 2];
  };
  return g.sheet(nu, nv, P, { rect: [0, 0, c * us, (o.volta ?? 1) * us], ao: o.ao, tint: o.tint });
}
// Tampa invisível na boca do casco, em faixas: impede a água de aparecer lá dentro
function tampa(n, f) {
  const p = [], i = [];
  for (let k = 0; k <= n; k++) {
    const [x, y, z] = f(k / n);
    p.push(x, y, z, -x, y, z);
    if (k) i.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k, 2 * k - 1, 2 * k + 1);
  }
  return { p, i };
}

// ---- Canoa ----
export const CANOA = { c: 4.4, b: 0.68, h: 0.37, fim: 0.86, banco: [-1.18, 0.98], alto: 0.235, piso: 0.05 };
const cF = (t) => {
  const a = Math.abs(t);
  return { w: Math.max(0.026, (CANOA.b / 2) * Math.max(0, 1 - a ** 2.7) ** 0.72), q: 0.17 * a ** 4.2 * (t > 0 ? 1.15 : 0.85), g: CANOA.h + (t > 0 ? 0.17 : 0.11) * a ** 3.2 };
};
const cS = (a) => [Math.sin(a * HALF) ** 0.78, (1 - Math.cos(a * HALF)) ** 1.1];
// Por dentro: parede de três dedos, fundo mais grosso e as pontas maciças
const cD = (t) => {
  const f = cF(t), k = (Math.abs(t) / CANOA.fim) ** 7;
  return { w: Math.max(0, f.w - 0.034) * Math.sqrt(Math.max(0, 1 - k)), q: f.q + CANOA.piso + (f.g - f.q - CANOA.piso) * k, g: f.g };
};
// Meia largura de dentro numa altura
const cL = (t, y) => {
  const f = cD(t), k = cl((y - f.q) / (f.g - f.q));
  return Math.sin(Math.acos(1 - k ** (1 / 1.1))) ** 0.78 * f.w;
};
export function canoaCorpo() {
  const g = new Geo(), C = CANOA, enxo = (u, v) => 0.88 + 0.2 * sorte(Math.floor(u * 46), Math.floor(v * 13));
  // Casco lavrado a enxó, escuro na linha da água
  g.set(srgb(0x8b6139), L.GRAIN, 1);
  casco(g, C.c, cF, cS, 46, 18, { us: 1.1, tint: (u, v) => enxo(u, v) * (0.74 + 0.26 * ss(0.10, 0.62, Math.abs(2 * v - 1))) });
  // Miolo queimado e raspado
  g.set(CHAMUSCA, L.GRAIN, 1.1);
  casco(g, C.c, cD, cS, 40, 16, { dentro: 1, us: 1.1, t: (u) => -Math.cos(u * Math.PI) * C.fim, tint: (u, v) => (0.86 + 0.24 * sorte(Math.floor(u * 40) + 9, Math.floor(v * 12))) * (0.82 + 0.5 * ss(0.55, 1, Math.abs(2 * v - 1))), ao: (u, v) => 0.55 + 0.45 * ss(0.2, 1, Math.abs(2 * v - 1)) });
  // Borda, que nas pontas fecha num convés curto
  g.set(srgb(0xb28755), L.GRAIN, 0.9);
  const T = (u) => -Math.cos(u * Math.PI);
  for (const s of [1, -1]) g.sheet(48, 3, (u, v) => {
    const t = T(u), f = cF(t), d = Math.abs(t) < C.fim ? cD(t).w : 0, k = s > 0 ? v : 1 - v, x = mix(d, f.w, k);
    return [s * x, f.g + (d ? 0.007 : 0.016) * Math.sin(Math.PI * (d ? k : 0.5 + k / 2)), (t * C.c) / 2];
  }, { rect: [0, 0, C.c * 1.1, 0.12], tint: (u) => 0.94 + 0.14 * sorte(Math.floor(u * 60), 3) });
  // Bicos esculpidos, com furo para a corda
  g.set(srgb(0x94683d), L.GRAIN, 1);
  perfil(g, 0, 0, 0, [[2.06, 0.150], [2.20, 0.187], [2.33, 0.31], [2.43, 0.48], [2.45, 0.565], [2.36, 0.585], [2.20, 0.556], [2.06, 0.515]], 0.056, { us: 1.2, dobra: 0.6 });
  perfil(g, 0, 0, 0, [[-2.06, 0.455], [-2.20, 0.488], [-2.33, 0.508], [-2.40, 0.49], [-2.39, 0.43], [-2.31, 0.26], [-2.19, 0.145], [-2.06, 0.110]], 0.056, { us: 1.2, dobra: 0.6 });
  // Faixas de urucum e barro branco perto das pontas
  for (const [a, b, c] of [[0.600, 0.625, URUCUM], [0.735, 0.760, URUCUM], [-0.640, -0.665, URUCUM], [-0.690, -0.700, BARRO]]) {
    g.set(c, L.GRAIN, 1);
    casco(g, C.c, cF, cS, 2, 16, { us: 1.1, folga: 0.0025, s0: 0.97, t: (u) => mix(Math.min(a, b), Math.max(a, b), u) });
  }
  for (let j = 0; j < 11; j++) {
    const pt = (t, s) => {
      const f = cF(t), k = cS(Math.abs(s));
      return [Math.sign(s) * k[0] * (f.w + 0.004), f.q - 0.004 + k[1] * (f.g - f.q + 0.004), (t * C.c) / 2];
    }, s0 = 0.96 - (1.92 * j) / 11, s1 = 0.96 - (1.92 * (j + 1)) / 11, A = pt(0.634, s0), B = pt(0.634, s1), D = pt(0.727, (s0 + s1) / 2), n = [A[0] + B[0], A[1] + B[1] - 0.44, 0], l = Math.hypot(n[0], n[1]) || 1;
    g.set(j % 2 ? URUCUM : BARRO, L.GRAIN, 1);
    const q = [A, D, B].map((p) => g.v(...p, n[0] / l, n[1] / l, 0.1, p[2] * 1.1, p[0] * 1.1));
    g.tri(q[0], q[2], q[1]);
  }
  // Dois bancos de tábua, encaixados na parede e amarrados
  for (const z of C.banco) {
    const t = (z * 2) / C.c, y = C.alto, x = cL(t, y) + 0.006;
    g.set(COR.madeira, L.GRAIN, 0.9);
    prancha(g, 0, y - 0.013, z, [[-0.115, -x + 0.02], [-0.09, -x], [0.09, -x], [0.115, -x + 0.02], [0.115, x - 0.02], [0.09, x], [-0.09, x], [-0.115, x - 0.02]], 0.027, { us: 1.6 });
    for (const s of [-1, 1]) {
      cx(g.set(COR.escura, L.GRAIN, 1), s * (x - 0.052), y - 0.044, z, 0.05, 0.036, 0.19, { bevel: 0.006, us: 2 });
      amarra(g, s * (x - 0.04), y - 0.024, z + 0.062, 0.036, { n: 2, e: 0.0045, rx: HALF });
      amarra(g, s * (x - 0.04), y - 0.024, z - 0.062, 0.036, { n: 2, e: 0.0045, rx: HALF });
    }
  }
  // Corda de amarrar na proa e cuia de tirar água
  amarra(g, 0, 0.545, 2.27, 0.036, { n: 3, e: 0.007, rz: HALF, rx: 0.2 });
  corda(g, [0.02, 0.555, 2.22], [0.05, 0.31, 1.52], 0.008, 0.05);
  rolo(g, 0.03, 0.185, 1.40, 0.105, 3, 0.0085);
  g.push(0.09, 0.098, -0.42, 0.5, 0.4, 0.3).set(srgb(0x8c5a2b), L.PLASTIC, 0.9).lathe([[0.001, -0.052, 0.9], [0.040, -0.046], [0.066, -0.018], [0.075, 0.018]], 14, { us: 2, vs: 1 }).set(srgb(0xd8bf8c), L.PLASTIC, 1.1).lathe([[0.075, 0.018], [0.069, 0.018], [0.060, -0.014, 0.8], [0.036, -0.040, 0.6], [0.001, -0.045, 0.5]], 14, { us: 2, vs: 1 }).pop();
  return g;
}
export const canoaTampa = () => tampa(26, (u) => {
  const t = -Math.cos(u * Math.PI) * CANOA.fim, f = cD(t);
  return [f.w, f.g - 0.012, (t * CANOA.c) / 2];
});
// Remo de uma pá. Origem no punho em cruz; o cabo desce por −y e a face da pá olha para ±z
export const REMO = { c: 1.52, pa: 0.60 };
export function remo() {
  const g = new Geo(), c = REMO.c, p = c - REMO.pa;
  g.set(COR.madeira, L.GRAIN, 0.75);
  g.tube([[-0.062, 0, 0], [-0.05, 0.002, 0], [0, 0.004, 0], [0.05, 0.002, 0], [0.062, 0, 0]], [0.010, 0.0155, 0.017, 0.0155, 0.010], 9, { cap0: true, cap1: true, us: 0.4, vs: 2 });
  g.tube([[0, 0.004, 0], [0, -0.05, 0], [0, -0.4, 0], [0, -p + 0.06, 0], [0, -p - 0.06, 0]], [0.0175, 0.0150, 0.0162, 0.0165, 0.0145], 9, { us: 0.5, vs: 1.4 });
  // Pá em folha, com espinha no meio e fio nas beiras
  const W = (u) => 0.086 * Math.sin(Math.PI * cl(0.10 + 0.80 * u ** 0.86)) ** 0.62;
  for (const s of [1, -1]) g.set(COR.madeira.map((v) => v * 0.96), L.GRAIN, 0.8).sheet(14, 8, (u, v) => {
    const x = (s > 0 ? 2 * v - 1 : 1 - 2 * v) * W(u);
    return [x, -p - u * REMO.pa, s * (0.0035 + 0.0105 * (1 - Math.abs(2 * v - 1) ** 1.5) * (1 - 0.72 * u))];
  }, { rect: [0, 0, 1.0, 0.3] });
  // Ponta pintada de urucum
  for (const s of [1, -1]) g.set(URUCUM, L.GRAIN, 0.9).sheet(4, 6, (a, v) => {
    const u = 0.72 + 0.085 * a, x = (s > 0 ? 2 * v - 1 : 1 - 2 * v) * (W(u) + 0.0008);
    return [x, -p - u * REMO.pa, s * (0.0048 + 0.0105 * (1 - Math.abs(2 * v - 1) ** 1.5) * (1 - 0.72 * u))];
  }, { rect: [0, 0, 0.2, 0.3] });
  amarra(g, 0, -p + 0.03, 0, 0.0185, { n: 5, e: 0.0038, cor: FIBRA });
  return g;
}

// ---- Caiaque ----
export const CAIAK = { c: 4.7, b: 0.60, zm: -0.12, hz: 0.43, hx: 0.212, piso: 0.045 };
const kF = (t) => {
  const a = Math.abs(t);
  return { w: Math.max(0.011, (CAIAK.b / 2) * Math.max(0, 1 - a ** 2.1) ** 0.95), q: 0.012 + (t > 0 ? 0.235 : 0.135) * a ** 3.4, g: 0.215 + (t > 0 ? 0.215 : 0.105) * a ** 2.6 };
};
// Couro esticado sobre as varas: a seção faz quinas
const QUINA = [[0, 0, 0], [0.34, 0.50, 0.10], [0.68, 0.87, 0.47], [1, 1, 1]];
const kS = (a) => {
  for (let i = 1; i < 4; i++) if (a <= QUINA[i][0]) {
    const p = QUINA[i - 1], q = QUINA[i], k = (a - p[0]) / (q[0] - p[0]);
    return [mix(p[1], q[1], k), mix(p[2], q[2], k)];
  }
  return [1, 1];
};
// Altura do convés num ponto: cumeeira no meio, mais alta na frente da boca, para caber o joelho
const kY = (x, z) => {
  const t = (z * 2) / CAIAK.c, f = kF(t), d = 0.05 * Math.max(0, 1 - t * t) ** 0.6 + 0.062 * Math.exp(-(((z - 0.46) / 0.36) ** 2));
  return f.g + d * (1 - Math.min(1, Math.abs(x) / f.w) ** 1.5);
};
const kX = (z) => {
  const k = (z - CAIAK.zm) / CAIAK.hz;
  return Math.abs(k) >= 1 ? 0 : CAIAK.hx * Math.sqrt(1 - k * k);
};
export function caiaqueCorpo() {
  const g = new Geo(), C = CAIAK, h = C.c / 2, pele = (t) => [0.93, 1.07, 0.98, 0.88, 1.03, 0.95, 1.08, 0.91][Math.floor((t + 1) * 4 - 0.001)];
  g.set(COURO, L.LEATHER, 0.85);
  // Pele do casco: quinas marcadas pelas varas e emendas entre os couros
  casco(g, C.c, kF, kS, 48, 18, { us: 1.7, tint: (u, v) => {
    const t = -Math.cos(u * Math.PI), a = Math.abs(2 * v - 1);
    return pele(t) * (0.74 + 0.26 * ss(0.3, 0.8, a)) * (Math.abs(((t + 1) * 4) % 1) < 0.05 ? 0.74 : 1) * (Math.abs(a - 0.34) < 0.03 || Math.abs(a - 0.68) < 0.03 ? 1.12 : 1);
  } });
  // Convés, com a boca aberta no meio
  const Z = [];
  for (let i = 0; i < 15; i++) Z.push(mix(-h, C.zm - C.hz, 1 - (1 - i / 15) ** 1.25));
  for (let i = 0; i <= 16; i++) Z.push(C.zm - C.hz * Math.cos((i / 16) * Math.PI));
  for (let i = 1; i <= 17; i++) Z.push(mix(C.zm + C.hz, h, (i / 17) ** 0.9));
  for (const s of [1, -1]) g.sheet(Z.length - 1, 6, (u, v) => {
    const z = Z[Math.round(u * (Z.length - 1))], k = s > 0 ? v : 1 - v, x = mix(kX(z), kF(z / h).w, k);
    return [s * x, kY(x, z), z];
  }, { rect: [0, 0, C.c * 1.7, 0.5], tint: (u, v) => pele(Z[Math.round(u * (Z.length - 1))] / h) * (0.9 + 0.1 * v) });
  // Costura no meio do convés
  for (const [a, b] of [[-h * 0.97, C.zm - C.hz - 0.03], [C.zm + C.hz + 0.03, h * 0.97]]) {
    const n = Math.round((b - a) / 0.045);
    g.set(srgb(0x4e3420), L.ROPE, 1).tube(Array.from({ length: n + 1 }, (_, i) => {
      const z = mix(a, b, i / n), x = (i % 2 ? 1 : -1) * 0.009;
      return [x, kY(x, z) + 0.0025, z];
    }), 0.0026, 4, { us: 0.4, vs: 5 });
  }
  // Aro da boca em madeira vergada, com aba de couro para dentro
  const A = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * TAU, z = C.zm + C.hz * Math.cos(a), x = C.hx * Math.sin(a);
    return [x, kY(x, z) + 0.012, z];
  });
  g.set(CLARA, L.GRAIN, 0.8).tube(A, 0.0135, 7, { us: 0.4, vs: 2, up: [0, 1, 0] });
  g.set(COURO.map((v) => v * 0.55), L.LEATHER, 1).sheet(32, 2, (u, v) => {
    const p = A[Math.round(u * 32)];
    return [p[0] * (0.985 - v * 0.03), p[1] - v * 0.055, C.zm + (p[2] - C.zm) * (0.99 - v * 0.02)];
  }, { two: true, rect: [0, 0, 3, 0.2], ao: (u, v) => 1 - 0.4 * v });
  for (let i = 0; i < 12; i++) {
    const p = A[Math.round((i + 0.5) * (32 / 12))];
    amarra(g, ...p, 0.0165, { n: 1, e: 0.0036, rx: HALF, ry: Math.atan2(p[0], p[2] - C.zm) + HALF });
  }
  // Por dentro: pele escura, cavernas de vara, tábua com pelego e encosto
  g.set(COURO.map((v) => v * 0.42), L.LEATHER, 1);
  casco(g, C.c, (t) => {
    const f = kF(t);
    return { w: f.w - 0.012, q: f.q + 0.012, g: f.g - 0.004 };
  }, kS, 18, 12, { dentro: 1, us: 1.7, t: (u) => mix(-0.42, 0.56, u), ao: (u) => 0.75 - 0.5 * Math.abs(u - 0.42) });
  for (let i = 0; i < 6; i++) {
    const z = -0.62 + i * 0.27, f = kF(z / h);
    g.set(CLARA.map((v) => v * 0.7), L.GRAIN, 1).tube(Array.from({ length: 15 }, (_, k) => {
      const s = 1 - (2 * k) / 14, q = kS(Math.abs(s));
      return [Math.sign(s) * q[0] * (f.w - 0.020), f.q + 0.020 + q[1] * (f.g - f.q - 0.026), z];
    }), 0.0075, 5, { us: 0.3, vs: 2 });
  }
  cx(g.set(COR.madeira, L.GRAIN, 1), 0, 0.048, -0.28, 0.27, 0.016, 0.34, { bevel: 0.005, us: 2 });
  g.set(srgb(0x8f7b5c), L.FUR, 1).push(0, 0.052, -0.28).ball(0.175, 0.020, 0.18, 18, 8, (d) => 1 + 0.06 * Math.sin(Math.atan2(d[0], d[2]) * 7), { us: 3, vs: 2 }).pop();
  g.set(COR.couro, L.LEATHER, 1);
  tubo(g, [[0.245, 0.235, -0.44], [0.17, 0.225, -0.505], [0, 0.22, -0.525], [-0.17, 0.225, -0.505], [-0.245, 0.235, -0.44]], 0.034, { seg: 8, flat: 0.28, up: [0, 1, 0], us: 1, vs: 4 });
  // Cordas de prender carga, com cravelhas de osso, e um embrulho atrás
  for (const z of [0.78, 1.12, 1.62, -0.74, -1.08, -1.60]) {
    const w = kF(z / h).w;
    g.set(srgb(0x5a3c24), L.ROPE, 1).tube(Array.from({ length: 13 }, (_, i) => {
      const x = w * (1 - i / 6) * 0.99;
      return [x, kY(x, z) + 0.006, z + 0.02 * Math.sin((i / 12) * Math.PI)];
    }), 0.0046, 5, { us: 0.4, vs: 6 });
    g.set(OSSO, L.PLASTIC, 0.8);
    for (const s of [-1, 1]) g.push(s * w * 0.45, kY(w * 0.45, z) + 0.011, z + 0.013, 0, 0, s * 0.25).tube([[-0.022, 0, 0], [0, 0.002, 0], [0.022, 0, 0]], [0.004, 0.0075, 0.004], 7, { cap0: true, cap1: true }).pop();
  }
  const zb = -0.91;
  g.set(srgb(0x7b5a37), L.LEATHER, 1).push(0, kY(0, zb) + 0.045, zb, 0, 0.12, 0).ball(0.135, 0.062, 0.185, 18, 10, (d) => 1 + 0.05 * Math.sin(d[0] * 11 + d[2] * 6) * Math.sin(d[1] * 9 + d[2] * 5), { us: 2, vs: 2 }).pop();
  for (const z of [zb - 0.07, zb + 0.07]) amarra(g, 0, kY(0, z) + 0.044, z, 0.128, { n: 1, e: 0.0055, rx: HALF, ch: 0.52 });
  // Bicos de madeira na proa e na popa
  g.set(COR.madeira, L.GRAIN, 0.9);
  perfil(g, 0, 0, 0, [[2.16, 0.170], [2.30, 0.225], [2.42, 0.335], [2.52, 0.470], [2.50, 0.495], [2.36, 0.440], [2.16, 0.395]], 0.030, { us: 1.4, dobra: 0.5 });
  perfil(g, 0, 0, 0, [[-2.14, 0.300], [-2.34, 0.330], [-2.42, 0.335], [-2.43, 0.300], [-2.33, 0.135], [-2.16, 0.095]], 0.030, { us: 1.4, dobra: 0.5 });
  amarra(g, 0, 0.40, 2.24, 0.028, { n: 3, e: 0.0045, rx: HALF });
  amarra(g, 0, 0.27, -2.24, 0.026, { n: 3, e: 0.0045, rx: HALF, ch: 1.6 });
  return g;
}
export const caiaqueTampa = () => tampa(18, (u) => {
  const z = CAIAK.zm - CAIAK.hz * Math.cos(u * Math.PI);
  return [kX(z), kY(kX(z), z) + 0.006, z];
});
// Remo de duas pás, ao longo de x, com a face olhando para ±z. Origem no meio do cabo
export const REMO2 = { c: 2.18, pa: 0.50 };
export function remoDuplo() {
  const g = new Geo(), h = REMO2.c / 2, p = h - REMO2.pa;
  vara(g, [-p - 0.03, 0, 0], [p + 0.03, 0, 0], 0.0155, { no: 0.30, seg: 9 });
  const W = (u) => 0.066 * Math.sin(Math.PI * cl(0.13 + 0.80 * u ** 0.8)) ** 0.55;
  for (const l of [1, -1]) {
    for (const s of [1, -1]) g.set(COR.madeira, L.GRAIN, 0.8).sheet(12, 6, (u, v) => [l * (p + u * REMO2.pa), (s * l > 0 ? 2 * v - 1 : 1 - 2 * v) * W(u), s * (0.0032 + 0.0105 * (1 - Math.abs(2 * v - 1) ** 1.5) * (1 - 0.75 * u))], { rect: [0, 0, 0.9, 0.25] });
    for (const s of [1, -1]) g.set(srgb(0x3f3127), L.GRAIN, 0.9).sheet(4, 6, (a, v) => {
      const u = 0.84 + 0.16 * a;
      return [l * (p + u * REMO2.pa), (s * l > 0 ? 2 * v - 1 : 1 - 2 * v) * (W(u) + 0.001), s * (0.0042 + 0.0105 * (1 - Math.abs(2 * v - 1) ** 1.5) * (1 - 0.75 * u))];
    }, { rect: [0, 0, 0.2, 0.25] });
    amarra(g, l * (p + 0.01), 0, 0, 0.0185, { n: 6, e: 0.004, rz: HALF, cor: FIBRA });
    // Anel de couro que não deixa a água escorrer até a mão
    g.set(COR.couro, L.LEATHER, 1);
    eixo(g, l * (p - 0.12), 0, 0, 0.026, 0.012, 10);
  }
  return g;
}

// ---- Jangada ----
export const JANG = {
  c: 5.3, r: 0.158, x: [0.166, 0.498, 0.832], conves: 0.338, mastro: [0, 0.32, 1.32], topo: 5.35, boca: 1.24, leme: [-0.45, 0.70, -2.42], banco: [0, 0.74, -1.92],
  vela: { h: 3.95, b: 2.72, sobe: 0.34, bojo: 0.105, escota: 0.72 }, ancora: [-0.66, 0.50, 0.98], cunho: [-0.84, 0.40, 0.98], mao: [0.21, 1.0, -1.58],
};
const vW = (V, v) => V.b * (1 - v) ** 0.9 * (1 + 0.24 * v);
// Ponto da vela triangular: u da testa (mastro) à valuma, v da esteira (tranca) ao topo
export const vP = (V, u, v) => {
  const w = vW(V, v);
  return [V.bojo * w * Math.sin(Math.PI * Math.min(1, u ** 0.70)) * (0.62 + 0.38 * Math.sin(Math.PI * cl(v * 0.9 + 0.12))), v * V.h + V.sobe * (1 - v) * u, 0.02 - u * w];
};
// Vela triangular de panos emendados, no plano y-z: o mastro fica em z = 0 e a ponta para trás (−z)
export function velaLatina(V) {
  const g = new Geo(), n = 6;
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    g.set(PANO[(i * 2) % 5], L.CANVAS, 1).sheet(4, 22, (a, b) => {
      const p = vP(V, mix(u0, u1, a), b * 0.995);
      p[0] += 0.014 * Math.sin(Math.PI * a) * (1 - b);
      return p;
    }, { two: true, rect: [u0 * V.b * 3.2, 0, u1 * V.b * 3.2, V.h * 3.2], ao: (a) => 0.86 + 0.14 * Math.sin(Math.PI * a) });
    // Costura entre os panos
    if (i) g.set(srgb(0x8d7c58), L.ROPE, 1).tube(Array.from({ length: 15 }, (_, k) => vP(V, u0, (k / 14) * 0.985)), 0.0042, 4, { us: 0.3, vs: 8 });
  }
  // Sol de urucum costurado no pano, dos dois lados
  const cu = 2.5 / n, cv = 0.27, R = 0.36, em = (x, y, e) => {
    const v = cl(cv + y / V.h, 0, 0.98), u = cl(cu + x / vW(V, v)), p = vP(V, u, v);
    return [p[0] + 0.014 * Math.sin(Math.PI * ((u * n) % 1)) * (1 - v) + e, p[1], p[2]];
  };
  g.set(URUCUM, L.CLOTH, 1);
  for (const s of [1, -1]) {
    g.sheet(20, 3, (a, b) => em(Math.cos(a * TAU * s) * R * 0.52 * b, Math.sin(a * TAU * s) * R * 0.52 * b, s * 0.010), { rect: [0, 0, 2, 0.4], normal: () => [s, 0, 0], vira: true });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU, d = 0.21, q = [[a - d, 0.66], [a + d, 0.66], [a, k % 2 ? 0.94 : 1.22]].map(([b, r]) => g.v(...em(Math.cos(b) * R * r, Math.sin(b) * R * r, s * 0.010), s, 0, 0, Math.cos(b) * r, Math.sin(b) * r));
      // Com x para a esquerda e −z para a direita de quem olha, o sentido troca com o lado
      s > 0 ? g.tri(q[0], q[1], q[2]) : g.tri(q[0], q[2], q[1]);
    }
  }
  // Cordas da valuma, da esteira e os ilhoses que abraçam o mastro
  g.set(COR.corda, L.ROPE, 1).tube(Array.from({ length: 21 }, (_, i) => vP(V, 1, i / 20)), 0.0085, 5, { us: 0.5, vs: 7 });
  g.set(COR.corda, L.ROPE, 1).tube(Array.from({ length: 13 }, (_, i) => vP(V, i / 12, 0)), 0.0075, 5, { us: 0.5, vs: 7 });
  for (let i = 0; i < 9; i++) amarra(g, 0, 0.10 + (i * (V.h - 0.22)) / 8, 0.010, 0.062 - i * 0.0026, { n: 1, e: 0.0058, rx: 0.12 });
  return g;
}
// Tranca: a vara que abre a vela embaixo
export function tranca(V) {
  const g = new Geo(), y = (k) => V.sobe * k - 0.045;
  g.set(srgb(0x9a7a50), L.SMOOTH, 1).tube([[0, y(-0.03), 0.11], [0, y(0.3) - 0.012, -V.b * 0.3], [0, y(0.65) - 0.010, -V.b * 0.65], [0, y(1.05), -V.b * 1.05]], [0.034, 0.033, 0.029, 0.021], 9, { cap0: true, cap1: true, us: 0.6, vs: 1.2, capMat: [COR.madeira, L.RINGS, 1] });
  // Forquilha que abraça o mastro
  g.set(COR.escura, L.GRAIN, 1);
  for (const s of [-1, 1]) barra(g, [s * 0.030, -0.05, -0.13], [s * 0.066, -0.055, 0.075], 0.017, { seg: 7, vs: 2 });
  amarra(g, 0, -0.045, -0.09, 0.045, { n: 4, e: 0.0065, rx: HALF });
  for (let i = 0; i < 8; i++) {
    const k = 0.10 + i * 0.118;
    amarra(g, 0, y(k) + 0.020, -V.b * k, 0.042 - 0.010 * k, { n: 1, e: 0.0048, rx: HALF });
  }
  const k = V.escota;
  g.set(COR.escura, L.GRAIN, 0.8);
  eixo(g, 0, y(k) - 0.075, -V.b * k, 0.032, 0.030, 12);
  amarra(g, 0, y(k) - 0.040, -V.b * k, 0.038, { n: 2, e: 0.0055, rx: HALF });
  return g;
}
// Vela enrolada no mastro. Origem na boca do mastro
export function velaEnrolada(V) {
  const g = new Geo(), h = V.h * 0.93;
  g.set(PANO[1], L.CANVAS, 1).tube(Array.from({ length: 16 }, (_, i) => [Math.sin(i * 1.3) * 0.010, 0.05 + (i / 15) * h, Math.cos(i * 1.7) * 0.010]), (t, a) => (0.128 - 0.062 * t + 0.012 * Math.sin(a * 3 + t * 17) + 0.007 * Math.sin(a * 5 - t * 31)) * (t < 0.02 || t > 0.98 ? 0.72 : 1), 12, { us: 2.6, vs: 3.2, cap0: true, cap1: true });
  g.set(URUCUM, L.CLOTH, 1).tube(Array.from({ length: 5 }, (_, i) => [0, 0.05 + h * (0.24 + i * 0.022), 0]), (t, a) => 0.119 + 0.012 * Math.sin(a * 3 + 4.4) + 0.004, 12, { us: 2, vs: 2 });
  for (let i = 0; i < 6; i++) amarra(g, 0, 0.16 + (i * (h - 0.3)) / 5, 0, 0.130 - i * 0.0088, { n: 2, e: 0.0068, rx: 0.10 * (i % 2 ? 1 : -1) });
  return g;
}
export function jangadaCorpo() {
  const g = new Geo(), J = JANG, h = J.c / 2, Y = J.conves;
  // Seis toras claras; as de fora são mais curtas na proa, e todas têm o nariz talhado
  const TORA = [[J.x[0], 0.10, 1], [-J.x[0], 0.02, 0.97], [J.x[1], -0.06, 1.01], [-J.x[1], 0.03, 0.98], [J.x[2], -0.24, 1.04], [-J.x[2], -0.18, 1.02]];
  TORA.forEach(([x, dz, k], i) => {
    const P = [], R = [], r = J.r * k, a = -h + (i % 3) * 0.05, b = h + dz, n = 13;
    for (let j = 0; j <= n; j++) {
      const t = j / n, z = mix(a, b, t), nariz = ss(0.84, 1, t), ré = 1 - ss(0, 0.05, t);
      P.push([x + 0.010 * Math.sin(t * 5 + i * 1.9), r + 0.085 * nariz * nariz + 0.004 * Math.sin(t * 7 + i), z]);
      R.push(r * (1 + 0.022 * Math.sin(t * 11 + i * 2.3)) * (1 - 0.50 * nariz ** 1.6) * (1 - 0.06 * ré));
    }
    g.set(PIUBA.map((v) => v * [1.02, 0.92, 0.97, 1.06, 0.90, 0.99][i]), L.SMOOTH, 1).tube(P, R, 13, { cap0: true, cap1: true, us: 1, vs: 1.1, capMat: [srgb(0xcaa873), L.RINGS, 1], tint: (t, q) => 0.92 + 0.12 * sorte(Math.floor(t * 13 + 0.5), i) });
  });
  // Travessas roliças, com cada tora amarrada nelas
  for (const z of [1.86, 0.98, -1.62, -2.16]) {
    g.set(srgb(0x86643f), L.BARK, 1);
    barra(g, [-0.96, Y + 0.022, z], [0.96, Y + 0.026, z + 0.01], 0.038, { seg: 8, us: 0.6, vs: 1.6 });
    for (const x of J.x) for (const s of [-1, 1]) amarra(g, s * x, J.r + 0.026, z, J.r + 0.036, { n: 2, e: 0.0085, rx: HALF, ry: (s * x > 0 ? 1 : -1) * 0.05 });
  }
  // Tornos de madeira varando as toras de lado a lado
  g.set(COR.escura, L.GRAIN, 1);
  for (const z of [2.15, 0.35, -0.85, -2.36]) for (const s of [-1, 1]) eixo(g, s * (J.x[2] + J.r + 0.012), J.r, z, 0.022, 0.06, 8);
  // Estrado de tábuas no meio
  for (let i = 0; i < 11; i++) {
    const z = -1.40 + i * 0.207, w = 0.90 + 0.035 * Math.sin(i * 2.6), e = 0.014 * Math.sin(i * 4.1);
    g.set(COR.madeira.map((v) => v * (0.86 + 0.26 * sorte(i, 5))), L.GRAIN, 1);
    prancha(g, 0, Y - 0.012, z, [[-0.096, -w], [0.096, -w + e], [0.096 - e * 0.4, w], [-0.096, w - e]], 0.024, { us: 1.1 });
  }
  for (const x of [-0.72, 0.72]) for (let i = 0; i < 11; i++) {
    g.set(COR.escura, L.GRAIN, 1);
    g.push(x + 0.02 * Math.sin(i * 3), Y - 0.001, -1.40 + i * 0.207).cyl(0.012, 0.010, 0.006, 6).pop();
  }
  // Banco da vela, furado para o mastro, e a carlinga que segura o pé dele
  const M = J.mastro;
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, Y + 0.030, M[2], 0.34, 0.085, 0.30, { bevel: 0.014, us: 2 });
  for (const x of [-0.42, 0.42]) for (const dz of [-0.085, 0.085]) {
    g.set(COR.casca, L.BARK, 1);
    barra(g, [x * 1.08, Y - 0.04, M[2] + dz * 1.5], [x, Y + 0.44, M[2] + dz], 0.026, { seg: 7, us: 0.6, vs: 2 });
  }
  g.set(COR.madeira, L.GRAIN, 0.9);
  prancha(g, 0, Y + 0.455, M[2], [[-0.15, -0.54], [0.15, -0.54], [0.165, 0], [0.15, 0.54], [-0.15, 0.54], [-0.165, 0]], 0.044, { us: 1.3, furos: [Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) * 0.062, Math.sin((i / 12) * TAU) * 0.062])] });
  for (const x of [-0.42, 0.42]) amarra(g, x, Y + 0.455, M[2], 0.052, { n: 2, e: 0.007, rx: HALF, ch: 1.7 });
  g.set(srgb(0xa07f52), L.SMOOTH, 1).tube([[0, Y, M[2]], [0, 1.6, M[2]], [0, 3.4, M[2]], [0, J.topo, M[2]]], [0.055, 0.052, 0.042, 0.026], 10, { cap1: true, us: 0.8, vs: 1.2, capMat: [COR.madeira, L.RINGS, 1] });
  amarra(g, 0, Y + 0.50, M[2], 0.062, { n: 3, e: 0.007 });
  // Banco do mestre, na popa
  const B = J.banco;
  for (const x of [-0.36, 0.36]) for (const dz of [-0.09, 0.09]) {
    g.set(COR.casca, L.BARK, 1);
    barra(g, [x * 1.10, Y - 0.05, B[2] + dz * 1.5], [x, B[1] - 0.02, B[2] + dz], 0.025, { seg: 7, us: 0.6, vs: 2 });
  }
  g.set(COR.madeira.map((v) => v * 1.05), L.GRAIN, 0.9);
  prancha(g, 0, B[1] - 0.018, B[2], [[-0.14, -0.47], [0.14, -0.47], [0.155, 0], [0.14, 0.47], [-0.14, 0.47], [-0.15, 0]], 0.036, { us: 1.3 });
  for (const x of [-0.36, 0.36]) amarra(g, x, B[1] - 0.018, B[2], 0.044, { n: 2, e: 0.0065, rx: HALF, ch: 1.9 });
  // Calços onde o remo de governo gira
  const Q = J.leme;
  for (const s of [-1, 1]) {
    g.set(COR.escura, L.BARK, 1);
    barra(g, [Q[0] + s * 0.085, 0.20, Q[2] + 0.01], [Q[0] + s * 0.062, Q[1] + 0.13, Q[2]], 0.024, { seg: 7, us: 0.6, vs: 2 });
  }
  amarra(g, Q[0], 0.40, Q[2], 0.098, { n: 3, e: 0.008 });
  // Espeque: forquilha com a cabaça de água e o rolo de corda
  g.set(COR.casca, L.BARK, 1);
  barra(g, [0.80, 0.20, -1.86], [0.80, Y + 0.80, -1.88], 0.030, { seg: 8, us: 0.6, vs: 2 });
  barra(g, [0.80, Y + 0.76, -1.88], [0.80, Y + 0.95, -1.80], 0.020, { seg: 7, us: 0.6, vs: 2 });
  barra(g, [0.80, Y + 0.76, -1.88], [0.80, Y + 0.95, -1.97], 0.020, { seg: 7, us: 0.6, vs: 2 });
  g.push(0.72, Y + 0.44, -1.90).set(srgb(0xa06a2f), L.PLASTIC, 0.85).lathe([[0.001, -0.115], [0.060, -0.105], [0.088, -0.050], [0.080, 0.005], [0.048, 0.045], [0.040, 0.066], [0.046, 0.092], [0.030, 0.128], [0.014, 0.142], [0.013, 0.165], [0.001, 0.166]], 16, { us: 2, vs: 2 }).pop();
  corda(g, [0.72, Y + 0.51, -1.90], [0.80, Y + 0.80, -1.86], 0.0055, 0.01);
  rolo(g, 0.86, Y + 0.60, -1.87, 0.115, 4, 0.0095, { rz: HALF });
  // Samburá para o peixe e caixa de carga com tampa de tábua
  cesto(g, 0.62, Y, -1.12, 0.20, 0.27, { sx: 1.1 });
  g.set(srgb(0x8f6f42), L.WICKER, 1).push(0.62, Y + 0.272, -1.12, 0.05, 0, 0.06, [1.1, 1, 1]).lathe([[0.001, 0.030], [0.10, 0.026], [0.195, 0.002], [0.198, -0.008]], 16, { us: 4, vs: 3 }).pop();
  const X = [0.56, Y, 0.16];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    g.set(COR.madeira.map((v) => v * (0.88 + 0.2 * sorte(i, s + 3))), L.GRAIN, 1);
    cx(g, X[0], X[1] + 0.085 + i * 0.158, X[2] + s * 0.205, 0.60, 0.150, 0.022, { bevel: 0.004, us: 1.5, ou: i });
    cx(g, X[0] + s * 0.289, X[1] + 0.085 + i * 0.158, X[2], 0.022, 0.150, 0.388, { bevel: 0.004, us: 1.5, ou: i + 2 });
  }
  for (let i = 0; i < 3; i++) cx(g.set(COR.madeira.map((v) => v * [1.06, 0.92, 1][i]), L.GRAIN, 1), X[0], X[1] + 0.331, X[2] + (i - 1) * 0.152, 0.66, 0.022, 0.148, { bevel: 0.004, us: 1.5, ov: i });
  g.set(COR.escura, L.GRAIN, 1);
  for (const x of [-0.22, 0.22]) cx(g, X[0] + x, X[1] + 0.348, X[2], 0.05, 0.016, 0.43, { bevel: 0.004, us: 2 });
  for (const x of [-0.12, 0.12]) amarra(g, X[0] + x, X[1] + 0.165, X[2], 0.232, { n: 1, e: 0.0075, rx: HALF, rz: HALF, ch: 0.86 });
  // Bolina: a tábua que desce entre as toras e segura o rumo
  g.set(COR.madeira.map((v) => v * 0.9), L.GRAIN, 1);
  perfil(g, 0, 0, 0.72, [[-0.17, Y + 0.30], [0.17, Y + 0.30], [0.17, -0.30], [0.10, -0.42], [-0.12, -0.42], [-0.17, -0.34]], 0.030, { us: 1.2 });
  cx(g.set(COR.escura, L.GRAIN, 1), 0, Y + 0.31, 0.72, 0.050, 0.045, 0.40, { bevel: 0.01, us: 2 });
  // Cunho onde prende a corda da âncora
  const K = J.cunho;
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, K[0], K[1] - 0.02, K[2], 0.05, 0.07, 0.07, { bevel: 0.01, us: 2 });
  barra(g, [K[0], K[1] + 0.018, K[2] - 0.11], [K[0], K[1] + 0.018, K[2] + 0.11], 0.016, { seg: 7 });
  amarra(g, K[0], K[1] + 0.012, K[2], 0.036, { n: 4, e: 0.008 });
  return g;
}
// Remo de governo. Origem no ponto de giro, entre os calços; o cabo vem para a frente e a pá desce para trás
export const LEME = { cabo: [0, 0.27, 0.92], pa: [0, -0.60, -1.72] };
export function jangadaLeme() {
  const g = new Geo(), A = LEME.cabo, B = LEME.pa;
  g.set(COR.madeira, L.GRAIN, 0.8).tube([A, A.map((v) => v * 0.8), [0, 0, 0], B.map((v) => v * 0.6), B.map((v) => v * 0.92)], [0.0175, 0.0185, 0.027, 0.026, 0.020], 9, { cap0: true, cap1: true, us: 0.5, vs: 1.4 });
  g.set(COR.couro, L.LEATHER, 1).tube([A.map((v) => v * 0.985), A.map((v) => v * 0.9), A.map((v) => v * 0.80)], 0.0215, 9, { cap0: true, cap1: true, us: 1.2, vs: 5 });
  // Pá em pé, como um leme
  const d = [B[1], B[2]].map((v) => v / Math.hypot(B[1], B[2])), n = [d[1], -d[0]], Q = (a, b) => [B[2] * 0.56 + d[1] * a + n[1] * b, B[1] * 0.56 + d[0] * a + n[0] * b];
  g.set(COR.madeira.map((v) => v * 0.94), L.GRAIN, 0.9);
  perfil(g, 0, 0, 0, [Q(-0.06, -0.03), Q(0.10, -0.105), Q(0.45, -0.145), Q(0.80, -0.125), Q(0.95, -0.05), Q(0.97, 0.05), Q(0.82, 0.125), Q(0.45, 0.145), Q(0.10, 0.105), Q(-0.06, 0.03)], 0.026, { us: 1.2, dobra: 0.6 });
  amarra(g, 0, 0, 0, 0.033, { n: 5, e: 0.0075, rx: HALF + 0.3 });
  return g;
}
// Tauaçu: a âncora de pedra presa entre forquilhas. Origem no meio da pedra
export function tauacu() {
  const g = new Geo();
  g.set(srgb(0x77736a), L.ROCK, 1).ball(0.150, 0.115, 0.175, 14, 9, (d) => 1 + 0.10 * Math.sin(d[0] * 5 + 1) * Math.sin(d[1] * 6 + d[2] * 4) - 0.06 * Math.abs(d[2]), { us: 2, vs: 2 });
  g.set(COR.casca, L.BARK, 1);
  for (const s of [-1, 1]) {
    tubo(g, [[s * 0.05, 0.36, 0.02], [s * 0.135, 0.16, 0.02], [s * 0.168, -0.02, 0.02], [s * 0.125, -0.135, 0.02], [s * 0.03, -0.165, 0.02]], 0.015, { seg: 7, vs: 2 });
    tubo(g, [[0.02, 0.36, s * 0.05], [0.02, 0.16, s * 0.155], [0.02, -0.02, s * 0.194], [0.02, -0.135, s * 0.145], [0.02, -0.17, s * 0.03]], 0.014, { seg: 7, vs: 2 });
  }
  // Garras que mordem o fundo
  g.set(COR.escura, L.GRAIN, 1);
  g.tube([[0, -0.15, -0.30], [0, -0.165, -0.12], [0, -0.17, 0.12], [0, -0.15, 0.30]], [0.010, 0.019, 0.019, 0.010], 7, { cap0: true, cap1: true, us: 0.5, vs: 2 });
  g.tube([[-0.29, -0.13, 0], [-0.12, -0.15, 0], [0.12, -0.15, 0], [0.29, -0.13, 0]], [0.010, 0.019, 0.019, 0.010], 7, { cap0: true, cap1: true, us: 0.5, vs: 2 });
  amarra(g, 0, 0.335, 0.01, 0.062, { n: 5, e: 0.0085 });
  amarra(g, 0, 0.02, 0, 0.172, { n: 2, e: 0.0075, ch: 1.13 });
  amarra(g, 0, -0.155, 0, 0.045, { n: 3, e: 0.0075 });
  return g;
}
