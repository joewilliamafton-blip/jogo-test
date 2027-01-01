// Materiais que só aparecem durante o jogo (lugares, cavernas, bichos, faróis): um exemplar de cada para o aquecimento.
import { Vector4 } from 'three';
import { glowMat, crystalMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { beamMesh, columnMesh, flareMesh, wakeMat } from '../world/beams.js';
import { fishMat } from '../systems/fish-life.js';
import { beastMat } from '../wildlife/beast.js';
import { birdMat } from '../wildlife/bird-models.js';
import { panoMat } from '../vehicles/models-balao.js';

export function lateMats(g) {
  const only = (m) => {
    m.geometry.dispose();
    return m.material;
  };
  return [
    glowMat(), crystalMat(), decalMat(), wakeMat(), birdMat(), panoMat(), fishMat('tucunare'), beastMat(new Vector4(), new Vector4(), { value: 0 }),
    only(beamMesh()), only(columnMesh()), only(flareMesh([{ p: [0, 0, 0], c: [1, 1, 1], s: 1 }])), ...g.caves.samples(),
  ];
}
