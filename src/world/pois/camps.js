// Lugares de gente comum: acampamento da expedição, estação na neve, posto do vulcão, mirante e cabana.
import { C, L, TAU, pol, srgb, vnoise2 } from './parts.js';

const HALF = Math.PI / 2;

// Banco de tora serrada
const bench = (S, x, z, yaw, l) => S.on(x, z, yaw, () => {
  S.g.set(C.wood, L.BARK, 1).push(0, 0.2, 0).tube([[-l / 2, 0, 0], [0, 0.01, 0], [l / 2, 0, 0]], 0.2, 11, { us: 1.4, vs: 0.8, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] }).pop();
  S.push(0, 0.2, 0).cb(l / 2, 0.19, 0.17, { mat: 'wood' }).pop();
});
// Varal com panos
function line(S, a, b, n) {
  const ya = S.h(...a), yb = S.h(...b), h = 1.75, R = S.r;
  S.beam([a[0], ya - 0.3, a[1]], [a[0], ya + h, a[1]], 0.07, 0.07, { col: C.woodG, solid: true, thin: true }).beam([b[0], yb - 0.3, b[1]], [b[0], yb + h, b[1]], 0.07, 0.07, { col: C.woodG, solid: true, thin: true });
  S.wire([a[0], ya + h - 0.05, a[1]], [b[0], yb + h - 0.05, b[1]], 0.12, 0.008, C.khaki);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.7) / (n + 0.4), w = R.range(0.35, 0.7), l = R.range(0.5, 0.95), y = ya + (yb - ya) * t + h - 0.06 - 0.12 * 4 * t * (1 - t), s0 = R.next() * 9;
    S.push(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, 0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0);
    S.g.set(R.pick([C.cream, C.red, C.khaki, C.navy, C.teal]), L.CLOTH, 1).sheet(5, 6, (u, v) => [(u - 0.5) * w, -v * l, Math.sin(u * 7 + s0 + v * 2) * 0.05 * v + 0.012], { two: true, rect: [0, 0, w * 2.4, l * 2.4], tint: (u, v) => 0.8 + 0.3 * vnoise2(u * 4 + s0, v * 5, 3) });
    S.pop();
  }
}
// Placa de madeira com letreiro e estaca
function post(S, x, z, yaw, list) {
  S.on(x, z, yaw, () => {
    S.beam([0, -0.4, 0], [0, 1.95, 0], 0.1, 0.1, { col: C.woodG, solid: true, thin: true, far: true });
    list.forEach(([name, w, y, ry = 0, o = {}]) => {
      S.push(0, y, 0.07, 0, ry, o.rz || 0);
      S.g.set(o.bg || C.woodG, L.PLANK, 1).box(w + 0.12, o.h || 0.34, 0.035, { bevel: 0.008, us: 0.9 });
      if (name) S.sign(name, 0, 0, 0.024, w, { col: o.col });
      S.pop();
    });
  });
}
// Fogareiro, panela e caneca
function stove(S, x, y, z) {
  S.g.push(x, y, z).set(C.teal, L.PAINT, 0.8, 0.3).lathe([[0.001, 0], [0.09, 0], [0.095, 0.03], [0.09, 0.10], [0.03, 0.13], [0.03, 0.16], [0.10, 0.18], [0.10, 0.19]], 14);
  S.g.set(C.metal, L.RUST, 0.5, 0.8).lathe([[0.001, 0.2], [0.11, 0.2], [0.125, 0.22], [0.125, 0.33], [0.118, 0.33], [0.115, 0.23], [0.001, 0.225]], 16).tube([[0.12, 0.31, 0], [0.24, 0.33, 0], [0.32, 0.33, 0]], 0.012, 6).pop();
}

export { post as signpost, bench };

