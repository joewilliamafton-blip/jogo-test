// Passos por superfície, roupa, mochila, pulo, queda, rolamento e escalada.
import { buf, N, SR, white, pink, drift, band, bp, lp, hp, svf, env, shape, gain, mix, unit, top, modes, body, hit, puff, ping, bubble, poisson, creak, sat, dense, strike } from './dsp.mjs';

// Pancada grave e abafada da sola: o tom cai um pouco, como todo impacto macio
export const thud = (o, t, f, T, k) => modes(o, t, [[f, T, k], [f * 1.9, T * 0.6, k * 0.42], [f * 3.2, T * 0.38, k * 0.2]], 1, { bend: 0.7, at: 0.002 });
// Ruído granulado: grãos de tamanhos variados se atritando
export function grains(T, a, b, hz, r, e, o = {}) {
  const n = N(T), x = white(n, r), g = drift(n, hz, r), h = drift(n, hz * 3.7, r);
  band(x, a, b, o.order || 1);
  for (let i = 0; i < n; i++) x[i] *= (0.12 + g[i] ** 2 * 1.6) * (0.35 + h[i] ** 3 * 2);
  return shape(unit(x), e);
}
// Estalos secos espalhados: folhas, gravetos, cascalho
export function crackle(o, t, T, n, a, b, dur, k, r, e = (u) => 1 - u) {
  for (let i = 0; i < n; i++) {
    const u = r.n();
    hit(o, t + u * T, dur * r.r(0.5, 1.6), r.l(a, b), r.r(1.2, 4), k * e(u) * r.r(0.2, 1) ** 1.6, r);
  }
}

