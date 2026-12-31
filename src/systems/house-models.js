// Casa por módulos: cada peça existe em cinco materiais (palha, bambu, madeira, pedra e ferro), nas mesmas medidas,
// para uma encaixar na outra e para o reforço trocar o material sem sair do lugar.
import { BufferGeometry, BufferAttribute, Matrix4 } from 'three';
import { Geo, srgb } from '../utils/geo.js';
import { hash2 } from '../utils/noise.js';
import { LAYER as L } from '../render/layers.js';

export const G = 2.4, H = 2.4, LAJE = 0.14, AP = H - LAJE, SOBE = 1.2; // célula, andar, espessura do piso, altura da parede, subida do telhado
const RAMPA = Math.hypot(G, SOBE), INCL = -Math.PI / 2 + Math.atan2(SOBE, G), M = G / 2;
const h01 = (a, b, c = 0) => hash2(Math.round(a * 131) | 0, Math.round(b * 137) | 0, c) / 4294967296;
const COR = { casca: srgb(0x7a5f45), palha: srgb(0xab9468), corda: srgb(0xb59a68), bambu: srgb(0xbca574), bambuV: srgb(0x9c9a62), tabua: srgb(0xa07c58), tabuaE: srgb(0x7d5836), pedra: [srgb(0x9a968d), srgb(0x858079), srgb(0xa9a294), srgb(0x75736f)], reboco: srgb(0x6b655b), aco: srgb(0x8d9397), acoE: srgb(0x5c6266), ferrugem: srgb(0xa39c96) };
const varia = (c, k) => c.map((v) => v * k);
const sombra = (y) => 0.60 + 0.40 * Math.min(1, Math.max(0, y / 0.45));

// Recorta um polígono convexo (x, y) pelo lado a·x + b·y <= c
function corta(P, [a, b, c]) {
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
const ret = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// Placa: polígono com espessura de z0 a z1. ch: chanfro das quinas. deita: desenho do material corre em y
function placa(g, P, z0, z1, o = {}) {
  if (P.length < 3) return g;
  const n = P.length, us = o.us ?? 1.2, ul = o.ul ?? us, ou = o.ou ?? 0, ov = o.ov ?? 0, uv = o.deita ? (x, y) => [y * us + ou, x * ul + ov] : (x, y) => [x * us + ou, y * ul + ov], ao = o.ao || (() => 1), c = o.ch || 0;
  const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n;
  const In = c ? P.map(([x, y]) => {
    const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy) || 1, k = Math.min(0.45, (c * 1.4) / l);
    return [x + dx * k, y + dy * k];
  }) : P;
  for (const s of o.so === 1 ? [1] : [1, -1]) {
    const z = s > 0 ? z1 : z0, f = In.map(([x, y]) => g.v(x, y, z, 0, 0, s, ...uv(x, y), ao(y)));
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
    if (o.so === 1) continue;
    const u2 = e(...p, z0 + c, -0.6, A, 0), v2 = e(...q, z0 + c, -0.6, B, 0), w2 = e(...qi, z0, -0.8, B, -c), x2 = e(...pi, z0, -0.8, A, -c);
    g.tri(u2, w2, v2);
    g.tri(u2, x2, w2);
  }
  return g;
}
const vara = (g, a, b, r, seg = 6, o = {}) => g.tube([a, b], r, seg, { us: 1, vs: o.vs ?? 1.1, cap0: o.cap0 ?? true, cap1: true, v0: o.v0 ?? 0, capMat: o.cap || [srgb(0xe0cf98), L.SMOOTH, 1] });
const tora = (g, a, b, r, k = 0) => {
  g.set(varia(COR.casca, 0.85 + 0.3 * h01(a[0] + a[2], a[1], 3 + k)), L.BARK, 1);
  const m = [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + (h01(a[i], b[i], 9 + i) - 0.5) * r * 0.5);
  return g.tube([a, m, b], (t) => r * (1 - 0.1 * t), 7, { us: 0.8, vs: 1.4, cap0: true, cap1: true, capMat: [srgb(0xb58a58), L.RINGS, 1] });
};
const bambu = (g, a, b, r, k = 0, seg = 6) => {
  const q = h01(a[0] * 3 + b[1], a[2] * 5 + a[1], 21 + k);
  g.set(varia(q > 0.86 ? COR.bambuV : COR.bambu, 0.74 + 0.40 * h01(a[0], a[2] + a[1], 22 + k)), L.CANA, 0.95);
  return vara(g, a, b, r * (0.92 + 0.16 * q), seg, { vs: 2.5 + q * 0.5, v0: h01(a[2] + b[0], a[0], 23 + k) });
};
// Amarração: duas voltas de corda cruzadas em torno de um miolo de meia altura hy e meia espessura hz, com o eixo em x
const amarra = (g, x, y, z, hy, hz, w = 0.05) => {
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
const caibro = (g, x, y, z, w, h, d, k = 1, rx = 0, rz = 0) => {
  g.set(varia(COR.tabuaE, 0.85 + 0.35 * h01(x + z, y, 31)), L.GRAIN, 1).push(x, y, z, rx, 0, rz);
  if (w > h && w >= d) g.push(0, 0, 0, 0, 0, Math.PI / 2), [w, h] = [h, w];
  else if (d > h) g.push(0, 0, 0, Math.PI / 2, 0, 0), [d, h] = [h, d];
  else g.push(0, 0, 0);
  const b = Math.min(0.008, w * 0.2, d * 0.2), n = g.count;
  g.box(w, h, d, { bevel: b, us: 1, ou: h01(x, y), ov: h01(z, y) * 3, ao: k }).pop().pop();
  for (let i = n; i < g.count; i++) g.u[i * 2] *= 1.9, g.u[i * 2 + 1] *= 0.42;
  return g;
};
const viga = (g, x, y, z, w, h, d, k = 1) => g.set(COR.acoE, L.STEEL, 1, 0.75).push(x, y, z).box(w, h, d, { bevel: 0, us: 1.4, ao: k }).pop();
const rebite = (g, x, y, z, s = 1) => {
  const r = 0.017, b = [[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, c]) => g.v(x + a, y + c, z, a / r * 0.8, c / r * 0.8, 0.6 * s, 0.1, 0.1, 0.8)), t = g.v(x, y, z + 0.011 * s, 0, 0, s, 0.12, 0.12, 1);
  for (let i = 0; i < 4; i++) s > 0 ? g.tri(b[i], b[(i + 1) % 4], t) : g.tri(b[(i + 1) % 4], b[i], t);
};

