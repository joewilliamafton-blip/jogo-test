// Água: rio, cachoeira, lago, mar, chuva, gotas, mergulho, nado, pesca e recipientes.
import { buf, N, SR, TAU, white, pink, brown, drift, band, bp, lp, hp, svf, env, shape, gain, mix, wrap, unit, top, modes, dense, strike, hit, puff, ping, bubble, poisson, creak, sat, lerp, clamp, loopify, mul } from './dsp.mjs';
import { thud, grains } from './passos.mjs';

// Borbulhar contínuo: bolhas de todos os tamanhos, em ondas de intensidade. Fecha em laço
function gurgle(T, rate, a, b, r, o = {}) {
  const x = buf(T), g = drift(x.length, o.hz || 1.3, r, true);
  for (let i = 0, m = rate * T; i < m; i++) {
    const t = r.n() * T, v = g[(t * SR) | 0];
    if (r.n() > 0.25 + v * 0.75) continue;
    const mm = r.l(a, b);
    bubble(x, t, mm, (mm / b) ** (o.p ?? 0.8) * r.r(0.15, 1) ** 2, r.r(0.02, o.rise ?? 0.25), true);
  }
  return x;
}
// Ruído de água correndo, em laço
function flow(T, a, b, r, o = {}) {
  const x = loopify(band(pink(N(T + 0.8), r), a, b), T, 0.7), g = drift(x.length, o.hz || 0.8, r, true), h = drift(x.length, 9, r, true);
  for (let i = 0; i < x.length; i++) x[i] *= (1 - (o.am ?? 0.35)) + (o.am ?? 0.35) * (g[i] * 1.4 + h[i] * 0.6);
  return x;
}
// Gotas que voltam depois de um respingo
function drops(o, t, T, n, a, b, k, r) {
  for (let i = 0; i < n; i++) {
    const u = r.n() ** 0.8;
    bubble(o, t + u * T, r.l(a, b), k * (1 - u * 0.75) * r.r(0.1, 1), r.r(0.05, 0.25));
  }
}
// Gotas batendo: dens = por segundo, f = faixa do estalo
function patter(T, dens, a, b, dur, r, o = {}) {
  const x = buf(T), g = drift(x.length, o.hz || 0.7, r, true), L = x.length;
  for (let i = 0, m = dens * T; i < m; i++) {
    const t0 = (r.n() * L) | 0;
    if (r.n() > 0.45 + g[t0] * 0.55) continue;
    const f = r.l(a, b), k = r.r(0.05, 1) ** (o.pw || 3), n = N(dur * r.r(0.5, 1.8) * 4), d = Math.exp(-1 / ((n / 4) || 1)), w = (TAU * f) / SR;
    let e = k, p = r.n() * TAU, nz = 0;
    for (let j = 0; j < n; j++) {
      nz = nz * 0.4 + (r.n() - 0.5);
      x[(t0 + j) % L] += e * (Math.sin(p) * 0.6 + nz * 0.7) * Math.min(1, j / 5);
      p += w;
      e *= d;
    }
  }
  return x;
}

