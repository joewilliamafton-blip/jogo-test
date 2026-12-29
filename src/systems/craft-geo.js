// Oficina: formas das peças feitas à mão. Pedra lascada, cabo talhado, tiras de couro, betume e ferro forjado.
import { LAYER as L } from '../render/layers.js';
import { srgb, norm, cross, sub } from '../utils/geo.js';
import { gnoise3 } from '../utils/noise.js';

export const TINTA = {
  silex: srgb(0x6e685e), silexE: srgb(0x4c4a48), basalto: srgb(0x4d4c4b), obsidiana: srgb(0x1a1820), cortex: srgb(0xcfc3aa),
  freixo: srgb(0xc49a66), nogueira: srgb(0x7c5533), escura: srgb(0x583a24), tendao: srgb(0xa98a5c), cruCouro: srgb(0xa87f52), couro: srgb(0x6d4329), couroE: srgb(0x3f2819),
  betume: srgb(0x1f1610), ferro: srgb(0x7d8288), aco: srgb(0xc9ced2), fio: srgb(0xe6eaec), osso: srgb(0xe4d8bd), corda: srgb(0xb49862),
};
// Sorteio repetível: a mesma semente dá sempre a mesma peça
export const sorte = (s) => {
  let a = (s * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Curva suave que passa por todos os pontos
export function spline(P, n, fechada = false) {
  const N = P.length, k = P[0].length, out = [], q = (i) => (fechada ? P[((i % N) + N) % N] : P[clamp(i, 0, N - 1)]), S = fechada ? N : N - 1;
  for (let i = 0; i < n; i++) {
    const t = (i / (fechada ? n : n - 1)) * S, a = Math.min(S - 1, Math.floor(t)), f = t - a, p0 = q(a - 1), p1 = q(a), p2 = q(a + 1), p3 = q(a + 2), r = [];
    for (let c = 0; c < k; c++) r.push(0.5 * (2 * p1[c] + (p2[c] - p0[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * f * f * f));
    out.push(r);
  }
  return out;
}
// Reparte uma linha em pedaços de mesmo comprimento
function passo(P, n) {
  const d = [0];
  for (let i = 1; i < P.length; i++) d.push(d[i - 1] + Math.hypot(...P[i].map((v, c) => v - P[i - 1][c])));
  const out = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = (i / (n - 1)) * d[d.length - 1];
    while (j < d.length - 2 && d[j + 1] < s) j++;
    const f = (s - d[j]) / (d[j + 1] - d[j] || 1);
    out.push(P[j].map((v, c) => mix(v, P[j + 1][c], f)));
  }
  return out;
}

// Pedra lascada dos dois lados. Contorno no plano y-z e espessura em x. Cada lasca é uma concha rasa que nasce na borda
// e vai até a linha alta do meio; o encontro de duas lascas deixa a aresta viva típica do sílex.
// out: [[y, z, canto?]...]  eixo: [[y, z, altura 0..1]...]  th: meia espessura  cego(y, z): meia espessura da borda (0 = fio)
export function lascada(g, o) {
  const R = sorte(o.seed ?? 1), n = o.n ?? 15, m = 3, th = o.th, col = o.col ?? TINTA.silex, rough = o.rough ?? 1, esc = o.esc ?? 13, layer = o.layer ?? L.FLINT;
  const rho = o.aneis ?? [0, 0.1, 0.34, 0.66, 1], cova = o.cova ?? 0.34, crt = o.cortex ?? 0;
  // Contorno: trechos entre cantos, cada um com a sua parte dos pontos
  const P = o.out, N = P.length, cantos = P.map((p, i) => (p[2] ? i : -1)).filter((i) => i >= 0), trechos = [];
  if (!cantos.length) trechos.push(passo([...spline(P.map((p) => p.slice(0, 2)), 90, true), P[0].slice(0, 2)], 91));
  else cantos.forEach((a, k) => {
    const b = cantos[(k + 1) % cantos.length], q = [];
    for (let i = a; ; i = (i + 1) % N) {
      q.push(P[i].slice(0, 2));
      if (i === b && q.length > 1) break;
    }
    trechos.push(passo(spline(q, 40), 41));
  });
  const comp = (T) => T.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - T[i - 1][0], p[1] - T[i - 1][1]) : 0), 0), tot = trechos.reduce((s, T) => s + comp(T), 0), B = [];
  for (const T of trechos) {
    const k = Math.max(3, Math.round((n * m * comp(T)) / tot));
    passo(T, k + 1).slice(0, -1).forEach((p) => B.push(p));
  }
  const M = B.length, E = o.eixo, soma = [0];
  // Ponto da linha alta mais próximo da borda
  const meio = (y, z) => {
    let bd = 1e9, r = null;
    for (let i = 0; i < E.length - 1; i++) {
      const a = E[i], b = E[i + 1], dy = b[0] - a[0], dz = b[1] - a[1], f = clamp(((y - a[0]) * dy + (z - a[1]) * dz) / (dy * dy + dz * dz + 1e-12)), qy = a[0] + dy * f, qz = a[1] + dz * f, d = Math.hypot(y - qy, z - qz);
      if (d < bd) {
        bd = d;
        r = [qy, qz, mix(a[2] ?? 1, b[2] ?? 1, f)];
      }
    }
    return r;
  };
  const corte = () => {
    const c = [];
    for (let i = Math.floor(R() * 2); i < M - 1; i += 2 + Math.floor(R() * 2.6)) c.push(i);
    return c;
  };
  const cA = corte(), cB = corte(), borda = [];
  // Borda serrilhada: cada lasca tira um pedacinho do contorno
  for (let i = 0; i < M; i++) {
    let k = cA.length - 1;
    while (k > 0 && cA[k] > i) k--;
    const a = cA[k], b = cA[k + 1] ?? cA[0] + M, u = clamp(((i < a ? i + M : i) - a) / (b - a)), T = meio(...B[i]), d = Math.hypot(T[0] - B[i][0], T[1] - B[i][1]), c = Math.min(o.serra ?? 0.0022, d * 0.2) * Math.sin(Math.PI * u) / Math.max(1e-6, d);
    borda.push([mix(B[i][0], T[0], c), mix(B[i][1], T[1], c), T, Math.sin(i * 2.1 + (o.seed ?? 1)) * (o.onda ?? 0.0007)]);
    if (i) soma.push(soma[i - 1] + Math.hypot(borda[i][0] - borda[i - 1][0], borda[i][1] - borda[i - 1][1]));
  }
  soma.push(soma[M - 1] + Math.hypot(borda[0][0] - borda[M - 1][0], borda[0][1] - borda[M - 1][1]));
  const cego = o.cego ?? (() => 0), perfil = (r) => 1 - Math.pow(1 - r, o.lente ?? 1.75);
  for (const s of [1, -1]) {
    const C = s > 0 ? cA : cB, K = C.length, rg = C.map(() => 0.9 + R() * 0.24);
    for (let k = 0; k < K; k++) {
      const a = C[k], b = k + 1 < K ? C[k + 1] : C[0] + M, w = b - a, fundo = cova * (0.55 + R() * 0.75), tom = 0.86 + R() * 0.26, dv = R(), crx = R() < crt, G = [];
      for (let i = 0; i <= w; i++) {
        const id = (a + i) % M, Q = borda[id], T = Q[2], u = i / w, L0 = Math.hypot(T[0] - Q[0], T[1] - Q[1]), e = cego(Q[0], Q[1]), hs = th * T[2], rr = mix(rg[k], rg[(k + 1) % K], u);
        G.push(rho.map((r) => {
          const q = r / 0.26, bulbo = q * Math.exp(1 - q) * (1 - r ** 4), h = Math.max(0.0003, e + (hs - e) * perfil(r) * (r > 0.02 && r < 0.98 ? rr : 1) - fundo * hs * Math.sin(Math.PI * u) * bulbo);
          return [s * h + Q[3] * (1 - r), mix(Q[0], T[0], r), mix(Q[1], T[1], r), (soma[a + i >= M ? id : a + i] + (a + i >= M ? soma[M] : 0)) * esc, r * L0 * esc + dv];
        }));
      }
      const base = g.count, J = rho.length;
      g.set(crx ? TINTA.cortex : col, crx ? L.ROCK : layer, crx ? 1.1 : rough, 0);
      for (let i = 0; i <= w; i++) for (let j = 0; j < J; j++) {
        const A = G[Math.max(0, i - 1)][j], D = G[Math.min(w, i + 1)][j], U = G[i][Math.max(0, j - 1)], V = G[i][Math.min(J - 1, j + 1)], c = G[i][j];
        let nn = norm(cross([D[0] - A[0], D[1] - A[1], D[2] - A[2]], [V[0] - U[0], V[1] - U[1], V[2] - U[2]]));
        if (nn[0] * s < 0) nn = nn.map((v) => -v);
        if (!(Math.hypot(...nn) > 0.5)) nn = [s, 0, 0];
        g.v(c[0], c[1], c[2], ...nn, c[3], c[4], (o.ao ? o.ao(c[1], c[2]) : 1) * (j && j < J - 1 ? 0.94 : 1), tom * (o.clara ? 1 + o.clara * (1 - rho[j]) ** 3 : 1));
      }
      for (let i = 0; i < w; i++) for (let j = 0; j < J - 1; j++) {
        const q = base + i * J + j;
        if (s > 0) g.i.push(q, q + J, q + 1, q + 1, q + J, q + J + 1);
        else g.i.push(q, q + 1, q + J, q + 1, q + J + 1, q + J);
      }
    }
  }
  // Borda cega (cabeça do machado, base da ponta): fecha o espaço entre os dois lados
  g.set(col, layer, rough, 0);
  for (let i = 0; i < M; i++) {
    const a = borda[i], b = borda[(i + 1) % M], ea = cego(a[0], a[1]), eb = cego(b[0], b[1]);
    if (ea < 0.0012 && eb < 0.0012) continue;
    const nn = norm([0, -(b[1] - a[1]), b[0] - a[0]]), T = a[2], out = (a[0] - T[0]) * nn[1] + (a[1] - T[1]) * nn[2] < 0 ? -1 : 1, q = [];
    for (const [p, e] of [[a, ea], [b, eb]]) for (const s of [1, -1]) q.push(g.v(s * Math.max(e, 0.0003) + p[3], p[0], p[1], 0, nn[1] * out, nn[2] * out, i * 0.15, s * e * esc, 0.9, 0.95));
    g.i.push(q[0], q[1], q[2], q[2], q[1], q[3], q[0], q[2], q[1], q[2], q[3], q[1]);
  }
  return g;
}

