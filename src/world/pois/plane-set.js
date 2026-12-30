// Voo 417 antes da queda: o avião inteiro em tamanho real, montado com as mesmas peças dos destroços (airliner.js).
// Eixo z aponta para o nariz, +x é a esquerda de quem viaja. A cabine tem interior completo da antepara até a fileira 13;
// dali para trás só existe o lado de fora. O rabo e a ponta da asa esquerda são grupos soltos, que se desprendem em cena.
import { CanvasTexture, SRGBColorSpace, LinearFilter } from 'three';
import { C, L, srgb } from './kit.js';
import { dRect } from './decals.js';
import { Rng } from '../../utils/noise.js';
import { TAU } from '../../utils/math.js';
import {
  ST, FL, R0, ASA, MOTOR, SX, PANEL2, VINYL, TILT, PSU, rowS, winS, nearWin, hp, cabine, bico, cauda, asa, motor, ventoinha, pilone, antepara, trio, porta, colunaManche, volante, rasgos, letreiro, suitcase,
  fitas, noPainel, folhaMascara, tampo,
} from './airliner.js';

export { FL, MOTOR };
export const M0 = (ST.bico + ST.fim) / 2, FILAS = 13, FUNDO = 17.2, RACHA = 24.18, PONTA = 8.9;
export const zs = (s) => M0 - s;
export const seatZ = (r) => zs(rowS(r)), winZ = (k) => zs(winS(k)), NOSE = zs(ST.bico), Z0 = zs(FUNDO);
// Assentos de um lado, a partir do corredor: C, B e A na esquerda; D, E e F na direita
export const COL = [SX - 0.475, SX, SX + 0.475];
// Luzes de leitura acesas: [fileira, lado, lugar no trio]
export const LEITURA = [[6, 1, 1], [3, -1, 0], [9, -1, 2], [4, 1, 2], [8, 1, 0]];
// Bagageiros que se abrem na batida: [lado, divisão]. Cada divisão cobre quatro janelas
export const BINS = [[-1, 1], [1, 0], [-1, 2]], BIN = (k) => [zs(ST.divisa + 0.05 + (k + 1) * 2.132), zs(ST.divisa + 0.05 + k * 2.132)];
// Motor esquerdo: centro da ventoinha e boca de entrada
export const ENG = [MOTOR.e, MOTOR.y, zs(MOTOR.s)];
// Mesinha de Ethan (6A), no referencial do avião: dobradiça presa à poltrona da frente
export const MESA = { x: COL[2], y: FL + 0.685, z: seatZ(6) + 0.455, prof: 0.40 };
export const MALAS = [[0.46, 0.27, 0.22, 0xa8432f], [0.40, 0.24, 0.20, 0x2f5a62], [0.36, 0.26, 0.20, 0xc09a4a], [0.44, 0.24, 0.24, 0x3d4a35], [0.32, 0.20, 0.16, 0x7a4a68]];
// Assento de cada piloto e recuo do manche
export const PILOTO = { x: 0.72, z: NOSE + 1.62, zy: -0.20 };
const CURTAIN = srgb(0x1f6f72), ALU = srgb(0x8f959a), TECLA = srgb(0x17191c);

// Cortina franzida, pendurada num trilho de alumínio. x: meio dela; w: largura; n: pregas. Fechando o corredor ou recolhida num canto
function cortina(S, x, z, w, n, fundo = 0.024) {
  S.g.set(CURTAIN, L.TWEED, 1).sheet(n * 6, 6, (u, v) => {
    const a = u * n * Math.PI * 2;
    return [x + (u - 0.5) * w * (1 - 0.08 * Math.sin(v * 2.4)), 1.44 - v * 2.03, z + Math.sin(a) * fundo * (0.75 + 0.25 * v) + Math.sin(a * 0.37 + 1) * 0.014 * v];
  }, { rect: [0, 0, n * 0.9, 14], two: true, ao: (u) => 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(u * n * Math.PI * 2)) });
}

