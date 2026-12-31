// Pista de voo da expedição, no Areal: faixa marcada com pedras caiadas, bancada na sombra da lona, barraca e tambores.
import { C, L, TAU, srgb, vnoise2 } from './parts.js';
import { signpost, bench } from './camps.js';
import { pasHelice } from '../../vehicles/part-models.js';

const HALF = Math.PI / 2, CAL = srgb(0xf4f0e6).map((v) => v * 1.25), LARANJA = srgb(0xd8702a), CRU = srgb(0xd9cdb0);
// Faixa de decolagem: começo e fim em x, centro em z e meia largura até as pedras
export const PISTA = { x0: 610, x1: 706, z: -260, w: 5.6 };
// Sem árvore, cacto nem rocha no caminho das rodas e das asas
export const LIVRE = Array.from({ length: 10 }, (_, i) => ({ x: PISTA.x0 - 4 + i * 11.5, z: PISTA.z, r: 7 }));

export function* airstrip(S) {
  const R = S.r, X = (x) => x - S.x, zc = PISTA.z - S.z;
  S.ground(-1, 0.5, 8.5, 6, 0.1, srgb(0x9a7246), { k: 0.42, n: 18, edge: 1.2 });
  S.zone(0, 0, 9);
  // Faixa: pares de pedra caiada, com a cal gasta pelo vento, e o T que diz por onde se pousa
  for (let x = PISTA.x0, i = 0; x <= PISTA.x1; x += 8, i++) for (const s of [-1, 1]) {
    const n = i ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const a = X(x) + (k === 1 ? 0.62 : 0) + R.range(-0.12, 0.12), b = zc + s * (PISTA.w - (k === 2 ? 0.62 : 0)) + R.range(-0.15, 0.15), q = R.range(0.29, 0.40);
      S.g.set(CAL.map((v) => v * R.range(0.80, 1)), L.ROCK, 1).push(a, S.h(a, b) + 0.05, b, 0, R.range(0, 6), 0).rock(q, q * 0.62, q * 0.86, i * 3 + k + (s > 0 ? 40 : 0), 7).pop();
    }
  }
  yield;
  S.ground(X(PISTA.x0) + 5, zc, 0.2, 2.1, 0, CAL, { k: 0.62, n: 10, rect: 1, edge: 5 });
  S.ground(X(PISTA.x0) + 7.2, zc, 2.0, 0.2, 0, CAL, { k: 0.62, n: 10, rect: 1, edge: 5 });
  S.ground(2.2, -11, 1.0, 0.8, 0.4, srgb(0x2a241d), { k: 0.55, n: 8 });
  signpost(S, X(PISTA.x0) - 2.4, zc + 7.4, HALF + 2.2, [['pista', 1.05, 1.58, 0, { h: 0.42 }]]);
  yield;
  // Bancada na sombra de uma lona que sobrou da asa
  S.on(-2.5, 1.5, 0.08, () => {
    const W = 3.9, D = 2.7, ha = 2.32, hb = 1.92, y = (u, v) => ha + (hb - ha) * v - Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.13 + Math.sin(u * 11 + v * 4) * 0.012;
    for (const sx of [-1, 1]) for (const v of [0, 1]) {
      const x = (sx * W) / 2, z = (v - 0.5) * D, t = v ? hb : ha, g0 = S.h(x, z);
      S.beam([x, g0 - 0.35, z], [x * 0.985, t + 0.05, z], 0.065, 0.065, { col: C.wood, solid: true, thin: true });
      const px = x + sx * 0.85, pz = z + (v ? 0.8 : -0.8);
      S.wire([x, t, z], [px, S.h(px, pz) + 0.05, pz], 0.03, 0.007, C.khaki);
      S.g.set(C.woodD, L.BARK, 1).tube([[px, S.h(px, pz) - 0.14, pz], [px + sx * 0.05, S.h(px, pz) + 0.16, pz + (v ? 0.05 : -0.05)]], 0.017, 6);
    }
    for (let i = 0; i < 6; i++) S.g.set(i % 2 ? CRU : LARANJA, L.CANVAS, 1).sheet(4, 9, (u, v) => { const q = (i + u) / 6; return [(q - 0.5) * W, y(q, v), (v - 0.5) * (D + 0.16)]; }, { two: true, rect: [0, 0, 0.8, 2.6], tint: (u, v) => 0.8 + 0.26 * vnoise2(i * 3 + u * 3, v * 6, 5) });
    S.f.set(LARANJA, L.CANVAS, 1).sheet(1, 1, (u, v) => [(u - 0.5) * W, y(u, v), (v - 0.5) * D], { two: true });
    S.roof(0, S.h(0, 0), 0, W / 2, D / 2, 2.2, 0, 0.12);
    S.fix('bancada', 'bancada', -0.75, S.h(-0.75, 0.62), 0.62, Math.PI);
    S.push(1.05, S.h(1.05, 0.55), 0.55);
    S.table(0, 0, 0, 1.0, 0.62, 0.74, { col: C.woodG });
    S.note('pista', -0.2, 0.765, 0.02, Math.PI - 0.25, 'diario');
    S.papers(0.2, 0.755, -0.05, 4, 0.34);
    S.lantern(0.38, 0.755, 0.14);
    S.jar(-0.4, 0.755, -0.18, C.rust);
    S.pop();
    S.box('caixote', -1.6, S.h(-1.6, -0.62), -0.62, HALF - 0.2, [['correia', 1], ['corda', 2], ['tecido', 2], ['resina', 2]], { id: 'pecas' });
  });
  yield;
  // Barraca virada para a pista
  S.tent(5.0, 2.6, Math.PI + 0.12, { w: 2.9, l: 3.5, h: 2.0, col: C.khaki, in: () => {
    S.cot(-0.62, 0, -0.45, 0, C.olive);
    S.box('mochila', 0.75, 0.02, -1.1, 0.4, [['bandagem', 1], ['corda', 1]], { id: 'mochila' });
  } });
  S.fix('fogo', 'fogueira', 1.6, S.h(1.6, -1.6), -1.6, 0.4, { fuel: 0 });
  bench(S, 1.7, 0.1, 0.05, 1.5);
  yield;
  // Combustível e o que sobrou da hélice
  S.drums(-7.0, -3.4, 3, { cols: [C.teal, C.rust], fallen: [2] });
  S.box('solto', -5.5, S.h(-5.5, -3.1) + 0.01, -3.1, 0.3, [['gasolina', 1]], { id: 'galao1' });
  S.box('solto', -5.7, S.h(-5.7, -4.0) + 0.01, -4.0, 1.4, [['gasolina', 1]], { id: 'galao2' });
  S.push(-4.0, S.h(-4.0, -1.5) + 0.055, -1.5, -HALF + 0.06, 0, 0.9);
  pasHelice(S.g, 0.70, { quebra: 0.44 });
  S.g.set(C.woodD, L.GRAIN, 0.5).push(0, 0, -0.026, HALF, 0, 0).cyl(0.062, 0.062, 0.056, 14).pop();
  S.pop();
  // Sacos de areia do lastro e as estacas que prendiam a asa no vento
  S.sacks(7.6, S.h(7.6, -6.4), -6.4, 0.1, 2, 3, C.khaki);
  for (const [x, z, a] of [[0.4, -6.3, 0.4], [6.4, -16.2, 2.4]]) S.on(x, z, a, () => {
    S.g.set(C.wood, L.BARK, 1).tube([[0, -0.25, 0], [0.09, 0.30, 0]], 0.03, 8, { cap1: true, capMat: [C.wood, L.RINGS, 1] });
    const n = 26, t = [];
    for (let i = 0; i <= n; i++) {
      const q = (i / n) * TAU * 2.6, r = 0.10 + 0.16 * (i / n);
      t.push([0.34 + Math.cos(q) * r, 0.02 + 0.012 * Math.sin(i * 1.7), Math.sin(q) * r]);
    }
    S.g.set(C.khaki, L.ROPE, 1).tube(t, 0.011, 5, { us: 1, vs: 6 });
  });
}
