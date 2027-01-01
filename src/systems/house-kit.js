// Ferramentas de quem monta as peças da casa: medidas, placas, toras, bambus, caibros, vigas e amarrações.
import { srgb } from '../utils/geo.js';
import { hash2 } from '../utils/noise.js';
import { LAYER as L } from '../render/layers.js';

export const G = 2.4, H = 2.4, LAJE = 0.14, AP = H - LAJE, SOBE = 1.2; // célula, andar, espessura do piso, altura da parede, subida do telhado
export const RAMPA = Math.hypot(G, SOBE), INCL = -Math.PI / 2 + Math.atan2(SOBE, G), M = G / 2;
export const h01 = (a, b, c = 0) => hash2(Math.round(a * 131) | 0, Math.round(b * 137) | 0, c) / 4294967296;
export const COR = { casca: srgb(0x7a5f45), palha: srgb(0xab9468), corda: srgb(0xb59a68), bambu: srgb(0xbca574), bambuV: srgb(0x9c9a62), tabua: srgb(0xa07c58), tabuaE: srgb(0x7d5836), pedra: [srgb(0x9a968d), srgb(0x858079), srgb(0xa9a294), srgb(0x75736f)], reboco: srgb(0x6b655b), aco: srgb(0x8d9397), acoE: srgb(0x5c6266), ferrugem: srgb(0xa39c96) };
export const varia = (c, k) => c.map((v) => v * k);
export const sombra = (y) => 0.60 + 0.40 * Math.min(1, Math.max(0, y / 0.45));

export const VAOZINHO = [-M + 0.08, -M + 0.92, -M + 0.08, -M + 0.92]; // vão do alçapão no piso: [x0, x1, z0, z1], na quina -x -z

