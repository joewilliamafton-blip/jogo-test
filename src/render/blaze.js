// Fogo arrastado pela velocidade e o rastro de fumaça que ele deixa: turbina em chamas, destroços caindo.
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, AddEquation, Vector3 } from 'three';
import { makeMat } from './materials.js';
import { ORDER } from './order.js';
import { Rng } from '../utils/noise.js';

const SOFT = { transparent: true, blending: CustomBlending, side: DoubleSide, noFlip: true, noNormal: true, noSea: true, shadow: false, unlit: true, noFog: true };
const premul = (m) => {
  m.blendEquation = AddEquation;
  m.blendSrc = OneFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  m.premultipliedAlpha = true;
  return m;
};

// Labaredas: tiras viradas para a câmera ao longo de −z local. n tiras em volta de um anel de raio r; len e w em metros.
// userData.u: uK força 0..1, uL comprimento e largura
export function blazeMesh({ n = 9, r = 0.6, len = 6, w = 1.1, seg = 7, seed = 3 } = {}) {
  const g = new InstancedBufferGeometry(), p = [], ix = [], R = new Rng(seed), F = [], G = [];
  for (let j = 0; j <= seg; j++) p.push(-1, j / seg, 0, 1, j / seg, 0);
  for (let j = 0; j < seg; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2);
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(ix);
  for (let i = 0; i < n; i++) {
    const nucleo = i < n * 0.3; // as do meio são mais longas e vão atrás do escape
    F.push((i / n) * 6.283 + R.range(-0.3, 0.3), nucleo ? r * 0.25 : r * R.range(0.8, 1.05), nucleo ? R.range(0.85, 1.1) : R.range(0.45, 0.85), R.next());
    G.push(nucleo ? R.range(0.95, 1.2) : R.range(0.55, 0.9), nucleo ? -0.6 : R.range(-0.4, 0.9), R.range(0.8, 1.25), 0);
  }
  g.setAttribute('aF', new InstancedBufferAttribute(new Float32Array(F), 4));
  g.setAttribute('aG', new InstancedBufferAttribute(new Float32Array(G), 4));
  g.instanceCount = n;
  const u = { uK: { value: 1 }, uL: { value: new Vector3(len, w, 1) } };
  const m = new Mesh(g, premul(makeMat({
    name: 'labareda', ...SOFT, uniforms: u, varyings: 'varying vec4 vF;\n', vpars: 'attribute vec4 aF, aG; uniform vec3 uL; uniform float uK;\n', fpars: 'uniform float uK; uniform vec3 uL;\n',
    vert: /* glsl */ `
      float t = pos.y, T = uTime * aG.z, L = uL.x * aF.z * (0.55 + 0.45 * uK) * (0.88 + 0.12 * sin(T * 11.0 + aF.w * 50.0)), W = uL.y * aG.x;
      vec3 c = vec3(cos(aF.x) * aF.y, sin(aF.x) * aF.y, aG.y - L * t);
      c.xy *= 1.0 - 0.45 * t; c.xy += vec2(sin(T * 15.0 + aF.w * 40.0 - t * 6.0), cos(T * 12.0 + aF.w * 23.0 - t * 5.0)) * 0.16 * W * t; c.y += 0.10 * W * t;
      vec3 P = (M * vec4(c, 1.0)).xyz, ax = normalize(mat3(M) * vec3(0.0, 0.0, -1.0)), sd = cross(ax, uCam - P); sd /= max(length(sd), 0.02);
      wp = P + sd * pos.x * W * (0.42 + 0.70 * smoothstep(0.0, 0.3, t)); wn = vec3(0.0, 1.0, 0.0); vF = vec4(pos.x, t, aF.w, aG.z);`,
    frag: /* glsl */ `
      float x = vF.x, y = vF.y, sd = vF.z, T = uTime * vF.w;
      float a = texture(uNoise, vec2(x * 0.13 + sd, y * 0.42 - T * 0.85)).r, b = texture(uNoise, vec2(x * 0.27 - sd * 1.7, y * 0.85 - T * 1.5)).g, c = texture(uNoise, vec2(x * 0.55 + sd * 2.3, y * 1.7 - T * 2.3)).r;
      float q = x + ((a - 0.5) * 1.9 + (b - 0.5) * 0.9) * (0.15 + y);
      float f = 1.0 - abs(q) / (0.80 - 0.30 * y) + (b - 0.52) * 2.0 * (0.30 + y) + (c - 0.5) * 1.5 * (0.25 + y) - y * y * 0.95;
      f *= smoothstep(1.0, 0.7, abs(x)) * smoothstep(1.0, 0.72, y) * smoothstep(0.0, 0.04, y);
      float al = smoothstep(0.03, 0.42, f) * uK; if (al < 0.004) discard;
      vec3 cor = mix(vec3(0.75, 0.055, 0.004), vec3(1.0, 0.34, 0.035), smoothstep(0.05, 0.42, f)); cor = mix(cor, vec3(1.0, 0.74, 0.28), smoothstep(0.45, 1.15, f - y * 0.25));
      s.emis = cor * mix(0.9, 3.6, smoothstep(0.1, 1.05, f)) * al * uL.z; s.alpha = al * 0.42;`,
  })));
  m.renderOrder = ORDER.PARTICULA + 0.2;
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.userData.u = u;
  return m;
}

