// O litoral de quem veio antes: o farol desligado do Cabo Só e o casco partido do Albatroz.
import { C, L, TAU, srgb, gnoise2 } from './parts.js';

const HALF = Math.PI / 2, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const out = (a) => Math.atan2(Math.cos(a), Math.sin(a)); // giro que aponta +z local para fora, no ângulo a
const at = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

// Prancha com travessas entre dois pontos (a embaixo, b em cima)
function gang(S, a, b, w, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], hl = Math.hypot(dx, dz), l = Math.hypot(hl, dy), n = Math.round(l / 0.4);
  S.push(...a, 0, Math.atan2(dx, dz), 0).push(0, 0, 0, -Math.atan2(dy, hl), 0, 0);
  for (const s of [-1, 1]) S.beam([s * (w / 2 - 0.08), -0.075, 0], [s * (w / 2 - 0.08), -0.075, l], 0.08, 0.13, { col: C.woodG });
  for (let i = 0; i < n; i++) {
    if (o.lost && S.r.next() < o.lost) continue;
    S.g.set(C.woodG.map((v) => v * S.r.range(0.75, 1.12)), L.PLANK, 1).push(0, 0.008, ((i + 0.5) * l) / n, 0, HALF + S.r.range(-0.03, 0.03), 0).box((l / n) * 0.9, 0.035, w * S.r.range(0.95, 1.04), { bevel: 0.006, us: 0.9, ou: i * 0.37 }).pop();
  }
  if (o.rope) for (const s of [-1, 1]) {
    const P = [];
    for (let i = 0; i <= 3; i++) {
      P.push([(s * w) / 2, 1.0, (i * l) / 3]);
      S.rod([(s * w) / 2, -0.08, (i * l) / 3], [(s * w) / 2, 1.02, (i * l) / 3], 0.022, { col: C.woodG });
    }
    for (let i = 0; i < 3; i++) S.wire(P[i], P[i + 1], 0.12, 0.012, C.khaki);
  }
  S.push(0, -0.045, l / 2).cb(w / 2, 0.07, l / 2, { mat: 'wood' }).pop();
  S.f.set(C.woodG, L.PLANK, 1).push(0, 0, l / 2).box(w, 0.12, l, { bevel: 0 }).pop();
  S.pop().pop();
}

// ---------------------------------------------------------------- Farol do Cabo Só
export const LAMP = { x: 3.2, z: 0.6, y: 18.62 }; // centro da lanterna, relativo ao lugar
// Lance de escada de madeira entre dois pontos do penhasco: degraus vazados, longarinas, corrimão e estacas até o chão
function flight(S, top, bot, w) {
  const dx = top[0] - bot[0], dz = top[2] - bot[2], D = Math.hypot(dx, dz), H = top[1] - bot[1], n = Math.round(H / 0.19), run = D / n, rise = H / n, yaw = Math.atan2(-dx, -dz), R = S.r, W = srgb(0x8d8069), len = Math.hypot(D, H);
  S.push(bot[0], bot[1], bot[2], 0, yaw, 0);
  for (let i = 0; i < n; i++) S.g.set(W.map((v) => v * R.range(0.8, 1.12)), L.PLANK, 1).push(R.range(-0.02, 0.02), (i + 1) * rise - 0.022, -(i + 0.5) * run, 0, R.range(-0.02, 0.02), R.range(-0.008, 0.008)).box(w, 0.045, run * 1.16, { bevel: 0.008, us: 0.9, ou: i * 0.37 }).pop();
  for (const e of [-1, 1]) {
    const x = e * (w / 2 + 0.02);
    S.beam([x, -0.08, 0.1], [x, H - 0.08, -D], 0.07, 0.24, { col: C.woodD, far: true });
    S.beam([x, 0.98, 0], [x, H + 0.98, -D], 0.075, 0.06, { col: C.woodG });
    const m = Math.round(len / 1.7);
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      S.beam([x + e * 0.05, H * t - 0.18, -D * t], [x + e * 0.05, H * t + 1.02, -D * t], 0.07, 0.07, { col: C.wood });
      if (i) S.wire([x, H * (t - 1 / m) + 0.52, -D * (t - 1 / m)], [x, H * t + 0.52, -D * t], 0.03, 0.013, C.khaki);
    }
    S.push(x + e * 0.03, H / 2 + 0.5, -D / 2, Math.atan2(H, D), 0, 0).cb(0.04, 0.5, len / 2, { mat: 'wood', thin: true }).pop();
  }
  S.hull([[-w / 2, -0.5, 0.14], [w / 2, -0.5, 0.14], [-w / 2, 0.02, 0.14], [w / 2, 0.02, 0.14], [-w / 2, H, -D + run], [w / 2, H, -D + run], [-w / 2, H, -D - 0.05], [w / 2, H, -D - 0.05], [-w / 2, H - 0.5, -D - 0.05], [w / 2, H - 0.5, -D - 0.05]], { mat: 'wood' });
  S.pop();
  // Estacas cravadas na encosta
  const k = Math.round(D / 2.8), px = Math.cos(yaw) * (w / 2 + 0.02), pz = -Math.sin(yaw) * (w / 2 + 0.02);
  for (let i = 1; i < k; i++) for (const e of [-1, 1]) {
    const t = i / k, x = bot[0] + dx * t + px * e, z = bot[2] + dz * t + pz * e, y = bot[1] + H * t - 0.15, g = S.h(x, z);
    if (y - g > 0.25) S.beam([x, g - 0.5, z], [x, y, z], 0.13, 0.13, { col: C.woodD, far: true });
  }
  for (let i = 0; i <= 4; i++) S.zone(bot[0] + (dx * i) / 4, bot[2] + (dz * i) / 4, 1.7);
}
// Faixa da escada da praia: nada de árvore nem rocha nascendo no caminho (x, z do farol, raio)
export const STAIR_CLEAR = [[3.4, 10.4, 0.6], [6.6, 12.4, 0.6], [9.6, 14.2, 0.6], [12.9, 16.8, 1.0], [10.4, 18.7, 0.8], [8.0, 20.5, 0.8], [5.8, 22.2, 0.8], [3.6, 23.8, 1.0]];
function deck(S, x, y, z, w, d, rails) {
  S.push(x, y, z);
  S.planks(0, -0.025, 0, w, d, { bw: 0.2, th: 0.05, col: C.woodG, far: true });
  for (const e of [-1, 1]) S.beam([e * (w / 2 - 0.05), -0.14, -d / 2], [e * (w / 2 - 0.05), -0.14, d / 2], 0.08, 0.18, { col: C.woodD });
  for (const [a, b, c, e] of rails) {
    const l = Math.hypot(c - a, e - b);
    for (const h of [0.52, 0.98]) S.beam([a, h, b], [c, h, e], 0.07, 0.05, { col: C.woodG });
    for (const [px, pz] of [[a, b], [c, e]]) S.beam([px, -0.1, pz], [px, 1.02, pz], 0.08, 0.08, { col: C.wood });
    S.push((a + c) / 2, 0.5, (b + e) / 2, 0, Math.atan2(c - a, e - b), 0).cb(0.04, 0.5, l / 2, { mat: 'wood', thin: true }).pop();
  }
  S.pop();
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const px = x + a * (w / 2 - 0.08), pz = z + b * (d / 2 - 0.08), g = S.h(px, pz);
    if (y - g > 0.25) S.beam([px, g - 0.5, pz], [px, y - 0.08, pz], 0.15, 0.15, { col: C.woodD, far: true });
  }
}

