// Sombras do sol/lua em duas cascatas próprias, com PCF de hardware. A cascata distante é refeita raramente.
import { OrthographicCamera, WebGLRenderTarget, DepthTexture, UnsignedIntType, LessEqualCompare, LinearFilter, RedFormat, UnsignedByteType, Matrix4, Vector3 } from 'three';
import { U } from './uniforms.js';

export const LAYER_NEAR = 1, LAYER_FAR = 2, LAYER_REFL = 3;
const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

const casters = new Set();
// Registra uma malha como emissora de sombra (perto, longe ou ambas)
export function cast(mesh, near = true, far = false, only = false) {
  if (only) mesh.layers.disableAll();
  if (near) mesh.layers.enable(LAYER_NEAR);
  if (far) mesh.layers.enable(LAYER_FAR);
  casters.add(mesh);
  return mesh;
}
export function uncast(mesh) {
  casters.delete(mesh);
}
// Quem está na lista e não pertence mais à cena (deve ser sempre ninguém; os testes conferem)
export function lost(scene) {
  return [...casters].filter((m) => {
    let o = m;
    while (o.parent) o = o.parent;
    return o !== scene;
  });
}

class Cascade {
  constructor(size, half, depth, layer) {
    this.half = half;
    this.depth = depth;
    this.cam = new OrthographicCamera(-half, half, half, -half, 0.1, depth * 2);
    this.cam.layers.set(layer);
    this.cam.matrixAutoUpdate = false;
    this.layer = layer;
    this.resize(size);
    this.center = new Vector3(1e9, 0, 0);
    this.sun = new Vector3();
  }
  resize(size) {
    this.rt?.dispose();
    this.size = size;
    const d = new DepthTexture(size, size, UnsignedIntType);
    d.compareFunction = LessEqualCompare;
    d.minFilter = d.magFilter = LinearFilter;
    this.rt = new WebGLRenderTarget(size, size, { depthTexture: d, format: RedFormat, type: UnsignedByteType, generateMipmaps: false });
  }
  place(center, sun) {
    const c = this.cam, X = _x, Y = _y;
    X.set(-sun.z, 0, sun.x).normalize();
    Y.crossVectors(sun, X).normalize();
    // Encaixe na grade de texels: a sombra não treme quando a câmera anda
    const t = (2 * this.half) / this.size;
    const a = Math.round(center.dot(X) / t) * t, b = Math.round(center.dot(Y) / t) * t, d = center.dot(sun);
    c.position.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, b).addScaledVector(sun, d + this.depth);
    c.matrix.makeBasis(X, Y, sun).setPosition(c.position);
    c.matrixWorld.copy(c.matrix);
    c.matrixWorldInverse.copy(c.matrix).invert();
    this.center.copy(center);
    this.sun.copy(sun);
  }
  matrix(out) {
    return out.multiplyMatrices(BIAS, this.cam.projectionMatrix).multiply(this.cam.matrixWorldInverse);
  }
}
const _x = new Vector3(), _y = new Vector3(), _c = new Vector3(), _f = new Vector3();

export class Shadows {
  constructor(renderer, scene) {
    this.r = renderer;
    this.scene = scene;
    this.near = new Cascade(1024, 30, 160, LAYER_NEAR);
    this.far = new Cascade(1024, 130, 320, LAYER_FAR);
    this.hooks = [];
    this.farT = 0;
    this.useFar = true;
  }
  setQuality(q) {
    this.near.half = [22, 30, 36][q];
    const h = this.near.half, c = this.near.cam;
    c.left = c.bottom = -h;
    c.right = c.top = h;
    c.updateProjectionMatrix();
    this.near.resize([768, 1280, 2048][q]);
    this.useFar = q > 0;
    if (this.useFar) this.far.resize([512, 1024, 1536][q]);
    else this.far.resize(16);
    U.uShN.value = this.near.rt.depthTexture;
    U.uShF.value = this.far.rt.depthTexture;
    U.uShNP.value.set(1 / this.near.size, 1, 0.03 / 320, ((2 * h) / this.near.size) * 1.7);
    U.uShFP.value.set(1 / this.far.size, 1, 0.25 / 640, ((2 * this.far.half) / this.far.size) * 1.6);
    this.farT = 0;
    this.skip = q === 0 ? 2 : 1;
    this.frame = 0;
    this.near.center.x = this.far.center.x = 1e9;
    this.blank();
  }
  // Mapa vazio (tudo iluminado). Sem isto, abrir o jogo entre o sol e a lua deixaria a textura sem existir
  // e o WebGL recusaria desenhar qualquer coisa que receba sombra.
  blank() {
    const r = this.r, old = r.getRenderTarget();
    for (const c of [this.near, this.far]) {
      r.setRenderTarget(c.rt);
      r.clear(true, true, false);
    }
    r.setRenderTarget(old);
  }
  draw(c) {
    const r = this.r, swapped = [];
    for (const h of this.hooks) h(c.cam, c.layer);
    for (const m of casters) {
      const d = m.userData.depth || m.material.userData?.depth;
      if (d && m.visible && m.layers.isEnabled(c.layer)) {
        swapped.push(m, m.material);
        m.material = d;
      } else if (m.layers.isEnabled(c.layer)) {
        swapped.push(m, null);
        m.layers.disable(c.layer);
      }
    }
    r.setRenderTarget(c.rt);
    r.clear(true, true, false);
    r.render(this.scene, c.cam);
    for (let i = 0; i < swapped.length; i += 2) {
      if (swapped[i + 1]) swapped[i].material = swapped[i + 1];
      else swapped[i].layers.enable(c.layer);
    }
  }
  update(camera, focus, dt) {
    const sun = U.uSunDir.value, strength = U.uSunCol.value.x + U.uSunCol.value.y;
    if (strength < 0.004) return;
    this.frame++;
    camera.getWorldDirection(_f);
    _f.y = 0;
    if (_f.lengthSq() > 1e-4) _f.normalize();
    _c.copy(focus).addScaledVector(_f, this.near.half * 0.62);
    if (this.frame % this.skip === 0 || this.near.center.x > 1e8) {
      this.near.place(_c, sun);
      this.draw(this.near);
      this.near.matrix(U.uShNM.value);
    }
    if (this.useFar) {
      this.farT -= dt;
      const moved = this.far.center.distanceTo(focus) > 22 || this.far.sun.angleTo(sun) > 0.012;
      if (this.farT <= 0 || moved) {
        this.farT = 2.5;
        this.far.place(_c.copy(focus), sun);
        this.draw(this.far);
        this.far.matrix(U.uShFM.value);
      }
    }
    this.r.setRenderTarget(null);
  }
}
