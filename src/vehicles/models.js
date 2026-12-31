// Índice dos modelos: que peças cada veículo tem, onde cada uma gira e a versão inteira, numa malha só, para longe e para os ícones.
import { Geo } from '../utils/geo.js';
import { JIPE, jipeCorpo, jipeCapo, jipeVolante, jipeRoda, jipeLuz, jipeVidro, ROLIMA, rolimaCorpo, rolimaEixo, trenoCorpo } from './models-land.js';

// fixo(st): o corpo. soltas: { nome: { f(st), p: [x, y, z], r: [rx, ry, rz], longe: aparece na versão inteira } }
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
    const S = P.soltas[n], q = S.f(st);
    (S.em || [S.p]).forEach((p, i) => {
      if (n === 'roda' && st.semRoda?.includes(i)) return;
      g.push(p[0], p[1], p[2], ...(S.r || [0, 0, 0])).add(q).pop();
    });
  }
  return g;
}
