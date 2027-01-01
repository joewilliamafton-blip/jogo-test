// Sombras do sol/lua em duas cascatas próprias, com PCF de hardware. A cascata distante é refeita raramente e aos poucos.
import { OrthographicCamera, WebGLRenderTarget, DepthTexture, UnsignedShortType, LessEqualCompare, LinearFilter, RedFormat, UnsignedByteType, Matrix4, Vector3 } from 'three';
import { U } from './uniforms.js';
import { forget } from './gpu.js';
import { BUDGET } from './budget.js';

export const LAYER_NEAR = 1, LAYER_FAR = 2, LAYER_REFL = 3;
const LAYER_PART = 4; // fatia da cascata longe que está sendo desenhada
const PART = 60000; // triângulos por quadro ao refazer a cascata longe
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
    // 16 bits bastam: 5 mm de precisão em 320 m, bem menos que a folga contra manchas, e metade da memória para ler e gravar
    const d = new DepthTexture(size, size, UnsignedShortType);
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
const _x = new Vector3(), _y = new Vector3(), _c = new Vector3(), _f = new Vector3(), _nada = new Matrix4().makeScale(0, 0, 0);

export class Shadows {
  constructor(renderer, scene) {
    this.r = renderer;
    this.scene = scene;
    this.near = new Cascade(1024, 30, 160, LAYER_NEAR);
    this.far = new Cascade(1024, 130, 320, LAYER_FAR);
    this.next = new Cascade(16, 130, 320, LAYER_FAR); // a cascata longe seguinte, enquanto é desenhada
    this.hooks = [];
    this.farT = 0;
    this.useFar = true;
    this.job = null;
  }
  setQuality(q) {
    const h = (this.near.half = BUDGET.shHalf[q]), c = this.near.cam;
    c.left = c.bottom = -h;
    c.right = c.top = h;
    c.updateProjectionMatrix();
    this.near.resize(BUDGET.shNear[q]);
    this.useFar = q > 0;
    for (const f of [this.far, this.next]) f.resize(BUDGET.shFar[q]);
    this.job = null;
    U.uShN.value = this.near.rt.depthTexture;
    U.uShF.value = this.far.rt.depthTexture;
    U.uShNP.value.set(1 / this.near.size, 1, 0.03 / 320, ((2 * h) / this.near.size) * 1.7);
    U.uShFP.value.set(1 / this.far.size, 1, 0.25 / 640, ((2 * this.far.half) / this.far.size) * 1.6);
    this.farT = 0;
    this.skip = BUDGET.shSkip[q];
    this.frame = 0;
    this.near.center.x = this.far.center.x = 1e9;
    this.blank();
  }
  // Mapa vazio (tudo iluminado). Sem isto, abrir o jogo entre o sol e a lua deixaria a textura sem existir
  // e o WebGL recusaria desenhar qualquer coisa que receba sombra.
  blank() {
    const r = this.r, old = r.getRenderTarget();
    for (const c of [this.near, this.far, this.next]) {
      r.setRenderTarget(c.rt);
      r.clear(true, true, false);
    }
    r.setRenderTarget(old);
  }
  // Desenha na cascata as malhas da lista, com o material de profundidade
  put(c, list, first) {
    const r = this.r, swapped = [];
    for (const m of list) {
      const d = m.userData.depth || m.material.userData?.depth;
      if (!d) continue;
      swapped.push(m, m.material);
      m.material = d;
      m.layers.enable(LAYER_PART);
    }
    r.setRenderTarget(c.rt);
    if (first) r.clear(true, true, false);
    c.cam.layers.set(LAYER_PART);
    r.render(this.scene, c.cam);
    forget(r, true, false);
    for (let i = 0; i < swapped.length; i += 2) {
      swapped[i].material = swapped[i + 1];
      swapped[i].layers.disable(LAYER_PART);
    }
  }
  casters(c) {
    for (const h of this.hooks) h(c.cam, c.layer);
    const L = [];
    for (const m of casters) if (m.visible && m.layers.isEnabled(c.layer)) L.push(m);
    return L;
  }
  draw(c) {
    this.put(c, this.casters(c), true);
  }
  // Cascata longe: centenas de árvores de uma vez dariam um tranco a cada poucos segundos. A nova é desenhada em fatias,
  // num mapa reserva, e os dois trocam de lugar quando ela fica pronta. Depois de um salto grande não há o que mostrar: vai inteira.
  farther(focus, sun, dt) {
    if (!this.job) {
      this.farT -= dt;
      const d = this.far.center.distanceTo(focus);
      if (this.farT > 0 && d <= 22 && this.far.sun.angleTo(sun) <= 0.012) return;
      this.next.place(_c.copy(focus), sun);
      const L = this.casters(this.next), parts = [[]];
      let n = 0;
      for (const m of L) {
        const g = m.geometry, k = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (g.isInstancedBufferGeometry ? g.instanceCount : m.isInstancedMesh ? m.count : 1);
        if (n && n + k > PART && d < 60) {
          parts.push([]);
          n = 0;
        }
        parts[parts.length - 1].push(m);
        n += k;
      }
      this.job = { parts, i: 0 };
    }
    const J = this.job;
    this.put(this.next, J.parts[J.i], J.i === 0);
    if (++J.i < J.parts.length) return;
    this.job = null;
    [this.far, this.next] = [this.next, this.far];
    this.far.matrix(U.uShFM.value);
    U.uShF.value = this.far.rt.depthTexture;
    this.farT = 2.5;
  }
  // Cena que não usa sombra projetada (dentro do avião, a luz é calculada pelas janelas): os mapas descansam e tudo conta como iluminado
  folga(on) {
    if (on === this.off) return;
    this.off = on;
    this.job = null;
    this.near.center.x = this.far.center.x = 1e9;
    for (const M of [U.uShNM.value, U.uShFM.value]) M.makeTranslation(9, 9, 9).multiply(_nada);
  }
  update(camera, focus, dt) {
    if (this.off) return;
    const sun = U.uSunDir.value, strength = U.uSunCol.value.x + U.uSunCol.value.y;
    if (strength < 0.004) return;
    this.frame++;
    camera.getWorldDirection(_f);
    _f.y = 0;
    if (_f.lengthSq() > 1e-4) _f.normalize();
    _c.copy(focus).addScaledVector(_f, this.near.half * 0.62);
    const far = this.near.center.distanceTo(_c) > 6;
    this.fresh = far || this.frame % this.skip === 0;
    if (this.fresh) {
      this.near.place(_c, sun);
      this.draw(this.near);
      this.near.matrix(U.uShNM.value);
    }
    // Uma fatia por quadro, de preferência no quadro em que a sombra perto descansa
    if (this.useFar && (this.skip === 1 || !this.fresh || far || this.far.center.x > 1e8)) this.farther(focus, sun, dt * this.skip);
    this.r.setRenderTarget(null);
  }
}