export default {
  // ---- Laços ----
  rio: { loop: 9, lu: -27, f(r) {
    const T = 9, o = unit(flow(T, 260, 2600, r));
    mix(o, unit(gurgle(T, 420, 0.55, 8, r)), 0, 0.85);
    mix(o, unit(flow(T, 70, 320, r, { hz: 0.5 })), 0, 0.35);
    return o;
  } },
  riacho: { loop: 9, lu: -30, f(r) {
    const T = 9, o = unit(gurgle(T, 170, 0.9, 7.5, r, { hz: 2.2, rise: 0.4, p: 0.55 }));
    mix(o, unit(gurgle(T, 260, 0.35, 1.4, r, { hz: 1.5 })), 0, 0.4);
    mix(o, unit(flow(T, 500, 3400, r)), 0, 0.28);
    return o;
  } },
  cachoeira: { loop: 8, lu: -19, f(r) {
    const T = 8, o = unit(flow(T, 180, 5200, r, { am: 0.12 }));
    mix(o, unit(flow(T, 40, 210, r, { am: 0.3, hz: 1.4 })), 0, 0.75);
    mix(o, unit(loopify(band(white(N(T + 0.8), r), 2500, 10000), T, 0.7)), 0, 0.28);
    mix(o, unit(gurgle(T, 300, 1, 12, r, { hz: 3 })), 0, 0.22);
    return o;
  } },
  lago: { loop: 11, lu: -36, f(r) {
    const T = 11, o = buf(T);
    for (let t = 0; t < T - 0.4; t += r.r(1.0, 2.1)) {
      const x = buf(1.6), k = r.r(0.4, 1);
      puff(x, 0, r.r(0.6, 1.1), 260, r.r(900, 1500), 0.20 * k, r, { rise: 0.4 });
      drops(x, 0.2, 0.8, 9, 1.6, 7, 0.4 * k, r);
      wrap(o, x, t);
    }
    return mix(unit(o), unit(flow(T, 200, 900, r)), 0, 0.12);
  } },
  mar: { loop: 17, lu: -29, f(r) {
    // Arrebentação distante: ondas largas que se sobrepõem
    const T = 17, o = buf(T);
    for (const t of [0.4, 4.9, 8.2, 12.9]) {
      const x = band(pink(N(8), r), 90, r.r(700, 1100)), y = band(white(N(8), r), 900, 5200), e = env([[0, 0], [2.4, 0.7, 1.2], [3.1, 1], [4.6, 0.45, -1], [7.9, 0, -2]]);
      wrap(o, shape(unit(x), e), t, r.r(0.75, 1));
      wrap(o, shape(unit(y), env([[0, 0], [2.7, 0.3, 2], [3.4, 1], [5, 0.4, -1], [7.8, 0, -2]])), t, 0.16);
    }
    return mix(o, unit(flow(T, 60, 480, r, { hz: 0.4 })), 0, 0.22);
  } },
  submerso: { loop: 10, lu: -31, f(r) {
    const T = 10, o = unit(flow(T, 40, 260, r, { hz: 0.5, am: 0.5 }));
    mix(o, unit(flow(T, 260, 900, r, { hz: 0.7, am: 0.7 })), 0, 0.22);
    mix(o, unit(gurgle(T, 7, 4, 14, r, { hz: 0.7, rise: 0.5, p: 0.3 })), 0, 0.2);
    return o;
  } },
  chuvaChao: { loop: 8, lu: -28, f(r) {
    const T = 8, o = unit(patter(T, 1500, 1500, 9000, 0.0011, r));
    mix(o, unit(loopify(band(pink(N(T + 0.8), r), 900, 9000), T, 0.7)), 0, 0.45);
    mix(o, unit(gurgle(T, 90, 0.5, 1.8, r)), 0, 0.22);
    return o;
  } },
  chuvaFolha: { loop: 8, lu: -28, f(r) {
    const T = 8, o = unit(patter(T, 420, 700, 4200, 0.0024, r, { pw: 2 }));
    mix(o, unit(patter(T, 1100, 2200, 8000, 0.0010, r)), 0, 0.5);
    mix(o, unit(loopify(band(pink(N(T + 0.8), r), 1400, 8000), T, 0.7)), 0, 0.35);
    return o;
  } },
  chuvaForte: { loop: 8, lu: -23, f(r) {
    const T = 8, o = unit(loopify(band(pink(N(T + 0.8), r), 350, 9500), T, 0.7));
    mix(o, unit(patter(T, 2600, 1000, 7000, 0.0014, r, { pw: 2.4 })), 0, 0.75);
    mix(o, unit(flow(T, 90, 500, r)), 0, 0.25);
    return o;
  } },
  // Dentro da cabine, barraca ou casa: pele esticada e chapa
  chuvaTeto: { loop: 7, lu: -27, f(r) {
    const T = 7, o = unit(patter(T, 230, 220, 900, 0.010, r, { pw: 2 }));
    mix(o, unit(patter(T, 500, 900, 3600, 0.0022, r)), 0, 0.45);
    mix(o, unit(flow(T, 200, 2200, r)), 0, 0.25);
    return o;
  } },
  // ---- Mar na areia: sobe, quebra, espalha e volta ----
  onda: { n: 3, lu: -21, f(r) {
    const T = 6.6, n = N(T), b = r.r(1.25, 1.7), o = buf(T);
    const low = shape(unit(band(pink(n, r), 60, 420)), [[0, 0], [b - 0.2, 0.55, 1.5], [b + 0.12, 1], [b + 0.9, 0.35, -1], [T, 0, -2]]);
    const mid = shape(unit(svf(pink(n, r), env([[0, 500], [b, 1500], [b + 0.8, 2100], [T, 3600]]), 0.6)), [[0, 0], [b - 0.1, 0.3, 2], [b + 0.18, 1], [b + 1.2, 0.5, -1], [T - 0.8, 0.10, -1], [T, 0]]);
    const g = drift(n, 60, r), hiss = band(white(n, r), 2600, 11000);
    for (let i = 0; i < n; i++) hiss[i] *= 0.35 + g[i] ** 2 * 1.5;
    shape(unit(hiss), [[0, 0], [b, 0.05], [b + 0.5, 0.9, -1], [b + 1.9, 0.6], [b + 3.4, 0.22, -1], [T, 0]]);
    mix(o, low, 0, 0.75);
    mix(o, mid, 0, 0.8);
    mix(o, hiss, 0, 0.34);
    for (let i = 0; i < 130; i++) bubble(o, b + r.n() ** 0.7 * 3.6, r.l(0.5, 6), r.r(0.02, 0.22), 0.15);
    return o;
  } },
  // ---- Gotas ----
  gota: { n: 5, lu: -27, f(r) {
    const o = buf(0.5), m = r.r(1.7, 3.4);
    hit(o, 0.001, 0.0008, 5200, 0.8, 0.25, r);
    bubble(o, r.r(0.012, 0.03), m, 1, r.r(0.12, 0.3));
    if (r.n() < 0.7) bubble(o, r.r(0.06, 0.1), m * r.r(0.55, 0.8), 0.35, 0.2);
    drops(o, 0.03, 0.12, 5, 0.6, 1.4, 0.1, r);
    return o;
  } },
  pingo: { n: 4, lu: -31, f(r) {
    const o = buf(0.3);
    hit(o, 0.001, 0.0011, r.r(2600, 4200), 0.8, 1, r);
    strike(o, 0.001, dense(r, 900, 7000, 9, 0.004, { damp: 0.4, tilt: 0.2 }), 0.3, r, { exc: 0.001 });
    drops(o, 0.004, 0.09, 12, 0.35, 1.0, 0.22, r);
    return o;
  } },
  // ---- Corpo na água ----
  mergulho: { n: 3, lu: -17, f(r) {
    const o = buf(2.6);
    hit(o, 0.002, 0.012, 700, 0.6, 1.2, r);
    puff(o, 0, 0.34, 400, 5200, 0.85, r, { rise: 0.05, fall: 2.4 });
    puff(o, 0.10, 1.1, 1100, 8000, 0.34, r, { rise: 0.14, fall: 2 });
    // Cavidade que se fecha: o "tchibum"
    bubble(o, r.r(0.08, 0.13), r.r(17, 23), 1.3, 0.35);
    bubble(o, r.r(0.17, 0.24), r.r(10, 14), 0.8, 0.4);
    for (let i = 0; i < 70; i++) bubble(o, 0.1 + r.n() ** 1.3 * 1.1, r.l(1.4, 10), r.r(0.04, 0.3), r.r(0.1, 0.4));
    drops(o, 0.35, 1.7, 80, 0.4, 2.2, 0.22, r);
    return o;
  } },
  respingo: { n: 4, lu: -24, f(r) {
    const o = buf(1.1), m = r.r(3.6, 6);
    puff(o, 0, 0.13, 700, 5800, 0.34, r, { rise: 0.05 });
    bubble(o, r.r(0.02, 0.04), m, 0.9, 0.3);
    bubble(o, r.r(0.06, 0.1), m * 0.6, 0.4, 0.3);
    drops(o, 0.05, 0.75, 34, 0.5, 2.6, 0.24, r);
    return o;
  } },
  bracada: { n: 4, lu: -25, f(r) {
    const o = buf(1.2);
    puff(o, 0, 0.26, 450, 3600, 0.4, r, { rise: 0.12 });
    puff(o, 0.18, 0.7, 700, 5200, 0.24, r, { rise: 0.35 });
    for (let i = 0; i < 40; i++) bubble(o, 0.03 + r.n() * 0.75, r.l(1.2, 8), r.r(0.03, 0.26), 0.25);
    drops(o, 0.4, 0.7, 26, 0.45, 1.6, 0.14, r);
    return o;
  } },
  // Agitar os pés e as mãos por baixo da água
  bracadaFunda: { n: 3, lu: -30, f(r) {
    const o = buf(0.9);
    puff(o, 0, 0.6, 110, 700, 0.6, r, { rise: 0.4 });
    for (let i = 0; i < 12; i++) bubble(o, 0.1 + r.n() * 0.5, r.l(3, 11), r.r(0.05, 0.25), 0.5);
    return lp(o, 1500);
  } },
  emerge: { n: 2, lu: -23, f(r) {
    const o = buf(1.9);
    puff(o, 0, 0.5, 500, 5200, 0.55, r, { rise: 0.12 });
    mix(o, shape(unit(patter(1.7, 700, 1400, 8000, 0.0011, r)), [[0, 0], [0.12, 1], [0.6, 0.4, -1], [1.65, 0, -2]]), 0.05, 0.3);
    drops(o, 0.1, 1.5, 70, 0.5, 3, 0.24, r);
    return o;
  } },
  bolhas: { n: 3, lu: -27, f(r) {
    const o = buf(1.4);
    for (let i = 0; i < 30; i++) {
      const u = r.n() ** 1.2;
      bubble(o, 0.02 + u * 1.0, r.l(3.2, 12) * (1 - u * 0.4), r.r(0.2, 1) * (1 - u * 0.6), 0.55);
    }
    return lp(o, 2600);
  } },
  // ---- Recipientes ----
  encher: { n: 1, lu: -25, f(r) {
    // A coluna de ar encurta e o tom sobe enquanto enche
    const T = 1.9, n = N(T), o = buf(2.2), f = env([[0, 380], [T, 1250, 1.4]]), x = pink(n, r), g = drift(n, 26, r), a = svf(x, f, 7), b = svf(x, (t) => f(t) * 2.9, 7);
    for (let i = 0; i < n; i++) a[i] = (a[i] + b[i] * 0.5) * (0.25 + g[i] * 1.2);
    mix(o, shape(unit(a), [[0, 0], [0.08, 1], [T - 0.2, 0.9], [T, 0]]), 0, 0.5);
    for (let i = 0; i < 130; i++) {
      const t = r.n() * 1.75;
      bubble(o, t, r.l(1.2, 5.5) * (1.25 - t * 0.35), r.r(0.05, 0.45), 0.25);
    }
    return o;
  } },
  rega: { n: 2, lu: -28, f(r) {
    const T = 1.4, o = shape(unit(patter(T, 520, 900, 4800, 0.0018, r, { pw: 2 })), [[0, 0], [0.12, 1], [0.9, 0.7], [T, 0]]);
    mix(o, shape(unit(band(pink(N(T), r), 500, 3000)), [[0, 0], [0.1, 1], [0.8, 0.6], [T, 0]]), 0, 0.3);
    return o;
  } },
  // ---- Pesca ----
  boia: { n: 2, lu: -26, f(r) {
    const o = buf(0.7);
    puff(o, 0, 0.06, 1100, 6000, 0.18, r, { rise: 0.05 });
    bubble(o, 0.016, r.r(4.2, 5.2), 1, 0.32);
    bubble(o, 0.075, 2.6, 0.35, 0.3);
    drops(o, 0.06, 0.4, 12, 0.6, 1.8, 0.14, r);
    return o;
  } },
  belisca: { n: 3, lu: -30, f(r) {
    const o = buf(0.4);
    bubble(o, 0.004, r.r(2.6, 3.8), 1, 0.35);
    if (r.n() < 0.6) bubble(o, r.r(0.05, 0.1), r.r(2, 3), 0.5, 0.35);
    drops(o, 0.02, 0.2, 5, 0.6, 1.4, 0.12, r);
    return o;
  } },
  puxa: { n: 2, lu: -21, f(r) {
    const o = buf(1.1);
    puff(o, 0, 0.18, 500, 5000, 0.6, r, { rise: 0.05 });
    bubble(o, 0.03, 9, 1.1, 0.4);
    bubble(o, 0.09, 6, 0.6, 0.4);
    drops(o, 0.05, 0.8, 40, 0.6, 4, 0.3, r);
    return o;
  } },
  peixeBate: { n: 4, lu: -23, f(r) {
    const o = buf(1.1), m = 3 + ((r.n() * 3) | 0);
    for (let i = 0; i < m; i++) {
      const t = i * r.r(0.10, 0.15), k = r.r(0.5, 1);
      hit(o, t + 0.001, 0.006, 900, 0.7, 0.8 * k, r);
      puff(o, t, 0.13, 600, 6000, 0.4 * k, r, { rise: 0.08 });
      for (let j = 0; j < 7; j++) bubble(o, t + r.r(0, 0.1), r.l(1.6, 6), r.r(0.05, 0.3) * k, 0.3);
    }
    drops(o, 0.1, 0.9, 40, 0.5, 2.2, 0.18, r);
    return o;
  } },
  arremesso: { n: 2, lu: -28, f(r) {
    const T = 0.95, n = N(T), o = buf(1), x = svf(white(n, r), (t) => 420 + 900 * Math.exp(-(((t - 0.16) / 0.07) ** 2)), 1.3), y = svf(white(n, r), (t) => 2600 + 900 * Math.exp(-t * 3), 9);
    mix(o, shape(unit(x), (t) => Math.exp(-(((t - 0.16) / 0.075) ** 2))), 0, 0.6);
    mix(o, shape(unit(y), [[0, 0], [0.18, 0], [0.26, 0.5], [0.9, 0, -1]]), 0, 0.12);
    return o;
  } },
  recolhe: { n: 2, lu: -29, f(r) {
    const o = buf(0.8);
    creak(o, 0, 0.5, (u) => 34 + 20 * u, [[2300, 0.002, 1], [3900, 0.0014, 0.8]], 0.35, r, { jit: 0.06, env: () => 1 });
    puff(o, 0.1, 0.5, 900, 5200, 0.12, r, { rise: 0.5 });
    drops(o, 0.1, 0.6, 14, 0.6, 2, 0.16, r);
    return o;
  } },
  // Linha esticada zumbindo: a altura acompanha a tensão no jogo
  linha: { loop: 3, lu: -30, f(r) {
    const T = 3, x = loopify(svf(white(N(T + 0.5), r), 760, 26), T, 0.4), y = loopify(svf(white(N(T + 0.5), r), 1530, 30), T, 0.4), o = mix(unit(x), unit(y), 0, 0.5), g = drift(o.length, 14, r, true);
    return mul(o, g, 0.4, 0.9);
  } },
  linhaParte: { n: 1, lu: -22, f(r) {
    const o = buf(0.9);
    hit(o, 0.001, 0.0012, 3800, 0.7, 1, r);
    modes(o, 0.001, [[690, 0.07, 0.6], [1392, 0.05, 0.4], [2120, 0.03, 0.3], [2860, 0.02, 0.2]], 0.8, { bend: -0.35 });
    puff(o, 0.02, 0.3, 1200, 6000, 0.16, r, { rise: 0.2 });
    return o;
  } },
};
