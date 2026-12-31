// Postura de quem dirige: uma para cada veículo, refeita a cada quadro para as mãos acompanharem o volante, o freio e a corda.
// Referencial do assento: origem no piso debaixo do quadril, +z para a frente, +x a esquerda.
import { JIPE, ROLIMA } from './models-land.js';
import { PATIN, BICI } from './models-prim.js';
import { VELEJ } from './models-vela.js';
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
// Gira um vetor em volta do eixo de direção inclinado; ponto: relativo ao pivô do eixo
const vira = (D, a, v, ponto) => {
  const c = Math.cos(a), s = Math.sin(a), ky = Math.cos(D.t), kz = -Math.sin(D.t), x = v[0], y = ponto ? v[1] - D.p[1] : v[1], z = ponto ? v[2] - D.p[2] : v[2], d = (ky * y + kz * z) * (1 - c);
  const r = [x * c + (ky * z - kz * y) * s, y * c + kz * x * s + ky * d, z * c - ky * x * s + kz * d];
  if (ponto) r[1] += D.p[1], r[2] += D.p[2];
  return r;
};
// Mãos no guidão: ponto e eixos do lado esquerdo, espelhados para o direito, tudo girando com a direção
function guidao(V, P, D, p, u, f) {
  const A = V.E.assento, g = V.S.giro;
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const q = vira(D, g, [p[0] * s, p[1], p[2]], 1);
    poe(P.hands[k], q[0] - A[0], q[1] - A[1], q[2] - A[2], ...vira(D, g, [u[0] * s, u[1], u[2]]), ...vira(D, g, [f[0] * s, f[1], f[2]]));
  }
}
const FAZ = {
  patinete: {
    P: nova({ hip: [0.90, -0.05, 5], sp: [10, 0, 0], knee: [0.12, 0.1, 1], elbow: [0.85, -0.6, -0.15], f: 0.9 }),
    f(V, P) {
      const E = V.E.chuta, S = V.S, u = S.chute > 0 ? 1 - S.chute / E.T : 1, k = ss(0, 0.20, u) * (1 - ss(0.74, 1, u)), v = ss(0.20, 0.64, u), b = S.freio, g = S.giro, chao = -V.E.assento[1];
      const h = PATIN.dir.na(PATIN.guia);
      guidao(V, P, PATIN.dir, [0.158, h[1] + 0.0085, h[2] - 0.0155], [-0.95, 0, 0.31], [0.16, -0.42, 0.88]);
      // O pé esquerdo fica na prancha; o direito desce, empurra o chão para trás e volta. Freando, ele pisa na aba da roda
      const alto = 0.10 * ss(0.62, 0.80, u) * (1 - ss(0.88, 1, u)) + 0.05 * (1 - ss(0.10, 0.24, u)) * k;
      poe(P.legs.L, 0.004, 0.085, 6, 0, 0);
      poe(P.legs.R, mix(-0.006, -0.185, k), mix(mix(-0.205, -0.36, b), mix(0.20, -0.52, v), k), mix(-10, -4, k), mix(mix(2, 16, b), mix(-10, 46, v), k), mix(mix(0, 0.075, b), chao + alto, k));
      P.hip[0] = 0.905 - 0.075 * k - 0.05 * b + 0.012 * Math.sin((V.tq = (V.tq || 0) + 0.016) * 3) * (S.v > 1 ? 1 : 0.3);
      P.hip[1] = -0.05 - 0.05 * b + 0.03 * k;
      P.hip[2] = 5 + 9 * k;
      P.sp[0] = 10 + 13 * k * (1 - 0.5 * v) + 6 * b;
      P.sp[1] = -7 * k * (1 - 2 * v);
      P.sp[2] = g * 10;
    },
  },
  bicicleta: {
    P: nova({ hip: [1.005, 0.01, 14], sp: [16, 0, 0], knee: [0.10, 0.35, 1], elbow: [0.72, -0.75, -0.1], f: 0.95 }),
    f(V, P) {
      const S = V.S, A = V.E.assento, h = BICI.dir.na(BICI.guia), F = S.forteK = mix(S.forteK || 0, S.forte ? 1 : 0, 0.12), anda = V.parado < 0 || S.v > 0.25 || S.cad > 0.2;
      guidao(V, P, BICI.dir, [0.250, h[1] + 0.0095, h[2] - 0.0775], [-0.577, 0.05, 0.816], [0.62, -0.50, 0.60]);
      // Pés presos nos pedais; parado, o esquerdo apoia no chão
      const chao = S.apoio = mix(S.apoio ?? 1, anda ? 0 : 1, 0.12);
      for (const [k, s, o] of [['L', 1, 0], ['R', -1, Math.PI]]) {
        const a = S.ped + o, y = BICI.mov[1] + BICI.biela * Math.cos(a) + 0.012, z = BICI.mov[2] + BICI.biela * Math.sin(a) - A[2], t = -6 + 20 * Math.max(0, -Math.sin(a)) - 8 * Math.max(0, Math.sin(a)), c = k === 'L' ? chao : 0;
        poe(P.legs[k], mix(s * 0.112, 0.27, c), mix(z - 0.055, 0.12, c), s * mix(3, 14, c), mix(t, 4, c), mix(y, 0.0, c));
      }
      // Forçando, sai do selim e joga o corpo de um lado para o outro
      const l = Math.sin(S.ped);
      P.hip[0] = 1.005 + 0.055 * F - 0.035 * chao;
      P.hip[1] = 0.01 + 0.12 * F;
      P.hip[2] = 14 + 10 * F;
      P.sp[0] = 16 + 9 * F + Math.max(-8, Math.min(10, V.S.inc * 22));
      P.sp[2] = S.giro * 12 + l * (1.6 + 4 * F) * Math.min(1, S.cad / 2) - 5 * chao;
    },
  },
  velejador: {
    P: nova({ hip: [0.165, 0.0, -38], sp: [6, 0, 0], knee: [0.30, 0.95, 0.2], elbow: [0.75, -0.7, -0.1], f: 0.9 }),
    f(V, P) {
      const S = V.S, A = V.E.assento, g = S.giro, b = S.freio, c = Math.cos(g), s = Math.sin(g), E = V.E.chuta, u = S.chute > 0 ? 1 - S.chute / E.T : 1, k = ss(0, 0.2, u) * (1 - ss(0.76, 1, u)), v = ss(0.22, 0.66, u);
      const y = VELEJ.pedal[1] - A[1] - 0.065, z = VELEJ.pedal[2] - A[2] - 0.055;
      // Pés na barra, que empurra para virar; sem vento, o direito empurra o chão
      poe(P.legs.L, 0.165 * c, z - 0.165 * s, 4, -58, y);
      poe(P.legs.R, mix(-0.165 * c, -0.36, k), mix(z + 0.165 * s, mix(0.62, 0.16, v), k), -4, mix(-58, mix(-30, 20, v), k), mix(y, -A[1] + 0.01, k));
      // Direita na escota, puxando quando a vela enche; esquerda no freio
      const M = VELEJ.mao, puxa = (S.cheia || 0) * (S.pano || 0), t = Math.sin((V.tv || 0) * 5) * 0.006 * puxa;
      poe(P.hands.R, M[0] - A[0] + 0.004, M[1] - A[1] + t, M[2] - A[2], 0.10, 0.88, -0.36, 0.52, 0.22, 0.82);
      const a = -0.34 * b, Y = 0.285, Z = 0.132;
      poe(P.hands.L, 0.315 - A[0], 0.30 - A[1] + Y * Math.cos(a) - Z * Math.sin(a), -0.42 - A[2] + Y * Math.sin(a) + Z * Math.cos(a), 0, 0.92, 0.38, -0.25, -0.35, 0.9);
      P.hip[2] = -38 + 4 * puxa;
      P.sp[0] = 6 + 14 * k * (1 - v) - 5 * puxa;
      P.sp[2] = -(S.vl || 1) * 7 * puxa * Math.min(1, (S.va || 0) / 9) + g * 6;
    },
  },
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