export function* plane(S) {
  // Cada grupo guarda as próprias malhas, para aparecer, sumir ou se soltar inteiro
  const grupo = function* (nome, f) {
    S.camada().secao();
    const a = S.parts.length;
    yield* f();
    S.camada().secao();
    (S.grupos ??= []).push([nome, a, S.parts.length]);
  };
  // ---- Cabine de passageiros ----
  yield* grupo('cabine', function* () {
    const solto = (k, s) => (BINS.some(([a, b]) => a === s && b === k) ? 'solto' : true);
    S.push(0, 0, (zs(ST.bico) + zs(FUNDO)) / 2);
    yield* cabine(S, { s0: ST.bico, s1: FUNDO, whole: true, seed: 21, rows: () => null, bins: solto, tampaSolta: true, fino: (k, s) => s > 0 && k > 5 && k < 11, binFino: (k, s) => s > 0 && (k === 1 || k === 2), psu: (r) => (r > 3 && r < 9 ? 2 : 1), cortina: (k, s) => (s < 0 ? [0, 0.6, 0, 1, 0, 0.35][k % 6] : k === 3 || k === 13 ? 0.7 : 0) });
    S.pop();
    letreiro(S, 'rotasul', 61, 35, zs(12.5), zs(7.1), M0);
    letreiro(S, 'rotasul', 119, 145, zs(7.1), zs(12.5), M0);
    S.camada('miolo');
    antepara(S, Z0 + 0.03, 0.42);
    cortina(S, 0, Z0 + 0.03, 0.92, 8);
    antepara(S, zs(ST.divisa), 0.60, { enfeite: true });
    for (const s of [1, -1]) cortina(S, s * 0.515, zs(ST.divisa), 0.13, 4, 0.034);
    S.g.set(ALU, L.BRUSHED, 0.8, 0.85).push(0, 1.448, zs(ST.divisa), 0, 0, Math.PI / 2).push(0, -0.60, 0).cyl(0.008, 0.008, 1.20, 8).pop().pop();
    // As duas filas mais perto dos olhos de Ethan: a da frente, com as costas detalhadas e a mesinha à parte, e a dele
    trio(S, COL[1], seatZ(5), { nivel: 2, det: 2 });
    trio(S, COL[1], seatZ(6), { nivel: 2 });
    S.camada();
    yield;
  });
  const [u0, v0, u1, v1] = dRect('saida');
  S.push(0, 1.50, zs(ST.divisa) - 0.040);
  S.dyn('saida', () => {
    S.g.set(VINYL, L.PLASTIC, 0.8).box(0.36, 0.17, 0.03, { bevel: 0.008 });
    S.em.set(srgb(0xff5a3a), 0, 1, 0, 1).push(0, 0, -0.017).box(0.32, 0.135, 0.004, { bevel: 0 }).pop();
    S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => [(0.5 - u) * 0.31, (0.5 - v) * 0.13, -0.0212], { rect: [u0, v0, u1, v1], normal: () => [0, 0, -1], vira: true });
  });
  S.pop();
  // Sancas do teto e das paredes, faixas do piso, luzes de leitura, avisos do cinto e as janelas acesas vistas de fora
  const za = Z0 + 0.3, zb = zs(ST.divisa) - 0.1;
  S.dyn('sanca', () => fitas(S.em, Z0 + 0.06, zs(ST.divisa + 0.05)));
  // Lâmpadas de emergência do teto, uma por divisão
  S.dyn('emerg', () => {
    for (let k = -1; BIN(k)[0] > Z0; k++) {
      const [a, b] = BIN(k), z = a + (b - a) * 0.25;
      if (z > Z0 + 0.1 && z < zs(ST.divisa) - 0.1) S.em.set(srgb(0xfff2dc), 0, 1, 0, 1).push(0, 1.6135, z).box(0.182, 0.0015, 0.058, { bevel: 0 }).pop();
    }
  });
  S.dyn('piso', () => {
    for (const s of [-0.29, 0.29]) for (let z = za; z < zb; z += 0.34) S.em.set(srgb(0x9fe8b4), 0, 1, 0, 1).push(s, FL + 0.0078, z).box(0.022, 0.0040, 0.22, { bevel: 0 }).pop();
  });
  S.dyn('leitura', () => {
    for (const [r, s, i] of LEITURA) noPainel(S, s, seatZ(r), (X, Y) => S.em.set(srgb(0xffe2b8), 0, 1, 0, 1).push(X(PSU.luz), Y(PSU.zLuz + (i - 1) * PSU.passo), 0.0088, Math.PI / 2, 0, 0).cyl(0.0182, 0.0182, 0.0010, 18, { cap1: true }).pop());
  });
  S.dyn('aviso', () => {
    // Lido por quem olha para cima: a parte de baixo do desenho aponta para a frente
    for (let r = 1; r <= FILAS; r++) for (const s of [1, -1]) noPainel(S, s, seatZ(r), (X, Y) => S.dc.set(srgb(0xffa52e), 0, 1, 0, 1).sheet(1, 1, (u, v) => [X(PSU.aviso[0]) + (0.5 - u) * 0.098, Y(PSU.aviso[1]) + (v - 0.5) * 0.049, 0.0094], { rect: dRect('luzes'), normal: () => [0, 0, 1], vira: true }));
  });
  S.dyn('janelas', () => {
    for (let k = 0; winS(k) < ST.porta2 - 0.62; k++) for (const s of [1, -1]) if (Math.abs(winS(k) - RACHA) > 0.6) S.em.set(srgb(0xffc890), 0, 1, 0, 1).push(s * 1.885, 0.345, winZ(k), 0, 0, s * 0.18).box(0.004, 0.27, 0.19, { bevel: 0 }).pop();
  });
  // Poltronas repetidas: as de perto, com costura, cinto e bolsa, e as do fundo, mais simples. E a tampa que solta as máscaras
  S.dyn('poltrona1', () => trio(S, 0, 0, { nivel: 1 }));
  S.dyn('poltrona0', () => trio(S, 0, 0));
  S.dyn('tampa', () => folhaMascara(S.g));
  // Máscara pendurada pela origem
  S.dyn('mascara', () => mascara(S.g));
  for (const [i, [s, k]] of BINS.entries()) {
    const [a, b] = BIN(k);
    S.push(s * 0.92, 1.51, (a + b) / 2);
    S.dyn('folha' + i, () => porta(S.g, s, b - a - 0.02));
    S.pop();
  }
  MALAS.forEach(([w, h, d, c], i) => S.dyn('mala' + i, () => {
    S.g.push(0, -h / 2, 0);
    suitcase(S.g, w, h, d, srgb(c), { soft: i % 2 === 1, layer: i % 2 ? L.CANVAS : L.PLASTIC });
    S.g.pop();
  }));
  yield;
  objetos(S);
  yield;

  // ---- Cockpit ----
  yield* grupo('cockpit', function* () {
    S.push(0, 0, NOSE);
    yield* bico(S, { whole: true, luz: true, semManche: true });
    S.pop();
    letreiro(S, 'voo', 24, 8, NOSE + 0.85, NOSE + 2.05, M0);
  });
  S.push(0, FL + 0.95 - 0.13, NOSE + 2.527, -0.24, 0, 0);
  S.dyn('telas', () => {});
  S.pop();
  // Alerta geral: dois botões sob a pala, que piscam em vermelho, e o punho de incêndio aceso no teto
  S.dyn('alarme', () => {
    for (const s of [-1, 1]) S.em.set(srgb(0xff3a24), 0, 1, 0, 1).push(s * 0.56, FL + 1.065, NOSE + 2.428, -0.1, 0, 0).box(0.10, 0.044, 0.006, { bevel: 0 }).pop();
    S.push(0, 1.30, NOSE + 1.72, 0.42, 0, 0).push(-0.068, -0.036, 0.215);
    S.em.box(0.050, 0.010, 0.034, { bevel: 0 });
    S.pop().pop();
  });
  for (const [i, s] of [1, -1].entries()) {
    S.push(s * PILOTO.x, FL, PILOTO.z);
    S.dyn('coluna' + i, () => colunaManche(S.g, PILOTO.zy));
    S.push(0, 0.74, 0.605 + PILOTO.zy);
    S.dyn('volante' + i, () => volante(S.g));
    S.pop().pop();
  }
  yield;

  // ---- Fora ----
  yield* grupo('fora', function* () {
    const m = (zs(FUNDO) + zs(RACHA)) / 2;
    S.push(0, 0, m);
    yield* cabine(S, { s0: FUNDO, s1: RACHA, whole: true, casca: true, torn0: true, seed: 31 });
    S.pop();
    asa(S, -1, R0 - 0.3, ASA.ponta, M0, { winglet: true });
    asa(S, 1, R0 - 0.3, PONTA, M0, {});
    for (const q of [1, -1]) pilone(S, q, M0);
    S.push(-MOTOR.e, MOTOR.y, zs(MOTOR.s));
    motor(S);
    S.pop();
    // Carenagem entre a asa e a barriga
    S.g.set(C.white, L.HULL, 0.75, 0.12).push(0, -1.55, zs(16.2)).ball(1.72, 0.86, 4.4, 20, 12).pop();
  });
  yield;
  yield* grupo('rabo', function* () {
    const c = (zs(RACHA) + zs(ST.fim)) / 2;
    S.push(0, 0, c);
    yield* cabine(S, { s0: RACHA, s1: ST.fim, whole: true, casca: true, torn1: true, seed: 24 }); // mesma borda da frente: 24 + 7 = 31
    S.pop();
    S.push(0, 0, zs(ST.fim));
    cauda(S);
    S.pop();
  });
  yield;
  yield* grupo('ponta', function* () {
    asa(S, 1, PONTA, ASA.ponta, M0, { winglet: true });
  });
  // Ferragens e fiação à mostra depois que o rabo se solta: uma beirada para cada metade
  for (const [id, z, dir] of [['rasgoF', zs(RACHA), -1], ['rasgoR', zs(RACHA), 1]]) S.dyn(id, () => {
    for (const _ of rasgos(S, { torn0: dir < 0, torn1: dir > 0, seed: 31 }, dir < 0 ? z : z - 3, dir < 0 ? z + 3 : z, M0));
    // Seção vista de frente: piso, porão e escuridão lá dentro
    S.g.set(srgb(0x0c0d0e), L.PLASTIC, 1);
    const c = Array.from({ length: 25 }, (_, i) => S.g.v(...hp((i / 24) * Math.PI * 2, RACHA, 0.12), z - dir * 1.1, 0, 0, dir, 0, 0));
    for (let i = 1; i < 24; i++) dir > 0 ? S.g.tri(c[0], c[i], c[i + 1]) : S.g.tri(c[0], c[i + 1], c[i]);
    S.g.set(PANEL2, L.PLASTIC, 0.9).push(0, FL - 0.03, z - dir * 0.55).box(3.5, 0.06, 1.1, { bevel: 0 }).pop();
  });
  yield;
  // Motor esquerdo inteiro, a ventoinha que gira e o que sobra dele depois da explosão
  S.push(...ENG);
  S.dyn('motorBom', () => motor(S, { fan: false }));
  S.push(0, 0, 0, Math.PI / 2, 0, 0);
  S.dyn('ventoinha', () => ventoinha(S.g, S.r, 0));
  S.pop();
  // Sem o capô: o miolo à mostra, a traseira que resiste (chamuscada) e, à parte, as tiras de chapa abertas para trás
  S.dyn('motorRuim', () => {
    motor(S, { casca: false, fan: false });
    const g = S.g.push(0, 0, 0, Math.PI / 2, 0, 0), beira = (r, y) => Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2, d = 0.10 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 11 + 2) + 0.04 * Math.sin(a * 23);
      return [Math.cos(a) * r, y + d, Math.sin(a) * r];
    });
    for (const [r, dentro] of [[1.115, 0], [1.085, 1]]) {
      const Q = beira(r, -0.72);
      g.set(dentro ? srgb(0x35332f) : C.whiteD, dentro ? L.RUST : L.HULL, 0.75, dentro ? 0.3 : 0.12).sheet(40, 5, (u, v) => {
        const i = Math.round((dentro ? 1 - u : u) * 40), q = Q[i], k = v, y = q[1] + (-1.72 - q[1]) * k, R = (r - 0.25 * Math.max(0, (-0.72 - y)) ** 1.35 * 1.05) / r;
        return [q[0] * R, y, q[2] * R];
      }, { rect: [0, 0, 7, 0.9], tint: (u, v) => (dentro ? 0.5 : 0.22 + 0.70 * v) });
    }
    g.pop();
  });
  S.dyn('tiras', () => {
    for (let i = 0; i < 8; i++) {
      const a = 1.85 + i * 0.60, w = 0.20 + (i % 3) * 0.07, l = 1.1 + (i % 4) * 0.35, ab = 0.35 + (i % 2) * 0.55;
      S.g.set(i % 3 === 1 ? C.orange : C.whiteD, L.HULL, 0.8, 0.2).sheet(3, 5, (u, v) => {
        const t = a + (u - 0.5) * 2 * w * (1 - v * 0.4), r = 1.08 + ab * v * v * 0.8;
        return [Math.cos(t) * r, Math.sin(t) * r, 0.62 - v * l];
      }, { two: true, rect: [0, 0, 0.4, 0.9], tint: (u, v) => 0.75 - 0.6 * v });
    }
  });
  // O que a explosão arranca, uma peça de cada vez: boca de entrada, as duas portas do capô, a ventoinha e as pás
  S.dyn('boca', () => {
    const g = S.g.push(0, 0, 0, Math.PI / 2, 0, 0);
    g.set(C.whiteD, L.HULL, 0.65, 0.12).lathe([[1.188, 0.66], [1.17, 0.98], [1.10, 1.45], [0.99, 1.78]], 30, { us: 7, vs: 0.94 });
    g.set(C.metal, L.STEEL, 0.42, 0.95).lathe([[0.99, 1.78], [0.965, 1.84], [0.925, 1.86], [0.885, 1.81], [0.86, 1.60]], 30, { us: 6 });
    g.set(srgb(0x8b9092), L.PLASTIC, 0.8, 0.15).lathe([[0.86, 1.60, 0.9], [0.875, 1.10, 0.6], [0.93, 0.66, 0.45], [1.188, 0.66, 0.4]], 30, { us: 6 });
    g.pop();
  });
  // Porta do capô: casca curva com nervuras e forro escuro por dentro, presa por cima. Ângulos vistos de frente: 0 = asa, 90° = cima, 180° = cabine
  for (const [id, a0, a1] of [['capoA', 1.63, 3.75], ['capoB', -0.62, 1.57]]) S.dyn(id, () => {
    const arco = (r, z) => Array.from({ length: 10 }, (_, i) => [Math.cos(a0 + ((a1 - a0) * i) / 9) * r, Math.sin(a0 + ((a1 - a0) * i) / 9) * r, z]);
    const chapa = (r, dentro) => S.g.sheet(10, 5, (u, v) => {
      const a = a0 + (a1 - a0) * (dentro ? 1 - u : u), z = -0.66 + 1.30 * v, R = r - 0.055 * Math.max(0, -z) * 0.9;
      return [Math.cos(a) * R, Math.sin(a) * R, z];
    }, { rect: [0, 0, 2.2, 1.2], tint: dentro ? () => 0.6 : undefined });
    S.g.set(C.white, L.HULL, 0.6, 0.14);
    chapa(1.196, false);
    S.g.set(C.orange, L.PAINT, 0.6, 0.1).sheet(10, 1, (u, v) => {
      const a = a0 + (a1 - a0) * u;
      return [Math.cos(a) * 1.199, Math.sin(a) * 1.199, 0.02 + 0.24 * v];
    }, { rect: [0, 0, 2, 0.2] });
    S.g.set(srgb(0x4d5150), L.STEEL, 0.75, 0.5);
    chapa(1.150, true);
    S.g.set(srgb(0x6a6f6c), L.STEEL, 0.65, 0.6);
    for (const z of [-0.54, -0.12, 0.28, 0.58]) S.g.tube(arco(1.135, z), 0.028, 4);
    for (const a of [a0, a1]) S.g.tube([[Math.cos(a) * 1.13, Math.sin(a) * 1.13, -0.63], [Math.cos(a) * 1.17, Math.sin(a) * 1.17, 0.63]], 0.030, 4);
  });
  S.push(0, 0, 0, Math.PI / 2, 0, 0);
  S.dyn('ventRuim', () => ventoinha(S.g, S.r, 0.55));
  S.pop();
  S.pop();
  for (let k = 0; k < 4; k++) S.dyn('pa' + k, () => S.g.set(C.metal, L.STEEL, 0.5, 0.85).sheet(3, 6, (u, v) => {
    const th = 0.55 + 0.62 * v, ch = 0.25 + 0.13 * Math.sin(v * 2.4), q = (u - 0.5) * ch, l = [0.62, 0.45, 0.30, 0.52][k];
    return [(v - 0.5) * l, q * Math.cos(th), q * Math.sin(th) + 0.09 * v * v];
  }, { two: true, rect: [0, 0, 0.3, 0.7] }));
  // Janela de Ethan depois do segundo estouro: o vidro de dentro trinca a partir de um ponto
  S.dyn('trinca', () => {
    const k = nearWin(M0 - seatZ(6) + 0.02), R = new Rng(29), c = [0.018, 0.055], pt = (u, v) => {
      const p = hp(TILT + v / R0, winS(k) - u, 0.041);
      return [p[0], p[1], winZ(k) + u];
    }, dentro = (u, v) => Math.abs(u) < 0.100 && Math.abs(v) < 0.148, risca = (P, w) => {
      for (let i = 0; i + 1 < P.length; i++) {
        const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w], q = (p, s) => S.g.v(...pt(p[0] + n[0] * s, p[1] + n[1] * s), -Math.cos(TILT), -Math.sin(TILT), 0, 0, 0);
        const v = [q(a, 1), q(b, 1), q(b, -1), q(a, -1)];
        S.g.quad(...v);
        S.g.quad(v[3], v[2], v[1], v[0]);
      }
    };
    S.g.set(srgb(0xd9e2e4), L.PLASTIC, 0.35, 0, 0.05);
    const raios = [];
    for (let i = 0; i < 13; i++) {
      const a0 = (i / 13) * TAU + R.range(-0.16, 0.16), P = [c];
      for (let a = a0, r = 0; r < 0.34; ) {
        const d = R.range(0.018, 0.042), [x, y] = P.at(-1), p = [x + Math.cos(a) * d, y + Math.sin(a) * d];
        if (!dentro(...p)) break;
        P.push(p);
        r += d;
        a += R.range(-0.30, 0.30);
      }
      raios.push(P);
      risca(P, 0.00048);
    }
    for (const n of [1, 2]) for (let i = 0; i < 13; i++) {
      const a = raios[i][n], b = raios[(i + 1) % 13][n];
      if (a && b && R.next() < (n === 1 ? 0.75 : 0.32)) risca([a, [(a[0] + b[0]) / 2 + R.range(-0.004, 0.004), (a[1] + b[1]) / 2 + R.range(-0.004, 0.004)], b], 0.00036);
    }
  });
  // Estilhaço violeta que atravessa o céu e entra no motor
  S.dyn('estilhaco', () => S.cr.set(C.violet, L.CRYSTAL, 0.1, 0, 5).push(0, -0.42, 0).crystal(0.13, 0.84, 6, { tip: 0.4, phase: 0.3, lean: 0.12 }).pop());
  yield;
}
// Máscara de oxigênio pendurada pela origem: mangueira, copo de borda enrolada, elástico branco e bolsa
export function mascara(g) {
  g.set(C.cream, L.PLASTIC, 0.5).tube([[0, 0, 0], [0.010, -0.24, 0.008], [0, -0.47, 0]], 0.0035, 5);
  copo(g, 0, -0.545, 0, 14);
  elastico(g, Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [Math.cos(a) * (0.045 + 0.016 * Math.sin(a)), -0.558 - 0.135 * Math.sin(a), 0.018 * Math.sin(a) + 0.006 * Math.sin(a * 3)];
  }));
  bolsa(g, 0.012, -0.470, 0.030);
}
const elastico = (g, p) => g.set(srgb(0xd9d5c6), L.CLOTH, 0.95).tube(p, 0.0036, 6, { flat: 0.35 });
// Bolsa transparente, meio murcha, pendurada ao lado do copo
const bolsa = (g, x, y, z) => g.set(srgb(0x8d9a93), L.PLASTIC, 0.2).sheet(6, 10, (u, v) => {
  const w = 0.027 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * v - 1) ** 5));
  return [x + (u - 0.5) * 2 * w, y - v * 0.115, z + 0.007 * Math.sin(u * Math.PI) + 0.004 * Math.sin(v * 9 + u * 5)];
}, { two: true, rect: [0, 0, 0.3, 0.5] });
// Copo amarelo com a boca para −y
function copo(g, x, y, z, n) {
  g.push(x, y, z);
  g.set(C.yellow, L.PLASTIC, 0.5).lathe([[0.009, 0.078], [0.013, 0.070], [0.024, 0.066], [0.036, 0.050], [0.041, 0.020], [0.043, -0.008], [0.049, -0.014], [0.050, -0.019], [0.046, -0.022], [0.040, -0.016], [0.037, 0.018], [0.031, 0.044], [0.010, 0.056]], n);
  g.set(srgb(0xf6f3ea), L.PLASTIC, 0.5).push(0, 0.070, 0).cyl(0.013, 0.011, 0.014, 10, { cap1: true }).pop();
  g.pop();
}
// Tudo que passa pelas mãos de Ethan. Cada peça tem a origem no ponto por onde se move
function objetos(S) {
  // Mesinha aberta: origem na dobradiça, tampo para trás (−z)
  S.push(MESA.x, MESA.y, MESA.z);
  S.dyn('mesa', () => {
    const g = S.g, d = MESA.prof, cinza = srgb(0xa3a8a9);
    // Tampo moldado com o meio rebaixado: o fundo do rebaixo fica na altura da origem, onde o notebook se apoia
    g.set(cinza, L.SATIN, 0.85).push(0, -0.0030, -d / 2, -Math.PI / 2, 0, 0);
    tampo(g, 0.410, d);
    g.pop();
    // Porta-copo e a canaleta da caneta
    g.set(cinza.map((v) => v * 0.8), L.SATIN, 0.8).push(-0.150, 0.0002, -0.300).lathe([[0, 0.0001, 0.7], [0.0335, 0.0001, 0.7], [0.0350, 0.0016], [0.0385, 0.0020], [0.0405, 0.0004]], 32).pop();
    g.push(0.02, 0.0004, -0.026).box(0.20, 0.0014, 0.012, { bevel: 0.0006 }).pop();
    // Braços que correm por baixo e o batente de borracha na ponta
    g.set(VINYL, L.PLASTIC, 0.8);
    for (const s of [-1, 1]) g.push(s * 0.213, -0.022, -0.15).box(0.012, 0.028, 0.33, { bevel: 0.005 }).pop().push(s * 0.12, -0.0135, -d + 0.03).box(0.030, 0.004, 0.012, { bevel: 0.0015 }).pop();
    g.set(C.metal, L.BRUSHED, 0.8, 0.85);
    for (const s of [-1, 1]) g.push(s * 0.2195, -0.022, -0.004, 0, 0, -s * Math.PI / 2).cyl(0.009, 0.008, 0.003, 14, { cap1: true }).pop();
  });
  S.pop();
  // Notebook: base com teclado e a tampa com a tela. Origem na dobradiça
  S.dyn('nbBase', () => {
    const g = S.g;
    g.set(ALU, L.PAINT, 0.55, 0.55).push(0, 0.008, -0.112).box(0.318, 0.015, 0.224, { bevel: 0.006, us: 1 }).pop();
    g.set(srgb(0x1f2225), L.PLASTIC, 0.8).push(0, 0.0158, -0.074).box(0.276, 0.0012, 0.108, { bevel: 0 }).pop();
    g.set(srgb(0x787e83), L.PAINT, 0.4, 0.5).push(0, 0.0159, -0.176).box(0.104, 0.0010, 0.066, { bevel: 0 }).pop();
    for (let r = 0; r < 6; r++) for (let i = 0; i < 14; i++) {
      if (r === 5 && i > 3 && i < 9) continue;
      const x = 0.1275 - i * 0.0196 + (r % 2 ? -0.004 : 0.002);
      g.set(TECLA, L.PLASTIC, 0.55).push(x, 0.0185, -0.027 - r * 0.0186).box(0.0165, 0.0036, 0.0152, { bevel: 0 }).pop();
    }
    g.push(0.001, 0.0185, -0.120).box(0.094, 0.0036, 0.0152, { bevel: 0 }).pop();
    g.set(ALU, L.PAINT, 0.5, 0.6).push(0, 0.012, 0.001, 0, 0, Math.PI / 2).push(0, -0.115, 0).cyl(0.006, 0.006, 0.23, 8).pop().pop();
    for (const [i, c] of [[0, 0x7dffa0], [1, 0xffffff]]) S.em.set(srgb(c), 0, 1, 0, 0.6).push(-0.142 + i * 0.010, 0.0162, -0.214).box(0.004, 0.0008, 0.002, { bevel: 0 }).pop();
  });
  S.dyn('nbTampa', () => {
    const g = S.g;
    g.set(ALU, L.PAINT, 0.55, 0.55).push(0, 0.108, 0.0050).box(0.318, 0.216, 0.0055, { bevel: 0.0025, us: 1 }).pop();
    g.set(srgb(0x101214), L.PLASTIC, 0.35).push(0, 0.108, 0.0015).box(0.312, 0.210, 0.0020, { bevel: 0 }).pop();
    // Adesivo gasto na tampa
    g.set(C.teal, L.PAPER, 0.9).push(0.06, 0.13, 0.0082).box(0.052, 0.052, 0.0006, { bevel: 0 }).pop();
  });
  S.dyn('copo', () => {
    S.g.set(C.cream, L.PAPER, 0.9).lathe([[0.026, 0], [0.036, 0.085], [0.0375, 0.087], [0.034, 0.084], [0.025, 0.004]], 18, { us: 2 });
    S.g.set(srgb(0x24140b), L.PLASTIC, 0.12).push(0, 0.066, 0).cyl(0.0325, 0.0325, 0.002, 16, { cap1: true }).pop();
    S.g.set(C.teal, L.PAPER, 0.9).lathe([[0.0312, 0.036], [0.0338, 0.060]], 18, { us: 2 });
  });
  S.dyn('minhaMascara', () => {
    const g = S.g;
    // Origem no bocal: copo amarelo aberto para −z (para o rosto), elástico e bolsa
    g.push(0, 0, 0.012, Math.PI / 2, 0, 0);
    copo(g, 0, 0, 0, 28);
    g.pop();
    bolsa(g, 0.004, -0.045, 0.062);
    g.set(C.cream, L.PLASTIC, 0.5).tube([[0, 0, 0.092], [0, -0.018, 0.098], [0, -0.040, 0.078]], 0.0045, 6);
    for (const q of [1, -1]) elastico(g, Array.from({ length: 9 }, (_, i) => {
      const u = i / 8;
      return [q * (0.045 + 0.043 * Math.sin(u * 1.57)), 0.012 * u, 0.012 - 0.087 * u * u - 0.006 * Math.sin(u * 3.14)];
    }));
  });
  // Mangueira: 1 m para cima, dobrada em cena entre a máscara e o teto
  S.dyn('mangueira', () => S.g.set(srgb(0xd9ddd4), L.PLASTIC, 0.35).tube(Array.from({ length: 17 }, (_, i) => [0, i / 16, 0]), 0.0034, 6));
  // Cinto: tiras de 1 m em +z, esticadas em cena do quadril à fivela, e a ponta solta que se puxa
  for (const id of ['cintoE', 'cintoD', 'cintoP']) S.dyn(id, () => S.g.set(srgb(0x24282d), L.CLOTH, 1).push(0, 0, 0.5).box(0.048, 0.004, 1, { bevel: 0, us: 8 }).pop());
  S.dyn('fivela', () => {
    S.g.set(C.metal, L.STEEL, 0.35, 0.9).box(0.062, 0.014, 0.060, { bevel: 0.004 }).push(0, 0.010, -0.006, 0.12, 0, 0).box(0.052, 0.006, 0.050, { bevel: 0.003 }).pop();
    const [a, b, c, d] = dRect('estrela');
    S.dc.set([0.75, 0.76, 0.78], 0).sheet(1, 1, (u, v) => [(u - 0.5) * 0.026, 0.0142, -0.006 + (v - 0.5) * 0.026], { rect: [a, b, c, d], normal: () => [0, 1, 0], vira: true });
  });
  S.dyn('lingueta', () => S.g.set(C.metal, L.STEEL, 0.35, 0.9).push(0, 0, 0.012).box(0.040, 0.004, 0.044, { bevel: 0.001 }).pop().push(0, 0, -0.012).box(0.056, 0.008, 0.014, { bevel: 0.003 }).pop());
}

