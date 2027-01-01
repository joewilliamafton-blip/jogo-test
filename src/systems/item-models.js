// Modelos 3D dos itens (mão, chão, ícones). Origem na empunhadura, +y = cabeça da ferramenta, +z = fio.
import { srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { ARMAS } from './weapon-models.js';
import { RECURSOS } from './resource-models.js';
import { COMIDAS, FISH_LOOK } from './food-models.js';
import { ARCOS } from './bow-model.js';
import { NOVOS } from './gear-models.js';
import { PARTES } from '../vehicles/part-models.js';

const C = {
  wood: srgb(0x8a6238), woodD: srgb(0x5f4226), bark: srgb(0x6b4f36), stone: srgb(0x8d8a84), stoneD: srgb(0x5f5d5a), rope: srgb(0xb89a62), fibre: srgb(0x9db05a), leaf: srgb(0x4f8f35), iron: srgb(0x9aa0a6), rust: srgb(0x9a6a48), copper: srgb(0xc07a4a), leather: srgb(0x7a4f30), cloth: srgb(0xcfc3a8), char: srgb(0x26211d), bone: srgb(0xe2d6bd), red: srgb(0xb23a2a), blue: srgb(0x2f6f8f), glass: srgb(0x9fc4c0), paper: srgb(0xe6d9b4), black: srgb(0x1c1c1e), yellow: srgb(0xd9a42c), green: srgb(0x4f7a3a), orange: srgb(0xd9772a),
};
const curve = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const wrap = (g, y, r, n = 4, col = C.rope, h = 0.009, z = 0) => {
  for (let i = 0; i < n; i++) g.set(col, L.ROPE, 1).tube(curve(10, (t) => [Math.cos(t * 6.283) * r, y + (i - (n - 1) / 2) * h + Math.sin(t * 6.283 + i) * 0.002, z + Math.sin(t * 6.283) * r]), h * 0.55, 4, { up: [0, 1, 0], us: 0.4, vs: 8 });
  return g;
};
export const ITEM_GEO = { ...ARMAS, ...ARCOS, ...RECURSOS, ...COMIDAS, ...NOVOS, ...PARTES };

const cache = {};
export function itemGeo(id) {
  if (!cache[id]) {
    const f = ITEM_GEO[id];
    if (!f) throw new Error('Modelo de item ausente: ' + id);
    cache[id] = f().build();
  }
  return cache[id];
}
export { C as COL, curve, wrap, FISH_LOOK };
