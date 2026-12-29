// Partículas calculadas na GPU: cada partícula é lançada uma vez e o movimento é resolvido no vertex shader.
import { ORDER } from '../render/order.js';
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, Mesh, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation, DoubleSide, DynamicDrawUsage } from 'three';
import { makeMat } from '../render/materials.js';
import { U } from '../render/uniforms.js';
import { uvRect } from './foliage-atlas.js';
import { vegU } from './veg-material.js';
import { rnd, TAU } from '../utils/math.js';

const N = 24; // floats por partícula
const quad = () => {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const BLEND = { transparent: true, blending: CustomBlending, side: DoubleSide, noFlip: true, noNormal: true, noSea: true, shadow: false };
const premul = (m) => {
  m.blendEquation = AddEquation;
  m.blendSrc = OneFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  m.premultipliedAlpha = true;
  return m;
};
// Luz simples para fumaça, poeira e gotas
const LIT = /* glsl */ `
vec3 pLight(vec3 p, float back) {
  vec3 l = ambient(vec3(0.0, 1.0, 0.0)) * 0.55 + ambient(normalize(cameraPosition - p)) * 0.45;
  vec4 cv = caveL(p, vec3(0.0));
  l = l * uAmbK * cv.a + cv.rgb;
  l += uSunCol * (0.16 + back * 0.30) * cloudShadow(p) * (buried(p) > 0.5 ? caveSun(p) : 1.0);
  for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 d = uPL[i].xyz - p; float l2 = dot(d, d), w = saturate(1.0 - l2 / (uPL[i].w * uPL[i].w)); l += uPC[i] * w * w / (1.0 + l2 * 0.35) * 0.35; }
  return l;
}
`;
const softFog = `
  vec3 rd = vWP - cameraPosition; float L = length(rd);
  float fk = exp(-uFog.x * exp(-uFog.y * max(cameraPosition.y, 0.0)) * max(L - uFog.z * 0.5, 0.0));
`;

export class Particles {
  constructor(scene, q) {
    this.max = [420, 800, 1200][q];
    this.a = new Float32Array(this.max * N);
    for (let i = 0; i < this.max; i++) this.a[i * N + 7] = -1;
    const g = quad(), ib = (this.ib = new InstancedInterleavedBuffer(this.a, N, 1));
    ib.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 6; i++) g.setAttribute('i' + i, new InterleavedBufferAttribute(ib, 4, i * 4));
    g.instanceCount = this.max;
    const m = premul(makeMat({
      name: 'particulas', ...BLEND,
      varyings: 'varying vec2 vUv; varying vec4 vC; varying vec2 vK;',
      vpars: 'attribute vec4 i0, i1, i2, i3, i4, i5;',
      vert: /* glsl */ `
        float t = uTime - i0.w, L = i1.w; vec4 flags = i5;
        float k = i2.w, tt = min(t, flags.z);
        float f = k > 0.01 ? (1.0 - exp(-k * tt)) / k : tt, f2 = k > 0.01 ? (tt - f) / k : 0.5 * tt * tt;
        float ty = floor(flags.w + 0.001), wnd = fract(flags.w) * 10.0;
        vec3 c = i0.xyz + i1.xyz * f; c.y -= i2.z * f2;
        c.xz += uWind.xy * (0.12 + uWind.z) * wnd * (tt - f * 0.5);
        float u = clamp(t / L, 0.0, 1.0), s = mix(i2.x, i2.y, sqrt(u));
        float a = flags.x + flags.y * tt, ca = cos(a), sa = sin(a);
        vec2 q = mat2(ca, sa, -sa, ca) * pos.xy * s;
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (ty > 1.5) { R = vec3(1.0, 0.0, 0.0); Up = vec3(0.0, 0.0, 1.0); }
        wp = c + R * q.x + Up * q.y;
        if (ty > 0.5 && ty < 1.5) {
          vec3 vel = i1.xyz * exp(-k * tt); vel.y -= i2.z * (k > 0.01 ? (1.0 - exp(-k * tt)) / k : tt);
          vec3 ax = normalize(vel + vec3(0.0, 1e-4, 0.0)), sd = normalize(cross(ax, c - uCam));
          wp = c + sd * pos.x * s + ax * pos.y * s * clamp(length(vel) * 0.35, 1.0, 7.0);
        }
        if (t < 0.0 || t > L) wp = vec3(0.0, -9999.0, 0.0);
        wn = vec3(0.0, 1.0, 0.0);
        vUv = i4.xy + (pos.xy + 0.5) * i4.z; vC = i3; vC.a *= smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.55, 1.0, u));
        vK = vec2(i4.w, ty);`,
      fpars: 'uniform sampler2D uFA; uniform float uInt;\n' + LIT,
      frag: /* glsl */ `
        vec4 tx = texture2D(uFA, vUv); float add = vK.x;
        float al = tx.a * vC.a; if (al < 0.004) discard;
        ${softFog}
        vec3 c0 = tx.rgb * tx.rgb * vC.rgb;
        float back = pow(saturate(dot(normalize(rd), uSunDir)), 3.0);
        c0 = add > 1.5 ? c0 * (add - 1.0) * uInt : mix(c0 * pLight(vWP, back), c0 * 3.0, step(0.5, add));
        s.alpha = al * (add > 0.5 ? 0.0 : 1.0); s.emis = c0 * al;`,
      unlit: true,
      post: 'vec3 fc = skyL(normalize(vec3(rd.x, abs(rd.y) * 0.5 + 0.04, rd.z)), 1.5); col = col * fk + fc * s.alpha * (1.0 - fk);',
      noFog: true,
      uniforms: { uFA: vegU.uFA, uInt: (this.uInt = { value: 1 }) },
    }));
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.PARTICULA;
    scene.add(this.mesh);
    this.i = 0;
    this.lo = this.hi = -1;
    this.last = -99;
    this.k = [0.55, 0.8, 1][q];
    this.wrap = false;
  }

  // o: tile, col [r,g,b], a, s0, s1, life, g, drag, add (0 normal, 1 aditivo, >2 brilho), rot, spin, wind 0..9, ground, type (0 sprite, 1 alongado, 2 deitado)
  spawn(x, y, z, vx, vy, vz, o) {
    const a = this.a, i = this.i, p = i * N, uv = (o.uv ??= uvRect(o.tile));
    const life = o.life * rnd(0.75, 1.2), g = o.g ?? 0, k = o.drag ?? 0;
    // Instante de pouso no chão, para lascas e folhas pararem onde caem
    let land = 99;
    if (o.ground !== undefined && g > 0) {
      const h = y - o.ground;
      if (h <= 0) land = 0;
      else {
        let t = 0;
        for (let n = 0; n < 40; n++) {
          t += life / 40;
          const f = k > 0.01 ? (1 - Math.exp(-k * t)) / k : t, f2 = k > 0.01 ? (t - f) / k : 0.5 * t * t;
          if (y + vy * f - g * f2 < o.ground + (o.s0 || 0.05) * 0.3) break;
        }
        land = t;
      }
    }
    const s = rnd(0.75, 1.25);
    a.set([x, y, z, U.uTime.value + (o.delay || 0), vx, vy, vz, life, o.s0 * s, (o.s1 ?? o.s0) * s, g, k, o.col?.[0] ?? 1, o.col?.[1] ?? 1, o.col?.[2] ?? 1, o.a ?? 1, uv[0], uv[1], uv[2] - uv[0], o.add || 0, o.rot ?? rnd(TAU), (o.spin || 0) * rnd(-1, 1), land, (o.type || 0) + Math.min(0.99, (o.wind || 0) / 10)], p);
    this.lo = this.lo < 0 ? i : Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
    this.last = Math.max(this.last, U.uTime.value + life);
    this.i = (i + 1) % this.max;
    if (!this.i) this.wrap = true;
  }
  burst(n, x, y, z, r, v, up, o) {
    n = Math.max(1, Math.round(n * this.k));
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), q = Math.sqrt(Math.random()), s = rnd(0.35, 1) * v;
      this.spawn(x + Math.cos(a) * q * r, y + rnd(-0.3, 0.3) * r, z + Math.sin(a) * q * r, Math.cos(a) * s, rnd(0.4, 1) * up, Math.sin(a) * s, o);
    }
  }
  // Com a pupila aberta no escuro, brasas e vaga-lumes brilham menos para guardar a cor em vez de virar bolas brancas
  update(exposure = 1) {
    this.uInt.value = Math.pow(1 / Math.max(1, exposure), 0.8);
    this.mesh.visible = U.uTime.value < this.last;
    if (this.hi < 0) return;
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(this.lo * N, (this.hi - this.lo + 1) * N);
    this.ib.needsUpdate = true;
    this.lo = this.hi = -1;
  }

  // ---- Efeitos prontos ----
  dust(x, y, z, col, k = 1) {
    this.burst(5 * k, x, y + 0.08, z, 0.15 * k, 0.6 * k, 0.55 * k, { ...FX.dust, col });
  }
  chips(x, y, z, nx, nz, col, n = 9, g = y - 1) {
    n = Math.round(n * this.k);
    for (let i = 0; i < n; i++) this.spawn(x, y, z, nx * rnd(1, 3.4) + rnd(-1.2, 1.2), rnd(0.8, 3.4), nz * rnd(1, 3.4) + rnd(-1.2, 1.2), { ...FX.chip, col, ground: g });
  }
  sparks(x, y, z, nx, nz, n = 8) {
    for (let i = 0; i < n; i++) this.spawn(x, y, z, nx * rnd(1, 4) + rnd(-2, 2), rnd(0.5, 3.6), nz * rnd(1, 4) + rnd(-2, 2), FX.spark);
  }
  splash(x, y, z, k = 1) {
    this.burst(4 + 9 * k, x, y + 0.04, z, 0.12 + 0.35 * k, 0.9 + 1.7 * k, 1.6 + 3.2 * k, { ...FX.drop, ground: y - 0.05 });
    this.burst(1 + 3 * k, x, y + 0.1 + 0.2 * k, z, 0.1 + 0.3 * k, 0.4 + 0.5 * k, 0.8 + 1.4 * k, { ...FX.foam, s0: 0.16 + 0.3 * k, s1: 0.45 + 0.9 * k });
    this.spawn(x, y + 0.03, z, 0, 0, 0, { ...FX.ring, s0: 0.2 + 0.3 * k, s1: 1.1 + 2.4 * k });
  }
  leaves(x, y, z, r, col, n, ground, tile = 'leaf0') {
    this.burst(n, x, y, z, r, 0.8, 0.5, { ...FX.leaf, tile, uv: undefined, col, ground });
  }
  smoke(x, y, z, k = 1, col = [0.5, 0.5, 0.52]) {
    this.spawn(x + rnd(-0.08, 0.08), y, z + rnd(-0.08, 0.08), rnd(-0.1, 0.1), rnd(0.7, 1.1), rnd(-0.1, 0.1), { ...FX.smoke, col, s0: 0.28 * k, s1: 1.7 * k });
  }
}
export const FX = {
  dust: { tile: 'smoke0', s0: 0.18, s1: 0.75, life: 0.9, a: 0.34, drag: 3.2, wind: 2, spin: 1 },
  chip: { tile: 'chip', s0: 0.045, life: 1.7, g: 9.8, drag: 0.4, spin: 14, a: 1 },
  spark: { tile: 'spark', s0: 0.035, s1: 0.012, life: 0.4, g: 9.8, add: 6, type: 1, col: [1, 0.75, 0.4] },
  drop: { tile: 'drop', s0: 0.05, s1: 0.035, life: 0.8, g: 9.8, a: 0.75, type: 1, col: [0.92, 0.97, 1] },
  foam: { tile: 'splash', s0: 0.3, s1: 0.9, life: 0.6, g: 5, drag: 1.5, a: 0.6, col: [0.95, 0.98, 1] },
  kick: { tile: 'smoke0', s0: 0.09, s1: 0.40, life: 1.7, a: 0.21, type: 2, drag: 1.2, col: [0.9, 0.96, 1] },
  ring: { tile: 'ring', s0: 0.3, s1: 1.8, life: 1.3, a: 0.32, type: 2, col: [0.9, 0.96, 1] },
  leaf: { tile: 'leaf0', s0: 0.13, life: 4.2, g: 2.6, drag: 2.0, wind: 3, spin: 4, a: 1 },
  smoke: { tile: 'smoke1', s0: 0.3, s1: 1.7, life: 3.6, drag: 0.55, a: 0.30, wind: 4, spin: 0.5, g: -0.25 },
  flame: { tile: 'flame0', s0: 0.34, s1: 0.08, life: 0.55, drag: 0.8, add: 4, rot: 0, a: 0.85, col: [1, 0.62, 0.26] },
  ember: { tile: 'spark', s0: 0.03, s1: 0.012, life: 1.9, drag: 0.6, add: 7, g: -0.9, wind: 3, col: [1, 0.55, 0.2] },
  bubble: { tile: 'bubble', s0: 0.035, s1: 0.07, life: 1.8, drag: 0.9, g: -1.6, a: 0.7, col: [0.8, 0.95, 1] },
  breath: { tile: 'smoke0', s0: 0.05, s1: 0.32, life: 1.3, drag: 1.6, a: 0.20, wind: 2, col: [0.95, 0.97, 1] },
  firefly: { tile: 'glow', s0: 0.055, s1: 0.055, life: 1.5, drag: 0.2, add: 4, col: [0.75, 1, 0.35], wind: 0 },
  mote: { tile: 'glow', s0: 0.05, s1: 0.03, life: 5, drag: 0.1, add: 3, col: [0.72, 0.42, 1], g: -0.05 },
  petal: { tile: 'petal', s0: 0.07, life: 7, g: 1.1, drag: 1.7, wind: 4, spin: 3, a: 1, col: [1, 0.82, 0.12] },
  feather: { tile: 'feather', s0: 0.14, life: 3.4, g: 2.4, drag: 2.6, wind: 2, spin: 3, a: 1, col: [0.9, 0.88, 0.82] },
  fur: { tile: 'smoke0', s0: 0.12, s1: 0.4, life: 0.5, drag: 4, a: 0.4 },
  mist: { tile: 'smoke0', s0: 0.6, s1: 2.6, life: 2.2, drag: 0.7, a: 0.15, wind: 3, col: [0.94, 0.98, 1] },
  steam: { tile: 'smoke1', s0: 0.4, s1: 2.2, life: 3.0, drag: 0.5, a: 0.16, wind: 3, g: -0.3, col: [0.95, 0.97, 1] },
};

