// Ruído determinístico compartilhado entre o baker offline (Node) e o jogo.

export function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function rand2(ix, iy, seed = 0) {
  return hash2(ix, iy, seed) / 4294967296;
}

export function hash3(ix, iy, iz, seed = 0) {
  return hash2(ix, hash2(iy, iz, seed) | 0, seed + 77);
}

export class Rng {
  constructor(seed = 1) {
    this.s = (seed | 0) || 1;
  }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) {
    return a + (b - a) * this.next();
  }
  int(a, b) {
    return Math.floor(this.range(a, b + 1));
  }
  pick(arr) {
    return arr[Math.min(arr.length - 1, Math.floor(this.next() * arr.length))];
  }
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
  gauss() {
    return (this.next() + this.next() + this.next() + this.next() - 2) * 1.0;
  }
}

const GRAD = new Float32Array(512);
for (let i = 0; i < 256; i++) {
  const a = (i / 256) * Math.PI * 2;
  GRAD[i * 2] = Math.cos(a);
  GRAD[i * 2 + 1] = Math.sin(a);
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export function gnoise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fade(fx), v = fade(fy);
  const g = (cx, cy, dx, dy) => {
    const h = (hash2(cx, cy, seed) & 255) * 2;
    return GRAD[h] * dx + GRAD[h + 1] * dy;
  };
  const a = g(ix, iy, fx, fy), b = g(ix + 1, iy, fx - 1, fy);
  const c = g(ix, iy + 1, fx, fy - 1), d = g(ix + 1, iy + 1, fx - 1, fy - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}

export function vnoise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = rand2(ix, iy, seed), b = rand2(ix + 1, iy, seed);
  const c = rand2(ix, iy + 1, seed), d = rand2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2(x, y, oct = 4, seed = 0, lac = 2.03, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += gnoise2(x, y, seed + i * 17) * a;
    n += a;
    x = x * lac + 13.7;
    y = y * lac - 7.3;
    a *= gain;
  }
  return s / n;
}

export function ridged2(x, y, oct = 4, seed = 0, lac = 2.07, gain = 0.5) {
  let s = 0, a = 1, n = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let v = 1 - Math.abs(gnoise2(x, y, seed + i * 31));
    v *= v;
    s += v * a * w;
    n += a;
    w = Math.min(1, Math.max(0, v * 1.6));
    x = x * lac + 5.2;
    y = y * lac + 9.1;
    a *= gain;
  }
  return s / n;
}

export function worley2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const h = hash2(ix + i, iy + j, seed);
      const px = ix + i + (h & 0xffff) / 65536, py = iy + j + (h >>> 16) / 65536;
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = h;
      } else if (d < f2) f2 = d;
    }
  }
  return [Math.sqrt(f1), Math.sqrt(f2), id];
}

const G3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 1, 1, 0, -1, 1, 0, 0, -1, 1, 0, -1, -1];

export function gnoise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fade(fx), v = fade(fy), w = fade(fz);
  let r = 0;
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const h = (hash3(ix + i, iy + j, iz + k, seed) & 15) * 3;
        const g = G3[h] * (fx - i) + G3[h + 1] * (fy - j) + G3[h + 2] * (fz - k);
        r += g * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w);
      }
    }
  }
  return r;
}

export function fbm3(x, y, z, oct = 4, seed = 0) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += gnoise3(x, y, z, seed + i * 13) * a;
    n += a;
    x = x * 2.03 + 3.1;
    y = y * 2.03 + 1.7;
    z = z * 2.03 - 4.3;
    a *= 0.5;
  }
  return s / n;
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};
export const smax = (a, b, k) => -smin(-a, -b, k);
