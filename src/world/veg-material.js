// Materiais da vegetação e das rochas: vento por peso, translucidez, corte no tronco, rachaduras, cristal e impostores.
import { ShaderMaterial, DoubleSide, NoBlending, FrontSide, Vector3, Vector4, Matrix3, Matrix4 } from 'three';
import { makeMat, propTex, propSurface, U } from '../render/materials.js';
import { LAYER } from '../render/textures.js';
import { CRYSTAL, VEINS } from '../render/glsl.js';

export const vegU = { uFA: { value: null }, uFAs: { value: 2048 }, uPoda: { value: new Matrix4() }, uPodaH: { value: new Vector3() } }; // uPoda: caixa da casa na árvore mais próxima, onde folha não entra
export const rockU = { uTA: { value: null }, uTB: { value: null } };

const VARY = 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\nvarying vec4 vIn;\n';
const DITHER = /* glsl */ `
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
#define SNOWY(n, a) mix(1.0, smoothstep(0.34, 0.60, (n) + 0.16 * (1.0 - (a))), 0.35 + 0.5 * (a))
`;
const LEAF_TEX = /* glsl */ `
  vec2 lpx = vUv * uFAs, ldx = dFdx(lpx), ldy = dFdy(lpx);
  float lml = max(0.0, 0.5 * log2(max(dot(ldx, ldx), dot(ldy, ldy)) + 1e-6));
  vec4 lt = texture(uFA, vUv);
  bool vao = lt.a * (1.0 + lml * 0.30) < 0.42;
`;

// Transformação de instância compacta: aI0 = posição + escala, aI1 = giro, semente, extra (neve ou dano), rigidez
const INST_VERT = /* glsl */ `
  vUv = uv; vCol = color; vMat = aMat;
  #ifdef HERO
    vLP = pos;
    vec3 root = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    wp = (modelMatrix * vec4(pos, 1.0)).xyz; wn = nmul(modelMatrix, nor);
    vIn = vec4(uHero.x, uHero.y, 1.0, 1.0);
    if (aMat.x < -0.5) { float g = windGust(root.xz); float ph = aMat.y * 6.283; wp += vec3(uWind.x, 0.1, uWind.y) * sin(uTime * (2.0 + aMat.y * 2.0) + ph * 3.0) * (g * 0.05 + uHero.z * 0.16) * aMat.z; }
    wp.xz += vec2(sin(uTime * 38.0), cos(uTime * 31.0)) * uHero.z * 0.018 * pos.y;
  #else
    float cy = cos(aI1.x), sy = sin(aI1.x);
    vec3 p = pos * aI0.w;
    p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
    wn = vec3(cy * nor.x + sy * nor.z, nor.y, -sy * nor.x + cy * nor.z);
    float g = windGust(aI0.xz), hh = max(p.y, 0.0);
    #ifdef PLANT
      vec4 tr = texture2D(uTrample, (aI0.xz - uTrampleP.xy) * uTrampleP.z + 0.5);
      vec2 ed = abs((aI0.xz - uTrampleP.xy) * uTrampleP.z);
      vec2 push = (tr.xy * 2.0 - 1.0) * step(max(ed.x, ed.y), 0.49) * tr.z;
      float soft = aMat.x < -0.5 ? 1.0 : 0.25;
      p.xz += push * hh * 0.85 * aMat.z * soft;
      p.y -= dot(push, push) * hh * 0.35 * aMat.z * soft;
      p.xz += uWind.xy * g * hh * 0.16 * aMat.z * (0.7 + 0.5 * sin(uTime * 2.1 + aI1.y * 40.0));
    #else
      float osc = sin(uTime * 1.25 + aI1.y * 40.0 + hh * 0.05) * 0.45 + sin(uTime * 0.63 + aI1.y * 17.0) * 0.25;
      float bend = aI1.w * g * (0.55 + osc) * hh * hh * 0.011;
      p.xz += uWind.xy * bend; p.y -= bend * bend / max(hh, 1.0) * 0.5;
    #endif
    if (aMat.x < -0.5) {
      float ph = aMat.y * 6.283;
      float fl = sin(uTime * (2.3 + aMat.y * 2.4) + ph * 3.0 + dot(p, vec3(0.8, 1.1, 0.6)));
      p += (vec3(uWind.x, 0.0, uWind.y) * 0.08 + vec3(0.03, 0.05, 0.03) * fl) * g * aMat.z;
    }
    wp = aI0.xyz + p;
    float d = distance(aI0.xyz, uCam);
    vIn = vec4(aI1.y, aI1.z, smoothstep(uLod.x, uLod.y, d), 1.0 - smoothstep(uLod.z, uLod.w, d));
    #ifdef DEPTH_PASS
      vIn.zw = vec2(1.0);
    #endif
  #endif
  #ifndef PLANT
    if (aMat.x < -0.5 && uPodaH.x > 0.0) { vec3 pq = abs((uPoda * vec4(wp, 1.0)).xyz) - uPodaH; vIn.w = min(vIn.w, clamp(max(pq.x, max(pq.y, pq.z)) * 12.0, -4.0, 1.0)); }
  #endif
`;
const VPARS = /* glsl */ `
attribute vec4 color;
attribute vec4 aMat;
#ifdef HERO
uniform vec4 uHero;
varying vec3 vLP;
#else
attribute vec4 aI0;
attribute vec4 aI1;
uniform vec4 uLod;
#endif
#ifndef PLANT
uniform mat4 uPoda;
uniform vec3 uPodaH;
#endif
#ifdef PLANT
uniform sampler2D uTrample;
uniform vec4 uTrampleP;
#endif
`;

