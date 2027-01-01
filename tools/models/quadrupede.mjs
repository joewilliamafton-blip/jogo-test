// Quadrúpede paramétrico: juntas, volumes, focinho, patas e pelagem viram um campo de distância com ossos.
import { Geo } from '../../src/utils/geo.js';
import { LAYER as L } from '../../src/render/layers.js';
import { gnoise3 } from '../../src/utils/noise.js';
import { Model, sq, abs, mn, mx, cl, ss, mix, smin, smax, sph, ell, cap, chain, add, sub, dot, cross, norm, srgb, mc, mul } from '../lib/sdf.mjs';

export const mir = (p) => [-p[0], p[1], p[2]];
// Folha achatada (orelhas, nadadeiras): eixo a→b, largura w ao longo de U, espessura t
export const leaf = (x, y, z, a, b, U, w, t) => {
  const A = sub(b, a), l = sq(dot(A, A)), Y = mul(A, 1 / l), X = norm(sub(U, mul(Y, dot(U, Y)))), Z = cross(X, Y), q = [x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2, z - (a[2] + b[2]) / 2];
  return ell(dot(q, X), dot(q, Y), dot(q, Z), [0, 0, 0], [w, l / 2, t]);
};
// Ruído celular simples: distância ao ponto mais próximo e identificador
export const cell = (x, y, z) => {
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
export const eyeGeo = (e, r, iris, glow = 0.35) => {
  const g = new Geo();
  for (const s of [1, -1]) {
    const c = [e[0] * s, e[1], e[2]];
    // Globo escuro com íris virada para fora; o brilho noturno usa o canal emissivo
    g.push(...c).set(mul(iris, 0.35), L.PLASTIC, 0.12, 0, glow).ball(r, r, r, 9, 7).pop();
  }
  return g;
};

// ---------- Outra espécie a partir de uma forma pronta: tudo o que é comprimento cresce junto ----------
const MEDIDA = ['S', 'k', 'cell', 'ao', 'hip', 'mid', 'chest', 'nb', 'nm', 'hd', 'nose', 'jaw', 'crown', 'r', 'body', 'neck', 'skull', 'eye', 'er', 'mouth', 'nost', 'tail', 'tr', 'trs', 'f', 'fr', 'h', 'hr', 'bb', 'bush'];
const vezes = (v, k) => (Array.isArray(v) ? v.map((q) => vezes(q, k)) : v * k);
export function escala(s, k, over = {}) {
  const o = { ...s };
  for (const m of MEDIDA) if (s[m] !== undefined) o[m] = vezes(s[m], k);
  o.uv = s.uv / k;
  o.muzzle = s.muzzle.map(([a, b, ra, rb, kk]) => [vezes(a, k), vezes(b, k), ra * k, rb * k, kk]);
  o.ear = [vezes(s.ear[0], k), vezes(s.ear[1], k), s.ear[2] * k, s.ear[3], s.ear[4]];
  if (s.shag) o.shag = [s.shag[0] / k, s.shag[1] * k];
  const pt = (p) => p.map((v) => v / k);
  o.coat = (p, n) => s.coat(pt(p), n);
  if (s.extra) o.extra = (d, x, y, z, X) => s.extra(d / k, x / k, y / k, z / k, X / k) * k;
  if (s.head) o.head = (d, x, y, z) => s.head(d / k, x / k, y / k, z / k) * k;
  delete o.horns;
  delete o.geo;
  return { ...o, ...(typeof over === 'function' ? over(o) : over) };
}
// Caixa que cabe tudo, tirada das próprias medidas
function caixa(s) {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], p = (c, r) => [0, 1, 2].forEach((i) => {
    const q = Array.isArray(r) ? r[i] : r;
    b[i] = mn(b[i], c[i] - q);
    b[i + 3] = mx(b[i + 3], c[i] + q);
  });
  for (const [c, r] of [...s.body, ...s.neck, s.skull]) p(c, r);
  for (const [a, c, ra, rb] of s.muzzle) p(a, ra), p(c, rb);
  s.tail.forEach((c, i) => p(c, s.trs[i] + (s.bush || 0) * 2));
  for (const [P, R] of [[s.f, s.fr], [s.h, s.hr]]) for (let i = 0; i < 4; i++) p(P[i], R[i] * (i ? 1.2 : 1.9));
  for (const [c, r] of s.folga || []) p(c, r);
  const m = s.k * 0.35 + (s.shag ? s.shag[1] * 2 : 0) + s.cell * 2, X = mx(-b[0], b[3]) + m;
  return [-X, mx(b[1] - m, 0.012 * s.S), b[2] - m, X, b[4] + m, b[5] + m];
}

