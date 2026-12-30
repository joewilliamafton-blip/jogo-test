// Ferramentas e materiais: machado, picareta, enxada, martelo, armas, árvores, rochas, cristal, objetos e recipientes.
import { buf, N, white, pink, svf, env, shape, gain, mix, unit, modes, body, hit, puff, bubble, poisson, creak, lerp, dense, strike } from './dsp.mjs';
import { thud, grains, crackle, twig } from './passos.mjs';

// Tronco: tom grave da massa, corpo da madeira e lascas
function wood(o, t, k, r, m = {}) {
  const f = m.f ?? r.r(142, 178), T = m.T ?? 1;
  strike(o, t, dense(r, f, f * 30, 26, 0.040 * T, { damp: 0.66, tilt: 0.16 }), k * 0.42, r, { exc: 0.006, tap: 0.9 });
  modes(o, t, [[f * 0.8, 0.034 * T, 0.32]], k, { bend: 0.4, at: 0.001 });
  hit(o, t, 0.0022, r.r(2100, 3300), 0.7, k * (m.snap ?? 0.8), r);
  hit(o, t, 0.011, r.r(620, 940), 0.8, k * 0.55, r);
}
// Fibras rasgando
function tear(o, t, dur, n, k, r) {
  for (let i = 0; i < n; i++) {
    const u = r.n() ** 1.3;
    hit(o, t + u * dur, r.r(0.0008, 0.003), r.l(900, 5200), r.r(1, 3), k * (1 - u * 0.7) * r.r(0.2, 1), r);
  }
}
// Pedra: estalo seco sem quase nenhum tom
function stone(o, t, k, r, m = {}) {
  const f = m.f ?? r.r(480, 660);
  hit(o, t, 0.0013, r.r(2600, 4200), 0.6, k * 0.8, r);
  strike(o, t, dense(r, f, 9500, 30, m.T ?? 0.0085, { damp: 0.36, tilt: 0.06 }), k * 0.40, r, { exc: 0.0022 });
  hit(o, t, 0.008, r.r(260, 380), 0.9, k * 0.7, r);
}
// Aço que canta depois da batida
function ring(o, t, f, T, k, r) {
  // Cada parcial é um par quase igual: o batimento entre eles dá o brilho do metal
  const L = body(r, f, [1, 1.48, 2.32, 2.76, 3.87, 5.1, 6.6, 8.3], T, { damp: 0.24, tilt: 0.28, spread: 0.014 });
  modes(o, t, L.flatMap(([a, b, c, p]) => [[a, b, c * 0.6, p], [a * (1 + r.r(0.0015, 0.006)), b * r.r(0.6, 1), c * 0.5, r.n() * 6]]), k);
  strike(o, t, dense(r, f * 0.7, 11000, 16, 0.006, { damp: 0.1, tilt: 0 }), k * 0.35, r, { exc: 0.0012 });
}
// Pedacinhos caindo em volta
function debris(o, t, T, n, a, b, k, r) {
  for (let i = 0; i < n; i++) {
    const u = r.n() ** 1.2, f = r.l(a, b), z = k * (1 - u * 0.7) * r.r(0.15, 1);
    let w = t + u * T;
    for (let j = 0; j < 3; j++) {
      modes(o, w, [[f, r.r(0.002, 0.006), z * 0.6 ** j], [f * 1.7, 0.002, z * 0.5 * 0.6 ** j]], 1, { at: 0.0001 });
      hit(o, w, 0.0008, f * 1.3, 1, z * 0.7 * 0.6 ** j, r);
      w += r.r(0.03, 0.07) * 0.7 ** j;
    }
  }
}
// Cristal: parciais de vidro afinados na escala da ilha (ré dórico)
export const TOM = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99, 880];
export function glass(o, t, f, T, k, r, m = {}) {
  modes(o, t, [[f, T, 0.7], [f * 2.003, T * 0.72, 0.42], [f * 2.76, T * 0.5, 0.34], [f * 4.07, T * 0.34, 0.24], [f * 5.42, T * 0.22, 0.20], [f * 8.1, T * 0.12, 0.13]].map(([a, b, c]) => [a, b * r.r(0.85, 1.15), c * r.r(0.7, 1), r.n() * 6]), k, { at: m.at ?? 0.0006 });
  if (m.click !== 0) hit(o, t, 0.0008, 6200, 0.8, k * (m.click ?? 0.5), r);
}
function whoosh(T, f0, f1, q, r, w = 0.5) {
  const n = N(T), x = svf(white(n, r), (t) => lerp(f0, f1, Math.exp(-(((t / T - w) / 0.2) ** 2))), q), y = svf(white(n, r), (t) => lerp(f0 * 2.4, f1 * 2.2, Math.exp(-(((t / T - w) / 0.16) ** 2))), q);
  const e = (t) => Math.exp(-(((t / T - w) / 0.17) ** 2) * 1.4) * Math.min(1, t / 0.02) * Math.min(1, (T - t) / 0.03);
  return mix(shape(unit(x), e), shape(unit(y), e), 0, 0.35);
}

