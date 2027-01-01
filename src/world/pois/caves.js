// O que há dentro das cavernas: estelas gravadas, cristais e vestígios de quem passou por elas.
// Origem na boca, +z para dentro do morro, +x à esquerda de quem entra: o mesmo referencial de caves/defs.js.
import { C, L, TAU, srgb } from './parts.js';
import { signpost } from './camps.js';
import { CAVES } from '../caves/defs.js';
import { FX } from '../particles.js';
import { GAS } from '../flames.js';
import { rnd } from '../../utils/math.js';

const HALF = Math.PI / 2, WORN = srgb(0x7b776f);
const beamV = (S, x, z, y0, y1, w, o) => S.beam([x, y0, z], [x, y1, z], w, w, o);

// Laje talhada: o sinal do lugar no alto e, embaixo, os riscos que contam a ordem dos pilares
function stele(S, id, col) {
  const q = CAVES[id].stele;
  S.on(q.x, q.z, q.yaw, () => {
    S.ground(0, 1.1, 2.3, 2.0, 0, C.stoneD, { kind: L.BRICK, k: 0.9, n: 16, edge: 2.2 });
    S.set(C.stoneD, L.ROCK, 1);
    S.bx(0, -0.3, 0, 1.8, 0.6, 1.0, { bevel: 0.06, us: 0.5 });
    S.set(C.stoneW, L.CONCRETE, 1);
    S.push(0, 0.28, 0, HALF, 0, 0);
    S.prism([[-0.56, 0], [0.56, 0], [0.5, 1.72], [0.4, 2.02], [0.2, 2.2], [0, 2.26], [-0.2, 2.2], [-0.4, 2.02], [-0.5, 1.72]].map(([x, y]) => [x, -y]), -0.15, 0.15, { us: 0.5, bottom: true, ao: 1 });
    S.pop();
    S.sign(q.id, 0, 1.86, 0.158, 0.66, { col, glow: 1.7 });
    S.sign('n' + q.n, 0, 1.06, 0.158, 0.44, { col, glow: 1.3 });
    S.lamp(0, 1.7, 0.95, 5, col.map((v) => v * 0.7), 0.6, { fl: 0.05 });
    S.spot('stele', 0, 1.25, 0.35);
  });
}
const bench = (S, x, z, yaw, w = 1.7) => S.on(x, z, yaw, () => {
  S.set(WORN, L.CONCRETE, 1);
  for (const s of [-1, 1]) S.bx(s * w * 0.36, -0.15, 0, 0.24, 0.5, 0.42, { bevel: 0.04, us: 0.5 });
  S.bx(0, 0.33, 0, w, 0.13, 0.54, { bevel: 0.045, us: 0.5 });
});

