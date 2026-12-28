// Gera o mundo a partir da geografia traçada sobre a imagem de referência.
// Saída: assets/world.pack (alturas, materiais, água, densidades) + prévias em PNG quando --preview é usado.
import { mkdirSync } from 'node:fs';
import { MAIN, ISLES, PEAKS, RIVERS, LAKES, LAVA, TRAILS, BEACHES, SITES, POLY, toWorld, SX, SZ } from './geo.mjs';
import { chaikin, catmull, fillPoly, sdf, sampleGrid, blur, writePNG } from './lib/raster.mjs';
import { writePack, encode16, encode8 } from './lib/pack.mjs';
import { fbm2, ridged2, gnoise2, worley2, vnoise2, smoothstep, clamp, lerp, smax, smin, Rng, rand2 } from '../src/utils/noise.js';

const N = 1024, SIZE = 2048, HALF = 1024, CELL = SIZE / N, NN = N * N;
const t0 = Date.now();
const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
const W = (i) => -HALF + (i + 0.5) * CELL;
const S = (g, x, z) => sampleGrid(g, N, HALF, CELL, x, z);
const poly = (pts, it = 2) => chaikin(pts, it).map(toWorld);
const each = (fn) => {
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) fn(k, W(i), W(j), i, j);
};

// ---------------------------------------------------------------- costa
const landMask = new Uint8Array(NN);
fillPoly(landMask, N, HALF, CELL, poly(MAIN));
const isleMask = new Uint8Array(NN);
ISLES.forEach((s, n) => {
  fillPoly(landMask, N, HALF, CELL, poly(s.pts, 2));
  fillPoly(isleMask, N, HALF, CELL, poly(s.pts, 2), n + 1);
});
const rawCoast = sdf(landMask, N, CELL);
const coast = new Float32Array(NN);
each((k, x, z) => {
  const wx = fbm2(x / 58, z / 58, 3, 11) * 13 + gnoise2(x / 14, z / 14, 12) * 2.4;
  const wz = fbm2(x / 58, z / 58, 3, 21) * 13 + gnoise2(x / 14, z / 14, 22) * 2.4;
  coast[k] = S(rawCoast, x + wx, z + wz);
});
// Ilhota mais próxima (expande a máscara para fora).
const isleId = new Uint8Array(NN);
{
  const m = isleMask.slice();
  for (let it = 0; it < 34; it++) {
    const p = m.slice();
    for (let j = 1; j < N - 1; j++) {
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i;
        if (!m[k]) p[k] = m[k - 1] || m[k + 1] || m[k - N] || m[k + N];
      }
    }
    m.set(p);
  }
  isleId.set(m);
  const main = new Uint8Array(NN);
  fillPoly(main, N, HALF, CELL, poly(MAIN));
  for (let k = 0; k < NN; k++) if (main[k]) isleId[k] = 0;
}
log('costa');

const region = {};
for (const [name, pts] of Object.entries(POLY)) {
  const m = new Uint8Array(NN);
  fillPoly(m, N, HALF, CELL, poly(pts, 3));
  region[name] = sdf(m, N, CELL);
}
const R = (name, k, x, z, w = 28, amp = 26, seed = 5) => smoothstep(-w, w, region[name][k] + fbm2(x / 85, z / 85, 3, seed) * amp);
log('regiões');

const wSnow = new Float32Array(NN), wVolc = new Float32Array(NN), wDes = new Float32Array(NN), wRed = new Float32Array(NN);
const wDark = new Float32Array(NN), wMead = new Float32Array(NN), wPlat = new Float32Array(NN), wCry = new Float32Array(NN), beachW = new Float32Array(NN);
each((k, x, z) => {
  wSnow[k] = R('neve', k, x, z, 26, 30, 31);
  wVolc[k] = R('vulcao', k, x, z, 30, 34, 32) * (1 - wSnow[k]);
  wRed[k] = R('vermelha', k, x, z, 22, 26, 33);
  wDes[k] = R('deserto', k, x, z, 30, 34, 34) * (1 - wVolc[k]) * (1 - wRed[k]) * (1 - wSnow[k]);
  wDark[k] = R('brejo', k, x, z, 34, 34, 35) * (1 - wSnow[k]);
  wMead[k] = R('campina', k, x, z, 40, 50, 36) * (1 - wDark[k]);
  wPlat[k] = region.planalto[k];
  const e = (cx, cy, rx, ry) => {
    const [ex, ez] = toWorld([cx, cy]);
    return 1 - Math.hypot((x - ex) / (rx * SX), (z - ez) / (ry * SZ));
  };
  const nz = fbm2(x / 60, z / 60, 3, 37) * 0.35;
  wCry[k] = clamp(Math.max(smoothstep(-0.25, 0.3, e(345, 372, 96, 58) + nz), smoothstep(-0.25, 0.3, e(150, 356, 50, 34) + nz), smoothstep(-0.2, 0.35, e(197, 438, 44, 30) + nz) * 0.7));
  let b = 11;
  for (const [px, py, rx, ry, w] of BEACHES) {
    const t = e(px, py, rx, ry);
    if (t > -0.4) b = Math.max(b, lerp(11, w, smoothstep(-0.4, 0.35, t)));
  }
  const isl = isleId[k] ? ISLES[isleId[k] - 1].kind : null;
  if (isl === 'trop') b = 24;
  beachW[k] = b;
});
log('pesos de região');

