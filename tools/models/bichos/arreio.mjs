// Arreios dos bichos domados: manta, pelego, cilha, estribos, alforjes e cabresto, assentados na superfície do corpo de cada um.
// Usam os mesmos ossos do bicho, numa malha à parte que só existe em quem já confia em alguém.
import { Geo } from '../../../src/utils/geo.js';
import { LAYER as L } from '../../../src/render/layers.js';
import { gnoise3 } from '../../../src/utils/noise.js';
import { SELA } from '../../../src/wildlife/selas.js';
import { mx, mix, srgb, ss, norm, cross } from '../../lib/sdf.mjs';
import { beast, crv } from '../quadrupede.mjs';

const G = Math.PI / 180, CRU = srgb(0xd9ccb0), BARRO = srgb(0x7a3a24), CAFE = srgb(0x40291c), OCRE = srgb(0xa9803f), COURO = srgb(0x5a3520), COUROE = srgb(0x35200f), CORDA = srgb(0xa58a5c), PAU = srgb(0x6b4a2c);

// De fora para dentro, na direção d, até ficar a uma folga do corpo
function encosta(f, o, d, R, folga) {
  let r = R;
  for (let i = 0; i < 160; i++) {
    const q = f(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r) - folga;
    if (q < 6e-4) break;
    r -= mx(q * 0.7, 6e-4);
    if (r < 0.01) break;
  }
  return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];
}
// Pano no lombo: acompanha o corpo até o lado e dali pende reto. s: -1 (barra direita) a 1 (barra esquerda)
const pano = (f, yc, A, desce, folga, abre = 0.006) => (s, z) => {
  const m = Math.abs(s), k = 0.66, a = (Math.min(m, k) / k) * A * G * Math.sign(s), p = encosta(f, [0, yc, z], [Math.sin(a), Math.cos(a), 0], 0.62, folga);
  if (m > k) {
    const t = (m - k) / (1 - k);
    p[0] += Math.sign(s) * abre * t;
    p[1] -= desce * t;
  }
  return p;
};
// Manta tecida em faixas, com barra grossa e franja
function manta(g, longe, P, z0, z1, faixas, franja, nv = 18) {
  const tot = faixas.reduce((a, q) => a + q[0], 0);
  let z = z0;
  for (const [w, c, l = 1] of faixas) {
    const a = z, b = (z += ((z1 - z0) * w) / tot);
    g.set(c, L.CLOTH, 0.95).sheet(longe ? 1 : l, longe ? 10 : nv, (u, v) => P(1 - v * 2, mix(a, b, u)), { two: true, rect: [a * 6, 0, b * 6, 7] });
  }
  if (longe) return;
  for (const q of [z0, z1]) g.set(CAFE, L.ROPE, 0.95).tube(crv(17, (t) => P(1 - t * 2, q)), 0.0075, 5, { us: 1, vs: 12, cap0: true, cap1: true });
  for (const s of [1, -1]) {
    g.set(CAFE, L.ROPE, 0.95).tube(crv(7, (t) => P(s, mix(z0, z1, t))), 0.0070, 5, { us: 1, vs: 10 });
    if (franja) for (let i = 0; i < franja; i++) {
      const q = mix(z0, z1, (i + 0.5) / franja), p = P(s, q), h = 0.050 + 0.014 * Math.sin(i * 2.3), w = ((z1 - z0) / franja) * 0.34, o = 0.006 * Math.sin(i * 1.7);
      g.set(i % 3 ? CRU : BARRO, L.CLOTH, 1).sheet(1, 1, (u, v) => [p[0] + s * o * v, p[1] - v * h, q + (u - 0.5) * 2 * w * (1 - v * 0.4) + o * v], { two: true, rect: [0, 0, 0.2, 0.4] });
    }
  }
}
// Volta fechada em torno de um eixo: focinheira, cabeçada e cilha
const volta = (f, c, n, cima, R, folga, N) => {
  const lado = norm(cross(cima, n));
  return Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * Math.PI * 2, k = Math.cos(a), s = Math.sin(a), d = [0, 1, 2].map((q) => cima[q] * k + lado[q] * s);
    return encosta(f, c, d, R, typeof folga === 'function' ? folga(a) : folga);
  });
};
function cabresto(g, f, o) {
  g.set(CORDA, L.ROPE, 0.95);
  const r = o.r, um = norm([0, o.n1[1], o.n1[2]]), dois = norm([0, o.n2[1], o.n2[2]]), alto = (n) => norm(cross(n, [1, 0, 0]));
  const a = volta(f, o.c1, um, alto(um), o.R1, r * 0.7, 14), b = volta(f, o.c2, dois, alto(dois), o.R2, r * 0.7, 16);
  for (const p of [a, b]) g.tube(p, r, 5, { us: 1, vs: 14 });
  for (const s of [1, -1]) {
    // Faces: do lado da focinheira até a cabeçada, rente à bochecha
    const A = a.reduce((m, p) => (p[0] * s > m[0] * s ? p : m)), B = b.reduce((m, p) => (p[0] * s > m[0] * s ? p : m));
    g.tube(crv(6, (t) => (t === 0 ? A : t === 1 ? B : encosta(f, [0, mix(A[1], B[1], t), mix(A[2], B[2], t)], [s, 0, 0], o.R2, r * 0.7))), r, 5, { us: 1, vs: 8 });
    g.push(o.argola[0] * s, o.argola[1], o.argola[2]).set(srgb(0x8d8a82), L.STEEL, 0.4, 1).tube(crv(9, (t) => [0, Math.cos(t * 6.2832) * r * 2.2, Math.sin(t * 6.2832) * r * 2.2]), r * 0.42, 4, { us: 1, vs: 1 }).pop();
    g.set(CORDA, L.ROPE, 0.95);
  }
}
// Alforje: bolsa mole de lado chato, com aba, alça e fivela
function alforje(g, longe, x, y, z, s, w, h, d, c, giro = 0) {
  g.push(x * s, y, z, 0, giro * s, 0).push(0, 0, 0, 0, 0, -0.07 * s);
  const n = longe ? 8 : 18, k = longe ? 4 : 10, E = 4.2;
  // Bolsa quase quadrada, mais cheia embaixo
  g.set(c, L.CANVAS, 0.95).ball(d, h, w, n, k, (p) => (Math.abs(p[0]) ** E + Math.abs(p[1]) ** E + Math.abs(p[2]) ** E) ** (-1 / E) * (1 + 0.10 * mx(0, -p[1])), { us: 5, vs: 3, ao: (p) => 0.72 + 0.28 * ss(-h, 0, p[1]) });
  g.set(COURO, L.LEATHER, 0.7).sheet(longe ? 1 : 3, longe ? 2 : 5, (u, v) => {
    const a = mix(-0.35, 1.35, v);
    return [s * (d * 1.04 * Math.sin(Math.min(1.57, a * 1.35)) + 0.004), h * (0.98 - 0.70 * mx(0, v - 0.28) ** 1.1), (u - 0.5) * w * 1.72];
  }, { two: true, rect: [0, 0, 1, 1] });
  if (!longe) for (const q of [-0.5, 0.5]) {
    // Correia com fivela em cada lado da aba
    g.push(s * d * 1.07, -h * 0.10, q * w).set(COUROE, L.LEATHER, 0.65).box(0.008, h * 0.80, 0.017, { bevel: 0.002 });
    g.set(srgb(0x9c8a5a), L.STEEL, 0.4, 1).push(s * 0.005, h * 0.08, 0).tube(crv(9, (t) => [0, Math.cos(t * 6.2832) * 0.012, Math.sin(t * 6.2832) * 0.012]), 0.0022, 4).pop().pop();
  }
  g.pop().pop();
}
function estribos(g, S, topo) {
  for (const s of [1, -1]) {
    const [x, y, z] = S.estribo, a = topo(s);
    // Loro de couro, arco e piso de madeira
    g.set(COURO, L.LEATHER, 0.65).tube([a, [mix(a[0], x * s, 0.55), mix(a[1], y, 0.4), mix(a[2], z, 0.4)], [x * s, y + 0.155, z]], [0.013, 0.012, 0.012], 5, { flat: 0.3, us: 1, vs: 4, cap0: true, cap1: true });
    g.set(PAU, L.GRAIN, 0.7).tube(crv(11, (t) => {
      const q = mix(-2.45, 2.45, t);
      return [x * s + Math.sin(q) * 0.066, y + 0.080 + Math.cos(q) * 0.078, z];
    }), 0.0100, 6, { us: 1, vs: 3 });
    g.push(x * s, y + 0.012, z).box(0.104, 0.020, 0.085, { bevel: 0.006, us: 6 }).pop();
  }
}

