// Destroços do voo 417: três seções da fuselagem, asas, motores e o rastro de bagagem até a água.
import { C, L, TAU, srgb, vnoise2 } from './kit.js';
import { dRect } from './decals.js';
import { gnoise2 } from '../../utils/noise.js';

const D = Math.PI / 180;
export const R0 = 1.95, FL = -0.62, PITCH = 0.86; // raio da fuselagem, altura do piso e passo entre poltronas
const A = [-90, -72, -54, -38, -24, -10, 4.5, 16, 30, 45, 60, 75, 90, 105, 120, 135, 150, 164, 175.5, 190, 204, 218, 234, 252, 270].map((d) => d * D);
const NA = A.length - 1, isWin = (i) => i === 6 || i === 17;
export const PRIMER = srgb(0x848f4c), PANEL = srgb(0xcfcabb), VINYL = srgb(0x3a3d40);
const CARPET = srgb(0x27404a), SEAT = srgb(0x2c4a5c), SEAT2 = srgb(0x24596a);
export const skinCol = (i) => (i === 5 || i === 18 ? C.orange : i === 4 || i === 19 || i === 3 || i === 20 ? C.teal : i < 3 || i > 20 ? C.metal : C.white);

// Quadrilátero com a ordem dos vértices corrigida pela normal
export function face(g, a, b, c, d) {
  const p = g.p, n = g.n, P = (i, k) => p[i * 3 + k], u = [0, 1, 2].map((k) => P(b, k) - P(a, k)), v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
  const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0];
  if (x * n[a * 3] + y * n[a * 3 + 1] + z * n[a * 3 + 2] >= 0) d === undefined ? g.tri(a, b, c) : g.quad(a, b, c, d);
  else d === undefined ? g.tri(a, c, b) : g.quad(a, d, c, b);
}
// Perfil 2D (x, y) extrudado em z
export function extrude(g, poly, z0, z1, us = 0.5, caps = true) {
  const n = poly.length;
  let len = 0, ar = 0;
  for (let i = 0; i < n; i++) ar += poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1];
  const s = ar > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (dy / l) * s, ny = (-dx / l) * s;
    face(g, g.v(a[0], a[1], z0, nx, ny, 0, z0 * us, len * us), g.v(b[0], b[1], z0, nx, ny, 0, z0 * us, (len + l) * us), g.v(b[0], b[1], z1, nx, ny, 0, z1 * us, (len + l) * us), g.v(a[0], a[1], z1, nx, ny, 0, z1 * us, len * us));
    len += l;
  }
  if (caps) for (const [z, k] of [[z0, -1], [z1, 1]]) {
    const c = poly.map((p) => g.v(p[0], p[1], z, 0, 0, k, p[0] * us, p[1] * us));
    for (let i = 1; i < n - 1; i++) face(g, c[0], c[i], c[i + 1]);
  }
}

// Casca da fuselagem em tiras longitudinais. rad(z, ang) -> [raio, centroY]; dir 1 = para fora, −1 = para dentro
export function shell(S, o) {
  const g = o.g || S.g, { Z, rad, dir = 1, i0 = 0, i1 = NA } = o, us = o.us ?? 0.5;
  const P = (a, j) => {
    const z = Z[j] + (j === 0 && o.j0 ? o.j0(a) : j === Z.length - 1 && o.j1 ? o.j1(a) : 0), [r, cy] = rad(z, a);
    return [Math.cos(a) * r, cy + Math.sin(a) * r, z];
  };
  for (let i = i0; i < i1; i++) {
    g.set(o.col(i), o.layer ?? L.PAINT, o.rough ?? 0.62, o.metal ?? 0.12);
    const ids = [];
    for (let j = 0; j < Z.length; j++) for (const a of [A[i], A[i + 1]]) {
      const p = P(a, j), q = P(a, Math.min(Z.length - 1, j + 1)), r = P(a, Math.max(0, j - 1)), tz = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], ta = [-Math.sin(a), Math.cos(a), 0];
      let n = [ta[1] * tz[2] - ta[2] * tz[1], ta[2] * tz[0] - ta[0] * tz[2], ta[0] * tz[1] - ta[1] * tz[0]];
      const l = Math.hypot(...n) || 1;
      n = n.map((v) => (v / l) * dir);
      const e = Math.min(Math.abs(p[2] - Z[0]), Math.abs(p[2] - Z[Z.length - 1])), soot = o.soot ? 1 - o.soot * Math.exp(-e * 1.3) * (0.5 + vnoise2(a * 2.4, p[2] * 1.1, 9)) : 1;
      ids.push(g.v(...p, ...n, p[2] * us, a * R0 * us, dir < 0 ? 0.62 : 1, Math.max(0.12, soot) * (0.9 + 0.2 * vnoise2(a * 5, p[2] * 0.8, 31))));
    }
    for (let j = 0; j < Z.length - 1; j++) if (!o.skip?.(i, j)) face(g, ids[j * 2], ids[j * 2 + 1], ids[j * 2 + 3], ids[j * 2 + 2]);
  }
}
const cyl = (r) => () => [r, 0];
// Borda rasgada determinística
const jag = (seed, k = 0.42) => (a) => (gnoise2(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2, seed) * 1.5 + gnoise2(Math.cos(a) * 6 + seed, Math.sin(a) * 6, seed + 4) * 0.7) * k;