export default {
  AR: 0.16, // reflexões do entorno em todos os golpes
  machado: { n: 6, lu: -20, f(r) {
    const o = buf(0.6);
    wood(o, 0.002, 1, r);
    tear(o, 0.004, 0.05, 12, 0.6, r);
    debris(o, 0.12, 0.3, 4, 1500, 3600, 0.10, r);
    return o;
  } },
  // Bananeira, açaí e plantas: água e polpa em vez de lenho
  cortaMole: { n: 3, lu: -23, f(r) {
    const o = buf(0.5);
    thud(o, 0.002, r.r(105, 130), 0.03, 0.8);
    puff(o, 0, 0.10, 700, 4200, 0.34, r, { rise: 0.05 });
    tear(o, 0.004, 0.09, 26, 0.7, r);
    return o;
  } },
  racha: { n: 3, lu: -20, f(r) {
    const o = buf(1.1);
    wood(o, 0.01, 0.9, r, { f: r.r(120, 150), snap: 1.6 });
    tear(o, 0.012, 0.42, 70, 1.1, r);
    creak(o, 0.05, 0.5, (u) => 70 + 130 * u, [[430, 0.02, 1], [910, 0.012, 0.8], [1750, 0.006, 0.6]], 0.35, r);
    for (let i = 0; i < 4; i++) twig(o, r.r(0.06, 0.5), r.r(0.3, 0.9), r);
    return o;
  } },
  // Árvore grande cedendo: rangido que acelera, estalos em cadeia
  tombaG: { n: 2, lu: -19, f(r) {
    const o = buf(3.4);
    creak(o, 0, 2.0, (u) => 16 + 60 * u * u, [[196, 0.05, 1], [412, 0.028, 0.9], [905, 0.014, 0.7], [1730, 0.006, 0.45]], 0.55, r, { env: (u) => 0.15 + u ** 1.5, jit: 0.3 });
    poisson(2.1, (t) => 2 + 26 * (t / 2.1) ** 3, r, (t) => {
      const k = r.r(0.15, 0.9) * (0.35 + 0.65 * t / 2.1);
      wood(o, t, k * 0.7, r, { f: r.r(110, 230), snap: 1.8, T: 0.6 });
      tear(o, t, 0.06, 10, k, r);
    });
    wood(o, 2.12, 1.25, r, { f: 88, snap: 2, T: 1.7 });
    tear(o, 2.12, 0.6, 90, 1.2, r);
    return o;
  } },
  tombaP: { n: 2, lu: -23, f(r) {
    const o = buf(1.9);
    creak(o, 0, 0.9, (u) => 34 + 110 * u * u, [[330, 0.03, 1], [760, 0.014, 0.9], [1500, 0.008, 0.6]], 0.45, r, { env: (u) => 0.15 + u ** 1.4, jit: 0.3 });
    poisson(0.95, (t) => 5 + 30 * (t / 0.95) ** 2, r, (t) => tear(o, t, 0.04, 6, r.r(0.2, 0.8), r));
    wood(o, 0.96, 1, r, { f: 170, snap: 1.8 });
    tear(o, 0.96, 0.4, 50, 0.9, r);
    return o;
  } },
  // Copa cortando o ar enquanto a árvore cai
  copaCai: { n: 1, lu: -22, f(r) {
    const T = 3.6, n = N(T), o = grains(T, 420, 5200, 34, r, [[0, 0], [1.4, 0.35, 1.5], [3.1, 1, 1.5], [3.5, 0.9], [3.6, 0]]), w = shape(unit(svf(pink(n, r), env([[0, 240], [3.2, 760, 1]]), 1.1)), [[0, 0], [1.5, 0.3, 1], [3.3, 1, 1.4], [3.6, 0]]);
    return mix(gain(o, 0.6), w, 0, 0.7);
  } },
  impactoG: { n: 3, lu: -14, f(r) {
    const o = buf(3.0);
    modes(o, 0.004, [[41, 0.26, 1.5], [58, 0.2, 1.1], [83, 0.14, 0.9], [131, 0.09, 0.6]], 1, { bend: 0.5, at: 0.004 });
    hit(o, 0.003, 0.05, 160, 0.8, 1.6, r);
    puff(o, 0, 0.5, 90, 900, 0.5, r, { rise: 0.03, fall: 3 });
    tear(o, 0.0, 0.75, 170, 1.5, r);
    for (let i = 0; i < 9; i++) wood(o, r.r(0.0, 0.6), r.r(0.15, 0.55), r, { f: r.r(150, 420), snap: 1.7, T: 0.6 });
    mix(o, grains(2.6, 700, 6500, 40, r, [[0, 0], [0.05, 1], [0.5, 0.55, -1], [2.5, 0, -2.5]]), 0.02, 0.34);
    debris(o, 0.5, 1.7, 22, 900, 3600, 0.16, r);
    return o;
  } },
  impactoP: { n: 2, lu: -19, f(r) {
    const o = buf(1.6);
    thud(o, 0.003, 66, 0.10, 1.2);
    tear(o, 0, 0.4, 70, 1.0, r);
    wood(o, 0.01, 0.7, r, { f: 190, snap: 1.4 });
    mix(o, grains(1.4, 900, 6500, 45, r, [[0, 0], [0.04, 1], [0.3, 0.45, -1], [1.35, 0, -2]]), 0.01, 0.3);
    return o;
  } },
  // Copa sacudida pela pancada
  folhagem: { n: 3, lu: -30, f(r) {
    const o = buf(1.3);
    for (let i = 0; i < 9; i++) {
      const f = r.l(1700, 4600);
      puff(o, r.n() ** 1.4 * 0.7, r.r(0.10, 0.34), f * 0.65, f * 1.9, r.r(0.05, 0.16), r, { rise: r.r(0.2, 0.5) });
    }
    crackle(o, 0, 0.8, 36, 1600, 7000, 0.0013, 0.5, r);
    return o;
  } },
  tora: { n: 3, lu: -20, f(r) {
    const o = buf(0.9), f = r.r(108, 132);
    wood(o, 0.002, 1, r, { f, T: 1.5, snap: 0.5 });
    wood(o, r.r(0.13, 0.19), 0.5, r, { f: f * 1.12, T: 1.4, snap: 0.3 });
    wood(o, r.r(0.27, 0.34), 0.22, r, { f: f * 1.06, T: 1.3, snap: 0.2 });
    return o;
  } },
  // ---- Mineração ----
  picaretaPedra: { n: 5, lu: -20.5, f(r) {
    const o = buf(0.7);
    stone(o, 0.002, 1, r);
    debris(o, 0.05, 0.42, 9, 1400, 4600, 0.22, r);
    return o;
  } },
  picaretaFerro: { n: 5, lu: -20, f(r) {
    const o = buf(0.8);
    stone(o, 0.002, 0.8, r, { f: r.r(700, 900) });
    ring(o, 0.002, r.r(1850, 2150), 0.07, 0.42, r);
    debris(o, 0.05, 0.45, 9, 1400, 4600, 0.2, r);
    return o;
  } },
  vidro: { fino: 1, n: 5, lu: -21, f(r, i) {
    const o = buf(1.5);
    glass(o, 0.002, TOM[[0, 2, 4, 5, 7][i]] * 2, 0.34, 0.6, r, { click: 1.4 });
    stone(o, 0.002, 0.3, r, { f: 1500, T: 0.006 });
    for (let j = 0; j < 6; j++) glass(o, 0.05 + r.n() * 0.35, r.pick(TOM) * 4, 0.09, r.r(0.03, 0.10), r);
    return o;
  } },
  gelo: { n: 4, lu: -21, f(r) {
    const o = buf(0.8);
    hit(o, 0.001, 0.0015, 4200, 0.8, 1.0, r);
    modes(o, 0.001, body(r, r.r(780, 980), [1, 1.9, 2.8, 4.1, 5.9], 0.030, { tilt: 0.3 }), 0.5);
    tear(o, 0.002, 0.10, 18, 0.9, r);
    debris(o, 0.05, 0.4, 12, 2600, 6800, 0.2, r);
    return o;
  } },
  minerio: { n: 4, lu: -20, f(r) {
    const o = buf(0.9);
    stone(o, 0.002, 0.7, r, { f: r.r(540, 700), T: 0.014 });
    ring(o, 0.002, r.r(1180, 1480), 0.10, 0.36, r);
    debris(o, 0.05, 0.4, 7, 1200, 3600, 0.2, r);
    return o;
  } },
  quebraPedra: { n: 3, lu: -17.5, f(r) {
    const o = buf(1.7);
    thud(o, 0.002, 74, 0.07, 1.1);
    for (let i = 0; i < 10; i++) stone(o, i ? r.n() ** 1.5 * 0.35 : 0.002, i ? r.r(0.2, 0.75) : 1.2, r, { f: r.r(280, 760), T: 0.018 });
    mix(o, grains(0.9, 400, 4200, 90, r, [[0, 0], [0.01, 1], [0.2, 0.4, -2], [0.85, 0, -2]]), 0, 0.3);
    debris(o, 0.12, 1.2, 34, 800, 4200, 0.3, r);
    return o;
  } },
  quebraCristal: { fino: 1, n: 2, lu: -18, f(r) {
    const o = buf(2.8);
    stone(o, 0.002, 0.7, r, { f: 1300 });
    for (let i = 0; i < 40; i++) glass(o, r.n() ** 1.8 * 0.9, r.pick(TOM) * r.pick([2, 4, 4, 8]), r.r(0.06, 0.5), r.r(0.03, 0.22), r);
    crackle(o, 0, 0.35, 50, 3500, 9000, 0.0009, 0.8, r);
    return o;
  } },
  // ---- Terra e plantas ----
  enxada: { n: 4, lu: -23, f(r) {
    const o = buf(0.8);
    thud(o, 0.002, r.r(88, 110), 0.036, 0.9);
    hit(o, 0.002, 0.014, 480, 0.9, 0.8, r);
    ring(o, 0.002, r.r(1500, 1800), 0.018, 0.10, r);
    mix(o, grains(0.5, 700, 4600, 100, r, [[0, 0], [0.01, 0.7], [0.10, 0.25], [0.2, 0.8], [0.48, 0, -1.5]]), 0.0, 0.18);
    crackle(o, 0.2, 0.4, 14, 1500, 4600, 0.0014, 0.4, r);
    return o;
  } },
  planta: { n: 3, lu: -29, f(r) {
    const o = buf(0.8);
    mix(o, grains(0.6, 600, 4200, 70, r, [[0, 0], [0.06, 0.8], [0.18, 0.3], [0.30, 0.9], [0.55, 0]]), 0, 0.2);
    thud(o, 0.42, 110, 0.025, 0.5);
    thud(o, 0.57, 118, 0.022, 0.4);
    return o;
  } },
  // Arrancar fibra, folha, fruta do pé
  arranca: { n: 4, lu: -27, f(r) {
    const o = buf(0.7);
    for (let i = 0; i < 4; i++) {
      const f = r.l(1500, 3800);
      puff(o, r.r(0, 0.14), r.r(0.07, 0.17), f * 0.7, f * 2, r.r(0.07, 0.17), r, { rise: 0.45 });
    }
    tear(o, 0.13, 0.07, 22, 0.6, r);
    twig(o, 0.15, r.r(0.2, 0.5), r);
    crackle(o, 0.15, 0.35, 12, 2000, 6500, 0.0013, 0.35, r);
    return o;
  } },
  // ---- Armas ----
  vento1: { n: 4, lu: -29, f: (r) => whoosh(r.r(0.30, 0.36), 320, r.r(900, 1250), 1.1, r) },
  vento2: { n: 3, lu: -26, f: (r) => whoosh(r.r(0.44, 0.52), 190, r.r(560, 740), 1.2, r, 0.56) },
  // Arco: a madeira range enquanto verga; a corda estala e a flecha sai; a ponta crava
  arcoPuxa: { n: 3, lu: -30, f(r) {
    const o = buf(0.95);
    creak(o, 0.02, 0.62, (u) => 14 + 46 * u * u, [[310, 0.018, 1], [690, 0.010, 0.8], [1480, 0.005, 0.5]], 0.34, r, { env: (u) => 0.2 + u ** 1.2, jit: 0.3 });
    puff(o, 0, 0.55, 700, 3600, 0.05, r, { rise: 0.7 });
    hit(o, 0.01, 0.0016, r.r(1500, 2300), 1, 0.16, r);
    return o;
  } },
  arcoSolta: { n: 4, lu: -20, f(r) {
    const o = buf(0.7), f = r.r(118, 134);
    // Corda: estalo seco e um tom grave que morre logo
    modes(o, 0.002, [[f, 0.050, 0.9], [f * 2.02, 0.032, 0.55], [f * 3.05, 0.020, 0.40], [f * 5.1, 0.010, 0.28]], 0.75, { bend: 0.5, at: 0.0012 });
    hit(o, 0.002, 0.0015, r.r(2300, 3400), 0.8, 0.8, r);
    hit(o, 0.003, 0.007, r.r(520, 760), 0.9, 0.5, r);
    mix(o, whoosh(0.34, 900, r.r(2600, 3400), 1.0, r, 0.22), 0.004, 0.34);
    return o;
  } },
  flechaCrava: { n: 4, lu: -21, f(r) {
    const o = buf(0.7), f = r.r(196, 240);
    thud(o, 0.002, r.r(120, 150), 0.020, 0.6);
    hit(o, 0.002, 0.0013, r.r(2200, 3300), 0.8, 0.9, r);
    strike(o, 0.002, dense(r, f * 1.6, 5200, 18, 0.020, { damp: 0.6, tilt: 0.2 }), 0.30, r, { exc: 0.003 });
    // A haste treme depois de parar
    for (let i = 0; i < 7; i++) modes(o, 0.012 + i * 0.026, [[f, 0.012, 1], [f * 2.7, 0.007, 0.5]], 0.30 * 0.66 ** i, { at: 0.002 });
    return o;
  } },
  carne: { n: 4, lu: -21, f(r) {
    const o = buf(0.5);
    thud(o, 0.002, r.r(82, 104), 0.034, 1.1);
    hit(o, 0.002, 0.010, r.r(560, 800), 0.9, 0.9, r);
    puff(o, 0, 0.09, 900, 4600, 0.24, r, { rise: 0.06 });
    for (let i = 0; i < 5; i++) bubble(o, r.r(0.01, 0.09), r.l(2, 5), r.r(0.05, 0.2), 0.2);
    return o;
  } },
  apara: { n: 3, lu: -19, f(r) {
    const o = buf(0.7);
    wood(o, 0.002, 1, r, { f: r.r(230, 290), snap: 1.2, T: 0.9 });
    ring(o, 0.002, r.r(1300, 1600), 0.05, 0.2, r);
    return o;
  } },
  tine: { n: 4, lu: -20, f(r) {
    const o = buf(1.3);
    ring(o, 0.002, r.r(980, 1500), 0.17, 0.7, r);
    ring(o, 0.002, r.r(2200, 2900), 0.08, 0.3, r);
    hit(o, 0.002, 0.0016, 3600, 0.8, 0.8, r);
    return o;
  } },
  quebrou: { n: 2, lu: -19, f(r) {
    const o = buf(1.0);
    wood(o, 0.002, 1, r, { f: 260, snap: 2, T: 0.7 });
    tear(o, 0.002, 0.2, 40, 1.1, r);
    twig(o, 0.05, 1, r);
    wood(o, 0.33, 0.4, r, { f: 330, snap: 0.4 });
    wood(o, 0.47, 0.22, r, { f: 350, snap: 0.3 });
    return o;
  } },
  // ---- Construção e fabricação ----
  martelo: { n: 4, lu: -21, f(r) {
    const o = buf(0.5);
    wood(o, 0.002, 1, r, { f: r.r(210, 270), snap: 1.1, T: 0.8 });
    ring(o, 0.002, r.r(2300, 2800), 0.03, 0.18, r);
    return o;
  } },
  montar: { n: 2, lu: -21, f(r) {
    const o = buf(1.5);
    wood(o, 0.01, 0.55, r, { f: 170, snap: 0.5, T: 1.3 });
    mix(o, grains(0.3, 700, 4200, 60, r, [[0, 0], [0.08, 0.8], [0.28, 0]]), 0.13, 0.10);
    for (const t of [0.42, 0.66, 0.89]) {
      wood(o, t + r.r(-0.01, 0.01), 1, r, { f: r.r(215, 255), snap: 1.1, T: 0.8 });
      ring(o, t, 2500, 0.03, 0.12, r);
    }
    wood(o, 1.12, 0.45, r, { f: 150, snap: 0.3, T: 1.4 });
    return o;
  } },
  desmonta: { n: 2, lu: -22, f(r) {
    const o = buf(1.3);
    creak(o, 0, 0.3, (u) => 60 + 120 * u, [[380, 0.02, 1], [840, 0.012, 0.7]], 0.4, r);
    for (const [t, k] of [[0.30, 0.9], [0.46, 0.6], [0.55, 0.5], [0.72, 0.35], [0.86, 0.2]]) wood(o, t, k, r, { f: r.r(170, 330), snap: 0.6, T: 1.1 });
    return o;
  } },
  desaba: { n: 1, lu: -17, f(r) {
    const o = buf(2.2);
    creak(o, 0, 0.45, (u) => 40 + 150 * u, [[260, 0.03, 1], [620, 0.015, 0.8]], 0.5, r);
    for (let i = 0; i < 16; i++) wood(o, 0.35 + r.n() ** 1.5 * 1.1, r.r(0.25, 1), r, { f: r.r(110, 340), snap: 1.1, T: 1.2 });
    tear(o, 0.35, 0.7, 60, 1, r);
    mix(o, grains(1.4, 500, 4500, 60, r, [[0, 0], [0.05, 1], [1.35, 0, -2]]), 0.4, 0.25);
    return o;
  } },
  // Mãos trabalhando na bancada: raspar, amarrar, bater
  trabalho: { n: 3, lu: -26, f(r, i) {
    const o = buf(1.1);
    if (i === 0) for (let k = 0; k < 3; k++) mix(o, grains(0.24, 900, 5200, 130, r, [[0, 0], [0.08, 1], [0.22, 0]]), 0.02 + k * 0.33, 0.2);
    else if (i === 1) for (const t of [0.02, 0.24, 0.45, 0.76]) wood(o, t, 0.8, r, { f: r.r(300, 420), snap: 0.8, T: 0.6 });
    else {
      creak(o, 0, 0.42, (u) => 90 + 120 * u, [[700, 0.01, 1], [1500, 0.006, 0.8]], 0.3, r);
      puff(o, 0.1, 0.3, 900, 3600, 0.14, r, { rise: 0.6 });
      creak(o, 0.55, 0.36, (u) => 110 + 150 * u, [[760, 0.01, 1], [1620, 0.006, 0.8]], 0.36, r);
    }
    return o;
  } },
  conserta: { n: 1, lu: -23, f(r) {
    const o = buf(1.2);
    for (const t of [0.01, 0.2, 0.39]) {
      wood(o, t, 0.8, r, { f: r.r(250, 300), T: 0.7 });
      ring(o, t, 2300, 0.05, 0.25, r);
    }
    creak(o, 0.6, 0.4, (u) => 100 + 100 * u, [[640, 0.01, 1], [1400, 0.006, 0.8]], 0.3, r);
    return o;
  } },
  // ---- Objetos caindo ----
  caiMadeira: { n: 3, lu: -24, f(r) {
    const o = buf(0.6), f = r.r(260, 380);
    wood(o, 0.002, 1, r, { f, snap: 0.5, T: 1.1 });
    wood(o, r.r(0.09, 0.13), 0.4, r, { f: f * 1.08, snap: 0.3 });
    wood(o, r.r(0.17, 0.21), 0.16, r, { f: f * 1.05, snap: 0.2 });
    return o;
  } },
  caiPedra: { n: 3, lu: -24, f(r) {
    const o = buf(0.6), f = r.r(500, 760);
    stone(o, 0.002, 1, r, { f });
    stone(o, r.r(0.08, 0.13), 0.45, r, { f: f * 1.1 });
    stone(o, r.r(0.17, 0.22), 0.2, r, { f: f * 1.15 });
    return o;
  } },
  caiMetal: { n: 3, lu: -23, f(r) {
    const o = buf(1.1), f = r.r(720, 1050);
    ring(o, 0.002, f, 0.11, 0.8, r);
    hit(o, 0.002, 0.0018, 2800, 0.8, 0.7, r);
    ring(o, r.r(0.10, 0.14), f * 1.02, 0.09, 0.4, r);
    ring(o, r.r(0.2, 0.25), f * 1.01, 0.08, 0.2, r);
    return o;
  } },
  caiMole: { n: 3, lu: -28, f(r) {
    const o = buf(0.4);
    thud(o, 0.002, r.r(110, 150), 0.026, 1);
    puff(o, 0, 0.1, 400, 2600, 0.2, r, { rise: 0.08 });
    return o;
  } },
  // ---- Recipientes ----
  ziper: { n: 1, lu: -25, f(r) {
    const T = 0.62, o = buf(1.0), v = (u) => 70 + 170 * Math.sin(u * Math.PI) ** 0.8;
    creak(o, 0.01, T, v, [[1900, 0.0011, 0.7], [3400, 0.0009, 1], [5600, 0.0007, 0.9]], 0.6, r, { jit: 0.04, env: (u) => 0.5 + 0.5 * Math.sin(u * 3.1) });
    puff(o, 0.5, 0.35, 500, 2800, 0.14, r, { rise: 0.4 });
    return o;
  } },
  trinco: { n: 2, lu: -24, f(r) {
    const o = buf(0.8);
    for (const [t, k] of [[0.01, 1], [0.13, 0.8]]) {
      hit(o, t, 0.0012, 3300, 0.9, k, r);
      ring(o, t, r.r(1700, 2100), 0.022, 0.4 * k, r);
      thud(o, t, 210, 0.012, 0.4 * k);
    }
    creak(o, 0.26, 0.22, (u) => 150 + 90 * u, [[980, 0.008, 1], [2100, 0.005, 0.6]], 0.14, r);
    return o;
  } },
  tabua: { n: 2, lu: -22, f(r) {
    const o = buf(1.2);
    creak(o, 0, 0.42, (u) => 40 + 150 * u * u, [[340, 0.03, 1], [790, 0.015, 0.8], [1650, 0.007, 0.5]], 0.55, r);
    wood(o, 0.42, 1, r, { f: 200, snap: 1.4 });
    tear(o, 0.42, 0.12, 16, 0.7, r);
    wood(o, 0.68, 0.45, r, { f: 240, snap: 0.3 });
    return o;
  } },
  dobradica: { n: 2, lu: -24, f(r) {
    const o = buf(1.3), a = r.r(0.9, 1.15);
    creak(o, 0.02, 0.75, (u) => 34 + 60 * Math.sin(u * 2.6), [[520 * a, 0.03, 0.8], [1180 * a, 0.022, 1], [2350 * a, 0.012, 0.5]], 0.55, r, { jit: 0.2 });
    wood(o, 0.82, 0.5, r, { f: 160, snap: 0.3, T: 1.3 });
    return o;
  } },
  chapa: { n: 2, lu: -22, f(r) {
    const o = buf(1.4), f = r.r(210, 260);
    hit(o, 0.01, 0.0015, 2600, 0.9, 0.7, r);
    ring(o, 0.01, 1500, 0.03, 0.3, r);
    creak(o, 0.12, 0.36, (u) => 55 + 90 * u, [[700, 0.03, 1], [1480, 0.02, 0.8], [2900, 0.01, 0.4]], 0.3, r);
    modes(o, 0.5, body(r, f, [1, 1.59, 2.34, 3.42, 4.9, 6.8, 9.7], 0.16, { damp: 0.2, tilt: 0.4 }), 0.5);
    return o;
  } },
  arrasta: { n: 1, lu: -20, f(r) {
    const o = buf(1.7), x = grains(1.3, 90, 1500, 26, r, [[0, 0], [0.12, 1], [0.9, 0.8], [1.28, 0]]);
    mix(o, x, 0, 0.6);
    mix(o, grains(1.3, 1500, 5200, 80, r, [[0, 0], [0.12, 1], [0.9, 0.7], [1.28, 0]]), 0, 0.12);
    thud(o, 1.27, 62, 0.07, 1.4);
    return o;
  } },
  // ---- Pegar coisas ----
  pega: { n: 4, lu: -28, f(r) {
    const o = buf(0.4);
    puff(o, 0, r.r(0.10, 0.15), 800, 4200, 0.2, r, { rise: 0.4 });
    thud(o, 0.09, r.r(170, 220), 0.02, 0.6);
    return o;
  } },
  pegaMetal: { n: 2, lu: -27, f(r) {
    const o = buf(0.6);
    puff(o, 0, 0.12, 900, 4200, 0.12, r, { rise: 0.4 });
    ring(o, 0.07, r.r(1600, 2100), 0.05, 0.5, r);
    ring(o, 0.12, r.r(2100, 2500), 0.03, 0.2, r);
    return o;
  } },
  papel: { n: 3, lu: -28, f(r) {
    const o = buf(0.6);
    mix(o, grains(0.42, 1300, 9000, 60, r, [[0, 0], [0.06, 0.8], [0.15, 0.4], [0.24, 1], [0.40, 0]]), 0, 0.28);
    crackle(o, 0.03, 0.34, 18, 2200, 7000, 0.0012, 0.4, r);
    return o;
  } },
  costura: { n: 2, lu: -28, f(r) {
    const o = buf(0.9);
    for (let i = 0; i < 3; i++) puff(o, 0.02 + i * 0.24, 0.2, 900, 4800, 0.2, r, { rise: 0.65 });
    creak(o, 0.72, 0.12, () => 160, [[1500, 0.004, 1]], 0.1, r);
    return o;
  } },
  // Couro e pele sendo separados
  tiraCouro: { n: 2, lu: -26, f(r) {
    const o = buf(1.0);
    for (const t of [0.02, 0.4]) {
      tear(o, t, 0.3, 50, 0.5, r);
      puff(o, t, 0.3, 600, 3000, 0.16, r, { rise: 0.6 });
    }
    return o;
  } },
  // Entalhar as gravuras: ponta de pedra riscando
  risca: { n: 2, lu: -27, f(r) {
    const o = buf(1.0);
    for (const t of [0.02, 0.33, 0.58]) mix(o, grains(0.24, 1800, 8000, 180, r, [[0, 0], [0.05, 1], [0.22, 0]]), t, 0.3);
    return o;
  } },
};
