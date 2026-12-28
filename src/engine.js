// Motor gráfico: renderizador, câmera, reflexo planar, sombras, qualidade adaptativa.
import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, Vector4, Plane, Matrix4, LinearFilter, UnsignedInt101111Type, RGBFormat, NoToneMapping, LinearSRGBColorSpace, DataTexture } from 'three';
import { U } from './render/uniforms.js';
import { Post } from './render/post.js';
import { Shadows, LAYER_REFL } from './render/shadows.js';
import { setQualityDefines } from './render/materials.js';
import { makeRT } from './render/gpu.js';

export const PRESETS = [
  { name: 'Baixo', maxH: 480, minScale: 0.6 },
  { name: 'Médio', maxH: 620, minScale: 0.6 },
  { name: 'Alto', maxH: 900, minScale: 0.6 },
];

export function detectQuality() {
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (!mobile) return cores >= 6 ? 2 : 1;
  return mem >= 6 && cores >= 8 ? 1 : 0;
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }));
    r.toneMapping = NoToneMapping;
    r.outputColorSpace = LinearSRGBColorSpace;
    r.autoClear = false;
    r.info.autoReset = false;
    r.setClearColor(0x000000, 1);
    r.debug.checkShaderErrors = typeof __DEV__ !== 'undefined' && __DEV__;
    this.scene = new Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.camera = new PerspectiveCamera(62, 1, 0.12, 3200);
    this.camera.matrixAutoUpdate = false;
    this.camera.layers.set(0);
    this.post = new Post(r);
    this.shadows = new Shadows(r, this.scene);
    this.reflCam = new PerspectiveCamera();
    this.reflCam.matrixAutoUpdate = false;
    this.reflCam.layers.set(LAYER_REFL);
    this.reflY = 0;
    this.reflOn = 0;
    this.scale = 1;
    this.quality = 2;
    this.dynamic = true;
    this.beforeRefl = [];
    this.beforeMain = [];
    this.ft = 16;
    this.scaleT = 0;
    this.fpsAvg = 60;
    this.maxH = 900;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.onLost?.();
    });
  }

  setQuality(q) {
    this.quality = this.rq = q;
    const p = PRESETS[q];
    this.maxH = p.maxH;
    setQualityDefines({ SHADOW_Q: q >= 1 ? 2 : 1, FAR_SHADOW: q >= 1 ? 1 : 0, QUALITY: q });
    this.shadows.setQuality(q);
    this.post.setQuality(q);
    this.scale = q === 0 ? 0.9 : 1;
    this.setReflection(q);
  }
  // Reflexo planar: 0 desliga, 1 resolução baixa, 2 completa
  setReflection(q) {
    this.rq = q;
    this.refl?.dispose();
    this.refl = null;
    this.resize(true);
  }
  setResolution(k, dyn, maxH) {
    this.top = k;
    this.dynamic = dyn;
    this.maxH = maxH;
    this.scale = Math.min(k, dyn ? Math.max(this.scale, 0.6) : k);
    if (!dyn) this.scale = k;
    this.resize(true);
  }

  resize(force) {
    const w = Math.max(64, innerWidth), h = Math.max(64, innerHeight), dpr = Math.min(devicePixelRatio || 1, 3);
    const H = Math.min(h * dpr, 1440), k = H / h;
    if (force || this.cw !== w || this.ch !== h) {
      this.cw = w;
      this.ch = h;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(Math.round(w * k), Math.round(H), false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const rh = Math.max(200, Math.round((Math.min(H, this.maxH) * this.scale) / 8) * 8), rw = Math.round((rh * w) / h / 8) * 8;
    this.post.resize(rw, rh);
    U.uRes.value.set(rw, rh);
    if (this.rq >= 1) {
      const f = this.rq === 1 ? 0.33 : 0.5;
      const a = Math.round(rw * f), b = Math.round(rh * f);
      if (!this.refl || this.refl.width !== a || this.refl.height !== b) {
        this.refl?.dispose();
        this.refl = makeRT(a, b, { format: RGBFormat, type: UnsignedInt101111Type, depthBuffer: true, minFilter: LinearFilter });
        U.uRefl.value = this.refl.texture;
      }
    }
  }

  renderReflection() {
    const c = this.camera, m = this.reflCam, y = this.reflY, P = U.uReflP.value;
    P.set(y, 0, 1 / this.post.w, 1 / this.post.h);
    if (this.rq < 1 || !this.reflOn || !this.refl) return;
    _p.setFromMatrixPosition(c.matrixWorld);
    if (_p.y < y + 0.05) return;
    const e = c.matrixWorld.elements;
    // Câmera espelhada com orientação própria: a imagem sai invertida na vertical
    _x.set(e[0], -e[1], e[2]);
    _y.set(-e[4], e[5], -e[6]);
    _z.set(e[8], -e[9], e[10]);
    _p.y = 2 * y - _p.y;
    m.matrix.makeBasis(_x, _y, _z).setPosition(_p);
    m.matrixWorld.copy(m.matrix);
    m.matrixWorldInverse.copy(m.matrix).invert();
    m.projectionMatrix.copy(c.projectionMatrix);
    _n.set(0, 1, 0);
    _pl.setFromNormalAndCoplanarPoint(_n, _q.set(0, y - 0.04, 0)).applyMatrix4(m.matrixWorldInverse);
    _v.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant);
    const pr = m.projectionMatrix.elements;
    _w.set((Math.sign(_v.x) + pr[8]) / pr[0], (Math.sign(_v.y) + pr[9]) / pr[5], -1, (1 + pr[10]) / pr[14]);
    _v.multiplyScalar(2 / _v.dot(_w));
    pr[2] = _v.x;
    pr[6] = _v.y;
    pr[10] = _v.z + 1;
    pr[14] = _v.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    for (const f of this.beforeRefl) f(m);
    const r = this.renderer;
    // A própria textura não pode ser lida enquanto é desenhada
    U.uRefl.value = this.noRefl ??= new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.noRefl.needsUpdate = this.noRefl.version === 0;
    r.setRenderTarget(this.refl);
    r.clear(true, true, false);
    r.render(this.scene, m);
    U.uRefl.value = this.refl.texture;
    P.y = this.reflOn;
  }

  render(dt, focus) {
    if (this.lost) return;
    const r = this.renderer;
    r.info.reset();
    this.scene.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    U.uCam.value.setFromMatrixPosition(this.camera.matrixWorld);
    this.shadows.update(this.camera, focus, dt);
    this.renderReflection();
    for (const f of this.beforeMain) f(this.camera);
    r.setRenderTarget(this.post.hdr);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
    this.post.render(this.camera, null);
  }

  // Resolução dinâmica: reduz quando o aparelho não acompanha, devolve quando sobra
  adapt(ms) {
    this.ft += (ms - this.ft) * 0.06;
    this.fpsAvg = 1000 / this.ft;
    if (!this.dynamic) return;
    this.scaleT += ms;
    if (this.scaleT < 2200) return;
    const top = this.top ?? 1, target = this.cap === 30 ? 27 : 38, min = Math.min(top, 0.6);
    if (this.fpsAvg < target && this.scale > min) {
      this.scale = Math.max(min, this.scale - 0.1);
      this.scaleT = 0;
      this.resize();
    } else if (this.fpsAvg > (this.cap === 30 ? 29.300 : 55) && this.scale < top) {
      this.scale = Math.min(top, this.scale + 0.05);
      this.scaleT = -3000;
      this.resize();
    }
  }
}
const _p = new Vector3(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _n = new Vector3(), _q = new Vector3(), _pl = new Plane(), _v = new Vector4(), _w = new Vector4();
export { Matrix4 };
