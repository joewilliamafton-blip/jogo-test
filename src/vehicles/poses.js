// Postura de quem dirige: uma para cada veículo, refeita a cada quadro para as mãos acompanharem o volante, o freio e a corda.
// Referencial do assento: origem no piso debaixo do quadril, +z para a frente, +x a esquerda.
import { JIPE, ROLIMA } from './models-land.js';
import { PATIN, BICI } from './models-prim.js';
import { VELEJ } from './models-vela.js';
import { JANG } from './models-agua.js';
import { remo, MAO, PEGA } from './remos.js';
import { punhoDoLeme } from './anima.js';
import { Vector3 } from 'three';
import { VEIC } from './specs.js';
import { PLAN } from './models-ar.js';
import { BALAO } from './models-balao.js';
import { ULTRA, ASA } from './models-ultra.js';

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
// Mão fechada num cabo: ponto, sentido do polegar e para onde vão os dedos
const _t = new Vector3();
const FAZ = {
  canoa: {
    P: nova({ hip: [0.282, -0.03, -6], sp: [6, 0, 0], knee: [0.34, 0.95, 0.5], elbow: [0.8, -0.5, -0.2], f: 0.95 }),
    f(V, P) {
      const A = V.E.assento, o = remo(V), R = V.S.remo, s = o.x < 0 ? -1 : 1, c = 1 - Math.abs(o.x), k = o.k, f = mix(R.dir < 0 ? 1 - R.f : R.f, 0.40, R.freia), d = o.d, n = o.n;
      // De cima, no punho em cruz; de baixo, no cabo perto da pá. Trocando de lado, as mãos trocam de lugar no cabo
      const g = [o.p[0] - A[0], o.p[1] - A[1], o.p[2] - A[2]], X = [d[2] * n[1] - d[1] * n[2], d[0] * n[2] - d[2] * n[0], d[1] * n[0] - d[0] * n[1]];
      const baixo = (H, l, m) => {
        const q = m * MAO + (1 - m) * 0.02, w = 1 - m, sx = X[0] * l < 0 ? 1 : -1;
        // Polegar para cima no cabo; em cima, a mão cobre a cruz do punho
        poe(H, g[0] + d[0] * q, g[1] + d[1] * q + 0.012 * w, g[2] + d[2] * q, mix(X[0] * sx, -d[0], m), mix(X[1] * sx, -d[1], m), mix(X[2] * sx, -d[2], m), mix(0, -l * 0.55, m), mix(-0.55, -0.15, m), mix(0.85, 0.8, m));
      };
      const troca = ss(0, 1, c) * 0.5, eL = s > 0 ? 1 - troca : troca;
      baixo(P.hands.L, 1, eL);
      baixo(P.hands.R, -1, 1 - eL);
      for (const [q, l] of [['L', 1], ['R', -1]]) poe(P.legs[q], l * 0.125, 0.56, l * 5, -14, 0.012);
      // O tronco vai à frente buscar a água e volta girando na puxada
      const busca = k * (1 - ss(0.12, 0.58, f) + ss(0.80, 1, f)), forte = V.S.ritmo || 0;
      P.sp[0] = mix(5, 9 + 15 * busca + 6 * forte * busca, k) + Math.max(-8, Math.min(8, V.S.inc * 20));
      P.sp[1] = -s * (1 - c) * k * (24 * busca - 12 * (1 - busca));
      P.sp[2] = -s * (1 - c) * k * 5 + V.S.lado * 6;
      P.hip[2] = -6 + 7 * busca;
    },
  },
  caiaque: {
    P: nova({ hip: [0.118, -0.02, -16], sp: [4, 0, 0], knee: [0.22, 1, 0.15], elbow: [0.85, -0.55, -0.1], f: 0.95 }),
    f(V, P) {
      const A = V.E.assento, o = remo(V), d = o.d, k = o.k, y = Math.atan2(d[2], d[0]);
      for (const [q, l] of [['L', 1], ['R', -1]]) {
        poe(P.hands[q], o.p[0] - A[0] + d[0] * l * PEGA, o.p[1] - A[1] + d[1] * l * PEGA + 0.004, o.p[2] - A[2] + d[2] * l * PEGA, -d[0] * l, -d[1] * l, -d[2] * l, -Math.sin(y) * 0.9, -0.42, Math.cos(y) * 0.9);
        poe(P.legs[q], l * 0.10, 0.86, l * 7, -34, 0.055);
      }
      P.sp[0] = 5 + 4 * k + 4 * (V.S.ritmo || 0) + Math.max(-6, Math.min(6, V.S.inc * 16));
      P.sp[1] = -y * 34 * k;
      P.sp[2] = -Math.asin(Math.max(-1, Math.min(1, d[1]))) * 7 * k + V.S.lado * 7;
    },
  },
  jangada: {
    P: nova({ hip: [0.492, -0.02, -4], sp: [6, 0, 0], knee: [0.24, 0.6, 0.9], elbow: [0.8, -0.7, -0.2], f: 0.95 }),
    f(V, P) {
      const S = V.S, A = V.E.assento, h = punhoDoLeme(V, _t), dx = h.x - JANG.leme[0], dz = h.z - JANG.leme[2], l = Math.hypot(dx, dz) || 1, puxa = (S.cheia || 0) * (S.pano || 0) * (1 - (S.folga || 0)), z = S.zinga || 0, w = Math.sin(S.ped);
      poe(P.hands.R, h.x - A[0], h.y - A[1] + 0.008, h.z - A[2], (dx / l) * 0.95, 0.27, (dz / l) * 0.95, 0.30, -0.70, 0.45);
      // A esquerda cuida da corda da vela; sem vela, ajuda no remo ou descansa no joelho
      const a = Math.min(1, (S.pano || 0) * 1.6), M = JANG.mao, t = Math.sin((V.tv || 0) * 5) * 0.006 * puxa;
      poe(P.hands.L, mix(mix(0.19, h.x + 0.07, z), M[0], a), mix(mix(0.50, h.y - A[1] + 0.035, z), M[1] - A[1] + t, a), mix(mix(0.36, h.z - A[2] + 0.02, z), M[2] - A[2] - 0.05 * puxa, a), mix(mix(-0.5, dx / l, z), -0.12, a), mix(0.1, 0.9, a), mix(mix(0.8, dz / l, z), 0.3, a), mix(-0.25, -0.4, a), mix(-0.8, 0.05, a), mix(0.5, 0.85, a));
      poe(P.legs.L, 0.17, 0.42, 10, 0, 0);
      poe(P.legs.R, -0.15, 0.36, -8, 0, 0);
      P.sp[0] = 7 + 6 * z - 5 * puxa;
      P.sp[1] = 9 - S.giro * 14 + w * 14 * z;
      P.sp[2] = -(S.vl || 1) * 5 * puxa * Math.min(1, (S.va || 0) / 9) + w * 5 * z - S.lado * 5;
      P.hip[2] = -4 + 4 * puxa;
    },
  },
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
  // De pé no cesto: mãos na borda; a direita puxa a corda do fole, a esquerda a da tampa, e as duas pegam o leque para remar
  balao: {
    P: nova({ hip: [0.945, -0.015, 3], sp: [4, 0, 0], knee: [0.10, 0.1, 1], elbow: [0.8, -0.7, -0.25], f: 0.9 }),
    f(V, P) {
      const S = V.S, F = S.mF || 0, A = S.mV || 0, R = S.mR || 0, y = BALAO.beira - BALAO.piso - 0.004, z = 0.452, t = V.tv || 0, w = Math.sin(t * 0.9) * 0.004, q = V.leq;
      const h = (d, k, v) => {
        for (let i = 0; i < 9; i++) d[i] = mix(d[i], v[i], k);
      };
      poe(P.hands.R, -0.25, y, z, 1, 0, 0, 0, -0.42, 1);
      poe(P.hands.L, 0.25, y, z, -1, 0, 0, 0, -0.42, 1);
      if (q && R > 0.001) {
        const { a, b } = q;
        h(P.hands.R, R, [a.x, a.y, a.z, b.x, b.y, b.z, 0.35, -0.5, 0.85]);
        h(P.hands.L, R, [a.x + b.x * 0.47, a.y + b.y * 0.47, a.z + b.z * 0.47, b.x, b.y, b.z, -0.55, -0.35, 0.8]);
      }
      h(P.hands.R, F, [-0.20, 1.62 - 0.17 * (S.sopro || 0), 0.17, 0, 1, 0, 0.05, 0.62, 0.78]);
      h(P.hands.L, A, [0.17, 1.64 - 0.26 * (S.abre || 0), 0.17, 0, 1, 0, -0.05, 0.62, 0.78]);
      P.hip[0] = 0.945 + w - 0.03 * F * (S.sopro || 0) - 0.02 * R;
      P.sp[0] = mix(4, 1, Math.max(F, A)) + R * 7;
      P.sp[1] = -F * 5 + A * 5 + R * (8 + 9 * Math.cos(V.fR || 0));
      P.sp[2] = F * (S.sopro || 0) * 3;
      poe(P.legs.L, 0.125, 0.05, 9, 0, 0);
      poe(P.legs.R, -0.125, -0.07, -10, 0, 0);
    },
  },
  planador: {
    P: nova({ hip: [0.93, -0.02, 6], sp: [6, 0, 0], knee: [0.10, 0.1, 1], elbow: [0.85, -0.6, -0.2], f: 0.95 }),
    f(V, P) {
      const S = V.S, A = V.lugar || V.E.assento, d = S.deita || 0, vel = Math.abs(S.v || 0), k = S.voa ? 0 : Math.min(1, vel / 5.5), leve = S.leve || 0, fase = (S.ped || 0) / (Math.PI * 2), B = PLAN.barra, H = PLAN.H;
      const anda = S.voa ? 0 : ss(0.25, 1.1, vel), apoio = mix(0.60, 0.38, k), a = mix(0.20, 0.46, k) * anda, re = S.v < 0 ? -1 : 1;
      for (const [q, s, o] of [['L', 1, 0.5], ['R', -1, 0]]) {
        // Passada: pé apoiado indo para trás, depois a perna dobra e volta para a frente
        let f = (fase + o) % 1;
        if (re < 0) f = 1 - f;
        const chao = f < apoio, u = chao ? f / apoio : (f - apoio) / (1 - apoio), e = u * u * (3 - 2 * u);
        const z = chao ? mix(a, -a * 1.1, u) : mix(-a * 1.1, a, e), alto = chao ? 0 : mix(0.06, 0.24, k) * Math.sin(Math.PI * u ** 0.82) * anda, calc = (chao ? (u < 0.22 ? mix(-14, 0, u / 0.22) : 46 * ss(0.5, 1, u)) : u < 0.32 ? mix(46, 70, u / 0.32) : mix(70, -14, ss(0.32, 1, u))) * anda * mix(0.6, 1, k);
        // Deitado, as pernas vão esticadas para trás, com um balanço leve
        const w = Math.sin((V.tq = (V.tq || 0) + 0.008) * 1.7 + s) * 0.02, solto = Math.max(S.voa ? 1 - d : 0, leve * 0.5) * (1 - d);
        poe(P.legs[q], s * mix(mix(0.115, 0.065, k), 0.075, d), mix(z + 0.02 * s * (1 - anda) - solto * (s > 0 ? 0.10 : -0.06), -1.30 + w, d), s * mix(5, 2, d), mix(calc + solto * 26, 104, d), mix(alto + solto * 0.10, 0.665 + w * 0.6, d));
      }
      // Mãos: nos montantes enquanto corre; na barra quando voa
      const m = ss(0.22, 0.8, d), t = 0.555, X = B[0] * t + 0.03 * (1 - t), Y = mix(H - 0.045, B[1], t), Z = mix(0.03, B[2], t), arco = Math.sin(Math.PI * m) * 0.10;
      for (const [q, s] of [['L', 1], ['R', -1]]) poe(P.hands[q], s * mix(X, PLAN.pega, m) - A[0], mix(Y, B[1] + 0.004, m) - A[1] - arco * 0.2, mix(Z, B[2], m) - A[2] - arco, s * mix(-0.377, -1, m), mix(0.92, 0, m), mix(-0.107, 0, m), mix(-0.2 * s, 0, m), mix(0.22, -0.72, m), mix(0.95, 0.70, m));
      const y = anda * mix(0.012, 0.030, k) * -Math.cos(fase * Math.PI * 4 - 0.9);
      P.hip[0] = mix(0.945 - 0.030 * k + y, 0.80, d);
      P.hip[1] = mix(-0.02 + 0.02 * k, -0.36, d);
      P.hip[2] = mix(3 + 9 * k + Math.max(-6, Math.min(14, S.gama ? S.gama * 20 : 0)), 84, d);
      P.sp[0] = mix(4 + 10 * k, -9, d);
      P.sp[1] = -Math.cos(fase * Math.PI * 2) * 7 * k * (1 - d);
      P.sp[2] = -(V.e.vira || 0) * 7 * d;
      P.knee[1] = mix(0.1, -0.5, d);
      P.knee[2] = mix(1, 0.3, d);
      P.elbow[1] = mix(-0.6, -0.25, d);
    },
  },
  ultraleve: {
    P: nova({ hip: [0.555, 0, -20], sp: [10, 0, 0], knee: [0.16, 0.9, 0.45], elbow: [0.75, -0.7, -0.15], f: 0.95 }),
    f(V, P) {
      const S = V.S, A = V.E.assento, q = V.partes.asa.quaternion, g = S.giro, c = Math.cos(g), s = Math.sin(g), a = S.aP || 0;
      for (const [k, l] of [['L', 1], ['R', -1]]) {
        // Mãos na barra da asa, que se mexe com ela; pés na barra do garfo, que vira no chão
        _t.set(l * ASA.pega, ASA.barra[1], ASA.barra[2]).applyQuaternion(q);
        poe(P.hands[k], _t.x - A[0], _t.y + ULTRA.alto - A[1] + 0.004, _t.z - A[2], -l, 0, 0, 0, -0.42, 0.90);
        const x = l * (ULTRA.pedal[0] - 0.01), z = ULTRA.pedal[2] - ULTRA.f - 0.105;
        poe(P.legs[k], x * c + z * s - A[0], ULTRA.f - x * s + z * c - A[2], g * 57 + l * 4, -52, ULTRA.pedal[1] - 0.145);
      }
      P.sp[0] = 9 - a * 75;
      P.sp[1] = 0;
      P.sp[2] = -(V.e.vira || 0) * (S.voa ? 6 : 3);
      P.hip[2] = -20 - a * 14;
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