// ---------------------------------------------------------------- relevo base
const H = new Float32Array(NN);
const windA = 0.55, wdx = Math.cos(windA), wdz = Math.sin(windA);
const dune = (x, z) => {
  const one = (L, amp, seed, warp) => {
    const p = (x * wdx + z * wdz) / L + fbm2(x / (L * 2.4), z / (L * 2.4), 2, seed) * warp;
    const s = p - Math.floor(p);
    const pr = s < 0.7 ? smoothstep(0, 1, s / 0.7) : smoothstep(0, 1, (1 - s) / 0.3);
    return pr * amp * clamp(0.55 + 0.7 * gnoise2(x / (L * 1.7), z / (L * 1.7), seed + 3));
  };
  return one(74, 8.5, 41, 1.5) + one(31, 2.2, 47, 1.3);
};
each((k, x, z) => {
  const d = coast[k];
  const kind = isleId[k] ? ISLES[isleId[k] - 1].kind : 'main';
  const f1 = fbm2(x / 190, z / 190, 4, 3), f2 = fbm2(x / 62, z / 62, 4, 4), f3 = fbm2(x / 22, z / 22, 3, 6);
  let h;
  if (d <= 0) {
    const o = -d;
    let shelf = 0.5;
    const e = (cx, cy, rx, ry) => {
      const [ex, ez] = toWorld([cx, cy]);
      return 1 - Math.hypot((x - ex) / (rx * SX), (z - ez) / (ry * SZ));
    };
    shelf += 1.1 * smoothstep(0, 0.6, e(790, 770, 420, 190)) + 0.7 * smoothstep(0, 0.6, e(1420, 420, 130, 300)) + 0.5 * smoothstep(0, 0.6, e(1130, 860, 260, 130)) + 0.35 * smoothstep(0, 0.6, e(270, 220, 220, 130));
    const s0 = 105 * shelf;
    h = -0.05 * Math.min(o, 26) - 4.6 * smoothstep(8, s0 + 20, o) - 33 * smoothstep(s0 * 0.75, s0 * 1.9 + 120, o) - 0.012 * Math.max(0, o - 160);
    const reef = smoothstep(0.18, 0.62, fbm2(x / 34, z / 34, 3, 51)) * smoothstep(16, 46, o) * smoothstep(-15, -5, h);
    h += reef * 2.6 + f3 * 0.5 * smoothstep(6, 30, o);
    const near = smoothstep(58, 14, o);
    if (kind === 'ice' || kind === 'floe' || kind === 'snowrock') h = lerp(h, Math.min(h, -Math.min(9, 1.5 + o * 1.1)), near);
    if (kind === 'rock') h = lerp(h, Math.min(h, -Math.min(7, o * 0.55)), near);
    h = Math.max(h, -46);
  } else {
    const bw = beachW[k];
    const bh = Math.min(d, 30) * 0.052 + Math.max(0, Math.min(d - 30, 30)) * 0.05 + smoothstep(0, 1.2, d) * 0.05;
    let inl = 10.5 + 8 * f1 + 3.4 * f2 + 0.7 * f3;
    inl = lerp(inl, 11.5 + 9 * f1 + 2.2 * f2 + 0.35 * f3, wMead[k]);
    inl = lerp(inl, 9.5 + 7 * f1 + 3.6 * f2 + 1.1 * f3, wDark[k]);
    inl = lerp(inl, 7.5 + 4 * f1 + dune(x, z), wDes[k]);
    inl = lerp(inl, 9 + 5 * f1 + 7 * ridged2(x / 52, z / 52, 4, 61) + f3, wRed[k]);
    inl = lerp(inl, 17 + 7 * f1 + 6.5 * ridged2(x / 64, z / 64, 4, 62) + 1.4 * f3, wVolc[k]);
    inl = lerp(inl, 20 + 8 * f1 + 4 * f2 + 0.6 * f3, wSnow[k]);
    inl += smoothstep(-26, 40, wPlat[k] + fbm2(x / 70, z / 70, 3, 63) * 16) * 27;
    let t = smoothstep(bw * 0.75, bw * 0.75 + (kind === 'main' ? 62 : 26), d);
    if (kind === 'trop') inl = 4.4 + 2.5 * f2 + f3;
    if (kind === 'rock') {
      inl = 5 + 3 * f2 + 1.5 * f3;
      t = smoothstep(0, 9, d);
    }
    if (kind === 'snowrock') {
      inl = 6 + 4 * f2 + 1.5 * f3;
      t = smoothstep(0, 8, d);
    }
    h = lerp(bh, Math.max(inl, bh * 0.9), t);
    if (kind === 'ice') h = 9 + 5 * f2 + smoothstep(0, 60, d) * 5 - 9 * (1 - smoothstep(0, 4.5, d));
    if (kind === 'floe') h = 1.15 + 0.35 * f3 - 1.6 * (1 - smoothstep(0, 3.5, d));
  }
  H[k] = h;
});
log('relevo base');

