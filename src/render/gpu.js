// Passes de tela cheia e alvos de render.
import { BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, Scene, Camera, WebGLRenderTarget, HalfFloatType, RGBAFormat, LinearFilter, ClampToEdgeWrapping, NoBlending, GLSL3 } from 'three';

import { SAFE } from './glsl.js';

const geo = new BufferGeometry();
geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const mesh = new Mesh(geo);
mesh.frustumCulled = false;
const scene = new Scene();
scene.add(mesh);
scene.matrixWorldAutoUpdate = false;
const cam = new Camera();

export function passMesh(p) {
  mesh.material = p.mat;
  return scene;
}

export class Pass {
  constructor(frag, uniforms = {}, opts = {}) {
    this.u = uniforms;
    this.mat = new ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: SAFE + 'varying vec2 vUv;\n' + frag,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
      ...opts,
    });
  }
  render(renderer, target = null, layer = 0) {
    mesh.material = this.mat;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(target, layer);
    renderer.render(scene, cam);
    renderer.autoClear = ac;
  }
  dispose() {
    this.mat.dispose();
  }
}

export function makeRT(w, h, opts = {}) {
  return new WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping,
    wrapT: ClampToEdgeWrapping,
    depthBuffer: false,
    generateMipmaps: false,
    ...opts,
  });
}

export function genMips(renderer, texture, target) {
  const gl = renderer.getContext();
  const t = renderer.properties.get(texture).__webglTexture;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(target, t);
  gl.generateMipmap(target);
  gl.bindTexture(target, null);
  renderer.state.reset();
}
export { GLSL3 };
