// Cenário do voo: serras no horizonte, a ilha vista de longe e as nuvens que o avião atravessa.
// Existe só enquanto a abertura roda. Tudo é relevo e volume de verdade, em coordenadas do mundo: a profundidade vem da distância.
import { BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, UnsignedByteType, Vector4 } from 'three';
import { makeMat, dropMat } from '../render/materials.js';
import { Pass, makeRT } from '../render/gpu.js';
import { ORDER } from '../render/order.js';
import { U } from '../render/uniforms.js';
import { flareMesh } from '../world/beams.js';
import { BIOME } from '../world/world-data.js';
import { Rng, fbm2, ridged2, clamp, lerp, smoothstep } from '../utils/noise.js';

// Serras: centro, meio comprimento, meia largura, giro, pico, distância entre cristas, semente e altura da neve (m).
// Nenhuma volta à outra: cabos, ilhas e vãos de mar aberto entre elas, cada uma a uma distância
const SERRAS = [
  { x: 2300, z: -6100, a: 3300, b: 1450, r: 0.20, h: 1650, L: 1700, s: 11, neve: 1180, n: [104, 44] },
  { x: -4300, z: -7300, a: 2700, b: 1250, r: -0.32, h: 1250, L: 1450, s: 23, neve: 1060, n: [80, 38] },
  { x: -1500, z: -13800, a: 8200, b: 3100, r: 0.06, h: 3500, L: 3300, s: 37, neve: 1750, n: [132, 48] },
  { x: 10800, z: -8800, a: 4600, b: 2000, r: 0.55, h: 2500, L: 2300, s: 41, neve: 1450, n: [84, 36] },
  { x: -12800, z: -7600, a: 4200, b: 1900, r: -0.62, h: 2300, L: 2200, s: 59, neve: 1400, n: [76, 34] },
  { x: -2350, z: -3300, a: 520, b: 300, r: 0.5, h: 190, L: 420, s: 67, neve: 9e4, n: [34, 22] },
  { x: 3050, z: -2700, a: 640, b: 340, r: -0.3, h: 250, L: 520, s: 71, neve: 9e4, n: [36, 22] },
];

const relevo = (M, x, z) => {
  const c = Math.cos(M.r), s = Math.sin(M.r), dx = x - M.x, dz = z - M.z, u = (dx * c - dz * s) / M.a, v = (dx * s + dz * c) / M.b;
  // Costa recortada, cristas tortas e uma encosta que sobe de uma vez perto do cume
  const k = M.L, d = Math.hypot(u, v) + 0.30 * fbm2(x / (k * 1.1), z / (k * 1.1), 3, M.s + 5);
  if (d > 1.25) return -60;
  const env = smoothstep(1.02, 0.05, d), qx = x + fbm2(x / (k * 1.7), z / (k * 1.7), 2, M.s + 11) * k * 0.62, qz = z + fbm2(x / (k * 1.7) + 9, z / (k * 1.7) - 4, 2, M.s + 17) * k * 0.62;
  const cr = ridged2(qx / k, qz / k, 6, M.s, 2.13, 0.52), massa = 0.62 + 0.55 * fbm2(x / (k * 2.4), z / (k * 2.4), 2, M.s + 29);
  return M.h * env ** 1.25 * (0.16 + 1.22 * cr ** 1.7) * massa * 1.18 - 60 * (1 - env) ** 2;
};