// Preenche um retângulo do plano (x, y) com o material. o.corte: meia-plano que corta a peça (empena)
const PANO = {
  palha(g, x0, x1, y0, y1, o) {
    const h = 0.36, n = Math.max(1, Math.round((y1 - y0) / h)), hh = (y1 - y0) / n, nx = Math.max(2, Math.round((x1 - x0) / 0.20));
    g.set(COR.palha, L.THATCH, 1.1);
    for (let j = 0; j < n; j++) for (const s of [1, -1]) {
      const yb = y0 + j * hh, yt = yb + hh * 1.22;
      const C = varia(COR.palha, 0.86 + 0.26 * h01(j, s, 41));
      g.set(C, L.THATCH, 1.1);
      const at = (u, v) => {
        const x = x0 + (x1 - x0) * u, e = u > 0.001 && u < 0.999 ? (h01(x + j * 3.1, s * 2 + j, 42) - 0.5) : 0;
        let y = v === 0 ? yb - 0.03 + e * 0.09 : Math.min(yt, y1 + 0.012);
        if (o.corte) y = Math.min(y, topo(o.corte, x) + 0.01);
        return [x, y, s * (0.030 + 0.045 * (1 - v) + e * 0.012)];
      };
      const id = [0, 1].map((v) => Array.from({ length: nx + 1 }, (_, i) => {
        const p = at(i / nx, v);
        return g.v(...p, 0, -0.18, s * 0.98, p[0] * 1.15 + j * 0.37, 0.06 + v * 0.17, v ? 0.52 : sombra(p[1]));
      }));
      for (let i = 0; i < nx; i++) {
        const [a, b, c, d] = [id[0][i], id[0][i + 1], id[1][i + 1], id[1][i]];
        if (s > 0) g.tri(a, b, c), g.tri(a, c, d);
        else g.tri(a, c, b), g.tri(a, d, c);
      }
    }
  },
  bambu(g, x0, x1, y0, y1, o) {
    const d = 0.0923, i0 = Math.round((x0 + M) / d), i1 = Math.round((x1 + M) / d);
    for (let i = i0; i < i1; i++) {
      const x = -M + (i + 0.5) * d, t = Math.min(y1, o.corte ? topo(o.corte, x) : 99);
      if (t - y0 > 0.05) bambu(g, [x, y0, (h01(i, 2) - 0.5) * 0.01], [x, t, (h01(i, 3) - 0.5) * 0.01], 0.047, i);
    }
  },
  madeira(g, x0, x1, y0, y1, o) {
    // Tábuas uma por dentro e outra por fora, com as beiradas sobrepostas: sem fresta
    const h = 0.1883;
    for (let j = Math.floor(y0 / h + 1e-3); j * h < y1 - 0.01; j++) {
      const a = Math.max(y0, j * h - 0.009), b = Math.min(y1, (j + 1) * h + 0.009), k = h01(j, 5), z = (j % 2 ? 0.010 : -0.010) + (h01(j, 6) - 0.5) * 0.006;
      if (b - a < 0.015) continue;
      let P = ret(x0, x1, a, b);
      if (o.corte) P = corta(P, o.corte);
      g.set(varia(COR.tabua, 0.70 + 0.50 * k), L.GRAIN, 1);
      placa(g, P, -0.026 + z, 0.026 + z, { us: 1.9, ul: 0.42, deita: true, ou: k * 5, ov: j * 0.31, ch: 0.006, ao: sombra });
    }
  },
  pedra(g, x0, x1, y0, y1, o) {
    let N = ret(x0, x1, y0, y1);
    if (o.corte) N = corta(N, o.corte);
    g.set(COR.reboco, L.CONCRETE, 1.1);
    placa(g, N, -0.075, 0.075, { us: 0.9, ao: () => 0.55 });
    const h = 0.3767;
    for (let j = Math.floor(y0 / h + 1e-3); j * h < y1 - 0.01; j++) {
      let x = -M - (j % 2 ? 0.28 : 0);
      for (let i = 0; x < x1 && i < 9; i++) {
        const w = 0.42 + 0.34 * h01(j + 0.3, i, 51), a = Math.max(x0, x) + 0.012, b = Math.min(x1, x + w) - 0.012, c = Math.max(y0, j * h) + 0.012, d = Math.min(y1, (j + 1) * h) - 0.012;
        x += w;
        if (b - a < 0.05 || d - c < 0.05) continue;
        const q = (e) => (h01(j * 7 + i, e, 52) - 0.5) * 0.030;
        let P = [[a, c + Math.max(0, q(1))], [b, c + Math.max(0, q(2))], [b, d + Math.min(0, q(3))], [a, d + Math.min(0, q(4))]];
        if (o.corte) P = corta(P, o.corte);
        const z = 0.100 + q(5) * 0.7;
        g.set(varia(COR.pedra[(i * 3 + j * 5) & 3], 0.86 + 0.28 * h01(i, j, 53)), L.ROCK, 1);
        placa(g, P, -z, z, { us: 0.75, ou: i * 0.37, ov: j * 0.53, ch: 0.022, ao: sombra });
      }
    }
  },
  ferro(g, x0, x1, y0, y1, o) {
    let P = ret(x0, x1, y0, y1);
    if (o.corte) P = corta(P, o.corte);
    if (P.length < 3) return;
    const k = h01(x0 + y0, x1 + y1, 61);
    g.set(k > 0.6 ? varia(COR.ferrugem, 0.9) : COR.aco, k > 0.6 ? L.RUST : L.STEEL, 1, k > 0.6 ? 0.35 : 0.8);
    placa(g, P, -0.018, 0.018, { us: 0.8, ou: k * 3, ao: sombra });
    // Cinta de reforço e rebites nas bordas
    if (!o.corte && x1 - x0 > 0.9 && y1 - y0 > 0.9) {
      g.set(COR.acoE, L.STEEL, 1, 0.75);
      const ym = (y0 + y1) / 2;
      placa(g, ret(x0, x1, ym - 0.05, ym + 0.05), -0.030, 0.030, { us: 1 });
      for (let i = 0; i < 6; i++) for (const s of [1, -1]) rebite(g, x0 + ((i + 0.5) / 6) * (x1 - x0), ym, 0.030 * s, s);
    }
    g.set(varia(COR.aco, 0.8), L.STEEL, 0.9, 0.8);
    const nx = Math.max(2, Math.round((x1 - x0) / 0.4));
    for (let i = 0; i < nx; i++) {
      const x = x0 + ((i + 0.5) / nx) * (x1 - x0);
      for (const y of [y0 + 0.05, (o.corte ? Math.min(y1, topo(o.corte, x)) : y1) - 0.05]) if (y > y0 + 0.03) for (const s of [1, -1]) rebite(g, x, y, 0.018 * s, s);
    }
  },
};
const topo = ([a, b, c], x) => (c - a * x) / b;
// Armação em pé: montantes nas pontas e, se for o caso, travessas
function armacao(g, t, h, o = {}) {
  const X = o.x || [-M + 0.045, M - 0.045], hs = o.hs || X.map(() => h);
  X.forEach((x, i) => {
    const y = hs[i];
    if (y < 0.08) return;
    if (t === 'palha') tora(g, [x, -LAJE, 0], [x, y, 0], 0.050, i);
    else if (t === 'bambu') bambu(g, [x, -LAJE, 0], [x, y, 0], 0.062, i, 8);
    else if (t === 'madeira') caibro(g, x, (y - LAJE) / 2, 0, 0.10, y + LAJE, 0.12);
    else if (t === 'ferro') viga(g, x, (y - LAJE) / 2, 0, 0.07, y + LAJE, 0.09);
  });
  for (const [y, x0, x1] of o.t || []) {
    if (t === 'palha') for (const s of [1, -1]) tora(g, [x0, y, 0.082 * s], [x1, y, 0.082 * s], 0.021, s);
    else if (t === 'bambu') {
      for (const s of [1, -1]) bambu(g, [x0, y, 0.066 * s], [x1, y, 0.066 * s], 0.024, s);
      if (x1 - x0 > 1.5) for (const x of [-0.8, 0, 0.8]) amarra(g, x, y, 0, 0.034, 0.096);
    } else if (t === 'madeira') caibro(g, (x0 + x1) / 2, y, 0, x1 - x0, 0.09, 0.075);
    else if (t === 'ferro') viga(g, (x0 + x1) / 2, y, 0, x1 - x0, 0.06, 0.07);
  }
}
// Moldura de porta ou janela
function moldura(g, t, x, y0, y1, base) {
  const p = (x0, a, x1, b) => {
    const m = [(x0 + x1) / 2, (a + b) / 2], w = Math.abs(x1 - x0), h = Math.abs(b - a);
    if (t === 'palha') tora(g, [x0, a, 0], [x1, b, 0], 0.040);
    else if (t === 'bambu') bambu(g, [x0, a, 0], [x1, b, 0], 0.050, 3, 8);
    else if (t === 'ferro') viga(g, ...m, 0, w + 0.06, h + 0.06, 0.10);
    else caibro(g, ...m, 0, w + 0.085, h + 0.085, t === 'pedra' ? 0.24 : 0.13);
  };
  p(-x, y0, -x, y1);
  p(x, y0, x, y1);
  p(-x, y1, x, y1);
  if (base) p(-x, y0, x, y0);
}

