// Oficina dos veículos: chapa recortada, tubo dobrado, pneu, banco e outras formas que se repetem.
import { ShapeUtils, Vector2, Vector3, Matrix4 } from 'three';
import { srgb, norm } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { spline } from '../systems/craft-geo.js';

export { L, srgb, spline };
export const TAU = Math.PI * 2, HALF = Math.PI / 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (a, b, x) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const COR = {
  ferro: srgb(0x565a5e), escuro: srgb(0x26282a), borracha: srgb(0x1d1d1c), aco: srgb(0xb9bec2), ferrugem: srgb(0x7c4526), latao: srgb(0xb08a45),
  corda: srgb(0xb49862), lona: srgb(0x8a7a58), couro: srgb(0x6d4329), madeira: srgb(0xa9794a), escura: srgb(0x6b4a2e), casca: srgb(0x6a5440), bambu: srgb(0xbfa768), pano: srgb(0xcfc3a6),
};
// Pontos de um arco de círculo
export const arco = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});
export const circulo = (cx, cy, r, n = 16) => arco(cx, cy, r, 0, TAU, n).slice(0, -1);

// Chapa recortada: contorno no plano x-y e espessura e em z. o.furos: contornos vazados; o.us: escala da textura
export function chapa(g, P, e, o = {}) {
  const V = (Q, horario) => {
    const v = Q.map((p) => new Vector2(p[0], p[1]));
    return ShapeUtils.isClockWise(v) === horario ? v : v.reverse();
  }, C = V(P, false), H = (o.furos || []).map((f) => V(f, true)), T = ShapeUtils.triangulateShape(C, H), A = [...C, ...H.flat()], us = o.us ?? 1, h = e / 2, dobra = o.dobra ?? 0.75;
  for (const s of [1, -1]) {
    const b = g.count;
    for (const p of A) g.v(p.x, p.y, s * h, 0, 0, s, p.x * us, p.y * us, o.ao ?? 1);
    for (const [a, c, d] of T) s > 0 ? g.tri(b + a, b + c, b + d) : g.tri(b + a, b + d, b + c);
  }
  // Borda: quina viva onde o contorno dobra, lisa onde é curva
  for (const R of [C, ...H]) {
    const n = R.length, N = R.map((p, i) => {
      const q = R[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return [(q.y - p.y) / l, -(q.x - p.x) / l, l];
    });
    let len = 0;
    for (let i = 0; i < n; i++) {
      const p = R[i], q = R[(i + 1) % n], a = N[i], z = N[(i - 1 + n) % n], w = N[(i + 1) % n];
      const m = (k) => (k[0] * a[0] + k[1] * a[1] > dobra ? norm([k[0] + a[0], k[1] + a[1], 0]) : [a[0], a[1], 0]), n0 = m(z), n1 = m(w), l1 = len + a[2];
      const A0 = g.v(p.x, p.y, h, ...n0, len * us, h * us), A1 = g.v(p.x, p.y, -h, ...n0, len * us, -h * us), B0 = g.v(q.x, q.y, h, ...n1, l1 * us, h * us), B1 = g.v(q.x, q.y, -h, ...n1, l1 * us, -h * us);
      g.quad(A0, A1, B1, B0);
      len = l1;
    }
  }
  return g;
}
// Tubo dobrado que passa pelos pontos. o.reto: sem arredondar
export function tubo(g, P, r, o = {}) {
  return g.tube(o.reto || P.length < 3 ? P : spline(P, o.n ?? P.length * 4, !!o.fecha), r, o.seg ?? 7, { cap0: true, cap1: true, us: o.us ?? 0.4, vs: o.vs ?? 1, flat: o.flat, up: o.up });
}
// Barra entre dois pontos
export const barra = (g, a, b, r, o = {}) => g.tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, o.seg ?? 7, { cap0: true, cap1: true, us: o.us ?? 0.4, vs: o.vs ?? 1, flat: o.flat });
// Caixa posicionada pelo centro
export const cx = (g, x, y, z, w, h, d, o = {}) => g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).box(w, h, d, o).pop();
// Cilindro deitado no eixo x, centrado
export const eixo = (g, x, y, z, r, w, seg = 14, o = {}) => g.push(x - w / 2, y, z, 0, 0, -HALF).cyl(r, o.r1 ?? r, w, seg, o).pop();
// Cabeça de parafuso: calota sextavada virada para o eixo dado por ry/rx
export const parafuso = (g, x, y, z, r, rx = 0, ry = 0) => g.push(x, y, z, rx, ry, 0).push(0, 0, 0, HALF, 0, 0).cyl(r, r * 0.86, r * 0.7, 6).pop().pop();
// Disco em pé, virado para +z
export function disco(g, x, y, z, r, seg = 18, o = {}) {
  g.push(x, y, z, o.rx || 0, o.ry || 0, 0);
  const c = g.v(0, 0, 0, 0, 0, 1, 0.5, 0.5), b = g.count;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    g.v(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, 1, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < seg; i++) g.tri(c, b + i, b + i + 1);
  return g.pop();
}
// Anel em pé, virado para +z
export const anel = (g, x, y, z, R, r, o = {}) => g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).tube(Array.from({ length: (o.n ?? 20) + 1 }, (_, i) => [Math.cos((i / (o.n ?? 20)) * TAU) * R, Math.sin((i / (o.n ?? 20)) * TAU) * R, 0]), r, o.seg ?? 7, { us: o.us ?? 0.3, vs: 1, up: [0, 0, 1], flat: o.flat }).pop();

