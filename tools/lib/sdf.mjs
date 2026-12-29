// Escultura por campos de distância: primitivas, malha (surface nets), simplificação, pesos de osso, UV e oclusão.
import { MeshoptSimplifier } from 'meshoptimizer';
import { gnoise3 } from '../../src/utils/noise.js';
await MeshoptSimplifier.ready;

export const sq = Math.sqrt, abs = Math.abs, mn = Math.min, mx = Math.max;
export const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ss = (a, b, x) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const smin = (a, b, k) => {
  const h = mx(k - abs(a - b), 0) / k;
  return mn(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, c, r) => sq((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r;
export const ell = (x, y, z, c, r) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = sq(a * a + b * b + d * d);
  if (k0 < 1e-6) return -mn(r[0], r[1], r[2]);
  const k1 = sq((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2);
  return (k0 * (k0 - 1)) / k1;
};
export const segT = (x, y, z, a, b) => {
  const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
  return cl(((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w));
};
export const cap = (x, y, z, a, b, ra, rb = ra) => {
  const t = segT(x, y, z, a, b);
  return sq((x - a[0] - (b[0] - a[0]) * t) ** 2 + (y - a[1] - (b[1] - a[1]) * t) ** 2 + (z - a[2] - (b[2] - a[2]) * t) ** 2) - (ra + (rb - ra) * t);
};
export const chain = (x, y, z, pts, rs, k = 0.01) => {
  let d = 1e9;
  for (let i = 0; i < pts.length - 1; i++) d = smin(d, cap(x, y, z, pts[i], pts[i + 1], rs[i], rs[i + 1]), k);
  return d;
};
export const rbox = (x, y, z, c, h, r) => {
  const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r;
  return sq(mx(a, 0) ** 2 + mx(b, 0) ** 2 + mx(d, 0) ** 2) + mn(mx(a, b, d), 0) - r;
};
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => {
  const l = sq(dot(a, a)) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const srgb = (h) => [16, 8, 0].map((s) => (((h >> s) & 255) / 255) ** 2.2);
export const mc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// Vinco de tecido: 0..1, picos finos
export const crease = (x, y, z, s = 0) => {
  const n = abs(gnoise3(x, y, z + s * 17.3));
  const c = mx(0, 1 - n * 2.6);
  return c * c;
};
export const fb = (x, y, z) => gnoise3(x, y, z) * 0.6 + gnoise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + gnoise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;

export function grad(f, x, y, z, e) {
  return [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
}

// Malha por surface nets com avaliação apenas perto da superfície
export function mesh(f, bb, h, slack = 0.012) {
  const n = [0, 1, 2].map((i) => Math.ceil((bb[i + 3] - bb[i]) / h / 8) * 8 + 1), [nx, ny, nz] = n;
  const G = new Float32Array(nx * ny * nz).fill(1), B = 8, id = (i, j, k) => (k * ny + j) * nx + i;
  const blocks = [];
  const rad = 0.5 * sq(3) * B * h + slack;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = f(bb[0] + (i + B / 2) * h, bb[1] + (j + B / 2) * h, bb[2] + (k + B / 2) * h);
    const near = abs(d) < rad;
    if (near) blocks.push([i, j, k]);
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) if (!near && G[id(a, b, c)] === 1) G[id(a, b, c)] = d < 0 ? -1 : 0.999;
  }
  const done = new Uint8Array(nx * ny * nz);
  for (const [i, j, k] of blocks) for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) {
    const q = id(a, b, c);
    if (!done[q]) {
      done[q] = 1;
      G[q] = f(bb[0] + a * h, bb[1] + b * h, bb[2] + c * h);
    }
  }
  const P = [], I = [], cell = new Map();
  const vert = (i, j, k) => {
    const q = id(i, j, k);
    let v = cell.get(q);
    if (v !== undefined) return v;
    let sx = 0, sy = 0, sz = 0, m = 0;
    const e = (a, b, c, d, u, w) => {
      const g0 = G[id(i + a, j + b, k + c)], g1 = G[id(i + d, j + u, k + w)];
      if (g0 < 0 === g1 < 0) return;
      const t = g0 / (g0 - g1);
      sx += a + (d - a) * t;
      sy += b + (u - b) * t;
      sz += c + (w - c) * t;
      m++;
    };
    for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) {
      e(0, u, w, 1, u, w);
      e(u, 0, w, u, 1, w);
      e(u, w, 0, u, w, 1);
    }
    if (!m) return -1;
    v = P.length / 3;
    P.push(bb[0] + (i + sx / m) * h, bb[1] + (j + sy / m) * h, bb[2] + (k + sz / m) * h);
    cell.set(q, v);
    return v;
  };
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) I.push(a, c, b, a, d, c);
    else I.push(a, b, c, a, c, d);
  };
  for (const [bi, bj, bk] of blocks) for (let k = bk; k < bk + B; k++) for (let j = bj; j < bj + B; j++) for (let i = bi; i < bi + B; i++) {
    const g = G[id(i, j, k)] < 0;
    if (j > 0 && k > 0 && G[id(i + 1, j, k)] < 0 !== g) quad(vert(i, j - 1, k - 1), vert(i, j, k - 1), vert(i, j, k), vert(i, j - 1, k), !g);
    if (i > 0 && k > 0 && G[id(i, j + 1, k)] < 0 !== g) quad(vert(i - 1, j, k - 1), vert(i - 1, j, k), vert(i, j, k), vert(i, j, k - 1), !g);
    if (i > 0 && j > 0 && G[id(i, j, k + 1)] < 0 !== g) quad(vert(i - 1, j - 1, k), vert(i, j - 1, k), vert(i, j, k), vert(i - 1, j, k), !g);
  }
  // Encosta os vértices na superfície exata
  const p = new Float32Array(P), e = h * 0.3;
  for (let it = 0; it < 2; it++) for (let v = 0; v < p.length; v += 3) {
    const d = f(p[v], p[v + 1], p[v + 2]), g = grad(f, p[v], p[v + 1], p[v + 2], e), l = (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / (4 * e * e);
    if (l < 0.05) continue;
    const s = cl(d / l, -h * 0.6, h * 0.6) / (2 * e);
    p[v] -= g[0] * s;
    p[v + 1] -= g[1] * s;
    p[v + 2] -= g[2] * s;
  }
  return { p, i: new Uint32Array(I) };
}

export function normals(f, p, e) {
  const n = new Float32Array(p.length);
  for (let v = 0; v < p.length; v += 3) n.set(norm(grad(f, p[v], p[v + 1], p[v + 2], e)), v);
  return n;
}

export function simplify(m, n, tris, err = 0.02, extra, lock = false) {
  const nv = m.p.length / 3, st = extra ? 6 : 3, at = new Float32Array(nv * st);
  for (let v = 0; v < nv; v++) {
    at.set(n.subarray(v * 3, v * 3 + 3), v * st);
    if (extra) at.set(extra.subarray(v * 3, v * 3 + 3), v * st + 3);
  }
  const w = extra ? [0.35, 0.35, 0.35, 0.8, 0.8, 0.8] : [0.35, 0.35, 0.35];
  const [ix] = MeshoptSimplifier.simplifyWithAttributes(m.i, m.p, 3, at, st, w, null, tris * 3, err, lock ? ['Prune', 'LockBorder'] : ['Prune']);
  const [re, cnt] = MeshoptSimplifier.compactMesh(ix);
  const p = new Float32Array(cnt * 3), q = new Float32Array(cnt * 3);
  for (let v = 0; v < nv; v++) if (re[v] < cnt) {
    p.set(m.p.subarray(v * 3, v * 3 + 3), re[v] * 3);
    q.set(n.subarray(v * 3, v * 3 + 3), re[v] * 3);
  }
  return { p, n: q, i: ix };
}

// Corta a malha exatamente onde `r` troca de sinal: borda limpa entre pele e pelo. t marca os triângulos de dentro
function split(s, f, r, h) {
  const P = Array.from(s.p), N = Array.from(s.n), V = [], I = [], T = [], em = new Map(), e = h * 0.45;
  for (let v = 0; v < P.length; v += 3) V.push(r(P[v], P[v + 1], P[v + 2]));
  const at = (a, b) => {
    const k = a < b ? a * 1048576 + b : b * 1048576 + a;
    let q = em.get(k);
    if (q !== undefined) return q;
    const A = P.slice(a * 3, a * 3 + 3), B = P.slice(b * 3, b * 3 + 3), neg = V[a] < 0;
    let lo = 0, hi = 1, p;
    for (let i = 0; i < 16; i++) {
      const m = (lo + hi) / 2;
      p = lp(A, B, m);
      if (r(...p) < 0 === neg) lo = m;
      else hi = m;
    }
    for (let i = 0; i < 3; i++) {
      const g = grad(f, ...p, e), l = dot(g, g) / (4 * e * e);
      if (l > 0.05) p = add(p, g, -f(...p) / l / (2 * e));
    }
    q = P.length / 3;
    em.set(k, q);
    P.push(...p);
    N.push(...norm(grad(f, ...p, e)));
    V.push(0);
    return q;
  };
  const len = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  for (let t = 0; t < s.i.length; t += 3) {
    const q = [s.i[t], s.i[t + 1], s.i[t + 2]], g = q.map((v) => V[v] < 0), c = g[0] + g[1] + g[2];
    if (c === 0 || c === 3) {
      I.push(...q);
      T.push(c ? 1 : 0);
      continue;
    }
    const k = g.findIndex((x) => x === (c === 1)), a = q[k], b = q[(k + 1) % 3], d = q[(k + 2) % 3], u = at(a, b), w = at(a, d), i = g[k] ? 1 : 0;
    I.push(a, u, w);
    if (len(u, d) < len(b, w)) I.push(u, b, d, u, d, w);
    else I.push(u, b, w, b, d, w);
    T.push(i, 1 - i, 1 - i);
  }
  return { p: new Float32Array(P), n: new Float32Array(N), i: I, t: T, r: V };
}

// Abre um furo de contorno exato na malha ainda densa: na simplificada, triângulos grandes deixariam a borda reta
function pierce(m, o) {
  const q = split({ p: m.p, n: normals(o.f, m.p, o.h * 0.45), i: m.i }, o.f, o.hole, o.h), I = [];
  for (let t = 0; t < q.i.length; t += 3) if (!q.t[t / 3]) I.push(q.i[t], q.i[t + 1], q.i[t + 2]);
  return { p: q.p, i: Uint32Array.from(I) };
}

// Modelo completo: partes com função, pintura e ossos
export class Model {
  constructor(bones) {
    this.bones = bones; // [{ n, p (pai), at: [x,y,z], to: [x,y,z], r }]
    this.id = Object.fromEntries(bones.map((b, i) => [b.n, i]));
    this.parts = [];
  }
  // o: { f, bb, h, tris:[lod0,lod1], paint(p,n,r)->[cor, camada, rug, metal, brilho], bones:[nomes]|fn, head, uv }
  // o.cut { r(x,y,z), lift(r), uv }: região recortada na mesma malha (barba, cabelo raspado) e quanto ela salta
  // o.firm(x,y,z): 0..1, quanto o ponto fica preso só ao primeiro osso (o crânio não estica com o pescoço)
  // o.hole(x,y,z) < 0: abertura com borda exata, para outra peça ocupar o lugar. o.occ: campo usado só na oclusão
  sdf(o) {
    this.parts.push(o);
    return this;
  }
  // geo: Geo já no espaço do modelo
  geo(g, o) {
    this.parts.push({ ...o, g });
    return this;
  }
  weights(x, y, z, names, pw = 6) {
    const l = [];
    for (const nm of names) {
      const i = this.id[nm], b = this.bones[i];
      if (!b) throw new Error('osso? ' + nm);
      const d = mx(1e-4, cap(x, y, z, b.at, b.to, 0)) / b.r;
      l.push([i, d ** -pw]);
    }
    l.sort((a, b) => b[1] - a[1]);
    const t = l.slice(0, 4), s = t.reduce((a, b) => a + b[1], 0);
    return t.map(([i, w]) => [i, w / s]);
  }
  frame(i) {
    const b = this.bones[i], y = norm(sub(b.to, b.at)), x = norm(cross(y, abs(y[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]));
    return [x, y, cross(x, y)];
  }
  build(lod) {
    const out = [], solids = this.parts.filter((p) => p.f && !p.soft);
    for (const o of this.parts) {
      let m;
      if (o.g) {
        const g = o.g, V = g.p.length / 3;
        if (lod ? o.skip : o.only) continue; // skip: só de perto; only: só de longe
        m = { p: Float32Array.from(g.p), n: Float32Array.from(g.n), i: Uint32Array.from(g.i), u: Float32Array.from(g.u), c: new Float32Array(V * 4), m: Float32Array.from(g.m) };
        m.c.set(g.c);
      } else {
        o.raw ??= o.hole ? pierce(mesh(o.f, o.bb, o.h, o.slack), o) : mesh(o.f, o.bb, o.h, o.slack);
        o.rn ??= normals(o.f, o.raw.p, o.h * (o.ne ?? 0.45));
        let ex = null;
        if (o.keepColor) {
          ex = new Float32Array(o.raw.p.length);
          for (let v = 0; v < ex.length; v += 3) ex.set(o.paint([o.raw.p[v], o.raw.p[v + 1], o.raw.p[v + 2]], [o.rn[v], o.rn[v + 1], o.rn[v + 2]])[0].map((c) => sq(c)), v);
        }
        let s = simplify(o.raw, o.rn, o.tris[lod] ?? o.tris[0], o.err ?? 0.03, ex, !!o.hole);
        if (o.cut) s = split(s, o.f, o.cut.r, o.h);
        // Remove o que fica enterrado em outras partes
        const dead = new Uint8Array(s.p.length / 3), bury = o.bury ?? 0.014;
        for (let v = 0; v < dead.length; v++) {
          for (const q of solids) if (q !== o && q.f(s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2]) < -bury) {
            dead[v] = 1;
            break;
          }
        }
        const keep = [], tag = [], R = [];
        for (let t = 0; t < s.i.length; t += 3) if (!(dead[s.i[t]] && dead[s.i[t + 1]] && dead[s.i[t + 2]])) {
          keep.push(s.i[t], s.i[t + 1], s.i[t + 2]);
          tag.push(s.t ? s.t[t / 3] : 0);
        }
        // UV por projeção no referencial do osso dominante, duplicando vértices nas emendas
        const V = s.p.length / 3, dom = new Int16Array(V), map = new Map(), P = [], N = [], UU = [], I = [];
        for (let v = 0; v < V; v++) dom[v] = o.uvBone ? this.id[o.uvBone] : this.weights(s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2], typeof o.bones === 'function' ? o.bones([s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2]]) : o.bones)[0][0];
        for (let t = 0; t < keep.length; t += 3) {
          const F = this.frame(dom[keep[t]]), nn = [0, 0, 0], g = tag[t / 3], us = (g && o.cut.uv) || (o.uv ?? 3);
          for (let c = 0; c < 3; c++) for (let a = 0; a < 3; a++) nn[a] += s.n[keep[t + c] * 3 + a];
          const ax = Math.abs(dot(nn, F[0])), az = Math.abs(dot(nn, F[2])), ay = Math.abs(dot(nn, F[1])) * 0.8, pj = ay > ax && ay > az ? 1 : ax > az ? 0 : 2;
          for (let c = 0; c < 3; c++) {
            const v = keep[t + c], key = (v * 192 + dom[keep[t]] * 3 + pj) * 2 + g;
            let q = map.get(key);
            if (q === undefined) {
              q = P.length / 3;
              map.set(key, q);
              const up = g ? o.cut.lift(s.r[v]) : 0, w = [0, 1, 2].map((a) => s.p[v * 3 + a] + s.n[v * 3 + a] * up), l = [dot(w, F[0]), dot(w, F[1]), dot(w, F[2])];
              P.push(...w);
              N.push(s.n[v * 3], s.n[v * 3 + 1], s.n[v * 3 + 2]);
              R.push(g ? s.r[v] : undefined);
              UU.push((pj === 0 ? l[2] : l[0]) * us, (pj === 1 ? l[2] : l[1]) * us);
            }
            I.push(q);
          }
        }
        const nV = P.length / 3;
        m = { p: new Float32Array(P), n: new Float32Array(N), i: new Uint32Array(I), u: new Float32Array(UU), c: new Float32Array(nV * 4), m: new Float32Array(nV * 4) };
        for (let v = 0; v < nV; v++) {
          const q = o.paint([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], R[v]);
          m.c.set([...q[0], 1], v * 4);
          m.m.set([q[1], q[2] ?? 1, q[3] ?? 0, q[4] ?? 0], v * 4);
        }
      }
      // Oclusão pelo campo de todas as partes
      const V = m.p.length / 3, J = new Uint8Array(V * 4), W = new Uint8Array(V * 4);
      for (let v = 0; v < V; v++) {
        const x = m.p[v * 3], y = m.p[v * 3 + 1], z = m.p[v * 3 + 2], n = [m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2]];
        let oc = 0, wt = 0;
        const S = this.scale ?? 1;
        for (const [h, w] of [[0.012, 0.8], [0.03, 1], [0.065, 0.9], [0.12, 0.6]]) {
          const H = h * S;
          let d = H;
          for (const q of solids) d = mn(d, (q.occ || q.f)(x + n[0] * H, y + n[1] * H, z + n[2] * H));
          oc += w * cl((H - d) / H);
          wt += w;
        }
        m.c[v * 4 + 3] *= cl(1 - (oc / wt) * 1.25, 0.16, 1);
        const b = typeof o.bones === 'function' ? o.bones([x, y, z]) : o.bones;
        let w = b.length === 1 ? [[this.id[b[0]], 1]] : this.weights(x, y, z, b, o.pw);
        const firm = o.firm ? o.firm(x, y, z) : 0;
        if (firm > 0) {
          const f = this.id[b[0]];
          w = w.map(([i, k]) => [i, k * (1 - firm) + (i === f ? firm : 0)]).filter((q) => q[1] > 0.002);
        }
        if (w.some((q) => q[0] === undefined)) throw new Error('osso? ' + b);
        let s = 0;
        w.forEach(([i, k], a) => {
          J[v * 4 + a] = i;
          W[v * 4 + a] = Math.round(k * 255);
          s += W[v * 4 + a];
        });
        W[v * 4] += 255 - s;
      }
      if (process.env.STATS) console.log(lod, o.name || (o.g ? 'geo ' + o.bones : 'sdf ' + (Array.isArray(o.bones) ? o.bones.slice(0, 2) : 'fn') + ' ' + o.tris), m.i.length / 3);
      out.push({ ...m, J, W, head: !!o.head, order: o.head ? 1 : 0 });
    }
    out.sort((a, b) => a.order - b.order);
    // Junta tudo
    let V = 0, T = 0, body = 0;
    for (const m of out) {
      V += m.p.length / 3;
      T += m.i.length;
      if (!m.head) body += m.i.length;
    }
    const R = { p: new Float32Array(V * 3), n: new Float32Array(V * 3), u: new Float32Array(V * 2), c: new Float32Array(V * 4), m: new Float32Array(V * 4), J: new Uint8Array(V * 4), W: new Uint8Array(V * 4), i: new Uint32Array(T), body };
    let v = 0, t = 0;
    for (const m of out) {
      R.p.set(m.p, v * 3);
      R.n.set(m.n, v * 3);
      R.u.set(m.u, v * 2);
      R.c.set(m.c, v * 4);
      R.m.set(m.m, v * 4);
      R.J.set(m.J, v * 4);
      R.W.set(m.W, v * 4);
      for (const i of m.i) R.i[t++] = i + v;
      v += m.p.length / 3;
    }
    return R;
  }
}

