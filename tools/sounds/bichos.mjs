// Vozes da fauna: insetos, sapos, aves de dia e de noite, morcegos e os animais da ilha.
import { buf, N, SR, TAU, white, drift, band, bp, lp, svf, env, shape, mix, wrap, unit, top, modes, dense, strike, hit, puff, bubble, sat, lerp, loopify, tail, whistle, voice } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';

// Um grilo: canto de alguns pulsos, repetido em ritmo quase constante
function cricket(o, f, k, per, pulses, rate, r, wd = 0.013) {
  const T = o.length / SR, m = Math.round(T * rate), n = N(wd);
  for (let c = 0; c < m; c++) {
    const t0 = ((c + r.r(-0.06, 0.06)) / m) * T, kk = k * r.r(0.7, 1);
    for (let i = 0; i < pulses; i++) {
      const y = new Float64Array(n), fr = f * (1 - 0.009 * Math.min(i, 3));
      let p = 0;
      for (let j = 0; j < n; j++) {
        p += (TAU * fr * (1 - 0.02 * (j / n))) / SR;
        y[j] = Math.sin(p) * Math.sin((j / n) * Math.PI) ** 1.4;
      }
      wrap(o, y, t0 + i * per, kk * (0.6 + 0.4 * (i / pulses)));
    }
  }
}
// Frase de assobios: lista de [início, duração, f0, f1, (força), (meio)]
function phrase(o, list, r, h = [1, 0.10, 0.03]) {
  for (const [t, d, a, b, k = 1, c] of list) {
    const f = c ? [[0, a], [0.5, c], [1, b]] : [[0, a], [1, b]];
    whistle(o, t, d, f, [[0, 0], [0.12, 1], [0.7, 0.8], [1, 0]], { h, r, rough: 0.012, k });
  }
  return o;
}
const far = (x, r, k = 0.32, T = 0.9, f = 3600) => tail(x, T, k, r, { lp: f, pre: 0.02, taps: 60 });

// Bater de asas: cada batida empurra ar
function wings(T, rate, a, b, r, o = {}) {
  const x = buf(T), m = Math.floor(T * rate);
  for (let i = 0; i < m; i++) {
    const u = i / m, k = (o.env || ((v) => 1 - v * 0.7))(u);
    puff(x, i / rate + r.r(-0.004, 0.004), (o.d ?? 0.62) / rate, a * r.r(0.85, 1.2), b * r.r(0.85, 1.2), 0.3 * k, r, { rise: 0.35 });
  }
  return x;
}
// Fungado: ar pelo focinho
const snort = (o, t, d, f, k, r) => {
  const n = N(d), x = svf(white(n, r), env([[0, f * 1.3], [d, f * 0.7]]), 1.6), y = band(white(n, r), f * 1.8, f * 5), g = drift(n, 60, r);
  for (let i = 0; i < n; i++) x[i] = (x[i] * 2 + y[i] * 0.4) * (0.5 + g[i]);
  return mix(o, shape(unit(x), [[0, 0], [d * 0.12, 1], [d * 0.5, 0.6], [d, 0]]), t, k);
};
const say = (o, t, T, opt, k = 1) => mix(o, unit(voice(T, opt)), t, k);

