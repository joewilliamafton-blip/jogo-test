// Construtor de malhas procedurais com cor, camada de textura e oclusão por vértice.
import { BufferGeometry, BufferAttribute, Matrix4, Vector3, Quaternion, Euler } from 'three';
import { gnoise3, fbm3, hash2 } from './noise.js';

const V = new Vector3(), VN = new Vector3(), E = new Euler();
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const xf = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s));

// Vértices da caixa chanfrada: sinal e recuo por eixo, normal e a regra da textura. Faces (24), arestas (48) e cantos (24).
const CAIXA = (() => {
  const v = [], i = [], R = Math.SQRT1_2, add = (s, k, n, a, c) => (v.push(...s, ...k, ...n, a, c), v.length / 11 - 1);
  const at = (l) => {
    const r = [0, 0, 0];
    for (const [k, q] of l) r[k] = q;
    return r;
  };
  const quad = (a, b, c, d) => i.push(a, b, c, a, c, d);
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const U = (ax + 1) % 3, V1 = (ax + 2) % 3, f = (u, w) => add(at([[ax, s], [U, u], [V1, w]]), at([[U, 1], [V1, 1]]), at([[ax, s]]), ax === 0 ? 2 : 0, ax === 1 ? 2 : 1);
    const a = f(-1, -1), c = f(1, -1), e = f(1, 1), g = f(-1, 1);
    if (s > 0) quad(a, c, e, g);
    else quad(a, g, e, c);
  }
  for (let ax = 0; ax < 3; ax++) for (const su of [1, -1]) for (const sv of [1, -1]) {
    const U = (ax + 1) % 3, V1 = (ax + 2) % 3, f = (t, k) => add(at([[ax, t], [U, su], [V1, sv]]), at([[ax, 1], [U, k], [V1, 1 - k]]), at([[U, su * R], [V1, sv * R]]), ax, k);
    const a = f(-1, 0), c = f(1, 0), e = f(1, 1), g = f(-1, 1);
    if (su * sv > 0) quad(a, g, e, c);
    else quad(a, c, e, g);
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const f = (k) => add([sx, sy, sz], [1, 1, 1].map((_, q) => (q === k ? 0 : 1)), [sx * 0.577, sy * 0.577, sz * 0.577], 0, 0), a = f(0), c = f(1), e = f(2);
    if (sx * sy * sz > 0) i.push(a, c, e);
    else i.push(a, e, c);
  }
  return { v: new Float32Array(v), i };
})();

// Raio da pedra em cada direção: relevo suave aparado por alguns planos
export function rockShape(seed, o = {}) {
  const planes = [];
  for (let i = 0; i < (o.cuts ?? 7); i++) {
    const h = hash2(i, seed, 5), a = (h & 1023) / 1023 * 6.283, y = ((h >> 10) & 1023) / 511 - 1, r = Math.sqrt(1 - y * y);
    planes.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.72 + (((h >> 20) & 255) / 255) * 0.25]);
  }
  return (d) => {
    let k = 1 + fbm3(d[0] * 1.4 + seed, d[1] * 1.4, d[2] * 1.4, 3, seed) * (o.rough ?? 0.42);
    for (const p of planes) {
      const q = d[0] * p[0] + d[1] * p[1] + d[2] * p[2];
      if (q * k > p[3]) k = p[3] / q + (k - p[3] / q) * 0.12;
    }
    return k + gnoise3(d[0] * 5 + seed, d[1] * 5, d[2] * 5, seed + 1) * 0.045;
  };
}

