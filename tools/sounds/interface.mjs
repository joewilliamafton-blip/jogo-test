// Interface: chaves de painel, trincos, mapa de papel e notas curtas do mesmo instrumento da música.
import { buf, N, SR, TAU, white, pink, drift, band, svf, env, shape, mix, unit, top, modes, dense, strike, hit, puff } from './dsp.mjs';
import { thud, grains, crackle } from './passos.mjs';

// Kalimba: lingueta de metal sobre caixa de madeira
export function kalimba(o, t, f, k, r, T = 0.34) {
  modes(o, t, [[f, T, 1], [f * 2.0, T * 0.35, 0.10], [f * 5.4, T * 0.09, 0.22], [f * 9.1, 0.012, 0.12]], k, { at: 0.0012 });
  hit(o, t, 0.004, 420, 0.9, k * 0.5, r);
  hit(o, t, 0.0011, 3400, 0.9, k * 0.18, r);
}
const key = (o, t, f, k, r) => {
  hit(o, t, 0.0011, f * 2.2, 0.8, k, r);
  strike(o, t, dense(r, f * 0.4, 5200, 12, 0.006, { damp: 0.4, tilt: 0.25 }), k * 0.5, r, { exc: 0.0012 });
};

export default {
  ui_toque: { n: 2, lu: -33, f(r) {
    const o = buf(0.12);
    key(o, 0.001, r.r(1150, 1300), 1, r);
    return o;
  } },
  ui_abrir: { n: 1, lu: -31, f(r) {
    const o = buf(0.5);
    key(o, 0.001, 820, 1, r);
    mix(o, grains(0.32, 1400, 8000, 60, r, [[0, 0], [0.07, 0.9], [0.16, 0.5], [0.3, 0]]), 0.03, 0.2);
    key(o, 0.2, 1250, 0.4, r);
    return o;
  } },
  ui_fechar: { n: 1, lu: -32, f(r) {
    const o = buf(0.4);
    mix(o, grains(0.2, 1200, 6500, 60, r, [[0, 0], [0.06, 1], [0.18, 0]]), 0, 0.18);
    key(o, 0.15, 760, 1, r);
    thud(o, 0.15, 170, 0.014, 0.3);
    return o;
  } },
  ui_pagina: { n: 3, lu: -31, f(r) {
    const o = buf(0.5);
    mix(o, grains(0.4, 1200, 9000, 55, r, [[0, 0], [0.09, 0.7], [0.2, 0.35], [0.27, 1], [0.38, 0]]), 0, 0.3);
    thud(o, 0.27, 190, 0.014, 0.3);
    return o;
  } },
  ui_pega: { n: 2, lu: -32, f(r) {
    const o = buf(0.25);
    puff(o, 0, 0.09, 1200, 5200, 0.2, r, { rise: 0.4 });
    key(o, 0.055, r.r(900, 1050), 0.5, r);
    return o;
  } },
  ui_solta: { n: 2, lu: -32, f(r) {
    const o = buf(0.25);
    thud(o, 0.001, r.r(190, 220), 0.018, 0.7);
    key(o, 0.001, 640, 0.7, r);
    return o;
  } },
  ui_nao: { n: 1, lu: -30, f(r) {
    const o = buf(0.5);
    for (const t of [0.001, 0.12]) {
      modes(o, t, [[233, 0.045, 0.5], [466, 0.036, 0.6], [699, 0.024, 0.4]], 1, { at: 0.002 });
      hit(o, t, 0.004, 520, 0.8, 0.6, r);
    }
    return o;
  } },
  ui_ok: { fino: 1, n: 1, lu: -30, f(r) {
    const o = buf(1.4);
    kalimba(o, 0.001, 587.33, 0.7, r);
    kalimba(o, 0.10, 880, 0.8, r);
    return o;
  } },
  ui_criar: { fino: 1, n: 1, lu: -28, f(r) {
    const o = buf(1.7);
    strike(o, 0.001, dense(r, 260, 6000, 20, 0.02, { damp: 0.6, tilt: 0.15 }), 0.5, r, { exc: 0.004 });
    [440, 587.33, 698.46, 880].forEach((f, i) => kalimba(o, 0.06 + i * 0.075, f, 0.55 + i * 0.08, r));
    return o;
  } },
  ui_aviso: { n: 1, lu: -32, f(r) {
    const o = buf(1.1);
    kalimba(o, 0.001, 698.46, 0.8, r, 0.26);
    return o;
  } },
};