// ---- Chuva, neve e cinza: caixa que acompanha a câmera, sem custo de CPU ----
export class Precipitation {
  constructor(scene, q) {
    const make = (n, snow) => {
      const g = quad();
      g.instanceCount = n;
      const m = premul(makeMat({
        name: snow ? 'neve' : 'chuva', ...BLEND, unlit: true, noFog: true,
        varyings: 'varying vec2 vUv; varying float vA;',
        vpars: 'uniform vec4 uK; uniform vec3 uTile;',
        vert: snow
          ? /* glsl */ `
          float id = float(gl_InstanceID); vec3 h = vec3(h11(id * 1.7 + 0.3), h11(id * 2.3 + 7.1), h11(id * 3.1 + 3.7)), B = vec3(22.0, 13.0, 22.0);
          vec3 c = h * B; float sp = mix(0.9, 1.7, h.z) * uK.z;
          c.y -= uTime * sp; c.xz += uWind.xy * uWind.w * 0.9 + vec2(sin(uTime * 0.9 + id), cos(uTime * 0.7 + id * 1.3)) * 0.45;
          vec3 o = uCam - B * 0.5; c = o + mod(c - o, B);
          float d = length(c - uCam); vA = step(h.x * 0.999, uK.x) * smoothstep(11.0, 7.0, d) * smoothstep(0.4, 1.4, d) * step(uK.w, d) * step(terrainH(c.xz), c.y);
          vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float s = mix(0.028, 0.06, h.y) * uK.y; wp = c + (R * pos.x + Up * pos.y) * s; if (vA < 0.01) wp = vec3(0.0, -9999.0, 0.0);
          wn = vec3(0.0, 1.0, 0.0); vUv = uTile.xy + (pos.xy + 0.5) * uTile.z;`
          : /* glsl */ `
          float id = float(gl_InstanceID); vec3 h = vec3(h11(id * 1.7 + 0.3), h11(id * 2.3 + 7.1), h11(id * 3.1 + 3.7)), B = vec3(20.0, 14.0, 20.0);
          vec3 vel = vec3(uWind.x * uWind.z * 5.0, -mix(11.0, 14.0, h.z), uWind.y * uWind.z * 5.0);
          vec3 c = h * B; c.y += vel.y * uTime; c.xz += uWind.xy * uWind.w * 2.2;
          vec3 o = uCam - B * 0.5; c = o + mod(c - o, B);
          float d = length(c.xz - uCam.xz), g = terrainH(c.xz);
          vA = step(h.x * 0.999, uK.x) * smoothstep(10.0, 6.0, d) * smoothstep(0.3, 1.2, d) * step(uK.w, d) * step(max(g, 0.0), c.y);
          vec3 ax = normalize(vel), sd = normalize(cross(ax, c - uCam));
          wp = c + sd * pos.x * 0.014 + ax * pos.y * mix(0.45, 0.8, h.y); if (vA < 0.01) wp = vec3(0.0, -9999.0, 0.0);
          wn = vec3(0.0, 1.0, 0.0); vUv = pos.xy + 0.5;`,
        fpars: LIT + 'uniform sampler2D uFA; uniform vec3 uTint;',
        frag: snow
          ? `vec4 tx = texture2D(uFA, vUv); float al = tx.a * vA * 0.85; if (al < 0.01) discard; s.emis = uTint * pLight(vWP, 0.1) * 1.3 * al; s.alpha = al;`
          : `float al = (1.0 - abs(vUv.x * 2.0 - 1.0)) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * vA * 0.42; s.emis = (skyL(vec3(0.0, 1.0, 0.0), 4.0) * 0.8 + pLight(vWP, 0.0) * 0.35) * al; s.alpha = al * 0.55;`,
        uniforms: { uFA: vegU.uFA, uK: { value: [0, 1, 1, 0] }, uTile: { value: [0, 0, 1] }, uTint: { value: [1, 1, 1] } },
      }));
      const me = new Mesh(g, m);
      me.frustumCulled = false;
      me.matrixAutoUpdate = false;
      me.renderOrder = ORDER.CHUVA;
      me.visible = false;
      scene.add(me);
      return me;
    };
    this.rain = make([700, 1300, 2000][q], false);
    this.snow = make([500, 900, 1400][q], true);
    this.dry = 0;
    // Anéis das gotas no chão perto do jogador
    this.acc = 0;
  }
  // w: { rain, snow, ash } 0..1; dry: raio seco (abrigo)
  update(dt, w, dry, parts, p, world) {
    const r = this.rain, s = this.snow, sn = Math.max(w.snow, w.ash);
    this.dry += (dry - this.dry) * Math.min(1, dt * 4);
    r.visible = w.rain > 0.02 && this.dry < 12;
    r.material.uniforms.uK.value = [w.rain, 1, 1, this.dry];
    s.visible = sn > 0.02 && this.dry < 10;
    const ash = w.ash > w.snow, u = uvRect(ash ? 'smoke0' : 'flake');
    s.material.uniforms.uK.value = [sn, ash ? 0.8 : 1, ash ? 0.5 : 1, this.dry];
    s.material.uniforms.uTile.value = [u[0], u[1], u[2] - u[0]];
    s.material.uniforms.uTint.value = ash ? [0.16, 0.15, 0.15] : [1, 1, 1];
    if (w.rain > 0.1 && dry < 2) {
      this.acc += dt * w.rain * 60 * parts.k;
      while (this.acc > 1) {
        this.acc--;
        const a = rnd(TAU), d = Math.sqrt(Math.random()) * 7, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, wl = world.waterLevel(x, z), g = world.heightAt(x, z), y = Math.max(wl, g);
        if (Math.abs(y - p.y) > 6) continue;
        parts.spawn(x, y + 0.025, z, 0, 0, 0, wl > g ? RIPPLE : SPLAT);
      }
    }
  }
}
const RIPPLE = { tile: 'ring', s0: 0.05, s1: 0.42, life: 0.6, a: 0.42, type: 2, col: [0.95, 0.98, 1] };
const SPLAT = { tile: 'splash', s0: 0.05, s1: 0.16, life: 0.22, a: 0.45, rot: 0, col: [0.95, 0.98, 1] };

