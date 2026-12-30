// Medidas e ferramentas do avião comercial, usadas pelo casco (airliner.js) e pelo interior (airliner-cabin.js).
// A posição ao longo do avião é a estação `s`, em metros a partir da ponta do nariz.
// Eixo z local aponta para o nariz, +x é a esquerda de quem viaja, y = 0 é o eixo do casco.
import { C, L, TAU, srgb, vnoise2 } from './kit.js';
import { gnoise2 } from '../../utils/noise.js';

export const D = Math.PI / 180;
export const R0 = 1.975, BELLY = 2.165, LIN = 0.11, FL = -0.62, PITCH = 0.79, SX = 1.09, TOTAL = 37.57;
// Estações: antepara do cockpit, portas, primeira fileira, antepara de trás e onde começa o cone
export const ST = { bico: 4.5, porta1: 5.95, divisa: 6.42, fila1: 6.80, porta2: 29.70, fim: 30.85 };
export const ROWS = 28;
export const rowS = (r) => ST.fila1 + (r - 0.5) * PITCH;
export const WIN0 = 6.98, WP = 0.533, WA = 10.25 * D; // primeira janela, passo entre elas e o ângulo do centro
export const winS = (k) => WIN0 + k * WP;
export const TILT = WA;
export const nearWin = (s) => Math.round((s - WIN0) / WP);
export const EXITS = [15, 17]; // janelas que ficam nas saídas sobre a asa
// Meia largura e meia altura do trecho da casca que cada janela ocupa
export const HZ = 0.155, HV = 5.75 * D * R0;

export const A = [-90, -72, -54, -38, -24, -10, 4.5, 16, 30, 45, 60, 75, 90, 105, 120, 135, 150, 164, 175.5, 190, 204, 218, 234, 252, 270].map((d) => d * D);
export const NA = A.length - 1;
export const PRIMER = srgb(0x848f4c), PANEL = srgb(0xdddbd4), PANEL2 = srgb(0xaeb1b1), VINYL = srgb(0x303437), RODAPE = srgb(0x80888b);
export const CARPET = srgb(0x2f414b), SEAT = srgb(0x39586a), SEAT2 = srgb(0x2b6670), COURO = srgb(0x272d32), BLANKET = srgb(0xc9bd8f);
export const GLASS = srgb(0xb9cdd0);
export const skinCol = (i) => (i === 5 || i === 18 ? C.orange : i === 4 || i === 19 || i === 3 || i === 20 ? C.teal : i < 3 || i > 20 ? C.metal : C.white);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Perfil do nariz em cada estação: linha de cima, linha de baixo e meia largura. O para-brisa ocupa a rampa entre 1,5 e 2,5 m
const NARIZ = [[0, -0.55, -0.55, 0.02], [0.06, -0.31, -0.79, 0.26], [0.2, -0.10, -1.02, 0.50], [0.45, 0.11, -1.26, 0.78], [0.8, 0.31, -1.49, 1.03], [1.15, 0.46, -1.66, 1.22], [1.5, 0.64, -1.79, 1.37], [1.95, 1.03, -1.92, 1.54], [2.45, 1.44, -2.03, 1.69], [2.95, 1.70, -2.10, 1.81], [3.5, 1.87, -2.145, 1.905], [ST.bico, R0, -BELLY, R0]];
// Curva suave que passa pelos pontos sem ondular entre eles
export const curva = (P, k) => {
  const n = P.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][k] - P[i][k]) / (P[i + 1][0] - P[i][0]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(0);
  return (s) => {
    let i = 0;
    while (i < n - 2 && s > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], t = clamp((s - P[i][0]) / h), a = t * t * (3 - 2 * t);
    return P[i][k] * (1 - a) + P[i + 1][k] * a + h * t * (1 - t) * (m[i] * (1 - t) - m[i + 1] * t);
  };
};
const NTOP = curva(NARIZ, 1), NBOT = curva(NARIZ, 2), NLAR = curva(NARIZ, 3);
// Medidas do casco em cada estação: altura do eixo, meia altura de cima, meia altura de baixo e meia largura
export function casco(s) {
  if (s < ST.bico) {
    const t = clamp((ST.bico - s) / ST.bico), y = -0.55 * t * t;
    return [y, Math.max(0.01, NTOP(s) - y), Math.max(0.01, y - NBOT(s)), NLAR(Math.max(0, s))];
  }
  if (s <= ST.fim) return [0, R0, BELLY - 0.95 * smooth(24.8, ST.fim, s) ** 1.2, R0];
  const t = clamp((s - ST.fim) / (TOTAL - ST.fim)), y = 1.15 * t ** 1.25, top = R0 - 0.55 * t ** 2.2, bot = -1.215 + 2.08 * t ** 0.95;
  return [y, Math.max(0.02, top - y), Math.max(0.02, y - bot), R0 * (1 - 0.87 * t ** 1.45)];
}
// Ponto da casca no ângulo a: off entra na chapa em metros
export function hp(a, s, off = 0) {
  const [y, u, b, w] = casco(s), c = Math.cos(a), q = Math.sin(a);
  return [c * Math.max(0, w - off), y + q * Math.max(0, (q >= 0 ? u : b) - off)];
}

