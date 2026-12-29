// Terreno: LOD contínuo por quadtree (CDLOD), um único draw instanciado, 12 solos + 4 rochas com mistura por altura.
import { BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, DynamicDrawUsage, Mesh, DataTexture, DataArrayTexture, RGFormat, RGBAFormat, HalfFloatType, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping, DataUtils, Vector2, Frustum, Matrix4, Box3 } from 'three';
import { N, NC, Q, HALF } from './world-data.js';
import { makeMat, U } from '../render/materials.js';
import { BUDGET, mobile } from '../render/budget.js';

const GRID = 32, LEVELS = 6, MAX = 220;

export function makeWorldTextures(world, quality) {
  // Altura em RG16F: parte grossa exata + resíduo, filtrável em qualquer aparelho
  const half = new Uint16Array(N * N * 2), H = world.h;
  const lut = new Map();
  const toHalf = (v) => {
    let r = lut.get(v);
    if (r === undefined) lut.set(v, (r = DataUtils.toHalfFloat(v)));
    return r;
  };
  for (let i = 0; i < N * N; i++) {
    const c = Math.round(H[i] * 4) / 4;
    half[i * 2] = toHalf(c);
    half[i * 2 + 1] = toHalf(Math.round((H[i] - c) * 4096) / 4096);
  }
  const height = new DataTexture(half, N, N, RGFormat, HalfFloatType);
  height.minFilter = height.magFilter = LinearFilter;
  height.wrapS = height.wrapT = ClampToEdgeWrapping;
  height.needsUpdate = true;

  const step = quality === 0 ? 2 : 1, M = N / step;
  const nd = new Uint8Array(M * M * 4);
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const X = x * step, Y = y * step, i = Y * N + X;
      const l = H[X > 0 ? i - 1 : i], r = H[X < N - 1 ? i + 1 : i], u = H[Y > 0 ? i - N : i], d = H[Y < N - 1 ? i + N : i];
      let nx = l - r, nz = u - d;
      const len = Math.sqrt(nx * nx + 4 + nz * nz);
      nx /= len;
      nz /= len;
      const o = (y * M + x) * 4;
      // Oclusão e densidade de mata interpoladas do mapa de 4 m
      const qu = Math.min(Q - 1.001, Math.max(0, (X + 0.5) / 4 - 0.5)), qv = Math.min(Q - 1.001, Math.max(0, (Y + 0.5) / 4 - 0.5));
      const qi = qu | 0, qj = qv | 0, fu = qu - qi, fv = qv - qj, k = qj * Q + qi;
      const b = (a) => (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + Q] * (1 - fu) + a[k + Q + 1] * fu) * fv;
      nd[o] = nx * 127.5 + 127.5;
      nd[o + 1] = nz * 127.5 + 127.5;
      nd[o + 2] = b(world.ao);
      nd[o + 3] = b(world.trees);
    }
  }
  const norm = new DataTexture(nd, M, M, RGBAFormat, UnsignedByteType);
  norm.minFilter = LinearMipmapLinearFilter;
  norm.magFilter = LinearFilter;
  norm.generateMipmaps = true;
  norm.anisotropy = 2;
  norm.needsUpdate = true;

  const layers = 3, md = new Uint8Array(Q * Q * 4 * layers);
  for (let c = 0; c < 12; c++) {
    const L = c >> 2, ch = c & 3, src = world.mats.subarray(c * Q * Q, (c + 1) * Q * Q), base = L * Q * Q * 4;
    for (let i = 0; i < Q * Q; i++) md[base + i * 4 + ch] = src[i];
  }
  const mats = new DataArrayTexture(md, Q, Q, layers);
  mats.format = RGBAFormat;
  mats.type = UnsignedByteType;
  mats.minFilter = mats.magFilter = LinearFilter;
  mats.needsUpdate = true;

  // Água doce: nível (dilatado) + máscara
  const lv = world.water.slice(), mask = new Float32Array(NC * NC);
  for (let i = 0; i < NC * NC; i++) mask[i] = lv[i] > -900 ? 1 : 0;
  for (let it = 0; it < 4; it++) {
    const p = lv.slice();
    for (let y = 1; y < NC - 1; y++) {
      for (let x = 1; x < NC - 1; x++) {
        const i = y * NC + x;
        if (p[i] > -900) continue;
        let s = 0, n = 0;
        for (const j of [i - 1, i + 1, i - NC, i + NC]) {
          if (p[j] > -900) {
            s += p[j];
            n++;
          }
        }
        if (n) lv[i] = s / n;
      }
    }
  }
  const wd = new Uint16Array(NC * NC * 2);
  for (let i = 0; i < NC * NC; i++) {
    wd[i * 2] = DataUtils.toHalfFloat(lv[i] > -900 ? lv[i] : -60);
    wd[i * 2 + 1] = DataUtils.toHalfFloat(mask[i]);
  }
  const water = new DataTexture(wd, NC, NC, RGFormat, HalfFloatType);
  water.minFilter = water.magFilter = LinearFilter;
  water.needsUpdate = true;
  U.uHeightTex.value = height;
  U.uNormTex.value = norm;
  U.uWaterTex.value = water;
  return { height, norm, mats, water };
}

