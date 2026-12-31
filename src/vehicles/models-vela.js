// Vela, mastro e carro a vela: três rodas de tábua, viga de bambu, assento baixo e uma vela com talas de bambu.
import { Geo } from '../utils/geo.js';
import { L, COR, FIBRA, CLARA, TAU, HALF, srgb, mix, cl, ss, cx, barra, tubo, eixo, anel, parafuso, amarra, corda, prancha, perfil, vara, junta, rodaPau, rolo, cesto } from './kit.js';

const RETALHO = [srgb(0xcdbb90), srgb(0xb99a63), srgb(0xd8cba8), srgb(0xa88655), srgb(0xc2ab7c)], VERMELHA = srgb(0x9a3d2a);

// Vela de panos costurados com talas, no plano y-z: o mastro fica em z = 0 e a ponta livre para trás (−z).
// V: { h: altura da testa, b: comprimento da retranca, t: comprimento da tala de cima, sobe: quanto a ponta de trás é mais alta, n: talas, bojo }
export function velaTala(V) {
  const g = new Geo(), n = V.n, W = (v) => mix(V.b, V.t, v ** 1.25), Y = (u, v) => v * V.h + V.sobe * v * u, C = (u, v) => V.bojo * W(v) * Math.sin(Math.PI * Math.min(1, u ** 0.72)) * (0.55 + 0.45 * Math.sin(Math.PI * cl(v * 0.9 + 0.08))), F = V.fora ?? 0.10;
  const P = (u, v) => [C(u, v), Y(u, v), F * W(v) - u * W(v)];
  for (let i = 0; i < n; i++) {
    const v0 = i / n, v1 = (i + 1) / n, m = 3;
    // Cada faixa tem três panos de tom próprio
    for (let j = 0; j < m; j++) {
      const u0 = j / m, u1 = (j + 1) / m, c = i === V.marca ? VERMELHA : RETALHO[(i * 2 + j * 3) % RETALHO.length];
      g.set(c, L.CANVAS, 1).sheet(6, 4, (a, b) => {
        const u = mix(u0, u1, a), v = mix(v0, v1, b), p = P(u, v);
        // Entre as talas o pano faz barriga
        p[0] += 0.028 * Math.sin(Math.PI * b) * Math.sin(Math.PI * cl(u * 0.94 + 0.03));
        return p;
      }, { two: true, rect: [u0 * V.b * 1.3, v0 * V.h * 1.3, u1 * V.b * 1.3, v1 * V.h * 1.3], ao: (a, b) => 0.82 + 0.18 * Math.sin(Math.PI * b) });
    }
  }
  // Talas de bambu com ilhoses de corda no mastro
  for (let i = 1; i <= n; i++) {
    const v = i / n, q = i === n ? 0.017 : 0.0115, D = [];
    for (let k = 0; k <= 10; k++) {
      const p = P(k / 10, v);
      D.push([p[0] + 0.012, p[1], p[2] + (k ? 0 : 0.03) - (k === 10 ? 0.03 : 0)]);
    }
    g.set(COR.bambu.map((c) => c * (i === n ? 0.86 : 1)), L.BAMBOO, 0.75).tube(D, (t) => q * (1 - 0.22 * t), 6, { cap0: true, cap1: true, us: 0.4, vs: 1.6 });
    amarra(g, 0, v * V.h, 0, 0.052, { n: 2, e: 0.0055, cor: COR.corda });
    for (let k = 1; k < 10; k += 2) {
      const p = P(k / 10, v);
      amarra(g, p[0] + 0.008, p[1], p[2], q + 0.006, { n: 1, e: 0.004, rx: HALF });
    }
  }
  // Remendo costurado e bainha de corda na borda livre
  const R = P(0.56, 0.30);
  g.set(srgb(0x7d7a58), L.CLOTH, 1).sheet(4, 4, (a, b) => {
    const u = 0.50 + a * 0.13, v = 0.24 + b * 0.10, p = P(u, v);
    return [p[0] + 0.028 * Math.sin(Math.PI * cl(((v * n) % 1))) * Math.sin(Math.PI * cl(u * 0.94 + 0.03)) + 0.004, p[1], p[2]];
  }, { two: true, rect: [0, 0, 1, 1] });
  void R;
  g.set(COR.corda, L.ROPE, 1).tube(Array.from({ length: n * 3 + 1 }, (_, i) => P(1, i / (n * 3))), 0.007, 5, { us: 0.5, vs: 7 });
  g.set(COR.corda, L.ROPE, 1).tube(Array.from({ length: 9 }, (_, i) => P(i / 8, 0)), 0.006, 5, { us: 0.5, vs: 7 });
  return g;
}
// Retranca de bambu, da frente do mastro até a ponta de trás
export function retranca(V) {
  const g = new Geo(), F = (V.fora ?? 0.10) * V.b;
  vara(g, [0, -0.045, F + 0.05], [0, -0.045, F - V.b - 0.06], 0.024, { no: 0.28, seg: 8, fina: 0.85 });
  amarra(g, 0, -0.045, 0, 0.056, { n: 4, e: 0.0065 });
  for (let i = 0; i < 7; i++) amarra(g, 0, -0.026, F - 0.12 - (i * (V.b - 0.24)) / 6, 0.030, { n: 1, e: 0.0045, rx: HALF });
  // Moitão de madeira por onde passa a escota
  g.set(COR.escura, L.GRAIN, 0.8);
  eixo(g, 0, -0.105, F - V.b * V.escota, 0.032, 0.030, 12);
  amarra(g, 0, -0.072, F - V.b * V.escota, 0.036, { n: 2, e: 0.0055, rx: HALF });
  return g;
}
// Vela arriada: talas e pano empilhados em cima da retranca
export function velaBaixa(V) {
  const g = new Geo(), F = (V.fora ?? 0.10) * V.b;
  for (let i = 0; i < 4; i++) {
    const L0 = mix(V.b, V.t, i / 4) * 0.97, y = 0.022 + i * 0.052, x = (i % 2 ? 1 : -1) * 0.026;
    g.set(i === 2 ? VERMELHA : RETALHO[(i * 3) % 5], L.CANVAS, 1).tube(Array.from({ length: 14 }, (_, k) => [x + Math.sin(k * 1.7 + i) * 0.016, y + Math.sin(k * 0.9 + i * 2) * 0.012, F - 0.02 - (k / 13) * L0]), (t, a) => (0.050 + 0.012 * Math.sin(a * 3 + t * 20)) * Math.sqrt(cl(1 - Math.abs(2 * t - 1) ** 9, 0.03, 1)), 9, { us: 3, vs: 3.4, flat: 0.8, cap0: true, cap1: true });
    vara(g, [-x * 1.3, y + 0.025, F + 0.02], [-x * 1.3, y + 0.03, F - L0 - 0.03], 0.0115, { no: 0.3, seg: 6 });
  }
  for (const k of [0.12, 0.36, 0.62, 0.88]) amarra(g, 0, 0.085, F - k * V.b, 0.118, { n: 2, e: 0.0065, rx: HALF, ch: 1 });
  return g;
}
// Fita no alto do mastro: mostra de onde vem o vento. Aponta para +z
export function fita() {
  const g = new Geo();
  g.set(VERMELHA, L.CLOTH, 1).sheet(10, 2, (u, v) => [Math.sin(u * 7) * 0.035 * u, (v - 0.5) * mix(0.10, 0.045, u) - u * u * 0.05, u * 0.62], { two: true, rect: [0, 0, 3, 0.5] });
  return g;
}

