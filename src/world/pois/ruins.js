// O que os antigos deixaram: fortaleza de anéis, cidadela, templo, santuário das águas, agulhas e altar de cristal.
import { C, L, TAU, pol, srgb, vnoise2, gnoise2, smoothstep } from './parts.js';
import { CAVES, toWorld } from '../caves/defs.js';

const HALF = Math.PI / 2, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = (a) => Math.atan2(Math.cos(a), Math.sin(a)); // giro que aponta +z local para fora, no ângulo a
const pave = (S, x, z, rx, rz, yaw, col, o = {}) => S.ground(x, z, rx, rz, yaw, col, { kind: L.BRICK, k: 0.92, n: 20, edge: 2.2, ...o });

// Casa em ruínas: quatro paredes quebradas, vão de porta e janelas
function house(S, x, z, yaw, w, d, h, fn) {
  S.on(x, z, yaw, () => {
    const hw = w / 2, hd = d / 2, hf = (k) => (t) => h * cl(0.42 + 1.05 * vnoise2(t * 2.1 + k * 7 + x, z + k, 5));
    S.wall(-hw, hd, hw, hd, hf(1), 0.6, { rag: 0.7, gaps: [[w * 0.42, w * 0.42 + 1.4, -2, 2.3]], far: true, step: 1.0 });
    S.wall(hw, hd, hw, -hd, hf(2), 0.6, { rag: 0.7, gaps: [[d * 0.4, d * 0.4 + 0.9, 1.0, 2.1]], step: 1.0 });
    S.wall(hw, -hd, -hw, -hd, hf(3), 0.6, { rag: 0.7, far: true, step: 1.0 });
    S.wall(-hw, -hd, -hw, hd, hf(4), 0.6, { rag: 0.7, gaps: [[d * 0.45, d * 0.45 + 0.9, 1.0, 2.1]], step: 1.0 });
    S.rubble(hw * 0.5, -hd * 0.3, 1.9, 7, { s: 0.4 });
    fn?.(S);
  });
}
// Menir: bloco alto de seção quase retangular, gasto pelo tempo (eixo y; base na origem)
const menhir = (S, w, h, d, seed, o = {}) => {
  const p = [], n = 9;
  for (let i = 0; i <= n; i++) p.push([gnoise2(i * 0.5, seed, 3) * 0.10, (h * i) / n, gnoise2(i * 0.5, seed + 5, 3) * 0.06]);
  S.g.tube(p, (t, a) => (1 / (Math.abs(Math.cos(a) / w) ** 6 + Math.abs(Math.sin(a) / d) ** 6) ** (1 / 6)) * (1 - 0.16 * t * (o.taper ?? 1)) * (1 + 0.10 * gnoise2(a * 1.3 + seed, t * 3.1, seed) + 0.05 * gnoise2(a * 4, t * 9, seed + 2)) * (t > 0.99 ? 0.9 : 1), 22, { us: 2, vs: 0.4, cap0: true, cap1: true, capMat: [o.cap || C.stone, L.ROCK, 1] });
};
const obelisk = (S, x, z, w, h, yaw = 0, o = {}) => S.on(x, z, yaw, () => {
  S.bx(0, -0.5, 0, w * 1.9, 0.9, w * 1.9, { bevel: 0.06, us: 0.4 });
  const k = 0.68, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [(a * w) / 2, (b * w) / 2]), g = [S.g, S.f];
  for (const q of g) for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4], nx = (b[1] - a[1]) / w, nz = -(b[0] - a[0]) / w, H = o.broken ? h * o.broken : h, f = 1 - (1 - k) * (H / h);
    const v = [q.v(a[0], 0.4, a[1], nx, 0.05, nz, 0, 0, 0.8), q.v(b[0], 0.4, b[1], nx, 0.05, nz, 0.5, 0, 0.8), q.v(b[0] * f, H, b[1] * f, nx, 0.05, nz, 0.5, H * 0.4), q.v(a[0] * f, H, a[1] * f, nx, 0.05, nz, 0, H * 0.4)];
    q.quad(v[0], v[3], v[2], v[1]);
    const t = [q.v(a[0] * f, H, a[1] * f, nx * 0.7, 0.7, nz * 0.7, 0, 0), q.v(b[0] * f, H, b[1] * f, nx * 0.7, 0.7, nz * 0.7, 0.5, 0), q.v(0, H + (o.broken ? 0.12 : w * 0.7), 0, nx * 0.7, 0.7, nz * 0.7, 0.25, 0.5)];
    q.tri(t[0], t[2], t[1]);
  }
  S.push(0, h / 2, 0).cb(w * 0.45, (o.broken ? h * o.broken : h) / 2, w * 0.45).pop();
  o.fn?.(S);
});
// Coluna tombada em tambores
function fallen(S, x, z, yaw, r, l, n = 4) {
  S.lay(x, z, yaw, l, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n - 0.5) * l, b = ((i + 0.93) / n - 0.5) * l, dx = S.r.range(-0.12, 0.12) * i, y = r * 0.72;
      S.g.tube([[dx, y, a], [dx, y, (a + b) / 2], [dx, y, b]], (t, q) => r * (1 - 0.05 * Math.abs(Math.sin(q * 6)) ** 0.6), 22, { us: 3, vs: 0.5, cap0: true, cap1: true, capMat: [C.stoneL, L.ROCK, 1] });
      S.push(dx, y, (a + b) / 2, HALF, 0, 0).push(0, -(b - a) / 2, 0).cc(r, b - a).pop().pop();
    }
    S.f.push(0, r * 0.7, 0).box(r * 1.8, r * 1.8, l, { bevel: 0 }).pop();
  });
}

