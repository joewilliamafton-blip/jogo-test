// Destroços do voo 417 em tamanho real: um avião de 37,6 m partido em três. A frente parou fechada na linha das árvores, o meio
// ficou com a asa direita inteira e a cauda tombou perto da água. Quem acorda está na frente, preso atrás da ferragem.
import { C, L, srgb } from './kit.js';
import { gnoise2 } from '../../utils/noise.js';
import {
  ST, FL, PRIMER, PANEL, PANEL2, BLANKET, CARPET, SEAT, SEAT2, rowS, winS, cabine, bico, antepara, copa, sanitario, trio, bin, asa, asaEm, motor, pilone, cauda, trem, letreiro, suitcase,
} from './airliner.js';

const TAU = Math.PI * 2, DIA = [0.85, 0.80, 0.72];
// Sol que entra pelas janelas e rebate no forro claro
const LUZ = { fl: 0, on: (g) => 1 - (g.sky.night || 0) * 0.97 }, claro = (S, x, y, z) => S.lamp(x, y, z, 6, DIA, 1, LUZ);
const MALAS = [srgb(0x7c2f2a), srgb(0x2f5a73), srgb(0x3b3f3c), srgb(0xb9823a), srgb(0x5c4a6b), srgb(0x3f6b4f)];

// Assenta uma secção do casco pela altura do eixo em duas estações locais, medidas do nível do lugar
function* pousa(S, x, z, yaw, [za, ya], [zb, yb], roll, fn) {
  const t = Math.atan((yb - ya) / (zb - za));
  S.push(x, ya - za * Math.tan(t), z, 0, yaw, 0).push(0, 0, 0, -t, 0, roll);
  yield* fn(S);
  S.pop().pop();
}

