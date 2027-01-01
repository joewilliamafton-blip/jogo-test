// Fogo com volume: bolas de fogo, labaredas longas e fumaça grossa.
// Uma explosão é calculada uma única vez, por dentro do volume, em 64 instantes seguidos guardados numa só imagem.
// Em cena, cada bola é uma folha virada para a câmera que passa esses instantes como um desenho animado.
import { BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, UnsignedByteType, Vector4 } from 'three';
import { Pass, makeRT } from './gpu.js';
import { dropMat, makeMat } from './materials.js';
import { ORDER } from './order.js';

const N = 8, QUADROS = N * N;
// Passada final: média de vizinhos que desfaz os degraus do cálculo sem borrar as bolhas
const ALISA = /* glsl */ `uniform sampler2D tA; uniform float px;
  void main() { gl_FragColor = (texture2D(tA, vUv + px * vec2(0.5, 1.5)) + texture2D(tA, vUv + px * vec2(-1.5, 0.5)) + texture2D(tA, vUv + px * vec2(-0.5, -1.5)) + texture2D(tA, vUv + px * vec2(1.5, -0.5))) * 0.25; }`;
export const MAX = 150;
// t: idade do instante, de 0 (clarão) a 1 (fumaça que se desfaz).
// Saída: r = brilho do fogo, g = luz do céu na fumaça, b = quanto do fogo é núcleo quente, a = o que a fumaça tapa
const ASSA = /* glsl */ `
  uniform highp sampler3D uN3; uniform float t;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  // Bolhas de couve-flor em três tamanhos, que rolam para fora e para cima com a idade
  float bolha(vec3 q, bool fino) {
    float a = textureLod(uN3, q * 0.135, 0.0).g, b = textureLod(uN3, q * 0.33 + 0.37, 0.0).g;
    return fino ? a * 0.56 + b * 0.29 + textureLod(uN3, q * 0.83 + 0.71, 0.0).g * 0.15 : a * 0.60 + b * 0.36;
  }
  float raio() { return 0.22 + 0.44 * (1.0 - exp(-5.0 * t)) + 0.10 * t; }
  // x = densidade, y = vinco entre as bolhas (onde o calor dura mais)
  vec2 meio(vec3 p, bool fino) {
    float R = raio(), r = length(p * vec3(1.0, 1.06, 1.0)); if (r > R * 1.75) return vec2(0.0);
    vec3 q = p / R; q += 0.22 * (textureLod(uN3, q * 0.17 + vec3(0.0, -t * 0.25, 0.4), 0.0).rgb - 0.5); q.y -= t * 0.55;
    float n = bolha(q * 1.35 + 0.21, fino), f = 1.0 - r / R + (n - 0.49) * mix(1.5, 3.0, sat(t * 3.5));
    // Velha, a fumaça vai abrindo buracos
    f -= smoothstep(0.45, 1.0, t) * (0.28 + 0.85 * (0.62 - n));
    return vec2(sat(f * mix(6.0, 3.0, sat(t * 2.0))), sat((0.62 - n) * 3.4));
  }
  void main() {
    vec2 u = vUv * 2.0 - 1.0; float dz = 2.3 / float(PASSOS), T = 1.0, E = 0.0, Q = 0.0, L = 0.0;
    vec3 p = vec3(u, 1.15);
    float frio = smoothstep(-0.12, 0.74, t), fim = 1.0 - smoothstep(0.56, 0.86, t);
    for (int i = 0; i < PASSOS; i++) {
      vec2 d = meio(p, true);
      if (d.x > 0.004) {
        float a = 1.0 - exp(-d.x * dz * 9.0), dentro = 1.0 - sat(length(p) / raio());
        // Quente por inteiro no começo; depois só nos vincos e no miolo, até apagar
        float h = sat(1.08 - frio * 1.72 + d.y * (0.30 + 1.15 * frio) + dentro * 0.62) * fim; h *= h;
        E += T * a * h; Q += T * a * h * h;
        float o = meio(p + vec3(0.05, 0.16, 0.05), false).x * 0.5 + meio(p + vec3(0.12, 0.42, 0.12), false).x * 0.7; L += T * a * exp(-o * 2.1);
        T *= 1.0 - a; if (T < 0.012) break;
      }
      p.z -= dz;
    }
    float b = smoothstep(1.0, 0.88, abs(u.x)) * smoothstep(1.0, 0.88, abs(u.y)), some = 1.0 - smoothstep(0.80, 1.0, t);
    gl_FragColor = vec4(sqrt(sat(E)), L, sqrt(sat(Q)), 1.0 - T) * b * some;
  }`;