// Pneu no eixo x, com garras. R: raio; W: largura; A: raio do aro
export function pneu(g, R, W, A, o = {}) {
  const w = W / 2, perfil = [[A, -w * 0.72, 0.6], [A + 0.012, -w * 0.86, 0.8], [mix(A, R, 0.42), -w * 1.02], [mix(A, R, 0.78), -w * 0.98], [R - 0.028, -w * 0.82], [R - 0.014, -w * 0.55], [R - 0.011, 0], [R - 0.014, w * 0.55], [R - 0.028, w * 0.82], [mix(A, R, 0.78), w * 0.98], [mix(A, R, 0.42), w * 1.02], [A + 0.012, w * 0.86, 0.8], [A, w * 0.72, 0.6]];
  g.set(o.cor || COR.borracha, L.PLASTIC, 1.15).push(0, 0, 0, 0, 0, HALF).lathe(perfil, o.seg ?? 26, { us: 6, vs: 3 });
  // Garras: dois blocos por passo, alternados
  const n = o.garras ?? 24;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = ((i + (s > 0 ? 0.5 : 0)) / n) * TAU;
    g.push(0, 0, 0, 0, a, 0).push(R - 0.012, s * w * 0.42, 0, 0, 0, 0).push(0, 0, 0, s * 0.45, 0, 0).box(0.03, w * 0.86, (TAU * R) / n * 0.52, { bevel: 0 }).pop().pop().pop();
  }
  return g.pop();
}
// Aro estampado com cubo e porcas, no eixo x. lado: para onde a face de fora aponta
export function aro(g, A, W, o = {}) {
  const c = o.cor || COR.pano, w = W / 2;
  g.set(c, o.layer ?? L.PAINT, 0.6, 0.15).push(0, 0, 0, 0, 0, HALF);
  g.lathe([[A + 0.012, -w * 0.80], [A, -w * 0.74], [A - 0.02, -w * 0.4], [A - 0.03, 0], [A - 0.02, w * 0.4], [A, w * 0.74], [A + 0.012, w * 0.80]], 22, { us: 3, vs: 2 });
  g.lathe([[A + 0.012, w * 0.80], [A - 0.008, w * 0.72], [A - 0.03, w * 0.3, 0.7], [A - 0.034, 0, 0.6]], 22, { us: 3, vs: 2 });
  g.lathe([[A + 0.012, -w * 0.80], [A - 0.008, -w * 0.72], [A - 0.03, -w * 0.3, 0.7], [A - 0.034, 0, 0.6]].reverse(), 22, { us: 3, vs: 2 });
  // Prato abaulado, visto dos dois lados
  for (const s of [1, -1]) {
    const p = [[A - 0.034, 0.0, 0.6], [A * 0.72, 0.028 * s], [A * 0.52, 0.03 * s], [A * 0.44, 0.012 * s, 0.8], [A * 0.30, 0.014 * s], [0.001, 0.014 * s]];
    g.lathe(s > 0 ? p : p.reverse(), 22, { us: 3, vs: 2 });
  }
  g.pop();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    g.set(COR.aco, L.BRUSHED, 0.8, 0.7);
    for (const s of [1, -1]) g.push(s * 0.022, Math.sin(a) * A * 0.37, Math.cos(a) * A * 0.37, 0, 0, s > 0 ? -HALF : HALF).cyl(0.011, 0.009, 0.012, 6).pop();
  }
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.6);
  for (const s of [1, -1]) g.push(s * 0.012, 0, 0, 0, 0, s > 0 ? -HALF : HALF).lathe([[A * 0.24, 0], [A * 0.23, 0.035], [A * 0.16, 0.052], [0.001, 0.056]], 12).pop();
  return g;
}
// Banco: assento e encosto acolchoados sobre armação de tubo. Origem no meio do assento, no chão
export function banco(g, w, d, h, enc, o = {}) {
  const c = o.cor || COR.lona, t = o.tubo || COR.ferro, inc = o.inc ?? 0.16;
  g.set(t, L.PAINT, 0.7, 0.4);
  for (const s of [-1, 1]) tubo(g, [[s * (w / 2 - 0.02), 0, d / 2 - 0.03], [s * (w / 2 - 0.02), h - 0.1, d / 2 - 0.05], [s * (w / 2 - 0.02), h - 0.06, -d / 2 + 0.04], [s * (w / 2 - 0.02), h + enc * 0.6, -d / 2 - Math.sin(inc) * enc * 0.6 + 0.01], [s * (w / 2 - 0.05), h + enc + 0.01, -d / 2 - Math.sin(inc) * enc]], 0.013, { n: 14, seg: 6 });
  barra(g, [-(w / 2 - 0.05), h + enc + 0.01, -d / 2 - Math.sin(inc) * enc], [w / 2 - 0.05, h + enc + 0.01, -d / 2 - Math.sin(inc) * enc], 0.013, { seg: 6 });
  g.set(c, o.layer ?? L.CANVAS, 1);
  cx(g, 0, h - 0.05, 0, w, 0.1, d, { bevel: 0.035, us: 3.4 });
  cx(g, 0, h + enc / 2 + 0.03, -d / 2 - Math.sin(inc) * enc * 0.5 + 0.025, w * 0.96, enc * 0.82, 0.075, { bevel: 0.03, us: 3.4, rx: -inc });
  // Costura do assento
  g.set(c.map((v) => v * 0.6), o.layer ?? L.CANVAS, 1);
  for (const x of [-w / 6, w / 6]) cx(g, x, h + 0.001, 0, 0.006, 0.004, d * 0.86, { bevel: 0 });
  return g;
}
// Amarração de corda em volta de um ponto, no eixo dado pelos ângulos
export function amarra(g, x, y, z, r, o = {}) {
  const n = o.n ?? 4, e = o.e ?? 0.007, P = [];
  for (let i = 0; i <= n * 9; i++) {
    const a = (i / 9) * TAU;
    P.push([Math.cos(a) * r, (i / (n * 9) - 0.5) * n * e * 1.9, Math.sin(a) * r * (o.ch ?? 1)]);
  }
  return g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).set(o.cor || COR.corda, L.ROPE, 1).tube(P, e, 5, { us: 0.5, vs: 6 }).pop();
}
// Corda frouxa entre dois pontos
export const corda = (g, a, b, r = 0.008, folga = 0.08, o = {}) => g.set(o.cor || COR.corda, L.ROPE, 1).tube(Array.from({ length: (o.n ?? 9) + 1 }, (_, i) => {
  const t = i / (o.n ?? 9);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t) - Math.sin(t * Math.PI) * folga, mix(a[2], b[2], t)];
}), r, o.seg ?? 5, { us: 0.5, vs: 7, cap0: true, cap1: true });
// Rolo de corda deitado
export function rolo(g, x, y, z, R, voltas = 4, r = 0.012, o = {}) {
  const P = [], n = voltas * 16;
  for (let i = 0; i <= n; i++) {
    const a = (i / 16) * TAU, k = Math.sin(i * 0.61) * 0.1;
    P.push([Math.cos(a) * R * (1 + k * 0.4), (i / n) * voltas * r * 1.2 + k * r, Math.sin(a) * R * (1 - k * 0.3)]);
  }
  return g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).set(o.cor || COR.corda, L.ROPE, 1).tube(P, r, 5, { us: 0.5, vs: 6, cap0: true, cap1: true }).pop();
}