// Cabo de madeira talhado. pts: [[x, y, z, raio em x, raio em z]...] de baixo para cima
export function cabo(g, pts, o = {}) {
  const seg = o.seg ?? 9, n = o.n ?? 13, C = spline(pts, n), us = o.us ?? 1, vs = o.vs ?? 1.7, sd = o.seed ?? 1, base = g.count, W = seg + 1, tosco = o.tosco ?? 0.02;
  g.set(o.col ?? TINTA.freixo, o.layer ?? L.GRAIN, o.rough ?? 1);
  // Pontas arredondadas à faca
  const A = [...C];
  if (o.p0 !== false) A.unshift(C[0].map((v, c) => (c > 2 ? v * 0.72 : c === 1 ? v - C[0][3] * 0.28 : v)));
  if (o.p1 !== false) A.push(C[n - 1].map((v, c) => (c > 2 ? v * 0.72 : c === 1 ? v + C[n - 1][3] * 0.28 : v)));
  const N = A.length;
  let len = 0;
  for (let i = 0; i < N; i++) {
    const p = A[i], a = A[Math.max(0, i - 1)], b = A[Math.min(N - 1, i + 1)], T = norm(sub(b, a)), Zx = norm(cross([1, 0, 0], T)), X = norm(cross(T, Zx)), dr = (b[3] + b[4] - a[3] - a[4]) / 2 / (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1);
    if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    for (let j = 0; j <= seg; j++) {
      const q = ((j % seg) / seg) * 6.28319, c = Math.cos(q), s = Math.sin(q), k = 1 + tosco * gnoise3(c * 1.7 + sd * 3, p[1] * 16, s * 1.7) * 2.4, rx = p[3] * k, rz = p[4] * k;
      const nx = c / p[3], nz = s / p[4], l = Math.hypot(nx, nz), N2 = [(X[0] * nx + Zx[0] * nz) / l - T[0] * dr, (X[1] * nx + Zx[1] * nz) / l - T[1] * dr, (X[2] * nx + Zx[2] * nz) / l - T[2] * dr], t = i / (N - 1);
      g.v(p[0] + X[0] * c * rx + Zx[0] * s * rz, p[1] + X[1] * c * rx + Zx[1] * s * rz, p[2] + X[2] * c * rx + Zx[2] * s * rz, ...N2, (j / seg) * us + sd * 0.37, len * vs + sd * 0.21, o.ao ? o.ao(p[1]) : 1, o.tint ? o.tint(t, q, p[1]) : 1);
    }
  }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) {
    const a = base + i * W + j;
    g.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
  }
  const top = o.topo ?? [o.col ?? TINTA.freixo, L.RINGS, 1];
  g.capRing(A[0].slice(0, 3), base, seg, norm(sub(A[0], A[1])), false, top);
  g.capRing(A[N - 1].slice(0, 3), base + (N - 1) * W, seg, norm(sub(A[N - 1], A[N - 2])), true, top);
  return g;
}

