// Instrumentos da trilha: cordas dedilhadas por linha de atraso, sopro, arco, vidro e percussão de mão.
// Os que têm ataque já trazem a sala gravada na cauda; os contínuos fecham em laço.
import { buf, N, SR, TAU, white, pink, drift, band, bp, lp, hp, svf, env, shape, gain, mix, wrap, unit, top, modes, dense, strike, hit, puff, bubble, sat, lerp, clamp, loopify, conv, room, Rng, creak } from './dsp.mjs';
import { thud, grains } from './passos.mjs';
import { kalimba } from './interface.mjs';

export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const HALL = room(2.1, new Rng('sala'), { pre: 0.022 });
const wet = (x, k) => {
  const e = Math.sqrt(HALL.reduce((a, v) => a + v * v, 0)), y = conv(x, HALL), o = new Float64Array(y.length);
  for (let i = 0; i < o.length; i++) o[i] = (x[i] || 0) + (y[i] / e) * k;
  return o;
};

// Corda dedilhada: ruído dá voltas numa linha de atraso com perda e perde os agudos a cada volta
function string(f, T, r, o = {}) {
  const n = N(T), out = new Float64Array(n), w = (TAU * f) / SR, a = o.damp, g = 10 ** ((-3 * (SR / f)) / (SR * o.t60)), dl = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w, P = SR / f - dl;
  let D = Math.floor(P - 0.2);
  const fr = P - D, c = (1 - fr) / (1 + fr), line = new Float64Array(D), ex = lp(lp(white(D + 64, r), o.soft), o.soft).slice(64), b = Math.round(D * o.pos);
  let m = 0;
  for (const v of ex) m += v;
  for (let i = 0; i < D; i++) line[i] = ex[i] - m / D - (ex[(i - b + D) % D] - m / D);
  unit(line);
  let p = 0, y1 = 0, x1 = 0, z1 = 0;
  for (let i = 0; i < n; i++) {
    const v = line[p];
    y1 = v * (1 - a) + y1 * a;
    const z = c * (y1 * g) + x1 - c * z1;
    x1 = y1 * g;
    z1 = z;
    line[p] = z;
    p = (p + 1) % D;
    out[i] = v;
  }
  return out;
}
const VIOLAO = [38, 43, 48, 53, 58, 63, 68, 73, 78], KAL = [57, 62, 67, 72, 77, 82, 87], FLA = [62, 67, 72, 77, 82], COR = [38, 45, 52, 59, 66, 73], CEL = [36, 43, 50, 57, 64], VID = [62, 69, 76, 83];