const JAN = [0.55, 0.92, 1.78], POR = [0.50, 0, 2.02];
const PECA = {
  parede(g, t) {
    PANO[t](g, -M + (t === 'pedra' ? 0 : 0.09), M - (t === 'pedra' ? 0 : 0.09), -LAJE, AP, {});
    armacao(g, t, AP, { t: t === 'ferro' ? [[0.03, -M, M], [AP - 0.03, -M, M]] : t === 'madeira' ? [[AP - 0.045, -M, M]] : [[0.42, -M, M], [AP - 0.22, -M, M]] });
  },
  janela(g, t) {
    const e = t === 'pedra' ? 0 : 0.09, [x, a, b] = JAN;
    PANO[t](g, -M + e, -x, -LAJE, AP, {});
    PANO[t](g, x, M - e, -LAJE, AP, {});
    PANO[t](g, -x, x, -LAJE, a, {});
    PANO[t](g, -x, x, b, AP, {});
    moldura(g, t, x, a, b, true);
    armacao(g, t, AP, { t: t === 'pedra' ? [] : [[AP - 0.045, -M, M]] });
  },
  porta(g, t) {
    const e = t === 'pedra' ? 0 : 0.09, [x, , b] = POR;
    PANO[t](g, -M + e, -x, -LAJE, AP, {});
    PANO[t](g, x, M - e, -LAJE, AP, {});
    PANO[t](g, -x, x, b, AP, {});
    if (t === 'palha' || t === 'bambu') (t === 'palha' ? tora : bambu)(g, [-x, -0.055, 0], [x, -0.055, 0], 0.052);
    else PANO[t](g, -x, x, -LAJE, 0, {});
    moldura(g, t, x, 0, b);
    armacao(g, t, AP, { t: t === 'pedra' ? [] : [[AP - 0.045, -M, M]] });
  },
  mureta(g, t) {
    const e = t === 'pedra' ? 0 : 0.09;
    PANO[t](g, -M + e, M - e, -LAJE, SOBE - 0.06 - LAJE, {});
    armacao(g, t, SOBE - LAJE, { t: [[SOBE - LAJE - 0.04, -M, M]] });
    if (t === 'pedra') g.set(COR.pedra[2], L.ROCK, 1), g.push(0, SOBE - LAJE - 0.035, 0).box(G, 0.07, 0.26, { bevel: 0.012, us: 0.8 }).pop();
  },
  // Triângulo que fecha a lateral do telhado: sobe de x = -1,2 até x = +1,2
  empena(g, t) {
    const c = [-SOBE / G, 1, SOBE / 2];
    PANO[t](g, -M + 0.02, M - (t === 'pedra' ? 0 : 0.09), -LAJE, SOBE, { corte: c });
    armacao(g, t, SOBE, { x: [M - 0.045], hs: [SOBE - 0.02] });
    const a = [-M, 0.02, 0], b = [M, SOBE + 0.02, 0];
    if (t === 'palha') tora(g, a, b, 0.045);
    else if (t === 'bambu') bambu(g, a, b, 0.055, 1, 8);
    else {
      g.push(0, SOBE / 2 + 0.01, 0, 0, 0, Math.atan2(SOBE, G));
      if (t === 'ferro') viga(g, 0, 0, 0, RAMPA, 0.06, 0.08);
      else caibro(g, 0, 0, 0, RAMPA, 0.08, t === 'pedra' ? 0.24 : 0.12);
      g.pop();
    }
  },
  // Piso: a face de cima fica em y = 0
  piso(g, t) {
    if (t === 'palha') {
      for (let i = 0; i < 24; i++) tora(g, [-M, -0.05, -M + (i + 0.5) * 0.1], [M, -0.05, -M + (i + 0.5) * 0.1], 0.047, i);
      // Esteira de palha por cima
      g.set(COR.palha, L.THATCH, 1.1).sheet(12, 12, (u, v) => {
        const x = (u - 0.5) * 2.22, z = (0.5 - v) * 2.22;
        return [x, 0.004 + 0.010 * h01(x, z, 71) - (Math.abs(x) > 1.05 || Math.abs(z) > 1.05 ? 0.012 : 0), z];
      }, { us: 1, vs: 1, rect: [0, 0, 2.6, 2.6], normal: () => [0, 1, 0] });
    } else if (t === 'bambu') for (let i = 0; i < 26; i++) bambu(g, [-M, -0.047, -M + (i + 0.5) * 0.0923], [M, -0.047, -M + (i + 0.5) * 0.0923], 0.047, i);
    else if (t === 'madeira') for (let i = 0; i < 12; i++) {
      const k = h01(i, 72), z = -M + (i + 0.5) * 0.2;
      g.set(varia(COR.tabua, 0.72 + 0.46 * k), L.GRAIN, 1).push(0, -0.004 * h01(i, 73), z, -Math.PI / 2, 0, 0);
      placa(g, ret(-M, M, -0.097, 0.097), -0.044, 0, { us: 1.9, ul: 0.42, deita: true, ou: k * 5, ov: i * 0.31, ch: 0.005, so: 1 });
      g.pop();
    } else if (t === 'pedra') {
      g.set(COR.reboco, L.CONCRETE, 1.1).push(0, -0.075, 0).box(G, 0.125, G, { bevel: 0, us: 0.8, ao: 0.7 }).pop();
      g.push(0, 0, 0, -Math.PI / 2, 0, 0);
      const n = 5, pt = (i, j) => [-M + (i / n) * G + (i > 0 && i < n ? (h01(i, j, 74) - 0.5) * 0.20 : 0), -M + (j / n) * G + (j > 0 && j < n ? (h01(i, j, 75) - 0.5) * 0.20 : 0)];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const c = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], mx = c.reduce((s, p) => s + p[0], 0) / 4, my = c.reduce((s, p) => s + p[1], 0) / 4;
        g.set(varia(COR.pedra[(i * 3 + j * 5) & 3], 0.88 + 0.26 * h01(i, j, 76)), L.ROCK, 1);
        placa(g, c.map(([x, y]) => [mx + (x - mx) * 0.965, my + (y - my) * 0.965]), -0.03, 0, { us: 0.75, ou: i * 0.4, ov: j * 0.6, ch: 0.008, so: 1 });
      }
      g.pop();
    } else {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const k = h01(i, j, 77);
        g.set(k > 0.55 ? varia(COR.ferrugem, 0.85) : COR.aco, k > 0.55 ? L.RUST : L.STEEL, 1, k > 0.55 ? 0.3 : 0.8).push(-0.6 + i * 1.2, -0.012, -0.6 + j * 1.2).box(1.19, 0.024, 1.19, { bevel: 0.004, us: 0.8, ou: k * 3 }).pop();
      }
      g.push(0, 0, 0, -Math.PI / 2, 0, 0).set(varia(COR.aco, 0.8), L.STEEL, 0.9, 0.8);
      for (const a of [-1.12, -0.08, 0.08, 1.12]) for (let i = 0; i < 6; i++) rebite(g, a, -1.0 + i * 0.4, 0);
      g.pop();
    }
    // Barrotes por baixo
    if (t !== 'pedra') for (const x of [-M + 0.06, 0, M - 0.06]) {
      if (t === 'palha') tora(g, [x, -0.115, -M], [x, -0.115, M], 0.045);
      else if (t === 'bambu') bambu(g, [x, -0.115, -M], [x, -0.115, M], 0.045, 5);
      else if (t === 'madeira') caibro(g, x, -0.092, 0, 0.09, 0.096, G, 0.75);
      else viga(g, x, -0.082, 0, 0.08, 0.116, G, 0.75);
    }
  },
  // Teto plano: mais leve que o piso, com a armação à vista por baixo. A face de cima fica em y = 0 e aguenta gente em cima
  teto(g, t) {
    const E = [-M + 0.05, -0.575, 0, 0.575, M - 0.05];
    if (t === 'palha') {
      for (const x of E) tora(g, [x, -0.108, -M], [x, -0.108, M], 0.034, 3);
      // Feixes de palha deitados lado a lado, presos por varas
      for (let j = 0; j < 8; j++) {
        const z = -M + (j + 0.5) * 0.3, k = h01(j, 71);
        g.set(varia(COR.palha, 0.84 + 0.30 * k), L.THATCH, 1.1);
        g.tube([[-M - 0.02, -0.040, z], [0, -0.036 - 0.006 * k, z], [M + 0.02, -0.040, z]], (q, a) => 1 / Math.hypot(Math.cos(a) / 0.036, Math.sin(a) / 0.165), 8, { us: 1, vs: 1.1, v0: k * 3, cap0: true, cap1: true, up: [0, 1, 0] });
      }
      for (const x of [-0.8, 0, 0.8]) tora(g, [x, -0.010, -M], [x, -0.010, M], 0.017, 7);
    } else if (t === 'bambu') {
      // Esteira de taquara trançada entre varas
      g.set(COR.bambu, L.WICKER, 1).push(0, 0, 0, -Math.PI / 2, 0, 0);
      placa(g, ret(-M, M, -M, M), -0.052, -0.030, { us: 1.5 });
      g.pop();
      for (const x of [-M + 0.05, M - 0.05]) bambu(g, [x, -0.090, -M], [x, -0.090, M], 0.048, 5);
      for (const x of [-0.575, 0, 0.575]) bambu(g, [x, -0.086, -M], [x, -0.086, M], 0.036, 6);
      for (let i = 0; i < 7; i++) bambu(g, [-M, -0.017, -M + 0.05 + i * (2.3 / 6)], [M, -0.017, -M + 0.05 + i * (2.3 / 6)], 0.018, i, 5);
      for (const x of [-M + 0.05, M - 0.05]) for (const z of [-0.7, 0.7]) g.push(x, -0.055, z), amarra(g, 0, 0, 0, 0.075, 0.075, 0.05), g.pop();
    } else if (t === 'madeira') {
      for (const x of E) caibro(g, x, -0.092, 0, 0.065, 0.096, G, 0.8);
      g.push(0, 0, 0, -Math.PI / 2, 0, 0);
      for (let i = 0; i < 9; i++) {
        const w = G / 9, k = h01(i, 78);
        g.set(varia(COR.tabua, 0.66 + 0.46 * k), L.GRAIN, 1);
        placa(g, ret(-M, M, -M + i * w + 0.002, -M + (i + 1) * w - 0.002), -0.044, -0.002 - 0.004 * h01(i, 79), { us: 1.9, ul: 0.42, deita: true, ou: k * 5, ov: i * 0.31, ch: 0.004 });
      }
      g.pop();
    } else if (t === 'pedra') {
      // Lajes de pedra em cima de caibros, com forro de tábua
      for (const x of E) caibro(g, x, -0.100, 0, 0.085, 0.080, G, 0.8);
      g.push(0, 0, 0, -Math.PI / 2, 0, 0).set(COR.tabuaE, L.PLANK, 1);
      placa(g, ret(-M, M, -M, M), -0.062, -0.046, { us: 0.9, ao: () => 0.75 });
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const w = 0.8, q = (e) => h01(i * 3 + j, e, 80);
        g.set(varia(COR.pedra[(i * 2 + j * 3) & 3], 0.84 + 0.28 * q(1)), L.ROCK, 1);
        placa(g, ret(-M + i * w + 0.006, -M + (i + 1) * w - 0.006, -M + j * w + 0.006, -M + (j + 1) * w - 0.006), -0.046, -0.003 * q(2), { us: 0.75, ou: q(3) * 3, ov: q(4) * 3, ch: 0.007, so: 1 });
      }
      g.pop();
    } else {
      // Chapa ondulada deitada em cima das terças
      for (const z of E) viga(g, 0, -0.092, z, G, 0.096, 0.05, 0.8);
      const nx = 48, y = (i) => -0.022 + 0.020 * Math.cos((i * Math.PI) / 2), dy = (i) => -0.63 * Math.sin((i * Math.PI) / 2);
      for (const s of [1, -1]) {
        g.set(COR.aco, L.STEEL, 1, 0.8);
        const id = [M, -M].map((z) => Array.from({ length: nx + 1 }, (_, i) => {
          const l = Math.hypot(dy(i), 1), x = -M + (i / nx) * G;
          return g.v(x, y(i) - (s < 0 ? 0.004 : 0), z, (-dy(i) / l) * s, s / l, 0, x * 0.8, z * 0.8, s > 0 ? 0.78 + 0.22 * Math.cos((i * Math.PI) / 2) : 0.7);
        }));
        for (let i = 0; i < nx; i++) {
          const [a, b, c, d] = [id[0][i], id[0][i + 1], id[1][i + 1], id[1][i]];
          if (s > 0) g.tri(a, b, c), g.tri(a, c, d);
          else g.tri(a, c, b), g.tri(a, d, c);
        }
      }
    }
  },
  // Telhado: beiral em z = +1,2 (y = 0), alto em z = -1,2 (y = 1,2)
  telhado(g, t, x0 = -M, x1 = M) {
    const y0 = -0.30, y1 = RAMPA + 0.02, w = x1 - x0;
    g.push(0, 0.02, M, INCL, 0, 0);
    if (t === 'palha') {
      const n = 8, hh = (y1 - y0) / n;
      for (let j = 0; j < n; j++) {
        const yb = y0 + j * hh, nx = Math.ceil(w / 0.2);
        g.set(varia(COR.palha, 0.84 + 0.28 * h01(j, 81)), L.THATCH, 1.1);
        const id = [0, 1].map((v) => Array.from({ length: nx + 1 }, (_, i) => {
          const x = x0 + (i / nx) * w, e = h01(x + j, j, 82) - 0.5;
          return g.v(x, v ? Math.min(y1, yb + hh * 1.35) : yb - 0.04 + e * 0.11, v ? 0.055 : 0.115 + e * 0.02, 0, -0.22, 0.97, x * 1.15 + j * 0.37, v * 0.45, v ? 0.5 : 1);
        })), lo = Array.from({ length: nx + 1 }, (_, i) => {
          const x = x0 + (i / nx) * w, e = h01(x + j, j, 82) - 0.5;
          return g.v(x, yb - 0.02 + e * 0.11, 0.045, 0, -0.95, -0.3, x * 1.15, 0.1, 0.45);
        });
        for (let i = 0; i < nx; i++) {
          g.tri(id[0][i], id[0][i + 1], id[1][i + 1]);
          g.tri(id[0][i], id[1][i + 1], id[1][i]);
          g.tri(lo[i], lo[i + 1], id[0][i + 1]);
          g.tri(lo[i], id[0][i + 1], id[0][i]);
        }
      }
      // Forro de palha visto por dentro
      g.set(varia(COR.palha, 0.62), L.THATCH, 1.1);
      const f = [[x0, y0 + 0.05], [x1, y0 + 0.05], [x1, y1], [x0, y1]].map(([x, y]) => g.v(x, y, 0.045, 0, 0, -1, x * 1.15, y * 1.15, 0.7));
      g.tri(f[0], f[2], f[1]);
      g.tri(f[0], f[3], f[2]);
    } else if (t === 'bambu') {
      for (let i = 0, k = Math.round(w / 0.0923); i < k; i++) bambu(g, [x0 + (i + 0.5) * 0.0923, y0, 0.055 + (i % 2) * 0.018], [x0 + (i + 0.5) * 0.0923, y1, 0.055 + (i % 2) * 0.018], 0.049, i);
    } else if (t === 'madeira') {
      const n = 13, hh = (y1 - y0) / n;
      for (let j = 0; j < n; j++) {
        const k = h01(j, 84), c = -M + 0.8 + k * 0.9;
        for (const [a, b, q] of w < G ? [[x0, x1, 2]] : [[-M, c - 0.003, 0], [c + 0.003, M, 1]]) {
          g.set(varia(COR.tabua, 0.62 + 0.48 * h01(j, q, 85)), L.GRAIN, 1).push(0, y0 + j * hh, 0.036, 0.062, 0, 0);
          placa(g, ret(a, b, -0.03, hh + 0.03), 0, 0.026, { us: 1.9, ul: 0.42, deita: true, ou: k * 5 + q, ov: j * 0.3 });
          g.pop();
        }
      }
    } else if (t === 'pedra') {
      const n = 9, hh = (y1 - y0) / n;
      g.set(COR.tabuaE, L.PLANK, 1);
      placa(g, ret(x0, x1, y0 + 0.03, y1), 0.020, 0.038, { us: 0.9, ao: () => 0.7 });
      for (let j = 0; j < n; j++) for (let i = 0; i < Math.round(w / 0.4) || i < 1; i++) {
        const l = Math.min(0.4, w), x = x0 + i * l + (j % 2 && w === G ? l / 2 : 0), a = Math.max(x0, x), b = Math.min(x1, x + l), k = h01(i, j, 86);
        const L2 = [[a + 0.006, b - 0.006]];
        if (j % 2 && i === 5) L2.push([-M + 0.006, -M + l / 2 - 0.006]);
        for (const [p, q] of L2) {
          g.set(varia(srgb(0x6d7276), 0.75 + 0.45 * k), L.ROCK, 0.9).push(0, y0 + j * hh, 0.040, 0.075, 0, 0);
          placa(g, ret(p, q, -0.025 - 0.02 * k, hh + 0.03), 0, 0.018, { us: 0.8, ou: i * 0.4, ov: j * 0.3 });
          g.pop();
        }
      }
    } else {
      // Chapa ondulada, com as duas faces
      const nx = Math.round(w / 0.05), z = (i) => 0.052 + 0.020 * Math.cos(i * Math.PI / 2), dz = (i) => -0.63 * Math.sin(i * Math.PI / 2);
      for (const s of [1, -1]) {
        g.set(COR.aco, L.STEEL, 1, 0.8);
        const id = [y0, (y0 + y1) / 2, y1].map((y) => Array.from({ length: nx + 1 }, (_, i) => {
          const l = Math.hypot(dz(i), 1);
          return g.v(x0 + (i / nx) * w, y, z(i) - (s < 0 ? 0.004 : 0), (-dz(i) / l) * s, 0, s / l, (x0 + (i / nx) * w) * 0.8, y * 0.8, s > 0 ? 0.75 + 0.25 * Math.cos(i * Math.PI / 2) : 0.7);
        }));
        for (let r = 0; r < 2; r++) for (let i = 0; i < nx; i++) {
          const [a, b, c, d] = [id[r][i], id[r][i + 1], id[r + 1][i + 1], id[r + 1][i]];
          if (s > 0) g.tri(a, b, c), g.tri(a, c, d);
          else g.tri(a, c, b), g.tri(a, d, c);
        }
      }
    }
    // Caibros
    for (const x of w < G ? [x1 - 0.05] : [-M + 0.05, 0, M - 0.05]) {
      if (t === 'palha') tora(g, [x, y0 + 0.06, 0], [x, y1, 0], 0.042);
      else if (t === 'bambu') bambu(g, [x, y0 + 0.06, 0], [x, y1, 0], 0.042, 7);
      else if (t === 'ferro') viga(g, x, (y0 + y1) / 2, 0, 0.05, y1 - y0 - 0.06, 0.06, 0.8);
      else caibro(g, x, (y0 + y1) / 2, 0, 0.07, y1 - y0 - 0.06, 0.08, 0.8);
    }
    g.pop();
  },
  // Escada: sobe um andar, de z = +1,2 (y = 0) a z = -1,2 (y = 2,4)
  escada(g, t) {
    const n = 10, w = 1.10;
    for (let i = 0; i < n; i++) {
      const y = ((i + 1) / n) * H, z = M - ((i + 0.5) / n) * G;
      if (t === 'palha') for (const d of [-0.06, 0.04]) tora(g, [-w, y - 0.05, z + d], [w, y - 0.05, z + d], 0.048, i);
      else if (t === 'bambu') for (const d of [-0.085, 0, 0.085]) bambu(g, [-w, y - 0.043, z + d], [w, y - 0.043, z + d], 0.043, i);
      else if (t === 'madeira') caibro(g, 0, y - 0.022, z, w * 2, 0.044, 0.29);
      else if (t === 'ferro') viga(g, 0, y - 0.015, z, w * 2, 0.030, 0.26);
      else g.set(varia(COR.pedra[i & 3], 0.92 + 0.2 * h01(i, 91)), L.ROCK, 1).push(0, y - 0.17, z).box(w * 2, 0.34, 0.25, { bevel: 0.014, us: 0.8, ou: i * 0.37 }).pop();
    }
    const a = Math.atan2(H, G), c = Math.hypot(H, G);
    if (t !== 'pedra') for (const s of [-1, 1]) {
      const x = s * (w - 0.02);
      if (t === 'palha') tora(g, [x, -0.02, M - 0.04], [x, H - 0.12, -M + 0.02], 0.062, s);
      else if (t === 'bambu') bambu(g, [x, -0.02, M - 0.04], [x, H - 0.12, -M + 0.02], 0.062, s, 8);
      else {
        g.push(x, H / 2 - 0.09, 0, -(Math.PI / 2 - a), 0, 0);
        if (t === 'ferro') viga(g, 0, 0, 0, 0.045, c - 0.10, 0.17);
        else caibro(g, 0, 0, 0, 0.06, c - 0.12, 0.20);
        g.pop();
      }
    }
  },
  pilar(g, t, h = H - 0.012) {
    if (t === 'palha') tora(g, [0, -0.02, 0], [0, h, 0], 0.085);
    else if (t === 'bambu') {
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bambu(g, [x * 0.05, -0.02, z * 0.05], [x * 0.05, h, z * 0.05], 0.052, x + z * 2, 7);
      for (const y of [0.35, h / 2, h - 0.3]) if (h > 0.9 || y === h / 2) g.push(0, y, 0, 0, 0, Math.PI / 2), amarra(g, 0, 0, 0, 0.112, 0.112, 0.07), g.pop();
    } else if (t === 'madeira') caibro(g, 0, h / 2, 0, 0.17, h, 0.17);
    else if (t === 'pedra') {
      const n = Math.max(1, Math.round(h / 0.32));
      for (let i = 0; i < n; i++) g.set(varia(COR.pedra[(i * 5) & 3], 0.9 + 0.2 * h01(i, 95)), L.ROCK, 1).push(0, ((i + 0.5) / n) * h, 0, 0, (h01(i, 96) - 0.5) * 0.10, 0).box(0.34, h / n - 0.008, 0.34, { bevel: 0.022, us: 0.8, ou: i * 0.4 }).pop();
    } else for (const [w, d, x] of [[0.026, 0.15, 0], [0.16, 0.022, 1], [0.16, 0.022, -1]]) viga(g, 0, h / 2, x * 0.075, w, h, d);
  },
  // Viga solta: 2,4 m, deitada ao longo de x, com o centro em y = 0
  viga(g, t) {
    g.push(M, 0, 0, 0, 0, Math.PI / 2);
    PECA.pilar(g, t, G);
    g.pop();
  },
  pe: (g, t) => PECA.pilar(g, t, 1),
  // Degrau solto na frente das portas: a face de cima fica em y = 0 e os pés entram no chão
  degrau(g, t) {
    if (t === 'palha' || t === 'bambu') {
      const f = t === 'palha' ? tora : bambu, r = 0.048;
      for (const x of [-0.42, 0.42]) for (const z of [-0.09, 0.09]) f(g, [x, -0.9, z], [x, -0.07, z], 0.042, x + z);
      for (let i = 0; i < 3; i++) f(g, [-0.55, -r, (i - 1) * 0.098], [0.55, -r, (i - 1) * 0.098], r, i);
    } else if (t === 'madeira') {
      for (const x of [-0.46, 0.46]) caibro(g, x, -0.47, 0, 0.05, 0.86, 0.25);
      g.set(varia(COR.tabua, 0.92), L.GRAIN, 1).push(0, 0, 0, -Math.PI / 2, 0, 0);
      placa(g, ret(-0.56, 0.56, -0.155, 0.155), -0.045, 0, { us: 1.9, ul: 0.42, deita: true, ou: 2.1, ov: 0.4, ch: 0.007, so: 1 });
      g.pop();
    } else if (t === 'pedra') {
      g.set(varia(COR.pedra[1], 0.92), L.ROCK, 1).push(0, -0.50, 0).box(1.04, 0.80, 0.30, { bevel: 0.02, us: 0.75, ou: 0.3 }).pop();
      g.set(varia(COR.pedra[2], 1.02), L.ROCK, 1).push(0, -0.05, 0).box(1.14, 0.10, 0.34, { bevel: 0.022, us: 0.75, ou: 0.8 }).pop();
    } else {
      g.set(COR.aco, L.STEEL, 1, 0.8).push(0, -0.012, 0).box(1.12, 0.024, 0.31, { bevel: 0.004, us: 0.8 }).pop();
      for (const x of [-0.5, 0.5]) viga(g, x, -0.46, 0, 0.03, 0.88, 0.22);
    }
  },
  // Arremates que a casa põe sozinha: canto onde duas paredes se encontram, aba do telhado na ponta e cumeeira
  quina(g, t) {
    g.push(0, -LAJE, 0);
    PECA.pilar(g, t, H);
    g.pop();
  },
  quininha(g, t) {
    g.push(0, -LAJE, 0);
    PECA.pilar(g, t, SOBE);
    g.pop();
  },
  aba: (g, t) => PECA.telhado(g, t, M, M + 0.277),
  cumeeira(g, t) {
    const a = Math.atan2(SOBE, G);
    if (t === 'palha') {
      g.set(varia(COR.palha, 0.92), L.THATCH, 1.1).tube([[-M, 0.10, 0], [0, 0.11, 0], [M, 0.10, 0]], (q, b) => 0.13 * (1 + 0.10 * Math.sin(b * 5 + q * 9)), 9, { us: 1, vs: 0.45, cap0: true, cap1: true });
      for (const x of [-0.8, 0, 0.8]) g.push(x, 0.10, 0), amarra(g, 0, 0, 0, 0.142, 0.142, 0.06), g.pop();
    } else if (t === 'bambu') {
      for (const [y, z] of [[0.10, -0.075], [0.10, 0.075], [0.165, 0]]) bambu(g, [-M, y, z], [M, y, z], 0.058, z * 9, 7);
      for (const x of [-0.8, 0, 0.8]) g.push(x, 0.12, 0), amarra(g, 0, 0, 0, 0.11, 0.14, 0.05), g.pop();
    } else for (const s of [1, -1]) {
      g.push(0, 0.115, 0, s * a, 0, 0);
      if (t === 'madeira') caibro(g, 0, 0, s * 0.10, G, 0.026, 0.21);
      else if (t === 'ferro') g.set(COR.aco, L.STEEL, 1, 0.8).push(0, 0, s * 0.11).box(G, 0.010, 0.23, { bevel: 0, us: 0.8 }).pop();
      else for (let i = 0; i < 6; i++) g.set(varia(srgb(0x6d7276), 0.8 + 0.4 * h01(i, s, 88)), L.ROCK, 0.9).push(-M + (i + 0.5) * 0.4, 0.004 * (i % 2), s * 0.10).box(0.392, 0.026, 0.21, { bevel: 0.004, us: 0.8, ou: i * 0.4 }).pop();
      g.pop();
    }
  },
  // Folha da porta: dobradiça em x = 0, abre para +z
  folha(g, t) {
    const w = 0.93, h = 1.97;
    if (t === 'palha' || t === 'bambu') {
      for (const [a, b] of [[[0.04, 0.02, 0], [0.04, h, 0]], [[w - 0.04, 0.02, 0], [w - 0.04, h, 0]]]) t === 'palha' ? tora(g, a, b, 0.030) : bambu(g, a, b, 0.036, 1, 7);
      if (t === 'bambu') for (let i = 0; i < 9; i++) bambu(g, [0.115 + i * 0.0875, 0.05, 0], [0.115 + i * 0.0875, h - 0.03, 0], 0.040, i);
      else g.push(w / 2, 0, 0), PANO.palha(g, -w / 2 + 0.06, w / 2 - 0.06, 0.06, h - 0.02, {}), g.pop();
      for (const y of [0.30, 1.0, 1.70]) for (const s of [1, -1]) (t === 'palha' ? tora : bambu)(g, [0.02, y, 0.058 * s], [w - 0.02, y, 0.058 * s], 0.020, s);
    } else if (t === 'ferro') {
      g.set(COR.aco, L.STEEL, 1, 0.8);
      placa(g, ret(0, w, 0.01, h), -0.022, 0.022, { us: 0.8, ao: sombra });
      g.set(COR.acoE, L.STEEL, 1, 0.75);
      for (const y of [0.22, 1.0, 1.78]) placa(g, ret(0, w, y - 0.045, y + 0.045), -0.034, 0.034, { us: 1 });
      for (const y of [0.22, 1.0, 1.78]) for (let i = 0; i < 5; i++) for (const s of [1, -1]) rebite(g, 0.09 + i * 0.188, y, 0.034 * s, s);
    } else {
      for (let i = 0; i < 6; i++) {
        const k = h01(i, 97);
        g.set(varia(t === 'pedra' ? COR.tabuaE : COR.tabua, 0.78 + 0.40 * k), L.GRAIN, 1);
        placa(g, ret(i * (w / 6) + 0.002, (i + 1) * (w / 6) - 0.002, 0.01, h), -0.022, 0.022, { us: 1.9, ul: 0.42, ou: k * 4, ov: i * 0.3, ch: 0.005, ao: sombra });
      }
      if (t === 'pedra') {
        for (const y of [0.32, 1.66]) {
          g.set(COR.acoE, L.STEEL, 1, 0.75);
          placa(g, ret(0, w - 0.06, y - 0.04, y + 0.04), -0.032, 0.032, { us: 1 });
          for (let i = 0; i < 4; i++) for (const s of [1, -1]) rebite(g, 0.1 + i * 0.22, y, 0.032 * s, s);
        }
      } else {
        for (const y of [0.32, 1.66]) for (const s of [1, -1]) caibro(g, w / 2, y, 0.034 * s, w - 0.06, 0.11, 0.024);
        const a = Math.atan2(1.34, w - 0.06);
        for (const s of [1, -1]) caibro(g, w / 2, 0.99, 0.034 * s, Math.hypot(1.20, w - 0.10), 0.10, 0.022, 1, 0, a * s * s);
      }
    }
    // Puxador dos dois lados
    for (const s of [1, -1]) {
      g.set(t === 'palha' || t === 'bambu' ? COR.corda : COR.acoE, t === 'palha' || t === 'bambu' ? L.ROPE : L.STEEL, 1, t === 'palha' || t === 'bambu' ? 0 : 0.75);
      g.tube([[w - 0.11, 0.93, 0.03 * s], [w - 0.11, 0.95, 0.085 * s], [w - 0.11, 1.09, 0.085 * s], [w - 0.11, 1.11, 0.03 * s]], 0.011, 5, { us: 1, vs: 6 });
    }
  },
};
export const PECAS = Object.keys(PECA);

