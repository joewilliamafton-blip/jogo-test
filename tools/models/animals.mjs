// Fauna da ilha: quadrúpedes paramétricos, tartaruga e iguana esculpidos por campos de distância.
import { Geo } from '../../src/utils/geo.js';
import { LAYER as L } from '../../src/render/layers.js';
import { gnoise3 } from '../../src/utils/noise.js';
import { Model, sq, abs, mn, mx, cl, ss, mix, smin, smax, sph, ell, cap, chain, add, sub, dot, cross, norm, srgb, mc, mul, fb } from '../lib/sdf.mjs';

const mir = (p) => [-p[0], p[1], p[2]];
const TAU = Math.PI * 2;
// Folha achatada (orelhas, nadadeiras): eixo a→b, largura w ao longo de U, espessura t
const leaf = (x, y, z, a, b, U, w, t) => {
  const A = sub(b, a), l = sq(dot(A, A)), Y = mul(A, 1 / l), X = norm(sub(U, mul(Y, dot(U, Y)))), Z = cross(X, Y), q = [x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2, z - (a[2] + b[2]) / 2];
  return ell(dot(q, X), dot(q, Y), dot(q, Z), [0, 0, 0], [w, l / 2, t]);
};
// Ruído celular simples: distância ao ponto mais próximo e identificador
const cell = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let d = 9, id = 0, d2 = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const h = Math.abs(Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + c) * 74.7) * 43758.5453), u = h % 1, v = (h * 7.13) % 1, w = (h * 13.7) % 1;
    const e = sq((x - i - a - 0.15 - u * 0.7) ** 2 + (y - j - b - 0.15 - v * 0.7) ** 2 + (z - k - c - 0.15 - w * 0.7) ** 2);
    if (e < d) {
      d2 = d;
      d = e;
      id = u;
    } else if (e < d2) d2 = e;
  }
  return [d, id, d2];
};
const eyeGeo = (e, r, iris, glow = 0.35) => {
  const g = new Geo();
  for (const s of [1, -1]) {
    const c = [e[0] * s, e[1], e[2]];
    // Globo escuro com íris virada para fora; o brilho noturno usa o canal emissivo
    g.push(...c).set(mul(iris, 0.35), L.PLASTIC, 0.12, 0, glow).ball(r, r, r, 9, 7).pop();
  }
  return g;
};