// Malha a partir de uma grade de alturas: normal, sombra própria do luar e fresta entre os morros, tudo por vértice
function malha(nu, nv, at, cor) {
  const N = nu * nv, X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), p = new Float32Array(N * 3), n = new Float32Array(N * 3), c = new Float32Array(N * 4), k = new Float32Array(N * 2), ix = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const o = j * nu + i, q = at(i / (nu - 1), j / (nv - 1));
    X[o] = q[0];
    Y[o] = q[1];
    Z[o] = q[2];
  }
  const cl = (v, m) => (v < 0 ? 0 : v > m ? m : v), id = (i, j) => cl(j, nv - 1) * nu + cl(i, nu - 1), S = U.uSunDir.value;
  // Passo da grade no mundo, para caminhar na direção da lua
  const ax = (X[nu - 1] - X[0]) / (nu - 1), az = (Z[nu - 1] - Z[0]) / (nu - 1), bx = (X[N - nu] - X[0]) / (nv - 1), bz = (Z[N - nu] - Z[0]) / (nv - 1), det = ax * bz - az * bx, passo = Math.sqrt(Math.abs(det));
  const hs = Math.hypot(S.x, S.z) || 1, du = ((S.x / hs) * bz - (S.z / hs) * bx) / det, dv = ((S.z / hs) * ax - (S.x / hs) * az) / det, sobe = S.y / hs;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const o = j * nu + i, l = id(i - 1, j), r = id(i + 1, j), a = id(i, j - 1), b = id(i, j + 1);
    const ux = X[r] - X[l], uy = Y[r] - Y[l], uz = Z[r] - Z[l], vx = X[b] - X[a], vy = Y[b] - Y[a], vz = Z[b] - Z[a];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    const m = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1;
    nx /= m;
    ny /= m;
    nz /= m;
    p.set([X[o], Y[o], Z[o]], o * 3);
    n.set([nx, ny, nz], o * 3);
    let luz = 1, media = 0;
    for (let q = 1; q < 14; q++) {
      const d = q * 1.35, i2 = i + du * d * passo, j2 = j + dv * d * passo;
      if (i2 < 0 || j2 < 0 || i2 > nu - 1 || j2 > nv - 1) break;
      const i0 = Math.floor(i2), j0 = Math.floor(j2), fx = i2 - i0, fy = j2 - j0, h = lerp(lerp(Y[id(i0, j0)], Y[id(i0 + 1, j0)], fx), lerp(Y[id(i0, j0 + 1)], Y[id(i0 + 1, j0 + 1)], fx), fy);
      luz = Math.min(luz, 1 - smoothstep(-0.06, 0.10, (h - Y[o]) / (d * passo) - sobe));
    }
    for (const [e, f] of [[-3, 0], [3, 0], [0, -3], [0, 3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) media += Math.max(0, Y[id(i + e, j + f)] - Y[o]);
    c.set([...cor(X[o], Y[o], Z[o], ny), clamp(1 - (media / 8 / passo) * 0.55, 0.35, 1)], o * 4);
    k[o * 2] = luz;
    if (i < nu - 1 && j < nv - 1 && (Y[o] > -50 || Y[o + 1] > -50 || Y[o + nu] > -50 || Y[o + nu + 1] > -50)) det > 0 ? ix.push(o, o + nu, o + 1, o + 1, o + nu, o + nu + 1) : ix.push(o, o + 1, o + nu, o + 1, o + nu + 1, o + nu);
  }
  const g = new BufferGeometry();
  for (const [q, v, e] of [['position', p, 3], ['normal', n, 3], ['aC', c, 4], ['aK', k, 2]]) g.setAttribute(q, new BufferAttribute(v, e));
  g.setIndex(ix);
  return { g, k };
}

const TERRA = {
  [BIOME.OCEAN]: [0.30, 0.27, 0.20], [BIOME.BEACH]: [0.62, 0.55, 0.42], [BIOME.JUNGLE]: [0.045, 0.085, 0.035], [BIOME.MEADOW]: [0.10, 0.15, 0.05], [BIOME.DARK]: [0.035, 0.060, 0.035], [BIOME.CRYSTAL]: [0.16, 0.14, 0.22],
  [BIOME.SNOW]: [0.80, 0.83, 0.88], [BIOME.VOLCANO]: [0.07, 0.06, 0.06], [BIOME.DESERT]: [0.55, 0.42, 0.26], [BIOME.RED]: [0.34, 0.15, 0.09], [BIOME.WATER]: [0.05, 0.08, 0.09], [BIOME.ICE]: [0.62, 0.72, 0.80],
};

