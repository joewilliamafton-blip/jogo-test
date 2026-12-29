// De onde a vitrine tira cada modelo.
import { itemGeo } from '../../src/systems/item-models.js';
import { buildGeo } from '../../src/systems/build-models.js';

export const item = (id) => itemGeo(id);
export const obra = (id) => buildGeo(id);