export function* lighthouse(S) {
  const H = 16.8, F = 0.35, RI = 2.1, ad = -HALF, WH = srgb(0xe2ddcf), RD = srgb(0xa63a2a), DK = srgb(0x2f4a4c);
  S.push(LAMP.x, 0, LAMP.z);
  S.set(C.stoneW, L.BRICK, 1);
  S.zone(0, 0, 5.2);
  S.disc(0, 4.7, 0, TAU, F, 1.9, { da: 0.4, far: true });
  S.bx(0, -0.9, -5.0, 2.4, 1.07, 0.8, { bevel: 0.04, us: 0.4 });
  // Fuste em faixas brancas e vermelhas, com janelas que acompanham a escada
  const a0 = ad + 0.75, turn = 4.6, wins = [];
  for (let t = 0.42; t < 3.3; t += 0.45) wins.push([a0 + t * TAU, 0.62, F + t * turn + 1.0, F + t * turn + 2.0]);
  const rows = [[F, 4.6, 3.35, WH], [4.6, 8.8, 3.14, RD], [8.8, 12.9, 2.95, WH], [12.9, H, 2.78, RD]];
  for (const [y0, y1, R, col] of rows) {
    S.set(col, L.BRICK, 0.95);
    const th = R - RI, m = RI + th / 2, G = [[ad, 1.25, -1, F + 2.3], ...wins].flatMap(([a, w, b0, b1]) => [-TAU, 0, TAU, -2 * TAU, 2 * TAU, -3 * TAU, -4 * TAU, -5 * TAU].map((k) => [a + k - w / 2 / m, a + k + w / 2 / m, b0, b1])).filter((g) => g[1] > 0 && g[0] < TAU && g[3] > y0 && g[2] < y1);
    S.ring(0, 0, m, 0, TAU, y1, th, { y0: y0 === F ? -0.2 : y0, step: 0.82, us: 0.42, far: true, gaps: G });
    yield;
  }
  for (const [a, w, b0, b1] of wins) {
    const R = rows.find((r) => b0 < r[1])[2];
    S.push(...at(R - 0.3, a, (b0 + b1) / 2), 0, out(a), 0).pane(0, 0, 0, 0, w, b1 - b0, { col: C.whiteD, t: 0.05, d: 0.08, op: 0.2 }).pop();
  }
  for (const [y, r] of [[4.6, 3.42], [8.8, 3.21], [12.9, 3.02]]) S.g.set(C.stoneW, L.ROCK, 1).push(0, y - 0.12, 0).lathe([[r - 0.3, 0], [r, 0.03], [r + 0.05, 0.12], [r, 0.22], [r - 0.3, 0.26]], 40, { us: 9, vs: 0.6 }).pop();
  // Porta: moldura de pedra e folha de ferro aberta
  S.push(...at(3.2, ad, F), 0, out(ad), 0);
  S.set(C.stoneW, L.BRICK, 1);
  for (const s of [-1, 1]) S.bx(s * 0.82, 0, 0.12, 0.38, 2.4, 0.5, { bevel: 0.03, us: 0.6 });
  S.bx(0, 2.35, 0.12, 2.2, 0.4, 0.62, { bevel: 0.03, us: 0.6 });
  S.sign('farol', 0, 3.25, 0.17, 1.15, { col: [0.5, 0.55, 0.55] });
  S.door(-0.6, 0, 0.3, 0, 1.2, 2.28, -1.9, { metal: true, col: srgb(0x35605c) });
  S.pop();
  yield;
  // Escada em caracol
  S.set(C.stoneW, L.BRICK, 1);
  S.disc(0, RI + 0.15, 0, TAU, F + 0.02, 0.3, { da: 0.6 });
  S.set(WH, L.CONCRETE, 1);
  S.g.push(0, F, 0).cyl(0.34, 0.34, H - F, 14, { us: 2, vs: 0.3 }).pop();
  S.push(0, F, 0).cc(0.34, H - F).pop();
  S.set(C.stoneD, L.CONCRETE, 1);
  const e = S.spiral(0.3, RI + 0.02, F + 0.02, H, a0, 1, turn, { rise: 0.205 });
  S.disc(0.3, RI + 0.02, e, e + TAU - 3.4, H, 0.28, { da: 0.5 }); // o vão deixa altura para a cabeça de quem sobe
  S.disc(0, 0.36, 0, TAU, H, 0.3, { da: 0.8 });
  // Corrimão de corda pela parede
  for (let y = F + 1.0, a = a0 + 0.3; y < H - 1; y += 0.55) {
    const b = a + (0.55 / turn) * TAU;
    S.wire(at(RI - 0.05, a, y), at(RI - 0.05, b, y + 0.55), 0.05, 0.014, C.khaki);
    a = b;
  }
  S.roof(0, F, 0, RI, RI, H - F - 0.4, 0, 0.62, H - F - 0.3);
  yield;
  // Galeria
  S.set(C.stoneW, L.CONCRETE, 1);
  S.disc(RI - 0.05, 4.0, 0, TAU, H, 0.24, { da: 0.32, far: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    S.beam(at(2.72, a, H - 1.05), at(3.8, a, H - 0.26), 0.2, 0.24, { col: C.stoneW, layer: L.CONCRETE });
  }
  const gate = e + 2.1, NP = 10, pa = (i) => gate + (i / NP) * TAU;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, m = (a + b) / 2;
    S.rod(at(3.86, a, H), at(3.86, a, H + 1.08), 0.022, { col: DK });
    for (const y of [0.4, 0.74, 1.08]) S.rod(at(3.86, a, H + y), at(3.86, b, H + y), y > 1 ? 0.026 : 0.014, { col: DK });
    S.push(...at(3.86, m, H + 0.55), 0, out(m), 0).cb(0.62, 0.55, 0.05, { mat: 'metal', thin: true }).pop();
  }
  // Sala da lanterna: mureta de chapa, vidraça de dez faces e cúpula
  for (let i = 0; i < NP; i++) {
    const a = pa(i), w = 2 * 2.36 * Math.sin(Math.PI / NP);
    S.push(...at(2.3, a, H), 0, out(a), 0);
    if (i) {
      S.set(DK, L.PAINT, 0.7, 0.3).bx(0, 0, 0, w, 0.86, 0.07, { bevel: 0.012, us: 0.6, far: true });
      S.pane(0, 1.78, 0, 0, w - 0.02, 1.82, { col: DK, t: 0.05, d: 0.07, cross: false, op: 0.13 });
      S.beam([-w / 2, 1.5, 0], [w / 2, 1.5, 0], 0.025, 0.025, { col: DK });
    } else S.door(-w / 2 + 0.05, 0, 0.05, 0, 0.95, 2.5, 2.9, { metal: true, col: DK });
    S.pop();
  }
  S.push(0, H + 2.72, 0);
  S.set(RD, L.PAINT, 0.6, 0.3);
  for (const G of [S.g, S.f]) G.lathe([[2.2, 0.02], [2.78, 0], [2.84, 0.1], [2.5, 0.42], [1.9, 0.86], [1.1, 1.24], [0.42, 1.44], [0.3, 1.5], [0.3, 1.74], [0.44, 1.8], [0.46, 1.96], [0.3, 2.14], [0.001, 2.2]], G === S.g ? 30 : 8, { us: 6, vs: 0.6 });
  S.g.set(C.woodD, L.PLANK, 1).lathe([[0.001, 0.04], [2.24, 0.03]], 20, { us: 5 });
  S.push(0, 0.1, 0).cc(2.5, 0.7, { mat: 'metal' }).pop();
  S.rod([0, 2.1, 0], [0, 3.6, 0], 0.018, { col: C.iron });
  S.pop();
  S.roof(0, H, 0, 2.2, 2.2, 2.6, 0, 0.1, 2.5);
  yield;
  // Pedestal e conjunto óptico giratório
  S.push(0, H, 0);
  S.g.set(DK, L.PAINT, 0.7, 0.3).lathe([[0.62, 0], [0.62, 0.06], [0.44, 0.14], [0.38, 0.75], [0.52, 0.86], [0.55, 0.94], [0.001, 0.95]], 24, { us: 4, vs: 1 });
  S.cc(0.5, 2.3, { mat: 'metal' });
  S.push(0, LAMP.y - H, 0);
  S.spot('lampada', 0, 0, 0, 0);
  S.dyn('lampada', () => {
    const p = [];
    for (let i = 0; i <= 22; i++) {
      const v = (i / 22) * 2 - 1;
      p.push([0.5 * Math.sqrt(1 - 0.55 * v * v) + (i % 2) * 0.035, v * 0.62]);
    }
    S.gl.set([0.85, 0.95, 0.9], 0, 1, 0, 0.36).lathe(p, 26, {});
    S.g.set(C.brass, L.RUST, 0.35, 0.9);
    for (const y of [-0.64, 0.64]) S.g.push(0, y, 0).lathe([[0.30, -0.02], [0.40, -0.02], [0.41, 0.03], [0.30, 0.03]], 26, { us: 4 }).pop();
    for (let i = 0; i < 4; i++) S.rod(at(0.40, i * HALF + 0.4, -0.64), at(0.40, i * HALF + 0.4, 0.64), 0.016, { col: C.brass });
    S.em.set([1, 0.93, 0.78], 0, 1, 0, 1).ball(0.10, 0.15, 0.10, 14, 10);
  }, { own: true });
  // A lente do altar, montada no aro quando devolve a luz
  S.dyn('lente', () => {
    S.gl.set([0.75, 0.55, 1.0], 0, 1, 0, 0.6).push(0, 0, 0.56).ball(0.26, 0.26, 0.08, 24, 12).pop();
    S.g.set(C.brass, L.RUST, 0.4, 0.9).push(0, 0, 0.56).tube(Array.from({ length: 29 }, (_, i) => [Math.cos((i / 28) * TAU) * 0.27, Math.sin((i / 28) * TAU) * 0.27, 0]), 0.022, 6).pop();
    S.em.set([0.85, 0.7, 1.0], 0, 1, 0, 1).push(0, 0, 0.56).ball(0.07, 0.07, 0.03, 10, 8).pop();
  }, { own: true });
  S.pop();
  // Caixa do circuito, berço da bateria, alavanca e suporte da antena
  const ac = e + 1.15, ab = e + 2.68, av = e + 1.75;
  S.push(...at(0.40, ac, 0.5), 0, out(ac), 0);
  S.set(C.metalD, L.PAINT, 0.7, 0.5).bx(0, -0.2, 0.06, 0.44, 0.42, 0.12, { bevel: 0.015, us: 0.8, solid: false });
  S.g.set(C.black, L.PLASTIC, 0.6).push(0, 0.01, 0.125).box(0.36, 0.34, 0.012, { bevel: 0 }).pop();
  for (let i = 0; i < 4; i++) S.wire([-0.13 + i * 0.08, -0.12, 0.13], [-0.09 + i * 0.05, 0.1, 0.14], 0.03, 0.005, [C.red, C.yellow, C.teal, C.white][i]);
  S.dyn('circuito', () => {
    S.g.set(srgb(0x2c6b46), L.PLASTIC, 0.5).push(0, 0.02, 0.14).box(0.3, 0.24, 0.012, { bevel: 0.002 }).pop();
    for (let i = 0; i < 7; i++) S.g.set(i % 2 ? C.black : C.brass, L.PLASTIC, 0.4, i % 2 ? 0 : 0.7).push(-0.11 + (i % 4) * 0.07, 0.07 - (i >> 2) * 0.1, 0.155).box(0.045, 0.03, 0.02, { bevel: 0.003 }).pop();
  });
  S.spot('circuito', 0, 0, 0.15);
  S.pop();
  S.push(...at(1.78, ab, 0), 0, out(ab) + Math.PI, 0);
  S.set(C.woodG, L.PLANK, 1).bx(0, 0, 0, 0.62, 0.16, 0.42, { bevel: 0.01, solid: false });
  for (const s of [-1, 1]) S.wire([s * 0.16, 0.2, 0.05], [s * 0.1, 0.06, 1.25], 0.16, 0.012, s > 0 ? C.red : C.black);
  S.dyn('bateria', () => {
    S.g.set(srgb(0x2f3d42), L.PLASTIC, 0.6).push(0, 0.32, 0).box(0.44, 0.30, 0.24, { bevel: 0.015 }).pop();
    S.g.set(C.yellow, L.PAINT, 0.7).push(0, 0.32, 0).box(0.445, 0.07, 0.245, { bevel: 0.01 }).pop();
    for (const s of [-1, 1]) S.g.set(C.brass, L.RUST, 0.4, 0.9).push(s * 0.14, 0.47, 0).cyl(0.02, 0.02, 0.05, 8).pop();
  });
  S.spot('bateria', 0, 0.3, 0);
  S.pop();
  S.push(...at(0.42, av, 0.72), 0, out(av), 0);
  S.set(C.red, L.PAINT, 0.6, 0.3).bx(0, -0.14, 0.05, 0.16, 0.26, 0.08, { bevel: 0.012, solid: false });
  S.push(0, 0, 0.1);
  S.dyn('chave', () => {
    S.rod([0, 0, 0], [0, 0.2, 0.05], 0.012, { col: C.iron });
    S.g.set(C.red, L.PLASTIC, 0.4).push(0, 0.21, 0.052).ball(0.03, 0.03, 0.03, 10, 8).pop();
  });
  S.spot('chave', 0, 0.05, 0);
  S.pop().pop();
  S.push(...at(3.62, gate - 0.55, 0), 0, out(gate - 0.55), 0);
  S.rod([0, 0, 0.12], [0, 1.5, 0.12], 0.035, { col: C.iron });
  S.set(C.metalD, L.PAINT, 0.7, 0.5).bx(0, 1.35, 0.12, 0.16, 0.2, 0.16, { bevel: 0.012, solid: false });
  S.wire([0, 1.4, 0.05], [0, 0.05, -1.2], 0.1, 0.012, C.black);
  S.dyn('antena', () => {
    S.rod([0, 1.5, 0.12], [0, 4.4, 0.12], 0.016, { col: C.metal });
    for (let i = 0; i < 5; i++) S.rod([-0.62 + i * 0.09, 2.3 + i * 0.42, 0.12], [0.62 - i * 0.09, 2.3 + i * 0.42, 0.12], 0.009, { col: C.metal });
  });
  S.spot('antena', 0, 1.2, 0.05);
  S.pop();
  S.spot('galeria', ...at(3.3, gate, 0.1), out(gate));
  S.lamp(0, 1.75, 0, 9, [1.0, 0.78, 0.48], 1.0, { on: (g) => g.story?.lampK?.() ?? 0, fl: 0.03 });
  S.note('manual', ...at(1.9, e + 1.0, 0.012), out(e + 1.0) + Math.PI, 'folha');
  S.pop();
  S.pop();
  yield;

  // Casa do faroleiro
  S.on(-5.2, -1.6, HALF, () => {
    const w = 6.2, d = 4.4, hw = w / 2, hd = d / 2, h = 2.5, y = 0.3;
    S.set(WH, L.CONCRETE, 1);
    S.wall(-hw, hd, hw, hd, y + h, 0.3, { gaps: [[3.6, 4.7, y, y + 2.15], [1.0, 2.0, y + 0.9, y + 1.95]], step: 1.6, us: 0.3, far: true });
    S.wall(hw, hd, hw, -hd, y + h, 0.3, { gaps: [[1.7, 2.7, y + 0.9, y + 1.95]], step: 1.6, us: 0.3, far: true });
    S.wall(hw, -hd, -hw, -hd, y + h, 0.3, { step: 1.6, us: 0.3, far: true });
    S.wall(-hw, -hd, -hw, hd, y + h, 0.3, { gaps: [[1.7, 2.7, y + 0.9, y + 1.95]], step: 1.6, us: 0.3, far: true });
    S.set(C.stoneW, L.BRICK, 1).bx(0, -0.6, 0, w + 0.5, 0.82, d + 0.5, { bevel: 0.03, us: 0.5 });
    S.bx(1.05, -0.5, hd + 0.62, 1.7, 0.6, 0.75, { bevel: 0.03, us: 0.5 });
    S.planks(0, y, 0, w - 0.3, d - 0.3, { bw: 0.18, th: 0.05, col: C.woodG, solid: false });
    S.push(0, y - 0.05, 0).cb(hw, 0.05, hd, { mat: 'wood' }).pop();
    for (const [x, z, yw] of [[-1.6, hd, 0], [hw, 0, HALF], [-hw, 0, -HALF]]) S.pane(x, y + 1.42, z, yw, 0.98, 1.02, { col: srgb(0x35605c) });
    S.door(0.5, y, hd + 0.02, 0, 1.06, 2.12, 1.7, { col: srgb(0x35605c) });
    // Oitões e telhado
    for (const s of [-1, 1]) {
      S.push(s * hw, y + h, 0, 0, HALF, 0).push(0, 0, 0, HALF, 0, 0);
      S.set(WH, L.CONCRETE, 1).prism([[-hd - 0.14, 0], [hd + 0.14, 0], [0, -1.2]], -0.14, 0.14, { us: 0.3, bottom: true, far: true, mat: 'stone' });
      S.pop().pop();
    }
    S.gable(0, y + h, 0, d + 0.3, w, 1.2, { kind: 'zinco', yaw: HALF, col: srgb(0x9a5a44), lost: 0.04 });
    S.roof(0, y, 0, hw, hd, h, 0, 0.5, h + 1.1);
    yieldless(S, y, hw, hd);
  });
  yield;
  // Terreiro: mureta à beira do penhasco, banco, varal, tambores e casa do gerador
  S.set(C.stoneW, L.BRICK, 1);
  for (const [a, b, c, d] of [[-9.6, 6.2, -5.2, 8.6], [-4.0, 8.9, 2.4, 9.0], [3.8, 8.9, 8.6, 6.4], [-9.9, -7.4, -10.0, 3.8]]) S.wall(a, b, c, d, 0.75, 0.5, { rag: 0.12, us: 0.5, step: 1.2, foot: 1.1 });
  S.on(-1.4, 7.4, 0.05, () => {
    S.set(C.woodG, L.PLANK, 1).bx(0, 0.4, 0, 1.7, 0.06, 0.4, { bevel: 0.01 });
    for (const s of [-1, 1]) S.bx(s * 0.65, -0.1, 0, 0.09, 0.5, 0.34, { bevel: 0.01 });
  });
  S.on(8.6, -5.2, -0.35, () => {
    S.set(C.stoneW, L.CONCRETE, 1).bx(0, -0.4, 0, 3.0, 0.52, 2.4, { bevel: 0.03 });
    const T = { col: srgb(0x7d8a86), layer: L.RUST, metal: 0.4, bw: 0.75, th: 0.03, mat: 'metal' };
    S.boards(-1.4, 1.1, 1.4, 1.1, 0.12, 2.0, { ...T, gaps: [[0.7, 1.7, 0, 1.85]] });
    S.boards(1.4, 1.1, 1.4, -1.1, 0.12, 2.0, T);
    S.boards(1.4, -1.1, -1.4, -1.1, 0.12, 2.0, T);
    S.boards(-1.4, -1.1, -1.4, 1.1, 0.12, 2.0, T);
    S.push(0, 2.16, 0, 0, 0, 0.09);
    S.set(C.metalD, L.RUST, 0.7, 0.5).bx(0, 0, 0, 3.3, 0.05, 2.7, { bevel: 0.01, far: true, mat: 'metal' });
    S.pop();
    S.set(srgb(0x4f6a4a), L.PAINT, 0.7, 0.4).bx(0.55, 0.12, -0.4, 0.9, 0.75, 0.6, { bevel: 0.05, mat: 'metal' });
    S.g.set(C.iron, L.RUST, 0.6, 0.7).push(-0.1, 0.55, -0.4, 0, 0, HALF).cyl(0.26, 0.26, 0.24, 16).pop();
    S.rod([0.7, 0.8, -0.6], [0.7, 2.4, -0.8], 0.04, { col: C.rust });
    S.roof(0, 0.1, 0, 1.4, 1.1, 2.0, 0, 0.55);
    S.box('caixote', -0.8, 0.12, -0.55, 0.15, [['sucata', 3], ['fio', 1]], { id: 'ger' });
    S.box('solto', -0.35, 0.13, 0.62, 0.9, [['gasolina', 1]], { id: 'galao' });
  });
  S.wire([8.0, S.h(8.0, -5) + 2.1, -4.4], [LAMP.x + 2.4, 3.4, LAMP.z - 2.2], 0.35, 0.014, C.black);
  yield;
  S.drums(10.0, -2.6, 4, { cols: [C.rust, C.teal, C.metalD], fallen: [3] });
  yield;
  S.fence([[-10.2, -8.6], [-6.4, -9.2], [-2.6, -9.0]], { lost: 0.3 });
  S.ground(1.0, -5.4, 2.4, 5.4, -0.1, srgb(0x8f8468), { k: 0.7, n: 14 });
  S.ground(-1.6, -2.0, 3.0, 1.0, 0.1, srgb(0x8f8468), { k: 0.65, n: 10 });
  S.cairn(6.8, 7.2, 5, 0.42);
  yield;
  // Escada de madeira do terreiro até a praia, em dois lances com patamar
  deck(S, 3.1, -0.36, 10.0, 1.5, 2.1, [[-0.75, -1.0, -0.75, 1.05], [-0.75, 1.05, 0.05, 1.05]]);
  flight(S, [3.95, -0.36, 10.55], [12.2, -7.8, 15.7], 1.15);
  yield;
  deck(S, 12.95, -7.8, 16.65, 2.1, 2.3, [[1.05, -1.15, 1.05, 1.15], [0.2, -1.15, 1.05, -1.15], [0.1, 1.15, 1.05, 1.15]]);
  yield;
  flight(S, [12.0, -7.8, 17.35], [4.0, S.h(4.0, 23.6) + 0.02, 23.6], 1.15);
  S.on(5.0, 24.9, -0.45, () => {
    S.beam([0, -0.5, 0], [0, 1.45, 0], 0.09, 0.09, { col: C.wood });
    S.push(0.06, 1.18, 0.06, 0, 0, 0.05).planks(0, 0, 0, 0.92, 0.05, { along: 'x', th: 0.3, solid: false }).sign('farol', 0, 0, 0.035, 0.7).pop();
  });
}
// Interior da casa do faroleiro
function yieldless(S, y, hw, hd) {
  S.fix('cama', 'cama', -hw + 0.85, y, -hd + 1.25, 0);
  S.fix('banca', 'bancada', 0.9, y, -hd + 0.62, 0);
  S.table(hw - 0.75, y, -0.2, 0.8, 1.5, 0.76, { col: C.wood });
  S.chair(hw - 1.45, y, -0.1, HALF);
  S.note('caetano', hw - 0.72, y + 0.785, -0.05, -HALF, 'diario');
  S.papers(hw - 0.7, y + 0.785, -0.6, 4, 0.35);
  S.box('solto', hw - 0.78, y + 0.79, 0.26, 0.5, [['vela', 4]], { id: 'velas' });
  S.lantern(hw - 0.55, y + 0.78, 0.4, { lit: 0 });
  S.shelf(-0.9, y, -hd + 0.32, 0, 1.0, 1.9, { n: 4, col: C.wood });
  S.sign('exp', 2.35, y + 1.6, -hd + 0.16, 0.8, {});
  S.box('armario', hw - 0.5, y, -hd + 0.5, -HALF, [['fio', 3], ['sucata', 3], ['tocha', 1]], { id: 'arm' });
  S.box('bau', -hw + 0.55, y, hd - 1.0, HALF, [['corda', 2], ['tecido', 2], ['racao', 1]], { id: 'bau' });
  S.g.set(srgb(0x7a3b30), L.CLOTH, 1).push(0.2, y + 0.012, 0.6, 0, 0.1, 0).box(1.7, 0.012, 1.1, { bevel: 0, us: 1.4 }).pop();
}

