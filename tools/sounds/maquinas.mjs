// Máquinas: o voo 417 por dentro e por fora, a queda, o navio, o bote, o farol e as peças do rádio.
import { buf, N, SR, TAU, white, pink, brown, drift, band, bp, lp, hp, svf, env, shape, gain, mix, wrap, unit, top, modes, body, dense, strike, hit, puff, bubble, poisson, creak, sat, lerp, clamp, loopify, mul, tail, whistle } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';

const loopNoise = (T, a, b, r, src = pink) => loopify(band(src(N(T + 0.9), r), a, b), T, 0.8);
// Tons contínuos em número inteiro de voltas: fecham o laço sem emenda
function hum(T, list, r) {
  const o = buf(T);
  for (const [f, k, am = 0, q = 1] of list) {
    const c = Math.round(f * T) / T, p = r.n() * TAU, m = r.n() * TAU;
    for (let i = 0; i < o.length; i++) o[i] += k * Math.sin((TAU * c * i) / SR + p) * (1 - am * (0.5 + 0.5 * Math.sin((TAU * q * i) / o.length + m)));
  }
  return o;
}
const plate = (o, t, f, T, k, r) => strike(o, t, dense(r, f, 9000, 40, T, { damp: 0.38, tilt: 0.1 }), k, r, { exc: 0.004 });
// Chapa rasgando: atrito violento em corpo de metal
const rip = (o, t, T, f, k, r) => creak(o, t, T, (u) => 60 + 240 * Math.sin(u * Math.PI) + 90 * r.n(), [[f, 0.02, 1], [f * 1.7, 0.014, 1], [f * 2.9, 0.008, 0.8], [f * 4.6, 0.005, 0.5]], k, r, { jit: 0.6 });