export function* camp(S) {
  const R = S.r;
  S.push(0, 0, 0, 0, 0.25, 0);
  S.ground(0, 0, 9.5, 8.5, 0, srgb(0x5b4632), { k: 0.8, n: 18, edge: 1.3 });
  S.zone(0, 0, 6.5);
  S.fix('fogueira', 'fogueira', 0, S.h(0, 0), 0, 0.3, { fuel: 0 });
  bench(S, 0, 2.3, 0.06, 1.9);
  bench(S, -2.25, -0.3, HALF + 0.2, 1.7);
  bench(S, 1.9, -1.35, -0.75, 1.5);
  // Barraca de comando
  S.tent(0.4, -8.2, 0, { w: 4.4, l: 5.2, h: 2.55, col: C.khaki, in: () => {
    S.table(-0.95, 0, -0.9, 1.0, 1.9, 0.76);
    S.papers(-0.95, 0.785, -0.5, 6, 0.7);
    S.note('irene1', -0.95, 0.79, -1.35, HALF, 'diario');
    S.lantern(-1.2, 0.785, -0.05);
    S.books(-1.25, 0.785, -1.65, 3);
    S.chair(-0.15, 0, -0.9, -HALF + 0.3, { col: C.woodG });
    S.box('bau', 1.0, 0, -1.7, -0.25, [['tecido', 3], ['corda', 1], ['bandagem', 2]], { id: 'bau' });
    S.crate(1.1, 0, -0.55, 0.55, { yaw: 0.2 });
    S.crate(1.0, 0.5, -0.6, 0.42, { yaw: -0.3 });
    S.drift(0.9, 0, 0.8, 0.5, 0.05, 0.5, { col: C.woodD, solid: false });
  } });
  yield;
  // Quadro com a carta da ilha
  S.on(3.6, -5.6, -0.55, () => {
    for (const s of [-1, 1]) S.beam([s * 0.62, -0.3, 0], [s * 0.62, 1.75, 0], 0.07, 0.07, { col: C.woodG, solid: true, thin: true });
    S.g.set(C.wood, L.PLANK, 1).push(0, 1.25, 0.01).box(1.32, 0.96, 0.04, { bevel: 0.01, us: 0.9 }).pop();
    S.sign('mapa', 0, 1.25, 0.034, 1.12);
    S.push(0, 1.25, 0).cb(0.68, 0.5, 0.05, { mat: 'wood', thin: true }).pop();
    S.note('rota', 0, 1.18, 0.07, 0, 'folha', { rx: HALF });
  });
  S.tent(-6.6, -3.4, 1.0, { w: 2.5, l: 3.2, col: C.olive, in: () => {
    S.cot(-0.55, 0.02, -0.3, 0, C.olive);
    S.box('mochila', 0.62, 0, -0.75, 0.6, [['cantil', 1], ['barra', 1], ['agua', 1]], { id: 'moc', col: 2 });
    S.note('foto', -0.5, 0.45, -0.1, 0.4, 'foto');
  } });
  S.tent(7.2, -1.6, -1.25, { w: 2.5, l: 3.2, col: C.olive, ruin: 0.8 });
  S.tent(-6.2, 3.8, 2.2, { w: 2.3, l: 3.0, h: 1.75, col: C.teal, ruin: 0.3, in: () => {
    S.box('solto', 0.3, 0.02, -0.3, 0.6, [['tecido', 1]], { id: 't1' });
  } });
  yield;
  // Cozinha sob o toldo
  S.on(5.4, 5.0, 0.35, () => {
    const h = 2.15;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.beam([sx * 1.7, -0.3, sz * 1.35], [sx * 1.7, h + (sz < 0 ? 0.3 : 0), sz * 1.35], 0.075, 0.075, { col: C.wood, solid: true, thin: true, far: true });
    S.set(C.cream, L.CANVAS, 1);
    const f = (u, v) => [(u - 0.5) * 3.9, h + 0.34 - v * 0.32 - 0.16 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.04 * Math.sin(u * 9 + v * 5), (v - 0.5) * 3.1];
    S.g.sheet(9, 7, f, { two: true, rect: [0, 0, 2.2, 1.8], tint: (u, v) => 0.75 + 0.35 * vnoise2(u * 5, v * 5, 4) });
    S.f.sheet(1, 1, f, { two: true });
    S.roof(0, 0, 0, 1.9, 1.5, 2.6, 0, 0.12, 1.95);
    S.table(0, 0, -0.75, 2.4, 0.8, 0.8);
    stove(S, -0.7, 0.82, -0.75);
    S.jar(0.1, 0.82, -0.85, C.brass).jar(0.24, 0.82, -0.7, C.green).jar(0.4, 0.82, -0.88, C.cream);
    S.g.set(C.metal, L.RUST, 0.4, 0.8).push(0.85, 0.82, -0.7).lathe([[0.001, 0.005], [0.10, 0.005], [0.15, 0.03], [0.146, 0.034], [0.09, 0.012], [0.001, 0.012]], 16).pop();
    S.barrel(1.25, 0, 0.8, { wood: true });
    S.barrel(0.62, 0, 1.0, { wood: true, h: 0.7, r: 0.25 });
    S.box('caixote', -1.1, 0, 0.75, 0.3, [['racao', 2], ['s_milho', 3], ['s_feijao', 3]], { id: 'cozinha' });
    S.sacks(-0.1, 0, 1.0, 0.05, 2, 2);
  });
  line(S, [-1.8, 6.4], [2.4, 7.4], 4);
  yield;
  // Volumes de equipamento
  S.on(-3.4, 5.6, 0.5, () => {
    S.crate(0, 0, 0, 0.8, { yaw: 0 }).crate(0.95, 0, 0.05, 0.72, { yaw: 0.1 }).crate(0.4, 0.72, 0, 0.66, { yaw: -0.2 });
    S.sign('fragil', 0, 0.38, 0.415, 0.5);
    S.sign('exp', 0.95, 0.34, 0.44, 0.5, { ry: 0.1 });
    S.box('caixote', -1.05, 0, 0.1, -0.15, [['corda', 2], ['fio', 1], ['lamina', 1]], { id: 'equip' });
  });
  yield;
  post(S, -9.6, 1.4, -HALF - 0.1, [['exp', 0.95, 1.62], ['farol', 0.95, 1.15, 0.12, { h: 0.26 }], ['seta', 0.34, 0.8, 0, { h: 0.24 }]]);
  S.drums(8.6, 3.4, 3, { fallen: [2], cols: [C.rust, C.olive] });
  S.box('solto', 7.3, S.h(7.3, 2.3) + 0.01, 2.3, 0.7, [['gasolina', 1]], { id: 'galao' });
  S.on(-0.9, 0.95, 0.4, () => S.g.set(C.black, L.RUST, 0.8, 0.6).push(0, 0.12, 0, 0.5, 0, 0.8).lathe([[0.001, 0], [0.11, 0.01], [0.13, 0.06], [0.11, 0.14], [0.105, 0.14], [0.12, 0.06], [0.001, 0.02]], 14).pop());
  for (let i = 0; i < 7; i++) {
    const a = R.range(0, TAU), d = R.range(4, 9);
    S.lie(Math.cos(a) * d, Math.sin(a) * d, R.range(0, 6), () => S.papers(0, 0.012, 0, 1, 0.1));
  }
  S.box('solto', 2.9, S.h(2.9, 1.7) + 0.01, 1.7, 0.4, [['lamina', 1]], { id: 'l1' });
  S.box('solto', -3.0, S.h(-3, -3.2) + 0.01, -3.2, 1.4, [['corda', 1]], { id: 'c1' });
  S.pop();
}