// Tira chata sobre um caminho. N: para fora em cada ponto. A tira tem miolo cheio e bordas caídas.
export function tira(g, P, N, w, t, o = {}) {
  const base = g.count, n = P.length, vs = o.vs ?? 5, us = o.us ?? w * 40, inc = o.inc ?? 0;
  let len = o.v0 ?? 0;
  for (let i = 0; i < n; i++) {
    const T = norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), M = norm(N[i]), S = norm(cross(T, M));
    if (i) len += Math.hypot(...sub(P[i], P[i - 1]));
    const f = o.fina && (i === 0 || i === n - 1) ? 0.45 : 1, hw = (w / 2) * f, tom = 1 + (o.var ?? 0.08) * Math.sin(i * 1.7 + (o.seed ?? 0) * 5);
    for (const [a, h, na, nb, u] of [[-1, 0, -0.85, 0.5, 0], [-0.74, 1 + inc, -0.3, 0.95, 0.13], [0.74, 1 - inc, 0.3, 0.95, 0.87], [1, 0, 0.85, 0.5, 1]]) g.v(
      P[i][0] + S[0] * a * hw + M[0] * h * t, P[i][1] + S[1] * a * hw + M[1] * h * t, P[i][2] + S[2] * a * hw + M[2] * h * t,
      S[0] * na + M[0] * nb, S[1] * na + M[1] * nb, S[2] * na + M[2] * nb, u * us, len * vs, h ? 1 : 0.55, tom * (h ? 1 : 0.72));
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 3; j++) {
    const a = base + i * 4 + j;
    g.i.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
  }
  return g;
}
const oval = (a, rx, rz, p = 2) => {
  const c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.pow(Math.abs(c) / rx, p) + Math.pow(Math.abs(s) / rz, p), -1 / p);
  return [c * r, s * r];
};
// Voltas de tira ou cordão em volta do cabo, de y0 a y1. rx/rz: número ou função da altura
export function voltas(g, o) {
  const { y0, y1 } = o, w = o.w ?? 0.006, t = o.t ?? 0.0016, nv = o.n ?? Math.max(1, Math.round(Math.abs(y1 - y0) / (w * 0.86))), seg = o.seg ?? 11, R = sorte(o.seed ?? 3), f = (v, y) => (typeof v === 'function' ? v(y) : v), P = [], N = [], q = nv * seg;
  const jt = Array.from({ length: nv + 2 }, () => (R() - 0.5) * w * (o.solta ?? 0.35)), jr = Array.from({ length: nv + 2 }, () => R() * t * (o.monte ?? 0.8));
  for (let i = 0; i <= q; i++) {
    const v = i / seg, k = Math.floor(v), e = v - k, a = v * 6.28319 + (o.a0 ?? 0), y = mix(y0, y1, i / q) + mix(jt[k], jt[k + 1], e) + (o.torto ?? 0) * Math.sin(a + (o.seed ?? 0)), [x, z] = oval(a, f(o.rx, y), f(o.rz ?? o.rx, y), o.p ?? 2), ex = mix(jr[k], jr[k + 1], e), l = Math.hypot(x, z);
    P.push([(o.cx ? f(o.cx, y) : 0) + x * (1 + ex / l), y, (o.cz ? f(o.cz, y) : 0) + z * (1 + ex / l)]);
    N.push([x / f(o.rx, y) ** 2, 0, z / f(o.rz ?? o.rx, y) ** 2]);
  }
  g.set(o.col ?? TINTA.tendao, o.layer ?? L.GRAIN, o.rough ?? 0.95);
  if (o.cordao) g.tube(P, w / 2, 5, { us: 0.5, vs: 10 });
  else tira(g, P, N, w, t, { seed: o.seed, inc: o.inc, fina: true, vs: o.vs, us: o.us });
  return { P, N };
}
// Amarração em X: laçadas que descem de um lado e sobem do outro, prendendo a pedra no cabo
export function cruz(g, o) {
  const w = o.w ?? 0.006, t = o.t ?? 0.0018, seg = o.seg ?? 16, R = sorte(o.seed ?? 9);
  g.set(o.col ?? TINTA.tendao, o.layer ?? L.GRAIN, o.rough ?? 0.95);
  for (let k = 0; k < (o.n ?? 2); k++) for (const s of [1, -1]) {
    const P = [], N = [], d = (k - ((o.n ?? 2) - 1) / 2) * w * 0.95 + (R() - 0.5) * w * 0.3, fora = t * (k + (s > 0 ? 0 : 0.8)) * 0.55;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * 6.28319 + 0.4, [x, z] = oval(a, o.rx + fora, o.rz + fora, o.p ?? 3);
      P.push([x + (o.cx ?? 0), o.y + d + s * o.h * Math.sin(a - (o.fase ?? 0)), z + (o.cz ?? 0)]);
      N.push(norm([Math.sign(x) * Math.abs(x / o.rx) ** 2 / o.rx, 0, Math.sign(z) * Math.abs(z / o.rz) ** 2 / o.rz]));
    }
    tira(g, P, N, w, t, { seed: k * 2 + s });
  }
  return g;
}
// Nó com as pontas soltas
export function no(g, x, y, z, w, o = {}) {
  g.set(o.col ?? TINTA.tendao, o.layer ?? L.GRAIN, 1);
  g.push(x, y, z, 0.3, o.a ?? 0, 0.4).ball(w * 0.95, w * 0.8, w * 0.7, 7, 5, (d) => 1 + 0.18 * Math.sin(d[1] * 5 + d[0] * 3)).pop();
  const l = o.l ?? 0.05, c = Math.cos(o.a ?? 0), s = Math.sin(o.a ?? 0);
  for (const [k, d] of [[1, 0.8], [-1, 1.1]]) {
    const P = [], N = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5;
      P.push([x + (c * k * 0.35 + s * 0.35) * l * u * d, y - l * d * (u * u * 0.9 + u * 0.12), z + (-s * k * 0.35 + c * 0.35) * l * u * d]);
      N.push([s * 0.8 + k * 0.2, 0.3, c * 0.8]);
    }
    tira(g, P, N, w * 0.8, w * 0.22, { fina: true });
  }
  return g;
}
// Betume e resina que colam a pedra: massa escura e irregular em volta do encaixe
export function betume(g, y, rx, rz, h, o = {}) {
  const sd = o.seed ?? 4;
  return g.set(o.col ?? TINTA.betume, L.PLASTIC, o.rough ?? 0.75).push(o.x ?? 0, y, o.z ?? 0).ball(rx, h, rz, 12, 8, (d) => 1 + 0.16 * gnoise3(d[0] * 2.6 + sd, d[1] * 2.6, d[2] * 2.6) + 0.05 * gnoise3(d[0] * 7, d[1] * 7 + sd, d[2] * 7), { ao: () => 0.92 }).pop();
}