export function* wreck(S) {
  const R = S.r;
  S.mat = 'metal';
  const torto = (a = 0.03, b = 0.02) => ({ rx: R.range(-a, a), rz: R.range(-b, b) });
  // ---- Frente: cockpit, copa e fileiras 1 a 8. O teto desceu na ponta rasgada e fechou a passagem ----
  yield* pousa(S, -5, -12, Math.PI + 0.10, [-4.375, 1.62], [8.8, 2.28], -0.035, function* () {
    const c = yield* cabine(S, {
      s0: ST.bico, s1: 13.25, torn0: true, seed: 3, broken: 0.22, soot: 0.6,
      rows: (r, q) => (r === 8 || (r === 3 && q < 0) ? null : { ...torto(r === 7 ? 0.05 : 0.03), ry: r === 7 ? q * 0.05 : 0, nivel: r > 3 ? 1 : 0, det: r === 5 && q > 0 ? 2 : undefined, mesa: 1.37 }), // a da frente de quem acorda é vista a um palmo
      binFino: (k, q) => q > 0 && k === 2,
      fino: (k, q) => q > 0 && k > 6 && k < 10,
      bins: (k, q) => (k === 1 && q < 0) || (k === 2 && q > 0) ? 'aberto' : true,
      cortina: (k, q) => (k === 7 && q > 0 ? 0 : [0, 0.45, 0, 1, 0, 0.3, 0.8][(k * 3 + (q > 0 ? 1 : 4)) % 7]),
    }), zs = c.zs;
    yield;
    letreiro(S, 'rotasul', 61, 35, zs(12.5), zs(7.1), c.z0 + 13.25);
    letreiro(S, 'rotasul', 119, 145, zs(7.1), zs(12.5), c.z0 + 13.25);
    S.camada('miolo');
    antepara(S, zs(ST.divisa), 0.47);
    S.push(-0.99, FL, zs(4.98), 0, Math.PI, 0);
    copa(S, 1.02, 1.84, 0.84, { falta: [1] });
    S.pop();
    S.push(0.99, FL, zs(4.98), 0, Math.PI, 0);
    sanitario(S, 1.0, 1.84, 0.84);
    S.pop();
    S.camada();
    entulho(S, c.z0);
    yield;
    S.push(0, 0, c.z1);
    yield* bico(S);
    letreiro(S, 'voo', 24, 8, 2.05, 0.85, ST.bico);
    S.box('escotilha', 0, FL + 0.006, 0.70, 0, [['bateria', 1]], { id: 'bateria', lock: 'martelo', text: 'Forçar a escotilha' });
    S.box('maleta', 0.80, FL, 1.02, 2.9, [['bandagem', 2], ['remedio', 1]], { id: 'kit1' });
    S.camada('miolo');
    S.em.set(srgb(0xff6a50), 0, 1, 0, 7).push(0, 1.50, 0.07).box(0.16, 0.05, 0.05, { bevel: 0.01 }).pop();
    suporteMachado(S);
    S.camada();
    S.lamp(0, 1.32, 0.45, 7, [2.4, 0.42, 0.26], 1, { on: (g) => (g.pois.opened.has('queda:bateria') ? 0 : Math.sin(g.t * 5.2) > 0.55 ? 1 : 0.06), fl: 0 });
    S.note('carta', 0.02, FL + 0.625, 1.80, 0.3, 'carta');
    S.pop();
    // Poltrona 6A: a mochila de quem acorda, a lista presa na mesinha da frente e a mala trancada mais adiante
    S.box('mochila', 1.50, FL + 0.01, zs(rowS(6)) + 0.44, 0.3, [['barra', 1], ['agua', 1]], { id: 'm0', text: 'Abrir sua mochila' });
    S.note('assento', 1.535, FL + 0.862, zs(rowS(5)) - 0.402, Math.PI, 'bilhete', { rx: 1.771 });
    // O que voou da mochila ficou nas duas poltronas ao lado
    S.note('cracha', 1.06, FL + 0.484, zs(rowS(6)) + 0.05, 2.5, 'cracha', { text: 'Ver o crachá' });
    S.note('avo', 0.55, FL + 0.484, zs(rowS(6)) + 0.03, 3.5, 'foto', { text: 'Ver a foto' });
    S.box('mala', -0.98, FL + 0.01, zs(rowS(3)) + 0.02, -1.35, [['faca', 1], ['tecido', 1]], { id: 'm9', col: 2, lock: 'cadeado' });
    S.box('mala', 0.05, FL + 0.01, zs(rowS(5)) - 0.05, 0.5, [['tecido', 2], ['bandagem', 1]], { id: 'm1', col: 0 });
    claro(S, 0, 0.95, zs(8.4)).lamp(0, 0.95, zs(11.6), 5, DIA, 1, LUZ);
    S.spot('acordar', 0, FL, zs(rowS(6)), 0).spot('poltrona', 1.565, FL, zs(rowS(6)), 0).spot('saida', 0, FL, c.z0 - 2.6, Math.PI);
    rampa(S, 0, c.z0, -1);
  });
  S.secao();
  yield;
  // Recado e a mala de mantimentos do lado de fora da ferragem
  S.spot('fora', -1.2, S.h(-1.2, -7.2), -7.2, 0);
  S.lie(-2.0, -5.6, 2.5, () => S.box('mala', 0, 0.01, 0, 0, [['agua', 2], ['remedio', 1]], { id: 'm10', col: 1 }));
  S.lie(-2.75, -5.2, 0.7, () => S.g.set(C.woodG, L.PLANK, 1).push(0, 0.10, 0).box(0.42, 0.20, 0.30, { bevel: 0.01 }).pop() && S.note('marina', 0, 0.205, 0, 0.4, 'bilhete'));
  yield;
  // ---- Meio: fileiras 9 a 22, asa direita inteira e um rombo na parede por onde se sai em cima dela ----
  yield* pousa(S, 3, 5, Math.PI - 0.16, [-5.465, 1.30], [5.465, 1.54], 0.045, function* () {
    const vazio = [[10, 1], [12, -1], [13, -1], [11, -1], [16, 1], [18, -1], [20, 1], [21, 1], [22, -1]];
    const c = yield* cabine(S, {
      s0: 13.25, s1: 24.18, torn0: true, torn1: true, seed: 8, broken: 0.45,
      rombos: [{ q: -1, s0: winS(15.5), s1: winS(18.5) }],
      rows: (r, q) => (vazio.some(([a, b]) => a === r && b === q) ? null : torto(0.06, 0.03)),
      bins: (k, q) => ((k * 5 + (q > 0 ? 2 : 0)) % 7 === 3 ? false : (k * 3 + (q > 0 ? 1 : 0)) % 4 === 1 ? 'aberto' : true),
      tetos: (k) => k !== 5,
      cortina: (k, q) => [0, 0, 0.5, 0, 1, 0, 0.3, 0][(k * 5 + (q > 0 ? 3 : 0)) % 8],
    }), zs = c.zs, cs = 18.715;
    yield;
    letreiro(S, 'saida', 48, 38, zs(15.35), zs(14.6), cs);
    trio(S, 1.02, zs(rowS(10)) + 0.05, { ry: 1.15, rx: -0.5, dy: 0.10 });
    trio(S, -0.95, zs(rowS(21)) + 0.6, { ry: -0.7, rz: 0.12 });
    asa(S, -1, 1.72, 17.05, cs, { winglet: true, soot: 0.25 });
    pilone(S, -1, cs);
    yield;
    asa(S, 1, 1.72, 3.5, cs, { soot: 0.7, aviso: false });
    S.box('mala', -1.05, FL + 0.01, zs(rowS(18)), -0.3, [['barra', 2], ['agua', 1]], { id: 'm2', col: 1 });
    S.box('mochila', 0.1, FL + 0.01, zs(rowS(22)) - 0.1, 0.9, [['corda', 1], ['linha', 2], ['tecido', 1]], { id: 'm3' });
    S.box('mala', 1.1, FL + 0.01, zs(rowS(16)) - 0.05, 0.25, [['cachecol', 1], ['tecido', 2]], { id: 'm6', col: 3, lock: 'cadeado' });
    S.box('mala', -1.15, FL + 0.01, zs(rowS(11)) - 0.1, -1.2, [['linha', 3], ['barra', 1], ['corda', 1]], { id: 'm7', col: 2, lock: 'cadeado' });
    claro(S, 0, 0.95, zs(15.6));
    claro(S, 0, 0.95, zs(21.6));
    rampa(S, 0, c.z0, -1);
    rampa(S, 0, c.z1, 1);
    S.smoke(0.9, 1.9, c.z1 - 0.4, { k: 1.0, r: 0.5 });
  });
  S.secao();
  yield;
  // ---- Cauda: fileiras 23 a 28, copa, porta traseira aberta e a deriva em pé, com a água por perto ----
  yield* pousa(S, -12, 26, Math.PI + 0.42, [3.335, 1.30], [-10.05, 0.12], 0.085, function* () {
    const c = yield* cabine(S, {
      s0: 24.18, s1: ST.fim, torn1: true, seed: 5, broken: 0.35, portas: { 2: ['', 'fora'] },
      rows: (r, q) => ((r === 27 && q < 0) || (r === 25 && q > 0) || (r === 28 && q < 0) ? null : torto(0.05, 0.03)),
      bins: (k, q) => (k === 9 && q > 0 ? 'aberto' : k === 10 && q < 0 ? 'aberto' : true),
      cortina: (k, q) => ((k + (q > 0 ? 1 : 0)) % 3 === 0 ? 0.6 : 0),
    }), zs = c.zs;
    yield;
    S.camada('miolo');
    S.push(0, FL, c.z0 + 0.36);
    copa(S, 2.5, 1.74, 0.62, { falta: [2, 5] });
    S.pop();
    S.camada();
    S.push(0, 0.3, c.z0).cb(1.9, 1.7, 0.08).pop();
    S.push(0, 0, c.z0);
    cauda(S, { estab: [1, 0.6] });
    S.pop();
    yield;
    S.box('carrinho', 0.55, FL, zs(28.55), 1.25, [['agua', 2], ['racao', 2]], { id: 'carrinho' });
    S.box('maleta', 1.30, FL, zs(29.55), -1.5, [['bandagem', 2], ['sinalizador', 2]], { id: 'kit2' });
    S.note('caixa', -0.95, FL + 0.02, zs(28.9), 0.7, 'gravador');
    S.box('mala', 1.05, FL + 0.01, zs(rowS(25)), 2.7, [['tecido', 1], ['cantil', 1]], { id: 'm4', col: 2 });
    S.box('mala', -1.05, FL + 0.01, zs(rowS(27)), 1.3, [['sinalizador', 1], ['bandagem', 1], ['racao', 1]], { id: 'm8', col: 0, lock: 'cadeado' });
    claro(S, 0, 0.95, zs(27));
    rampa(S, 0, c.z1, 1);
    escorregador(S, -1, zs(ST.porta2));
  });
  S.secao();
  yield;
  // ---- Asa esquerda, arrancada rente ao casco, e o motor que explodiu ----
  const w = asaEm(3.5), ca = w.le + w.corda * 0.3;
  S.push(-5.6, S.h(-14, 8) + 0.10, 5.2, 0, Math.PI + 0.06, 0).push(0, 0, 0, 0.03, 0, -0.0892).push(0, 1.10, 0);
  asa(S, 1, 3.5, 17.05, ca, { winglet: true, soot: 0.75, aviso: false });
  S.pop().pop().pop();
  yield;
  S.on(-18.5, -4.5, 0.75, () => {
    S.push(0, 0.72, 0, 0.09, 0, 0.5);
    motor(S, { casca: false, perdidas: 0.55 });
    // O que a turbina engoliu continua cravado entre as pás. De dia passa por vidro; à noite, pulsa
    S.dyn('caco', () => {
      S.cr.set(C.violet, L.CRYSTAL, 0.1, 0, 3.2).push(0.40, 0.30, 0.52, 0.95, 0.5, -0.35).crystal(0.105, 0.74, 6, { tip: 0.42, phase: 0.3, lean: 0.12 }).pop();
      S.cr.push(0.30, 0.44, 0.60, 1.5, -0.3, 0.5).crystal(0.05, 0.34, 5, { tip: 0.5, phase: 1.1, lean: 0.2 }).pop();
    }, { own: true });
    S.lamp(0.42, 0.42, 1.05, 6, [1.5, 0.46, 3.0], 1, { fl: 0, on: (g) => (g.sky.night || 0) * (g.story?.caco ?? 0) });
    S.pop();
    S.smoke(0, 1.1, -0.6, { k: 1.5, r: 0.45 });
    S.smoke(0.4, 0.9, -1.8, { k: 0.8, r: 0.3 });
  });
  capo(S, -15.2, -2.4, 1.9, 0.0);
  capo(S, -21.5, -1.2, -0.6, 1);
  S.part();
  yield;
  // Motor direito: solto, quase inteiro, no fim do sulco que ele mesmo abriu
  S.on(13.2, -6.6, -0.72, () => {
    S.push(0, 0.98, 0, 0.10, 0, 0.3);
    motor(S, { perdidas: 0.22 });
    S.pop();
  });
  S.on(8.6, 18.5, 0.8, () => {
    S.push(0, -0.12, 0, 0.32, 0, 0.24);
    trem(S);
    S.pop();
  });
  S.on(-3.4, 15.5, 2.2, () => {
    S.push(0, 0.42, 0, 0, 0, -1.42);
    trem(S);
    S.pop();
  });
  S.on(1.4, -8.6, 1.1, () => {
    S.push(0, 0.20, 0, 1.38, 0, 0.1);
    trem(S, false);
    S.pop();
  });
  S.part();
  yield;
  // ---- Poltronas soltas, bagagem e chapas pelo caminho ----
  for (const [x, z, ry, rx] of [[9.5, 12.5, 0.7, 0], [-6.2, 17, 2.4, 0.2], [14.5, 15, -1, -1.35], [-11, -8.5, 3.6, 0]]) S.lie(x, z, ry, () => {
    S.push(0, -FL - 0.04, 0, rx, 0, 0);
    trio(S, 0, 0);
    S.pop();
  });
  for (let i = 0; i < 20; i++) {
    const t = i / 20, x = -10 + R.range(-9, 22) * (0.5 + t * 0.6), z = -7 + t * 37 + R.range(-3, 3);
    yield;
    if (dentro(x, z)) continue;
    S.lie(x, z, R.range(0, 6), () => {
      S.push(0, 0, 0, R.range(-0.15, 0.15), 0, R.range(-0.2, 0.2));
      const big = R.next() < 0.55, W = big ? 0.68 : 0.5, H = big ? 0.27 : 0.21, D = big ? 0.46 : 0.36;
      suitcase(S.g, W, H, D, R.pick(MALAS));
      S.push(0, H / 2, 0).cb(W / 2, H / 2, D / 2, { mat: 'cloth', thin: true }).pop();
      S.pop();
    });
  }
  for (let i = 0; i < 34; i++) {
    const a = R.range(0, TAU), d = 5 + Math.sqrt(R.next()) * 25, x = Math.cos(a) * d * 0.9 - 2, z = Math.sin(a) * d + 6;
    if (dentro(x, z)) continue;
    S.lie(x, z, R.range(0, 6), () => {
      const W = R.range(0.3, 1.7), D = R.range(0.3, 1.2), cu = R.range(-0.4, 0.5), k = R.pick([C.white, C.white, C.teal, C.orange, C.metal]);
      // Meio enterrada: a areia cobre o canto mais baixo
      const rx = R.range(-0.3, 0.3) * 0.5, rz = R.range(-0.35, 0.35) * 0.5;
      S.g.set(k, L.HULL, 0.7, 0.2).push(0, Math.min(-0.045, Math.sin(Math.abs(rx)) * D * 0.5 + Math.sin(Math.abs(rz)) * W * 0.5 - 0.115), 0, rx, 0, rz).sheet(4, 3, (u, v) => {
        const X = (u - 0.5) * W + gnoise2(v * 4 + i, u, 3) * 0.12, Z = (v - 0.5) * D + gnoise2(u * 4, v + i, 4) * 0.12;
        return [X, 0.06 + cu * (u - 0.5) ** 2 * W * 1.4 + Math.sin(v * 3 + i) * 0.03, Z];
      }, { two: true, rect: [0, 0, W * 0.9, D * 0.9], tint: () => 0.85 }).pop();
    });
  }
  for (let i = 0; i < 16; i++) {
    const x = R.range(-16, 17), z = R.range(-10, 31);
    if (dentro(x, z)) continue;
    S.lie(x, z, R.range(0, 6), () => {
      if (i % 3) return S.papers(0, 0.01, 0, 2, 0.5);
      S.g.set(R.pick([C.navy, C.red, C.cream, C.olive]), L.CLOTH, 1).sheet(5, 5, (u, v) => [(u - 0.5) * 0.6, 0.02 + 0.05 * Math.max(0, gnoise2(u * 4 + i, v * 4, 8)), (v - 0.5) * 0.5], { two: true, rect: [0, 0, 2, 2] });
    });
  }
  // Areia queimada, óleo e ferragens onde a fuselagem se partiu
  const BURN = srgb(0x2a2420), OIL = srgb(0x17140f);
  S.ground(1.6, 13.4, 5.2, 3.6, 0.3, BURN, { k: 0.86, n: 16 }).ground(4.2, -2.6, 4.4, 2.8, 0.1, BURN, { k: 0.8, n: 14 }).ground(13.2, -6.6, 3.2, 4.4, -0.7, OIL, { k: 0.85, n: 14, rough: 0.5 }).ground(-18.5, -5, 5.2, 6.0, 0.6, BURN, { k: 0.95, n: 18 });
  S.ground(-4.6, -5.2, 3.4, 2.6, 0.2, BURN, { k: 0.6 }).ground(-14.4, 20.8, 3.8, 2.8, 0.5, BURN, { k: 0.7 });
  yield;
  pile(S, 2.0, 13.4, 3.2, 24);
  pile(S, 5.4, -3.0, 2.6, 16);
  pile(S, -7.2, -5.4, 2.2, 12);
  yield;
  pile(S, -16.6, 21.4, 2.4, 14);
  pile(S, 11.4, -4.0, 2.6, 9);
  pile(S, -16.6, -2.2, 2.6, 12);
  pile(S, -7.6, 7.4, 2.2, 10);
  yield;
  deadPalm(S, -12.5, -15, 0.5, 5.5);
  deadPalm(S, 1.8, -19.5, -0.35, 6.2);
  deadPalm(S, 6.4, -13, 1.1, 4.4);
  // Sucata aproveitável à vista
  [[8, 9.5, 'sucata', 2], [-4.4, 11.5, 'sucata', 2], [0.4, 20, 'fio', 2], [9.8, -5, 'sucata', 3], [0.4, -4.4, 'fio', 1], [16, 24, 'sucata', 2], [-19, 19.5, 'corda', 1], [-14.4, -5.4, 'barra', 1]].forEach(([x, z, id, n], i) => S.lie(x, z, i, () => S.box('solto', 0, 0.05, 0, 0, [[id, n]], { id: 's' + i })));
  S.box('mala', 9.5, S.h(9.5, 22.5), 22.5, 0.6, [['agua', 1], ['barra', 1]], { id: 'm5', col: 3 });
  // Clareiras fora do raio do lugar: pontas das asas, cauda e motor queimado
  S.zone(-10, 36, 8).zone(-25, 12, 6).zone(20, 10, 6).zone(-20, -6, 6);
}
// Ponto debaixo de alguma secção do casco ou da asa que ficou presa
const CASCOS = [[-5, -12, Math.PI + 0.10, -5.6, 9.2], [3, 5, Math.PI - 0.16, -6.8, 6.8], [-12, 26, Math.PI + 0.42, -10.6, 4.8]];
function dentro(x, z, folga = 2.5) {
  if (x > 4 && x < 21 && z > 0.5 + (x - 5) * 0.55 - 2 && z < 6.8 + (x - 5) * 0.4) return true;
  if (x < -7.5 && x > -24 && z > 4 + (-8 - x) * 0.45 && z < 13 + (-8 - x) * 0.35) return true;
  return CASCOS.some(([cx, cz, yaw, a, b]) => {
    const dx = x - cx, dz = z - cz, lz = dx * Math.sin(yaw) + dz * Math.cos(yaw), lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    return lz > a && lz < b && Math.abs(lx) < folga;
  });
}
// Painel amassado, com frente e verso
function chapa(S, x, y, z, w, h, rx, ry, rz, col, o = {}) {
  const s = S.r.next() * 40, k = o.k ?? 0.10, us = o.layer ? 0.55 : 14;
  S.g.set(col, o.layer ?? L.SATIN, 0.95, o.metal || 0).push(x, y, z, rx, ry, rz).sheet(6, 8, (u, v) => {
    const X = (u - 0.5) * w, Y = (v - 0.5) * h;
    return [X + gnoise2(v * 3 + s, 1.5, 4) * 0.05, Y + gnoise2(u * 3, s, 5) * 0.06, k * gnoise2(u * 2.6 + s, v * 3.1, 6) * 1.6 + (o.cu || 0) * (u - 0.5) ** 2];
  }, { two: true, rect: [0, 0, w * us, h * us], tint: (u, v) => 0.8 + 0.2 * gnoise2(u * 5 + s, v * 5, 9) }).pop();
}
// O teto da ponta rasgada desceu: painéis, bagageiros e a fileira 8 prensada fecham a passagem. No corredor, uma divisória
// torta é o único ponto fraco
function entulho(S, z0) {
  const g = S.g, R = S.r, z = z0 + 0.42;
  for (const s of [1, -1]) {
    S.noSolid(() => trio(S, s * 1.16, z + 0.42, { rx: -0.32, ry: s * 0.16, rz: s * 0.06, dy: 0.02 }));
    chapa(S, s * 1.20, 0.30, z + 0.02, 1.36, 1.95, 0.16, s * 0.10, s * 0.13, PANEL, { k: 0.12 });
    chapa(S, s * 1.36, 0.95, z - 0.20, 1.10, 1.50, -0.30, s * -0.25, s * 0.55, PANEL2, { k: 0.12 });
    chapa(S, s * 0.86, 1.14, z + 0.16, 0.95, 0.90, 0.75, s * 0.2, s * -0.4, PANEL, { k: 0.10 });
    chapa(S, s * 1.05, -0.10, z - 0.26, 1.20, 1.10, -0.12, s * 0.2, s * -0.2, C.white, { layer: L.HULL, metal: 0.2, k: 0.16 });
    g.set(BLANKET, L.CLOTH, 1).push(s * 0.92, 1.05, z + 0.10, 0.2, 0, s * 0.5).ball(0.32, 0.42, 0.10, 10, 7, (n) => 1 + 0.3 * gnoise2(n[0] * 3 + s, n[1] * 3, 3)).pop();
    // Bagageiro que despencou atravessado em cima das poltronas
    S.push(s * 0.88, 0.98, z + 0.10, 0.18, Math.PI / 2 - 0.18 * s, s * 0.16 - 0.1).push(-1.18, -1.18, 0);
    bin(S, 1, -0.60, 0.60, false, { leve: true });
    S.pop().pop();
    g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([[s * 1.75, 1.30, z + 0.05], [s * 0.95, 0.62, z + 0.32], [s * 0.52, -0.58, z + 0.28]], 0.036, 5, { flat: 1.7 }).tube([[s * 0.50, 1.62, z - 0.05], [s * 0.53, 0.5, z + 0.04], [s * 0.50, FL, z + 0.02]], 0.030, 5, { flat: 1.6 });
    for (let i = 0; i < 4; i++) {
      const x = s * R.range(0.45, 1.3), y = R.range(1.2, 1.6), l = R.range(0.5, 1.2);
      g.set(R.pick([C.rubber, C.orange, C.navy, C.yellow]), L.ROPE, 1).tube([[x, y, z + 0.25], [x + R.range(-0.1, 0.1), y - l * 0.5, z + 0.42], [x + R.range(-0.2, 0.2), y - l, z + 0.36]], 0.011, 4);
    }
    S.push(s * 1.18, 0.45, z).cb(0.70, 1.15, 0.24, { mat: 'metal' }).pop();
  }
  chapa(S, 0, 1.50, z + 0.10, 1.5, 0.72, 0.55, 0, 0.05, PANEL, { k: 0.08 });
  S.push(0, 1.62, z).cb(0.62, 0.34, 0.24, { mat: 'metal' }).pop();
  // Divisória emperrada: três golpes de machado e ela cai para fora
  S.push(0, FL, z + 0.02);
  S.quebra('saida', (T) => {
    const q = T.g;
    q.set(PANEL2, L.SATIN, 0.9).push(0, 0.94, 0).sheet(8, 12, (u, v) => {
      const X = (u - 0.5) * 0.98, Y = (v - 0.5) * 1.92;
      return [X, Y, 0.05 * Math.sin(v * 5 + 1) + 0.09 * gnoise2(u * 2.4 + 3, v * 3.2, 14) - 0.10 * (u - 0.4) ** 2];
    }, { two: true, rect: [0, 0, 14, 27], tint: (u, v) => 0.78 + 0.22 * gnoise2(u * 6, v * 6, 21) }).pop();
    q.set(C.metalD, L.STEEL, 0.7, 0.7);
    for (const x of [-0.46, 0.46]) q.tube([[x, 0.02, 0.03], [x * 0.98, 0.7, 0.09], [x * 1.01, 1.3, 0.02], [x * 0.96, 1.88, -0.04]], 0.020, 5, { flat: 1.5, cap0: true, cap1: true });
    q.tube([[-0.47, 0.62, 0.05], [0, 0.66, 0.10], [0.47, 0.58, 0.05]], 0.022, 5, { flat: 0.6 }).tube([[-0.46, 1.32, 0.02], [0, 1.28, 0.07], [0.46, 1.36, 0.0]], 0.022, 5, { flat: 0.6 });
    // Cinta que ainda segura a chapa: é onde o machado morde
    q.set(C.orange, L.CLOTH, 1).tube([[-0.52, 1.02, 0.06], [-0.2, 0.96, 0.13], [0.22, 1.0, 0.13], [0.52, 0.92, 0.05]], 0.024, 4, { flat: 0.25, up: [0, 1, 0] });
    T.sign('saida', 0, 1.56, 0.085, 0.34);
  }, [0.49, 0.95, 0.07], { hp: 3, mat: 'metal', c: [0, 0.95, 0], alvo: [0, 0.98, 0.12], texto: 'Arrombar a passagem', nome: 'Ferragem', tomba: [0, 0.03, -0.55, -Math.PI / 2 - 0.42, 0, 0.05] });
  S.pop();
}
// Suporte vermelho do machado de emergência, na lateral do cockpit, atrás da poltrona do comandante
function suporteMachado(S) {
  S.push(1.47, FL + 1.16, 0.60, 0, -Math.PI / 2 - 0.42, 0);
  const g = S.g;
  g.set(C.red, L.PAINT, 0.7).push(0, 0, -0.06).box(0.27, 0.60, 0.10, { bevel: 0.012 }).pop();
  g.set(srgb(0xd9d4c6), L.PAINT, 0.8).push(0, -0.04, -0.006).box(0.21, 0.46, 0.012, { bevel: 0.003 }).pop();
  g.set(C.metalD, L.STEEL, 0.5, 0.8);
  for (const y of [-0.16, 0.05]) for (const q of [-1, 1]) g.push(q * 0.030, y, 0.022).box(0.008, 0.030, 0.045, { bevel: 0.002 }).pop();
  S.sign('machado', 0, 0.245, 0.0, 0.24);
  S.box('solto', 0, -0.05, 0.022, 0, [['machadoE', 1]], { id: 'machado', pose: [0, Math.PI / 2, 0], text: 'Pegar o machado de emergência', pr: 0.3 });
  S.pop();
}
// Passadiço de chapa dobrada e areia empurrada: liga o chão ao piso da cabine. d: sentido para fora
function rampa(S, x, z, d) {
  const g = S.g;
  let l = 1.0;
  while (l < 4.4 && FL - S.h(x, z + d * l) > l * 0.47) l += 0.1;
  const y1 = S.h(x, z + d * l) - 0.02, a = Math.atan2(FL - y1, l), T = Math.hypot(FL - y1, l), n = 5;
  // Piso da cabine dobrado para baixo, com as longarinas por baixo
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n - 0.012, m = (t0 + t1) / 2;
    g.set(i < 3 ? CARPET : C.metalD, i < 3 ? L.PILE : L.STEEL, 1, i < 3 ? 0 : 0.6).push(x + gnoise2(i * 2.1, z, 3) * 0.10, FL + (y1 - FL) * m - 0.02, z + d * l * m, d * a, gnoise2(i, z, 8) * 0.10, gnoise2(z, i, 5) * 0.08).box(1.72 - i * 0.13, 0.045, T * (t1 - t0), { bevel: 0.008, us: i < 3 ? 2.5 : 1.2 }).pop();
  }
  g.set(PRIMER, L.PAINT, 0.8, 0.3);
  for (const q of [-1, 1]) g.tube([[x + q * 0.8, FL - 0.1, z - d * 0.3], [x + q * 0.80, FL - 0.18, z + d * l * 0.3], [x + q * 0.70, y1 + 0.10, z + d * l * 0.92], [x + q * 0.74, y1 + 0.06, z + d * (l + 0.35)]], 0.032, 5, { flat: 1.4 });
  S.push(x, (FL + y1) / 2 - 0.07, z + d * l * 0.48, d * a, 0, 0).cb(0.92, 0.05, T * 0.55, { mat: 'metal' }).pop();
  // Areia que a barriga empurrou, dos dois lados e no pé
  for (const [q, r] of [[-1.55, 1.2], [1.6, 1.35]]) S.drift(x + q, S.h(x + q, z + d * 0.7), z + d * 0.7, r, 0.34, 1.5, { lie: true, solid: false });
}
// Escorregador de emergência murcho, pendurado na porta de trás
function escorregador(S, s, z) {
  const g = S.g, x0 = s * 1.95, l = 3.4, y1 = S.h(s * (1.95 + l), z), Y = (t) => (FL - 0.05) * (1 - t) ** 1.4 + (y1 + 0.10) * (1 - (1 - t) ** 1.4);
  g.set(srgb(0xb9b48f), L.CANVAS, 1).sheet(12, 6, (u, v) => [x0 + s * l * u, Math.max(S.h(x0 + s * l * u, z) + 0.05, Y(u)) + 0.05 * gnoise2(u * 6, v * 4, 3) - 0.06 * Math.sin(v * Math.PI) * u, z + (v - 0.5) * (0.86 + 0.5 * u)], { two: true, rect: [0, 0, 3, 1] });
  for (const q of [-1, 1]) g.set(srgb(0xc7b25a), L.CANVAS, 1).tube(Array.from({ length: 11 }, (_, i) => {
    const u = i / 10, x = x0 + s * l * u;
    return [x, Math.max(S.h(x, z) + 0.10, Y(u) + 0.06), z + q * (0.43 + 0.25 * u + 0.05 * Math.sin(i * 1.7))];
  }), (t) => 0.13 * (0.75 + 0.35 * Math.sin(t * 14 + q)), 9, { flat: 0.55, cap0: true, cap1: true });
  S.push((x0 + s * (1.95 + l)) / 2, (FL + y1) / 2 - 0.06, z, 0, 0, s * Math.atan2(y1 - FL, l)).cb(l * 0.56, 0.05, 0.62, { mat: 'cloth' }).pop();
}
// Metade do capô do motor: chapa curva com a faixa laranja
function capo(S, x, z, yaw, k) {
  S.lie(x, z, yaw, () => {
    const g = S.g, f = (r) => (u, v) => {
      const a = (0.12 + u * 0.76) * Math.PI + (v - 0.5) * 0.2, y = (v - 0.5) * 2.3, q = r - 0.10 * Math.abs(v - 0.5) + 0.07 * gnoise2(u * 3 + k * 5, v * 3, 7);
      return [Math.cos(a) * q, Math.sin(a) * q * 0.55 - 0.32, y];
    };
    g.set(C.white, L.HULL, 0.75, 0.15).sheet(12, 6, f(1.17), { rect: [0, 0, 3, 2.1], tint: (u, v) => 0.55 + 0.45 * v });
    g.set(PRIMER, L.PAINT, 0.9, 0.2).sheet(12, 6, (u, v) => f(1.13)(1 - u, v), { rect: [0, 0, 3, 2.1], tint: () => 0.6 });
    g.set(C.orange, L.PAINT, 0.7).sheet(12, 1, (u, v) => f(1.176)(u, 0.60 + v * 0.10), { tint: () => 0.8 });
    S.push(0, 0.12, 0).cb(0.85, 0.16, 1.0, { mat: 'metal', thin: true }).pop();
  });
}
// Ferragens retorcidas, espuma, cabos e chapas amontoadas
function pile(S, x, z, r, n) {
  const R = S.r;
  for (let i = 0; i < n; i++) {
    const a = R.range(0, TAU), d = Math.sqrt(R.next()) * r, k = R.next();
    S.lie(x + Math.cos(a) * d, z + Math.sin(a) * d, R.range(0, 6), () => {
      const g = S.g;
      if (k < 0.34) {
        const l = R.range(0.5, 1.9), b = R.range(-0.5, 0.6), h = R.range(0.05, 0.8);
        g.set(R.pick([PRIMER, C.metalD, C.metal]), L.PAINT, 0.8, 0.35).tube([[-l / 2, 0.02, 0], [-l * 0.15, h * 0.6, b * 0.4], [l * 0.2, h, b], [l / 2, h * R.range(0.2, 1.3), b * 0.7]], R.range(0.022, 0.05), 5, { flat: R.range(0.3, 1.6), cap0: true, cap1: true });
      } else if (k < 0.62) {
        const W = R.range(0.35, 1.2), D = R.range(0.3, 0.9), cu = R.range(-0.9, 0.9), s0 = R.next() * 9;
        g.set(R.pick([C.white, C.whiteD, C.orange, C.teal, C.metal]), L.HULL, 0.7, 0.2).push(0, 0.05, 0, R.range(-0.8, 0.8), 0, R.range(-0.7, 0.7)).sheet(5, 4, (u, v) => [(u - 0.5) * W, 0.1 + cu * (u - 0.5) ** 2 * W + gnoise2(u * 3 + s0, v * 3, 6) * 0.12, (v - 0.5) * D], { two: true, rect: [0, 0, W * 0.9, D * 0.9], tint: () => 0.75 }).pop();
      } else if (k < 0.78) {
        g.set(R.pick([SEAT, SEAT2, C.orange]), L.TWEED, 1).push(0, 0.07, 0, R.range(-0.3, 0.3), 0, R.range(-0.4, 0.4)).box(0.45, 0.12, 0.44, { bevel: 0.045, us: 8 }).pop();
      } else {
        const p = [[0, 0.02, 0]];
        for (let q = 1; q < 7; q++) p.push([p[q - 1][0] + R.range(-0.28, 0.28), Math.max(0.015, 0.05 + R.range(-0.05, 0.16)), p[q - 1][2] + R.range(-0.05, 0.3)]);
        g.set(R.pick([C.rubber, C.navy, C.rust, C.yellow]), L.ROPE, 1).tube(p, R.range(0.008, 0.02), 5);
      }
    });
  }
}
// Palmeira arrancada pela passagem do avião
function deadPalm(S, x, z, yaw, l) {
  S.on(x, z, yaw, () => {
    const g = S.g, p = [];
    for (let i = 0; i <= 8; i++) p.push([Math.sin(i * 0.4) * 0.12, 0.13 + 0.03 * Math.sin(i), (i / 8 - 0.5) * l]);
    g.set(srgb(0x8f7a5c), L.PALM, 1).tube(p, (t) => 0.17 - 0.05 * t, 10, { us: 1, vs: 0.8, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
    for (let i = 0; i < 9; i++) {
      const a = S.r.range(0, TAU);
      g.set(C.wood, L.BARK, 1).tube([[0, 0.13, -l / 2], [Math.cos(a) * 0.25, 0.13 + Math.sin(a) * 0.25, -l / 2 - 0.15], [Math.cos(a) * 0.5, 0.1 + Math.sin(a) * 0.4, -l / 2 - S.r.range(0.2, 0.5)]], 0.018, 4);
    }
    S.push(0, 0.14, 0, Math.PI / 2, 0, 0).push(0, -l / 2, 0).cc(0.16, l, { mat: 'wood', thin: true }).pop().pop();
  });
}