// ---------------------------------------------------------------- picos
const M = new Float32Array(NN);
const addPeak = ([px, py, ph, pr, kind], n) => {
  const [cx, cz] = toWorld([px, py]);
  const ext = pr * 1.35;
  const i0 = Math.max(0, Math.floor((cx - ext + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((cx + ext + HALF) / CELL));
  const j0 = Math.max(0, Math.floor((cz - ext + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((cz + ext + HALF) / CELL));
  const seed = 100 + n * 7;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * N + i, x = W(i), z = W(j), d = coast[k];
      let dx = x - cx, dz = z - cz;
      const wf = pr * 0.62;
      const wx = fbm2(x / wf, z / wf, 3, seed) * pr * 0.34, wz = fbm2(x / wf, z / wf, 3, seed + 3) * pr * 0.34;
      const r0 = Math.hypot(dx, dz) / pr;
      const wk = smoothstep(0, 0.35, r0);
      dx += wx * wk;
      dz += wz * wk;
      const r = Math.hypot(dx, dz) / pr;
      if (r >= 1.25) continue;
      const t = clamp(1 - r);
      let h = 0;
      if (kind === 'alp') {
        const ang = Math.atan2(dz, dx);
        const arms = 0.5 + 0.5 * Math.cos(ang * (4 + (n % 3)) + gnoise2(r * 3, n, seed) * 2.2 + n);
        const rd = ridged2(x / (pr * 0.62), z / (pr * 0.62), 5, seed + 5);
        const p = Math.pow(t, 1.22);
        h = ph * p * (0.56 + 0.3 * rd + 0.2 * arms * (1 - p)) + ph * 0.16 * Math.pow(t, 3);
        h += (rd - 0.45) * ph * 0.2 * smoothstep(0, 0.3, t) * (1 - t * 0.6);
      } else if (kind === 'crag') {
        const rd = ridged2(x / 34, z / 34, 5, seed + 5);
        const p = smoothstep(0, 1, Math.pow(t, 0.92));
        h = ph * p * (0.66 + 0.5 * rd) * 0.95;
      } else if (kind === 'hill') {
        h = ph * smoothstep(0, 1, t) * (0.85 + 0.3 * fbm2(x / 40, z / 40, 3, seed));
      } else if (kind === 'volcano') {
        const rr = Math.hypot(x - cx + wx * 0.22, z - cz + wz * 0.22);
        const aa = Math.atan2(dz, dx), rim = 45 + 5 * gnoise2(Math.cos(aa) * 1.7 + 5, Math.sin(aa) * 1.7, seed);
        if (rr < rim) {
          const q = rr / rim;
          h = ph - 2 - 36 * (1 - smoothstep(0.38, 1, q)) + 5 * gnoise2(Math.cos(aa) * 2.6, Math.sin(aa) * 2.6 + 9, seed + 1) * q;
        } else {
          const q = clamp((rr - rim) / (pr - rim));
          const prof = lerp(1 - q, (Math.exp(-2.3 * q) - Math.exp(-2.3)) / (1 - Math.exp(-2.3)), 0.52);
          const ang = Math.atan2(dz, dx);
          const gul = ridged2(Math.cos(ang) * 3.4 + q * 0.7, Math.sin(ang) * 3.4 + q * 0.7, 4, seed + 9);
          h = (ph + 5 * gnoise2(Math.cos(aa) * 2.6, Math.sin(aa) * 2.6 + 9, seed + 1) * (1 - smoothstep(0, 0.3, q))) * prof * (1 - 0.11 * (1 - gul) * smoothstep(0.02, 0.3, q)) + (ridged2(x / 40, z / 40, 4, seed + 2) - 0.5) * 9 * smoothstep(0.05, 0.3, q) * (1 - q);
        }
        const [bx, bz] = toWorld([1100, 118]);
        h -= 7 * smoothstep(20, 6, Math.hypot(x - bx, z - bz));
      } else if (kind === 'mesa') {
        const nn = fbm2(x / 19, z / 19, 4, seed + 4) * 0.13 + ridged2(x / 13, z / 13, 3, seed + 8) * 0.07;
        const cliff = smoothstep(0.4, 0.5, t + nn), cliff2 = smoothstep(0.62, 0.7, t + nn * 1.2);
        h = ph * (0.26 * smoothstep(0, 0.46, t) + 0.44 * cliff + 0.3 * cliff2);
        h += (gnoise2(x / 9, z / 9, seed) * 1.6 + 1) * cliff;
        const st = 5.5, q = h / st, fl = Math.floor(q), fr = q - fl;
        h = lerp(h, (fl + smoothstep(0.25, 0.75, fr)) * st, 0.55 * cliff);
      } else if (kind === 'badland') {
        const rd = ridged2(x / 26, z / 26, 5, seed + 5);
        const p = smoothstep(0, 1, Math.pow(t, 0.85));
        h = ph * p * (0.42 + 0.66 * rd);
        const st = 4, q = h / st, fl = Math.floor(q), fr = q - fl;
        h = lerp(h, (fl + smoothstep(0.2, 0.8, fr)) * st, 0.45);
      } else if (kind === 'spire') {
        const nn = ridged2(x / 9, z / 9, 3, seed + 2) * 0.3;
        const rr = Math.hypot(x - cx + wx * 0.35, z - cz + wz * 0.35) / pr;
        const q = clamp(1 - rr);
        h = ph * Math.pow(q, 0.66) * (0.78 + nn) * smoothstep(0, 0.18, q);
      } else if (kind === 'terrace') {
        const nn = fbm2(x / 15, z / 15, 3, seed) * 0.08;
        h = ph * (0.34 * smoothstep(0.06, 0.18, t + nn) + 0.33 * smoothstep(0.32, 0.42, t + nn) + 0.33 * smoothstep(0.55, 0.64, t + nn));
      }
      const cf = kind === 'crag' || kind === 'spire' ? smoothstep(-1, 11, d) : kind === 'volcano' ? smoothstep(0, 90, d) : smoothstep(0, 46, d);
      h *= cf;
      if (h <= 0) continue;
      if (kind === 'hill') H[k] += h;
      else if (kind === 'spire') M[k] = Math.max(M[k], h);
      else M[k] = M[k] > 0 ? smax(M[k], h, Math.min(12, ph * 0.12)) : h;
    }
  }
};
PEAKS.forEach(addPeak);
for (let k = 0; k < NN; k++) H[k] += Math.max(0, M[k]);
log('picos');

// ---------------------------------------------------------------- erosão hidráulica
{
  const erod = new Float32Array(NN);
  each((k) => {
    const d = coast[k];
    let e = 0.55;
    e = lerp(e, 0.4, wMead[k]);
    e = lerp(e, 0.16, wDes[k] * (M[k] > 4 ? 0.35 : 1));
    e = lerp(e, 0.85, wRed[k]);
    e = lerp(e, 1, Math.max(wSnow[k], wVolc[k] * 0.72));
    const id = isleId[k];
    if (id && (ISLES[id - 1].kind === 'ice' || ISLES[id - 1].kind === 'floe')) e = 0.12;
    erod[k] = e * smoothstep(3, 26, d);
  });
  const rad = 3, brush = [];
  let bs = 0;
  for (let j = -rad; j <= rad; j++) {
    for (let i = -rad; i <= rad; i++) {
      const q = Math.hypot(i, j);
      if (q < rad) {
        brush.push([j * N + i, rad - q]);
        bs += rad - q;
      }
    }
  }
  const bo = new Int32Array(brush.map((b) => b[0])), bw = new Float32Array(brush.map((b) => b[1] / bs));
  const rng = new Rng(9001);
  const DROPS = 620000;
  for (let q = 0; q < DROPS; q++) {
    let x = rng.range(4, N - 5), y = rng.range(4, N - 5);
    if (coast[(y | 0) * N + (x | 0)] < 2) continue;
    let dx = 0, dy = 0, sp = 1, wat = 1, sed = 0;
    for (let s = 0; s < 46; s++) {
      const i = x | 0, j = y | 0, k = j * N + i, fx = x - i, fy = y - j;
      const a = H[k], b = H[k + 1], c = H[k + N], e = H[k + N + 1];
      const gx = (b - a) * (1 - fy) + (e - c) * fy, gy = (c - a) * (1 - fx) + (e - b) * fx;
      const h0 = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + e * fx * fy;
      dx = dx * 0.06 - gx * 0.94;
      dy = dy * 0.06 - gy * 0.94;
      const l = Math.hypot(dx, dy);
      if (l < 1e-6) break;
      dx /= l;
      dy /= l;
      const nx = x + dx, ny = y + dy;
      if (nx < 4 || ny < 4 || nx > N - 5 || ny > N - 5) break;
      const ni = nx | 0, nj = ny | 0, nk = nj * N + ni, qx = nx - ni, qy = ny - nj;
      const h1 = H[nk] * (1 - qx) * (1 - qy) + H[nk + 1] * qx * (1 - qy) + H[nk + N] * (1 - qx) * qy + H[nk + N + 1] * qx * qy;
      const dh = h1 - h0;
      const er = erod[k];
      const cap = Math.max(-dh * 0.5, 0.008) * sp * wat * 3.2;
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.28;
        sed -= dep;
        H[k] += dep * (1 - fx) * (1 - fy);
        H[k + 1] += dep * fx * (1 - fy);
        H[k + N] += dep * (1 - fx) * fy;
        H[k + N + 1] += dep * fx * fy;
      } else {
        const am = Math.min((cap - sed) * 0.26, -dh * 0.9) * er;
        for (let b2 = 0; b2 < bo.length; b2++) H[k + bo[b2]] -= am * bw[b2];
        sed += am;
      }
      sp = Math.sqrt(Math.max(0.02, sp * sp - dh * 0.9));
      wat *= 0.975;
      x = nx;
      y = ny;
      if (H[nk] < 0.3) break;
    }
  }
}
log('erosão');

// ---------------------------------------------------------------- lagos
const water = new Float32Array(NN).fill(-999);
const flowX = new Float32Array(NN), flowZ = new Float32Array(NN);
const lakeMask = new Uint8Array(NN);
const lakesOut = [];
LAKES.forEach((L, n) => {
  const m = new Uint8Array(NN);
  const pw = poly(L.pts, 2);
  fillPoly(m, N, HALF, CELL, pw);
  const sd = sdf(m, N, CELL);
  let cx = 0, cz = 0;
  for (const p of pw) {
    cx += p[0] / pw.length;
    cz += p[1] / pw.length;
  }
  let rmax = 0;
  for (const p of pw) rmax = Math.max(rmax, Math.hypot(p[0] - cx, p[1] - cz));
  lakesOut.push({ id: L.id, x: +cx.toFixed(1), z: +cz.toFixed(1), r: +rmax.toFixed(1), level: L.level, frozen: !!L.frozen, hot: !!L.hot });
  const ring = [];
  each((k) => {
    if (sd[k] < 0 && sd[k] > -9) ring.push(H[k]);
  });
  ring.sort((a, b) => a - b);
  console.log(`  lago ${L.id}: nível ${L.level} | terreno em volta p10=${ring[Math.floor(ring.length * 0.1)].toFixed(1)} p50=${ring[ring.length >> 1].toFixed(1)}`);
  const sm = L.hot ? 5 : Math.min(24, rmax * 0.5);
  each((k, x, z) => {
    const s = sd[k] + gnoise2(x / 11, z / 11, 300 + n) * (L.hot ? 0.6 : 2);
    if (s < -90) return;
    if (s > 0) {
      const bed = L.level - 0.25 - L.depth * smoothstep(0, sm, s) * (0.85 + 0.2 * gnoise2(x / 16, z / 16, 310 + n));
      H[k] = bed;
      lakeMask[k] = n + 1;
    } else {
      const o = -s;
      let slope = 0.34;
      if (L.id === 'central' && z < cz - 14) slope = 0.34 + 3.6 * smoothstep(8, 60, cz - z) * smoothstep(-330, -240, x) * smoothstep(130, 60, x);
      if (L.id === 'sudoeste' && z < cz) slope = 1.5;
      if (L.id === 'castelo' || L.id === 'ruinas') slope = 0.28;
      const cap = L.level + 0.25 + o * slope + (o * o) / 160;
      if (H[k] > cap) H[k] = lerp(cap, H[k], smoothstep(26, 90, o));
      if (o < 9 && L.id !== 'lagoa') H[k] = Math.max(H[k], L.level + 0.22 + Math.min(o, 5) * 0.09);
    }
    if (s > -4.5) {
      water[k] = L.level;
      flowX[k] = flowZ[k] = 0;
    }
  });
});
log('lagos');

// ---------------------------------------------------------------- rios
const riverD = new Float32Array(NN).fill(999);
const riversOut = [];
const riverLv = new Float32Array(NN), riverHw = new Float32Array(NN), rfx = new Float32Array(NN), rfz = new Float32Array(NN);
for (const rv of RIVERS) {
  let pts = catmull(rv.pts.map(toWorld), 3);
  const n = pts.length;
  pts = pts.map(([x, z], i) => {
    const e = Math.min(1, Math.min(i, n - 1 - i) / 8);
    return [x + gnoise2(x / 34, z / 34, 400) * 5 * e, z + gnoise2(x / 34, z / 34, 401) * 5 * e];
  });
  const lv = new Float32Array(n);
  const end = rv.end;
  let cur = rv.start ?? Math.max(end, S(H, pts[0][0], pts[0][1]) - 0.8);
  for (let i = 0; i < n; i++) {
    const h = S(H, pts[i][0], pts[i][1]) - 0.8;
    cur = Math.min(cur, Math.max(end, h));
    lv[i] = cur;
  }
  if (rv.start !== undefined && rv.end !== undefined) for (let i = 0; i < n; i++) lv[i] = Math.min(lv[i], lerp(rv.start, end, smoothstep(0, 1, (i / (n - 1)) * 1.02)) + 0.0001 + (rv.start - end) * 0.12 * (1 - i / (n - 1)));
  const tail = Math.min(n - 1, 14);
  for (let i = 0; i <= tail; i++) lv[n - 1 - i] = Math.min(lv[n - 1 - i], end + (i / tail) * Math.max(0, lv[n - 1 - tail] - end));
  for (let it = 0; it < 30; it++) for (let i = 1; i < n - 1; i++) lv[i] = lv[i] * 0.5 + (lv[i - 1] + lv[i + 1]) * 0.25;
  for (let i = 1; i < n; i++) lv[i] = Math.min(lv[i], lv[i - 1]);
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i], b = pts[i + 1], t = i / (n - 1);
    const hw = lerp(rv.w[0], rv.w[1], t) * 0.5 * (1 + 0.16 * gnoise2(i / 7, 2, 410));
    if (i % 3 === 0 || i === n - 2) out.push([+a[0].toFixed(1), +a[1].toFixed(1), +lv[i].toFixed(2), +hw.toFixed(2)]);
    const reach = hw + 46;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((Math.max(a[0], b[0]) + reach + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((Math.max(a[1], b[1]) + reach + HALF) / CELL));
    const ex = b[0] - a[0], ez = b[1] - a[1], el = ex * ex + ez * ez || 1, ell = Math.sqrt(el);
    const drop = (lv[i] - lv[i + 1]) / ell;
    const spd = clamp(0.35 + drop * 12, 0.25, 2.4);
    for (let j = j0; j <= j1; j++) {
      for (let q = i0; q <= i1; q++) {
        const x = W(q), z = W(j);
        const su = ((x - a[0]) * ex + (z - a[1]) * ez) / el, s = clamp(su);
        if (rv.fall && i === n - 2 && su > 1) continue; // termina na beira do paredão
        const d = Math.hypot(x - a[0] - ex * s, z - a[1] - ez * s) - hw;
        const k = j * N + q;
        if (d < riverD[k]) {
          riverD[k] = d;
          riverLv[k] = lerp(lv[i], lv[i + 1], s);
          riverHw[k] = hw;
          rfx[k] = (ex / ell) * spd;
          rfz[k] = (ez / ell) * spd;
        }
      }
    }
  }
  riversOut.push({ id: rv.id, pts: out });
}
each((k, x, z) => {
  const d = riverD[k];
  if (d > 46 || lakeMask[k]) return;
  const l = riverLv[k], hw = riverHw[k];
  if (coast[k] < -2) return;
  const n1 = gnoise2(x / 7, z / 7, 420);
  if (d < 0) {
    const q = clamp((d + hw) / hw);
    const dep = (0.75 + hw * 0.2) * Math.pow(1 - q * q, 0.75) + 0.12;
    H[k] = Math.min(H[k], l - dep + n1 * 0.12);
    if (l > 0.4) H[k] = Math.max(H[k], l - dep - 0.6);
  } else {
    const steep = lerp(0.3, 0.85, smoothstep(-0.2, 0.5, fbm2(x / 48, z / 48, 2, 421)));
    const cap = l + 0.12 + d * steep * (0.8 + 0.4 * n1) + (d * d) / 46;
    H[k] = Math.min(H[k], lerp(cap, H[k], smoothstep(24, 46, d)));
    if (l > 0.35 && d < 8) H[k] = Math.max(H[k], l + 0.1 + Math.min(d, 3) * 0.14);
  }
  if (d < 3.6 && water[k] < -900) {
    water[k] = l;
    flowX[k] = rfx[k];
    flowZ[k] = rfz[k];
  }
});
log('rios');

