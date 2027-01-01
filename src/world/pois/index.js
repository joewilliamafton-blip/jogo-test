// Lista dos lugares: função que constrói, cobertura natural, semente e comportamento próprio.
import { wreck } from './wreck.js';
import { camp, station, post3, lookout, cabin } from './camps.js';
import { airstrip } from './airstrip.js';
import { castle, citadel, temple, spring, needles, altar } from './ruins.js';
import { lighthouse, ship } from './sea.js';
import { tide, violet, frost, chimes, forge, flames, cistern, trickle } from './caves.js';
import { CAVES } from '../caves/defs.js';

const engraved = (g, o, p, add) => g.story?.steleUse(o, p, add);

export const SITES = {
  queda: { f: wreck, cover: 'sal', age: 0.35, R: 46, o: { seed: 417 }, smoke: (g) => g.time.total < 8.4 + 40 && g.weather.rain < 0.5,
    // As luzes de emergência morrem quando a bateria sai
    update(g, o) {
      const n = g.sky.night || 0;
      o.glow.userData.u.uPow.value = g.pois.opened.has('queda:bateria') ? 0.02 : 0.45 + 0.75 * n;
      if (o.dyn.caco) o.dyn.caco.crys.uPow.value = 0.12 + n * (0.1 + 1.7 * (g.story?.caco ?? 0));
    } },
  acampamento: { f: camp, cover: 'mata', age: 0.7, R: 16, o: { seed: 79 } },
  estacao: { f: station, cover: 'neve', age: 0.45, R: 16, o: { seed: 1140 }, update: (g, o, dt) => g.pois.turn(o, 'copo', 0, (o.a = ((o.a || 0) + dt * (0.6 + (g.weather.wind || 0) * 7)) % 6.2832), 0) },
  posto: { f: post3, cover: 'cinza', age: 0.9, R: 14, o: { seed: 33 } },
  mirante: { f: lookout, cover: 'mata', age: 0.7, R: 12, o: { seed: 64 }, provide: (g, o, p, add) => g.story?.scopeUse(o, p, add) },
  cabana: { f: cabin, cover: 'musgo', age: 0.6, R: 14, o: { seed: 91 } },
  pista: { f: airstrip, cover: 'areia', age: 0.6, R: 18, o: { seed: 78 } },
  castelo: { f: castle, cover: 'musgo', age: 0.9, R: 72, o: { seed: 265 } },
  cidadela: { f: citadel, cover: 'mata', age: 0.9, R: 26, o: { seed: 53 } },
  templo: { f: temple, cover: 'areia', age: 0.5, stain: [0.55, 0.38, 0.3], R: 24, o: { seed: 88 } },
  santuario: { f: spring, cover: 'musgo', age: 0.8, R: 16, o: { seed: 47 } },
  agulhas: { f: needles, cover: 'musgo', age: 0.8, R: 17, o: { seed: 24 } },
  altar: { f: altar, cover: 'violeta', age: 0.5, R: 24, o: { seed: 527 }, update: (g, o, dt) => g.story?.altar(o, dt), provide: (g, o, p, add) => g.story?.altarUse(o, p, add) },
  farol: { f: lighthouse, cover: 'sal', age: 0.55, R: 12, o: { seed: 91 }, update: (g, o, dt) => g.story?.beacon(o, dt), provide: (g, o, p, add) => g.story?.beaconUse(o, p, add) },
  naufragio: { f: ship, cover: 'sal', age: 0.9, stain: [0.5, 0.3, 0.2], R: 34, o: { seed: 79 } },
  // Dentro das cavernas (cave): origem na boca, giro da própria caverna
  c_mar: { f: tide, cave: true, cover: 'limpo', age: 0.7, stain: [0.3, 0.34, 0.26], o: { seed: 524, yaw: CAVES.c_mar.yaw }, provide: engraved },
  c_violeta: { f: violet, cave: true, cover: 'limpo', age: 0.6, o: { seed: 750, yaw: CAVES.c_violeta.yaw }, provide: engraved },
  c_gelo: { f: frost, cave: true, cover: 'neve', age: 0.3, o: { seed: 676, yaw: CAVES.c_gelo.yaw }, update: chimes, provide: engraved },
  c_fogo: { f: forge, cave: true, cover: 'cinza', age: 0.7, o: { seed: 430, yaw: CAVES.c_fogo.yaw }, update: flames, provide: engraved },
  c_sombra: { f: cistern, cave: true, cover: 'areia', age: 0.6, stain: [0.42, 0.27, 0.18], o: { seed: 230, yaw: CAVES.c_sombra.yaw }, update: trickle },
};