// ---- Versão de longe: poucas faces, com a mesma textura. Também é ela que faz a sombra ----
const PELE = {
  palha: [COR.palha, L.THATCH, 0, 1, 0.45, 0.05], bambu: [varia(COR.bambu, 0.86), L.PLANK, 0, 2.17, 0.5, 0.045], madeira: [varia(COR.tabua, 0.95), L.PLANK, 1, 1.06, 0.5, 0.024],
  pedra: [COR.pedra[1], L.BRICK, 0, 0.5, 0.5, 0.095], ferro: [varia(COR.aco, 0.92), L.STEEL, 0, 0.6, 0.6, 0.017],
};
const chapa = (g, t, P, o = {}) => {
  const [c, l, d, us, ul, e] = PELE[t];
  g.set(c, l, 1, t === 'ferro' ? 0.7 : 0);
  return placa(g, P, o.z0 ?? -e, o.z1 ?? e, { us, ul, deita: !!d !== !!o.gira, ao: o.ao || sombra });
};
const furo = (g, t, x, a, b) => {
  chapa(g, t, ret(-M, -x, -LAJE, AP));
  chapa(g, t, ret(x, M, -LAJE, AP));
  chapa(g, t, ret(-x, x, b, AP));
  chapa(g, t, ret(-x, x, -LAJE, a));
};
const LONGE = {
  parede: (g, t) => chapa(g, t, ret(-M, M, -LAJE, AP)),
  janela: (g, t) => furo(g, t, ...JAN),
  porta: (g, t) => furo(g, t, ...POR),
  mureta: (g, t) => chapa(g, t, ret(-M, M, -LAJE, SOBE - LAJE)),
  empena: (g, t) => chapa(g, t, corta(ret(-M, M, -LAJE, SOBE), [-SOBE / G, 1, SOBE / 2])),
  piso: (g, t) => chapa(g.push(0, 0, 0, -Math.PI / 2, 0, 0), t, ret(-M, M, -M, M), { z0: -LAJE, z1: -0.004, gira: 1, ao: () => 1 }).pop(),
  teto: (g, t) => chapa(g.push(0, 0, 0, -Math.PI / 2, 0, 0), t, ret(-M, M, -M, M), { z0: -0.12, z1: -0.004, gira: 1, ao: () => 1 }).pop(),
  telhado(g, t, x0 = -M, x1 = M) {
    if (t === 'pedra') g.set(srgb(0x5d6266), L.ROCK, 0.9);
    g.push(0, 0.02, M, INCL, 0, 0);
    if (t === 'pedra') placa(g, ret(x0, x1, -0.30, RAMPA), 0.01, 0.055, { us: 0.8 });
    else chapa(g, t, ret(x0, x1, -0.30, RAMPA), { z0: 0.005, z1: 0.055, ao: () => 1 });
    g.pop();
  },
  escada(g, t) {
    const [c, , , us, ul] = PELE[t], n = 5;
    g.set(c, t === 'pedra' ? L.ROCK : t === 'ferro' ? L.STEEL : t === 'palha' ? L.BARK : L.GRAIN, 1, t === 'ferro' ? 0.7 : 0);
    for (let i = 0; i < n; i++) g.push(0, ((i + 0.5) / n) * H, M - ((i + 0.5) / n) * G).box(2.2, t === 'pedra' ? 0.5 : 0.10, 0.44, { bevel: 0, us }).pop();
    if (t !== 'pedra') for (const s of [-1, 1]) g.push(s * 1.08, H / 2 - 0.09, 0, -Math.PI / 4, 0, 0).box(0.07, Math.hypot(H, G) - 0.1, 0.16, { bevel: 0, us: ul }).pop();
  },
  pilar(g, t, h = H - 0.012) {
    const [c, , , us] = PELE[t], w = t === 'pedra' ? 0.33 : 0.16;
    g.set(c, t === 'pedra' ? L.ROCK : t === 'ferro' ? L.STEEL : t === 'palha' ? L.BARK : L.GRAIN, 1, t === 'ferro' ? 0.7 : 0).push(0, h / 2, 0).box(w, h, w, { bevel: 0, us }).pop();
  },
  viga(g, t) {
    g.push(M, 0, 0, 0, 0, Math.PI / 2);
    LONGE.pilar(g, t, G);
    g.pop();
  },
  folha: (g, t) => chapa(g, t, ret(0, 0.93, 0.01, 1.97)),
};
LONGE.pe = (g, t) => LONGE.pilar(g, t, 1);
LONGE.degrau = (g, t) => {
  const [c, , , us] = PELE[t];
  g.set(c, t === 'pedra' ? L.ROCK : t === 'ferro' ? L.STEEL : t === 'palha' ? L.BARK : L.GRAIN, 1, t === 'ferro' ? 0.7 : 0).push(0, -0.45, 0).box(1.1, 0.9, 0.30, { bevel: 0, us }).pop();
};
LONGE.aba = (g, t) => LONGE.telhado(g, t, M, M + 0.277);
LONGE.quina = (g, t) => LONGE.pilar(g.push(0, -LAJE, 0), t, H) || g.pop();
LONGE.quininha = (g, t) => LONGE.pilar(g.push(0, -LAJE, 0), t, SOBE) || g.pop();
LONGE.cumeeira = (g, t) => {
  const [c, , , us] = PELE[t];
  g.set(t === 'pedra' ? srgb(0x5d6266) : c, t === 'pedra' ? L.ROCK : t === 'ferro' ? L.STEEL : L.GRAIN, 1, t === 'ferro' ? 0.7 : 0).push(0, 0.10, 0).box(G, 0.09, 0.24, { bevel: 0, us }).pop();
};