// ---------------------------------------------------------------- lava
const lavaLv = new Float32Array(NN).fill(-999);
const lavaFx = new Float32Array(NN), lavaFz = new Float32Array(NN);
const lavaD = new Float32Array(NN).fill(999);
{
  for (const lv of LAVA) {
    let pts = catmull(lv.pts.map(toWorld), 3);
    pts = pts.map(([x, z]) => [x + gnoise2(x / 26, z / 26, 430) * 5, z + gnoise2(x / 26, z / 26, 431) * 5]);
    // As correntes brotam logo abaixo da borda, por fora da cratera
    const [cvx, cvz] = toWorld([1100, 164]);
    pts = pts.filter(([x, z]) => Math.hypot(x - cvx, z - cvz) > 68);
    const n = pts.length, hs = new Float32Array(n);
    let cur = 1e9;
    for (let i = 0; i < n; i++) {
      cur = Math.min(cur, S(H, pts[i][0], pts[i][1]) - 0.4);
      hs[i] = cur;
    }
    for (let it = 0; it < 12; it++) for (let i = 1; i < n - 1; i++) hs[i] = hs[i] * 0.5 + (hs[i - 1] + hs[i + 1]) * 0.25;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1], hw = lerp(lv.w[0], lv.w[1], i / n) * 0.5 * (1 + 0.3 * gnoise2(i / 5, 7, 432));
      const ex = b[0] - a[0], ez = b[1] - a[1], el = ex * ex + ez * ez || 1, ell = Math.sqrt(el);
      const rc = hw + 10;
      for (let j = Math.max(0, Math.floor((Math.min(a[1], b[1]) - rc + HALF) / CELL)); j <= Math.min(N - 1, Math.ceil((Math.max(a[1], b[1]) + rc + HALF) / CELL)); j++) {
        for (let q = Math.max(0, Math.floor((Math.min(a[0], b[0]) - rc + HALF) / CELL)); q <= Math.min(N - 1, Math.ceil((Math.max(a[0], b[0]) + rc + HALF) / CELL)); q++) {
          const x = W(q), z = W(j), s = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / el);
          const d = Math.hypot(x - a[0] - ex * s, z - a[1] - ez * s) - hw, k = j * N + q;
          if (d < lavaD[k]) {
            lavaD[k] = d;
            lavaLv[k] = lerp(hs[i], hs[i + 1], s);
            lavaFx[k] = ex / ell;
            lavaFz[k] = ez / ell;
          }
        }
      }
    }
  }
  const [vx, vz] = toWorld([1100, 164]);
  each((k, x, z) => {
    const d = lavaD[k];
    if (d < 10) {
      if (d < 0) H[k] = Math.min(H[k], lavaLv[k] - 0.7);
      else H[k] = Math.max(Math.min(H[k], lavaLv[k] + 0.5 + d * 0.8), lavaLv[k] + 0.25 + 0.5 * smoothstep(0, 3, d) - Math.max(0, d - 4) * 0.4);
    }
    const r = Math.hypot(x - vx, z - vz);
    if (r < 40) {
      const lvl = 212 + 18 - 27;
      if (H[k] < lvl + 0.4 && r < 33) {
        lavaLv[k] = lvl;
        lavaD[k] = -5;
        lavaFx[k] = (x - vx) / (r + 4) * 0.2;
        lavaFz[k] = (z - vz) / (r + 4) * 0.2;
      }
    }
    if (d > 3 && !(r < 33 && lavaD[k] === -5)) lavaLv[k] = -999;
  });
}
log('lava');