// Amostragem de solo compartilhada (terreno e teto das cavernas)
export const GROUND = /* glsl */ `
uniform highp sampler2DArray uTA;
uniform highp sampler2DArray uTB;
uniform highp sampler2DArray uMats;
uniform sampler2D uPrints;
uniform vec4 uPrintsP;
uniform sampler2D uWaterTex;
uniform sampler2D uRefl;
uniform vec4 uReflP;
uniform mat4 uReflM;
uniform vec4 uTilled[24];
uniform int uTilledN;
uniform vec3 uTilledB;
float rainRing(vec2 p, float t) {
  float r = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (1.7 + float(k) * 0.8) + float(k) * 7.3; vec2 c = floor(q), f = fract(q) - 0.5; float h = h12(c + float(k) * 19.0); float a = fract(t * 1.3 + h); float d = length(f - (h22(c) - 0.5) * 0.5);
    r += sin((d - a * 0.45) * 46.0) * smoothstep(0.10, 0.0, abs(d - a * 0.45)) * (1.0 - a);
  }
  return r;
}
`;

// Boca de caverna vista de longe: o relevo ainda está fechado, então a abertura é pintada de escuro
const DARK = /* glsl */ `
uniform vec4 uDk[4];
float mouthDark(vec3 p) {
  float k = 1.0;
  for (int i = 0; i < 2; i++) { vec4 c = uDk[i * 2], r = uDk[i * 2 + 1]; if (c.w < 0.001) continue; vec3 q = p - c.xyz; float a = r.w, u = q.x * cos(a) - q.z * sin(a), v = q.x * sin(a) + q.z * cos(a); k = min(k, mix(1.0, smoothstep(0.72, 1.04, length(vec3(u, q.y, v) / r.xyz)), c.w)); }
  return k;
}
`;