export default {
  // ---- Voo 417 ----
  cabine: { loop: 12, lu: -25, f(r) {
    const T = 12, o = unit(loopNoise(T, 45, 260, r, brown));
    mix(o, unit(loopNoise(T, 260, 1500, r)), 0, 0.42);
    mix(o, unit(loopNoise(T, 2200, 7000, r, white)), 0, 0.09);
    mix(o, unit(hum(T, [[88, 1, 0.3, 5], [89.25, 0.8, 0.2, 3], [176, 0.5, 0.4, 7], [178.5, 0.4], [264, 0.25, 0.5, 4], [352, 0.14]], r)), 0, 0.5);
    return o;
  } },
  cockpit: { loop: 10, lu: -24, f(r) {
    const T = 10, o = unit(loopNoise(T, 60, 420, r)), g = drift(o.length, 1.4, r, true);
    mix(o, unit(mul(loopNoise(T, 420, 3200, r), g, 0.5, 0.8)), 0, 0.55);
    mix(o, unit(hum(T, [[400, 1, 0.1, 9], [800, 0.4], [1200, 0.2], [92, 1.4, 0.4, 5], [184, 0.7]], r)), 0, 0.30);
    return o;
  } },
  // Turbinas em agonia passando perto
  aviaoFora: { n: 1, lu: -17, f(r) {
    const T = 6.4, n = N(T), o = buf(T), dop = (t) => 1.12 - 0.24 / (1 + Math.exp(-(t - 2.7) * 2.2)), g = drift(n, 8, r);
    mix(o, shape(unit(band(pink(n, r), 70, 900)), [[0, 0.1], [2.5, 1, 1], [3.6, 0.8], [T, 0.05, -0.8]]), 0, 1);
    const z = svf(white(n, r), (t) => 1500 * dop(t), 0.9);
    mix(o, shape(unit(z), [[0, 0.05], [2.6, 1, 1.5], [4, 0.5], [T, 0]]), 0, 0.4);
    const w = buf(T);
    for (const [f, k] of [[1840, 0.6], [2260, 0.4], [920, 0.5], [3680, 0.2]]) whistle(w, 0, T, (v) => f * dop(v * T) * (1 - 0.06 * v) * (1 + 0.02 * g[Math.min(n - 1, (v * n) | 0)]), [[0, 0.05], [0.4, 1, 1], [0.6, 0.5], [1, 0.02]], { h: [1, 0.4], k, r, rough: 0.02 });
    mix(o, unit(w), 0, 0.42);
    // Estouros do compressor
    for (const t of [0.7, 1.5, 2.5, 3.1, 4.0, 5.1]) thud(o, t, r.r(60, 80), 0.05, 2.2), hit(o, t, 0.02, 420, 0.7, 2, r);
    return sat(top(o), 1.5);
  } },
  turbulencia: { n: 3, lu: -21, f(r) {
    const o = buf(1.8);
    thud(o, 0.01, 58, 0.09, 1.4);
    for (let i = 0; i < 16; i++) {
      const t = 0.02 + r.n() ** 1.3 * 1.1, k = 1 - t * 0.7;
      plate(o, t, r.l(220, 700), r.r(0.008, 0.022), 0.25 * k * r.r(0.3, 1), r);
      hit(o, t, 0.003, r.r(700, 2200), 0.9, 0.5 * k * r.r(0.3, 1), r);
    }
    creak(o, 0.1, 0.8, (u) => 60 + 80 * Math.sin(u * 3), [[420, 0.02, 1], [960, 0.01, 0.8], [1900, 0.006, 0.5]], 0.45, r);
    return o;
  } },
  sinal: { n: 1, lu: -24, f(r) {
    const o = buf(2.4);
    for (const [t, f] of [[0.01, 659.25], [0.42, 523.25]]) modes(o, t, [[f, 0.42, 1], [f * 2, 0.26, 0.35], [f * 3.01, 0.14, 0.18], [f * 4.2, 0.06, 0.1]], 0.7, { at: 0.002 });
    return o;
  } },
  mascaras: { n: 1, lu: -21, f(r) {
    const o = buf(1.9);
    for (let i = 0; i < 14; i++) {
      const t = 0.01 + r.n() ** 1.4 * 0.5, k = r.r(0.25, 1);
      strike(o, t, dense(r, r.r(520, 800), 7500, 18, 0.012, { damp: 0.5, tilt: 0.15 }), 0.5 * k, r, { exc: 0.002 });
      for (let j = 1; j < 4; j++) hit(o, t + j * r.r(0.05, 0.09), 0.0016, r.r(1500, 3800), 1, k * 0.4 * 0.6 ** j, r);
    }
    puff(o, 0.05, 1.2, 1400, 6500, 0.10, r, { rise: 0.3 });
    return o;
  } },
  alarme: { loop: 2, lu: -24, f(r) {
    const o = buf(2), n = o.length;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const t = (i / SR) % 1, on = t < 0.36 ? 760 : t >= 0.46 && t < 0.82 ? 570 : 0, e = on ? Math.min(1, (t < 0.4 ? t : t - 0.46) / 0.008, ((t < 0.4 ? 0.36 : 0.82) - t) / 0.02) : 0;
      p += (TAU * (on || 570)) / SR;
      o[i] = e * (Math.sin(p) + 0.45 * Math.sin(3 * p) + 0.25 * Math.sin(5 * p) + 0.12 * Math.sin(7 * p));
    }
    return bp(o, 1500, 0.35);
  } },
  desliga: { n: 1, lu: -20, f(r) {
    const T = 3, o = buf(T);
    hit(o, 0.01, 0.004, 900, 0.7, 1.6, r);
    plate(o, 0.012, 260, 0.03, 0.6, r);
    whistle(o, 0.03, 2.7, [[0, 400], [0.25, 310, -1], [1, 46, -1.6]], [[0, 0], [0.01, 1], [0.6, 0.5], [1, 0]], { h: [1, 0.7, 0.55, 0.35, 0.25, 0.15], k: 0.6, r });
    hit(o, 0.42, 0.003, 1500, 0.8, 0.8, r);
    hit(o, 0.55, 0.003, 1100, 0.8, 0.6, r);
    return o;
  } },
  liga: { n: 1, lu: -21, f(r) {
    const T = 3.2, o = buf(T);
    hit(o, 0.01, 0.005, 760, 0.7, 1.8, r);
    plate(o, 0.012, 210, 0.05, 0.8, r);
    whistle(o, 0.12, 3, [[0, 48], [0.4, 100, -1], [1, 120]], [[0, 0], [0.3, 1], [0.8, 0.6], [1, 0]], { h: [0.8, 1, 0.6, 0.5, 0.3, 0.3, 0.15], k: 0.6, r, rough: 0.01 });
    mix(o, shape(unit(svf(white(N(1.4), r), env([[0, 900], [1.3, 5200, 1]]), 3)), [[0, 0], [0.5, 0.5], [1.2, 1], [1.4, 0]]), 0.25, 0.14);
    return o;
  } },
  // A queda: primeiro toque, depois o golpe
  queda: { n: 2, lu: -10, f(r, i) {
    const T = i ? 5.2 : 4, o = buf(T), n = N(T);
    modes(o, 0.004, [[33, 0.5, 1.6], [49, 0.36, 1.3], [74, 0.24, 1], [118, 0.15, 0.8]], i ? 1.6 : 1, { bend: 0.6, at: 0.004 });
    unit(o, 0.9);
    const L = shape(unit(band(pink(n, r), 90, 2200)), [[0, 0], [0.01, 1], [0.5, 0.75, -1], [1.7, 0.4], [T, 0, -1.6]]);
    mix(o, L, 0, 1);
    for (let k = 0; k < (i ? 5 : 3); k++) rip(o, 0.05 + k * r.r(0.3, 0.6), r.r(0.5, 1.2), r.l(260, 720), r.r(0.9, 2), r);
    for (let k = 0; k < 40; k++) plate(o, r.n() ** 1.5 * T * 0.7, r.l(160, 900), r.r(0.01, 0.07), r.r(0.1, 0.8) * (k < 6 ? 1.6 : 1), r);
    crackle(o, 0.05, 2.4, 120, 1800, 8000, 0.0016, 1.1, r);
    mix(o, shape(unit(band(white(n, r), 1500, 9000)), [[0, 0], [0.15, 0.7], [1.6, 0.9], [T, 0, -1]]), 0, i ? 0.28 : 0.4);
    return sat(top(o), 3.2);
  } },
  aguaInvade: { n: 1, lu: -16, f(r) {
    const T = 5.4, o = buf(T), n = N(T), g = drift(n, 6, r), x = band(pink(n, r), 160, 3600);
    for (let i = 0; i < n; i++) x[i] *= 0.45 + 0.8 * g[i];
    mix(o, shape(unit(x), [[0, 0], [0.25, 1], [1.8, 0.8], [T, 0, -1]]), 0, 1);
    for (let i = 0; i < 260; i++) bubble(o, r.n() ** 0.8 * T * 0.92, r.l(1.4, 18), r.r(0.1, 1.2), 0.35);
    mix(o, shape(unit(lp(brown(n, r), 120)), [[0, 0], [0.3, 1], [T, 0, -1]]), 0, 0.7);
    return o;
  } },
  // Acordar na areia: ouvido zunindo, tudo longe
  zumbido: { n: 1, lu: -31, f(r) {
    const T = 8, o = buf(T);
    whistle(o, 0, T, [[0, 3180], [1, 3150]], [[0, 0], [0.06, 1], [0.35, 0.7], [1, 0, -1.4]], { h: [1, 0.05], k: 0.8, r });
    whistle(o, 0, T, [[0, 4760], [1, 4740]], [[0, 0], [0.05, 0.5], [0.6, 0.1], [1, 0]], { k: 0.5, r });
    for (let i = 0; i < 9; i++) for (const [d, k] of [[0, 1], [0.24, 0.6]]) thud(o, 0.3 + i * 0.82 + d, 54, 0.05, 1.7 * k * (1 - i * 0.09));
    return o;
  } },
  coracao: { n: 1, lu: -24, f(r) {
    const o = buf(0.6);
    for (const [t, f, k] of [[0.004, 58, 1], [0.21, 68, 0.65]]) modes(o, t, [[f, 0.045, k * 0.7], [f * 2, 0.036, k * 0.7], [f * 3.2, 0.030, k * 0.6], [f * 5.4, 0.022, k * 0.5]], 1, { bend: 0.5, at: 0.005 }), hit(o, t, 0.014, 330, 0.8, k * 0.8, r);
    return o;
  } },
  // ---- Resgate ----
  bote: { loop: 3, lu: -22, f(r) {
    // Quatro tempos: pulsos de escape que saem por baixo da água
    const T = 3, o = buf(T), m = 129, n = o.length;
    for (let i = 0; i < m; i++) {
      const y = buf(0.09), k = r.r(0.75, 1) * (i % 2 ? 0.86 : 1);
      hit(y, 0.0005, 0.006, 190, 0.8, k, r);
      modes(y, 0.0005, [[96, 0.012, k], [212, 0.010, k * 0.8], [430, 0.007, k * 0.5], [910, 0.004, k * 0.35]], 0.8);
      wrap(o, y, (i / m) * T);
    }
    unit(o);
    const g = drift(n, 9, r, true), w = loopNoise(T, 300, 2600, r);
    for (let i = 0; i < n; i++) w[i] *= 0.4 + g[i];
    mix(o, unit(w), 0, 0.4);
    return mix(o, unit(hum(T, [[1290, 1, 0.3, 2], [1935, 0.5], [2580, 0.3]], r)), 0, 0.09);
  } },
  navio: { loop: 7, lu: -25, f(r) {
    const T = 7, o = buf(T), m = 63;
    for (let i = 0; i < m; i++) {
      const y = buf(0.4), k = r.r(0.8, 1);
      modes(y, 0.001, [[52, 0.05, k], [87, 0.04, k * 0.9], [163, 0.026, k * 0.7], [310, 0.015, k * 0.45], [640, 0.008, k * 0.25]], 1, { at: 0.003 });
      hit(y, 0.001, 0.012, 240, 0.8, 0.4 * k, r);
      wrap(o, y, (i / m) * T);
    }
    unit(o);
    mix(o, unit(loopNoise(T, 60, 700, r)), 0, 0.5);
    return mix(o, unit(hum(T, [[60, 1], [120, 0.7, 0.2, 3], [240, 0.3], [360, 0.2]], r)), 0, 0.3);
  } },
  buzina: { n: 1, lu: -15, f(r) {
    // Duas trompas grandes, quase em terça, e o eco no mar
    const T = 3.6, o = buf(T + 0.1), n = N(T), g = drift(n, 7, r);
    for (const [f, k] of [[110, 1], [138.6, 0.8], [220.4, 0.25]]) whistle(o, 0.01, T, (v) => f * (v < 0.06 ? 0.9 + v * 1.66 : 1) * (0.998 + 0.004 * g[Math.min(n - 1, (v * n) | 0)]), [[0, 0], [0.06, 1], [0.86, 0.95], [1, 0]], { h: [0.7, 1, 0.9, 0.7, 0.55, 0.4, 0.32, 0.22, 0.16, 0.1], k, r });
    unit(o);
    mix(o, shape(unit(band(pink(n, r), 200, 2200)), [[0, 0], [0.1, 1], [T - 0.4, 0.8], [T, 0]]), 0, 0.12);
    return tail(sat(top(o), 1.5), 3, 0.42, r, { lp: 1100, taps: 60, pre: 0.16 });
  } },
  // ---- Farol e peças ----
  farol: { loop: 6, lu: -31, f(r) {
    const T = 6, o = unit(hum(T, [[60, 0.6], [120, 1, 0.2, 5], [180, 0.4], [240, 0.5, 0.3, 7], [360, 0.25], [600, 0.12]], r));
    for (let i = 0; i < 24; i++) {
      const y = buf(0.08);
      strike(y, 0.001, dense(r, 700, 5200, 10, 0.008, { damp: 0.4, tilt: 0.2 }), i % 6 ? 1.6 : 3.4, r, { exc: 0.001 });
      wrap(o, y, (i / 24) * T);
    }
    return mix(o, unit(loopNoise(T, 180, 900, r)), 0, 0.25);
  } },
  chave: { n: 2, lu: -22, f(r) {
    const o = buf(0.9);
    creak(o, 0, 0.14, () => 120, [[900, 0.01, 1], [2100, 0.006, 0.7]], 0.3, r);
    hit(o, 0.15, 0.003, 1500, 0.7, 1.4, r);
    plate(o, 0.15, 240, 0.03, 0.9, r);
    for (let i = 0; i < 9; i++) hit(o, 0.155 + r.n() * 0.12, 0.0008, r.r(3000, 7500), 0.9, r.r(0.2, 0.8), r);
    return o;
  } },
  instala: { n: 2, lu: -22, f(r) {
    const o = buf(1.3);
    mix(o, grains(0.4, 500, 4200, 90, r, [[0, 0], [0.1, 0.8], [0.32, 1], [0.39, 0]]), 0, 0.2);
    hit(o, 0.40, 0.004, 1100, 0.8, 1.2, r);
    plate(o, 0.40, 330, 0.02, 0.7, r);
    for (let i = 0; i < 6; i++) hit(o, 0.62 + i * 0.055, 0.0014, 2300, 1.1, 0.5, r);
    hit(o, 1.0, 0.003, 900, 0.8, 0.9, r);
    return o;
  } },
  sinalizador: { n: 1, lu: -20, f(r) {
    const o = buf(3.4), n = N(3.2), g = drift(n, 34, r), x = band(white(n, r), 700, 8000);
    hit(o, 0.01, 0.01, 520, 0.7, 2, r);
    for (let i = 0; i < n; i++) x[i] *= 0.4 + g[i] * 0.9;
    mix(o, shape(unit(x), [[0, 0], [0.04, 1], [0.5, 0.6], [2.4, 0.4], [3.2, 0]]), 0.02, 0.5);
    for (let i = 0; i < 40; i++) hit(o, 0.05 + r.n() * 2.8, 0.0012, r.l(1500, 7000), 1, r.r(0.1, 0.8), r);
    return o;
  } },
};
