// A última noite do voo 417: teclado, estilhaço, motor em chamas, pânico na cabine, cinto, máscara e a fuselagem se rasgando.
import { buf, N, SR, TAU, white, pink, brown, drift, band, bp, lp, hp, svf, env, shape, mix, wrap, unit, top, modes, dense, strike, hit, puff, creak, sat, loopify, whistle } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';
import { V, say, breath, babble } from './gente.mjs';

const plate = (o, t, f, T, k, r) => strike(o, t, dense(r, f, 9000, 40, T, { damp: 0.38, tilt: 0.1 }), k, r, { exc: 0.004 });
const rip = (o, t, T, f, k, r) => creak(o, t, T, (u) => 60 + 240 * Math.sin(u * Math.PI) + 90 * r.n(), [[f, 0.02, 1], [f * 1.7, 0.014, 1], [f * 2.9, 0.008, 0.8], [f * 4.6, 0.005, 0.5]], k, r, { jit: 0.6 });
// Vogal com a boca de outra pessoa: garganta mais curta sobe todas as ressonâncias
const boca = (v, k) => v.map(([f, w, g]) => [f * k, w * 1.5, g]);
// Grito: ataque rápido, sustenta tremendo e quebra no fim
function grito(o, t, T, f, k, r, mulher) {
  const g = drift(N(T) + 1, 13, r), at = r.r(0.05, 0.12), q = r.r(0.72, 0.95), v = r.pick([V.a, V.a, V.A, V.e]);
  say(o, t, T, {
    r, f0: (u) => f * (0.72 + 0.34 * Math.min(1, u / at) - 0.24 * Math.max(0, u / T - q) / (1 - q)) * (0.955 + 0.09 * g[(u * SR) | 0]),
    amp: [[0, 0], [at, 1], [T * 0.55, 0.85], [T * 0.86, 0.6], [T, 0]], form: boca(v, mulher ? 1.18 : 1.02), air: 0.35, jit: 0.03, shim: 0.22, rasp: mulher ? 0.10 : 0.20, open: 0.52,
  }, k);
  return o;
}
// O que sobra de um som ouvido entre poltronas e carpete
const longe = (x, f) => lp(lp(hp(x, 170), f), f * 1.5);