export const GROUND_FRAG = /* glsl */ `
  float dist = distance(cameraPosition, vWP);
  vec2 xz = vWP.xz, muv = xz / 2048.0 + 0.5;
  vec4 nA = texture(uNoise, xz * 0.0137), nB = texture(uNoise, xz * 0.071 + 0.37);
  vec2 jt = (vec2(nA.r + nB.g * 0.5, nA.g + nB.r * 0.5) - 0.75) * 0.0052;
  vec4 m0 = texture(uMats, vec3(muv + jt, 0.0)), m1 = texture(uMats, vec3(muv + jt, 1.0)), m2 = texture(uMats, vec3(muv + jt, 2.0));
  float snowW = m1.z;
  vec3 Ng = ng;
  float up = Ng.y;
  float wv = nA.g - 0.5 + (nB.r - 0.5) * 0.6;
  #ifdef MOUND
  float rockW = 0.0;
  #else
  float rockW = smoothstep(0.80, 0.70, up + wv * 0.10 - snowW * 0.10 - m0.y * 0.04);
  #endif
  vec2 uvn = xz * 0.36;
  vec2 dx = dFdx(uvn), dy = dFdy(uvn);
  vec3 alb = vec3(0.0), nrm = vec3(0.0); float rough = 0.0, aoT = 0.0, hT = 0.0, wsum = 0.0; int top = 0;
  // Os três solos que mais pesam neste ponto
  int i0 = 0, i1 = 0, i2 = 0; float a0 = 0.0, a1 = 0.0, a2 = 0.0;
  #define PESA(k, i) { float x = k; if (x > a0) { a2 = a1; i2 = i1; a1 = a0; i1 = i0; a0 = x; i0 = i; } else if (x > a1) { a2 = a1; i2 = i1; a1 = x; i1 = i; } else if (x > a2) { a2 = x; i2 = i; } }
  PESA(m0.x, 0) PESA(m0.y, 1) PESA(m0.z, 2) PESA(m0.w, 3) PESA(m1.x, 4) PESA(m1.y, 5) PESA(m1.z, 6) PESA(m1.w, 7) PESA(m2.x, 8) PESA(m2.y, 9) PESA(m2.z, 10) PESA(m2.w, 11)
  #if MOBILE == 1
  // No celular só o solo principal usa o filtro caro da placa (fora de qualquer desvio, para ela saber a escala). Os outros usam um
  // nível de detalhe calculado aqui: a média entre o lado comprido e o curto do ponto visto de raspão.
  vec4 g0 = texture(uTA, vec3(uvn, float(i0)));
  float ga = max(dot(dx, dx), dot(dy, dy)), gb = max(min(dot(dx, dx), dot(dy, dy)), ga * 0.05), lz = 0.25 * log2(ga * gb) + log2(float(textureSize(uTA, 0).x));
  #define SOLO(t, u, l, k) textureLod(t, vec3(u, float(l)), lz + k)
  #else
  #define SOLO(t, u, l, k) textureGrad(t, vec3(u, float(l)), dx * exp2(k), dy * exp2(k))
  #endif
  if (rockW < 0.995) {
    top = i0;
    float inv = 1.0 / max(a0 + a1 + a2, 1e-3); a0 *= inv; a1 *= inv; a2 *= inv;
    #if MOBILE == 1
    vec4 c0 = g0;
    #else
    vec4 c0 = SOLO(uTA, uvn, i0, 0.0);
    #endif
    vec4 c1 = vec4(0.0), c2 = vec4(0.0);
    float fk = smoothstep(7.0, 45.0, dist) * 0.72;
    if (fk > 0.0) c0 = mix(c0, SOLO(uTA, uvn * 0.21 + 0.13, i0, -2.2515), fk);
    if (a1 > 0.04) c1 = SOLO(uTA, uvn, i1, 0.0);
    #if QUALITY >= 1
    if (a2 > (MOBILE == 1 ? 0.14 : 0.08)) c2 = SOLO(uTA, uvn, i2, 0.0); else a2 = 0.0;
    #else
    a2 = 0.0;
    #endif
    float b0 = a0 + c0.a * 0.55, b1 = a1 > 0.04 ? a1 + c1.a * 0.55 : 0.0, b2 = a2 > 0.0 ? a2 + c2.a * 0.55 : 0.0; float mx = max(b0, max(b1, b2)) - 0.16;
    b0 = max(b0 - mx, 0.0) * step(0.001, a0); b1 = max(b1 - mx, 0.0); b2 = max(b2 - mx, 0.0); float bi = 1.0 / (b0 + b1 + b2 + 1e-4); b0 *= bi; b1 *= bi; b2 *= bi;
    alb = c0.rgb * c0.rgb * b0 + c1.rgb * c1.rgb * b1 + c2.rgb * c2.rgb * b2; hT = c0.a * b0 + c1.a * b1 + c2.a * b2;
    #if QUALITY >= 1
    float nk = MOBILE == 1 ? smoothstep(48.0, 20.0, dist) : smoothstep(70.0, 25.0, dist);
    #else
    float nk = smoothstep(30.0, 12.0, dist);
    #endif
    vec4 d0 = vec4(0.5, 0.5, 0.88, 1.0);
    if (nk > 0.0) { d0 = SOLO(uTB, uvn, i0, 0.0) * max(b0, 1.0 - b1); if (b1 > 0.05) d0 += SOLO(uTB, uvn, i1, 0.0) * b1; else d0 /= max(b0, 1.0 - b1); }
    vec2 q = (d0.xy * 2.0 - 1.0) * nk; nrm = normalize(vec3(Ng.x + q.x, Ng.y, Ng.z + q.y)); rough = d0.z; aoT = mix(1.0, d0.w, nk);
    // Variação ampla de cor evita repetição visível
    float gw = m0.z + m0.w; alb *= mix(vec3(1.0), mix(vec3(0.62, 0.78, 0.50), vec3(1.10, 1.14, 0.84), nA.r), 0.85 * gw + 0.25);
    alb *= 0.80 + 0.40 * nB.g;
  }
  if (rockW > 0.005) {
    float bas = m2.x, red = m2.y + m0.y, cry = m2.z; float rl = bas > 0.4 ? 14.0 : red > 0.35 ? 13.0 : cry > 0.35 ? 15.0 : 12.0;
    vec3 wq = vWP + (vec3(nB.r, nA.g, nB.g) - 0.5) * 2.2; vec3 p = wq * 0.155; vec4 rc = triA(uTA, p, Ng, rl); vec2 ra, rb; float fn = smoothstep(60.0, 14.0, dist); vec3 rn = triN(uTB, wq * 0.0337 + 0.3, Ng, rl, 1.0, rb); ra = rb;
    if (fn > 0.0) { vec3 r1 = triN(uTB, p, Ng, rl, 1.0, ra); rn = normalize(rn + (r1 - Ng) * fn); ra = mix(rb, ra, fn); }
    vec4 r2 = triA(uTA, wq * 0.0337 + 0.3, Ng, rl);
    rc.rgb = rc.rgb * rc.rgb; vec3 r2c = r2.rgb * r2.rgb; rc.rgb = mix(rc.rgb, r2c, 0.62 - 0.22 * fn); rc.a = mix(rc.a, r2.a, 0.4); rc.rgb *= (0.62 + 0.66 * nB.r) * (0.80 + 0.45 * nA.r); if (rl == 12.0) rc.rgb *= mix(vec3(0.74), vec3(0.98), snowW);
    // Musgo nas rochas da mata, neve nas saliências
    float moss = smoothstep(0.42, 0.66, up + rc.a * 0.25 + wv * 0.4) * (m0.w + m0.z) * (1.0 - snowW); rc.rgb = mix(rc.rgb, vec3(0.062, 0.088, 0.022) * (0.7 + rc.a), moss * 0.75);
    float sc = smoothstep(0.50, 0.70, up + (rc.a - 0.5) * 0.35 + wv * 0.25) * smoothstep(0.2, 0.55, snowW + uWeather.z * 0.6); rc.rgb = mix(rc.rgb, vec3(0.80, 0.85, 0.92), sc); ra.x = mix(ra.x, 0.7, sc);
    float k = smoothstep(0.30, 0.70, rockW + (rc.a - hT) * 0.35 * (1.0 - abs(rockW * 2.0 - 1.0)));
    alb = mix(alb, rc.rgb, k); nrm = k > 0.99 ? rn : normalize(mix(nrm, rn, k)); rough = mix(rough, ra.x, k); aoT = mix(aoT, ra.y, k);
  }
  #ifndef TN0
  vec4 tn0 = terrainN(xz);
  #endif
  vec4 tn = tn0;
  s.ao = aoT * (0.28 + 0.72 * tn.z * tn.z);
  // Neve fresca e cinza trazidas pelo clima
  float cover = max(uWeather.z * snowW, 0.0); alb = mix(alb, vec3(0.83, 0.88, 0.94), cover * smoothstep(0.55, 0.85, up) * 0.8);
  alb = mix(alb, vec3(0.075, 0.07, 0.07), uWeather.w * smoothstep(0.5, 0.9, up) * 0.65 * (1.0 - rockW * 0.5));
  // Copa distante: escurece e tinge o chão onde a mata não é mais desenhada
  float can = tn.w * smoothstep(CANOPY_A, CANOPY_B, dist) * (1.0 - rockW * 0.7); alb = mix(alb, mix(vec3(0.030, 0.056, 0.014), vec3(0.066, 0.095, 0.026), nB.r), can * 0.86 * (1.0 - snowW * 0.75));
  // Umidade: chuva, beira-mar, margens de rio
  vec2 wl = texture(uWaterTex, muv).rg; float overL = vWP.y - wl.x; float shore = smoothstep(0.42 + wv * 0.5, 0.02, vWP.y) * step(0.02, m0.x + m2.w + m2.x);
  float bank = smoothstep(0.55 + wv * 0.4, 0.02, overL) * step(0.001, wl.y + step(overL, 0.0) * 0.0) * step(-50.0, wl.x);
  float wet = max(max(shore, bank), uWeather.x * (1.0 - snowW) * (0.55 + 0.45 * smoothstep(0.35, 0.9, up)));
  // Terra arada
  float till = 0.0, tw = 0.0;
  if (uTilledN > 0 && distance(xz, uTilledB.xy) < uTilledB.z) for (int i = 0; i < uTilledN; i++) { vec4 T = uTilled[i]; vec2 q = xz - T.xy; float a = floor(T.w); float c = cos(a * 0.01), k = sin(a * 0.01); q = vec2(c * q.x + k * q.y, -k * q.x + c * q.y); vec2 e = abs(q) - T.z; float in_ = smoothstep(0.06, -0.06, max(e.x, e.y) + (nB.r - 0.5) * 0.12); if (in_ > till) { till = in_; tw = fract(T.w); float fu = sin(q.x * 12.566); alb = mix(alb, vec3(0.105, 0.062, 0.034) * (0.75 + 0.35 * fu + 0.5 * (hT - 0.4)), in_); nrm = normalize(nrm + vec3(c, 0.0, k) * cos(q.x * 12.566) * -0.55 * in_); } }
  wet = max(wet, tw * 1.1 * till);
  // Pegadas e marcas no chão
  vec2 pu = (xz - uPrintsP.xy) * uPrintsP.z + 0.5; vec2 pe = abs(pu - 0.5); float pm = smoothstep(0.5, 0.46, max(pe.x, pe.y));
  if (pm > 0.0 && dist < 34.0) {
    vec2 pt = vec2(1.0 / float(textureSize(uPrints, 0).x)); vec4 pr = texture(uPrints, pu); float gx = texture(uPrints, pu + vec2(pt.x, 0.0)).r - texture(uPrints, pu - vec2(pt.x, 0.0)).r, gz = texture(uPrints, pu + vec2(0.0, pt.y)).r - texture(uPrints, pu - vec2(0.0, pt.y)).r;
    float soft = clamp(m0.x + m0.y + m1.y + m1.z * 1.1 + m2.x * 0.7 + m1.x * 0.5 + m0.w * 0.3 + till, 0.0, 1.0) * (1.0 - rockW) * pm;
    nrm = normalize(nrm + vec3(gx, 0.0, gz) * 1.25 * soft); alb *= 1.0 - pr.r * 0.22 * soft * (1.0 - snowW * 0.45); s.ao *= 1.0 - pr.r * 0.22 * soft; wet = max(wet, pr.g * pm);
  }
  float por = 1.0 - snowW * 0.8 - m1.w; alb *= mix(1.0, 0.52, wet * clamp(por, 0.0, 1.0)); rough = mix(rough, 0.30, wet * 0.72);
  // Poças: áreas planas acumulam água com chuva; superfície lisa com anéis e reflexo
  float pud = 0.0;
  #if QUALITY >= 0
  if (uWeather.x > 0.35 || shore > 0.6) {
    float basin = smoothstep(0.50, 0.64, nB.r * 0.62 + nA.g * 0.38 + (0.5 - hT) * 0.22) * smoothstep(0.965, 0.993, up) * (1.0 - snowW) * (1.0 - m0.y * 0.7) * (1.0 - m0.x * 0.75) * (1.0 - rockW);
    pud = basin * smoothstep(0.38, 0.8, uWeather.x); pud = max(pud, shore * smoothstep(0.17, 0.03, vWP.y) * 0.6);
    if (pud > 0.01) { float rr = uWeather.y > 0.02 && dist < 26.0 ? rainRing(xz, uTime) * uWeather.y * 0.30 : 0.0; nrm = normalize(mix(nrm, vec3(rr, 1.0, -rr * 0.7), pud * 0.96)); rough = mix(rough, 0.045, pud); alb *= mix(1.0, 0.55, pud); s.ao = mix(s.ao, 1.0, pud * 0.6); s.spec = mix(1.0, 1.35, pud); }
  }
  #endif
  s.alb = alb; s.N = nrm; s.rough = clamp(rough, 0.04, 1.0);
  s.sss = snowW * 0.5 + m1.w * 0.6; s.sssCol = vec3(0.35, 0.55, 0.75) * 0.6; s.wrap = snowW * 0.25; s.soft = 0.5;
  s.vis = 1.0;
`;

