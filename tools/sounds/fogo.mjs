// Fazer fogo: graveto girando na tábua, aço raspando a pedra, sopro na brasa e isqueiro.
import { N, SR, band, bp, buf, drift, hit, mix, pink, puff, shape, strike, unit, white, dense } from './dsp.mjs';

export default {
  // Uma descida das palmas: oito vaivéns da madeira, com um chiado que afina no fim
  broca: { n: 3, lu: -25, f(r) {
    const T = 0.98, n = N(T), o = buf(T), a = band(pink(n, r), 260, 1500), b = band(white(n, r), 1700, 5200), g = drift(n, 30, r);
    unit(a), unit(b);
    for (let i = 0; i < n; i++) {
      const t = i / SR, e = Math.abs(Math.sin((t / 0.12) * Math.PI)) ** 0.8 * (t < 0.86 ? 0.75 + t * 0.4 : Math.max(0, (T - t) / 0.12) * 0.4), q = 0.6 + g[i] * 0.8;
      o[i] = (a[i] * 0.5 + b[i] * 0.13 * (0.5 + t)) * e * q;
    }
    const c = bp(white(n, r), 780 + r.r(-60, 60), 26);
    for (let i = 0; i < n; i++) c[i] *= Math.abs(Math.sin((i / SR / 0.12) * Math.PI)) ** 3;
    return mix(o, unit(c), 0, 0.12);
  } },
  // Raspada seca do aço na pedra, com o crepitar das fagulhas
  faisca: { n: 4, lu: -20, f(r) {
    const o = buf(0.6), x = band(white(N(0.075), r), 2600, 11000);
    mix(o, shape(unit(x), [[0, 0], [0.012, 0.7], [0.05, 1], [0.074, 0, -2]]), 0.004, 0.42);
    strike(o, 0.05, dense(r, 2300, 9800, 12, 0.02, { tilt: 0.3 }), 0.4, r, { exc: 0.0012 });
    hit(o, 0.05, 0.004, r.r(900, 1300), 1.2, 0.9, r);
    for (let i = 0; i < 16; i++) hit(o, 0.06 + r.n() ** 1.6 * 0.42, r.l(0.0004, 0.0016), r.l(3500, 11000), 1.5, r.r(0.05, 0.35), r);
    return o;
  } },
  sopra: { n: 2, lu: -27, f(r) {
    const o = buf(1.3);
    puff(o, 0.02, 1.15, 320, 2600, 0.5, r, { rise: 0.35 });
    puff(o, 0.10, 0.95, 2600, 7000, 0.12, r, { rise: 0.4 });
    for (let i = 0; i < 10; i++) hit(o, 0.35 + r.n() * 0.8, r.l(0.0006, 0.002), r.l(1800, 7000), 1.4, r.r(0.05, 0.3), r);
    return o;
  } },
  isqueiro: { n: 2, lu: -25, f(r) {
    const o = buf(0.8);
    for (let i = 0; i < 5; i++) hit(o, 0.01 + i * 0.011, 0.0011, r.r(3800, 6200), 2, 0.5, r);
    hit(o, 0.07, 0.003, 1500, 1.4, 0.8, r);
    puff(o, 0.08, 0.6, 2200, 9000, 0.10, r, { rise: 0.08 });
    puff(o, 0.10, 0.3, 200, 700, 0.25, r, { rise: 0.15 });
    return o;
  } },
};