// ---------------------------------------------------------------- Gruta da Maré: onde Caetano construiu o barco
export function* tide(S) {
  const R = S.r;
  // Corrimão de corda na beira do degrau; um vão já caiu
  let last = null;
  [[2.5, -1.6], [2.35, 2.4], [2.2, 6], [2.0, 9.6], [1.6, 13.2], [0.95, 17], [0.15, 20.6], [-0.7, 24.6], [-2.0, 28.2], [-3.9, 31.8], [-4.9, 35]].forEach(([x, z], i) => {
    while (S.h(x, z) < 0.24 && x < 5) x += 0.1;
    const y = S.h(x, z), t = [x + R.range(-0.07, 0.07), y + 0.98, z + R.range(-0.06, 0.06)];
    S.beam([x, y - 0.35, z], t, 0.085, 0.085, { col: C.woodG, solid: true, thin: true });
    if (last) S.wire(last, [t[0], t[1] - 0.07, t[2]], i === 7 ? 0.8 : 0.14, 0.016, C.khaki);
    S.g.set(C.khaki, L.ROPE, 1).push(t[0], t[1] - 0.07, t[2]).cyl(0.062, 0.062, 0.07, 9).pop();
    last = [t[0], t[1] - 0.07, t[2]];
  });
  yield;
  // Rampa de lançamento: trilhos de madeira que descem para a parte funda
  S.push(-9.2, 0, 43.5, 0, Math.atan2(-0.383, -0.924), 0);
  const TOP = 0.72, dn = (z) => (z < 4.2 ? TOP : TOP - (z - 4.2) * 0.44);
  for (const s of [-0.6, 0.6]) {
    S.beam([s, TOP - 0.075, -0.3], [s, TOP - 0.075, 4.26], 0.13, 0.15, { col: C.woodD, solid: true });
    S.beam([s, TOP - 0.075, 4.2], [s, dn(9) - 0.075, 9], 0.13, 0.15, { col: C.woodD, solid: true });
    for (const z of [6.2, 8.4]) beamV(S, s, z, S.h(s, z) - 0.2, dn(z) - 0.15, 0.14, { col: C.woodD, solid: true });
  }
  for (let z = 0; z < 9; z += z < 4 ? 1.02 : 1.5) {
    const y = dn(z) - 0.22;
    S.beam([-0.95, y, z], [0.95, y, z], 0.17, 0.14, { col: C.woodG, solid: z > 4 });
    if (z < 4.5) for (const s of [-0.6, 0.6]) {
      const h = S.h(s, z), d = y - 0.07 - h;
      S.set(C.stoneD, L.ROCK, 1);
      if (d > 0.03 && d < 0.6) S.bx(s, h - 0.15, z, 0.3, d + 0.15, 0.28, { bevel: 0.03, solid: false });
    }
  }
  // Berço vazio, ainda na forma do casco
  for (const z of [0.9, 2.9]) {
    S.beam([-0.95, 0.8, z], [0.95, 0.8, z], 0.15, 0.16, { col: C.wood, solid: true });
    for (const s of [-1, 1]) {
      S.beam([s * 0.34, 0.86, z], [s * 0.88, 1.46, z], 0.11, 0.13, { col: C.wood, solid: true, thin: true });
      S.beam([s * 0.88, 0.86, z], [s * 0.86, 1.42, z], 0.08, 0.1, { col: C.woodG });
      S.g.set(C.cloth, L.CANVAS, 1).push(s * 0.585, 1.215, z, 0, 0, s * 0.84).box(0.62, 0.05, 0.2, { bevel: 0.02, us: 0.6 }).pop();
    }
  }
  for (const z of [0.1, 1.9, 3.8]) S.bx(0, TOP, z, 0.2, 0.2, 0.34, { solid: false });
  S.wire([0.6, 0.75, 3.9], [1.9, S.h(1.9, 5.2) + 0.03, 5.2], 0.1, 0.018, C.khaki);
  S.pop();
  yield;
  // Tábuas empilhadas junto à parede
  S.on(-12.35, 43.0, 0.1, () => {
    for (const z of [-0.85, 0.85]) S.beam([-0.42, 0.05, z], [0.42, 0.05, z], 0.09, 0.1, { col: C.woodG });
    for (let j = 0; j < 6; j++) for (let i = 0; i < (j > 3 ? 2 : 3); i++) S.g.set(C.wood.map((v) => v * R.range(0.8, 1.15)), L.PLANK, 1).push((i - 1) * 0.24 + R.range(-0.02, 0.02), 0.125 + j * 0.052, R.range(-0.12, 0.12), 0, R.range(-0.035, 0.035), 0).box(0.22, 0.045, 2.4, { bevel: 0.005, us: 0.9, ou: i + j * 0.3 }).pop();
    S.push(0, 0.21, 0).cb(0.38, 0.21, 1.22, { mat: 'wood' }).pop();
  });
  // Cavaletes com uma tábua serrada pela metade
  S.ground(-10.9, 44.6, 2.1, 1.3, 0.1, srgb(0xc4a577), { k: 0.72, n: 12, edge: 1.5 });
  S.on(-10.9, 45.0, 0.06, () => {
    for (const x of [-0.75, 0.75]) {
      S.beam([x, 0.74, -0.4], [x, 0.74, 0.4], 0.09, 0.09, { col: C.woodG });
      for (const s of [-1, 1]) for (const q of [-1, 1]) S.beam([x + q * 0.2, -0.03, s * 0.36], [x + q * 0.02, 0.72, s * 0.3], 0.05, 0.06, { col: C.woodG });
    }
    S.bx(-0.1, 0.785, -0.04, 2.4, 0.045, 0.3, { bevel: 0.005, solid: false });
    S.g.set(C.metal, L.RUST, 0.5, 0.8).push(0.36, 0.9, -0.04, 0, HALF, 0.42).box(0.62, 0.11, 0.004, { bevel: 0 }).pop();
    S.g.set(C.woodD, L.PLANK, 1).push(0.36, 0.785 + 0.24, -0.34, 0, HALF, 0.42).box(0.13, 0.13, 0.03, { bevel: 0.012 }).pop();
    S.push(0, 0.42, 0).cb(1.15, 0.42, 0.36, { mat: 'wood' }).pop();
    S.note('mare', -0.72, 0.832, -0.03, 0.35, 'diario');
    S.lantern(0.92, 0.83, 0);
  });
  for (let i = 0; i < 34; i++) {
    const x = -10.9 + R.range(-1.7, 1.7), z = 44.4 + R.range(-1, 0.9);
    S.g.set(C.wood, L.PLANK, 1).push(x, S.h(x, z) + 0.022, z, R.range(-0.5, 0.5), R.range(0, 6), R.range(-0.5, 0.5)).tube([[-0.03, 0, 0], [-0.01, 0.018, 0], [0.015, 0.014, 0.004], [0.02, -0.004, 0.008]], 0.0045, 4, { flat: 0.35 }).pop();
  }
  S.box('bau', -8.3, S.h(-8.3, 44.9), 44.9, Math.PI + 0.15, [['tabua', 4], ['corda', 2], ['lamina', 2]], { id: 'bau' });
  S.box('solto', -11.6, S.h(-11.6, 41.6) + 0.02, 41.6, 0.7, [['martelo', 1]], { id: 'martelo' });
  // O que a maré trouxe
  S.on(-4.75, 40.3, 0.7, () => S.barrel(0, 0.26, 0, { wood: true, rx: HALF }));
  S.on(-4.35, 37.1, 0.5, () => S.crate(0, -0.12, 0, 0.62, { rx: 0.14, rz: -0.1 }));
  yield;
  S.on(3.75, 11.6, 0.25, () => S.crate(0, 0, 0, 0.5));
  yield;
  // No leito, à luz da claraboia: âncora e uma carga que nunca subiu
  S.on(-11.4, 31.2, 0.9, () => {
    S.push(0, 0.16, 0, 0, 0, HALF * 0.93);
    S.g.set(C.iron, L.RUST, 0.8, 0.6).tube([[0, -0.75, 0], [0, 0.95, 0]], 0.055, 8).tube([[-0.62, -0.32, 0], [-0.5, -0.62, 0], [-0.2, -0.8, 0], [0, -0.83, 0], [0.2, -0.8, 0], [0.5, -0.62, 0], [0.62, -0.32, 0]], (t) => 0.035 + 0.035 * Math.sin(t * Math.PI), 8).tube([[0, 0.78, -0.5], [0, 0.78, 0.5]], 0.032, 7);
    for (const s of [-1, 1]) S.g.push(s * 0.62, -0.3, 0, 0, 0, s * 0.5).box(0.2, 0.03, 0.22, { bevel: 0.01 }).pop();
    S.g.push(0, 1.05, 0).tube(Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * TAU) * 0.1, Math.sin((i / 10) * TAU) * 0.1, 0]), 0.018, 6).pop();
    S.pop();
  });
  S.box('caixote', -15.6, S.h(-15.6, 30.2), 30.2, 0.5, [['lingote', 2], ['lingoteC', 1], ['sinalizador', 1]], { id: 'fundo' });
  S.on(-14.4, 28.9, 1.1, () => S.crate(0, -0.1, 0, 0.6, { rz: 0.2 }));
  // Câmara seca: catre de quem trabalhou aqui e o sinal da onda
  S.cot(5.3, S.h(5.3, 61.4), 61.4, 0.25, C.teal);
  S.on(4.6, 63.6, 0.4, () => {
    S.crate(0, 0, 0, 0.5);
    S.jar(0.08, 0.46, 0.06, C.brass).jar(-0.12, 0.46, -0.05, C.cream);
  });
  S.box('caixote', 6.9, S.h(6.9, 59.8), 59.8, 0.5, [['racao', 2], ['agua', 1]], { id: 'mantimento' });
  stele(S, 'c_mar', [0.35, 1.0, 1.25]);
  S.box('urna', 7.3, S.h(7.3, 69.3), 69.3, 0.4, [['obsidiana', 1], ['cobre', 2]], { id: 'u1' });
  S.box('urna', 11.7, S.h(11.7, 68.7), 68.7, -0.5, [['concha', 3], ['anzol', 2]], { id: 'u2' });
  S.box('solto', 9.5, S.h(9.5, 68.6) + 0.03, 68.6, 0.4, [['concha', 3]], { id: 'oferta' });
  bench(S, 6.0, 66.4, HALF - 0.2);
  bench(S, 12.3, 65.7, -HALF + 0.35, 1.4);
}