// ---------------------------------------------------------------- locais e trilhas
const sitesOut = {};
for (const [id, [px, py, r, fh]] of Object.entries(SITES)) {
  const [cx, cz] = toWorld([px, py]);
  let h = fh;
  if (h === undefined) {
    let s = 0, c = 0;
    each((k, x, z) => {
      if (Math.hypot(x - cx, z - cz) < Math.max(4, r * 0.7)) {
        s += H[k];
        c++;
      }
    });
    h = s / Math.max(1, c);
  }
  if (id === 'queda') h = Math.max(h, 1.5);
  if (r > 0) {
    each((k, x, z) => {
      const d = Math.hypot(x - cx, z - cz);
      if (d < r * 2.1 && riverD[k] > 3 && !lakeMask[k]) {
        const t = 1 - smoothstep(r * 0.85, r * 2.1, d);
        const strength = id === 'queda' ? 0.55 : id === 'naufragio' ? 0.3 : 0.94;
        H[k] = lerp(H[k], h + (H[k] - h) * (1 - strength), t);
      }
    });
  }
  sitesOut[id] = { x: +cx.toFixed(1), z: +cz.toFixed(1), r, y: +h.toFixed(2) };
}
const trail = new Float32Array(NN);
const trailsOut = [];
for (const tr of TRAILS) {
  let pts = catmull(tr.map(toWorld), 3);
  pts = pts.map(([x, z], i) => [x + gnoise2(x / 28, z / 28, 440) * 4.5, z + gnoise2(x / 28, z / 28, 441) * 4.5]);
  trailsOut.push(pts.filter((_, i) => i % 4 === 0).map((p) => [+p[0].toFixed(0), +p[1].toFixed(0)]));
  const n = pts.length, hs = new Float32Array(n);
  for (let i = 0; i < n; i++) hs[i] = S(H, pts[i][0], pts[i][1]);
  for (let it = 0; it < 26; it++) for (let i = 1; i < n - 1; i++) hs[i] = hs[i] * 0.4 + (hs[i - 1] + hs[i + 1]) * 0.3;
  const dist = new Map();
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i], b = pts[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], el = ex * ex + ez * ez || 1;
    for (let j = Math.max(0, Math.floor((Math.min(a[1], b[1]) - 9 + HALF) / CELL)); j <= Math.min(N - 1, Math.ceil((Math.max(a[1], b[1]) + 9 + HALF) / CELL)); j++) {
      for (let q = Math.max(0, Math.floor((Math.min(a[0], b[0]) - 9 + HALF) / CELL)); q <= Math.min(N - 1, Math.ceil((Math.max(a[0], b[0]) + 9 + HALF) / CELL)); q++) {
        const x = W(q), z = W(j), s = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / el);
        const d = Math.hypot(x - a[0] - ex * s, z - a[1] - ez * s), k = j * N + q;
        const o = dist.get(k);
        if (!o || d < o[0]) dist.set(k, [d, lerp(hs[i], hs[i + 1], s)]);
      }
    }
  }
  for (const [k, [d, h]] of dist) {
    if (riverD[k] < 5 || lakeMask[k] || coast[k] < 6 || lavaD[k] < 5) continue;
    H[k] = lerp(H[k], h, (1 - smoothstep(1.6, 8, d)) * 0.9);
    trail[k] = Math.max(trail[k], 1 - smoothstep(0.7, 2.7, d + gnoise2((k % N) / 3, ((k / N) | 0) / 3, 442) * 0.8));
  }
}
log('locais e trilhas');

