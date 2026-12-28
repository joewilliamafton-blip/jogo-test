// Recorta a geometria de uma árvore entre duas alturas e fecha o corte com anéis de madeira.
import { BufferGeometry, BufferAttribute } from 'three';
import { LAYER } from '../render/layers.js';

const NA = 16; // pos3 nor3 uv2 cor4 mat4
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
    const a = ix[t], b = ix[t + 1], c = ix[t + 2], leaf = M[a * 4] < -0.5, branch = M[a * 4 + 2] > 0.1;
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

// Centro e raio do tronco em cada altura
export function trunkProfile(geo, h, n = 12) {
  const P = geo.attributes.position.array, M = geo.attributes.aMat.array, r = [];
  for (let i = 0; i <= n; i++) {
    const y = (h * i) / n, d = h / n;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, c = 0;
    for (let v = 0; v < P.length / 3; v++) {
      if (M[v * 4] < -0.5 || M[v * 4 + 2] > 0.1 || Math.abs(P[v * 3 + 1] - y) > d * 0.75) continue;
      x0 = Math.min(x0, P[v * 3]);
      x1 = Math.max(x1, P[v * 3]);
      z0 = Math.min(z0, P[v * 3 + 2]);
      z1 = Math.max(z1, P[v * 3 + 2]);
      c++;
    }
    if (!c) break;
    r.push({ y, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(0.03, Math.min(x1 - x0, z1 - z0) / 2) });
  }
  return r;
}