// ---------------------------------------------------------------- Gruta Violeta: salão dos cristais e o poço
export function* violet(S, g) {
  const R = S.r;
  for (const q of g.caveData.c_violeta.m.glow) {
    const k = 0.95 / Math.max(...q.c);
    S.cluster(q.x, q.z, Math.round(4 + q.s * 2.4), 0.17 * q.s + 0.05, 1.2 * q.s + 0.15, { lamp: 0, col: q.c.map((v) => v * k), glow: 1.2 });
    yield;
  }
  const col = [0.75, 0.5, 1.5];
  // Portal na entrada do salão
  const y0 = S.h(-1.1, 30.8);
  S.set(C.stoneL, L.ROCK, 1);
  S.arch(-1.1, 30.8, 0, 3.0, 2.8, 0.85, { t: 0.55 });
  S.sign('lua', -1.1, y0 + 2.8 + 1.8, 30.8 - 0.46, 0.42, { ry: Math.PI, col, glow: 1.4 });
  S.rubble(-3.6, 32.6, 1.1, 6, { s: 0.32 });
  // Poço: beirada de lajes gastas e degraus para entrar na água
  const [px, pz] = [-4.5, 42.5];
  S.set(WORN, L.CONCRETE, 1);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * TAU + 0.1, x = px + Math.sin(a) * 6.75, z = pz + Math.cos(a) * 6.75;
    if (R.next() < 0.18 || Math.abs(S.h(x, z) + 4.25) > 0.3) continue;
    S.lie(x, z, a, () => S.bx(0, -0.16, 0, R.range(1.3, 1.9), 0.22, R.range(0.6, 0.8), { bevel: 0.05, us: 0.5 }));
  }
  for (const [r, y] of [[6.05, -4.4], [5.45, -4.68], [4.85, -4.96]]) {
    S.push(px + Math.sin(2.72) * r, y, pz + Math.cos(2.72) * r, 0, 2.72, 0);
    S.bx(0, -0.5, 0, 2.3, 0.5, 0.66, { bevel: 0.05, us: 0.5 });
    S.pop();
  }
  bench(S, px + Math.sin(2.0) * 8.6, pz + Math.cos(2.0) * 8.6, 2.0 + Math.PI);
  bench(S, px + Math.sin(0.9) * 8.4, pz + Math.cos(0.9) * 8.4, 0.9 + Math.PI);
  yield;
  // Bancada de campo da doutora Irene
  S.on(10.5, 44.6, -HALF + 0.12, () => {
    S.table(0, 0, 0, 1.8, 0.78, 0.78);
    S.papers(-0.3, 0.805, 0.06, 5, 0.5);
    S.note('veio', 0.22, 0.81, 0.12, 0.25, 'diario');
    S.lantern(0.75, 0.8, -0.18);
    S.jar(-0.72, 0.8, -0.2, C.green).jar(-0.6, 0.8, -0.24, C.brass).jar(-0.76, 0.8, 0.02, C.cream);
    for (const [x, z, h] of [[-0.5, 0.02, 0.17], [-0.42, -0.16, 0.12], [0.5, -0.2, 0.2]]) S.gem(x, 0.8, z, 0.035, h, { rz: HALF * 0.9, solid: false, glow: 0.9, col: [0.5, 0.25, 0.95] });
    S.chair(0.1, 0, 0.75, Math.PI + 0.35, { col: C.woodG });
    S.crate(-1.45, 0, -0.05, 0.56, { yaw: 0.2 });
    S.box('mochila', 1.4, 0, 0.1, -0.4, [['cristal', 1], ['remedio', 1], ['fio', 2]], { id: 'moc', col: 1 });
  });
  // Malha de amostragem em volta da drusa maior
  const peg = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [6.8 + a * 2.1, 41.5 + b * 2.0]).map(([x, z]) => [x, S.h(x, z), z]);
  peg.forEach(([x, y, z], i) => {
    const n = peg[(i + 1) % 4];
    S.beam([x, y - 0.15, z], [x, y + 0.34, z], 0.035, 0.035, { col: C.woodG });
    S.wire([x, y + 0.28, z], [n[0], n[1] + 0.28, n[2]], 0.02, 0.006, C.orange);
  });
  yield;
  // Câmara lateral: anel da lua atrás da estela
  stele(S, 'c_violeta', col);
  S.push(17.6, S.h(17.6, 75.3) + 2.0, 75.72, HALF, 0, 0);
  S.g.set(C.stoneD, L.CONCRETE, 1).lathe([[1.02, -0.09], [1.5, -0.09], [1.55, 0], [1.5, 0.09], [1.02, 0.09], [0.97, 0], [1.02, -0.09]], 34, { us: 5, vs: 1 });
  S.pop();
  S.box('urna', 15.9, S.h(15.9, 74.6), 74.6, 0.2, [['cristal', 2]], { id: 'u1' });
  S.box('urna', 19.4, S.h(19.4, 74.5), 74.5, -0.3, [['cobre', 3], ['pena', 2]], { id: 'u2' });
  bench(S, 15.0, 70.6, 0.55);
  bench(S, 20.4, 70.2, -0.45);
  yield;
  // Sala escondida: uma cabeça antiga que ainda enxerga
  const a = Math.atan2(3.5, -4.1), s = 0.62;
  S.on(-24.0, 59.5, a, () => {
    S.face(0, -0.12, 0, 0, s, { seed: 31, col: C.stoneD });
    for (const q of [-1, 1]) S.em.set([0.72, 0.34, 1.5], 0, 1, 0, 3.4).push(q * 0.283 * s, 1.205 * s - 0.12, 0.835 * s).ball(0.055, 0.036, 0.03, 12, 8).pop();
    S.lamp(0, 0.75, 0.85, 5, [0.62, 0.3, 1.2], 0.7, { fl: 0.12 });
    for (let i = 0; i < 5; i++) S.gem(-0.7 + i * 0.35, -0.05, 0.72 + 0.12 * Math.sin(i * 2.6), 0.04, 0.12 + 0.07 * R.next(), { solid: false, rz: R.range(-0.3, 0.3), rx: R.range(-0.3, 0.3) });
  });
  S.box('bau', -21.9, S.h(-21.9, 59.3), 59.3, -2.5, [['lingoteC', 2], ['cristal', 3], ['obsidiana', 2]], { id: 'cofre' });
  S.box('urna', -24.6, S.h(-24.6, 57.2), 57.2, 1.2, [['ferro', 2], ['resina', 3]], { id: 'u3' });
}

