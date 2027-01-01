// Veículos: motores a pulso de escape, rodas de aço, madeira e borracha, neve, vela, remo e vento na asa.
import { buf, N, SR, TAU, white, pink, brown, drift, band, shape, mix, wrap, unit, top, modes, dense, strike, hit, puff, bubble, creak, sat, loopify, poisson, whistle } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';

const ruido = (T, a, b, r, src = pink) => loopify(band(src(N(T + 0.9), r), a, b), T, 0.8);
// Tons contínuos em número inteiro de voltas: fecham o laço sem emenda
function zumbe(T, list, r) {
  const o = buf(T);
  for (const [f, k, am = 0, q = 1] of list) {
    const c = Math.round(f * T) / T, p = r.n() * TAU, m = r.n() * TAU;
    for (let i = 0; i < o.length; i++) o[i] += k * Math.sin((TAU * c * i) / SR + p) * (1 - am * (0.5 + 0.5 * Math.sin((TAU * q * i) / o.length + m)));
  }
  return o;
}
const chapa = (o, t, f, T, k, r) => strike(o, t, dense(r, f, 9000, 34, T, { damp: 0.38, tilt: 0.1 }), k, r, { exc: 0.004 });
// Um tempo de escape: estouro curto no cano e no silencioso
function estouro(k, r, corpo, T = 0.16) {
  const y = buf(T);
  hit(y, 0.0006, 0.005, 170, 0.8, k * 0.9, r);
  modes(y, 0.0006, corpo.map(([f, d, a]) => [f * r.r(0.985, 1.015), d, a * k]), 1, { at: 0.0012 });
  return y;
}
// Motor em laço: m estouros em T segundos, com a cadência desigual dos cilindros
function motor(T, m, corpo, r, { cil = 4, var: vr = 0.16, dur } = {}) {
  const o = buf(T), K = Array.from({ length: cil }, () => r.r(0.8, 1.08)), D = Array.from({ length: cil }, () => r.r(-0.05, 0.05));
  for (let i = 0; i < m; i++) wrap(o, estouro(K[i % cil] * r.r(1 - vr, 1), r, corpo, dur), ((i + D[i % cil]) / m) * T);
  return unit(o);
}
const JIPE = [[54, 0.030, 1], [112, 0.022, 0.9], [196, 0.014, 0.62], [372, 0.009, 0.36], [760, 0.005, 0.2]];