const matSerra = () => makeMat({
  name: 'serra', unlit: true, noSea: true, shadow: false, uniforms: {}, varyings: 'varying vec4 vC; varying vec2 vK;\n', vpars: 'attribute vec4 aC; attribute vec2 aK;\n',
  vert: 'wp = pos; wn = nor; vC = aC; vK = aK;',
  frag: /* glsl */ `
    // Relevo fino: três leituras do mesmo ruído dão a inclinação das pedras e dos vales menores que a malha
    vec2 q = vWP.xz / 760.0 + vWP.y * vec2(0.00052, -0.00041); float e = max(2.0 / 512.0, 0.7 * length(fwidth(q)));
    float h0 = texture(uNoise, q).r, hx = texture(uNoise, q + vec2(e, 0.0)).r, hz = texture(uNoise, q + vec2(0.0, e)).r, g = texture(uNoise, q * 3.7 + 0.31).g;
    vec3 G = vec3(hx - h0, 0.0, hz - h0) / (e * 760.0) * 165.0 * smoothstep(4.0, 60.0, vWP.y + 20.0); vec3 N = normalize(ng - (G - ng * dot(G, ng)));
    float alt = vWP.y + (h0 - 0.5) * 420.0 + (g - 0.5) * 120.0;
    vec3 al = vC.rgb;
    if (vK.y > 0.5) {
      // Mata no pé, rocha nua nas encostas e neve onde ela consegue parar
      vec3 rocha = mix(vec3(0.105, 0.098, 0.092), vec3(0.20, 0.185, 0.17), g); al = mix(vec3(0.030, 0.046, 0.026) * (0.7 + 0.8 * g), rocha, max(smoothstep(vK.y * 0.30, vK.y * 0.62, alt), smoothstep(0.80, 0.62, N.y) * 0.8));
      al = mix(al, vec3(0.80, 0.84, 0.90), smoothstep(vK.y, vK.y + 210.0, alt) * smoothstep(0.42, 0.66, N.y + (g - 0.5) * 0.2));
      al = mix(vec3(0.26, 0.23, 0.19), al, smoothstep(3.0, 26.0, vWP.y + (g - 0.5) * 24.0));
    } else al *= 0.72 + 0.56 * g;
    float nl = saturate(dot(N, uSunDir)), so = vK.x * cloudShadow(vWP);
    s.emis = al * (uSunCol * nl * so * 0.46 + ambient(N) * uAmbK * vC.a);`,
  // A bruma do mar sobe pelos vales: o pé da serra some antes do cume
  post: 'float dl = length(vWP - cameraPosition); col = mix(col, horizonte(vWP - cameraPosition), exp(-max(vWP.y, 0.0) / 95.0) * smoothstep(1500.0, 9000.0, dl) * 0.72);',
});