export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.m = [];
    this.i = [];
    this.stack = [];
    this.M = new Matrix4();
    this.set([1, 1, 1], 0);
  }
  // cor linear, camada, rugosidade, metal, brilho
  set(col, layer = this.mat?.[0] ?? 0, rough = 1, metal = 0, glow = 0) {
    this.col = col;
    this.mat = [layer, rough, metal, glow];
    return this;
  }
  push(...a) {
    this.stack.push(this.M);
    this.M = this.M.clone().multiply(a[0] instanceof Matrix4 ? a[0] : xf(...a));
    return this;
  }
  pop() {
    this.M = this.stack.pop();
    return this;
  }
  get count() {
    return this.p.length / 3;
  }
  // Entrega o que já foi desenhado e continua vazia, na mesma matriz: quem guardou esta malha numa variável segue desenhando certo
  solta() {
    const o = new Geo();
    for (const k of 'pnucmi') [o[k], this[k]] = [this[k], o[k]];
    return o;
  }
  v(x, y, z, nx, ny, nz, u, v, ao = 1, tint = 1) {
    const e = this.M.elements, c = this.col, m = this.mat, X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
    this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    this.n.push(X / l, Y / l, Z / l);
    this.u.push(u, v);
    this.c.push(c[0] * tint, c[1] * tint, c[2] * tint, ao);
    this.m.push(m[0], m[1], m[2], m[3]);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
  // Tubo ao longo de pontos. r: número, vetor ou função(t, ângulo)
  tube(pts, r, seg = 8, o = {}) {
    const n = pts.length, base = this.count, us = o.us ?? 1, vs = o.vs ?? 1;
    let N = o.up ? norm(o.up) : null, len = 0;
    for (let i = 0; i < n; i++) {
      const T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!N) N = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2];
      N = norm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]);
      const B = cross(T, N), t = i / (n - 1);
      if (i) len += Math.hypot(...sub(pts[i], pts[i - 1]));
      const r0 = typeof r === 'function' ? null : Array.isArray(r) ? r[i] : r;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2 + (o.twist || 0) * t, c = Math.cos(a), s = Math.sin(a) * (o.flat ?? 1);
        const rr = r0 ?? r(t, a);
        const nx = N[0] * c + B[0] * s, ny = N[1] * c + B[1] * s, nz = N[2] * c + B[2] * s;
        const l = Math.hypot(nx, ny, nz) || 1;
        this.v(pts[i][0] + nx * rr, pts[i][1] + ny * rr, pts[i][2] + nz * rr, nx / l, ny / l, nz / l, (j / seg) * us, (o.v0 ?? 0) + len * vs, o.ao ? o.ao(t) : 1, o.tint ? o.tint(t, a) : 1);
      }
    }
    const w = seg + 1;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * w + j;
      this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
    if (o.cap0) this.capRing(pts[0], base, seg, norm(sub(pts[0], pts[1])), true, o.capMat);
    if (o.cap1) this.capRing(pts[n - 1], base + (n - 1) * w, seg, norm(sub(pts[n - 1], pts[n - 2])), false, o.capMat);
    return this;
  }
  capRing(c, ring, seg, nr, flip, capMat) {
    const sm = this.mat, sc = this.col, im = new Matrix4().copy(this.M).invert();
    if (capMat) this.set(capMat[0], capMat[1], capMat[2] ?? 1);
    const o = this.v(c[0], c[1], c[2], ...nr, 0.5, 0.5);
    const s = this.count;
    for (let j = 0; j < seg; j++) {
      const k = (ring + j) * 3;
      V.set(this.p[k], this.p[k + 1], this.p[k + 2]).applyMatrix4(im);
      const a = (j / seg) * Math.PI * 2;
      this.v(V.x, V.y, V.z, ...nr, 0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48);
    }
    for (let j = 0; j < seg; j++) {
      const a = s + j, b = s + ((j + 1) % seg);
      if (flip) this.tri(o, b, a);
      else this.tri(o, a, b);
    }
    this.mat = sm;
    this.col = sc;
  }
  // Caixa com chanfro: o chanfro quebra a luz e evita aparência de bloco
  box(w, h, d, o = {}) {
    const b = Math.min(o.bevel ?? 0.012, w / 2.01, h / 2.01, d / 2.01), us = o.us ?? 1, ou = o.ou || 0, ov = o.ov || 0, x = w / 2, y = h / 2, z = d / 2;
    const base = this.count, e = this.M.elements, [cr, cg, cb] = this.col, [m0, m1, m2, m3] = this.mat, ao = o.ao ?? 1, nv = b > 0 ? 96 : 24, T = CAIXA.v, I = CAIXA.i, q = [0, 0, 0];
    for (let k = 0; k < nv; k++) {
      const t = k * 11, nx = T[t + 6], ny = T[t + 7], nz = T[t + 8], a = T[t + 9], c = T[t + 10];
      q[0] = T[t] * (x - T[t + 3] * b);
      q[1] = T[t + 1] * (y - T[t + 4] * b);
      q[2] = T[t + 2] * (z - T[t + 5] * b);
      this.p.push(e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]);
      const X = e[0] * nx + e[4] * ny + e[8] * nz, Y = e[1] * nx + e[5] * ny + e[9] * nz, Z = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
      this.n.push(X / l, Y / l, Z / l);
      // Faces usam os dois eixos do plano; arestas, o comprimento e a largura do chanfro
      if (k < 24) this.u.push((q[a] + ou) * us, (q[c] + ov) * us);
      else if (k < 72) this.u.push(q[a] * us, c * b * us * 2);
      else this.u.push(0, 0);
      this.c.push(cr, cg, cb, ao);
      this.m.push(m0, m1, m2, m3);
    }
    for (let k = 0, n = b > 0 ? I.length : 36; k < n; k++) this.i.push(base + I[k]);
    return this;
  }
  // Superfície de revolução: perfil [[raio, y], ...]
  lathe(prof, seg = 12, o = {}) {
    const base = this.count, n = prof.length, w = seg + 1;
    let len = 0;
    for (let i = 0; i < n; i++) {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      if (i) len += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]);
      for (let j = 0; j <= seg; j++) {
        const q = (j / seg) * (o.arc ?? Math.PI * 2) + (o.a0 ?? 0), c = Math.cos(q), s = Math.sin(q);
        this.v(prof[i][0] * c, prof[i][1], prof[i][0] * s, (dy / l) * c, -dr / l, (dy / l) * s, (j / seg) * (o.us ?? 1), len * (o.vs ?? 1), prof[i][2] ?? 1);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * w + j;
      this.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
    return this;
  }
  cyl(r0, r1, h, seg = 12, o = {}) {
    this.tube([[0, 0, 0], [0, h * 0.5, 0], [0, h, 0]], [r0, (r0 + r1) / 2, r1], seg, { cap0: true, cap1: true, us: o.us ?? 1, vs: o.vs ?? 1, capMat: o.capMat });
    return this;
  }
  // Elipsoide deformável: f(dir) -> multiplicador de raio
  ball(rx, ry, rz, seg = 12, rings = 8, f, o = {}) {
    const base = this.count, w = seg + 1, pts = [];
    for (let i = 0; i <= rings; i++) {
      const a = (i / rings) * Math.PI, y = Math.cos(a), r = Math.sin(a);
      for (let j = 0; j <= seg; j++) {
        const b = (j / seg) * Math.PI * 2, d = [Math.cos(b) * r, y, Math.sin(b) * r], k = f ? f(d) : 1;
        pts.push([d[0] * rx * k, d[1] * ry * k, d[2] * rz * k]);
      }
    }
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const k = i * w + j, p = pts[k];
      let n;
      if (f) {
        const l = pts[i * w + ((j - 1 + seg) % seg)], r = pts[i * w + ((j + 1) % seg)], u = pts[Math.max(0, i - 1) * w + j], d = pts[Math.min(rings, i + 1) * w + j];
        n = norm(cross(sub(u, d), sub(r, l)));
        if (!Number.isFinite(n[0]) || Math.hypot(...n) < 0.5 || i === 0 || i === rings) n = norm(p);
        if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = n.map((q) => -q);
      } else n = norm([p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz)]);
      this.v(...p, ...n, (j / seg) * (o.us ?? 2), (i / rings) * (o.vs ?? 1), o.ao ? o.ao(p) : 1, o.tint ? o.tint(p) : 1);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * w + j;
      if (i > 0) this.i.push(a, a + 1, a + w);
      if (i < rings - 1) this.i.push(a + 1, a + w + 1, a + w);
    }
    return this;
  }
  // Pedra irregular com faces planas parciais
  rock(rx, ry, rz, seed, detail = 12, o = {}) {
    return this.ball(rx, ry, rz, detail, Math.max(5, Math.round(detail * 0.62)), rockShape(seed, o), { us: o.us ?? 2.2, vs: o.vs ?? 1.4, ao: o.ao, tint: o.tint });
  }
  // Prisma cristalino com ponta facetada
  crystal(r, h, seg = 6, o = {}) {
    const tip = o.tip ?? 0.28, ry = h * (1 - tip), ph = o.phase ?? 0;
    const P = (j, y, k) => {
      const a = ((j + ph) / seg) * Math.PI * 2, q = r * k * (1 + 0.16 * Math.sin(j * 2.4 + ph * 5));
      return [Math.cos(a) * q, y, Math.sin(a) * q];
    };
    const T = [r * (o.lean ?? 0.12), h, r * 0.05];
    for (let j = 0; j < seg; j++) {
      const a = P(j, 0, 0.82), b = P(j + 1, 0, 0.82), c = P(j + 1, ry * (1 - 0.06 * ((j + 1) % 2)), 1), d = P(j, ry * (1 - 0.06 * (j % 2)), 1);
      const n = norm(cross(sub(d, a), sub(b, a)));
      const g = this.col, u = j * 0.37;
      const q = [this.v(...a, ...n, u, 0, o.ao0 ?? 0.45, 0.45), this.v(...b, ...n, u + 0.3, 0, o.ao0 ?? 0.45, 0.45), this.v(...c, ...n, u + 0.3, h * 0.6, 1, 1.05), this.v(...d, ...n, u, h * 0.6, 1, 1.05)];
      this.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      const m = norm(cross(sub(T, d), sub(c, d)));
      this.i.push(this.v(...d, ...m, u, h * 0.6, 1, 1.0), this.v(...T, ...m, u + 0.15, h, 1, 1.5), this.v(...c, ...m, u + 0.3, h * 0.6, 1, 1.0));
      this.col = g;
    }
    return this;
  }
  // Lâmina dupla-face (folha, pano): grade w x h com função de posição
  sheet(nu, nv, f, o = {}) {
    const base = this.count, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const w = nu + 1, r = o.rect || [0, 0, 1, 1];
    let turn = 0;
    // Dupla face: o verso tem vértices próprios, com a normal virada
    for (const q of o.two ? [1, -1] : [1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * w + i, a = P[j * w + Math.max(0, i - 1)], b = P[j * w + Math.min(nu, i + 1)], c = P[Math.max(0, j - 1) * w + i], d = P[Math.min(nv, j + 1) * w + i];
      let n = norm(cross(sub(b, a), sub(d, c)));
      if (o.normal) {
        const m = o.normal(P[k], n, i / nu, j / nv);
        turn += Math.sign(m[0] * n[0] + m[1] * n[1] + m[2] * n[2]);
        n = m;
      }
      if (q < 0) n = [-n[0], -n[1], -n[2]];
      this.v(...P[k], ...n, r[0] + (r[2] - r[0]) * (i / nu), r[1] + (r[3] - r[1]) * (j / nv), o.ao ? o.ao(i / nu, j / nv, P[k]) : 1, o.tint ? o.tint(i / nu, j / nv) : 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const m = w * (nv + 1), a = base + j * w + i + (o.two && turn < 0 ? m : 0);
      // vira: o lado que se vê é o da normal pedida, seja qual for o sentido de u e v
      if (o.vira && turn < 0) this.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      else this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      if (o.two) {
        const b = a + (turn < 0 ? -m : m);
        this.i.push(b, b + w, b + 1, b + 1, b + w, b + w + 1);
      }
    }
    return this;
  }
  add(g, M) {
    const b = this.count;
    if (M) this.push(M);
    for (let k = 0; k < g.count; k++) {
      V.set(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]).applyMatrix4(this.M);
      VN.set(g.n[k * 3], g.n[k * 3 + 1], g.n[k * 3 + 2]).transformDirection(this.M);
      this.p.push(V.x, V.y, V.z);
      this.n.push(VN.x, VN.y, VN.z);
    }
    for (const q of g.u) this.u.push(q);
    for (const q of g.c) this.c.push(q);
    for (const q of g.m) this.m.push(q);
    for (const q of g.i) this.i.push(q + b);
    if (M) this.pop();
    return this;
  }
  // Escurece vértices próximos ao chão e em cantos fechados
  groundAO(h = 0.4, k = 0.55) {
    for (let i = 0; i < this.count; i++) this.c[i * 4 + 3] *= k + (1 - k) * Math.min(1, Math.max(0, this.p[i * 3 + 1] / h));
    return this;
  }
  build(o = {}) {
    const g = new BufferGeometry(), n = new Float32Array(this.n);
    // Triângulo degenerado deixa normal nula, e normal nula vira um ponto branco estourado na tela
    for (let i = 0; i < n.length; i += 3) if (!(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2] > 1e-6)) n[i] = n[i + 2] = 0, n[i + 1] = 1;
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(n, 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 4));
    g.setAttribute('aMat', new BufferAttribute(new Float32Array(this.m), 4));
    g.setIndex(this.count > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1));
    if (!o.noBounds) {
      g.computeBoundingSphere();
      g.computeBoundingBox();
    }
    return g;
  }
}
export const srgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
export { norm, cross, sub };
