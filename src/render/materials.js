// Fábrica de materiais. Todos usam a mesma iluminação (glsl.js) e ganham uma variante para o passe de sombra.
import { ShaderMaterial, FrontSide, DoubleSide, BackSide, NormalBlending, NoBlending } from 'three';
import { U } from './uniforms.js';
import { PARS, VERT, FRAG, LITE, SUBMERGE, TRIPLANAR } from './glsl.js';
import { mobile } from './budget.js';

const GLOBALS = ['uTime', 'uVio', 'uWind', 'uWeather', 'uCam', 'uPlayerPos', 'uNoise', 'uHeightTex', 'uNormTex', 'uSunDir', 'uSunCol', 'uAmb', 'uFog', 'uFogTint', 'uUnder', 'uUnderCol', 'uSkyLut', 'uTerrSh', 'uShN', 'uShF', 'uShNM', 'uShFM', 'uShNP', 'uShFP', 'uCloudSh', 'uPN', 'uPL', 'uPC', 'uAmbK', 'uCvT', 'uCvO', 'uCvS', 'uCvK', 'uCvW'];

const defines = { SHADOW_Q: 2, FAR_SHADOW: 1, QUALITY: 2, MOBILE: mobile ? 1 : 0 };
const registry = new Set();
export const materials = () => registry;

// Material de uso passageiro (cenas): solta o programa e sai da lista de qualidade
export function dropMat(m) {
  registry.delete(m);
  m.userData.depth?.dispose();
  m.dispose();
}
export function setQualityDefines(d) {
  Object.assign(defines, d);
  for (const m of registry) {
    Object.assign(m.defines, d);
    m.needsUpdate = true;
  }
}

const NMAT = /* glsl */ `
vec3 nmul(mat4 M, vec3 n) { mat3 m = mat3(M); return normalize(m * (n / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))); }
`;

const BUMP = /* glsl */ `
vec3 bumpN(vec3 N, vec3 p, vec2 uv, vec2 nxy, float k) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * du1.x + b * du2.x, B = a * du1.y + b * du2.y;
  float im = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-14);
  return normalize(N + (T * nxy.x + B * nxy.y) * im * k);
}
`;

// lite: iluminação leve (glsl.js, LITE), com sombra larga e névoa calculadas no vértice; nevoa: só a névoa no vértice
export function makeMat(o) {
  const vary = `varying vec3 vWP;\nvarying vec3 vN;\n${o.varyings || ''}\n`, own = o.vpars?.includes('uniform sampler2D uSkyLut');
  const nv = o.lite || o.nevoa, lv = nv ? `#ifndef DEPTH_PASS\n${own ? '' : FRAG}${o.lite ? 'varying float vSv; ' : ''}varying vec3 vFT; varying vec3 vFC;\n#endif\n` : '';
  const vs = `${PARS}${VERT}${NMAT}${vary}${o.vpars || ''}${lv}
#ifdef USE_SKINNING
#include <skinning_pars_vertex>
#endif
void main() {
  vec3 pos = position;
  ${o.noNormal ? 'vec3 nor = vec3(0.0, 1.0, 0.0);' : 'vec3 nor = normal;'}
  #ifdef USE_SKINNING
    #include <skinbase_vertex>
    vec3 objectNormal = nor;
    #include <skinnormal_vertex>
    nor = objectNormal;
    vec3 transformed = pos;
    #include <skinning_vertex>
    pos = transformed;
  #endif
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vec3 wp, wn;
  ${o.vert || 'wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);'}
  vWP = wp; vN = wn;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  ${nv ? `#ifndef DEPTH_PASS\n${o.lite ? 'vSv = sunWide(wp); ' : ''}fogAt(wp, vFT, vFC);\n#endif` : ''}
  ${o.vend || ''}
}`;
  const fs = `${o.lite ? '#undef SHADOW_Q\n#define SHADOW_Q 1\n#define FAR_ONE\n' : ''}${PARS}${FRAG}${o.lite ? LITE : nv ? 'varying vec3 vFT; varying vec3 vFC;\n' : ''}${SUBMERGE}${TRIPLANAR}${BUMP}${vary}${o.fpars || ''}