// ---------- Quadrúpede ----------
export function beast(s) {
  s = { ...s, bb: s.bb || caixa(s) };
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
    ...(s.ossos || []),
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
        // Casco fendido, ou inteiro quando a espécie tem um dedo só
        let q = cap(x, y, z, a, [b[0], r * 0.95, b[2] - r * 0.55], r * 0.84, r * 0.95);
        if (s.casco !== 1) q = smax(q, -(abs(x - b[0]) - r * 0.09 + mx(0, y - r * 1.1) * 0.6 + mx(0, b[2] - r * 0.7 - z) * 0.7), r * 0.12);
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
    const [a, b, w, U, N] = s.ear, e = s.earE || 0.34, o = 0.42 + (e - 0.34) * 0.9;
    // Orelha em banana: as pontas se curvam uma para a outra
    if (s.earC) x += s.earC * Math.max(0, (y - a[1]) / (b[1] - a[1])) ** 2;
    let d = leaf(x, y, z, a, add(b, sub(b, a), 0.12), U, w, w * e);
    d = smax(d, -leaf(x - N[0] * w * o, y - N[1] * w * o, z - N[2] * w * o, add(a, sub(b, a), 0.05), b, U, w * 0.74, w * 0.36), w * 0.12);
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
    const [cam, rug, met, luz] = s.pele?.(p, n) || [L.FUR, 1.05];
    return [mul(c, 1 + gnoise3(p[0] * 26, p[1] * 26, p[2] * 26) * 0.10 + gnoise3(p[0] * 7, p[1] * 7, p[2] * 7 + 5) * 0.08), cam, rug, met, luz];
  };
  M.sdf({ f, bb: E, h: s.cell, tris: s.tris, bones, uv: s.uv, err: s.err ?? 0.025, keepColor: true, paint: coat, name: 'corpo' });
  M.sdf({ f: (X, y, z) => foot(abs(X), y, z), bb: [E[0], -0.01, mn(H[3][2], H[4][2]) - Q[4] * 3, E[3], F[3][1] + R[3] * 1.5, F[4][2] + R[4] * 3], h: s.cell * 0.8, tris: s.ftris || [420, 90], bones: ([x, , z]) => (z > zM ? [x >= 0 ? 'fdL' : 'fdR', x >= 0 ? 'fcL' : 'fcR'] : [x >= 0 ? 'hdL' : 'hdR', x >= 0 ? 'hcL' : 'hcR']), uv: s.uv, bury: 0.004 * s.S, err: 0.06, paint: (p, n) => (s.paw ? [mul(s.coat(p, n), 1 + gnoise3(p[0] * 40, p[1] * 40, p[2] * 40) * 0.1), L.FUR, 1] : [mul(s.corCasco ?? srgb(0x231c18), 1 + gnoise3(p[0] * 50, p[1] * 20, p[2] * 50) * 0.3), L.SMOOTH, 0.7]), name: 'patas' });
  M.sdf({ f: (X, y, z) => ear(abs(X), y, z), bb: [-mx(s.ear[0][0], s.ear[1][0]) - s.ear[2] * 1.4, mn(s.ear[0][1], s.ear[1][1]) - s.ear[2] * 1.3, mn(s.ear[0][2], s.ear[1][2]) - s.ear[2] * 1.5, mx(s.ear[0][0], s.ear[1][0]) + s.ear[2] * 1.4, mx(s.ear[0][1], s.ear[1][1]) + s.ear[2] * 1.6, mx(s.ear[0][2], s.ear[1][2]) + s.ear[2] * 1.5], h: s.cell * (s.earH || 0.55), tris: s.etris || [260, 60], bones: ([x]) => [x >= 0 ? 'earL' : 'earR'], uv: s.uv, bury: 0.006 * s.S, err: 0.08, paint: (p, n) => {
    const N = s.ear[4], q = (p[0] < 0 ? -N[0] : N[0]) * n[0] + N[1] * n[1] + N[2] * n[2];
    return [mc(s.coat(p, n), s.earIn ?? srgb(0xd2a690), ss(0.15, 0.6, q) * 0.75), L.FUR, 1];
  }, name: 'orelhas' });
  M.geo(eyeGeo(add(s.eye, [s.er * 0.12, 0, 0]), s.er * 0.98, s.iris, s.glow), { bones: ['head'] });
  if (s.horns) M.geo(s.horns(), { bones: ['horn'] });
  if (s.geo) M.geo(s.geo(), { bones: s.geoBones || ['head'] });
  // Garras: [comprimento, raio, abertura, curva] nas mãos e nos pés
  for (const [q, P, r, o] of [['f', F, R[4], s.garras?.f], ['h', H, Q[4], s.garras?.h]]) if (o) for (const [lado, m] of [['L', 1], ['R', -1]]) {
    const g = new Geo(), [l, rr, ab = 0.62, cv = 0.45, n = 5] = o, b = P[4];
    g.set(s.corGarra ?? srgb(0x2b2521), L.SMOOTH, 0.45);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, x = (b[0] + u * ab * r) * m, z = b[2] - abs(u) * r * 0.4 + r * 0.30, a = u * 0.22 * m;
      g.tube(crv(4, (t) => [x + Math.sin(a) * l * t, r * 0.46 + l * (0.10 * t - cv * t * t), z + Math.cos(a) * l * t]), (t) => mix(rr, rr * 0.18, t), 5, { cap1: true, us: 1, vs: 1 });
    }
    M.geo(g, { bones: [q + 'd' + lado], skip: !s.garrasLonge });
  }
  M.campo = f; // a superfície do corpo, para vestir coisas nele
  if (s.pronto) s.pronto(M, s);
  return M;
}
export const ringTube = (g, pts, r0, r1, seg = 6) => g.tube(pts, (t) => mix(r0, r1, t) * (1 + 0.10 * Math.sin(t * 46)), seg, { us: 2, vs: 6, cap1: true });
export const crv = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