const HERO_PARS = /* glsl */ `
#ifdef HERO
varying vec3 vLP;
uniform vec4 uNotch[2]; // cada entalhe: distância do eixo ao fundo, inclinação das faces, meia abertura, 1 = existe
uniform vec4 uNotchD;   // direção de cada entalhe no espaço da árvore
uniform vec4 uGir[12];  // distância do eixo à casca em 24 direções, embaixo e em cima do corte
uniform vec3 uGirY;     // altura do corte, altura do contorno de baixo, 1/distância até o de cima
uniform vec3 uCamL;     // câmera no espaço da árvore
float bark(vec3 p) {
  float u = (atan(p.x, p.z) / 6.2831853 + 1.0) * 24.0; int i = int(u) % 24, j = (i + 1) % 24;
  vec4 a = uGir[i >> 1], b = uGir[j >> 1];
  vec2 g = mix((i & 1) == 0 ? a.xy : a.zw, (j & 1) == 0 ? b.xy : b.zw, fract(u));
  return mix(g.x, g.y, clamp((p.y - uGirY.y) * uGirY.z, 0.0, 1.0));
}
// Atravessa o vazio da cunha ao longo do raio. x = distância até a madeira (-1 = já está na madeira), y = face (-1 cima, 1 baixo)
vec2 wedge(vec4 n, vec2 d, vec3 p, vec3 rd) {
  float y = p.y - uGirY.x, q = dot(p.xz, d) - n.x, fa = q - n.y * y, fb = q + n.y * y;
  if (n.w < 0.5 || abs(y) > n.z || min(fa, fb) < 1e-4) return vec2(-1.0, 0.0);
  float rc = dot(rd.xz, d), ga = rc - n.y * rd.y, gb = rc + n.y * rd.y, ta = ga < -1e-5 ? -fa / ga : 1e5, tb = gb < -1e-5 ? -fb / gb : 1e5;
  return ta < tb ? vec2(ta, -1.0) : vec2(tb, 1.0);
}
#endif
`;
// Corte em cunha calculado por raio: mostra o miolo da madeira sem precisar de geometria extra
const HERO_NOTCH = /* glsl */ `
#ifdef HERO
  if (uNotch[0].w > 0.5 && vMat.z < 0.15 && abs(vLP.y - uGirY.x) < max(uNotch[0].z, uNotch[1].z)) {
    vec3 rd = vLP - uCamL; float L = length(rd), t = 0.0, sg = 0.0; rd /= L;
    vec4 n = uNotch[0]; vec2 cd = uNotchD.xy;
    for (int i = 0; i < 3; i++) {
      vec3 p = vLP + rd * t;
      vec2 a = wedge(uNotch[0], uNotchD.xy, p, rd), b = wedge(uNotch[1], uNotchD.zw, p, rd);
      if (a.x > 0.0) { t += a.x; sg = a.y; n = uNotch[0]; cd = uNotchD.xy; }
      else if (b.x > 0.0) { t += b.x; sg = b.y; n = uNotch[1]; cd = uNotchD.zw; }
      else break;
    }
    if (t > 0.0) {
      if (t > 60.0) discard;
      vec3 h = vLP + rd * t; float r = length(h.xz), R = bark(h);
      if (r > R * 1.012 + 0.003) discard;
      // Miolo com anéis, marca de cada golpe, alburno mais claro perto da casca e a própria casca na beirada
      float u = dot(h.xz, vec2(-cd.y, cd.x)), dp = dot(h.xz, cd) - n.x;
      vec4 q = texture(uNoise, vec2(u * 0.9, h.y * 3.0)), f = texture(uNoise, vec2(u * 0.62 + sg * 0.31, dp * 0.80 + sg * 0.17));
      vec3 inner = mix(vec3(0.40, 0.225, 0.095), vec3(0.62, 0.42, 0.215), q.r) * (0.72 + 0.62 * f.b);
      inner *= 1.0 - 0.30 * smoothstep(-0.2, 1.0, sin(r * 170.0 + q.r * 9.0 + f.g * 5.0)) * (0.35 + 0.65 * q.g);
      inner = mix(inner, inner * 1.2 + 0.03, smoothstep(0.17, 0.05, R - r));
      s.alb = mix(inner, vCol.rgb * 0.42, smoothstep(0.034, 0.020, R - r + (q.g - 0.5) * 0.022));
      s.rough = 0.8; s.metal = 0.0; s.emis = vec3(0.0);
      vec3 fn = normalize(vec3(cd.x, sg * n.y, cd.y)), sl = uSunDir * vWR;
      s.N = normalize(vWR * normalize(fn + vec3(-cd.y, 0.0, cd.x) * (f.r - 0.5) * 0.9 + vec3(0.0, f.g - 0.5, 0.0) * 0.7)); ng = normalize(vWR * fn);
      s.ao = 0.26 + 0.74 * smoothstep(0.0, (bark(vec3(cd.x, h.y, cd.y)) - n.x) * 0.8, dp);
      // O lábio de cima do corte faz sombra no de baixo
      vec3 p2 = h + fn * 0.004; vec2 e = wedge(n, cd, p2, sl);
      if (e.x < 0.0) s.vis = 0.0; else if (e.x < 60.0) { vec3 k = p2 + sl * e.x; s.vis = smoothstep(-0.03, 0.03, length(k.xz) - bark(k)); }
      // Profundidade verdadeira: a lâmina e a lasca aparecem dentro do corte
      gl_FragDepth = 1.0 - (1.0 - gl_FragCoord.z) * L / (L + t);
    }
  }
#endif
`;