function guitar(m, r) {
  const f = hz(m), hi = (m - 38) / 40, T = lerp(3.6, 1.9, hi), o = { t60: lerp(5.2, 1.9, hi), damp: lerp(0.38, 0.12, hi), soft: lerp(2100, 4600, hi), pos: 0.17 };
  const a = string(f * 0.9997, T, r, o), b = string(f * 1.0004, T, r, { ...o, t60: o.t60 * 0.55 }), x = new Float64Array(a.length);
  for (let i = 0; i < x.length; i++) x[i] = a[i] * 0.75 + b[i] * 0.45;
  // Caixa: ar, tampo e um pouco de unha
  const y = gain(x.slice(), 0.55);
  for (const [q, z, k] of [[104, 6, 0.55], [207, 7, 0.55], [392, 6, 0.32], [640, 5, 0.18]]) mix(y, bp(x.slice(), q, z), 0, k);
  hit(y, 0.0005, 0.004, 1500, 0.8, 0.5, r);
  thud(y, 0.0005, 108, 0.012, 0.35);
  shape(y, [[0, 0], [0.0012, 1], [T - 0.25, 1], [T, 0]]);
  return wet(hp(y, 60), 0.30);
}
function flute(m, r) {
  const f = hz(m), T = 3.6, n = N(T), o = new Float64Array(n), H = [1, 0.34, 0.16, 0.06, 0.03], j = drift(n, 5, r), k = drift(n, 2, r);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, v = clamp((t - 0.45) / 0.9), vib = Math.sin(TAU * 5 * t + Math.sin(t * 1.3)) * v, fr = f * (1 + vib * 0.0062 + (j[i] - 0.5) * 0.004 - 0.018 * Math.exp(-t / 0.035));
    p += (TAU * fr) / SR;
    let s = 0;
    for (let h = 0; h < 5; h++) s += H[h] * (h ? 0.8 + 0.4 * k[i] : 1) * Math.sin(p * (h + 1) + h);
    o[i] = s * (1 + vib * 0.10);
  }
  shape(o, [[0, 0], [0.05, 0.75], [0.16, 1], [2.9, 0.86], [T, 0]]);
  // Sopro passando pela borda
  const w = white(n, r), br = new Float64Array(n);
  for (const [q, z, a] of [[f, 5, 0.5], [f * 2, 6, 1], [f * 3, 5, 0.7], [f * 5, 2, 0.35]]) mix(br, bp(w.slice(), Math.min(q, 9000), z), 0, a);
  mix(o, shape(unit(br), [[0, 0], [0.018, 1], [0.09, 0.42, -1], [2.9, 0.34], [T, 0]]), 0, 0.12);
  return wet(o, 0.42);
}
// Arco: dente de serra irregular dentro de uma caixa ressonante
function bowed(m, r, T, o = {}) {
  const f = hz(m), n = N(T), x = new Float64Array(n), d = drift(n, 7, r), v0 = o.vib ?? 0.0085, dt = o.det || 0, ph = r.n() * TAU, rate = r.r(5, 5.7);
  let p = r.n();
  for (let i = 0; i < n; i++) {
    const t = i / SR, fr = f * (1 + dt) * (1 + v0 * (o.now ? 1 : clamp((t - 0.35) / 0.7)) * Math.sin(TAU * rate * t + ph) + (d[i] - 0.5) * 0.005), dp = fr / SR;
    p += dp;
    if (p >= 1) p -= 1;
    // Serra com cantos arredondados: sem agudos falsos
    let s = 2 * p - 1;
    if (p < dp) s -= 2 * (p / dp) - (p / dp) ** 2 - 1;
    else if (p > 1 - dp) {
      const u = (p - 1) / dp;
      s -= u * u + 2 * u + 1;
    }
    x[i] = s;
  }
  return x;
}
const wood = (x, L, k) => {
  const y = gain(x.slice(), k);
  for (const [q, z, a] of L) mix(y, bp(x.slice(), q, z), 0, a);
  return y;
};
function cello(m, r) {
  const T = 4.2, x = bowed(m, r, T), n = x.length;
  lp(x, 3400, 0.6);
  const y = wood(x, [[98, 5, 0.6], [185, 6, 0.9], [265, 5, 0.7], [430, 5, 0.8], [640, 5, 0.5], [1150, 4, 0.35], [2100, 3, 0.2]], 0.30), b = band(white(n, r), 900, 4800), g = drift(n, 40, r);
  for (let i = 0; i < n; i++) b[i] *= 0.4 + g[i];
  mix(y, unit(b), 0, 0.035);
  shape(y, [[0, 0], [0.13, 0.8], [0.4, 1], [3.3, 0.9], [T, 0]]);
  return wet(hp(y, 45), 0.34);
}
function strings(m, r) {
  const T = 4.4, X = 1.1, y = buf(T);
  for (let i = 0; i < 9; i++) mix(y, loopify(bowed(m, r, T + X + 0.05, { det: r.g() * 0.0035, vib: r.r(0.003, 0.006), now: 1 }), T, X), 0, r.r(0.7, 1));
  // Filtros aplicados em volta, para não abrir a emenda
  const z = new Float64Array(y.length * 2);
  z.set(y);
  z.set(y, y.length);
  lp(z, 2600, 0.5);
  return wood(z, [[240, 2, 0.4], [480, 2, 0.5], [1100, 2, 0.35], [2300, 2, 0.22]], 0.5).slice(y.length);
}
function glassPad(m, r) {
  const T = 5, o = buf(T), f = hz(m);
  for (const [k, a, q] of [[1, 1, 1], [1, 0.8, 2], [2, 0.16, 3], [2.99, 0.08, 2], [4, 0.04, 1]]) {
    const c = (Math.round(f * k * T) + (q === 2 && k === 1 ? 1 : 0)) / T, s = r.n() * TAU, u = r.n() * TAU;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      o[i] += a * Math.sin(TAU * c * t + s) * (0.72 + 0.28 * Math.sin((TAU * q * t) / T + u));
    }
  }
  const w = loopify(bp(white(N(T + 0.9), r), f, 24), T, 0.8);
  return mix(unit(o), unit(w), 0, 0.07);
}
const multi = (L, f, o) => ({ n: L.length, hz: L.map(hz), f: (r, i) => f(L[i], r), ...o });