// Cabine de painéis sobre estacas, com rádio, beliche e aquecedor
export function* station(S) {
  const W = 7.2, D = 5, H = 2.55, F = 0.55;
  S.zone(0, 0, 5);
  S.push(0, 0, -1.5, 0, 0.12, 0);
  const P = [C.orange, C.orange, C.whiteD];
  for (const x of [-3.2, 0, 3.2]) for (const z of [-2.2, 2.2]) S.bx(x, S.h(x, z) - 0.4, z, 0.3, F + 0.4 - S.h(x, z) - 0.05, 0.3, { bevel: 0.02 });
  S.planks(0, F - 0.03, 0, W, D, { along: 'x', bw: 0.24, th: 0.06, col: C.woodG, far: true });
  S.g.set(C.metalD, L.RUST, 0.8, 0.5).push(0, F - 0.13, 0).box(W + 0.1, 0.14, D + 0.1, { bevel: 0.02 }).pop();
  const wall = (x0, z0, x1, z1, gaps, inn) => {
    S.boards(x0, z0, x1, z1, F, H, { layer: L.PAINT, col: P[0], bw: 1.2, th: 0.09, us: 0.6, rough: 0.8, gaps, mat: 'metal' });
    // Forro interno de madeira clara
    const dx = z1 - z0, dz = -(x1 - x0), l = Math.hypot(dx, dz), k = 0.065 * inn;
    S.noSolid(() => S.boards(x0 + (dx / l) * k, z0 + (dz / l) * k, x1 + (dx / l) * k, z1 + (dz / l) * k, F, H, { bw: 0.17, th: 0.02, col: C.cream, gaps, far: false }));
  };
  const hw = W / 2, hd = D / 2;
  yield;
  wall(-hw, hd, hw, hd, [[1.0, 1.98, 0, 2.05], [3.5, 4.7, 1.0, 1.9]], 1);
  yield;
  wall(hw, -hd, -hw, -hd, [[2.2, 3.4, 1.0, 1.9]], 1);
  yield;
  wall(-hw, -hd, -hw, hd, [[1.9, 3.1, 1.0, 1.9]], 1);
  yield;
  wall(hw, hd, hw, -hd, [], 1);
  for (const [x, z, a] of [[0.5, hd, 0], [hw - 2.8, -hd, 0]]) S.pane(x, F + 1.45, z, a, 1.16, 0.86, { col: C.whiteD, op: 0.3 });
  S.pane(-hw, F + 1.45, 0, HALF, 1.16, 0.86, { col: C.whiteD, broken: true });
  S.drift(-hw + 0.7, F + 0.03, 0, 0.7, 0.32, 0.9, { solid: false });
  yield;
  S.push(0, F + H, 0, 0, HALF, 0);
  S.gable(0, 0, 0, D, W, 0.62, { kind: 'zinco', col: C.orange, layer: L.PAINT, over: 0.3, rafters: false });
  for (const s of [-1, 1]) S.boards(-hd, (s * (W - 0.09)) / 2, hd, (s * (W - 0.09)) / 2, 0, (t) => 0.02 + 0.62 * (1 - Math.abs(t * 2 - 1)), { layer: L.PAINT, col: P[0], bw: 0.5, th: 0.08, us: 0.6, mat: 'metal' });
  S.pop();
  S.roof(0, F, 0, hw - 0.04, hd - 0.04, 2.7, 0, 0.75, 2.5);
  S.door(-hw + 1.0, F, hd, 0, 0.96, 2.03, 1.85, { metal: true, col: C.red });
  S.sign('est', 0.5, F + 2.22, hd + 0.05, 1.35);
  S.stairs(-hw + 1.5, S.h(-hw + 1.5, hd + 1.2), hd + 1.05, 0, 1.3, 3, (F - S.h(-hw + 1.5, hd + 1.2)) / 3, 0.32, { mat: 'wood', th: 0.1 });
  // Por dentro
  S.push(0, F + 0.03, 0);
  S.fix('cama', 'cama', 2.5, 0, -1.55, HALF);
  S.fix('forno', 'forno', 2.75, 0, 1.45, -HALF - 0.4, { fuel: 0 });
  yield;
  S.table(-1.2, 0, -1.95, 2.5, 0.8, 0.76, { col: C.woodG });
  // Rádio de campanha, aberto na lateral
  S.push(-1.6, 0.78, -2.05, 0, 0.12, 0);
  S.g.set(C.olive, L.PAINT, 0.8, 0.3).push(0, 0.2, 0).box(0.72, 0.4, 0.34, { bevel: 0.02, us: 0.6 }).pop();
  S.g.set(C.black, L.PLASTIC, 0.7).push(0, 0.2, 0.172).box(0.64, 0.32, 0.01, { bevel: 0 }).pop();
  for (let i = 0; i < 6; i++) S.g.set(C.cream, L.PLASTIC, 0.5).push(-0.25 + (i % 3) * 0.1, 0.12 + (i > 2 ? 0.1 : 0), 0.18, HALF, 0, 0).cyl(0.022, 0.018, 0.025, 10).pop();
  S.g.set(C.cream, L.PAPER, 1).push(0.17, 0.27, 0.179).box(0.2, 0.11, 0.004, { bevel: 0 }).pop();
  S.em.set(srgb(0xff6a4a), 0, 1, 0, 3).push(0.17, 0.12, 0.18).ball(0.011, 0.011, 0.011, 6, 4).pop();
  S.g.set(C.black, L.PLASTIC, 0.6).push(0.55, 0.05, 0.12, 0, 0.5, 0).box(0.07, 0.05, 0.19, { bevel: 0.015 }).pop();
  S.wire([0.36, 0.1, 0.1], [0.55, 0.06, 0.05], 0.05, 0.006);
  S.pop();
  S.box('solto', -0.78, 0.785, -1.75, 0.5, [['circuito', 1]], { id: 'circuito', fact: 'circuito' });
  S.g.set(C.cream, L.CLOTH, 1).push(-0.14, 0.783, -1.66, 0, 0.35, 0).box(0.30, 0.006, 0.20).pop();
  S.box('solto', -0.18, 0.790, -1.68, 0.9, [['vela', 2]], { id: 'velas' });
  S.note('noemi', -1.0, 0.79, -1.72, 0.2, 'gravador');
  S.papers(-0.35, 0.785, -1.95, 5, 0.5);
  S.chair(-1.2, 0, -1.2, Math.PI + 0.3, { col: C.woodG });
  S.lantern(-2.25, 0.785, -1.75);
  S.box('armario', 1.75, 0, 2.17, Math.PI, [['cachecol', 1], ['remedio', 1], ['tecido', 2]], { id: 'armario' });
  S.shelf(3.3, 0, 0.2, -HALF, 1.3, 1.9, { col: C.woodG });
  S.box('caixote', -3.0, 0, 1.0, HALF, [['racao', 2], ['barra', 2], ['carvao', 4]], { id: 'mantimento' });
  S.box('solto', 0.42, 0.01, -2.0, 0.35, [['batCarro', 1]], { id: 'batjipe' });
  S.g.set(C.white, L.PAPER, 1).push(-2.6, 1.6, -2.38).box(0.9, 0.62, 0.01, { bevel: 0 }).pop();
  S.sign('quadro', -2.6, 1.6, -2.37, 0.82, { h: 0.52 });
  S.note('tempo', -2.35, 1.5, -2.33, 0, 'folha', { rx: HALF });
  S.pop();
  S.pop();
  yield;
  // Abrigo de instrumentos
  S.on(6.8, 2.6, -0.3, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.beam([sx * 0.27, -0.4, sz * 0.22], [sx * 0.24, 1.05, sz * 0.2], 0.05, 0.05, { col: C.whiteD });
    S.planks(0, 1.05, 0, 0.66, 0.56, { along: 'x', bw: 0.14, col: C.white, solid: false });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      S.g.set(C.white, L.PLANK, 0.8).push(0, 1.13 + i * 0.075, s * 0.25, s * 0.6, 0, 0).box(0.6, 0.075, 0.014, { bevel: 0.002 }).pop();
      S.g.push(s * 0.3, 1.13 + i * 0.075, 0, 0, 0, -s * 0.6).box(0.014, 0.075, 0.5, { bevel: 0.002 }).pop();
    }
    S.planks(0, 1.68, 0, 0.8, 0.7, { along: 'x', bw: 0.2, col: C.white, solid: false, rx: 0.08 });
    S.push(0, 0.9, 0).cb(0.34, 0.95, 0.3, { mat: 'wood' }).pop();
    S.f.set(C.white, L.PAINT, 1).push(0, 1.3, 0).box(0.66, 0.7, 0.56, { bevel: 0 }).pop();
  });
  yield;
  // Mastro com cata-vento
  S.mast(5.6, -6.4, 9.5, { w: 0.42, ga: 0.9 });
  S.push(5.6, S.h(5.6, -6.4) + 9.3, -6.4);
  S.dyn('copo', () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, [x, z] = pol(0.42, a);
      S.rod([0, 0, 0], [x, 0, z], 0.012, { col: C.metalD });
      S.g.set(C.white, L.PLASTIC, 0.5).push(x, 0, z, 0, -a, 0).push(0, 0, 0, HALF, 0, 0).lathe([[0.001, -0.10], [0.06, -0.08], [0.095, 0], [0.09, 0], [0.055, -0.07], [0.001, -0.088]], 12).pop().pop();
    }
    S.rod([0, -0.3, 0], [0, 0.06, 0], 0.02, { col: C.metalD });
  });
  S.pop();
  // Trator de neve enguiçado
  S.lay(-7.6, 1.8, 0.75, 4.4, () => {
    const O = C.orange;
    S.g.set(O, L.PAINT, 0.75, 0.3);
    S.push(0, 0.95, 0.2).set(O, L.PAINT, 0.75, 0.3);
    S.g.box(1.75, 0.7, 3.5, { bevel: 0.12, us: 0.5 });
    S.f.box(1.75, 0.7, 3.5, { bevel: 0 });
    S.cb(0.88, 0.7, 1.75, { mat: 'metal' });
    S.pop();
    S.push(0, 1.75, -0.35).set(O, L.PAINT, 0.75, 0.3);
    S.g.box(1.6, 0.95, 1.7, { bevel: 0.1, us: 0.5 });
    S.f.box(1.6, 0.95, 1.7, { bevel: 0 });
    S.cb(0.8, 0.5, 0.85, { mat: 'metal' });
    S.gl.set(C.ice, 0, 1, 0, 0.75).push(0, 0.08, 0.86).box(1.35, 0.55, 0.02, { bevel: 0 }).pop();
    for (const s of [-1, 1]) S.gl.push(s * 0.805, 0.08, 0.05).box(0.02, 0.55, 1.2, { bevel: 0 }).pop();
    S.pop();
    for (const s of [-1, 1]) {
      const t = [];
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * TAU, c = Math.cos(a), q = Math.sin(a);
        t.push([s * 1.02, 0.36 + q * 0.34 * (Math.abs(c) < 0.8 ? 1 : 0.9), Math.sign(c) * Math.abs(c) ** 0.45 * 1.9]);
      }
      S.g.set(C.rubber, L.ROPE, 0.9).tube(t, 0.055, 6, { flat: 4.2 });
      for (let i = 0; i < 5; i++) S.g.set(C.metalD, L.RUST, 0.7, 0.6).push(s * 1.02, 0.34, -1.45 + i * 0.72, 0, 0, HALF).cyl(0.27, 0.27, 0.12, 14).pop();
      S.push(s * 1.02, 0.36, 0).cb(0.2, 0.36, 1.9, { mat: 'metal' }).pop();
      S.em.set(C.cream, 0, 1, 0, 0.15).push(s * 0.6, 1.05, 1.96, HALF, 0, 0).cyl(0.11, 0.11, 0.03, 14).pop();
    }
    S.g.set(C.metalD, L.RUST, 0.8, 0.6).push(0, 0.55, 2.35, -0.25, 0, 0).box(2.5, 0.75, 0.06, { bevel: 0.015, us: 0.5 }).pop();
    S.push(0, 0.55, 2.35).cb(1.25, 0.4, 0.1, { mat: 'metal' }).pop();
    S.sign('exp', 0.884, 1.02, 0.6, 0.9, { ry: HALF });
  }, 0.02);
  S.drums(3.6, 5.0, 4, { cols: [C.red, C.rust], fallen: [3] });
  yield;
  S.crate(-3.4, S.h(-3.4, 3.4), 3.4, 0.7);
  // Trenó
  S.lay(-1.2, 7.2, 0.9, 2, () => {
    for (const s of [-1, 1]) S.g.set(C.wood, L.PLANK, 0.8).tube([[s * 0.3, 0.02, -1], [s * 0.3, 0.02, 0.7], [s * 0.3, 0.14, 1.05], [s * 0.3, 0.34, 1.1]], 0.028, 6);
    S.planks(0, 0.2, 0, 0.62, 1.7, { bw: 0.12, col: C.wood });
    S.box('solto', 0, 0.24, 0.1, 0.2, [['corda', 1]], { id: 'corda' });
    S.box('solto', 0.05, 0.24, -0.5, 1.2, [['picareta', 1]], { id: 'pic' });
  }, 0.02);
}

