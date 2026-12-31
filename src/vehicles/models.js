// Índice dos modelos: que peças cada veículo tem, onde cada uma gira e a versão inteira, numa malha só, para longe e para os ícones.
import { Geo } from '../utils/geo.js';
import { JIPE, jipeCorpo, jipeCapo, jipeVolante, jipeRoda, jipeLuz, jipeVidro, ROLIMA, rolimaCorpo, rolimaEixo, trenoCorpo } from './models-land.js';
import { PATIN, patinCorpo, patinGuidao, patinRoda, patinFreio, descanso, BICI, biciCorpo, biciGuidao, biciRoda, biciPedivela, biciPedal, CARRIN, carrinCorpo, carrinRoda, carrinCarga } from './models-prim.js';
import { VELEJ, velejCorpo, velejGarfo, velejPedal, velejFreio, velejRoda, velaTala, retranca, velaBaixa, fita, escota } from './models-vela.js';
import { PLAN, naAsa, planadorCorpo, planadorPe } from './models-ar.js';
import { BALAO, FURO, balaoCorpo, balaoPano, balaoTampa, balaoFole, balaoBrasa, balaoLenha, balaoLeque, balaoEstaca, balaoRolo } from './models-balao.js';
import { ULTRA, ultraCorpo, ultraGarfo, ultraAsa, ultraHelice, ultraDisco, ultraRoda } from './models-ultra.js';
import { JANG, canoaCorpo, canoaTampa, remo, caiaqueCorpo, caiaqueTampa, remoDuplo, jangadaCorpo, jangadaLeme, velaLatina, velaEnrolada, tranca, tauacu } from './models-agua.js';