// ---------------------------------------------------------------- fortaleza de anéis
export function* castle(S) {
  const R = S.r, ST = C.stoneW, GA = [0.64, -1.61, 2.62], RO = 66, RM = 40;
  const st = () => S.set(ST, L.BRICK, 1);
  st();
  // Anel externo, com trechos desabados
  const TW = [[-2.62, 3.5, 9.5, 2.4], [-0.62, 3.7, 11, 1.0], [0.0, 3.3, 7.4, 3.0], [1.95, 3.6, 8.2, 2.8], [-2.05, 3.2, 6.4, 2.2]]; // ângulo, raio, altura, desabamento
  const hf = (a) => 6.2 * cl(0.18 + 1.55 * vnoise2(Math.cos(a) * 3.3 + 5, Math.sin(a) * 3.3 + 2, 4), 0.14, 1);
  S.ring(0, 0, RO, -Math.PI, Math.PI, hf, 1.7, { rag: 1.1, merlon: true, lost: 0.4, far: true, step: 1.7, gaps: [...GA.map((a) => [a - 0.043, a + 0.043, -3, 4.6]), ...TW.map(([a, r]) => [a - (r - 1.2) / RO, a + (r - 1.2) / RO, -9, 99]), [1.27 - 3.2 / RO, 1.27 + 3.2 / RO, -9, 99]] });
  yield;
  for (const a of [-2.95, -2.2, -0.9, 0.05, 1.55, 2.05]) S.rubble(...pol(RO + 1.5, a), 4.5, 12, { s: 0.62 });
  yield;
  for (const a of GA) {
    st();
    S.arch(...pol(RO, a), out(a), 4.4, 2.9, 2.0, { t: 0.75, far: true, y: S.h(...pol(RO, a)) });
    for (const k of [-0.078, 0.078]) {
      const [x, z] = pol(RO, a + k), tilt = R.range(0, 6);
      S.push(x, S.h(x, z), z);
      S.tower([[0, 8.2, 2.7]], 1.75, { rag: 0.8, merlon: true, lost: 0.35, top: (q) => 8.6 - 1.9 * (1 + Math.cos(q - tilt)), open: [[a + Math.PI, 1.1, -1, 2.2], [a, 0.45, 3.4, 5.0]], step: 1.1 });
      S.pop();
    }
    pave(S, ...pol(RO - 7, a), 13, 2.6, -a, ST, { rect: true, n: 24, edge: 3 });
  }
  yield;
  // Torres do muro; a do leste dá para subir
  for (const [a, r, h, k] of TW) {
    st();
    const [x, z] = pol(RO, a), t = R.range(0, 6);
    S.push(x, S.h(x, z), z);
    S.tower([[0, h, r]], r - 1.1, { rag: 0.9, merlon: true, lost: 0.4, top: (q) => h - k * (1 + Math.cos(q - t)), open: [[a + Math.PI, 1.2, -1, 2.3]], step: 1.2 });
    S.pop();
    S.rubble(...pol(RO - 4.5, a), 3, 8, { s: 0.5 });
  }
  yield;
  {
    st();
    const a = 1.27, [x, z] = pol(RO, a), h = 9.6;
    S.push(x, S.h(x, z), z);
    S.tower([[0, h + 0.2, 4.1]], 3.1, { merlon: true, lost: 0.15, open: [[a + Math.PI, 1.3, -1, 2.4], [a, 0.5, 2.6, 4.2], [a + 1.6, 0.5, 5.6, 7.2], [a - 1.5, 0.5, 4.4, 6.0]], step: 1.0 });
    S.disc(0, 3.2, 0, TAU, 0.04, 0.3);
    S.g.set(ST, L.BRICK, 1).push(0, 0, 0).cyl(0.42, 0.42, h, 12, { us: 2, vs: 0.3 }).pop();
    S.cc(0.42, h);
    const e = S.spiral(0.4, 3.1, 0, h, a + Math.PI + 0.45, 1, 4.8);
    S.disc(0.4, 3.15, e, e + TAU - 3.2, h, 0.3);
    S.roof(0, 0, 0, 2.3, 2.3, h - 0.5, 0, 0.6, h - 0.3);
    S.box('urna', ...pol(2.3, e + 2.2).toSpliced(1, 0, h), 0.4, [['cristal', 2], ['ferro', 2]], { id: 'u1' });
    S.pop();
  }
  yield;
  // Anel do meio: arcadas
  st();
  const N = 34, gm = [];
  for (let i = 0; i < N; i++) {
    const a = -Math.PI + ((i + 0.5) / N) * TAU;
    if (vnoise2(i * 1.7, 3, 9) > 0.36) gm.push([a - 0.05, a + 0.05, -3, 3.4]);
  }
  gm.push([GA[0] - 0.07, GA[0] + 0.07, -3, 9], [-2.75 - 0.06, -2.75 + 0.06, -3, 9]);
  S.ring(0, 0, RM, -Math.PI, Math.PI, (a) => 7.4 * cl(0.30 + 1.3 * vnoise2(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 4, 6), 0.2, 1), 1.35, { rag: 1.0, far: true, step: 1.5, gaps: gm });
  yield;
  for (const a of [-1.4, 1.4, 2.9, -0.4]) S.rubble(...pol(RM + 1, a), 3.5, 10, { s: 0.55 });
  yield;
  // Guardiões do portão interno e avenida de colunas
  for (const k of [-1, 1]) {
    const [x, z] = pol(RM + 3.2, GA[0] + k * 0.15);
    S.face(x, S.h(x, z) - 0.5, z, out(GA[0]) - k * 0.12, 1.75, { col: C.stone, seed: 3 + k, rz: k > 0 ? 0.1 : -0.03 });
  }
  yield;
  st();
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
    const r = 46 + i * 5, [x, z] = pol(r, GA[0] + (k * 4.3) / r), b = vnoise2(i * 3.1, k, 5);
    S.column(x, z, 0.46, 5.4, { broken: b > 0.42 ? 0.2 + b * 0.6 : 0 });
  }
  fallen(S, ...pol(50, GA[0] + 0.17), 0.4, 0.44, 4.6);
  yield;
  pave(S, ...pol(37, GA[0]), 26, 3.2, -GA[0], ST, { rect: true, n: 36, edge: 3.2 });
  yield;
  // Pátio interno: colunata circular com arquitraves
  const RC = 23, nc = 18, whole = [];
  st();
  for (let i = 0; i < nc; i++) {
    const a = (i / nc) * TAU + 0.12, b = vnoise2(i * 2.3, 8, 3), ok = b < 0.55;
    whole.push(ok);
    st();
    S.column(...pol(RC, a), 0.5, 6.3, { broken: ok ? 0 : 0.15 + b * 0.6, y: S.h(...pol(RC, a)) - 0.05 });
  }
  st();
  for (let i = 0; i < nc; i++) if (whole[i] && whole[(i + 1) % nc] && i % 5 !== 3) S.ring(0, 0, RC, (i / nc) * TAU + 0.12 - 0.02, ((i + 1) / nc) * TAU + 0.12 + 0.02, 7.45, 1.15, { y0: 6.62, step: 2.2, far: true });
  pave(S, 0, 0, 19, 19, 0, ST, { n: 32, edge: 2.6 });
  yield;
  // Torre central: caracol em volta de um cristal gigante
  const T = 27, ad = GA[0], turn = 8.2, a0 = ad + 0.42;
  st();
  const slits = [];
  for (let t = 0.32; t < 3.05; t += 0.37) slits.push([a0 + t * TAU, 0.6, t * turn + 1.0, t * turn + 2.5]);
  S.zone(0, 0, 8);
  S.tower([[0, 9, 7.3], [9, 18, 6.8], [18, T + 1.15, 6.3]], 4.75, { merlon: true, lost: 0.12, step: 1.1, open: [[ad, 2.0, -1, 3.3], ...slits] });
  S.arch(...pol(7.35, ad), out(ad), 2.1, 2.3, 0.7, { t: 0.45, y: 0 });
  yield;
  st();
  S.disc(0, 5.2, 0, TAU, 0.03, 0.4, { da: 0.5 });
  const e = S.spiral(3.0, 4.8, 0, T, a0, 1, turn, { rise: 0.205 });
  yield;
  st();
  S.disc(0, 3.05, 0, TAU, T, 0.45, { da: 0.6 }).disc(3.05, 4.85, e, e + TAU - 2.15, T, 0.45);
  S.gem(0, -0.6, 0, 1.55, 21, { glow: 1.25, seg: 7, rx: 0.015 });
  for (let i = 0; i < 6; i++) {
    const q = i * 1.05;
    S.push(Math.cos(q) * 1.35, -0.2, Math.sin(q) * 1.35, 0, -q, 0).gem(0, 0, 0, 0.42, 3.4 + (i % 3) * 1.6, { rz: -0.2, solid: false }).pop();
  }
  for (const y of [3, 11, 19]) S.lamp(0, y, 0, 11, [0.85, 0.40, 1.45], 1.2, { fl: 0.1 });
  S.roof(0, 0, 0, 4.7, 4.7, T - 0.6, 0, 0.72, T - 0.5);
  // Coroa: arcada fina e agulha
  st();
  for (let i = 0; i < 8; i++) S.column(...pol(2.65, (i / 8) * TAU + e + 0.2), 0.24, 3.6, { y: T, fl: 8, seg: 16 });
  st();
  S.push(0, T + 3.95, 0);
  S.g.lathe([[2.2, 0], [3.25, 0], [3.3, 0.5], [2.9, 0.62], [2.55, 2.2], [1.7, 5.4], [0.9, 9.0], [0.32, 12.2], [0.001, 12.4]], 20, { us: 6, vs: 0.3 });
  S.g.lathe([[0.001, 0.02], [2.2, 0]], 20, { us: 6 });
  S.f.lathe([[3.3, 0], [2.9, 0.6], [1.7, 5.4], [0.001, 12.4]], 8);
  S.gem(0, 11.6, 0, 0.42, 2.6, { glow: 2.2, seg: 6, solid: false });
  S.pop();
  S.box('bau', ...pol(1.35, e + 2.6).toSpliced(1, 0, T), out(e + 2.6), [['lancaF', 1], ['lingote', 2], ['cristal', 3]], { id: 'topo' });
  S.note('torre', ...pol(1.2, e + 5.0).toSpliced(1, 0, T + 0.02), out(e + 5), 'folha');
  S.spot('topo', ...pol(3.9, e + 0.6).toSpliced(1, 0, T + 0.1), 0);
  yield;
  // Contrafortes
  for (let i = 0; i < 6; i++) {
    const a = ad + ((i + 0.5) / 6) * TAU, [x, z] = pol(14, a), lost = i === 2;
    st();
    S.push(x, S.h(x, z), z, 0, -a, 0);
    S.bx(0, -0.8, 0, 2.0, lost ? 5.2 : 10.6, 1.5, { bevel: 0.06, us: 0.3, far: true });
    if (!lost) {
      S.bx(0, 9.8, 0, 1.3, 1.5, 1.0, { bevel: 0.2, us: 0.3, solid: false });
      const P = [];
      for (let q = 0; q <= 6; q++) P.push([-0.8 - q * 1.12, 7.4 + 5.4 * Math.sin((q / 6) * HALF)]);
      for (let q = 0; q < 6; q++) S.beam([P[q][0], P[q][1], 0], [P[q + 1][0] - 0.06, P[q + 1][1] + 0.04, 0], 0.95, 0.85, { col: ST, layer: L.BRICK, far: q % 2 === 0, bevel: 0.04 });
    } else S.rubble(-3, 0.5, 3, 12, { s: 0.6 });
    yield;
    S.pop();
  }
  yield;
  // Casas entre os muros
  const H6 = [[0.22, 52, 7.5, 5.6], [1.02, 54, 6.4, 5.2], [1.72, 52, 8, 6], [2.28, 53, 6.6, 5.4], [-2.4, 53, 7.4, 5.8], [-1.05, 53, 7, 5.6], [-0.25, 54, 6.4, 5]];
  for (let i = 0; i < H6.length; i++) {
    const [a, r, w, d] = H6[i];
    st();
    house(S, ...pol(r, a), out(a) + Math.PI, w, d, 3.6, () => {
      if (i === 0) S.box('urna', -w / 2 + 0.9, 0, -d / 2 + 0.9, 0.5, [['cobre', 3], ['obsidiana', 2]], { id: 'u2' });
      if (i === 2) S.box('bau', w / 2 - 1.1, 0, -d / 2 + 0.95, 0.1, [['lingote', 2], ['lamina', 2], ['corda', 1]], { id: 'b1' });
      if (i === 4) S.box('urna', w / 2 - 0.9, 0, -d / 2 + 0.9, -0.4, [['ferro', 3], ['cristal', 1]], { id: 'u3' });
      if (i === 5) S.box('urna', -w / 2 + 1, 0, -d / 2 + 0.9, 0.3, [['s_roseta', 3], ['enxofre', 2]], { id: 'u4' });
      S.ivy(0, 2.4, d / 2 + 0.32, 0, w * 0.5, 2.0, 34);
    });
    yield;
    if (i % 3 === 1) yield;
  }
  // Heras nos anéis
  for (const [r, a, h, w] of [[RO - 0.9, 0.9, 5.2, 4], [RO - 0.9, -1.2, 4.6, 4.5], [RM - 0.72, 2.0, 5, 3.6], [RM - 0.72, -0.7, 5, 3.6], [RO - 0.9, 2.9, 4.6, 4]]) S.ivy(...pol(r, a).toSpliced(1, 0, h), out(a) + Math.PI, w, 3.6, 46);
  S.ivy(...pol(7.35, ad + 0.5).toSpliced(1, 0, 8), out(ad + 0.5), 3, 6, 60);
  // O violeta tomou as pedras
  for (const [r, a, n, h] of [[11, 2.2, 6, 3.6], [17, -2.1, 5, 2.6], [30, -1.2, 7, 4.6], [33, 2.5, 5, 3.0], [58, -1.95, 6, 3.4], [47, -0.75, 5, 2.4], [29, 0.05, 4, 2.0], [62, 1.0, 4, 2.2], [20, 1.35, 4, 1.8]]) S.cluster(...pol(r, a), n, h * 0.17, h);
  yield;
  // Acampamento de estudo de Irene
  const [ix, iz] = pol(31, 0.98);
  S.tent(ix, iz, 2.4, { w: 2.4, l: 3.1, col: C.khaki, ruin: 0.2, in: () => S.box('mochila', 0.5, 0, -0.6, 0.5, [['bandagem', 2], ['barra', 1], ['tocha', 1]], { id: 'moc', col: 3 }) });
  S.on(ix - 2.6, iz + 1.8, 0.5, () => {
    S.table(0, 0, 0, 1.5, 0.75);
    S.papers(0.1, 0.785, 0, 6, 0.7);
    S.note('aneis', -0.35, 0.79, 0.05, 0.3, 'diario');
    S.lantern(0.6, 0.785, -0.2);
    S.crate(1.5, 0, 0.1, 0.62);
    S.box('caixote', -1.5, 0, 0.1, 0.2, [['racao', 1], ['corda', 1], ['s_repolho', 2]], { id: 'cx' });
  });
}

