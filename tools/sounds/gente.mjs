// Ethan: esforço, dor, fôlego, comer e beber. E as vozes do rádio, que chegam sem palavras por baixo do chiado.
import { buf, N, SR, TAU, white, pink, drift, band, bp, lp, hp, svf, env, shape, mix, unit, top, modes, hit, puff, bubble, sat, lerp, voice } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';

// Vogais de voz masculina: [frequência, largura, ganho]
export const V = {
  a: [[710, 95, 1], [1220, 120, 0.72], [2520, 190, 0.34], [3450, 260, 0.2]],
  A: [[590, 90, 1], [1130, 120, 0.6], [2440, 190, 0.28], [3400, 260, 0.16]],
  e: [[470, 80, 1], [1780, 140, 0.55], [2480, 190, 0.36], [3420, 260, 0.2]],
  i: [[310, 70, 1], [2150, 150, 0.42], [2900, 220, 0.34], [3560, 280, 0.2]],
  o: [[450, 80, 1], [880, 110, 0.55], [2400, 190, 0.16], [3300, 260, 0.1]],
  u: [[330, 75, 1], [760, 100, 0.36], [2300, 190, 0.1], [3250, 260, 0.06]],
};
export const say = (o, t, T, opt, k = 1) => mix(o, unit(voice(T, opt)), t, k);
// Respiração: ruído moldado pela boca. inn = inspirar (mais agudo e chiado)
export function breath(o, t, T, inn, k, r) {
  const n = N(T), x = white(n, r), y = new Float64Array(n);
  for (const [f, q, a] of inn ? [[900, 2.2, 0.5], [1900, 2.6, 1], [3300, 3, 0.8], [5200, 2, 0.35]] : [[480, 2, 0.9], [1250, 2.4, 1], [2500, 2.6, 0.5], [4200, 2, 0.18]]) {
    const z = svf(x, (u) => f * (inn ? 0.9 + 0.2 * (u / T) : 1.06 - 0.16 * (u / T)), q);
    for (let i = 0; i < n; i++) y[i] += z[i] * a;
  }
  const g = drift(n, 28, r);
  for (let i = 0; i < n; i++) y[i] *= 0.7 + 0.5 * g[i];
  return mix(o, shape(unit(y), inn ? [[0, 0], [T * 0.55, 1, 0.8], [T * 0.86, 0.55], [T, 0]] : [[0, 0], [T * 0.16, 1], [T * 0.5, 0.55], [T, 0, -1]]), t, k);
}
const cough = (o, t, k, r) => {
  hit(o, t, 0.008, 900, 0.7, k * 1.2, r);
  say(o, t, 0.2, { r, f0: [[0, 190], [0.2, 120]], amp: [[0, 0], [0.012, 1], [0.08, 0.5], [0.2, 0]], form: V.A, air: 1.3, jit: 0.08, rasp: 0.3 }, k);
  puff(o, t, 0.16, 900, 4800, k * 0.35, r, { rise: 0.08 });
};
// Conversa sem palavras: sílabas com entonação de frase
export function babble(T, f0, r, up = 1, scale = 1) {
  const o = buf(T + 0.1);
  let t = 0.03;
  while (t < T - 0.12) {
    if (r.n() < 0.13) {
      t += r.r(0.12, 0.3);
      continue;
    }
    const d = r.r(0.10, 0.21), u = t / T, a = V[r.pick(['a', 'a', 'e', 'e', 'i', 'o', 'o', 'u', 'A'])], b = V[r.pick(['a', 'e', 'i', 'o', 'u'])], f = f0 * (1.12 - 0.22 * u + (up > 1 ? 0.35 * u * u : 0)) * r.r(0.92, 1.1), c = r.n();
    if (c < 0.4) puff(o, t, r.r(0.03, 0.07), c < 0.2 ? 2600 : 1400, c < 0.2 ? 6500 : 4200, r.r(0.2, 0.5), r, { rise: 0.4 });
    else if (c < 0.62) hit(o, t, 0.004, r.r(900, 2600), 0.9, 0.7, r);
    t += c < 0.4 ? 0.045 : 0.015;
    say(o, t, d, { r, f0: [[0, f * 1.04], [d, f * 0.95]], amp: [[0, 0], [0.02, 1], [d * 0.7, 0.85], [d, 0]], form: a.map(([x, w, g], i) => [[[0, lerp(x, b[i][0], 0.4) * scale], [d * 0.35, x * scale], [d, lerp(x, b[i][0], 0.5) * scale]], w * 1.2, g]), air: 0.14, jit: 0.02 }, r.r(0.7, 1));
    t += d + r.r(0, 0.025);
  }
  return o;
}
const radio = (x, r) => {
  bp(hp(lp(x, 2700), 420), 1500, 0.4);
  sat(top(x), 5);
  const g = drift(x.length, 13, r);
  for (let i = 0; i < x.length; i++) x[i] *= 0.55 + 0.5 * g[i];
  return lp(hp(x, 350), 3100);
};