const ARREIO = {
  cavalo(f, perto, longe) {
    const S = SELA.cavalo, yc = 1.08, P = pano(f, yc, 84, 0.155, 0.011), Q = pano(f, yc, 62, 0, 0.012);
    const F = [[3, CAFE], [2, CRU], [5, BARRO], [1.5, CRU], [2, CAFE], [6, CRU], [2, CAFE], [1.5, CRU], [5, BARRO], [2, CRU], [3, CAFE]];
    manta(perto, 0, P, -0.36, 0.23, F, 17);
    manta(longe, 1, P, -0.36, 0.23, [[5, CAFE], [6, BARRO], [8, CRU], [6, BARRO], [5, CAFE]]);
    // Pelego: pele de carneiro alta, mais funda onde se senta
    const pele = (nu, nv, k) => (g) => g.set(srgb(0xd8c39a), L.FUR, 1).sheet(nu, nv, (u, v) => {
      // Couro inteiro de carneiro: contorno irregular, mechas e o fundo onde se senta
      const c = u * 2 - 1, l = v * 2 - 1, f0 = 1 + 0.10 * gnoise3(u * 5, v * 7, 9) * k, z = -0.035 + c * 0.225 * f0 * (1 - 0.10 * l * l), s = -0.64 * l * (1 + 0.05 * gnoise3(u * 8, v * 4, 2) * k);
      const b = (1 - Math.abs(c) ** 4) * (1 - Math.abs(l) ** 4), h = 0.052 * b ** 0.6 * (0.84 + 0.42 * k * gnoise3(z * 26, s * 11, 3)) * (1 - 0.30 * ss(0.32, 0, Math.hypot(u - 0.5, (v - 0.5) * 1.2)));
      const p = Q(s, z), n = norm([p[0], p[1] - yc, 0]);
      return [p[0] + n[0] * h, p[1] + n[1] * h, p[2]];
    }, { rect: [0, 0, 3, 5], ao: (u, v) => 0.50 + 0.50 * ((1 - Math.abs(u * 2 - 1) ** 3) * (1 - Math.abs(v * 2 - 1) ** 3)) ** 0.7 * (0.9 + 0.2 * gnoise3(u * 14, v * 22, 5)) });
    pele(13, 21, 1)(perto);
    pele(3, 6, 0)(longe);
    // Cilha por cima de tudo
    const cinta = (zc, r) => volta(f, [0, yc, zc], [0, 0, 1], [0, 1, 0], 0.62, (a) => mix(0.010, 0.046, ss(74 * G, 44 * G, Math.min(a, Math.PI * 2 - a))) + r * 0.4, 30);
    perto.set(COURO, L.LEATHER, 0.65).tube(cinta(0.115, 0.013), 0.013, 6, { flat: 0.55, us: 1, vs: 10 });
    estribos(perto, S, (s) => encosta(f, [0, yc, 0.10], [Math.sin(58 * G) * s, Math.cos(58 * G), 0], 0.62, 0.040));
    for (const s of [1, -1]) {
      alforje(perto, 0, 0.330, 1.145, -0.455, s, 0.105, 0.120, 0.060, srgb(0x8a7a58));
      alforje(longe, 1, 0.330, 1.145, -0.455, s, 0.105, 0.120, 0.060, srgb(0x8a7a58));
    }
    // Correia que une os dois alforjes, por cima da garupa
    const J = pano(f, yc, 76, 0, 0.012);
    for (const g of [perto, longe]) g.set(COURO, L.LEATHER, 0.7).sheet(1, g === longe ? 6 : 12, (u, v) => J(0.66 * (1 - v * 2), -0.455 + (u - 0.5) * 0.11), { two: true, rect: [0, 0, 1, 5] });
    cabresto(perto, f, { r: 0.0085, c1: [0, 1.555, 1.100], n1: [0, -0.70, 0.71], R1: 0.16, c2: [0, 1.690, 0.880], n2: [0, 0.16, 0.99], R2: 0.24, argola: S.argola });
  },
  camelo(f, perto, longe) {
    const S = SELA.camelo, yc = 1.38, P = pano(f, yc, 82, 0.25, 0.012);
    const F = [[3, BARRO], [1.5, OCRE], [3, CRU], [1.5, CAFE], [5, BARRO], [1.5, CAFE], [3, CRU], [1.5, OCRE], [3, BARRO]];
    manta(perto, 0, P, 0.10, 0.60, F, 15);
    manta(longe, 1, P, 0.10, 0.60, [[4, BARRO], [3, CRU], [6, BARRO], [3, CRU], [4, BARRO]]);
    // Manta de trás, estendida sobre a corcova, segura os alforjes
    const T = pano(f, yc, 80, 0.06, 0.012), F2 = [[2, CAFE], [4, CRU], [2, CAFE], [4, OCRE], [2, CAFE], [4, CRU], [2, CAFE]];
    manta(perto, 0, T, -0.46, 0.06, F2, 0, 20);
    manta(longe, 1, T, -0.46, 0.06, [[3, CAFE], [5, CRU], [4, OCRE], [5, CRU], [3, CAFE]]);
    // Sela de madeira e couro na frente da corcova: base em arco, almofada, concha, encosto largo e cruzeta
    const [, sy, sz] = S.senta;
    for (const g of [perto, longe]) {
      const l = g === longe;
      for (const q of [-0.12, 0.13]) g.set(PAU, L.GRAIN, 0.7).tube(crv(l ? 5 : 9, (t) => {
        const a = mix(-64, 64, t) * G;
        return encosta(f, [0, yc, sz + q], [Math.sin(a), Math.cos(a), 0], 0.62, 0.026);
      }), 0.021, l ? 4 : 6, { us: 1, vs: 3, cap0: true, cap1: true });
      // Almofada entre a madeira e o lombo
      g.push(0, sy - 0.078, sz - 0.004, 0.10, 0, 0).set(CAFE, L.CLOTH, 0.95).ball(0.168, 0.060, 0.205, l ? 8 : 16, l ? 4 : 7).pop();
      // Concha do assento: disco grosso de borda alta, mais alto atrás
      const concha = (r, a) => [Math.sin(a) * r, sy - 0.036 + 1.05 * r * r + mx(0, -Math.cos(a)) * 0.30 * r * r * 4, sz + Math.cos(a) * r * 1.06];
      g.set(srgb(0x7d3b22), L.LEATHER, 0.55).sheet(l ? 8 : 18, l ? 2 : 6, (u, v) => concha(v * 0.200, u * Math.PI * 2), { vira: true, normal: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n), rect: [0, 0, 4, 1], ao: (u, v) => 0.70 + 0.30 * v });
      g.set(PAU, L.GRAIN, 0.65).sheet(l ? 8 : 18, l ? 1 : 3, (u, v) => {
        const p = concha(0.200 - v * 0.05, u * Math.PI * 2);
        return [p[0], p[1] - 0.030 * Math.sin(v * 1.57), p[2]];
      }, { two: true, rect: [0, 0, 4, 1] });
      if (!l) g.set(OCRE, L.ROPE, 0.9).tube(crv(25, (t) => concha(0.202, t * Math.PI * 2)), 0.0065, 5, { us: 1, vs: 24 });
      // Encosto: tábua larga e arredondada, encapada de couro com risco ocre
      g.push(0, sy + 0.150, sz - 0.235, -0.20, 0, 0).set(srgb(0x7d3b22), L.LEATHER, 0.6).ball(0.150, 0.185, 0.020, l ? 8 : 18, l ? 4 : 9, (p) => (Math.abs(p[0]) ** 2.6 + Math.abs(p[1]) ** 2.6 + Math.abs(p[2]) ** 2.6) ** (-1 / 2.6) * (1 - 0.20 * mx(0, p[1]) * Math.abs(p[0])), { us: 3, vs: 2 });
      if (!l) for (const q of [1, 0.62]) g.set(OCRE, L.ROPE, 0.9).tube(crv(21, (t) => {
        const a = t * Math.PI * 2;
        return [Math.sin(a) * 0.118 * q, Math.cos(a) * 0.146 * q, 0.0215 - 0.003 * q];
      }), 0.0042, 4, { us: 1, vs: 20 });
      g.pop();
      // Cruzeta da frente, para segurar
      g.push(0, sy + 0.01, sz + 0.235, 0.14, 0, 0).set(PAU, L.GRAIN, 0.65).tube(crv(5, (t) => [0, t * 0.235 - 0.05, 0]), (t) => mix(0.026, 0.016, t), 7, { cap1: true }).tube(crv(7, (t) => [mix(-0.085, 0.085, t), 0.176 + 0.034 * Math.abs(t * 2 - 1), 0]), (t) => 0.0125 + 0.004 * Math.abs(t * 2 - 1), 6, { cap0: true, cap1: true }).pop();
    }
    const cinta = (zc) => volta(f, [0, yc, zc], [0, 0, 1], [0, 1, 0], 0.62, (a) => mix(0.016, 0.040, ss(74 * G, 50 * G, Math.min(a, Math.PI * 2 - a))), 32);
    perto.set(CORDA, L.ROPE, 0.95).tube(cinta(0.175), 0.0135, 6, { us: 1, vs: 26 }).tube(cinta(-0.215), 0.0125, 6, { us: 1, vs: 26 });
    for (const s of [1, -1]) {
      alforje(perto, 0, 0.400, 1.330, -0.200, s, 0.190, 0.185, 0.095, BARRO);
      alforje(longe, 1, 0.400, 1.330, -0.200, s, 0.190, 0.185, 0.095, BARRO);
    }
    cabresto(perto, f, { r: 0.0095, c1: [0, 1.828, 1.390], n1: [0, -0.27, 0.96], R1: 0.16, c2: [0, 1.840, 1.150], n2: [0, 0.50, 0.87], R2: 0.26, argola: S.argola });
  },
  lhama(f, perto, longe) {
    const S = SELA.lhama, yc = 0.88, P = pano(f, yc, 78, 0.10, 0.012);
    const F = [[2, CAFE], [3, CRU], [2, BARRO], [3, CRU], [2, OCRE], [3, CRU], [2, BARRO], [3, CRU], [2, CAFE]];
    manta(perto, 0, P, -0.34, 0.15, F, 13);
    manta(longe, 1, P, -0.34, 0.15, [[3, CAFE], [6, CRU], [3, BARRO], [6, CRU], [3, CAFE]]);
    for (const s of [1, -1]) {
      alforje(perto, 0, 0.295, 0.960, -0.100, s, 0.175, 0.140, 0.080, srgb(0x9a7446));
      alforje(longe, 1, 0.295, 0.960, -0.100, s, 0.175, 0.140, 0.080, srgb(0x9a7446));
    }
    // Rolo de cobertor amarrado em cima
    for (const g of [perto, longe]) g.set(BARRO, L.CLOTH, 0.95).push(0, 1.195, -0.10).tube(crv(3, (t) => [mix(-0.17, 0.17, t), 0, 0]), 0.058, g === longe ? 6 : 10, { cap0: true, cap1: true, us: 2, vs: 3 }).pop();
    // Corda por cima do rolo até as bolsas, e outra por baixo da barriga
    for (const z of [-0.02, -0.18]) {
      const laco = [[0.300, 1.095], [0.245, 1.150], [0.150, 1.190]];
      perto.set(CORDA, L.ROPE, 0.95).tube([...laco.map(([x, y]) => [x, y, z]), ...crv(5, (t) => [mix(0.10, -0.10, t), 1.262 - 0.020 * (t * 2 - 1) ** 2, z]), ...laco.slice().reverse().map(([x, y]) => [-x, y, z])], 0.0085, 5, { us: 1, vs: 16 });
    }
    for (const z of [0.02, -0.12]) perto.set(CORDA, L.ROPE, 0.95).tube(crv(17, (t) => {
      const a = mix(98, 262, t) * G;
      return encosta(f, [0, yc, z], [Math.sin(a), Math.cos(a), 0], 0.5, 0.010);
    }), 0.0085, 5, { us: 1, vs: 14 });
    cabresto(perto, f, { r: 0.0062, c1: [0, 1.490, 0.655], n1: [0, -0.24, 0.97], R1: 0.11, c2: [0, 1.500, 0.500], n2: [0, 0.51, 0.86], R2: 0.17, argola: S.argola });
  },
};
// Só as peças de vestir, presas aos ossos do bicho: lombo na coluna, cabresto na cabeça
export const arreios = (F) => Object.fromEntries(Object.keys(ARREIO).map((k) => [`${k}Sela`, () => {
  const M = beast(F[k]), perto = new Geo(), longe = new Geo(), alto = F[k].nm[1], frente = F[k].nb[2];
  M.parts.length = 0;
  ARREIO[k](M.campo, perto, longe);
  const osso = ([, y, z]) => (z > frente && y > mix(F[k].nb[1], alto, 0.3) ? ['head'] : ['spine']);
  M.geo(perto, { bones: osso, skip: true });
  M.geo(longe, { bones: osso, only: true });
  return M;
}]));

