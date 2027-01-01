// Chamas: todas as fogueiras, tochas e fogos de gás num só lote de quadros voltados para a câmera.
// O fogo é calculado no shader a partir do ruído do jogo. Cada fonte se declara de novo a cada quadro com put().
import { ORDER } from '../render/order.js';
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, Mesh, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation, DoubleSide, DynamicDrawUsage } from 'three';
import { makeMat } from '../render/materials.js';

const MAX = 48, N = 12;
export const FIRE = 0, GAS = 1, FLARE = 2;

export class Flames {
  constructor(g, scene) {
    this.g = g;
    this.n = 0;
    this.a = new Float32Array(MAX * N);
    const geo = new InstancedBufferGeometry(), ib = (this.ib = new InstancedInterleavedBuffer(this.a, N, 1));
    ib.setUsage(DynamicDrawUsage);
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]);
    for (let i = 0; i < 3; i++) geo.setAttribute('i' + i, new InterleavedBufferAttribute(ib, 4, i * 4));
    geo.instanceCount = 0;
    const m = makeMat({
      name: 'chamas', transparent: true, blending: CustomBlending, side: DoubleSide, noFlip: true, noNormal: true, noSea: true, shadow: false, unlit: true, noFog: true,
      uniforms: { uInt: { value: 1 } },
      varyings: 'varying vec2 vUv; varying vec4 vK;',
      vpars: 'attribute vec4 i0, i1, i2;',
      vert: /* glsl */ `
        vec3 b = i0.xyz, to = normalize(uCam - b), R = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0));
        /* Vista de cima, a chama se deita um pouco para a câmera em vez de virar uma linha */
        vec3 Up = normalize(vec3(0.0, 1.0, 0.0) + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * saturate(to.y) * 1.1);
        float y = pos.y, y2 = y * y;
        wp = b + R * pos.x * i1.x + Up * y * i1.y; wn = vec3(0.0, 1.0, 0.0);
        wp += i2.xyz * y2; wp.xz += uWind.xy * uWind.z * i1.y * 0.42 * y2 * i2.w;
        vUv = vec2(pos.x * 2.0, y); vK = vec4(i1.z, i0.w, i1.w, 1.0);`,
      fpars: 'uniform float uInt;',
      frag: /* glsl */ `
        float t = uTime, sd = vK.y, y = vUv.y;
        float a = texture(uNoise, vec2(vUv.x * 0.10 + sd, y * 0.15 - t * 0.42)).r, b = texture(uNoise, vec2(vUv.x * 0.21 - sd * 1.7, y * 0.25 - t * 0.66)).g, c = texture(uNoise, vec2(vUv.x * 0.42 + sd * 2.3, y * 0.40 - t * 1.05)).r;
        /* Línguas: o ruído empurra a chama para os lados, mais no alto; a largura fecha na ponta */
        float x = vUv.x + ((a - 0.5) * 2.1 + (b - 0.5) * 1.3) * y, w = 0.70 * pow(max(1.0 - y, 0.0), 0.62) * smoothstep(-0.10, 0.22, y) + 0.02;
        float f = 1.0 - abs(x) / w + (b - 0.52) * 1.9 * (0.30 + y) + (c - 0.5) * 1.3 * (0.2 + y) - y * y * 0.42;
        f *= smoothstep(1.0, 0.72, abs(vUv.x)) * smoothstep(1.0, 0.86, y);
        float al = smoothstep(0.02, 0.36, f); if (al < 0.004) discard;
        vec3 cor = mix(vec3(0.95, 0.10, 0.008), vec3(1.0, 0.40, 0.045), smoothstep(0.05, 0.42, f)); cor = mix(cor, vec3(1.0, 0.78, 0.30), smoothstep(0.42, 1.05, f - y * 0.22));
        float br = mix(1.5, 5.2, smoothstep(0.1, 1.0, f));
        cor = mix(cor, vec3(0.10, 0.22, 1.0), smoothstep(0.13, 0.0, y) * 0.35);
        if (vK.z > 0.5 && vK.z < 1.5) cor = mix(vec3(0.05, 0.16, 1.0), vec3(0.75, 0.62, 0.85), smoothstep(0.25, 1.0, f) * 0.8);
        if (vK.z > 1.5) cor = mix(vec3(1.0, 0.05, 0.03), vec3(1.0, 0.55, 0.42), smoothstep(0.35, 1.0, f));
        vec3 rd = vWP - cameraPosition; float L = length(rd);
        s.emis = cor * br * al * vK.x * uInt * exp(-uFog.x * exp(-uFog.y * max(cameraPosition.y, 0.0)) * max(L - uFog.z * 0.5, 0.0)); s.alpha = al * 0.35 * vK.x;`,
    });
    m.blendEquation = AddEquation;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.premultipliedAlpha = true;
    this.u = m.uniforms;
    this.mesh = new Mesh(geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.PARTICULA - 0.5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  // Pé da chama, largura e altura em metros, força 0..1; lx, ly, lz deslocam a ponta; vento 0..1
  put(x, y, z, w, h, o = {}) {
    if (this.n >= MAX) return;
    this.a.set([x, y, z, o.seed || 0, w, h, o.k ?? 1, o.kind || 0, o.lx || 0, o.ly || 0, o.lz || 0, o.wind ?? 1], this.n++ * N);
  }
  // Fogo de lenha com volume: uma língua alta e, de perto, duas menores em volta
  fire(x, y, z, s, k, D, o = {}) {
    const sd = o.seed || 0, h = s * (0.55 + 0.55 * k), c = this.g.camera.position, a = Math.atan2(c.x - x, c.z - z);
    this.put(x, y, z, 0.86 * s, 1.18 * h, { ...o, k: 0.95 });
    if (D < 32) for (const [i, da] of [[1, 1.2], [2, -1.25]]) this.put(x + Math.sin(a + da) * 0.16 * s, y - 0.02, z + Math.cos(a + da) * 0.16 * s, 0.6 * s, 0.78 * h, { ...o, seed: sd + i * 0.37, k: 0.8 });
  }
  flush() {
    const n = this.n;
    this.n = 0;
    this.mesh.visible = n > 0;
    this.mesh.geometry.instanceCount = n;
    if (!n) return;
    // No escuro a exposição sobe: compensar mantém o laranja em vez de estourar em branco
    this.u.uInt.value = Math.pow(1 / Math.max(1, this.g.eng.post.exposure), 0.8);
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(0, n * N);
    this.ib.needsUpdate = true;
  }
}