// Suaviza picos numéricos pós-erosão em áreas planas
{
  const sm = H.slice();
  blur(sm, N, 1, 1);
  each((k) => {
    const flat = 1 - clamp(M[k] / 14);
    H[k] = lerp(H[k], sm[k], 0.4 * flat);
  });
}

// ---------------------------------------------------------------- normais, oclusão
const slope = new Float32Array(NN);
each((k, x, z, i, j) => {
  const a = H[j * N + Math.max(0, i - 1)], b = H[j * N + Math.min(N - 1, i + 1)], c = H[Math.max(0, j - 1) * N + i], d = H[Math.min(N - 1, j + 1) * N + i];
  slope[k] = Math.hypot(b - a, d - c) / (2 * CELL);
});
const Q = 512;
const ao = new Uint8Array(Q * Q);
for (let j = 0; j < Q; j++) {
  for (let i = 0; i < Q; i++) {
    const x = -HALF + (i + 0.5) * 4, z = -HALF + (j + 0.5) * 4, h = S(H, x, z) + 0.4;
    let s = 0;
    for (let a = 0; a < 16; a++) {
      const cx = Math.cos((a / 16) * Math.PI * 2), cz = Math.sin((a / 16) * Math.PI * 2);
      let mx = 0;
      for (let r = 4; r < 220; r *= 1.45) mx = Math.max(mx, (S(H, x + cx * r, z + cz * r) - h) / r);
      s += 1 - mx / Math.sqrt(1 + mx * mx);
    }
    ao[j * Q + i] = Math.round(255 * clamp(s / 16));
  }
}
log('oclusão');