void main() {
  vec3 V = normalize(cameraPosition - vWP);
  vec3 ng = normalize(vN);
  ${o.side === DoubleSide && !o.noFlip ? 'if (!gl_FrontFacing) ng = -ng;' : ''}
  Surf s = newSurf(); s.N = ng;
  ${o.frag || ''}
  vec3 col = ${o.unlit ? 's.emis' : o.lite ? 'shadeLite(s, vWP, V, ng)' : 'shade(s, vWP, V, ng)'};
  ${o.post || ''}
  ${o.noSea ? '' : 'if (vWP.y < 0.0 && uUnder.x < 0.5) col = seaAbsorb(col, -vWP.y, V);'}
  ${o.noFog ? '' : nv ? 'col = col * vFT + vFC;' : 'col = applyFog(col, vWP);'}
  gl_FragColor = vec4(min(col, vec3(60.0)), s.alpha);
}`;
  const uniforms = { ...(o.uniforms || {}) };
  for (const g of GLOBALS) uniforms[g] = U[g];
  const m = new ShaderMaterial({
    name: o.name || '',
    vertexShader: vs,
    fragmentShader: fs,
    uniforms,
    defines: { ...defines, ...(o.defines || {}) },
    side: o.side ?? FrontSide,
    transparent: !!o.transparent,
    depthWrite: o.depthWrite ?? !o.transparent,
    depthTest: o.depthTest ?? true,
    blending: o.blending ?? (o.transparent ? NormalBlending : NoBlending),
    premultipliedAlpha: !!o.premultiplied,
    toneMapped: false,
  });
  if (o.polygonOffset) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = o.polygonOffset;
    m.polygonOffsetUnits = o.polygonOffset;
  }
  registry.add(m);
  if (o.shadow !== false && !o.transparent) {
    const df = `${PARS}${vary}${o.dpars || ''}\nvoid main() { ${o.dfrag || ''} gl_FragColor = vec4(1.0); }`;
    m.userData.depth = new ShaderMaterial({
      name: (o.name || '') + '-sombra',
      vertexShader: vs,
      fragmentShader: df,
      uniforms,
      defines: { ...(o.defines || {}), DEPTH_PASS: 1 },
      side: o.shadowSide ?? (o.side === FrontSide || o.side === undefined ? BackSide : DoubleSide),
      colorWrite: false,
      blending: NoBlending,
      toneMapped: false,
    });
  }
  return m;
}

// ---- Material universal de objetos: camada de textura + cor por vértice ----
// atributos: color (rgb + oclusão), aMat (camada, rugosidade, metal, brilho)
export const propTex = { uPA: { value: null }, uPB: { value: null } };

const PROP_VARY = 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\n';
export const propSurface = /* glsl */ `
  float lay = floor(vMat.x + 0.5);
  vec4 ta = texture(uPA, vec3(vUv, lay)), tb = texture(uPB, vec3(vUv, lay));
  s.alb = ta.rgb * ta.rgb * 2.0 * vCol.rgb;
  s.N = bumpN(ng, vWP, vUv, tb.xy * 2.0 - 1.0, 1.0);
  s.rough = clamp(tb.z * vMat.y, 0.05, 1.0);
  s.metal = vMat.z;
  s.ao = tb.w * vCol.a;
  s.emis = vCol.rgb * vMat.w * ta.rgb * 2.0;
  float wet = uWeather.x * smoothstep(-0.1, 0.7, ng.y) * smoothstep(0.35, 0.7, vCol.a);
  wet = max(wet, smoothstep(0.35, 0.0, vWP.y) * step(-0.5, vWP.y) * 0.8);
  // Fração da camada marca vértices debaixo de telhado: ali não chove nem cresce musgo
  float shel = clamp((vMat.x - lay) * 5.0, 0.0, 1.0); wet *= 1.0 - shel;
  s.alb *= mix(1.0, 0.62, wet * (1.0 - s.metal));
  s.rough = mix(s.rough, 0.22, wet * 0.85);
  s.N = normalize(mix(s.N, ng, wet * 0.45));
  s.rim = 0.25;
`;

export function propMat(o = {}) {
  return makeMat({
    name: 'objetos',
    varyings: PROP_VARY + (o.varyings || ''),
    vpars: `attribute vec4 color;\nattribute vec4 aMat;\n#ifdef INST_TINT\nattribute vec4 aTint;\n#endif\n${o.vpars || ''}`,
    vert: `vUv = uv; vCol = color; vMat = aMat;
      #ifdef INST_TINT
      vCol.rgb *= aTint.rgb;
      #endif
      ${o.vert || 'wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);'}`,
    fpars: `uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;\n${o.fpars || ''}`,
    frag: propSurface + (o.frag || ''),
    dpars: o.dpars,
    dfrag: o.dfrag,
    post: o.post,
    uniforms: { ...propTex, ...(o.uniforms || {}) },
    defines: o.defines,
    side: o.side,
    transparent: o.transparent,
    shadowSide: o.shadowSide,
    depthWrite: o.depthWrite,
    noSea: o.noSea,
  });
}

export { U };
