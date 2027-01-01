// Recorta a geometria de uma árvore entre duas alturas e fecha o corte com anéis de madeira.
import { BufferGeometry, BufferAttribute } from 'three';
import { LAYER } from '../render/layers.js';

const NA = 16; // pos3 nor3 uv2 cor4 mat4
// Flexibilidade (aMat.z) a partir da qual a madeira é galho; o tronco macio da bananeira tem 0.1
const BRANCH = 0.15;
export function clipTree(geo, y0, y1, o = {}) {
  const A = geo.attributes, ix = geo.index.array, P = A.position.array, N = A.normal.array, U = A.uv.array, C = A.color.array, M = A.aMat.array, out = [], ind = [], cn = A.color.normalized ? 1 / 65535 : 1;
  const rd = (i) => [P[i * 3], P[i * 3 + 1] - (o.shift || 0), P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1], C[i * 4] * cn, C[i * 4 + 1] * cn, C[i * 4 + 2] * cn, C[i * 4 + 3] * cn, M[i * 4], M[i * 4 + 1], M[i * 4 + 2], M[i * 4 + 3]];
  const map = new Map(), push = (v) => {
    out.push(v);
    return out.length - 1;
  }, vid = (i) => {
    let k = map.get(i);
    if (k === undefined) map.set(i, (k = push(rd(i))));
    return k;
  };
  const cuts = [[], []];
  const sh = o.shift || 0;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t], b = ix[t + 1], c = ix[t + 2], leaf = M[a * 4] < -0.5, branch = M[a * 4 + 2] > BRANCH;
    if (o.bare && (leaf || branch)) continue;
    const ya = P[a * 3 + 1], yb = P[b * 3 + 1], yc = P[c * 3 + 1], lo = Math.min(ya, yb, yc), hi = Math.max(ya, yb, yc);
    if (hi <= y0 || lo >= y1) continue;
    if (leaf || (lo >= y0 && hi <= y1)) {
      const m = (ya + yb + yc) / 3;
      if (leaf && (m < y0 || m > y1)) continue;
      ind.push(vid(a), vid(b), vid(c));
      continue;
    }
    let poly = [rd(a), rd(b), rd(c)];
    for (const [pl, sg, k] of [[y0 - sh, 1, 0], [y1 - sh, -1, 1]]) {
      const r = [], cut = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[1] - pl) * sg, dq = (q[1] - pl) * sg;
        if (dp >= 0) r.push(p);
        if ((dp < 0) !== (dq < 0)) {
          const f = dp / (dp - dq), v = new Array(NA);
          for (let j = 0; j < NA; j++) v[j] = p[j] + (q[j] - p[j]) * f;
          v[12] = p[12];
          r.push(v);
          cut.push(v);
        }
      }
      poly = r;
      if (cut.length === 2 && !branch) cuts[k].push(cut);
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const s = poly.map(push);
    for (let i = 1; i < s.length - 1; i++) ind.push(s[0], s[i], s[i + 1]);
  }
  // Tampas com os anéis do tronco
  const info = [null, null];
  for (const k of [0, 1]) {
    const S = cuts[k];
    if (S.length < 3) continue;
    let cx = 0, cz = 0;
    for (const [p, q] of S) {
      cx += p[0] + q[0];
      cz += p[2] + q[2];
    }
    cx /= S.length * 2;
    cz /= S.length * 2;
    let R = 0;
    for (const [p] of S) R = Math.max(R, Math.hypot(p[0] - cx, p[2] - cz));
    const y = S[0][0][1], ny = k ? 1 : -1, col = o.wood || [0.52, 0.34, 0.17];
    info[k] = { x: cx, z: cz, r: R, y };
    const v = (x, z, e) => push([x, y, z, 0, ny, 0, 0.5 + (x - cx) / (2 * R), 0.5 + (z - cz) / (2 * R), col[0] * e, col[1] * e, col[2] * e, 1, LAYER.RINGS, 1, 0, 0]);
    const c = v(cx, cz, 1);
    for (const [p, q] of S) {
      const a = v(p[0], p[2], 0.9), b = v(q[0], q[2], 0.9), up = (q[0] - cx) * (p[2] - cz) - (p[0] - cx) * (q[2] - cz);
      up * ny > 0 ? ind.push(c, a, b) : ind.push(c, b, a);
    }
  }
  const n = out.length, f = { position: 3, normal: 3, uv: 2, color: 4, aMat: 4 }, g = new BufferGeometry();
  let off = 0;
  for (const k in f) {
    const w = f[k], a = new Float32Array(n * w);
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) a[i * w + j] = out[i][off + j];
    g.setAttribute(k, new BufferAttribute(a, w));
    off += w;
  }
  g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(ind) : new Uint16Array(ind), 1));
  g.computeBoundingSphere();
  g.userData.cut = info;
  return g;
}