// ---------------------------------------------------------------- Fenda do Assobio: o acampamento de Noemi
// Trenó de carga
const sled = (S, x, z, yaw, fn) => S.lie(x, z, yaw, () => {
  for (const s of [-1, 1]) {
    S.g.set(C.woodD, L.PLANK, 1).tube([[s * 0.3, 0.03, -0.95], [s * 0.3, 0.025, 0.5], [s * 0.3, 0.06, 0.85], [s * 0.3, 0.2, 1.08], [s * 0.3, 0.36, 1.1]], 0.024, 6, { cap0: true, cap1: true });
    for (const q of [-0.7, 0, 0.6]) S.beam([s * 0.3, 0.04, q], [s * 0.26, 0.26, q], 0.035, 0.035, { col: C.wood });
  }
  for (const q of [-0.7, 0, 0.6]) S.beam([-0.32, 0.26, q], [0.32, 0.26, q], 0.04, 0.035, { col: C.wood });
  for (let i = 0; i < 5; i++) S.bx(-0.26 + i * 0.13, 0.28, -0.08, 0.1, 0.022, 1.6, { solid: false });
  S.wire([-0.3, 0.34, 1.1], [0.3, 0.34, 1.1], 0.28, 0.012, C.khaki);
  S.push(0, 0.16, 0).cb(0.33, 0.16, 0.95, { mat: 'wood' }).pop();
  fn?.();
});
export function* frost(S) {
  const R = S.r;
  // Carga que o lago prendeu
  S.push(6.3, 0.34, 44.2, 0, 0.6, 0);
  S.box('caixote', 0, -0.08, 0, 0, [['lingote', 1], ['lamina', 2], ['barra', 2]], { id: 'gelo', lock: 'picareta', text: 'Quebrar o gelo', lockText: 'Preso no gelo. Uma picareta deve soltar.' });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, d = 0.52 + 0.12 * R.next(), k = R.range(0.18, 0.34);
    S.g.set(C.ice, L.CRYSTAL, 0.14).push(Math.sin(a) * d * 1.15, k * 0.25 - 0.05, Math.cos(a) * d, R.range(-0.4, 0.4), R.range(0, 6), R.range(-0.4, 0.4)).rock(k, k * 0.85, k * 0.8, i + 3, 8).pop();
  }
  S.pop();
  sled(S, -0.6, 35.4, 0.5, () => {
    S.crate(0, 0.3, -0.25, 0.46, { yaw: 0.1 });
    S.g.set(C.khaki, L.CANVAS, 1).push(0, 0.42, 0.38, 0, 0, HALF).ball(0.13, 0.27, 0.13, 12, 8).pop();
  });
  S.box('solto', 0.7, S.h(0.7, 34.6) + 0.015, 34.6, 0.9, [['corda', 1]], { id: 'corda' });
  yield;
  // Câmara de cima, longe do vento
  S.tent(9.9, 73.4, -2.21, { w: 2.1, l: 2.6, h: 1.62, col: C.orange, in: () => {
    S.g.set(C.red, L.CLOTH, 1).push(-0.38, 0.07, -0.15).ball(0.33, 0.1, 0.92, 14, 9).pop();
    S.g.set(C.cream, L.CLOTH, 1).push(-0.38, 0.12, -0.86).ball(0.2, 0.07, 0.14, 12, 7).pop();
    S.box('mochila', 0.5, 0, -0.65, -0.3, [['cachecol', 1], ['tecido', 2], ['barra', 1]], { id: 'moc', col: 3 });
    S.note('gelo', 0.42, 0.02, 0.25, 0.4, 'diario');
  } });
  S.fix('fogueira', 'fogueira', 7.0, S.h(7.0, 71.0), 71.0, 0.4, { fuel: 0, cave: 1 });
  S.on(5.7, 70.2, 0.6, () => S.crate(0, 0, 0, 0.44));
  S.box('caixote', 11.2, S.h(11.2, 70.0), 70.0, -0.9, [['racao', 2], ['madeira', 3], ['corda', 1]], { id: 'lenha' });
  // Barógrafo sob a redoma: o tambor parou
  S.on(4.3, 72.3, 0.9, () => {
    S.crate(0, 0, 0, 0.62);
    S.push(0, 0.56, 0);
    S.g.set(C.woodD, L.PLANK, 0.8).box(0.42, 0.05, 0.24, { bevel: 0.01 });
    S.g.set(C.brass, L.RUST, 0.4, 0.9).push(-0.1, 0.03, 0).cyl(0.05, 0.05, 0.15, 14).pop().tube([[0.13, 0.03, 0], [0.13, 0.09, 0], [-0.04, 0.12, 0.055]], 0.005, 5);
    S.g.set(C.paper, L.PAPER, 1).push(-0.1, 0.045, 0).cyl(0.052, 0.052, 0.11, 14).pop();
    S.gl.set([0.8, 0.9, 0.95], 0, 0.1, 0, 0.12).push(0, 0.12, 0).box(0.38, 0.2, 0.2, { bevel: 0.02 }).pop();
    S.pop();
  });
  yield;
  stele(S, 'c_gelo', [0.6, 1.0, 1.4]);
  // Sinos de osso pendurados: a corrente de ar que sobe pela fenda nunca os deixa quietos
  S.on(4.5, 74.0, Math.PI - 0.55, () => {
    for (const s of [-1, 1]) beamV(S, s * 0.62, 0, -0.3, 1.95, 0.075, { col: C.woodG, solid: true, thin: true });
    S.beam([-0.74, 1.9, 0], [0.74, 1.9, 0], 0.07, 0.07, { col: C.woodG });
    for (let i = 0; i < 5; i++) {
      const l = 0.34 + 0.11 * ((i * 2) % 5) * 0.6;
      S.push(-0.4 + i * 0.2, 1.87, 0);
      S.dyn('s' + i, () => {
        S.wire([0, 0, 0], [0, -0.3, 0], 0, 0.004, C.khaki);
        S.g.set(C.bone, L.SMOOTH, 0.6).push(0, -0.3 - l / 2, 0).cyl(0.022, 0.028, l, 9).pop();
      });
      S.pop();
    }
  });
  S.box('urna', 8.4, S.h(8.4, 75.0), 75.0, Math.PI + 0.3, [['enxofre', 2], ['pena', 3]], { id: 'u1' });
}
export function chimes(g, o, dt) {
  const t = (o.ct = (o.ct || 0) + dt);
  for (let i = 0; i < 5; i++) g.pois.turn(o, 's' + i, 0.09 * Math.sin(t * (1.5 + i * 0.17) + i * 1.9) + 0.05, 0, 0.12 * Math.sin(t * (1.1 + i * 0.13) + i));
}