// ---- Nuvens ----
// Oito nuvens desenhadas uma vez, passo a passo por dentro do volume, com a luz que chega da direita, da esquerda e de cima.
// Em cena cada uma é uma folha que mistura essas três luzes conforme o lado em que a lua está
const CN = 4, CL = 2;
const ASSA = /* glsl */ `
  uniform highp sampler3D uN3; uniform float uS;
  float saturate(float x) { return clamp(x, 0.0, 1.0); }
  float h1(float n) { return fract(sin(n * 91.345 + uS * 47.853) * 43758.5453); }
  float corpo(vec3 p) {
    // Bolhas que se fundem: largas na base, menores e mais altas no meio
    float f = 0.0;
    for (int i = 0; i < 11; i++) {
      float a = float(i), x = h1(a) * 2.0 - 1.0, k = abs(x); vec3 c = vec3(x * 1.45, -0.42 + (1.0 - k * k) * 0.72 * h1(a + 9.0) * h1(a + 4.0), (h1(a + 21.0) - 0.5) * 0.7);
      float r = mix(0.26, 0.58, h1(a + 33.0)) * (1.0 - 0.35 * k); vec3 d = (p - c) / vec3(1.5, 0.92, 1.1); f += exp(-dot(d, d) / (r * r) * 1.5);
    }
    return min(f, 1.35) * smoothstep(-0.78, -0.40, p.y + 0.10 * sin(p.x * 5.0 + uS));
  }
  float dens(vec3 p, bool fino) {
    float f = corpo(p); if (f <= 0.10) return 0.0;
    // Ruído em três tamanhos come a superfície: couve-flor em cima, fiapos nas bordas
    vec3 q = p * 0.42 + uS * 0.37; float n = textureLod(uN3, q, 0.0).r; f = f - 0.36 + (n - 0.60) * 1.9;
    if (fino) f -= (0.62 - textureLod(uN3, q * 2.3 + 0.2, 0.0).g) * 0.75 + (0.55 - textureLod(uN3, q * 5.1 + 0.5, 0.0).g) * 0.36;
    return saturate(f * 1.5);
  }
  float luz(vec3 p, vec3 d) { float o = dens(p + d * 0.13, false) * 0.20 + dens(p + d * 0.36, false) * 0.30 + dens(p + d * 0.74, false) * 0.44; o *= 6.0; return max(exp(-o), 0.42 * exp(-o * 0.22)); }
  void main() {
    vec2 u = vUv * 2.0 - 1.0; vec3 p = vec3(u.x * 2.0, u.y, -1.1); float dz = 2.2 / float(PASSOS), T = 1.0; vec3 L = vec3(0.0);
    p.z += dz * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < PASSOS; i++) {
      float d = dens(p, true);
      if (d > 0.004) { float a = 1.0 - exp(-d * dz * 6.5); L += T * a * vec3(luz(p, vec3(1.0, 0.0, 0.0)), luz(p, vec3(-1.0, 0.0, 0.0)), luz(p, vec3(0.0, 1.0, 0.0))); T *= 1.0 - a; if (T < 0.01) break; }
      p.z += dz;
    }
    // As bordas da folha ficam sempre vazias
    float b = smoothstep(1.0, 0.90, abs(u.x)) * smoothstep(1.0, 0.86, abs(u.y));
    gl_FragColor = vec4(L, 1.0 - T) * b;
  }`;