// ---------------------------------------------------------------- cidadela sobre o morro
export function* citadel(S) {
  const ST = C.stoneW, CL = srgb(0xa59c8b), q = 18.5, st = (c = ST) => S.set(c, L.BRICK, 1);
  st();
  const hf = (k) => (t) => 5.4 * cl(0.2 + 1.35 * vnoise2(t * 5 + k * 9, k, 3), 0.16, 1);
  // As muralhas terminam nas faces das torres: por dentro cada torre é uma sala
  const e = q - 2.4;
  S.wall(-e, q, e, q, hf(1), 1.5, { rag: 0.8, merlon: true, lost: 0.4, far: true, step: 1.6, gaps: [[e - 2.2, e + 2.2, -4, 4.4]] });
  S.wall(q, e, q, -e, hf(2), 1.5, { rag: 0.8, merlon: true, lost: 0.4, far: true, step: 1.6, gaps: [[5.6, 7.2, 1.2, 3.2], [12.6, 14.2, 1.2, 3.2], [19.6, 21.2, -3, 3]] });
  S.wall(e, -q, -e, -q, hf(3), 1.5, { rag: 0.8, merlon: true, lost: 0.5, far: true, step: 1.6 });
  yield;
  S.wall(-q, -e, -q, e, hf(5), 1.5, { rag: 0.8, merlon: true, lost: 0.4, far: true, step: 1.6, gaps: [[9.6, 11.2, 1.2, 3.2], [21.6, 23.2, -3, 3]] });
  S.arch(0, q, 0, 4.4, 2.6, 1.9, { t: 0.8, far: true });
  yield;
  for (const [x, z, h, k] of [[-q, q, 9.5, 1.6], [q, q, 7.0, 2.6], [q, -q, 11, 0.8], [-q, -q, 5.4, 2.4]]) {
    const w = 2.7, t = (s) => (u) => h - k * (1 + Math.sin(u * 3 + s * 2 + x));
    st();
    S.on(x, z, 0, () => {
      // Porta na face voltada para a praça, do lado de dentro da muralha que encosta no meio dela
      // e com a verga acima do chão mais alto da soleira
      const k0 = x < 0 === z < 0 ? 3.55 : 0.55, dz = z < 0 ? w : -w, dx = (u) => (z < 0 ? u - w : w - u);
      const alto = Math.max(0, S.h(dx(k0), dz), S.h(dx(k0 + 1.3), dz), S.h(dx(k0 + 0.65), dz * 1.2)), porta = [[k0, k0 + 1.3, -3, alto + 2.3]];
      S.wall(-w, w, w, w, t(0), 0.9, { rag: 0.6, merlon: true, far: true, gaps: z < 0 ? porta : [] });
      S.wall(w, w, w, -w, t(1), 0.9, { rag: 0.6, merlon: true, far: true, gaps: [[2.3, 2.8, 2.6, 4.2]] });
      S.wall(w, -w, -w, -w, t(2), 0.9, { rag: 0.6, merlon: true, far: true, gaps: z > 0 ? porta : [] });
      S.wall(-w, -w, -w, w, t(3), 0.9, { rag: 0.6, merlon: true, far: true, gaps: [[2.3, 2.8, 2.6, 4.2]] });
    });
    S.rubble(x - Math.sign(x) * 5.4, z - Math.sign(z) * 0.6, 2.2, 9, { s: 0.55 });
  }
  yield;
  // Praça e plataforma das colunas
  pave(S, 0, 8, 13, 9, 0, ST, { rect: true, n: 26, edge: 3 });
  const PY = 1.44;
  st(CL);
  S.prism([[-11.5, -14], [11.5, -14], [11.5, 1.5], [-11.5, 1.5]], -1.6, PY, { us: 0.3, far: true });
  S.prism([[-12, -14.5], [12, -14.5], [12, 2], [-12, 2]], -1.8, 0.35, { us: 0.3 });
  S.stairs(0, S.h(0, 4.4), 4.3, 0, 7.5, 7, (PY - S.h(0, 4.4)) / 7, 0.4, { solidTo: -0.8, wear: true });
  for (const s of [-1, 1]) S.bx(s * 4.3, -0.8, 3.1, 0.9, 2.9, 2.6, { bevel: 0.05, us: 0.35 });
  yield;
  const br = { '-1,1': 0.35, '1,3': 0.62, '-1,4': 0.22 };
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    st(CL);
    S.column(s * 5.6, 0.2 - i * 3.0, 0.5, 5.8, { y: PY, broken: br[`${s},${i}`] || 0 });
  }
  st(CL);
  for (const [x, a, b] of [[5.6, 0, 2], [-5.6, 2, 3]]) S.bx(x, PY + 6.42, 0.2 - ((a + b) / 2) * 3, 1.2, 0.8, (b - a) * 3 + 1.2, { bevel: 0.05, us: 0.35, far: true });
  fallen(S, -8.6, 8.5, 1.15, 0.48, 5.6);
  fallen(S, 8.4, 6.0, 0.2, 0.48, 4.2, 3);
  yield;
  // Rosto colossal ao fundo e o irmão tombado
  S.push(0, PY, -12.4);
  S.set(CL, L.BRICK, 1);
  S.bx(0, 0, -0.2, 6.4, 0.7, 3.6, { bevel: 0.05, us: 0.35, far: true });
  S.face(0, 0.6, 0, 0, 2.5, { col: CL, seed: 8 });
  S.ivy(-1.7, 5.2, 1.7, -0.3, 1.2, 2.6, 26);
  S.pop();
  yield;
  S.face(-12.6, S.h(-12.6, 10.6) - 0.9, 10.6, 0.9, 1.9, { rx: -1.1, rz: 0.3, col: C.stone, seed: 5 });
  // Mesa dos quatro sinais
  S.push(0, PY, -4.4);
  st(CL);
  S.disc(0, 1.5, 0, TAU, 0.32, 0.4, { da: 0.5 });
  S.disc(0, 1.05, 0, TAU, 0.86, 0.6, { da: 0.5 });
  ['chama', 'onda', 'lua', 'vento'].forEach((k, i) => {
    const a = (i / 4) * TAU + 0.785;
    S.sign(k, ...pol(0.62, a).toSpliced(1, 0, 0.872), 0.46, { rx: -HALF, rz: 0, col: [0.75, 0.42, 1.2], glow: 1.4 });
  });
  S.note('glifos', 0.0, 0.875, 0.0, 0.4, 'folha');
  S.lamp(0, 1.3, 0, 5, [0.6, 0.3, 1.0], 0.5, { on: (g) => 0.2 + 0.8 * (g.sky.night || 0) });
  S.pop();
  yield;
  // Aqueduto que despenca pela encosta leste
  st();
  const Y = 6.2;
  for (let i = 0; i < 5; i++) {
    const x = 22.6 + i * 4.7, y = Math.min(S.h(x - 2.3, -6), S.h(x + 2.3, -6));
    if (i < 4) S.arch(x, -6, 0, 3.5, Y - y - 1.75 - 0.6, 1.7, { t: 0.6, y, far: true, n: 7, lost: i === 3 ? [0, 1] : [] });
    if (i < 3) S.bx(x, Y - 0.62, -6, 4.75, 0.7, 1.9, { bevel: 0.04, us: 0.35, far: true });
  }
  S.box('urna', -9.6, PY, -12.4, 0.4, [['cristal', 2], ['cobre', 2]], { id: 'u1' });
  S.box('urna', 9.4, PY, -11.8, -0.5, [['s_pimenta', 3], ['obsidiana', 2]], { id: 'u2' });
  S.on(q, -q, 0, () => S.box('bau', 0.2, 0.0, -0.6, 0.0, [['lingoteC', 2], ['lingote', 1], ['remedio', 1]], { id: 'bau', lock: 'picareta', lockText: 'O entulho prende a tampa. Uma picareta deve abrir caminho.' }));
  S.on(-q, q, 0, () => S.box('urna', -0.6, 0, -0.4, 1.0, [['ferro', 3], ['couro', 1]], { id: 'u3' }));
  S.ivy(-6, 3.9, q + 0.78, 0, 5, 3.6, 50);
  S.ivy(8, 3.8, q + 0.78, 0, 4, 3.0, 40);
  S.rubble(5, 13, 3, 9, { s: 0.45 });
  S.rubble(-4, -16, 3, 9, { s: 0.6 });
}