// ---------------------------------------------------------------- Garganta de Fogo: a forja antiga
// Bacia de pedra com chama de gás natural
const brazier = (S, x, z, id) => S.on(x, z, 0, () => {
  S.set(C.stoneD, L.CONCRETE, 1);
  S.prism([0, 1, 2, 3, 4, 5].map((j) => [Math.sin((j / 6) * TAU) * 0.4, Math.cos((j / 6) * TAU) * 0.4]), -0.3, 0.14, { us: 0.5 });
  S.prism([0, 1, 2, 3, 4, 5].map((j) => [Math.sin((j / 6) * TAU) * 0.24, Math.cos((j / 6) * TAU) * 0.24]), 0.14, 0.78, { us: 0.5 });
  S.g.set(C.stoneD, L.ROCK, 1).lathe([[0.2, 0.74], [0.42, 0.86], [0.52, 1.0], [0.5, 1.04], [0.38, 0.95], [0.001, 0.9]], 18, { us: 3 });
  S.push(0, 0, 0).cc(0.5, 1.02, { mat: 'stone' }).pop();
  S.spot(id, 0, 0.98, 0);
  S.lamp(0, 1.7, 0, 9, [3.4, 1.35, 0.36], 1, { fl: 0.3 });
});
export function* forge(S) {
  const R = S.r, h = (x, z) => S.h(x, z);
  signpost(S, 2.7, 37.0, Math.PI - 0.2, [['perigo', 0.62, 1.6]]);
  // Oficina do outro lado da ponte
  S.fix('forno', 'forno', -5.6, h(-5.6, 51.0), 51.0, Math.PI, { cave: 1 });
  S.fix('bancada', 'bancada', -2.6, h(-2.6, 51.9), 51.9, Math.PI, { cave: 1 });
  S.set(C.stoneD, L.CONCRETE, 1);
  S.column(-7.2, 51.0, 0.3, 3.1, { broken: 0.72 });
  S.column(-4.15, 52.0, 0.3, 3.1, {});
  S.on(-4.3, 49.0, 0.55, () => {
    S.g.set(C.woodD, L.BARK, 1).push(0, 0.24, 0).tube([[0, -0.3, 0], [0, 0.26, 0]], 0.27, 13, { cap1: true, capMat: [C.wood, L.RINGS, 1] }).pop();
    S.g.set(C.iron, L.RUST, 0.45, 0.9).push(0, 0.55, 0).box(0.3, 0.1, 0.24, { bevel: 0.015 }).pop().push(0, 0.64, 0).box(0.18, 0.1, 0.14, { bevel: 0.02 }).pop().push(-0.03, 0.74, 0).box(0.44, 0.11, 0.17, { bevel: 0.012 }).pop();
    S.g.tube([[0.18, 0.745, 0], [0.3, 0.75, 0], [0.42, 0.765, 0]], (t) => 0.055 * (1 - t) + 0.008, 9, { cap1: true });
    S.push(0, 0.4, 0).cb(0.24, 0.4, 0.2, { mat: 'metal' }).pop();
    S.box('solto', -0.06, 0.8, 0, 0.3, [['lingoteC', 1]], { id: 'barra' });
  });
  // Tenazes e martelos pendurados
  S.on(-8.4, 48.7, HALF - 0.2, () => {
    for (const s of [-1, 1]) beamV(S, s * 0.6, 0, -0.3, 1.6, 0.08, { col: C.woodD, solid: true, thin: true });
    S.beam([-0.7, 1.5, 0], [0.7, 1.5, 0], 0.07, 0.07, { col: C.woodD });
    for (let i = 0; i < 4; i++) {
      const x = -0.42 + i * 0.28, l = R.range(0.5, 0.75);
      S.g.set(C.iron, L.RUST, 0.6, 0.85);
      if (i % 2) S.g.tube([[x - 0.02, 1.52, 0.05], [x + 0.015, 1.5 - l * 0.7, 0.05], [x - 0.03, 1.5 - l, 0.05]], 0.009, 5).tube([[x + 0.03, 1.52, 0.05], [x, 1.5 - l * 0.7, 0.05], [x + 0.045, 1.5 - l, 0.05]], 0.009, 5);
      else {
        S.g.push(x, 1.45, 0.06).box(0.15, 0.06, 0.06, { bevel: 0.008 }).pop();
        S.g.set(C.woodD, L.PLANK, 1).tube([[x, 1.45, 0.06], [x, 1.45 - l * 0.8, 0.06]], 0.014, 6, { cap1: true });
      }
    }
  });
  S.set(C.black, L.ROCK, 0.7);
  S.rubble(-8.3, 50.3, 0.55, 16, { s: 0.17, rock: true });
  S.on(-1.0, 50.6, 0, () => S.barrel(0, 0, 0, { col: C.metalD }));
  S.note('forja', -1.0, h(-1.0, 50.6) + 0.84, 50.6, Math.PI + 0.3, 'bilhete');
  S.box('bau', -0.2, h(-0.2, 52.0), 52.0, Math.PI - 0.2, [['lingote', 2], ['carvao', 5], ['lamina', 1]], { id: 'bau' });
  yield;
  // Câmara do fundo: chamas que ninguém acendeu
  stele(S, 'c_fogo', [1.7, 0.62, 0.14]);
  brazier(S, 4.0, 75.3, 'b0');
  brazier(S, 8.3, 75.4, 'b1');
  for (const [id, x, z] of [['g0', 3.2, 72.0], ['g1', 9.2, 72.4]]) S.on(x, z, 0, () => {
    S.ground(0, 0, 0.75, 0.75, 0, [0.02, 0.017, 0.016], { k: 0.9, n: 8, edge: 1.4 });
    S.set(C.stoneD, L.ROCK, 1);
    S.rubble(0, 0, 0.45, 7, { s: 0.15, rock: true });
    S.spot(id, 0, 0.02, 0);
  });
  S.box('urna', 5.0, h(5.0, 76.3), 76.3, Math.PI, [['obsidiana', 2]], { id: 'u1' });
  S.box('urna', 7.4, h(7.4, 76.3), 76.3, Math.PI, [['enxofre', 3], ['lingote', 1]], { id: 'u2' });
  bench(S, 3.6, 70.3, 0.7, 1.5);
}
// Chamas eternas: gás que sobe pelas rachaduras
export function flames(g, o, dt) {
  const p = g.player.ctrl.pos;
  if (g.caves.cur?.id !== 'c_fogo' || !g.caves.cur.gpu.group.visible) return;
  for (const [i, id] of ['b0', 'b1', 'g0', 'g1'].entries()) {
    const q = o.spots[id], d = Math.hypot(q.x - p.x, q.z - p.z), big = i < 2;
    if (d > 45) continue;
    if (big) g.flames.fire(q.x, q.y - 0.04, q.z, 1.1, 1, d, { seed: i * 0.23, wind: 0 });
    else for (let j = 0; j < 3; j++) g.flames.put(q.x + Math.cos(j * 2.1) * 0.13, q.y, q.z + Math.sin(j * 2.1) * 0.13, 0.3, 0.42 + j * 0.07, { kind: GAS, seed: i * 0.23 + j * 0.31, wind: 0 });
    const T = (o.ft ??= [0, 0, 0, 0]);
    if (big && (T[i] -= dt) <= 0) {
      T[i] = rnd(0.4, 1.4) / g.parts.k;
      g.parts.spawn(q.x, q.y + 0.3, q.z, rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3), FX.ember);
    }
    if (!big && d < 0.4 && Math.abs(p.y - q.y) < 0.6 && !g.dead) g.surv.tick('burn', dt, 0.6, () => g.surv.damage(3, 'fogo'));
  }
}

