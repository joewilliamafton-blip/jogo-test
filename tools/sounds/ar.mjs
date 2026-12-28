// Ar, fogo e terra: ventos, folhagem, fogueira, trovão, vulcão, lava, cristais e cavernas.
import { buf, N, SR, TAU, white, pink, brown, drift, band, bp, lp, hp, svf, env, shape, gain, mix, wrap, unit, top, modes, dense, strike, hit, puff, ping, bubble, poisson, creak, sat, lerp, clamp, loopify, mul, tail, whistle } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';
import { glass, TOM } from './golpes.mjs';

const loopNoise = (f, T, r, X = 0.8) => loopify(f(N(T + X + 0.05), r), T, X);
// Folhas batendo: grãos macios cuja densidade segue a rajada
function rustle(T, a, b, dens, d0, d1, r, o = {}) {
  const x = buf(T), g = drift(x.length, o.hz || 0.45, r, true), h = drift(x.length, 5, r, true), L = x.length;
  for (let i = 0, m = dens * T; i < m; i++) {
    const j0 = (r.n() * L) | 0, v = g[j0] * 0.75 + h[j0] * 0.35;
    if (r.n() > v) continue;
    const n = N(r.r(d0, d1)), f = r.l(a, b), w = (TAU * f) / SR, q = 0.10 + 0.25 * r.n(), k = r.r(0.15, 1) ** 1.6 * (0.3 + v);
    // Ruído estreito: seno com fase que se perde
    let p = r.n() * TAU, z = 0;
    for (let j = 0; j < n; j++) {
      z = z * 0.6 + (r.n() - 0.5) * q * 6;
      p += w + z;
      x[(j0 + j) % L] += Math.sin(p) * k * Math.sin((j / n) * Math.PI) ** (o.pow || 1.5);
    }
  }
  return x;
}
// Assobio do vento em quinas e galhos: ressonância fina que vagueia
function howl(T, f0, f1, q, r, hz = 0.35) {
  const n = N(T + 0.9), f = drift(n, hz, r), x = svf(white(n, r), (t, i) => f0 * (f1 / f0) ** f[i], q), a = drift(n, hz * 1.6, r);
  for (let i = 0; i < n; i++) x[i] *= a[i] ** 2.2;
  return loopify(x, T, 0.8);
}
// Descarga elétrica: soma de ondas de choque vindas de um caminho tortuoso
function bolt(out, t, T, n, k, r, o = {}) {
  let a = 0;
  const L = [];
  for (let i = 0; i < n; i++) {
    const u = r.n() ** (o.pw || 1.7);
    L.push([t + u * T, k * (1 - u * 0.8) * r.r(0.15, 1) ** 2, r.r(o.d0 || 0.0016, o.d1 || 0.007)]);
  }
  for (const [t0, e, d] of L) {
    const m = N(d), i0 = Math.round(t0 * SR);
    for (let j = 0; j < m && i0 + j < out.length; j++) if (i0 + j >= 0) out[i0 + j] += e * (1 - (2 * j) / m);
  }
  return out;
}
function rumble(T, f, r, e, hz = 2.2) {
  const n = N(T), x = lp(lp(brown(n, r), f), f), g = drift(n, hz, r), h = drift(n, hz * 4, r);
  for (let i = 0; i < n; i++) x[i] *= 0.2 + g[i] ** 2 * 1.3 + h[i] ** 3 * 0.8;
  return shape(unit(x), e);
}
// Estalos de lenha: força em lei de potência, poucos altos e muitos baixos
function pops(T, rate, r, o = {}) {
  const x = buf(T), g = drift(x.length, 0.8, r, true);
  for (let i = 0, m = rate * T; i < m; i++) {
    const t = r.n() * T;
    if (r.n() > 0.25 + g[(t * SR) | 0]) continue;
    const y = buf(0.05), k = Math.min(1, 0.10 / (r.n() + 0.02) ** 0.9 * 0.5), f = r.l(700, 7500);
    hit(y, 0.0004, r.l(0.0005, 0.0045), f, r.r(0.8, 2.5), k, r);
    if (r.n() < 0.25) hit(y, r.r(0.003, 0.02), 0.0012, f * 1.3, 1.2, k * 0.6, r);
    wrap(x, y, t);
  }
  return x;
}