// ---- Telas do cockpit, do notebook e o cartão de segurança ----
const TELA = { pfd: [0, 0, 170, 184], mapa: [170, 0, 170, 184], motor: [340, 0, 170, 184] };
const F = "'B612', sans-serif";
const pinta = (w, h, f) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const x = cv.getContext('2d'), t = new CanvasTexture(cv);
  f(x);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return Object.assign(t, { x });
};
// Painel dos pilotos: avião inclinado, motor esquerdo apagado e a terra onde a carta não mostra nada
export const painel = () => pinta(512, 192, (x) => {
  const G = '#7dffa0', M = '#ff7ad8', A = '#ffb13a', Y = '#ffe14a', R = '#ff4030';
  x.fillStyle = '#000';
  x.fillRect(0, 0, 512, 192);
  const box = (k, f) => {
    const [a, b, w, h] = TELA[k];
    x.save();
    x.beginPath();
    x.rect(a, b, w, h);
    x.clip();
    x.translate(a, b);
    x.lineWidth = 2;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    f(w, h);
    x.restore();
  }, line = (...p) => {
    x.beginPath();
    p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    x.stroke();
  };
  box('pfd', () => {
    x.save();
    x.beginPath();
    x.rect(38, 26, 94, 116);
    x.clip();
    x.translate(85, 84);
    x.rotate(0.42);
    x.translate(0, -26);
    x.fillStyle = '#2f7fd6';
    x.fillRect(-130, -160, 260, 160);
    x.fillStyle = '#8a5a26';
    x.fillRect(-130, 0, 260, 200);
    x.strokeStyle = '#fff';
    line([-70, 0], [70, 0]);
    for (let i = -3; i <= 4; i++) if (i) line([-(i % 2 ? 9 : 18), i * 14], [i % 2 ? 9 : 18, i * 14]);
    x.restore();
    x.strokeStyle = Y;
    x.lineWidth = 4;
    line([48, 84], [68, 84], [68, 91]);
    line([122, 84], [102, 84], [102, 91]);
    x.fillStyle = '#26323a';
    x.fillRect(4, 26, 28, 116);
    x.fillRect(138, 26, 28, 116);
    x.fillStyle = '#eef6f2';
    x.font = `12px ${F}`;
    for (let i = 0; i < 5; i++) {
      x.fillText(String(340 - i * 20), 18, 38 + i * 23);
      x.fillText(String(30 - i * 4), 152, 38 + i * 23);
    }
    x.fillStyle = R;
    x.font = `bold 13px ${F}`;
    x.fillText('PUXE', 85, 14);
    x.fillText('PUXE', 85, 156);
  });
  box('mapa', (w, h) => {
    x.translate(w / 2, h - 34);
    x.strokeStyle = '#cfd8d4';
    x.beginPath();
    x.arc(0, 0, 118, -Math.PI * 0.86, -Math.PI * 0.14);
    x.stroke();
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI * (0.86 - (i / 12) * 0.72), r = i % 3 ? 112 : 106;
      line([Math.cos(a) * 118, Math.sin(a) * 118], [Math.cos(a) * r, Math.sin(a) * r]);
    }
    x.strokeStyle = M;
    x.lineWidth = 3;
    line([0, -6], [4, -60], [18, -118]);
    for (let i = 0; i < 320; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()), px = Math.cos(a) * 40 * r + Math.sin(a * 3) * 4, py = -62 + Math.sin(a) * 24 * r;
      x.fillStyle = r > 0.72 ? '#f0c040' : '#e0503a';
      x.fillRect(px, py, 2.6, 2.6);
    }
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -12);
    x.lineTo(7, 6);
    x.lineTo(-7, 6);
    x.fill();
    x.fillStyle = A;
    x.font = `bold 12px ${F}`;
    x.fillText('TERRA', 0, -96);
    x.fillStyle = G;
    x.font = `12px ${F}`;
    x.fillText('03:10', 50, 14);
  });
  box('motor', () => {
    for (const [cx, v, ruim] of [[48, 0.06, 1], [122, 0.86, 0]]) for (const [cy, lab] of [[46, 'N1'], [108, 'EGT']]) {
      const q = ruim && lab === 'EGT' ? 1 : v;
      x.strokeStyle = '#8fa39c';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(cx, cy, 24, Math.PI * 0.75, Math.PI * 2.0);
      x.stroke();
      x.strokeStyle = ruim ? R : G;
      const a = Math.PI * (0.75 + 1.25 * q);
      line([cx, cy], [cx + Math.cos(a) * 23, cy + Math.sin(a) * 23]);
      x.fillStyle = '#eef6f2';
      x.font = `11px ${F}`;
      x.fillText(lab, cx, cy + 20);
    }
    x.fillStyle = R;
    x.fillRect(12, 140, 146, 34);
    x.fillStyle = '#fff';
    x.font = `bold 15px ${F}`;
    x.fillText('FOGO MOTOR 1', 85, 158);
  });
});
export const telaRect = (k) => {
  const [a, b, w, h] = TELA[k];
  return [(a + 1) / 512, 1 - (b + 1) / 192, (a + w - 1) / 512, 1 - (b + h - 1) / 192];
};
// Notebook: a mensagem vai aparecendo enquanto Ethan digita
export const CARTA = 'Mãe,\n\nDeu certo! Consegui o trabalho e já estou voando.\nAqui dentro está um silêncio, todo mundo dorme.\nQuando pousar eu ligo. Guarda um pedaço do bolo.\n\nUm beijo,\nEthan';
export function notebook() {
  const t = pinta(640, 416, () => {});
  t.n = -1;
  t.escreve = (n) => {
    n = Math.min(CARTA.length, Math.max(0, n | 0));
    if (n === t.n) return false;
    t.n = n;
    const x = t.x;
    x.fillStyle = '#e9edf0';
    x.fillRect(0, 0, 640, 416);
    x.fillStyle = '#2b3a44';
    x.fillRect(0, 0, 640, 34);
    x.fillStyle = '#e9edf0';
    x.textBaseline = 'middle';
    x.textAlign = 'left';
    x.font = `bold 17px ${F}`;
    x.fillText('Nova mensagem', 16, 18);
    x.textAlign = 'right';
    x.fillText('03:09', 624, 18);
    x.textAlign = 'left';
    x.font = `17px ${F}`;
    for (const [i, [a, b]] of [['Para', 'Mãe'], ['Assunto', 'Estou a caminho']].entries()) {
      x.fillStyle = '#7b8890';
      x.fillText(a, 20, 58 + i * 32);
      x.fillStyle = '#1d262c';
      x.fillText(b, 112, 58 + i * 32);
      x.fillStyle = '#c3ccd1';
      x.fillRect(16, 74 + i * 32, 608, 1.5);
    }
    x.fillStyle = '#1d262c';
    x.font = `20px ${F}`;
    let y = 132, last = '';
    for (const l of CARTA.slice(0, n).split('\n')) {
      x.fillText((last = l), 20, y);
      y += 29;
    }
    x.fillStyle = '#0f7a80';
    x.fillRect(22 + x.measureText(last).width, y - 40, 2.5, 22);
    x.fillStyle = '#0f7a80';
    x.fillRect(20, 374, 104, 30);
    x.fillStyle = '#fff';
    x.font = `bold 16px ${F}`;
    x.fillText('Enviar', 44, 390);
    x.fillStyle = '#a7552f';
    x.font = `15px ${F}`;
    x.fillText('Sem conexão. Será enviada quando pousar.', 142, 390);
    t.needsUpdate = true;
    return true;
  };
  t.escreve(0);
  return t;
}
// Cartão de segurança: três passos, os mesmos que o jogador vai cumprir
export const cartaoTex = () => pinta(768, 512, (x) => {
  x.fillStyle = '#f2eee2';
  x.fillRect(0, 0, 768, 512);
  x.fillStyle = '#b23a2c';
  x.fillRect(0, 0, 768, 74);
  x.fillStyle = '#f2eee2';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `bold 40px ${F}`;
  x.fillText('EM CASO DE QUEDA', 384, 39);
  const pele = '#c98f62', roupa = '#2f5a73', cad = '#9aa4a9', calca = '#26384a', am = '#e9b62e', tr = '#1d262c';
  const disco = (a, b, r, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(a, b, r, 0, 7);
    x.fill();
  }, linha = (c, w, ...p) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    x.stroke();
  }, gente = (cx, cy, curva, braco) => {
    // Poltrona, pernas, tronco inclinado, cabeça e braço
    linha(cad, 26, [cx - 52, cy - 104], [cx - 44, cy + 26]);
    linha(cad, 26, [cx - 44, cy + 34], [cx + 34, cy + 34]);
    linha(calca, 30, [cx - 22, cy + 6], [cx + 46, cy + 4], [cx + 50, cy + 92]);
    linha(tr, 16, [cx + 46, cy + 100], [cx + 70, cy + 100]);
    const a = curva, tx = cx - 20 + Math.sin(a) * 92, ty = cy - Math.cos(a) * 92;
    linha(roupa, 40, [cx - 20, cy], [tx - Math.sin(a) * 14, ty + Math.cos(a) * 14]);
    const hx = tx + Math.sin(a) * 26, hy = ty - Math.cos(a) * 26;
    disco(hx, hy, 24, pele);
    x.fillStyle = tr;
    x.beginPath();
    x.arc(hx - 2, hy - 4, 25, Math.PI * 0.95 + a, Math.PI * 1.95 + a);
    x.fill();
    braco?.(tx, ty, hx, hy);
  };
  const L3 = [
    [1, 'Máscara', (cx, cy) => {
      gente(cx, cy, 0.02, (tx, ty, hx, hy) => {
        linha('#7b8890', 4, [hx + 22, hy + 10], [hx + 56, hy - 40], [hx + 50, cy - 170]);
        linha(roupa, 17, [tx + 4, ty + 22], [tx + 42, ty + 44], [hx + 34, hy + 22]);
        disco(hx + 26, hy + 9, 14, am);
        disco(hx + 34, hy + 22, 9, pele);
      });
      x.fillStyle = '#c3ccd1';
      x.fillRect(cx - 20, cy - 184, 110, 18);
    }],
    [2, 'Cinto', (cx, cy) => gente(cx, cy, 0.02, (tx, ty) => {
      linha(am, 13, [cx - 42, cy - 8], [cx + 6, cy + 2]);
      x.fillStyle = tr;
      x.fillRect(cx - 4, cy - 10, 22, 20);
      linha(roupa, 17, [tx + 4, ty + 22], [tx + 30, ty + 66], [cx + 14, cy - 6]);
      disco(cx + 16, cy - 8, 9, pele);
    })],
    [3, 'Cabeça baixa', (cx, cy) => gente(cx, cy, 1.02, (tx, ty, hx, hy) => {
      linha(roupa, 17, [tx - 12, ty + 6], [tx + 4, ty - 34], [hx + 4, hy - 20]);
      disco(hx + 2, hy - 21, 10, pele);
    })],
  ];
  L3.forEach(([n, nome, f], i) => {
    const X = 14 + i * 250;
    x.fillStyle = '#ffffff';
    x.fillRect(X, 90, 240, 408);
    x.strokeStyle = '#b9b2a0';
    x.lineWidth = 3;
    x.strokeRect(X, 90, 240, 408);
    x.save();
    x.beginPath();
    x.rect(X, 90, 240, 330);
    x.clip();
    f(X + 112, 300);
    x.restore();
    disco(X + 34, 124, 22, '#b23a2c');
    x.fillStyle = '#fff';
    x.font = `bold 28px ${F}`;
    x.fillText(String(n), X + 34, 126);
    x.fillStyle = tr;
    x.font = `bold 28px ${F}`;
    x.fillText(nome, X + 120, 462);
  });
});