// ---------------------------------------------------------------- templo do deserto
export function* temple(S) {
  const ST = C.sand, PY = 1.5, st = (c = ST) => S.set(c, L.BRICK, 1), W = 9.4, z0 = -15.5, z1 = 5.6;
  S.push(1.5, 0, -1, 0, 0.1, 0);
  st();
  S.prism([[-W, z0], [W, z0], [W, z1], [-W, z1]], -2.2, PY - 0.22, { us: 0.19, far: true });
  S.prism([[-W - 0.35, z0 - 0.35], [W + 0.35, z0 - 0.35], [W + 0.35, z1 + 0.35], [-W - 0.35, z1 + 0.35]], PY - 0.24, PY, { us: 0.19, bottom: true });
  S.prism([[-W - 0.7, z0 - 0.7], [W + 0.7, z0 - 0.7], [W + 0.7, z1 + 0.7], [-W - 0.7, z1 + 0.7]], -2.4, 0.4, { us: 0.3 });
  const hs = S.h(0, z1 + 4);
  S.stairs(0, hs, z1 + 3.4, 0, 6.6, 8, (PY - hs) / 8, 0.42, { solidTo: -1.2, wear: true });
  for (const s of [-1, 1]) S.bx(s * 3.95, -1.4, z1 + 1.7, 1.2, PY + 1.5, 3.4, { bevel: 0.05, us: 0.35, far: true });
  yield;
  // Fachada: seis colunas, arquitrave e frontão
  const H = 6.3, xs = [-8.2, -4.92, -1.75, 1.75, 4.92, 8.2], sd = [1.0, -2.6, -6.2, -9.8, -13.6];
  const bk = { 4: 0.55 }, bs = { '-1,2': 0.4, '1,3': 0.3, '1,4': 0.7 };
  xs.forEach((x, i) => {
    S.set(C.sandL, L.ROCK, 1);
    S.column(x, 4.3, 0.58, H, { y: PY, broken: bk[i] || 0 });
  });
  yield;
  for (let i = 0; i < sd.length; i++) for (const s of [-1, 1]) {
    S.set(C.sandL, L.ROCK, 1);
    S.column(s * 8.2, sd[i], 0.52, H, { y: PY, broken: bs[`${s},${i}`] || 0 });
  }
  yield;
  st();
  const top = PY + H + 0.5;
  S.bx(-3.3, top, 4.3, 11.2, 0.95, 1.5, { bevel: 0.05, us: 0.19, far: true });
  S.bx(7.2, top - 0.15, 4.0, 3.2, 0.95, 1.5, { bevel: 0.05, us: 0.19, far: true, rz: -0.12, ry: 0.06 });
  S.bx(-8.2, top, -4.6, 1.4, 0.95, 17, { bevel: 0.05, us: 0.19, far: true, solid: false });
  S.bx(8.2, top, -1.2, 1.4, 0.95, 5.6, { bevel: 0.05, us: 0.19, far: true, solid: false });
  S.push(0, top + 0.95, 4.3, HALF, 0, 0);
  S.prism([[-8.9, 0], [2.6, 0], [2.0, -2.2], [0, -2.9]], -0.55, 0.55, { us: 0.19, bottom: true, far: true, solid: false });
  S.pop();
  S.sign('sol', -1.6, top + 1.85, 4.88, 1.7, { col: [0.62, 0.36, 0.2] });
  // Cela: paredes, porta e teto quebrado por onde entra a luz
  st();
  const cw = 6.2, c0 = -13.8, c1 = 1.2, ch = 6.2;
  S.push(0, PY, 0);
  S.wall(-cw, c1, cw, c1, ch, 0.9, { flat: true, foot: 0, gaps: [[cw - 1.35, cw + 1.35, 0, 4.1]], far: true, step: 1.55, us: 0.19 });
  S.wall(cw, c1, cw, c0, ch, 0.9, { flat: true, foot: 0, far: true, step: 1.6, us: 0.19 });
  S.wall(cw, c0, -cw, c0, ch, 0.9, { flat: true, foot: 0, far: true, step: 1.6, us: 0.19 });
  S.wall(-cw, c0, -cw, c1, (t) => (t > 0.45 && t < 0.62 ? 3.2 : ch), 0.9, { flat: true, foot: 0, far: true, step: 1.6, rag: 0.0, us: 0.19 });
  S.bx(0, 4.1, c1 + 0.12, 3.9, 0.55, 1.1, { bevel: 0.05, us: 0.35 });
  yield;
  st();
  for (let i = 0; i < 8; i++) {
    if (i === 3 || i === 5) continue;
    const z = c1 - 0.9 - i * 1.88;
    if (i === 4) {
      S.bx(-3.4, ch, z, 6.6, 0.42, 1.8, { bevel: 0.05, us: 0.35, far: true });
      S.bx(2.6, 0.12, z + 0.3, 3.4, 0.42, 1.7, { bevel: 0.05, us: 0.35, rz: 0.25, ry: 0.3 });
    } else S.bx(0, ch, z, cw * 2 + 0.9, 0.42, 1.8, { bevel: 0.05, us: 0.35, far: true });
  }
  S.roof(0, 0, (c0 + c1) / 2, cw - 0.3, (c1 - c0) / 2 - 0.3, 6.2, 0, 0.6, 5.9);
  for (const z of [-2.6, -6.4, -10.2]) for (const s of [-1, 1]) {
    st(C.sandL);
    S.bx(s * 3.4, 0, z, 1.05, 5.4, 1.05, { bevel: 0.07, us: 0.24 });
    S.bx(s * 3.4, 5.4, z, 1.5, 0.8, 1.5, { bevel: 0.1, us: 0.4 });
    S.bx(s * 3.4, 0, z, 1.4, 0.45, 1.4, { bevel: 0.06, us: 0.4, solid: false });
  }
  yield;
  // Fundo: o rosto e os painéis dos quatro sinais
  st(C.sandD);
  S.bx(0, 0, -12.4, 5.2, 0.8, 2.4, { bevel: 0.05, us: 0.35 });
  S.face(0, 0.7, -12.5, 0, 1.5, { col: C.sandL, seed: 12 });
  S.lamp(0, 3.0, -9.6, 9, [1.0, 0.62, 0.34], 0.55, { on: (g) => 0.4 + 0.6 * (g.sky.night || 0) });
  [['onda', -1, -4.5], ['vento', -1, -8.3], ['chama', 1, -4.5], ['lua', 1, -8.3]].forEach(([k, s, z]) => {
    S.g.set(C.sandD, L.ROCK, 1).push(s * (cw - 0.5), 2.3, z).box(0.14, 2.2, 1.9, { bevel: 0.04, us: 0.5 }).pop();
    S.sign(k, s * (cw - 0.58), 2.45, z, 1.45, { ry: -s * HALF, col: [0.95, 0.62, 0.34], glow: 0.5 });
  });
  S.note('murais', 0.9, 0.82, -11.55, 0.2, 'folha');
  S.box('urna', -5.0, 0, -12.5, 0.5, [['cobre', 4], ['cristal', 1]], { id: 'u1' });
  S.box('urna', 5.0, 0, -12.5, -0.5, [['s_pimenta', 3], ['remedio', 1]], { id: 'u2' });
  S.box('bau', -1.7, 0.8, -11.9, 0.35, [['lingoteC', 2], ['couro', 2], ['obsidiana', 3]], { id: 'bau' });
  yield;
  S.drift(-4.6, 0, -0.6, 1.8, 0.6, 1.6).drift(4.8, 0, -5.4, 1.5, 0.8, 2.0).drift(0, 0, -7.4, 2.2, 0.35, 1.6, { solid: false });
  S.pop();
  yield;
  S.drift(-9.6, 0, 8.4, 4.2, 1.5, 3.0, { lie: true });
  S.drift(9.4, 0, 7.6, 3.4, 1.2, 2.8, { lie: true });
  S.drift(3.2, PY - 0.02, 3.0, 2.4, 0.4, 1.2, { solid: false });
  st(C.sandL);
  fallen(S, 6.8, 12.4, 1.2, 0.55, 5.6);
  obelisk(S, -5.6, 14.6, 1.25, 7.6, 0.1);
  obelisk(S, 5.2, 15.8, 1.25, 7.6, -0.08, { broken: 0.42 });
  S.rubble(8, 3, 4, 14, { s: 0.6 });
  S.rubble(-11, -6, 4, 12, { s: 0.6 });
  S.box('urna', -7.2, S.h(-7.2, 12.0), 12.0, 0.2, [['agua', 1], ['ferro', 2]], { id: 'u3' });
  S.pop();
  yield;
  // Boca do poço da cisterna: beirada meio enterrada e a viga de onde pendia o balde
  const cv = CAVES.c_sombra, sh = cv.shafts[0], [X, , Z] = toWorld(cv, sh.x, sh.z), wx = X - S.x, wz = Z - S.z, rim = 4.3;
  S.push(wx, 0, wz);
  S.set(C.sandD, L.BRICK, 1);
  S.ring(0, 0, rim, 0, TAU, (a) => S.h(Math.cos(a) * rim, Math.sin(a) * rim) + 0.62 - 0.5 * vnoise2(a * 1.9, 3.3, 41), 0.55, { step: 1.0, us: 0.3, y0: Math.min(...[0, 1, 2, 3].map((i) => S.h(Math.cos(i * 1.57) * rim, Math.sin(i * 1.57) * rim))) - 1.0, gaps: [[0.55, 1.15, -9, 9], [2.7, 3.0, -9, 9], [4.3, 5.1, -9, 9]] });
  const a = 0.35, ex = Math.cos(a) * 4.9, ez = Math.sin(a) * 4.9, y0 = S.h(ex, ez) + 0.62, y1 = S.h(-ex, -ez) + 0.50;
  S.beam([ex, y0, ez], [-ex, y1, -ez], 0.26, 0.24, { col: C.woodG, solid: true });
  S.g.set(C.khaki, L.ROPE, 1).push(0.1, (y0 + y1) / 2, 0.02, 0, -a, 0).cyl(0.17, 0.17, 0.34, 12).pop();
  S.wire([0.1, (y0 + y1) / 2 - 0.1, 0.05], [0.16, (y0 + y1) / 2 - 5.4, 0.02], 0, 0.016, C.khaki);
  S.pop();
}