// ---------- Quadrúpede ----------
function beast(s) {
  const side = (n, p, at, to, r) => [{ n: n + 'L', p: p.replace('*', 'L'), at, to, r }, { n: n + 'R', p: p.replace('*', 'R'), at: mir(at), to: mir(to), r }];
  const F = s.f, H = s.h, R = s.fr, Q = s.hr, T = s.tail;
  const M = new Model([
    { n: 'hips', p: '', at: s.hip, to: s.mid, r: s.r[0] },
    { n: 'spine', p: 'hips', at: s.mid, to: s.chest, r: s.r[1] },
    { n: 'chest', p: 'spine', at: s.chest, to: s.nb, r: s.r[2] },
    { n: 'neck', p: 'chest', at: s.nb, to: s.nm, r: s.r[3] },
    { n: 'neck2', p: 'neck', at: s.nm, to: s.hd, r: s.r[3] * 0.85 },
    { n: 'head', p: 'neck2', at: s.hd, to: s.nose, r: s.r[4] },
    { n: 'jaw', p: 'head', at: s.jaw[0], to: s.jaw[1], r: s.r[4] * 0.5 },
    { n: 'horn', p: 'head', at: s.crown, to: add(s.crown, [0, 0.1, 0]), r: 0.03 },
    ...side('ear', 'head', s.ear[0], s.ear[1], s.ear[2] * 0.9),
    { n: 'tail', p: 'hips', at: T[0], to: T[1], r: s.tr * 1.2 },
    { n: 'tail2', p: 'tail', at: T[1], to: T[2], r: s.tr },
    { n: 'tail3', p: 'tail2', at: T[2], to: T[3], r: s.tr },
    ...side('fa', 'chest', F[0], F[1], R[0]),
    ...side('fb', 'fa*', F[1], F[2], R[1]),
    ...side('fc', 'fb*', F[2], F[3], R[2]),
    ...side('fd', 'fc*', F[3], F[4], R[3]),
    ...side('ha', 'hips', H[0], H[1], Q[0]),
    ...side('hb', 'ha*', H[1], H[2], Q[1]),
    ...side('hc', 'hb*', H[2], H[3], Q[2]),
    ...side('hd', 'hc*', H[3], H[4], Q[3]),
  ]);
  M.scale = s.ao ?? 1;
  // Medidas usadas pela animação: cascos, barriga e meia largura
  M.pts = { eye: s.eye, nose: s.nose, back: add(s.mid, [0, s.r[1], 0]), ff: F[4], hf: H[4], size: [Math.max(...s.body.map(([c, r]) => c[0] + r[0])), Math.min(...s.body.map(([c, r]) => c[1] - r[1])), s.mid[1]] };
  const k = s.k, rough = (x, y, z) => (s.shag ? gnoise3(x * s.shag[0], y * s.shag[0] * 0.5, z * s.shag[0]) * s.shag[1] : 0);
  const legs = (x, y, z) => {
    let a = chain(x, y, z, [F[0], F[1], F[2], F[3]], [R[0], R[1], R[2], R[3]], k * 0.35), b = chain(x, y, z, [H[0], H[1], H[2], H[3]], [Q[0], Q[1], Q[2], Q[3]], k * 0.35);
    // Musculatura de ombro e coxa
    a = smin(a, ell(x, y, z, add(F[0], [-0.01 * s.S, -0.05 * s.S, -0.02 * s.S]), [R[0] * 0.8, R[0] * 1.75, R[0] * 1.35]), k * 0.8);
    b = smin(b, ell(x, y, z, add(H[0], [-0.012 * s.S, -0.075 * s.S, 0.015 * s.S]), [Q[0] * 0.72, Q[0] * 1.55, Q[0] * 1.25]), k * 0.8);
    // Joelhos e jarrete ossudos
    a = smin(a, sph(x, y, z, F[2], R[2] * 1.18), k * 0.2);
    b = smin(b, sph(x, y, z, add(H[2], [0, 0.004 * s.S, -0.012 * s.S]), Q[2] * 1.1), k * 0.2);
    return smin(a, b, k * 0.2);
  };
  const foot = (x, y, z) => {
    let d = 1e9;
    for (const [P, r] of [[F, R[4]], [H, Q[4]]]) {
      const a = P[3], b = P[4];
      if (s.paw) {
        let q = ell(x, y, z, [b[0], r * 0.62, mix(a[2], b[2], 0.55)], [r * 1.05, r * 0.72, abs(b[2] - a[2]) * 0.72]);
        for (const o of [-0.62, 0, 0.62]) q = smin(q, sph(x, y, z, [b[0] + o * r, r * 0.42, b[2] - abs(o) * r * 0.4], r * 0.46), r * 0.35);
        d = mn(d, smin(q, cap(x, y, z, a, [b[0], r * 0.8, mix(a[2], b[2], 0.4)], r * 0.86, r * 0.8), r * 0.5));
      } else {
        // Casco fendido
        let q = cap(x, y, z, a, [b[0], r * 0.95, b[2] - r * 0.55], r * 0.84, r * 0.95);
        q = smax(q, -(abs(x - b[0]) - r * 0.09 + mx(0, y - r * 1.1) * 0.6 + mx(0, b[2] - r * 0.7 - z) * 0.7), r * 0.12);
        d = mn(d, q);
      }
    }
    return smax(d, -y, 0.004 * s.S);
  };
  const trunk = (x, y, z) => {
    let d = 1e9;
    for (const [c, r] of s.body) d = d > 1e8 ? ell(x, y, z, c, r) : smin(d, ell(x, y, z, c, r), k * 1.6);
    return d;
  };
  const neck = (x, y, z) => chain(x, y, z, s.neck.map((n) => n[0]), s.neck.map((n) => n[1]), k * 0.8);
  const head = (x, y, z) => {
    let d = ell(x, y, z, s.skull[0], s.skull[1]);
    for (const [a, b, ra, rb, kk] of s.muzzle) d = smin(d, cap(x, y, z, a, b, ra, rb), (kk ?? 0.5) * k);
    d = smin(d, sph(x, y, z, add(s.eye, [-0.35 * s.er, 0.1 * s.er, -0.1 * s.er]), s.er * 1.25), s.er * 1.2);
    d = smax(d, -sph(x, y, z, add(s.eye, [0.9 * s.er, 0, 0.35 * s.er]), s.er * 1.05), s.er * 0.5);
    // Boca e narinas
    const m = s.mouth;
    d = smax(d, -ell(x, y, z, m[0], m[1]), s.er * 0.35);
    d = smax(d, -sph(x, y, z, s.nost[0], s.nost[1]), s.er * 0.3);
    return s.head ? s.head(d, x, y, z) : d;
  };
  const ear = (x, y, z) => {
    const [a, b, w, U, N] = s.ear;
    let d = leaf(x, y, z, a, add(b, sub(b, a), 0.12), U, w, w * 0.34);
    d = smax(d, -leaf(x - N[0] * w * 0.42, y - N[1] * w * 0.42, z - N[2] * w * 0.42, add(a, sub(b, a), 0.05), b, U, w * 0.74, w * 0.36), w * 0.12);
    return d;
  };
  const tail = (x, y, z) => chain(x, y, z, T, s.trs, k * 0.4) + (s.bush ? gnoise3(x * 60, y * 40, z * 60) * s.bush : 0);
  const f = (X, y, z) => {
    const x = abs(X);
    let d = smin(trunk(x, y, z), legs(x, y, z), k * 0.95);
    d = smin(d, neck(x, y, z), k * 1.5);
    d = smin(d, tail(x, y, z), k * 0.35);
    d += rough(X, y, z);
    d = smin(d, head(x, y, z), k * 0.75);
    return s.extra ? s.extra(d, x, y, z, X) : d;
  };
  const zM = s.mid[2], bones = ([x, y, z]) => {
    const q = x >= 0 ? 'L' : 'R', o = ['hips', 'spine', 'chest'];
    // Limita cada região aos ossos vizinhos: uma pata nunca puxa a outra
    if (z > s.nb[2] - s.r[3] * 1.2 && y > s.nb[1] - s.r[2] * 1.5) o.push('neck', 'neck2', 'head');
    if (z < T[0][2] + s.r[0] * 0.5) o.push('tail', 'tail2', 'tail3');
    if (z > zM) o.push('fa' + q, 'fb' + q, 'fc' + q, 'fd' + q);
    else o.push('ha' + q, 'hb' + q, 'hc' + q, 'hd' + q);
    if (z > s.jaw[0][2] && y < mix(s.jaw[0][1], s.jaw[1][1], cl((z - s.jaw[0][2]) / (s.jaw[1][2] - s.jaw[0][2]))) + 0.004 * s.S) return ['jaw', 'head'];
    if (z > s.hd[2] + 0.01 * s.S && y > s.nose[1] - s.r[4]) return ['head', 'neck2'];
    return o;
  };
  const E = s.bb, coat = (p, n) => {
    const ey = sph(abs(p[0]), p[1], p[2], s.eye, s.er);
    let c = s.coat(p, n);
    c = mc(c, s.dark ?? srgb(0x1c1512), ss(s.er * 0.75, s.er * 0.15, ey) * 0.85);
    c = mc(c, srgb(0x181110), ss(s.nost[1] * 1.6, s.nost[1] * 0.4, sph(abs(p[0]), p[1], p[2], s.nost[0], s.nost[1] * 0.6)) * 0.9);
    c = mc(c, srgb(0x2a1a16), ss(1.0, 0.75, ell(abs(p[0]), p[1], p[2], s.mouth[0], s.mouth[1]) / s.mouth[1][1] + 0.95) * 0.7);
    return [mul(c, 1 + gnoise3(p[0] * 26, p[1] * 26, p[2] * 26) * 0.10 + gnoise3(p[0] * 7, p[1] * 7, p[2] * 7 + 5) * 0.08), L.FUR, 1.05];
  };
  M.sdf({ f, bb: E, h: s.cell, tris: s.tris, bones, uv: s.uv, err: s.err ?? 0.025, keepColor: true, paint: coat, name: 'corpo' });
  M.sdf({ f: (X, y, z) => foot(abs(X), y, z), bb: [E[0], -0.01, mn(H[3][2], H[4][2]) - Q[4] * 3, E[3], F[3][1] + R[3] * 1.5, F[4][2] + R[4] * 3], h: s.cell * 0.8, tris: s.ftris || [420, 90], bones: ([x, , z]) => (z > zM ? [x >= 0 ? 'fdL' : 'fdR', x >= 0 ? 'fcL' : 'fcR'] : [x >= 0 ? 'hdL' : 'hdR', x >= 0 ? 'hcL' : 'hcR']), uv: s.uv, bury: 0.004 * s.S, err: 0.06, paint: (p, n) => (s.paw ? [mul(s.coat(p, n), 1 + gnoise3(p[0] * 40, p[1] * 40, p[2] * 40) * 0.1), L.FUR, 1] : [mul(srgb(0x231c18), 1 + gnoise3(p[0] * 50, p[1] * 20, p[2] * 50) * 0.3), L.SMOOTH, 0.7]), name: 'patas' });
  M.sdf({ f: (X, y, z) => ear(abs(X), y, z), bb: [-mx(s.ear[0][0], s.ear[1][0]) - s.ear[2] * 1.4, mn(s.ear[0][1], s.ear[1][1]) - s.ear[2] * 1.3, mn(s.ear[0][2], s.ear[1][2]) - s.ear[2] * 1.5, mx(s.ear[0][0], s.ear[1][0]) + s.ear[2] * 1.4, mx(s.ear[0][1], s.ear[1][1]) + s.ear[2] * 1.6, mx(s.ear[0][2], s.ear[1][2]) + s.ear[2] * 1.5], h: s.cell * 0.55, tris: s.etris || [260, 60], bones: ([x]) => [x >= 0 ? 'earL' : 'earR'], uv: s.uv, bury: 0.006 * s.S, err: 0.08, paint: (p, n) => {
    const N = s.ear[4], q = (p[0] < 0 ? -N[0] : N[0]) * n[0] + N[1] * n[1] + N[2] * n[2];
    return [mc(s.coat(p, n), s.earIn ?? srgb(0xd2a690), ss(0.15, 0.6, q) * 0.75), L.FUR, 1];
  }, name: 'orelhas' });
  M.geo(eyeGeo(add(s.eye, [s.er * 0.12, 0, 0]), s.er * 0.98, s.iris, s.glow), { bones: ['head'] });
  if (s.horns) M.geo(s.horns(), { bones: ['horn'] });
  if (s.geo) M.geo(s.geo(), { bones: s.geoBones || ['head'] });
  return M;
}
const ringTube = (g, pts, r0, r1, seg = 6) => g.tube(pts, (t) => mix(r0, r1, t) * (1 + 0.10 * Math.sin(t * 46)), seg, { us: 2, vs: 6, cap1: true });
const crv = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