export default {
  tecla: { n: 5, lu: -33, f(r) {
    const o = buf(0.16), d = r.r(0.045, 0.07);
    hit(o, 0.002, 0.0011, r.r(2500, 3500), 1.1, 0.8, r);
    hit(o, 0.008, 0.0026, r.r(1050, 1500), 0.9, 1, r);
    modes(o, 0.008, [[r.r(205, 250), 0.007, 0.4], [r.r(560, 700), 0.005, 0.3]], 0.7);
    return hit(o, 0.008 + d, 0.0012, r.r(3000, 4200), 1.2, 0.35, r);
  } },
  // Tampa do notebook: ar espremido, encosto das bordas e o ímã
  fechaNote: { n: 1, lu: -26, f(r) {
    const o = buf(0.7);
    puff(o, 0, 0.17, 500, 3200, 0.05, r, { rise: 0.85 });
    thud(o, 0.16, 128, 0.022, 0.8);
    hit(o, 0.16, 0.004, 1300, 0.8, 1.1, r);
    strike(o, 0.161, dense(r, 380, 5200, 16, 0.012, { damp: 0.5, tilt: 0.3 }), 0.5, r);
    return hit(o, 0.185, 0.0016, 2600, 1, 0.5, r);
  } },
  // Notebook escorregando para dentro da bolsa da poltrona
  guarda: { n: 1, lu: -28, f(r) {
    const o = buf(1.0);
    mix(o, grains(0.5, 420, 4200, 85, r, [[0, 0], [0.08, 0.7], [0.3, 1], [0.46, 0.4], [0.5, 0]]), 0, 0.24);
    thud(o, 0.5, 105, 0.03, 0.9);
    hit(o, 0.5, 0.006, 620, 0.8, 0.8, r);
    return mix(o, grains(0.24, 700, 5200, 70, r, [[0, 0.5], [0.05, 0.7], [0.23, 0]]), 0.52, 0.10);
  } },
  // Lasca de cristal cortando o ar: canta cada vez mais alto e some dentro do motor
  estilhaco: { n: 1, lu: -20, f(r) {
    const T = 1.36, n = N(T), o = buf(T), g = drift(n, 26, r);
    for (const [f, k] of [[1480, 0.7], [2217, 0.5], [3310, 0.4], [4985, 0.22]]) whistle(o, 0, T, (v) => f * (1.02 + 0.10 * v ** 6) * (1 + 0.012 * Math.sin(v * T * 74)), [[0, 0], [0.45, 0.12, 1], [0.86, 0.6, 1.5], [0.965, 1, 1], [1, 0]], { k: k * 0.6, r, rough: 0.004, am: [21, 0.5] });
    const x = svf(white(n, r), env([[0, 900], [1.1, 2600, 1], [1.32, 5200]]), 1.6);
    for (let i = 0; i < n; i++) x[i] *= 0.5 + 0.7 * g[i];
    return mix(o, shape(unit(x), [[0, 0], [0.7, 0.10, 1], [1.22, 0.9, 2.5], [1.33, 1], [T, 0]]), 0, 0.34);
  } },
  // O motor engole a lasca: estalo, explosão, pás voando e a turbina morrendo
  motorExplode: { n: 1, lu: -11, f(r) {
    const T = 4.6, o = buf(T), n = N(T);
    hit(o, 0.002, 0.010, 1900, 0.5, 3.4, r);
    modes(o, 0.012, [[38, 0.42, 1.5], [57, 0.32, 1.3], [92, 0.2, 1], [147, 0.12, 0.8]], 1.5, { bend: 1.4, at: 0.004 });
    unit(o, 0.95);
    mix(o, shape(unit(band(pink(n, r), 70, 2600)), [[0, 0], [0.012, 1.3], [0.32, 0.9, -1], [1.3, 0.34], [T, 0, -1]]), 0, 1);
    mix(o, shape(unit(band(white(n, r), 1800, 9500)), [[0, 0], [0.008, 1], [0.22, 0.45, -1], [1.0, 0.12], [T, 0, -1]]), 0, 0.5);
    for (let k = 0; k < 26; k++) plate(o, 0.02 + r.n() ** 1.7 * 1.5, r.l(280, 1500), r.r(0.012, 0.06), r.r(0.25, 1.1), r);
    rip(o, 0.05, 0.7, 420, 1.7, r);
    crackle(o, 0.06, 1.8, 90, 1500, 8000, 0.0016, 1.0, r);
    // Rotor desbalanceado: batidas que vão ficando lentas junto com o assobio
    let t = 0.34, d = 0.055;
    while (t < 3.6) {
      thud(o, t, r.r(66, 84), 0.034, 1.5 * (1 - t / 4.2));
      hit(o, t, 0.007, 540, 0.8, 1.1 * (1 - t / 4.2), r);
      t += d;
      d *= 1.052;
    }
    const w = buf(T);
    whistle(w, 0.1, 3.9, [[0, 1700], [0.12, 1350, -1], [1, 210, -1.2]], [[0, 0], [0.03, 1], [0.5, 0.5], [1, 0]], { h: [1, 0.55, 0.35, 0.2], k: 0.6, r, rough: 0.03 });
    mix(o, unit(w), 0, 0.30);
    return sat(top(o), 2.6);
  } },
  // O motor engasga: o ar volta pela boca com um tiro de canhão e a labareda ruge para fora
  motorSurto: { n: 3, lu: -14, f(r) {
    const T = 1.7, o = buf(T), n = N(T);
    hit(o, 0.002, 0.007, r.r(900, 1500), 0.6, 2.2, r);
    modes(o, 0.004, [[r.r(46, 58), 0.24, 1.5], [r.r(82, 100), 0.17, 1], [r.r(150, 190), 0.09, 0.6]], 1.5, { bend: 1.1, at: 0.003 });
    unit(o, 0.9);
    mix(o, shape(unit(band(pink(n, r), 90, 1900)), [[0, 0], [0.010, 1.1], [0.16, 0.75, -1], [0.7, 0.26], [T, 0, -1]]), 0, 1);
    mix(o, shape(unit(svf(white(n, r), env([[0, 5200], [0.3, 1800, -1], [T, 500]]), 0.7)), [[0, 0], [0.006, 0.9], [0.14, 0.4, -1], [0.9, 0]]), 0, 0.5);
    for (let k = 0; k < 7; k++) plate(o, r.r(0.01, 0.35), r.l(300, 1300), r.r(0.01, 0.04), r.r(0.2, 0.7), r);
    return sat(top(o), 2.4);
  } },
  // O combustível da asa explode: duas pancadas coladas, o ar empurrado, chapa rasgando e destroços que continuam caindo
  asaExplode: { n: 1, lu: -9, f(r) {
    const T = 6.2, o = buf(T), n = N(T), g = drift(n, 5, r);
    for (const [t, k] of [[0.004, 1], [0.13, 1.25]]) {
      hit(o, t, 0.014, 1300, 0.5, 3 * k, r);
      modes(o, t + 0.006, [[27, 0.7, 1.7], [41, 0.52, 1.6], [63, 0.36, 1.2], [104, 0.22, 0.8]], 1.6 * k, { bend: 1.7, at: 0.005 });
    }
    unit(o, 1);
    mix(o, shape(unit(band(brown(n, r), 26, 420)), [[0, 0], [0.02, 1.2], [0.6, 1, -1], [2.4, 0.42], [T, 0, -1]]), 0, 1.1);
    mix(o, shape(unit(svf(pink(n, r), env([[0, 3400], [0.5, 1300, -1], [2, 520], [T, 220]]), 0.8)), [[0, 0], [0.012, 1.25], [0.5, 0.8, -1], [1.9, 0.30], [T, 0, -1]]), 0, 1);
    const f = band(pink(n, r), 120, 2400);
    for (let i = 0; i < n; i++) f[i] *= 0.3 + 1.1 * g[i];
    mix(o, shape(unit(f), [[0, 0], [0.4, 0.3], [1.0, 0.75], [3, 0.4], [T, 0]]), 0, 0.6);
    for (let k = 0; k < 6; k++) rip(o, 0.05 + k * r.r(0.08, 0.2), r.r(0.4, 0.9), r.l(260, 800), r.r(1.4, 2.4), r);
    for (let k = 0; k < 40; k++) plate(o, 0.05 + r.n() ** 1.6 * 3.2, r.l(200, 1500), r.r(0.012, 0.07), r.r(0.2, 1), r);
    crackle(o, 0.1, 3.6, 75, 1200, 8000, 0.0018, 1, r);
    return sat(top(o), 3);
  } },
  // Porta do capô: a chapa se escancara tremendo no vento, arranca as dobradiças e passa zunindo
  capoVoa: { n: 2, lu: -18, f(r) {
    const T = 1.5, o = buf(T), n = N(T);
    for (let i = 0, t = 0.02; t < 0.36; i++, t += r.r(0.026, 0.040)) plate(o, t, r.l(210, 420), 0.020, 0.6 + i * 0.08, r);
    rip(o, 0.14, 0.34, r.l(300, 460), 2.2, r);
    plate(o, 0.42, 250, 0.09, 2.0, r);
    thud(o, 0.42, 78, 0.06, 1.4);
    unit(o, 0.9);
    const x = svf(pink(n, r), env([[0, 300], [0.44, 700], [0.72, 1900], [T, 380, -1]]), 1.8), w = r.r(15, 21);
    for (let i = 0; i < n; i++) x[i] *= 0.6 + 0.4 * Math.sin((i / SR) * TAU * w);
    return mix(o, shape(unit(x), [[0, 0], [0.40, 0.15], [0.68, 1.1, 1], [T, 0, -1]]), 0, 0.9);
  } },
  // Estilhaço contra a janela: pancada seca e o acrílico trincando em leque
  trinca: { n: 1, lu: -16, f(r) {
    const o = buf(0.9);
    hit(o, 0.002, 0.0022, 2600, 0.8, 2.6, r);
    modes(o, 0.003, [[310, 0.035, 1], [690, 0.022, 0.8], [1420, 0.012, 0.6]], 1.4, { bend: 0.4, at: 0.001 });
    let t = 0.012;
    for (let i = 0; i < 46 && t < 0.7; i++) {
      hit(o, t, r.r(0.0008, 0.0022), r.l(2400, 7800), r.r(1.2, 2.6), r.r(0.25, 1.1) * (1 - t), r);
      t += r.l(0.003, 0.012) * (1 + t * 7);
    }
    return top(o);
  } },
  // Labareda presa ao motor pelo vento, com a asa sacudindo
  motorFogo: { loop: 7, lu: -24, f(r) {
    const T = 7, n = N(T + 0.9), g = drift(n, 9, r), h = drift(n, 2.2, r), x = band(pink(n, r), 90, 1500);
    for (let i = 0; i < n; i++) x[i] *= (0.35 + 0.95 * g[i]) * (0.6 + 0.6 * h[i]);
    const o = unit(loopify(x, T, 0.8));
    mix(o, unit(loopify(lp(brown(n, r), 110), T, 0.8)), 0, 0.75);
    const y = band(white(n, r), 1600, 6500);
    for (let i = 0; i < n; i++) y[i] *= g[i] ** 2;
    mix(o, unit(loopify(y, T, 0.8)), 0, 0.16);
    for (let i = 0; i < 54; i++) {
      const z = buf(0.24);
      thud(z, 0.002, r.r(58, 72), 0.03, 2.0 * r.r(0.6, 1));
      hit(z, 0.002, 0.006, 430, 0.8, 0.9 * r.r(0.4, 1), r);
      wrap(o, z, (i / 54) * T + r.r(-0.004, 0.004));
    }
    for (let i = 0; i < 60; i++) {
      const z = buf(0.03);
      hit(z, 0.001, 0.0016, r.l(1100, 6000), 1.4, r.r(0.4, 2.2), r);
      wrap(o, z, r.n() * T);
    }
    return o;
  } },
  // Cabine em pânico: gente falando por cima, choro, chamados. Nenhuma palavra inteira
  panico: { loop: 9, lu: -25, f(r) {
    const T = 9, o = buf(T);
    for (const [f, sc, k] of [[128, 1, 0.8], [152, 1.04, 0.9], [214, 1.16, 1], [236, 1.18, 0.9], [262, 1.2, 0.8], [118, 0.98, 0.7], [205, 1.14, 0.9]]) {
      for (let i = 0; i < 2; i++) wrap(o, longe(unit(babble(r.r(2.2, 3.6), f * r.r(1.15, 1.4), r, 2, sc)), r.r(1700, 3000)), r.n() * T, k * 0.5);
    }
    for (let i = 0; i < 9; i++) {
      const D = r.r(0.4, 0.9), z = buf(D + 0.1), m = r.n() < 0.65;
      wrap(o, longe(unit(grito(z, 0.01, D, m ? r.r(420, 640) : r.r(250, 360), 1, r, m)), r.r(1700, 2900)), (i + r.n() * 0.8) * (T / 9), r.r(0.22, 0.5));
    }
    // Choro: suspiros curtos em sequência
    for (const [a, f] of [[1.2, 410], [5.6, 470]]) for (let i = 0; i < 5; i++) {
      const z = buf(0.32);
      say(z, 0.01, 0.24, { r, f0: [[0, f * 1.06], [0.24, f * 0.8]], amp: [[0, 0], [0.03, 1], [0.24, 0]], form: boca(V.A, 1.18), air: 0.9, jit: 0.03, rasp: 0.1 });
      wrap(o, longe(z, 2400), a + i * r.r(0.27, 0.33), 0.5 - i * 0.07);
    }
    for (let i = 0; i < 12; i++) {
      const z = buf(0.3);
      thud(z, 0.002, r.r(90, 150), 0.03, 0.8);
      plate(z, 0.004, r.l(300, 900), 0.012, 0.5, r);
      wrap(o, z, r.n() * T, r.r(0.4, 1.2));
    }
    return o;
  } },
  gritos: { n: 3, lu: -18, f(r, i) {
    const T = 3.2, o = buf(T), m = i === 1 ? 9 : 7;
    for (let k = 0; k < m; k++) {
      const D = r.r(0.9, 2.1), z = buf(D + 0.05), w = r.n() < 0.6, d = k < 3 ? 1 : r.r(0.35, 0.7);
      grito(z, 0, D, w ? r.r(520, 820) : r.r(300, 460), 1, r, w);
      mix(o, longe(unit(z), 2200 + 3600 * d), r.r(0, 0.9), d);
    }
    return sat(top(o), 1.4);
  } },
  // Fivela: a fita corre, a lingueta entra e trava; depois o puxão
  cinto: { n: 1, lu: -23, f(r) {
    const o = buf(1.5);
    mix(o, grains(0.30, 900, 6200, 130, r, [[0, 0], [0.06, 0.9], [0.24, 0.8], [0.3, 0]]), 0, 0.12);
    for (const [t, k] of [[0.36, 0.7], [0.405, 1.3]]) {
      hit(o, t, 0.0022, 1900, 0.9, k, r);
      strike(o, t, dense(r, 900, 9000, 22, 0.022, { damp: 0.45, tilt: 0.12 }), 0.9 * k, r, { exc: 0.002 });
      thud(o, t, 170, 0.012, 0.3 * k);
    }
    mix(o, grains(0.36, 700, 5400, 160, r, [[0, 0], [0.04, 1], [0.24, 0.8], [0.35, 0]]), 0.72, 0.17);
    return hit(o, 1.08, 0.003, 1200, 0.9, 0.7, r);
  } },
  // Elástico, copo encostando no rosto e a primeira puxada de ar
  mascaraPoe: { n: 1, lu: -25, f(r) {
    const o = buf(2.3);
    mix(o, grains(0.34, 800, 5200, 110, r, [[0, 0], [0.1, 0.8], [0.33, 0]]), 0, 0.12);
    hit(o, 0.42, 0.005, 700, 0.8, 0.9, r);
    thud(o, 0.42, 150, 0.02, 0.4);
    const z = buf(1.7);
    breath(z, 0, 0.62, true, 1, r);
    breath(z, 0.74, 0.86, false, 0.8, r);
    return mix(o, bp(z, 760, 0.7), 0.55, 1.1);
  } },
  // A própria respiração dentro da máscara
  respira: { loop: 5.2, lu: -27, f(r) {
    const T = 5.2, o = buf(T), z = buf(T);
    for (let i = 0; i < 3; i++) {
      const a = (i * T) / 3 + 0.03;
      breath(z, a, 0.62 + r.r(-0.04, 0.04), true, 0.9, r);
      breath(z, a + 0.74, 0.80 + r.r(-0.04, 0.04), false, 1, r);
    }
    mix(o, bp(z.slice(), 560, 1.1), 0, 1);
    mix(o, bp(z.slice(), 1320, 1.6), 0, 0.5);
    for (let i = 0; i < 3; i++) hit(o, (i * T) / 3 + 0.69, 0.003, 900, 1.1, 0.10, r); // válvula
    return o;
  } },
  // Alerta de terreno da cabine de comando: dois tons que sobem
  terreno: { loop: 1.7, lu: -24, f() {
    const o = buf(1.7);
    for (const t of [0.16, 0.58]) {
      const n = N(0.34), z = new Float64Array(n);
      let p = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        p += (TAU * 420 * (1240 / 420) ** u) / SR;
        z[i] = Math.min(1, u * 30, (1 - u) * 14) * (Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.25 * Math.sin(3 * p));
      }
      mix(o, z, t);
    }
    return bp(o, 1300, 0.4);
  } },
  // Alumínio cedendo de uma vez e o ar da noite entrando pelo buraco
  rasga: { n: 2, lu: -12, f(r, i) {
    const T = i ? 5 : 3.6, o = buf(T), n = N(T), g = drift(n, 7, r);
    modes(o, 0.004, [[44, 0.4, 1.4], [71, 0.28, 1.1], [113, 0.18, 0.9], [190, 0.1, 0.6]], 1.3, { bend: 0.8, at: 0.004 });
    unit(o, 0.7);
    for (let k = 0; k < (i ? 7 : 4); k++) rip(o, 0.01 + k * r.r(0.16, 0.34), r.r(0.5, 1.1), r.l(240, 900), r.r(1.4, 2.6), r);
    for (let k = 0; k < (i ? 46 : 28); k++) plate(o, r.n() ** 1.5 * T * 0.6, r.l(180, 1100), r.r(0.01, 0.06), r.r(0.2, 1), r);
    crackle(o, 0.02, 1.6, 80, 1500, 8000, 0.0016, 1, r);
    const x = svf(pink(n, r), env([[0, 500], [0.5, 1500], [T, 420]]), 0.8);
    for (let j = 0; j < n; j++) x[j] *= 0.5 + 0.8 * g[j];
    mix(o, shape(unit(x), [[0, 0], [0.12, 1], [T * 0.5, 0.7], [T, 0, -1]]), 0, 1);
    return sat(top(o), 2.4);
  } },
  // O que restou do avião mergulhando: vento que sobe de tom e a turbina sem carga
  despenca: { n: 1, lu: -15, f(r) {
    const T = 3.7, n = N(T), o = buf(T), g = drift(n, 11, r);
    const x = svf(pink(n, r), env([[0, 320], [2.4, 1000, 0.6], [3.4, 1900, 1]]), 1.1);
    for (let i = 0; i < n; i++) x[i] *= 0.45 + 0.75 * g[i];
    mix(o, shape(unit(x), [[0, 0], [0.2, 0.5], [3.2, 1.25, 1], [3.5, 1.2], [T, 0]]), 0, 1);
    const w = buf(T);
    for (const [f, k] of [[620, 1], [934, 0.6], [1870, 0.35]]) whistle(w, 0, T, (v) => f * (1 + 0.85 * v * v) * (1 + 0.03 * g[Math.min(n - 1, (v * n) | 0)]), [[0, 0], [0.1, 0.4], [0.9, 1, 1], [1, 0]], { h: [1, 0.5, 0.3], k, r, rough: 0.012 });
    mix(o, unit(w), 0, 0.5);
    mix(o, shape(unit(lp(brown(n, r), 130)), [[0, 0], [0.3, 0.7], [3.3, 1.2], [T, 0]]), 0, 0.6);
    for (let k = 0; k < 9; k++) rip(o, r.r(0.1, 2.9), r.r(0.2, 0.5), r.l(300, 1000), r.r(0.3, 0.9), r);
    return sat(top(o), 1.6);
  } },
};