// ---------------------------------------------------------------- santuário das águas quentes
export function* spring(S) {
  const ST = C.stoneD, st = (c = ST) => S.set(c, L.BRICK, 1);
  pave(S, 0, 0, 12.5, 12.5, 0, C.stoneW, { n: 28, edge: 2.4 });
  S.zone(0, 0, 9);
  const basin = (x, z, r, rim, y, o) => S.on(x, z, 0, () => {
    st();
    S.ring(0, 0, r + 0.36, 0, TAU, rim, 0.72, { step: 0.95, us: 0.4, y0: -0.9 });
    S.set(C.stone, L.ROCK, 1);
    S.disc(0, r + 0.05, 0, TAU, 0.05, 0.5, { da: 0.5, us: 0.3, solid: r > 3 });
    S.pool(0, y, 0, r + 0.02, o);
  });
  basin(0, 0.6, 4.3, 0.62, 0.50, { warm: 1, heal: 1, col: [0.03, 0.24, 0.23], op: 0.5 });
  basin(-7.6, -5.4, 2.3, 1.02, 0.88, { drink: true, col: [0.03, 0.16, 0.2], op: 0.5 });
  basin(7.4, -5.8, 2.0, 0.8, 0.66, { drink: true, col: [0.03, 0.18, 0.2], op: 0.5 });
  // Degraus para entrar na piscina
  st(C.stoneW);
  for (const [z, h] of [[5.86, 0.31], [6.3, 0.0]]) if (h) S.bx(0, -0.4, z, 2.4, h + 0.4, 0.62, { bevel: 0.04, us: 0.4 });
  S.bx(0, -0.2, 4.3, 2.2, 0.55, 0.6, { bevel: 0.04, us: 0.4 });
  yield;
  // Círculo de pedras com vergas
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13, [x, z] = pol(12.6, a), h = 3.9 + 0.5 * vnoise2(i, 2, 3), gone = i === 4 || i === 9;
    S.set(C.stone, L.ROCK, 1);
    S.push(x, S.h(x, z) - 0.6, z, S.r.range(-0.03, 0.03), out(a), gone ? 0.0 : S.r.range(-0.03, 0.03));
    if (gone) S.push(0.4, 0.75, 0.6, HALF * 0.96, 0.4, 0);
    menhir(S, 0.78, h + 0.35, 0.46, i + 3);
    S.f.push(0, h / 2, 0).box(1.5, h, 0.8, { bevel: 0 }).pop();
    S.push(0, h / 2, 0).cb(0.72, h * 0.5, 0.42).pop();
    if (gone) S.pop();
    S.pop();
    if (i % 2 === 0 && ![4, 8].includes(i) && i !== 10) {
      const b = ((i + 1) / 12) * TAU + 0.13, [x2, z2] = pol(12.6, b), m = (a + b) / 2, [mx, mz] = pol(12.6, m);
      const lw = Math.hypot(x2 - x, z2 - z) * 1.28;
      S.g.set(C.stone, L.ROCK, 1).push(mx, S.h(mx, mz) + 4.15, mz, 0, out(m), 0).push(-lw / 2, 0, 0, 0, 0, -HALF);
      menhir(S, 0.4, lw, 0.55, i + 20, { taper: 0.3 });
      S.g.pop().pop();
      S.push(mx, S.h(mx, mz) + 4.15, mz, 0, out(m), 0).cb(Math.hypot(x2 - x, z2 - z) * 0.55, 0.38, 0.5).pop();
      S.f.push(mx, S.h(mx, mz) + 4.15, mz, 0, out(m), 0).box(6.6, 0.8, 1, { bevel: 0 }).pop();
    }
  }
  yield;
  // Guardião e oferenda
  st(C.stoneW);
  S.on(0, -9.0, 0, () => {
    S.bx(0, -0.5, 0, 4.4, 1.2, 2.6, { bevel: 0.06, us: 0.35, far: true });
    S.face(0, 0.6, 0, 0, 1.35, { col: C.stoneL, seed: 21 });
    S.ivy(1.1, 3.0, 0.9, 0.2, 0.8, 1.6, 18);
    S.bx(0, -0.4, 1.9, 1.5, 0.95, 0.8, { bevel: 0.05, us: 0.4 });
    S.note('fonte', 0, 0.56, 1.9, 0, 'placa');
  });
  yield;
  S.box('urna', -2.9, S.h(-2.9, -8.4), -8.4, 0.3, [['s_roseta', 4], ['cristal', 1]], { id: 'u1' });
  S.box('urna', 2.9, S.h(2.9, -8.4), -8.4, -0.3, [['remedio', 2], ['obsidiana', 1]], { id: 'u2' });
  for (const [x, z, h] of [[-10, 3.5, 1.5], [9.6, 4.4, 1.2], [4.6, -10.8, 1.7]]) S.cluster(x, z, 5, h * 0.17, h, { col: C.violet });
  for (const [x, z, k, r] of [[0, 0.6, 1.0, 5.5], [-7.6, -5.4, 0.5, 2.6], [7.4, -5.8, 0.4, 2.4]]) S.smoke(x, 0.7, z, { k: k * 0.8, r, col: [0.74, 0.78, 0.80] });
}

