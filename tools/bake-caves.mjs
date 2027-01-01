// Esculpe as cavernas por baixo do relevo e assa malha, chão, aberturas e luz em assets/caves.pack
//   node tools/bake-caves.mjs [c_mar c_gelo ...]   (sem nomes = todas)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CAVES, CAVE_IDS, toWorld, toLocal } from '../src/world/caves/defs.js';
import { WorldData } from '../src/world/world-data.js';
import { gnoise3, Rng } from '../src/utils/noise.js';
import { writePack } from './lib/pack.mjs';

const root = new URL('../', import.meta.url).pathname, cache = root + 'node_modules/.cache/ilha/';
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

async function bake(id) {
  const t0 = Date.now(), d = CAVES[id], { MeshoptSimplifier } = await import('meshoptimizer');
  await MeshoptSimplifier.ready;
  const w = await new WorldData().load(new Uint8Array(readFileSync(root + 'assets/world.pack')), async () => {});
  const H = (X, Z) => w.heightAt(X, Z), seed = id.length * 7 + id.charCodeAt(2);

  // ---- Campo do vazio (negativo = ar), no referencial da caverna ----
  const segs = [];
  for (const P of d.paths) for (let i = 0; i < P.length - 1; i++) segs.push([P[i], P[i + 1]]);
  let floorOut = 0, radOut = 3;
  const tube = (x, y, z) => {
    let best = 1e9, bd = 1e9;
    for (const [a, b] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), f = a[2] + (b[2] - a[2]) * t, r = a[3] + (b[3] - a[3]) * t, h = a[4] + (b[4] - a[4]) * t;
      const d2 = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), yy = y - f, u = Math.max(yy, 0) / h, s = d2 / r, q = (s ** 2.5 + u ** 2.3) ** (1 / 2.4), e = (q - 1) * Math.min(r, h) * 0.92, v = smax(e, -yy, 0.45);
      if (v < bd) {
        bd = v;
        floorOut = f;
        radOut = Math.min(r, h);
      }
      best = smin(best, v, 0.9);
    }
    return best;
  };
  const V = (x, y, z) => {
    let v = tube(x, y, z);
    const f = floorOut, r = radOut;
    if (v > 6) return v;
    const am = d.rough * Math.min(1, r / 3.4), wall = 0.14 + 0.86 * ss(0.12, 1.15, y - f), [X, , Z] = toWorld(d, x, z), Y = d.y + y;
    v += (gnoise3(X * 0.27, Y * 0.31, Z * 0.27, seed) * 1.35 + gnoise3(X * 0.72, Y * 0.85, Z * 0.72, seed + 3) * 0.55 + Math.abs(gnoise3(X * 1.5, Y * 1.7, Z * 1.5, seed + 5)) * 0.32 - 0.06) * am * wall;
    for (const p of d.pits || []) {
      const fl = pitFloor(p), a = (x - p.x) / p.r, b = (y - fl - 0.15) / (p.d + 0.15), c = (z - p.z) / p.r, k = Math.sqrt(a * a + b * b + c * c);
      v = smin(v, (k - 1) * p.d * 0.9 + gnoise3(X * 0.6, Y * 0.6, Z * 0.6, seed + 9) * 0.12, 0.35);
    }
    for (const s of d.shafts || []) {
      const wob = gnoise3(X * 0.35, Y * 0.35, Z * 0.35, seed + 11) * (s.wob ?? 0.7);
      v = smin(v, Math.max(Math.hypot(x - s.x, z - s.z) - s.r - wob - ss(s.y0 + 4, s.y0 - 1, y) * 1.4, s.y0 - 1.5 - y, y - s.y1), 1.2);
    }
    if (d.trench) {
      const T = d.trench, P = T.pts;
      let m = 1e9;
      for (let i = 0; i < P.length - 1; i++) {
        const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], t = cl(((x - P[i][0]) * dx + (z - P[i][1]) * dz) / (dx * dx + dz * dz));
        m = Math.min(m, Math.hypot(x - P[i][0] - dx * t, z - P[i][1] - dz * t));
      }
      const top = -3.6, tr = Math.max(m - T.r - gnoise3(X * 0.5, Y * 0.5, Z * 0.5, seed + 13) * 0.5 - (y - T.y) * 0.25, T.y - y, y - top);
      v = smin(v, tr, 0.5);
      // Ponte natural sobre o rio de lava
      const br = Math.max(Math.abs(x - T.bridge.x - gnoise3(X * 0.5, 3, Z * 0.5, seed) * 0.3) - T.bridge.w, Math.abs(z - T.bridge.z) - 4.2, y + 4.28 - 0.12 * Math.cos((z - T.bridge.z) * 0.6), -4.98 - y);
      v = smax(v, -br, 0.35);
    }
    return v;
  };
  const pf = new Map();
  function pitFloor(p) {
    if (!pf.has(p)) {
      tube(p.x, 0, p.z);
      let bestF = 0, bd = 1e9;
      for (const [a, b] of segs) {
        const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz)), k = Math.hypot(p.x - a[0] - dx * t, p.z - a[1] - dz * t) / (a[3] + (b[3] - a[3]) * t);
        if (k < bd) {
          bd = k;
          bestF = a[2] + (b[2] - a[2]) * t;
        }
      }
      pf.set(p, bestF);
    }
    return pf.get(p);
  }
  const T = (X, Y, Z) => {
    const h = H(X, Z), gx = H(X + 0.6, Z) - H(X - 0.6, Z), gz = H(X, Z + 0.6) - H(X, Z - 0.6);
    return (Y - h) / Math.sqrt(1 + (gx * gx + gz * gz) / 1.44);
  };
  // Ar = vazio esculpido ou céu aberto
  const F = (X, Y, Z) => {
    const [x, z] = toLocal(d, X, Z);
    return smin(V(x, Y - d.y, z), -T(X, Y, Z), 0.8);
  };

  // ---- Aberturas: elipsoides onde o relevo deixa de ser desenhado ----
  const holes = [], open = [{ x: 0, z: 2.5, R: 11, m: 1 }, ...(d.shafts || []).map((s) => ({ x: s.x, z: s.z, R: 6 }))];
  for (const o of open) {
    const pts = [], gap = [];
    for (let a = -o.R; a <= o.R; a += 0.4) for (let b = -o.R; b <= o.R; b += 0.4) {
      const x = o.x + a, z = o.z + b, [X, , Z] = toWorld(d, x, z), y = H(X, Z) - d.y, v = V(x, y, z);
      if (v < 1.15) pts.push([x, y, z]);
      if (v < -0.3) gap.push([x, y, z]);
    }
    if (!gap.length) throw new Error(id + ': abertura não chega à superfície');
    const fit = (pts, lo, pad) => {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const p of pts) for (let i = 0; i < 3; i++) {
        mn[i] = Math.min(mn[i], p[i]);
        mx[i] = Math.max(mx[i], p[i]);
      }
      const c = mn.map((v, i) => (v + mx[i]) / 2), r = mn.map((v, i) => Math.max(lo, (mx[i] - v) / 2 + pad));
      let k = 0;
      for (const p of pts) k = Math.max(k, Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]));
      const [X, Y, Z] = toWorld(d, c[0], c[2], c[1]);
      return { x: +X.toFixed(3), y: +Y.toFixed(3), z: +Z.toFixed(3), r: r.map((v) => +(v * k * 1.02).toFixed(3)) };
    };
    // see: pontos da abertura por onde se enxerga o lado de fora
    gap.sort((a, b) => a[1] - b[1]);
    const see = gap.filter((_, i) => i % Math.ceil(gap.length / 30) === 0).map((p) => {
      const [X, Y, Z] = toWorld(d, p[0], p[2], p[1]);
      return [X, Y, Z];
    });
    holes.push({ ...fit(pts, 1.6, 0.4), mouth: !!o.m, dark: fit(gap, 0.6, 0.2), see });
  }
  const hn = (X, Y, Z) => {
    let m = 1e9, mr = 1;
    for (const h of holes) {
      const [lx, lz] = toLocal({ ...d, x: h.x, z: h.z }, X, Z), k = Math.hypot(lx / h.r[0], (Y - h.y) / h.r[1], lz / h.r[2]);
      if (k < m) {
        m = k;
        mr = Math.min(...h.r);
      }
    }
    return [m, mr];
  };

  // ---- Grade ----
  const S = 0.45, bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = (X, Y, Z, r, up) => {
    bb[0] = Math.min(bb[0], X - r);
    bb[1] = Math.min(bb[1], Y - 1.2);
    bb[2] = Math.min(bb[2], Z - r);
    bb[3] = Math.max(bb[3], X + r);
    bb[4] = Math.max(bb[4], Y + up);
    bb[5] = Math.max(bb[5], Z + r);
  };
  for (const P of d.paths) for (const p of P) {
    const [X, Y, Z] = toWorld(d, p[0], p[1], p[2]);
    grow(X, Y, Z, p[3] + 1.8, p[4] + 1.8);
  }
  for (const p of d.pits || []) bb[1] = Math.min(bb[1], d.y + pitFloor(p) - p.d - 1);
  if (d.trench) bb[1] = Math.min(bb[1], d.y + d.trench.y - 1);
  for (const h of holes) grow(h.x, h.y - h.r[1], h.z, Math.max(h.r[0], h.r[2]) + 2.4, h.r[1] * 2 + 2.4);
  const n = [0, 1, 2].map((i) => Math.ceil((bb[i + 3] - bb[i]) / S) + 1), [nx, ny, nz] = n, id3 = (i, j, k) => (k * ny + j) * nx + i, G = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) G[id3(i, j, k)] = F(bb[0] + i * S, bb[1] + j * S, bb[2] + k * S);
  const g3 = (X, Y, Z) => {
    const u = cl((X - bb[0]) / S, 0, nx - 1.001), v = cl((Y - bb[1]) / S, 0, ny - 1.001), t = cl((Z - bb[2]) / S, 0, nz - 1.001), i = u | 0, j = v | 0, k = t | 0, a = u - i, b = v - j, c = t - k, o = id3(i, j, k), sy = nx, sz = nx * ny;
    const e = (q) => (G[q] * (1 - a) + G[q + 1] * a) * (1 - b) + (G[q + sy] * (1 - a) + G[q + sy + 1] * a) * b;
    return e(o) * (1 - c) + e(o + sz) * c;
  };

  // ---- Malha por surface nets, normais viradas para o ar ----
  const P = [], I = [], cell = new Map();
  const vert = (i, j, k) => {
    const q = id3(i, j, k);
    let v = cell.get(q);
    if (v !== undefined) return v;
    let sx = 0, sy = 0, sz = 0, m = 0;
    const e = (a, b, c, x, y, z) => {
      const g0 = G[id3(i + a, j + b, k + c)], g1 = G[id3(i + x, j + y, k + z)];
      if (g0 < 0 === g1 < 0) return;
      const t = g0 / (g0 - g1);
      sx += a + (x - a) * t;
      sy += b + (y - b) * t;
      sz += c + (z - c) * t;
      m++;
    };
    for (let u = 0; u < 2; u++) for (let s = 0; s < 2; s++) {
      e(0, u, s, 1, u, s);
      e(u, 0, s, u, 1, s);
      e(u, s, 0, u, s, 1);
    }
    if (!m) return -1;
    v = P.length / 3;
    P.push(bb[0] + (i + sx / m) * S, bb[1] + (j + sy / m) * S, bb[2] + (k + sz / m) * S);
    cell.set(q, v);
    return v;
  };
  const quad = (a, b, c, e, flip) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    if (flip) I.push(a, c, b, a, e, c);
    else I.push(a, b, c, a, c, e);
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = G[id3(i, j, k)] < 0;
    // Ordem invertida em relação ao escultor de corpos: aqui a face visível é a do lado do ar
    if (j > 0 && k > 0 && G[id3(i + 1, j, k)] < 0 !== g) quad(vert(i, j - 1, k - 1), vert(i, j, k - 1), vert(i, j, k), vert(i, j - 1, k), g);
    if (i > 0 && k > 0 && G[id3(i, j + 1, k)] < 0 !== g) quad(vert(i - 1, j, k - 1), vert(i - 1, j, k), vert(i, j, k), vert(i, j, k - 1), g);
    if (i > 0 && j > 0 && G[id3(i, j, k + 1)] < 0 !== g) quad(vert(i - 1, j - 1, k), vert(i, j - 1, k), vert(i, j, k), vert(i - 1, j, k), g);
  }
  // Fica só com paredes da caverna e o remendo do relevo em volta das aberturas
  const keep = [];
  let pos = new Float32Array(P);
  for (let t = 0; t < I.length; t += 3) {
    let X = 0, Y = 0, Z = 0;
    for (let c = 0; c < 3; c++) {
      X += pos[I[t + c] * 3] / 3;
      Y += pos[I[t + c] * 3 + 1] / 3;
      Z += pos[I[t + c] * 3 + 2] / 3;
    }
    const [k, r] = hn(X, Y, Z), dep = H(X, Z) - Y;
    if (dep < 0.7 && k > 1 + 1.7 / r) continue;
    keep.push(I[t], I[t + 1], I[t + 2]);
  }
  // Só o pedaço ligado à caverna: descarta ilhas soltas criadas pelo ruído
  const par = new Int32Array(pos.length / 3).map((_, i) => i), find = (a) => {
    while (par[a] !== a) a = par[a] = par[par[a]];
    return a;
  };
  for (let t = 0; t < keep.length; t += 3) {
    const a = find(keep[t]);
    par[find(keep[t + 1])] = a;
    par[find(keep[t + 2])] = find(a);
  }
  const cnt = new Map();
  for (const i of keep) cnt.set(find(i), (cnt.get(find(i)) || 0) + 1);
  const big = [...cnt].sort((a, b) => b[1] - a[1]).filter(([, c], i) => i === 0 || c > 900).map((e) => e[0]), ok = new Set(big);
  let idx = new Uint32Array(keep.filter((i) => ok.has(find(i))));
  const nrm = (X, Y, Z, e = 0.32) => {
    const a = F(X + e, Y, Z) - F(X - e, Y, Z), b = F(X, Y + e, Z) - F(X, Y - e, Z), c = F(X, Y, Z + e) - F(X, Y, Z - e), l = Math.hypot(a, b, c) || 1;
    return [-a / l, -b / l, -c / l];
  };
  // Simplificação com normais
  {
    const at = new Float32Array(pos.length);
    const used = new Uint8Array(pos.length / 3);
    for (const i of idx) used[i] = 1;
    for (let v = 0; v < used.length; v++) if (used[v]) at.set(nrm(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]), v * 3);
    const [ix] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 3, [0.25, 0.25, 0.25], null, Math.floor(idx.length * 0.42 / 3) * 3, 0.004, ['LockBorder']);
    const [re, c] = MeshoptSimplifier.compactMesh(ix), q = new Float32Array(c * 3), m = new Float32Array(c * 3);
    for (let v = 0; v < re.length; v++) if (re[v] < c) {
      q.set(pos.subarray(v * 3, v * 3 + 3), re[v] * 3);
      m.set(at.subarray(v * 3, v * 3 + 3), re[v] * 3);
    }
    pos = q;
    idx = ix;
    var nor = m;
  }
  const NV = pos.length / 3, out = { p: [...pos], n: [...nor], k: [], i: [...idx] };
  // Bordas do remendo afundam um dedo para o relevo cobrir a emenda
  for (let v = 0; v < NV; v++) {
    const X = pos[v * 3], Y = pos[v * 3 + 1], Z = pos[v * 3 + 2], [k, r] = hn(X, Y, Z), dep = H(X, Z) - Y;
    if (dep < 0.7 && k > 1) out.p[v * 3 + 1] -= 0.05 + 0.13 * ss(1, 1 + 1.4 / r, k);
    // Oclusão em quatro alcances ao longo da normal
    let oc = 0, wt = 0;
    for (const [e, q] of [[0.35, 0.7], [0.9, 1], [2, 1], [4, 0.8]]) {
      oc += q * cl(1 + g3(X + nor[v * 3] * e, Y + nor[v * 3 + 1] * e, Z + nor[v * 3 + 2] * e) / e);
      wt += q;
    }
    out.k.push(cl(1 - (oc / wt) * 1.15, 0.12, 1), 0, 0.5);
  }

  // ---- Chão (altura por coluna, passo de 0,5 m) ----
  const fs = 0.5, fw = Math.ceil((bb[3] - bb[0]) / fs) + 1, fh = Math.ceil((bb[5] - bb[2]) / fs) + 1, floor = new Int16Array(fw * fh).fill(-32768);
  const ceil = new Float32Array(fw * fh);
  for (let k = 0; k < fh; k++) for (let i = 0; i < fw; i++) {
    const X = bb[0] + i * fs, Z = bb[2] + k * fs, [x, z] = toLocal(d, X, Z);
    let best = null;
    for (const [a, b] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), f = a[2] + (b[2] - a[2]) * t;
      if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) > (a[3] + (b[3] - a[3]) * t) * 1.15) continue;
      if (g3(X, d.y + f + 0.9, Z) < 0 && (best === null || f > best)) best = f;
    }
    if (best === null) continue;
    let y = d.y + best + 0.9;
    while (y > bb[1] && g3(X, y, Z) < 0) y -= 0.05;
    floor[k * fw + i] = Math.round((y - d.y) * 100);
    let c = d.y + best + 0.9;
    while (c < bb[4] && g3(X, c, Z) < 0) c += 0.1;
    ceil[k * fw + i] = c;
  }
  const floorAt = (x, z) => {
    const [X, , Z] = toWorld(d, x, z), i = Math.round((X - bb[0]) / fs), k = Math.round((Z - bb[2]) / fs), f = floor[k * fw + i];
    return f === undefined || f === -32768 ? null : f / 100;
  };

  // Encosta um ponto para dentro da caverna quando a parede avançou sobre ele
  const snap = (x, z) => {
    const free = (a, b) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([u, v]) => floorAt(a + u, b + v) !== null);
    let bx = 0, bz = 0, bd = 1e9;
    for (const [a, b] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), px = a[0] + dx * t, pz = a[1] + dz * t, q = Math.hypot(x - px, z - pz);
      if (q < bd) {
        bd = q;
        bx = px;
        bz = pz;
      }
    }
    for (let t = 0; t <= 1; t += 0.04) if (free(x + (bx - x) * t, z + (bz - z) * t)) return [x + (bx - x) * t, z + (bz - z) * t];
    throw new Error(`${id}: ponto (${x},${z}) fora da caverna`);
  };
  d.glow = d.glow.map((c) => {
    if (c.s === 0) return c;
    const [x, z] = snap(c.x, c.z);
    return { ...c, x, z };
  });

  // ---- Estalactites, estalagmites, colunas e pingentes de gelo ----
  const R = new Rng(seed * 31 + 5), kind = d.look.kind, forms = [];
  const spike = (X, Y, Z, r, h, up, bend) => {
    // Cone de escorrimento com anéis irregulares; a base entra na rocha
    const seg = 7, rings = Math.max(4, Math.min(8, Math.round(h * 2.2))), v0 = out.p.length / 3, dir = up ? 1 : -1, ph = R.range(0, 6.28), col = R.next();
    for (let a = 0; a <= rings; a++) {
      const t = a / rings, y = Y + dir * (h * t - 0.28), q = (kind === 2 ? 1 - t : (1 - t) ** (up ? 0.72 : 1.05)) * (1 + 0.55 * Math.exp(-t * 7)) * (1 + 0.13 * Math.sin(t * h * 7 + ph) * (kind === 2 ? 0.4 : 1)), rr = Math.max(0.012, r * q), bx = bend[0] * t * t * h, bz = bend[1] * t * t * h;
      for (let s = 0; s < seg; s++) {
        const g = (s / seg) * 6.2832 + ph, wob = 1 + 0.16 * Math.sin(g * 2 + ph * 3 + t * 5);
        out.p.push(X + bx + Math.cos(g) * rr * wob, y, Z + bz + Math.sin(g) * rr * wob);
        const sl = (dir * r * 0.75) / Math.max(h, 0.2), l = Math.hypot(1, sl);
        out.n.push(Math.cos(g) / l, sl / l, Math.sin(g) / l);
        out.k.push(cl(0.42 + t * 0.9), 1, col);
      }
    }
    for (let a = 0; a < rings; a++) for (let s = 0; s < seg; s++) {
      const p = v0 + a * seg + s, q = v0 + a * seg + ((s + 1) % seg), u = p + seg, w2 = q + seg;
      if (up) out.i.push(p, u, q, q, u, w2);
      else out.i.push(p, q, u, q, w2, u);
    }
    if (up) forms.push([X, Y, Z, r, h]);
  };
  const dens = [0.05, 0.075, 0.13, 0.05, 0][kind], near = (x, z) => {
    let m = 9;
    for (const [a, b] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
      m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) / (a[3] + (b[3] - a[3]) * t));
    }
    return m;
  };
  for (let k = 2; k < fh - 2; k += 2) for (let i = 2; i < fw - 2; i += 2) {
    const q = k * fw + i;
    if (floor[q] === -32768 || R.next() > dens) continue;
    const X = bb[0] + (i + R.range(-0.8, 0.8)) * fs, Z = bb[2] + (k + R.range(-0.8, 0.8)) * fs, y0 = d.y + floor[q] / 100, y1 = ceil[q], hgt = y1 - y0, [x, z] = toLocal(d, X, Z);
    if (hgt < 2.7 || H(X, Z) - y1 < 1.5 || hn(X, y0 + 1, Z)[0] < 1.35) continue;
    if ((d.shafts || []).some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 1.4)) continue;
    const nr = near(x, z), free = (!d.stele || Math.hypot(x - d.stele.x, z - d.stele.z) > 3.4) && (d.glow || []).every((c) => Math.hypot(x - c.x, z - c.z) > (c.s || 0) * 0.9 + 0.9) && d.ores.every((o) => Math.hypot(x - o[1], z - o[2]) > 1.6);
    const wetF = d.water && !d.water.ice && Math.hypot(x - d.water.x, z - d.water.z) < d.water.r && y0 < d.y + d.water.y + 0.1, hot = d.trench && y0 < d.y - 4.8, b = [R.range(-0.05, 0.05), R.range(-0.05, 0.05)];
    const c = kind === 2 ? R.int(2, 5) : R.int(1, 3);
    for (let e = 0; e < c; e++) {
      const ex = X + (e ? R.range(-0.7, 0.7) : 0), ez = Z + (e ? R.range(-0.7, 0.7) : 0), h = Math.min(hgt * 0.42, R.range(0.5, 1) ** 1.6 * (kind === 2 ? 2.6 : 2.1) * (e ? 0.62 : 1)), r = h * (kind === 2 ? 0.075 : 0.13) + 0.035;
      let yc = y1 - 0.6;
      while (yc < bb[4] && g3(ex, yc, ez) < 0) yc += 0.06;
      if (yc - y0 > 2.6) spike(ex, yc, ez, r, h, false, b);
    }
    // Do chão só longe do caminho de quem anda
    if (nr > 0.62 && nr < 0.98 && free && !wetF && !hot && R.next() < (kind === 2 ? 0.25 : 0.75)) {
      const h = Math.min(hgt * 0.5, R.range(0.5, 1.9)), col = kind !== 3 && hgt < 6.5 && R.next() < 0.22;
      let yf = y0 + 0.7;
      while (yf > bb[1] && g3(X, yf, Z) < 0) yf -= 0.05;
      if (col) {
        spike(X, yf, Z, 0.42, hgt * 0.62, true, [0, 0]);
        spike(X, y1 + 0.1, Z, 0.40, hgt * 0.62, false, [0, 0]);
      } else spike(X, yf, Z, h * 0.24 + 0.08, h, true, [0, 0]);
    }
  }

  // ---- Luz assada: céu que entra pelas aberturas e brilho próprio, com três rebatidas ----
  const VS = 1.4, vo = [bb[0] - VS * 0.5, bb[1] - VS * 0.5, bb[2] - VS * 0.5], vn = [0, 1, 2].map((i) => Math.ceil((bb[i + 3] - bb[i]) / VS) + 1), VN = vn[0] * vn[1] * vn[2];
  const probe = new Int32Array(VN).fill(-1), pr = [], vi = (i, j, k) => (k * vn[1] + j) * vn[0] + i;
  for (let k = 0; k < vn[2]; k++) for (let j = 0; j < vn[1]; j++) for (let i = 0; i < vn[0]; i++) {
    let X = vo[0] + (i + 0.5) * VS, Y = vo[1] + (j + 0.5) * VS, Z = vo[2] + (k + 0.5) * VS, g = g3(X, Y, Z);
    if (g > 1.5 || Y > H(X, Z) + 2.5) continue;
    // Sonda dentro da pedra escorrega para o ar mais próximo
    for (let s = 0; s < 6 && g > -0.25; s++) {
      const e = 0.4, a = g3(X + e, Y, Z) - g3(X - e, Y, Z), b = g3(X, Y + e, Z) - g3(X, Y - e, Z), c = g3(X, Y, Z + e) - g3(X, Y, Z - e), l = Math.hypot(a, b, c) || 1, m = (g + 0.4) * 0.8;
      X -= (a / l) * m;
      Y -= (b / l) * m;
      Z -= (c / l) * m;
      g = g3(X, Y, Z);
    }
    if (g > -0.1) continue;
    probe[vi(i, j, k)] = pr.length;
    pr.push([X, Y, Z]);
  }
  const RAYS = 320, dirs = [];
  for (let i = 0; i < RAYS; i++) {
    const y = 1 - (2 * (i + 0.5)) / RAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const march = (o, D, max) => {
    let t = 0.05;
    while (t < max) {
      const X = o[0] + D[0] * t, Y = o[1] + D[1] * t, Z = o[2] + D[2] * t;
      if (X < bb[0] || X > bb[3] || Z < bb[2] || Z > bb[5] || Y > bb[4]) return Y > H(X, Z) ? [2, t] : [1, t];
      const g = g3(X, Y, Z);
      if (g >= -0.015) return [1, t];
      if (Y > H(X, Z) + 0.6) return [2, t];
      t += Math.max(0.12, -g * 0.8);
    }
    return [0, t];
  };
  const NP = pr.length, dirL = new Float32Array(NP * 4), hit = new Int32Array(NP * RAYS).fill(-1), alb = d.look.alb ? d.look.alb.slice() : d.look.tint.map((t) => t * 0.36);
  if (kind === 2) alb.forEach((_, i) => (alb[i] *= 1.9));
  const lamps = (d.glow || []).map((c) => {
    const f = floorAt(c.x, c.z) ?? 0, [X, , Z] = toWorld(d, c.x, c.z);
    return { X, Y: d.y + f + (c.y ?? c.s * 0.85 + 0.25), Z, c: c.c, s: c.s || c.p || 1.6 };
  });
  for (let q = 0; q < NP; q++) {
    const o = pr[q];
    for (let i = 0; i < RAYS; i++) {
      const D = dirs[i], [h, t] = march(o, D, 80);
      if (h === 2) dirL[q * 4 + 3] += (0.42 + 0.58 * ss(-0.2, 0.7, D[1])) / RAYS;
      else if (h === 1) {
        const m = Math.max(0, t - 0.5), X = o[0] + D[0] * m, Y = o[1] + D[1] * m, Z = o[2] + D[2] * m;
        if (d.lava && Y < d.y + d.lava.y + 0.55) {
          dirL[q * 4] += 3.6 / RAYS;
          dirL[q * 4 + 1] += 0.95 / RAYS;
          dirL[q * 4 + 2] += 0.10 / RAYS;
        }
        const a = cl(Math.floor((X - vo[0]) / VS), 0, vn[0] - 1), b = cl(Math.floor((Y - vo[1]) / VS), 0, vn[1] - 1), c = cl(Math.floor((Z - vo[2]) / VS), 0, vn[2] - 1);
        hit[q * RAYS + i] = probe[vi(a, b, c)];
      }
    }
    for (const l of lamps) {
      const D = [l.X - o[0], l.Y - o[1], l.Z - o[2]], r = Math.hypot(...D);
      if (r > 46) continue;
      const v = march(o, D.map((e) => e / r), r - 0.4 - l.s * 0.4);
      if (v[0] !== 0 && v[1] < r - 0.8 - l.s * 0.5) continue;
      const k = (l.s * l.s * 0.62) / (r * r + l.s * l.s * 0.9 + 0.4);
      for (let i = 0; i < 3; i++) dirL[q * 4 + i] += l.c[i] * k;
    }
  }
  // Volume de visão: de quais pontos se enxerga alguma abertura (fora dele o exterior nem é desenhado)
  const seeP = new Uint8Array(NP);
  for (let q = 0; q < NP; q++) {
    if (dirL[q * 4 + 3] > 0) {
      seeP[q] = 1;
      continue;
    }
    for (const h of holes) for (const s of h.see) {
      const D = [s[0] - pr[q][0], s[1] - pr[q][1], s[2] - pr[q][2]], r = Math.hypot(...D);
      if (seeP[q]) break;
      const v = march(pr[q], D.map((e) => e / r), r);
      if (v[0] === 2 || v[1] > r - 0.8) seeP[q] = 1;
    }
  }
  let L = dirL.slice();
  for (let it = 0; it < 3; it++) {
    const N = dirL.slice();
    for (let q = 0; q < NP; q++) for (let i = 0; i < RAYS; i++) {
      const h = hit[q * RAYS + i];
      if (h < 0) continue;
      for (let c = 0; c < 4; c++) N[q * 4 + c] += (L[h * 4 + c] * (c < 3 ? alb[c] : alb[1])) / RAYS;
    }
    L = N;
  }
  let LM = 0.05;
  for (let q = 0; q < NP; q++) for (let c = 0; c < 3; c++) LM = Math.max(LM, L[q * 4 + c]);
  LM = Math.min(LM, 3);
  let vol = new Float32Array(VN * 4), has = new Uint8Array(VN);
  for (let v = 0; v < VN; v++) if (probe[v] >= 0) {
    has[v] = 1;
    for (let c = 0; c < 4; c++) vol[v * 4 + c] = L[probe[v] * 4 + c];
  }
  for (let it = 0; it < 4; it++) {
    const h2 = has.slice();
    for (let k = 0; k < vn[2]; k++) for (let j = 0; j < vn[1]; j++) for (let i = 0; i < vn[0]; i++) {
      const v = vi(i, j, k);
      if (has[v]) continue;
      const s = [0, 0, 0, 0];
      let m = 0;
      for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const x = i + a, y = j + b, z = k + c;
        if (x < 0 || y < 0 || z < 0 || x >= vn[0] || y >= vn[1] || z >= vn[2] || !has[vi(x, y, z)]) continue;
        m++;
        for (let e = 0; e < 4; e++) s[e] += vol[vi(x, y, z) * 4 + e];
      }
      if (!m) continue;
      h2[v] = 1;
      for (let e = 0; e < 4; e++) vol[v * 4 + e] = s[e] / m;
    }
    has = h2;
  }
  let see = new Uint8Array(VN);
  for (let v = 0; v < VN; v++) if (probe[v] >= 0) see[v] = seeP[probe[v]];
  {
    const o = see.slice();
    for (let k = 0; k < vn[2]; k++) for (let j = 0; j < vn[1]; j++) for (let i = 0; i < vn[0]; i++) if (see[vi(i, j, k)]) for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      const x = i + a, y = j + b, z = k + c;
      if (x >= 0 && y >= 0 && z >= 0 && x < vn[0] && y < vn[1] && z < vn[2]) o[vi(x, y, z)] = 1;
    }
    see = o;
  }
  const v8 = new Uint8Array(VN * 4);
  for (let v = 0; v < VN; v++) for (let c = 0; c < 4; c++) v8[v * 4 + c] = Math.round(Math.sqrt(cl(vol[v * 4 + c] / (c < 3 ? LM : 1))) * 255);

  // ---- Blocos por célula para descarte e colisão ----
  const CELL = 15, cells = new Map(), TI = out.i;
  for (let t = 0; t < TI.length; t += 3) {
    const X = (out.p[TI[t] * 3] + out.p[TI[t + 1] * 3] + out.p[TI[t + 2] * 3]) / 3, Z = (out.p[TI[t] * 3 + 2] + out.p[TI[t + 1] * 3 + 2] + out.p[TI[t + 2] * 3 + 2]) / 3;
    let dep = 1e9;
    for (let c = 0; c < 3; c++) {
      const v = TI[t + c] * 3;
      dep = Math.min(dep, H(out.p[v], out.p[v + 2]) - out.p[v + 1]);
    }
    const k = dep < 1.5 ? 'b' + holes.reduce((b, h, i) => (Math.hypot(h.x - X, h.z - Z) < Math.hypot(holes[b].x - X, holes[b].z - Z) ? i : b), 0) : `${Math.floor((X - bb[0]) / CELL)},${Math.floor((Z - bb[2]) / CELL)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(TI[t], TI[t + 1], TI[t + 2]);
  }
  const order = [], ch = [];
  for (const [key, l] of cells) {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (const i of l) for (let c = 0; c < 3; c++) {
      a[c] = Math.min(a[c], out.p[i * 3 + c]);
      b[c] = Math.max(b[c], out.p[i * 3 + c]);
    }
    ch.push([order.length, l.length, ...a.map((v, c) => +((v + b[c]) / 2).toFixed(2)), +(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2).toFixed(2), key[0] === 'b' ? 1 : 0]);
    for (const i of l) order.push(i);
  }
  // Vértices na ordem de uso
  const re = new Int32Array(out.p.length / 3).fill(-1), ord = [];
  for (const i of order) if (re[i] < 0) {
    re[i] = ord.length;
    ord.push(i);
  }
  const N = ord.length, Q = 512, center = [(bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2, (bb[2] + bb[5]) / 2];
  const planar16 = (f, chs, n2) => {
    const o = new Uint8Array(n2 * chs * 2);
    for (let c = 0; c < chs; c++) {
      let l = 0;
      for (let i = 0; i < n2; i++) {
        const v = f(i, c) & 0xffff;
        let e = ((v - l) << 16) >> 16;
        e = ((e << 1) ^ (e >> 31)) & 0xffff;
        o[c * n2 + i] = e >> 8;
        o[n2 * chs + c * n2 + i] = e & 255;
        l = v;
      }
    }
    return o;
  }, planar8 = (f, chs, n2) => {
    const o = new Uint8Array(n2 * chs);
    for (let c = 0; c < chs; c++) {
      let l = 0;
      for (let i = 0; i < n2; i++) {
        const v = f(i, c) & 255;
        o[c * n2 + i] = (v - l) & 255;
        l = v;
      }
    }
    return o;
  };
  const maxd = Math.max(...center.map((c, i) => bb[i + 3] - c)), sc = maxd / 32000;
  void Q;
  const parts = [
    planar16((i, c) => Math.round((out.p[ord[i] * 3 + c] - center[c]) / sc), 3, N),
    planar8((i, c) => Math.round(cl(out.n[ord[i] * 3 + c], -1, 1) * 127), 3, N),
    planar8((i, c) => Math.round(cl(out.k[ord[i] * 3 + c]) * 255), 3, N),
    planar16((i) => re[order[i]], 1, order.length),
  ];
  const data = Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
  const fd = new Uint8Array(planar16((i) => floor[i], 1, floor.length)), vd = planar8((i, c) => v8[i * 4 + c], 4, VN);
  // Posições dos veios no chão real; a estela e os cristais precisam caber onde o traçado mandou
  const ores = d.ores.map(([k, x, z, s]) => {
    const [a, b] = snap(x, z), [X, , Z] = toWorld(d, a, b);
    return [k, +X.toFixed(2), +(d.y + floorAt(a, b)).toFixed(2), +Z.toFixed(2), s];
  });
  if (d.stele && floorAt(d.stele.x, d.stele.z) === null) throw new Error(`${id}: estela fora da caverna`);
  // Espessura mínima do teto: denuncia túnel furando o relevo onde não devia
  let thin = 1e9;
  for (let k = 0; k < fh; k++) for (let i = 0; i < fw; i++) if (floor[k * fw + i] !== -32768) {
    const X = bb[0] + i * fs, Z = bb[2] + k * fs;
    if (H(X, Z) - d.y - floor[k * fw + i] / 100 > 2.4 && hn(X, H(X, Z), Z)[0] > 1.15) thin = Math.min(thin, H(X, Z) - ceil[k * fw + i]);
  }
  const meta = { v: N, i: order.length, c: center.map((v) => +v.toFixed(4)), sc, bb: bb.map((v) => +v.toFixed(3)), ch, holes: holes.map(({ see: _, ...h }) => h), floor: [fw, fh, fs], vol: { n: vn, o: vo.map((v) => +v.toFixed(3)), s: VS, m: +LM.toFixed(4) }, ores, glow: d.glow.map((c) => ({ ...c, x: +c.x.toFixed(2), z: +c.z.toFixed(2), f: +(floorAt(c.x, c.z) ?? 0).toFixed(2) })), forms: forms.map((f) => f.map((v) => +v.toFixed(2))) };
  // Planta em texto para conferir o desenho (PLANTA=1)
  if (process.env.PLANTA) {
    let x0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [a, b] of segs) for (const p of [a, b]) {
      x0 = Math.min(x0, p[0] - p[3] - 1);
      x1 = Math.max(x1, p[0] + p[3] + 1);
      z1 = Math.max(z1, p[1] + p[3] + 1);
    }
    let s = '';
    for (let z = Math.ceil(z1); z >= -6; z -= 2) {
      s += String(z).padStart(4) + '|';
      for (let x = Math.floor(x0); x <= x1; x += 1) {
        const f = floorAt(x, z), mk = d.ores.some((o) => Math.hypot(o[1] - x, o[2] - z) < 0.9) ? 'o' : d.glow.some((o) => o.s && Math.hypot(o.x - x, o.z - z) < 0.9) ? '*' : d.stele && Math.hypot(d.stele.x - x, d.stele.z - z) < 0.9 ? '#' : null;
        s += f === null ? ' .' : mk ? ' ' + mk : String(Math.round(Math.abs(f))).padStart(2);
      }
      s += '\n';
    }
    console.log(id + ' x de ' + Math.floor(x0) + ' a ' + Math.floor(x1) + '\n' + s);
  }
  return {
    out: [{ name: id + '.mesh', data: new Uint8Array(data), meta }, { name: id + '.floor', data: fd }, { name: id + '.vol', data: vd }, { name: id + '.see', data: see }],
    info: `${id}: ${order.length / 3} tri / ${N} vert, ${ch.length} blocos, ${NP} sondas, luz máx ${LM.toFixed(2)}, teto mínimo ${thin.toFixed(1)} m, ${ch.filter((c) => c[6]).reduce((a, c) => a + c[1] / 3, 0)} tri de boca, visão ${Math.round((100 * seeP.reduce((a, b) => a + b, 0)) / NP)}%, aberturas ${holes.map((h) => h.r.map((r) => r.toFixed(1)).join('×')).join(' | ')} — ${((Date.now() - t0) / 1000).toFixed(1)}s`,
  };
}

if (!isMainThread) {
  const r = await bake(workerData);
  parentPort.postMessage(r);
} else {
  mkdirSync(cache, { recursive: true });
  const ask = process.argv.slice(2), todo = CAVE_IDS.filter((n) => !ask.length || ask.includes(n) || !existsSync(cache + n + '.json'));
  await Promise.all(todo.map((n) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: n });
    w.on('message', (r) => {
      writeFileSync(cache + n + '.json', JSON.stringify(r.out.map((e) => ({ ...e, data: Buffer.from(e.data).toString('base64') }))));
      console.log(r.info);
      ok();
    });
    w.on('error', no);
  })));
  const all = CAVE_IDS.flatMap((n) => JSON.parse(readFileSync(cache + n + '.json', 'utf8')).map((e) => ({ ...e, data: new Uint8Array(Buffer.from(e.data, 'base64')) })));
  console.log(writePack(root + 'assets/caves.pack', all).join('\n'));
}