const _t = new Vector3(), _s = new Vector3(), _c = new Vector3();
// Rastro de fumaça: fita no espaço do mundo que nasce em um ponto, freia no ar, sobe e se abre.
// o: { n pontos, passo (s), vida (s), w0, abre (m/s), sobe, k densidade }
export class Trail {
  constructor(scene, o = {}) {
    Object.assign(this, { n: 48, passo: 0.09, vida: 4.2, w0: 0.7, abre: 1.9, sobe: 0.9, k: 1, freio: 1.5, scene, ...o });
    this.q = [];
    this.acc = 0;
    const N = this.n * 2, geo = (this.geo = new BufferGeometry()), i = [];
    this.pa = new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
    this.sa = new BufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage);
    geo.setAttribute('position', this.pa);
    geo.setAttribute('aS', this.sa);
    for (let a = 0; a < this.n - 1; a++) i.push(a * 2, a * 2 + 1, a * 2 + 3, a * 2, a * 2 + 3, a * 2 + 2);
    geo.setIndex(i);
    this.u = { uK: { value: this.k }, uG: { value: new Vector3(2.2, 0.62, 0.10) } }; // uG: clarão do fogo na fumaça nova
    this.mesh = new Mesh(geo, premul(makeMat({
      name: 'rastro-fumaca', ...SOFT, uniforms: this.u, varyings: 'varying vec4 vS;\n', vpars: 'attribute vec4 aS;\n', fpars: 'uniform float uK; uniform vec3 uG;\n',
      vert: 'wp = pos; wn = vec3(0.0, 1.0, 0.0); vS = aS;',
      frag: /* glsl */ `
        float x = vS.x, id = vS.y, l = vS.z;
        // l conta pontos da fita, a uns sete metros um do outro: o ruído precisa correr depressa ao longo dela para virar rolos de fumaça, e não riscos
        float a = texture(uNoise, vec2(x * 0.13 + l * 0.05, l * 0.24 - id * 0.10)).r, b = texture(uNoise, vec2(x * 0.30 - l * 0.07, l * 0.55 - id * 0.22)).g, c = texture(uNoise, vec2(x * 0.62 + 0.3, l * 1.25 + id * 0.3)).r;
        float e = 1.0 - abs(x + (a - 0.5) * 0.9), f = e * 1.30 + (a - 0.5) * 1.3 + (b - 0.5) * 1.1 + (c - 0.5) * 0.5;
        float al = smoothstep(0.18, 0.95, f) * smoothstep(1.0, 0.8, abs(x)) * (1.0 - smoothstep(0.35, 1.0, id)) * smoothstep(0.0, 0.02, id) * vS.w * uK; al = min(al, 0.93); if (al < 0.004) discard;
        vec3 cor = vec3(0.034, 0.031, 0.030) * (0.55 + 0.9 * b) * (uAmb[2] * 1.4 + uAmb[3] + uSunCol * (0.25 + 0.35 * a)) * 3.0;
        float br = smoothstep(0.30, 0.95, f + (b - 0.5) * 0.8);
        cor += uG * (exp(-id * 115.0) * (0.35 + 1.5 * b * b) + 0.020 * exp(-id * 24.0) * br * b) * (0.74 + 0.26 * sin(uTime * 31.0 + l));
        s.emis = cor * al; s.alpha = al;`,
    })));
    this.mesh.renderOrder = ORDER.PLUMA + 0.5;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.userData.cena = true;
    scene.add(this.mesh);
  }
  // x, y, z: onde nasce agora; v: velocidade herdada; on: ainda sai fumaça
  update(dt, x, y, z, v, on, cam) {
    const Q = this.q, fr = Math.exp(-this.freio * dt);
    for (const p of Q) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += (p.vy + this.sobe) * dt;
      p.z += p.vz * dt;
      p.vx *= fr;
      p.vy *= fr;
      p.vz *= fr;
    }
    while (Q.length && Q[Q.length - 1].t > this.vida) Q.pop();
    this.acc += dt;
    if (on && (this.acc >= this.passo || !Q.length)) {
      this.acc = 0;
      const s = this.len = (this.len || 0) + 1;
      Q.unshift({ x, y, z, vx: v.x * 0.30 + Math.sin(s * 1.7) * 0.8, vy: v.y * 0.30 + Math.sin(s * 2.3) * 0.7, vz: v.z * 0.30 + Math.cos(s * 1.3) * 0.8, t: 0, l: s });
      if (Q.length > this.n - 1) Q.pop();
    }
    const m = Q.length + (on ? 1 : 0);
    this.mesh.visible = m > 2;
    if (m <= 2) return;
    const L = on ? [{ x, y, z, t: 0, l: this.len + this.acc / this.passo }, ...Q] : Q, P = this.pa.array, A = this.sa.array;
    for (let i = 0; i < this.n; i++) {
      const q = L[Math.min(i, m - 1)], a = L[Math.max(0, Math.min(i, m - 1) - 1)], b = L[Math.min(i + 1, m - 1)];
      _t.set(a.x - b.x, a.y - b.y, a.z - b.z);
      _c.set(cam.x - q.x, cam.y - q.y, cam.z - q.z);
      _s.crossVectors(_t, _c);
      const l = _s.length();
      _s.multiplyScalar(l > 1e-4 ? (this.w0 + this.abre * q.t) / l : 0);
      const k = i >= m ? 0 : on ? 1 : Math.min(1, i / 2);
      for (const s of [0, 1]) {
        const o = i * 2 + s, d = s ? 1 : -1;
        P[o * 3] = q.x + _s.x * d;
        P[o * 3 + 1] = q.y + _s.y * d;
        P[o * 3 + 2] = q.z + _s.z * d;
        A[o * 4] = d;
        A[o * 4 + 1] = q.t / this.vida;
        A[o * 4 + 2] = q.l;
        A[o * 4 + 3] = k;
      }
    }
    this.pa.needsUpdate = this.sa.needsUpdate = true;
  }
  // Rastro já formado no primeiro quadro de um plano. f(s) = [x, y, z] do ponto de saída há s segundos
  enche(f) {
    const Q = this.q, n = Math.min(this.n - 1, Math.floor(this.vida / this.passo)), base = this.len || 0;
    Q.length = 0;
    for (let i = 1; i <= n; i++) {
      const s = i * this.passo, a = f(s - 0.05), b = f(s + 0.05), l = base + n - i + 1, fr = Math.exp(-this.freio * s), k = (1 - fr) / this.freio;
      const v = [0, 1, 2].map((e) => ((a[e] - b[e]) / 0.1) * 0.30 + Math.sin(l * [1.7, 2.3, 1.3][e] + (e === 2 ? 1.57 : 0)) * 0.8), p = f(s);
      Q.push({ x: p[0] + v[0] * k, y: p[1] + v[1] * k + this.sobe * s, z: p[2] + v[2] * k, vx: v[0] * fr, vy: v[1] * fr, vz: v[2] * fr, t: s, l });
    }
    this.len = base + n;
    this.acc = 0;
  }
  // Recomeça do zero: a câmera cortou para outro lugar
  clear() {
    this.q.length = 0;
    this.acc = 0;
    this.mesh.visible = false;
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.geo.dispose();
  }
}
