// Lista dos lugares: função que constrói, cobertura natural, semente e comportamento próprio.
import { wreck } from './wreck.js';

export const SITES = {
  queda: { f: wreck, cover: 'sal', age: 0.35, R: 34, o: { seed: 417 }, smoke: (g) => g.time.total < 8.4 + 40 && g.weather.rain < 0.5,
    // As luzes de emergência morrem quando a bateria sai
    update: (g, o) => (o.glow.userData.u.uPow.value = g.pois.opened.has('queda:bateria') ? 0.02 : 0.45 + 0.75 * (g.sky.night || 0)) },
};