// ---------------------------------------------------------------- agulhas de pedra
export function* needles(S) {
  const N = [[8.6, 0.2, 2.3, 19], [10.4, 0.95, 1.7, 13], [9.2, 1.75, 2.6, 24], [11.6, 2.5, 1.6, 11], [9.4, 3.25, 2.4, 21], [12.4, 3.9, 1.5, 12], [9.8, 4.6, 2.8, 27], [12.2, 5.25, 1.5, 10], [15.4, 0.55, 2.0, 15], [16.0, 2.1, 1.9, 14], [16.4, 4.2, 2.2, 17], [5.2, 5.55, 1.1, 7.5], [15.6, 5.9, 1.7, 12]];
  for (let i = 0; i < N.length; i++) {
    const [r, a, w, h] = N[i];
    S.needle(...pol(r, a), w, h, i + 2, { lean: 0.05, col: i % 3 ? C.stoneD : C.stoneW });
    if (i % 4 === 3) yield;
  }
  S.set(C.stoneD, L.ROCK, 1);
  for (const [r, a] of [[7, 1.3], [8, 2.9], [7.4, 4.1], [11, 5.6]]) S.rubble(...pol(r, a), 2.6, 9, { rock: true, s: 0.7 });
  yield;
  S.tent(-0.6, -1.6, 0.5, { w: 2.2, l: 2.9, h: 1.7, col: C.orange, ruin: 0.3, in: () => S.box('mochila', 0.5, 0, -0.5, 0.4, [['corda', 2], ['anzol', 1], ['barra', 1]], { id: 'moc', col: 1 }) });
  S.fix('fogueira', 'fogueira', 1.8, S.h(1.8, 1.9), 1.9, 0, { fuel: 0 });
  S.note('escalador', 0.8, S.h(0.8, 0.9) + 0.02, 0.9, 0.7, 'diario');
  // Corda pendurada na agulha mais alta
  const [nx, nz] = pol(9.8 - 2.5, 4.6);
  S.wire([nx, 13, nz - 0.4], [nx + 0.5, S.h(nx + 0.5, nz + 1) + 0.05, nz + 1.0], -0.4, 0.016, C.khaki);
  S.box('solto', 3.2, S.h(3.2, -3.0) + 0.01, -3.0, 0.4, [['pena', 3]], { id: 'pena' });
  S.box('bau', ...pol(12.2, 0.42).toSpliced(1, 0, S.h(...pol(12.2, 0.42))), out(0.42) + Math.PI, [['lingote', 2], ['couro', 2], ['pena', 4]], { id: 'bau' });
  S.cairn(-4.2, 3.6, 6, 0.5).cairn(3.8, 5.4, 4, 0.36);
}