function* atlas(g, q) {
  const W = [224, 288, 352][q], H = W / 2, r = g.eng.renderer, rt = makeRT(W * CN, H * CL, { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  const u = { uN3: g.sky.u.uN3, uS: { value: 0 } }, p = new Pass(ASSA.replaceAll('PASSOS', String([20, 26, 32][q])), u);
  rt.texture.generateMipmaps = false;
  for (let i = 0; i < CN * CL; i++) {
    u.uS.value = i * 1.73 + 0.4;
    rt.viewport.set((i % CN) * W, Math.floor(i / CN) * H, W, H);
    rt.scissor.copy(rt.viewport);
    rt.scissorTest = true;
    rt.texture.generateMipmaps = i === CN * CL - 1;
    p.render(r, rt);
    r.setRenderTarget(null);
    yield;
  }
  rt.scissorTest = false;
  rt.viewport.set(0, 0, W * CN, H * CL);
  p.dispose();
  return rt;
}

const MAX = 56;
export class Cenario {
  constructor(g) {
    this.g = g;
    this.G = new Group();
    this.G.matrixAutoUpdate = false;
    this.G.userData.cena = true;
    this.lista = [];
    this.fogo = new Vector4(); // clarão do motor nas nuvens: posição e força
    this.it = this.build();
  }
  *build() {
    const g = this.g, w = g.world, q = g.quality;
    const mat = (this.mat = matSerra());
    // A lua já precisa estar no lugar: a sombra das cristas é calculada aqui
    this.serras = new Group();
    this.serras.matrixAutoUpdate = false;
    for (const M of SERRAS) {
      const c = Math.cos(M.r), s = Math.sin(M.r), [nu, nv] = q ? M.n : M.n.map((v) => Math.round(v * 0.8));
      const { g: geo, k } = malha(nu, nv, (u, v) => {
        const a = (u * 2 - 1) * M.a * 1.22, b = (v * 2 - 1) * M.b * 1.22, x = M.x + a * c + b * s, z = M.z - a * s + b * c;
        return [x, relevo(M, x, z), z];
      }, () => [0.1, 0.1, 0.1]);
      for (let i = 1; i < k.length; i += 2) k[i] = M.neve;
      this.serras.add(this.malhaDe(geo, mat));
      yield;
    }
    // A ilha do jogo, no lugar e com o relevo dela, em malha grossa: só para ser vista de longe
    const n = q ? 128 : 96, E = 1050, { g: gi } = malha(n, n, (u, v) => {
      const x = (u * 2 - 1) * E, z = (v * 2 - 1) * E;
      return [x, Math.abs(x) > 1020 || Math.abs(z) > 1020 ? -60 : Math.max(-60, w.heightAt(x, z)), z];
    }, (x, y, z, ny) => {
      const c = y < 1.6 ? TERRA[BIOME.BEACH] : TERRA[w.biomeAt(x, z)] || TERRA[BIOME.JUNGLE], f = w.forestAt(x, z), r = smoothstep(0.86, 0.62, ny);
      return [0, 1, 2].map((i) => lerp(lerp(c[i], [0.030, 0.050, 0.026][i], f * 0.8), 0.15, r));
    });
    this.ilha = new Group();
    this.ilha.matrixAutoUpdate = false;
    this.ilha.add(this.malhaDe(gi, mat));
    const cr = g.crater;
    this.brasa = flareMesh([{ p: [cr.x, cr.y + 16, cr.z], c: [60, 15, 2.2], s: 34 }, { p: [cr.x, cr.y + 60, cr.z], c: [20, 4.2, 0.7], s: 95 }]);
    this.brasa.matrixAutoUpdate = false;
    this.ilha.add(this.brasa);
    this.G.add(this.serras, this.ilha);
    yield;
    this.rt = yield* atlas(g, q);
    this.nuvens();
    g.scene.add(this.G);
  }
  malhaDe(geo, mat) {
    const m = new Mesh(geo, mat);
    m.matrixAutoUpdate = false;
    m.renderOrder = 20; // depois do avião, antes do céu
    return m;
  }
  nuvens() {
    const geo = new InstancedBufferGeometry(), at = (k, n) => {
      const a = new InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(DynamicDrawUsage);
      geo.setAttribute(k, a);
      return a;
    };
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = at('aP', 4);
    this.aQ = at('aQ', 4);
    geo.instanceCount = 0;
    const u = (this.u = { uAt: { value: this.rt.texture }, uFo: { value: this.fogo }, uVo: { value: new Vector4(0, 0, 0, 1) } });
    const m = makeMat({
      name: 'nuvem-voo', noNormal: true, unlit: true, noSea: true, noFog: true, shadow: false, transparent: true, blending: CustomBlending, uniforms: u,
      varyings: 'varying vec4 vU; varying vec3 vL;\n', vpars: 'attribute vec4 aP, aQ; uniform vec3 uSunDir;\n', fpars: 'uniform sampler2D uAt; uniform vec4 uFo, uVo;\n',
      // Folha de pé, virada para quem olha; quando a câmera passa por perto ela se desfaz em vez de cortar a tela
      vert: /* glsl */ `
        vec3 f = uCam - aP.xyz; float d = length(f); f /= max(d, 1.0); vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), f)), Up = cross(f, R);
        wp = aP.xyz + (R * pos.x * aQ.y + Up * pos.y * 0.5) * aP.w; wn = vec3(0.0, 1.0, 0.0);
        vec2 c = vec2(mod(aQ.x, 4.0), floor(aQ.x * 0.25)); vU = vec4((c + pos.xy * 0.5 + 0.5) / vec2(4.0, 2.0), aQ.z * smoothstep(0.35, 1.1, d / aP.w), aQ.w); if (aQ.y < 0.0) R = -R;
        vL = vec3(dot(uSunDir, R), dot(uSunDir, Up), dot(uSunDir, f));`,
      frag: /* glsl */ `
        vec4 c = texture(uAt, vU.xy); vec3 dp = vWP - uVo.xyz; float al = c.a * vU.z * mix(1.0, smoothstep(45.0, 190.0, length(dp)), uVo.w); if (al < 0.004) discard; c.rgb /= max(c.a, 0.02);
        // Contra a lua, só a beirada fina acende
        float lado = vL.x > 0.0 ? c.r : c.g, m = (c.r + c.g + c.b) / 3.0; vec3 k = vec3(abs(vL.x), max(vL.y, 0.0), abs(vL.z)); k /= k.x + k.y + k.z;
        float l = lado * k.x + c.b * k.y + (vL.z > 0.0 ? 0.35 + 0.65 * m : 0.25 * m + 1.5 * (1.0 - c.a) * (1.0 - c.a)) * k.z;
        vec3 e = uSunCol * l * 0.62 + mix(ambient(vec3(0.0, -1.0, 0.0)), ambient(vec3(0.0, 1.0, 0.0)), 0.30 + 0.70 * c.b) * uAmbK * 0.95;
        vec3 df = vWP - uFo.xyz; e += vec3(1.25, 0.42, 0.075) * uFo.w * (0.25 + 0.75 * m) / (1.0 + dot(df, df) / 5200.0);
        vec3 T, C; fogAt(vWP, T, C); s.emis = (e * T + C) * al; s.alpha = al;`,
    });
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.premultipliedAlpha = true;
    this.nuv = new Mesh(geo, m);
    this.nuv.frustumCulled = false;
    this.nuv.matrixAutoUpdate = false;
    this.nuv.renderOrder = ORDER.PLUMA - 0.4;
    this.G.add(this.nuv);
  }
  // Semeia um campo de nuvens em volta de um ponto. rumo e abertura em radianos (0 = norte, cresce para leste); distâncias e alturas em metros
  semeia({ x, z, rumo = 0, abre = Math.PI, d0 = 500, d1 = 8000, y0 = 380, y1 = 760, n = 44, s = 1, k = 1, tam = 1 }) {
    const R = new Rng(s * 7919 + 3), L = [];
    for (let i = 0; i < Math.min(n, MAX); i++) {
      const u = (i + R.next()) / n, d = lerp(d0, d1, u ** 1.35), a = rumo + R.range(-abre, abre), w = (260 + 0.085 * d) * R.range(0.65, 1.55) * tam;
      L.push({ x: x + Math.sin(a) * d, y: lerp(y0, y1, R.next()), z: z - Math.cos(a) * d, w, c: Math.floor(R.next() * CN * CL), f: R.next() < 0.5 ? 1 : -1, a: R.range(0.72, 1) * k });
    }
    this.lista = L;
  }
  // o: { serras, ilha, nuvens } o que aparece neste plano
  mostra(o) {
    this.serras.visible = !!o.serras;
    this.ilha.visible = !!o.ilha;
    this.nuv.visible = !!o.nuvens;
  }
  update(cam, aviao, luz, vao = 1) {
    this.brasa.userData.u.uK.value = 0.85 + 0.15 * Math.sin(U.uTime.value * 1.7) * Math.sin(U.uTime.value * 0.63);
    this.fogo.set(aviao.x, aviao.y, aviao.z, luz);
    this.u.uVo.value.set(aviao.x, aviao.y, aviao.z, vao);
    if (!this.nuv.visible) return;
    const L = this.lista, c = cam.position, P = this.aP.array, Q = this.aQ.array;
    for (const n of L) n.d = (n.x - c.x) ** 2 + (n.y - c.y) ** 2 + (n.z - c.z) ** 2;
    L.sort((a, b) => b.d - a.d);
    L.forEach((n, i) => {
      P.set([n.x, n.y, n.z, n.w], i * 4);
      Q.set([n.c, n.f, n.a, 0], i * 4);
    });
    this.aP.needsUpdate = this.aQ.needsUpdate = true;
    this.nuv.geometry.instanceCount = L.length;
  }
  dispose() {
    this.G.traverse((o) => o.isMesh && o.geometry.dispose());
    for (const m of [this.mat, this.nuv?.material, this.brasa?.material]) if (m) dropMat(m);
    this.rt?.dispose();
    this.g.scene.remove(this.G);
  }
}