const FRAG = /* glsl */ `
  // Galho que atravessaria a casa na árvore é serrado rente às paredes
  if (uPodaH.x > 0.0 && vMat.x > -0.5 && vMat.z > 0.2 && vMat.z < 0.6) { vec3 pq = abs((uPoda * vec4(vWP, 1.0)).xyz) - uPodaH; if (max(pq.x, max(pq.y, pq.z)) < 0.0) discard; }
  if (vIn.z < 0.999 || vIn.w < 0.999) { float dz = ign(gl_FragCoord.xy); if (dz < 1.0 - vIn.z || dz >= vIn.w) discard; }
  #ifdef HERO
  gl_FragDepth = gl_FragCoord.z;
  #endif
  if (vMat.x < -0.5) {
    ${LEAF_TEX}
    // A neve pousa só na face de cima e em manchas: por baixo e nas pontas as agulhas continuam verdes.
    // Onde ela se acumula, fecha os vãos estreitos entre as agulhas
    vec3 fq = cross(dFdx(vWP), dFdy(vWP)); float sn = max(vIn.y, 0.0), oco = 0.0;
    if (sn > 0.0) sn *= smoothstep(-0.12, 0.30, fq.y * sign(dot(fq, cameraPosition - vWP)) / (length(fq) + 1e-9)) * SNOWY(textureLod(uNoise, vWP.xz * 0.55 + vWP.y * 0.27, 1.0).r, vCol.a);
    if (vao) {
      if (sn * smoothstep(-0.05, 0.45, ng.y) < 0.45 || textureLod(uFA, vUv, lml + 3.0).a < 0.5) discard;
      lt = vec4(0.45, 0.45, 0.45, 1.0); oco = 1.0;
    }
    // Folhagem colada na câmera se desfaz para não tapar a visão
    float nd = distance(vWP, cameraPosition); if (nd < 1.7 && ign(gl_FragCoord.xy + 3.0) > (nd - 0.75) * 1.05) discard;
    vec3 tint = mix(vec3(0.84, 0.92, 0.78), vec3(1.14, 1.07, 0.98), vIn.x);
    s.alb = lt.rgb * lt.rgb * vCol.rgb * tint * 1.12;
    s.ao = vCol.a; s.rough = mix(0.62, 0.34, uWeather.x); s.spec = 0.45;
    s.sss = vMat.w * 0.95; s.sssCol = s.alb * vec3(1.55, 1.75, 0.62); s.wrap = 0.32;
    s.rim = 0.12;
    sn = max(sn * smoothstep(-0.05, 0.55, ng.y + (lt.g - 0.35) * 0.9), oco * 0.92);
    s.alb = mix(s.alb, vec3(0.78, 0.84, 0.92), sn); s.sss *= 1.0 - sn * 0.7; s.ao *= 1.0 - 0.22 * oco;
    s.alb = mix(s.alb, vec3(0.09, 0.085, 0.08), uWeather.w * 0.5 * smoothstep(0.0, 0.7, ng.y));
    s.alb *= 1.0 - 0.18 * uWeather.x;
    s.N = normalize(ng + (lt.rgb - 0.35) * 0.35);
  } else {
    if (!gl_FrontFacing) ng = -ng;
    ${propSurface}
    s.alb *= 0.78 + 0.44 * vIn.x;
    // Casca viva: musgo que sobe da raiz, manchas de líquen e riscos escuros de chuva. O clima vem negativo onde é úmido
    float mo = max(-vIn.y, 0.0);
    if (mo > 0.02 && vMat.z < 0.6) {
      vec2 bq = vec2(atan(ng.x, ng.z) * 0.31831, vWP.y * 0.17 + vIn.x * 5.0); vec4 b1 = textureLod(uNoise, bq * vec2(1.0, 1.0), 1.5), b2 = textureLod(uNoise, bq * vec2(4.0, 0.22) + 0.37, 1.0);
      float base = saturate(2.0 - vCol.a * 2.0), up = saturate(ng.y * 1.2);
      s.alb *= mix(1.0, 0.56, smoothstep(0.50, 0.68, b2.r) * (0.35 + 0.65 * mo));
      float li = smoothstep(0.57, 0.76, b1.g + (ta.a - 0.5) * 0.12) * mo * 0.55 * (1.0 - up); s.alb = mix(s.alb, vec3(0.30, 0.34, 0.19) * (0.6 + 0.7 * ta.a), li);
      float mg = smoothstep(0.60, 0.80, b1.r + base * 0.34 + up * 0.5 + (0.5 - ta.a) * 0.22) * mo; s.alb = mix(s.alb, mix(vec3(0.045, 0.075, 0.016), vec3(0.115, 0.155, 0.035), b2.g), mg * 0.92); s.rough = mix(s.rough, 0.95, mg); s.spec *= 1.0 - 0.6 * mg;
    }
    float sn = max(vIn.y, 0.0) * smoothstep(0.25, 0.7, s.N.y + (ta.a - 0.5) * 0.3);
    s.alb = mix(s.alb, vec3(0.78, 0.84, 0.92), sn);
    s.rim = 0.1;
    ${HERO_NOTCH}
  }
`;
const DFRAG = /* glsl */ `
  if (vMat.x < -0.5) { ${LEAF_TEX} if (vao) discard; }
`;
const FPARS = `uniform mat4 uPoda;\nuniform vec3 uPodaH;\nuniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\nuniform sampler2D uFA;\nuniform float uFAs;\n${HERO_PARS}${DITHER}
#ifdef HERO
uniform mat3 vWR;
#endif
`;
const DPARS = 'uniform sampler2D uFA;\nuniform float uFAs;\n';

