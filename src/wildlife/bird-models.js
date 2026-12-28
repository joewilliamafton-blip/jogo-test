// Aves, borboletas e siris: corpo em seções, asas em duas articulações que batem ou dobram no próprio shader.
import { DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage } from 'three';
import { Geo, srgb } from '../utils/geo.js';
import { makeMat, propTex, propSurface } from '../render/materials.js';
import { LAYER as L } from '../render/textures.js';
import { uvRect } from '../world/foliage-atlas.js';
import { vegU } from '../world/veg-material.js';
import { clamp, lerp, smoothstep, TAU } from '../utils/math.js';

export const N = 16; // floats por instância
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// Malha com atributos de animação: aW (cabeça, lado da asa, distância na asa, perna) e aF (pivô ou posição dobrada + cotovelo)
class Bird extends Geo {
  constructor() {
    super();
    this.w = [];
    this.f = [];
  }
  tag(from, fn) {
    for (let k = from; k < this.count; k++) {
      const [w, f] = fn(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2], k);
      for (let i = 0; i < 4; i++) {
        this.w[k * 4 + i] = w[i];
        this.f[k * 4 + i] = f[i];
      }
    }
    return this;
  }
  // Corpo: seções elípticas [z, y, rx, ry, cor de cima, cor de baixo]
  loft(S, seg = 10) {
    const b = this.count, w = seg + 1;
    for (let i = 0; i < S.length; i++) {
      const [z, y, rx, ry, c0, c1] = S[i], p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], sl = (q[3] - p[3]) / (q[0] - p[0] || 1);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU, c = Math.cos(a), s = Math.sin(a), nx = c / rx, ny = s / ry, l = Math.hypot(nx, ny);
        this.col = mix(c1, c0, smoothstep(-0.35, 0.45, s));
        const l2 = Math.hypot(1, sl);
        this.v(c * rx, y + s * ry, z, nx / l / l2, ny / l / l2, -sl / l2, (j / seg) * 2, z * 9, 0.72 + 0.28 * smoothstep(-0.9, 0.3, s));
      }
    }
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < seg; j++) {
      const k = b + i * w + j;
      this.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
    }
    this.S = S;
    return this;
  }
  at(z) {
    const S = this.S;
    if (z <= S[0][0]) return S[0];
    for (let i = 1; i < S.length; i++) if (z <= S[i][0]) return S[i].slice(0, 4).map((v, k) => lerp(S[i - 1][k], v, (z - S[i - 1][0]) / (S[i][0] - S[i - 1][0])));
    return S[S.length - 1];
  }
  // Asas de penas: abertas na malha, dobradas em aF
  wings(o) {
    const { tile, span, chord, x0, y, z, sweep = 0.25, el = 0.42, back, high = 1.15, low = -0.25, off = 0.008, camber = 0.10 } = o;
    this.set([1, 1, 1], -1, 0.5, 0, 0.6);
    for (const s of [1, -1]) {
      const from = this.count, nu = 7, nv = 3, U = [];
      this.sheet(nu, nv, (u, v) => {
        U.push([u, v]);
        const lead = z - sweep * chord * 1.6 * Math.max(0, u - 0.4) ** 1.4;
        return [s * (x0 + u * span), y + camber * chord * Math.sin(v * Math.PI) * (1 - u * 0.6), lead - (1 - v) * chord * (1 - 0.18 * u)];
      }, { rect: uvRect(tile) });
      this.tag(from, (px, py, pz, k) => {
        const [u, v] = U[k - from], zz = z - u * back - (1 - v) * chord * 0.22, B = this.at(Math.max(zz, this.S[0][0])), th = lerp(high, low, v) * (1 - 0.35 * u), r = 1 - 0.55 * smoothstep(0.5, 1, u);
        return [[0, s, u * span, 0], [s * (Math.max(B[2], x0 * 0.55) * Math.cos(th) * r + off), B[1] + Math.max(B[3], x0 * 0.5) * Math.sin(th) * r + u * 0.004, zz, el * span]];
      });
    }
    return this;
  }
  fan(tile, w, l, y, z, drop = 0.06) {
    this.set([1, 1, 1], -1, 0.5, 0, 0.5);
    const from = this.count;
    this.sheet(3, 2, (u, v) => [(0.5 - u) * w * (0.75 + 0.25 * (1 - v)), y - (1 - v) * drop - Math.abs(u - 0.5) * 0.012, z - (1 - v) * l], { rect: uvRect(tile) });
    return this.tag(from, () => [[0, 0, 0, 0], [0, 0, 0, 0]]);
  }
  body(fn) {
    return this.tag(this.w.length / 4, fn || (() => [[0, 0, 0, 0], [0, 0, 0, 0]]));
  }
  legs(col, r, hip, len, foot, web) {
    this.set(col, L.SMOOTH, 0.7);
    for (const s of [1, -1]) {
      const from = this.count, x = s * hip[0], ay = hip[1] - len;
      this.tube([[x, hip[1] + r * 2, hip[2]], [x * 1.05, hip[1] - len * 0.45, hip[2] - len * 0.12], [x * 1.08, ay, hip[2] + len * 0.04]], [r * 1.5, r, r], 5);
      for (const a of [-0.5, 0, 0.5]) this.tube([[x * 1.08, ay + r, hip[2] + len * 0.04], [x * 1.08 + Math.sin(a) * foot, ay + r * 0.4, hip[2] + len * 0.04 + Math.cos(a) * foot]], [r * 0.9, r * 0.35], 4);
      if (web) this.sheet(1, 1, (u, v) => [x * 1.08 + Math.sin((u - 0.5) * 1.1) * foot * v * 0.92, ay + r * 0.5, hip[2] + len * 0.04 + Math.cos((u - 0.5) * 1.1) * foot * v * 0.92], { two: true });
      this.tag(from, () => [[0, 0, 0, 1], [x, hip[1], hip[2], 0]]);
    }
    return this;
  }
  eyes(x, y, z, r, piv, col = [0.01, 0.01, 0.012]) {
    const from = this.count;
    this.set(col, L.SMOOTH, 0.12);
    for (const s of [1, -1]) this.push(s * x, y, z).ball(r * 0.6, r, r, 6, 5).pop();
    return this.tag(from, () => [[1, 0, 0, 0], [...piv, 0]]);
  }
  beak(p, r, col, piv, tip) {
    const from = this.count;
    this.set(col, L.SMOOTH, 0.45);
    this.tube(p, r, 6, { cap1: true });
    if (tip) for (let k = from; k < this.count; k++) if (this.p[k * 3 + 2] > tip.z) for (let i = 0; i < 3; i++) this.c[k * 4 + i] = tip.c[i];
    return this.tag(from, () => [[1, 0, 0, 0], [...piv, 0]]);
  }
  head(piv, z0, z1) {
    return (x, y, z) => [[smoothstep(z0, z1, z), 0, 0, 0], [...piv, 0]];
  }
}