// ---- Coluna de fumaça do vulcão ----
export class VolcanoSmoke {
  constructor(scene, x, y, z, q) {
    const g = quad(), n = (g.instanceCount = [34, 48, 64][q]);
    const m = premul(makeMat({
      name: 'coluna-vulcao', ...BLEND, unlit: true, noFog: true,
      varyings: 'varying vec2 vUv; varying vec2 vQ; varying vec4 vK;',
      vpars: 'uniform vec3 uO; uniform float uN; uniform vec4 uTa; uniform float uPow;',
      vert: /* glsl */ `
        float id = float(gl_InstanceID), h1 = h11(id * 3.17 + 0.7), h2 = h11(id * 1.93 + 4.1), h3 = h11(id * 5.71 + 2.2);
        float t = fract(uTime / 74.0 + id / uN), h = 330.0 * pow(t, 0.62);
        vec3 c = uO; c.y += h; float bend = pow(t, 1.35);
        c.xz += uWind.xy * bend * (150.0 + 330.0 * uWind.z) + (vec2(h1, h2) - 0.5) * (16.0 + 120.0 * t);
        float s = mix(26.0, 190.0, pow(t, 0.8)) * mix(0.8, 1.25, h3) * mix(0.8, 1.15, uPow), a = h1 * 6.28 + t * 2.2 * (h2 - 0.5), ca = cos(a), sa = sin(a);
        vec2 q = mat2(ca, sa, -sa, ca) * pos.xy;
        vec3 f = normalize(c - uCam), R = normalize(cross(f, vec3(0.0, 1.0, 0.0))), Up = cross(R, f);
        wp = c + (R * q.x + Up * q.y) * s; wn = vec3(0.0, 1.0, 0.0);
        vUv = (h3 > 0.5 ? uTa.xy : uTa.zw) + (pos.xy + 0.5) * ${(1 / 8 - 0.0024).toFixed(5)}; vQ = q * 2.0;
        vK = vec4(t, smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.62, 1.0, t)), 1.0 - smoothstep(0.0, 0.16, t), h2);`,
      fpars: 'uniform sampler2D uFA; uniform float uPow;',
      frag: /* glsl */ `
        vec4 tx = texture2D(uFA, vUv); float al = tx.a * vK.y * mix(0.5, 0.85, uPow); if (al < 0.004) discard;
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 n = normalize(R * vQ.x + Up * vQ.y + V * 0.7);
        float l = saturate(dot(n, uSunDir) * 0.6 + 0.4);
        vec3 c0 = mix(vec3(0.16, 0.145, 0.14), vec3(0.42, 0.40, 0.39), vK.x) * mix(0.8, 1.15, vK.w);
        vec3 lit = c0 * (ambient(n) * 1.1 + uSunCol * l * 0.30) + vec3(1.6, 0.36, 0.06) * vK.z * vK.z * saturate(0.6 - vQ.y * 0.6) * uPow;
        vec3 rd = vWP - cameraPosition; float L = length(rd); rd /= L;
        vec3 T = exp(-vec3(0.55, 1.05, 2.1) * L * uFog.w - uFog.x * L * 0.35);
        lit = lit * T + skyL(normalize(vec3(rd.x, abs(rd.y) * 0.6 + 0.05, rd.z)), 1.0) * (1.0 - T);
        s.emis = lit * al; s.alpha = al;`,
      uniforms: { uFA: vegU.uFA, uO: { value: [x, y, z] }, uN: { value: n }, uTa: { value: [...uvRect('smoke0').slice(0, 2), ...uvRect('smoke1').slice(0, 2)] }, uPow: { value: 0.6 } },
    }));
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.PLUMA;
    scene.add(this.mesh);
    this.u = m.uniforms;
  }
}
