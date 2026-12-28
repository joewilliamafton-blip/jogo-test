import { Vector3 } from 'three';
import { Engine } from './engine.js';
import { embedded } from './utils/pack.js';
import { WorldData } from './world/world-data.js';
import { Terrain, makeWorldTextures } from './world/terrain.js';
import { genTerrainTextures, genPropTextures, genNoise, genNoise3 } from './render/textures.js';
import { Sky } from './world/sky.js';
import { Water } from './world/water.js';
import { U } from './render/uniforms.js';
import { propTex } from './render/materials.js';
import { LAYER_REFL } from './render/shadows.js';
import { makeFoliageAtlas } from './world/foliage-atlas.js';
import { vegU } from './world/veg-material.js';
import { Vegetation } from './world/vegetation.js';
import { Grass } from './world/grass.js';
import { Trample, Prints } from './world/ground-fx.js';
import { Pack } from './utils/pack.js';
import { unpackModel, Rig, charMat } from './render/rig.js';
import { cast } from './render/shadows.js';
import { Vector4 } from 'three';
import { initPhysics, PhysicsWorld } from './physics/physics-world.js';
import { Player } from './player/player.js';

const t0 = performance.now(), log = (m) => console.log(`${(performance.now() - t0).toFixed(0)}ms ${m}`);
const q = +(new URLSearchParams(location.search).get('q') ?? 2);
const eng = new Engine(document.getElementById('tela'));
eng.setQuality(q);
const world = await new WorldData().load(embedded('world'), async () => {});
log('mundo');
U.uNoise.value = genNoise(eng.renderer);
const n3 = genNoise3(eng.renderer);
const ground = genTerrainTextures(eng.renderer, q ? 512 : 256, 4);
const props = genPropTextures(eng.renderer, 256, 4);
propTex.uPA.value = props.A;
propTex.uPB.value = props.B;
log('texturas');
const tex = makeWorldTextures(world, q);
log('mapas');
const terrain = new Terrain(world, tex, ground, q);
terrain.mesh.layers.enable(LAYER_REFL);
eng.scene.add(terrain.mesh);
const sky = new Sky(eng.renderer, n3, q);
sky.mesh.layers.enable(LAYER_REFL);
eng.scene.add(sky.mesh);
const water = new Water(world, eng.scene, q);
log('agua ' + water.falls.length + ' quedas');
const fa = makeFoliageAtlas(q ? 2048 : 1024, 4);
vegU.uFA.value = fa;
vegU.uFAs.value = fa.image.width;
log('folhas');
const veg = new Vegetation(world, eng.scene, eng.renderer, fa, ground, tex.mats, q);
veg.warm = true;
log(`vegetacao ${veg.nt} arvores ${veg.nr} rochas tris ${JSON.stringify(veg.tris)}`);
const grass = new Grass(world, eng.scene, ground, tex.mats, q);
const trample = new Trample(eng.renderer), prints = new Prints(eng.renderer, q);
eng.shadows.hooks.push((c, l) => veg.shadow(c, l));
eng.beforeMain.push((c) => terrain.select(c, U.uCam.value));
eng.beforeRefl.push((c) => terrain.select(c, U.uCam.value));
const focus = new Vector3();
const models = new Pack(embedded('models'));
const cmat = charMat({ wet: new Vector4(0, 0, 0, 0), tint: new Vector4(0, 0, 0, 0) });
const actors = {};
function actor(name, x, z, yaw, lod = 0) {
  const u = unpackModel(models, name + lod), rig = new Rig(u.meta), m = rig.mesh(u.geo, cmat);
  m.position.set(x, world.heightAt(x, z), z);
  m.rotation.set(0, yaw, 0);
  m.updateMatrix();
  rig.fk();
  rig.upload();
  cast(m, true, false);
  eng.scene.add(m);
  actors[name] = { m, rig, u };
  return u.geo.userData.tris;
}
await initPhysics();
const phys = new PhysicsWorld(world, veg);
phys.waterAt = (x, z) => world.waterLevel(x, z);
const G = { quality: q, models, scene: eng.scene, camera: eng.camera, phys, world };
const pl = new Player(G);
phys.pre.push((dt) => pl.fixed(dt));
log('fisica');
// Simula n quadros com entrada fixa, desenhando só o último
function sim(n, dt, wish = {}, draw = true) {
  const c = pl.ctrl;
  Object.assign(c.wish, wish);
  for (let i = 0; i < n; i++) {
    phys.stream(c.pos.x, c.pos.z);
    phys.step(dt);
    pl.frame(dt, phys.alpha);
    U.uTime.value += dt;
  }
}
const st = { h: 10, day: 1, w: { cloud: 0.4, over: 0, haze: 0.2 } };
window.__t = { eng, world, terrain, sky, water, U, st, veg, grass, trample, prints, actor, actors, models, phys, pl, sim, G,
  view(x, y, z, yaw, pitch, rel = true) {
    const c = eng.camera;
    const g = Math.max(world.heightAt(x, z), rel === 'w' ? world.waterLevel(x, z) : -99);
    c.position.set(x, rel ? g + y : y, z);
    c.rotation.set(pitch, yaw, 0, 'YXZ');
    c.updateMatrix();
    c.matrixWorld.copy(c.matrix);
    focus.set(x, g, z);
  },
  frame(n = 1, dt = 0.016) {
    for (let i = 0; i < n; i++) {
      U.uTime.value += dt;
      sky.update(dt, st.h, st.day, st.w);
      veg.update(eng.camera, dt);
      grass.update(eng.camera);
      trample.update(dt, focus.x, focus.z);
      prints.update(dt, focus.x, focus.z, 90);
      eng.post.exposure = sky.exposure;
      eng.render(dt, focus);
    }
    eng.renderer.getContext().finish();
    return { tris: eng.renderer.info.render.triangles, calls: eng.renderer.info.render.calls, nodes: terrain.count };
  } };
window.__ready = true;
log('pronto');