export default {
  esforco: { n: 5, lu: -28, f(r) {
    const o = buf(0.7), T = r.r(0.13, 0.21), f = r.r(118, 142);
    say(o, 0.01, T, { r, f0: [[0, f * 1.12], [T, f * 0.84]], amp: [[0, 0], [0.014, 1], [T * 0.5, 0.6], [T, 0]], form: r.n() < 0.5 ? V.A : V.a, air: 0.75, jit: 0.03, shim: 0.15, open: 0.5 }, 0.8);
    return breath(o, 0.03 + T * 0.6, r.r(0.22, 0.32), false, 0.5, r);
  } },
  dor: { n: 4, lu: -22, f(r) {
    const o = buf(0.9), T = r.r(0.24, 0.38), f = r.r(158, 190);
    say(o, 0.01, T, { r, f0: [[0, f * 0.9], [0.05, f * 1.12], [T, f * 0.66]], amp: [[0, 0], [0.016, 1], [T * 0.55, 0.75], [T, 0]], form: r.n() < 0.6 ? V.a : V.A, air: 0.5, jit: 0.03, shim: 0.2, rasp: 0.08 });
    return breath(o, T * 0.8, 0.3, false, 0.34, r);
  } },
  dorForte: { n: 2, lu: -19, f(r) {
    const o = buf(1.3), T = r.r(0.6, 0.75), f = r.r(190, 215), g = drift(N(T), 24, r);
    say(o, 0.01, T, { r, f0: (t) => f * (0.92 + 0.3 * Math.sin((t / T) * 2.2)) * (1 - 0.35 * (t / T) ** 2) * (0.96 + 0.08 * g[Math.min(g.length - 1, (t * SR) | 0)]), amp: [[0, 0], [0.02, 1], [T * 0.6, 0.8], [T, 0]], form: V.a, air: 0.45, jit: 0.035, shim: 0.25, rasp: 0.16 });
    return breath(o, T * 0.9, 0.42, true, 0.3, r);
  } },
  folego: { n: 4, lu: -32, f(r) {
    const o = buf(1.3), a = r.r(0.34, 0.44), b = r.r(0.42, 0.55);
    breath(o, 0.01, a, true, 0.55, r);
    return breath(o, a + 0.05, b, false, 0.6, r);
  } },
  engasgo: { n: 2, lu: -23, f(r) {
    const o = buf(1.8);
    breath(o, 0.01, 0.55, true, 1, r);
    say(o, 0.10, 0.34, { r, f0: [[0, 210], [0.34, 260]], amp: [[0, 0], [0.2, 0.5], [0.34, 0]], form: V.a, air: 1.6, jit: 0.06, rasp: 0.2 }, 0.22);
    cough(o, 0.72, 0.6, r);
    return breath(o, 1.0, 0.5, false, 0.5, r);
  } },
  tosse: { n: 2, lu: -25, f(r) {
    const o = buf(1.2);
    cough(o, 0.02, 1, r);
    cough(o, r.r(0.3, 0.36), 0.75, r);
    if (r.n() < 0.6) cough(o, 0.62, 0.5, r);
    return o;
  } },
  morre: { n: 1, lu: -23, f(r) {
    const o = buf(2.4), T = 1.2;
    say(o, 0.02, T, { r, f0: [[0, 172], [0.15, 160], [T, 82]], amp: [[0, 0], [0.03, 1], [0.5, 0.55], [T, 0, -0.6]], form: V.A, air: 0.9, jit: 0.04, shim: 0.25, rasp: 0.22 });
    return breath(o, 0.9, 1.2, false, 0.4, r);
  } },
  // Suspiro de alívio ao acordar ou se aquecer
  suspiro: { n: 2, lu: -31, f(r) {
    const o = buf(2);
    breath(o, 0.01, 0.6, true, 0.5, r);
    say(o, 0.72, 0.6, { r, f0: [[0, 128], [0.6, 92]], amp: [[0, 0], [0.1, 1], [0.6, 0]], form: V.A, air: 1.3, jit: 0.02 }, 0.24);
    return breath(o, 0.68, 0.95, false, 0.6, r);
  } },
  tremeFrio: { n: 2, lu: -32, f(r) {
    const o = buf(1.5);
    for (let i = 0; i < 13; i++) hit(o, 0.02 + i * r.r(0.068, 0.078), 0.0011, r.r(2300, 3100), 1.3, r.r(0.3, 0.8), r);
    breath(o, 0.02, 0.5, true, 0.3, r);
    return breath(o, 0.6, 0.8, false, 0.4, r);
  } },
  mastiga: { n: 3, lu: -28, f(r) {
    const o = buf(1.2);
    for (let i = 0; i < 3; i++) {
      const t = 0.02 + i * r.r(0.3, 0.34);
      crackle(o, t, 0.07, 16, 900, 4600, 0.002, 0.9, r);
      mix(o, grains(0.14, 700, 3600, 120, r, [[0, 0], [0.02, 1], [0.13, 0]]), t, 0.14);
      thud(o, t, 150, 0.014, 0.2);
      bubble(o, t + 0.13, r.r(3, 5), 0.25, 0.4);
    }
    return o;
  } },
  gole: { n: 3, lu: -28, f(r) {
    const o = buf(1.3), m = 2;
    for (let i = 0; i < m; i++) {
      const t = 0.03 + i * r.r(0.46, 0.54), n = N(0.16), x = svf(pink(n, r), env([[0, 260], [0.05, 210], [0.15, 620]]), 7);
      mix(o, shape(unit(x), [[0, 0], [0.012, 1], [0.05, 0.3], [0.10, 0.8], [0.16, 0]]), t, 0.5);
      bubble(o, t + 0.07, 9, 0.5, 0.6);
      thud(o, t, 130, 0.02, 0.3);
      puff(o, t - 0.03, 0.05, 1500, 5200, 0.06, r);
    }
    return o;
  } },
  // ---- Rádio ----
  radioVoz: { n: 5, lu: -28, f: (r, i) => radio(babble([1.4, 2.0, 2.6, 3.2, 1.8][i], 118, r, i === 4 ? 2 : 1), r) },
  radioMarina: { n: 4, lu: -28, f: (r, i) => radio(babble([1.5, 2.2, 2.9, 1.9][i], 205, r, i === 3 ? 2 : 1, 1.16), r) },
  radioChiado: { loop: 7, lu: -34, f(r) {
    const T = 7, n = N(T), o = buf(T), g = drift(n, 1.2, r, true), h = drift(n, 30, r, true), x = band(white(n, r), 500, 3600);
    for (let i = 0; i < n; i++) o[i] = x[i] * (0.4 + g[i] * 0.6) * (0.7 + 0.5 * h[i]);
    unit(o);
    // Assobios de sintonia que passam
    const f = drift(n, 0.6, r, true), a = drift(n, 0.9, r, true);
    let p = 0;
    for (let i = 0; i < n; i++) {
      p += (TAU * (700 + 1500 * f[i])) / SR;
      o[i] += Math.sin(p) * a[i] ** 4 * 0.5;
    }
    for (let i = 0; i < 70; i++) {
      const j = (r.n() * n) | 0;
      for (let q = 0; q < 60; q++) o[(j + q) % n] += (r.n() - 0.5) * 9 * r.r(0.3, 1) * Math.exp(-q / 14);
    }
    return o;
  } },
  radioBip: { n: 2, lu: -30, f(r, i) {
    const o = buf(0.5);
    hit(o, 0.004, 0.002, 1700, 0.8, 1, r);
    if (i) modes(o, 0.06, [[1020, 0.6, 0.5]], 1, { at: 0.004 }), shape(o, [[0, 1], [0.2, 1], [0.215, 0], [0.5, 0]]);
    else mix(o, shape(unit(band(white(N(0.2), r), 700, 3200)), [[0, 0], [0.004, 1], [0.2, 0, -2]]), 0.004, 0.25);
    return o;
  } },
};