// Posto de vulcanologia coberto de cinza
export function* post3(S) {
  const W = 6, D = 2.7, H = 2.3, F = 0.18, hw = W / 2, hd = D / 2;
  S.ground(0, 0, 11, 10, 0, srgb(0x3a3532), { k: 0.8, n: 16 });
  S.zone(0, 0, 9);
  S.push(-1.5, 0, -3.2, 0, -0.18, 0);
  S.bx(0, F - 0.6, 0, W + 0.5, 0.6, D + 0.5, { bevel: 0.03, us: 0.5, far: true });
  S.set(C.conc, L.CONCRETE, 1);
  const Z = (x0, z0, x1, z1, gaps) => {
    S.boards(x0, z0, x1, z1, F, H, { layer: L.RUST, col: srgb(0x8f8a80), bw: 0.36, th: 0.06, us: 0.7, rough: 0.8, metal: 0.4, gaps, mat: 'metal', rails: [0.1, 1.15, 2.2], railCol: C.metalD });
  };
  Z(-hw, hd, hw, hd, [[3.9, 4.85, 0, 2.0], [0.8, 2.6, 1.0, 1.8]]);
  yield;
  Z(hw, -hd, -hw, -hd, [[2.3, 3.5, 1.1, 1.8]]);
  Z(-hw, -hd, -hw, hd, []);
  Z(hw, hd, hw, -hd, []);
  S.pane(-1.3, F + 1.4, hd, 0, 1.76, 0.76, { col: C.metalD, broken: true });
  S.pane(0.1, F + 1.45, -hd, 0, 1.16, 0.66, { col: C.metalD, op: 0.6 });
  S.push(0, F + H, 0, 0, 0, 0.07);
  S.gable(-hw, 0.1, 0, W * 2, D, 0.001, { only: 1, kind: 'zinco', col: srgb(0x7d7a74), over: 0.4, rafters: false });
  S.pop();
  S.roof(0, F, 0, hw, hd, 2.5, 0, 0.7, 2.28);
  yield;
  S.door(hw - 2.1, F, hd, 0, 0.94, 1.98, 2.3, { metal: true, col: C.metalD });
  S.push(0, F, 0);
  S.table(-1.2, 0, -0.85, 2.6, 0.75, 0.78, { col: C.metalD });
  // Sismógrafo de tambor
  S.push(-1.7, 0.8, -0.85);
  S.g.set(C.metalD, L.PAINT, 0.7, 0.4).push(0, 0.04, 0).box(0.7, 0.08, 0.34, { bevel: 0.01 }).pop();
  S.g.set(C.paper, L.PAPER, 1).push(-0.22, 0.2, 0, 0, 0, -HALF).cyl(0.11, 0.11, 0.42, 18).pop();
  for (let i = 0; i < 9; i++) S.g.set(C.black, L.SMOOTH, 1).push(-0.19 + i * 0.043, 0.2, 0, 0, 0, HALF).lathe([[0.1115, 0], [0.1115, 0.004]], 18).pop();
  S.rod([0.26, 0.08, 0], [0.26, 0.3, 0], 0.012).rod([0.26, 0.3, 0], [0.02, 0.31, 0.06], 0.006);
  S.pop();
  S.papers(-0.5, 0.805, -0.85, 5, 0.6);
  S.note('posto', -0.45, 0.81, -0.75, 0.3, 'gravador');
  S.jar(0.0, 0.805, -1.0, C.yellow).jar(-0.12, 0.805, -1.02, C.yellow).jar(-0.02, 0.805, -0.85, C.rust);
  S.chair(-1.1, 0, -0.1, Math.PI - 0.4, { col: C.metalD });
  S.box('armario', 1.6, 0, -1.05, 0, [['remedio', 1], ['sinalizador', 1], ['bandagem', 2]], { id: 'armario' });
  S.box('caixote', -2.45, 0, 0.75, HALF, [['enxofre', 4], ['obsidiana', 3]], { id: 'amostras' });
  S.pop();
  S.pop();
  yield;
  // Mastro tombado pelo deslizamento: a antena ficou ao alcance da mão
  S.on(4.6, 1.6, 0.4, () => {
    S.bx(0, -0.4, 0, 1.0, 0.55, 1.0, { bevel: 0.04, us: 0.5 });
    S.push(0, 0.3, 0, 0, 0, 1.22);
    S.mast(0, 0, 7.2, { y: 0, guys: false, w: 0.4 });
    S.pop();
    const tx = -Math.sin(1.22) * 7.2, ty = 0.3 + Math.cos(1.22) * 7.2;
    S.rod([tx * 0.9, -0.2, 0.2], [tx * 0.9, ty * 0.88, 0], 0.05, { col: C.wood, layer: L.BARK, metal: 0, solid: true, thin: true });
    S.wire([tx * 0.5, ty * 0.5, 0], [tx * 0.4, S.h(tx * 0.4, 2.4), 2.4], 0.2, 0.009);
    S.wire([tx * 0.8, ty * 0.8, 0], [tx * 0.75, S.h(tx * 0.75, -2.2), -2.2], 0.25, 0.009);
    S.spot('antena', tx * 0.96, S.h(tx * 0.96, 0.9), 0.9, Math.PI);
  });
  S.push(4.6, 0, 1.6, 0, 0.4, 0);
  S.box('solto', -6.35, S.h(-6.35, 0.35) + 0.02, 0.35, HALF, [['antena', 1]], { id: 'antena', fact: 'antena', lock: 'martelo', lockText: 'Presa por parafusos enferrujados. Um martelo de pedra deve soltar.' });
  S.pop();
  // Medidor de gás sobre tripé
  S.on(-6.4, 3.6, 0.5, () => {
    for (let i = 0; i < 3; i++) {
      const [x, z] = pol(0.5, (i / 3) * TAU);
      S.rod([x, -0.1, z], [0, 1.15, 0], 0.018);
    }
    S.g.set(C.yellow, L.PAINT, 0.7, 0.2).push(0, 1.32, 0).box(0.36, 0.34, 0.26, { bevel: 0.03, us: 0.6 }).pop();
    S.g.set(C.black, L.PLASTIC, 0.5).push(0, 1.35, 0.135).box(0.2, 0.12, 0.01, { bevel: 0 }).pop();
    S.em.set(srgb(0xff5038), 0, 1, 0, 5).push(0.12, 1.24, 0.135).ball(0.014, 0.014, 0.014, 6, 4).pop();
    S.cc(0.3, 1.4, { mat: 'metal', thin: true });
  });
  post(S, 2.6, 6.4, 0.35, [['perigo', 0.62, 1.5, 0, { h: 0.7 }], [null, 0.7, 0.98, 0.05, { h: 0.24 }]]);
  S.drums(-6.6, -3.2, 5, { cols: [C.metalD, C.rust, C.yellow], fallen: [4] });
  S.on(1.2, 1.2, 0.3, () => {
    S.crate(0, 0, 0, 0.75).crate(0.86, 0, 0.1, 0.62);
    S.sign('fragil', 0, 0.36, 0.42, 0.44, { ry: 0 });
    S.box('solto', 0.02, 0.76, 0.02, 0.4, [['correia', 1]], { id: 'correia' });
  });
  for (const [i, x, z, a] of [[1, -4.5, -1.5, 0.4], [2, -4.9, -0.7, 1.3]]) S.box('solto', x, S.h(x, z) + 0.01, z, a, [['pneu', 1]], { id: 'pneu' + i });
  S.box('caixote', -3.2, S.h(-3.2, 1.0), 1.0, 0.2, [['corda', 1], ['sucata', 3], ['fio', 1]], { id: 'fora' });
  S.box('solto', 0.4, S.h(0.4, 3.2) + 0.01, 3.2, 0.5, [['sucata', 2]], { id: 's1' });
  yield;
  S.rubble(5.4, -4.6, 3.2, 16, { rock: true, s: 0.6 });
}