const S = {
  areia(r) {
    const o = buf(0.5);
    thud(o, 0.004, r.r(64, 80), 0.024, 0.20);
    mix(o, grains(0.42, r.r(420, 620), r.r(3800, 5200), 95, r, [[0, 0], [0.014, 1], [0.06, 0.5, -2], [0.10, 0.28], [0.145, 0.62], [0.34, 0, -2]]), 0, 0.30);
    mix(o, grains(0.30, 3200, 9500, 160, r, [[0, 0], [0.02, 0.6], [0.09, 0.25], [0.13, 0.5], [0.28, 0, -2]]), 0.006, 0.07);
    return o;
  },
  grama(r) {
    const o = buf(0.55);
    thud(o, 0.012, r.r(80, 104), 0.022, 0.17);
    // Lâminas que dobram e escapam uma a uma
    for (let i = 0; i < 26; i++) {
      const f = r.l(1700, 6000), u = r.n();
      puff(o, (i < 15 ? u * 0.10 : 0.09 + u * 0.17), r.r(0.008, 0.034), f * 0.75, f * 1.7, r.r(0.03, 0.17) * (i < 15 ? 1 : 0.7), r, { rise: r.r(0.15, 0.5) });
    }
    mix(o, grains(0.32, 1500, 6500, 75, r, [[0, 0], [0.02, 0.8], [0.09, 0.35], [0.14, 0.7], [0.30, 0, -1.5]]), 0, 0.055);
    crackle(o, 0.01, 0.24, 14, 1500, 6500, 0.0015, 0.5, r);
    return o;
  },
  mata(r) {
    const o = buf(0.6);
    thud(o, 0.01, r.r(72, 92), 0.024, 0.20);
    crackle(o, 0, 0.09, 26, 1100, 6000, 0.0021, 1.0, r, (u) => 1 - u * 0.6);
    crackle(o, 0.10, 0.20, 24, 1400, 7500, 0.0016, 0.7, r);
    mix(o, grains(0.34, 1300, 7000, 120, r, [[0, 0], [0.01, 0.9], [0.07, 0.35, -1], [0.12, 0.55], [0.32, 0, -2]]), 0, 0.10);
    if (r.n() < 0.4) twig(o, r.r(0.02, 0.09), r.r(0.35, 0.7), r);
    return o;
  },
  terra(r) {
    const o = buf(0.42);
    thud(o, 0.003, r.r(92, 118), 0.026, 0.42);
    hit(o, 0.002, 0.011, r.r(380, 560), 0.9, 0.95, r);
    hit(o, 0.002, 0.004, r.r(1200, 1900), 0.8, 0.4, r);
    hit(o, r.r(0.085, 0.11), 0.012, r.r(420, 640), 1.1, 0.32, r);
    mix(o, grains(0.24, 1500, 6200, 130, r, [[0, 0], [0.004, 1], [0.05, 0.25, -2], [0.10, 0.4], [0.22, 0, -2]]), 0, 0.055);
    crackle(o, 0.01, 0.16, 7, 2200, 6500, 0.0012, 0.35, r);
    return o;
  },
  lama(r) {
    const o = buf(0.62), n = N(0.5);
    thud(o, 0.004, r.r(74, 92), 0.028, 0.34);
    // Sucção: a cavidade abre e o tom sobe quando a bota descola
    const f1 = r.r(260, 340), x = svf(white(n, r), env([[0, f1 * 1.7], [0.06, f1 * 0.9], [0.16, f1], [0.33, f1 * 2.9, 1.5]]), 5.5), g = drift(n, 42, r);
    for (let i = 0; i < n; i++) x[i] *= 0.15 + g[i] ** 2 * 1.7;
    mix(o, shape(unit(x), [[0, 0], [0.006, 1], [0.06, 0.3, -1], [0.17, 0.25], [0.27, 0.95, 1], [0.35, 0, -1]]), 0, 0.22);
    puff(o, 0, 0.07, 500, 3200, 0.16, r, { rise: 0.08 });
    for (let i = 0; i < 12; i++) bubble(o, r.r(0.015, 0.38), r.l(1.6, 6), r.r(0.05, 0.24), 0.25);
    return o;
  },
  neve(r) {
    const o = buf(0.6);
    thud(o, 0.008, r.r(66, 82), 0.022, 0.16);
    // Cristais comprimidos quebram em cadeia: pulsos rápidos num corpo agudo e estreito
    const q = (t, d, a) => creak(o, t, d, (u) => 240 + 260 * Math.sin(u * 3), [[r.r(900, 1250), 0.0018, 0.8], [r.r(1900, 2500), 0.0012, 1], [r.r(3300, 4300), 0.0008, 0.7]], a, r, { jit: 0.5, env: (u) => Math.sin(u * Math.PI) ** 0.8 });
    q(0.0, 0.15, 0.40);
    q(0.12, 0.20, 0.46);
    mix(o, grains(0.36, 1100, 6800, 210, r, [[0, 0], [0.02, 0.8], [0.09, 0.4], [0.15, 0.95], [0.34, 0, -1.5]]), 0, 0.13);
    return o;
  },
  gelo(r) {
    const o = buf(0.42);
    hit(o, 0.001, 0.0022, r.r(1500, 2100), 0.9, 0.9, r);
    strike(o, 0.001, dense(r, r.r(560, 720), 9000, 18, 0.010, { damp: 0.4, tilt: 0.05 }), 0.16, r, { exc: 0.0015 });
    thud(o, 0.001, r.r(110, 140), 0.016, 0.2);
    hit(o, r.r(0.08, 0.1), 0.0018, 2300, 1, 0.35, r);
    mix(o, grains(0.24, 3400, 10500, 260, r, [[0, 0], [0.01, 0.6], [0.06, 0.2], [0.1, 0.55], [0.22, 0, -2]]), 0, 0.045);
    return o;
  },
  cinza(r) {
    const o = buf(0.5);
    thud(o, 0.006, r.r(58, 72), 0.026, 0.24);
    mix(o, grains(0.40, 260, 2300, 80, r, [[0, 0], [0.02, 1], [0.08, 0.4], [0.15, 0.55], [0.38, 0, -2]]), 0, 0.22);
    crackle(o, 0.01, 0.24, 10, 1800, 4800, 0.0013, 0.35, r);
    return o;
  },
  pedra(r) {
    const o = buf(0.4);
    hit(o, 0.001, 0.0026, r.r(1200, 1700), 0.8, 0.8, r);
    strike(o, 0.001, dense(r, r.r(210, 270), 5200, 20, 0.011, { damp: 0.45, tilt: 0.25 }), 0.30, r, { exc: 0.004 });
    thud(o, 0.001, r.r(125, 155), 0.014, 0.34);
    hit(o, r.r(0.085, 0.105), 0.0022, r.r(1500, 2300), 0.9, 0.42, r);
    hit(o, 0.092, 0.006, r.r(320, 460), 1.2, 0.3, r);
    mix(o, grains(0.22, 2400, 9000, 190, r, [[0, 0], [0.005, 0.7], [0.05, 0.15, -2], [0.09, 0.4], [0.20, 0, -2]]), 0, 0.05);
    return o;
  },
  cascalho(r) {
    const o = buf(0.62);
    thud(o, 0.006, r.r(80, 100), 0.024, 0.20);
    for (let i = 0; i < 46; i++) {
      const u = r.n(), t = i < 24 ? u * 0.10 : 0.08 + u ** 1.4 * 0.26, f = r.l(1300, 5200), k = r.r(0.12, 0.7) ** 1.3 * (i < 24 ? 1 : 0.62) * (1 - u * 0.5);
      modes(o, t, [[f, r.r(0.0016, 0.005), k], [f * r.r(1.5, 1.9), 0.0016, k * 0.6]], 1, { at: 0.0001 });
      hit(o, t, 0.0008, f * 1.4, 1, k * 0.8, r);
    }
    mix(o, grains(0.34, 900, 5200, 150, r, [[0, 0], [0.01, 0.9], [0.08, 0.4], [0.13, 0.7], [0.32, 0, -2]]), 0, 0.09);
    return o;
  },
  madeira(r) {
    const o = buf(0.55), f = r.r(96, 128);
    strike(o, 0.001, dense(r, f, 5200, 22, 0.034, { damp: 0.62, tilt: 0.12 }), 0.34, r, { exc: 0.005 });
    hit(o, 0.001, 0.003, r.r(1100, 1700), 0.8, 0.5, r);
    mix(o, grains(0.2, 1800, 7000, 170, r, [[0, 0], [0.004, 0.8], [0.05, 0.2, -2], [0.1, 0.45], [0.18, 0]]), 0, 0.03);
    strike(o, r.r(0.088, 0.1), dense(r, f * 1.1, 4200, 16, 0.028, { damp: 0.6, tilt: 0.2 }), 0.13, r, { exc: 0.006 });
    if (r.n() < 0.5) creak(o, r.r(0.05, 0.12), r.r(0.10, 0.2), (u) => r.r(60, 90) + 60 * u, [[r.r(420, 560), 0.02, 1], [r.r(980, 1300), 0.012, 0.6]], 0.10, r);
    return o;
  },
  metal(r) {
    const o = buf(0.75), f = r.r(150, 182);
    strike(o, 0.001, dense(r, f, 7600, 34, 0.075, { damp: 0.42, tilt: 0.06 }), 0.16, r, { exc: 0.004 });
    mix(o, grains(0.2, 1800, 8000, 170, r, [[0, 0], [0.004, 0.8], [0.05, 0.2, -2], [0.1, 0.45], [0.18, 0]]), 0, 0.05);
    hit(o, 0.001, 0.0022, r.r(1500, 2200), 0.9, 0.7, r);
    thud(o, 0.001, r.r(90, 106), 0.02, 0.22);
    strike(o, 0.097, dense(r, f * 1.06, 6000, 22, 0.05, { damp: 0.42, tilt: 0.15 }), 0.05, r, { exc: 0.006 });
    return o;
  },
  raso(r) {
    // Água pela canela: tapa, lençol de respingos e bolhas presas
    const o = buf(0.85), n = N(0.5), x = svf(white(n, r), env([[0, 2600], [0.05, 1500], [0.4, 800]]), 0.75);
    mix(o, shape(unit(x), [[0, 0], [0.006, 1], [0.05, 0.42, -2], [0.12, 0.30], [0.42, 0, -2.5]]), 0, 0.26);
    thud(o, 0.004, r.r(96, 126), 0.022, 0.2);
    for (let i = 0; i < 42; i++) bubble(o, 0.02 + r.n() ** 1.5 * 0.42, r.l(0.7, 5.5), r.r(0.03, 0.2), r.r(0.05, 0.3));
    for (let i = 0; i < 26; i++) bubble(o, 0.12 + r.n() * 0.5, r.l(0.35, 1.1), r.r(0.02, 0.09), 0.1);
    return o;
  },
};
// Graveto que parte: dois estalos muito próximos com corpo de madeira fina
export function twig(o, t, k, r) {
  const f = r.r(900, 1500);
  for (const [d, a] of [[0, 1], [r.r(0.004, 0.014), 0.7]]) {
    hit(o, t + d, 0.0013, f * 2.4, 0.9, k * a, r);
    modes(o, t + d, [[f, 0.006, 0.6], [f * 1.7, 0.004, 0.5], [f * 2.9, 0.0025, 0.4]], k * a, { at: 0.0001 });
  }
}