export const ANIMALS = {
  // Veado-pintado da ilha: dorso castanho com fileiras de manchas claras
  veado: () => beast({
    S: 1, k: 0.075, cell: 0.0105, uv: 4.2, tris: [2500, 560], ao: 1,
    hip: [0, 0.80, -0.38], mid: [0, 0.80, -0.10], chest: [0, 0.80, 0.20], nb: [0, 0.90, 0.34], nm: [0, 1.07, 0.45], hd: [0, 1.23, 0.525], nose: [0, 1.14, 0.79], jaw: [[0, 1.185, 0.60], [0, 1.128, 0.765]], crown: [0, 1.285, 0.555],
    r: [0.135, 0.15, 0.15, 0.072, 0.052],
    body: [[[0, 0.775, -0.36], [0.112, 0.130, 0.175]], [[0, 0.735, -0.07], [0.125, 0.150, 0.27]], [[0, 0.735, 0.19], [0.113, 0.168, 0.175]]],
    neck: [[[0, 0.80, 0.27], 0.098], [[0, 0.98, 0.405], 0.066], [[0, 1.17, 0.50], 0.050]],
    skull: [[0, 1.238, 0.565], [0.049, 0.052, 0.078]], muzzle: [[[0, 1.222, 0.61], [0, 1.158, 0.772], 0.037, 0.0225, 0.5], [[0.012, 1.19, 0.60], [0.006, 1.137, 0.752], 0.022, 0.013, 0.3]],
    eye: [0.040, 1.246, 0.600], er: 0.0125, iris: srgb(0x6b3d16), glow: 0.5,
    mouth: [[0, 1.137, 0.782], [0.020, 0.0028, 0.045]], nost: [[0.0115, 1.163, 0.792], 0.0055],
    ear: [[0.036, 1.272, 0.532], [0.128, 1.352, 0.492], 0.032, [0, 0.55, 0.9], [0.35, 0.2, 0.92]],
    tail: [[0, 0.865, -0.525], [0, 0.815, -0.580], [0, 0.765, -0.600], [0, 0.715, -0.605]], tr: 0.03, trs: [0.026, 0.028, 0.022, 0.010],
    f: [[0.082, 0.715, 0.265], [0.088, 0.515, 0.170], [0.084, 0.290, 0.205], [0.084, 0.085, 0.196], [0.084, 0.0, 0.246]], fr: [0.056, 0.036, 0.0215, 0.0175, 0.0225],
    h: [[0.080, 0.745, -0.365], [0.102, 0.530, -0.235], [0.094, 0.335, -0.440], [0.090, 0.085, -0.402], [0.090, 0.0, -0.350]], hr: [0.080, 0.046, 0.0235, 0.0175, 0.0225],
    bb: [-0.20, 0.03, -0.66, 0.20, 1.34, 0.86],
    coat: ([x, y, z], n) => {
      const X = abs(x), up = n[1], back = srgb(0x74471f), side = srgb(0xa86f38), pale = srgb(0xe6d4b2);
      let c = mc(side, back, ss(0.15, 0.85, up) * 0.9);
      c = mc(c, pale, ss(-0.25, -0.75, up) * ss(0.55, 0.62, y) * ss(0.98, 0.86, y));
      // Manchas em fileiras no dorso e nas ancas
      if (z < 0.34 && y > 0.66) {
        const [d] = cell(z * 13 + 0.3, y * 13, Math.sign(x) * 3 + X * 5);
        c = mc(c, srgb(0xf0dfbc), ss(0.30, 0.17, d) * ss(0.655, 0.70, y) * ss(0.34, 0.24, z) * 0.92);
      }
      const leg = ss(0.60, 0.42, y) * ss(0.9, 0.7, y);
      c = mc(c, mc(srgb(0x8c5a2e), srgb(0x4a3020), ss(0.34, 0.06, y)), leg * 0.85);
      if (y > 1.0) {
        c = mc(c, srgb(0x7f5430), 0.5);
        c = mc(c, pale, ss(0.03, 0.0, sph(X, y, z, [0.012, 1.13, 0.735], 0.02)) * 0.9); // focinho e queixo claros
        c = mc(c, pale, ss(0.012, 0.0, abs(sph(X, y, z, [0.040, 1.246, 0.600], 0.0155)) - 0.001) * 0.45);
        c = mc(c, srgb(0x1b1412), ss(0.016, 0.004, sph(X, y, z, [0, 1.164, 0.796], 0.013)));
      }
      if (z > 0.28 && y < 1.12 && up < 0) c = mc(c, pale, ss(0.0, -0.5, up) * ss(0.05, 0.0, X) * 0.9);
      if (z < -0.5) c = mc(c, srgb(0xf4ecd8), ss(0.2, -0.4, n[2] * -1 + up * 0.6) * ss(0.055, 0.03, X) * 0.9);
      return c;
    },
    horns: () => {
      const g = new Geo();
      for (const s of [1, -1]) {
        g.set(srgb(0x8d7252), L.BARK, 0.85);
        const main = (t) => [s * (0.024 + Math.sin(t * 2.4) * 0.135), 1.285 + t * 0.30, 0.548 - Math.sin(t * 2.6) * 0.115 + t * t * 0.08];
        g.tube(crv(9, main), (t) => mix(0.0125, 0.0045, t) * (1 + 0.12 * Math.sin(t * 30)), 6, { us: 2, vs: 5, cap1: true });
        for (const [t, dx, dy, dz, l] of [[0.14, 0.25, 0.45, 0.85, 0.115], [0.50, 0.25, 0.75, 0.75, 0.125], [0.76, -0.25, 0.9, 0.35, 0.085]]) {
          const b = main(t), d = norm([dx * s, dy, dz]);
          g.tube(crv(4, (u) => [b[0] + d[0] * l * u, b[1] + d[1] * l * u + u * u * 0.022, b[2] + d[2] * l * u]), (u) => mix(0.0088, 0.0026, u), 5, { us: 2, vs: 5, cap1: true });
        }
      }
      return g;
    },
  }),
  // Javali: massa no ombro, focinho longo, crina eriçada e presas
  javali: () => beast({
    S: 1, k: 0.09, cell: 0.0112, uv: 3.6, tris: [2400, 540], shag: [38, 0.0036],
    hip: [0, 0.55, -0.36], mid: [0, 0.575, -0.08], chest: [0, 0.58, 0.21], nb: [0, 0.585, 0.37], nm: [0, 0.57, 0.46], hd: [0, 0.555, 0.54], nose: [0, 0.415, 0.842], jaw: [[0, 0.455, 0.62], [0, 0.368, 0.800]], crown: [0, 0.63, 0.56],
    r: [0.16, 0.18, 0.19, 0.13, 0.085],
    body: [[[0, 0.535, -0.33], [0.142, 0.158, 0.195]], [[0, 0.505, -0.05], [0.160, 0.178, 0.30]], [[0, 0.55, 0.21], [0.152, 0.205, 0.205]], [[0, 0.675, 0.16], [0.070, 0.095, 0.21]]],
    neck: [[[0, 0.565, 0.30], 0.148], [[0, 0.565, 0.44], 0.128], [[0, 0.55, 0.53], 0.106]],
    skull: [[0, 0.560, 0.585], [0.092, 0.104, 0.122]], muzzle: [[[0, 0.512, 0.66], [0, 0.428, 0.815], 0.074, 0.044, 0.6], [[0.016, 0.448, 0.64], [0.010, 0.392, 0.785], 0.048, 0.029, 0.4], [[0, 0.424, 0.822], [0, 0.418, 0.842], 0.0445, 0.0460, 0.06]],
    eye: [0.0715, 0.572, 0.660], er: 0.0115, iris: srgb(0x3a1f10), glow: 0.45,
    mouth: [[0, 0.386, 0.790], [0.042, 0.0036, 0.080]], nost: [[0.0165, 0.424, 0.884], 0.0100],
    ear: [[0.062, 0.636, 0.560], [0.112, 0.752, 0.548], 0.040, [0.75, 0, 0.65], [0.55, 0.05, 0.83]], earIn: srgb(0x6b4a3c),
    tail: [[0, 0.605, -0.520], [0, 0.535, -0.548], [0, 0.465, -0.550], [0, 0.395, -0.545]], tr: 0.02, trs: [0.017, 0.011, 0.010, 0.016],
    f: [[0.102, 0.500, 0.275], [0.110, 0.330, 0.195], [0.106, 0.182, 0.232], [0.106, 0.060, 0.222], [0.106, 0.0, 0.264]], fr: [0.074, 0.045, 0.029, 0.024, 0.028],
    h: [[0.096, 0.505, -0.320], [0.122, 0.340, -0.205], [0.112, 0.215, -0.388], [0.108, 0.060, -0.350], [0.108, 0.0, -0.306]], hr: [0.100, 0.056, 0.031, 0.024, 0.028],
    bb: [-0.22, 0.02, -0.62, 0.22, 0.86, 0.98],
    coat: ([x, y, z], n) => {
      const base = srgb(0x3d3028), hi = srgb(0x6d5642), dk = srgb(0x1d1613);
      let c = mc(base, hi, ss(0.2, 0.8, fb(x * 11, y * 5, z * 11) + 0.45) * 0.6);
      c = mc(c, dk, ss(0.30, 0.10, y) * 0.75);
      c = mc(c, dk, ss(0.45, 0.9, n[1]) * 0.45);
      c = mc(c, srgb(0x5b4636), ss(-0.3, -0.8, n[1]) * 0.6);
      if (z > 0.6) {
        c = mc(c, srgb(0x4a3a31), ss(0.62, 0.80, z) * 0.6);
        c = mc(c, srgb(0x8d7a68), ss(0.05, 0.02, abs(y - 0.455)) * ss(0.60, 0.68, z) * ss(0.78, 0.70, z) * 0.35); // bigodes grisalhos
        c = mc(c, srgb(0x5a3f38), ss(0.838, 0.852, z));
      }
      return c;
    },
    geo: () => {
      const g = new Geo();
      // Presas curvas
      for (const s of [1, -1]) {
        g.set(srgb(0xe8dcc0), L.SMOOTH, 0.35).tube(crv(7, (t) => [s * (0.040 + Math.sin(t * 1.9) * 0.036), 0.388 + t * 0.074, 0.768 + Math.sin(t * 2.6) * 0.018 - t * t * 0.020]), (t) => mix(0.0088, 0.0014, t * t), 6, { us: 1, vs: 1, cap1: true });
        g.tube(crv(5, (t) => [s * (0.044 + t * 0.024), 0.420 + t * 0.024, 0.752 + t * 0.006]), (t) => mix(0.0065, 0.002, t), 5, { us: 1, vs: 1, cap1: true });
      }
      return g;
    },
    horns: () => {
      // Crina: fios largos sobre a nuca e o dorso, presos ao tronco pelo peso dos ossos
      const g = new Geo();
      return g.set([0, 0, 0], L.FUR, 1).ball(0.001, 0.001, 0.001, 3, 2);
    },
    extra: (d, x, y, z, X) => {
      // Crista de pelos eriçados do cocuruto ao lombo
      if (z < -0.30 || z > 0.62) return d;
      const top = z > 0.44 ? mix(0.70, 0.655, (z - 0.44) / 0.18) : mix(0.705, 0.785, ss(-0.30, 0.22, z)) - ss(0.25, 0.44, z) * 0.075;
      const h = 0.055 * ss(-0.30, 0.02, z) * ss(0.62, 0.48, z) * (0.72 + 0.28 * Math.sin(z * 120 + Math.sin(z * 47) * 2));
      const e = mx(x - 0.016 * (1 - cl((y - top) / mx(h, 0.001)) * 0.75), y - top - h, top - 0.10 - y);
      return smin(d, e, 0.018);
    },
  }),
  // Tapiti: coelho do mato, orelhas longas e garupa alta
  coelho: () => beast({
    S: 0.3, k: 0.034, cell: 0.0042, uv: 9, tris: [1300, 320], ftris: [160, 40], etris: [220, 60], ao: 0.45,
    hip: [0, 0.120, -0.095], mid: [0, 0.132, -0.030], chest: [0, 0.112, 0.052], nb: [0, 0.128, 0.088], nm: [0, 0.150, 0.110], hd: [0, 0.172, 0.126], nose: [0, 0.158, 0.206], jaw: [[0, 0.155, 0.150], [0, 0.146, 0.192]], crown: [0, 0.205, 0.14],
    r: [0.066, 0.060, 0.050, 0.032, 0.032],
    body: [[[0, 0.112, -0.084], [0.060, 0.076, 0.084]], [[0, 0.114, -0.015], [0.053, 0.064, 0.085]], [[0, 0.098, 0.055], [0.043, 0.052, 0.054]]],
    neck: [[[0, 0.112, 0.066], 0.039], [[0, 0.145, 0.106], 0.031], [[0, 0.168, 0.126], 0.027]],
    skull: [[0, 0.177, 0.145], [0.0305, 0.0330, 0.0415]], muzzle: [[[0, 0.168, 0.165], [0, 0.161, 0.191], 0.0215, 0.0155, 0.4], [[0.009, 0.160, 0.166], [0.0085, 0.156, 0.188], 0.0135, 0.0115, 0.2]],
    eye: [0.0262, 0.184, 0.158], er: 0.0076, iris: srgb(0x3b2412), glow: 0.4,
    mouth: [[0, 0.1475, 0.196], [0.009, 0.0014, 0.018]], nost: [[0.0045, 0.1655, 0.2065], 0.0022],
    ear: [[0.013, 0.202, 0.130], [0.036, 0.296, 0.086], 0.0165, [0.9, 0, 0.45], [0.45, 0.25, 0.86]],
    tail: [[0, 0.140, -0.158], [0, 0.150, -0.180], [0, 0.156, -0.190], [0, 0.160, -0.196]], tr: 0.02, trs: [0.018, 0.0225, 0.020, 0.014],
    f: [[0.031, 0.092, 0.072], [0.035, 0.060, 0.048], [0.033, 0.030, 0.072], [0.032, 0.0085, 0.080], [0.032, 0.0, 0.103]], fr: [0.0215, 0.0135, 0.0095, 0.0088, 0.0098],
    h: [[0.042, 0.108, -0.082], [0.060, 0.074, -0.014], [0.054, 0.028, -0.104], [0.051, 0.0085, -0.036], [0.050, 0.0, -0.002]], hr: [0.040, 0.0245, 0.0118, 0.0105, 0.0112], paw: true,
    bb: [-0.085, 0.0, -0.225, 0.085, 0.225, 0.225],
    coat: ([x, y, z], n) => {
      const X = abs(x), base = srgb(0x8a6c4a), dk = srgb(0x4b3826), pale = srgb(0xe9dcc4);
      let c = mc(base, dk, ss(0.1, 0.55, gnoise3(x * 75, y * 75, z * 75) + 0.15) * 0.55);
      c = mc(c, dk, ss(0.55, 0.95, n[1]) * 0.3);
      c = mc(c, pale, ss(-0.35, -0.8, n[1]) * 0.9);
      c = mc(c, srgb(0xa9743f), ss(0.03, 0.0, sph(X, y, z, [0, 0.165, 0.098], 0.022)) * ss(0.0, 0.5, n[1]) * 0.7); // nuca ruiva
      if (z < -0.165) c = mc(c, srgb(0xf6efe0), ss(-0.165, -0.182, z) * 0.95);
      c = mc(c, pale, ss(0.008, 0.0, abs(sph(X, y, z, [0.0262, 0.184, 0.158], 0.0105)) - 0.0015) * 0.6);
      return c;
    },
  }),
  // Graxaim: canídeo cinza de patas escuras e cauda cheia
  graxaim: () => beast({
    S: 0.6, k: 0.048, cell: 0.0068, uv: 6, tris: [2000, 480], ftris: [260, 60], ao: 0.7, shag: [60, 0.0018], bush: 0.006,
    hip: [0, 0.385, -0.215], mid: [0, 0.390, -0.045], chest: [0, 0.385, 0.130], nb: [0, 0.415, 0.215], nm: [0, 0.468, 0.262], hd: [0, 0.523, 0.305], nose: [0, 0.487, 0.500], jaw: [[0, 0.495, 0.355], [0, 0.470, 0.470]], crown: [0, 0.57, 0.33],
    r: [0.078, 0.080, 0.088, 0.056, 0.040],
    body: [[[0, 0.372, -0.195], [0.061, 0.075, 0.102]], [[0, 0.360, -0.030], [0.060, 0.072, 0.160]], [[0, 0.352, 0.128], [0.065, 0.092, 0.100]]],
    neck: [[[0, 0.385, 0.172], 0.067], [[0, 0.452, 0.250], 0.054], [[0, 0.512, 0.300], 0.045]],
    skull: [[0, 0.530, 0.342], [0.0475, 0.0430, 0.0560]], muzzle: [[[0, 0.514, 0.385], [0, 0.489, 0.482], 0.0240, 0.0125, 0.45], [[0.008, 0.496, 0.375], [0.004, 0.477, 0.465], 0.0150, 0.0085, 0.25]],
    eye: [0.0262, 0.538, 0.382], er: 0.0082, iris: srgb(0x9a6a1c), glow: 1.1,
    mouth: [[0, 0.4795, 0.462], [0.016, 0.0018, 0.044]], nost: [[0.0052, 0.492, 0.4965], 0.0034],
    ear: [[0.0290, 0.560, 0.325], [0.0500, 0.638, 0.318], 0.0265, [0.85, 0, 0.5], [0.30, 0.10, 0.94]],
    tail: [[0, 0.405, -0.300], [0, 0.360, -0.405], [0, 0.295, -0.500], [0, 0.225, -0.575]], tr: 0.045, trs: [0.022, 0.042, 0.043, 0.016],
    f: [[0.049, 0.342, 0.162], [0.052, 0.238, 0.104], [0.050, 0.124, 0.126], [0.050, 0.030, 0.121], [0.050, 0.0, 0.156]], fr: [0.034, 0.0205, 0.0138, 0.0125, 0.0155],
    h: [[0.048, 0.355, -0.200], [0.061, 0.238, -0.128], [0.055, 0.145, -0.262], [0.052, 0.030, -0.234], [0.052, 0.0, -0.194]], hr: [0.049, 0.0265, 0.0138, 0.0120, 0.0150], paw: true,
    bb: [-0.12, 0.01, -0.65, 0.12, 0.60, 0.54],
    coat: ([x, y, z], n) => {
      const X = abs(x), grey = srgb(0x7c7264), dk = srgb(0x2c2622), tan = srgb(0xa3754a), pale = srgb(0xdccfb8);
      let c = mc(grey, dk, ss(0.0, 0.6, gnoise3(x * 46, y * 30, z * 46) + ss(0.4, 0.9, n[1]) * 0.7) * 0.62);
      c = mc(c, tan, ss(0.25, -0.35, n[1]) * ss(0.44, 0.36, y) * ss(0.22, 0.32, y) * 0.7);
      c = mc(c, dk, ss(0.27, 0.15, y) * ss(0.2, 0.1, abs(z) > 0.35 ? 1 : 0) * 0.85);
      c = mc(c, pale, ss(-0.4, -0.85, n[1]) * ss(0.24, 0.30, y) * 0.75);
      if (z > 0.29) {
        c = mc(c, tan, ss(0.29, 0.36, z) * 0.45);
        c = mc(c, pale, ss(0.012, 0.0, sph(X, y, z, [0.010, 0.480, 0.43], 0.022)) * 0.85);
        c = mc(c, dk, ss(0.010, 0.002, sph(X, y, z, [0, 0.494, 0.496], 0.0085)));
      }
      if (z < -0.32) c = mc(c, dk, ss(-0.50, -0.555, z) * 0.95);
      return c;
    },
  }),
  // Cabra-da-serra: pelagem longa clara, chifres para trás e barbicha
  cabra: () => beast({
    S: 0.9, k: 0.078, cell: 0.0105, uv: 3.8, tris: [2500, 560], shag: [30, 0.0075],
    hip: [0, 0.66, -0.310], mid: [0, 0.66, -0.065], chest: [0, 0.655, 0.190], nb: [0, 0.725, 0.315], nm: [0, 0.840, 0.390], hd: [0, 0.950, 0.445], nose: [0, 0.842, 0.690], jaw: [[0, 0.900, 0.515], [0, 0.832, 0.655]], crown: [0, 1.005, 0.462],
    r: [0.135, 0.155, 0.155, 0.080, 0.056],
    body: [[[0, 0.640, -0.290], [0.115, 0.135, 0.160]], [[0, 0.595, -0.045], [0.135, 0.165, 0.250]], [[0, 0.605, 0.180], [0.120, 0.170, 0.160]]],
    neck: [[[0, 0.665, 0.245], 0.108], [[0, 0.800, 0.365], 0.080], [[0, 0.915, 0.435], 0.060]],
    skull: [[0, 0.955, 0.475], [0.050, 0.054, 0.075]], muzzle: [[[0, 0.930, 0.525], [0, 0.858, 0.668], 0.039, 0.0265, 0.5], [[0.012, 0.898, 0.52], [0.008, 0.840, 0.645], 0.024, 0.0165, 0.3], [[0, 0.842, 0.620], [0, 0.745, 0.612], 0.021, 0.004, 0.25]],
    eye: [0.0445, 0.960, 0.518], er: 0.0118, iris: srgb(0xb98a2e), glow: 0.7,
    mouth: [[0, 0.8385, 0.672], [0.022, 0.0028, 0.042]], nost: [[0.0118, 0.862, 0.6925], 0.0052],
    ear: [[0.043, 0.972, 0.455], [0.128, 0.955, 0.428], 0.0275, [0, 0.95, 0.25], [0.15, 0.1, 0.95]],
    tail: [[0, 0.725, -0.440], [0, 0.735, -0.485], [0, 0.715, -0.515], [0, 0.685, -0.535]], tr: 0.026, trs: [0.024, 0.027, 0.022, 0.010],
    f: [[0.084, 0.590, 0.245], [0.090, 0.410, 0.160], [0.086, 0.235, 0.196], [0.086, 0.070, 0.188], [0.086, 0.0, 0.234]], fr: [0.062, 0.048, 0.030, 0.0235, 0.0275],
    h: [[0.082, 0.610, -0.300], [0.104, 0.430, -0.188], [0.095, 0.275, -0.372], [0.091, 0.070, -0.338], [0.091, 0.0, -0.292]], hr: [0.088, 0.058, 0.033, 0.0235, 0.0275],
    bb: [-0.22, 0.03, -0.58, 0.22, 1.06, 0.76],
    coat: ([x, y, z], n) => {
      const cream = srgb(0xe4dccb), warm = srgb(0xb79f7c), dk = srgb(0x463a30);
      let c = mc(cream, warm, ss(-0.1, 0.6, fb(x * 9, y * 4, z * 9) + 0.15) * 0.55);
      c = mc(c, warm, ss(0.35, 0.15, y) * 0.5);
      c = mc(c, dk, ss(0.20, 0.06, y) * 0.7);
      c = mc(c, mul(warm, 0.75), ss(-0.4, -0.9, n[1]) * 0.6);
      if (z > 0.42 && y > 0.72) {
        c = mc(c, srgb(0x7d6a54), ss(0.03, 0.0, abs(abs(x) - 0.03) - 0.008) * ss(0.98, 0.90, y) * ss(0.44, 0.52, z) * 0.6); // faixa da face
        c = mc(c, srgb(0x2c221c), ss(0.018, 0.004, sph(abs(x), y, z, [0.004, 0.862, 0.690], 0.014)) * 0.85);
      }
      return c;
    },
    horns: () => {
      const g = new Geo();
      for (const s of [1, -1]) {
        g.set(srgb(0x4a4036), L.RINGS, 0.8);
        ringTube(g, crv(14, (t) => {
          const a = 0.35 + t * 2.35;
          return [s * (0.022 + t * 0.075 + t * t * 0.03), 1.000 + Math.sin(a) * 0.165 - 0.055, 0.475 - 0.155 * (1 - Math.cos(a)) + 0.012];
        }), 0.0205, 0.0045, 7);
      }
      return g;
    },
  }),
  // Onça-da-bruma: melânica, rosetas quase apagadas e olhos âmbar que brilham no escuro
  onca: () => beast({
    S: 1, k: 0.085, cell: 0.0108, uv: 4, tris: [2800, 620], ftris: [460, 110],
    hip: [0, 0.60, -0.42], mid: [0, 0.605, -0.12], chest: [0, 0.60, 0.21], nb: [0, 0.635, 0.375], nm: [0, 0.675, 0.465], hd: [0, 0.710, 0.540], nose: [0, 0.672, 0.762], jaw: [[0, 0.655, 0.605], [0, 0.632, 0.722]], crown: [0, 0.79, 0.59],
    r: [0.128, 0.128, 0.150, 0.100, 0.075],
    body: [[[0, 0.580, -0.395], [0.108, 0.126, 0.168]], [[0, 0.545, -0.085], [0.118, 0.128, 0.285]], [[0, 0.550, 0.215], [0.132, 0.160, 0.188]]],
    neck: [[[0, 0.600, 0.310], 0.118], [[0, 0.650, 0.440], 0.100], [[0, 0.695, 0.530], 0.086]],
    skull: [[0, 0.718, 0.592], [0.0930, 0.0860, 0.1000]], muzzle: [[[0, 0.690, 0.640], [0, 0.676, 0.722], 0.0600, 0.0420, 0.45], [[0.024, 0.660, 0.655], [0.021, 0.654, 0.726], 0.0340, 0.0310, 0.25], [[0, 0.640, 0.640], [0, 0.631, 0.708], 0.0400, 0.0270, 0.25], [[0, 0.726, 0.655], [0, 0.692, 0.744], 0.0220, 0.0180, 0.2]],
    eye: [0.0455, 0.733, 0.6715], er: 0.0132, iris: srgb(0xe8a81a), glow: 2.6,
    mouth: [[0, 0.6455, 0.735], [0.034, 0.0030, 0.050]], nost: [[0.0082, 0.6845, 0.7605], 0.0044],
    ear: [[0.0600, 0.778, 0.575], [0.0860, 0.834, 0.570], 0.0350, [0.85, 0, 0.5], [0.35, 0.1, 0.93]], earIn: srgb(0x4a3a30),
    tail: [[0, 0.640, -0.560], [0, 0.520, -0.740], [0, 0.385, -0.905], [0, 0.300, -1.085]], tr: 0.034, trs: [0.032, 0.026, 0.0245, 0.0230],
    f: [[0.094, 0.565, 0.285], [0.101, 0.385, 0.190], [0.096, 0.192, 0.232], [0.096, 0.052, 0.222], [0.097, 0.0, 0.292]], fr: [0.078, 0.056, 0.0415, 0.0375, 0.0450],
    h: [[0.088, 0.570, -0.390], [0.112, 0.380, -0.262], [0.103, 0.225, -0.468], [0.099, 0.052, -0.420], [0.099, 0.0, -0.352]], hr: [0.098, 0.060, 0.0365, 0.0345, 0.0430], paw: true,
    bb: [-0.20, 0.02, -1.13, 0.20, 0.82, 0.80],
    coat: ([x, y, z], n) => {
      const ink = srgb(0x1a1613), ros = srgb(0x40332a), soft = srgb(0x2b241f);
      const X = abs(x), [d, id, d2] = cell(z * 10 + 0.2, y * 10, X * 7 + (x > 0 ? 0 : 3));
      let c = mc(ink, soft, ss(-0.2, 0.7, fb(x * 8, y * 8, z * 8)) * 0.7);
      // Rosetas: anel claro ao redor de miolo escuro
      const body = ss(0.30, 0.45, y) * ss(0.58, 0.50, z);
      c = mc(c, ros, ss(0.16, 0.0, abs(d - 0.36) - 0.02) * ss(0.02, 0.10, d2 - d) * body * 0.85);
      c = mc(c, srgb(0x3a2c22), ss(-0.4, -0.9, n[1]) * 0.5);
      if (z > 0.6) c = mc(c, srgb(0x4a3a2e), ss(0.012, 0, sph(X, y, z, [0.019, 0.655, 0.728], 0.022)) * 0.55);
      return c;
    },
  }),
  tartaruga: turtle,
  iguana: lizard,
};