// Torre de vigia: seis lances de escada em volta das pernas levam acima da copa das árvores
export function* lookout(S) {
  const nf = 6, up = 3.28, H = nf * up, w = 2.5, a = 3.12, tora = { col: C.wood, layer: L.BARK, rough: 1, metal: 0, seg: 10, vs: 1.2, capMat: [C.wood, L.RINGS, 1], solid: true, far: true, mat: 'wood' };
  S.zone(0, 0, 4.4);
  S.ground(0, 0, 6.5, 6.5, 0, srgb(0x5b4632), { k: 0.75, n: 12 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // Troncos roliços, mais finos no alto
    S.rod([sx * w, S.h(sx * w, sz * w) - 0.5, sz * w], [sx * w, H + 2.5, sz * w], 0.12, { ...tora, taper: 0.85 });
    S.g.set(C.stoneD, L.ROCK, 1).push(sx * w, S.h(sx * w, sz * w), sz * w).rock(0.5, 0.3, 0.5, sx + sz * 2 + 5, 9).pop();
  }
  for (let k = 0; k < nf; k++) {
    const y0 = k * up, y1 = y0 + up;
    for (let q = 0; q < 4; q++) {
      S.push(0, 0, 0, 0, q * HALF, 0);
      S.beam([w, y1 - 0.1, -w], [w, y1 - 0.1, w], 0.1, 0.18, { col: C.woodG, far: true });
      if (q % 2 === k % 2) S.beam([w, y0 + 0.15, -w], [w, y1 - 0.2, w], 0.05, 0.13, { col: C.woodG, far: true });
      else S.beam([w, y1 - 0.2, -w], [w, y0 + 0.15, w], 0.05, 0.13, { col: C.woodG });
      S.pop();
    }
    // Lance k: sobe por um dos lados e termina num patamar de canto
    S.push(0, 0, 0, 0, k * HALF, 0);
    const base = k ? y0 : S.h(a, 2.45), n = 15;
    S.stairs(a, base, 2.45, 0, 0.96, n, (y1 - base) / n, 4.9 / n, { mat: 'wood', th: 0.0, wear: true, far: k < 1 });
    for (const s of [-1, 1]) S.beam([a + s * 0.44, base - 0.12, 2.5], [a + s * 0.44, y1 - 0.12, -2.45], 0.06, 0.2, { col: C.woodG, far: s > 0 });
    S.planks(a, y1 - 0.035, -a, 1.35, 1.35, { col: C.woodG, th: 0.07, far: true });
    const ox = a + 0.6, gy = S.h(ox, -ox);
    if (k < 4) S.rod([ox, gy - 0.4, -ox], [ox, (k + 4 < nf ? k + 5 : k + 1) * up + 0.95, -ox], 0.07, { ...tora, seg: 8 });
    S.beam([ox - 0.1, base + 0.95, 2.45], [ox - 0.1, y1 + 0.95, -2.45], 0.05, 0.08, { col: C.woodG });
    S.push(ox - 0.1, (base + y1) / 2 + 0.5, 0, Math.atan2(y1 - base, 4.9), 0, 0).cb(0.04, 0.52, 2.9, { mat: 'wood', thin: true }).pop();
    S.beam([ox - 0.1, y1 + 0.95, -2.45], [ox - 0.1, y1 + 0.95, -ox], 0.05, 0.08, { col: C.woodG }).beam([ox, y1 + 0.95, -ox + 0.1], [2.45, y1 + 0.95, -ox + 0.1], 0.05, 0.08, { col: C.woodG });
    S.push(ox - 0.05, y1 + 0.5, -a).cb(0.04, 0.5, 0.68, { mat: 'wood', thin: true }).pop().push(a, y1 + 0.5, -ox + 0.05).cb(0.68, 0.5, 0.04, { mat: 'wood', thin: true }).pop();
    S.pop();
    yield;
  }
  // Plataforma com guarda-corpo; a entrada fica no canto do último patamar
  S.planks(0, H - 0.035, 0, w * 2 + 0.3, w * 2 + 0.3, { along: 'x', col: C.woodG, th: 0.07, far: true });
  const rail = (p, q) => {
    for (const y of [0.5, 0.98]) S.beam([p[0], H + y, p[1]], [q[0], H + y, q[1]], 0.05, 0.08, { col: C.woodG, far: y > 0.9 });
    S.push((p[0] + q[0]) / 2, H + 0.55, (p[1] + q[1]) / 2, 0, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), 0).cb(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, 0.55, 0.05, { mat: 'wood', thin: true }).pop();
  };
  S.push(0, 0, 0, 0, (nf - 1) * HALF, 0);
  // Passarela do último patamar até a abertura: sem ela seria preciso contornar a quina no vazio
  const bx = 1.9, oz = a + 0.6;
  S.planks(bx, H - 0.035, -a, 1.12, 1.35, { col: C.woodG, th: 0.07, far: true });
  S.beam([1.42, H - 0.12, -oz], [1.42, H - 0.12, -w], 0.08, 0.14, { col: C.woodG }).beam([1.5, H - 0.16, -oz + 0.1], [1.5, H - 1.3, -w], 0.09, 0.09, { col: C.woodG });
  S.beam([2.5, H + 0.95, -oz + 0.1], [1.38, H + 0.95, -oz + 0.1], 0.05, 0.08, { col: C.woodG }).beam([1.38, H + 0.95, -oz + 0.1], [1.38, H + 0.95, -w], 0.05, 0.08, { col: C.woodG });
  S.beam([1.38, H - 0.1, -oz + 0.1], [1.38, H + 1, -oz + 0.1], 0.08, 0.08, { col: C.woodG });
  S.push(bx, H + 0.5, -oz + 0.05).cb(0.56, 0.5, 0.04, { mat: 'wood', thin: true }).pop().push(1.38, H + 0.5, -a).cb(0.04, 0.5, 0.62, { mat: 'wood', thin: true }).pop();
  rail([-w, w], [w, w]);
  rail([w, w], [w, -w + 0.2]);
  rail([-w, -w], [-w, w]);
  rail([w - 1.05, -w], [-w, -w]);
  S.pop();
  yield;
  S.gable(0, H + 2.4, 0, w * 2, w * 2, 1.35, { kind: 'palha', over: 0.5 });
  S.roof(0, H, 0, w, w, 2.6, 0, 0.15, 2.2);
  // Luneta sobre tripé
  S.push(0.6, H + 0.04, 0.9);
  for (let i = 0; i < 3; i++) {
    const [x, z] = pol(0.36, (i / 3) * TAU + 0.4);
    S.rod([x, 0, z], [0, 1.12, 0], 0.017, { col: C.wood, layer: L.PLANK, metal: 0 });
  }
  S.push(0, 1.2, 0, -0.04, 0.35, 0);
  S.g.set(C.brass, L.RUST, 0.45, 0.85).push(0, 0, -0.34, HALF, 0, 0).lathe([[0.001, 0], [0.03, 0], [0.032, 0.06], [0.027, 0.07], [0.027, 0.26], [0.036, 0.27], [0.036, 0.5], [0.05, 0.52], [0.052, 0.74], [0.046, 0.74], [0.001, 0.72]], 16).pop();
  S.pop();
  S.cc(0.2, 1.25, { mat: 'wood', thin: true });
  S.spot('luneta', 0, 1.2, 0, 0);
  S.pop();
  S.box('mochila', -1.8, H + 0.04, 1.8, 2.2, [['barra', 1], ['corda', 1], ['tocha', 1]], { id: 'moc', col: 0 });
  yield;
  S.crate(1.75, H, -1.75, 0.6, { yaw: 0.1 });
  S.note('mirante', 1.75, H + 0.57, -1.75, 0.8, 'diario');
  S.g.set(C.woodG, L.PLANK, 1).push(-w + 0.16, H + 1.45, 0).box(0.03, 0.7, 1.05, { bevel: 0.006 }).pop();
  S.sign('risco', -w + 0.18, H + 1.45, 0, 0.95, { ry: HALF, col: [0.35, 0.30, 0.24] });
  bench(S, -4.6, 4.6, 0.7, 1.6);
  S.fix('fogueira', 'fogueira', -4.0, S.h(-4, 6.4), 6.4, 0, { fuel: 0 });
}

