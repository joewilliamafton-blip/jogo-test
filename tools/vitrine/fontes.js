// De onde a vitrine tira cada modelo.
import { itemGeo } from '../../src/systems/item-models.js';
import { buildGeo } from '../../src/systems/build-models.js';
import { light } from '../../src/utils/simplify.js';

export const item = (id) => itemGeo(id);
export const obra = (id) => buildGeo(id);
export const leve = (id) => light(itemGeo(id));
export { aviao, vistas } from './aviao.js';