export default {
  // ---- Insetos ----
  grilos: { loop: 10, lu: -36, f(r) {
    const o = buf(10);
    cricket(o, 4180, 0.8, 0.030, 4, 2.3, r);
    cricket(o, 4460, 0.45, 0.031, 3, 2.7, r);
    cricket(o, 4870, 0.30, 0.028, 4, 1.9, r);
    cricket(o, 5230, 0.16, 0.033, 3, 3.1, r);
    cricket(o, 2960, 0.16, 0.026, 60, 0.3, r, 0.016);
    cricket(o, 6420, 0.10, 0.018, 90, 0.2, r, 0.010);
    return tailLoop(o, r, 0.25);
  } },
  cigarras: { loop: 14, lu: -37, f(r) {
    const T = 14, n = N(T), o = buf(T);
    for (const [f, am, k, s] of [[4700, 118, 1, 2], [5900, 141, 0.6, 3], [7300, 163, 0.3, 1]]) {
      const c = Math.round(am * T) / T, x = loopify(bp(white(N(T + 0.9), r), f, 9), T, 0.8), ph = r.n() * TAU;
      for (let i = 0; i < n; i++) {
        const t = i / SR, sw = (0.5 + 0.5 * Math.sin((TAU * s * t) / T + ph)) ** 1.5;
        x[i] *= (0.15 + 0.85 * (0.5 + 0.5 * Math.sin(TAU * c * t)) ** 2.5) * (0.12 + sw);
      }
      mix(o, unit(x), 0, k);
    }
    return o;
  } },
  insetos: { loop: 11, lu: -39, f(r) {
    const T = 11, o = buf(T);
    cricket(o, 5600, 0.5, 0.021, 26, 0.55, r, 0.010);
    cricket(o, 7300, 0.3, 0.014, 34, 0.45, r, 0.007);
    cricket(o, 3650, 0.26, 0.045, 7, 0.8, r, 0.02);
    cricket(o, 8800, 0.18, 0.012, 50, 0.36, r, 0.006);
    unit(o);
    return mix(o, unit(loopify(bp(white(N(T + 0.9), r), 6400, 3), T, 0.8)), 0, 0.25);
  } },
  // ---- Sapos ----
  sapoCururu: { n: 2, lu: -31, f(r) {
    const T = r.r(2.2, 3), o = buf(T + 0.2), f = r.r(560, 660), q = r.r(15, 18);
    for (let i = 0; i < T * q; i++) {
      const u = i / (T * q), k = Math.min(1, u * 5) * Math.min(1, (1 - u) * 7);
      whistle(o, i / q, 0.045, [[0, f * 0.94], [0.5, f], [1, f * 0.95]], [[0, 0], [0.2, 1], [1, 0, -1.5]], { h: [1, 0.3, 0.12], r, k: k * r.r(0.85, 1) });
    }
    return far(o, r, 0.25, 0.6, 2500);
  } },
  sapoMartelo: { n: 2, lu: -31, f(r) {
    const o = buf(0.5), f = r.r(1080, 1260);
    modes(o, 0.003, [[f, 0.035, 1], [f * 1.02, 0.026, 0.6], [f * 2.02, 0.016, 0.35], [f * 3.1, 0.008, 0.2]], 1, { at: 0.0015 });
    hit(o, 0.003, 0.002, f * 2, 1, 0.3, r);
    return far(o, r, 0.35, 0.8, 2600);
  } },
  perereca: { n: 3, lu: -33, f(r) {
    const o = buf(0.7), f = r.r(2350, 3100), m = 2 + ((r.n() * 3) | 0);
    for (let j = 0; j < m; j++) for (let i = 0; i < 9; i++)
      whistle(o, j * 0.17 + i * 0.0085, 0.0075, [[0, f * (0.92 + i * 0.012)], [1, f * (0.93 + i * 0.012)]], [[0, 0], [0.3, 1], [1, 0]], { h: [1, 0.25], r, k: Math.sin(((i + 1) / 10) * Math.PI) });
    return far(o, r, 0.25, 0.6, 3600);
  } },
  ra: { n: 2, lu: -31, f(r) {
    const o = buf(0.6), f = r.r(82, 104);
    say(o, 0.01, 0.34, { r, f0: [[0, f * 0.85], [0.1, f], [0.34, f * 0.9]], amp: [[0, 0], [0.05, 1], [0.26, 0.8], [0.34, 0]], form: [[480, 90, 1], [1150, 160, 0.9], [2200, 260, 0.35]], air: 0.12, jit: 0.02, buzz: 20 });
    return far(o, r, 0.25, 0.6, 2300);
  } },
  // ---- Aves da mata, de dia ----
  sabia: { n: 4, lu: -32, f(r) {
    const o = buf(3.4);
    let t = 0.02;
    const m = 6 + ((r.n() * 3) | 0), base = r.r(1650, 1950);
    for (let i = 0; i < m && t < 2.9; i++) {
      const d = r.pick([0.13, 0.18, 0.24, 0.32]), a = base * r.pick([1, 1.12, 1.26, 1.33, 1.5]), b = a * r.pick([0.84, 0.92, 1.1, 1.22]);
      phrase(o, [[t, d, a, b, r.r(0.7, 1), r.n() < 0.5 ? a * r.r(1.08, 1.25) : 0]], r);
      if (r.n() < 0.3) phrase(o, [[t + d + 0.02, 0.05, a * 1.6, a * 1.5, 0.5], [t + d + 0.09, 0.05, a * 1.55, a * 1.45, 0.4]], r);
      t += d + r.r(0.06, 0.2);
    }
    return far(o, r);
  } },
  bemtevi: { n: 2, lu: -31, f(r) {
    const o = buf(1.2), k = r.r(0.95, 1.06), H = [0.8, 0.5, 0.35, 0.12];
    phrase(o, [[0.01, 0.17, 2150 * k, 2020 * k, 0.8, 2420 * k], [0.23, 0.09, 2450 * k, 2600 * k, 0.6], [0.36, 0.36, 2700 * k, 1950 * k, 1, 3250 * k]], r, H);
    return far(o, r, 0.26);
  } },
  araponga: { n: 2, lu: -29, f(r) {
    // Bigorna no alto da copa
    const o = buf(1.4), f = r.r(2150, 2350);
    modes(o, 0.003, [[f, 0.075, 1], [f * 1.006, 0.06, 0.7], [f * 1.52, 0.045, 0.5], [f * 2.03, 0.05, 0.55], [f * 2.71, 0.03, 0.4], [f * 3.4, 0.02, 0.25]], 1, { at: 0.0012 });
    hit(o, 0.003, 0.004, f * 1.5, 1.2, 0.7, r);
    return far(o, r, 0.5, 1.6, 4600);
  } },
  tie: { n: 3, lu: -34, f(r) {
    const o = buf(1.6), f = r.r(3500, 4600), m = 10 + ((r.n() * 8) | 0), q = r.r(11, 16);
    for (let i = 0; i < m; i++) phrase(o, [[i / q, 0.045, f * (1.12 - i * 0.008), f * (0.86 - i * 0.006), Math.min(1, (i + 2) / 5) * (1 - (i / m) * 0.4)]], r, [1, 0.06]);
    return far(o, r, 0.24);
  } },
  juriti: { n: 2, lu: -33, f(r) {
    const o = buf(1.9), f = r.r(415, 470);
    phrase(o, [[0.02, 0.26, f * 0.96, f, 0.5], [0.42, 1.05, f * 1.05, f * 0.93, 1, f * 1.03]], r, [1, 0.06, 0.02]);
    return far(o, r, 0.3, 1, 1800);
  } },
  tucano: { n: 2, lu: -33, f(r) {
    const o = buf(1.9);
    for (let i = 0; i < 4; i++) say(o, 0.02 + i * 0.40, 0.23, { r, f0: [[0, 95], [0.23, 78]], amp: [[0, 0], [0.03, 1], [0.17, 0.8], [0.23, 0]], form: [[1050 * r.r(0.97, 1.03), 130, 1], [1720, 220, 0.6], [2900, 400, 0.25]], air: 0.25, jit: 0.08, buzz: 18 }, i ? 1 : 0.6);
    return far(o, r, 0.3);
  } },
  periquitos: { n: 2, lu: -33, f(r) {
    const o = buf(2.1);
    for (let i = 0; i < 26; i++) {
      const f = r.r(2600, 4300), t = r.n() * 1.6;
      whistle(o, t, r.r(0.05, 0.11), [[0, f], [0.4, f * 1.3], [1, f * 0.85]], [[0, 0], [0.2, 1], [1, 0]], { h: [1, 0.5, 0.25], r, rough: 0.09, k: r.r(0.2, 1), am: [r.r(60, 95), 0.6] });
    }
    return far(o, r, 0.28);
  } },
  gaviao: { n: 2, lu: -31, f(r) {
    const o = buf(1.6), f = r.r(2700, 3050);
    whistle(o, 0.02, r.r(0.85, 1.05), [[0, f * 0.86], [0.1, f], [1, f * 0.66]], [[0, 0], [0.07, 1], [0.65, 0.7], [1, 0]], { h: [0.7, 0.8, 0.5, 0.25], r, rough: 0.10, am: [74, 0.35] });
    return far(o, r, 0.42, 1.7, 4200);
  } },
  macarico: { n: 2, lu: -35, f(r) {
    const o = buf(0.8), f = r.r(3500, 3900);
    phrase(o, [[0.01, 0.08, f, f * 0.93, 0.8, f * 1.08], [0.15, 0.08, f, f * 0.92, 1, f * 1.08], [0.29, 0.09, f * 0.98, f * 0.88, 0.8, f * 1.05]], r, [1, 0.12]);
    return far(o, r, 0.12, 0.3);
  } },
  // ---- Noite ----
  coruja: { n: 2, lu: -32, f(r, i) {
    const o = buf(2.4), f = i ? 352 : 392;
    for (const [t, d, k] of [[0.02, 0.28, 0.7], [0.55, 0.13, 0.6], [0.76, 0.13, 0.7], [1.02, 0.62, 1]])
      whistle(o, t, d, [[0, f * 0.95], [0.3, f], [1, f * 0.94]], [[0, 0], [0.2, 1], [0.7, 0.9], [1, 0]], { h: [1, 0.16, 0.10, 0.03], r, rough: 0.008, k });
    return far(o, r, 0.42, 1.5, 1600);
  } },
  bacurau: { n: 2, lu: -33, f(r) {
    const o = buf(1.1), f = r.r(1150, 1300);
    phrase(o, [[0.01, 0.12, f, f * 1.12, 0.6], [0.16, 0.42, f * 1.15, f * 1.05, 1, f * 1.72]], r, [1, 0.12, 0.05]);
    return far(o, r, 0.3, 1.1, 3000);
  } },
  urutau: { n: 1, lu: -31, f(r) {
    // Lamento em degraus, cada vez mais baixo
    const o = buf(5);
    let t = 0.02;
    [1010, 890, 790, 705, 640].forEach((f, i) => {
      const d = 0.62 - i * 0.05;
      whistle(o, t, d, [[0, f * 0.93], [0.25, f * 1.04], [1, f * 0.9]], [[0, 0], [0.22, 1], [0.6, 0.8], [1, 0]], { h: [1, 0.10, 0.04], r, rough: 0.006, k: 1 - i * 0.13, fm: [5.2, 0.006] });
      t += d + 0.12;
    });
    return far(o, r, 0.5, 1.9, 2200);
  } },
  morcego: { n: 4, lu: -33, f(r) {
    const o = buf(0.5), m = 1 + ((r.n() * 4) | 0);
    for (let i = 0; i < m; i++) whistle(o, 0.004 + i * r.r(0.05, 0.09), r.r(0.02, 0.05), [[0, r.r(9000, 12500)], [1, r.r(5200, 7600)]], [[0, 0], [0.15, 1], [1, 0]], { h: [1, 0.3], r, rough: 0.05, k: r.r(0.5, 1) });
    return o;
  } },
  revoada: { n: 2, lu: -27, f(r) {
    const o = buf(2.2);
    for (let i = 0; i < 9; i++) mix(o, wings(r.r(0.7, 1.3), r.r(13, 18), 500, 3200, r), r.r(0, 0.7), r.r(0.3, 1));
    for (let i = 0; i < 16; i++) whistle(o, r.r(0, 1.6), r.r(0.02, 0.05), [[0, r.r(9000, 12500)], [1, r.r(5200, 7600)]], [[0, 0], [0.15, 1], [1, 0]], { r, rough: 0.05, k: r.r(0.02, 0.08) });
    return o;
  } },
  // ---- Aves de corpo presente ----
  gaivota: { n: 4, lu: -28, f(r, i) {
    const o = buf(2.4), f = r.r(880, 1020), H = [0.5, 1, 0.75, 0.5, 0.3, 0.18, 0.1];
    const cry = (t, d, k, q = 1) => whistle(o, t, d, [[0, f * 0.82 * q], [0.22, f * 1.32 * q], [0.55, f * 1.18 * q], [1, f * 0.78 * q]], [[0, 0], [0.1, 1], [0.6, 0.75], [1, 0]], { h: H, r, rough: 0.05, k, am: [58, 0.2] });
    if (i < 2) for (let j = 0; j < 2 + i; j++) cry(0.01 + j * 0.55, 0.42, 1 - j * 0.2, 1 - j * 0.04);
    else for (let j = 0; j < 6; j++) cry(0.01 + j * 0.21, 0.16, 0.6 + 0.4 * Math.sin((j / 5) * Math.PI), 1.08 - j * 0.02);
    return far(o, r, 0.14, 0.5, 3800);
  } },
  arara: { n: 4, lu: -26, f(r) {
    const o = buf(1.5), m = 1 + ((r.n() * 3) | 0);
    for (let i = 0; i < m; i++) {
      const T = r.r(0.28, 0.5), f = r.r(520, 640), g = drift(N(T), 55, r);
      say(o, 0.01 + i * 0.46, T, { r, f0: (t) => f * (1 + 0.25 * Math.sin((t / T) * Math.PI)) * (0.8 + 0.4 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.03, 1], [T * 0.7, 0.85], [T, 0]], form: [[1300, 260, 0.9], [2350, 380, 1], [3700, 600, 0.6], [5200, 900, 0.25]], air: 0.5, jit: 0.10, shim: 0.3, rasp: 0.3, buzz: 16 }, 1 - i * 0.15);
    }
    return far(o, r, 0.2, 0.7, 3800);
  } },
  inhambu: { n: 2, lu: -32, f(r) {
    const o = buf(3.4), f = r.r(1480, 1620);
    let t = 0.02;
    for (let i = 0; i < 17; i++) {
      const u = i / 17, d = lerp(0.17, 0.07, u);
      whistle(o, t, d, [[0, f * (1 - u * 0.12)], [1, f * (0.985 - u * 0.12)]], [[0, 0], [0.2, 1], [0.7, 0.9], [1, 0]], { h: [1, 0.05], r, k: Math.min(1, 0.35 + u * 1.4) });
      t += d + lerp(0.10, 0.035, u);
    }
    return far(o, r, 0.36, 1.1, 2800);
  } },
  asaRapida: { n: 2, lu: -22, f: (r) => wings(1.5, r.r(19, 23), 260, 2600, r, { env: (u) => Math.min(1, 1.2 - u * 1.15) }) },
  asa: { n: 3, lu: -31, f: (r) => wings(r.r(0.7, 0.95), r.r(7, 9), 350, 2800, r) },
  asaGrande: { n: 2, lu: -28, f: (r) => wings(1.5, r.r(2.7, 3.2), 120, 1300, r, { d: 0.7 }) },
  urubu: { n: 1, lu: -30, f(r) {
    const o = buf(0.9);
    snort(o, 0.01, 0.6, 1500, 0.5, r);
    say(o, 0.04, 0.4, { r, f0: [[0, 74], [0.4, 60]], amp: [[0, 0], [0.06, 1], [0.4, 0]], form: [[420, 120, 1], [1100, 240, 0.7]], air: 0.7, jit: 0.1, rasp: 0.4 }, 0.4);
    return o;
  } },
  siri: { n: 3, lu: -36, f(r) {
    const o = buf(0.7), m = 14 + ((r.n() * 8) | 0);
    for (let i = 0; i < m; i++) hit(o, (i / m) * 0.55 + r.r(0, 0.012), 0.0009, r.l(2800, 6200), 1.4, r.r(0.3, 1) * (1 - (i / m) * 0.4), r);
    return mix(o, grains(0.6, 2500, 8000, 90, r, [[0, 0], [0.05, 0.6], [0.4, 0.5], [0.58, 0]]), 0, 0.03);
  } },
  // ---- Animais ----
  casco: { n: 5, lu: -32, f(r) {
    const o = buf(0.25);
    thud(o, 0.002, r.r(120, 155), 0.016, 0.5);
    strike(o, 0.002, dense(r, r.r(340, 440), 4200, 12, 0.010, { damp: 0.5, tilt: 0.25 }), 0.35, r, { exc: 0.003 });
    hit(o, 0.002, 0.006, 1400, 0.8, 0.3, r);
    return o;
  } },
  pata: { n: 4, lu: -39, f(r) {
    const o = buf(0.22);
    thud(o, 0.003, r.r(95, 130), 0.016, 0.5);
    puff(o, 0, 0.09, 700, 3400, 0.10, r, { rise: 0.2 });
    return o;
  } },
  veadoAlarme: { n: 3, lu: -25, f(r) {
    // Assopro forte pelo focinho, seguido às vezes de um latido curto
    const o = buf(1.0);
    snort(o, 0.005, r.r(0.15, 0.2), 1700, 1, r);
    if (r.n() < 0.7) say(o, 0.28, 0.2, { r, f0: [[0, 520], [0.05, 610], [0.2, 330]], amp: [[0, 0], [0.02, 1], [0.1, 0.7], [0.2, 0]], form: [[900, 180, 1], [1700, 260, 0.9], [3100, 420, 0.4]], air: 0.35, jit: 0.05, rasp: 0.2 }, 0.8);
    return o;
  } },
  veadoDor: { n: 2, lu: -23, f(r) {
    const o = buf(0.9), T = r.r(0.45, 0.6);
    say(o, 0.01, T, { r, f0: [[0, 480], [T * 0.3, 700], [T, 430]], amp: [[0, 0], [0.04, 1], [T * 0.7, 0.8], [T, 0]], form: [[850, 170, 1], [1650, 240, 0.9], [2900, 400, 0.45]], air: 0.3, jit: 0.04, shim: 0.2, rasp: 0.15 });
    return o;
  } },
  javali: { n: 5, lu: -28, f(r) {
    const o = buf(0.9), m = 1 + ((r.n() * 3) | 0);
    for (let i = 0; i < m; i++) {
      const T = r.r(0.12, 0.24), f = r.r(62, 90);
      say(o, 0.01 + i * r.r(0.2, 0.28), T, { r, f0: [[0, f * 1.2], [T, f * 0.8]], amp: [[0, 0], [0.02, 1], [T * 0.6, 0.7], [T, 0]], form: [[360, 90, 1], [820, 160, 0.9], [1900, 320, 0.35]], air: 0.55, jit: 0.10, shim: 0.3, rasp: 0.35 }, r.r(0.6, 1));
    }
    return o;
  } },
  javaliBufa: { n: 2, lu: -22, f(r) {
    const o = buf(1.3);
    snort(o, 0.01, 0.26, 900, 0.9, r);
    say(o, 0.30, 0.6, { r, f0: [[0, 78], [0.2, 104], [0.6, 70]], amp: [[0, 0], [0.05, 1], [0.45, 0.8], [0.6, 0]], form: [[420, 110, 1], [980, 180, 0.9], [2100, 360, 0.45]], air: 0.6, jit: 0.12, shim: 0.4, rasp: 0.45 }, 1);
    return o;
  } },
  javaliGrita: { n: 3, lu: -19, f(r) {
    const o = buf(1.2), T = r.r(0.55, 0.85), g = drift(N(T), 16, r);
    say(o, 0.01, T, { r, f0: (t) => (860 + 520 * Math.sin((t / T) * 2.4)) * (0.88 + 0.24 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.03, 1], [T * 0.75, 0.8], [T, 0]], form: [[1250, 300, 0.9], [2500, 420, 1], [4100, 700, 0.5]], air: 0.45, jit: 0.07, shim: 0.3, rasp: 0.25 });
    return o;
  } },
  coelho: { n: 2, lu: -25, f(r) {
    const o = buf(0.7);
    for (let i = 0; i < 2; i++) say(o, 0.01 + i * 0.22, 0.17, { r, f0: [[0, 1500], [0.05, 2050], [0.17, 1500]], amp: [[0, 0], [0.02, 1], [0.12, 0.8], [0.17, 0]], form: [[2100, 420, 1], [4200, 800, 0.5]], air: 0.25, jit: 0.03 }, 1 - i * 0.2);
    return o;
  } },
  // Pata traseira batendo no chão: aviso
  coelhoBate: { n: 1, lu: -30, f(r) {
    const o = buf(0.6);
    for (const t of [0.004, 0.19]) thud(o, t, 118, 0.022, 1), hit(o, t, 0.006, 700, 0.8, 0.4, r);
    return o;
  } },
  graxaimLate: { n: 3, lu: -24, f(r) {
    const o = buf(1.1), m = 1 + ((r.n() * 3) | 0);
    for (let i = 0; i < m; i++) say(o, 0.01 + i * 0.27, 0.15, { r, f0: [[0, 430], [0.035, 780], [0.15, 420]], amp: [[0, 0], [0.012, 1], [0.08, 0.7], [0.15, 0]], form: [[950, 170, 1], [1850, 260, 0.8], [3000, 420, 0.4]], air: 0.3, jit: 0.04, rasp: 0.2 }, 1 - i * 0.12);
    return o;
  } },
  graxaimUiva: { n: 2, lu: -29, f(r) {
    const T = r.r(2.3, 2.9), o = buf(T + 0.2), k = r.r(0.95, 1.08);
    whistle(o, 0.02, T, [[0, 430 * k], [0.16, 660 * k, -1], [0.45, 610 * k], [0.8, 560 * k], [1, 420 * k]], [[0, 0], [0.1, 1], [0.75, 0.8], [1, 0]], { h: [1, 0.55, 0.30, 0.16, 0.08], r, rough: 0.016, fm: [5.4, 0.010] });
    return far(o, r, 0.5, 1.8, 2600);
  } },
  graxaimRosna: { n: 2, lu: -26, f(r) {
    const T = 1.1;
    return unit(voice(T, { r, f0: [[0, 58], [0.5, 72], [T, 54]], amp: [[0, 0], [0.12, 1], [0.8, 0.8], [T, 0]], form: [[520, 130, 1], [1250, 220, 0.8], [2500, 420, 0.35]], air: 0.6, jit: 0.12, shim: 0.4, rasp: 0.35 }));
  } },
  graxaimGane: { n: 2, lu: -25, f(r) {
    const o = buf(0.9);
    for (let i = 0; i < 2; i++) say(o, 0.01 + i * 0.28, 0.22, { r, f0: [[0, 900], [0.05, 1380], [0.22, 780]], amp: [[0, 0], [0.02, 1], [0.15, 0.7], [0.22, 0]], form: [[1300, 260, 1], [2700, 460, 0.6]], air: 0.2, jit: 0.02 }, 1 - i * 0.3);
    return o;
  } },
  cabra: { n: 4, lu: -27, f(r) {
    // Balido: vogal trêmula
    const T = r.r(0.65, 1), f = r.r(265, 330), q = r.r(8.5, 11), o = buf(T + 0.05), x = voice(T, { r, f0: [[0, f * 0.94], [0.12, f], [T, f * 0.88]], amp: [[0, 0], [0.05, 1], [T * 0.75, 0.8], [T, 0]], form: [[720, 120, 1], [1550, 190, 0.85], [2700, 320, 0.45], [3700, 450, 0.2]], air: 0.16, jit: 0.015, shim: 0.1 });
    for (let i = 0; i < x.length; i++) x[i] *= 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((TAU * q * i) / SR)) ** 0.8;
    return mix(o, unit(x), 0.005);
  } },
  oncaRosna: { n: 2, lu: -22, f(r) {
    const T = r.r(1.5, 1.9);
    return unit(voice(T, { r, f0: [[0, 27], [0.6, 36], [T, 25]], amp: [[0, 0], [0.3, 1], [T * 0.75, 0.85], [T, 0]], form: [[260, 90, 1], [640, 130, 0.95], [1450, 260, 0.5], [2700, 500, 0.2]], air: 0.75, jit: 0.16, shim: 0.5, rasp: 0.3, buzz: 24, open: 0.4 }));
  } },
  oncaEsturra: { n: 2, lu: -16, f(r) {
    const o = buf(1.9), T = r.r(0.95, 1.25), g = drift(N(T), 30, r);
    say(o, 0.02, T, { r, f0: (t) => (96 + 92 * Math.sin((t / T) * Math.PI) ** 0.8) * (0.86 + 0.28 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.06, 1], [T * 0.6, 0.9], [T, 0, -1]], form: [[(t) => 480 + 260 * Math.sin((t / T) * Math.PI), 130, 1], [1250, 220, 0.95], [2500, 420, 0.55], [3900, 700, 0.25]], air: 0.7, jit: 0.10, shim: 0.4, rasp: 0.45, buzz: 20 });
    snort(o, 0.02 + T * 0.8, 0.5, 700, 0.25, r);
    return far(sat(top(o), 1.6), r, 0.18, 0.8, 1800);
  } },
  // O esturro de longe, em série, como uma serra
  oncaLonge: { n: 1, lu: -30, f(r) {
    const o = buf(4.6);
    for (let i = 0; i < 7; i++) say(o, 0.02 + i * 0.58, 0.32, { r, f0: [[0, 74], [0.12, 96], [0.32, 68]], amp: [[0, 0], [0.07, 1], [0.22, 0.7], [0.32, 0]], form: [[330, 110, 1], [780, 170, 0.7], [1500, 300, 0.25]], air: 0.7, jit: 0.12, shim: 0.4, rasp: 0.4 }, Math.min(1, 0.4 + i * 0.2) * (1 - i * 0.05));
    return far(o, r, 0.5, 2, 1100);
  } },
  // ---- Bichos novos ----
  // Relincho: começa agudo, treme e desce, com um bufo no fim
  relincho: { n: 3, lu: -21, f(r) {
    const T = r.r(1.25, 1.65), o = buf(T + 0.5), f = r.r(880, 1040), q = r.r(8.5, 10.5), x = voice(T, { r, f0: (t) => f * (1.18 - 0.62 * (t / T) ** 0.8) * (1 + 0.075 * Math.sin(TAU * q * t) * Math.min(1, t * 5)), amp: [[0, 0], [0.05, 1], [T * 0.55, 0.85], [T, 0]], form: [[950, 220, 0.9], [1900, 300, 1], [3300, 520, 0.55], [4700, 800, 0.2]], air: 0.24, jit: 0.035, shim: 0.25, rasp: 0.12 });
    for (let i = 0; i < x.length; i++) x[i] *= 0.5 + 0.5 * (0.5 + 0.5 * Math.sin((TAU * q * i) / SR)) ** 0.7;
    mix(o, unit(x), 0.005);
    snort(o, T * 0.93, 0.34, 620, 0.3, r);
    return far(o, r, 0.14, 0.6, 3200);
  } },
  // Bufada de beiço solto
  bufa: { n: 3, lu: -27, f(r) {
    const o = buf(0.9), T = r.r(0.42, 0.6), n = N(T), x = band(white(n, r), 160, 2600), q = r.r(24, 31);
    for (let i = 0; i < n; i++) x[i] *= 0.22 + 0.78 * (0.5 + 0.5 * Math.sin((TAU * q * i) / SR + 0.6 * Math.sin((TAU * 3 * i) / SR))) ** 2.2;
    mix(o, shape(unit(x), [[0, 0], [0.03, 1], [T * 0.5, 0.7], [T, 0]]), 0.005, 0.9);
    thud(o, 0.01, 92, 0.05, 0.25);
    return o;
  } },
  // Aulido grave e curto do guará
  guaraLate: { n: 2, lu: -25, f(r) {
    const o = buf(2.0);
    for (let i = 0; i < 2; i++) say(o, 0.01 + i * 0.85, 0.36, { r, f0: [[0, 190], [0.07, 305], [0.36, 175]], amp: [[0, 0], [0.03, 1], [0.2, 0.7], [0.36, 0]], form: [[430, 110, 1], [980, 180, 0.7], [2100, 340, 0.22]], air: 0.28, jit: 0.04, rasp: 0.25 }, 1 - i * 0.25);
    return far(o, r, 0.34, 1.1, 1900);
  } },
  ursoRonca: { n: 3, lu: -19, f(r) {
    const T = r.r(1.1, 1.5), o = buf(T + 0.4), g = drift(N(T), 22, r);
    say(o, 0.01, T, { r, f0: (t) => (66 + 34 * Math.sin((t / T) * Math.PI) ** 0.7) * (0.84 + 0.32 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.09, 1], [T * 0.65, 0.85], [T, 0]], form: [[(t) => 330 + 190 * Math.sin((t / T) * Math.PI), 100, 1], [860, 170, 0.95], [1900, 330, 0.45], [3100, 600, 0.15]], air: 0.6, jit: 0.13, shim: 0.45, rasp: 0.5, buzz: 22 });
    snort(o, T * 0.86, 0.4, 480, 0.22, r);
    return far(sat(top(o), 1.5), r, 0.16, 0.7, 1500);
  } },
  mugido: { n: 3, lu: -23, f(r) {
    const T = r.r(1.2, 1.7), o = buf(T + 0.1), f = r.r(82, 104);
    say(o, 0.01, T, { r, f0: [[0, f * 0.8], [T * 0.3, f * 1.16], [T * 0.75, f * 1.08], [T, f * 0.72]], amp: [[0, 0], [0.14, 1], [T * 0.75, 0.85], [T, 0]], form: [[(t) => 270 + 170 * Math.sin((t / T) * Math.PI), 80, 1], [820, 140, 0.7], [1950, 300, 0.25]], air: 0.2, jit: 0.03, shim: 0.12, rasp: 0.16 });
    return far(o, r, 0.2, 0.9, 1500);
  } },
  // A anta fala assobiando
  antaAssobia: { n: 3, lu: -27, f(r) {
    const o = buf(1.6), f = r.r(2100, 2700), m = 1 + ((r.n() * 2) | 0);
    for (let i = 0; i < m; i++) whistle(o, 0.01 + i * 0.52, r.r(0.32, 0.46), [[0, f * 0.8], [0.25, f * 1.12], [1, f * 0.62]], [[0, 0], [0.15, 1], [0.6, 0.7], [1, 0]], { h: [1, 0.22, 0.08], r, rough: 0.03, k: 1 - i * 0.25, fm: [11, 0.012] });
    return far(o, r, 0.22, 0.7, 3600);
  } },
  quatiChia: { n: 3, lu: -28, f(r) {
    const o = buf(0.9), m = 3 + ((r.n() * 4) | 0);
    let t = 0.005;
    for (let i = 0; i < m; i++) {
      const f = r.r(1500, 2100), d = r.r(0.05, 0.10);
      say(o, t, d, { r, f0: [[0, f * 0.8], [d * 0.35, f * 1.2], [d, f * 0.75]], amp: [[0, 0], [0.01, 1], [d * 0.7, 0.7], [d, 0]], form: [[1900, 420, 1], [3600, 700, 0.6]], air: 0.25, jit: 0.03 }, r.r(0.6, 1));
      t += d + r.r(0.02, 0.07);
    }
    return o;
  } },
  // Latido seco da capivara, com estalinhos de dente
  capivaraLate: { n: 3, lu: -25, f(r) {
    const o = buf(0.8);
    say(o, 0.005, 0.14, { r, f0: [[0, 330], [0.03, 520], [0.14, 240]], amp: [[0, 0], [0.008, 1], [0.07, 0.6], [0.14, 0]], form: [[720, 150, 1], [1500, 240, 0.8], [2900, 460, 0.3]], air: 0.35, jit: 0.05, rasp: 0.3 }, 1);
    for (let i = 0; i < 5; i++) hit(o, 0.26 + i * r.r(0.05, 0.07), 0.002, r.r(1300, 2100), 1.2, 0.18 * (1 - i * 0.14), r);
    return o;
  } },
  macacoGrita: { n: 4, lu: -24, f(r) {
    const o = buf(1.4), m = 2 + ((r.n() * 4) | 0);
    let t = 0.005;
    for (let i = 0; i < m; i++) {
      const f = r.r(1100, 1700), d = r.r(0.09, 0.2);
      say(o, t, d, { r, f0: [[0, f * 0.72], [d * 0.4, f * 1.3], [d, f * 0.8]], amp: [[0, 0], [0.012, 1], [d * 0.7, 0.8], [d, 0]], form: [[1400, 320, 1], [2900, 520, 0.8], [4600, 800, 0.3]], air: 0.3, jit: 0.06, shim: 0.2, rasp: 0.2 }, 1 - i * 0.1);
      t += d + r.r(0.03, 0.10);
    }
    return far(o, r, 0.24, 0.7, 3600);
  } },
  // Uivo de lobo, com um segundo entrando por baixo
  loboUiva: { n: 2, lu: -26, f(r) {
    const T = r.r(3.0, 3.6), o = buf(T + 1.4), k = r.r(0.94, 1.05);
    whistle(o, 0.02, T, [[0, 270 * k], [0.14, 470 * k, -1], [0.5, 505 * k], [0.82, 440 * k], [1, 300 * k]], [[0, 0], [0.10, 1], [0.78, 0.85], [1, 0]], { h: [1, 0.62, 0.36, 0.2, 0.1, 0.05], r, rough: 0.014, fm: [4.6, 0.008] });
    whistle(o, 1.05, T - 0.4, [[0, 230 * k], [0.18, 372 * k, -1], [0.6, 392 * k], [1, 250 * k]], [[0, 0], [0.14, 1], [0.7, 0.7], [1, 0]], { h: [1, 0.55, 0.3, 0.15], r, rough: 0.016, fm: [5.2, 0.010], k: 0.42 });
    return far(o, r, 0.55, 2.2, 2200);
  } },
  lhamaGeme: { n: 3, lu: -28, f(r) {
    const T = r.r(0.7, 1.1), o = buf(T + 0.05), f = r.r(330, 420);
    say(o, 0.005, T, { r, f0: [[0, f * 0.86], [T * 0.35, f * 1.12], [T, f * 0.80]], amp: [[0, 0], [0.08, 1], [T * 0.7, 0.75], [T, 0]], form: [[330, 80, 1], [980, 170, 0.35], [2500, 360, 0.16]], air: 0.12, jit: 0.012, shim: 0.08 });
    return o;
  } },
  cameloRonca: { n: 3, lu: -24, f(r) {
    const T = r.r(1.1, 1.7), o = buf(T + 0.05), f = r.r(58, 76), g = drift(N(T), 9, r);
    say(o, 0.005, T, { r, f0: (t) => f * (0.8 + 0.5 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.12, 1], [T * 0.4, 0.65], [T * 0.65, 1], [T, 0]], form: [[(t) => 420 + 160 * Math.sin((t / T) * 9), 110, 1], [1050, 180, 0.8], [2300, 360, 0.35]], air: 0.35, jit: 0.10, shim: 0.5, rasp: 0.4, buzz: 14 });
    return o;
  } },
  // Bramido com ressonância de vidro: a galhada canta junto
  cervoBrama: { n: 2, lu: -26, f(r) {
    const T = r.r(1.1, 1.5), o = buf(T + 1.2), f = r.r(210, 250);
    say(o, 0.01, T, { r, f0: [[0, f * 0.75], [T * 0.3, f * 1.25], [T * 0.7, f * 1.12], [T, f * 0.7]], amp: [[0, 0], [0.1, 1], [T * 0.75, 0.8], [T, 0]], form: [[540, 110, 1], [1240, 180, 0.8], [2600, 340, 0.35]], air: 0.25, jit: 0.02, shim: 0.12 }, 0.8);
    modes(o, 0.18, [[f * 8.02, 0.7, 0.5], [f * 10.1, 0.55, 0.32], [f * 12.04, 0.45, 0.25], [f * 16.1, 0.3, 0.14]], 0.16, { at: 0.12 });
    return far(o, r, 0.5, 1.9, 3400);
  } },
  tartaruga: { n: 2, lu: -32, f(r) {
    const o = buf(1.4);
    snort(o, 0.01, 0.7, 520, 0.8, r);
    return lp(o, 2600);
  } },
  chiado: { n: 2, lu: -29, f(r) {
    const o = buf(0.8);
    snort(o, 0.01, 0.55, 2600, 0.8, r);
    return o;
  } },
  pasta: { n: 3, lu: -36, f(r) {
    const o = buf(0.8);
    puff(o, 0, 0.16, 1500, 6000, 0.3, r, { rise: 0.5 });
    crackle(o, 0.12, 0.05, 12, 1800, 6500, 0.0012, 0.5, r);
    for (const t of [0.34, 0.54]) puff(o, t, 0.11, 500, 2600, 0.14, r, { rise: 0.4 });
    return o;
  } },
  lambe: { n: 2, lu: -33, f(r) {
    const o = buf(1.2);
    for (let i = 0; i < 4; i++) {
      const t = 0.01 + i * r.r(0.23, 0.27);
      puff(o, t, 0.07, 900, 4200, 0.2, r, { rise: 0.2 });
      bubble(o, t + 0.03, r.r(2.6, 4.4), 0.6, 0.35);
      bubble(o, t + 0.06, r.r(1.8, 2.6), 0.3, 0.3);
    }
    return o;
  } },
  // Casco e carapaça levando pancada
  casca: { n: 2, lu: -23, f(r) {
    const o = buf(0.5);
    strike(o, 0.002, dense(r, 210, 4600, 20, 0.02, { damp: 0.6, tilt: 0.2 }), 0.6, r, { exc: 0.004 });
    hit(o, 0.002, 0.003, 1900, 0.8, 0.5, r);
    return o;
  } },
};
// Cauda da mata em volta de um laço, sem abrir a emenda
function tailLoop(o, r, k) {
  const x = o.slice();
  for (let i = 0; i < 40; i++) {
    const u = (i + r.n()) / 40;
    wrap(o, x, 0.02 + u * 0.5, (r.s1() * k * Math.exp(-u * 3.2)) / 3);
  }
  return o;
}
