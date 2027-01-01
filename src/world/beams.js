// Luz que se enxerga no ar: fachos do farol e do holofote, e a coluna violeta do altar.
import { ORDER } from '../render/order.js';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, Vector3 } from 'three';
import { makeMat } from '../render/materials.js';

// Cone fino ao longo de +z: a borda some pela inclinação da parede em relação ao olhar, então nunca aparece um contorno
function cone(len, r0, r1, seg = 20, rings = 14) {
  const p = [], n = [], u = [], i = [], sl = (r1 - r0) / len, k = Math.hypot(1, sl);
  for (let j = 0; j <= rings; j++) {
    const t = (j / rings) ** 1.6, r = r0 + (r1 - r0) * t;
    for (let a = 0; a <= seg; a++) {
      const q = (a / seg) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
      p.push(c * r, s * r, t * len);
      n.push(c / k, s / k, -sl / k);
      u.push(a / seg, t);
    }
  }
  for (let j = 0; j < rings; j++) for (let a = 0; a < seg; a++) {
    const b = j * (seg + 1) + a, d = b + seg + 1;
    i.push(b, d, b + 1, b + 1, d, d + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2));
  g.setIndex(i);
  return g;
}
export function beamMesh({ len = 460, half = 0.022, r0 = 0.3, col = [1, 0.86, 0.6], seg, fade = 1.6 } = {}) {
  const u = { uK: { value: 0 }, uC: { value: new Vector3(...col) }, uL: { value: new Vector3(len, fade, 2) } }; // z = fração do facho até bater em alguma coisa
  const m = new Mesh(cone(len, r0, r0 + len * half, seg), makeMat({
    name: 'facho', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, noFlip: true, unlit: true, noFog: true, noSea: true, shadow: false,
    uniforms: u, varyings: 'varying vec2 vUv;\n', fpars: 'uniform float uK; uniform vec3 uC, uL;\n',
    vert: 'vUv = uv; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    frag: /* glsl */ `
      float d = distance(cameraPosition, vWP), t = vUv.y;
      float ed = abs(dot(ng, V)); ed = ed * ed * (3.0 - 2.0 * ed);
      float mist = 0.55 + 0.9 * texture(uNoise, vWP.xz * 0.011 + vWP.y * 0.02 + uTime * 0.006).b;
      float k = uK * pow(1.0 - t, uL.y) * mix(1.0, 0.28, smoothstep(0.0, 0.4, t)) * (1.0 - smoothstep(uL.z - 0.02, uL.z, t)) * ed * mist * smoothstep(1.0, 34.0, d) * exp(-d * 0.0007);
      s.emis = uC; s.alpha = clamp(k, 0.0, 1.0);`,
  }));
  m.renderOrder = ORDER.FACHO;
  m.frustumCulled = false;
  m.visible = false;
  m.userData.u = u;
  return m;
}
// Clarão do altar: coluna que nasce no pedestal e se desfaz no alto
export function columnMesh() {
  const u = { uK: { value: 0 } }, g = cone(420, 2.6, 15, 24, 18);
  g.rotateX(-Math.PI / 2);
  const m = new Mesh(g, makeMat({
    name: 'coluna', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, noFlip: true, unlit: true, noFog: true, noSea: true, shadow: false,
    uniforms: u, varyings: 'varying vec2 vUv;\n', fpars: 'uniform float uK;\n',
    vert: 'vUv = uv; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    frag: /* glsl */ `
      float ed = abs(dot(normalize(vec3(ng.x, 0.0, ng.z)), normalize(vec3(V.x, 0.0, V.z)))), t = vUv.y;
      float n = texture(uNoise, vec2(vUv.x * 2.0, t * 2.4 - uTime * 0.35)).r, f = texture(uNoise, vec2(vUv.x * 5.0 + 0.3, t * 6.0 - uTime * 0.8)).g;
      float k = uK * pow(1.0 - t, 1.5) * smoothstep(0.0, 0.004, t) * ed * ed * ed * (0.25 + 2.4 * n * f);
      s.emis = mix(vec3(0.62, 0.20, 1.35), vec3(1.25, 0.85, 1.9), pow(ed, 9.0) * (1.0 - t)); s.alpha = clamp(k, 0.0, 1.0);`,
  }));
  m.renderOrder = ORDER.FACHO;
  m.frustumCulled = false;
  m.visible = false;
  m.userData.u = u;
  return m;
}
// Pontos de luz que continuam visíveis a centenas de metros: cada um é um disco macio virado para a câmera, com tamanho mínimo na tela.
// L: [{ p: [x,y,z], c: [r,g,b], s: raio em metros, w: 1 pisca }]
export function flareMesh(L, k = 1) {
  const p = [], c = [], o = [], i = [];
  L.forEach((l, n) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.push(...l.p);
      c.push(...l.c, l.w || 0);
      o.push(a, b, l.s);
    }
    i.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3);
  });
  const g = new BufferGeometry(), at = (k2, a, n) => g.setAttribute(k2, new BufferAttribute(new Float32Array(a), n));
  at('position', p, 3);
  at('aCol', c, 4);
  at('aOff', o, 3);
  g.setIndex(i);
  const u = { uK: { value: k } };
  const m = new Mesh(g, makeMat({
    name: 'luzinha', noNormal: true, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, noFlip: true, unlit: true, noFog: true, noSea: true, shadow: false,
    uniforms: u, varyings: 'varying vec2 vUv;\nvarying vec3 vC;\n', vpars: 'attribute vec4 aCol; attribute vec3 aOff;', fpars: 'uniform float uK;\n',
    vert: /* glsl */ `
      vec3 c = (M * vec4(pos, 1.0)).xyz; vec3 f = uCam - c; float d = length(f); f /= max(d, 0.001);
      vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), f) + vec3(1e-5, 0.0, 0.0)), Up = cross(f, R);
      float s = max(aOff.z * 3.2, d * 0.0052);
      wp = c + f * min(0.5, d * 0.02) + (R * aOff.x + Up * aOff.y) * s; wn = f;
      vUv = aOff.xy; vC = aCol.rgb * mix(1.0, step(0.5, fract(uTime * 0.7)), aCol.a) * exp(-d * 0.0009);`,
    frag: 'float r = length(vUv), q = saturate(1.0 - r); s.emis = vC; s.alpha = clamp((exp(-r * r * 16.0) + q * q * q * 0.22) * uK, 0.0, 1.0);',
  }));
  m.renderOrder = ORDER.LUZ;
  m.frustumCulled = false;
  m.userData.u = u;
  return m;
}

export const wakeMat = () => makeMat({
  name: 'esteira', noNormal: true, transparent: true, depthWrite: false, side: DoubleSide, noFlip: true, shadow: false, noSea: true, polygonOffset: -6,
  varyings: 'varying vec2 vW;\n', vpars: 'attribute vec2 aW;', vert: 'vW = aW; wp = pos; wn = vec3(0.0, 1.0, 0.0);',
  frag: /* glsl */ `
    float a = texture(uNoise, vWP.xz * 0.13 + uTime * 0.004).b, b = texture(uNoise, vWP.xz * 0.41 - uTime * 0.007).b, e = abs(vW.x);
    float f = smoothstep(0.42, 0.72, a * 0.6 + b * 0.5 + (1.0 - vW.y) * -0.35 + 0.18);
    float sh = smoothstep(1.0, 0.86, e) * (0.35 + 0.65 * smoothstep(0.35, 0.9, e) + 0.6 * smoothstep(0.5, 0.0, e) * vW.y);
    s.alb = vec3(0.86, 0.90, 0.90); s.rough = 0.85; s.alpha = saturate(f * sh * vW.y * 1.25);`,
});

// Esteira de espuma: fita que nasce na popa, se abre e se desfaz por cima das ondas
export class Wake {
  constructor(g, o) {
    this.g = g;
    this.o = o; // { w0, open, life, step }
    this.n = 40;
    this.r = [];
    const geo = (this.geo = new BufferGeometry()), N = this.n * 3, i = [];
    geo.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aW', new BufferAttribute(new Float32Array(N * 2), 2));
    for (let k = 0; k < this.n - 1; k++) for (let s = 0; s < 2; s++) {
      const a = k * 3 + s;
      i.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
    geo.setIndex(i);
    this.mesh = new Mesh(geo, wakeMat());
    this.mesh.renderOrder = ORDER.ESTEIRA;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    g.scene.add(this.mesh);
  }
  update(dt, x, z, v) {
    const R = this.r, o = this.o, h = R[0];
    for (const q of R) q.t += dt;
    if (v > 0.4 && (!h || Math.hypot(h.x - x, h.z - z) > o.step)) {
      R.unshift({ x, z, t: 0, k: Math.min(1, v / o.v) });
      if (R.length > this.n - 1) R.pop();
    }
    while (R.length && R[R.length - 1].t > o.life) R.pop();
    this.mesh.visible = R.length > 2;
    if (!this.mesh.visible) return;
    const P = this.geo.attributes.position, W = this.geo.attributes.aW, L = [{ x, z, t: 0, k: Math.min(1, v / o.v) }, ...R], y = this.g.water;
    for (let i = 0; i < this.n; i++) {
      const q = L[Math.min(i, L.length - 1)], a = L[Math.max(0, Math.min(i, L.length - 1) - 1)], b = L[Math.min(i + 1, L.length - 1)];
      let tx = a.x - b.x, tz = a.z - b.z;
      const l = Math.hypot(tx, tz) || 1, w = o.w0 + o.open * q.t, f = i >= L.length ? 0 : q.k * Math.max(0, 1 - q.t / o.life);
      tx /= l;
      tz /= l;
      for (let s = -1; s <= 1; s++) {
        const X = q.x - tz * w * s, Z = q.z + tx * w * s, j = i * 3 + s + 1;
        P.setXYZ(j, X, y.surface(X, Z) + 0.05, Z);
        W.setXY(j, s, f);
      }
    }
    P.needsUpdate = W.needsUpdate = true;
  }
  clear() {
    this.r.length = 0;
    this.mesh.visible = false;
  }
  dispose() {
    this.g.scene.remove(this.mesh);
    this.geo.dispose();
  }
}
