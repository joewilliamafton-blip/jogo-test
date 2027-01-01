// Utilitários de rasterização usados pelo baker do mundo.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

export function chaikin(pts, it = 2, closed = true) {
  for (let k = 0; k < it; k++) {
    const out = [];
    const n = pts.length;
    if (!closed) out.push(pts[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(pts[n - 1]);
    pts = out;
  }
  return pts;
}

export function catmull(pts, step) {
  const out = [];
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

// Preenche polígono (coordenadas do mundo) numa máscara N×N.
export function fillPoly(mask, N, half, cell, pts, val = 1) {
  const n = pts.length;
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  const j0 = Math.max(0, Math.floor((y0 + half) / cell - 0.5)), j1 = Math.min(N - 1, Math.ceil((y1 + half) / cell - 0.5));
  for (let j = j0; j <= j1; j++) {
    const z = -half + (j + 0.5) * cell;
    const xs = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if (a[1] <= z !== b[1] <= z) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] + half) / cell - 0.5)), i1 = Math.min(N - 1, Math.floor((xs[k + 1] + half) / cell - 0.5));
      for (let i = i0; i <= i1; i++) mask[j * N + i] = val;
    }
  }
}

function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

function edt(mask, N, target) {
  const g = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) g[i] = (mask[i] ? 1 : 0) === target ? 0 : 1e12;
  const f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) f[y] = g[y * N + x];
    edt1d(f, N, d, v, z);
    for (let y = 0; y < N; y++) g[y * N + x] = d[y];
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) f[x] = g[y * N + x];
    edt1d(f, N, d, v, z);
    for (let x = 0; x < N; x++) g[y * N + x] = d[x];
  }
  return g;
}

// Distância com sinal em metros: positivo dentro da máscara.
export function sdf(mask, N, cell) {
  const a = edt(mask, N, 0), b = edt(mask, N, 1);
  const out = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) out[i] = mask[i] ? (Math.sqrt(a[i]) - 0.5) * cell : -(Math.sqrt(b[i]) - 0.5) * cell;
  return out;
}

export function sampleGrid(g, N, half, cell, x, z) {
  let u = (x + half) / cell - 0.5, v = (z + half) / cell - 0.5;
  u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u;
  v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v;
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * N + i;
  return (g[k] * (1 - fx) + g[k + 1] * fx) * (1 - fz) + (g[k + N] * (1 - fx) + g[k + N + 1] * fx) * fz;
}

export function blur(g, N, r, it = 1) {
  const t = new Float32Array(N * N);
  for (let k = 0; k < it; k++) {
    for (let pass = 0; pass < 2; pass++) {
      const src = pass ? t : g, dst = pass ? g : t;
      const sx = pass ? N : 1, sy = pass ? 1 : N;
      for (let y = 0; y < N; y++) {
        let s = 0;
        const o = y * sy;
        for (let i = -r; i <= r; i++) s += src[o + Math.max(0, Math.min(N - 1, i)) * sx];
        for (let x = 0; x < N; x++) {
          dst[o + x * sx] = s / (2 * r + 1);
          s += src[o + Math.min(N - 1, x + r + 1) * sx] - src[o + Math.max(0, x - r) * sx];
        }
      }
    }
  }
  return g;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function writePNG(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 'latin1');
    data.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
