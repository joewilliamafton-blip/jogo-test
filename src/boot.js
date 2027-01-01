// Carregamento: cria motor, mundo, texturas, vegetação e física, avisando o progresso.
import { Engine } from './engine.js';
import { embedded, Pack } from './utils/pack.js';
import { WorldData } from './world/world-data.js';
import { Terrain, makeWorldTextures } from './world/terrain.js';
import { STAIR_CLEAR } from './world/pois/sea.js';
import { LIVRE } from './world/pois/airstrip.js';
import { BIRUTA_LIVRE } from './world/birutas.js';
import { genTerrainTextures, genPropTextures, genNoise, genNoise3, genRock3, checkStacks } from './render/textures.js';
import { Sky } from './world/sky.js';
import { Water } from './world/water.js';
import { U } from './render/uniforms.js';
import { propTex } from './render/materials.js';
import { LAYER_REFL } from './render/shadows.js';
import { BUDGET } from './render/budget.js';
import { makeFoliageAtlas } from './world/foliage-atlas.js';
import { vegU } from './world/veg-material.js';
import { Vegetation } from './world/vegetation.js';
import { Grass } from './world/grass.js';
import { Trample, Prints } from './world/ground-fx.js';
import { initPhysics, PhysicsWorld } from './physics/physics-world.js';
import { readCaves, mouthZones } from './world/caves/data.js';

const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

export async function boot(canvas, q, progress = () => {}) {
  const step = async (k, t) => {
    progress(k, t);
    await paint();
  };
  await step(0.02, 'Preparando o motor gráfico');
  const eng = new Engine(canvas);
  eng.setQuality(q);
  await step(0.06, 'Lendo o relevo da ilha');
  const world = await new WorldData().load(embedded('world'), async (k) => {
    if (typeof k === 'number') progress(0.06 + k * 0.14);
    await paint();
  });
  await step(0.22, 'Pintando rochas, areia e neve');
  U.uNoise.value = genNoise(eng.renderer);
  U.uN3.value = genRock3(eng.renderer);
  const n3 = genNoise3(eng.renderer), ground = genTerrainTextures(eng.renderer, q ? 512 : 256, BUDGET.aniso);
  await step(0.32, 'Tecendo madeira, couro e metal');
  const props = genPropTextures(eng.renderer, 256, BUDGET.aniso);
  propTex.uPA.value = props.A;
  propTex.uPB.value = props.B;
  eng.stacksRedone = await checkStacks(eng.renderer);
  await step(0.38, 'Erguendo montanhas');
  const tex = makeWorldTextures(world, q);
  const terrain = new Terrain(world, tex, ground, q);
  terrain.mesh.layers.enable(LAYER_REFL);
  eng.scene.add(terrain.mesh);
  await step(0.48, 'Acendendo o céu');
  const sky = new Sky(eng.renderer, n3, q);
  sky.mesh.layers.enable(LAYER_REFL);
  eng.scene.add(sky.mesh);
  await step(0.54, 'Enchendo rios e o oceano');
  const water = new Water(world, eng.scene, q);
  await step(0.60, 'Desenhando folhas');
  const fa = makeFoliageAtlas(q ? 2048 : 1024, BUDGET.aniso);
  vegU.uFA.value = fa;
  vegU.uFAs.value = fa.image.width;
  await step(0.68, 'Plantando a floresta');
  const caveData = readCaves(new Pack(embedded('caves')));
  const veg = new Vegetation(world, eng.scene, eng.renderer, fa, ground, tex.mats, q, [...mouthZones(caveData), ...STAIR_CLEAR.map(([x, z, r]) => ({ x: world.meta.sites.farol.x + x, z: world.meta.sites.farol.z + z, r })), ...LIVRE, ...BIRUTA_LIVRE], Object.values(caveData).flatMap((c) => c.m.ores));
  await step(0.82, 'Espalhando a grama');
  const grass = new Grass(world, eng.scene, ground, tex.mats, q);
  const trample = new Trample(eng.renderer), prints = new Prints(eng.renderer, q);
  // Na cena do voo o relevo sai da cena, e a mata com ele
  eng.shadows.hooks.push((c, l) => terrain.mesh.parent && veg.shadow(c, l));
  eng.beforeMain.push((c) => terrain.mesh.parent && terrain.select(c, U.uCam.value));
  eng.beforeRefl.push((c) => terrain.select(c, U.uCam.value));
  await step(0.88, 'Ligando a gravidade');
  const models = new Pack(embedded('models'));
  await initPhysics();
  const phys = new PhysicsWorld(world, veg);
  await step(0.92, 'Acordando a vida selvagem');
  return { eng, world, terrain, sky, water, veg, grass, trample, prints, models, phys, caveData, quality: q, tex, ground };
}
