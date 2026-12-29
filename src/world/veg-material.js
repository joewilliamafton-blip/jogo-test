// Materiais da vegetação e das rochas: vento por peso, translucidez, corte no tronco, rachaduras, cristal e impostores.
import { ShaderMaterial, DoubleSide, NoBlending, FrontSide } from 'three';
import { makeMat, propTex, propSurface, U } from '../render/materials.js';
import { LAYER } from '../render/textures.js';
import { CRYSTAL } from '../render/glsl.js';

export const vegU = { uFA: { value: null }, uFAs: { value: 2048 } };
export const rockU = { uTA: { value: null }, uTB: { value: null } };

const VARY = 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\nvarying vec4 vIn;\n';
const DITHER = /* glsl */ `
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
#define SNOWY(n, a) mix(1.0, smoothstep(0.34, 0.60, (n) + 0.16 * (1.0 - (a))), 0.35 + 0.5 * (a))
`;
const LEAF_CUT = /* glsl */ `
  vec2 lpx = vUv * uFAs, ldx = dFdx(lpx), ldy = dFdy(lpx);
  float lml = max(0.0, 0.5 * log2(max(dot(ldx, ldx), dot(ldy, ldy)) + 1e-6));
  vec4 lt = texture(uFA, vUv);
  if (lt.a * (1.0 + lml * 0.30) < 0.42) discard;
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
#ifdef PLANT
uniform sampler2D uTrample;
uniform vec4 uTrampleP;
#endif
`;

const HERO_PARS = /* glsl */ `
#ifdef HERO
varying vec3 vLP;
uniform vec4 uNotch;   // altura, profundidade, meia abertura, raio do tronco
uniform vec2 uNotchD;  // direção do corte no espaço da árvore
uniform vec4 uCut;     // comprimento restante, 1 = sem copa, 1/escala
uniform vec3 uCamL;    // câmera no espaço da árvore
#endif
`;
const HERO_CLIP = /* glsl */ `
#ifdef HERO
  if (vLP.y > uCut.x) discard;
  if (uCut.y > 0.5 && (vMat.x < -0.5 || vMat.z > 0.1)) discard;
#endif
`;
// Corte em cunha calculado por raio: mostra o miolo da madeira sem precisar de geometria extra
const HERO_NOTCH = /* glsl */ `
#ifdef HERO
  if (uNotch.y > 0.001 && abs(vLP.y - uNotch.x) < uNotch.z && vMat.z < 0.1) {
    float k = uNotch.y / uNotch.z, c0 = uNotch.w - uNotch.y;
    vec2 cd = uNotchD; float pc = dot(vLP.xz, cd), yy = vLP.y - uNotch.x;
    if (pc > c0 + k * abs(yy)) {
      vec3 rd = normalize(vLP - uCamL);
      float rc = dot(rd.xz, cd);
      float tu = -(pc - c0 - k * yy) / (rc - k * rd.y + 1e-5), tl = -(pc - c0 + k * yy) / (rc + k * rd.y + 1e-5);
      vec3 hu = vLP + rd * tu, hl = vLP + rd * tl;
      bool ou = tu > 0.0 && hu.y >= uNotch.x - 0.002, ol = tl > 0.0 && hl.y <= uNotch.x + 0.002;
      vec3 h; float t = 1e5; float sg = 1.0;
      if (ou && tu < t) { t = tu; h = hu; sg = -1.0; }
      if (ol && tl < t) { t = tl; h = hl; sg = 1.0; }
      if (t > 9e4 || length(h.xz) > uNotch.w * 1.12) discard;
      float gr = texture(uNoise, vec2(dot(h.xz, vec2(-cd.y, cd.x)) * 0.9, h.y * 3.0)).r, r = length(h.xz);
      vec3 inner = mix(vec3(0.52, 0.33, 0.16), vec3(0.70, 0.50, 0.28), gr) * (0.82 + 0.18 * sin(r * 90.0 + gr * 5.0));
      s.alb = inner; s.rough = 0.8; s.metal = 0.0; s.emis = vec3(0.0);
      vec3 ln = normalize(vec3(cd.x, sg / max(k, 0.2), cd.y));
      s.N = normalize(vWR * ln); ng = s.N;
      s.ao = 0.45 + 0.55 * smoothstep(c0, uNotch.w, dot(h.xz, cd));
    }
  }
#endif
`;