// Peça forjada: seções [[x, y, z]...] ligadas em sequência. Cada aresta do contorno fica viva.
// mats: material de cada trecho [cor, camada, rugosidade, metal]
export function forja(g, secs, mats, o = {}) {
  const n = secs[0].length, S = secs.length, lista = Array.isArray(mats[0]?.[0]) ? mats : null, esc = o.esc ?? 9;
  for (let j = 0; j < n; j++) {
    const j1 = (j + 1) % n;
    for (let i = 0; i < S - 1; i++) {
      const M = lista ? lista[Math.min(i, lista.length - 1)] : mats, q = [];
      g.set(...M);
      for (const ii of [i, i + 1]) for (const jj of [j, j1]) {
        // Normal suave ao longo da peça, viva entre faces; muda de vez onde o material muda (fio polido)
        const lim0 = lista && i > 0 && lista[Math.min(i - 1, lista.length - 1)] !== M ? i : 0, lim1 = lista && i < S - 2 && lista[Math.min(i + 1, lista.length - 1)] !== M ? i + 1 : S - 1;
        const a = secs[Math.max(lim0, ii - 1)][jj], b = secs[Math.min(lim1, ii + 1)][jj], c = secs[ii][j], d = secs[ii][j1], p = secs[ii][jj];
        let nn = norm(cross(sub(d, c), sub(b, a)));
        const m = [0, 1, 2].map((e) => secs[ii].reduce((s, v) => s + v[e], 0) / n), out = sub([(c[0] + d[0]) / 2, (c[1] + d[1]) / 2, (c[2] + d[2]) / 2], m);
        if (nn[0] * out[0] + nn[1] * out[1] + nn[2] * out[2] < 0) nn = nn.map((v) => -v);
        const u = Math.abs(nn[0]) > 0.5 ? p[1] : p[0];
        q.push(g.v(...p, ...nn, u * esc, p[2] * esc, o.ao ? o.ao(p) : 1, o.tint ? o.tint(p) : 1));
      }
      const [A, B, D, E] = q, pa = secs[i][j], pb = secs[i][j1], pd = secs[i + 1][j], fn = cross(sub(pb, pa), sub(pd, pa)), nk = A * 3;
      if (fn[0] * g.n[nk] + fn[1] * g.n[nk + 1] + fn[2] * g.n[nk + 2] > 0) g.i.push(A, B, D, B, E, D);
      else g.i.push(A, D, B, B, D, E);
    }
  }
  // Tampas
  for (const [i, s] of [[0, 1], [S - 1, -1]]) {
    if (o.tampas === false) break;
    const q = secs[i], m = [0, 1, 2].map((e) => q.reduce((t, v) => t + v[e], 0) / n), z = sub(m, [0, 1, 2].map((e) => secs[i + s].reduce((t, v) => t + v[e], 0) / n)), nn = norm(z);
    g.set(...(lista ? lista[i ? lista.length - 1 : 0] : mats));
    const c = g.v(...m, ...nn, 0, 0), ids = q.map((p) => g.v(...p, ...nn, p[0] * esc, p[1] * esc));
    for (let j = 0; j < n; j++) {
      const a = q[j], b = q[(j + 1) % n], f = cross(sub(a, m), sub(b, m));
      if (f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] > 0) g.i.push(c, ids[j], ids[(j + 1) % n]);
      else g.i.push(c, ids[(j + 1) % n], ids[j]);
    }
  }
  return g;
}
// Seção retangular com quinas quebradas, no plano x-y, na profundidade z. m: divisões da lateral, para fio curvo
export const quina = (x, h, b, y, z, dz = () => 0, m = 0) => {
  const bx = Math.min(b, x * 0.6), by = Math.min(b, h * 0.6), P = [], lado = (s) => {
    for (let i = 0; i <= m + 1; i++) P.push([s * x, s * mix(-h + by, h - by, i / (m + 1))]);
  };
  lado(1);
  P.push([x - bx, h], [-x + bx, h]);
  lado(-1);
  P.push([-x + bx, -h], [x - bx, -h]);
  return P.map(([a, c]) => [a, y + c, z + dz(c / h)]);
};
// Empunhadura de couro: tira larga em espiral, cada volta por cima da anterior
export function punho(g, y0, y1, rx, rz, o = {}) {
  voltas(g, { y0, y1, rx, rz, w: o.w ?? 0.02, t: o.t ?? 0.0019, n: o.n ?? Math.round((y1 - y0) / 0.0145), inc: 0.5, solta: 0.12, monte: 0.25, col: o.col ?? TINTA.couro, seed: o.seed ?? 6, seg: 10, cx: o.cx, cz: o.cz, layer: L.LEATHER, vs: 16, us: 0.32 });
  // Arremates com cordão nas duas pontas
  for (const [y, s] of [[y0, 1], [y1, -1]]) voltas(g, { y0: y - s * 0.002, y1: y + s * 0.007, n: 3, w: 0.0034, t: 0.0016, rx: (typeof rx === 'function' ? rx(y) : rx) + 0.0018, rz: (typeof rz === 'function' ? rz(y) : rz) + 0.0018, cx: o.cx, cz: o.cz, col: o.linha ?? TINTA.tendao, seed: 8 + s });
  return g;
}

