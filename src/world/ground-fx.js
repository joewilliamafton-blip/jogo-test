// Marcas no chão: campo de grama pisada (recupera sozinho) e pegadas persistentes que o vento e a chuva apagam.
import { UnsignedByteType, RGBAFormat, RGFormat, LinearFilter, Vector4, Vector2, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, DynamicDrawUsage, ShaderMaterial, CustomBlending, MaxEquation, OneFactor, Mesh, Scene, Camera, DoubleSide } from 'three';
import { Pass, makeRT } from '../render/gpu.js';
import { U } from '../render/uniforms.js';

export const PRINT = { BOOT: 0, HOOF: 1, PAW: 2, BIRD: 3, DRAG: 4, BARE: 5, TINY: 6, PNEU: 7, TRILHO: 8 };

export class Trample {
  constructor(renderer, size = 40, res = 256) {
    this.r = renderer;
    this.size = size;
    this.res = res;
    const o = { type: UnsignedByteType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter };
    this.rt = [makeRT(res, res, o), makeRT(res, res, o)];
    this.c = new Vector2(1e9, 0);
    this.acc = 0;
    this.list = [];
    this.st = Array.from({ length: 12 }, () => new Vector4());
    this.dv = Array.from({ length: 12 }, () => new Vector2());
    this.pass = new Pass(
      /* glsl */ `uniform sampler2D uT; uniform vec2 uC, uO; uniform float uS, uD; uniform int uN; uniform vec4 uSt[12]; uniform vec2 uDv[12];
      void main() {
        vec2 u = vUv + uO; vec4 p = texture2D(uT, u); vec2 dir = p.xy * 2.0 - 1.0; float a = max(p.z - uD, 0.0);
        if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) { a = 0.0; dir = vec2(0.0); }
        vec2 w = uC + (vUv - 0.5) * uS;
        for (int i = 0; i < 12; i++) { if (i >= uN) break; vec4 s = uSt[i]; vec2 d = w - s.xy; float l = length(d); float f = smoothstep(s.z, s.z * 0.25, l) * s.w; if (f > a * 0.98) { dir = normalize(d / max(l, 0.02) + uDv[i] * 0.8 + 1e-3); a = f; } }
        gl_FragColor = vec4(dir * 0.5 + 0.5, a, 1.0);
      }`,
      { uT: { value: null }, uC: { value: new Vector2() }, uO: { value: new Vector2() }, uS: { value: size }, uD: { value: 0 }, uN: { value: 0 }, uSt: { value: this.st }, uDv: { value: this.dv } },
    );
    U.uTrample.value = this.rt[0].texture;
    U.uTrampleP.value.set(0, 0, 1 / size, 0);
  }
  // Corpo pressionando a vegetação neste instante
  press(x, z, r, k = 1, vx = 0, vz = 0) {
    if (this.list.length < 12) this.list.push([x, z, r, k, vx, vz]);
  }
  update(dt, x, z) {
    this.acc += dt;
    if (this.acc < 1 / 32) return;
    const t = this.size / this.res, nx = Math.round(x / t / 8) * t * 8, nz = Math.round(z / t / 8) * t * 8, u = this.pass.u;
    u.uT.value = this.rt[0].texture;
    u.uC.value.set(nx, nz);
    u.uO.value.set((nx - this.c.x) / this.size, (nz - this.c.y) / this.size);
    u.uD.value = Math.max(1 / 255, Math.min(0.3, this.acc / 3.6));
    u.uN.value = this.list.length;
    this.list.forEach((s, i) => {
      this.st[i].set(s[0], s[1], s[2], s[3]);
      const l = Math.hypot(s[4], s[5]);
      this.dv[i].set(l > 0.2 ? s[4] / l : 0, l > 0.2 ? s[5] / l : 0);
    });
    this.pass.render(this.r, this.rt[1]);
    this.rt.reverse();
    this.c.set(nx, nz);
    U.uTrample.value = this.rt[0].texture;
    U.uTrampleP.value.set(nx, nz, 1 / this.size, 0);
    this.acc = 0;
    this.list.length = 0;
  }
}

