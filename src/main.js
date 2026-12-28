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
eng.beforeMain.push((c) => terrain.select(c, U.uCam.value));
eng.beforeRefl.push((c) => terrain.select(c, U.uCam.value));
const focus = new Vector3();
const st = { h: 10, day: 1, w: { cloud: 0.4, over: 0, haze: 0.2 } };
window.__t = { eng, world, terrain, sky, water, U, st,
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
      eng.post.exposure = sky.exposure;
      eng.render(dt, focus);
    }
    eng.renderer.getContext().finish();
    return { tris: eng.renderer.info.render.triangles, calls: eng.renderer.info.render.calls, nodes: terrain.count };
  } };
window.__ready = true;
log('pronto');