// ---- Geometria básica ----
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
// Retângulo de cantos redondos e o retângulo vivo em volta dele, no mesmo ângulo
export const rr = (t, hx, hy, n = 3.4) => {
  const c = Math.cos(t), s = Math.sin(t);
  return [Math.sign(c) * Math.abs(c) ** (2 / n) * hx, Math.sign(s) * Math.abs(s) ** (2 / n) * hy];
};
// Faixa entre dois contornos fechados. nf(i): normal de cada par
export function faixa(g, P, Q, nf, us = 1.5) {
  const n = P.length, ids = P.map((p, i) => {
    const m = nf(i);
    return [g.v(...p, ...m, p[2] * us, p[1] * us), g.v(...Q[i], ...m, Q[i][2] * us, Q[i][1] * us)];
  });
  for (let i = 0; i < n; i++) {
    const a = ids[i], b = ids[(i + 1) % n];
    face(g, a[0], b[0], b[1], a[1]);
  }
}
// Almofada: anéis arredondados ao longo de um caminho no plano yz. secs: [y, z, largura, espessura, giro]
// giro 0 = espessura para cima (assento), π/2 = espessura para a frente (encosto)
export function pad(g, secs, n = 8, us = 4.2, ou = 0) {
  const T = Array.from({ length: n }, (_, i) => (i + 0.5) / n * TAU), rows = [];
  let len = 0;
  secs.forEach(([y, z, w, t, f], k) => {
    if (k) len += Math.hypot(y - secs[k - 1][0], z - secs[k - 1][1]);
    const cf = Math.cos(f), sf = Math.sin(f), row = [];
    for (let i = 0; i <= n; i++) {
      const a = T[i % n], [x, q] = rr(a, w / 2, t / 2), nx = Math.cos(a) / w, nq = Math.sin(a) / t, l = Math.hypot(nx, nq);
      row.push(g.v(x, y + q * cf, z + q * sf, nx / l, (nq / l) * cf, (nq / l) * sf, ou + x * us, len * us + (q < 0 ? 0.5 : 0)));
    }
    rows.push(row);
  });
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) face(g, rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
  for (const [k, o] of [[0, 1], [secs.length - 1, -1]]) {
    const s = secs[k], q = secs[k + o], d = [s[0] - q[0], s[1] - q[1]], l = Math.hypot(...d) || 1, [y, z, w, t, f] = s, cf = Math.cos(f), sf = Math.sin(f);
    const c = T.map((a) => {
      const [x, e] = rr(a, w / 2, t / 2);
      return g.v(x, y + e * cf, z + e * sf, 0, d[0] / l, d[1] / l, ou + x * us, e * us);
    });
    for (let i = 1; i < n - 1; i++) face(g, c[0], c[i], c[i + 1]);
  }
}
// Casca em tiras longitudinais. P(a, z) -> [x, y]; dir 1 = para fora, −1 = para dentro
export function skin(S, o) {
  const g = o.g || S.g, { Z, P, dir = 1, i0 = 0, i1 = NA } = o, us = o.us ?? 0.938, za = Z[0], zb = Z[Z.length - 1], e = 0.03, f = 0.12;
  for (let i = i0; i < i1; i++) {
    g.set(o.col(i), o.layer ?? L.HULL, o.rough ?? 0.75, o.metal ?? 0.12);
    const ids = [];
    for (let j = 0; j < Z.length; j++) for (const a of [A[i], A[i + 1]]) {
      const z = Z[j] + (j === 0 && o.j0 ? o.j0(a) : j === Z.length - 1 && o.j1 ? o.j1(a) : 0), p = P(a, z), q0 = P(a - e, z), q1 = P(a + e, z), r0 = P(a, z - f), r1 = P(a, z + f);
      const tx = q1[0] - q0[0], ty = q1[1] - q0[1], ux = r1[0] - r0[0], uy = r1[1] - r0[1], n = [ty * 2 * f, -tx * 2 * f, tx * uy - ty * ux], l = (Math.hypot(...n) || 1) * dir;
      const w = Math.min(Math.abs(z - za), Math.abs(z - zb)), soot = o.soot ? 1 - o.soot * Math.exp(-w * 1.3) * (0.5 + vnoise2(a * 2.4, z * 1.1, 9)) : 1;
      ids.push(g.v(p[0], p[1], z, n[0] / l, n[1] / l, n[2] / l, z * us, a * R0 * us, dir < 0 ? 0.62 : 1, Math.max(0.12, soot) * (0.93 + 0.14 * vnoise2(a * 5, z * 0.8, 31))));
    }
    for (let j = 0; j < Z.length - 1; j++) if (!o.skip?.(i, j)) face(g, ids[j * 2], ids[j * 2 + 1], ids[j * 2 + 3], ids[j * 2 + 2]);
  }
}
// Borda rasgada determinística
export const jag = (seed, k = 0.42) => (a) => (gnoise2(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2, seed) * 1.5 + gnoise2(Math.cos(a) * 6 + seed, Math.sin(a) * 6, seed + 4) * 0.7) * k;
// Silhueta distante: dez lados, com tampas escuras
export function silhueta(S, zs, P) {
  const f = S.f, n = 10, rows = zs.map((z) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU, p = P(a, z);
    return f.set(p[1] > -0.3 ? C.white : C.teal, L.PAINT, 0.7, 0.1).v(p[0], p[1], z, Math.cos(a), Math.sin(a), 0, z * 0.3, i * 0.6);
  }));
  for (let k = 0; k < zs.length - 1; k++) for (let i = 0; i < n; i++) face(f, rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
  f.set(C.black, L.PLASTIC, 1);
  for (const [z, s] of [[zs[0], Math.sign(zs[0] - zs[zs.length - 1])], [zs[zs.length - 1], Math.sign(zs[zs.length - 1] - zs[0])]]) {
    const c = Array.from({ length: n }, (_, i) => f.v(...P((i / n) * TAU, z), z, 0, 0, s, 0, 0));
    for (let i = 1; i < n - 1; i++) face(f, c[0], c[i], c[i + 1]);
  }
}