const WHITE = srgb(0xf1f1ec), GREY = srgb(0xb9bfc4), RED = srgb(0xb81a12), BROWN = srgb(0x6a4c30), TAN = srgb(0xa98a62), BLACK = srgb(0x1a1a1c), CREAM = srgb(0xe9ddc6);
const MODELS = {
  gaivota: () => {
    const g = new Bird(), P = [0, 0.012, 0.095];
    g.set(WHITE, L.FUR, 0.8);
    g.loft([[-0.235, 0.016, 0.008, 0.006, WHITE, WHITE], [-0.17, 0.008, 0.030, 0.024, GREY, WHITE], [-0.10, -0.002, 0.052, 0.047, GREY, WHITE], [-0.02, -0.010, 0.067, 0.064, GREY, WHITE], [0.05, -0.008, 0.066, 0.066, GREY, WHITE], [0.105, 0.010, 0.050, 0.053, WHITE, WHITE], [0.145, 0.034, 0.036, 0.040, WHITE, WHITE], [0.180, 0.052, 0.034, 0.036, WHITE, WHITE], [0.212, 0.054, 0.028, 0.029, WHITE, WHITE], [0.236, 0.048, 0.013, 0.014, WHITE, WHITE]]);
    g.body(g.head(P, 0.07, 0.15));
    g.beak([[0, 0.049, 0.228], [0, 0.047, 0.262], [0, 0.034, 0.291]], [0.0115, 0.0085, 0.003], srgb(0xe9a723), P, { z: 0.272, c: srgb(0xc8371f) });
    g.eyes(0.0285, 0.060, 0.196, 0.0062, P);
    g.wings({ tile: 'wing0', span: 0.60, chord: 0.235, x0: 0.05, y: 0.036, z: 0.085, back: 0.30, sweep: 0.5 });
    g.fan('tail0', 0.15, 0.13, 0.014, -0.15, 0.01);
    g.legs(srgb(0xd9a06a), 0.0042, [0.026, -0.060, -0.005], 0.085, 0.034, true);
    return { g, stand: 0.143 };
  },
  arara: () => {
    const g = new Bird(), P = [0, 0.02, 0.10], SKIN = srgb(0xe8dccb);
    g.set(RED, L.FUR, 0.8);
    g.loft([[-0.24, -0.02, 0.012, 0.010, RED, RED], [-0.17, -0.012, 0.034, 0.030, RED, RED], [-0.09, -0.006, 0.054, 0.052, RED, RED], [0, 0, 0.066, 0.066, RED, RED], [0.075, 0.012, 0.060, 0.063, RED, RED], [0.125, 0.034, 0.047, 0.051, RED, RED], [0.165, 0.052, 0.043, 0.049, RED, RED], [0.200, 0.056, 0.038, 0.043, RED, SKIN], [0.226, 0.054, 0.020, 0.026, RED, SKIN]]);
    g.body(g.head(P, 0.07, 0.15));
    g.beak([[0, 0.066, 0.205], [0, 0.066, 0.245], [0, 0.042, 0.268], [0, 0.012, 0.262]], [0.025, 0.021, 0.013, 0.003], CREAM, P, { z: 0.262, c: srgb(0x2a2422) });
    g.beak([[0, 0.032, 0.205], [0, 0.020, 0.236]], [0.016, 0.007], srgb(0x231e1c), P);
    g.eyes(0.037, 0.066, 0.186, 0.007, P, srgb(0xd9cf8a));
    g.wings({ tile: 'wing1', span: 0.50, chord: 0.24, x0: 0.05, y: 0.034, z: 0.085, back: 0.27, sweep: 0.35 });
    g.fan('tail1', 0.13, 0.50, -0.012, -0.16, 0.05);
    g.legs(srgb(0x4a4744), 0.006, [0.026, -0.055, 0.0], 0.045, 0.030, false);
    return { g, stand: 0.10 };
  },
  inhambu: () => {
    const g = new Bird(), P = [0, 0.02, 0.07];
    g.set(BROWN, L.FUR, 0.95);
    g.loft([[-0.165, 0.0, 0.010, 0.010, BROWN, TAN], [-0.125, -0.002, 0.045, 0.046, BROWN, TAN], [-0.06, -0.008, 0.070, 0.074, BROWN, TAN], [0.01, -0.008, 0.074, 0.076, BROWN, TAN], [0.065, 0.010, 0.056, 0.060, BROWN, TAN], [0.095, 0.050, 0.030, 0.034, BROWN, GREY], [0.112, 0.090, 0.022, 0.026, BROWN, GREY], [0.130, 0.110, 0.022, 0.023, BROWN, GREY], [0.152, 0.110, 0.012, 0.013, BROWN, GREY]]);
    g.body(g.head(P, 0.06, 0.11));
    g.beak([[0, 0.110, 0.146], [0, 0.104, 0.178]], [0.007, 0.002], srgb(0x8a3c2c), P);
    g.eyes(0.0205, 0.115, 0.132, 0.005, P);
    g.wings({ tile: 'wing0', span: 0.24, chord: 0.17, x0: 0.05, y: 0.034, z: 0.05, back: 0.17, sweep: 0.1 });
    g.fan('tail0', 0.09, 0.05, 0.004, -0.14, 0.02);
    g.legs(srgb(0xb0604a), 0.0052, [0.027, -0.070, 0.0], 0.085, 0.034, false);
    return { g, stand: 0.152 };
  },
  urubu: () => {
    const g = new Bird(), P = [0, 0.02, 0.17], H = srgb(0xd97a2a);
    g.set(CREAM, L.FUR, 0.9);
    g.loft([[-0.36, 0.01, 0.014, 0.012, BLACK, BLACK], [-0.26, 0.004, 0.055, 0.050, BLACK, WHITE], [-0.14, -0.006, 0.098, 0.092, CREAM, WHITE], [0, -0.01, 0.118, 0.115, CREAM, WHITE], [0.11, 0.004, 0.102, 0.102, CREAM, WHITE], [0.185, 0.028, 0.070, 0.074, srgb(0x55565c), srgb(0x55565c)], [0.225, 0.040, 0.034, 0.038, H, srgb(0xd8a02e)], [0.275, 0.040, 0.034, 0.038, srgb(0x9c2f2a), H], [0.315, 0.036, 0.020, 0.022, srgb(0x3a2a30), H]]);
    g.body(g.head(P, 0.17, 0.24));
    g.beak([[0, 0.040, 0.305], [0, 0.036, 0.345], [0, 0.016, 0.362]], [0.016, 0.012, 0.003], srgb(0xd2501f), P);
    g.eyes(0.032, 0.050, 0.275, 0.007, P, srgb(0xe8e6dc));
    g.wings({ tile: 'wing0', span: 0.92, chord: 0.44, x0: 0.09, y: 0.06, z: 0.15, back: 0.42, sweep: 0.16 });
    g.fan('tail0', 0.28, 0.20, 0.01, -0.24, 0.0);
    g.legs(srgb(0x9a948c), 0.008, [0.05, -0.10, -0.02], 0.12, 0.055, false);
    return { g, stand: 0.21 };
  },
  borboleta: () => {
    const g = new Bird();
    g.set(BLACK, L.FUR, 0.9);
    g.loft([[-0.020, 0, 0.0012, 0.0012, BLACK, BLACK], [-0.008, 0, 0.0026, 0.0026, BLACK, BLACK], [0.004, 0, 0.0034, 0.0034, BLACK, BLACK], [0.014, 0.001, 0.0024, 0.0024, BLACK, BLACK], [0.019, 0.001, 0.0008, 0.0008, BLACK, BLACK]], 5);
    g.body();
    g.set([1, 1, 1], -1, 0.5, 0, 0.8);
    for (const s of [1, -1]) {
      const from = g.count;
      g.sheet(2, 1, (u, v) => [s * (0.002 + u * 0.050), 0.002, 0.030 - (1 - v) * 0.062], { rect: uvRect('fly0') });
      g.tag(from, (x, y, z) => [[0, s, Math.abs(x) - 0.002, 0], [s * 0.003, Math.abs(x), z, 1]]);
    }
    return { g, stand: 0.01 };
  },
  // Asa de couro esticada entre os dedos; em repouso vira um manto em volta do corpo
  morcego: () => {
    const g = new Bird(), F = srgb(0x5a3a26), D = srgb(0x35221a), M = srgb(0x33241f), P = [0, 0, 0], X0 = 0.026, SP = 0.325, EL = 0.125;
    g.set(F, L.FUR, 0.9);
    g.loft([[-0.078, 0, 0.007, 0.007, F, D], [-0.058, 0, 0.023, 0.021, F, D], [-0.012, 0, 0.034, 0.031, F, D], [0.034, 0.004, 0.031, 0.030, F, D], [0.054, 0.009, 0.021, 0.021, F, F], [0.072, 0.014, 0.022, 0.022, F, F], [0.090, 0.012, 0.013, 0.012, F, D], [0.103, 0.008, 0.004, 0.004, D, D]], 9);
    for (const s of [1, -1]) g.set(D, L.SMOOTH, 0.75).tube([[s * 0.011, 0.028, 0.070], [s * 0.017, 0.046, 0.066], [s * 0.019, 0.060, 0.062]], [0.0085, 0.0075, 0.001], 6);
    g.body();
    g.eyes(0.0125, 0.022, 0.087, 0.0036, P);
    const lead = (u) => 0.030 + 0.052 * Math.sin(Math.min(1, u / 0.38) * 1.5708) - 0.108 * Math.max(0, (u - 0.38) / 0.62) ** 1.5, FG = [0, 0.36, 0.66, 1];
    const trail = (u) => {
      let i = 0;
      while (i < 2 && u > FG[i + 1]) i++;
      const t = (u - FG[i]) / (FG[i + 1] - FG[i]), e = [-0.066, -0.088, -0.092, -0.030];
      return lerp(e[i], e[i + 1], t) + 0.030 * Math.sin(Math.PI * t);
    };
    const pt = (s, u, v) => [s * (X0 + u * SP), 0.004 + 0.016 * Math.sin(Math.PI * v) * (0.4 + u), lerp(trail(u), lead(u), v)];
    const tag = (s) => (x, y, z) => {
      const d = Math.abs(x) - X0, a = 0.55 - 1.9 * clamp(d / SP), r = 0.037 + 0.004 * Math.cos(d * 60);
      return [[0, s, d, 0], [s * Math.cos(a) * r, Math.sin(a) * r + 0.002, z * 0.78 - 0.012, EL]];
    };
    for (const s of [1, -1]) {
      let from = g.count;
      g.set(M, L.LEATHER, 0.8, 0, 0).sheet(12, 4, (u, v) => pt(s, u, v), { tint: () => 1 });
      g.tag(from, tag(s));
      from = g.count;
      g.set(D, L.SMOOTH, 0.7).tube([0, 0.15, 0.38, 0.7, 1].map((u) => pt(s, u, 1)), [0.0048, 0.0040, 0.0032, 0.0018, 0.0006], 5);
      for (const u of [0.36, 0.66]) g.tube([pt(s, 0.38, 0.98), pt(s, lerp(0.38, u, 0.6), 0.5), pt(s, u, 0.02)], [0.0024, 0.0017, 0.0006], 4);
      g.tag(from, tag(s));
    }
    return { g, stand: 0.05 };
  },
  siri: () => {
    const g = new Bird(), A = srgb(0xd8c39a), B = srgb(0xe9dcc0), C = srgb(0xb0794a);
    g.set(A, L.SCALE, 0.7);
    g.push(0, 0.030, 0).ball(0.040, 0.017, 0.031, 12, 8, (d) => 1 + 0.10 * Math.max(0, d[2]) * (1 - Math.abs(d[1])), { tint: (p) => (p[1] > 0 ? 1 - 0.18 * Math.max(0, Math.sin(p[0] * 190) * Math.cos(p[2] * 150)) : 1.15) }).pop();
    // Olhos em hastes
    for (const s of [1, -1]) {
      g.set(B, L.SMOOTH, 0.6).tube([[s * 0.013, 0.041, 0.022], [s * 0.015, 0.060, 0.026]], [0.0026, 0.0022], 5);
      g.set([0.01, 0.01, 0.01], L.SMOOTH, 0.1).push(s * 0.0152, 0.064, 0.0265).ball(0.0042, 0.0062, 0.0042, 6, 5).pop();
    }
    g.body();
    for (const s of [1, -1]) {
      // Pinças de tamanhos diferentes
      const k = s > 0 ? 1.25 : 0.85, from = g.count;
      g.set(A, L.SMOOTH, 0.6).tube([[s * 0.030, 0.028, 0.018], [s * 0.050, 0.030, 0.034], [s * 0.040, 0.026, 0.052]], [0.006, 0.0058 * k, 0.006 * k], 6);
      g.set(B, L.SMOOTH, 0.5).push(s * 0.030, 0.026, 0.060, 0, s * -0.7, 0).ball(0.0085 * k, 0.0105 * k, 0.019 * k, 7, 6).pop();
      g.set(C, L.SMOOTH, 0.5).tube([[s * 0.022, 0.032, 0.070], [s * 0.012, 0.030, 0.080]], [0.004 * k, 0.001], 5).tube([[s * 0.023, 0.022, 0.071], [s * 0.012, 0.024, 0.081]], [0.0036 * k, 0.001], 5);
      g.tag(from, () => [[0, 0, 0, 0], [0, 0, 0, 0]]);
      for (let i = 0; i < 4; i++) {
        const f2 = g.count, a = 0.75 - i * 0.55, c = Math.cos(a), z = Math.sin(a), len = [0.9, 1, 1, 0.85][i];
        g.set(A, L.SMOOTH, 0.65).tube([[s * 0.030, 0.026, z * 0.022], [s * (0.030 + 0.036 * c * len), 0.050, z * 0.050], [s * (0.030 + 0.062 * c * len), 0.022, z * 0.076], [s * (0.030 + 0.070 * c * len), 0, z * 0.086]], [0.0052, 0.0046, 0.0034, 0.0012], 5);
        const ph = ((i * 0.5 + (s > 0 ? 0 : 0.5)) % 1) * 0.98 + 2;
        g.tag(f2, (x) => [[0, 0, clamp((Math.abs(x) - 0.030) / 0.060), ph], [0, 0, 0, 0]]);
      }
    }
    return { g, stand: 0 };
  },
};