// ---------- Tartaruga-marinha ----------
const SCUTE = [[0, 0.262], [0, 0.135], [0, 0.0], [0, -0.135], [0, -0.262], [0.150, 0.215], [0.168, 0.070], [0.166, -0.075], [0.140, -0.212]];
const scute = (x, z) => {
  let a = 9, b = 9, id = 0;
  SCUTE.forEach((p, i) => {
    const d = sq((x - p[0]) ** 2 + (z - p[1]) ** 2);
    if (d < a) {
      b = a;
      a = d;
      id = i;
    } else if (d < b) b = d;
  });
  return [a, id, b];
};
function turtle() {
  const B = [
    { n: 'hips', p: '', at: [0, 0.13, -0.02], to: [0, 0.13, 0.12], r: 0.26 },
    { n: 'neck', p: 'hips', at: [0, 0.120, 0.270], to: [0, 0.135, 0.350], r: 0.055 },
    { n: 'head', p: 'neck', at: [0, 0.138, 0.360], to: [0, 0.135, 0.460], r: 0.055 },
  ];
  for (const [q, s] of [['L', 1], ['R', -1]]) B.push(
    { n: 'fa' + q, p: 'hips', at: [0.205 * s, 0.095, 0.205], to: [0.335 * s, 0.075, 0.175], r: 0.05 }, { n: 'fb' + q, p: 'fa' + q, at: [0.335 * s, 0.075, 0.175], to: [0.545 * s, 0.040, 0.000], r: 0.05 },
    { n: 'ha' + q, p: 'hips', at: [0.150 * s, 0.085, -0.255], to: [0.275 * s, 0.040, -0.390], r: 0.05 },
  );
  B.push({ n: 'tail', p: 'hips', at: [0, 0.08, -0.32], to: [0, 0.05, -0.42], r: 0.03 });
  const M = new Model(B);
  M.scale = 0.7;
  M.pts = { eye: [0.034, 0.156, 0.415], nose: [0, 0.135, 0.46], back: [0, 0.27, 0], ff: [0.5, 0, 0.05], hf: [0.27, 0, -0.38], size: [0.26, 0.05, 0.13] };
  const outline = (z) => 1 - 0.16 * ss(0, -0.36, z) + 0.02;
  const shell = (X, y, z) => {
    const x = abs(X);
    let d = ell(x / outline(z), y, z, [0, 0.105, -0.015], [0.262, 0.150, 0.345]);
    d = smax(d, -(y - 0.060), 0.02);
    // Quilhas entre as placas
    const [a, , b] = scute(x, z), rim = ell(x / outline(z), 0, z, [0, 0, -0.015], [0.225, 1, 0.300]);
    d -= ss(0.0, 0.022, b - a) * ss(0.0, 0.012, abs(rim)) * 0.0052 + ss(0.09, 0.0, a) * 0.004;
    d = smin(d, chain(x, y, z, [[0, 0.090, 0.318], [0.150, 0.080, 0.262], [0.232, 0.076, 0.110], [0.236, 0.074, -0.070], [0.170, 0.074, -0.240], [0, 0.076, -0.345]], [0.017, 0.019, 0.019, 0.019, 0.018, 0.014], 0.02), 0.03);
    return d;
  };
  const skin = (X, y, z) => {
    const x = abs(X);
    let d = chain(x, y, z, [[0, 0.112, 0.22], [0, 0.128, 0.33], [0, 0.136, 0.365]], [0.062, 0.050, 0.047], 0.02);
    d = smin(d, ell(x, y, z, [0, 0.142, 0.395], [0.046, 0.043, 0.066]), 0.02);
    d = smin(d, cap(x, y, z, [0, 0.140, 0.425], [0, 0.128, 0.458], 0.027, 0.014), 0.018);
    d = smax(d, -ell(x, y, z, [0, 0.1235, 0.452], [0.024, 0.0022, 0.026]), 0.004);
    d = smin(d, sph(x, y, z, [0.030, 0.155, 0.415], 0.0125), 0.008);
    // Nadadeiras
    const u = cl((x - 0.20) / 0.36), pts = [[0.19, 0.095, 0.20], [0.335, 0.075, 0.175], [0.46, 0.055, 0.085], [0.552, 0.040, -0.015]];
    let a = chain(x, y * 2.6 - 0.12, z, pts.map((p) => [p[0], p[1] * 2.6 - 0.12, p[2]]), [0.052, 0.060, 0.050, 0.020], 0.03) * 0.5;
    a += u * 0.002;
    let h = chain(x, y * 2.0 - 0.06, z, [[0.13, 0.085, -0.23], [0.21, 0.060, -0.32], [0.285, 0.040, -0.405]].map((p) => [p[0], p[1] * 2 - 0.06, p[2]]), [0.050, 0.052, 0.026], 0.03) * 0.62;
    d = mn(d, mn(a, h));
    return smin(d, cap(x, y, z, [0, 0.085, -0.31], [0, 0.050, -0.42], 0.026, 0.006), 0.02);
  };
  const bn = ([x, , z]) => {
    const q = x >= 0 ? 'L' : 'R';
    if (abs(x) < 0.09 && z > 0.2) return ['hips', 'neck', 'head'];
    if (z > 0) return ['hips', 'fa' + q, 'fb' + q];
    return abs(x) < 0.07 ? ['hips', 'tail'] : ['hips', 'ha' + q];
  };
  M.sdf({ f: shell, bb: [-0.29, 0.03, -0.39, 0.29, 0.29, 0.36], h: 0.0095, tris: [760, 220], bones: ['hips'], uv: 3, keepColor: true, err: 0.03, name: 'casco', paint: ([x, y, z], n) => {
    const [a, id, b] = scute(abs(x), z), top = srgb(0x4a3a1c), lt = srgb(0xa9833e), seam = srgb(0x211a0e), rim = ell(abs(x) / outline(z), 0, z, [0, 0, -0.015], [0.225, 1, 0.300]);
    // Raios claros partindo do centro de cada placa
    const S = SCUTE[id], an = Math.atan2(abs(x) - S[0], z - S[1]), ray = 0.5 + 0.5 * Math.sin(an * 9 + id * 2 + gnoise3(x * 20, id, z * 20) * 2.5);
    let c = mc(top, lt, (0.18 + ray * 0.62) * ss(0.0, 0.05, a) * 0.95);
    c = mul(c, 0.86 + ((id * 7) % 5) * 0.06 + gnoise3(x * 40, y * 40, z * 40) * 0.12);
    c = mc(c, seam, mx(ss(0.014, 0.003, b - a) * ss(0.004, -0.01, rim), ss(0.008, 0.001, abs(rim))) * ss(-0.1, 0.2, n[1]) * 0.9);
    c = mc(c, srgb(0xd9c68e), ss(-0.1, -0.5, n[1]) * 0.9);
    c = mc(c, srgb(0x4d5a2e), ss(0.25, 0.7, fb(x * 9, y * 9, z * 9) + 0.2) * 0.4); // algas
    return [c, L.SMOOTH, 0.7];
  } });
  M.sdf({ f: skin, bb: [-0.60, 0.0, -0.46, 0.60, 0.21, 0.50], h: 0.0088, tris: [1050, 260], bones: bn, uv: 5, keepColor: true, err: 0.03, bury: 0.01, name: 'pele', paint: ([x, y, z], n) => {
    const [a, , b] = cell(x * 34, y * 34, z * 34), g = srgb(0x4e5340), y0 = srgb(0xd8cf9e);
    let c = mc(g, srgb(0x32362a), ss(0.0, 0.35, 0.35 - (b - a)) * 0.2);
    c = mc(c, y0, ss(0.16, 0.03, b - a) * 0.8);
    c = mc(c, y0, ss(-0.2, -0.7, n[1]) * 0.85);
    return [c, L.SCALE, 0.9];
  } });
  M.geo(eyeGeo([0.0365, 0.1565, 0.4175], 0.0085, srgb(0x2a1c10), 0.2), { bones: ['head'] });
  return M;
}