// Uniformes próprios de cada árvore com malha separada
const heroU = () => ({ uHero: { value: new Vector4(0.5, 0, 0, 0) }, uNotch: { value: new Float32Array(8) }, uNotchD: { value: new Vector4(0, 1, 0, 1) }, uGir: { value: new Float32Array(48) }, uGirY: { value: new Vector3(0, 0, 1) }, uCamL: { value: new Vector3() }, vWR: { value: new Matrix3() } });
export function vegMat(o = {}) {
  const def = {};
  if (o.plant) def.PLANT = 1;
  if (o.hero) def.HERO = 1;
  const uniforms = { ...propTex, ...vegU, uTrample: U.uTrample, uTrampleP: U.uTrampleP, ...(o.hero ? heroU() : {}), ...(o.uniforms || {}) };
  const m = makeMat({ name: o.name || 'vegetacao', lite: true, varyings: VARY, vpars: VPARS, vert: INST_VERT, fpars: FPARS, frag: FRAG, dpars: DPARS, dfrag: DFRAG, uniforms, defines: def, side: DoubleSide, noFlip: true, shadowSide: DoubleSide });
  return m;
}

// ---- Rochas, minérios e cristais ----
// Minérios na rocha, na ordem ferro, cobre, enxofre, carvão: cor do miolo, mancha em volta, metal e rugosidade.
// Vértice da pedra com veio: aMat.w = 1 + tipo e uv = distância até cada veio. Caroço: aMat = (ORE + tipo, y do centro, dano em que cai, 0) e uv = xz do centro
export const ORE = 30;
const ORES = /* glsl */ `
const vec3 ORE_C[4] = vec3[4](vec3(0.21, 0.17, 0.155), vec3(0.70, 0.30, 0.15), vec3(0.82, 0.63, 0.045), vec3(0.016, 0.016, 0.018));
const vec3 ORE_S[4] = vec3[4](vec3(0.215, 0.080, 0.034), vec3(0.055, 0.28, 0.205), vec3(0.46, 0.38, 0.09), vec3(0.045, 0.043, 0.042));
const vec2 ORE_M[4] = vec2[4](vec2(0.55, 0.48), vec2(0.80, 0.40), vec2(0.0, 0.60), vec2(0.0, 0.26));
`;
const ROCK_VERT = /* glsl */ `
  vUv = uv; vCol = color; vMat = aMat;
  float cy = cos(aI1.x), sy = sin(aI1.x);
  vec3 p0 = pos;
  // Pedaços que se soltam conforme o dano
  bool lump = aMat.x > ${ORE - 1}.5; vec3 h0 = lump ? vec3(uv.x, aMat.y, uv.y) : p0;
  float bh = h12(floor(normalize(h0 - vec3(0.0, 0.35, 0.0)).xz * 2.2 + floor(h0.y * 2.6) * 3.7) + aI1.y * 31.0);
  float lost = smoothstep(bh * 0.9 + 0.12, bh * 0.9 + 0.22, aI1.z);
  // Caroço de minério: cai quando o dano chega nele ou quando a pedra em volta se solta
  if (lump) p0 = mix(p0, vec3(0.0, h0.y * 0.55, 0.0), max(step(aMat.z, aI1.z), step(0.25, lost)) * 0.72);
  else {
    lost *= step(aMat.x, ${LAYER.CRYSTAL}.5) * step(${LAYER.ROCK - 1}.5, aMat.x);
    p0 = mix(p0, vec3(0.0, p0.y * 0.55, 0.0), lost * 0.30); vUv *= aI0.w;
  }
  vec3 p = p0 * aI0.w;
  p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
  wn = vec3(cy * nor.x + sy * nor.z, nor.y, -sy * nor.x + cy * nor.z);
  wp = aI0.xyz + p;
  float d = distance(aI0.xyz, uCam);
  vIn = vec4(aI1.y, aI1.z, smoothstep(uLod.x, uLod.y, d), 1.0 - smoothstep(uLod.z, uLod.w, d));
  vRk = vec2(aI1.w, lost);
  #ifdef DEPTH_PASS
    vIn.zw = vec2(1.0);
  #endif
`;
const ROCK_FRAG = /* glsl */ `
  if (vIn.z < 0.999 || vIn.w < 0.999) { float dz = ign(gl_FragCoord.xy); if (dz < 1.0 - vIn.z || dz >= vIn.w) discard; }
  float lay0 = floor(vMat.x + 0.5);
  if (lay0 == ${LAYER.ROCK}.0) {
    float dist = distance(cameraPosition, vWP), rl = floor(vRk.x + 0.5);
    if (vRk.y > 0.01) ng = normalize(mix(ng, normalize(cross(dFdx(vWP), dFdy(vWP))), vRk.y * 0.8));
    vec4 nA = texture(uNoise, vWP.xz * 0.0137), nB = texture(uNoise, (vWP.xz + vWP.y) * 0.071 + 0.37);
    vec3 p = vWP * 0.30;
    vec4 rc = triA(uTA, p, ng, rl); vec2 ra; float fn = smoothstep(60.0, 12.0, dist);
    vec3 rn = triN(uTB, p, ng, rl, 1.0 * fn, ra);
    s.alb = rc.rgb * rc.rgb * (0.70 + 0.62 * nB.r) * (0.76 + 0.5 * vIn.x);
    s.N = rn; s.rough = ra.x; s.ao = ra.y * vCol.a;
    float dm = vIn.y, cr = 0.0;
    if (dm > 0.01 || vMat.w > 0.5) {
      vec4 r1 = texture(uN3, vWP * 0.42 + vIn.x), r2 = texture(uN3, vWP * 1.25 + 0.3);
      // Veio de minério: faixa que corta a pedra, manchada em volta e com o minério à mostra no meio
      if (vMat.w > 0.5) {
        int k = int(vMat.w - 0.5); float px = max(length(dFdx(vWP)), length(dFdy(vWP)));
        float d = min(abs(vUv.x + (r1.g - 0.5) * 0.34 + (r2.r - 0.5) * 0.12), abs(vUv.y + (r1.r - 0.5) * 0.30 + (r2.g - 0.5) * 0.11) * 1.35);
        float w = 0.022 + 0.055 * smoothstep(0.10, 0.55, r1.b), q = max(w, px * 0.9), co = smoothstep(q, q * 0.55, d + (r2.b - 0.3) * 0.030) * min(1.0, 1.3 * w / q);
        s.alb = mix(s.alb, ORE_S[k] * (0.55 + 0.9 * r2.r), smoothstep(w * 5.0 + 0.05, w, d) * (0.35 + 0.65 * smoothstep(0.42, 0.60, r2.g + 0.10 * r1.b)) * 0.85);
        s.alb = mix(s.alb, ORE_C[k] * (0.60 + 0.8 * r2.g), co); s.metal = ORE_M[k].x * co; s.rough = mix(s.rough, ORE_M[k].y, co);
      }
      // Rachaduras que abrem com o dano, com a beirada esfarelada mais clara
      if (dm > 0.01) {
        vec3 i1 = isoLine(r1.r + (r2.r - 0.5) * 0.17, 1.1); float w1 = 0.004 + dm * 0.020;
        cr = max(line(i1, w1), line(isoLine(r2.g + (r1.g - 0.5) * 0.3, 3.6), 0.003 + dm * 0.008) * smoothstep(0.25, 0.6, dm));
        s.alb = mix(s.alb, s.alb * 1.55 + 0.02, max(vRk.y * 0.7, smoothstep(w1 * 4.5, w1, i1.x) * i1.y * (0.2 + 0.4 * dm)));
        s.alb *= 1.0 - cr * 0.90; s.ao *= 1.0 - cr * 0.6; s.metal *= 1.0 - cr; s.rough = mix(s.rough, 1.0, cr);
      }
    }
    float open = 1.0 - buried(vWP); vec4 tn = terrainN(vWP.xz); vec4 m1 = texture(uMats, vec3(vWP.xz / 2048.0 + 0.5, 1.0)) * open, m0 = texture(uMats, vec3(vWP.xz / 2048.0 + 0.5, 0.0)) * open;
    float moss = smoothstep(0.35, 0.75, ng.y + rc.a * 0.4 + (nB.g - 0.5) * 0.7) * (m0.w * 1.1 + m0.z * 0.5) * (1.0 - m1.z) * (1.0 - dm);
    s.alb = mix(s.alb, vec3(0.058, 0.086, 0.020) * (0.6 + 0.9 * rc.a), saturate(moss) * 0.82);
    // Pé da pedra: sombra de contato e o chão que se acumula nela (terra, areia ou neve)
    float hg = vWP.y - terrainH(vWP.xz), pe = smoothstep(0.30, 0.0, hg + (nB.g - 0.5) * 0.30 + (rc.a - 0.5) * 0.14) * open, sd = saturate(m0.x + m0.y);
    s.alb = mix(s.alb, mix(mix(vec3(0.115, 0.080, 0.048), vec3(0.46, 0.34, 0.19), sd), vec3(0.76, 0.82, 0.90), m1.z), pe * mix(0.55, 0.85, max(sd, m1.z)));
    s.rough = mix(s.rough, 0.9, pe); s.metal *= 1.0 - pe; s.ao *= 1.0 - 0.48 * smoothstep(0.40, 0.0, hg) * open;
    float sn = smoothstep(0.42, 0.62, ng.y + (rc.a - 0.5) * 0.3) * smoothstep(0.2, 0.6, m1.z + uWeather.z * 0.5) * (1.0 - vRk.y) * open;
    s.alb = mix(s.alb, vec3(0.80, 0.85, 0.92), sn); s.rough = mix(s.rough, 0.7, sn);
    s.alb = mix(s.alb, vec3(0.075, 0.07, 0.07), uWeather.w * smoothstep(0.4, 0.9, ng.y) * 0.6 * open);
    float wt = max(uWeather.x * open * smoothstep(-0.2, 0.6, ng.y) * (1.0 - sn), smoothstep(0.75, 0.1, vWP.y) * 0.9);
    s.alb *= mix(1.0, 0.55, wt); s.rough = mix(s.rough, 0.24, wt * 0.85);
    s.ao *= mix(1.0, 0.5 + 0.5 * tn.z, open); s.rim = 0.16;
  } else if (lay0 > ${ORE - 1}.5) {
    int k = int(lay0) - ${ORE}; vec4 r = texture(uN3, vWP * 1.9 + vIn.x); float c = smoothstep(0.30, 0.50, r.r + (r.g - 0.5) * 0.5);
    // Faces quebradas, não um ovo liso
    vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP))); fn *= sign(dot(fn, V));
    s.alb = mix(ORE_S[k] * 0.8, ORE_C[k], c) * (0.55 + 0.9 * r.g); s.metal = ORE_M[k].x * c; s.rough = mix(0.85, ORE_M[k].y, c);
    s.N = normalize(mix(ng, fn, 0.75) + (r.rgb - 0.5) * 0.35); s.ao = vCol.a; s.rim = 0.16;
  } else if (lay0 == ${LAYER.CRYSTAL}.0) {
    vec3 N = normalize(cross(dFdx(vWP), dFdy(vWP))); N *= sign(dot(N, V)); ng = N;
    vec3 bp; float core = crystalGlow(N, V, vWP, 0.42, bp), pu = 0.82 + 0.18 * sin(uTime * 0.9 + vIn.x * 30.0 + vWP.y * 0.6);
    vec3 c = vCol.rgb;
    s.alb = c * 0.16; s.N = normalize(N + bp * 0.12); s.rough = 0.10; s.spec = 2.2; s.ao = vCol.a; s.rim = 0.5;
    s.sss = 1.0; s.sssCol = c * 0.9;
    s.emis = c * core * pu * vMat.w * (1.0 - vIn.y * 0.55) * 0.62 * uGlow * (1.0 + 5.0 * uVio);
  } else {
    ${propSurface}
    s.alb *= 0.8 + 0.4 * vIn.x;
  }
`;