const FRAG = /* glsl */ `
  #ifndef HERO
  if (vIn.z < 0.999 || vIn.w < 0.999) { float dz = ign(gl_FragCoord.xy); if (dz < 1.0 - vIn.z || dz >= vIn.w) discard; }
  #endif
  ${HERO_CLIP}
  if (vMat.x < -0.5) {
    ${LEAF_CUT}
    // Folhagem colada na câmera se desfaz para não tapar a visão
    float nd = distance(vWP, cameraPosition); if (nd < 1.7 && ign(gl_FragCoord.xy + 3.0) > (nd - 0.75) * 1.05) discard;
    vec3 tint = mix(vec3(0.84, 0.92, 0.78), vec3(1.14, 1.07, 0.98), vIn.x);
    s.alb = lt.rgb * lt.rgb * vCol.rgb * tint * 1.12;
    s.ao = vCol.a; s.rough = mix(0.62, 0.34, uWeather.x); s.spec = 0.45;
    s.sss = vMat.w * 0.95; s.sssCol = s.alb * vec3(1.55, 1.75, 0.62); s.wrap = 0.32;
    s.rim = 0.12;
    // A neve pousa só na face de cima e em manchas: por baixo e nas pontas as agulhas continuam verdes
    vec3 fq = cross(dFdx(vWP), dFdy(vWP)); float topo = fq.y * sign(dot(fq, cameraPosition - vWP)) / (length(fq) + 1e-9);
    float sn = max(vIn.y, 0.0); if (sn > 0.0) sn *= smoothstep(-0.05, 0.55, ng.y + (lt.g - 0.35) * 0.9) * smoothstep(-0.12, 0.30, topo) * SNOWY(textureLod(uNoise, vWP.xz * 0.55 + vWP.y * 0.27, 1.0).r, vCol.a);
    s.alb = mix(s.alb, vec3(0.78, 0.84, 0.92), sn); s.sss *= 1.0 - sn * 0.7;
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
  ${HERO_CLIP}
  if (vMat.x < -0.5) { ${LEAF_CUT} }
`;
const FPARS = `uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\nuniform sampler2D uFA;\nuniform float uFAs;\n${HERO_PARS}${DITHER}
#ifdef HERO
uniform mat3 vWR;
#endif
`;
const DPARS = `uniform sampler2D uFA;\nuniform float uFAs;\n${HERO_PARS}`;

export function vegMat(o = {}) {
  const def = {};
  if (o.plant) def.PLANT = 1;
  if (o.hero) def.HERO = 1;
  const uniforms = { ...propTex, ...vegU, uTrample: U.uTrample, uTrampleP: U.uTrampleP, ...(o.uniforms || {}) };
  const m = makeMat({ name: o.name || 'vegetacao', varyings: VARY, vpars: VPARS, vert: INST_VERT, fpars: FPARS, frag: FRAG, dpars: DPARS, dfrag: DFRAG, uniforms, defines: def, side: DoubleSide, noFlip: true, shadowSide: DoubleSide });
  return m;
}

