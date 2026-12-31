// Postura de quem dirige: uma para cada veículo, refeita a cada quadro para as mãos acompanharem o volante, o freio e a corda.
// Referencial do assento: origem no piso debaixo do quadril, +z para a frente, +x a esquerda.
import { JIPE, ROLIMA } from './models-land.js';
import { VEIC } from './specs.js';

const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const nova = (o) => ({ raiz: 1, sp: [0, 0, 0], knee: [0.1, 0.9, 0.4], elbow: [0.8, -0.6, -0.1], f: 0.85, ...o, legs: { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0] }, hands: { L: new Array(9).fill(0), R: new Array(9).fill(0) } });
const poe = (d, ...v) => {
  for (let i = 0; i < v.length; i++) d[i] = v[i];
};

// Ponto e sentido na borda do volante. a: ângulo a partir do alto, positivo para a esquerda
export function aroDoVolante(c, r, inc, a) {
  const t = inc - Math.PI, cy = -Math.cos(t), cz = -Math.sin(t), s = Math.sin(a), k = Math.cos(a);
  return { p: [c[0] + s * r, c[1] + k * r * cy, c[2] + k * r * cz], t: [k, -s * cy, -s * cz], n: [0, -Math.sin(t), Math.cos(t)] };
}
const FAZ = {
  jipe: {
    P: nova({ hip: [0.335, -0.05, -13], sp: [6, 0, 0], knee: [0.16, 0.95, 0.35], elbow: [0.7, -0.75, -0.1], f: 0.95 }),
    f(V, P) {
      const A = V.E.assento, C = [JIPE.volante[0] - A[0], JIPE.volante[1] - A[1], JIPE.volante[2] - A[2]], g = Math.max(-1.25, Math.min(1.25, V.S.volante));
      for (const [k, a0] of [['L', 1.12], ['R', -1.12]]) {
        const s = k === 'L' ? -1 : 1, q = aroDoVolante(C, 0.2, JIPE.inc, a0 + g);
        poe(P.hands[k], ...q.p, q.t[0] * s, q.t[1] * s, q.t[2] * s, -q.n[0], -q.n[1] * 0.6, -q.n[2]);
      }
      // Pé direito no acelerador ou no freio, esquerdo na embreagem quando troca de marcha
      const ac = Math.max(0, V.e.acel) * (V.S.marcha < 0 ? 0 : 1) + (V.S.marcha < 0 ? Math.max(0, -V.e.acel) : 0), fr = V.e.freio;
      poe(P.legs.L, 0.12, 0.56 + (V.S.troca > 0 ? 0.05 : 0), 8, -26 + (V.S.troca > 0 ? 12 : 0), 0.10);
      poe(P.legs.R, mix(-0.12, -0.02, fr), 0.56, -6, -28 + 16 * Math.max(ac, fr), 0.10);
      P.sp[1] = g * 4;
      P.sp[2] = -V.S.lado * 3;
    },
  },
  rolima: {
    P: nova({ hip: [0.275, -0.07, -20], sp: [20, 0, 0], knee: [0.22, 0.95, 0.2], elbow: [0.9, -0.35, -0.3], f: 0.8 }),
    f(V, P) {
      const z0 = V.E.assento[2], g = V.S.giro, E = V.E.chuta, u = V.S.chute > 0 ? 1 - V.S.chute / E.T : 1, b = V.S.freio, s = Math.sin(g), c = Math.cos(g);
      // Pés no eixo da frente, que gira com eles
      for (const [k, x] of [['L', 0.2], ['R', -0.2]]) poe(P.legs[k], x * c + 0.0 * s, ROLIMA.ef - z0 - x * s - 0.02, g * 57 + (x > 0 ? 6 : -6), -46, 0.135);
      // Freio na direita; a esquerda segura a borda da tábua e dá o impulso no chão
      poe(P.hands.R, -0.222, mix(0.345, 0.32, b), mix(0.23, 0.10, b), 0, 0.92, 0.38, 0.35, -0.3, 0.85);
      const k = ss(0, 0.22, u) * (1 - ss(0.72, 1, u)), v = ss(0.2, 0.66, u);
      poe(P.hands.L, mix(0.215, 0.36, k), mix(0.135, 0.05, k), mix(0.10, mix(0.42, -0.30, v), k), -0.35 * k, 0.12, mix(1, 0.1, k), -0.2, mix(-0.75, -0.9, k), mix(0.35, 0.3, k));
      P.sp[0] = 20 + 16 * k * (1 - v) - 10 * b + Math.max(-12, Math.min(12, -V.S.inc * 14));
      P.sp[1] = 14 * k;
      P.sp[2] = g * 22;
      P.hip[2] = -20 - 6 * b;
    },
  },
  treno: {
    P: nova({ hip: [0.46, -0.06, -16], sp: [16, 0, 0], knee: [0.14, 0.95, 0.25], elbow: [0.75, -0.7, -0.1], f: 0.9 }),
    f(V, P) {
      const E = V.E.chuta, u = V.S.chute > 0 ? 1 - V.S.chute / E.T : 1, g = V.S.giro, b = V.S.freio, k = ss(0, 0.24, u) * (1 - ss(0.74, 1, u)), v = ss(0.22, 0.68, u);
      // Freia com os calcanhares na neve; empurra com a perna direita
      poe(P.legs.L, mix(0.15, 0.40, b), mix(0.70, 0.62, b), 6, mix(-12, -34, b), mix(0.31, 0.02, b));
      poe(P.legs.R, mix(-0.15, -0.42, Math.max(b, k)), mix(mix(0.70, mix(0.55, -0.10, v), k), 0.62, b), -6, mix(mix(-12, mix(-20, 34, v), k), -34, b), mix(0.31, 0.03, Math.max(b, k)));
      const y = 0.66 - 0.05 * k, z = 0.36 - 0.07 * b;
      poe(P.hands.L, 0.16 + g * 0.10, y + g * 0.1, z - g * 0.16, -0.55, 0.75, 0.2, -0.1, 0.05, 1);
      poe(P.hands.R, -0.16 + g * 0.10, y - g * 0.1, z + g * 0.16, 0.55, 0.75, 0.2, 0.1, 0.05, 1);
      P.sp[0] = 16 + 14 * k * (1 - v) - 16 * b + Math.max(-12, Math.min(12, -V.S.inc * 14));
      P.sp[2] = g * 26;
    },
  },
};
export function pose(V) {
  const F = FAZ[V.k];
  F.f(V, F.P);
  return F.P;
}
export { VEIC };