// Recorta um polígono convexo (x, y) pelo lado a·x + b·y <= c
export function corta(P, [a, b, c]) {
  const o = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) o.push(p);
    if (dp * dq < 0) {
      const t = dp / (dp - dq);
      o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return o;
}
export const ret = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// Abre um vão retangular [x0, x1, z0, z1] de cima a baixo numa malha já montada, cortando os triângulos que passam por ele
export function vaza(g, [x0, x1, z0, z1]) {
  const LISTAS = [['p', 3], ['n', 3], ['u', 2], ['c', 4], ['m', 4]], I = [], le = (k) => LISTAS.map(([a, n]) => g[a].slice(k * n, k * n + n));
  const entre = (a, b, t) => a.map((A, q) => A.map((v, i) => v + (b[q][i] - v) * t)), grava = (q) => (LISTAS.forEach(([a], i) => g[a].push(...q[i])), g.count - 1);
  // Separa um polígono pelo plano eixo = c: [lado de baixo, lado de cima]
  const parte = (P, e, c) => {
    const A = [], B = [];
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], a = p[0][e] - c, b = q[0][e] - c;
      if (a <= 0) A.push(p);
      if (a >= 0) B.push(p);
      if (a * b < 0) {
        const m = entre(p, q, a / (a - b));
        A.push(m), B.push(m);
      }
    });
    return [A, B];
  };
  for (let t = 0; t < g.i.length; t += 3) {
    const K = [g.i[t], g.i[t + 1], g.i[t + 2]], X = K.map((k) => g.p[k * 3]), Z = K.map((k) => g.p[k * 3 + 2]);
    if (Math.max(...X) <= x0 || Math.min(...X) >= x1 || Math.max(...Z) <= z0 || Math.min(...Z) >= z1) {
      I.push(...K);
      continue;
    }
    const [a, r1] = parte(K.map(le), 0, x0), [r2, b] = parte(r1, 0, x1), [c, r3] = parte(r2, 2, z0), [, d] = parte(r3, 2, z1);
    for (const P of [a, b, c, d]) if (P.length > 2) {
      const k = P.map(grava);
      for (let i = 1; i < k.length - 1; i++) I.push(k[0], k[i], k[i + 1]);
    }
  }
  g.i = I;
  return g;
}
// Placa: polígono com espessura de z0 a z1. ch: chanfro das quinas. deita: desenho do material corre em y. so 1: sem a face de baixo; so 2: a de baixo é lisa
export function placa(g, P, z0, z1, o = {}) {
  if (P.length < 3) return g;
  const n = P.length, us = o.us ?? 1.2, ul = o.ul ?? us, ou = o.ou ?? 0, ov = o.ov ?? 0, uv = o.deita ? (x, y) => [y * us + ou, x * ul + ov] : (x, y) => [x * us + ou, y * ul + ov], ao = o.ao || (() => 1), c = o.ch || 0;
  const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n;
  const In = c ? P.map(([x, y]) => {
    const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy) || 1, k = Math.min(0.45, (c * 1.4) / l);
    return [x + dx * k, y + dy * k];
  }) : P;
  for (const s of o.so === 1 ? [1] : [1, -1]) {
    const liso = s < 0 && o.so === 2, z = s > 0 ? z1 : z0 + (liso ? c : 0), f = (liso ? P : In).map(([x, y]) => g.v(x, y, z, 0, 0, s, ...uv(x, y), ao(y)));
    for (let i = 1; i < n - 1; i++) s > 0 ? g.tri(f[0], f[i], f[i + 1]) : g.tri(f[0], f[i + 1], f[i]);
  }
  for (let i = 0; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
    if (l < 1e-4) continue;
    const nx = dy / l, ny = -dx / l, A = [...uv(...p)], B = [...uv(...q)], e = (x, y, z, nz, t, d) => g.v(x, y, z, nx * Math.sqrt(1 - nz * nz), ny * Math.sqrt(1 - nz * nz), nz, t[0] + d * nx * us, t[1] + d * ny * us, ao(y) * 0.86);
    const a = e(...p, z0 + c, 0, A, c), b = e(...q, z0 + c, 0, B, c), d = e(...q, z1 - c, 0, B, z1 - z0), f = e(...p, z1 - c, 0, A, z1 - z0);
    g.tri(a, b, d);
    g.tri(a, d, f);
    if (!c) continue;
    const pi = In[i], qi = In[(i + 1) % n], u = e(...p, z1 - c, 0.6, A, 0), v = e(...q, z1 - c, 0.6, B, 0), w = e(...qi, z1, 0.8, B, -c), x = e(...pi, z1, 0.8, A, -c);
    g.tri(u, v, w);
    g.tri(u, w, x);
    if (o.so) continue;
    const u2 = e(...p, z0 + c, -0.6, A, 0), v2 = e(...q, z0 + c, -0.6, B, 0), w2 = e(...qi, z0, -0.8, B, -c), x2 = e(...pi, z0, -0.8, A, -c);
    g.tri(u2, w2, v2);
    g.tri(u2, x2, w2);
  }
  return g;
}
export const vara = (g, a, b, r, seg = 6, o = {}) => g.tube([a, b], r, seg, { us: 1, vs: o.vs ?? 1.1, cap0: o.cap0 ?? true, cap1: true, v0: o.v0 ?? 0, capMat: o.cap || [srgb(0xe0cf98), L.SMOOTH, 1] });
export const tora = (g, a, b, r, k = 0) => {
  g.set(varia(COR.casca, 0.85 + 0.3 * h01(a[0] + a[2], a[1], 3 + k)), L.BARK, 1);
  const m = [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + (h01(a[i], b[i], 9 + i) - 0.5) * r * 0.5);
  return g.tube([a, m, b], (t) => r * (1 - 0.1 * t), 7, { us: 0.8, vs: 1.4, cap0: true, cap1: true, capMat: [srgb(0xb58a58), L.RINGS, 1] });
};
export const bambu = (g, a, b, r, k = 0, seg = 6) => {
  const q = h01(a[0] * 3 + b[1], a[2] * 5 + a[1], 21 + k);
  g.set(varia(q > 0.86 ? COR.bambuV : COR.bambu, 0.74 + 0.40 * h01(a[0], a[2] + a[1], 22 + k)), L.CANA, 0.95);
  return vara(g, a, b, r * (0.92 + 0.16 * q), seg, { vs: 2.5 + q * 0.5, v0: h01(a[2] + b[0], a[0], 23 + k) });
};
// Amarração: duas voltas de corda cruzadas em torno de um miolo de meia altura hy e meia espessura hz, com o eixo em x
export const amarra = (g, x, y, z, hy, hz, w = 0.05) => {
  g.set(COR.corda, L.ROPE, 1);
  for (const s of [1, -1]) {
    const id = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(q)) ** 0.62, d = s * 0.022 * c;
      return [-0.5, 0.5].map((e) => g.v(x + d + e * w * 0.5, y + c * hy * k, z + q * hz * k, e * 0.5, c, q, e * 0.4, (i / 8) * 5, i % 2 ? 1 : 0.8));
    });
    for (let i = 0; i < 8; i++) g.quad(id[i][0], id[i + 1][0], id[i + 1][1], id[i][1]);
  }
};
// Caibro: o veio da madeira corre no lado mais comprido
export const caibro = (g, x, y, z, w, h, d, k = 1, rx = 0, rz = 0) => {
  g.set(varia(COR.tabuaE, 0.85 + 0.35 * h01(x + z, y, 31)), L.GRAIN, 1).push(x, y, z, rx, 0, rz);
  if (w > h && w >= d) g.push(0, 0, 0, 0, 0, Math.PI / 2), [w, h] = [h, w];
  else if (d > h) g.push(0, 0, 0, Math.PI / 2, 0, 0), [d, h] = [h, d];
  else g.push(0, 0, 0);
  const b = Math.min(0.008, w * 0.2, d * 0.2), n = g.count;
  g.box(w, h, d, { bevel: b, us: 1, ou: h01(x, y), ov: h01(z, y) * 3, ao: k }).pop().pop();
  for (let i = n; i < g.count; i++) g.u[i * 2] *= 1.9, g.u[i * 2 + 1] *= 0.42;
  return g;
};
export const viga = (g, x, y, z, w, h, d, k = 1) => g.set(COR.acoE, L.STEEL, 1, 0.75).push(x, y, z).box(w, h, d, { bevel: 0, us: 1.4, ao: k }).pop();
export const rebite = (g, x, y, z, s = 1) => {
  const r = 0.017, b = [[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, c]) => g.v(x + a, y + c, z, a / r * 0.8, c / r * 0.8, 0.6 * s, 0.1, 0.1, 0.8)), t = g.v(x, y, z + 0.011 * s, 0, 0, s, 0.12, 0.12, 1);
  for (let i = 0; i < 4; i++) s > 0 ? g.tri(b[i], b[(i + 1) % 4], t) : g.tri(b[(i + 1) % 4], b[i], t);
};
// Altura da peça cortada em cada x
export const topo = ([a, b, c], x) => (c - a * x) / b;