let mat = null;
export function birdMat() {
  return (mat ??= makeMat({
    name: 'aves',
    side: DoubleSide,
    varyings: 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\n',
    vpars: 'attribute vec4 color, aMat, aW, aF, aB0, aB1, aB2, aB3;\n',
    vert: /* glsl */ `
      vUv = uv; vCol = color; vMat = aMat;
      vec3 p = pos, n = nor; float fold = aB1.w;
      if (abs(aW.y) > 0.5) {
        // Asa em duas partes: a mão atrasa em relação ao braço
        float sd = aW.y, sp = aW.z, L1 = aF.w, x0 = abs(p.x) - sp;
        float a1 = aB2.w + aB2.x * sin(aB2.y), a2 = aB2.w * 0.4 + aB2.x * 1.3 * sin(aB2.y - 0.8);
        if (L1 > 0.99) a2 = a1;
        float q1 = min(sp, L1), q2 = max(sp - L1, 0.0);
        vec3 f = vec3(sd * (x0 + cos(a1) * q1 + cos(a2) * q2), p.y + sin(a1) * q1 + sin(a2) * q2, p.z - q2 * 0.5 * aB2.x * max(0.0, cos(aB2.y)));
        float a = mix(a1, a2, smoothstep(L1 * 0.7, L1 * 1.3, sp));
        p = mix(f, aF.xyz, fold); n = normalize(mix(vec3(-sin(a) * sd, cos(a), 0.12), vec3(sd * 0.85, 0.40, 0.0), fold));
        vCol.rgb *= aB3.rgb; vUv.x += aB3.w * 0.125;
      } else if (aW.x > 0.0) {
        float a = aB2.z * aW.x, c = cos(a), s = sin(a); vec3 d = p - aF.xyz;
        p = aF.xyz + vec3(d.x, c * d.y - s * d.z, s * d.y + c * d.z); n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
      } else if (aW.w > 1.5) {
        float f = aB2.y + aW.w * 6.2832; p.y += max(0.0, sin(f)) * aB2.x * aW.z; p.x += cos(f) * aB2.x * aW.z * 0.9;
      } else if (aW.w > 0.5) {
        float a = (1.0 - fold) * 1.35, c = cos(a), s = sin(a); vec3 d = p - aF.xyz;
        p = aF.xyz + vec3(d.x, c * d.y - s * d.z, s * d.y + c * d.z); n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
      }
      p *= aB0.w;
      float c = cos(aB1.z), s = sin(aB1.z);
      p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
      c = cos(aB1.y); s = sin(aB1.y);
      p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
      c = cos(aB1.x); s = sin(aB1.x);
      p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z); n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z);
      wp = aB0.xyz + p; wn = n;`,
    fpars: 'uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\nuniform sampler2D uFA;\n',
    frag: `
      if (vMat.x < -0.5) {
        vec4 lt = texture(uFA, vUv); if (lt.a < 0.4) discard;
        s.alb = lt.rgb * lt.rgb * vCol.rgb * 1.05; s.ao = vCol.a; s.rough = 0.6; s.spec = 0.4;
        s.sss = vMat.w * 0.8; s.sssCol = s.alb * 1.1; s.wrap = 0.3; s.rim = 0.15;
      } else { ${propSurface} }`,
    dpars: 'uniform sampler2D uFA;\n',
    dfrag: 'if (vMat.x < -0.5 && texture2D(uFA, vUv).a < 0.4) discard;',
    uniforms: { ...propTex, uFA: vegU.uFA },
  }));
}
export function birdGeo(k, max) {
  const { g, stand } = MODELS[k](), b = g.build({ noBounds: true }), o = new InstancedBufferGeometry();
  for (const a in b.attributes) o.setAttribute(a, b.attributes[a]);
  o.setIndex(b.index);
  o.setAttribute('aW', new BufferAttribute(new Float32Array(g.w), 4));
  o.setAttribute('aF', new BufferAttribute(new Float32Array(g.f), 4));
  const data = new Float32Array(max * N), ib = new InstancedInterleavedBuffer(data, N, 1);
  ib.setUsage(DynamicDrawUsage);
  for (let i = 0; i < 4; i++) o.setAttribute('aB' + i, new InterleavedBufferAttribute(ib, 4, i * 4));
  o.instanceCount = 0;
  return { geo: o, data, ib, stand };
}