// ---- Rochas, minérios e cristais ----
const ROCK_VERT = /* glsl */ `
  vUv = uv; vCol = color; vMat = aMat;
  float cy = cos(aI1.x), sy = sin(aI1.x);
  vec3 p0 = pos;
  // Pedaços que se soltam conforme o dano
  float bh = h12(floor(normalize(p0 - vec3(0.0, 0.35, 0.0)).xz * 2.2 + floor(p0.y * 2.6) * 3.7) + aI1.y * 31.0);
  float lost = smoothstep(bh * 0.9 + 0.12, bh * 0.9 + 0.22, aI1.z) * step(aMat.x, ${LAYER.CRYSTAL}.5) * step(${LAYER.ROCK - 1}.5, aMat.x);
  p0 = mix(p0, vec3(0.0, p0.y * 0.55, 0.0), lost * 0.30);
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
    // Rachaduras: linhas de contorno do ruído, mais largas com o dano
    float dm = vIn.y;
    if (dm > 0.01) {
      vec3 an = abs(ng); vec2 cuv = an.y > max(an.x, an.z) ? vWP.xz : an.x > an.z ? vWP.zy : vWP.xy;
      vec4 c1 = texture(uNoise, cuv * 0.17 + vIn.x), c2 = texture(uNoise, cuv * 0.43 + 0.3);
      float w = 0.004 + dm * 0.030; float cr = max(smoothstep(w, w * 0.25, abs(c1.r - 0.5)), smoothstep(w, w * 0.2, abs(c2.g - 0.5)) * smoothstep(0.35, 0.8, dm));
      s.alb = mix(s.alb, s.alb * 1.55 + 0.02, max(vRk.y, smoothstep(0.62, 0.78, c2.r + dm * 0.35) * dm) * 0.7);
      s.alb *= 1.0 - cr * 0.86; s.ao *= 1.0 - cr * 0.6;
    }
    float open = 1.0 - buried(vWP); vec4 tn = terrainN(vWP.xz); vec4 m1 = texture(uMats, vec3(vWP.xz / 2048.0 + 0.5, 1.0)) * open, m0 = texture(uMats, vec3(vWP.xz / 2048.0 + 0.5, 0.0)) * open;
    float moss = smoothstep(0.35, 0.75, ng.y + rc.a * 0.4 + (nB.g - 0.5) * 0.7) * (m0.w * 1.1 + m0.z * 0.5) * (1.0 - m1.z) * (1.0 - dm);
    s.alb = mix(s.alb, vec3(0.058, 0.086, 0.020) * (0.6 + 0.9 * rc.a), saturate(moss) * 0.82);
    float sn = smoothstep(0.42, 0.62, ng.y + (rc.a - 0.5) * 0.3) * smoothstep(0.2, 0.6, m1.z + uWeather.z * 0.5) * (1.0 - vRk.y) * open;
    s.alb = mix(s.alb, vec3(0.80, 0.85, 0.92), sn); s.rough = mix(s.rough, 0.7, sn);
    s.alb = mix(s.alb, vec3(0.075, 0.07, 0.07), uWeather.w * smoothstep(0.4, 0.9, ng.y) * 0.6 * open);
    float wt = max(uWeather.x * open * smoothstep(-0.2, 0.6, ng.y) * (1.0 - sn), smoothstep(0.75, 0.1, vWP.y) * 0.9);
    s.alb *= mix(1.0, 0.55, wt); s.rough = mix(s.rough, 0.24, wt * 0.85);
    s.ao *= mix(1.0, 0.5 + 0.5 * tn.z, open); s.rim = 0.16;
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
    fpars: `uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\nuniform highp sampler2DArray uTA;\nuniform highp sampler2DArray uTB;\nuniform highp sampler2DArray uMats;\nuniform float uGlow;\n${CRYSTAL}\n${DITHER}`,
    frag: ROCK_FRAG,
    uniforms: { ...propTex, ...rockU, uGlow: vegGlow, ...uniforms },
    side: FrontSide,
  });
}
export const vegGlow = { value: 1 };

// ---- Impostores ----
export function impostorMat(uniforms) {
  return makeMat({
    name: 'impostores',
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
      vec4 t = textureGrad(uIA, u, dx, dy); vec4 nz = texture(uNoise, vUA.xy * vec2(9.0, 5.0) + vP.x * 7.0);
      float ml = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * uIS * uIS + 1e-6));
      if (t.a * (1.0 + ml * 0.35) < 0.26 + 0.62 * nz.r) discard;
      vec4 n = textureGrad(uIN, u, dx, dy);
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