// Contorno do tronco (sem galhos nem folhas) em cada altura: lista de segmentos [x0, z0, x1, z1, …]
export function sliceTrunk(geo, ys) {
  const P = geo.attributes.position.array, M = geo.attributes.aMat.array, ix = geo.index.array, out = ys.map(() => []);
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]];
    if (M[v[0] * 4] < -0.5 || M[v[0] * 4 + 2] > BRANCH) continue;
    const y = v.map((k) => P[k * 3 + 1]), lo = Math.min(...y), hi = Math.max(...y);
    for (let n = 0; n < ys.length; n++) {
      if (ys[n] < lo || ys[n] >= hi) continue;
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3], ya = y[k], yb = y[(k + 1) % 3];
        if (ya > ys[n] === yb > ys[n]) continue;
        const f = (ys[n] - ya) / (yb - ya);
        out[n].push(P[a * 3] + (P[b * 3] - P[a * 3]) * f, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f);
      }
    }
  }
  return out;
}

// Onde um raio cruza o contorno: [primeira, última] distância à frente da origem, ou null
export function across(S, ox, oz, dx, dz) {
  let a = 1e9, b = -1;
  for (let i = 0; i < S.length; i += 4) {
    const ex = S[i + 2] - S[i], ez = S[i + 3] - S[i + 1], q = dx * ez - dz * ex;
    if (Math.abs(q) < 1e-9) continue;
    const px = S[i] - ox, pz = S[i + 1] - oz, u = (px * dz - pz * dx) / q, t = (px * ez - pz * ex) / q;
    if (u < -1e-3 || u > 1.001 || t < 0) continue;
    a = Math.min(a, t);
    b = Math.max(b, t);
  }
  return b < 0 ? null : [a, b];
}

// Tronco com raízes em parede (samaúma): cada parede vira uma cunha convexa por faixa de altura.
// Devolve [{ y0, y1, A, B }], com o contorno da cunha embaixo e em cima
export function trunkLobes(geo, ys, n = 60) {
  const R = sliceTrunk(geo, ys).map((S) => Array.from({ length: n }, (_, i) => across(S, 0, 0, Math.sin((i / n) * 6.28319), Math.cos((i / n) * 6.28319))?.[1] ?? 0));
  const r = R[0], w = Math.round(n / 14), out = [], at = (l, i) => {
    const q = (((i % n) + n) % n), a = (q / n) * 6.28319;
    return [Math.sin(a) * R[l][q], Math.cos(a) * R[l][q]];
  };
  const low = r.map((_, i) => i).filter((i) => {
    for (let d = 1; d <= w; d++) if (r[(i + d) % n] < r[i] || r[(i - d + n) % n] <= r[i]) return false;
    return true;
  });
  low.forEach((a, k) => {
    const b = k + 1 < low.length ? low[k + 1] : low[0] + n;
    for (let l = 0; l + 1 < ys.length; l++) {
      const A = [[0, 0]], B = [[0, 0]];
      for (let i = a; i <= b; i++) {
        A.push(at(l, i));
        B.push(at(l + 1, i));
      }
      out.push({ y0: ys[l], y1: ys[l + 1], A, B });
    }
  });
  return out;
}

// Raízes deitadas no chão: pedaços soltos da malha que não passam de um metro. Devolve cascos convexos [x, y, z, …]
export function rootHulls(geo) {
  const P = geo.attributes.position.array, M = geo.attributes.aMat.array, ix = geo.index.array, up = new Map(), of = (i) => {
    let r = up.get(i) ?? i;
    while (r !== (up.get(r) ?? r)) r = up.get(r);
    up.set(i, r);
    return r;
  };
  for (let t = 0; t < ix.length; t += 3) if (M[ix[t] * 4] > -0.5 && M[ix[t] * 4 + 2] < 0.01) for (const k of [1, 2]) up.set(of(ix[t + k]), of(ix[t]));
  const sets = new Map(), out = [];
  for (const i of up.keys()) (sets.get(of(i)) ?? sets.set(of(i), []).get(of(i))).push(i);
  for (const V of sets.values()) {
    if (V.some((i) => P[i * 3 + 1] > 1)) continue;
    // Do tronco para a ponta, em duas metades que dividem o anel do meio
    const d = V.map((i) => [Math.hypot(P[i * 3], P[i * 3 + 2]), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), n = d.length;
    for (const [a, b] of [[0, Math.ceil(n * 0.68)], [Math.floor(n * 0.32), n]]) out.push(d.slice(a, b).flatMap((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]));
  }
  return out;
}

// Centro e raio do tronco em cada altura
export function trunkProfile(geo, h, n = 12) {
  const ys = Array.from({ length: n + 1 }, (_, i) => (h * i) / n), r = [];
  for (const [i, S] of sliceTrunk(geo, ys).entries()) {
    if (S.length < 6) break;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < S.length; k += 2) {
      x0 = Math.min(x0, S[k]);
      x1 = Math.max(x1, S[k]);
      z0 = Math.min(z0, S[k + 1]);
      z1 = Math.max(z1, S[k + 1]);
    }
    r.push({ y: ys[i], x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(0.03, Math.min(x1 - x0, z1 - z0) / 2) });
  }
  return r;
}

