// Vulcão vivo: de tempos em tempos a cratera explode. Primeiro a luz e as brasas, depois o som, conforme a distância.
import { ORDER } from '../render/order.js';
import { InstancedBufferGeometry, BufferAttribute, Mesh, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation, DoubleSide } from 'three';
import { makeMat } from '../render/materials.js';
import { bus } from '../utils/events.js';
import { clamp, rnd } from '../utils/math.js';

const GLOW = [1.0, 0.4, 0.14];

export class Eruption {
  constructor(g, scene, q) {
    this.g = g;
    this.t = rnd(70, 150); // até a próxima explosão
    this.k = 0; // força do clarão, que se apaga devagar
    this.wave = null;
    const n = [36, 56, 80][q], geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.instanceCount = n;
    const c = g.crater, m = makeMat({
      name: 'brasas-vulcao', transparent: true, blending: CustomBlending, side: DoubleSide, noFlip: true, noNormal: true, noSea: true, shadow: false, unlit: true, noFog: true,
      uniforms: { uO: { value: [c.x, c.y + 6, c.z] }, uQ: { value: [99, 1, 0, 1] } },
      varyings: 'varying vec2 vQ; varying vec2 vK;',
      vpars: 'uniform vec3 uO; uniform vec4 uQ;', fpars: 'uniform vec4 uQ;',
      // Cada brasa segue uma parábola própria; de longe ela nunca fica menor que um ponto visível
      vert: /* glsl */ `
        float id = float(gl_InstanceID) + uQ.z * 91.0, h1 = h11(id * 3.17 + 0.7), h2 = h11(id * 1.93 + 4.1), h3 = h11(id * 5.71 + 2.2);
        float t = uQ.x - h3 * 1.3, a = h1 * 6.2832, up = mix(24.0, 58.0, h2) * mix(0.75, 1.1, uQ.y), sd = mix(4.0, 26.0, h11(id * 7.3 + 1.1)) * uQ.y;
        vec3 v = vec3(cos(a) * sd, up, sin(a) * sd), c = uO + v * t; c.y -= 4.9 * t * t; v.y -= 9.8 * t;
        float L = distance(c, uCam), s = max(mix(1.0, 2.8, h1 * h1), L * 0.0042), len = s * (1.0 + length(v) * 0.045);
        vec3 ax = normalize(v + vec3(0.0, 1e-3, 0.0)), sdv = normalize(cross(ax, c - uCam));
        wp = t > 0.0 && t < 13.0 ? c + sdv * pos.x * s + ax * pos.y * len : vec3(0.0, -9999.0, 0.0); wn = vec3(0.0, 1.0, 0.0);
        vQ = pos.xy * 2.0; vK = vec2(smoothstep(0.0, 0.15, t), exp(-max(t, 0.0) * mix(0.16, 0.34, h3)) * smoothstep(uO.y - 130.0, uO.y - 60.0, c.y));`,
      frag: /* glsl */ `
        float d = saturate(1.0 - length(vQ)), al = d * d * d * vK.x * vK.y; if (al < 0.0004) discard;
        vec3 rd = vWP - cameraPosition; float L = length(rd);
        s.emis = mix(vec3(1.0, 0.10, 0.01), vec3(5.2, 2.1, 0.55), vK.y * d) * al * 7.0 * uQ.w * exp(-L * uFog.w * 0.9 - uFog.x * L * 0.22); s.alpha = 0.0;`,
    });
    m.blendEquation = AddEquation;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.premultipliedAlpha = true;
    this.u = m.uniforms;
    this.mesh = new Mesh(geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = ORDER.PLUMA + 0.5;
    scene.add(this.mesh);
  }
  blast(v = rnd(0.5, 1)) {
    const g = this.g, c = g.crater, p = g.cine ? g.camera.position : g.player.ctrl.pos, d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z);
    this.k = v;
    this.age = 0;
    this.u.uQ.value = [0, 0.7 + v * 0.3, Math.floor(rnd(1, 400)), 1];
    this.mesh.visible = true;
    this.wave = { t: d / 900, k: v * clamp(1 - d / 850) };
    g.weather.ashStorm = Math.max(g.weather.ashStorm, v);
    bus.emit('volcano', { x: c.x, y: c.y, z: c.z, v, d, delay: d / 343 });
  }
  update(dt) {
    const g = this.g, W = g.weather, inC = g.caves.k > 0.5;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = rnd(110, 340);
      this.blast();
    }
    this.k = Math.max(0, this.k - this.k * dt * 0.28 - dt * 0.004);
    g.volcano.u.uPow.value = 0.6 + 0.12 * Math.sin(g.t * 0.4) + 0.08 * Math.sin(g.t * 1.7) + this.k * 1.5;
    if (this.mesh.visible) {
      this.age += dt;
      this.u.uQ.value[0] = this.age;
      // À noite a exposição sobe: sem compensar, cada brasa vira uma mancha branca
      this.u.uQ.value[3] = Math.pow(1 / Math.max(1, g.sky.exposure), 0.75);
      if (this.age > 14 || inC) this.mesh.visible = false;
      // Clarão alaranjado sobre a encosta
      const c = g.crater, p = g.player.ctrl.pos, near = clamp(1 - Math.hypot(c.x - p.x, c.z - p.z) / 620), f = this.k * near * 0.3 * Math.max(0, 1 - this.age / 5) * (0.8 + 0.2 * Math.sin(g.t * 23));
      if (f > 0.02 && !inC && W.flash < f) {
        W.flash = f;
        W.flashC = GLOW;
        W.aim(c.x - p.x, c.z - p.z);
      }
    }
    // O tremor viaja pela rocha mais depressa que o som pelo ar
    if (this.wave && (this.wave.t -= dt) <= 0) {
      if (this.wave.k > 0.02 && !g.cine) g.player.cam.shake(this.wave.k * 0.6);
      this.wave = null;
      g.wild?.noise(g.crater.x, g.crater.z, 240, 0.8);
    }
  }
}
