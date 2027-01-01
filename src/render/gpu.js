// Passes de tela cheia e alvos de render.
import { BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, Scene, Camera, WebGLRenderTarget, HalfFloatType, UnsignedInt101111Type, RGBAFormat, RGBFormat, LinearFilter, ClampToEdgeWrapping, NoBlending } from 'three';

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

// As placas de celular desenham em ladrilhos e guardam cada imagem na memória ao terminar. Avisar o que não será lido depois
// evita copiar imagens inteiras de um lado para o outro. Vale para o alvo ligado agora, e só para alvo simples: na placa do
// Galaxy A36, descartar uma camada de uma textura em pilha joga fora a pilha inteira.
export function forget(renderer, color, depth) {
  const gl = renderer.getContext(), a = [], t = renderer.getRenderTarget();
  if (t && t.depth > 1) return;
  if (color) a.push(gl.COLOR_ATTACHMENT0);
  if (depth) a.push(gl.DEPTH_ATTACHMENT);
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, a);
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
    // Cobre o alvo inteiro: limpar antes poupa a placa de buscar na memória o que havia nele, e o resultado é o mesmo em
    // qualquer aparelho. Desenho recortado não conta: o resto tem de ficar. Camada de textura em pilha fica como está
    if (target && target.depth === 1 && !target.scissorTest && this.mat.blending === NoBlending && target.viewport.z === target.width && target.viewport.w === target.height) {
      renderer.state.buffers.color.setMask(true);
      renderer.clear(true, false, false);
    }
    renderer.render(scene, cam);
    renderer.autoClear = ac;
  }
  dispose() {
    this.mat.dispose();
  }
}

// Cor com brilho acima de 1. O formato compacto (R11F_G11F_B10F) pede EXT_color_buffer_float;
// a placa que só desenha em meia precisão usa RGBA16F, com o dobro da memória
export const HDR = { format: RGBFormat, type: UnsignedInt101111Type };
export function pickHDR(renderer) {
  const e = renderer.extensions;
  if (e.has('EXT_color_buffer_float')) return;
  if (!e.has('EXT_color_buffer_half_float')) throw new Error('sem cor em ponto flutuante');
  Object.assign(HDR, { format: RGBAFormat, type: HalfFloatType });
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

// Espera a placa terminar o que já recebeu sem prender a página: a barra de carregamento anda e os toques respondem
export async function settle(renderer, limit = 20000) {
  const gl = renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now();
  gl.flush();
  do await new Promise((r) => setTimeout(r, 8));
  while (f && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < limit);
  gl.deleteSync(f);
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