// ---- Carro a vela ----
export const VELEJ = {
  r: 0.27, f: 1.26, t: -0.78, bit: 0.93, w: 0.088, mastro: [0, 0.38, 0.42], topo: 4.05, boca: 1.42, viga: 0.355, dir: { p: [0, 0.36, 1.26], t: 0.12 },
  vela: { h: 2.42, b: 2.12, t: 1.72, sobe: 0.26, n: 5, bojo: 0.105, marca: 3, fora: 0.12, escota: 0.31 }, pedal: [0, 0.47, 0.585], ponto: [0, 0.43, 0.17], mao: [-0.105, 0.86, 0.12],
};
export function velejCorpo() {
  const g = new Geo(), V = VELEJ, y = V.viga;
  // Viga mestra: tronco fino de bambu grosso, do garfo à traseira
  vara(g, [0, y - 0.005, V.t - 0.34], [0, y + 0.045, V.f - 0.06], 0.052, { no: 0.42, seg: 10, cor: COR.bambu.map((v) => v * 0.88) });
  // Eixo de trás: duas varas lado a lado, arqueadas pelas pontas
  for (const dz of [-0.052, 0.052]) {
    const P = [[-V.bit + 0.05, V.r + 0.012, V.t + dz * 0.5], [-0.5, y - 0.075, V.t + dz], [0, y - 0.066, V.t + dz], [0.5, y - 0.075, V.t + dz], [V.bit - 0.05, V.r + 0.012, V.t + dz * 0.5]];
    g.set(COR.bambu.map((v) => v * 0.94), L.BAMBOO, 0.75);
    tubo(g, P, 0.031, { seg: 8, us: 0.4, vs: 1.6, n: 16 });
  }
  amarra(g, 0, y - 0.03, V.t, 0.098, { n: 6, e: 0.009, rx: HALF, rz: 0.7 });
  amarra(g, 0, y - 0.03, V.t, 0.098, { n: 6, e: 0.009, rx: HALF, rz: -0.7 });
  for (const s of [-1, 1]) {
    for (const x of [0.32, 0.66, 0.84]) amarra(g, s * x, y - 0.075 - (x > 0.7 ? 0.005 : 0), V.t, 0.062, { n: 3, e: 0.0065, rz: HALF, ch: 1 });
    // Ponta de ferro onde a roda gira
    g.set(COR.escura, L.GRAIN, 1);
    cx(g, s * (V.bit - 0.105), V.r, V.t, 0.10, 0.085, 0.105, { bevel: 0.012, us: 2 });
    g.set(COR.aco, L.BRUSHED, 0.55, 0.8);
    eixo(g, s * (V.bit + 0.005), V.r, V.t, 0.015, 0.21, 10);
    g.push(s * (V.bit + 0.085), V.r, V.t, 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.026, 0.024, 0.016, 6).pop().pop();
    // Escoras que travam o eixo na viga
    vara(g, [s * 0.74, y - 0.072, V.t + 0.03], [s * 0.035, y + 0.012, 0.52], 0.0205, { no: 0.27, seg: 7 });
    junta(g, [s * 0.74, y - 0.072, V.t + 0.03], [[-s * 0.52, 0.04, 1]], 0.0215, { c: 0.07 });
  }
  amarra(g, 0, y + 0.012, 0.515, 0.074, { n: 5, e: 0.007, rx: HALF, ch: 1 });
  // Mastro: calço, vara afinando e estais de corda
  const M = V.mastro;
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, y + 0.075, M[2], 0.16, 0.075, 0.24, { bevel: 0.012, us: 2 });
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.5);
  for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) parafuso(g, s * 0.055, y + 0.115, M[2] + z, 0.012, -HALF);
  vara(g, [0, y + 0.06, M[2]], [0, V.topo, M[2]], 0.0405, { no: 0.36, seg: 9, fina: 0.62, cor: COR.bambu.map((v) => v * 0.92) });
  g.set(COR.escura, L.GRAIN, 0.8).push(0, V.topo, M[2]).ball(0.030, 0.026, 0.030, 10, 7).pop();
  const TT = [0, V.topo - 0.13, M[2]];
  amarra(g, ...TT, 0.030, { n: 4, e: 0.006 });
  corda(g, TT, [0, y + 0.10, V.f - 0.15], 0.0055, 0.03);
  // Assento baixo de lona numa armação de vara, reclinado
  const B0 = [y + 0.115, 0.02], B1 = [y + 0.085, -0.36], B2 = [y + 0.56, -0.84];
  for (const s of [-1, 1]) {
    g.set(CLARA, L.GRAIN, 0.85);
    tubo(g, [[s * 0.225, B0[0], B0[1]], [s * 0.225, B1[0] - 0.005, B1[1] + 0.03], [s * 0.225, B1[0] + 0.06, B1[1] - 0.11], [s * 0.225, B2[0], B2[1]]], 0.0165, { seg: 7, us: 0.5, vs: 2 });
    barra(g, [s * 0.225, B1[0] + 0.33, B1[1] - 0.335], [s * 0.20, y - 0.05, V.t - 0.02], 0.0145, { seg: 7, vs: 2 });
    amarra(g, s * 0.225, B1[0] + 0.33, B1[1] - 0.335, 0.026, { n: 3, rz: HALF });
  }
  g.set(COR.escura, L.GRAIN, 1);
  for (const [yy, z] of [[B0[0] - 0.030, B0[1] - 0.04], [B1[0] - 0.034, B1[1] + 0.05], [B2[0] - 0.02, B2[1] + 0.012]]) cx(g, 0, yy, z, 0.50, 0.030, 0.044, { bevel: 0.008, us: 2 });
  g.set(COR.lona, L.CANVAS, 1).sheet(10, 18, (u, v) => {
    const x = (u - 0.5) * 0.46, q = Math.sin(Math.PI * u), P = v < 0.40 ? [mix(B0[0], B1[0], v / 0.40), mix(B0[1], B1[1], v / 0.40)] : [mix(B1[0], B2[0], ss(0, 1, (v - 0.40) / 0.60) * 0.35 + ((v - 0.40) / 0.60) * 0.65), mix(B1[1], B2[1], (v - 0.40) / 0.60)];
    return [x, P[0] + 0.012 - 0.040 * q * (v < 0.4 ? 1 : 0.7), P[1] - 0.024 * q * (v > 0.4 ? 1 : 0)];
  }, { two: true, rect: [0, 0, 1.6, 3.6] });
  g.set(COR.corda, L.ROPE, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) amarra(g, s * 0.225, mix(B1[0] + 0.08, B2[0] - 0.05, i / 6), mix(B1[1] - 0.10, B2[1] + 0.05, i / 6), 0.0225, { n: 1, e: 0.0045, rx: -0.75 });
  // Cesto de carga atrás do encosto
  cesto(g, 0, y + 0.062, V.t - 0.20, 0.185, 0.24, { sx: 1.25, sz: 0.82 });
  // Moitão da escota, preso na viga entre os joelhos
  g.set(COR.escura, L.GRAIN, 0.8);
  eixo(g, 0, V.ponto[1] + 0.02, V.ponto[2], 0.036, 0.034, 12);
  amarra(g, 0, y + 0.022, V.ponto[2], 0.060, { n: 3, e: 0.006, rx: HALF });
  // Suporte dos pedais
  cx(g.set(COR.escura, L.GRAIN, 1), 0, y + 0.080, V.pedal[2] + 0.02, 0.085, 0.066, 0.10, { bevel: 0.01, us: 2 });
  return g;
}
// Garfo da frente. Origem em VELEJ.dir.p
export function velejGarfo() {
  const g = new Geo(), V = VELEJ, y = V.r - V.dir.p[1];
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, 0.012, 0, 0.215, 0.075, 0.105, { bevel: 0.012, us: 2 });
  for (const s of [-1, 1]) {
    perfil(g, s * 0.086, 0, 0, [[-0.052, 0.045], [0.052, 0.045], [0.044, y - 0.02], [0.022, y - 0.055], [-0.022, y - 0.055], [-0.044, y - 0.02]], 0.030, { us: 2 });
    g.set(COR.aco, L.BRUSHED, 0.55, 0.8).push(s * 0.104, y, 0, 0, s * HALF, 0).push(0, 0, 0, HALF, 0, 0).cyl(0.023, 0.021, 0.014, 6).pop().pop();
    // Braços onde se prendem as cordas dos pedais
    g.set(COR.escura, L.GRAIN, 1);
    barra(g, [s * 0.085, 0.030, 0], [s * 0.205, 0.034, -0.012], 0.0145, { seg: 7 });
    amarra(g, s * 0.196, 0.034, -0.012, 0.020, { n: 2, rz: HALF });
  }
  g.set(COR.aco, L.BRUSHED, 0.55, 0.8);
  eixo(g, 0, y, 0, 0.013, 0.20, 10);
  g.push(0, 0.052, 0, -V.dir.t, 0, 0).cyl(0.021, 0.021, 0.085, 10).pop();
  amarra(g, 0, 0.075, -0.004, 0.034, { n: 3 });
  return g;
}
// Barra dos pés, que vira o garfo pelas cordas. Origem em VELEJ.pedal
export function velejPedal() {
  const g = new Geo();
  g.set(COR.casca, L.BARK, 1);
  barra(g, [-0.245, 0, 0], [0.245, 0, 0], 0.0215, { seg: 8, us: 0.6, vs: 2 });
  for (const s of [-1, 1]) {
    g.set(COR.couro, L.LEATHER, 1);
    eixo(g, s * 0.165, 0, 0, 0.0265, 0.125, 10, { us: 1.4, vs: 5 });
  }
  g.set(COR.ferro, L.BRUSHED, 0.8, 0.5).push(0, 0.018, 0).cyl(0.016, 0.014, 0.014, 6).pop();
  return g;
}
// Alavanca do freio, do lado esquerdo do assento. Origem na articulação
export function velejFreio() {
  const g = new Geo();
  g.set(COR.casca, L.BARK, 1).tube([[0, -0.10, -0.20], [0, 0, 0], [0, 0.20, 0.10], [0, 0.33, 0.15]], [0.019, 0.0195, 0.0175, 0.016], 8, { cap0: true, cap1: true, us: 0.6, vs: 2 });
  g.set(COR.couro, L.LEATHER, 1).tube([[0, 0.23, 0.112], [0, 0.29, 0.135], [0, 0.332, 0.151]], 0.0195, 9, { cap0: true, cap1: true, us: 1.4, vs: 5 });
  g.set(COR.couro.map((v) => v * 0.6), L.LEATHER, 1);
  cx(g, 0, -0.125, -0.235, 0.05, 0.045, 0.12, { bevel: 0.008, us: 5, rx: -0.45 });
  amarra(g, 0, 0, 0, 0.026, { n: 3, rz: HALF });
  return g;
}
export const velejRoda = () => rodaPau(new Geo(), VELEJ.r, VELEJ.w, { cinta: 0.016, volta: 34, seg: 8 });
// Corda esticada de comprimento 1, em pé: o desenho estica até onde ela vai
export function escota() {
  const g = new Geo();
  g.set(COR.corda, L.ROPE, 1).tube([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], 0.0062, 6, { us: 0.5, vs: 12 });
  return g;
}
export { FIBRA, TAU, tubo, anel, prancha, rolo };
