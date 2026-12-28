// Estrela do Sul, rebocador de salvamento, e o bote inflável que busca o jogador na praia.
// Origem no plano d'água, proa em +z, como todo casco do jogo.
import { C, L, TAU, srgb } from './parts.js';
import { Geo } from '../../utils/geo.js';

const HALF = Math.PI / 2, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const OR = srgb(0xd4501c), RD = srgb(0x7a2a20), WH = srgb(0xeceadf), GR = srgb(0x4c6a60), DK = srgb(0x2b3438), YE = srgb(0xe7b62c);
const LN = 38, STEP = 0.43, KEEL = -2.4; // comprimento e onde começa o castelo de proa
const hb = (s) => 4.9 * Math.min(1, 0.84 + 0.9 * s) * Math.max(0, 1 - cl((s - 0.56) / 0.44) ** 2.4) ** 0.82;
const deck = (s) => (s < STEP ? 1.7 : 3.7 + 1.1 * cl((s - 0.55) / 0.45) ** 2);
const rail = (s) => (s < STEP - 0.03 ? 2.7 : mix(2.7, deck(s) + 0.95, ss(STEP - 0.03, STEP + 0.02, s)));
// Ponto do costado: s ao longo, y absoluto
function side(s, y, e) {
  const f = cl((s - 0.55) / 0.45), top = rail(s), v = cl((y - KEEL) / (top - KEEL)), flare = mix(1, 0.30 + 0.70 * v ** 0.9, f * f), body = ss(-0.02, 0.36, v) ** 0.6;
  return [e * hb(s) * flare * mix(body, v ** 0.7, f * 0.5), y, (s - 0.5) * LN + 2.4 * f * f * v + (s < 0.06 ? 0.5 * (1 - v) * (1 - s / 0.06) : 0)];
}
const zz = (s, y) => side(s, y, 1)[2];

