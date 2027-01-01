import { People } from './render/people.js';
import { MARINA } from './systems/intro-plane.js';
import { NOTES } from './systems/story-texts.js';
import { itemGeo } from './systems/item-models.js';
import { Mesh } from 'three';
import { Geo, xf } from './utils/geo.js';
import { propMat } from './render/materials.js';
import { LAYER } from './render/layers.js';
import { Site } from './world/pois/kit.js';
// Ganchos de teste: usados só com ?q= ou ?teste na barra de endereço, pelos testes automáticos do projeto.
import { SPECIES, ROCKS, PLANTS } from './world/tree-models.js';
import { RECIPES, ITEMS, BUILDS, CASA } from './systems/items.js';
import { Rig, unpackModel, charMat } from './render/rig.js';
import { cast, lost } from './render/shadows.js';
import { FAUNA } from './wildlife/species.js';
import { RAPIER } from './physics/physics-world.js';
import { SOUNDS, SILENT } from './audio/sound-events.js';
import { SCORES, compile } from './audio/scores.js';
import { graph, impulse } from './audio/graph.js';
import * as AR from './vehicles/ares.js';
import { VEIC } from './vehicles/specs.js';

export function testKit(g, ui, x) {
  document.getElementById('carga')?.remove();
  const Q = new URLSearchParams(location.search);
  // ?res=0.4 desenha o mundo em baixa resolução para testes de lógica e interface
  if (Q.has('res')) g.eng.setResolution(+Q.get('res'), false, 2000);
  g.goto(-82, 318, 0);
  Object.assign(window, { __LOST: () => lost(g.scene).map((m) => [m.type, m.geometry?.attributes.position?.count, m.parent?.type, m.position.toArray().map(Math.round)]), __RAPIER: RAPIER, __KIT: { Geo, xf, itemGeo, Mesh, propMat, LAYER, Site }, __game: g, __ui: ui, __FA: FAUNA, __rig: { Rig, unpackModel, charMat, cast }, __U: x.U, __bus: x.bus, __save: x, __SP: (k) => SPECIES[k], __RK: (k) => ROCKS[k], __PL: (k) => PLANTS[k], __RC: RECIPES, __I: ITEMS, __B: BUILDS, __CASA: CASA, __IT: Object.keys(ITEMS), __NOTES: NOTES, __PP: { People, MARINA }, __AR: AR, __VEIC: VEIC, __SOM: { SOUNDS, SILENT, SCORES, compile, graph, impulse } });
  // Avança n quadros; desenha só o último
  window.__run = (n = 1, dt = 1 / 60, draw = true) => {
    g.lite = !draw;
    for (let i = 0; i < n; i++) {
      g.update(dt);
      g.input.end();
    }
    if (draw) {
      g.render(dt);
      g.eng.renderer.getContext().finish();
    }
  };
  // Mesmo ciclo do jogo de verdade, com interface
  window.__frame = (n = 1, dt = 1 / 60) => {
    for (let i = 0; i < n; i++) {
      g.lite = i < n - 1;
      ui.frame(dt);
    }
    g.eng.renderer.getContext().finish();
  };
  window.__ready = true;
  console.log('pronto');
}