// ---------- Iguana ----------
function lizard() {
  const sp = [[0, 0.082, -0.055], [0, 0.090, 0.035], [0, 0.100, 0.118], [0, 0.116, 0.176]], tl = [[0, 0.078, -0.120], [0, 0.066, -0.245], [0, 0.046, -0.390], [0, 0.026, -0.555], [0, 0.012, -0.760]];
  const B = [
    { n: 'hips', p: '', at: sp[0], to: sp[1], r: 0.055 }, { n: 'chest', p: 'hips', at: sp[1], to: sp[2], r: 0.055 }, { n: 'neck', p: 'chest', at: sp[2], to: sp[3], r: 0.036 }, { n: 'head', p: 'neck', at: sp[3], to: [0, 0.112, 0.276], r: 0.03 },
    { n: 'tail', p: 'hips', at: tl[0], to: tl[1], r: 0.034 }, { n: 'tail2', p: 'tail', at: tl[1], to: tl[2], r: 0.026 }, { n: 'tail3', p: 'tail2', at: tl[2], to: tl[3], r: 0.018 }, { n: 'tail4', p: 'tail3', at: tl[3], to: tl[4], r: 0.012 },
  ], F = [[0.036, 0.086, 0.092], [0.102, 0.094, 0.084], [0.128, 0.012, 0.118], [0.140, 0.004, 0.150]], H = [[0.034, 0.078, -0.080], [0.108, 0.096, -0.040], [0.132, 0.014, -0.098], [0.150, 0.004, -0.050]];
  for (const [q, s] of [['L', 1], ['R', -1]]) for (const [n, P, par] of [['f', F, 'chest'], ['h', H, 'hips']]) {
    const m = (p) => [p[0] * s, p[1], p[2]];
    B.push({ n: n + 'a' + q, p: par, at: m(P[0]), to: m(P[1]), r: 0.02 }, { n: n + 'b' + q, p: n + 'a' + q, at: m(P[1]), to: m(P[2]), r: 0.014 }, { n: n + 'c' + q, p: n + 'b' + q, at: m(P[2]), to: m(P[3]), r: 0.014 });
  }
  const M = new Model(B);
  M.scale = 0.4;
  M.pts = { eye: [0.0225, 0.128, 0.222], nose: [0, 0.112, 0.276], back: [0, 0.14, 0], ff: [0.128, 0, 0.118], hf: [0.132, 0, -0.098], size: [0.052, 0.033, 0.08] };
  const f = (X, y, z) => {
    const x = abs(X);
    let d = ell(x, y, z, [0, 0.080, -0.010], [0.052, 0.047, 0.125]);
    d = smin(d, ell(x, y, z, [0, 0.086, 0.075], [0.044, 0.042, 0.070]), 0.03);
    d = smin(d, chain(x, y, z, [[0, 0.092, 0.120], [0, 0.112, 0.172]], [0.036, 0.029], 0.02), 0.025);
    d = smin(d, ell(x, y, z, [0, 0.119, 0.205], [0.027, 0.025, 0.040]), 0.018);
    d = smin(d, cap(x, y, z, [0, 0.114, 0.232], [0, 0.109, 0.262], 0.020, 0.0125), 0.012);
    d = smin(d, sph(x, y, z, [0.019, 0.129, 0.222], 0.0095), 0.006);
    d = smax(d, -ell(x, y, z, [0, 0.1035, 0.250], [0.022, 0.0014, 0.028]), 0.003);
    // Papada
    const w = cl((z - 0.135) / 0.09);
    if (z > 0.12 && z < 0.24) d = smin(d, mx(x - 0.0055, sq((y - 0.092) ** 2 + ((z - 0.185) * 0.8) ** 2) - 0.034 * mx(0, Math.sin(w * Math.PI)) ** 0.6), 0.012);
    d = smin(d, chain(x, y, z, tl, [0.036, 0.0275, 0.0185, 0.011, 0.0035], 0.02), 0.025);
    d = smin(d, chain(x, y, z, F.slice(0, 3), [0.0215, 0.0150, 0.0095], 0.01), 0.016);
    d = smin(d, chain(x, y, z, H.slice(0, 3), [0.0265, 0.0185, 0.0105], 0.01), 0.018);
    // Dedos longos
    for (const [P, l] of [[F, 0.030], [H, 0.042]]) for (const a of [-0.6, -0.1, 0.4, 0.95]) d = smin(d, cap(x, y, z, P[2], [P[2][0] + Math.sin(a) * l, 0.0045, P[2][2] + Math.cos(a) * l], 0.0058, 0.0026), 0.005);
    return d;
  };
  const bn = ([x, y, z]) => {
    const q = x >= 0 ? 'L' : 'R', o = z > 0.13 ? ['chest', 'neck', 'head'] : z < -0.10 && abs(x) < 0.045 ? ['hips', 'tail', 'tail2', 'tail3', 'tail4'] : ['hips', 'chest'];
    if (abs(x) > 0.03) z > 0.02 ? o.push('fa' + q, 'fb' + q, 'fc' + q) : o.push('ha' + q, 'hb' + q, 'hc' + q);
    return o;
  };
  M.sdf({ f, bb: [-0.19, -0.004, -0.78, 0.19, 0.155, 0.29], h: 0.0046, tris: [1700, 420], bones: bn, uv: 10, keepColor: true, err: 0.02, name: 'corpo', paint: ([x, y, z], n) => {
    const g = srgb(0x5f7a35), dk = srgb(0x2e3b1f), or = srgb(0xb06a2c), pale = srgb(0xb9bd86);
    let c = mc(g, dk, ss(0.1, 0.6, Math.sin(z * 62 + gnoise3(x * 20, y * 20, z * 20) * 1.6) * 0.5 + 0.2) * 0.65); // faixas
    c = mc(c, or, ss(0.2, 0.7, gnoise3(x * 16 + 4, y * 16, z * 16) + 0.25) * 0.5);
    c = mc(c, pale, ss(-0.2, -0.75, n[1]) * 0.8);
    if (z > 0.17) c = mc(c, srgb(0x8c9a5c), 0.5);
    if (z > 0.13 && z < 0.24 && y < 0.09) c = mc(c, srgb(0xc8793c), 0.6);
    return [c, L.SCALE, 0.95];
  } });
  // Crista de espinhos da nuca à cauda
  const cr = new Geo().set(srgb(0x8fa05a), L.SMOOTH, 0.7), top = (z) => (z > 0.12 ? mix(0.128, 0.142, (z - 0.12) / 0.08) : z > -0.12 ? 0.128 : mix(0.112, 0.028, cl((-0.12 - z) / 0.42)));
  for (let i = 0; i < 30; i++) {
    const z = 0.195 - i * 0.0235, h = 0.024 * (1 - i / 34) * (0.8 + 0.4 * ((i * 7) % 3) / 2), y = top(z) - 0.004;
    cr.sheet(1, 2, (u, v) => [(u - 0.5) * 0.004 * (1 - v), y + v * h, z + (u - 0.5) * 0.016 * (1 - v) - v * 0.010], { two: true, normal: () => [1, 0.1, 0] });
  }
  M.geo(cr, { bones: ([, , z]) => (z > 0.13 ? ['chest', 'neck', 'head'] : z > -0.10 ? ['hips', 'chest'] : ['hips', 'tail', 'tail2', 'tail3']), skip: true });
  M.geo(eyeGeo([0.0252, 0.1295, 0.2235], 0.0062, srgb(0xc07a1c), 0.5), { bones: ['head'] });
  return M;
}