export function seat(S, x, z, o = {}) {
  S.push(x, FL + (o.dy || 0), z, o.rx || 0, o.ry || 0, o.rz || 0);
  const g = S.g, col = o.col || SEAT;
  for (const s of [-0.245, 0.245]) {
    g.set(col, L.CLOTH, 1).push(s, 0.40, 0.02, -0.06, 0, 0).box(0.455, 0.13, 0.46, { bevel: 0.05, us: 4.2, ou: x + s }).pop();
    g.push(s, 0.78, -0.27, -0.16, 0, 0).box(0.455, 0.70, 0.12, { bevel: 0.05, us: 4.2, ov: z }).pop();
    g.set(SEAT2, L.CLOTH, 1).push(s, 1.13, -0.335, -0.16, 0, 0).box(0.34, 0.20, 0.13, { bevel: 0.045, us: 4.2 }).pop();
    g.set(C.cream, L.CLOTH, 1).push(s, 1.18, -0.262, -0.16, 0, 0).box(0.28, 0.16, 0.012, { bevel: 0.004, us: 6 }).pop();
    g.set(VINYL, L.PLASTIC, 0.8).push(s, 0.70, -0.355, -0.16, 0, 0).box(0.38, 0.26, 0.018, { bevel: 0.006 }).pop();
  }
  for (const s of [-0.49, 0, 0.49]) g.set(VINYL, L.PLASTIC, 0.7).push(s, 0.60, -0.02).box(0.045, 0.045, 0.40, { bevel: 0.015 }).pop().push(s, 0.47, -0.16).box(0.035, 0.24, 0.10, { bevel: 0.01 }).pop();
  for (const s of [-0.34, 0.34]) g.set(C.metalD, L.RUST, 0.5, 0.8).push(s, 0.17, -0.02).box(0.05, 0.34, 0.36, { bevel: 0.012 }).pop();
  S.push(0, 0.24, 0.02).cb(0.5, 0.24, 0.26, { mat: 'cloth' }).pop();
  S.push(0, 0.78, -0.30, -0.16, 0, 0).cb(0.5, 0.46, 0.08, { mat: 'cloth', thin: true }).pop();
  S.pop();
}
export function mask(S, x, y, z, len) {
  const g = S.g, k = S.r.range(-0.05, 0.05);
  g.set(C.cream, L.PLASTIC, 0.6).tube([[x, y, z], [x + k * 0.4, y - len * 0.5, z + 0.01], [x + k, y - len, z]], 0.005, 4);
  g.set(C.yellow, L.PLASTIC, 0.6).push(x + k, y - len - 0.09, z, S.r.range(-0.3, 0.3), 0, S.r.range(-0.3, 0.3)).lathe([[0.012, 0.09], [0.034, 0.075], [0.046, 0.0], [0.042, 0.0], [0.028, 0.068]], 9).pop();
}
export function bin(S, s, z0, z1, open) {
  const g = S.g, P = [[0.90, 0.98], [1.58, 0.90], [1.52, 1.06], [1.28, 1.34], [0.86, 1.40]].map(([x, y]) => [x * s, y]);
  g.set(PANEL, L.PLASTIC, 0.8);
  if (!open) {
    extrude(g, P, z0 + 0.01, z1 - 0.01, 0.4);
    g.set(C.metalD, L.RUST, 0.4, 0.9).push(s * 0.875, 1.08, (z0 + z1) / 2).box(0.02, 0.035, 0.14, { bevel: 0.006 }).pop();
  } else {
    const t = 0.02;
    extrude(g, [P[0], P[1], [P[1][0], P[1][1] + t], [P[0][0], P[0][1] + t]], z0 + 0.01, z1 - 0.01, 0.4);
    extrude(g, [P[3], P[4], [P[4][0], P[4][1] - t], [P[3][0], P[3][1] - t]], z0 + 0.01, z1 - 0.01, 0.4);
    for (const z of [z0 + 0.01, z1 - 0.03]) extrude(g, P, z, z + 0.02, 0.4);
    g.push(s * 0.86, 1.40, (z0 + z1) / 2, 0, 0, s * 1.15).push(0, -0.21, 0).box(0.022, 0.42, z1 - z0 - 0.03, { bevel: 0.008, us: 0.4 }).pop().pop();
  }
}
// Mala modelada; também usada como recipiente
export function suitcase(g, w, h, d, col, o = {}) {
  g.set(col, o.layer ?? L.PLASTIC, 0.7).push(0, h / 2, 0).box(w, h, d, { bevel: 0.035, us: 1 });
  g.set(col.map((v) => v * 0.6), L.PLASTIC, 0.8);
  for (let i = -2; i <= 2; i++) if (!o.soft) g.push((i * w) / 5.6, 0, 0).box(0.02, h + 0.012, d + 0.012, { bevel: 0.006 }).pop();
  g.set(C.metalD, L.RUST, 0.4, 0.9);
  g.pop();
  g.set(C.black, L.PLASTIC, 0.6).tube([[-0.09, h * 0.5, d / 2], [-0.08, h * 0.5, d / 2 + 0.04], [0.08, h * 0.5, d / 2 + 0.04], [0.09, h * 0.5, d / 2]], 0.011, 6);
}