export default {
  m_violao: multi(VIOLAO, guitar, { lu: -20 }),
  m_kalimba: multi(KAL, (m, r) => {
    const o = buf(1.9);
    kalimba(o, 0.0005, hz(m), 0.8, r, lerp(0.5, 0.26, (m - 57) / 30));
    modes(o, 0.0005, [[hz(m) * 1.003, 0.3, 0.12]], 1);
    return wet(o, 0.17);
  }, { fino: 1, lu: -20 }),
  m_flauta: multi(FLA, flute, { lu: -20 }),
  m_cello: multi(CEL, cello, { lu: -20 }),
  m_cordas: multi(COR, strings, { lu: -20, loop: 4.4 }),
  m_vidro: multi(VID, glassPad, { lu: -20, loop: 5 }),
  // Bordão muito grave, com harmônicos que o celular alcança
  m_bordao: { n: 1, hz: [hz(26)], loop: 6, lu: -20, f(r) {
    const T = 6, o = buf(T), f = hz(26);
    for (const [k, a, q] of [[1, 1, 1], [2, 0.8, 2], [3, 0.55, 1], [4, 0.42, 3], [5, 0.3, 2], [6, 0.24, 4], [8, 0.18, 3], [10, 0.1, 5], [12, 0.07, 2]]) {
      const c = Math.round(f * k * T) / T, s = r.n() * TAU, u = r.n() * TAU;
      for (let i = 0; i < o.length; i++) o[i] += a * Math.sin((TAU * c * i) / SR + s) * (0.6 + 0.4 * Math.sin((TAU * q * i) / o.length + u));
    }
    return mix(unit(o), unit(loopify(band(pink(N(T + 0.9), r), 60, 420), T, 0.8)), 0, 0.16);
  } },
  // ---- Percussão ----
  m_surdo: { n: 2, lu: -23, f(r) {
    const o = buf(1.1);
    modes(o, 0.001, [[61, 0.20, 1], [109, 0.10, 0.6], [158, 0.07, 0.45], [246, 0.04, 0.35], [390, 0.022, 0.25]], 1, { bend: 0.35, at: 0.002 });
    hit(o, 0.001, 0.010, 420, 0.7, 0.8, r);
    return wet(o, 0.24);
  } },
  m_udu: { n: 3, lu: -26, f(r, i) {
    const o = buf(0.7);
    if (i === 0) {
      // Boca do pote: o ar assobia grave e sobe
      let p = 0;
      for (let j = 0; j < o.length; j++) {
        const t = j / SR;
        p += (TAU * (88 + 70 * (1 - Math.exp(-t / 0.09)))) / SR;
        o[j] = (Math.sin(p) + 0.35 * Math.sin(2 * p) + 0.18 * Math.sin(3 * p)) * Math.exp(-t / 0.13) * Math.min(1, t / 0.004);
      }
      hit(o, 0.001, 0.005, 700, 0.8, 0.5, r);
    } else {
      strike(o, 0.001, dense(r, i === 1 ? 520 : 820, 6200, 14, 0.014, { damp: 0.5, tilt: 0.3 }), 0.9, r, { exc: 0.0025 });
      modes(o, 0.001, [[i === 1 ? 610 : 960, 0.03, 0.4]], 1);
    }
    return wet(o, 0.22);
  } },
  m_caxixi: { fino: 1, n: 3, lu: -30, f(r) {
    const o = buf(0.3);
    mix(o, grains(0.16, 3600, 10500, 210, r, [[0, 0], [r.r(0.02, 0.045), 1, 1], [0.07, 0.5, -1], [0.15, 0, -1]]), 0, 0.5);
    return wet(o, 0.12);
  } },
  m_pele: { n: 3, lu: -25, f(r, i) {
    const o = buf(0.9), k = i === 0;
    if (k) modes(o, 0.001, [[94, 0.14, 1], [152, 0.08, 0.55], [214, 0.06, 0.4], [330, 0.03, 0.3]], 1, { bend: 0.25, at: 0.0015 });
    else modes(o, 0.001, [[260 + i * 60, 0.05, 0.6], [470 + i * 90, 0.035, 0.6], [820, 0.02, 0.4], [1350, 0.012, 0.3]], 1, { bend: 0.1 });
    hit(o, 0.001, k ? 0.006 : 0.003, k ? 600 : 2100, 0.7, 0.8, r);
    return wet(o, 0.24);
  } },
  // Berimbau: arame batido, cabaça e a moeda que chia
  m_berimbau: { n: 3, hz: [146.83, 164.81, 146.83], lu: -23, f(r, i) {
    const f = [146.83, 164.81, 146.83][i], T = i === 2 ? 0.5 : 1.7, x = string(f, T, r, { t60: i === 2 ? 0.35 : 2.4, damp: 0.10, soft: 6500, pos: 0.11 }), y = wood(x, [[330, 5, 0.9], [560, 5, 0.6], [1250, 4, 0.4]], 0.45);
    if (i === 2) {
      const n = y.length, b = band(white(n, r), 1800, 7000);
      for (let j = 0; j < n; j++) b[j] *= Math.max(0, Math.sin((TAU * f * j) / SR)) ** 3;
      mix(y, shape(unit(b), [[0, 0], [0.004, 1], [0.22, 0.2, -1], [0.45, 0]]), 0, 0.5);
    }
    hit(y, 0.001, 0.0022, 1900, 0.8, 1.6, r);
    mix(y, grains(0.12, 3600, 9500, 210, r, [[0, 0], [0.02, 1], [0.11, 0]]), 0, 0.10);
    shape(y, [[0, 1], [T - 0.1, 1], [T, 0]]);
    return wet(y, 0.22);
  } },
  m_prato: { n: 1, lu: -22, f(r) {
    const T = 5, n = N(T), o = buf(T);
    for (let i = 0; i < 6; i++) mix(o, svf(white(n, r), r.l(2600, 9500), 6), 0, r.r(0.5, 1));
    shape(unit(o), [[0, 0], [2.6, 1, 2.6], [T, 0, -1.4]]);
    return wet(o, 0.3);
  } },
  // Metal com arco: para o vulcão e a mata fechada
  m_arco: { n: 2, lu: -22, f(r, i) {
    const T = 5.5, o = buf(T), n = o.length, f0 = i ? 311 : 233;
    for (const [m, a] of [[1, 1], [1.47, 0.7], [2.09, 0.5], [2.94, 0.36], [3.9, 0.2], [5.3, 0.12]]) {
      const g = drift(n, 0.8, r), h = drift(n, 1.4, r);
      let p = r.n() * TAU;
      for (let j = 0; j < n; j++) {
        p += (TAU * f0 * m * (1 + (g[j] - 0.5) * 0.045)) / SR;
        o[j] += a * h[j] ** 1.5 * Math.sin(p);
      }
    }
    shape(unit(o), [[0, 0], [1.6, 1, 1.4], [3.2, 0.8], [T, 0]]);
    return wet(o, 0.5);
  } },
};
