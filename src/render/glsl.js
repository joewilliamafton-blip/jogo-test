// Biblioteca GLSL compartilhada: uniforms globais, ruído, céu, sombras, névoa e iluminação.
import { SKYP } from './cave-sky.js';

// smoothstep com as bordas em ordem decrescente é indefinido na especificação, e há placa de celular que devolve lixo.
// Esta versão dá o mesmo resultado em qualquer ordem.
export const SAFE = /* glsl */ `
#ifndef SAFE_STEP
#define SAFE_STEP
float sstp(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 sstp(float a, float b, vec2 x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 sstp(float a, float b, vec3 x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec4 sstp(float a, float b, vec4 x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 sstp(vec2 a, vec2 b, vec2 x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec3 sstp(vec3 a, vec3 b, vec3 x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
#define smoothstep sstp
#endif
`;
export const PARS = SAFE + /* glsl */ `
#define saturate(x) clamp(x, 0.0, 1.0)
const float PI = 3.14159265;
uniform float uTime;
uniform vec4 uWind;
uniform vec4 uWeather;
uniform vec3 uCam;
uniform vec4 uPlayerPos;
uniform sampler2D uNoise;
uniform sampler2D uHeightTex;
uniform sampler2D uNormTex;

float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float terrainH(vec2 xz) { vec2 t = textureLod(uHeightTex, xz / 2048.0 + 0.5, 0.0).rg; return t.x + t.y; }
vec4 terrainN(vec2 xz) { return textureLod(uNormTex, xz / 2048.0 + 0.5, 0.0); }

// Rajada local (0..1.6) que corre pelo mapa na direção do vento.
float windGust(vec2 xz) {
  vec2 p = xz * 0.0085 - uWind.xy * uWind.w * 0.045;
  float g = textureLod(uNoise, p, 0.0).r * 0.7 + textureLod(uNoise, p * 2.7 + 0.31, 0.0).g * 0.45;
  return uWind.z * (0.35 + 1.15 * g * g);
}
`;

export const VERT = /* glsl */ `
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
`;

export const FRAG = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmb[6];
uniform vec4 uFog;
uniform vec4 uFogTint;
uniform vec4 uUnder;
uniform vec3 uUnderCol;
uniform sampler2D uSkyLut;
uniform sampler2D uTerrSh;
uniform highp sampler2DShadow uShN;
uniform highp sampler2DShadow uShF;
uniform mat4 uShNM;
uniform mat4 uShFM;
uniform vec4 uShNP;
uniform vec4 uShFP;
uniform vec4 uCloudSh;
uniform int uPN;
uniform vec4 uPL[4];
uniform vec3 uPC[4];
uniform float uAmbK;
uniform float uVio;
uniform highp sampler3D uCvT;
uniform vec4 uCvO;
uniform vec4 uCvS;
uniform vec4 uCvK;
uniform vec4 uCvW[6];

struct Surf {
  vec3 alb; vec3 N; vec3 emis; vec3 sssCol;
  float rough; float metal; float ao; float sss; float wrap; float rim; float spec; float alpha; float vis;
  float soft; // relevo suavizado sob fogo e tocha: a chama é larga e não risca o chão como um ponto
};

Surf newSurf() {
  Surf s;
  s.alb = vec3(0.5); s.N = vec3(0.0, 1.0, 0.0); s.emis = vec3(0.0); s.sssCol = vec3(0.0);
  s.rough = 0.9; s.metal = 0.0; s.ao = 1.0; s.sss = 0.0; s.wrap = 0.0; s.rim = 0.0; s.spec = 1.0; s.alpha = 1.0; s.vis = 1.0; s.soft = 0.0;
  return s;
}