// ---------------------------------------------------------------- altar de cristal
export const ORDER = ['chama', 'onda', 'lua', 'vento'];
export const PILLARS = [['onda', 0.785], ['lua', 2.356], ['vento', 3.927], ['chama', 5.498]];
export function* altar(S) {
  const ST = C.dark, st = (c = ST) => S.set(c, L.BRICK, 1), Y = 1.08;
  st(C.darkL);
  S.zone(0, 0, 9.6);
  S.disc(0, 9.6, 0, TAU, 0.36, 1.6, { da: 0.3, far: true });
  st();
  S.disc(0, 7.4, 0, TAU, 0.72, 0.5, { da: 0.35 });
  st(C.darkL);
  S.disc(0, 5.2, 0, TAU, Y, 0.5, { da: 0.42 });
  // Veios que ligam os pilares ao centro
  for (const [, a] of PILLARS) {
    const p = [];
    for (let i = 0; i <= 8; i++) p.push([...pol(1.0 + i * 0.52, a + gnoise2(i * 0.9, a, 4) * 0.12)].toSpliced(1, 0, Y + 0.006));
    S.em.set(C.violet, 0, 1, 0, 1.6).tube(p, 0.035, 4);
  }
  yield;
  PILLARS.forEach(([k, a], i) => {
    const [x, z] = pol(6.3, a);
    S.push(x, 0.72, z, 0, out(a), 0);
    st(C.darkL);
    S.prism([0, 1, 2, 3, 4, 5].map((j) => pol(0.62, (j / 6) * TAU)), -0.3, 0.3, { us: 0.5 });
    S.prism([0, 1, 2, 3, 4, 5].map((j) => pol(0.42, (j / 6) * TAU)), 0.3, 1.75, { us: 0.5 });
    S.prism([0, 1, 2, 3, 4, 5].map((j) => pol(0.55, (j / 6) * TAU)), 1.75, 1.95, { us: 0.5, bottom: true });
    for (const s of [0, Math.PI]) S.push(0, 1.15, 0, 0, s, 0).sign(k, 0, 0, 0.372, 0.52, { col: [0.8, 0.5, 1.3], glow: 1.8 }).pop();
    S.push(0, 1.9, 0);
    S.dyn('p' + i, () => {
      S.gem(0, 0, 0, 0.26, 1.25, { glow: 1, seg: 6, yaw: 0.3, solid: false });
      for (let j = 0; j < 4; j++) S.push(Math.cos(j * 1.6) * 0.24, 0, Math.sin(j * 1.6) * 0.24, 0, -j * 1.6, 0).gem(0, 0, 0, 0.12, 0.55 + (j % 2) * 0.2, { glow: 1, rz: -0.35, solid: false }).pop();
    }, { own: true });
    S.lamp(0, 0.9, 0, 6, [0.62, 0.30, 1.0], 0.8, { on: (g) => g.pois.sites.get('altar').lit?.[i] ?? 0.3 });
    S.pop();
    S.spot('p' + i, 0, 1.2, 0, 0);
    S.pop();
  });
  yield;
  // Pedestal, anel e luz do centro
  S.push(0, Y, 0);
  st(C.darkL);
  S.prism([0, 1, 2, 3, 4, 5, 6, 7].map((j) => pol(0.95, (j / 8) * TAU)), -0.2, 0.22, { us: 0.5 });
  S.g.lathe([[0.8, 0.2], [0.5, 0.34], [0.36, 0.62], [0.36, 0.86], [0.56, 1.02], [0.6, 1.08], [0.001, 1.1]], 24, { us: 4, vs: 0.8 });
  S.cc(0.55, 1.1);
  S.push(0, 1.75, 0);
  S.spot('lente', 0, 0, 0, 0);
  S.dyn('anel', () => {
    for (const [r, t] of [[0.62, 0], [0.78, 1.2]]) {
      const p = [];
      for (let i = 0; i <= 40; i++) p.push([Math.cos((i / 40) * TAU) * r, Math.sin((i / 40) * TAU) * r * Math.sin(t), Math.sin((i / 40) * TAU) * r * Math.cos(t)]);
      S.g.set(C.brass, L.RUST, 0.4, 0.9).tube(p, 0.022, 6);
      for (let i = 0; i < 6; i++) S.em.set(C.violet, 0, 1, 0, 3).push(...p[Math.round((i / 6) * 40)]).ball(0.034, 0.034, 0.034, 8, 6).pop();
    }
  }, { own: true });
  S.dyn('lente', () => {
    S.gl.set([0.75, 0.55, 1.0], 0, 1, 0, 0.55).ball(0.3, 0.3, 0.085, 28, 14);
    S.g.set(C.brass, L.RUST, 0.4, 0.9).tube(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * TAU) * 0.305, Math.sin((i / 32) * TAU) * 0.305, 0]), 0.02, 6);
    S.em.set([0.8, 0.6, 1.0], 0, 1, 0, 2.5).ball(0.09, 0.09, 0.04, 12, 8);
  }, { own: true });
  S.lamp(0, 0, 0, 12, [0.95, 0.5, 1.6], 1.3, { on: (g) => (g.pois.opened.has('altar:lente') ? 0.05 : 1), fl: 0.2 });
  S.pop();
  S.pop();
  yield;
  // Coroa de agulhas de cristal
  const G = [[13.4, 0.25, 1.35, 11], [16.2, 0.72, 1.9, 17], [13.8, 1.25, 1.1, 8], [18.4, 1.75, 1.7, 14], [14.4, 2.75, 1.4, 12], [17.6, 3.15, 2.1, 19], [13.6, 3.6, 1.0, 7.5], [18.0, 4.05, 1.6, 13], [14.2, 4.45, 1.5, 13.5], [18.8, 4.9, 2.2, 21], [14.0, 5.25, 1.1, 9], [17.4, 5.85, 1.7, 15], [21.5, 0.45, 1.2, 10], [22.0, 3.4, 1.3, 11], [22.4, 5.4, 1.4, 12]];
  G.forEach(([r, a, w, h], i) => {
    const [x, z] = pol(r, a), t = 0.10 + 0.13 * ((i * 7) % 5) / 5;
    S.push(x, S.h(x, z) - 0.7, z, 0, -a, 0);
    S.gem(0, 0, 0, w, h, { glow: 0.9 + 0.3 * (i % 2), seg: 6 + (i % 2), rz: -t, tip: 0.3 });
    for (let j = 0; j < 4; j++) {
      const q = j * 1.7 + i, k = 0.22 + 0.14 * ((j * 3 + i) % 4);
      S.push(Math.cos(q) * w * 1.25, 0.2, Math.sin(q) * w * 1.25, 0, -q, 0).gem(0, 0, 0, w * 0.42, h * k, { glow: 1, rz: -0.32, solid: h * k > 2 }).pop();
    }
    if (i % 2 === 0) S.lamp(0, 2.5, 0, 15, [0.62, 0.30, 1.05], 1.1, { on: (g) => (0.25 + 0.75 * (g.sky.night || 0)) * (g.pois.opened.has('altar:lente') ? 0.35 : 1) });
    S.pop();
  });
  yield;
  for (const [r, a, h] of [[10.6, 0.5, 1.5], [11.2, 2.1, 1.9], [10.8, 3.0, 1.3], [11.4, 4.7, 1.8], [12, 5.6, 1.4], [16, 2.3, 2.4], [20, 2.55, 2.0]]) S.cluster(...pol(r, a), 6, h * 0.16, h, { lamp: 0 });
  // Último acampamento de Irene
  S.tent(9.6, 12.8, -2.5, { w: 2.3, l: 3, col: C.khaki, in: () => S.cot(-0.4, 0.02, -0.3, 0, C.khaki) });
  S.on(6.6, 12.2, 0.4, () => {
    S.crate(0, 0, 0, 0.62);
    S.note('altar', 0, 0.575, 0, 0.3, 'diario');
    S.lantern(0.2, 0.57, -0.15);
    S.box('caixote', 1.2, 0, 0.3, -0.2, [['racao', 1], ['remedio', 1], ['tocha', 1]], { id: 'cx' });
  });
}