export const GROUND_POST = /* glsl */ `
  #if QUALITY >= 1
  if (pud > 0.05 && uReflP.y > 0.0) { vec4 rq = uReflM * vec4(vWP.x, uReflP.x, vWP.z, 1.0); vec2 ru = rq.xy / max(rq.w, 1e-3) * 0.5 + 0.5; float same = smoothstep(0.7, 0.1, abs(vWP.y - uReflP.x)); vec3 rf = textureLod(uRefl, ru + s.N.xz * 0.05, 0.0).rgb; float f = 0.04 + 0.96 * pow(1.0 - saturate(dot(s.N, V)), 5.0); col = mix(col, rf, pud * same * uReflP.y * f); }
  #endif
  if (uUnder.x < 0.5) {
    float dl = wl.y > 0.02 ? wl.x - vWP.y : 0.0; float ds = -vWP.y; float dd = max(dl, vWP.y < 0.0 ? ds : 0.0);
    if (dd > 0.0) { float cs = caustic(xz) * exp(-dd * 0.32) * smoothstep(0.0, 0.5, dd) * smoothstep(60.0, 25.0, dist); col += s.alb * uSunCol * cs * 0.16 * saturate(uSunDir.y); if (dl > 0.0) col = col * exp(-vec3(0.48, 0.17, 0.20) * dl * (1.0 + 1.0 / max(V.y, 0.25))); }
  } else { float dd = max(uUnder.z - vWP.y, 0.0); col += s.alb * uSunCol * caustic(xz) * 0.22 * exp(-dd * 0.18) * smoothstep(50.0, 12.0, dist) * saturate(uSunDir.y); }
`;

