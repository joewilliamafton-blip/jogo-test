// Modelos 3D dos itens (mão, chão, ícones). Origem na empunhadura, +y = cabeça da ferramenta, +z = fio.
import { Geo, xf, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { gnoise3, fbm3 } from '../utils/noise.js';

const C = {
  wood: srgb(0x8a6238), woodD: srgb(0x5f4226), bark: srgb(0x6b4f36), stone: srgb(0x8d8a84), stoneD: srgb(0x5f5d5a), rope: srgb(0xb89a62), fibre: srgb(0x9db05a), leaf: srgb(0x4f8f35), iron: srgb(0x9aa0a6), rust: srgb(0x9a6a48), copper: srgb(0xc07a4a), leather: srgb(0x7a4f30), cloth: srgb(0xcfc3a8), char: srgb(0x26211d), bone: srgb(0xe2d6bd), red: srgb(0xb23a2a), blue: srgb(0x2f6f8f), glass: srgb(0x9fc4c0), paper: srgb(0xe6d9b4), black: srgb(0x1c1c1e), yellow: srgb(0xd9a42c), green: srgb(0x4f7a3a), orange: srgb(0xd9772a),
};
const curve = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
// Cabo levemente torto com casca lixada
const handle = (g, y0, y1, r0, r1, o = {}) => {
  const b = o.bend ?? 0.008;
  return g.set(o.col || C.wood, o.layer ?? L.SMOOTH, 1).tube(curve(7, (t) => [Math.sin(t * 5 + (o.ph || 0)) * b, y0 + (y1 - y0) * t, Math.cos(t * 4) * b * 0.7]), (t, a) => (r0 + (r1 - r0) * t) * (1 + 0.06 * Math.sin(t * 17 + a * 2)), o.seg || 7, { us: 0.5, vs: 3, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
};
const wrap = (g, y, r, n = 4, col = C.rope, h = 0.009, z = 0) => {
  for (let i = 0; i < n; i++) g.set(col, L.ROPE, 1).tube(curve(10, (t) => [Math.cos(t * 6.283) * r, y + (i - (n - 1) / 2) * h + Math.sin(t * 6.283 + i) * 0.002, z + Math.sin(t * 6.283) * r]), h * 0.55, 4, { up: [0, 1, 0], us: 0.4, vs: 8 });
  return g;
};
const cross = (g, y, r, w, col = C.rope) => {
  for (const s of [1, -1]) g.set(col, L.ROPE, 1).tube(curve(12, (t) => {
    const a = t * 6.283;
    return [Math.cos(a) * r, y + s * Math.sin(a) * w, Math.sin(a) * r];
  }), 0.005, 4, { us: 0.4, vs: 8 });
  return g;
};
// Pedra lascada: elipsoide achatado com fio
const blade = (g, rx, ry, rz, seed, col = C.stone, edge = 1) => g.set(col, L.ROCK, 0.95).ball(rx, ry, rz, 14, 9, (d) => {
  const e = Math.max(0, d[2]) * edge, k = 1 + fbm3(d[0] * 2 + seed, d[1] * 2, d[2] * 2, 3, 5) * 0.28;
  return k * (1 - e * 0.10) * (Math.abs(d[0]) > 0.3 ? 1 - e * 0.55 * Math.abs(d[0]) : 1);
}, { us: 1.4, vs: 1 });
const fishGeo = (o) => {
  const g = new Geo(), l = o.l, h = o.h, w = o.w, n = 12, seg = 10;
  const prof = (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.985 + 0.012), o.f ?? 0.62)), 0.8) * (1 - 0.15 * t) + 0.02;
  const base = g.count;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = l * (0.5 - t * 0.84), k = t > 0.96 ? 0.12 : prof(t);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * 6.283, sy = Math.sin(a), cx = Math.cos(a), y = sy * h * k * 0.5, x = cx * w * k * 0.5, top = (sy + 1) / 2;
      let c = top > 0.62 ? o.top : top > 0.3 ? o.side : o.belly;
      if (o.bars && Math.sin(t * o.bars) > 0.45 && top > 0.25) c = o.bar;
      if (o.band && Math.abs(top - 0.5) < 0.09) c = o.band;
      g.set(c, L.SCALE, 0.55, 0.12);
      g.v(x, y, z, cx * h, sy * w, 0.0, j / seg, t * 2.4, 0.6 + top * 0.4);
    }
  }
  const W = seg + 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
    const a = base + i * W + j;
    g.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
  }
  const fin = (pts, col) => {
    g.set(col, L.SCALE, 0.7);
    const b = g.count;
    for (const s of [1, -1]) pts.forEach((p, i) => g.v(p[0], p[1], p[2], s, 0, 0, i * 0.2, 0, 0.9));
    for (let i = 1; i < pts.length - 1; i++) {
      g.tri(b, b + i, b + i + 1);
      g.tri(b + pts.length, b + pts.length + i + 1, b + pts.length + i);
    }
  };
  const tz = l * -0.33, F = o.fin || o.top;
  fin([[0, 0, tz], [0, h * 0.55 * (o.tail || 1), tz - l * 0.18], [0, h * 0.12, tz - l * 0.11], [0, -h * 0.12, tz - l * 0.11], [0, -h * 0.55 * (o.tail || 1), tz - l * 0.18]], F);
  fin([[0, h * 0.40, l * 0.18], [0, h * (0.5 + 0.35 * (o.dorsal || 1)), l * 0.06], [0, h * (0.42 + 0.2 * (o.dorsal || 1)), -l * 0.12], [0, h * 0.30, -l * 0.2]], F);
  fin([[0, -h * 0.40, l * 0.02], [0, -h * 0.68, -l * 0.08], [0, -h * 0.3, -l * 0.18]], F);
  for (const s of [1, -1]) {
    g.push(s * w * 0.42, -h * 0.05, l * 0.24, 0.3, s * -0.7, s * 0.7);
    fin([[0, 0, 0], [0, h * 0.16, -l * 0.10], [0, -h * 0.05, -l * 0.15], [0, -h * 0.14, -l * 0.08]], F);
    g.pop();
    g.set([0.9, 0.86, 0.6], L.PLASTIC, 0.2).push(s * w * 0.34, h * 0.07, l * 0.385).ball(w * 0.10, h * 0.085, h * 0.085, 8, 5).pop();
    g.set([0.01, 0.01, 0.01], L.PLASTIC, 0.1).push(s * w * 0.41, h * 0.07, l * 0.39).ball(w * 0.06, h * 0.052, h * 0.052, 8, 5).pop();
  }
  return g;
};
export const FISH_LOOK = {
  tucunare: { l: 0.46, h: 0.15, w: 0.075, top: srgb(0x55682a), side: srgb(0xc4a63a), belly: srgb(0xe8d9a0), bars: 15, bar: srgb(0x26301a), fin: srgb(0xa5512a) },
  tilapia: { l: 0.32, h: 0.15, w: 0.06, top: srgb(0x4a5a5e), side: srgb(0x8fa0a0), belly: srgb(0xd8d8cc), bars: 22, bar: srgb(0x5f7072) },
  traira: { l: 0.40, h: 0.09, w: 0.07, top: srgb(0x3d3524), side: srgb(0x6d5f40), belly: srgb(0xc9bd98), f: 0.5 },
  piaba: { l: 0.17, h: 0.055, w: 0.026, top: srgb(0x5f7d8a), side: srgb(0xc9d6da), belly: srgb(0xf0f0ea), band: srgb(0x2f8fb5), fin: srgb(0xc9553a) },
  truta: { l: 0.38, h: 0.10, w: 0.06, top: srgb(0x4b5a3c), side: srgb(0xb5a98f), belly: srgb(0xe9e2d0), band: srgb(0xc9685a), f: 0.55 },
  robalo: { l: 0.52, h: 0.13, w: 0.075, top: srgb(0x51625c), side: srgb(0xb9c2b8), belly: srgb(0xeeeee6), band: srgb(0x1f2624), fin: srgb(0xbfa24a), f: 0.56 },
  sardinha: { l: 0.20, h: 0.05, w: 0.026, top: srgb(0x1f4a66), side: srgb(0xb9ccd6), belly: srgb(0xf2f5f5) },
  papagaio: { l: 0.36, h: 0.15, w: 0.065, top: srgb(0x1f8f8a), side: srgb(0x35b5a0), belly: srgb(0x6fd0c0), fin: srgb(0xe06a8a), band: srgb(0xe08a5a) },
  baiacu: { l: 0.24, h: 0.13, w: 0.12, top: srgb(0x6b5a2a), side: srgb(0xc9a83a), belly: srgb(0xf2ecd8), f: 0.6, tail: 0.6, dorsal: 0.3 },
  garoupa: { l: 0.58, h: 0.19, w: 0.12, top: srgb(0x5a3422), side: srgb(0x94603c), belly: srgb(0xc9a27c), bars: 9, bar: srgb(0x3f2416) },
  lumi: { l: 0.28, h: 0.09, w: 0.045, top: srgb(0x3a2a6a), side: srgb(0x6a4fc0), belly: srgb(0xb9a5f0), band: srgb(0x7af0ff), fin: srgb(0xb060f0) },
};