export function* tug(S) {
  const g = () => S.g;
  // Costado em faixas: fundo, linha d'água, laranja e a listra branca
  const band = (a, b, col, layer, us) => {
    for (const e of [-1, 1]) g().set(col, layer, 0.62, 0.15).sheet(44, 4, (u, v) => {
      const s = u ** 0.94, A = typeof a === 'function' ? a(s) : a, B = typeof b === 'function' ? b(s) : b;
      return side(s, mix(A, B, v), e);
    }, { two: true, rect: [0, 0, 12, us] });
  };
  band(KEEL, 0.1, RD, L.RUST, 1.2);
  band(0.1, 0.32, DK, L.PAINT, 0.15);
  band(0.32, (s) => rail(s) - 0.85, OR, L.PAINT, 0.9);
  band((s) => rail(s) - 0.85, (s) => rail(s) - 0.62, WH, L.PAINT, 0.12);
  band((s) => rail(s) - 0.62, rail, OR, L.PAINT, 0.3);
  // Espelho de popa
  g().set(OR, L.PAINT, 0.6, 0.15).sheet(10, 6, (u, v) => {
    const p = side(0, mix(KEEL, rail(0), v), 1);
    return [p[0] * (u * 2 - 1), p[1], p[2]];
  }, { two: true });
  yield;
  // Conveses
  const plate = (s0, s1, y, col, layer) => g().set(col, layer, 0.9, 0.05).sheet(6, 14, (u, v) => {
    const s = mix(s0, s1, v), Y = typeof y === 'function' ? y(s) : y, p = side(s, Y, 1);
    return [p[0] * (u * 2 - 1), Y, p[2]];
  }, { two: true, rect: [0, 0, 3, 5] });
  plate(0, STEP + 0.01, 1.7, GR, L.PAINT);
  plate(STEP, 0.995, deck, GR, L.PAINT);
  // Frente do castelo e escadas
  const zs = zz(STEP, 3), xs = hb(STEP) - 0.05;
  S.set(WH, L.PAINT, 0.6, 0.1).bx(0, 1.7, zs, xs * 2, 2.05, 0.12, { bevel: 0.01, us: 0.4 });
  for (const e of [-1, 1]) {
    for (let i = 0; i < 8; i++) S.bx(e * 3.6, 1.75 + i * 0.25, zs - 1.75 + i * 0.22, 0.75, 0.04, 0.24, { bevel: 0.005 });
    S.rod([e * 3.2, 2.6, zs - 1.8], [e * 3.2, 4.7, zs - 0.05], 0.025, { col: WH });
  }
  // Borda interna, verdugo e pneus de defensa
  for (const e of [-1, 1]) {
    const p = [], q = [];
    for (let i = 0; i <= 40; i++) {
      const s = i / 40, a = side(s, rail(s), e), b = side(s, 0.95 + 1.2 * ss(0.4, 1, s), e);
      p.push(a);
      q.push([b[0] + e * 0.05, b[1], b[2]]);
    }
    g().set(WH, L.PAINT, 0.5, 0.2).tube(p, 0.075, 6, { us: 0.3, vs: 1 });
    g().set(C.rubber, L.PLASTIC, 0.9).tube(q, 0.15, 8, { us: 0.4, vs: 1 });
    for (let i = 0; i < 9; i++) {
      const s = 0.08 + i * 0.105, a = side(s, 0.62 + 1.1 * ss(0.45, 1, s), e), b = side(s + 0.01, a[1], e), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      g().set(C.rubber, L.PLASTIC, 0.95).push(a[0] + e * 0.2, a[1], a[2], 0, yaw + HALF, 0).tube(Array.from({ length: 17 }, (_, k) => [Math.cos((k / 16) * TAU) * 0.36, Math.sin((k / 16) * TAU) * 0.36, 0]), 0.14, 7).pop();
      S.wire([a[0] + e * 0.2, a[1] + 0.35, a[2]], [a[0] + e * 0.04, a[1] + 1.1, a[2]], 0, 0.018, C.khaki);
    }
  }
  yield;
  // Nome nos dois bordos e na popa, acompanhando a inclinação do costado
  for (const e of [-1, 1]) {
    const a = side(0.655, 2.9, e), b = side(0.675, 2.9, e), up = side(0.655, 3.3, e), tx = b[0] - a[0], tz = b[2] - a[2];
    S.push(a[0] + e * 0.1, 2.9, a[2], 0, Math.atan2(e * tz, -e * tx), 0).push(0, 0, 0, Math.atan2(Math.abs(up[0]) - Math.abs(a[0]), 0.4), 0, 0).sign('estrela', 0, 0, 0, 4.4).pop().pop();
  }
  S.push(0, 1.75, zz(0, 1.75) - 0.04, 0, Math.PI, 0).sign('estrela', 0, 0, 0, 4.6).pop();
  // Casaria: dois andares e a ponte de comando envidraçada
  const house = (y, z0, z1, w, h, col = WH) => {
    S.set(col, L.PAINT, 0.55, 0.08).bx(0, y, (z0 + z1) / 2, w, h, z1 - z0, { bevel: 0.12, us: 0.35 });
  };
  house(3.75, -1.2, 9.4, 6.9, 2.5);
  house(6.25, 0.2, 8.4, 6.0, 2.15);
  S.set(OR, L.PAINT, 0.55, 0.1).bx(0, 6.2, 4.3, 7.3, 0.14, 11.6, { bevel: 0.03, us: 0.5 }).bx(0, 8.38, 4.3, 6.6, 0.16, 9.3, { bevel: 0.03, us: 0.5 });
  // Ponte: base branca, faixa de vidro inclinada, teto com aba
  const by = 8.5, bz = 5.0, bw = 3.1, bd = 2.5;
  S.set(WH, L.PAINT, 0.55, 0.08).bx(0, by, bz, bw * 2, 1.0, bd * 2, { bevel: 0.08, us: 0.4 });
  const ring = [[-bw, bd], [bw, bd], [bw, -bd], [-bw, -bd]];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 4], n = i % 2 ? 4 : 5, dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n, l = Math.hypot(dx, dz);
    for (let k = 0; k < n; k++) {
      const x = a[0] + dx * (k + 0.5), z = bz + a[1] + dz * (k + 0.5);
      S.push(x, by + 1.55, z, 0, dz === 0 ? (b[1] > 0 ? 0 : Math.PI) : b[0] > 0 ? HALF : -HALF, 0).push(0, 0, 0, 0.16, 0, 0);
      S.g.set(DK, L.PLASTIC, 0.12, 0.2).box(l - 0.12, 0.98, 0.03, { bevel: 0.004 });
      S.em.set([1, 0.78, 0.5], 0, 1, 0, 0.9).push(0, -0.12, 0.018).box(l - 0.2, 0.62, 0.004, { bevel: 0 }).pop();
      S.pop().pop();
      S.rod([x - dx / 2, by + 0.98, z - dz / 2], [x - dx / 2, by + 2.12, z - dz / 2], 0.06, { col: WH });
    }
  });
  S.set(WH, L.PAINT, 0.55, 0.08).bx(0, by + 2.08, bz + 0.1, bw * 2 + 0.7, 0.2, bd * 2 + 0.9, { bevel: 0.06, us: 0.4 });
  yield;
  // Escotilhas redondas acesas, portas e boias
  for (const e of [-1, 1]) {
    for (const [y, x, z0, n, d] of [[5.0, 3.46, 0.4, 5, 1.9], [7.35, 3.01, 1.4, 4, 1.8]]) for (let i = 0; i < n; i++) {
      S.push(e * x, y, z0 + i * d, 0, e * HALF, 0);
      S.g.set(C.brass, L.RUST, 0.45, 0.8).tube(Array.from({ length: 19 }, (_, k) => [Math.cos((k / 18) * TAU) * 0.22, Math.sin((k / 18) * TAU) * 0.22, 0.01]), 0.03, 5);
      S.em.set([1, 0.8, 0.52], 0, 1, 0, 1.1).push(0, 0, 0.012, HALF, 0, 0).cyl(0.2, 0.2, 0.006, 16).pop();
      S.pop();
    }
    S.push(e * 3.47, 3.8, -0.5, 0, e * HALF, 0);
    S.g.set(GR, L.PAINT, 0.6, 0.2).push(0, 0.98, 0.02).box(0.8, 1.9, 0.05, { bevel: 0.05 }).pop();
    S.pop();
    for (const [y, z] of [[7.4, -0.05], [4.95, 9.45]]) S.g.set(OR, L.PLASTIC, 0.6).push(e * 2.2, y, z, 0, z > 5 ? 0 : Math.PI, 0).tube(Array.from({ length: 21 }, (_, k) => [Math.cos((k / 20) * TAU) * 0.33, Math.sin((k / 20) * TAU) * 0.33, 0.06]), 0.075, 8).pop();
    S.push(e * 3.31, 7.3, 6.4, 0, e * HALF, 0).push(0, 0.1, -0.24).sign('tug', 0, 0, 0, 2.6, { col: [1, 1, 1] }).pop().pop();
  }
  // Chaminés
  for (const e of [-1, 1]) {
    S.g.set(OR, L.PAINT, 0.6, 0.2).push(e * 2.0, 6.3, -0.4, -0.06, 0, 0).cyl(0.62, 0.52, 3.2, 18, { us: 2, vs: 0.5 }).pop();
    S.g.set(DK, L.RUST, 0.8, 0.4).push(e * 2.0, 9.45, -0.6, -0.06, 0, 0).cyl(0.56, 0.5, 0.55, 18, { us: 2 }).pop();
    S.g.set(WH, L.PAINT, 0.6).push(e * 2.0, 8.0, -0.5, -0.06, 0, 0).cyl(0.6, 0.585, 0.35, 18, { us: 2 }).pop();
  }
  // Mastro com luzes de navegação
  const my = by + 2.25, mz = bz - 1.2;
  for (const e of [-1, 1]) S.rod([e * 0.7, my, mz - 0.4], [e * 0.16, my + 5.2, mz], 0.06, { col: WH });
  S.rod([0, my, mz + 0.9], [0, my + 5.2, mz], 0.07, { col: WH });
  S.rod([0, my + 5.0, mz], [0, my + 7.6, mz], 0.03, { col: WH });
  for (const y of [1.2, 2.5, 3.8]) S.rod([-0.62 + y * 0.1, my + y, mz - 0.3 + y * 0.06], [0.62 - y * 0.1, my + y, mz - 0.3 + y * 0.06], 0.03, { col: WH });
  S.rod([-1.7, my + 4.2, mz], [1.7, my + 4.2, mz], 0.035, { col: WH });
  for (const x of [-1.6, -0.9, 0.9, 1.6]) S.wire([x, my + 4.2, mz], [x * 0.4, my - 0.1, mz - 2.4], 0.15, 0.008, C.black);
  S.em.set([1, 0.95, 0.85], 0, 1, 0, 9).push(0, my + 5.3, mz + 0.1).ball(0.1, 0.13, 0.1, 10, 8).pop();
  for (const [e, c] of [[1, [1, 0.08, 0.05]], [-1, [0.05, 1, 0.25]]]) S.em.set(c, 0, 1, 0, 7).push(e * (bw + 0.42), by + 1.2, bz + 0.6).ball(0.1, 0.13, 0.13, 10, 8).pop();
  S.push(0, my + 2.7, mz + 0.7).dyn('radar', () => {
    S.set(WH, L.PAINT, 0.5, 0.2).bx(0, 0, 0, 0.5, 0.3, 0.5, { bevel: 0.05 });
    S.bx(0, 0.34, 0, 2.6, 0.16, 0.22, { bevel: 0.04 });
  }).pop();
  S.spot('holofote', 0, my + 0.6, bz + 1.9);
  S.set(DK, L.PAINT, 0.6, 0.4).bx(0, my, bz + 1.9, 0.18, 0.4, 0.18, { bevel: 0.02 });
  S.em.set([1, 0.95, 0.85], 0, 1, 0, 14).push(0, my + 0.6, bz + 2.12).ball(0.2, 0.2, 0.07, 14, 8).pop();
  S.g.set(DK, L.PAINT, 0.6, 0.4).push(0, my + 0.6, bz + 1.72, HALF, 0, 0).cyl(0.18, 0.27, 0.42, 16).pop();
  yield;
  // Convés de trabalho: guincho, guindaste, caixas e o berço vazio do bote
  S.g.set(YE, L.PAINT, 0.6, 0.3).push(0, 2.5, -5.4, 0, 0, HALF).push(0, -1.1, 0).cyl(0.55, 0.55, 2.2, 20, { us: 3 }).pop().pop();
  for (const e of [-1, 1]) {
    S.g.set(DK, L.RUST, 0.7, 0.6).push(e * 1.12, 2.5, -5.4, 0, 0, HALF).push(0, -0.05, 0).cyl(0.85, 0.85, 0.1, 22, { us: 3 }).pop().pop();
    S.set(DK, L.PAINT, 0.7, 0.4).bx(e * 1.35, 1.7, -5.4, 0.25, 1.1, 1.0, { bevel: 0.03 });
  }
  for (let i = 0; i < 12; i++) S.g.set(C.khaki, L.ROPE, 1).push(-1.0 + i * 0.18, 2.5, -5.4, 0, HALF, 0).tube(Array.from({ length: 15 }, (_, k) => [Math.cos((k / 14) * TAU) * 0.62, Math.sin((k / 14) * TAU) * 0.62, 0]), 0.085, 5).pop();
  S.g.set(YE, L.PAINT, 0.6, 0.3).push(3.0, 1.7, -9.5).cyl(0.42, 0.34, 2.4, 14, { us: 2 }).pop();
  S.beam([3.0, 4.0, -9.5], [0.2, 6.6, -12.2], 0.34, 0.42, { col: YE, layer: L.PAINT });
  S.beam([0.2, 6.6, -12.2], [-0.8, 5.0, -14.6], 0.24, 0.3, { col: YE, layer: L.PAINT });
  S.rod([-0.8, 5.0, -14.6], [-0.8, 3.4, -14.6], 0.02, { col: C.black });
  S.g.set(DK, L.RUST, 0.6, 0.7).push(-0.8, 3.2, -14.6).tube(Array.from({ length: 12 }, (_, k) => [Math.cos(k * 0.42 + 0.6) * 0.13, Math.sin(k * 0.42 + 0.6) * 0.16, 0]), 0.035, 6).pop();
  for (const [x, z, w, c] of [[-2.8, -8.2, 1.3, WH], [-2.9, -10.2, 1.1, OR], [-1.2, -8.0, 0.9, GR]]) S.set(c, L.PAINT, 0.6, 0.2).bx(x, 1.7, z, w, w * 0.8, w * 1.2, { bevel: 0.05, us: 0.6 });
  for (const z of [-15.6, -12.6]) for (const e of [-1, 1]) S.beam([e * 2.6, 1.7, z], [e * 1.2, 2.3, z], 0.16, 0.16, { col: DK, layer: L.PAINT });
  // Guarda-corpo do castelo, âncora e turcos
  for (const e of [-1, 1]) for (let i = 0; i < 13; i++) {
    const s = STEP + 0.03 + i * 0.042, a = side(s, rail(s), e), b = side(s + 0.042, rail(s + 0.042), e);
    S.rod(a, [a[0], a[1] + 0.75, a[2]], 0.02, { col: WH });
    S.rod([a[0], a[1] + 0.75, a[2]], [b[0], b[1] + 0.75, b[2]], 0.022, { col: WH });
  }
  S.g.set(DK, L.RUST, 0.7, 0.6).push(0, 4.9, 13.4).cyl(0.35, 0.3, 0.7, 12).pop();
  for (const e of [-1, 1]) {
    const a = side(0.9, 3.0, e);
    S.g.set(DK, L.RUST, 0.7, 0.6).push(a[0] + e * 0.12, 3.0, a[2]).box(0.1, 0.9, 0.12, { bevel: 0.02 }).push(0, -0.5, 0).box(0.12, 0.14, 0.8, { bevel: 0.03 }).pop().pop();
  }
  // Refletores do convés
  for (const [x, y, z, ry] of [[2.2, 8.7, -0.9, Math.PI], [-2.2, 8.7, -0.9, Math.PI], [2.6, 8.75, 9.0, 0], [-2.6, 8.75, 9.0, 0]]) S.em.set([1, 0.93, 0.8], 0, 1, 0, 6).push(x, y, z, 0.5, ry, 0).box(0.42, 0.22, 0.05, { bevel: 0.01 }).pop();
}

