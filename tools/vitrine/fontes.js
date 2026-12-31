// De onde a vitrine tira cada modelo.
import { itemGeo } from '../../src/systems/item-models.js';
import { buildGeo } from '../../src/systems/build-models.js';
import { light } from '../../src/utils/simplify.js';

export const item = (id) => itemGeo(id);
export const obra = (id) => buildGeo(id);
export const leve = (id) => light(itemGeo(id));
export { aviao, vistas } from './aviao.js';

import { casaGeo, junta, lugar, arremates } from '../../src/systems/house-models.js';
// peça_material, ou `montada_material` / `montada2_material` para uma casa inteira (longe_ no começo: versão de longe)
const CASINHA = (t, alt) => {
  const L = [], p = (k, i, j, n, d = 0, q = 0) => L.push({ k, t, i, j, n, d, q, M: lugar(k, i, j, n, d, q) });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let a = 0; a <= (alt ? 2 : 0); a += 2) if (!(a && i === 0 && j === 0)) p('piso', i, j, a, 0, a / 2);
  for (let a = 0; a <= (alt ? 2 : 0); a += 2) {
    for (let i = 0; i < 3; i++) p(a || i !== 1 ? (i === 1 ? 'porta' : 'janela') : 'parede', i, 0, a, 0, 1), p(i === 1 ? (a ? 'janela' : 'porta') : 'parede', i, 2, a);
    for (let j = 0; j < 2; j++) p(j ? 'janela' : 'parede', 0, j, a, 1), p(j ? 'parede' : 'janela', 3, j, a, 1);
  }
  const n = alt ? 4 : 2;
  for (let i = 0; i < 3; i++) p('telhado', i, 1, n), p('telhado', i, 0, n, 0, 2);
  for (const i of [0, 3]) p('empena', i, 0, n, 1, 1), p('empena', i, 1, n, 1, 0);
  if (alt) p('escada', 0, 0, 0, 0, 1);
  return [...L, ...arremates(L)];
};
export const casa = (id) => {
  const [k, t, longe] = id.split('_');
  return k.startsWith('montada') ? junta(CASINHA(t, k.endsWith('2')), longe ? 1 : 0) : casaGeo(k, t, longe ? 1 : 0);
};

// Veículos: `jipe`, `jipe@velho` ou `jipe#capo` para uma peça só
import { inteiro, malha } from '../../src/vehicles/models.js';
export const veiculo = (id) => {
  const [a, peca] = id.split('#'), [k, st] = a.split('@'), E = st === 'velho' ? { velho: 1, semRoda: [1, 2] } : { bateria: 1, correia: 1, vela: 1 };
  return peca ? malha(k, peca, E) : inteiro(k, E).build();
};

// Bichos: a malha vem esculpida do Node (tools/vitrine/bichos.mjs); `lobo@1` = versão de longe
import { BufferAttribute, BufferGeometry } from 'three';
const lista = (t, T) => new T(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer);
export const bicho = (id) => {
  const d = window.BICHOS[id], g = new BufferGeometry();
  for (const [k, n, t] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 4], ['aMat', 'm', 4]]) g.setAttribute(k, new BufferAttribute(lista(d[n], Float32Array), t));
  g.setIndex(new BufferAttribute(lista(d.i, Uint32Array), 1));
  return g;
};