// ---------------------------------------------------------------- materiais (12 canais, 512²)
// 0 areia | 1 areia do deserto | 2 grama | 3 chão de floresta | 4 terra/trilha | 5 lama | 6 neve | 7 gelo | 8 cinza vulcânica | 9 terra vermelha | 10 solo de cristal | 11 cascalho
const CH = 12;
const mats = new Uint8Array(Q * Q * CH), trees = new Uint8Array(Q * Q), biome = new Uint8Array(Q * Q);
// biomas: 0 oceano 1 praia 2 selva 3 campina 4 mata sombria 5 cristais 6 neve 7 vulcão 8 deserto 9 terras vermelhas 10 água doce 11 gelo
const w = new Float32Array(CH);
for (let j = 0; j < Q; j++) {
  for (let i = 0; i < Q; i++) {
    const x = -HALF + (i + 0.5) * 4, z = -HALF + (j + 0.5) * 4, q = j * Q + i;
    const h = S(H, x, z), d = S(coast, x, z), sl = S(slope, x, z);
    const sn = S(wSnow, x, z), vo = S(wVolc, x, z), de = S(wDes, x, z), re = S(wRed, x, z), da = S(wDark, x, z), me = S(wMead, x, z), cr = S(wCry, x, z), bw = S(beachW, x, z), rd = S(riverD, x, z), tr = S(trail, x, z), lk = S(lakeMask, x, z), mt = S(M, x, z);
    const id = isleId[Math.floor((z + HALF) / 2) * N + Math.floor((x + HALF) / 2)];
    const kind = id ? ISLES[id - 1].kind : 'main';
    const n1 = fbm2(x / 40, z / 40, 3, 501), n2 = fbm2(x / 16, z / 16, 2, 502);
    w.fill(0);
    const meadow = clamp(me * (0.95 + n1 * 0.7));
    const open = clamp(smoothstep(0.1, 0.42, fbm2(x / 120, z / 120, 3, 503)) * 0.6 * (1 - da));
    const g = Math.max(meadow * smoothstep(-0.42, -0.05, n1 + 0.1), open);
    w[2] = 0.15 + g;
    w[3] = (1 - g) * 1.1;
    const veg = (1 - de) * (1 - re) * (1 - vo) * (1 - sn);
    w[2] *= veg * (1 - cr * 0.9);
    w[3] *= veg * (1 - cr * 0.75);
    w[1] = de;
    w[9] = re;
    w[8] = vo;
    w[10] = cr * (1 - sn) * 1.2;
    w[6] = sn;
    // Neve por altitude em qualquer pico alto fora do vulcão/deserto
    const alt = smoothstep(96, 128, h + n1 * 22) * (1 - vo) * (1 - de) * (1 - re);
    w[6] = Math.max(w[6], alt * 0.9);
    // Praia
    const isIce = kind === 'ice' || kind === 'floe' || kind === 'snowrock';
    const beach = (1 - smoothstep(bw * 0.72, bw * 0.72 + 13, d + n2 * 5)) * (kind === 'rock' ? 0.35 : 1);
    if (d > -900) {
      const b = clamp(beach) * (1 - sn * 0.6) * (isIce ? 0 : 1);
      for (let c = 0; c < CH; c++) w[c] *= 1 - b;
      w[0] += b * (1 - vo * 0.8);
      w[8] += b * vo * 0.8;
      w[11] += b * (kind === 'rock' ? 0.8 : 0) + b * sn * 0.6;
    }
    if (isIce) {
      w.fill(0);
      w[6] = kind === 'snowrock' ? 0.75 : 0.85;
      w[7] = kind === 'snowrock' ? 0.1 : 0.35;
      w[11] = kind === 'snowrock' ? 0.2 : 0;
    }
    if (d < 0) {
      const deep = smoothstep(-5, -14, h);
      w.fill(0);
      w[0] = 1 - deep * 0.5;
      w[11] = deep * 0.4 + smoothstep(0.1, 0.5, n1) * 0.55;
      w[5] = deep * 0.25;
    }
    // Margens de rio e lago
    const wet = Math.max(1 - smoothstep(-1, 5.5, rd + n2 * 2), lk > 0.02 ? 1 : 0);
    if (wet > 0 && d > 0) {
      const s = wet * 0.92;
      for (let c = 0; c < CH; c++) w[c] *= 1 - s;
      const sand = clamp(de + re * 0.5);
      w[5] += s * (1 - sand) * (1 - sn) * 0.62;
      w[11] += s * (0.45 + n2 * 0.5) * (1 - sand * 0.6);
      w[1] += s * sand;
      w[7] += s * sn * 0.4;
      w[6] += s * sn * 0.3;
    }
    if (tr > 0.02) {
      const s = tr * 0.9 * (1 - sn * 0.55);
      for (let c = 0; c < CH; c++) w[c] *= 1 - s;
      w[4] += s;
    }
    // Barro e cascalho espalhados na mata
    const patch = smoothstep(0.34, 0.62, fbm2(x / 26, z / 26, 3, 504)) * veg * (1 - beach);
    w[4] += patch * 0.5;
    w[5] += smoothstep(0.42, 0.66, fbm2(x / 30, z / 30, 3, 505)) * da * 0.9;
    let sum = 0;
    for (let c = 0; c < CH; c++) {
      w[c] = Math.max(0, w[c]);
      sum += w[c];
    }
    sum = sum || 1;
    for (let c = 0; c < CH; c++) mats[c * Q * Q + q] = Math.round((w[c] / sum) * 31) * 8;

    // Árvores
    let t = 0;
    if (d > bw * 0.55 && h > 0.9) {
      const jungle = clamp(veg * (1 - meadow * 0.86) * (1 - open * 0.55));
      t = jungle * (0.86 + n1 * 0.4);
      const grove = smoothstep(0.02, 0.3, fbm2(x / 74, z / 74, 3, 506)) * me * veg;
      t = Math.max(t, grove * 0.78, me * veg * 0.05);
      t = Math.max(t, sn * 0.5 * smoothstep(100, 48, h) * smoothstep(-0.3, 0.2, n1 + 0.12));
      t = Math.max(t, vo * 0.1 * smoothstep(74, 34, h), de * 0.035, re * 0.05);
      t *= 1 - cr * 0.6;
      t *= smoothstep(1.15, 0.62, sl) * smoothstep(0, 6, rd - 1.5) * (1 - tr) * smoothstep(bw * 0.5, bw * 0.5 + 12, d) * (lk > 0.02 ? 0 : 1);
      if (kind === 'trop') t = Math.max(t, 0.62 * smoothstep(10, 22, d) * smoothstep(1.1, 0.6, sl));
      if (kind === 'rock' && d > 12) t = 0.22 * smoothstep(0.9, 0.4, sl);
      if (isIce) t = 0;
      for (const s of Object.values(sitesOut)) if (s.r > 0) t *= smoothstep(s.r * 0.75, s.r * 1.15, Math.hypot(x - s.x, z - s.z));
    }
    trees[q] = Math.round(clamp(t) * 31) * 8;

    let b = 2;
    if (d < 0 && lk < 0.02) b = 0;
    else if (isIce) b = 11;
    else if (lk > 0.4 || rd < 0) b = 10;
    else if (beach > 0.55) b = sn > 0.5 ? 6 : 1;
    else if (sn > 0.5 || alt > 0.5) b = 6;
    else if (vo > 0.5) b = 7;
    else if (re > 0.5) b = 9;
    else if (de > 0.5) b = 8;
    else if (cr > 0.45) b = 5;
    else if (da > 0.5) b = 4;
    else if (me > 0.5) b = 3;
    if (kind === 'trop' && b === 2) b = 2;
    biome[q] = b;
  }
}
log('materiais');