// Seção cilíndrica. o: { n: fileiras, torn0, torn1, seats, noWin, noBin, seed, whole: intacta, como antes do acidente }
export function* cabin(S, o) {
  const len = o.n * PITCH, z0 = -len / 2, z1 = len / 2, Z = [z0], R = S.r, g = S.g;
  for (let i = 0; i < o.n; i++) Z.push(z0 + i * PITCH + 0.305, z0 + i * PITCH + 0.555, z0 + (i + 1) * PITCH);
  const wz = (j) => j % 3 === 1, noWin = o.noWin || [], j0 = o.torn0 ? jag(o.seed, 0.5) : null, j1 = o.torn1 ? jag(o.seed + 7, 0.5) : null;
  const door = o.door, hole = (i, j) => (isWin(i) && wz(j) && !noWin.includes((j / 3) | 0)) || (door && j >= door[1] * 3 && j < door[1] * 3 + 3 && (door[0] > 0 ? i >= 4 && i <= 9 : i >= 14 && i <= 19)) || o.gone?.(i, j);
  shell(S, { Z, rad: cyl(R0), col: skinCol, skip: hole, j0, j1, soot: o.whole ? 0 : o.soot ?? 0.75 });
  yield;
  // Forro interno: termina antes do rasgo e deixa cavernas à mostra
  const a = o.torn0 ? 0.55 : 0, b = o.torn1 ? 0.55 : 0, Zi = Z.filter((z) => z >= z0 + a && z <= z1 - b), off = Z.indexOf(Zi[0]);
  shell(S, { Z: Zi, rad: cyl(1.82), dir: -1, i0: 4, i1: 20, col: (i) => (i >= 9 && i <= 14 ? C.white : PANEL), layer: o.whole ? L.PLASTIC : L.PAINT, rough: 0.95, metal: 0, us: o.whole ? 1.3 : 0.62, skip: (i, j) => hole(i, j + off), soot: o.whole ? 0 : 0.55 });
  shell(S, { Z: [z0, ...Z.filter((z) => z > z0 && z < z1), z1], rad: cyl(1.925), dir: -1, col: () => PRIMER, layer: L.PAINT, rough: 0.9, metal: 0.1, skip: (i, j) => hole(i, j) || (Z[j] > z0 + a + 0.9 && Z[j] < z1 - b - 0.9), j0, j1 });
  yield;
  // Molduras e vidros das janelas
  for (let r = 0; r < o.n; r++) if (!noWin.includes(r)) for (const s of [1, -1]) {
    if (door && door[1] === r && door[0] === s) continue;
    const zc = z0 + r * PITCH + 0.43, i = s > 0 ? 6 : 17, y0 = Math.sin(A[6]), y1 = Math.sin(A[7]), X = (R1, y) => s * Math.sqrt(R1 * R1 - (y * R1) ** 2), hz = 0.125;
    const c = [[y0, -hz], [y0, hz], [y1, hz], [y1, -hz]];
    g.set(PANEL, L.PLASTIC, 0.8);
    for (let k = 0; k < 4; k++) {
      const [ya, za] = c[k], [yb, zb] = c[(k + 1) % 4], n = k === 0 ? [0, 1, 0] : k === 1 ? [0, 0, -1] : k === 2 ? [0, -1, 0] : [0, 0, 1];
      face(g, g.v(X(R0, ya), ya * R0, zc + za, ...n, 0, 0, 0.7), g.v(X(R0, yb), yb * R0, zc + zb, ...n, 1, 0, 0.7), g.v(X(1.8, yb), yb * 1.8, zc + zb, ...n, 1, 0.2, 0.7), g.v(X(1.8, ya), ya * 1.8, zc + za, ...n, 0, 0.2, 0.7));
    }
    void i;
    g.set(C.white, L.PLASTIC, 0.7).tube([...c, c[0]].map(([y, z]) => [X(1.795, y), y * 1.795, zc + z * 1.12]), 0.018, 5);
    if (o.whole || R.next() > (o.broken ?? 0.35)) {
      const G = S.gl;
      G.set(srgb(0xb9cdd0), 0, 0.06, 0, o.whole ? 0.05 : 0.32);
      for (const q of [1, -1]) face(G, ...c.map(([y, z], k) => G.v(X(1.9, y), y * 1.9, zc + z, s * q, 0.1, 0, k > 1 ? 1 : 0, k % 3 ? 1 : 0)));
    }
  }
  yield;
  // Cavernas e longarinas expostas
  for (const [e, on] of [[z0, o.torn0], [z1, o.torn1]]) if (on) for (let q = 0; q < 2; q++) {
    const z = e + (e < 0 ? 1 : -1) * (0.12 + q * 0.40), arc = [];
    for (let i = 0; i <= 22; i++) {
      const t = (-22 + (i / 22) * 224) * D;
      arc.push([Math.cos(t) * 1.875, Math.sin(t) * 1.875, z + Math.sin(i * 2.1 + q) * 0.012]);
    }
    g.set(PRIMER, L.PAINT, 0.8, 0.3).tube(arc, 0.032, 5, { flat: 1.8 });
  }
  for (const [e, on] of [[z0, o.torn0], [z1, o.torn1]]) if (on) for (let i = 0; i < 8; i++) {
    const t = (-10 + i * 28) * D, d = e < 0 ? 1 : -1;
    g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([[Math.cos(t) * 1.89, Math.sin(t) * 1.89, e + d * 0.85], [Math.cos(t) * 1.88, Math.sin(t) * 1.88, e + d * 0.1], [Math.cos(t) * (1.86 - R.next() * 0.35), Math.sin(t) * (1.86 - R.next() * 0.3), e - d * R.range(0.1, 0.5)]], 0.017, 5);
  }
  yield;
  // Chapas arrancadas e fiação solta
  for (const [e, on] of [[z0, o.torn0], [z1, o.torn1]]) if (on) {
    const d = e < 0 ? -1 : 1;
    for (let i = 0; i < 6; i++) {
      const t = (i * 57 + o.seed * 23) * D, w = R.range(0.12, 0.2), l = R.range(0.5, 1.15), cu = R.range(-0.5, 0.9);
      if (Math.sin(t) < -0.55) continue;
      const f = (u, v) => {
        const q = t + (u - 0.5) * 2 * w * (1 - v * 0.55), r = R0 + cu * v * v * l * 0.7;
        return [Math.cos(q) * r, Math.sin(q) * r, e + d * (v * l * (1 - Math.abs(cu) * 0.25) - 0.25)];
      };
      g.set(C.white, L.PAINT, 0.7, 0.2).sheet(3, 4, f, { two: true, rect: [0, 0, 0.3, 0.5], tint: (u, v) => 0.75 - 0.35 * v });
    }
    for (let i = 0; i < 7; i++) {
      const t = R.range(20, 160) * D, x = Math.cos(t) * 1.8, y = Math.sin(t) * 1.8;
      S.g.set(R.pick([C.rubber, C.orange, C.navy, C.rust]), L.ROPE, 1).tube([[x, y, e - d * 0.5], [x * 0.98, y * 0.96, e - d * 0.1], [x * 0.94, y - 0.25, e + d * R.range(0, 0.15)], [x * 0.92, y - R.range(0.5, 1.0), e + d * R.range(-0.1, 0.2)]], R.range(0.006, 0.014), 4);
    }
    // Manta isolante
    for (let i = 0; i < 4; i++) {
      const t = (25 + i * 44) * D;
      g.set(srgb(0xc9bd8f), L.CLOTH, 1).push(Math.cos(t) * 1.83, Math.sin(t) * 1.83, e - d * 0.35, 0, 0, t).ball(0.05, 0.26, 0.3, 9, 6, (n) => 1 + 0.25 * gnoise2(n[1] * 4 + i, n[2] * 4, 3)).pop();
    }
  }
  yield;
  // Piso com carpete, faixa central e vigas
  const f0 = z0 + (o.torn0 ? -0.15 : 0), f1 = z1 + (o.torn1 ? 0.15 : 0);
  g.set(CARPET, L.CLOTH, 1).push(0, FL - 0.03, (f0 + f1) / 2).box(3.62, 0.06, f1 - f0, { bevel: 0.01, us: 3 }).pop();
  g.set(CARPET.map((v) => v * 1.45), L.CLOTH, 1).push(0, FL + 0.003, (f0 + f1) / 2).box(1.02, 0.008, f1 - f0 - 0.2, { bevel: 0.002, us: 3 }).pop();
  g.set(PRIMER, L.PAINT, 0.8, 0.3);
  for (let z = f0 + 0.2; z < f1; z += 1.1) g.push(0, FL - 0.13, z).box(3.4, 0.14, 0.05, { bevel: 0.008 }).pop();
  if (!o.whole) for (const s of [-0.56, 0.56]) S.em.set(srgb(0x9fe8b4), 0, 1, 0, 1).push(s, FL + 0.012, (f0 + f1) / 2).box(0.02, 0.01, f1 - f0 - 0.6, { bevel: 0 }).pop();
  // Bagageiros, luz de teto e máscaras
  for (let r = 0; r + 1 < o.n; r += 2) for (const s of [1, -1]) {
    const q = z0 + r * PITCH;
    if ((o.torn0 && r === 0 && s > 0) || o.noBin?.(r, s)) continue;
    const op = !o.whole && R.next() < (o.binOpen ?? 0.35);
    bin(S, s, q + (r === 0 && o.torn0 ? 0.4 : 0), Math.min(z1 - b, q + PITCH * 2), op);
    if (!o.whole) for (let m = 0; m < 2; m++) if (R.next() < 0.75) mask(S, s * R.range(0.95, 1.4), 0.97, q + 0.4 + m * PITCH, R.range(0.25, 0.6));
  }
  for (let r = 0; r < o.n; r += 2) {
    const hang = !o.whole && R.next() < 0.3 ? R.range(0.15, 0.5) : 0;
    g.set(C.white, L.PLASTIC, 0.7).push(0, 1.76 - hang * 0.4, z0 + (r + 1) * PITCH, hang, 0, hang * 0.5).box(0.34, 0.05, PITCH * 1.5, { bevel: 0.015 }).pop();
  }
  // Poltronas
  let k = 0;
  for (const [r, s, q] of o.seats || []) {
    if (k++ % 3 === 0) yield;
    seat(S, s * 1.14, z0 + (r + 0.42) * PITCH, q);
  }
  yield;
  // Colisão da casca (octógono) e do piso
  const zc = (z0 + z1) / 2, hz = len / 2, m = { mat: 'metal' };
  S.push(0, FL - 0.06, zc).cb(1.86, 0.06, hz + 0.1, { mat: 'metal' }).pop();
  const side = (s, p, q) => S.push(s * 1.90, 0.28, (p + q) / 2).cb(0.07, 0.92, (q - p) / 2, m).pop();
  for (const s of [1, -1]) {
    if (door && door[0] === s) {
      const d0 = z0 + door[1] * PITCH, d1 = d0 + PITCH;
      if (d0 - z0 > 0.1) side(s, z0, d0);
      if (z1 - d1 > 0.1) side(s, d1, z1);
    } else side(s, z0, z1);
    S.push(s * 1.52, 1.32, zc, 0, 0, s * 0.78).cb(0.07, 0.44, hz, m).pop();
    S.push(s * 1.30, 1.12, zc).cb(0.36, 0.16, hz - 0.3, m).pop();
    S.push(s * 1.72, -1.1, zc, 0, 0, -s * 0.62).cb(0.07, 0.62, hz, m).pop();
  }
  S.push(0, 1.90, zc).cb(1.22, 0.07, hz, m).pop();
  S.roof(0, FL, zc, 1.85, hz - 0.2, 2.6, 0, 0.8, 2.25);
  // Silhueta distante
  S.f.set(C.white, L.PAINT, 0.7, 0.1).tube([[0, 0, z0], [0, 0, z1]], R0, 10, { cap0: true, cap1: true, capMat: [C.black, L.PLASTIC] });
  return { z0, z1, len };
}
// Pintura curva sobre a casca: a0..a1 em graus, z0..z1
export function hullDecal(S, name, a0, a1, z0, z1, r = R0 + 0.006) {
  const [u0, v0, u1, v1] = dRect(name), n = 8;
  S.dc.set([1, 1, 1], 0).sheet(2, n, (u, v) => {
    const a = (a0 + (a1 - a0) * v) * D;
    return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * u];
  }, { rect: [u1, v0, u0, v1], normal: (p) => {
    const l = Math.hypot(p[0], p[1]);
    return [p[0] / l, p[1] / l, 0];
  } });
}