// fixo(st): o corpo. soltas: { nome: { f(st), p: [x, y, z], r: [rx, ry, rz], longe: aparece de longe, so: não entra na versão inteira, em: [[x, y, z]…] para peças repetidas } }
// st: que parte do estado do veículo muda aquela peça. s: escala na versão inteira. alto: faz sombra de longe também. roda.liga: que contatos do chão mexem em cada roda. dir: eixo de direção inclinado. tampa: boca do casco, por onde a água não aparece
export const PECAS = {
  jipe: {
    fixo: jipeCorpo,
    soltas: {
      capo: { f: jipeCapo, p: JIPE.capo, r: [0, 0, 0] },
      volante: { f: jipeVolante, p: JIPE.volante, r: [JIPE.inc - Math.PI, 0, 0] },
      roda: { f: jipeRoda, em: [[JIPE.bit, JIPE.r, JIPE.ef], [-JIPE.bit, JIPE.r, JIPE.ef], [JIPE.bit, JIPE.r, JIPE.er], [-JIPE.bit, JIPE.r, JIPE.er]] },
    },
    luz: jipeLuz,
    vidro: jipeVidro,
  },
  rolima: { fixo: rolimaCorpo, soltas: { eixo: { f: rolimaEixo, p: [0, 0, ROLIMA.ef], r: [0, 0, 0] } } },
  treno: { fixo: trenoCorpo, soltas: {} },
  patinete: {
    fixo: patinCorpo, dir: PATIN.dir,
    soltas: {
      guidao: { f: patinGuidao, p: PATIN.dir.p, r: [0, 0, 0], longe: 1 },
      freio: { f: patinFreio, p: [0, 0.140, -0.350], r: [0, 0, 0] },
      descanso: { f: () => descanso(0.155), p: [0.056, 0.098, -0.02], r: [0, 0, 0], so: 1, sombra: false },
      roda: { f: patinRoda, em: [[0, PATIN.r, PATIN.f], [0, PATIN.r, PATIN.t]], liga: [[0, 1], [2, 3]] },
    },
  },
  bicicleta: {
    fixo: biciCorpo, dir: BICI.dir,
    soltas: {
      guidao: { f: biciGuidao, p: BICI.dir.p, r: [0, 0, 0], longe: 1 },
      pedivela: { f: biciPedivela, p: BICI.mov, r: [0, 0, 0] },
      pedal: { f: biciPedal, em: [[BICI.pedal, BICI.mov[1] + BICI.biela, BICI.mov[2]], [-BICI.pedal, BICI.mov[1] - BICI.biela, BICI.mov[2]]] },
      descanso: { f: () => descanso(0.30), p: [0.062, 0.262, -0.075], r: [0, 0, 0], so: 1, sombra: false },
      roda: { f: biciRoda, em: [[0, BICI.r, BICI.f], [0, BICI.r, BICI.t]], liga: [[0, 1], [2, 3]] },
    },
  },
  velejador: {
    fixo: velejCorpo, dir: VELEJ.dir,
    soltas: {
      guidao: { f: velejGarfo, p: VELEJ.dir.p, r: [0, 0, 0] },
      pedais: { f: velejPedal, p: VELEJ.pedal, r: [0, 0, 0] },
      freio: { f: velejFreio, p: [0.315, 0.30, -0.42], r: [0, 0, 0] },
      retranca: { f: () => retranca(VELEJ.vela), p: [0, VELEJ.boca, VELEJ.mastro[2]], r: [0, 0, 0], longe: 1 },
      vela: { f: () => velaTala(VELEJ.vela), p: [0, VELEJ.boca, VELEJ.mastro[2]], r: [0, 0, 0], longe: 1 },
      velaBaixa: { f: () => velaBaixa(VELEJ.vela), p: [0, VELEJ.boca, VELEJ.mastro[2]], r: [0, 0, 0], longe: 1, so: 1 },
      fita: { f: fita, p: [0, VELEJ.topo - 0.02, VELEJ.mastro[2]], r: [0, Math.PI, 0], longe: 1, sombra: false },
      escota: { f: escota, em: [[0, 0, 0], [0, 0, 0]], so: 1, sombra: false },
      tirante: { f: escota, em: [[0, 0, 0], [0, 0, 0]], so: 1, sombra: false },
      roda: { f: velejRoda, em: [[0, VELEJ.r, VELEJ.f], [VELEJ.bit, VELEJ.r, VELEJ.t], [-VELEJ.bit, VELEJ.r, VELEJ.t]], liga: [[0, 1], [2], [3]] },
    },
  },
  carrinho: {
    fixo: carrinCorpo,
    soltas: {
      carga1: { f: () => carrinCarga(1), p: [0, 0, 0], r: [0, 0, 0], so: 1 },
      carga2: { f: () => carrinCarga(2), p: [0, 0, 0], r: [0, 0, 0], so: 1 },
      carga3: { f: () => carrinCarga(3), p: [0, 0, 0], r: [0, 0, 0], so: 1 },
      roda: { f: carrinRoda, em: [[0, CARRIN.r, CARRIN.eixo]], liga: [[0, 1]] },
    },
  },
  planador: {
    fixo: planadorCorpo,
    soltas: {
      pe: { f: planadorPe, p: naAsa(PLAN, [0, -0.04, PLAN.apoio]), r: [0, 0, 0] },
      alca: { f: escota, em: [[0, 0, 0], [0, 0, 0]], so: 1, sombra: false },
    },
  },
  ultraleve: {
    fixo: ultraCorpo, vidro: ultraDisco,
    soltas: {
      asa: { f: ultraAsa, p: [0, ULTRA.alto, 0], r: [0, 0, 0], longe: 1, alto: 1, st: (s) => ({ velho: s.velho, pano: s.pano }) },
      garfo: { f: ultraGarfo, p: ULTRA.garfo, r: [0, 0, 0], longe: 1 },
      helice: { f: ultraHelice, p: ULTRA.helice, r: [0, 0, 0], longe: 1 },
      roda: { f: ultraRoda, em: [[0, ULTRA.r, ULTRA.f], [ULTRA.bit, ULTRA.r, ULTRA.t], [-ULTRA.bit, ULTRA.r, ULTRA.t]], liga: [[0, 1], [2], [3]] },
    },
  },
  balao: {
    fixo: balaoCorpo, luz: balaoBrasa,
    soltas: {
      pano: { f: balaoPano, p: [0, 0, 0], r: [0, 0, 0], longe: 1, alto: 1 },
      tampa: { f: balaoTampa, p: [0, FURO[1], 0], r: [0, 0, 0], longe: 1, alto: 1 },
      fole: { f: balaoFole, p: BALAO.fole, r: [0, 0, 0], s: [1, 0.17, 1] },
      leque: { f: balaoLeque, p: [0.622, 0.82, 0.34], r: [Math.PI / 2, Math.PI / 2, 0] },
      rolo: { f: balaoRolo, p: [0.02, 0.62, -0.592], r: [0, Math.PI, 0] },
      estaca: { f: balaoEstaca, p: [0, 0, 0], r: [0, 0, 0], so: 1 },
      lenha: { f: balaoLenha, em: Array.from({ length: 8 }, (_, i) => [0.425 - (i % 2) * 0.095, BALAO.piso + 0.046 + (i >> 1) * 0.086, -0.06 + ((i * 5) % 3) * 0.03]) },
      corda: { f: escota, em: Array.from({ length: 8 }, () => [0, 0, 0]), so: 1, sombra: false },
    },
  },
  canoa: { fixo: canoaCorpo, tampa: canoaTampa, soltas: { remo: { f: remo, p: [0.11, 0.115, -0.44], r: [-1.672, 0, -0.03] } } },
  caiaque: { fixo: caiaqueCorpo, tampa: caiaqueTampa, soltas: { remo: { f: remoDuplo, p: [0, 0.345, 0.38], r: [0, 0.10, 0] } } },
  jangada: {
    fixo: jangadaCorpo,
    soltas: {
      leme: { f: jangadaLeme, p: JANG.leme, r: [0, 0, 0] },
      tranca: { f: () => tranca(JANG.vela), p: [0, JANG.boca, JANG.mastro[2]], r: [0, 0, 0], longe: 1 },
      vela: { f: () => velaLatina(JANG.vela), p: [0, JANG.boca, JANG.mastro[2]], r: [0, 0, 0], longe: 1 },
      velaBaixa: { f: () => velaEnrolada(JANG.vela), p: [0, JANG.boca, JANG.mastro[2]], r: [0, 0, 0], longe: 1, so: 1 },
      fita: { f: fita, p: [0, JANG.topo - 0.02, JANG.mastro[2]], r: [0, Math.PI, 0], longe: 1, sombra: false },
      ancora: { f: tauacu, p: JANG.ancora, r: [0, 0, 0] },
      escota: { f: escota, em: [[0, 0, 0], [0, 0, 0]], so: 1, sombra: false },
      cabo: { f: escota, em: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], so: 1, sombra: false },
    },
  },
};
const guardadas = new Map();
// Malha de uma peça; o mesmo estado devolve a mesma malha
export function malha(k, nome, st = {}) {
  const id = `${k}|${nome}|${JSON.stringify(st)}`;
  if (!guardadas.has(id)) {
    const P = PECAS[k], f = nome === 'fixo' ? P.fixo : nome === 'luz' ? P.luz : nome === 'vidro' ? P.vidro : nome === 'inteiro' ? inteiro : P.soltas[nome].f;
    guardadas.set(id, (nome === 'inteiro' ? inteiro(k, st) : f(st)).build());
  }
  return guardadas.get(id);
}
export function inteiro(k, st = {}) {
  const P = PECAS[k], g = new Geo();
  g.add(P.fixo(st));
  for (const n in P.soltas) {
    const S = P.soltas[n];
    if (S.so) continue;
    const q = S.f(st);
    (S.em || [S.p]).forEach((p, i) => {
      if (n === 'roda' && st.semRoda?.includes(i)) return;
      g.push(p[0], p[1], p[2], ...(S.r || [0, 0, 0]), S.s).add(q).pop();
    });
  }
  return g;
}