const cache = {};
// lod 0: de perto; 1: de longe e sombra
export const casaGeo = (k, t, lod = 0) => (cache[k + t + lod] ??= (() => {
  const g = new Geo();
  (lod ? LONGE : PECA)[k](g, t);
  return g.build();
})());

// Junta várias peças numa malha só. Cada item traz { k, t, M } (matriz sem escala negativa); luz(x, y, z, nx, ny, nz) devolve
// [claridade, abrigo] do ponto: por dentro da casa a luz do céu entra menos e a chuva não molha.
// Meia precisão quando o navegador tem: metade da memória
const F16 = typeof Float16Array === 'undefined' ? Float32Array : Float16Array, byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255)), sinal = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
export function junta(L0, lod = 0, luz = null) {
  let nv = 0, ni = 0;
  const S = L0.map((q) => {
    const g = casaGeo(q.k, q.t, lod);
    nv += g.attributes.position.count;
    ni += g.index.count;
    return g;
  });
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new F16(nv * 2), C = new Uint8Array(nv * 4), A = new F16(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  S.forEach((g, q) => {
    const e = L0[q].M.elements, a = g.attributes, p = a.position.array, n = a.normal.array, u = a.uv.array, c = a.color.array, m = a.aMat.array, x = g.index.array, nn = a.position.count;
    for (let k = 0; k < x.length; k++) I[i++] = x[k] + v;
    for (let k = 0; k < nn; k++, v++) {
      const X = p[k * 3], Y = p[k * 3 + 1], Z = p[k * 3 + 2], nx = n[k * 3], ny = n[k * 3 + 1], nz = n[k * 3 + 2];
      const x1 = e[0] * X + e[4] * Y + e[8] * Z + e[12], y1 = e[1] * X + e[5] * Y + e[9] * Z + e[13], z1 = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      let a1 = e[0] * nx + e[4] * ny + e[8] * nz, b1 = e[1] * nx + e[5] * ny + e[9] * nz, c1 = e[2] * nx + e[6] * ny + e[10] * nz;
      const l = Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1) || 1;
      a1 /= l, b1 /= l, c1 /= l;
      P[v * 3] = x1, P[v * 3 + 1] = y1, P[v * 3 + 2] = z1;
      N[v * 4] = sinal(a1), N[v * 4 + 1] = sinal(b1), N[v * 4 + 2] = sinal(c1);
      U[v * 2] = u[k * 2], U[v * 2 + 1] = u[k * 2 + 1];
      const w = luz ? luz(x1, y1, z1, a1, b1, c1, L0[q]) : null;
      for (let j = 0; j < 3; j++) C[v * 4 + j] = byte(c[k * 4 + j]);
      C[v * 4 + 3] = byte(c[k * 4 + 3] * (w ? w[0] : 1));
      A[v * 4] = m[k * 4] + (w ? w[1] * 0.2 : 0);
      for (let j = 1; j < 4; j++) A[v * 4 + j] = m[k * 4 + j];
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 4, true));
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setAttribute('color', new BufferAttribute(C, 4, true));
  g.setAttribute('aMat', new BufferAttribute(A, 4));
  g.setIndex(new BufferAttribute(I, 1));
  g.computeBoundingSphere();
  return g;
}

// ---- Encaixe ----
// Uma casa é uma malha de células de 2,4 m. Alturas contam em meios andares (n = 1,2 m). q: quartos de volta.
//   piso, telhado, escada: célula (i, j)     parede e parentes: borda d da célula (0: lado -z, 1: lado -x)     pilar: quina -x -z
const R4 = [0, 1, 2, 3].map((q) => new Matrix4().makeRotationY((q * Math.PI) / 2)), _a = new Matrix4();
export const BORDA = new Set(['parede', 'janela', 'porta', 'mureta', 'empena', 'viga']);
export const lugar = (k, i, j, n, d = 0, q = 0) => {
  const w = BORDA.has(k), c = k === 'pilar' || k === 'pe', x = (i - (c || (w && d) ? 0.5 : 0)) * G, z = (j - (c || (w && !d) ? 0.5 : 0)) * G;
  return new Matrix4().makeTranslation(x, n * SOBE - (k === 'viga' ? 0.10 : 0), z).multiply(R4[(w ? d + q * 2 : q) & 3]);
};
// Arremates de uma lista de peças { k, t, i, j, n, d, q }: cantos, abas e cumeeiras que ninguém precisa colocar à mão
export function arremates(L) {
  const o = [], C = new Map(), T = new Map(), P = new Set();
  const poe = (k, t, M) => o.push({ k, t, M });
  for (const p of L) {
    if (p.o === 2) continue;
    if (p.k === 'pilar') P.add(`${p.i},${p.j},${p.n}`);
    if (p.k === 'telhado') T.set(`${p.i},${p.j},${p.n}`, p);
    if (!['parede', 'janela', 'porta', 'mureta'].includes(p.k)) continue;
    for (const e of [0, 1]) {
      const i = p.i + (p.d ? 0 : e), j = p.j + (p.d ? e : 0), k = `${i},${j},${p.n}`, c = C.get(k) || { i, j, n: p.n, d: 0, h: 0 };
      c.d |= 1 << p.d;
      if (p.k !== 'mureta') c.h = 1, c.t = p.t;
      c.t ??= p.t;
      C.set(k, c);
    }
  }
  for (const [k, c] of C) if (c.d === 3 && !P.has(k)) poe(c.h ? 'quina' : 'quininha', c.t, lugar('pilar', c.i, c.j, c.n));
  for (const p of T.values()) {
    const q = p.q & 3, [ax, az] = [[1, 0], [0, -1], [-1, 0], [0, 1]][q], at = (x, z) => T.get(`${p.i + x},${p.j + z},${p.n}`), M0 = lugar('telhado', p.i, p.j, p.n, 0, q);
    // Aba nas pontas, para a chuva cair longe da empena
    for (const s of [1, -1]) if (at(ax * s, az * s)?.q !== q) poe('aba', p.t, s > 0 ? M0 : M0.clone().multiply(ABA));
    // Cumeeira quando a água do outro lado sobe até a mesma linha
    const [hx, hz] = [[0, -1], [-1, 0], [0, 1], [1, 0]][q], v = at(hx, hz);
    if (v && (v.q & 3) === ((q + 2) & 3) && q < 2) poe('cumeeira', p.t, M0.clone().multiply(_a.makeTranslation(0, SOBE, -M)));
  }
  return o;
}
const ABA = new Matrix4().makeTranslation(-G - 0.277, 0, 0);
// Pose da peça: 0 em pé, 1 de lado (girada um quarto de volta no próprio plano), 2 deitada, no lugar de um piso
const MEIO = (AP - LAJE) / 2;
export const POSE = [null,
  new Matrix4().makeTranslation(0, MEIO, 0).multiply(new Matrix4().makeRotationZ(Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, -MEIO, 0)),
  new Matrix4().makeTranslation(0, -LAJE / 2, M - LAJE).multiply(new Matrix4().makeRotationX(-Math.PI / 2)),
];
// ---- Colisão ----
// Caixas { c, h } alinhadas à peça ou cascos { P } de pontos, no espaço da própria peça
export const GROSSO = { palha: 0.07, bambu: 0.055, madeira: 0.05, pedra: 0.10, ferro: 0.045 };
const cx = (x0, x1, y0, y1, e) => ({ c: [(x0 + x1) / 2, (y0 + y1) / 2, 0], h: [(x1 - x0) / 2, (y1 - y0) / 2, e] });
const casco = (P, w) => ({ P: P.flatMap(([y, z]) => [[-w, y, z], [w, y, z]]) });
export function solidos(k, t) {
  const e = GROSSO[t], r = t === 'pedra' ? 0.17 : 0.09;
  if (k === 'parede') return [cx(-M, M, -LAJE, AP, e)];
  if (k === 'janela' || k === 'porta') {
    const [x, a, b] = k === 'porta' ? POR : JAN;
    return [cx(-M, -x, -LAJE, AP, e), cx(x, M, -LAJE, AP, e), cx(-x, x, b, AP, e), cx(-x, x, -LAJE, a, e)];
  }
  if (k === 'mureta') return [cx(-M, M, -LAJE, SOBE - LAJE, e)];
  if (k === 'empena') return [{ P: [[-M, -LAJE], [M, -LAJE], [M, SOBE], [-M, 0]].flatMap(([x, y]) => [[x, y, -e], [x, y, e]]) }];
  if (k === 'piso' || k === 'teto') return [{ c: [0, -LAJE / 2, 0], h: [M, LAJE / 2, M] }];
  if (k === 'telhado') {
    const s = Math.sin(Math.atan2(SOBE, G)), c = Math.cos(Math.atan2(SOBE, G));
    return [casco([[-0.30, 0], [-0.30, 0.10], [RAMPA, 0], [RAMPA, 0.10]].map(([u, h]) => [0.02 + u * s + h * c, M - u * c + h * s]), M)];
  }
  // Rampa por cima dos degraus: subir não faz a câmera tremer
  if (k === 'escada') return [casco([[0, M + 0.12], [-0.25, M - 0.1], [H, -M + 0.12], [H, -M], [H - 0.34, -M]], 1.10)];
  if (k === 'pilar') return [{ c: [0, H / 2, 0], h: [r, H / 2, r] }];
  if (k === 'viga') return [{ c: [0, 0, 0], h: [M, r, r] }];
  return [];
}
export const VAO = { porta: POR, janela: JAN };