// ---------------------------------------------------------------- Poço da Sombra: a cisterna de quem ergueu o templo
export function* cistern(S) {
  const R = S.r, WL = -7.95, [px, pz] = [-28, 36], SD = srgb(0x8d5f45);
  // Degraus gastos descendo a fenda; vários já se foram
  const way = [[0.5, 9.4], [0.55, 11.4], [0.1, 15.6], [-0.5, 20.2], [-2.0, 24.2], [-4.4, 27.5], [-8.0, 30.3], [-11.8, 32.1], [-15.2, 33.4], [-18.4, 34.2]];
  let rest = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    let d = rest;
    for (; d < l; d += 0.82) {
      if (R.next() < 0.24) continue;
      const x = ax + ((bx - ax) * d) / l + R.range(-0.08, 0.08), z = az + ((bz - az) * d) / l;
      S.on(x, z, yaw + R.range(-0.06, 0.06), () => {
        S.set(R.next() < 0.3 ? SD : C.sandD, L.ROCK, 1);
        S.bx(0, -0.3, 0, R.range(1.45, 1.85), 0.36, 0.5, { bevel: 0.07, us: 0.5, rz: R.range(-0.02, 0.02) });
      });
    }
    rest = d - l;
  }
  // Areia que o vento empurrou para dentro
  S.drift(1.0, S.h(1.0, 4.2), 4.2, 1.3, 0.42, 2.3, { solid: false });
  S.drift(-0.9, S.h(-0.9, 8.4), 8.4, 0.9, 0.3, 1.6, { solid: false });
  yield;
  // Beirada talhada em volta do poço, com um vão para a escada e outro onde a pedra cedeu
  S.push(px, WL, pz);
  S.set(C.sandL, L.CONCRETE, 1);
  S.ring(0, 0, 6.2, 0.24, TAU - 0.24, (a) => 0.74 + (a > 3.4 && a < 4.1 ? -0.3 : 0), 0.52, { step: 1.15, us: 0.35, gaps: [[2.52, 2.86, -0.2, 2]] });
  S.pop();
  for (const s of [-1, 1]) S.bx(px + 6.25, WL - 0.6, pz + s * 1.62, 0.72, 1.7, 0.6, { bevel: 0.06, us: 0.4 });
  S.set(C.sandD, L.CONCRETE, 1);
  S.stairs(px + 2.86, -9.67, pz, -HALF, 2.5, 7, 0.31, 0.52, { wear: true });
  S.set(C.sandD, L.ROCK, 1);
  S.rubble(px + Math.cos(2.69) * 6.5, pz + Math.sin(2.69) * 6.5, 0.6, 5, { s: 0.3 });
  yield;
  // Pilares que seguram a abóbada, erguidos na própria beirada para deixar livre a volta do poço: capitel e um bloco cravado na rocha
  for (const [x, z, H, bk] of [[-23.62, 31.62, 4.77], [-23.62, 40.38, 4.04], [-32.38, 40.38, 4.93], [-32.38, 31.62, 4.7, 0.42]]) {
    const y = S.h(x, z);
    S.set(C.sandL, L.CONCRETE, 1);
    S.column(x, z, 0.42, H, { y: y - 0.05, broken: bk || 0 });
    if (!bk) S.set(C.sandL, L.CONCRETE, 1).bx(x, y - 0.05 + H + 0.33, z, 1.16, 1.75, 1.16, { bevel: 0.07, us: 0.4 });
  }
  // O tambor que caiu do pilar quebrado
  S.lie(-31.0, 28.7, 1.2, () => {
    S.g.set(C.sandL, L.CONCRETE, 1).push(0, 0.3, 0, 0, 0, HALF).tube([[0, -0.62, 0], [0, 0, 0], [0, 0.6, 0]], (t, a) => 0.38 * (1 - 0.055 * Math.abs(Math.sin(a * 6)) ** 0.6), 24, { us: 3, vs: 0.5, cap0: true, cap1: true, capMat: [C.sandL, L.CONCRETE, 1] }).pop();
    S.push(0, 0.3, 0, 0, 0, HALF).push(0, -0.6, 0).cc(0.38, 1.2, { mat: 'stone' }).pop().pop();
  });
  yield;
  // Pouso de Caetano, na faixa seca
  S.fix('cama', 'cama', -26.6, S.h(-26.6, 44.0), 44.0, HALF, { cave: 1 });
  S.fix('fogueira', 'fogueira', -30.2, S.h(-30.2, 43.5), 43.5, 0.3, { fuel: 0, cave: 1 });
  S.on(-24.9, 43.4, -0.35, () => {
    S.crate(0, 0, 0, 0.52);
    S.lantern(0.14, 0.49, 0.12);
    S.note('sombra', -0.1, 0.5, 0.02, 0.25, 'diario');
  });
  S.box('solto', -28.4, S.h(-28.4, 43.6) + 0.055, 43.6, 0.5, [['chapeu', 1]], { id: 'chapeu' });
  S.box('mochila', -23.9, S.h(-23.9, 42.7), 42.7, -2.4, [['corda', 1], ['iscaB', 2], ['s_pimenta', 2]], { id: 'moc', col: 2 });
  bench(S, px + Math.cos(-1.15) * 7.55, pz + Math.sin(-1.15) * 7.55, HALF + 1.15 + Math.PI);
  // Potes antigos junto à parede e o que ficou no fundo d'água
  S.box('urna', -34.5, S.h(-34.5, 33.4), 33.4, 1.2, [['cobre', 2], ['obsidiana', 1]], { id: 'u1' });
  S.box('urna', px + 0.3, S.h(px + 0.3, pz - 0.4), pz - 0.4, 0.6, [['cristal', 3], ['lingoteC', 1]], { id: 'fundo' });
  yield;
  // Portal da galeria: quem passa por ele anda por baixo do templo
  S.set(C.sandL, L.BRICK, 1);
  S.arch(-37.6, 40.02, -1.161, 1.85, 1.62, 0.62, { t: 0.72, n: 9 });
  S.on(-37.6, 40.02, -1.161 + Math.PI, () => S.sign('sol', 0, 2.79, 0.36, 0.38, { col: [0.95, 0.60, 0.30], glow: 0.9 }));
  yield;
  // Sala sob o templo: o pilar central e o painel do sol
  {
    const [x, z] = [-53.7, 48.7], y = S.h(x, z), H = 3.55;
    S.set(C.sandL, L.CONCRETE, 1);
    S.column(x, z, 0.58, H, { y: y - 0.05 });
    S.set(C.sandD, L.CONCRETE, 1).bx(x, y - 0.05 + H + 0.46, z, 1.6, 1.7, 1.6, { bevel: 0.08, us: 0.4 });
  }
  S.on(-57.5, 50.6, 2.05, () => {
    S.set(C.sandD, L.BRICK, 1);
    S.bx(0, -0.3, 0, 2.3, 2.75, 0.42, { bevel: 0.07, us: 0.3 });
    S.sign('sol', 0, 1.62, 0.222, 1.15, { col: [0.95, 0.60, 0.30], glow: 1.0 });
    S.lamp(0, 1.6, 0.9, 5.5, [0.95, 0.50, 0.20], 0.55, { fl: 0.05 });
    S.set(C.sandL, L.CONCRETE, 1);
    S.bx(0, -0.2, 0.75, 1.9, 0.5, 0.95, { bevel: 0.05, us: 0.4 });
    S.box('bau', 0, 0.3, 0.78, 0, [['lingote', 3], ['cristal', 2], ['tecido', 2]], { id: 'bau' });
  });
  S.box('urna', -51.4, S.h(-51.4, 51.7), 51.7, 2.4, [['s_roseta', 2], ['ferro', 2]], { id: 'u2' });
  S.box('urna', -53.6, S.h(-53.6, 45.0), 45.0, 0.15, [['obsidiana', 2]], { id: 'u3' });
  // Um fio de areia escapa entre as pedras do templo, lá em cima
  S.drift(-50.6, S.h(-50.6, 48.9), 48.9, 0.85, 0.34, 0.75, { solid: false });
  S.spot('areia', -50.6, S.h(-50.6, 48.9) + 0.3, 48.9);
}
const GRAIN = { tile: 'smoke0', type: 1, s0: 0.026, s1: 0.036, g: 9.8, drag: 0, wind: 0, a: 0.6, col: [0.86, 0.62, 0.40] };
export function trickle(g, o, dt) {
  const s = o.spots.areia, p = g.player.ctrl.pos;
  if (!s || g.lite || !g.player.ctrl.inCave || Math.hypot(s.x - p.x, s.z - p.z) > 13) return;
  o.top ??= g.phys.cast(s.x, s.y + 0.4, s.z, 0, 1, 0, 8, undefined, undefined, (c) => g.phys.info.get(c.handle)?.type === 'cave')?.d;
  const h = (o.top || 3) + 0.35;
  g.amb.every('fioareia', 95 * g.parts.k, dt, () => g.parts.spawn(s.x + rnd(-0.02, 0.02), s.y + h, s.z + rnd(-0.02, 0.02), rnd(-0.03, 0.03), rnd(-0.4, 0), rnd(-0.03, 0.03), { ...GRAIN, life: Math.sqrt((2 * h) / 9.8) }));
  g.amb.every('poareia', 1.4 * g.parts.k, dt, () => g.parts.spawn(s.x + rnd(-0.1, 0.1), s.y + 0.05, s.z + rnd(-0.1, 0.1), rnd(-0.12, 0.12), 0.12, rnd(-0.12, 0.12), { ...FX.dust, wind: 0, s0: 0.10, s1: 0.42, a: 0.16, col: [0.80, 0.60, 0.42] }));
}