const out = {};
// lu = volume alvo em LUFS (janela de 400 ms) a um metro de distância
for (const [k, lu] of [['areia', -33], ['grama', -34], ['mata', -32], ['terra', -33], ['lama', -31], ['neve', -31], ['gelo', -32], ['cinza', -35], ['pedra', -31.5], ['cascalho', -30], ['madeira', -30], ['metal', -29], ['raso', -28.5]])
  out['passo_' + k] = { n: k === 'raso' ? 5 : 6, lu, f: S[k] };

export default {
  AR: 0.10,
  ...out,
  // Tecido e alças da mochila em movimento
  roupa: { n: 4, lu: -40, f(r) {
    const o = buf(0.4);
    for (let i = 0; i < 3; i++) puff(o, r.r(0, 0.16), r.r(0.07, 0.17), r.r(700, 1300), r.r(3200, 5400), r.r(0.06, 0.13), r, { rise: r.r(0.3, 0.6) });
    return o;
  } },
  tralha: { n: 3, lu: -37, f(r) {
    const o = buf(0.5);
    puff(o, 0, 0.16, 400, 2600, 0.10, r, { rise: 0.4 });
    for (let i = 0; i < 3; i++) modes(o, r.r(0.02, 0.16), body(r, r.r(1500, 2300), [1, 1.7, 2.6], 0.014, { tilt: 0.6 }), r.r(0.05, 0.12));
    thud(o, 0.03, 120, 0.02, 0.25);
    return o;
  } },
  // Corpo inteiro no chão: por baixo do som da superfície
  tombo: { n: 3, lu: -21, f(r) {
    const o = buf(0.8);
    thud(o, 0.002, r.r(60, 70), 0.06, 0.8);
    hit(o, 0.002, 0.022, 280, 0.7, 1.3, r);
    hit(o, 0.002, 0.007, 900, 0.7, 0.6, r);
    puff(o, 0, 0.22, 300, 2600, 0.2, r, { rise: 0.05 });
    thud(o, r.r(0.09, 0.13), 74, 0.04, 0.5);
    for (let i = 0; i < 4; i++) modes(o, r.r(0.03, 0.22), body(r, r.r(1200, 2000), [1, 1.7, 2.6], 0.016, { tilt: 0.6 }), 0.06);
    return o;
  } },
  rolar: { n: 2, lu: -26, f(r) {
    const o = buf(0.9);
    for (const [t, k] of [[0.02, 0.7], [0.17, 1], [0.34, 0.7]]) {
      thud(o, t, r.r(74, 94), 0.034, k * 0.36);
      hit(o, t, 0.012, r.r(340, 520), 0.9, k * 0.4, r);
      puff(o, t - 0.02, r.r(0.14, 0.2), 400, 3400, 0.16 * k, r, { rise: 0.3 });
    }
    return o;
  } },
  escalar: { n: 3, lu: -28, f(r) {
    const o = buf(0.8);
    hit(o, 0.01, 0.012, 420, 1, 0.6, r);
    mix(o, grains(0.4, 900, 5200, 110, r, [[0, 0], [0.05, 0.8], [0.16, 0.35], [0.24, 0.9], [0.38, 0]]), 0.02, 0.16);
    thud(o, 0.30, r.r(80, 100), 0.03, 0.6);
    crackle(o, 0.1, 0.45, 10, 1700, 5500, 0.0014, 0.4, r);
    return o;
  } },
};