// Aerofólio em lâminas: secções [x, y, z, corda, espessura, giro]
export function foil(S, secs, o = {}) {
  const N = 9, prof = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = 1 - Math.cos((t * Math.PI) / 2) ** 1;
    prof.push([x, 0.62 * Math.sqrt(x) * (1 - x) + 0.10 * (1 - x) * x * 4 * 0.5]);
  }
  const ring = [...prof.map(([x, y]) => [x, y]), ...prof.slice(1, -1).reverse().map(([x, y]) => [x, -y * 0.55])], g = S.g;
  const pt = (s, q) => {
    const [x, y, z, c, h, tw = 0] = s, X = (q[0] - 0.3) * c, Y = q[1] * h, cs = Math.cos(tw), sn = Math.sin(tw);
    return o.up ? [x + Y, y, z - X] : [x, y + Y * cs - X * sn, z - X * cs - Y * sn];
  };
  const m = ring.length;
  for (let i = 0; i < m; i++) {
    const a = ring[i], b = ring[(i + 1) % m], flap = !o.up && (i === N - 2 || i === N - 1 || i === N || i === N + 1);
    g.set(flap ? C.whiteD : o.col || C.white, L.PAINT, 0.6, 0.12);
    const ids = secs.flatMap((s, k) => [a, b].map((q) => {
      const p = pt(s, q);
      let nx = (b[1] - a[1]) * -1, ny = b[0] - a[0];
      const cx = (a[0] + b[0]) / 2 - 0.35, cy = (a[1] + b[1]) / 2 - 0.05;
      nx = -(b[1] - a[1]);
      ny = b[0] - a[0];
      const l = Math.hypot(nx * s[4], ny * s[3]) || 1;
      let n = [(nx * s[4]) / l, (ny * s[3]) / l];
      if (n[0] * cx * s[3] + n[1] * cy * s[4] < 0) n = [-n[0], -n[1]];
      const w = o.up ? [n[1], 0, -n[0]] : [0, n[1], -n[0]];
      return g.v(...p, ...w, k * 1.1, (q[0] + (q[1] < 0 ? 1 : 0)) * s[3] * 0.5, 1, 1 - (o.soot || 0) * Math.exp(-k * 1.2));
    }));
    for (let k = 0; k < secs.length - 1; k++) face(g, ids[k * 2], ids[k * 2 + 1], ids[k * 2 + 3], ids[k * 2 + 2]);
  }
  for (const [s, k] of [[secs[0], -1], [secs[secs.length - 1], 1]]) {
    g.set(k < 0 ? PRIMER.map((v) => v * 0.45) : C.whiteD, L.PAINT, 0.8);
    const e = [secs[1][0] - secs[0][0], secs[1][1] - secs[0][1], secs[1][2] - secs[0][2]], l = Math.hypot(...e), n = e.map((v) => (v / l) * k), c = ring.map((q) => g.v(...pt(s, q), ...n, q[0] * 2, q[1] * 2));
    for (let i = 1; i < m - 1; i++) face(g, c[0], c[i], c[i + 1]);
  }
  for (let k = 0; k < secs.length - 1; k++) S.hull([secs[k], secs[k + 1]].flatMap((s) => [ring[0], ring[2], ring[4], ring[N], ring[m - 2], ring[m - 4]].map((q) => pt(s, q))), { mat: 'metal' });
  const F = secs.map((s) => [pt(s, ring[0]), pt(s, ring[3]), pt(s, ring[N])]);
  S.f.set(C.white, L.PAINT, 0.7);
  for (let k = 0; k < F.length - 1; k++) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) for (const q of [1, -1]) {
    const n = o.up ? [q, 0, 0] : [0, q, 0];
    face(S.f, S.f.v(...F[k][i], ...n, 0, 0), S.f.v(...F[k][j], ...n, 0, 0), S.f.v(...F[k + 1][j], ...n, 0, 0), S.f.v(...F[k + 1][i], ...n, 0, 0));
  }
}
// Turbofan: nacele com lábio metálico, ventoinha e cone de escape. Eixo z, entrada em +z
export function engine(S, o = {}) {
  const g = S.g, k = o.k ?? 1;
  g.push(0, 0, 0, Math.PI / 2, 0, 0).push(0, 0, 0, 0, 0, 0, k);
  g.set(C.white, L.PAINT, 0.55, 0.15).lathe([[0.50, -1.75, 0.6], [0.66, -1.25, 0.9], [0.86, -0.5], [0.96, 0.25], [0.97, 0.75], [0.93, 1.0]], 26, { us: 3, vs: 0.6 });
  g.set(C.metal, L.RUST, 0.35, 0.95).lathe([[0.93, 1.0], [0.91, 1.09], [0.86, 1.14], [0.80, 1.10], [0.77, 1.0]], 26, { us: 6 });
  g.set(C.metalD, L.RUST, 0.7, 0.6).lathe([[0.77, 1.0, 0.9], [0.75, 0.6, 0.5], [0.75, 0.35, 0.35], [0.24, 0.30, 0.3]], 26, { us: 5 });
  g.set(C.iron, L.RUST, 0.6, 0.8).lathe([[0.001, 0.98], [0.10, 0.88], [0.19, 0.66], [0.22, 0.46], [0.22, 0.34]], 14, { us: 2 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU, br = S.r.next() < 0.18 ? 0.55 : 1;
    g.set(C.metal, L.RUST, 0.45, 0.9).push(0, 0.5, 0, 0, a, 0).sheet(2, 3, (u, v) => [0.20 + (0.735 * br - 0.20) * v, (u - 0.5) * 0.16 * (1 - v * 0.3), (u - 0.5) * (0.06 + v * 0.17)], { two: true, rect: [0, 0, 0.3, 0.6] }).pop();
  }
  g.set(C.iron, L.RUST, 0.8, 0.7).lathe([[0.46, -1.75, 0.6], [0.40, -1.2, 0.3], [0.38, -0.9, 0.2]], 18).lathe([[0.001, -2.35], [0.10, -2.1], [0.21, -1.7], [0.24, -1.2], [0.24, -0.9, 0.3]].map((p) => p).reverse(), 14);
  g.pop().pop();
  S.f.set(C.white, L.PAINT, 0.6).tube([[0, 0, -1.7 * k], [0, 0, 0], [0, 0, 1.1 * k]], (t) => (t < 0.4 ? 0.7 : 0.96) * k, 8, { cap0: true, cap1: true, capMat: [C.black, L.PLASTIC] });
  const pts = [];
  for (const [z, r] of [[-1.7, 0.55], [-0.4, 0.9], [1.1, 0.95]]) for (let i = 0; i < 8; i++) pts.push([Math.cos((i / 8) * TAU) * r * k, Math.sin((i / 8) * TAU) * r * k, z * k]);
  S.hull(pts, { mat: 'metal' });
}

// o.whole: bico intacto, com todos os vidros
export function nose(S, o = {}) {
  // z cresce para o bico; a seção começa em 0
  const LN = 4.5, g = S.g, R = S.r, Z = [];
  for (let i = 0; i <= 12; i++) Z.push(LN * (i / 12) ** 0.92);
  const rad = (z, a) => {
    const t = Math.max(0, Math.min(1, z / LN)), r = R0 * Math.sqrt(Math.max(0.0004, 1 - t ** 2.25)), cr = o.whole ? 0 : t * t * 0.24 * (1 + gnoise2(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + t * 5, 5) * 1.3);
    return [r * (1 - Math.max(0, cr)), -0.52 * t * t];
  };
  // Inteiro, o para-brisa desce até a linha de visão de quem pilota; nos destroços o bico está amassado e fechado
  const W = o.whole, wind = (i, j) => (W ? j >= 5 && j <= 10 : j >= 4 && j <= 6) && i >= 9 && i <= 14, sideW = (i, j) => (W ? j >= 4 && j <= 7 && (i === 7 || i === 8 || i === 15 || i === 16) : j >= 4 && j <= 5 && (i === 8 || i === 15)), dp = W ? -0.10 : 0, ov = W ? 0.24 : 0;
  shell(S, { Z, rad, col: (i) => skinCol(i), skip: (i, j) => wind(i, j) || sideW(i, j), soot: o.whole ? 0 : 0.35 });
  shell(S, { Z: Z.slice(0, 11), rad: (z, a) => { const [r, c] = rad(z, a); return [r - 0.09, c]; }, dir: -1, col: () => srgb(0x5d675f), layer: L.PLASTIC, rough: 1, metal: 0, us: 0.5, skip: (i, j) => wind(i, j) || sideW(i, j) || i < 4 || i > 19 });
  // Montantes do para-brisa e cacos
  for (const i of W ? [7, 9, 11, 13, 15, 17] : [8, 9, 11, 12, 13, 15, 16]) {
    const e = W ? (i === 7 || i === 17 ? 8 : 11) : i === 8 || i === 16 ? 6 : 7;
    g.set(W ? C.black : C.metalD, L.PAINT, 0.7, 0.4).tube(Z.slice(4, e + 1).map((z) => { const [r, c] = rad(z, A[i]); return [Math.cos(A[i]) * (r - 0.03), c + Math.sin(A[i]) * (r - 0.03), z]; }), 0.045, 6);
  }
  for (const [i, j0, j1] of W ? [7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((i) => (i < 9 || i > 14 ? [i, 4, 8] : [i, 5, 11])) : [[8, 4, 6], [9, 4, 7], [10, 4, 7], [13, 4, 7], [15, 4, 6]]) for (let j = j0; j < j1; j++) {
    if (!o.whole && R.next() < 0.45) continue;
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => { const [r, y] = rad(Z[q], A[p]); return [Math.cos(A[p]) * (r - 0.03), y + Math.sin(A[p]) * (r - 0.03), Z[q]]; }), m = (A[i] + A[i + 1]) / 2;
    S.gl.set(srgb(0xb9cdd0), 0, 0.05, 0, o.whole ? 0.02 : 0.36);
    for (const q of [1, -1]) face(S.gl, ...c.map((p, k) => S.gl.v(...p, Math.cos(m) * q, Math.sin(m) * q, 0.3 * q, k > 1 ? 1 : 0, k % 3 ? 1 : 0)));
  }
  // Painel, manetes, poltronas e comandos
  S.bx(0, FL, 2.72, 2.5, 0.78, 0.36, { bevel: 0.04, us: 0.6, solid: false });
  g.set(VINYL, L.PLASTIC, 0.8).push(0, FL + 0.98 + dp, 2.60, -0.24, 0, 0).box(2.35, 0.46, 0.14, { bevel: 0.03 }).pop().push(0, FL + 1.26 + dp, 2.72, 0.1, 0, 0).box(2.45, 0.05, 0.5, { bevel: 0.02 }).pop();
  g.push(0, FL + 0.98 + dp, 2.527, -0.24, 0, 0);
  for (const x of [-0.92, -0.62, -0.18, 0.18, 0.62, 0.92]) g.set(C.black, L.PLASTIC, 0.16).push(x, 0.02, 0).box(0.25, 0.27, 0.02, { bevel: 0.008 }).pop();
  for (let i = 0; i < 9; i++) g.set(C.cream, L.PLASTIC, 0.5).push(-0.42 + (i % 3) * 0.055 + (i > 4 ? 0.72 : 0), -0.05 + ((i / 3) | 0) * 0.075, 0, -Math.PI / 2, 0, 0).cyl(0.02, 0.02, 0.015, 9).pop();
  g.pop();
  S.set(VINYL, L.PLASTIC, 0.8).bx(0, FL, 2.02, 0.42, 0.62, 1.0, { bevel: 0.03 });
  for (const s of [-0.08, 0, 0.08]) g.set(C.metal, L.RUST, 0.4, 0.8).tube([[s, FL + 0.62, 2.0], [s, FL + 0.82, 1.92 + Math.abs(s)]], 0.012, 5).set(C.black, L.PLASTIC, 0.5).push(s, FL + 0.84, 1.91 + Math.abs(s)).ball(0.032, 0.03, 0.045, 8, 5).pop();
  for (const s of [-1, 1]) {
    S.push(s * 0.72, FL, 1.62, 0, s > 0 && !W ? 0.25 : 0, 0);
    g.set(C.metalD, L.RUST, 0.6, 0.6).push(0, 0.18, 0).box(0.42, 0.36, 0.4, { bevel: 0.03 }).pop();
    g.set(srgb(0x3c3a36), L.LEATHER, 1).push(0, 0.42, 0.02).box(0.5, 0.13, 0.5, { bevel: 0.05 }).pop().push(0, 0.85, -0.26, -0.12, 0, 0).box(0.5, 0.82, 0.13, { bevel: 0.05 }).pop().push(0, 1.32, -0.32).box(0.28, 0.18, 0.1, { bevel: 0.04 }).pop();
    S.push(0, 0.45, -0.05).cb(0.26, 0.45, 0.3, { mat: 'cloth' }).pop();
    const zy = W ? -0.20 : 0; // manche ao alcance de quem pilota
    g.set(C.black, L.PLASTIC, 0.7).tube([[0, 0.3, 0.72 + zy * 0.6], [0, 0.72, 0.62 + zy]], 0.022, 6).tube([[-0.16, 0.86, 0.58 + zy], [-0.15, 0.73, 0.6 + zy], [0, 0.71, 0.62 + zy], [0.15, 0.73, 0.6 + zy], [0.16, 0.86, 0.58 + zy]], 0.018, 6);
    S.pop();
  }
  g.set(VINYL, L.PLASTIC, 0.8).push(0, 1.02 + ov, 1.75, 0.35, 0, 0).box(0.62, 0.06, 0.75, { bevel: 0.02 }).pop();
  g.push(0, 0.98 + ov, 1.74, 0.35, 0, 0);
  for (let i = 0; i < 24; i++) g.set(i % 5 ? C.metalD : C.yellow, L.RUST, 0.5, 0.5).push(-0.25 + (i % 8) * 0.07, 0, -0.26 + ((i / 8) | 0) * 0.24).box(0.022, 0.03, 0.05, { bevel: 0.004 }).pop();
  g.pop();
  // Piso, antepara com vão e colisão do bico
  g.set(srgb(0x4b4f50), L.PLASTIC, 1).push(0, FL - 0.03, 1.4).box(3.3, 0.06, 2.8, { bevel: 0.01 }).pop();
  g.set(PANEL, L.PLASTIC, 0.9);
  for (const s of [1, -1]) {
    const P = [[0.46, FL], [1.70, FL], [1.86, 0.1], [1.70, 0.75], [1.25, 1.36], [0.46, 1.76]].map(([x, y]) => [x * s, y]);
    extrude(g, P, -0.03, 0.03, 0.5);
    S.push(s * 1.12, 0.5, 0).cb(0.66, 1.15, 0.05, { mat: 'metal' }).pop();
  }
  extrude(g, [[-0.46, 1.42], [0.46, 1.42], [0.46, 1.76], [0, 1.82], [-0.46, 1.76]], -0.03, 0.03, 0.5);
  g.set(PANEL.map((v) => v * 0.85), L.PLASTIC, 0.8).push(-0.44, FL, 0.05, 0, -1.9, 0).push(0.44, 1.0, 0).box(0.86, 2.0, 0.04, { bevel: 0.01, us: 0.5 }).pop().pop();
  S.push(0, FL - 0.06, 1.7).cb(1.8, 0.06, 1.8, { mat: 'metal' }).pop();
  for (const s of [1, -1]) S.push(s * 1.62, 0.3, 1.35, 0, s * 0.16, 0).cb(0.08, 1.0, 1.4, { mat: 'metal' }).pop();
  S.push(0, 0.1, 2.75).cb(1.3, 0.75, 0.22, { mat: 'metal' }).pop();
  S.push(0, 1.55, 0.9, 0.1, 0, 0).cb(1.2, 0.07, 1.0, { mat: 'metal' }).pop();
  const pts = [];
  for (const j of [7, 9, 11]) for (let i = 0; i < NA; i += 3) { const [r, c] = rad(Z[j], A[i]); pts.push([Math.cos(A[i]) * r, c + Math.sin(A[i]) * r, Z[j]]); }
  S.hull(pts, { mat: 'metal' });
  S.f.set(C.white, L.PAINT, 0.7).tube([0, 0.4, 0.75, 0.95].map((t) => [0, -0.52 * t * t, t * LN]), (t) => R0 * Math.sqrt(Math.max(0.05, 1 - (t * 0.95) ** 2.25)), 10, { cap1: true });
}

export function* wreck(S) {
  const R = S.r;
  S.mat = 'metal';
  const seatsFrom = (n, no = []) => {
    const l = [];
    for (let r = 0; r < n; r++) for (const q of [1, -1]) if (!no.includes(`${r}${q > 0 ? 'e' : 'd'}`)) l.push([r, q, { rx: R.range(-0.03, 0.03), rz: R.range(-0.02, 0.02) }]);
    return l;
  };
  // ---- Proa: bico na linha das árvores ----
  yield* S.layBy(-6, -13, Math.PI + 0.32, 9, function* () {
    const c = yield* cabin(S, { n: 6, torn0: true, seed: 3, door: [1, 5], seats: seatsFrom(6, ['5e', '5d', '0e', '3d', '4d']), noWin: [5], broken: 0.3, binOpen: 0.4 });
    yield;
    S.push(0, 0, c.z1);
    nose(S);
    yield;
    S.box('escotilha', 0, FL + 0.006, -0.52, 0, [['bateria', 1]], { id: 'bateria', lock: 'martelo', text: 'Forçar a escotilha' });
    S.box('maleta', -1.34, FL, 0.45, 1.5, [['bandagem', 2], ['remedio', 1]], { id: 'kit1' });
    S.em.set(srgb(0xff6a50), 0, 1, 0, 7).push(0, 1.44, 0.06).box(0.16, 0.05, 0.05, { bevel: 0.01 }).pop();
    S.lamp(0, 1.30, 0.4, 7, [2.4, 0.42, 0.26], 1, { on: (g) => (g.pois.opened.has('queda:bateria') ? 0 : Math.sin(g.t * 5.2) > 0.55 ? 1 : 0.06), fl: 0 });
    S.note('carta', 0.0, FL + 0.63, 1.62, 0.3, 'carta');
    S.note('marina', 1.25, FL + 0.6, -0.45, 1.2, 'bilhete');
    S.pop();
    S.set(PANEL, L.PLASTIC, 0.8).bx(-1.32, FL, c.z1 - 0.62, 0.62, 1.0, 0.9, { bevel: 0.03, us: 0.6 });
    S.set(PANEL, L.PLASTIC, 0.8).bx(1.32, FL, c.z1 - 0.30, 0.62, 0.6, 0.34, { bevel: 0.03, us: 0.6 });
    seat(S, -0.9, c.z0 + 3.35 * PITCH, { ry: 0.9, rx: 0.2 });
    hullDecal(S, 'voo', 62, 34, c.z1 - 1.7, c.z1 - 0.4);
    S.box('mala', 1.0, FL + 0.01, c.z0 + 2.2, 0.4, [['tecido', 2], ['bandagem', 1]], { id: 'm1', col: 0 });
    // Porta caída vira rampa
    S.g.set(C.white, L.PAINT, 0.6, 0.15).push(2.35, FL - 0.28, c.z1 - 0.43, 0, 0, -0.52).box(1.35, 0.09, 0.8, { bevel: 0.03, us: 0.5 }).pop();
    S.push(2.35, FL - 0.29, c.z1 - 0.43, 0, 0, -0.52).cb(0.72, 0.05, 0.42, { mat: 'metal' }).pop();
    ramp(S, c.z0, -1);
  }, 1.0, 0.05);
  yield;
  S.part();
  yield;
  // ---- Meio: raiz das asas, onde estava o 14C ----
  yield* S.layBy(3, 7, Math.PI - 0.16, 9, function* () {
    const c = yield* cabin(S, { n: 9, torn0: true, torn1: true, seed: 8, seats: seatsFrom(9, ['0d', '2e', '5e', '6d', '8e', '4d']), broken: 0.5, binOpen: 0.5, gone: (i, j) => i >= 12 && i <= 16 && j >= 14 && j <= 20 && !(i === 12 && j < 16) && !(i === 16 && j > 18), noBin: (r, s) => r === 4 && s < 0, soot: 0.9 });
    seat(S, 1.12, c.z0 + 5.5 * PITCH, { ry: 1.25, rx: -0.42, dy: 0.08 });
    hullDecal(S, 'rotasul', 58, 24, c.z0 + 0.7, c.z1 - 0.9);
    hullDecal(S, 'rotasul', 122, 156, c.z1 - 0.9, c.z0 + 0.7);
    S.box('mala', -1.05, FL + 0.01, c.z0 + 4.4 * PITCH, -0.3, [['barra', 2], ['agua', 1]], { id: 'm2', col: 1 });
    S.box('mochila', 0.2, FL + 0.01, c.z1 - 1.1, 0.9, [['corda', 1], ['linha', 2], ['tecido', 1]], { id: 'm3' });
    S.note('assento', -1.62, 0.1, c.z0 + 3.4 * PITCH, 1.2, 'bilhete');
    yield;
    // Cotos das asas
    for (const q of [1, -1]) {
      S.push(q * 1.75, -0.95, 0.4, 0, 0, q * 0.05);
      foil(S, [[0, 0, 0, 4.6, 0.95], [q * 1.3, 0.05, -0.35, 4.2, 0.85], [q * (q > 0 ? 3.1 : 2.2), 0.1, -0.9, 3.6, 0.75]], { soot: 0 });
      S.pop();
    }
    ramp(S, c.z0, -1);
    ramp(S, c.z1, 1);
    S.smoke(0.4, 1.9, 0.6, { k: 1.2, r: 0.5 });
  }, 0.98, -0.04);
  yield;
  S.part();
  yield;
  // ---- Cauda: perto da água, tombada ----
  yield* S.layBy(-13, 27, Math.PI + 0.55, 8, function* () {
    const c = yield* cabin(S, { n: 5, torn1: true, seed: 5, seats: seatsFrom(5, ['4e', '3d', '1e', '1d', '0e', '0d']), noWin: [0, 1], broken: 0.4, binOpen: 0.6 });
    yield;
    // Cone de cauda
    const LT = 6.2, Z = Array.from({ length: 9 }, (_, i) => -LT + (LT * i) / 8), rad = (z) => {
      const t = -z / LT;
      return [R0 * (1 - t ** 1.5 * 0.86), 0.75 * t ** 1.4];
    };
    S.push(0, 0, c.z0);
    shell(S, { Z, rad, col: skinCol, soot: 0 });
    S.g.set(C.metalD, L.RUST, 0.6, 0.6).push(0, 0.75, -LT).ball(0.28, 0.28, 0.2, 12, 6).pop();
    // Antepara de pressão e copa
    S.g.set(PRIMER, L.PAINT, 0.9, 0.2).push(0, 0, -0.02, -Math.PI / 2, 0, 0).lathe([[1.84, 0], [1.3, 0.02], [0.001, 0.05]].reverse(), 20).pop();
    S.push(0, 0.3, -0.1).cb(1.9, 1.7, 0.1).pop();
    S.set(PANEL, L.PLASTIC, 0.8).bx(-1.28, FL, 0.55, 0.85, 1.75, 0.9, { bevel: 0.03, us: 0.5 });
    S.set(C.metal, L.RUST, 0.45, 0.8).bx(1.3, FL, 0.45, 0.72, 0.98, 0.8, { bevel: 0.02, us: 0.7 });
    S.box('carrinho', 0.42, FL, 1.35, 1.2, [['agua', 2], ['racao', 2]], { id: 'carrinho' });
    foil(S, [[0, 1.2, -2.2, 3.9, 0.42], [0, 3.4, -3.4, 3.0, 0.32], [0, 5.9, -4.8, 2.0, 0.2]], { up: true });
    for (const q of [1, -1]) foil(S, [[q * 0.6, 0.75, -4.0, 2.4, 0.3], [q * 2.2, 0.85, -4.7, 1.9, 0.24], [q * (q > 0 ? 4.4 : 2.9), 0.97, -5.6, 1.3, 0.18]], {});
    yield;
    // Logotipo da deriva
    for (const q of [1, -1]) {
      const [u0, v0, u1, v1] = dRect('logo');
      S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => {
        const y = 5.35 - v * 2.7, z = -3.1 - (y - 1.2) * 0.56 + (u - 0.5) * 2.0;
        return [q * 0.155 * (1.25 - (y - 1.2) * 0.14), y, z];
      }, { rect: q > 0 ? [u0, v0, u1, v1] : [u1, v0, u0, v1], normal: () => [q, 0, 0] });
    }
    hullDecal(S, 'matricula', 52, 32, -2.6, -0.9, R0 - 0.02);
    hullDecal(S, 'matricula', 128, 148, -0.9, -2.6, R0 - 0.02);
    S.pop();
    S.box('maleta', 1.22, FL + 0.98, c.z0 + 0.45, -1.5, [['bandagem', 2], ['sinalizador', 2]], { id: 'kit2' });
    S.note('caixa', -0.85, FL + 0.02, c.z0 + 1.6, 0.7, 'gravador');
    S.box('mala', 1.1, FL + 0.01, c.z1 - 1.5, 2.6, [['tecido', 1], ['cantil', 1]], { id: 'm4', col: 2 });
    ramp(S, c.z1, 1);
  }, 0.92, 0.10);
  yield;
  S.part();
  yield;
  // ---- Asa esquerda com motor, arrancada na areia ----
  S.on(-17, 6, 0.9, () => {
    S.push(0, 0.75, 0, 0.05, 0, 0.07);
    foil(S, [[-5.2, 0, 1.6, 3.6, 0.72], [-1.5, 0.05, 0.4, 2.9, 0.56], [3, 0.15, -1.0, 2.2, 0.42], [7.4, 0.35, -2.5, 1.35, 0.26]], { soot: 0.6 });
    S.pop();
    S.smoke(-5.0, 0.9, 1.2, { k: 0.7, r: 0.35 });
  });
  S.on(13, -6, -0.7, () => {
    S.push(0, 0.42, 0, 0.13, 0, 0.3);
    engine(S);
    S.pop();
    S.smoke(0, 1.0, -1.2, { k: 1.3, r: 0.45 });
  });
  S.on(26, 20, 2.3, () => {
    S.push(0, 0.35, 0, 0.32, 0, 1.15);
    foil(S, [[-3.2, 0, 1.2, 3.1, 0.6], [1, 0.05, -0.1, 2.4, 0.45], [6.2, 0.3, -1.8, 1.4, 0.26]], { soot: 0.5 });
    S.pop();
  });
  S.on(19, 33, 0.4, () => {
    S.push(0, 0.1, 0, -0.25, 0, 1.9);
    engine(S);
    S.pop();
  });
  S.part();
  yield;
  // ---- Trem de pouso ----
  S.on(8, 17, 0.8, () => {
    S.rod([0, 0.1, 0], [0.5, 1.7, 0.4], 0.09, { col: C.metal, rough: 0.35, metal: 0.9, solid: true });
    for (const q of [-0.32, 0.32]) {
      S.g.set(C.rubber, L.PLASTIC, 1).push(q, 0.38, 0, 0, 0, Math.PI / 2).push(0, -0.13, 0).lathe([[0.2, 0.01], [0.44, 0.0], [0.5, 0.05], [0.5, 0.21], [0.44, 0.26], [0.2, 0.25]], 20, { us: 6 }).set(C.metal, L.RUST, 0.5, 0.8).lathe([[0.001, 0.05], [0.12, 0.04], [0.2, 0.01]].reverse(), 14).lathe([[0.2, 0.25], [0.12, 0.22], [0.001, 0.21]], 14).pop().pop();
      S.push(q, 0.38, 0, 0, 0, Math.PI / 2).push(0, -0.13, 0).cc(0.5, 0.26, { mat: 'rubber' }).pop().pop();
    }
  });
  S.part();
  yield;
  // ---- Poltronas soltas, bagagem e chapas pelo caminho ----
  for (const [x, z, ry, rx] of [[9, 1, 0.7, 0], [-3, 16, 2.4, 0.2], [14, 14, -1, -1.35], [-9, -3, 3.6, 0]]) S.lie(x, z, ry, () => S.push(0, -FL - 0.04, 0).push(0, 0, 0, rx, 0, 0) && seat(S, 0, 0, { col: SEAT }) === undefined && S.pop().pop());
  const BAG = [srgb(0x7c2f2a), srgb(0x2f5a73), srgb(0x3b3f3c), srgb(0xb9823a), srgb(0x5c4a6b), srgb(0x3f6b4f)];
  for (let i = 0; i < 15; i++) {
    const t = i / 15, x = -10 + R.range(-9, 20) * (0.5 + t * 0.6), z = -6 + t * 36 + R.range(-3, 3);
    yield;
    S.lie(x, z, R.range(0, 6), () => {
      S.push(0, 0, 0, R.range(-0.15, 0.15), 0, R.range(-0.2, 0.2));
      const big = R.next() < 0.55, W = big ? 0.68 : 0.5, H = big ? 0.27 : 0.21, Dd = big ? 0.46 : 0.36;
      suitcase(S.g, W, H, Dd, R.pick(BAG));
      S.push(0, H / 2, 0).cb(W / 2, H / 2, Dd / 2, { mat: 'cloth', thin: true }).pop();
      S.pop();
    });
  }
  for (let i = 0; i < 26; i++) {
    const a = R.range(0, TAU), d = 5 + Math.sqrt(R.next()) * 22, x = Math.cos(a) * d * 0.85 - 2, z = Math.sin(a) * d + 6;
    S.lie(x, z, R.range(0, 6), () => {
      const W = R.range(0.3, 1.5), Dd = R.range(0.3, 1.1), cu = R.range(-0.4, 0.5), k = R.pick([C.white, C.white, C.teal, C.orange, C.metal]);
      // Meio enterrada: a areia cobre o canto mais baixo
      const rx = R.range(-0.3, 0.3) * 0.5, rz = R.range(-0.35, 0.35) * 0.5;
      S.g.set(k, L.PAINT, 0.65, 0.2).push(0, Math.min(-0.045, Math.sin(Math.abs(rx)) * Dd * 0.5 + Math.sin(Math.abs(rz)) * W * 0.5 - 0.115), 0, rx, 0, rz).sheet(4, 3, (u, v) => {
        const X = (u - 0.5) * W + gnoise2(v * 4 + i, u, 3) * 0.12, Z = (v - 0.5) * Dd + gnoise2(u * 4, v + i, 4) * 0.12;
        return [X, 0.06 + cu * (u - 0.5) ** 2 * W * 1.4 + Math.sin(v * 3 + i) * 0.03, Z];
      }, { two: true, rect: [0, 0, W * 0.5, Dd * 0.5], tint: () => 0.85 }).pop();
    });
  }
  for (let i = 0; i < 14; i++) {
    const x = R.range(-14, 16), z = R.range(-10, 30);
    S.lie(x, z, R.range(0, 6), () => (i % 3 ? S.papers(0, 0.01, 0, 2, 0.5) : S.g.set(R.pick([C.navy, C.red, C.cream, C.olive]), L.CLOTH, 1).sheet(5, 5, (u, v) => [(u - 0.5) * 0.6, 0.02 + 0.05 * Math.max(0, gnoise2(u * 4 + i, v * 4, 8)), (v - 0.5) * 0.5], { two: true })));
  }
  // Areia queimada, óleo e ferragens onde a fuselagem se partiu
  const BURN = srgb(0x2a2420), OIL = srgb(0x17140f);
  S.ground(1.5, 13, 5.2, 4.2, 0.4, BURN, { k: 0.86, n: 16 }).ground(4, 0.5, 4.2, 3.0, 0.1, BURN, { k: 0.8, n: 14 }).ground(13, -6, 3.6, 4.6, -0.7, OIL, { k: 0.9, n: 14, rough: 0.5 }).ground(-6, -8, 3.6, 2.8, 0.2, BURN, { k: 0.72 }).ground(-14, 20.5, 4.0, 2.8, 0.7, BURN, { k: 0.66 }).ground(-13, 8, 2.4, 3.6, 0.9, OIL, { k: 0.75, rough: 0.5 });
  yield;
  pile(S, 2.2, 12.6, 3.4, 26);
  pile(S, 4.4, 1.2, 2.8, 20);
  pile(S, -4.6, -8.0, 2.6, 16);
  pile(S, -15.8, 21.8, 2.6, 16);
  pile(S, 12, -4.5, 3, 10);
  yield;
  pile(S, -17, 9, 2.4, 9);
  deadPalm(S, -11, -14, 0.5, 5.5);
  deadPalm(S, 0.5, -19, -0.35, 6.2);
  deadPalm(S, 5, -13, 1.1, 4.4);
  // Sucata aproveitável à vista
  [[6, 3, 'sucata', 2], [-10, 9, 'sucata', 2], [1, 19, 'fio', 2], [11, -3, 'sucata', 3], [-4, -4, 'fio', 1], [16, 24, 'sucata', 2], [-15, 20, 'corda', 1], [7, 11, 'barra', 1]].forEach(([x, z, id, n], i) => S.lie(x, z, i, () => S.box('solto', 0, 0.05, 0, 0, [[id, n]], { id: 's' + i })));
  S.box('mala', 9.5, S.h(9.5, 21), 21, 0.6, [['agua', 1], ['barra', 1]], { id: 'm5', col: 3 });
  S.spot('acordar', 12.5, S.h(12.5, 22.5), 22.5, Math.atan2(-9, -15));
}
// Ferragens retorcidas, espuma, cabos e chapas amontoadas
function pile(S, x, z, r, n) {
  const R = S.r;
  for (let i = 0; i < n; i++) {
    const a = R.range(0, TAU), d = Math.sqrt(R.next()) * r, k = R.next();
    S.lie(x + Math.cos(a) * d, z + Math.sin(a) * d, R.range(0, 6), () => {
      const g = S.g;
      if (k < 0.34) {
        const l = R.range(0.5, 1.7), b = R.range(-0.5, 0.6), h = R.range(0.05, 0.7);
        g.set(R.pick([PRIMER, C.metalD, C.metal]), L.PAINT, 0.8, 0.35).tube([[-l / 2, 0.02, 0], [-l * 0.15, h * 0.6, b * 0.4], [l * 0.2, h, b], [l / 2, h * R.range(0.2, 1.3), b * 0.7]], R.range(0.022, 0.05), 5, { flat: R.range(0.3, 1.6), cap0: true, cap1: true });
      } else if (k < 0.62) {
        const W = R.range(0.35, 1.1), D2 = R.range(0.3, 0.8), cu = R.range(-0.9, 0.9), s0 = R.next() * 9;
        g.set(R.pick([C.white, C.whiteD, C.orange, C.teal, C.metal]), L.PAINT, 0.7, 0.2).push(0, 0.05, 0, R.range(-0.8, 0.8), 0, R.range(-0.7, 0.7)).sheet(5, 4, (u, v) => [(u - 0.5) * W, 0.1 + cu * (u - 0.5) ** 2 * W + gnoise2(u * 3 + s0, v * 3, 6) * 0.12, (v - 0.5) * D2], { two: true, rect: [0, 0, W * 0.6, D2 * 0.6], tint: (u, v) => 0.35 + 0.6 * vnoise2(u * 3 + s0, v * 3, 2) }).pop();
      } else if (k < 0.78) {
        g.set(R.pick([SEAT, SEAT2, C.orange]), L.CLOTH, 1).push(0, 0.07, 0, R.range(-0.3, 0.3), 0, R.range(-0.4, 0.4)).box(0.45, 0.12, 0.44, { bevel: 0.045, us: 4.2 }).pop();
      } else {
        const p = [[0, 0.02, 0]];
        for (let q = 1; q < 7; q++) p.push([p[q - 1][0] + R.range(-0.28, 0.28), Math.max(0.015, 0.05 + R.range(-0.05, 0.16)), p[q - 1][2] + R.range(-0.05, 0.3)]);
        g.set(R.pick([C.rubber, C.navy, C.rust, C.yellow]), L.ROPE, 1).tube(p, R.range(0.008, 0.02), 5);
      }
    });
  }
}
// Palmeira arrancada pela passagem do avião
function deadPalm(S, x, z, yaw, l) {
  S.on(x, z, yaw, () => {
    const g = S.g, p = [];
    for (let i = 0; i <= 8; i++) p.push([Math.sin(i * 0.4) * 0.12, 0.13 + 0.03 * Math.sin(i), (i / 8 - 0.5) * l]);
    g.set(srgb(0x8f7a5c), L.PALM, 1).tube(p, (t) => 0.17 - 0.05 * t, 10, { us: 1, vs: 0.8, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
    for (let i = 0; i < 9; i++) {
      const a = S.r.range(0, TAU);
      g.set(C.wood, L.BARK, 1).tube([[0, 0.13, -l / 2], [Math.cos(a) * 0.25, 0.13 + Math.sin(a) * 0.25, -l / 2 - 0.15], [Math.cos(a) * 0.5, 0.1 + Math.sin(a) * 0.4, -l / 2 - S.r.range(0.2, 0.5)]], 0.018, 4);
    }
    S.push(0, 0.14, 0, Math.PI / 2, 0, 0).push(0, -l / 2, 0).cc(0.16, l, { mat: 'wood', thin: true }).pop().pop();
  });
}
// Monte de areia e piso dobrado que ligam o chão ao interior
function ramp(S, z, d) {
  const g = S.g;
  g.set(CARPET, L.CLOTH, 1).push(0, FL - 0.24, z + d * 0.62, d * 0.40, 0, 0).box(1.7, 0.05, 1.35, { bevel: 0.01, us: 1.2 }).pop();
  S.push(0, FL - 0.25, z + d * 0.60, d * 0.40, 0, 0).cb(1.6, 0.05, 0.72, { mat: 'sand' }).pop();
  for (const q of [-1, 1]) g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([[q * 0.8, FL - 0.1, z - d * 0.3], [q * 0.78, FL - 0.25, z + d * 0.5], [q * 0.72, FL - 0.62, z + d * 1.25]], 0.03, 5);
}