export default {
  // ---- Jipe: quatro cilindros de baixa rotação ----
  jipeLento: { loop: 2.4, lu: -24, f(r) {
    const T = 2.4, m = 64, o = motor(T, m, JIPE, r, { var: 0.26 });
    // Tuchos e correia
    for (let i = 0; i < m * 2; i++) {
      const y = buf(0.02);
      hit(y, 0.0004, 0.0012, r.r(1900, 3100), 1.1, r.r(0.4, 1), r);
      wrap(o, y, ((i + 0.3) / (m * 2)) * T, 1.1);
    }
    return mix(o, unit(ruido(T, 120, 1500, r)), 0, 0.26);
  } },
  jipeForte: { loop: 2.4, lu: -21, f(r) {
    const T = 2.4, o = motor(T, 192, JIPE.map(([f, d, a]) => [f * 1.35, d * 0.55, a]), r, { var: 0.14, dur: 0.09 }), w = ruido(T, 260, 2600, r), g = drift(w.length, 40, r, true);
    for (let i = 0; i < w.length; i++) w[i] *= 0.4 + g[i];
    mix(o, unit(w), 0, 0.36);
    // Canto das engrenagens
    return sat(mix(o, unit(zumbe(T, [[640, 1, 0.3, 3], [1280, 0.5, 0.4, 5], [320, 0.6], [1920, 0.2]], r)), 0, 0.10), 1.2);
  } },
  jipePega: { n: 2, lu: -20, f(r, i) {
    const T = 2.6, o = buf(T), t0 = i ? 1.15 : 0.82;
    hit(o, 0.01, 0.004, 900, 0.8, 1.6, r);
    chapa(o, 0.012, 260, 0.02, 0.5, r);
    // Motor de partida lutando contra a compressão
    whistle(o, 0.03, t0, [[0, 210], [0.12, 330, 1], [1, 372]], [[0, 0], [0.05, 1], [0.95, 0.9], [1, 0]], { h: [0.5, 1, 0.7, 0.55, 0.4, 0.25], am: [9.5, 0.55], rough: 0.02, k: 0.55, r });
    for (let t = 0.1; t < t0; t += 0.105) mix(o, estouro(0.5, r, JIPE), t, 0.5);
    // Pega, sobe de giro e assenta
    let t = t0;
    while (t < T - 0.16) {
      const u = (t - t0) / (T - t0), f = u < 0.25 ? 16 + 190 * u : 63 - 40 * Math.min(1, (u - 0.25) / 0.5);
      mix(o, estouro(r.r(0.85, 1.15) * (u < 0.3 ? 1.25 : 1), r, JIPE), t, 1.1);
      t += (1 / f) * r.r(0.94, 1.06);
    }
    return shape(o, [[0, 1], [T - 0.25, 1], [T, 0]]);
  } },
  jipePara: { n: 1, lu: -23, f(r) {
    const T = 1.5, o = buf(T);
    let t = 0.01;
    for (let f = 27; t < 0.85 && f > 7; f *= 0.92) {
      mix(o, estouro(0.4 + f / 40, r, JIPE), t);
      t += 1 / f;
    }
    // Último tranco no chassi
    thud(o, t, 46, 0.06, 0.9);
    for (let i = 0; i < 6; i++) chapa(o, t + r.n() * 0.25, r.l(240, 700), 0.014, 0.18, r);
    for (let i = 0; i < 4; i++) hit(o, t + 0.3 + i * r.r(0.08, 0.14), 0.0014, r.r(2600, 4200), 1.4, 0.3, r);
    return o;
  } },
  jipeBuzina: { n: 1, lu: -16, f(r) {
    const T = 0.95, o = buf(T);
    for (const [f, k] of [[372, 1], [441, 0.85]]) whistle(o, 0.005, T - 0.02, (v) => f * (v < 0.04 ? 0.94 + v * 1.5 : 1), [[0, 0], [0.03, 1], [0.86, 0.95], [1, 0]], { h: [0.35, 0.6, 1, 0.8, 0.9, 0.55, 0.45, 0.4, 0.25, 0.2, 0.12], rough: 0.006, k, r });
    return sat(top(o), 1.8);
  } },
  cambio: { n: 3, lu: -25, f(r) {
    const o = buf(0.6);
    hit(o, 0.01, 0.003, 700, 0.8, 0.9, r);
    creak(o, 0.02, 0.07, () => 230, [[1100, 0.005, 1], [2300, 0.003, 0.6]], 0.25, r);
    thud(o, 0.10, r.r(88, 112), 0.03, 1);
    chapa(o, 0.102, r.r(280, 380), 0.02, 0.8, r);
    hit(o, 0.17, 0.002, 1500, 1, 0.35, r);
    return o;
  } },
  derrapa: { loop: 2.4, lu: -22, f(r) {
    const T = 2.4, o = ruido(T, 260, 3800, r, white), g = drift(o.length, 26, r, true), h = drift(o.length, 90, r, true);
    for (let i = 0; i < o.length; i++) o[i] *= (0.2 + g[i] * 1.2) * (0.5 + h[i]);
    unit(o);
    poisson(T, 34, r, (t) => {
      const y = buf(0.03);
      hit(y, 0.0005, 0.0015, r.l(900, 4200), 1.4, r.r(0.6, 2.2), r);
      wrap(o, y, t);
    });
    return o;
  } },
  // ---- Rodas ----
  rolagem: { loop: 3.2, lu: -27, f(r) {
    const T = 3.2, o = unit(ruido(T, 50, 520, r, brown)), g = drift(o.length, 9, r, true);
    for (let i = 0; i < o.length; i++) o[i] *= 0.5 + g[i];
    mix(o, unit(ruido(T, 700, 3800, r)), 0, 0.22);
    poisson(T, 16, r, (t) => {
      const y = buf(0.03);
      hit(y, 0.0005, 0.002, r.l(700, 3000), 1.2, r.r(0.3, 1.5), r);
      wrap(o, y, t);
    });
    return o;
  } },
  rolamentos: { loop: 2, lu: -21, f(r) {
    // Esferas de aço no trilho, tremendo na madeira
    const T = 2, o = ruido(T, 900, 9000, r, white), n = o.length;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      o[i] *= (0.45 + 0.55 * Math.abs(Math.sin(TAU * 41 * u))) * (0.6 + 0.4 * Math.sin(TAU * 67 * u + 1)) * (0.75 + 0.25 * Math.sin(TAU * 7 * u));
    }
    unit(o);
    mix(o, unit(zumbe(T, [[1870, 1, 0.8, 23], [2935, 0.8, 0.8, 31], [4310, 0.6, 0.9, 41], [6120, 0.35, 0.9, 29]], r)), 0, 0.26);
    mix(o, unit(ruido(T, 90, 420, r, brown)), 0, 0.7);
    poisson(T, 22, r, (t) => {
      const y = buf(0.09);
      strike(y, 0.0005, dense(r, 380, 4200, 10, 0.008, { damp: 0.5, tilt: 0.2 }), r.r(0.4, 1.6), r, { exc: 0.001 });
      wrap(o, y, t);
    });
    return o;
  } },
  desliza: { loop: 3, lu: -25, f(r) {
    const T = 3, o = ruido(T, 520, 6500, r, white), g = drift(o.length, 6, r, true), h = drift(o.length, 120, r, true);
    for (let i = 0; i < o.length; i++) o[i] *= (0.55 + 0.6 * g[i]) * (0.6 + 0.8 * h[i] ** 2);
    unit(o);
    return mix(o, unit(ruido(T, 70, 380, r, brown)), 0, 0.42);
  } },
  rodaMadeira: { loop: 3, lu: -26, f(r) {
    const T = 3, o = unit(ruido(T, 60, 640, r, brown)), y = buf(T);
    // Três voltas por laço: emenda do aro e eixo seco
    for (let k = 0; k < 3; k++) {
      const z = buf(0.9);
      creak(z, 0.02, 0.34, (u) => 34 + 44 * Math.sin(u * Math.PI), [[410, 0.016, 1], [930, 0.009, 0.8], [1720, 0.005, 0.5]], 0.5, r);
      thud(z, 0.42, r.r(110, 140), 0.02, 0.9);
      strike(z, 0.42, [[330, 0.02, 1], [610, 0.014, 0.8], [1150, 0.008, 0.5]], 0.7, r, { exc: 0.002 });
      wrap(y, z, k + r.r(0, 0.05));
    }
    return mix(o, unit(y), 0, 0.75);
  } },
  catraca: { loop: 1, lu: -29, f(r) {
    const o = buf(1);
    for (let i = 0; i < 20; i++) {
      const y = buf(0.05);
      strike(y, 0.0005, [[880, 0.006, 1], [1730, 0.004, 0.8], [3150, 0.002, 0.5]], r.r(0.7, 1), r, { exc: 0.0008 });
      wrap(o, y, i / 20);
    }
    return o;
  } },
  freioMadeira: { loop: 2, lu: -24, f(r) {
    const T = 2, o = unit(ruido(T, 300, 3000, r, white)), y = buf(T);
    for (let k = 0; k < 4; k++) {
      const z = buf(0.7);
      creak(z, 0, 0.62, () => 118, [[520, 0.012, 1], [1240, 0.007, 0.9], [2600, 0.004, 0.5]], 0.6, r, { jit: 0.35, env: () => 1 });
      wrap(y, z, k * 0.5);
    }
    return mix(unit(y), o, 0, 0.6);
  } },
  // ---- Pancadas ----
  metalBate: { n: 3, lu: -15, f(r) {
    const o = buf(1.6);
    thud(o, 0.006, r.r(48, 64), 0.09, 2);
    for (let i = 0; i < 14; i++) chapa(o, 0.006 + r.n() ** 2 * 0.28, r.l(170, 720), r.r(0.012, 0.05), r.r(0.2, 1.1) * (i < 4 ? 1.6 : 1), r);
    creak(o, 0.02, 0.24, (u) => 90 + 160 * (1 - u), [[340, 0.018, 1], [820, 0.012, 1], [1900, 0.006, 0.6]], 0.8, r, { jit: 0.5 });
    crackle(o, 0.05, 0.8, 26, 2400, 9000, 0.0014, 0.6, r);
    return sat(top(o), 1.4);
  } },
  madeiraBate: { n: 3, lu: -18, f(r) {
    const o = buf(0.9);
    thud(o, 0.004, r.r(86, 118), 0.045, 1.6);
    for (let i = 0; i < 7; i++) strike(o, 0.004 + r.n() ** 2 * 0.2, [[r.l(240, 520), 0.028, 1], [r.l(600, 1100), 0.016, 0.8], [r.l(1300, 2600), 0.008, 0.5]], r.r(0.3, 1), r, { exc: 0.002 });
    crackle(o, 0.01, 0.3, 12, 1500, 6000, 0.0012, 0.5, r);
    return o;
  } },
  // Campainha de latão: duas batidas do martelinho num sino pequeno
  campainha: { n: 2, lu: -19, f(r) {
    const o = buf(1.9), f = r.r(2050, 2210), M = [[f, 0.42, 1], [f * 1.0036, 0.40, 0.7], [f * 2.41, 0.20, 0.62], [f * 2.43, 0.19, 0.4], [f * 3.94, 0.09, 0.4], [f * 5.72, 0.045, 0.24]];
    for (const [t, k] of [[0.004, 0.8], [0.105, 1], [0.235, 0.7]]) {
      hit(o, t, 0.0008, 5200, 1.2, 0.8 * k, r);
      modes(o, t, M.map(([a, d, g]) => [a, d, g * r.r(0.85, 1.1)]), k, { at: 0.0006 });
      strike(o, t, [[760, 0.006, 1], [1480, 0.004, 0.6]], 0.25 * k, r, { exc: 0.001 });
    }
    return o;
  } },
  // Corda correndo no moitão e o pano subindo pelo mastro
  icaVela: { n: 2, lu: -23, f(r) {
    const o = buf(1.7);
    for (let i = 0; i < 4; i++) {
      const t = 0.03 + i * 0.29 + r.r(-0.02, 0.02);
      mix(o, grains(0.22, 700, 5200, 60, r, [[0, 0], [0.04, 1], [0.15, 0.7], [0.22, 0]]), t, 0.5);
      puff(o, t + 0.05, 0.22, 240, 2600, r.r(0.45, 0.8), r, { rise: 0.35 });
      creak(o, t + 0.02, 0.16, (u) => 70 + 60 * u, [[560, 0.010, 1], [1320, 0.006, 0.7]], 0.3, r);
    }
    thud(o, 1.26, 104, 0.04, 0.8);
    puff(o, 1.24, 0.34, 180, 1900, 0.7, r, { rise: 0.3 });
    return o;
  } },
  // ---- Vela, remo, casco e âncora ----
  velaPano: { loop: 3.2, lu: -24, f(r) {
    const T = 3.2, o = ruido(T, 110, 2400, r), n = o.length, g = drift(n, 7, r, true);
    for (let i = 0; i < n; i++) o[i] *= 0.12 + g[i] ** 2 * (0.5 + 0.5 * Math.sin((TAU * 21 * i) / n)) * 2.2;
    unit(o);
    for (let i = 0; i < 21; i++) {
      const y = buf(0.14);
      hit(y, 0.001, 0.006, r.r(260, 700), 0.8, r.r(0.6, 1.8), r);
      puff(y, 0.002, 0.10, 300, 3600, r.r(0.2, 0.7), r, { rise: 0.1 });
      wrap(o, y, ((i + r.r(-0.2, 0.2) + 1) / 21) * T * 0.98);
    }
    return o;
  } },
  velaEnche: { n: 2, lu: -21, f(r) {
    const o = buf(1.1);
    puff(o, 0, 0.42, 160, 1500, 0.7, r, { rise: 0.7 });
    thud(o, 0.34, r.r(66, 84), 0.07, 1.5);
    hit(o, 0.345, 0.012, 420, 0.7, 1.6, r);
    creak(o, 0.36, 0.5, () => 46, [[300, 0.02, 1], [720, 0.012, 0.7]], 0.28, r);
    return o;
  } },
  remada: { n: 4, lu: -23, f(r) {
    const o = buf(1.3), k = r.r(0.85, 1.1);
    hit(o, 0.01, 0.006, 620 * k, 0.8, 0.8, r);
    puff(o, 0.012, 0.16, 500, 5200, 0.6, r, { rise: 0.12 });
    puff(o, 0.10, 0.55, 220, 1700, 0.5, r, { rise: 0.4 });
    for (let i = 0; i < 26; i++) bubble(o, 0.06 + r.n() * 0.5, r.l(2.2, 9), r.r(0.05, 0.26), 0.12);
    for (let i = 0; i < 9; i++) bubble(o, 0.66 + r.n() ** 1.4 * 0.5, r.l(1.2, 3.2), r.r(0.04, 0.16), 0.2);
    return o;
  } },
  cascoAgua: { loop: 4, lu: -27, f(r) {
    const T = 4, o = ruido(T, 260, 3600, r), g = drift(o.length, 3.4, r, true);
    for (let i = 0; i < o.length; i++) o[i] *= 0.3 + g[i] * 1.1;
    unit(o);
    poisson(T, 60, r, (t) => bubble(o, t, r.l(1.6, 8), r.r(0.1, 0.9), 0.12, true));
    return mix(o, unit(ruido(T, 70, 300, r, brown)), 0, 0.4);
  } },
  ancora: { n: 1, lu: -20, f(r) {
    const o = buf(2.6);
    // Corda corre na borda e a pedra afunda
    mix(o, grains(0.5, 500, 4200, 40, r, [[0, 0], [0.05, 1], [0.4, 0.8], [0.5, 0]]), 0, 0.35);
    thud(o, 0.34, 70, 0.06, 1.8);
    puff(o, 0.34, 0.5, 260, 5200, 1.3, r, { rise: 0.08 });
    for (let i = 0; i < 60; i++) bubble(o, 0.42 + r.n() ** 1.5 * 1.6, r.l(2, 12), r.r(0.08, 0.5), 0.1);
    return o;
  } },
  puxaPartida: { n: 1, lu: -20, f(r) {
    const T = 2.4, o = buf(T), P = [[96, 0.012, 1], [212, 0.010, 0.8], [430, 0.007, 0.5], [910, 0.004, 0.35]];
    // Cordinha, meia volta em falso, e pega
    for (const [t, k] of [[0.02, 0.5], [0.62, 0.8]]) {
      whistle(o, t, 0.34, [[0, 90], [0.5, 240, 1], [1, 110]], [[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]], { h: [0.7, 1, 0.6, 0.4, 0.3], rough: 0.03, k: 0.35 * k, r });
      for (let i = 0; i < 5; i++) mix(o, estouro(0.4 * k, r, P, 0.08), t + 0.05 + i * 0.055);
    }
    let t = 0.98;
    while (t < T - 0.1) {
      const u = (t - 0.98) / (T - 0.98);
      mix(o, estouro(r.r(0.85, 1.1), r, P, 0.08), t);
      t += 1 / (24 + 34 * Math.min(1, u * 2.4)) * r.r(0.95, 1.05);
    }
    return shape(o, [[0, 1], [T - 0.3, 1], [T, 0]]);
  } },
  // ---- Ar ----
  asaVento: { loop: 5, lu: -25, f(r) {
    const T = 5, n = N(T), g = drift(n, 1.6, r, true), o = unit(ruido(T, 160, 1500, r));
    for (let i = 0; i < n; i++) o[i] *= 0.6 + g[i] * 0.7;
    mix(o, unit(ruido(T, 1800, 6500, r, white)), 0, 0.20);
    // Cabos de aço cantando
    return mix(o, unit(zumbe(T, [[612, 1, 0.9, 7], [734, 0.7, 0.9, 5], [1224, 0.3, 0.9, 11]], r)), 0, 0.10);
  } },
  doisTempos: { loop: 2, lu: -21, f(r) {
    const T = 2, n = N(T), o = motor(T, 240, [[148, 0.010, 1], [296, 0.007, 0.9], [590, 0.005, 0.7], [1180, 0.003, 0.5], [2300, 0.0015, 0.3]], r, { cil: 2, var: 0.12, dur: 0.05 }), w = ruido(T, 220, 3000, r);
    // Pás da hélice batendo o ar
    for (let i = 0; i < n; i++) w[i] *= 0.25 + (0.5 + 0.5 * Math.sin((TAU * 93 * i) / n)) ** 3 * 1.6;
    return sat(mix(o, unit(w), 0, 0.62), 1.3);
  } },
  chamaBalao: { loop: 2.6, lu: -21, f(r) {
    const T = 2.6, o = ruido(T, 90, 900, r, brown), g = drift(o.length, 11, r, true), y = ruido(T, 900, 5200, r, white), h = drift(o.length, 34, r, true);
    for (let i = 0; i < o.length; i++) {
      o[i] *= 0.4 + g[i];
      y[i] *= 0.2 + h[i] ** 2;
    }
    unit(o);
    mix(o, unit(y), 0, 0.42);
    poisson(T, 10, r, (t) => {
      const z = buf(0.05);
      hit(z, 0.0005, 0.002, r.l(700, 3600), 1.4, r.r(1, 3.4), r);
      wrap(o, z, t);
    });
    return o;
  } },
};