export function rockMat(uniforms) {
  return makeMat({
    name: 'rochas',
    varyings: VARY + 'varying vec2 vRk;\n',
    vpars: `attribute vec4 color;\nattribute vec4 aMat;\nattribute vec4 aI0;\nattribute vec4 aI1;\nuniform vec4 uLod;\n`,
    vert: ROCK_VERT,
    fpars: `uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\nuniform highp sampler2DArray uTA;\nuniform highp sampler2DArray uTB;\nuniform highp sampler2DArray uMats;\nuniform float uGlow;\n${VEINS}\n${ORES}\n${CRYSTAL}\n${DITHER}`,
    frag: ROCK_FRAG,
    uniforms: { ...propTex, ...rockU, uN3: U.uN3, uGlow: vegGlow, ...uniforms },
    side: FrontSide,
  });
}
const vegGlow = { value: 1 };

// ---- Impostores ----
export function impostorMat(uniforms) {
  return makeMat({
    name: 'impostores',
    lite: true,
    varyings: 'varying vec4 vUA;\nvarying vec3 vW;\nvarying vec4 vP;\n',
    vpars: `attribute vec4 aC;\nattribute vec4 aP;\nuniform vec4 uSp[16];\nuniform vec4 uLod;\n`,
    vert: /* glsl */ `
      vec3 toC = uCam - pos; float d = length(toC);
      vec2 dv = normalize(toC.xz + 1e-4); int k = int(aC.z + 0.5); vec4 sp = uSp[k];
      float sc = aP.x * 4.0, yaw = aP.y * 6.2831853;
      float vis = step(uLod.x, d) * step(0.01, aP.x);
      vec3 right = vec3(dv.y, 0.0, -dv.x);
      float g = windGust(pos.xz) * 0.35;
      wp = pos + (right * (aC.x * 2.0 - 1.0) * sp.x + vec3(0.0, sp.z + aC.y * (sp.y - sp.z), 0.0)) * sc * vis;
      wp.xz += uWind.xy * aC.y * aC.y * g * (0.6 + 0.4 * sin(uTime + aP.z * 40.0)) * vis;
      wn = vec3(dv.x, 0.0, dv.y);
      float cy = cos(yaw), sy = sin(yaw); vec2 md = vec2(cy * dv.x - sy * dv.y, sy * dv.x + cy * dv.y);
      float f = fract(atan(md.x, md.y) / 6.2831853 + 1.0) * 8.0, i0 = floor(f); float w = f - i0;
      float base = float(k) * 8.0; float a = base + mod(i0, 8.0), b = base + mod(i0 + 1.0, 8.0);
      vec2 inset = mix(vec2(0.012, 0.006), vec2(0.988, 0.994), aC.xy);
      vUA = vec4((vec2(mod(a, 16.0), floor(a / 16.0)) + inset) * vec2(0.0625, 0.125), (vec2(mod(b, 16.0), floor(b / 16.0)) + inset) * vec2(0.0625, 0.125));
      vW = vec3(smoothstep(0.25, 0.75, w), yaw, smoothstep(uLod.x, uLod.y, d));
      vP = vec4(aP.z, aP.w, 0.0, 0.0);`,
    fpars: `uniform sampler2D uIA;\nuniform sampler2D uIN;\nuniform float uIS;\n${DITHER}`,
    frag: /* glsl */ `
      float dz = ign(gl_FragCoord.xy); if (dz < 1.0 - vW.z) discard;
      vec2 dx = dFdx(vUA.xy), dy = dFdy(vUA.xy);
      vec2 u = fract(dz * 7.13 + 0.37) < vW.x ? vUA.zw : vUA.xy;
      // O nível de detalhe vem da vista a: as duas vistas têm a mesma escala, e a troca entre elas ponto a ponto confundiria a placa
      float ml = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * uIS * uIS + 1e-6));
      vec4 t = textureLod(uIA, u, ml); vec4 nz = texture(uNoise, vUA.xy * vec2(9.0, 5.0) + vP.x * 7.0);
      if (t.a * (1.0 + ml * 0.35) < 0.26 + 0.62 * nz.r) discard;
      vec4 n = textureLod(uIN, u, ml);
      vec3 m = normalize(n.xyz * 2.0 - 1.0); float c = cos(vW.y), q = sin(vW.y);
      s.N = vec3(c * m.x + q * m.z, m.y, -q * m.x + c * m.z); ng = s.N;
      s.alb = t.rgb * t.rgb * mix(vec3(0.84, 0.92, 0.78), vec3(1.14, 1.07, 0.98), vP.x) * (0.62 + 1.0 * nz.g);
      s.N = normalize(s.N + (nz.rgb - 0.5) * 1.1); s.ao = n.a * (0.72 + 0.5 * nz.r); s.rough = 0.75; s.spec = 0.3; s.wrap = 0.32; s.sss = 0.7; s.sssCol = s.alb * vec3(1.55, 1.75, 0.62);
      float sn = vP.y * smoothstep(-0.05, 0.55, s.N.y + (t.g - 0.35) * 0.9) * SNOWY(nz.b, n.a) * 0.92; s.alb = mix(s.alb, vec3(0.78, 0.84, 0.92), sn);`,
    uniforms,
    side: DoubleSide,
    noFlip: true,
    shadow: false,
  });
}

// Captura das vistas: modo 0 grava cor, modo 1 grava normal + oclusão
export function captureMat() {
  return new ShaderMaterial({
    uniforms: { ...propTex, ...vegU, uMode: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec4 color; attribute vec4 aMat; varying vec2 vUv; varying vec4 vCol; varying vec4 vMat; varying vec3 vN2;
      void main() { vUv = uv; vCol = color; vMat = aMat; vN2 = normal; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform highp sampler2DArray uPA; uniform sampler2D uFA; uniform float uMode; varying vec2 vUv; varying vec4 vCol; varying vec4 vMat; varying vec3 vN2;
      void main() {
        vec3 a;
        if (vMat.x < -0.5) { vec4 t = texture2D(uFA, vUv); if (t.a < 0.35) discard; a = t.rgb * t.rgb * vCol.rgb; }
        else { vec3 t = texture(uPA, vec3(vUv, floor(vMat.x + 0.5))).rgb; a = t * t * 2.0 * vCol.rgb; }
        gl_FragColor = uMode < 0.5 ? vec4(sqrt(a), 1.0) : vec4(normalize(vN2) * 0.5 + 0.5, vCol.a);
      }`,
    side: DoubleSide,
    blending: NoBlending,
    toneMapped: false,
  });
}