// ---- Oficina primitiva: tábua recortada, bambu, amarração com fibra e rodas de madeira ----
const EX = new Vector3(1, 0, 0), EY = new Vector3(0, 1, 0), EZ = new Vector3(0, 0, 1), DEITA = new Matrix4().makeBasis(EZ, EX, EY), DE_LADO = new Matrix4().makeBasis(EZ, EY, new Vector3(-1, 0, 0));
// Tábua deitada: contorno em [z, x], veio ao comprido
export const prancha = (g, x, y, z, P, e, o = {}) => chapa(g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).push(DEITA), P, e, o).pop().pop();
// Peça em pé vista de lado: contorno em [z, y], espessura em x
export const perfil = (g, x, y, z, P, e, o = {}) => chapa(g.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).push(DE_LADO), P, e, o).pop().pop();
// Vara de bambu com os nós salientes. o.no: distância entre nós; o.fina: quanto afina até a outra ponta
export function vara(g, a, b, r, o = {}) {
  const D = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(D / (o.no ?? 0.24))), P = [], R = [], e = 0.0045 / D, f = (t, k) => {
    P.push(a.map((v, i) => mix(v, b[i], t)));
    R.push(r * k * mix(1, o.fina ?? 1, t));
  };
  f(0, 1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 + Math.sin(i * 2.7 + D * 9) * 0.13) / n;
    f(t - 2.2 * e, 0.985);
    f(t - 0.7 * e, 1.11);
    f(t + 0.7 * e, 1.11);
    f(t + 2.2 * e, 0.985);
  }
  f(1, 1);
  const m = P.length - 1;
  return g.set(o.cor || COR.bambu, L.BAMBOO, o.rug ?? 0.75).tube(P, R, o.seg ?? 7, { cap0: true, cap1: true, us: 0.4, vs: 1.6, capMat: [COR.madeira, L.RINGS, 1], tint: (t) => {
    const i = Math.round(t * m);
    return i > 0 && i < m && (i - 1) % 4 === 1 ? 0.66 : 1;
  } });
}
// Encontro de varas enrolado com fibra e resina. D: direções para onde a fibra avança
export function junta(g, p, D, r, o = {}) {
  g.set(o.cor || FIBRA, L.ROPE, 0.9);
  for (const d of D) {
    const l = Math.hypot(...d), c = o.c ?? 0.062, q = (t) => p.map((v, i) => v + (d[i] / l) * c * t);
    g.tube([q(-0.12), q(0.3), q(0.7), q(1)], [r * 1.32, r * 1.36, r * 1.24, r * 1.07], o.seg ?? 8, { cap0: true, cap1: true, us: 0.6, vs: 5 });
  }
  return g;
}
const FIBRA = srgb(0x8a6c3e), CLARA = srgb(0xb98f5a);
// Roda de tábua no eixo x: três pranchas presas por travessas, cinta em volta e cubo
export function rodaPau(g, R, W, o = {}) {
  const c = o.cinta ?? 0.012, r = R - c, h = o.meio ?? 0.36, Y = [-r, -r * h, r * h, r], n = o.seg ?? 7;
  for (let i = 0; i < 3; i++) {
    const a0 = Math.asin(cl(Y[i] / r + (i ? 0.012 : 0), -1, 1)), a1 = Math.asin(cl(Y[i + 1] / r - (i < 2 ? 0.012 : 0), -1, 1));
    g.set(COR.madeira.map((v) => v * [0.88, 1.04, 0.94][i]), L.GRAIN, 1);
    perfil(g, 0, 0, 0, [...arco(0, 0, r, a0, a1, n), ...arco(0, 0, r, Math.PI - a1, Math.PI - a0, n)], W * 0.86, { us: 2.2 });
  }
  // Travessas dos dois lados, com pregos de ferro
  if (o.trav !== 0) for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) {
    g.set(COR.escura, L.GRAIN, 1);
    cx(g, s * (W * 0.43 + 0.006), 0, z * r, 0.013, r * 1.52, r * 0.24, { bevel: 0.003, us: 2 });
    g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
    for (const y of [-0.62, -0.18, 0.18, 0.62]) parafuso(g, s * (W * 0.43 + 0.0125), y * r, z * r, 0.0055, 0, s * HALF);
  }
  // Cinta de couro cru, costurada, ou de ferro
  const w = W / 2;
  g.set(o.ferro ? COR.ferro : COR.couro.map((v) => v * 0.8), o.ferro ? L.BRUSHED : L.LEATHER, o.ferro ? 0.7 : 1, o.ferro ? 0.6 : 0).push(0, 0, 0, 0, 0, HALF).lathe([[r - 0.002, -w, 0.7], [R - 0.002, -w * 0.98], [R, -w * 0.6], [R, w * 0.6], [R - 0.002, w * 0.98], [r - 0.002, w, 0.7]], (o.volta ?? 26), { us: 8, vs: 5 }).pop();
  if (o.cubo !== 0) {
    g.set(CLARA, L.GRAIN, 0.8);
    eixo(g, 0, 0, 0, R * 0.21, W + 0.045, 12, { us: 2 });
    g.set(COR.ferro, L.BRUSHED, 0.7, 0.6);
    for (const s of [-1, 1]) eixo(g, s * (W / 2 + 0.017), 0, 0, R * 0.225, 0.008, 12);
  }
  return g;
}
// Roda de raios no eixo x: aro de madeira curvada, sola de couro e raios finos de bambu cruzados
export function rodaRaio(g, R, W, o = {}) {
  const w = W / 2, a = R - 0.046, n = o.n ?? 18, v = o.volta ?? 32;
  g.push(0, 0, 0, 0, 0, HALF);
  g.set(CLARA, L.GRAIN, 0.7).lathe([[a, -w * 0.62, 0.75], [a + 0.004, -w * 0.9], [R - 0.024, -w * 0.94], [R - 0.022, w * 0.94], [a + 0.004, w * 0.9], [a, w * 0.62, 0.75], [a, -w * 0.62, 0.75]], v, { us: 9, vs: 3 });
  g.set(COR.couro.map((q) => q * 0.62), L.LEATHER, 1).lathe([[R - 0.026, -w * 0.98, 0.7], [R - 0.012, -w * 1.04], [R - 0.003, -w * 0.6], [R, 0], [R - 0.003, w * 0.6], [R - 0.012, w * 1.04], [R - 0.026, w * 0.98, 0.7]], v, { us: 12, vs: 5 });
  g.pop();
  g.set(COR.bambu, L.BAMBOO, 0.7);
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, t = (i / n) * TAU, q = t + (i % 4 < 2 ? 0.42 : -0.42);
    g.tube([[s * 0.028, Math.cos(q) * 0.024, Math.sin(q) * 0.024], [s * 0.003, Math.cos(t) * (a + 0.003), Math.sin(t) * (a + 0.003)]], 0.0031, 4, { us: 0.3, vs: 3 });
  }
  g.set(COR.escura, L.GRAIN, 0.8);
  eixo(g, 0, 0, 0, 0.021, 0.074, 10);
  for (const s of [-1, 1]) eixo(g, s * 0.030, 0, 0, 0.030, 0.007, 12);
  return g;
}
// Cesto redondo de vime. s: escala em x e z
export function cesto(g, x, y, z, r, h, o = {}) {
  g.push(x, y, z, 0, 0, 0, [o.sx ?? 1, 1, o.sz ?? 1]).set(o.cor || srgb(0xa98650), L.WICKER, 1);
  g.lathe([[0.001, 0.0, 0.6], [r * 0.78, 0.0, 0.7], [r * 0.80, 0.004], [r * 0.93, h * 0.5], [r, h]], 16, { us: 4, vs: 5 });
  g.lathe([[r * 0.97, h], [r * 0.90, h * 0.5, 0.8], [r * 0.76, 0.012, 0.5], [0.001, 0.012, 0.45]], 16, { us: 4, vs: 5 });
  g.set(FIBRA, L.ROPE, 1).tube(Array.from({ length: 21 }, (_, i) => [Math.cos((i / 20) * TAU) * r * 0.99, h, Math.sin((i / 20) * TAU) * r * 0.99]), 0.0095, 6, { us: 0.5, vs: 6, up: [0, 1, 0] });
  return g.pop();
}
export { FIBRA, CLARA };