export class Prints {
  constructor(renderer, q) {
    this.r = renderer;
    this.size = [20, 28, 34][q];
    this.res = [512, 1024, 1024][q];
    const o = { type: UnsignedByteType, format: RGFormat, minFilter: LinearFilter, magFilter: LinearFilter };
    this.rt = [makeRT(this.res, this.res, o), makeRT(this.res, this.res, o)];
    for (const t of this.rt) {
      renderer.setRenderTarget(t);
      renderer.setClearColor(0, 0);
      renderer.clear(true, false, false);
    }
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(null);
    this.c = new Vector2(1e9, 0);
    this.t = 0;
    this.q = [];
    this.copy = new Pass(
      /* glsl */ `uniform sampler2D uT; uniform vec2 uO; uniform vec2 uF;
      void main() { vec2 u = vUv + uO; vec2 p = texture2D(uT, u).rg; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) p = vec2(0.0); gl_FragColor = vec4(max(p - uF, 0.0), 0.0, 1.0); }`,
      { uT: { value: null }, uO: { value: new Vector2() }, uF: { value: new Vector2() } },
    );
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a0 = new InstancedBufferAttribute(new Float32Array(64 * 4), 4);
    this.a1 = new InstancedBufferAttribute(new Float32Array(64 * 4), 4);
    for (const a of [this.a0, this.a1]) a.setUsage(DynamicDrawUsage);
    g.setAttribute('a0', this.a0);
    g.setAttribute('a1', this.a1);
    this.geo = g;
    this.uC = { value: new Vector4() };
    const m = new ShaderMaterial({
      uniforms: { uC: this.uC },
      vertexShader: /* glsl */ `attribute vec4 a0; attribute vec4 a1; uniform vec4 uC; varying vec2 vP; varying vec4 vA;
        void main() { vP = position.xy; vA = a1; float c = cos(a0.z), s = sin(a0.z); vec2 q = position.xy * vec2(a0.w * (a1.x > 7.5 ? 0.17 : a1.x > 6.5 ? 0.46 : a1.x > 3.5 && a1.x < 4.5 ? 0.6 : 0.52), a0.w); q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
        gl_Position = vec4((a0.xy + q - uC.xy) * uC.z * 2.0, 0.0, 1.0); }`,
      // a1: tipo, profundidade, água, espelhado
      fragmentShader: /* glsl */ `varying vec2 vP; varying vec4 vA;
        float el(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.80, 1.05, length((p - c) / r)); }
        void main() { vec2 p = vP; p.x *= vA.w; float d = 0.0; int t = int(vA.x + 0.5);
          if (t == 0) { d = max(el(p, vec2(0.06, 0.34), vec2(0.72, 0.56)), el(p, vec2(-0.02, -0.60), vec2(0.56, 0.36))); d = max(d, el(p, vec2(0.10, -0.15), vec2(0.42, 0.40)) * 0.55); d *= 0.80 + 0.20 * step(0.0, sin(p.y * 26.0 + abs(p.x) * 5.0)); }
          else if (t == 1) { d = max(el(p, vec2(-0.40, 0.1), vec2(0.34, 0.86)), el(p, vec2(0.40, 0.1), vec2(0.34, 0.86))); }
          else if (t == 2) { d = el(p, vec2(0.0, -0.32), vec2(0.60, 0.42)); d = max(d, el(p, vec2(-0.68, 0.22), vec2(0.23, 0.28))); d = max(d, el(p, vec2(-0.25, 0.60), vec2(0.23, 0.28))); d = max(d, el(p, vec2(0.25, 0.60), vec2(0.23, 0.28))); d = max(d, el(p, vec2(0.68, 0.22), vec2(0.23, 0.28))); }
          else if (t == 3) { for (int i = -1; i <= 1; i++) { float a = float(i) * 0.6; vec2 q = p + vec2(0.0, 0.5); q = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y); d = max(d, el(q, vec2(0.0, 0.6), vec2(0.13, 0.7))); } }
          else if (t == 4) { d = el(p, vec2(0.0), vec2(0.9, 0.95)) * 0.7; }
          else if (t == 5) { d = max(el(p, vec2(0.05, 0.25), vec2(0.62, 0.42)), el(p, vec2(0.0, -0.58), vec2(0.46, 0.34))); d = max(d, el(p, vec2(0.22, -0.1), vec2(0.28, 0.4)) * 0.7); for (int i = 0; i < 5; i++) d = max(d, el(p, vec2(-0.42 + float(i) * 0.24, 0.86 - abs(float(i) - 0.8) * 0.07), vec2(0.12, 0.11))); }
          else if (t == 7) { d = (1.0 - smoothstep(0.82, 0.98, abs(p.x))) * (1.0 - smoothstep(0.92, 1.0, abs(p.y))) * (0.58 + 0.42 * step(0.05, sin(p.y * 15.7 + abs(p.x) * 5.0 + step(0.0, p.x) * 3.1))); }
          else if (t == 8) { d = (1.0 - smoothstep(0.70, 0.98, abs(p.x))) * (1.0 - smoothstep(0.94, 1.0, abs(p.y))); }
          else d = el(p, vec2(0.0), vec2(0.6, 0.6));
          gl_FragColor = vec4(d * vA.y, d * vA.z, 0.0, 1.0); }`,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      blending: CustomBlending,
      blendEquation: MaxEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      transparent: true,
      toneMapped: false,
    });
    this.scene = new Scene();
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.cam = new Camera();
    U.uPrints.value = this.rt[0].texture;
    U.uPrintsP.value.set(0, 0, 1 / this.size, 0);
  }
  // giro: direção do passo em rad (0 = +z); meia medida em metros
  stamp(x, z, yaw, type, half, depth, wet = 0, mirror = 1) {
    if (this.q.length < 64) this.q.push([x, z, yaw, half, type, depth, wet, mirror]);
  }
  swap(ox, oz, f, fw) {
    const u = this.copy.u;
    u.uT.value = this.rt[0].texture;
    u.uO.value.set(ox, oz);
    u.uF.value.set(f, fw);
    this.copy.render(this.r, this.rt[1]);
    this.rt.reverse();
    U.uPrints.value = this.rt[0].texture;
  }
  // life: segundos até sumir
  update(dt, x, z, life = 90) {
    const g = this.size / 8, nx = Math.round(x / g) * g, nz = Math.round(z / g) * g;
    if (nx !== this.c.x || nz !== this.c.y) {
      this.swap((nx - this.c.x) / this.size, (nz - this.c.y) / this.size, 0, 0);
      this.c.set(nx, nz);
      U.uPrintsP.value.set(nx, nz, 1 / this.size, 0);
    }
    this.t += dt;
    const step = life / 220;
    if (this.t > step) {
      const n = Math.floor(this.t / step);
      this.swap(0, 0, n / 255, (2.2 * n) / 255);
      this.t -= n * step;
    }
    if (!this.q.length) return;
    this.q.forEach((s, i) => {
      this.a0.array.set([s[0], s[1], s[2], s[3]], i * 4);
      this.a1.array.set([s[4], s[5], s[6], s[7]], i * 4);
    });
    this.a0.needsUpdate = this.a1.needsUpdate = true;
    this.geo.instanceCount = this.q.length;
    this.uC.value.set(this.c.x, this.c.y, 1 / this.size, 0);
    this.r.setRenderTarget(this.rt[0]);
    this.r.render(this.scene, this.cam);
    this.r.setRenderTarget(null);
    this.q.length = 0;
  }
}