export default {
  // ---- Ventos (o jogo controla força e filtro) ----
  vento: { loop: 12, lu: -30, f(r) {
    const T = 12, a = drift(N(T), 0.5, r, true), o = unit(loopNoise((n, q) => svf(pink(n, q), ((d) => (t, i) => 170 + 330 * d[i])(drift(n, 0.5, q)), 0.8), T, r));
    mix(o, unit(loopNoise((n, q) => svf(pink(n, q), ((d) => (t, i) => 480 + 620 * d[i])(drift(n, 0.6, q)), 1.1), T, r)), 0, 0.5);
    return mul(o, a, 0.45, 1.1);
  } },
  uivo: { loop: 14, lu: -32, f(r) {
    const T = 14, o = unit(howl(T, 330, 560, 16, r));
    mix(o, unit(howl(T, 620, 1000, 22, r, 0.45)), 0, 0.7);
    mix(o, unit(howl(T, 1150, 1700, 26, r, 0.5)), 0, 0.3);
    mix(o, unit(loopNoise((n, q) => band(pink(n, q), 200, 1200), T, r)), 0, 0.25);
    return o;
  } },
  folhas: { loop: 10, lu: -31, f(r) {
    const T = 10, o = unit(rustle(T, 1700, 6800, 950, 0.006, 0.05, r)), g = drift(o.length, 0.45, r, true);
    return mix(o, unit(mul(loopNoise((n, q) => band(pink(n, q), 1500, 8000), T, r), g, 0.15, 1.2)), 0, 0.45);
  } },
  palmas: { loop: 9, lu: -31, f(r) {
    const T = 9, o = unit(rustle(T, 1100, 4600, 330, 0.004, 0.022, r, { hz: 0.6, pow: 0.8 }));
    mix(o, unit(rustle(T, 2200, 7000, 500, 0.01, 0.06, r, { hz: 0.6 })), 0, 0.55);
    return o;
  } },
  capim: { loop: 8, lu: -35, f(r) {
    const T = 8, o = unit(rustle(T, 2800, 8800, 800, 0.01, 0.07, r, { hz: 0.7 })), g = drift(o.length, 0.7, r, true);
    return mix(o, unit(mul(loopNoise((n, q) => band(white(n, q), 3000, 9500), T, r), g, 0.1, 1.2)), 0, 0.6);
  } },
  areiaVento: { loop: 9, lu: -32, f(r) {
    const T = 9, g = drift(N(T), 0.6, r, true), h = drift(N(T), 21, r, true), x = loopNoise((n, q) => band(white(n, q), 2300, 9500), T, r);
    for (let i = 0; i < x.length; i++) x[i] *= (0.1 + g[i] ** 1.6 * 1.3) * (0.6 + 0.6 * h[i]);
    return mix(unit(x), unit(loopNoise((n, q) => svf(pink(n, q), ((d) => (t, i) => 240 + 420 * d[i])(drift(n, 0.5, q)), 0.9), T, r)), 0, 0.8);
  } },
  caverna: { loop: 14, lu: -35, f(r) {
    const T = 14, o = unit(howl(T, 86, 128, 7, r, 0.25));
    mix(o, unit(howl(T, 205, 290, 11, r, 0.3)), 0, 0.6);
    mix(o, unit(howl(T, 410, 560, 15, r, 0.35)), 0, 0.22);
    return mix(o, unit(loopNoise((n, q) => lp(pink(n, q), 500), T, r)), 0, 0.35);
  } },
  // ---- Fogo ----
  fogo: { loop: 11, lu: -29, f(r) {
    const T = 11, g = drift(N(T), 3.5, r, true), h = drift(N(T), 1.1, r, true), o = loopNoise((n, q) => band(pink(n, q), 70, 480), T, r);
    for (let i = 0; i < o.length; i++) o[i] *= 0.25 + g[i] ** 2 * 1.2 + h[i] * 0.4;
    unit(o);
    const c = loopNoise((n, q) => band(white(n, q), 1500, 7500), T, r);
    mix(o, unit(mul(c, g, 0.12, 0.9)), 0, 0.20);
    return mix(o, top(pops(T, 13, r)), 0, 5.2);
  } },
  tocha: { loop: 5, lu: -33, f(r) {
    const T = 5, g = drift(N(T), 11, r, true), h = drift(N(T), 4, r, true), o = loopNoise((n, q) => band(pink(n, q), 130, 1100), T, r);
    for (let i = 0; i < o.length; i++) o[i] *= 0.15 + g[i] ** 2 * 1.4 + h[i] * 0.4;
    unit(o);
    return mix(o, top(pops(T, 4, r)), 0, 2.4);
  } },
  acende: { n: 2, lu: -24, f(r) {
    const o = buf(1.9);
    mix(o, shape(unit(svf(pink(N(1.7), r), env([[0, 240], [0.22, 900], [1.6, 420]]), 0.8)), [[0, 0], [0.16, 1, 1], [0.4, 0.5, -1], [1.65, 0, -1]]), 0.02, 0.5);
    for (let i = 0; i < 26; i++) hit(o, 0.02 + r.n() ** 1.2 * 1.5, r.l(0.0006, 0.004), r.l(900, 7000), 1.2, r.r(0.1, 0.9) ** 2, r);
    return o;
  } },
  apaga: { n: 2, lu: -24, f(r) {
    const n = N(1.9), x = band(white(n, r), 1600, 11000), g = drift(n, 24, r), o = buf(2);
    for (let i = 0; i < n; i++) x[i] *= 0.4 + g[i] * 0.9;
    mix(o, shape(unit(x), [[0, 0], [0.03, 1], [0.35, 0.55, -1], [1.85, 0, -2.4]]), 0, 0.5);
    puff(o, 0, 0.4, 200, 900, 0.4, r, { rise: 0.1 });
    return o;
  } },
  lenha: { n: 2, lu: -23, f(r) {
    const o = buf(1.3), f = r.r(230, 310);
    strike(o, 0.002, dense(r, f, f * 24, 22, 0.03, { damp: 0.66, tilt: 0.18 }), 0.45, r, { exc: 0.006 });
    strike(o, 0.12, dense(r, f * 1.1, f * 20, 18, 0.026, { damp: 0.66, tilt: 0.2 }), 0.22, r, { exc: 0.006 });
    for (let i = 0; i < 34; i++) hit(o, 0.05 + r.n() ** 1.5 * 1.0, r.l(0.0005, 0.003), r.l(1200, 7500), 1.2, r.r(0.1, 0.8) ** 1.6, r);
    puff(o, 0.04, 0.6, 180, 900, 0.25, r, { rise: 0.2 });
    return o;
  } },
  // Panela e carne na brasa
  chia: { loop: 5, lu: -31, f(r) {
    const T = 5, g = drift(N(T), 14, r, true), o = unit(mul(loopNoise((n, q) => band(white(n, q), 2600, 10500), T, r), g, 0.4, 0.9));
    return mix(o, top(pops(T, 30, r)), 0, 2.6);
  } },
  // ---- Trovão ----
  trovaoPerto: { n: 2, lu: -12, f(r) {
    const T = 6.5, o = buf(T);
    bolt(o, 0.01, 0.10, 60, 1.6, r, { d0: 0.0006, d1: 0.003 });
    bolt(o, 0.02, 1.0, 420, 1.0, r, { d0: 0.001, d1: 0.006, pw: 2.2 });
    sat(top(lp(o, 6500)), 3.2);
    unit(o, 1.1);
    mix(o, rumble(T, 210, r, [[0, 0], [0.05, 0.8], [0.5, 1], [2.2, 0.55, -0.5], [T, 0, -1.6]]), 0, 1.7);
    mix(o, shape(unit(band(pink(N(T), r), 180, 1400)), [[0, 0], [0.04, 1], [0.6, 0.42, -1], [2.5, 0.12, -1], [5, 0]]), 0, 0.8);
    return sat(top(o), 2.6);
  } },
  trovaoMeio: { n: 2, lu: -16, f(r) {
    const T = 8, o = buf(T);
    bolt(o, 0.1, 2.6, 300, 1, r, { d0: 0.004, d1: 0.016, pw: 1.1 });
    unit(lp(lp(o, 900), 1400), 0.5);
    mix(o, rumble(T, 170, r, [[0, 0], [0.4, 0.9, 1], [1.4, 0.6], [2.4, 1], [4.6, 0.4], [T, 0, -1.4]]), 0, 1.4);
    mix(o, shape(unit(band(pink(N(T), r), 150, 750)), [[0, 0], [0.4, 0.8], [2.2, 0.5], [6, 0, -1]]), 0, 0.6);
    return sat(top(o), 1.4);
  } },
  trovaoLonge: { n: 3, lu: -23, f(r) {
    const T = 9, a = r.r(0.8, 1.6), b = r.r(3, 4.4), o = rumble(T, 130, r, [[0, 0], [a, 0.9, 1], [a + 1, 0.4], [b, 1], [b + 1.6, 0.4, -1], [T, 0, -1.5]], 1.6);
    return mix(o, shape(unit(band(pink(N(T), r), 120, 520)), [[0, 0], [a, 0.7, 1], [b, 0.8], [T, 0, -2]]), 0, 0.6);
  } },
  // ---- Vulcão ----
  vulcao: { loop: 15, lu: -26, f(r) {
    const T = 15, n = N(T + 0.9), x = lp(lp(brown(n, r), 75), 110), g = drift(n, 1.7, r), o = unit(loopify(mul(x, g, 0.35, 1), T, 0.8));
    mix(o, unit(loopify(mul(band(pink(n, r), 130, 620), g, 0.2, 1), T, 0.8)), 0, 0.42);
    return o;
  } },
  explosao: { n: 3, lu: -17, f(r) {
    const T = 7, o = buf(T);
    modes(o, 0.05, [[29, 0.7, 1], [43, 0.5, 0.9], [66, 0.32, 0.7]], 1.6, { bend: 0.6, at: 0.02 });
    unit(o, 0.7);
    mix(o, rumble(T, 150, r, [[0, 0], [0.12, 1, -1], [1.4, 0.6, -1], [T, 0, -1.8]], 3), 0, 1.3);
    mix(o, shape(unit(band(pink(N(T), r), 160, 1100)), [[0, 0], [0.06, 1], [0.7, 0.4, -1], [4.4, 0, -1.5]]), 0, 0.75);
    return sat(top(o), 1.5);
  } },
  lava: { loop: 10, lu: -28, f(r) {
    const T = 10, g = drift(N(T), 2, r, true), o = unit(mul(loopNoise((n, q) => band(brown(n, q), 45, 300), T, r), g, 0.3, 1)), b = buf(T);
    // Bolhas grossas: o tom nasce grave e estala
    for (let i = 0; i < 44; i++) {
      const y = buf(0.5), f = r.l(70, 240), k = r.r(0.2, 1) ** 1.5;
      modes(y, 0.002, [[f, 0.045, k], [f * 1.7, 0.03, k * 0.5], [f * 2.9, 0.018, k * 0.3]], 1, { bend: -0.45, at: 0.012 });
      hit(y, 0.05, 0.006, r.l(500, 1600), 0.9, k * 0.4, r);
      wrap(b, y, r.n() * T);
    }
    mix(o, unit(b), 0, 0.85);
    mix(o, unit(mul(loopNoise((n, q) => band(pink(n, q), 350, 1500), T, r), g, 0.2, 1)), 0, 0.3);
    return mix(o, top(pops(T, 9, r)), 0, 2.2);
  } },
  lavaEstoura: { n: 4, lu: -23, f(r) {
    const o = buf(0.9), f = r.r(64, 112);
    modes(o, 0.004, [[f, 0.06, 0.6], [f * 1.8, 0.045, 0.7], [f * 3.1, 0.032, 0.7], [f * 5.2, 0.020, 0.6]], 1, { bend: -0.5, at: 0.014 });
    hit(o, 0.085, 0.014, r.r(420, 760), 0.7, 2.2, r);
    for (let i = 0; i < 12; i++) hit(o, 0.1 + r.n() * 0.5, 0.0016, r.l(1200, 4800), 1.2, r.r(0.05, 0.35), r);
    return o;
  } },
  fumarola: { loop: 7, lu: -32, f(r) {
    const T = 7, g = drift(N(T), 9, r, true), h = drift(N(T), 0.8, r, true), x = loopNoise((n, q) => band(white(n, q), 900, 6500), T, r);
    for (let i = 0; i < x.length; i++) x[i] *= 0.4 + g[i] * 0.4 + h[i] * 0.6;
    return mix(unit(x), unit(loopNoise((n, q) => band(pink(n, q), 150, 700), T, r)), 0, 0.5);
  } },
  // ---- Cristais: afinados com a música da ilha ----
  cristal: { fino: 1, loop: 16, lu: -35, f(r) {
    // Copos de vidro soprados: cada nota incha e some, sempre em número inteiro de voltas
    const T = 16, o = buf(T), n = o.length;
    for (const [f, k, m] of [[293.66, 0.7, 2], [440, 0.9, 3], [587.33, 0.7, 2], [659.25, 0.55, 3], [880, 0.4, 5], [1174.66, 0.22, 4], [1318.5, 0.16, 7]]) {
      const c = Math.round(f * T) / T, c2 = (Math.round(f * T) + r.pick([2, 3, 5])) / T, a = r.n() * TAU, b = r.n() * TAU;
      for (let i = 0; i < n; i++) {
        const t = i / SR, e = (0.5 + 0.5 * Math.sin((TAU * m * t) / T + a)) ** 1.6;
        o[i] += k * e * (Math.sin(TAU * c * t + b) + 0.8 * Math.sin(TAU * c2 * t) + 0.12 * Math.sin(TAU * c * 2 * t));
      }
    }
    unit(o);
    return mix(o, unit(howl(T, 1700, 2600, 30, r, 0.4)), 0, 0.10);
  } },
  sino: { fino: 1, n: 6, lu: -33, f(r, i) {
    const o = buf(2.6), f = [880, 1046.5, 1174.66, 1318.5, 1567.98, 1760][i];
    glass(o, 0.003, f, 0.55, 0.6, r, { click: 0.1, at: 0.002 });
    if (r.n() < 0.6) glass(o, r.r(0.08, 0.3), f * r.pick([1.5, 2, 0.75]), 0.4, 0.25, r, { click: 0.1, at: 0.002 });
    return tail(o, 1.2, 0.35, r, { lp: 5000 });
  } },
  pulso: { fino: 1, n: 1, lu: -19, f(r) {
    const T = 6.5, o = buf(T);
    for (const [f, k] of [[73.42, 1], [146.83, 0.8], [220, 0.6], [293.66, 0.55], [440, 0.4], [587.33, 0.3], [880, 0.18]])
      whistle(o, 0, T, [[0, f * 0.985], [0.14, f], [1, f]], [[0, 0], [0.13, 1, 2], [0.3, 0.6, -1], [1, 0, -2]], { h: [1, 0.12], k, am: [r.r(3, 6), 0.25], r });
    mix(o, shape(unit(svf(white(N(T), r), env([[0, 500], [0.85, 4200, 1], [3, 1100], [T, 500]]), 1.6)), [[0, 0], [0.84, 1, 2.4], [1.4, 0.35, -1], [4.5, 0, -1.5]]), 0, 0.5);
    for (let i = 0; i < 16; i++) glass(o, 0.85 + r.n() ** 1.4 * 1.8, r.pick(TOM) * r.pick([2, 4]), 0.5, r.r(0.03, 0.12), r, { click: 0.1 });
    return sat(top(o), 1.3);
  } },
  // Quatro pilares, quatro notas: chama, onda, lua, vento
  pilar: { fino: 1, n: 4, lu: -20, f(r, i) {
    const o = buf(4), f = [293.66, 349.23, 440, 523.25][i];
    glass(o, 0.002, f, 1.0, 0.8, r, { click: 0.4 });
    glass(o, 0.002, f * 2, 0.7, 0.4, r, { click: 0 });
    whistle(o, 0, 3.6, [[0, f / 2], [1, f / 2]], [[0, 0], [0.1, 0.5], [1, 0, -2]], { h: [1, 0.4, 0.2, 0.1], r });
    return tail(o, 1.4, 0.3, r, { lp: 4200 });
  } },
  altarErro: { n: 1, lu: -21, f(r) {
    const o = buf(2.8);
    for (const [f, t] of [[293.66, 0], [311.13, 0.02], [207.65, 0.10], [155.56, 0.2]]) glass(o, t + 0.002, f, 0.5, 0.5, r, { click: 0.5 });
    thud(o, 0.12, 58, 0.16, 1);
    mix(o, grains(1.4, 120, 900, 24, r, [[0, 0], [0.1, 1], [1.3, 0, -1]]), 0.12, 0.3);
    return o;
  } },
  altarAbre: { fino: 1, n: 1, lu: -17, f(r) {
    const T = 9, o = buf(T);
    // Pedra girando sobre pedra, depois o acorde inteiro da ilha
    mix(o, grains(4.6, 60, 900, 20, r, [[0, 0], [0.5, 1], [3.8, 0.9], [4.5, 0]]), 0, 0.5);
    mix(o, rumble(4.8, 100, r, [[0, 0], [0.4, 1], [4, 0.8], [4.8, 0]]), 0, 0.45);
    thud(o, 4.4, 52, 0.2, 2.2);
    [293.66, 349.23, 440, 523.25, 587.33, 880].forEach((f, i) => {
      glass(o, 4.4 + i * 0.16, f, 1.5, 0.8, r, { click: 0.4 });
      whistle(o, 4.4, 4.5, [[0, f / 2], [1, f / 2]], [[0, 0], [0.2, 0.5], [1, 0, -1]], { h: [1, 0.3, 0.1], k: 0.35, r });
    });
    return o;
  } },
  // Zumbido elétrico do clarão violeta
  clarao: { n: 2, lu: -15, f(r) {
    const T = 3.6, o = buf(T), n = N(T), g = drift(n, 45, r), x = svf(white(n, r), env([[0, 5200], [0.25, 1500], [T, 300]]), 1.2);
    for (let i = 0; i < n; i++) x[i] *= 0.2 + g[i] ** 2 * 1.4;
    mix(o, shape(unit(x), [[0, 0], [0.012, 1], [0.35, 0.4, -1], [2.2, 0, -1.6]]), 0, 0.9);
    whistle(o, 0, T, [[0, 104], [0.3, 73.4, -1], [1, 55]], [[0, 0], [0.01, 1], [0.35, 0.6], [1, 0, -1]], { h: [1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2], k: 0.7, am: [38, 0.5], r });
    mix(o, rumble(T, 140, r, [[0, 0], [0.2, 1], [T, 0, -1.4]]), 0, 0.9);
    return sat(top(o), 1.5);
  } },
};