export class Fogareu {
  // pai: grupo sem transformação própria, em metros do mundo
  constructor(g, pai) {
    this.g = g;
    this.pai = pai;
    this.L = [];
    this.it = this.build();
  }
  *build() {
    const g = this.g, q = g.quality, C = [128, 128, 160][q], r = g.eng.renderer;
    const cru = makeRT(C * N, C * N, { type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter });
    const u = { uN3: g.sky.u.uN3, t: { value: 0 } }, p = new Pass(ASSA.replaceAll('PASSOS', String([32, 36, 44][q])), u);
    for (let i = 0; i < QUADROS; i++) {
      u.t.value = i / (QUADROS - 1);
      cru.viewport.set((i % N) * C, Math.floor(i / N) * C, C, C);
      cru.scissor.copy(cru.viewport);
      cru.scissorTest = true;
      p.render(r, cru);
      r.setRenderTarget(null);
      if (i % 4 === 3) yield;
    }
    p.dispose();
    const rt = (this.rt = makeRT(C * N, C * N, { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true })), a = new Pass(ALISA, { tA: { value: cru.texture }, px: { value: 1 / (C * N) } });
    a.render(r, rt);
    r.setRenderTarget(null);
    a.dispose();
    cru.dispose();
    yield;
    const geo = new InstancedBufferGeometry(), at = (k) => {
      const a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage);
      geo.setAttribute(k, a);
      return a;
    };
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = at('aP');
    this.aQ = at('aQ');
    this.aV = at('aV');
    geo.instanceCount = 0;
    const m = (this.mat = makeMat({
      name: 'fogareu', noNormal: true, unlit: true, noSea: true, noFog: true, shadow: false, transparent: true, blending: CustomBlending, uniforms: { uAt: { value: rt.texture }, uFg: { value: (this.luz = new Vector4()) } },
      varyings: 'varying vec4 vU; varying vec3 vK;\n', vpars: 'attribute vec4 aP, aQ, aV; uniform vec4 uFg;\n', fpars: 'uniform sampler2D uAt;\n',
      // aP: centro e raio; aQ: instante (0..63), opacidade, calor, giro; aV: rumo em que a labareda se estica
      vert: /* glsl */ `
        vec3 f = uCam - aP.xyz; float d = length(f); f /= max(d, 0.01); vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), f)), Up = cross(f, R); float c = cos(aQ.w), s = sin(aQ.w); vec3 X = R * c + Up * s, Y = Up * c - R * s;
        vec3 e = aV.xyz - f * dot(aV.xyz, f); float l = length(e), k = 1.0 + aV.w * l; if (aV.w > 0.01 && l > 0.05) { X = e / l; Y = cross(f, X); }
        // A folha avança um pouco para a câmera: assim o fogo cobre a peça que queima em vez de ser cortado por ela
        float pu = min(aP.w * 0.45, d * 0.3); wp = aP.xyz + f * pu + (X * pos.x * k + Y * pos.y) * aP.w * (d - pu) / d; wn = vec3(0.0, 1.0, 0.0); vec3 df = aP.xyz - uFg.xyz;
        vec2 q = (pos.xy * vec2(sign(aQ.z), 1.0) * 0.5 + 0.5); vU.xy = q; float i = floor(aQ.x); vU.z = i; vU.w = aQ.x - i; vK = vec3(aQ.y * smoothstep(0.25, 1.0, d / aP.w), abs(aQ.z), uFg.w / (1.0 + dot(df, df) * 0.035));`,
      frag: /* glsl */ `
        // O número do quadro chega interpolado: sem arredondar, 8 vira 7,9999 em alguns pontos e a imagem pontilha
        float i = floor(vU.z + 0.5), j = min(i + 1.0, 63.0); vec2 a = vec2(mod(i, 8.0), floor((i + 0.5) / 8.0)), b = vec2(mod(j, 8.0), floor((j + 0.5) / 8.0));
        vec4 c = mix(texture(uAt, (a + vU.xy) / 8.0), texture(uAt, (b + vU.xy) / 8.0), vU.w); float al = c.a * vK.x; if (al < 0.004) discard;
        float E = c.r * c.r, Q = c.b * c.b;
        vec3 fogo = (vec3(1.0, 0.115, 0.006) * E * 0.50 + vec3(1.0, 0.30, 0.026) * E * E * 1.15 + vec3(1.0, 0.58, 0.14) * Q * Q * 1.5) * vK.y;
        vec3 fum = vec3(0.040, 0.036, 0.034) * (ambient(vec3(0.0, 1.0, 0.0)) * uAmbK * (0.35 + c.g * 1.3) + uSunCol * c.g * 0.55) * 2.6 * c.a;
        // O fogo acende a fumaça por baixo e pelos vincos
        fum += vec3(1.0, 0.30, 0.055) * vK.z * (1.15 - 0.85 * c.g) * c.a * 0.20;
        // Onde está quente o fogo brilha por cima do que há atrás; onde esfriou, a fumaça tapa
        s.emis = (fogo + fum) * vK.x; s.alpha = al * (1.0 - 0.55 * E);`,
    }));
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.premultipliedAlpha = true;
    this.mesh = new Mesh(geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.PARTICULA + 0.1;
    this.pai.add(this.mesh);
  }
  // o: s0, s1 raio no começo e no fim; vida (s); q0, q1 trecho da explosão que ela mostra (0 clarão, 1 fumaça desfeita);
  // calor; a opacidade; freio do ar; sobe (m/s²); est quanto se estica no rumo da velocidade; atraso (s) até acender, e preso()
  // diz onde ela está enquanto isso; idade (s): já nasceu há esse tempo, em x, y, z, e veio andando
  solta(x, y, z, vx, vy, vz, o = {}) {
    if (this.L.length >= MAX) this.L.splice(this.L.reduce((m, p, i, L) => (p.t / p.vida > L[m].t / L[m].vida ? i : m), 0), 1);
    const p = { s0: 0.6, s1: 2.4, vida: 1.2, q0: 0, q1: 1, calor: 1, a: 1, freio: 1.6, sobe: 1.2, est: 0, atraso: 0, idade: 0, ...o, x, y, z, vx, vy, vz, gira: (Math.random() - 0.5) * 0.8, dg: (Math.random() - 0.5) * 0.5, lado: Math.random() < 0.5 ? -1 : 1 };
    p.t = p.idade - p.atraso;
    if (p.idade) {
      const f = p.freio, e = Math.exp(-f * p.idade), k = f > 1e-3 ? (1 - e) / f : p.idade;
      p.x += vx * k;
      p.y += vy * k + 0.5 * p.sobe * p.idade * p.idade;
      p.z += vz * k;
      p.vx *= e;
      p.vy = vy * e + p.sobe * p.idade;
      p.vz *= e;
    }
    this.L.push(p);
    return p;
  }
  update(dt, cam) {
    const L = this.L, P = this.aP.array, Q = this.aQ.array, V = this.aV.array, c = cam.position;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.vida) {
        L.splice(i, 1);
        continue;
      }
      if (p.t <= 0) {
        // Ainda não acendeu: acompanha de onde vai nascer
        if (p.preso) [p.x, p.y, p.z] = p.preso();
        continue;
      }
      const fr = Math.exp(-p.freio * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= fr;
      p.vy = p.vy * fr + p.sobe * dt;
      p.vz *= fr;
      p.d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
    }
    const A = L.filter((p) => p.t > 0).sort((a, b) => b.d - a.d);
    A.forEach((p, i) => {
      const u = p.t / p.vida, s = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2.2), sp = Math.hypot(p.vx, p.vy, p.vz);
      P.set([p.x, p.y, p.z, s], i * 4);
      Q.set([(p.q0 + (p.q1 - p.q0) * u) * (QUADROS - 1.001), p.a * Math.min(1, p.t * 30) * (1 - Math.max(0, u - 0.8) * 5 * (p.q1 < 0.95 ? 1 : 0)), p.calor * p.lado, p.gira + p.dg * p.t], i * 4);
      if (p.est && sp > 0.1) V.set([p.vx / sp, p.vy / sp, p.vz / sp, p.est * Math.min(1, sp / 12)], i * 4);
      else V.set([0, 0, 0, 0], i * 4);
    });
    this.aP.needsUpdate = this.aQ.needsUpdate = this.aV.needsUpdate = true;
    this.mesh.geometry.instanceCount = A.length;
    this.mesh.visible = A.length > 0;
  }
  limpa() {
    this.L.length = 0;
  }
  dispose() {
    this.pai.remove(this.mesh);
    this.mesh?.geometry.dispose();
    if (this.mat) dropMat(this.mat);
    this.rt?.dispose();
  }
}