const split16 = (a) => {
  const o = new Uint8Array(a.length * 2);
  for (let i = 0; i < a.length; i++) {
    const v = a[i] & 0xffff;
    o[i] = v >> 8;
    o[a.length + i] = v & 255;
  }
  return o;
};
// Planariza em canais com delta em relação ao vértice anterior
function planar(a, ch, bits) {
  const n = a.length / ch, o = bits === 16 ? new Int32Array(a.length) : new Uint8Array(a.length);
  for (let c = 0; c < ch; c++) {
    let l = 0;
    for (let i = 0; i < n; i++) {
      const v = a[i * ch + c];
      let d = v - l;
      if (bits === 16) {
        d = (d << 16) >> 16;
        d = ((d << 1) ^ (d >> 31)) & 0xffff;
      } else d &= 255;
      o[c * n + i] = d;
      l = v;
    }
  }
  return bits === 16 ? split16(o) : o;
}
export function encode(name, R, model) {
  // Ordena vértices pela primeira aparição no índice: melhora cache e compressão
  const nv = R.p.length / 3, re = new Int32Array(nv).fill(-1), ord = [];
  for (const i of R.i) if (re[i] < 0) {
    re[i] = ord.length;
    ord.push(i);
  }
  const V = ord.length, pick = (a, ch, f) => {
    const o = new Int32Array(V * ch);
    ord.forEach((s, d) => {
      for (let c = 0; c < ch; c++) o[d * ch + c] = Math.round(f(a[s * ch + c], c));
    });
    return o;
  };
  let S = 0;
  for (const v of R.p) S = mx(S, abs(v));
  let US = 0.5;
  for (const v of R.u) US = mx(US, abs(v));
  const ix = new Int32Array(R.i.length);
  let l = 0;
  for (let i = 0; i < ix.length; i++) {
    const v = re[R.i[i]];
    ix[i] = v - l;
    l = v;
  }
  const zig = ix.map((d) => ((d << 1) ^ (d >> 31)) & 0xffff);
  const cat = (...a) => {
    const o = new Uint8Array(a.reduce((s, b) => s + b.length, 0));
    let k = 0;
    for (const b of a) {
      o.set(b, k);
      k += b.length;
    }
    return o;
  };
  const data = cat(
    planar(pick(R.p, 3, (v) => (v / S) * 32767), 3, 16),
    planar(pick(R.n, 3, (v) => v * 127), 3, 8),
    planar(pick(R.u, 2, (v) => (v / US) * 32767), 2, 16),
    planar(pick(R.c, 4, (v, c) => (c === 3 ? cl(v) : sq(cl(v))) * 255), 4, 8),
    planar(pick(R.m, 4, (v, c) => (c === 0 ? v : c === 1 ? v * 100 : c === 2 ? v * 255 : v * 25)), 4, 8),
    planar(pick(R.J, 4, (v) => v), 4, 8),
    planar(pick(R.W, 4, (v) => v), 4, 8),
    split16(zig),
  );
  return { name, data, meta: { v: V, i: R.i.length, body: R.body, S, US, bones: model.bones.map((b) => [b.n, b.p ? model.id[b.p] : -1, ...b.at.map((x) => +x.toFixed(5))]), pts: model.pts || null } };
}