// ---------------------------------------------------------------- saída
const hq = new Int32Array(NN), wq = new Int32Array(NN), lq = new Int32Array(NN);
const HMIN = -60, HQ = 0.02;
let hmax = -1e9, hmin = 1e9;
for (let k = 0; k < NN; k++) {
  hmax = Math.max(hmax, H[k]);
  hmin = Math.min(hmin, H[k]);
  hq[k] = Math.round((H[k] - HMIN) / HQ);
  wq[k] = water[k] < -900 ? 0 : Math.max(1, Math.round((water[k] + 1) / 0.02));
  lq[k] = lavaLv[k] < -900 ? 0 : Math.max(1, Math.round((lavaLv[k] + 1) / 0.02));
}
const flow = new Uint8Array(Q * Q * 2);
for (let j = 0; j < Q; j++) {
  for (let i = 0; i < Q; i++) {
    const x = -HALF + (i + 0.5) * 4, z = -HALF + (j + 0.5) * 4;
    let fx = S(rfx, x, z), fz = S(rfz, x, z);
    const near = S(riverD, x, z) < 8 && S(lakeMask, x, z) < 0.5 ? 1 : 0;
    if (S(lavaD, x, z) < 6) {
      fx = S(lavaFx, x, z);
      fz = S(lavaFz, x, z);
    } else if (!near) fx = fz = 0;
    flow[j * Q + i] = Math.round(clamp(fx / 5 + 0.5) * 255);
    flow[Q * Q + j * Q + i] = Math.round(clamp(fz / 5 + 0.5) * 255);
  }
}
mkdirSync(new URL('../assets/', import.meta.url), { recursive: true });
const meta = { N, Q, SIZE, HMIN, HQ, CH, sites: sitesOut, lakes: lakesOut, rivers: riversOut, trails: trailsOut };
const report = writePack(new URL('../assets/world.pack', import.meta.url), [
  { name: 'height', data: encode16(hq, N), meta },
  { name: 'water', data: encode16(wq, N) },
  { name: 'lava', data: encode16(lq, N) },
  { name: 'flow', data: encode8(flow, Q, 2) },
  { name: 'mats', data: encode8(mats, Q, CH) },
  { name: 'trees', data: encode8(trees, Q) },
  { name: 'biome', data: biome },
  { name: 'ao', data: encode8(ao, Q) },
]);
console.log(report.join('\n'));
log(`altura ${hmin.toFixed(1)}..${hmax.toFixed(1)}`);
for (const [id, s] of Object.entries(sitesOut)) console.log(`  local ${id}: (${s.x}, ${s.z}) y=${s.y}`);

if (process.argv.includes('--preview')) {
  const out = process.argv[process.argv.indexOf('--preview') + 1];
  const cols = [[222, 200, 150], [214, 160, 90], [106, 150, 60], [52, 88, 38], [150, 118, 78], [92, 78, 58], [240, 245, 250], [190, 225, 240], [52, 48, 50], [150, 78, 55], [86, 62, 104], [140, 135, 128]];
  const img = new Uint8Array(NN * 3);
  each((k, x, z, i, j) => {
    const q = (j >> 1) * Q + (i >> 1);
    let r = 0, g = 0, b = 0;
    for (let c = 0; c < CH; c++) {
      const v = mats[c * Q * Q + q] / 248;
      r += cols[c][0] * v;
      g += cols[c][1] * v;
      b += cols[c][2] * v;
    }
    const rk = smoothstep(0.75, 1.2, slope[k]);
    const rc = wDes[k] > 0.5 ? [170, 112, 70] : wVolc[k] > 0.5 ? [44, 40, 42] : wRed[k] > 0.5 ? [140, 66, 46] : [128, 122, 114];
    r = lerp(r, rc[0], rk);
    g = lerp(g, rc[1], rk);
    b = lerp(b, rc[2], rk);
    const td = trees[q] / 248;
    r = lerp(r, 34, td * 0.7);
    g = lerp(g, 66, td * 0.7);
    b = lerp(b, 28, td * 0.7);
    const l = i ? H[k - 1] : H[k], u = j ? H[k - N] : H[k];
    let sh = clamp(0.72 + ((H[k] - l) * -0.32 + (H[k] - u) * -0.32) * -1 * 0.5, 0.25, 1.5);
    r *= sh;
    g *= sh;
    b *= sh;
    if (H[k] < 0 && !lakeMask[k]) {
      const dp = smoothstep(0, 1, clamp(-H[k] / 14));
      r = lerp(70, 8, dp);
      g = lerp(200, 38, dp);
      b = lerp(200, 92, dp);
    } else if (water[k] > -900 && H[k] < water[k]) {
      r = 30;
      g = 110;
      b = 140;
    }
    if (lavaLv[k] > -900 && H[k] < lavaLv[k]) {
      r = 255;
      g = 110;
      b = 20;
    }
    img[k * 3] = clamp(r, 0, 255);
    img[k * 3 + 1] = clamp(g, 0, 255);
    img[k * 3 + 2] = clamp(b, 0, 255);
  });
  writePNG(out, N, N, img);
}