// Ângulos por polinômio: erro menor que um quinto de ponto da tabela do céu, e bem mais barato que atan e asin
float turn(vec2 v) {
  vec2 a = abs(v);
  float r = min(a.x, a.y) / max(max(a.x, a.y), 1e-6), s = r * r, t = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * r + r;
  if (a.y > a.x) t = 1.57079637 - t;
  if (v.x < 0.0) t = 3.14159274 - t;
  return v.y < 0.0 ? -t : t;
}
vec2 skyUv(vec3 d) {
  float y = min(abs(d.y), 1.0), e = 1.0 - sqrt(1.0 - y) * (1.0 + y * (-0.1350362 + y * (0.0472760 - 0.0119234 * y)));
  return vec2(turn(d.xz) * 0.15915494 + 0.5, 0.5 + 0.5 * sign(d.y) * sqrt(max(e, 0.0)));
}
vec3 skyL(vec3 d, float lod) { return textureLod(uSkyLut, skyUv(d), lod).rgb; }
// Nível da tabela para a cor da bruma: borrada de propósito, senão cada nuvem rente ao horizonte vira uma faixa em pé
#define BRUMA 3.4
// A tabela do céu tem 256×128: espelhada na água de perto ela aparece ampliada, e o filtro cúbico tira os quadrados
vec3 skyS(vec3 d) {
  vec2 z = vec2(256.0, 128.0), p = skyUv(d) * z - 0.5, f = fract(p), f2 = f * f, f3 = f2 * f;
  p -= f;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, g0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0 + w1, g1 = 1.0 - g0;
  vec2 a = (p - 0.5 + w1 / g0) / z, b = (p + 1.5 + w3 / g1) / z;
  return (textureLod(uSkyLut, a, 0.0).rgb * g0.x + textureLod(uSkyLut, vec2(b.x, a.y), 0.0).rgb * g1.x) * g0.y
    + (textureLod(uSkyLut, vec2(a.x, b.y), 0.0).rgb * g0.x + textureLod(uSkyLut, b, 0.0).rgb * g1.x) * g1.y;
}

vec3 ambient(vec3 n) {
  vec3 q = n * n;
  return (n.x > 0.0 ? uAmb[0] : uAmb[1]) * q.x + (n.y > 0.0 ? uAmb[2] : uAmb[3]) * q.y + (n.z > 0.0 ? uAmb[4] : uAmb[5]) * q.z;
}