// ---------------------------------------------------------------- Albatroz, partido ao meio na arrebentação
const LS = 46, DP = 4.6, NS = 30, VJ = [0, 0.36, 0.60, 0.80, 1];
const hb = (s) => 4.1 * Math.min(1, 0.74 + 1.6 * s) * Math.max(0, 1 - cl((s - 0.60) / 0.40) ** 2.4) ** 0.8; // meia boca
const dk = (s) => DP + 1.7 * cl((s - 0.55) / 0.45) ** 2 + 0.5 * cl((0.22 - s) / 0.22) ** 2; // altura do convés
const kl = (s) => 2.4 * cl((s - 0.90) / 0.10) ** 2 + 1.7 * cl((0.09 - s) / 0.09) ** 2; // quilha
const RED = srgb(0x7c3a2b), BLUE = srgb(0x31424c), DECK = srgb(0x86765c);
function sec(s, v, e, inset = 0) {
  const f = cl((s - 0.60) / 0.38), a = cl((0.22 - s) / 0.22), p = mix(mix(3.4, 1.25, f), 2.0, a), q = mix(1.7, 1.05, f);
  return [e * Math.max(0, hb(s) * (1 - (1 - v) ** p) - inset), mix(kl(s), dk(s), v ** q), s * LS + 2.8 * f * f * (mix(kl(s), dk(s), v ** q) / DP)];
}
const zd = (s) => sec(s, 1, 1)[2];
function xAt(s, y) {
  let a = 0, b = 1;
  for (let i = 0; i < 14; i++) {
    const m = (a + b) / 2;
    if (sec(s, m, 1)[1] < y) a = m;
    else b = m;
  }
  return sec(s, a, 1)[0];
}
// Chapas do costado, cavernas, convés e borda falsa entre as balizas i0 e i1
function half(S, i0, i1, o) {
  const cv = [], ci = [], quad = (a, b, c, d) => {
    const k = cv.length;
    cv.push(a, b, c, d);
    ci.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const e of [-1, 1]) for (let i = i0; i < i1; i++) for (let j = 0; j < 4; j++) {
    if (o.lost(i, j, e)) continue;
    const a = i / NS, b = (i + 1) / NS, k = S.r.range(0.74, 1.12), red = j < 2, d = (i % 2) * 0.014 + (j % 2) * 0.01, w = S.r.range(0, 9);
    S.g.set((red ? RED : BLUE).map((v) => v * k), red ? L.RUST : L.PAINT, 0.85, 0.3).sheet(2, 2, (u, v) => {
      const p = sec(mix(a, b, u * 1.015), mix(VJ[j], VJ[j + 1], v), e);
      p[0] += e * (d + 0.05 * gnoise2(u * 1.4 + w, v * 1.4 + i, 7));
      return p;
    }, { two: true, rect: [i * 0.8, j * 0.6, (i + 1) * 0.8, (j + 1) * 0.6] });
    quad(sec(a, VJ[j], e), sec(b, VJ[j], e), sec(b, VJ[j + 1], e), sec(a, VJ[j + 1], e));
  }
  // Cavernas e vaus
  const H = o.hatch;
  for (let i = i0 - (o.bones?.[0] || 0); i <= i1 + (o.bones?.[1] || 0); i++) {
    const s = i / NS, y = dk(s) - 0.13, z = zd(s), x = hb(s) - 0.1;
    if (x < 0.5) continue;
    for (const e of [-1, 1]) {
      const bent = i < i0 || i > i1 ? S.r.range(0.1, 0.5) : 0, top = bent ? S.r.range(0.5, 0.95) : 1, p = [];
      for (let q = 0; q <= 8; q++) {
        const P = sec(s, (q / 8) * top, e, 0.07);
        P[2] += bent * (q / 8) ** 2;
        p.push(P);
      }
      S.g.set(RED, L.RUST, 0.9, 0.4).tube(p, 0.055, 5, { us: 0.3, vs: 0.6 });
    }
    if (i >= i0 && i <= i1) {
      if (H && i > H[0] && i < H[1]) for (const e of [-1, 1]) S.beam([e * H[2], y, z], [e * x, y, z], 0.08, 0.14, { col: C.rust, layer: L.RUST });
      else S.beam([-x, y, z], [x, y, z], 0.08, 0.14, { col: C.rust, layer: L.RUST });
    }
  }
  // Convés de tábuas, com a boca do porão aberta
  for (let i = i0 + (o.dk0 || 0); i < i1 - (o.dk1 || 0); i++) {
    const a = i / NS, b = (i + 1) / NS, open = H && i >= H[0] && i < H[1];
    for (const [l, r] of open ? [[(s) => -hb(s), () => -H[2]], [() => H[2], (s) => hb(s)]] : [[(s) => -hb(s), (s) => hb(s)]]) {
      if (r(a) - l(a) < 0.1) continue;
      S.g.set(DECK.map((v) => v * S.r.range(0.86, 1.08)), L.PLANK, 1).sheet(4, 1, (u, v) => {
        const s = mix(a, b, v);
        return [mix(l(s), r(s), u), dk(s), zd(s)];
      }, { two: true, rect: [l(a) * 0.9, zd(a) * 0.9, r(a) * 0.9, zd(b) * 0.9] });
      quad([l(a), dk(a), zd(a)], [r(a), dk(a), zd(a)], [r(b), dk(b), zd(b)], [l(b), dk(b), zd(b)]);
    }
  }
  // Borda falsa e corrimão
  for (const e of [-1, 1]) for (let i = i0 + (o.dk0 || 0); i < i1 - (o.dk1 || 0); i++) {
    if (o.open?.(i, e)) continue;
    const a = i / NS, b = (i + 1) / NS, B = (s, t) => [e * (hb(s) + 0.02 + 0.10 * t), dk(s) - 0.05 + t * 0.92, zd(s) + 0.12 * t * cl((s - 0.8) * 5)];
    S.g.set(BLUE.map((v) => v * S.r.range(0.8, 1.15)), L.PAINT, 0.85, 0.3).sheet(2, 1, (u, v) => B(mix(a, b, u), v), { two: true, rect: [i * 0.8, 0, (i + 1) * 0.8, 0.5] });
    S.rod(B(a, 1), B(b, 1), 0.045, { col: C.woodD });
    quad(B(a, 0), B(b, 0), B(b, 1), B(a, 1));
  }
  S.mesh(cv, ci, { mat: 'metal' });
  // Silhueta distante
  for (const e of [-1, 1]) S.f.set(BLUE, L.PAINT, 0.9).sheet(6, 2, (u, v) => sec(mix(i0, i1, u) / NS, v, e), { two: true });
  S.f.set(DECK, L.PLANK, 1).sheet(2, 5, (u, v) => {
    const s = mix(i0, i1, v) / NS;
    return [(u * 2 - 1) * hb(s), dk(s), zd(s)];
  }, { two: true });
}
// Antepara com vão de porta
function bulkhead(S, i, y0, door = 0.45, dh = 2.0) {
  const s = i / NS, top = dk(s) - 0.05, z = s * LS, cv = [], ci = [];
  for (const e of [-1, 1]) {
    S.g.set(RED.map((v) => v * 0.9), L.RUST, 0.9, 0.3).sheet(2, 5, (u, v) => {
      const y = mix(y0 - 0.3, top, v);
      return [e * mix(door, Math.max(door + 0.02, xAt(s, y) - 0.02), u), y, z];
    }, { two: true, rect: [0, 0, 2, 2] });
    for (let k = 0; k < 4; k++) {
      const a = mix(y0 - 0.3, top, k / 4), b = mix(y0 - 0.3, top, (k + 1) / 4), n = cv.length;
      cv.push([e * door, a, z], [e * xAt(s, a), a, z], [e * xAt(s, b), b, z], [e * door, b, z]);
      ci.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  S.mesh(cv, ci, { mat: 'metal' });
  S.set(RED, L.RUST, 0.9, 0.3).bx(0, y0 + dh, z, door * 2 + 0.04, top - y0 - dh, 0.06, { bevel: 0.01, mat: 'metal' });
}
const mast = (S, x, y, z, h, r) => S.push(x, y, z) && S.g.set(srgb(0xb58d4e), L.PAINT, 0.8).cyl(r, r * 0.6, h, 14, { us: 1, vs: 0.4 }) && S.f.set(C.brass, L.PAINT, 1).cyl(r, r * 0.6, h, 5) && S.cc(r, h, { mat: 'metal' }).pop();

export function* ship(S) {
  // Meia-nau de proa, encalhada na areia
  const BOW = () => S.push(-3, -1.5, 15, 0, Math.PI - 0.22, 0).push(0, 0, 0, -0.066, 0, 0).push(0, 0, 0, 0, 0, 0.085).push(0, 0, -23);
  const STERN = () => S.push(-1.6, -1.7, 18.6, 0, Math.PI + 0.12, 0).push(0, 0, 0, -0.122, 0, 0).push(0, 0, 0, 0, 0, -0.07).push(0, 0, -23);
  const undo = () => S.pop().pop().pop().pop();
  BOW();
  const hole = (i, j, e) => (i === 20 && j < 3 && e < 0) || (i === 16 && (j !== 0 || e < 0)) || (i === 17 && j === 3 && e > 0) || (i === 18 && j === 2 && e > 0) || (i === 25 && j === 2 && e > 0) || (i === 22 && j === 1 && e > 0);
  half(S, 16, NS, { lost: hole, hatch: [19, 22, 1.5], bones: [1, 0], dk0: 1, open: (i, e) => i === 22 && e < 0 });
  yield;
  // Porão: assoalho, antepara, camas do primeiro abrigo da expedição
  const y = 0.62;
  for (let i = 17; i < 24; i++) {
    const s = (i + 0.5) / NS, w = xAt(s, y) * 2 - 0.05;
    S.planks(0, y, s * LS, w, LS / NS, { along: true, bw: 0.24, th: 0.05, col: C.woodG, lost: i < 19 ? 0.35 : 0.06, solid: false });
    S.push(0, y - 0.05, s * LS).cb(w / 2, 0.05, LS / NS / 2, { mat: 'wood' }).pop();
  }
  bulkhead(S, 24, y);
  for (let i = 24; i < 27; i++) {
    const s = (i + 0.5) / NS, w = xAt(s, y + 0.1) * 2;
    if (w > 0.8) S.push(0, y, s * LS).set(C.woodG, L.PLANK, 1).bx(0, -0.05, 0, w, 0.06, LS / NS, { bevel: 0, us: 0.9, mat: 'wood' }).pop();
  }
  S.set(C.rust, L.RUST, 0.9, 0.3);
  for (const e of [-1, 1]) S.bx(e * 1.55, dk(0.68) - 0.02, 31.4, 0.09, 0.42, 4.7, { bevel: 0.01, mat: 'metal' });
  for (const z of [29.15, 33.75]) S.bx(0, dk(z / LS) - 0.02, z, 3.2, 0.42, 0.09, { bevel: 0.01, mat: 'metal' });
  // Escada de tábuas do porão ao convés
  gang(S, [0.75, y, 28.0], [0.75, dk(0.725) + 0.38, 33.6], 0.95);
  yield;
  S.crate(-2.1, y, 27.6, 0.8, { yaw: 0.2 }).crate(-2.0, y, 28.6, 0.66, { yaw: -0.3 }).crate(2.4, y, 30.6, 0.7, { yaw: 0.1 });
  S.barrel(2.2, y, 32.4, { wood: true, r: 0.32, h: 0.8 }).barrel(1.75, y, 33.1, { wood: true, r: 0.32, h: 0.8 });
  S.cot(-1.9, y, 34.4, 0, C.khaki);
  S.lantern(-1.2, y, 35.4, { lit: 0 });
  S.box('caixote', -2.2, y - 0.03, 30.6, 0.2, [['corda', 2], ['anzol', 2]], { id: 'por1' });
  S.box('bau', 0.3, y - 0.02, 38.4, Math.PI, [['tecido', 3], ['lingote', 1], ['tabua', 4]], { id: 'pique' });
  S.box('caixote', 2.3, y - 0.03, 34.8, -0.3, [['sucata', 4], ['carvao', 4]], { id: 'por2' });
  S.roof(0, 0.4, 31.5, 3.6, 8, 4.0, 0, 0.55, 3.9);
  yield;
  // Convés de proa: mastro de carga, guincho, molinete e cabeços
  const dz = (z) => dk(z / LS);
  mast(S, 0, dz(27.4), 27.4, 9.4, 0.19);
  for (const e of [-1, 1]) {
    S.beam([e * 0.3, dz(27.4) + 1.0, 27.7], [e * 2.3, dz(33) + 5.4, 34.6 + e], 0.13, 0.13, { col: srgb(0xb58d4e), layer: L.PAINT, far: true });
    S.wire([e * 2.3, dz(33) + 5.4, 34.6 + e], [0, dz(27.4) + 9.0, 27.4], 0.3, 0.012, C.iron);
    S.wire([0, dz(27.4) + 8.9, 27.4], [e * (hb(0.56) - 0.1), dz(25.6) + 0.8, 25.8], 0.1, 0.012, C.iron);
    S.wire([e * 2.3, dz(33) + 5.4, 34.6 + e], [e * 2.1, dz(33) + 1.6, 34.7 + e], 0.05, 0.012, C.khaki);
    for (const z of [36.4, 41.2]) for (const q of [-0.18, 0.18]) S.g.set(C.iron, L.RUST, 0.8, 0.5).push(e * (hb(z / LS) - 0.55), dz(z) - 0.02, z + q).lathe([[0.10, 0], [0.09, 0.34], [0.14, 0.38], [0.14, 0.46], [0.001, 0.48]], 12).pop();
  }
  S.wire([0, dz(27.4) + 9.2, 27.4], [0, dz(45) + 1.0, zd(0.97)], 0.4, 0.014, C.iron);
  S.beam([-1.1, dz(27.4) + 7.2, 27.4], [1.1, dz(27.4) + 7.2, 27.4], 0.09, 0.09, { col: srgb(0xb58d4e), layer: L.PAINT });
  S.set(C.iron, L.RUST, 0.8, 0.5).bx(0, dz(38.6) - 0.02, 38.6, 1.7, 0.22, 1.0, { bevel: 0.03, mat: 'metal' });
  for (const e of [-1, 1]) S.g.push(e * 0.42, dz(38.6) + 0.5, 38.6, 0, 0, HALF).lathe([[0.001, -0.22], [0.36, -0.22], [0.36, -0.17], [0.2, -0.13], [0.2, 0.13], [0.36, 0.17], [0.36, 0.22], [0.001, 0.22]], 18, { us: 2 }).pop();
  S.push(0, dz(38.6) + 0.2, 38.6).push(0, 0.3, 0).cb(0.72, 0.36, 0.36, { mat: 'metal' }).pop().pop();
  // Nome nos dois bordos e âncora caída na areia
  for (const e of [-1, 1]) {
    const s = 0.845, v = 0.8, p = sec(s, v, e), a = sec(s + 0.02, v, e), b = sec(s, v + 0.1, e), U = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], V = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
    let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const l = Math.hypot(...n) * Math.sign(n[0] * e);
    n = n.map((q) => q / l);
    S.push(p[0] + n[0] * 0.1, p[1] + n[1] * 0.1, p[2] + n[2] * 0.1, 0, Math.atan2(n[0], n[2]), 0).push(0, 0, 0, -Math.asin(n[1]), 0, 0).sign('albatroz', 0, 0, 0, 3.4, { col: [0.86, 0.84, 0.76] }).pop().pop();
  }
  const hawse = S.pt(...sec(0.93, 0.78, -1)), deckA = S.pt(-hb(0.745) + 0.15, dz(34.3) + 0.03, 34.4), brA = S.pt(-0.6, dz(26.1) + 0.05, 26.3);
  undo();
  yield;
  // Popa, afundando de ré
  STERN();
  half(S, 0, 14, { lost: (i, j, e) => (i === 13 && j !== 1) || (i === 12 && j === 3 && e > 0) || (i === 11 && j === 2 && e < 0), bones: [0, 1], dk1: 1, open: (i) => i === 12 });
  yield;
  S.g.set(BLUE, L.PAINT, 0.85, 0.3).sheet(6, 5, (u, v) => {
    const p = sec(0, v, 1);
    return [(u * 2 - 1) * Math.max(0.02, p[0]), p[1], -0.25 * (1 - (u * 2 - 1) ** 2) * v];
  }, { two: true, rect: [0, 0, 4, 2.4] });
  bulkhead(S, 9, 0.6, 0.5, 2.0);
  // Caldeira à mostra no corte
  S.g.set(C.rust, L.RUST, 0.85, 0.5).push(0, 2.0, 15.4, HALF, 0, 0).lathe([[0.001, 0], [1.2, 0.02], [1.36, 0.18], [1.36, 3.3], [1.2, 3.46], [0.001, 3.5]], 26, { us: 4, vs: 0.6 }).pop();
  S.push(0, 0.7, 17.1).cb(1.2, 1.9, 1.75, { mat: 'metal' }).pop();
  for (const e of [-1, 1]) S.rod([e * 1.0, 3.0, 15.5], [e * 2.6, 3.9, 14.2], 0.11, { col: C.rust });
  yield;
  // Casaria, passadiço, chaminé
  const D = DP, hW = 2.75, z0 = 3.4, z1 = 13.2, hh = 2.35, WT = srgb(0xcfc9b8), P = { layer: L.PAINT, col: WT, bw: 1.3, th: 0.07, metal: 0.2, rough: 0.8, mat: 'metal', us: 0.45 };
  S.boards(-hW, z1, hW, z1, D, hh, { ...P, gaps: [[1.0, 1.95, 0.12, 2.0], [3.4, 4.0, 1.1, 1.7]] });
  S.boards(hW, z1, hW, z0, D - 0.15, hh + 0.15, { ...P, gaps: [[1.6, 2.1, 1.2, 1.7], [4.4, 4.9, 1.2, 1.7], [7.0, 7.5, 1.2, 1.7]] });
  S.boards(hW, z0, -hW, z0, D - 0.1, hh + 0.1, { ...P, gaps: [[2.2, 3.1, 0.2, 2.0]] });
  S.boards(-hW, z0, -hW, z1, D - 0.15, hh + 0.15, { ...P, gaps: [[2.3, 2.8, 1.2, 1.7], [5.0, 5.5, 1.2, 1.7], [7.7, 8.2, 1.2, 1.7]] });
  S.set(DECK, L.PLANK, 1).bx(0, D + hh, (z0 + z1) / 2 - 0.14, 6.6, 0.1, z1 - z0 + 0.72, { bevel: 0.01, us: 0.8, far: true, mat: 'wood' });
  S.roof(0, D, (z0 + z1) / 2, hW, (z1 - z0) / 2, hh, 0, 0.6, hh - 0.05);
  const Y = D + hh + 0.1, w0 = 9.0, w1 = 12.8, wW = 2.2;
  S.boards(-wW, w1, wW, w1, Y, 2.3, { ...P, gaps: [[0.35, 1.45, 0.95, 1.85], [1.65, 2.75, 0.95, 1.85], [2.95, 4.05, 0.95, 1.85]] });
  yield;
  S.boards(wW, w1, wW, w0, Y, 2.3, { ...P, gaps: [[0.4, 1.5, 0.95, 1.85], [2.2, 3.1, 0.0, 2.0]] });
  S.boards(wW, w0, -wW, w0, Y, 2.3, P);
  S.boards(-wW, w0, -wW, w1, Y, 2.3, { ...P, gaps: [[0.7, 1.6, 0.0, 2.0], [2.3, 3.4, 0.95, 1.85]] });
  for (const [x, z, a, b] of [[-1.3, w1, 0], [0, w1, 0, 1], [1.3, w1, 0], [wW, w1 - 0.95, HALF], [-wW, w0 + 2.85, -HALF, 1]]) S.pane(x, Y + 1.4, z, a, 1.08, 0.88, { col: WT, t: 0.05, d: 0.08, cross: false, broken: b });
  S.set(WT, L.PAINT, 0.8, 0.2).bx(0, Y + 2.3, (w0 + w1) / 2 + 0.15, wW * 2 + 0.7, 0.09, w1 - w0 + 0.9, { bevel: 0.02, us: 0.5, far: true, mat: 'metal' });
  S.roof(0, Y, (w0 + w1) / 2, wW, (w1 - w0) / 2, 2.3, 0, 0.35, 2.2);
  S.f.set(WT, L.PAINT, 1).push(0, D + hh / 2, (z0 + z1) / 2).box(hW * 2, hh, z1 - z0, { bevel: 0 }).pop();
  S.f.push(0, Y + 1.15, (w0 + w1) / 2).box(wW * 2, 2.3, w1 - w0, { bevel: 0 }).pop();
  yield;
  // Roda do leme, telégrafo e mesa de cartas
  S.push(0, Y, w1 - 1.0);
  S.set(C.woodD, L.PLANK, 1).bx(0, 0, 0.12, 0.3, 0.95, 0.24, { bevel: 0.02, mat: 'wood' });
  S.push(0, 1.0, -0.08);
  S.g.set(C.wood, L.PLANK, 0.8).tube(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * TAU) * 0.4, Math.sin((i / 32) * TAU) * 0.4, 0]), 0.024, 8);
  for (let i = 0; i < 8; i++) S.rod(at(0.04, 0, 0).map(() => 0), [Math.cos((i / 8) * TAU) * 0.55, Math.sin((i / 8) * TAU) * 0.55, 0], 0.016, { col: C.wood });
  S.g.set(C.brass, L.RUST, 0.4, 0.9).ball(0.07, 0.07, 0.05, 12, 8);
  S.pop();
  S.g.set(C.brass, L.RUST, 0.4, 0.9).push(1.0, 0, 0).cyl(0.07, 0.06, 0.95, 12).push(0, 1.05, 0, 0, 0, HALF).cyl(0.17, 0.17, 0.1, 18).pop().pop();
  S.pop();
  S.table(-1.35, Y, w0 + 2.7, 0.9, 1.3, 0.85, { col: C.woodD });
  S.note('bordo', -1.35, Y + 0.875, w0 + 2.7, 1.4, 'diario');
  S.papers(-1.4, Y + 0.875, w0 + 2.3, 3, 0.3);
  S.box('armario', 0.9, Y - 0.02, w0 + 0.42, 0, [['sinalizador', 2], ['fio', 3], ['remedio', 1]], { id: 'arm' });
  S.box('caixote', -1.9, D - 0.02, 5.2, 0.1, [['racao', 2], ['agua', 1], ['tecido', 2]], { id: 'camb' });
  S.box('mochila', 2.0, D, 8.0, 0.6, [['couro', 2], ['anzol', 2], ['bandagem', 1]], { id: 'moc', col: 2 });
  S.cot(2.1, D, 10.6, 0, C.olive).cot(-2.1, D, 8.6, 0, C.khaki);
  yield;
  // Escada da casaria, balaústres, chaminé, turcos vazios
  S.set(C.metalD, L.RUST, 0.7, 0.5).stairs(1.75, D, z1 + 0.2 + 2.86, 0, 0.95, 11, (hh + 0.1) / 11, 0.26, { th: 0.05, mat: 'metal' });
  for (const s of [-1, 1]) S.rod([1.75 + s * 0.5, D + 0.95, z1 + 3.0], [1.75 + s * 0.5, Y + 0.95, z1 + 0.3], 0.022, { col: WT });
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = 2.9 + i * 1.75;
    S.rod([e * 3.2, Y, z], [e * 3.2, Y + 1.0, z], 0.02, { col: WT });
    if (i < 5) {
      for (const h of [0.5, 1.0]) S.rod([e * 3.2, Y + h, z], [e * 3.2, Y + h - (i === 2 ? 0.12 : 0), z + 1.75], 0.016, { col: WT });
      S.push(e * 3.2, Y + 0.5, z + 0.87).cb(0.04, 0.5, 0.88, { mat: 'metal', thin: true }).pop();
    }
  }
  S.push(0, Y - 0.1, 6.3, -0.09, 0, 0);
  for (const [a, b, col] of [[0, 1.5, srgb(0xc28a32)], [1.5, 2.3, srgb(0x2c2f33)], [2.3, 3.0, srgb(0xc28a32)], [3.0, 3.6, srgb(0x2c2f33)]]) for (const G of [S.g, S.f]) G.set(col, L.PAINT, 0.85, 0.2).lathe([[0.82, a], [0.80, b]], G === S.g ? 22 : 7, { us: 3, vs: 0.5 });
  S.g.set(C.black, L.RUST, 1).lathe([[0.80, 3.6], [0.70, 3.6], [0.68, 2.6], [0.001, 2.6]], 22, { us: 3 });
  S.cc(0.82, 3.6, { mat: 'metal' });
  S.pop();
  S.sign('onda', 0, Y + 1.9, 7.3, 0.9, { rx: -0.09, col: [0.9, 0.88, 0.8] });
  for (const e of [-1, 1]) for (const z of [4.4, 7.4]) {
    S.g.set(WT, L.PAINT, 0.8, 0.3).tube([[e * 2.95, Y, z], [e * 2.95, Y + 1.5, z], [e * 3.2, Y + 2.1, z], [e * 3.9, Y + 2.35, z]], 0.06, 8);
    S.wire([e * 3.9, Y + 2.33, z], [e * 3.95, Y + 0.2 - (z > 6 ? 0.7 : 0), z + 0.3], 0.05, 0.014, C.khaki);
  }
  mast(S, 0, Y + 2.39, 10.2, 4.6, 0.09);
  S.beam([-0.8, Y + 5.6, 10.2], [0.8, Y + 5.6, 10.2], 0.05, 0.05, { col: C.iron });
  const brB = S.pt(0.5, dk(0.42) + 0.05, 19.7);
  undo();
  yield;
  // Passagens montadas pela expedição
  gang(S, brA, brB, 0.95, { rope: true, lost: 0.06 });
  const gx = 11.2, gz = -0.6;
  gang(S, [gx, S.h(gx, gz) + 0.02, gz], deckA, 1.25, { rope: true });
  // Âncora, corrente e carga espalhada na praia
  S.lie(9.5, -7.0, 0.5, () => {
    S.set(C.iron, L.RUST, 0.85, 0.5);
    S.beam([0, 0.12, -1.0], [0, 0.2, 1.1], 0.17, 0.17, { col: C.iron, layer: L.RUST, solid: true });
    S.g.tube([[-0.85, 0.42, 0.45], [-0.6, 0.2, 0.95], [0, 0.16, 1.15], [0.6, 0.2, 0.95], [0.85, 0.42, 0.45]], 0.085, 8);
    S.beam([-0.7, 0.2, -0.85], [0.7, 0.05, -0.85], 0.1, 0.1, { col: C.iron, layer: L.RUST });
  });
  const c1 = [9.2, S.h(9.2, -8) + 0.05, -8];
  for (let i = 0; i < 2; i++) S.wire(i ? c1 : hawse, i ? [9.35, S.h(9.35, -7.7) + 0.2, -7.8] : c1, i ? 0.05 : 0.6, 0.045, C.iron);
  yield;
  S.on(13.6, -2.4, 0.5, () => {
    S.crate(0, 0, 0, 0.85).crate(1.15, 0, 0.35, 0.7, { yaw: 0.5 }).crate(0.25, 0.85, 0.05, 0.6, { yaw: 0.3 });
    S.box('caixote', -1.2, 0, 0.5, -0.4, [['corda', 1], ['tabua', 3]], { id: 'praia' });
  });
  for (const [i, x, z, a] of [[1, 14.9, -0.6, 0.5], [2, 15.4, -1.1, 1.7]]) S.box('solto', x, S.h(x, z) + 0.01, z, a, [['gasolina', 1]], { id: 'galao' + i });
  yield;
  S.barrel(7.2, S.h(7.2, 1.6), 1.6, { wood: true, r: 0.32, h: 0.8, rx: HALF, yaw: 0.7 });
  S.barrel(16.2, S.h(16.2, 1.0) + 0.24, 1.0, { r: 0.29, col: C.rust, rx: HALF, yaw: 1.4 });
  S.ground(-1, -7, 5, 4, 0.2, C.sandL, { k: 0.8, bump: 0.5, n: 14, kind: 0 });
}