// Montes de areia, neve ou terra junto das construções: a mesma superfície do chão em volta
export const moundMat = (t) => makeMat({ name: 'monte', uniforms: t.uniforms, defines: { MOUND: 1, CANOPY_A: '300.0', CANOPY_B: '520.0' }, fpars: GROUND, frag: GROUND_FRAG, post: GROUND_POST });

export class Terrain {
  constructor(world, tex, ground, q) {
    this.world = world;
    this.uniforms = { uTA: { value: ground.A }, uTB: { value: ground.B }, uMats: { value: tex.mats }, uPrints: U.uPrints, uPrintsP: U.uPrintsP, uWaterTex: U.uWaterTex, uRefl: U.uRefl, uReflP: U.uReflP, uReflM: U.uReflM, uTilled: { value: new Float32Array(96) }, uTilledN: { value: 0 }, uTilledB: { value: [0, 0, 0] }, uDk: { value: new Float32Array(16) }, uHl: { value: new Float32Array(8) }, uMorph: { value: Array.from({ length: LEVELS }, () => new Vector2()) } };
    // Malha base 33x33 com a mesma diagonal usada pela física
    const g = new InstancedBufferGeometry();
    const p = new Float32Array((GRID + 1) * (GRID + 1) * 3);
    for (let j = 0, k = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++, k += 3) {
      p[k] = i;
      p[k + 2] = j;
    }
    const idx = new Uint16Array(GRID * GRID * 6);
    for (let j = 0, k = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const a = j * (GRID + 1) + i, b = a + 1, c = a + GRID + 1, d = c + 1;
      idx.set([a, c, b, b, c, d], k);
      k += 6;
    }
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setIndex(new BufferAttribute(idx, 1));
    this.nodes = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.nodes.setUsage(DynamicDrawUsage);
    g.setAttribute('aNode', this.nodes);
    g.instanceCount = 0;
    this.geo = g;
    this.mat = makeMat({
      name: 'terreno',
      noNormal: true,
      noSea: false,
      nevoa: mobile, // a malha do chão é fina o bastante para a névoa vir pronta dos vértices
      uniforms: this.uniforms,
      defines: { CANOPY_A: '300.0', CANOPY_B: '520.0', TN0: 1 },
      vpars: `attribute vec4 aNode;\nuniform vec2 uMorph[${LEVELS}];\nuniform vec4 uHl[2];\n`,
      vert: `vec2 g = position.xz; vec2 xz = aNode.xy + g * aNode.z; int l = int(aNode.w + 0.5);
        float d = distance(vec3(xz.x, terrainH(xz), xz.y), uCam); vec2 mr = uMorph[l]; float k = clamp((d - mr.x) / (mr.y - mr.x), 0.0, 1.0);
        // Ao redor de uma boca aberta a malha não se simplifica: a borda precisa casar com a caverna
        if (l == 0) for (int i = 0; i < 2; i++) if (uHl[i].w > 0.5) k *= smoothstep(uHl[i].z + 1.0, uHl[i].z + 7.0, distance(xz, uHl[i].xy));
        g -= mod(g, 2.0) * k; xz = aNode.xy + g * aNode.z; wp = vec3(xz.x, terrainH(xz), xz.y); wn = vec3(0.0, 1.0, 0.0);`,
      fpars: GROUND + DARK,
      frag: `vec4 tn0 = texture(uNormTex, vWP.xz / 2048.0 + 0.5); vec2 nq = tn0.xy * 2.0 - 1.0; ng = normalize(vec3(nq.x, sqrt(max(1.0 - dot(nq, nq), 0.02)), nq.y));` + GROUND_FRAG,
      post: GROUND_POST + ' col *= mix(0.07, 1.0, mouthDark(vWP));',
    });
    this.mesh = new Mesh(g, this.mat);
    this.idx = idx;
    this.holed = new Map(); // nós de 32 m com triângulos recortados
    this.holes = [];
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 5;
    // Pirâmide de alturas mínimas e máximas para descarte
    this.mm = [];
    let n = N / GRID;
    let mn = new Float32Array(n * n).fill(1e9), mx = new Float32Array(n * n).fill(-1e9);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y >> 5) * n + (x >> 5), h = world.h[y * N + x];
      if (h < mn[k]) mn[k] = h;
      if (h > mx[k]) mx[k] = h;
    }
    this.mm.push({ n, mn, mx });
    for (let l = 1; l < LEVELS; l++) {
      const m = n >> 1, a = new Float32Array(m * m), b = new Float32Array(m * m);
      for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
        const k = y * 2 * n + x * 2;
        a[y * m + x] = Math.min(mn[k], mn[k + 1], mn[k + n], mn[k + n + 1]);
        b[y * m + x] = Math.max(mx[k], mx[k + 1], mx[k + n], mx[k + n + 1]);
      }
      mn = a;
      mx = b;
      n = m;
      this.mm.push({ n, mn, mx });
    }
    this.setQuality(q);
    this.frustum = new Frustum();
    this.pm = new Matrix4();
    this.box = new Box3();
  }

  // Aberturas da caverna mais próxima. Perto, os triângulos somem de verdade; longe, a boca é só pintada.
  // hs: [{ x, y, z, r: [3], dark, inside(X, Y, Z) }]
  setHoles(hs, yaw = 0) {
    for (const m of this.holed.values()) {
      this.mesh.parent?.remove(m);
      m.geometry.dispose();
    }
    this.holed.clear();
    this.holes = hs.map((h) => ({ ...h, reach: 0, open: false }));
    const H = this.world.h, V = GRID + 1, D = this.uniforms.uDk.value, L = this.uniforms.uHl.value, nodes = new Map();
    D.fill(0);
    L.fill(0);
    this.holes.forEach((h, n) => {
      const R = Math.max(...h.r) + 1, i0 = Math.floor((h.x - R + HALF - 0.5) / GRID), i1 = Math.floor((h.x + R + HALF - 0.5) / GRID), j0 = Math.floor((h.z - R + HALF - 0.5) / GRID), j1 = Math.floor((h.z + R + HALF - 0.5) / GRID);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const key = j * 64 + i, cut = nodes.get(key) || new Set();
        for (let t = 0; t < this.idx.length; t += 3) {
          let X = 0, Y = 0, Z = 0;
          for (let c = 0; c < 3; c++) {
            const v = this.idx[t + c], a = v % V, b = (v / V) | 0;
            X += (-HALF + 0.5 + i * GRID + a) / 3;
            Z += (-HALF + 0.5 + j * GRID + b) / 3;
            Y += H[Math.min(N - 1, j * GRID + b) * N + Math.min(N - 1, i * GRID + a)] / 3;
          }
          if (!h.inside(X, Y, Z)) continue;
          cut.add(t);
          (cut.of ??= new Set()).add(n);
          this.holes[n].reach = Math.max(this.holes[n].reach, Math.hypot(X - h.x, Z - h.z) + 1);
        }
        if (cut.size) nodes.set(key, cut);
      }
      const o = this.holes[n], k = h.dark;
      D.set([k.x, k.y, k.z, 1, ...k.r, yaw], n * 8);
      L.set([h.x, h.z, o.reach, 0], n * 4);
    });
    for (const [key, cut] of nodes) {
      const g = new InstancedBufferGeometry(), ix = new Uint16Array(this.idx.length - cut.size * 3);
      let k = 0;
      for (let t = 0; t < this.idx.length; t += 3) if (!cut.has(t)) for (let c = 0; c < 3; c++) ix[k++] = this.idx[t + c];
      g.setAttribute('position', this.geo.attributes.position);
      g.setIndex(new BufferAttribute(ix, 1));
      g.setAttribute('aNode', new InstancedBufferAttribute(new Float32Array([-HALF + 0.5 + (key % 64) * GRID, -HALF + 0.5 + ((key / 64) | 0) * GRID, 1, 0]), 4));
      g.instanceCount = 1;
      const m = new Mesh(g, this.mat);
      m.frustumCulled = m.matrixAutoUpdate = false;
      m.renderOrder = 5;
      m.layers.mask = this.mesh.layers.mask;
      m.visible = false;
      m.userData.of = [...cut.of];
      this.mesh.parent.add(m);
      this.holed.set(key, m);
    }
  }
  // Decide por distância quais bocas estão abertas (a malha fina ainda cobre a borda inteira)
  openHoles(p) {
    const D = this.uniforms.uDk.value, L = this.uniforms.uHl.value;
    this.holes.forEach((h, n) => {
      const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z), lim = this.base * 0.96 - h.reach - 7;
      h.open = d < lim + (h.open ? 1.5 : 0);
      D[n * 8 + 3] = h.open ? 0 : 1;
      L[n * 4 + 3] = h.open ? 1 : 0;
    });
    this.anyOpen = this.holes.some((h) => h.open);
  }

  setQuality(q) {
    this.base = BUDGET.ground[q];
    for (let l = 0; l < LEVELS; l++) {
      const r = this.base * 2 ** l;
      this.uniforms.uMorph.value[l].set(r * 0.66, r * 0.96);
    }
  }

  // Canteiros arados: lista de [x, z, meio lado, ângulo em centésimos de rad + umidade]
  setTilled(list) {
    const a = this.uniforms.uTilled.value;
    a.fill(0);
    const n = Math.min(24, list.length);
    let x = 0, z = 0, r = 0;
    for (let i = 0; i < n; i++) {
      a.set(list[i], i * 4);
      x += list[i][0] / n;
      z += list[i][1] / n;
    }
    for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(list[i][0] - x, list[i][1] - z) + 1.4);
    this.uniforms.uTilledB.value = [x, z, r];
    this.uniforms.uTilledN.value = n;
  }

  // Seleciona os nós visíveis para uma câmera; lodPos permite reutilizar o mesmo LOD no reflexo e na sombra.
  select(camera, lodPos) {
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const arr = this.nodes.array, mm = this.mm, fr = this.frustum, box = this.box, base = this.base;
    let cnt = 0;
    for (const m of this.holed.values()) m.visible = false;
    const holed = this.anyOpen && this.mesh.visible ? this.holed : null;
    const cx = lodPos.x, cy = lodPos.y, cz = lodPos.z;
    const visit = (l, i, j) => {
      const m = mm[l], size = GRID << l, k = j * m.n + i;
      const x = -HALF + 0.5 + i * size, z = -HALF + 0.5 + j * size, lo = m.mn[k], hi = m.mx[k];
      box.min.set(x, lo, z);
      box.max.set(x + size, hi, z + size);
      if (!fr.intersectsBox(box)) return;
      if (l > 0) {
        const dx = Math.max(x - cx, 0, cx - x - size), dy = Math.max(lo - cy, 0, cy - hi), dz = Math.max(z - cz, 0, cz - z - size);
        const r = base * 2 ** (l - 1);
        if (dx * dx + dy * dy + dz * dz < r * r) {
          visit(l - 1, i * 2, j * 2);
          visit(l - 1, i * 2 + 1, j * 2);
          visit(l - 1, i * 2, j * 2 + 1);
          visit(l - 1, i * 2 + 1, j * 2 + 1);
          return;
        }
      }
      const cut = l === 0 && holed?.get(j * 64 + i);
      if (cut && cut.userData.of.every((n) => this.holes[n].open)) {
        cut.visible = true;
        return;
      }
      if (cnt < MAX) {
        const o = cnt++ * 4;
        arr[o] = x;
        arr[o + 1] = z;
        arr[o + 2] = 1 << l;
        arr[o + 3] = l;
      }
    };
    const top = LEVELS - 1, n = mm[top].n;
    // De perto para longe reduz sobreposição
    const O = (this.tops ??= Array.from({ length: n * n }, (_, k) => ({ i: k % n, j: (k / n) | 0, d: 0 })));
    for (const o of O) o.d = (-HALF + (o.i + 0.5) * (GRID << top) - cx) ** 2 + (-HALF + (o.j + 0.5) * (GRID << top) - cz) ** 2;
    O.sort((a, b) => a.d - b.d);
    for (const o of O) visit(top, o.i, o.j);
    this.geo.instanceCount = cnt;
    this.nodes.clearUpdateRanges();
    this.nodes.addUpdateRange(0, cnt * 4);
    this.nodes.needsUpdate = true;
    this.count = cnt;
  }
}