// Sólido de faces planas: corta um bloco por vários planos [nx, ny, nz, distância]. Pedra quebrada, carvão, minério, lingote.
export function poliedro(g, planos, o = {}) {
  const S = o.s ?? 1, esc = o.esc ?? 8, V = (x, y, z) => [x * S, y * S, z * S], sd = o.seed ?? 0;
  let F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => {
    const a = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], b = cross(n, a);
    return { n, p: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [0, 1, 2].map((k) => (n[k] + a[k] * u + b[k] * v) * 2)) };
  });
  for (const [nx, ny, nz, d] of planos) {
    const l = Math.hypot(nx, ny, nz), n = [nx / l, ny / l, nz / l], novo = [], tampa = [];
    for (const f of F) {
      const q = [];
      for (let i = 0; i < f.p.length; i++) {
        const a = f.p[i], b = f.p[(i + 1) % f.p.length], da = a[0] * n[0] + a[1] * n[1] + a[2] * n[2] - d, db = b[0] * n[0] + b[1] * n[1] + b[2] * n[2] - d;
        if (da <= 0) q.push(a);
        if (da * db < 0) {
          const t = da / (da - db), c = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
          q.push(c);
          tampa.push(c);
        }
      }
      if (q.length > 2) novo.push({ ...f, p: q });
    }
    if (tampa.length > 2) {
      const m = [0, 1, 2].map((k) => tampa.reduce((s, v) => s + v[k], 0) / tampa.length), a = norm(sub(tampa[0], m)), b = cross(n, a), P = [];
      tampa.map((v) => [Math.atan2((v[0] - m[0]) * b[0] + (v[1] - m[1]) * b[1] + (v[2] - m[2]) * b[2], (v[0] - m[0]) * a[0] + (v[1] - m[1]) * a[1] + (v[2] - m[2]) * a[2]), v]).sort((x, y) => x[0] - y[0]).forEach(([, v]) => {
        if (!P.length || Math.hypot(...sub(v, P[P.length - 1])) > 1e-5) P.push(v);
      });
      if (P.length > 2) novo.push({ n, p: P });
    }
    F = novo;
  }
  const R = sorte(sd + 77);
  for (const f of F) {
    const n = f.n, a = Math.abs(n[1]) > 0.7 ? [1, 0, 0] : norm(cross([0, 1, 0], n)), b = cross(n, a), t = 1 + (R() - 0.5) * (o.varia ?? 0.18), ids = f.p.map((v) => g.v(...V(...v), ...n, (v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) * S * esc, (v[0] * b[0] + v[1] * b[1] + v[2] * b[2]) * S * esc, 1, t));
    const c = cross(sub(f.p[1], f.p[0]), sub(f.p[2], f.p[0])), s = c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
    for (let i = 1; i < ids.length - 1; i++) s > 0 ? g.i.push(ids[0], ids[i], ids[i + 1]) : g.i.push(ids[0], ids[i + 1], ids[i]);
  }
  return g;
}
// Planos sorteados em volta de um elipsoide: quanto menor o miolo, mais angulosa a pedra
export const planosDe = (seed, n, rx = 1, ry = 1, rz = 1, miolo = 0.8) => {
  const R = sorte(seed);
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * 0.9, d = norm([Math.cos(a) * r + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.5, Math.sin(a) * r + (R() - 0.5) * 0.5]);
    return [...d, Math.hypot(d[0] * rx, d[1] * ry, d[2] * rz) * mix(miolo, 1, R())];
  });
};
// Perfil fechado [[x, y]...] esticado no eixo z, com faces vivas e tampas. mat por trecho opcional: (j) => [cor, camada, rug, metal]
export function barra(g, perf, z0, z1, o = {}) {
  const n = perf.length, esc = o.esc ?? 6, m = [0, 1].map((k) => perf.reduce((s, p) => s + p[k], 0) / n), nz = o.nz ?? 1, tor = o.torto ?? (() => [0, 0]);
  let u = 0;
  for (let j = 0; j < n; j++) {
    const a = perf[j], b = perf[(j + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let nn = [dy / l, -dx / l, 0];
    if (nn[0] * ((a[0] + b[0]) / 2 - m[0]) + nn[1] * ((a[1] + b[1]) / 2 - m[1]) < 0) nn = nn.map((v) => -v);
    if (o.mat) g.set(...o.mat(j));
    const na = o.liso?.(j) ? norm([a[0] - m[0], a[1] - m[1], 0]) : nn, nb = o.liso?.(j) ? norm([b[0] - m[0], b[1] - m[1], 0]) : nn, base = g.count;
    for (let k = 0; k <= nz; k++) {
      const t = k / nz, z = mix(z0, z1, t), [ox, oy] = tor(t);
      g.v(a[0] + ox, a[1] + oy, z, ...na, u * esc, z * (o.escZ ?? esc));
      g.v(b[0] + ox, b[1] + oy, z, ...nb, (u + l) * esc, z * (o.escZ ?? esc));
    }
    u += l;
    const vira = dx * nn[1] - dy * nn[0] > 0;
    for (let k = 0; k < nz; k++) {
      const q = base + k * 2;
      if (vira === z1 > z0) g.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      else g.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  for (const [z, s, t] of [[z0, z1 > z0 ? -1 : 1, 0], [z1, z1 > z0 ? 1 : -1, 1]]) {
    if (o.topo) g.set(...o.topo);
    const [ox, oy] = tor(t), R0 = o.raio ?? Math.max(...perf.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1]))), T = o.centro ?? m, c = g.v(m[0] + ox, m[1] + oy, z, 0, 0, s, 0.5 + (m[0] - T[0]) / R0 * 0.46, 0.5 + (m[1] - T[1]) / R0 * 0.46), ids = perf.map((p) => g.v(p[0] + ox, p[1] + oy, z, 0, 0, s, 0.5 + ((p[0] - T[0]) / R0) * 0.46, 0.5 + ((p[1] - T[1]) / R0) * 0.46));
    for (let j = 0; j < n; j++) {
      const a = perf[j], b = perf[(j + 1) % n], f = (a[0] - m[0]) * (b[1] - m[1]) - (a[1] - m[1]) * (b[0] - m[0]);
      if (f * s > 0) g.i.push(c, ids[j], ids[(j + 1) % n]);
      else g.i.push(c, ids[(j + 1) % n], ids[j]);
    }
  }
  return g;
}