// Bote inflável: tubos laranja, assoalho, motor de popa e bancos. 5,4 m
export function* dinghy(S) {
  const pts = [];
  for (let i = 0; i <= 34; i++) {
    const u = i / 34, a = u * 2 - 1, k = Math.abs(a);
    pts.push(k > 0.42 ? [Math.sign(a) * 0.84, 0.24 + 0.10 * (1 - ss(0.42, 0.7, k)), mix(1.35, -2.35, (k - 0.42) / 0.58)] : [Math.sin((a / 0.42) * HALF) * 0.84, 0.34 + 0.16 * Math.cos((a / 0.42) * HALF), 1.35 + Math.cos((a / 0.42) * HALF) * 1.15]);
  }
  const R = (t) => {
    const k = Math.abs(t * 2 - 1);
    return 0.235 * (k > 0.94 ? Math.sqrt(Math.max(0.02, 1 - ((k - 0.94) / 0.06) ** 2)) : 1);
  };
  S.g.set(OR, L.PLASTIC, 0.5).tube(pts, R, 14, { us: 1, vs: 0.8, cap0: true, cap1: true });
  // Verdugo por fora e cabo por cima
  const off = (d, up) => pts.slice(1, -1).map((p, i) => {
    const a = pts[i], b = pts[i + 2], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1;
    return [p[0] - (tz / l) * d, p[1] + up, p[2] + (tx / l) * d];
  });
  S.g.set(DK, L.PLASTIC, 0.7).tube(off(0.232, 0), 0.026, 6).tube(off(0, 0.236), 0.016, 5);
  yield;
  // Assoalho, espelho de popa e bancos
  S.g.set(DK, L.PLASTIC, 0.8).push(0, 0.13, -0.45).box(1.36, 0.06, 3.7, { bevel: 0.01 }).pop();
  S.g.sheet(8, 6, (u, v) => {
    const z = 1.35 + v * 1.12, w = 0.76 * Math.sqrt(Math.max(0, 1 - v * v));
    return [(u * 2 - 1) * w, 0.17 + v * v * 0.24, z];
  }, { two: true });
  S.g.sheet(8, 10, (u, v) => {
    const z = mix(-2.2, 2.2, v), a = u * 2 - 1;
    return [a * 0.8 * (1 - ss(0.75, 1, v) * 0.75), -0.26 * (1 - Math.abs(a)) * (1 - ss(0.6, 1, v) * 0.9) + 0.06 + ss(0.65, 1, v) * 0.2, z];
  }, { two: true });
  S.g.set(srgb(0x59656a), L.PLASTIC, 0.7).push(0, 0.4, -2.12).box(1.3, 0.62, 0.07, { bevel: 0.015 }).pop();
  S.g.set(srgb(0xd8d5c8), L.PLASTIC, 0.6).push(0, 0.53, 0.35).box(1.3, 0.06, 0.32, { bevel: 0.015 }).pop();
  for (const e of [-1, 1]) S.g.push(e * 0.4, 0.33, 0.35).box(0.05, 0.36, 0.24, { bevel: 0.01 }).pop();
  S.g.push(-0.05, 0.33, -1.42).box(0.62, 0.36, 0.42, { bevel: 0.03 }).pop();
  // Cabos de segurança
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) S.wire([e * 0.9, 0.46, 0.9 - i * 0.78], [e * 0.9, 0.46, 0.2 - i * 0.78], 0.09, 0.011, C.cream);
  // Motor de popa e farolete
  S.g.set(DK, L.PLASTIC, 0.35, 0.1).push(0, 0.92, -2.34).box(0.34, 0.40, 0.46, { bevel: 0.07 }).pop();
  S.g.set(OR, L.PLASTIC, 0.35).push(0, 0.98, -2.34).box(0.35, 0.05, 0.47, { bevel: 0.01 }).pop();
  S.g.set(srgb(0x40494d), L.PAINT, 0.5, 0.5).push(0, 0.28, -2.36).box(0.13, 0.95, 0.2, { bevel: 0.03 }).pop();
  S.rod([0.05, 0.86, -2.12], [0.26, 0.86, -1.55], 0.02, { col: C.black });
  S.em.set([1, 0.95, 0.85], 0, 1, 0, 8).push(0, 0.66, 2.42).ball(0.05, 0.05, 0.05, 8, 6).pop();
}
// Colete salva-vidas e capacete do piloto, na pose de repouso do corpo
export function vest(add) {
  const v = new Geo().set(YE, L.CANVAS, 0.8), arc = (y, rx, rz, r) => v.tube(Array.from({ length: 25 }, (_, i) => [Math.sin((i / 24) * TAU) * rx, y, Math.cos((i / 24) * TAU) * rz + 0.002]), r, 7, { us: 0.6, vs: 2 });
  arc(1.12, 0.166, 0.135, 0.042);
  arc(1.195, 0.172, 0.142, 0.044);
  arc(1.27, 0.176, 0.146, 0.044);
  arc(1.345, 0.166, 0.142, 0.042);
  add(v, 'chest');
  const n = new Geo().set(YE, L.CANVAS, 0.8).tube(Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14) * 5.2 - 2.6;
    return [Math.sin(a) * 0.088, 1.505 - 0.05 * Math.cos(a), -0.02 - Math.cos(a) * 0.092];
  }), 0.036, 8);
  add(n, 'neck');
  const h = new Geo().set(WH, L.PLASTIC, 0.35).push(0, 1.70, -0.008).ball(0.108, 0.106, 0.130, 22, 14, (d) => (d[1] < -0.15 ? 0.016 / (0.106 * -d[1]) : 1)).pop();
  h.set(OR, L.PLASTIC, 0.4).push(0, 1.70, -0.008).tube(Array.from({ length: 25 }, (_, i) => [Math.sin((i / 24) * TAU) * 0.108, -0.014, Math.cos((i / 24) * TAU) * 0.130]), 0.008, 5).pop();
  h.set(DK, L.CANVAS, 0.8).tube([[-0.098, 1.688, 0.004], [-0.092, 1.63, 0.012], [-0.066, 1.572, 0.036], [0, 1.546, 0.056], [0.066, 1.572, 0.036], [0.092, 1.63, 0.012], [0.098, 1.688, 0.004]], 0.0055, 5);
  add(h, 'head');
}
// Tampa invisível na altura dos tubos: impede o mar de aparecer por dentro do bote
export function lid() {
  const p = [0, 0.40, 0], i = [], n = 34;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * 2 - 1, q = Math.abs(a);
    p.push(...(q > 0.42 ? [Math.sign(a) * 0.80, 0.40, mix(1.35, -2.15, (q - 0.42) / 0.58)] : [Math.sin((a / 0.42) * HALF) * 0.80, 0.42 + 0.06 * Math.cos((a / 0.42) * HALF), 1.35 + Math.cos((a / 0.42) * HALF) * 1.08]));
    i.push(0, k + 1, k === n ? 1 : k + 2);
  }
  return { p, i };
}