// Cabana de toras de quem ficou para trás
export function* cabin(S) {
  const W = 6.4, D = 5.2, H = 2.45, F = 0.42, hw = W / 2, hd = D / 2, lc = srgb(0x9c7a55);
  S.push(0, 0, 0, 0, -0.3, 0);
  S.ground(0.4, 5.2, 6.5, 4.5, 0, srgb(0x6a5238), { k: 0.8, n: 14 });
  S.zone(0, 0.6, 5.2);
  // Alicerce de pedra e assoalho
  for (let i = 0; i < 22; i++) {
    const t = i / 22, q = t * 4, k = q % 1, s = Math.floor(q), x = s === 0 ? -hw + k * W : s === 1 ? hw : s === 2 ? hw - k * W : -hw, z = s === 0 ? hd : s === 1 ? hd - k * D : s === 2 ? -hd : -hd + k * D;
    S.g.set(S.r.pick([C.stone, C.stoneD, C.stoneW]), L.ROCK, 1).push(x, S.h(x, z) + 0.1, z, 0, i, 0).rock(0.42, 0.34, 0.34, i, 9).pop();
  }
  S.push(0, F / 2 - 0.3, 0).cb(hw, F / 2 + 0.27, hd, { mat: 'wood' }).pop();
  S.planks(0, F - 0.03, 0, W, D, { along: 'x', bw: 0.22, th: 0.05, col: C.wood, solid: false });
  S.logs(-hw, hd, hw, hd, F, H, { col: lc, gaps: [[2.5, 3.5, -1, 2.02], [4.4, 5.4, 0.95, 1.75]] });
  S.logs(hw, -hd, -hw, -hd, F, H, { col: lc, gaps: [[1.2, 2.2, 0.95, 1.75]] });
  S.logs(-hw, -hd, -hw, hd, F, H, { col: lc, off: 0.5, gaps: [[2.1, 3.1, 0.95, 1.75]] });
  yield;
  S.logs(hw, hd, hw, -hd, F, H, { col: lc, off: 0.5 });
  S.pane(-hw + 4.9, F + 1.35, hd, 0, 0.98, 0.78, { t: 0.09, d: 0.3 });
  S.pane(hw - 1.7, F + 1.35, -hd, 0, 0.98, 0.78, { t: 0.09, d: 0.3 });
  S.pane(-hw, F + 1.35, 0, HALF, 0.98, 0.78, { t: 0.09, d: 0.3, broken: true });
  yield;
  // Telhado e oitões
  S.push(0, F + H, 0, 0, HALF, 0);
  S.gable(0, 0, 0, D, W, 1.55, { kind: 'tabua', over: 0.55, lost: 0.02 });
  yield;
  for (const s of [-1, 1]) S.boards(-hd, (s * (W - 0.1)) / 2, hd, (s * (W - 0.1)) / 2, 0, (t) => 0.02 + 1.5 * (1 - Math.abs(t * 2 - 1)), { bw: 0.22, th: 0.05, col: C.woodG });
  S.pop();
  for (const x of [-1.6, 1.6]) S.beam([x, F + H + 0.02, -hd], [x, F + H + 0.02, hd], 0.16, 0.18, { col: lc });
  S.roof(0, F, 0, hw - 0.02, hd - 0.02, 3.6, 0, 0.7, H);
  S.door(-hw + 2.5, F + 0.02, hd, 0, 0.98, 1.98, 1.4, { col: C.wood });
  yield;
  // Varanda
  S.planks(0, F - 0.05, hd + 0.95, W, 1.8, { along: 'x', bw: 0.2, th: 0.06, col: C.woodG, far: true });
  S.push(0, F / 2 - 0.35, hd + 0.95).cb(hw, F / 2 + 0.3, 0.9, { mat: 'wood' }).pop();
  for (const x of [-hw + 0.12, -0.55, 1.5, hw - 0.12]) S.beam([x, S.h(x, hd + 1.75) - 0.3, hd + 1.75], [x, F + 2.1, hd + 1.75], 0.12, 0.12, { col: lc, solid: true, thin: true, far: true });
  S.push(0, F + 2.62, hd + 0.05, 0.23, 0, 0);
  S.planks(0, 0, 0.98, W + 0.7, 2.05, { along: 'z', bw: 0.24, th: 0.03, col: C.woodG, far: true, solid: true });
  S.pop();
  S.roof(0, F - 0.1, hd + 0.95, hw, 0.95, 2.4, 0, 0.1, 2.1);
  S.stairs(-0.2, S.h(-0.2, hd + 2.6), hd + 2.5, 0, 1.4, 2, (F - S.h(-0.2, hd + 2.6)) / 2, 0.34, { mat: 'wood', th: 0.05 });
  // Interior
  S.push(0, F, 0);
  S.fix('cama', 'cama', 2.3, 0, -1.55, HALF);
  S.fix('forno', 'forno', -2.45, 0, -1.7, HALF * 0.5, { fuel: 0 });
  S.fix('caixa', 'caixa', 2.6, 0, 1.6, -HALF, { items: [['corda', 1], ['anzol', 2], ['tabua', 4]] });
  S.table(-0.3, 0, -1.85, 1.7, 0.85, 0.76, { col: C.wood });
  S.chair(-0.6, 0, -1.05, Math.PI + 0.2);
  yield;
  S.chair(0.75, 0, -1.5, -HALF - 0.3);
  S.lantern(-0.9, 0.785, -2.0);
  S.note('caetano2', -0.1, 0.79, -1.8, 0.25, 'diario');
  S.note('jipe', -0.52, 0.79, -1.66, -0.2, 'folha');
  S.jar(0.35, 0.785, -2.05, C.green).jar(0.47, 0.785, -1.95, C.cream);
  S.shelf(-1.35, 0, 2.2, Math.PI, 1.4, 1.75, { col: C.wood, n: 4 });
  S.box('bau', -2.65, 0, 0.9, HALF, [['s_batata', 3], ['s_cenoura', 3], ['s_repolho', 3], ['iscaB', 3]], { id: 'sementes' });
  S.sign('risco', -0.55, 1.45, -hd + 0.16, 1.2, { col: [0.32, 0.26, 0.2] });
  // Tapete
  S.g.set(C.red, L.CLOTH, 1).push(0.6, 0.012, 0.4, 0, 0.15, 0).box(2.0, 0.016, 1.3, { bevel: 0.004, us: 2.4 }).set(C.khaki, L.CLOTH, 1).push(0, 0.004, 0).box(1.7, 0.016, 1.0, { bevel: 0.004, us: 2.4 }).pop().pop();
  S.pop();
  yield;
  // Terreiro: lenha, cepo, horta velha, secador e bote
  S.on(hw + 1.0, -0.4, 0, () => {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j; i++) S.g.set(C.wood.map((v) => v * S.r.range(0.8, 1.1)), L.BARK, 1).push(0, 0.1 + j * 0.17, (i - (8 - j) / 2) * 0.2).tube([[-0.42, 0, 0], [0, 0.005, 0], [0.42, 0, 0]], 0.095, 7, { cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] }).pop();
    S.push(0, 0.36, 0).cb(0.42, 0.36, 0.92, { mat: 'wood' }).pop();
  });
  S.box('solto', hw + 1.0, S.h(hw + 1, 1.3) + 0.01, 1.3, 0.3, [['tabua', 2]], { id: 'tab' });
  S.on(4.8, 3.4, 0, () => {
    S.g.set(C.wood, L.BARK, 1).cyl(0.27, 0.25, 0.5, 12, { capMat: [C.wood, L.RINGS, 1] });
    S.cc(0.26, 0.5, { mat: 'wood' });
  });
  S.fence([[-9.5, 2.2], [-9.5, 7.6], [-4.6, 7.6], [-4.6, 4.9]], { lost: 0.12 });
  S.fence([[-9.5, 2.2], [-5.4, 2.2]], { lost: 0.3 });
  S.ground(-7.05, 4.9, 2.6, 2.7, 0, srgb(0x4a3626), { k: 0.95, rect: true, edge: 5, bump: 0.05, n: 14 });
  S.zone(-7.05, 4.9, 2.9);
  yield;
  // Espantalho
  S.on(-7.1, 3.0, 0.2, () => {
    S.beam([0, -0.3, 0], [0, 1.75, 0], 0.07, 0.07, { col: C.woodG, solid: true, thin: true }).beam([-0.7, 1.35, 0], [0.7, 1.38, 0], 0.055, 0.055, { col: C.woodG });
    S.g.set(C.red, L.CLOTH, 1).push(0, 1.1, 0).ball(0.26, 0.36, 0.17, 12, 8, null, { us: 5, vs: 3 }).pop();
    for (const s of [-1, 1]) S.g.tube([[s * 0.2, 1.36, 0], [s * 0.45, 1.36, 0], [s * 0.62, 1.32, 0.02]], (t) => 0.09 + 0.02 * t, 8, { us: 3, vs: 3 });
    S.g.set(C.khaki, L.CANVAS, 1).push(0, 1.66, 0).ball(0.14, 0.17, 0.14, 12, 8).pop();
    S.g.set(C.khaki.map((v) => v * 0.8), L.ROPE, 1).push(0, 1.76, 0, 0.1, 0, 0.12).lathe([[0.30, -0.02], [0.29, 0.0], [0.13, 0.02], [0.11, 0.13], [0.001, 0.15]], 16, { us: 6, vs: 5 }).pop();
  });
  // Jirau de secar peixe
  S.on(6.6, 6.2, 0.6, () => {
    for (const x of [-0.9, 0.9]) for (const s of [-1, 1]) S.beam([x, -0.2, s * 0.45], [x, 1.7, -s * 0.05], 0.05, 0.05, { col: C.woodG, solid: true, thin: true });
    S.beam([-1.1, 1.6, 0], [1.1, 1.62, 0], 0.045, 0.045, { col: C.woodG });
    for (let i = 0; i < 6; i++) S.g.set(C.leather.map((v) => v * 1.5), L.SCALE, 0.9).push(-0.75 + i * 0.3, 1.34, 0, 0, i * 0.4, 0).ball(0.045, 0.2, 0.018, 8, 6).pop();
  });
  S.lay(-0.6, 10.2, 1.25, 3.6, () => {
    S.g.set(C.woodG, L.PLANK, 1).sheet(14, 8, (u, v) => {
      const z = (u - 0.5) * 3.8, w = 0.72 * (1 - Math.abs(u * 2 - 1) ** 2.6) + 0.03, a = (v - 0.5) * Math.PI;
      return [Math.sin(a) * w, 0.56 * Math.cos(a) ** 0.8 * (0.72 + 0.28 * (1 - Math.abs(u * 2 - 1) ** 2)) + 0.02, z];
    }, { two: true, rect: [0, 0, 3.4, 1.6] });
    for (const s of [-1, 1]) S.g.set(C.wood, L.PLANK, 1).tube([-1, -0.6, 0, 0.6, 1].map((t) => [s * (0.74 * (1 - Math.abs(t) ** 2.6) + 0.03), 0.03, t * 1.9]), 0.03, 6);
    S.g.tube([[0, 0.42, -1.85], [0, 0.6, -1], [0, 0.62, 0], [0, 0.6, 1], [0, 0.42, 1.85]], 0.028, 6);
    S.hull([[-0.6, 0, -0.9], [0.6, 0, -0.9], [-0.6, 0, 0.9], [0.6, 0, 0.9], [0, 0.58, -1.2], [0, 0.58, 1.2], [0, 0.1, 1.85], [0, 0.1, -1.85]], { mat: 'wood', thin: true });
  });
  S.box('caixote', 2.2, F + 0.0, hd + 0.75, 0.1, [['vara', 1], ['isca', 4]], { id: 'pesca' });
  S.pop();
}