// Superfície da madeira em volta do eixo do tronco: para cada altura e direção, até onde vai a madeira ligada a ele
// (casca, colarinho dos galhos e o começo de cada galho). Cada volta só é medida quando alguém encosta naquela altura
const VOLTA = 0.06, RAIOS = 64, TAU = Math.PI * 2;
export class Casca {
  constructor(geo, perfil) {
    this.geo = geo;
    this.P = perfil;
    this.L = new Map();
    this.F = new Map(); // triângulos de madeira por faixa de altura
    const P = geo.attributes.position.array, M = geo.attributes.aMat.array, ix = geo.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      if (M[ix[t] * 4] < -0.5) continue;
      const a = P[ix[t] * 3 + 1], b = P[ix[t + 1] * 3 + 1], c = P[ix[t + 2] * 3 + 1], e = Math.floor(Math.max(a, b, c) / VOLTA);
      for (let f = Math.floor(Math.min(a, b, c) / VOLTA); f <= e; f++) (this.F.get(f) ?? this.F.set(f, []).get(f)).push(t);
    }
  }
  centro(y) {
    const P = this.P;
    let i = 0;
    while (i < P.length - 2 && P[i + 1].y < y) i++;
    const a = P[i], b = P[i + 1] || a, f = Math.min(1, Math.max(0, (y - a.y) / Math.max(1e-3, b.y - a.y)));
    return [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f];
  }
  linha(i) {
    let l = this.L.get(i);
    if (l) return l;
    const y = i * VOLTA, P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, ix = this.geo.index.array, [cx, cz] = this.centro(y), S = [];
    for (const t of this.F.get(i) || []) {
      const o = [];
      let nx = 0, nz = 0;
      for (let k = 0; k < 3; k++) {
        const a = ix[t + k] * 3, b = ix[t + ((k + 1) % 3)] * 3, ya = P[a + 1], yb = P[b + 1];
        nx += N[a];
        nz += N[a + 2];
        if (ya > y === yb > y) continue;
        const f = (y - ya) / (yb - ya);
        o.push(P[a] + (P[b] - P[a]) * f - cx, P[a + 2] + (P[b + 2] - P[a + 2]) * f - cz);
      }
      if (o.length === 4) S.push([...o, nx, nz]);
    }
    this.L.set(i, (l = new Float32Array(RAIOS + 1)));
    for (let j = 0; j < RAIOS; j++) {
      const a = (j / RAIOS) * TAU, dx = Math.sin(a), dz = Math.cos(a), E = [];
      for (const [x0, z0, x1, z1, nx, nz] of S) {
        const ex = x1 - x0, ez = z1 - z0, q = dx * ez - dz * ex;
        if (Math.abs(q) < 1e-9) continue;
        const u = (x0 * dz - z0 * dx) / q, r = (x0 * ez - z0 * ex) / q;
        if (u >= -1e-3 && u <= 1.001 && r > 0) E.push([r, nx * dx + nz * dz > 0 ? -1 : 1]);
      }
      E.sort((p, q) => p[0] - q[0]);
      // Quantas madeiras envolvem o eixo; ao sair da última acaba o tronco, a não ser que outra comece ali mesmo
      let c = E.reduce((n, e) => n - e[1], 0), R = 0;
      for (let q = 0; q < E.length; q++) {
        c += E[q][1];
        if (E[q][1] > 0) continue;
        if (c <= 0 || q === E.length - 1) R = E[q][0];
        if (c <= 0 && !(E[q + 1]?.[0] < R + 0.04)) break;
      }
      l[j] = R;
    }
    l[RAIOS] = l[0];
    return l;
  }
  // Do eixo até a madeira na direção a (seno em x, cosseno em z) e na altura y
  raio(a, y) {
    const f = y / VOLTA, i = Math.floor(f), u = f - i, g = ((((a / TAU) % 1) + 1) % 1) * RAIOS, j = Math.min(RAIOS - 1, Math.floor(g)), w = g - j, A = this.linha(i), B = this.linha(i + 1);
    return (A[j] * (1 - w) + A[j + 1] * w) * (1 - u) + (B[j] * (1 - w) + B[j + 1] * w) * u;
  }
}