// ---- Debaixo da terra: luz assada num volume 3D que acompanha a caverna mais próxima ----
float buried(vec3 p) {
  if (uCvO.w < 0.5) return 0.0;
  vec3 q = (p - uCvO.xyz) * uCvS.xyz;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 0.0;
  return smoothstep(0.15, 1.5, terrainH(p.xz) - p.y);
}
// rgb = luz própria (cristais, lava) já rebatida; a = parcela da luz do céu que chega até aqui
vec4 caveL(vec3 p, vec3 n) {
  float b = buried(p);
  if (b <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  vec4 t = textureLod(uCvT, (p + n * 0.8 - uCvO.xyz) * uCvS.xyz, 0.0);
  // Céu: curva mais branda que a física, para a penumbra ainda mostrar a rocha
  t = vec4(t.rgb * t.rgb * uCvS.w, pow(t.a, ${SKYP}));
  // Na borda da boca a rocha ainda vê o céu: a passagem é mais longa onde a luz de fora chega
  b = min(b, mix(b, smoothstep(0.3, 3.0, terrainH(p.xz) - p.y), smoothstep(0.04, 0.30, t.a)));
  return mix(vec4(0.0, 0.0, 0.0, 1.0), t, b);
}
// Sol que atravessa a abertura: elipse no plano do relevo (boca), depois a entrada do túnel; e o poço da claraboia
float cvIn(float r, float t) { float s = 0.12 + min(max(t, 0.0) * 0.012, 0.35); return 1.0 - smoothstep(1.0 - s, 1.0 + s * 0.4, r); }
// A abertura é um arco: abóbada redonda em cima e lados retos até o chão (y para baixo é negativo)
float cvArch(vec2 q) { if (q.y > 0.0) return length(q); q.y *= 0.8; q = abs(q); q = q * q * q; return pow(dot(q, q), 1.0 / 6.0); }
float caveSun(vec3 p) {
  float v = 0.0;
  if (uCvW[0].w > 0.5) {
    vec4 c = uCvW[0], n = uCvW[1];
    vec3 N = vec3(n.x, sqrt(max(1.0 - dot(n.xy, n.xy), 0.0)), n.y);
    float dn = dot(uSunDir, N), t = dot(c.xyz - p, N) / max(dn, 0.03);
    if (dn > 0.03 && t > -0.6) {
      vec3 q = p + uSunDir * t - c.xyz, T = normalize(vec3(N.z, 0.0, -N.x)), B = cross(T, N);
      v = cvIn(cvArch(vec2(dot(q, T) / n.z, -dot(q, B) / n.w)), t);
      c = uCvW[2]; n = uCvW[3];
      float bk = dot(c.xz - p.xz, n.xy), d2 = dot(uSunDir.xz, n.xy);
      if (bk > 0.0 && v > 0.0) {
        t = bk / max(d2, 0.03);
        q = p + uSunDir * t - c.xyz;
        v = d2 > 0.03 ? v * cvIn(cvArch(vec2((q.x * n.y - q.z * n.x) / n.z, q.y / n.w)), t) : 0.0;
      }
    }
  }
  if (uCvW[4].w > 0.5 && uSunDir.y > 0.05) {
    vec4 c = uCvW[4], n = uCvW[5];
    float t = (c.y - p.y) / uSunDir.y;
    if (t > 0.0) {
      float r = length(p.xz + uSunDir.xz * t - c.xz) / n.z;
      // Poço fundo: a luz também precisa passar pela borda de baixo
      if (p.y < c.y - n.w) r = max(r, length(p.xz + uSunDir.xz * ((c.y - n.w - p.y) / uSunDir.y) - c.xz) / n.z);
      v = max(v, cvIn(r, t));
    }
  }
  return v;
}

// Sombra suave: filtro tenda 5x5 com comparação bilinear de hardware (9 leituras) ou 3x3 (4 leituras).
float tentShadow(highp sampler2DShadow m, vec3 c, float ts) {
  vec2 uv = c.xy / ts;
  vec2 b = floor(uv + 0.5);
  vec2 f = uv + 0.5 - b;
  b -= 0.5;
  #if SHADOW_Q >= 2
    vec2 w0 = 4.0 - 3.0 * f, w1 = vec2(7.0), w2 = 1.0 + 3.0 * f;
    vec2 u0 = (3.0 - 2.0 * f) / w0 - 2.0, u1 = (3.0 + f) / w1, u2 = f / w2 + 2.0;
    vec2 b2 = b * ts; u0 *= ts; u1 *= ts; u2 *= ts;
    float s = 0.0;
    s += w0.x * w0.y * texture(m, vec3(b2 + vec2(u0.x, u0.y), c.z));
    s += w1.x * w0.y * texture(m, vec3(b2 + vec2(u1.x, u0.y), c.z));
    s += w2.x * w0.y * texture(m, vec3(b2 + vec2(u2.x, u0.y), c.z));
    s += w0.x * w1.y * texture(m, vec3(b2 + vec2(u0.x, u1.y), c.z));
    s += w1.x * w1.y * texture(m, vec3(b2 + vec2(u1.x, u1.y), c.z));
    s += w2.x * w1.y * texture(m, vec3(b2 + vec2(u2.x, u1.y), c.z));
    s += w0.x * w2.y * texture(m, vec3(b2 + vec2(u0.x, u2.y), c.z));
    s += w1.x * w2.y * texture(m, vec3(b2 + vec2(u1.x, u2.y), c.z));
    s += w2.x * w2.y * texture(m, vec3(b2 + vec2(u2.x, u2.y), c.z));
    return s / 144.0;
  #else
    vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f;
    vec2 u0 = ((2.0 - f) / w0 - 1.0) * ts, u1 = (f / w1 + 1.0) * ts;
    vec2 b2 = b * ts;
    float s = w0.x * w0.y * texture(m, vec3(b2 + vec2(u0.x, u0.y), c.z));
    s += w1.x * w0.y * texture(m, vec3(b2 + vec2(u1.x, u0.y), c.z));
    s += w0.x * w1.y * texture(m, vec3(b2 + vec2(u0.x, u1.y), c.z));
    s += w1.x * w1.y * texture(m, vec3(b2 + vec2(u1.x, u1.y), c.z));
    return s / 16.0;
  #endif
}

float cloudShadow(vec3 wp) {
  vec2 p = (wp.xz + uSunDir.xz / max(uSunDir.y, 0.18) * (900.0 - wp.y)) / 2600.0 + uCloudSh.xy;
  float n = textureLod(uNoise, p, 0.0).r * 0.65 + textureLod(uNoise, p * 2.3 + 0.17, 0.0).g * 0.35;
  return 1.0 - uCloudSh.w * smoothstep(uCloudSh.z, uCloudSh.z + 0.16, n);
}

// Visibilidade do sol = sombra larga (relevo distante, boca de caverna e nuvens) × cascatas (perto e longe).
float sunWide(vec3 wp) {
  float v = 1.0, bu = buried(wp);
  vec2 tuv = wp.xz / 2048.0 + 0.5;
  if (bu < 0.25 && all(greaterThan(tuv, vec2(0.0))) && all(lessThan(tuv, vec2(1.0)))) {
    float sh = textureLod(uTerrSh, tuv, 0.0).r;
    v = smoothstep(sh - 1.5, sh + 4.0, wp.y);
  }
  if (bu > 0.0) v = mix(v, caveSun(wp), smoothstep(0.0, 0.25, bu));
  return v <= 0.001 ? 0.0 : v * cloudShadow(wp);
}
float sunCast(vec3 wp, vec3 ng) {
  float nl = saturate(dot(ng, uSunDir));
  vec3 q = wp + ng * uShNP.w * (1.2 - nl);
  vec3 c = (uShNM * vec4(q, 1.0)).xyz;
  vec3 e = abs(c - 0.5);
  float edge = max(e.x, e.y);
  float far = 1.0;
  #if FAR_SHADOW == 1
  if (edge > 0.42 || e.z > 0.5) {
    vec3 qf = wp + ng * uShFP.w * (1.2 - nl);
    vec3 cf = (uShFM * vec4(qf, 1.0)).xyz;
    vec3 ef = abs(cf - 0.5);
    float eg = max(ef.x, ef.y);
    if (eg < 0.5 && ef.z < 0.5) {
      #ifdef FAR_ONE
      far = texture(uShF, vec3(cf.xy, cf.z - uShFP.z));
      #else
      far = tentShadow(uShF, vec3(cf.xy, cf.z - uShFP.z), uShFP.x);
      #endif
      far = mix(far, 1.0, smoothstep(0.42, 0.5, eg));
    }
  }
  #endif
  if (edge < 0.5 && e.z < 0.5) return mix(tentShadow(uShN, vec3(c.xy, c.z - uShNP.z), uShNP.x), far, smoothstep(0.42, 0.5, edge));
  return far;
}
float sunVis(vec3 wp, vec3 ng) {
  float v = sunWide(wp);
  return v > 0.0 ? v * sunCast(wp, ng) : 0.0;
}

vec2 envBRDF(float r, float nv) {
  vec4 k = r * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y;
  return vec2(-1.04, 1.04) * a + k.zw;
}

float ggx(float nh, float nl, float nv, float r) {
  float a = max(r * r, 0.002), a2 = a * a;
  float d = (nh * a2 - nh) * nh + 1.0;
  float D = a2 / (PI * d * d);
  float V = 0.5 / mix(2.0 * nl * nv, nl + nv, a);
  return D * V;
}

vec3 pointLight(int i, vec3 wp, vec3 N, float wrap, out vec3 dir) {
  vec3 d = uPL[i].xyz - wp;
  float r = uPL[i].w, l2 = dot(d, d);
  dir = d * inversesqrt(l2 + 1e-5);
  float w = saturate(1.0 - l2 / (r * r));
  // Colada na chama a luz não cresce sem limite: a mão que segura a tocha não estoura em branco
  return uPC[i] * w * w / (1.0 + l2 * 0.35) * (l2 / (l2 + 0.15)) * saturate((dot(N, dir) + wrap) / (1.0 + wrap));
}

vec3 shade(Surf s, vec3 wp, vec3 V, vec3 ng) {
  vec3 N = s.N;
  float nv = max(abs(dot(N, V)), 0.02);
  float nl = dot(N, uSunDir);
  float sv = sunVis(wp, ng) * s.vis;
  vec3 F0 = mix(vec3(0.04 * s.spec), s.alb, s.metal);
  vec3 dif = s.alb * (1.0 - s.metal);
  float w = s.wrap;
  float d = saturate((nl + w) / ((1.0 + w) * (1.0 + w)));
  vec3 H = normalize(uSunDir + V);
  float vh = saturate(dot(V, H)), nh = saturate(dot(N, H));
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  float nls = saturate(nl);
  vec3 col = (dif * (d / PI) + F * min(ggx(nh, nls, nv, s.rough), 40.0) * nls) * uSunCol * sv;
  // Dispersão subsuperficial: luz que atravessa folhas, pele, cera e gelo
  if (s.sss > 0.0) {
    float back = pow(saturate(dot(V, -normalize(uSunDir + N * 0.4))), 3.0) * 1.1 + saturate(-nl * 0.55 + 0.25) * 0.55;
    col += s.sssCol * s.sss * back * uSunCol * sv / PI;
  }
  vec4 cv = caveL(wp, ng * 0.5 + N * 0.8);
  float ak = uAmbK * cv.a;
  vec3 amb = ambient(N) * ak + cv.rgb;
  // Vista acostumada ao escuro: um mínimo de claridade para a rocha não virar breu
  if (cv.a < 0.5) amb += vec3(0.044, 0.052, 0.064) * (0.25 + 0.75 * nv) * (1.0 - cv.a * 2.0);
  col += dif * amb * s.ao;
  if (s.sss > 0.0) col += s.sssCol * s.sss * (ambient(-N) * ak + cv.rgb) * s.ao * 0.35;
  vec3 R = reflect(-V, N);
  vec2 ab = envBRDF(s.rough, nv);
  float so = saturate(s.ao * s.ao + (s.ao - 1.0) * 0.4 * (1.0 - s.rough)) * saturate(1.0 + 1.3 * dot(R, ng));
  vec3 env = skyL(vec3(R.x, abs(R.y) * 0.9 + 0.02, R.z), s.rough * 5.5) * ak * (0.12 + 0.88 * cv.a);
  if (cv.a < 0.999) env += caveL(wp, R * 1.6).rgb * 1.15;
  col += env * (F0 * ab.x + ab.y * s.spec) * so;
  vec3 Nl = N;
  if (uPN > 0 && s.soft > 0.0) Nl = normalize(mix(N, ng, s.soft));
  for (int i = 0; i < 4; i++) {
    if (i >= uPN) break;
    vec3 pd;
    vec3 pl = pointLight(i, wp, Nl, w + s.sss * 0.4 + s.soft * 0.5, pd);
    vec3 ph = normalize(pd + V);
    col += pl * (dif / PI + F0 * min(ggx(saturate(dot(N, ph)), saturate(dot(N, pd)), nv, max(s.rough, 0.2)), 8.0)) * mix(0.55, 1.0, s.ao);
  }
  // Luz de contorno: separa a silhueta do fundo, mais forte contra a luz
  if (s.rim > 0.0) {
    float fr = pow(1.0 - nv, 3.4);
    float bk = 0.35 + 0.9 * pow(saturate(dot(-V, uSunDir) * 0.5 + 0.5), 2.0) * sv;
    col += s.rim * fr * (skyL(normalize(vec3(-V.x, 0.35, -V.z)), 3.0) * ak * 0.9 + cv.rgb * 0.8 + uSunCol * 0.10 * bk * cv.a) * mix(vec3(1.0), s.alb * 2.0, 0.35) * s.ao;
  }
  return col + s.emis;
}

float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }

// Cor da bruma no horizonte naquele rumo: a mesma para o céu, o mar e as montanhas
vec3 horizonte(vec3 rd) {
  vec3 hz = skyL(normalize(vec3(normalize(rd.xz), 0.035).xzy), BRUMA);
  return mix(hz, uFogTint.rgb * dot(hz, vec3(0.33)), uFogTint.a);
}
// Extinção: névoa de altura + perspectiva aérea azulada. Submerso: absorção da água.
// T = quanto da cor atravessa; C = cor que o ar (ou a água) soma
void fogAt(vec3 wp, out vec3 T, out vec3 C) {
  vec3 rd = wp - cameraPosition;
  float L = length(rd);
  rd /= max(L, 1e-4);
  if (uUnder.x > 0.5) {
    T = exp(-vec3(0.36, 0.085, 0.062) * L * uUnder.y);
    float up = saturate((uUnder.z - cameraPosition.y) * 0.06);
    C = uUnderCol * (0.55 + 0.45 * saturate(rd.y * 0.7 + 0.5)) * exp(-up * 0.7) * (1.0 - T);
    return;
  }
  // Dentro da caverna o ar é limpo; a névoa de fora só pesa no que está lá fora
  if (uCvK.x > 0.0) { float bu = buried(wp); if (bu > 0.99) { T = vec3(1.0); C = vec3(0.0); return; } L *= 1.0 - bu * uCvK.x; }
  float k = uFog.y, dy = rd.y * L;
  float fh = uFog.x * exp(-k * max(cameraPosition.y, 0.0));
  float od = abs(dy * k) > 0.001 ? fh * (1.0 - exp(-dy * k)) / (rd.y * k) : fh * L;
  od = max(od, 0.0) * smoothstep(0.0, uFog.z, L);
  T = exp(-vec3(od) - vec3(0.55, 1.05, 2.1) * L * uFog.w);
  vec3 hz = skyL(normalize(vec3(rd.x, max(rd.y, 0.0) * 0.6 + 0.035, rd.z)), BRUMA);
  C = mix(hz, uFogTint.rgb * dot(hz, vec3(0.33)), uFogTint.a) * (1.0 - T);
}
vec3 applyFog(vec3 col, vec3 wp) {
  vec3 T, C;
  fogAt(wp, T, C);
  return col * T + C;
}
`;
// Iluminação leve para o que tem milhares de folhas sobrepostas (árvores, plantas, painéis de árvore distante).
// O que muda devagar no espaço (sombra de nuvem e de morro, névoa) vem pronto de cada vértice; o céu entra pelas seis cores
// do ambiente no lugar de duas leituras da tabela.
export const LITE = /* glsl */ `
varying float vSv; varying vec3 vFT; varying vec3 vFC;
vec3 shadeLite(Surf s, vec3 wp, vec3 V, vec3 ng) {
  vec3 N = s.N;
  float nv = max(abs(dot(N, V)), 0.02), nl = dot(N, uSunDir), w = s.wrap, nls = saturate(nl);
  float sv = vSv > 0.002 ? vSv * sunCast(wp, ng) * s.vis : 0.0;
  vec3 F0 = mix(vec3(0.04 * s.spec), s.alb, s.metal), dif = s.alb * (1.0 - s.metal), H = normalize(uSunDir + V);
  float vh = 1.0 - saturate(dot(V, H)), v2 = vh * vh;
  vec3 F = F0 + (1.0 - F0) * v2 * v2 * vh;
  vec3 col = dif * (saturate((nl + w) / ((1.0 + w) * (1.0 + w))) / PI) + F * (min(ggx(saturate(dot(N, H)), nls, nv, s.rough), 40.0) * nls);
  vec3 amb = ambient(N) * dif;
  if (s.sss > 0.0) {
    float b = saturate(dot(V, -normalize(uSunDir + N * 0.4)));
    col += s.sssCol * (s.sss * (b * b * b * 1.1 + saturate(-nl * 0.55 + 0.25) * 0.55) / PI);
    amb += s.sssCol * s.sss * 0.35 * ambient(-N);
  }
  vec3 R = reflect(-V, N);
  vec2 ab = envBRDF(s.rough, nv);
  float fr = 1.0 - nv, bk = saturate(dot(-V, uSunDir) * 0.5 + 0.5);
  amb += ambient(vec3(R.x, abs(R.y) * 0.9 + 0.02, R.z)) * (F0 * ab.x + ab.y * s.spec) * saturate(1.0 + 1.3 * dot(R, ng));
  vec3 rim = (ambient(normalize(vec3(-V.x, 0.35, -V.z))) * uAmbK * 0.9 + uSunCol * 0.10 * (0.35 + 0.9 * bk * bk * sv)) * s.rim * fr * fr * fr * mix(vec3(1.0), s.alb * 2.0, 0.35);
  col = col * uSunCol * sv + (amb * uAmbK + rim) * s.ao;
  for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 pd; col += pointLight(i, wp, N, w + s.sss * 0.4, pd) * dif / PI * mix(0.55, 1.0, s.ao); }
  return col + s.emis;
}
`;

// Efeito de água sobre tudo que está abaixo da superfície do mar.
export const SUBMERGE = /* glsl */ `
vec3 seaAbsorb(vec3 col, float depth, vec3 V) {
  float path = depth * (1.0 + 1.0 / max(V.y, 0.22));
  return col * exp(-vec3(0.42, 0.088, 0.07) * path);
}
float caustic(vec2 p) {
  vec2 q = p * 0.11;
  float a = textureLod(uNoise, q + vec2(uTime * 0.011, uTime * 0.007), 0.0).b;
  float b = textureLod(uNoise, q * 1.27 + vec2(-uTime * 0.009, uTime * 0.012), 0.0).b;
  return pow(saturate(1.0 - min(a, b) * 1.7), 5.0) * 3.2;
}
`;

// Projeção triplanar sobre texturas em array (camada l), pesos nítidos.
// No celular o nível de detalhe sai do tamanho do ponto na pedra: um filtro só, no lugar de um por direção.
export const TRIPLANAR = /* glsl */ `
#if MOBILE == 1
  #define TRI(t, u, l) textureLod(t, vec3(u, l), lz)
  #define TRI_LOD(t, p) vec3 lx = dFdx(p), ly = dFdy(p); float lz = 0.5 * log2(max(dot(lx, lx), dot(ly, ly)) + 1e-12) + log2(float(textureSize(t, 0).x)) - 0.6;