const lashHead = (g, y, r) => {
  wrap(g, y, r, 3, C.rope, 0.010);
  cross(g, y, r * 1.05, 0.028);
};
export const ITEM_GEO = {
  machado: () => {
    const g = new Geo();
    handle(g, -0.20, 0.44, 0.0165, 0.0195);
    g.push(0, 0.372, 0.045, 0, 0, 0);
    blade(g, 0.021, 0.056, 0.092, 3);
    g.pop();
    lashHead(g, 0.372, 0.031);
    wrap(g, -0.06, 0.021, 9, C.leather, 0.011);
    return g;
  },
  machadoF: () => {
    const g = new Geo();
    handle(g, -0.22, 0.46, 0.0165, 0.018, { col: C.woodD });
    g.set(C.iron, L.RUST, 0.55, 0.9);
    const P = [[0.017, 0.028, -0.045], [0.019, 0.030, 0.02], [0.011, 0.045, 0.07], [0.002, 0.066, 0.115]];
    for (const s of [1, -1]) {
      const b = g.count;
      for (const [x, h, z] of P) for (const t of [-1, 0, 1]) g.v(s * x, 0.40 + t * h - (z > 0.05 ? 0.012 : 0), z, s, 0, 0.25, z * 5, t * 0.2, 1);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const a = b + i * 3 + j;
        s > 0 ? g.i.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) : g.i.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
    const b = g.count;
    for (const [x, h, z] of P) for (const t of [1, -1]) for (const s of [1, -1]) g.v(s * x, 0.40 + t * h - (z > 0.05 ? 0.012 : 0), z, 0, t, 0, x * 5, z * 5, 0.9);
    for (let i = 0; i < 3; i++) {
      const a = b + i * 4;
      g.i.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 3, a + 6, a + 3, a + 7, a + 6);
    }
    g.push(0, 0.40, -0.047).box(0.034, 0.056, 0.008, { bevel: 0.003 }).pop();
    wrap(g, -0.10, 0.021, 10, C.leather, 0.011);
    return g;
  },
  picareta: () => {
    const g = new Geo();
    handle(g, -0.24, 0.46, 0.0175, 0.0205);
    g.set(C.stone, L.ROCK, 0.95).tube(curve(9, (t) => [0, 0.415 - Math.abs(t * 2 - 1) ** 2 * 0.055, (t * 2 - 1) * 0.215]), (t, a) => 0.034 * Math.pow(1 - Math.abs(t * 2 - 1), 0.62) * (1 + 0.14 * Math.sin(a * 3 + t * 11)) + 0.0035, 7, { up: [0, 1, 0], flat: 0.75, us: 0.6, vs: 3, cap0: true, cap1: true });
    lashHead(g, 0.41, 0.036);
    wrap(g, -0.10, 0.022, 9, C.leather, 0.011);
    return g;
  },
  picaretaF: () => {
    const g = new Geo();
    handle(g, -0.25, 0.47, 0.0175, 0.019, { col: C.woodD });
    g.set(C.iron, L.RUST, 0.55, 0.9).tube(curve(11, (t) => [0, 0.43 - Math.abs(t * 2 - 1) ** 2 * 0.075, (t * 2 - 1) * 0.25]), (t) => 0.021 * Math.pow(1 - Math.abs(t * 2 - 1), 0.5) + 0.003, 4, { up: [0.7, 0.7, 0], us: 0.6, vs: 3, cap0: true, cap1: true });
    g.push(0, 0.43, 0).box(0.05, 0.05, 0.062, { bevel: 0.006 }).pop();
    wrap(g, -0.12, 0.022, 10, C.leather, 0.011);
    return g;
  },
  enxada: () => {
    const g = new Geo();
    handle(g, -0.42, 0.62, 0.0155, 0.0175);
    g.push(0, 0.585, 0.055, 1.25, 0, 0);
    blade(g, 0.062, 0.017, 0.092, 8, C.stoneD);
    g.pop();
    lashHead(g, 0.588, 0.029);
    wrap(g, 0, 0.019, 6, C.leather, 0.011);
    return g;
  },
  clava: () => {
    const g = new Geo();
    g.set(C.woodD, L.SMOOTH, 1).tube(curve(10, (t) => [Math.sin(t * 4) * 0.010, -0.14 + t * 0.70, Math.cos(t * 3) * 0.008]), (t, a) => (0.0165 + Math.pow(t, 2.2) * 0.040) * (1 + 0.10 * gnoise3(Math.cos(a) * 1.6, t * 9, Math.sin(a) * 1.6)) * (t > 0.96 ? 0.8 : 1), 10, { us: 0.8, vs: 2.4, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 0.36 + (i % 3) * 0.055, r = 0.046;
      g.set(C.bone, L.SMOOTH, 0.8).tube([[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * (r + 0.028), y + 0.006, Math.sin(a) * (r + 0.028)]], [0.007, 0.0012], 5, { us: 0.4, vs: 4, cap1: true });
    }
    wrap(g, 0.0, 0.0205, 9, C.leather, 0.012);
    return g;
  },
  lanca: () => {
    const g = new Geo();
    handle(g, -0.72, 0.90, 0.0135, 0.0125, { bend: 0.006 });
    g.push(0, 0.965, 0);
    blade(g, 0.010, 0.105, 0.030, 12, C.stoneD, 0.2);
    g.pop();
    wrap(g, 0.90, 0.016, 5);
    cross(g, 0.905, 0.017, 0.022);
    wrap(g, 0, 0.0165, 7, C.leather, 0.012);
    return g;
  },
  lancaF: () => {
    const g = new Geo();
    handle(g, -0.75, 0.92, 0.014, 0.013, { bend: 0.005, col: C.woodD });
    const O = srgb(0x17151c);
    g.set(O, L.CRYSTAL, 0.8).push(0, 0.88, 0, 0, 0, 0, [0.45, 1, 1.15]).crystal(0.036, 0.25, 6, { tip: 0.72, ao0: 0.8 }).pop();
    for (const s of [1, -1]) g.set(O, L.CRYSTAL, 0.8).push(0, 0.93, s * 0.022, s * -0.9, 0, 0, [0.4, 1, 1]).crystal(0.014, 0.075, 5, { tip: 0.8, ao0: 0.8 }).pop();
    wrap(g, 0.885, 0.0175, 7, C.leather);
    for (const s of [1, -1]) g.set(C.red, L.CLOTH, 1).tube([[0, 0.85, s * 0.014], [s * 0.02, 0.79, s * 0.03], [s * 0.015, 0.72, s * 0.028]], [0.008, 0.012, 0.004], 4, { flat: 0.3, us: 1, vs: 5 });
    wrap(g, 0, 0.017, 8, C.leather, 0.012);
    return g;
  },
  vara: (up) => {
    const g = new Geo(), L1 = up ? 2.15 : 1.9;
    g.set(up ? C.woodD : C.wood, L.SMOOTH, 1).tube(curve(12, (t) => [0, -0.32 + t * (L1 + 0.32), Math.sin(t * 1.5) * 0.02]), (t) => 0.0125 * (1 - t * 0.78), 6, { us: 0.4, vs: 3, cap0: true, cap1: true });
    for (let i = 1; i < 5; i++) {
      const y = 0.2 + ((L1 - 0.2) * i) / 4;
      g.set(up ? C.iron : C.rope, up ? L.RUST : L.ROPE, 0.6, up ? 0.9 : 0).tube(curve(9, (t) => [Math.cos(t * 6.283) * 0.009, y, 0.02 - i * 0.002 + Math.sin(t * 6.283) * 0.009]), 0.0018, 4, { up: [0, 1, 0], us: 0.3, vs: 9 });
    }
    wrap(g, -0.12, 0.0135, 14, C.leather, 0.012);
    if (up) {
      g.set(C.iron, L.RUST, 0.6, 0.9).push(0, 0.10, 0.045, 0, 0, Math.PI / 2).cyl(0.034, 0.034, 0.045, 14, {}).pop();
      g.set(C.black, L.PLASTIC, 0.8).tube([[-0.05, 0.10, 0.045], [-0.06, 0.13, 0.06], [-0.075, 0.13, 0.06]], 0.005, 5, { cap1: true });
    } else g.set(C.rope, L.ROPE, 1).push(0, 0.10, 0.022).tube(curve(7, (t) => [0, -0.045 + t * 0.09, 0]), [0.008, 0.012, 0.015, 0.016, 0.015, 0.012, 0.008], 8, { us: 0.5, vs: 14 }).pop();
    return g;
  },
  tocha: () => {
    const g = new Geo();
    handle(g, -0.18, 0.34, 0.0165, 0.018, { col: C.woodD });
    g.set(srgb(0x6b5238), L.CLOTH, 1).tube(curve(8, (t) => [0, 0.30 + t * 0.15, 0]), (t, a) => (0.030 + 0.012 * Math.sin(t * 3)) * (1 + 0.08 * Math.sin(a * 3 + t * 20)), 9, { us: 1, vs: 6, cap0: true, cap1: true });
    wrap(g, 0.315, 0.033, 2);
    wrap(g, 0.41, 0.041, 2);
    return g;
  },
  cuia: (full) => {
    const g = new Geo();
    g.set(srgb(0x5d3f25), L.PALM, 0.8).lathe([[0.004, -0.045, 0.7], [0.03, -0.041, 0.8], [0.052, -0.02, 1], [0.058, 0.01, 1], [0.052, 0.036, 1], [0.047, 0.038, 1], [0.05, 0.008, 0.6], [0.044, -0.018, 0.5], [0.002, -0.034, 0.4]], 16, { us: 2, vs: 6 });
    if (full) g.set([0.18, 0.42, 0.45], L.PLASTIC, 0.08).push(0, 0.026, 0).lathe([[0, 0, 1], [0.0485, 0, 1]].reverse(), 14, {}).pop();
    return g;
  },
  cantil: () => {
    const g = new Geo();
    g.set(C.blue, L.PAINT, 0.9, 0.3).lathe([[0.002, -0.095], [0.032, -0.093, 0.8], [0.037, -0.08], [0.037, 0.055], [0.030, 0.075], [0.017, 0.088], [0.016, 0.098]], 16, { us: 1, vs: 2 });
    g.set(C.black, L.PLASTIC, 1).push(0, 0.094, 0).cyl(0.0195, 0.0195, 0.026, 12, {}).pop();
    g.set(C.leather, L.LEATHER, 1).tube(curve(9, (t) => [0, 0.10 + Math.sin(t * 3.14) * 0.05, Math.cos(t * 3.14) * 0.02]), 0.004, 4, {});
    return g;
  },
  galho: () => {
    const g = new Geo();
    g.set(C.bark, L.BARK, 1).tube(curve(8, (t) => [Math.sin(t * 5) * 0.02, -0.30 + t * 0.66, Math.sin(t * 3 + 1) * 0.025]), (t) => 0.0165 * (1 - t * 0.55), 7, { us: 0.4, vs: 2.4, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
    g.tube([[0.01, 0.08, 0.02], [0.05, 0.16, 0.05], [0.07, 0.24, 0.05]], [0.009, 0.007, 0.004], 5, { us: 0.3, vs: 3, cap1: true });
    g.tube([[-0.01, -0.06, 0.02], [-0.05, 0.0, 0.0], [-0.06, 0.06, -0.01]], [0.008, 0.006, 0.003], 5, { us: 0.3, vs: 3, cap1: true });
    return g;
  },
  galhoG: () => {
    const g = new Geo();
    g.set(C.bark, L.SMOOTH, 1).tube(curve(9, (t) => [Math.sin(t * 4) * 0.02, -0.55 + t * 1.25, Math.sin(t * 3) * 0.02]), (t) => 0.019 * (1 - t * 0.4), 7, { us: 0.4, vs: 2.4, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
    return g;
  },
  pedra: () => new Geo().set(C.stone, L.ROCK, 1).rock(0.055, 0.042, 0.048, 5, 10, { cuts: 5 }),
  obsidiana: () => new Geo().set(srgb(0x1b1822), L.CRYSTAL, 0.8).rock(0.05, 0.045, 0.05, 11, 8, { cuts: 14, rough: 0.2 }),
  fibra: () => {
    const g = new Geo();
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, r = 0.012 + (i % 3) * 0.006;
      g.set(i % 2 ? C.fibre : srgb(0xc2b56a), L.SMOOTH, 1).tube(curve(6, (t) => [Math.cos(a) * r * (1 + Math.abs(t - 0.5) * 2.2), (t - 0.5) * 0.36, Math.sin(a) * r * (1 + Math.abs(t - 0.5) * 2.2)]), 0.0045, 4, { flat: 0.5, us: 0.3, vs: 4 });
    }
    return wrap(g, 0, 0.022, 3);
  },
  folhas: () => {
    const g = new Geo();
    for (let i = 0; i < 5; i++) {
      g.push(0, i * 0.006 - 0.01, 0, 0.1, i * 1.3, 0.12).set([C.leaf[0] * (0.7 + i * 0.12), C.leaf[1] * (0.8 + i * 0.07), C.leaf[2]], L.PALM, 0.8).sheet(4, 6, (u, v) => {
        const w = Math.sin(Math.PI * Math.pow(v, 0.75)) * 0.055, x = (u - 0.5) * 2 * w;
        return [x, Math.abs(x) * 0.35 + Math.sin(v * 3) * 0.02, v * 0.22 - 0.05];
      }, { two: true }).pop();
    }
    return g;
  },
  corda: () => {
    const g = new Geo();
    for (let i = 0; i < 5; i++) g.set(C.rope, L.ROPE, 1).tube(curve(18, (t) => [Math.cos(t * 6.283) * (0.075 - (i % 2) * 0.012), (i - 2) * 0.016 + Math.sin(t * 6.283 * 2 + i) * 0.003, Math.sin(t * 6.283) * (0.075 - (i % 2) * 0.012)]), 0.0095, 6, { up: [0, 1, 0], us: 0.5, vs: 7 });
    wrap(g.push(0.07, 0, 0, 0, 0, 1.57), 0, 0.045, 2).pop();
    return g;
  },
  linha: () => {
    const g = new Geo();
    g.set(C.wood, L.SMOOTH, 1).push(0, -0.035, 0).cyl(0.032, 0.032, 0.008, 14, {}).pop().push(0, 0.027, 0).cyl(0.032, 0.032, 0.008, 14, {}).pop();
    g.set(srgb(0xdfe6e2), L.ROPE, 0.6).push(0, -0.028, 0).cyl(0.026, 0.026, 0.056, 14, { vs: 40 }).pop();
    return g;
  },
  anzol: () => new Geo().set(C.iron, L.RUST, 0.4, 1).tube(curve(14, (t) => (t < 0.45 ? [0, 0.05 - t * 0.14, 0] : [0.022 - Math.cos((t - 0.45) * 6.2) * 0.022, -0.013 - Math.sin((t - 0.45) * 6.2) * 0.026, 0])), (t) => 0.003 * (t > 0.93 ? 0.4 : 1), 6, { cap0: true, cap1: true }).push(0, 0.053, 0, 1.57).tube(curve(9, (t) => [Math.cos(t * 6.283) * 0.007, 0, Math.sin(t * 6.283) * 0.007]), 0.002, 4, {}).pop(),
  isca: () => new Geo().set(srgb(0xc98a7a), L.SKIN, 0.8).tube(curve(14, (t) => [Math.sin(t * 9) * 0.018, Math.cos(t * 7) * 0.012, (t - 0.5) * 0.11]), (t) => 0.0065 * Math.sin(Math.min(1, t * 6 + 0.3) * 1.57) * (t > 0.9 ? 0.6 : 1), 7, { us: 0.4, vs: 9, cap0: true, cap1: true }),
  madeira: () => {
    const g = new Geo();
    for (const [x, y, r] of [[-0.05, 0, 0.1], [0.05, 0, -0.2], [0, 0.075, 0.05]]) g.push(x, y, 0, 0, r * 0.4, 0).set(C.wood, L.SMOOTH, 1).tube([[0, 0, -0.19], [0, 0, 0], [0, 0, 0.19]], (t, a) => 0.046 * (Math.sin(a) < -0.2 ? 0.7 : 1), 9, { us: 0.8, vs: 2, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1], tint: (t, a) => (Math.cos(a) > 0.2 ? 0.55 : 1) }).pop();
    return g;
  },
  tora: () => new Geo().set(C.bark, L.BARK, 1).tube(curve(6, (t) => [0, 0, -0.5 + t]), (t, a) => 0.135 * (1 + 0.05 * Math.sin(a * 3 + t * 4)), 12, { us: 1.5, vs: 1.2, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] }),
  tabua: () => {
    const g = new Geo();
    for (let i = 0; i < 3; i++) g.push((i - 1) * 0.012, i * 0.026, 0, 0, (i - 1) * 0.06, 0).set(i % 2 ? C.wood : srgb(0xa87c4c), L.PLANK, 1).box(0.12, 0.022, 0.56, { bevel: 0.004, us: 2 }).pop();
    return g;
  },
  casca: () => new Geo().set(C.bark, L.BARK, 1).sheet(6, 6, (u, v) => [Math.sin((u - 0.5) * 2.4) * 0.07, Math.cos((u - 0.5) * 2.4) * 0.07 - 0.06, (v - 0.5) * 0.2], { two: true, ao: () => 0.9 }),
  resina: () => new Geo().set(srgb(0xd98a22), L.PLASTIC, 0.25, 0, 0.15).ball(0.035, 0.028, 0.032, 12, 8, (d) => 1 + 0.12 * gnoise3(d[0] * 3, d[1] * 3, d[2] * 3), {}),
  concha: () => new Geo().set(srgb(0xe8cbb0), L.SMOOTH, 0.5).sheet(14, 8, (u, v) => {
    const a = (u - 0.5) * 2.5, r = v * 0.07 * (1 + 0.05 * Math.cos(u * 60));
    return [Math.sin(a) * r, Math.sin(v * 2.6) * 0.026, Math.cos(a) * r - 0.03];
  }, { two: true, tint: (u, v) => 0.8 + 0.3 * Math.sin(v * 24) }),
  ferro: () => oreGeo(srgb(0x7d5a48), srgb(0xb0704a), 0.7, 21),
  cobre: () => oreGeo(srgb(0x6b7468), srgb(0x3fa58a), 0.4, 22),
  enxofre: () => oreGeo(srgb(0x8d8468), srgb(0xe6cf2e), 0, 23),
  cristal: () => {
    const g = new Geo().set(srgb(0x9a4fe0), L.CRYSTAL, 0.6, 0, 0.35);
    g.push(0, -0.07, 0, 0, 0, 0.08).crystal(0.026, 0.17, 6, { tip: 0.3 }).pop();
    g.push(0.02, -0.07, 0.01, 0.2, 0.7, -0.45).crystal(0.017, 0.11, 6, { tip: 0.35 }).pop();
    g.push(-0.02, -0.07, 0, -0.3, 0, 0.5).crystal(0.014, 0.09, 5, { tip: 0.35 }).pop();
    return g;
  },
  lingote: (col = C.iron) => new Geo().set(col, L.RUST, 0.45, 0.95).box(0.055, 0.036, 0.15, { bevel: 0.008, us: 4 }),
  lingoteC: () => ITEM_GEO.lingote(C.copper),
  carvao: () => new Geo().set(C.char, L.ROCK, 1.1).rock(0.045, 0.036, 0.04, 31, 8, { cuts: 9 }).push(0.05, -0.01, 0.03).rock(0.03, 0.026, 0.028, 33, 7, { cuts: 8 }).pop(),
  couro: () => new Geo().set(C.leather, L.LEATHER, 1).sheet(10, 10, (u, v) => {
    const x = u * 2 - 1, z = v * 2 - 1, r = 1 + 0.12 * Math.sin(Math.atan2(x, z) * 5);
    return [x * 0.13 * r, 0.012 * Math.sin(x * 4) + 0.01 * Math.cos(z * 5), z * 0.15 * r];
  }, { two: true, tint: (u, v) => 0.8 + 0.4 * u }),
  carne: (cooked) => {
    const g = new Geo().set(cooked ? srgb(0x7a4526) : srgb(0xb5423c), L.SKIN, cooked ? 1.1 : 0.7).ball(0.062, 0.026, 0.048, 14, 9, (d) => 1 + 0.16 * gnoise3(d[0] * 2, d[1] * 2, d[2] * 2), {});
    g.set(cooked ? srgb(0xb98a5a) : srgb(0xead3c0), L.SKIN, 0.8).push(0.0, 0.003, 0.0).ball(0.066, 0.017, 0.052, 14, 6, (d) => 1 + 0.12 * gnoise3(d[0] * 2, d[1] * 2, d[2] * 2), {}).pop();
    return g.set(C.bone, L.SMOOTH, 0.8).push(0.06, 0, 0, 0, 0, -1.4).cyl(0.009, 0.011, 0.06, 7, {}).pop();
  },
  carneA: () => ITEM_GEO.carne(true),
  banana: () => {
    const g = new Geo();
    for (let i = 0; i < 4; i++) g.push(0, 0.05, 0, 0, i * 0.55 - 0.8, 0).set(srgb(0xe0b92c), L.SMOOTH, 0.7).tube(curve(9, (t) => [0, -t * 0.13 + 0.02, 0.02 + Math.sin(t * 2.4) * 0.05]), (t) => 0.0185 * Math.pow(Math.sin(Math.PI * (t * 0.88 + 0.08)), 0.45), 6, { us: 0.5, vs: 2, cap0: true, cap1: true, tint: (t) => (t < 0.06 || t > 0.94 ? 0.25 : 1) }).pop();
    return g.set(srgb(0x6b5a2a), L.SMOOTH, 1).push(0, 0.05, 0.01).cyl(0.014, 0.01, 0.045, 7, {}).pop();
  },
  coco: () => new Geo().set(srgb(0x6b4a2c), L.PALM, 1).ball(0.075, 0.082, 0.075, 14, 10, (d) => 1 + 0.03 * gnoise3(d[0] * 9, d[1] * 2, d[2] * 9), { us: 3, vs: 1 }).set(C.char, L.SMOOTH, 1).push(0.018, 0.074, 0.012).ball(0.009, 0.005, 0.009, 6, 4).pop().push(-0.018, 0.074, 0.012).ball(0.009, 0.005, 0.009, 6, 4).pop().push(0, 0.074, -0.02).ball(0.009, 0.005, 0.009, 6, 4).pop(),
  acai: () => {
    const g = new Geo();
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, y = (i / 34) * 0.12 - 0.06, r = 0.026 * Math.sin((i / 34) * 2.6 + 0.4);
      g.set(srgb(i % 5 ? 0x2a1838 : 0x4a2a5a), L.PLASTIC, 0.7).push(Math.cos(a) * r, y, Math.sin(a) * r).ball(0.0105, 0.0105, 0.0105, 6, 4).pop();
    }
    return g.set(C.fibre, L.SMOOTH, 1).push(0, 0.03, 0).cyl(0.004, 0.003, 0.07, 5, {}).pop();
  },
  tamara: () => {
    const g = new Geo();
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, y = (i / 16) * 0.12 - 0.06;
      g.set(srgb(i % 3 ? 0x7a3f1c : 0x9a5a24), L.PLASTIC, 0.6).push(Math.cos(a) * 0.024, y, Math.sin(a) * 0.024, 0.3, a, 0).ball(0.0115, 0.02, 0.0115, 7, 5).pop();
    }
    return g.set(srgb(0xc9a24a), L.SMOOTH, 1).push(0, -0.05, 0).cyl(0.004, 0.003, 0.14, 5, {}).pop();
  },
  figo: () => new Geo().set(srgb(0x5a3560), L.SMOOTH, 0.8).ball(0.034, 0.042, 0.034, 12, 9, (d) => (d[1] > 0.3 ? 1 - (d[1] - 0.3) * 0.35 : 1), {}).set(C.green, L.SMOOTH, 1).push(0, 0.03, 0).cyl(0.005, 0.004, 0.02, 5, {}).pop(),
  cactoF: () => new Geo().set(srgb(0xc9385a), L.SMOOTH, 0.7).ball(0.036, 0.05, 0.036, 12, 9, (d) => 1 + 0.06 * Math.sin(Math.atan2(d[2], d[0]) * 8), {}),
  fruta: () => new Geo().set(srgb(0x59e0d8), L.PLASTIC, 0.3, 0, 0.9).ball(0.032, 0.036, 0.032, 12, 9, null, {}).set(C.green, L.SMOOTH, 1).push(0, 0.03, 0).cyl(0.004, 0.003, 0.025, 5, {}).pop(),
  cogumelo: (glow) => {
    const g = new Geo();
    for (const [x, z, s] of [[0, 0, 1], [0.035, 0.02, 0.7], [-0.028, 0.026, 0.55]]) g.push(x, -0.04, z, 0, 0, x * 3, s).set(glow ? srgb(0xbfe8d8) : srgb(0xe6d8bc), L.SMOOTH, 0.8).tube(curve(4, (t) => [0, t * 0.055, 0]), [0.012, 0.0085, 0.0085, 0.01], 8, {}).set(glow ? srgb(0x3fe0b0) : srgb(0xa3552e), L.SMOOTH, 0.6, 0, glow ? 0.9 : 0).push(0, 0.05, 0).lathe([[0.008, -0.004, 0.5], [0.040, -0.002, 0.6], [0.042, 0.006], [0.030, 0.026], [0.012, 0.035], [0.001, 0.037]], 14, {}).pop().pop();
    return g;
  },
  cogumeloV: () => ITEM_GEO.cogumelo(true),
  pena: () => new Geo().set(srgb(0xd8d4c8), L.HAIR, 1).sheet(4, 10, (u, v) => {
    const w = Math.sin(Math.PI * Math.pow(v, 0.6)) * 0.017, x = (u - 0.5) * 2 * w;
    return [x, Math.sin(v * 2) * 0.02 - Math.abs(x) * 0.3, v * 0.2 - 0.1];
  }, { two: true }),
  tecido: () => {
    const g = new Geo();
    for (let i = 0; i < 4; i++) g.push(0, i * 0.012 - 0.02, 0, 0, i * 0.04, 0).set([C.cloth[0] * (1 - i * 0.04), C.cloth[1], C.cloth[2]], L.CLOTH, 1).box(0.17 - i * 0.006, 0.012, 0.12 - i * 0.004, { bevel: 0.005, us: 5 }).pop();
    return g;
  },
  sucata: () => {
    const g = new Geo();
    g.set(srgb(0xb9bfc4), L.PAINT, 0.8, 0.6).sheet(5, 5, (u, v) => [(u - 0.5) * 0.17, Math.sin(u * 5) * 0.012 + v * u * 0.03, (v - 0.5) * 0.12], { two: true });
    g.push(0.02, 0.02, 0.01, 0.3, 0.8, 0.2).set(C.rust, L.RUST, 0.9, 0.7).box(0.12, 0.012, 0.03, { bevel: 0.002 }).pop();
    return g.push(-0.03, 0.025, 0.02, 1.2, 0, 0.4).set(C.iron, L.RUST, 0.6, 0.9).cyl(0.008, 0.008, 0.07, 8, {}).pop();
  },
  fio: () => {
    const g = new Geo();
    for (let i = 0; i < 4; i++) g.set(i % 2 ? C.red : C.copper, i % 2 ? L.PLASTIC : L.RUST, 0.5, i % 2 ? 0 : 0.9).tube(curve(16, (t) => [Math.cos(t * 6.283) * (0.05 + i * 0.003), (i - 1.5) * 0.009, Math.sin(t * 6.283) * (0.05 - i * 0.003)]), 0.0042, 5, { up: [0, 1, 0], us: 0.3, vs: 6 });
    return g;
  },
  bateria: () => new Geo().set(C.black, L.PLASTIC, 1).box(0.15, 0.10, 0.09, { bevel: 0.006 }).set(C.yellow, L.PAINT, 0.9).push(0, 0.0, 0.0455).box(0.12, 0.05, 0.002, { bevel: 0.0005 }).pop().set(C.iron, L.RUST, 0.4, 1).push(0.045, 0.05, 0).cyl(0.009, 0.008, 0.018, 9, {}).pop().push(-0.045, 0.05, 0).cyl(0.009, 0.008, 0.018, 9, {}).pop(),
  circuito: () => {
    const g = new Geo().set(srgb(0x1f6a45), L.PLASTIC, 0.8).box(0.15, 0.005, 0.10, { bevel: 0.001 });
    for (let i = 0; i < 8; i++) g.set(i % 3 ? C.black : C.iron, i % 3 ? L.PLASTIC : L.RUST, 0.6, i % 3 ? 0 : 0.8).push(-0.055 + (i % 4) * 0.036, 0.007, -0.022 + ((i / 4) | 0) * 0.046).box(0.022, 0.009, 0.018, { bevel: 0.001 }).pop();
    return g;
  },
  lente: () => new Geo().set(C.copper, L.RUST, 0.4, 1).push(0, 0, 0, 1.57).tube(curve(20, (t) => [Math.cos(t * 6.283) * 0.07, 0, Math.sin(t * 6.283) * 0.07]), 0.008, 6, { up: [0, 1, 0] }).set(srgb(0xbfe6e6), L.PLASTIC, 0.06, 0.1).push(0, -0.008, 0).lathe([[0.066, 0.006], [0.05, 0.014], [0.03, 0.019], [0.001, 0.021]], 16, {}).pop().lathe([[0.001, -0.012], [0.04, -0.009], [0.066, 0]], 16, {}).pop(),
  antena: () => {
    const g = new Geo().set(C.iron, L.RUST, 0.5, 0.95).push(0, -0.2, 0).cyl(0.007, 0.004, 0.42, 7, {}).pop();
    for (let i = 0; i < 4; i++) g.push(0, -0.04 + i * 0.075, 0, 0, 0, 1.57).push(0, -0.09 + i * 0.012, 0).cyl(0.003, 0.003, 0.18 - i * 0.024, 5, {}).pop().pop();
    return g;
  },
  bandagem: () => new Geo().set(srgb(0xe9e2d2), L.CLOTH, 1).push(0, 0, -0.03, 1.57).cyl(0.032, 0.032, 0.06, 14, { us: 2, vs: 9 }).pop().push(0.02, -0.03, 0).box(0.07, 0.003, 0.06, { bevel: 0.001, us: 8 }).pop().set(C.red, L.CLOTH, 1).push(0, 0.0325, 0).box(0.022, 0.002, 0.007, { bevel: 0.0005 }).pop().push(0, 0.0325, 0).box(0.007, 0.002, 0.022, { bevel: 0.0005 }).pop(),
  remedio: () => new Geo().set(srgb(0x8a4a1f), L.PLASTIC, 0.15).lathe([[0.001, -0.05], [0.026, -0.05], [0.028, -0.045], [0.028, 0.02], [0.012, 0.034], [0.012, 0.045]], 14, {}).set(srgb(0xe9e2d2), L.PAPER, 1).lathe([[0.0285, -0.035], [0.0285, 0.01]], 14, { us: 2, vs: 8 }).set(C.black, L.PLASTIC, 1).push(0, 0.042, 0).cyl(0.014, 0.014, 0.018, 10, {}).pop(),
  semente: (col = srgb(0xc9a46a)) => {
    const g = new Geo();
    g.set(srgb(0xb59c6a), L.CLOTH, 1).ball(0.042, 0.046, 0.038, 12, 9, (d) => (d[1] > 0.55 ? 1 - (d[1] - 0.55) * 0.9 : 1 + 0.05 * gnoise3(d[0] * 4, d[1] * 4, d[2] * 4)), { us: 3, vs: 2 });
    wrap(g, 0.033, 0.022, 2);
    for (let i = 0; i < 5; i++) g.set(col, L.SMOOTH, 0.8).push(0.05 + (i % 3) * 0.016, -0.038, (i - 2) * 0.017).ball(0.0085, 0.006, 0.011, 7, 5).pop();
    return g;
  },
  batata: (cooked) => {
    const g = new Geo();
    for (const [x, z, s] of [[0, 0, 1], [0.07, 0.02, 0.8]]) g.push(x - 0.02, 0, z, 0.2, s, 0, s).set(cooked ? srgb(0x7a5630) : srgb(0xb08a55), L.SMOOTH, 1).ball(0.036, 0.029, 0.047, 12, 9, (d) => 1 + 0.10 * gnoise3(d[0] * 2.4, d[1] * 2.4, d[2] * 2.4 + s), { us: 2 }).pop();
    return g;
  },
  batataA: () => ITEM_GEO.batata(true),
  cenoura: () => {
    const g = new Geo().set(C.orange, L.SMOOTH, 0.9).tube(curve(8, (t) => [Math.sin(t * 3) * 0.004, 0.04 - t * 0.17, 0]), (t) => 0.024 * Math.pow(1 - t, 0.6) + 0.002, 9, { us: 0.5, vs: 9, cap0: true });
    for (let i = 0; i < 6; i++) g.set(C.leaf, L.PALM, 0.9).tube([[0, 0.035, 0], [Math.cos(i) * 0.02, 0.09, Math.sin(i) * 0.02], [Math.cos(i) * 0.05, 0.13, Math.sin(i) * 0.05]], [0.003, 0.005, 0.002], 4, {});
    return g;
  },
  milho: (cooked) => {
    const g = new Geo().set(cooked ? srgb(0xc98a24) : srgb(0xe8c23a), L.SCALE, 0.7).tube(curve(9, (t) => [0, -0.09 + t * 0.18, 0]), (t) => 0.024 * Math.pow(Math.sin(Math.PI * (t * 0.72 + 0.24)), 0.6), 10, { us: 1.5, vs: 6, cap0: true, cap1: true });
    if (!cooked) for (let i = 0; i < 3; i++) g.push(0, -0.09, 0, 0, i * 2.1, 0).set(srgb(0x8fae4a), L.PALM, 0.9).sheet(4, 6, (u, v) => [(u - 0.5) * 0.05 * (1 - v * 0.8), v * 0.15, 0.024 + v * v * 0.045 - (u - 0.5) ** 2 * 0.03], { two: true }).pop();
    return g;
  },
  milhoA: () => ITEM_GEO.milho(true),
  feijao: () => {
    const g = new Geo();
    for (let i = 0; i < 4; i++) g.push((i - 1.5) * 0.022, 0, 0, 0, i * 0.2 - 0.3, 0).set(srgb(i % 2 ? 0x6f9a3a : 0x86ad45), L.SMOOTH, 0.8).tube(curve(9, (t) => [0, Math.sin(t * 3.1) * 0.012, (t - 0.5) * 0.16]), (t) => (0.0085 + 0.002 * Math.sin(t * 28)) * Math.pow(Math.sin(Math.PI * (t * 0.94 + 0.03)), 0.4), 6, { cap0: true, cap1: true }).pop();
    return g;
  },
  repolho: () => {
    const g = new Geo().set(srgb(0x8fbf5a), L.PALM, 0.8).ball(0.068, 0.062, 0.068, 14, 10, (d) => 1 + 0.05 * Math.sin(Math.atan2(d[2], d[0]) * 5 + d[1] * 6), {});
    for (let i = 0; i < 5; i++) g.push(0, -0.045, 0, 0, i * 1.256, 0).set(srgb(0x6fa548), L.PALM, 0.8).sheet(5, 5, (u, v) => [(u - 0.5) * 0.13 * Math.sin(1 + v * 1.6), v * 0.09, 0.035 + v * 0.045 + Math.cos((u - 0.5) * 3) * 0.02], { two: true }).pop();
    return g;
  },
  pimenta: () => {
    const g = new Geo();
    for (let i = 0; i < 3; i++) g.push((i - 1) * 0.026, 0, 0, 0.3 * i, i, 0.2).set(srgb(0xd0301c), L.PLASTIC, 0.35).tube(curve(7, (t) => [Math.sin(t * 2) * 0.012, 0.03 - t * 0.085, 0]), (t) => 0.0105 * Math.pow(1 - t, 0.5) + 0.0008, 7, { cap0: true }).set(C.green, L.SMOOTH, 1).push(0, 0.028, 0).cyl(0.004, 0.003, 0.018, 5, {}).pop().pop();
    return g;
  },
  racao: () => new Geo().set(srgb(0xb8bcc0), L.RUST, 0.6, 0.85).lathe([[0.001, -0.035], [0.041, -0.035], [0.043, -0.031], [0.040, -0.028], [0.040, 0.028], [0.043, 0.031], [0.041, 0.035], [0.038, 0.031], [0.001, 0.031]], 18, {}).set(C.red, L.PAPER, 1).lathe([[0.0407, -0.024], [0.0407, 0.024]], 18, { us: 2, vs: 10 }),
  agua: () => new Geo().set(srgb(0xaed6dc), L.PLASTIC, 0.08).lathe([[0.001, -0.10], [0.03, -0.10], [0.034, -0.092], [0.034, -0.02], [0.030, 0.0], [0.034, 0.02], [0.034, 0.05], [0.014, 0.085], [0.013, 0.10]], 16, { us: 1, vs: 4 }).set(C.blue, L.PLASTIC, 1).push(0, 0.095, 0).cyl(0.0155, 0.0155, 0.018, 10, {}).pop().set(srgb(0xe9f2f2), L.PAPER, 1).lathe([[0.0345, -0.08], [0.0345, -0.03]], 16, { us: 2, vs: 8 }),
  barra: () => new Geo().set(srgb(0xb5722c), L.PAINT, 0.5, 0.4).box(0.045, 0.02, 0.13, { bevel: 0.008, us: 5 }),
  pagina: () => new Geo().set(C.paper, L.PAPER, 1).sheet(6, 6, (u, v) => [(u - 0.5) * 0.15, Math.sin(u * 4) * 0.006 + Math.sin(v * 5) * 0.004, (v - 0.5) * 0.2], { two: true }),
  diario: () => new Geo().set(C.leather, L.LEATHER, 1).box(0.14, 0.012, 0.19, { bevel: 0.004, us: 5 }).set(C.paper, L.PAPER, 1).push(0.003, 0.014, 0).box(0.13, 0.018, 0.18, { bevel: 0.001, us: 6 }).pop().set(C.leather, L.LEATHER, 1).push(0, 0.029, 0, 0, 0.03, 0).box(0.14, 0.01, 0.19, { bevel: 0.004, us: 5 }).pop(),
  martelo: () => {
    const g = new Geo();
    handle(g, -0.14, 0.24, 0.0145, 0.016);
    g.set(C.stone, L.ROCK, 1).push(0, 0.215, 0).rock(0.032, 0.034, 0.058, 41, 10, { cuts: 6 }).pop();
    return wrap(g, 0.215, 0.036, 2);
  },
  obsidiana2: () => blade(new Geo(), 0.062, 0.014, 0.075, 8, C.stoneD),
  varaF: () => ITEM_GEO.vara(true),
  cuiaC: () => ITEM_GEO.cuia(true),
  cuia2: () => {
    const g = ITEM_GEO.cuia(false);
    g.set(srgb(0x9a5a24), L.PLASTIC, 0.25).push(0, 0.024, 0).lathe([[0, 0, 1], [0.0485, 0, 1]].reverse(), 14, {}).pop();
    for (const [x, z, c] of [[0.015, 0.01, C.orange], [-0.02, 0.012, srgb(0xd8b070)], [0.0, -0.022, C.green], [0.026, -0.014, srgb(0x7a4526)]]) g.set(c, L.SMOOTH, 0.8).push(x, 0.026, z).ball(0.011, 0.007, 0.01, 7, 5).pop();
    return g;
  },
  sementeM: () => ITEM_GEO.semente(srgb(0xe8c23a)),
  sementeF: () => ITEM_GEO.semente(srgb(0x5a2f22)),
  sementeP: () => ITEM_GEO.semente(srgb(0xe6b070)),
  sementeR: () => new Geo().set(srgb(0x7a5fd0), L.SMOOTH, 0.7, 0, 0.35).ball(0.035, 0.045, 0.035, 12, 9, (d) => (d[1] > 0.4 ? 1 - (d[1] - 0.4) * 0.8 : 1 + 0.05 * Math.sin(Math.atan2(d[2], d[0]) * 6)), {}).set(C.fibre, L.SMOOTH, 1).push(0, 0.03, 0).cyl(0.006, 0.002, 0.05, 5, {}).pop(),
  rosetaF: () => {
    const g = new Geo();
    for (let i = 0; i < 14; i++) {
      const t = i / 14, a = i * 2.4, r = 0.015 + t * 0.035;
      g.push(0, 0.02 - t * 0.022, 0, 0, a, 0).set([0.55 - t * 0.2, 0.18 + t * 0.12, 0.85], L.SMOOTH, 0.6, 0, 0.5 * (1 - t)).sheet(4, 5, (u, v) => [(u - 0.5) * 0.045 * Math.sin(0.5 + v * 2.2), 0.028 * (1 - t) * v + 0.01 * Math.sin(v * 3), v * (r + 0.02)], { two: true }).pop();
    }
    return g.set(C.green, L.SMOOTH, 1).push(0, -0.045, 0).cyl(0.005, 0.004, 0.06, 6, {}).pop();
  },
  cachecol: () => {
    const g = new Geo().set(srgb(0x8a5a38), L.FUR, 1);
    g.tube(curve(22, (t) => [Math.sin(t * 6.283) * 0.088, Math.cos(t * 6.283) * -0.012 + Math.sin(t * 12) * 0.006, Math.cos(t * 6.283) * 0.092]), (t, a) => 0.036 * (1 + 0.12 * Math.sin(t * 31 + a * 2)), 9, { up: [0, 1, 0], us: 2, vs: 8 });
    g.tube([[-0.03, -0.01, 0.10], [-0.045, -0.08, 0.135], [-0.05, -0.17, 0.135], [-0.045, -0.25, 0.125]], [0.034, 0.036, 0.038, 0.034], 8, { flat: 0.4, us: 2, vs: 8, cap1: true });
    return g;
  },
  chapeu: () => new Geo().set(srgb(0xcfae62), L.ROPE, 1).lathe([[0.001, 0.115], [0.055, 0.11], [0.085, 0.085], [0.098, 0.03], [0.104, 0.0], [0.15, -0.006], [0.20, -0.022], [0.212, -0.03], [0.20, -0.028], [0.15, -0.013], [0.10, -0.006], [0.092, 0.03], [0.08, 0.08], [0.001, 0.105]], 28, { us: 9, vs: 40 }).set(C.red, L.CLOTH, 1).lathe([[0.1055, 0.002], [0.1005, 0.03]], 28, { us: 5, vs: 20 }),
  mochilaG: () => {
    const g = new Geo();
    for (const s of [-1, 1]) g.set(C.leather, L.LEATHER, 1).push(s * 0.09, 0, 0).box(0.12, 0.17, 0.09, { bevel: 0.02, us: 5 }).pop().push(s * 0.09, 0.055, 0.012).box(0.125, 0.07, 0.085, { bevel: 0.015, us: 5 }).pop().set(C.copper, L.RUST, 0.5, 0.9).push(s * 0.09, 0.02, 0.058).box(0.02, 0.016, 0.006, { bevel: 0.002 }).pop();
    return g;
  },
  sinalizador: () => new Geo().set(C.red, L.PLASTIC, 0.9).push(0, -0.10, 0).cyl(0.016, 0.016, 0.19, 10, {}).pop().set(C.black, L.PLASTIC, 1).push(0, 0.088, 0).cyl(0.0175, 0.0175, 0.028, 10, {}).pop(),
};
function oreGeo(base, vein, metal, seed) {
  const g = new Geo().set(base, L.ROCK, 1).rock(0.058, 0.046, 0.052, seed, 11, { cuts: 6 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 1 - (i + 0.5) / 4.5, r = Math.sqrt(1 - y * y);
    g.set(vein, L.CRYSTAL, 0.9, metal).push(Math.cos(a) * r * 0.044, y * 0.034, Math.sin(a) * r * 0.040, a, i, 0).rock(0.016, 0.012, 0.014, seed + i, 6, { cuts: 6 }).pop();
  }
  return g;
}
for (const k in FISH_LOOK) ITEM_GEO[k] = () => fishGeo(FISH_LOOK[k]);
ITEM_GEO.peixeA = () => fishGeo({ l: 0.32, h: 0.11, w: 0.06, top: srgb(0x5a3318), side: srgb(0x96602c), belly: srgb(0xb98a4a), bars: 24, bar: srgb(0x2b180c) });

const cache = {};
export function itemGeo(id) {
  if (!cache[id]) {
    const f = ITEM_GEO[id];
    if (!f) throw new Error('Modelo de item ausente: ' + id);
    cache[id] = f().build();
  }
  return cache[id];
}
export { fishGeo, C as COL, curve, wrap, handle, xf };