#else
  #define TRI(t, u, l) texture(t, vec3(u, l))
  #define TRI_LOD(t, p)
#endif
vec4 triA(highp sampler2DArray t, vec3 p, vec3 n, float l) {
  TRI_LOD(t, p)
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
  vec4 c = vec4(0.0);
  if (w.x > 0.05) c += TRI(t, p.zy, l) * w.x;
  if (w.y > 0.05) c += TRI(t, p.xz, l) * w.y;
  if (w.z > 0.05) c += TRI(t, p.xy, l) * w.z;
  return c / max(0.001, step(0.05, w.x) * w.x + step(0.05, w.y) * w.y + step(0.05, w.z) * w.z);
}
vec3 triN(highp sampler2DArray t, vec3 p, vec3 n, float l, float k, out vec2 ra) {
  TRI_LOD(t, p)
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
  vec3 r = n; ra = vec2(0.0); float s = 0.0;
  if (w.x > 0.05) { vec4 c = TRI(t, p.zy, l); vec2 q = (c.xy * 2.0 - 1.0) * k * w.x; r += vec3(0.0, q.y, q.x); ra += c.zw * w.x; s += w.x; }
  if (w.y > 0.05) { vec4 c = TRI(t, p.xz, l); vec2 q = (c.xy * 2.0 - 1.0) * k * w.y; r += vec3(q.x, 0.0, q.y); ra += c.zw * w.y; s += w.y; }
  if (w.z > 0.05) { vec4 c = TRI(t, p.xy, l); vec2 q = (c.xy * 2.0 - 1.0) * k * w.z; r += vec3(q.x, q.y, 0.0); ra += c.zw * w.z; s += w.z; }
  ra /= max(s, 0.001);
  return normalize(r);
}
`;
// Veios e rachaduras: linhas de contorno do relevo 3D, com largura em metros e sem emendas entre as faces
export const VEINS = /* glsl */ `
uniform highp sampler3D uN3;
// Distância em metros até a linha onde o relevo cruza a média; y some onde o relevo é plano (viraria borrão ou anel)
vec3 isoLine(float v, float gm) {
  vec2 px = max(vec2(length(dFdx(vWP)), length(dFdy(vWP))), 1e-5); float g = length(vec2(dFdx(v), dFdy(v)) / px);
  return vec3(abs(v - 0.5) / max(g, gm * 0.5), smoothstep(gm * 0.55, gm * 1.25, g), max(px.x, px.y));
}
// Veio de largura constante: nunca mais estreito que um pixel, só mais apagado
float line(vec3 i, float w) { float q = max(w, i.z * 0.9); return smoothstep(q, q * 0.15, i.x) * min(1.0, 1.3 * w / q) * i.y; }
float vein(float v, float w, float gm) { return line(isoLine(v, gm), w); }
`;
// Miolo do cristal: cada face com um brilho, nuvem funda que anda com o olhar, veios finos e borda acesa
export const CRYSTAL = /* glsl */ `
float crystalGlow(vec3 N, vec3 V, vec3 p, float sc, out vec3 bump) {
  vec3 rd = refract(-V, N, 0.66); float fac = 0.22 + 1.05 * pow(saturate(dot(N, vec3(0.36, 0.42, 0.833)) * 0.5 + 0.5), 1.7);
  vec4 a = texture(uNoise, (p.xz + rd.xz * 0.55 + p.y * 0.35) * sc), b = texture(uNoise, (p.xy + p.zz * 0.6 + rd.xy * 0.3) * sc * 2.0 + 0.4); float deep = texture(uNoise, (p.xz + rd.xz * 2.2 + p.y * 0.22) * sc * 0.45 + 0.7).r;
  deep = smoothstep(0.34, 0.74, deep); float vein = smoothstep(0.020, 0.0, abs(a.r - 0.5)) + 0.35 * smoothstep(0.03, 0.0, abs(b.g - 0.52)); bump = b.rgb - 0.5;
  return (0.10 + 0.34 * a.g * a.g + 0.62 * deep * deep) * fac + vein * (0.10 + 0.55 * deep) + 0.80 * pow(1.0 - saturate(dot(N, V)), 2.8);
}
`;
