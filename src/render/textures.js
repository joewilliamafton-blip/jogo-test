// Texturas procedurais geradas na GPU durante o carregamento: solos, rochas e materiais de objetos.
// Cada camada vira um par: A = albedo (gama 2) + altura, B = normal.xy + rugosidade + oclusão.
import { WebGLArrayRenderTarget, WebGL3DRenderTarget, RepeatWrapping, LinearMipmapLinearFilter, LinearFilter, UnsignedByteType, RGBAFormat, NearestFilter, HalfFloatType } from 'three';
import { Pass, makeRT, genMips, settle } from './gpu.js';

const NOISE = /* glsl */ `
uvec3 pcg3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 H(ivec2 p, ivec2 per, float s) { ivec2 q = ((p % per) + per) % per; return vec3(pcg3(uvec3(uvec2(q), uint(s) + 7u))) / 4294967295.0; }
float gn(vec2 p, ivec2 per, float s) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(H(i, per, s).xy * 2.8 - 1.4, f), b = dot(H(i + ivec2(1, 0), per, s).xy * 2.8 - 1.4, f - vec2(1.0, 0.0));
  float c = dot(H(i + ivec2(0, 1), per, s).xy * 2.8 - 1.4, f - vec2(0.0, 1.0)), d = dot(H(i + ivec2(1), per, s).xy * 2.8 - 1.4, f - vec2(1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fb2(vec2 uv, ivec2 f, int oct, float s) { float a = 0.5, r = 0.0; for (int i = 0; i < oct; i++) { r += a * gn(uv * vec2(f), f, s + float(i) * 3.0); f *= 2; a *= 0.5; } return r; }
float fb(vec2 uv, int f, int oct, float s) { return fb2(uv, ivec2(f), oct, s); }
float rg(vec2 uv, ivec2 f, int oct, float s) { float a = 0.5, r = 0.0, w = 1.0; for (int i = 0; i < oct; i++) { float n = 1.0 - abs(gn(uv * vec2(f), f, s + float(i) * 3.0)) * 1.8; n = max(n, 0.0); n *= n * w; r += a * n; w = clamp(n * 1.6, 0.0, 1.0); f *= 2; a *= 0.5; } return r; }
vec4 vo(vec2 uv, ivec2 per, float s, float jit) {
  vec2 p = uv * vec2(per); ivec2 i = ivec2(floor(p)); vec2 f = fract(p); float a = 9.0, b = 9.0; vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 h = H(i + ivec2(x, y), per, s); vec2 r = vec2(x, y) + mix(vec2(0.5), h.xy, jit) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = vec2(h.z, fract(h.x * 17.0 + h.y * 31.0)); } else if (d < b) b = d; }
  return vec4(sqrt(a), sqrt(b), id);
}
// Folhas, gravetos e lâminas espalhados: x = perfil, y = id, z = ao longo, w = através
vec4 splat(vec2 uv, int n, float s, vec2 size, float curve, float dens) {
  ivec2 per = ivec2(n); vec2 p = uv * float(n); ivec2 i = ivec2(floor(p)); vec2 f = fract(p); vec4 res = vec4(0.0); float best = -1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 h = H(i + ivec2(x, y), per, s), g = H(i + ivec2(x, y), per, s + 50.0);
    if (h.z > dens) continue;
    vec2 r = f - vec2(x, y) - h.xy; float a = g.x * 6.2832, c = cos(a), k = sin(a); r = vec2(c * r.x + k * r.y, -k * r.x + c * r.y);
    float q = r.x / size.x; float w = size.y * (1.0 - q * q * (0.55 + 0.45 * abs(q))); float d = abs(r.y + curve * r.x * r.x * (g.y * 2.0 - 1.0)) / max(w, 1e-4);
    if (abs(q) < 1.0 && d < 1.0 && g.y > best) { best = g.y; res = vec4(1.0 - d, g.z, q, r.y / max(w, 1e-4)); }
  }
  return res;
}
#define S(a, b, x) smoothstep(a, b, x)
#define T(x) clamp(x, 0.0, 1.0)
`;

const TERRAIN = /* glsl */ `
uniform int uLayer;
void layer(vec2 uv, out vec3 c, out float h) {
  float grain = H(ivec2(uv * 512.0), ivec2(512), 9.0).x;
  if (uLayer == 0) {
    float r = fb(uv, 3, 5, 2.0), g = fb(uv, 60, 2, 1.0);
    float rip = sin((uv.y * 11.0 + r * 1.3) * 6.2832) * 0.5 + 0.5;
    vec4 v = vo(uv, ivec2(34), 4.0, 1.0); float peb = step(0.94, v.z) * S(0.36, 0.12, v.x);
    h = 0.42 + 0.09 * rip * T(0.5 + r * 2.0) + 0.3 * r + 0.1 * g + peb * 0.2;
    c = mix(vec3(0.50, 0.375, 0.225), vec3(0.70, 0.565, 0.375), T(0.5 + r * 0.8 + g * 0.5 + rip * 0.12));
    c = mix(c, mix(vec3(0.72, 0.66, 0.56), vec3(0.26, 0.2, 0.15), v.w), peb * 0.85) * (0.88 + 0.24 * grain);
  } else if (uLayer == 1) {
    float r = fb(uv, 2, 4, 12.0), g = fb(uv, 70, 2, 11.0); float p = fract(uv.x * 12.0 + r * 1.6 + 0.12 * fb(uv, 9, 3, 13.0) * 4.0);
    float rip = p < 0.72 ? S(0.0, 1.0, p / 0.72) : S(0.0, 1.0, (1.0 - p) / 0.28);
    h = 0.3 + 0.34 * rip * T(0.7 + r) + 0.2 * r + 0.06 * g;
    c = mix(vec3(0.47, 0.255, 0.115), vec3(0.69, 0.435, 0.225), T(0.3 + rip * 0.4 + r * 0.6 + g * 0.3)) * (0.9 + 0.2 * grain);
  } else if (uLayer == 2) {
    float r = fb(uv, 4, 5, 21.0); c = mix(vec3(0.085, 0.06, 0.03), vec3(0.15, 0.105, 0.05), 0.5 + r); h = 0.12 + 0.12 * r;
    for (int k = 0; k < 6; k++) {
      vec4 s = splat(uv + float(k) * 0.137, 9 + k * 3, 22.0 + float(k), vec2(0.95, 0.085), 0.5, 1.0);
      if (s.x > 0.0) { vec3 g = mix(vec3(0.07, 0.125, 0.022), vec3(0.205, 0.265, 0.062), s.y); g = mix(g, vec3(0.30, 0.255, 0.10), step(0.86, fract(s.y * 7.3)) * 0.8); float t = float(k) / 6.0; c = mix(c, g * (0.55 + 0.5 * s.x + 0.25 * t) * (0.8 + 0.3 * s.z), S(0.0, 0.25, s.x)); h = max(h, 0.2 + 0.09 * float(k) + 0.2 * s.x + 0.08 * s.z); }
    }
    c *= 0.86 + 0.5 * T(0.5 + r);
  } else if (uLayer == 3) {
    float r = fb(uv, 5, 5, 31.0); c = mix(vec3(0.042, 0.029, 0.017), vec3(0.105, 0.07, 0.038), 0.5 + r); h = 0.15 + 0.16 * r;
    for (int k = 0; k < 6; k++) {
      vec4 s = splat(uv + float(k) * 0.171, 6 + k * 2, 32.0 + float(k), vec2(0.62, 0.25), 0.25, 0.72);
      if (s.x > 0.0) { float q = fract(s.y * 5.7); vec3 g = q < 0.30 ? vec3(0.118, 0.074, 0.038) : q < 0.46 ? vec3(0.205, 0.145, 0.062) : q < 0.90 ? mix(vec3(0.050, 0.082, 0.022), vec3(0.095, 0.135, 0.038), s.y) : vec3(0.128, 0.058, 0.030); float vein = S(0.12, 0.0, abs(s.w)) * 0.35; c = mix(c, g * (0.5 + 0.55 * S(0.0, 0.7, s.x) + vein) * (0.75 + 0.5 * s.y), S(0.0, 0.12, s.x)); h = 0.28 + 0.09 * float(k) + 0.14 * S(0.0, 0.5, s.x) - vein * 0.12 + 0.07 * s.z; }
    }
    vec4 t = splat(uv, 5, 45.0, vec2(0.98, 0.028), 0.3, 0.6); if (t.x > 0.0) { c = vec3(0.115, 0.075, 0.045) * (0.6 + 0.6 * t.x); h = 0.86 + 0.14 * t.x; }
  } else if (uLayer == 4) {
    float r = fb(uv, 4, 6, 51.0), g = fb(uv, 32, 3, 52.0); vec4 v = vo(uv, ivec2(22), 53.0, 1.0); float st = step(0.72, v.z) * S(0.42, 0.2, v.x);
    h = 0.4 + 0.42 * r + 0.13 * g + st * 0.22; c = mix(vec3(0.175, 0.108, 0.06), vec3(0.315, 0.205, 0.12), T(0.5 + r * 0.9 + g * 0.5));
    c = mix(c, mix(vec3(0.3, 0.25, 0.2), vec3(0.18, 0.15, 0.13), v.w), st * 0.75) * (0.88 + 0.24 * grain);
  } else if (uLayer == 5) {
    float r = fb(uv, 3, 5, 61.0), g = fb(uv, 18, 3, 62.0); vec4 v = vo(uv + 0.03 * g, ivec2(9), 63.0, 0.9); float cr = S(0.07, 0.0, v.y - v.x) * S(0.0, 0.25, r + 0.08);
    h = 0.45 + 0.5 * r + 0.1 * g - cr * 0.2; c = mix(vec3(0.066, 0.045, 0.027), vec3(0.15, 0.104, 0.062), T(0.45 + r + g * 0.4)) * (1.0 - cr * 0.45);
  } else if (uLayer == 6) {
    float r = fb(uv, 2, 6, 71.0), g = fb(uv, 24, 3, 72.0); h = 0.45 + 0.42 * r + 0.07 * g; c = mix(vec3(0.70, 0.77, 0.87), vec3(0.92, 0.94, 0.97), T(0.55 + r + g * 0.3)) * (0.96 + 0.06 * grain);
  } else if (uLayer == 7) {
    float r = fb(uv, 3, 5, 81.0); vec4 v = vo(uv + 0.06 * r, ivec2(5), 82.0, 1.0), w = vo(uv + 0.05 * fb(uv, 6, 3, 84.0), ivec2(11), 83.0, 1.0);
    float cr = S(0.035, 0.0, v.y - v.x) + 0.5 * S(0.03, 0.0, w.y - w.x) * step(0.4, w.z); vec4 b = vo(uv, ivec2(30), 85.0, 1.0); float bub = step(0.9, b.z) * S(0.3, 0.1, b.x);
    h = 0.6 + 0.1 * r - cr * 0.22; c = mix(vec3(0.17, 0.40, 0.52), vec3(0.50, 0.72, 0.80), T(0.5 + r * 1.3)); c = mix(c, vec3(0.86, 0.93, 0.96), T(cr * 0.75 + bub * 0.4));
  } else if (uLayer == 8) {
    float r = fb(uv, 4, 6, 91.0), g = fb(uv, 40, 3, 92.0); vec4 v = vo(uv + 0.02 * g, ivec2(15), 93.0, 1.0), w = vo(uv, ivec2(37), 94.0, 1.0);
    float cl = step(0.58, v.z) * S(0.46, 0.18, v.x), sm = step(0.6, w.z) * S(0.45, 0.15, w.x); h = 0.34 + 0.34 * r + 0.1 * g + cl * 0.27 + sm * 0.1;
    c = mix(vec3(0.026, 0.024, 0.026), vec3(0.088, 0.08, 0.078), T(0.4 + r * 0.8 + g)); c = mix(c, mix(vec3(0.075, 0.06, 0.055), vec3(0.12, 0.062, 0.042), step(0.7, v.w)), cl * 0.6) * (0.8 + 0.4 * grain);
  } else if (uLayer == 9) {
    float r = fb(uv, 3, 6, 101.0), g = fb(uv, 28, 3, 102.0); vec4 v = vo(uv + 0.05 * fb(uv, 5, 3, 104.0), ivec2(8), 103.0, 0.95); float cr = S(0.06, 0.0, v.y - v.x);
    vec4 w = vo(uv, ivec2(26), 105.0, 1.0); float st = step(0.86, w.z) * S(0.4, 0.15, w.x); h = 0.5 + 0.3 * r + 0.1 * g - cr * 0.28 + st * 0.2;
    c = mix(vec3(0.215, 0.076, 0.040), vec3(0.385, 0.165, 0.085), T(0.5 + r + g * 0.4 + (v.z - 0.5) * 0.25)) * (1.0 - 0.5 * cr) * (0.9 + 0.2 * grain); c = mix(c, vec3(0.42, 0.24, 0.15), st * 0.6);
  } else if (uLayer == 10) {
    float r = fb(uv, 4, 5, 111.0), g = fb(uv, 30, 3, 112.0); vec4 v = vo(uv + 0.10 * r + 0.03 * g, ivec2(17), 113.0, 1.0); float st = S(0.0, 0.30, v.y - v.x) * step(0.45, v.z) * S(0.62, 0.25, v.x);
    h = 0.30 + 0.24 * st + 0.34 * r + 0.14 * g; c = mix(vec3(0.050, 0.038, 0.066), vec3(0.150, 0.118, 0.178), T(0.34 + r * 0.9 + g * 0.35 + st * (v.w - 0.35) * 0.55)) * (0.82 + 0.25 * st) * (0.9 + 0.2 * grain);
    vec4 s = splat(uv, 11, 114.0, vec2(0.34, 0.075), 0.0, 0.4); if (s.x > 0.0) { c = mix(vec3(0.24, 0.085, 0.42), vec3(0.62, 0.36, 0.86), s.y) * (0.6 + 0.7 * step(0.0, s.w)); h = 0.7 + 0.3 * s.x; }
  } else if (uLayer == 11) {
    float r = fb(uv, 4, 4, 121.0), g = fb(uv, 36, 3, 122.0); vec4 v = vo(uv + 0.012 * g, ivec2(11), 123.0, 0.95), w = vo(uv + 0.01 * g, ivec2(27), 124.0, 1.0);
    float big = step(0.42, v.z) * S(0.0, 0.16, v.y - v.x) * S(0.62, 0.3, v.x), sm = S(0.0, 0.2, w.y - w.x); h = 0.12 + 0.22 * sm * (0.5 + 0.5 * w.z) + 0.1 * r; vec3 cs = mix(vec3(0.17, 0.145, 0.12), vec3(0.34, 0.30, 0.26), w.w) * (0.45 + 0.6 * sm);
    vec3 cb = mix(vec3(0.20, 0.185, 0.17), vec3(0.42, 0.385, 0.34), v.w); cb = mix(cb, vec3(0.30, 0.20, 0.14), step(0.8, fract(v.w * 9.0)) * 0.6); c = mix(cs, cb * (0.85 + g * 0.6), big); h = mix(h, 0.52 + 0.35 * big * (1.0 - v.x) + 0.06 * g, big);
  } else if (uLayer == 12) {
    float w = fb(uv, 3, 4, 131.0); float r = rg(uv + 0.05 * w, ivec2(3, 4), 6, 132.0), g = fb(uv, 22, 4, 133.0); vec4 v = vo(uv + 0.07 * w, ivec2(5, 7), 134.0, 1.0); float cr = S(0.05, 0.0, v.y - v.x);
    h = 0.25 + 0.62 * r + 0.2 * g + (v.z - 0.5) * 0.12 - cr * 0.06; c = mix(vec3(0.115, 0.108, 0.098), vec3(0.335, 0.31, 0.275), T(0.12 + r * 0.8 + g * 0.6 + (v.z - 0.5) * 0.25)) * (1.0 - cr * 0.16);
    float li = S(0.1, 0.35, fb(uv, 6, 5, 136.0)); c = mix(c, vec3(0.27, 0.285, 0.18), li * 0.42); c *= 0.92 + 0.16 * grain;
  } else if (uLayer == 13) {
    float w = fb(uv, 3, 4, 141.0) * 0.16; float y = uv.y + w * 0.55; float b1 = gn(vec2(0.5, y * 9.0), ivec2(1, 9), 142.0), b2 = gn(vec2(0.5, y * 26.0), ivec2(1, 26), 143.0), b3 = gn(vec2(0.5, y * 61.0), ivec2(1, 61), 144.0);
    float g = fb(uv, 20, 4, 145.0), er = rg(uv, ivec2(7, 2), 4, 146.0); h = 0.45 + 0.34 * b1 + 0.24 * b2 + 0.12 * b3 + 0.12 * g - (1.0 - er) * 0.1;
    c = mix(vec3(0.345, 0.150, 0.066), vec3(0.60, 0.335, 0.165), T(0.5 + b1 * 1.1 + b2 * 0.6)); c = mix(c, vec3(0.70, 0.49, 0.30), S(0.18, 0.4, b2) * 0.55); c = mix(c, vec3(0.23, 0.085, 0.042), S(0.15, 0.42, -b1 + b3 * 0.4) * 0.6); c *= 0.82 + 0.3 * er + 0.25 * g;
  } else if (uLayer == 14) {
    float w = fb(uv, 4, 4, 151.0), g = fb(uv, 26, 4, 153.0); vec4 v = vo(uv + 0.05 * w, ivec2(6, 5), 152.0, 1.0); float cr = S(0.09, 0.0, v.y - v.x); vec4 p = vo(uv, ivec2(40), 154.0, 1.0); float ves = step(0.7, p.z) * S(0.35, 0.12, p.x);
    float r = rg(uv, ivec2(4), 5, 155.0); h = 0.34 + 0.5 * r + 0.12 * (v.z - 0.3) + 0.2 * g - cr * 0.07 - ves * 0.12; c = mix(vec3(0.021, 0.019, 0.021), vec3(0.092, 0.082, 0.08), T(0.15 + r * 0.7 + g * 0.7)) * (1.0 - cr * 0.18) * (1.0 - ves * 0.5); c = mix(c, vec3(0.13, 0.058, 0.034), S(0.12, 0.4, w) * 0.35);
  } else {
    float w = fb(uv, 3, 4, 161.0); vec4 v = vo(uv + 0.05 * w, ivec2(5, 6), 162.0, 1.0), u = vo(uv + 0.03 * w, ivec2(13), 163.0, 1.0); float g = fb(uv, 24, 4, 164.0); vec2 p = fract(uv * vec2(5.0, 6.0));
    float cr = S(0.05, 0.0, v.y - v.x); h = 0.3 + 0.3 * v.z + 0.22 * (1.0 - v.x) + 0.12 * u.z + 0.14 * g - cr * 0.12; c = mix(vec3(0.045, 0.036, 0.062), vec3(0.165, 0.135, 0.205), T(0.2 + v.w * 0.45 + g * 0.8 + u.z * 0.2)); c = mix(c, vec3(0.50, 0.24, 0.80), cr * S(-0.05, 0.25, w) * 0.85);
  }
}
`;

const PROPS = /* glsl */ `
uniform int uLayer;
void layer(vec2 uv, out vec3 c, out float h) {
  float grain = H(ivec2(uv * 256.0), ivec2(256), 9.0).x; c = vec3(1.0); h = 0.5;
  if (uLayer == 0) {
    float w = fb(uv, 4, 4, 1.0); vec4 v = vo(uv + vec2(0.05 * w, 0.0), ivec2(9, 3), 2.0, 1.0), u = vo(uv + vec2(0.03 * w, 0.02), ivec2(17, 5), 3.0, 1.0); float f = S(0.0, 0.32, v.y - v.x), k = S(0.0, 0.3, u.y - u.x), g = fb2(uv, ivec2(24, 8), 4, 4.0);
    h = 0.1 + 0.5 * f + 0.2 * k + 0.25 * g; c = vec3(mix(0.42, 1.12, T(f * 0.75 + k * 0.25)) + g * 0.5) * mix(vec3(1.0), vec3(0.82, 1.0, 0.72), S(0.0, 0.35, fb(uv, 3, 4, 5.0)) * 0.55);
  } else if (uLayer == 1) {
    float w = fb(uv, 5, 4, 11.0); float y = uv.y * 7.0 + w * 0.45; float p = fract(y); float ring = S(0.0, 0.12, p) * (1.0 - 0.45 * p); float fib = fb2(uv, ivec2(46, 5), 3, 12.0); h = 0.15 + 0.6 * ring + 0.24 * fib; c = vec3(0.5 + 0.55 * ring + fib * 0.7) * mix(vec3(1.0), vec3(1.05, 0.95, 0.82), H(ivec2(0, int(floor(y))), ivec2(1, 7), 13.0).x);
  } else if (uLayer == 2) {
    float w = fb(uv, 6, 4, 21.0); vec4 v = vo(uv + 0.06 * w, ivec2(6, 5), 22.0, 1.0); float e = v.y - v.x, pl = S(0.02, 0.2, e), g = fb2(uv, ivec2(12, 26), 4, 23.0), st = floor(v.x * 6.0 + g * 1.5) / 6.0; h = 0.08 + 0.6 * pl + 0.18 * (1.0 - st) + 0.16 * g; c = mix(vec3(0.33, 0.28, 0.25), vec3(1.08, 0.95, 0.86) * (0.75 + 0.45 * v.z), pl) + g * 0.35;
  } else if (uLayer == 3) {
    float g = fb(uv, 6, 5, 31.0), l = fb2(uv, ivec2(5, 42), 3, 32.0), li = S(0.08, 0.28, fb(uv, 4, 5, 33.0)); h = 0.5 + 0.2 * g - S(0.2, 0.4, l) * 0.3; c = vec3(0.92 + 0.35 * g - S(0.2, 0.42, l) * 0.42); c = mix(c, vec3(1.05, 1.1, 0.86), li * 0.55);
  } else if (uLayer == 4) {
    float x = uv.x * 5.0; float id = floor(x), fx = fract(x); vec3 q = H(ivec2(int(id), 0), ivec2(5, 1), 41.0); vec2 p = vec2(uv.x, uv.y + q.x); float g = fb2(p, ivec2(50, 3), 4, 42.0), k = fb2(p, ivec2(15, 2), 3, 43.0); float gap = S(0.0, 0.035, fx) * S(1.0, 0.965, fx); float butt = S(0.0, 0.006, abs(fract(uv.y + q.y) - 0.5)); float b = gap * mix(1.0, butt, step(0.4, q.z)); h = 0.62 * b + 0.22 * g + 0.12 * k; c = vec3((0.72 + 0.35 * q.z + g * 0.7 + k * 0.45) * mix(0.25, 1.0, b));
  } else if (uLayer == 5) {
    vec2 p = uv - 0.5; float a = atan(p.y, p.x), r = length(p) * 2.0; float w = fb(uv, 4, 4, 51.0); float rr = r + w * 0.12; float ri = sin(rr * 62.0) * 0.5 + 0.5; float cr = S(0.03, 0.0, abs(sin(a * 2.5 + w * 2.0)) * r) * S(0.05, 0.4, r); float bk = S(0.88, 0.94, r + w * 0.05); h = 0.6 + 0.08 * ri - cr * 0.35 + bk * 0.1; c = mix(vec3(1.12, 0.92, 0.68) * (0.74 + 0.22 * ri + 0.3 * w) * mix(0.72, 1.06, S(0.1, 0.8, r)), vec3(0.34, 0.27, 0.22), bk) * (1.0 - cr * 0.6);
  } else if (uLayer == 6) {
    vec2 g2 = abs(fract(uv * vec2(2.0, 2.0)) - 0.5); float ln = min(0.5 - g2.x, 0.5 - g2.y); float seam = S(0.0, 0.012, ln); vec2 rv = fract(uv * 24.0) - 0.5; float near = step(ln, 0.045) * step(0.012, ln); float riv = near * S(0.3, 0.12, length(rv)); float sc = S(0.40, 0.62, rg(uv, ivec2(3, 21), 4, 61.0)), d = fb(uv, 4, 5, 62.0), st = fb2(uv, ivec2(30, 2), 3, 63.0); h = 0.5 * seam + 0.22 * riv + 0.04 * d; c = vec3(0.98 + d * 0.22 - S(0.0, 0.35, st + d * 0.5) * 0.3) * mix(0.45, 1.0, seam) - riv * 0.08; c = mix(c, vec3(0.75, 0.72, 0.70), sc * 0.4);
  } else if (uLayer == 7) {
    float d = fb(uv, 4, 6, 71.0), g = fb(uv, 30, 3, 72.0), r = S(-0.1, 0.25, d + g * 0.3); h = 0.5 + 0.22 * r * (0.5 + g) + 0.05 * g; c = mix(vec3(0.92, 0.92, 0.95) + g * 0.2, vec3(0.62, 0.30, 0.15) * (0.75 + g), r * 0.92);
  } else if (uLayer == 8) {
    vec2 p = uv * 44.0; vec2 f = fract(p) - 0.5; float ch = mod(floor(p.x) + floor(p.y), 2.0); float a = ch > 0.5 ? 1.0 - f.x * f.x * 3.4 : 1.0 - f.y * f.y * 3.4; float w = fb(uv, 4, 5, 81.0); h = 0.25 + 0.4 * a + 0.35 * w; c = vec3(0.80 + 0.2 * a + 0.35 * w);
  } else if (uLayer == 9) {
    vec4 v = vo(uv + 0.02 * fb(uv, 8, 3, 90.0), ivec2(26), 91.0, 1.0); float w = fb(uv, 3, 5, 92.0), cr = S(0.55, 0.8, rg(uv, ivec2(4), 4, 93.0)); h = 0.3 + 0.3 * S(0.0, 0.3, v.y - v.x) + 0.3 * w - cr * 0.2; c = vec3(0.86 + 0.14 * S(0.0, 0.3, v.y - v.x) + 0.5 * w + cr * 0.18);
  } else if (uLayer == 10) {
    vec2 p = uv * 30.0; vec2 f = fract(p) - 0.5; float a = 1.0 - min(f.x * f.x, f.y * f.y) * 3.0; float w = fb(uv, 2, 5, 101.0), st = S(0.05, 0.4, fb(uv, 3, 5, 102.0)); h = 0.2 + 0.28 * a + 0.6 * w; c = vec3(0.78 + 0.16 * a + 0.4 * w) * mix(vec3(1.0), vec3(0.72, 0.68, 0.58), st * 0.6);
  } else if (uLayer == 11) {
    vec2 w = vec2(fb(uv, 6, 4, 111.0), fb(uv, 6, 4, 112.0)) * 0.035; vec2 p = (uv + w) * vec2(3.0, 6.0); float row = floor(p.y); p.x += mod(row, 2.0) * 0.5; ivec2 id = ivec2(floor(p)); vec2 f = fract(p); vec3 q = H(id, ivec2(3, 6), 113.0); vec2 e = min(f, 1.0 - f) * vec2(2.0, 1.0); float ed = S(0.0, 0.16, min(e.x, e.y)); float g = fb(uv, 16, 5, 114.0); h = 0.1 + 0.6 * ed + 0.26 * g + 0.12 * q.x; c = vec3((0.74 + 0.36 * q.y + g * 0.6) * mix(0.4, 1.0, ed)); float m = S(0.0, 0.3, fb(uv, 4, 5, 115.0) + (1.0 - ed) * 0.25); c = mix(c, vec3(0.42, 0.56, 0.22) * (0.8 + g), m * 0.62);
  } else if (uLayer == 12) {
    float w = fb(uv, 3, 4, 121.0), r = rg(uv + 0.05 * w, ivec2(3), 6, 122.0), g = fb(uv, 18, 4, 123.0); vec4 v = vo(uv + 0.08 * w, ivec2(4), 124.0, 1.0); float cr = S(0.05, 0.0, v.y - v.x); h = 0.22 + 0.55 * r + 0.18 * g - cr * 0.16 + 0.1 * v.z; c = vec3(0.6 + 0.6 * r + g * 0.6) * (1.0 - cr * 0.4) * mix(vec3(1.0), vec3(1.06, 0.98, 0.88), v.w); c = mix(c, vec3(0.80, 0.92, 0.58), S(0.1, 0.4, fb(uv, 5, 5, 125.0)) * 0.35);
  } else if (uLayer == 13) {
    float s = fb2(uv, ivec2(22, 2), 4, 131.0); vec4 v = vo(uv + 0.1 * fb(uv, 3, 3, 132.0), ivec2(4, 3), 133.0, 1.0); float cr = S(0.03, 0.0, v.y - v.x); h = 0.5 + 0.25 * s + 0.1 * v.z; c = vec3(0.72 + 0.3 * v.z + s * 0.6 + cr * 0.7);
  } else if (uLayer == 14) {
    float g = fb(uv, 40, 2, 141.0), w = fb(uv, 4, 5, 142.0); h = 0.5 + 0.12 * g; c = vec3(0.98 + 0.07 * g + 0.10 * w - S(0.6, 0.85, rg(uv, ivec2(4, 9), 4, 143.0)) * 0.05);
  } else if (uLayer == 15) {
    float t = fract(uv.x * 4.0 + uv.y * 8.0); float a = sin(t * 3.1416); float g = fb2(uv, ivec2(30, 30), 3, 151.0); h = 0.1 + 0.75 * a + 0.2 * g; c = vec3(0.5 + 0.5 * a + 0.5 * g);
  } else if (uLayer == 16) {
    vec4 v = vo(uv, ivec2(46), 161.0, 1.0); float w = fb(uv, 5, 5, 162.0), p = S(0.3, 0.05, v.x) * step(0.35, v.z); h = 0.55 - 0.22 * p + 0.12 * fb(uv, 24, 3, 163.0); c = vec3(1.0, 0.985, 0.97) * (0.98 + 0.12 * w) - p * 0.06; c.r += w * 0.07;
  } else if (uLayer == 17) {
    float d = fract((uv.x + uv.y) * 40.0); float a = S(0.0, 0.5, d) * S(1.0, 0.5, d); float w = fb(uv, 4, 5, 171.0), g = fb(uv, 60, 2, 172.0); h = 0.3 + 0.35 * a + 0.35 * w; c = vec3(0.82 + 0.2 * a + 0.55 * w + g * 0.3); c = mix(c, vec3(1.25, 1.2, 1.12), S(0.15, 0.4, w) * 0.25);
  } else if (uLayer == 18) {
    float a = fb2(uv + vec2(0.02 * fb(uv, 6, 3, 183.0), 0.0), ivec2(46, 6), 4, 181.0), w = fb(uv, 4, 4, 182.0); h = 0.5 + 0.8 * a; c = vec3(0.92 + 0.95 * a + 0.3 * w);
  } else if (uLayer == 19) {
    vec2 p = uv * vec2(14.0, 18.0); float sh = 0.0, id = 0.0, bd = 9.0; for (int k = 0; k < 2; k++) { vec2 q = p; float row = floor(q.y) + float(k); q.x += mod(row, 2.0) * 0.5; float cx = floor(q.x); vec2 f = vec2(fract(q.x) - 0.5, p.y - row + 0.15); float d = length(vec2(f.x * 1.05, f.y - 0.1)); if (d < 0.62 && bd > 8.0) { bd = d; id = H(ivec2(int(cx), int(row)), ivec2(14, 18), 191.0).x; } } sh = 1.0 - S(0.3, 0.62, bd); h = 0.2 + 0.6 * sh; c = vec3(0.55 + 0.4 * sh + 0.25 * id);
  } else if (uLayer == 20) {
    float a = fb2(uv + vec2(0.015 * fb(uv, 5, 3, 203.0), 0.0), ivec2(60, 3), 4, 201.0), b = fb2(uv, ivec2(14, 2), 3, 202.0); h = 0.45 + 0.7 * a + 0.3 * b; c = vec3(0.85 + 1.1 * a + 0.5 * b);
  } else if (uLayer == 21) {
    float r = fb(uv, 5, 4, 211.0); c = vec3(0.35 + r * 0.3); h = 0.15 + 0.1 * r; for (int k = 0; k < 4; k++) { vec4 s = splat(uv + float(k) * 0.19, 8 + 3 * k, 212.0 + float(k), vec2(0.6, 0.24), 0.2, 0.85); if (s.x > 0.0) { c = vec3(0.55 + 0.55 * s.y + 0.3 * S(0.0, 0.6, s.x)) * (0.72 + 0.12 * float(k)); h = 0.3 + 0.14 * float(k) + 0.2 * s.x; } }
  } else if (uLayer == 22) {
    float w = fb(uv, 3, 5, 221.0), g = fb(uv, 50, 2, 222.0); h = 0.5 + 0.2 * w + 0.05 * g; c = vec3(1.0, 0.95, 0.84) * (0.92 + 0.3 * w + 0.12 * g);
  } else if (uLayer == 23) {
    float w = fb(uv, 3, 6, 231.0), g = fb(uv, 36, 3, 232.0); vec4 v = vo(uv + 0.09 * w, ivec2(3), 233.0, 1.0); float cr = S(0.025, 0.0, v.y - v.x) * S(-0.1, 0.2, w); h = 0.55 + 0.2 * w + 0.12 * g - cr * 0.35; c = vec3(0.92 + 0.4 * w + 0.2 * g) * (1.0 - cr * 0.6) * mix(vec3(1.0), vec3(0.72, 0.70, 0.62), S(0.0, 0.35, fb2(uv, ivec2(9, 2), 4, 234.0)) * 0.5);
  } else if (uLayer == 24) {
    // Sílex: ondas da pancada em arcos, manchas largas e inclusões claras
    float w = fb(uv, 3, 5, 241.0), g = fb(uv, 34, 3, 242.0), b = fb2(uv, ivec2(2, 7), 4, 243.0); float y = uv.y * 15.0 + w * 1.6 + 0.35 * cos(uv.x * 25.1327); float rip = pow(0.5 + 0.5 * sin(y * 6.2832), 2.0) * T(0.55 + w * 1.6);
    vec4 v = vo(uv, ivec2(24), 244.0, 1.0); float inc = step(0.9, v.z) * S(0.34, 0.08, v.x); h = 0.5 + 0.13 * rip + 0.2 * w + 0.07 * g; c = vec3(0.86 + 0.75 * b + 0.12 * rip + 0.2 * g) * mix(vec3(1.0), vec3(1.12, 0.96, 0.78), S(-0.05, 0.3, w)); c = mix(c, vec3(1.45, 1.4, 1.3), inc * 0.45);
  } else if (uLayer == 25) {
    // Aço forjado: marcas largas do martelo, riscos finos e um pouco de pátina
    float d = fb(uv, 4, 5, 251.0), s = fb2(uv, ivec2(5, 96), 3, 252.0); vec4 v = vo(uv, ivec2(9), 253.0, 1.0), p = vo(uv, ivec2(38), 254.0, 1.0); float pit = step(0.93, p.z) * S(0.26, 0.06, p.x);
    h = 0.5 + 0.10 * v.x + 0.08 * d + 0.05 * s - pit * 0.08; c = vec3(0.96 + 0.22 * s + 0.16 * d - pit * 0.3); c = mix(c, vec3(0.60, 0.44, 0.33), S(0.16, 0.42, d + pit * 0.12) * 0.42);
  } else if (uLayer == 26) {
    // Madeira trabalhada: veios ao longo do cabo, poros curtos e um nó ou outro
    float w = fb2(uv, ivec2(3, 2), 4, 261.0); vec4 v = vo(uv, ivec2(2, 1), 262.0, 0.8); float no = S(0.17, 0.02, v.x) * step(0.45, v.z); float q = uv.x * 8.0 + w * 1.5 + no * 1.4; float a = fract(q); float veio = S(0.35, 0.92, a) * S(1.0, 0.93, a); float fib = fb2(uv, ivec2(72, 4), 3, 263.0), po = S(0.16, 0.4, fb2(uv, ivec2(110, 9), 2, 264.0));
    h = 0.52 + 0.14 * fib - 0.09 * veio - 0.22 * po - 0.1 * no; c = mix(vec3(1.10, 1.05, 0.98), vec3(0.62, 0.50, 0.40), veio * 0.62) + fib * 0.34 + w * 0.12; c *= 1.0 - 0.42 * po; c = mix(c, vec3(0.34, 0.24, 0.17), no * 0.8);
  } else if (uLayer == 27) {
    // Palha: feixes compridos, uns por cima dos outros
    float w = fb(uv, 4, 4, 271.0); h = 0.1; c = vec3(0.30, 0.25, 0.18); for (int k = 0; k < 4; k++) { float n = 26.0 + float(k) * 7.0; vec2 p = vec2(uv.x * n + 0.8 * fb2(uv, ivec2(5, 2), 3, 272.0 + float(k)), uv.y); float id = floor(p.x); vec3 q = H(ivec2(int(id), k), ivec2(int(n), 9), 273.0); float f = abs(fract(p.x) - 0.5) * 2.0, l = fract(uv.y * 2.0 + q.x); float on = step(q.y, 0.62) * S(1.0, 0.75, f) * S(0.0, 0.02, l) * S(1.0, 0.9, l);
      if (on > 0.0) { float r = sqrt(max(0.0, 1.0 - f * f)); h = mix(h, 0.22 + 0.16 * float(k) + 0.2 * r, on); c = mix(c, mix(vec3(0.70, 0.55, 0.33), vec3(1.15, 1.02, 0.72), q.z) * (0.5 + 0.5 * r) * (0.75 + 0.1 * float(k)), on); } }
    c *= 0.9 + 0.5 * w;
  } else if (uLayer == 28) {
    // Bambu: casca lisa com fibras finas e manchas de tempo
    float f = fb2(uv, ivec2(64, 2), 3, 281.0), w = fb2(uv, ivec2(5, 3), 5, 282.0), m = S(0.18, 0.42, fb(uv, 7, 5, 283.0)); h = 0.5 + 0.14 * f + 0.06 * w; c = vec3(0.98 + 0.4 * f + 0.34 * w); c = mix(c, vec3(0.55, 0.42, 0.26), m * 0.45);
  } else if (uLayer == 29) {
    // Trançado: tiras que passam por cima e por baixo das varas
    vec2 p = uv * vec2(10.0, 16.0); float row = floor(p.y), col = floor(p.x); vec2 f = fract(p) - 0.5; float up = mod(row + col, 2.0) < 0.5 ? 1.0 : -1.0; vec3 q = H(ivec2(3, int(row)), ivec2(7, 16), 291.0); float arc = cos(f.x * 3.1416) * up, tira = sqrt(max(0.0, 1.0 - f.y * f.y * 4.4)); float vara = sqrt(max(0.0, 1.0 - f.x * f.x * 14.0)); float ht = 0.36 + 0.22 * arc + 0.24 * tira, hv = 0.24 + 0.22 * vara - 0.2 * arc; float g = fb2(uv, ivec2(12, 90), 3, 292.0), g2 = fb2(uv, ivec2(90, 12), 3, 293.0);
    h = max(ht * S(0.0, 0.2, tira), hv * S(0.0, 0.2, vara)); c = ht >= hv ? vec3(0.62 + 0.42 * tira + 0.5 * g) * (0.85 + 0.3 * q.x) * (0.8 + 0.2 * arc) : vec3(0.60 + 0.35 * vara + 0.5 * g2); c *= 0.45 + 0.85 * S(0.05, 0.6, h);
  } else if (uLayer == 31) {
    // Chapa de avião: emendas a cada dois quadros, fileiras de rebites e leve barriga entre as longarinas
    float w = fb(uv, 3, 4, 311.0), g = fb(uv, 24, 3, 312.0); vec2 q = 0.5 - abs(fract(uv) - 0.5); float j = max(S(0.0085, 0.0025, q.x), S(0.0085, 0.0025, q.y)), rb = 0.0;
    for (int k = 0; k < 8; k++) { bool vert = k < 3; float l = k == 0 ? 0.030 : k == 1 ? 0.970 : k == 2 ? 0.5 : k == 3 ? 0.030 : k == 4 ? 0.970 : 0.25 * float(k - 4); vec2 p = vert ? uv : uv.yx; float d = length(vec2(p.x - l, (fract(p.y * 32.0) - 0.5) / 32.0)); rb = max(rb, S(0.0085, 0.0030, d)); }
    float ba = sin(uv.x * 6.2832) * sin(uv.x * 6.2832) * (0.5 - 0.5 * cos(uv.y * 25.133)); h = 0.46 + 0.10 * w + 0.03 * g + 0.05 * ba - 0.26 * j + 0.17 * rb;
    c = vec3(1.0 + 0.16 * w + 0.06 * g) * (1.0 - 0.50 * j) * (1.0 - 0.16 * rb);
  } else if (uLayer == 32) {
    // Película de painel: grão miúdo e arredondado, cor quase lisa. Sem manchas largas: o azulejo tem 5 cm e, repetido numa parede
    // vista de lado, qualquer mancha vira uma listra de ponta a ponta
    vec4 v = vo(uv + 0.004 * fb(uv, 20, 2, 321.0), ivec2(40), 322.0, 0.9); float d = S(0.0, 0.42, v.y - v.x);
    h = 0.40 + 0.24 * d + 0.06 * v.z; c = vec3(0.965 + 0.05 * d);
  } else if (uLayer == 33) {
    // Tecido de poltrona: trama e urdume de tons diferentes, fio torcido, com nós claros aqui e ali
    vec2 w0 = uv + 0.0022 * vec2(fb(uv, 24, 2, 334.0), fb(uv, 24, 2, 335.0)), p = w0 * 36.0; ivec2 i = ivec2(floor(p)); vec2 f = fract(p) - 0.5; bool up = ((i.x + i.y) & 1) == 0; vec2 q = up ? f : f.yx;
    float r = sqrt(max(0.0, 1.0 - q.x * q.x * 3.5)), l = sqrt(max(0.0, 1.0 - q.y * q.y * 2.4)), dm = r * l; vec3 k = H(i, ivec2(36), 331.0), fi = H(up ? ivec2(i.x, 7) : ivec2(i.y, 19), ivec2(36, 23), 332.0);
    float tor = 0.5 + 0.5 * sin((q.x * 1.6 + q.y + k.x) * 22.0), g = fb2(uv, up ? ivec2(120, 40) : ivec2(40, 120), 2, 333.0); h = 0.16 + 0.55 * dm + 0.05 * tor * dm + 0.06 * g;
    float t = (up ? 0.80 : 1.12) * mix(0.86, 1.14, fi.x) * mix(0.92, 1.08, k.y); t = mix(t, 1.55, S(0.93, 0.97, k.x) * dm); t = mix(t, 0.55, S(0.92, 0.96, k.z) * dm); c = vec3(t * (0.46 + 0.56 * dm) * (0.94 + 0.10 * tor) + 0.35 * g);
  } else if (uLayer == 34) {
    // Carpete de avião: laços baixos meio desencontrados, três tons e traços claros soltos
    vec2 p = uv * 60.0; p.y += mod(floor(p.x), 2.0) * 0.5; ivec2 i = ivec2(floor(p)); vec2 f = fract(p) - 0.5; vec3 k = H(i, ivec2(60), 341.0); f += (k.xy - 0.5) * 0.46; float b = S(0.66, 0.06, length(f * vec2(1.0, 0.84)));
    vec2 g = uv * vec2(8.0, 12.0); ivec2 j = ivec2(floor(g)); vec3 m = H(j, ivec2(8, 12), 342.0); vec2 e = fract(g) - 0.5; float ri = step(m.x, 0.36) * S(0.155, 0.125, abs(e.x + (m.y - 0.5) * 0.5)) * S(0.44, 0.40, abs(e.y)) * step(0.16, k.y), w = fb(uv, 4, 3, 343.0);
    h = 0.18 + 0.52 * b + 0.16 * k.z * b; float t = (k.z < 0.26 ? 0.58 : k.z > 0.84 ? 1.50 : 1.0) * (1.0 + 0.25 * w); c = mix(vec3(t), vec3(2.0, 2.15, 2.1) * (0.8 + 0.4 * k.x), ri * 0.60) * (0.34 + 0.72 * b);
  } else if (uLayer == 35) {
    // Alumínio escovado: riscos longos e finos, todos no mesmo sentido
    float a = fb2(uv, ivec2(3, 90), 3, 351.0), b = fb2(uv, ivec2(9, 128), 1, 352.0), w = fb(uv, 3, 3, 353.0);
    h = 0.5 + 0.20 * a + 0.10 * b; c = vec3(1.0 + 0.26 * a + 0.14 * b + 0.05 * w);
  } else if (uLayer == 36) {
    // Colmo de bambu: um gomo por azulejo, o nó saliente na emenda, a cera clara logo abaixo dele e fibras finas
    float f = fb2(uv, ivec2(64, 2), 3, 361.0), w = fb2(uv, ivec2(5, 3), 5, 362.0), m = S(0.14, 0.42, fb(uv, 6, 5, 363.0)), y = (uv.y > 0.5 ? uv.y - 1.0 : uv.y) + 0.006 * fb2(uv, ivec2(5, 1), 2, 364.0);
    float no = S(0.034, 0.008, abs(y)), li = S(0.011, 0.003, abs(y + 0.013)), ce = S(-0.13, -0.04, y) * S(-0.010, -0.026, y), so = S(0.16, 0.0, y) * step(0.0, y);
    h = 0.42 + 0.10 * f + 0.05 * w + 0.34 * no - 0.34 * li; c = vec3(1.0 + 0.34 * f + 0.30 * w); c = mix(c, vec3(0.60, 0.46, 0.28), m * 0.42); c = mix(c, vec3(1.22, 1.20, 1.12), ce * 0.5); c *= (1.0 - 0.70 * li) * (1.0 - 0.26 * no) * (1.0 - 0.20 * so);
  } else if (uLayer == 37) {
    // Barro alisado com a mão: passadas largas, palha presa na massa e trincas finas de secagem
    float w = fb(uv, 3, 5, 371.0), g = fb(uv, 36, 3, 372.0), m = fb2(uv + vec2(0.05 * w, 0.0), ivec2(3, 8), 4, 373.0); vec4 v = vo(uv + 0.06 * fb(uv, 5, 4, 374.0), ivec2(5), 375.0, 1.0); float tr = S(0.022, 0.0, v.y - v.x) * S(-0.06, 0.24, w);
    h = 0.5 + 0.22 * m + 0.10 * g + 0.10 * w - 0.28 * tr; c = vec3(0.97 + 0.30 * w + 0.22 * m + 0.18 * g) * (1.0 - 0.36 * tr);
    for (int k = 0; k < 2; k++) { vec4 s = splat(uv + float(k) * 0.31, 9 + k * 4, 376.0 + float(k), vec2(0.46, 0.024), 0.3, 0.5); if (s.x > 0.0) { c = mix(c, vec3(1.40, 1.26, 0.92) * (0.8 + 0.4 * s.y), 0.7 * S(0.0, 0.4, s.x)); h += 0.05 * s.x; } }
  } else if (uLayer == 38) {
    // Tijolo queimado: quatro por fiada, dez fiadas (0,96 x 0,80 m), junta clara e funda. As cores já são as de verdade: usar com tinta branca
    vec2 q = uv + vec2(fb(uv, 12, 3, 381.0), fb(uv, 12, 3, 382.0)) * 0.0045, p = q * vec2(4.0, 10.0); p.x += mod(floor(p.y), 2.0) * 0.5; vec2 f = fract(p); vec3 k = H(ivec2(floor(p)), ivec2(4, 10), 383.0);
    vec2 e = min(f, 1.0 - f) * vec2(0.24, 0.08); float g = fb(uv, 30, 4, 384.0), b = S(0.0030, 0.0078, min(e.x, e.y) + g * 0.0016), w = fb(uv, 3, 4, 385.0);
    vec3 t = mix(vec3(0.235, 0.072, 0.040), vec3(0.430, 0.160, 0.085), k.x); t = mix(t, vec3(0.150, 0.062, 0.044), step(0.86, k.y) * 0.75); t = mix(t, vec3(0.52, 0.28, 0.16), step(0.90, k.z) * 0.6);
    c = mix(vec3(0.40, 0.355, 0.30) * (0.9 + 0.5 * g), t * (0.92 + 0.75 * g + 0.3 * w), b); h = 0.22 + 0.10 * g + b * (0.42 + 0.16 * (k.y - 0.5) + 0.12 * g);
  } else if (uLayer == 39) {
    // Bloco de adobe: dois por fiada, quatro fiadas (0,80 x 0,60 m), quinas gastas, palha e junta de barro mais clara
    vec2 q = uv + vec2(fb(uv, 8, 4, 391.0), fb(uv, 8, 4, 392.0)) * 0.016, p = q * vec2(2.0, 4.0); p.x += mod(floor(p.y), 2.0) * 0.5; vec2 f = fract(p); vec3 k = H(ivec2(floor(p)), ivec2(2, 4), 393.0);
    vec2 e = min(f, 1.0 - f) * vec2(0.40, 0.15); float g = fb(uv, 26, 4, 394.0), b = S(0.004, 0.019, min(e.x, e.y) + g * 0.006), w = fb(uv, 4, 4, 395.0);
    c = mix(vec3(1.18, 1.14, 1.08) * (0.86 + 0.5 * g), vec3(0.78 + 0.36 * k.x) * mix(vec3(1.0), vec3(1.06, 0.96, 0.86), k.y) * (0.95 + 0.6 * g + 0.3 * w), b); h = 0.22 + 0.10 * g + b * (0.44 + 0.14 * g);
    vec4 s = splat(uv, 11, 396.0, vec2(0.42, 0.026), 0.3, 0.5); if (s.x > 0.0) c = mix(c, vec3(1.36, 1.24, 0.94), 0.6 * S(0.0, 0.4, s.x));
  } else {
    // Folha viva: nervura no meio (u = 0,5), nervuras laterais inclinadas e malha fina entre elas
    float x = abs(uv.x - 0.5) * 2.0, w = fb(uv, 5, 4, 301.0); float l = abs(fract(uv.y * 9.0 - x * 1.7 + 0.12 * w) - 0.5) * 2.0; float lat = S(0.80, 0.97, l) * S(1.0, 0.7, x), mid = S(0.075, 0.015, x); vec4 v = vo(uv, ivec2(26), 302.0, 1.0); float mal = S(0.0, 0.14, v.y - v.x);
    h = 0.42 + 0.10 * mal - 0.05 * lat + 0.26 * mid + 0.16 * (1.0 - l) * (1.0 - lat) + 0.1 * w; c = vec3(0.80 + 0.14 * mal + 0.35 * w); c = mix(c, vec3(1.25, 1.3, 0.95), max(lat * 0.5, mid * 0.8)); c *= 0.9 + 0.16 * (1.0 - x);
  }
  c *= 0.5 * (0.95 + 0.1 * grain);
}
`;

// [força da normal, rugosidade base, variação, oclusão]
const TP = [[2.2, 0.88, 0.08, 1.4], [3.2, 0.9, 0.05, 1.2], [3.2, 0.86, 0.1, 1.9], [3.6, 0.82, 0.14, 2.0], [3.2, 0.9, 0.08, 1.6], [2.8, 0.52, 0.3, 1.4], [1.7, 0.72, 0.12, 0.8], [1.4, 0.14, 0.2, 0.5], [3.8, 0.9, 0.1, 1.7], [3.2, 0.9, 0.08, 1.6], [3.8, 0.62, 0.3, 1.7], [4.4, 0.78, 0.12, 2.0], [5.2, 0.84, 0.12, 1.8], [4.4, 0.9, 0.08, 1.7], [5.2, 0.78, 0.2, 1.8], [4.4, 0.56, 0.3, 1.6]];
const PP = [[3.2, 0.9, 0.08, 1.7], [2.6, 0.88, 0.08, 1.6], [3.4, 0.9, 0.08, 1.8], [1.6, 0.82, 0.1, 1.0], [2.2, 0.82, 0.12, 1.4], [1.4, 0.84, 0.08, 0.8], [1.3, 0.38, 0.25, 1.0], [1.5, 0.62, 0.3, 1.0], [1.5, 0.92, 0.05, 1.0], [1.7, 0.6, 0.2, 1.1], [1.7, 0.9, 0.06, 1.0], [3.2, 0.88, 0.08, 1.8], [3.2, 0.86, 0.1, 1.6], [1.2, 0.12, 0.14, 0.5], [0.6, 0.45, 0.15, 0.5], [2.4, 0.9, 0.05, 1.6], [0.9, 0.52, 0.16, 0.6], [1.3, 0.92, 0.05, 1.0], [1.6, 0.86, 0.1, 1.2], [2.2, 0.6, 0.2, 1.4], [1.8, 0.48, 0.2, 1.3], [2.4, 0.84, 0.1, 1.8], [0.8, 0.9, 0.05, 0.6], [1.8, 0.9, 0.06, 1.2],
  [1.3, 0.64, 0.2, 0.9], [1.0, 0.40, 0.22, 0.6], [1.5, 0.66, 0.16, 0.8], [3.4, 0.92, 0.06, 1.8], [1.0, 0.42, 0.14, 0.6], [3.2, 0.82, 0.12, 1.8], [2.0, 0.60, 0.14, 0.9], [1.3, 0.40, 0.20, 0.8],
  [0.42, 0.46, 0.18, 0.35], [2.0, 0.90, 0.08, 1.3], [2.8, 0.94, 0.05, 1.5], [0.7, 0.34, 0.24, 0.5], [1.1, 0.42, 0.14, 0.8], [2.0, 0.92, 0.06, 1.2], [2.6, 0.86, 0.10, 1.7], [2.8, 0.92, 0.06, 1.7]];
export { LAYER } from './layers.js';

// ---- Conferência das texturas em pilha (várias camadas numa só) ----
// Nem toda placa de celular guarda direito o que se desenha dentro de uma camada. Depois de prontas, o jogo lê um pouco de cada
// camada, do mesmo jeito que vai ler ao desenhar: a pilha com camada vazia é refeita passando pela memória do aparelho,
// caminho mais demorado que toda placa aceita.
const stacks = [];

function blank(renderer, rt) {
  const n = rt.depth, vol = rt.isWebGL3DRenderTarget, out = makeRT(n, 2, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter }), px = new Uint8Array(n * 8);
  // Linha de baixo: tamanho cheio. Linha de cima: a menor cópia, usada de longe
  const p = new Pass(`uniform highp ${vol ? 'sampler3D' : 'sampler2DArray'} uT;
    void main() { float z = ${vol ? `gl_FragCoord.x / ${n}.0` : 'floor(gl_FragCoord.x)'}, l = gl_FragCoord.y > 1.0 ? 16.0 : 0.0; vec4 s = vec4(0.0);
      for (int i = 0; i < 9; i++) s += abs(textureLod(uT, vec3(vec2(i % 3, i / 3) * 0.31 + 0.17, z), l)); gl_FragColor = s / 9.0; }`, { uT: { value: rt.texture } });
  p.render(renderer, out);
  renderer.readRenderTargetPixels(out, 0, 0, n, 2, px);
  renderer.setRenderTarget(null);
  p.dispose();
  out.dispose();
  for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] + px[i + 3] < 6) return true;
  return false;
}

const half = (a, w) => {
  const h = w >> 1, b = new Uint8Array(h * h * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < h; x++) for (let k = 0; k < 4; k++, o++) {
    const i = (y * w * 2 + x * 2) * 4 + k;
    b[o] = (a[i] + a[i + 4] + a[i + w * 4] + a[i + w * 4 + 4] + 2) >> 2;
  }
  return b;
};

function upload(renderer, { rt, draw }) {
  const gl = renderer.getContext(), s = rt.width, vol = rt.isWebGL3DRenderTarget, T = vol ? gl.TEXTURE_3D : gl.TEXTURE_2D_ARRAY, mips = rt.texture.minFilter === LinearMipmapLinearFilter;
  const real = rt.texture.type === HalfFloatType, type = real ? gl.FLOAT : gl.UNSIGNED_BYTE, flat = makeRT(s, s, { type: rt.texture.type, minFilter: NearestFilter, magFilter: NearestFilter });
  for (let i = 0; i < rt.depth; i++) {
    let a = real ? new Float32Array(s * s * 4) : new Uint8Array(s * s * 4);
    draw(i, flat, 0);
    gl.readPixels(0, 0, s, s, gl.RGBA, type, a);
    renderer.state.reset();
    gl.bindTexture(T, renderer.properties.get(rt.texture).__webglTexture);
    for (let l = 0, w = s; ; l++, w >>= 1) {
      gl.texSubImage3D(T, l, 0, 0, i, w, w, 1, gl.RGBA, type, a);
      if (!mips || vol || w === 1) break;
      a = half(a, w);
    }
  }
  if (vol && mips) gl.generateMipmap(T);
  renderer.state.reset();
  renderer.setRenderTarget(null);
  flat.dispose();
}

// Devolve quantas pilhas precisaram do caminho reserva
export async function checkStacks(renderer) {
  await settle(renderer);
  const bad = stacks.filter((k) => blank(renderer, k.rt));
  for (const k of bad) upload(renderer, k);
  stacks.length = 0;
  return bad.length;
}

function genArray(renderer, size, body, params, aniso) {
  const n = params.length;
  const mk = () => {
    const rt = new WebGLArrayRenderTarget(size, size, n, { type: UnsignedByteType, format: RGBAFormat, depthBuffer: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true });
    rt.texture.anisotropy = aniso;
    return rt;
  };
  const A = mk(), B = mk();
  const tmp = makeRT(size, size, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: NearestFilter, magFilter: NearestFilter });
  const uL = { value: 0 }, uP = { value: [0, 0, 0, 0] }, uT = { value: tmp.texture };
  const p1 = new Pass(NOISE + body + `void main() { vec3 c; float h; layer(vUv, c, h); gl_FragColor = vec4(max(c, 0.0), clamp(h, 0.0, 1.0)); }`, { uLayer: uL });
  const p2 = new Pass(`uniform sampler2D uT; void main() { vec4 t = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); gl_FragColor = vec4(sqrt(clamp(t.rgb, 0.0, 1.0)), t.a); }`, { uT });
  const p3 = new Pass(`uniform sampler2D uT; uniform vec4 uP;
    float g(ivec2 o) { ivec2 s = ivec2(${size}); return texelFetch(uT, ((ivec2(gl_FragCoord.xy) + o) % s + s) % s, 0).a; }
    void main() {
      float h = g(ivec2(0)), e = ${(size / 512).toFixed(3)};
      float dx = (g(ivec2(1, 0)) - g(ivec2(-1, 0))) * 0.5 + (g(ivec2(2, 0)) - g(ivec2(-2, 0))) * 0.14, dy = (g(ivec2(0, 1)) - g(ivec2(0, -1))) * 0.5 + (g(ivec2(0, 2)) - g(ivec2(0, -2))) * 0.14;
      vec3 n = normalize(vec3(-dx * uP.x * 5.0 * e, -dy * uP.x * 5.0 * e, 1.0));
      float a = 0.0; for (int i = 0; i < 12; i++) { float t = float(i) * 0.5236; float r = i % 2 == 0 ? 4.0 : 9.0; a += g(ivec2(vec2(cos(t), sin(t)) * r * e)); }
      float ao = clamp(1.0 + (h - a / 12.0) * uP.w * 1.6, 0.25, 1.0);
      gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(uP.y + (0.5 - h) * uP.z, 0.04, 1.0), ao);
    }`, { uT, uP });
  // As mipmaps são geradas uma única vez, depois da última camada
  A.texture.generateMipmaps = B.texture.generateMipmaps = true;
  renderer.initRenderTarget(A);
  renderer.initRenderTarget(B);
  A.texture.generateMipmaps = B.texture.generateMipmaps = false;
  for (let i = 0; i < n; i++) {
    uL.value = i;
    uP.value = params[i];
    p1.render(renderer, tmp);
    p2.render(renderer, A, i);
    p3.render(renderer, B, i);
  }
  const gl = renderer.getContext();
  genMips(renderer, A.texture, gl.TEXTURE_2D_ARRAY);
  genMips(renderer, B.texture, gl.TEXTURE_2D_ARRAY);
  for (const [rt, p] of [[A, p2], [B, p3]]) stacks.push({ rt, draw: (i, to, layer) => {
    uL.value = i;
    uP.value = params[i];
    p1.render(renderer, tmp);
    p.render(renderer, to, layer);
  } });
  renderer.setRenderTarget(null);
  tmp.dispose();
  p1.dispose();
  p2.dispose();
  p3.dispose();
  return { A: A.texture, B: B.texture };
}

export const genTerrainTextures = (r, size, aniso) => genArray(r, size, TERRAIN, TP, aniso);
export const genPropTextures = (r, size, aniso) => genArray(r, size, PROPS, PP, aniso);

// Ruído geral 512²: r = fbm, g = fbm deslocado, b = worley, a = ruído branco
export function genNoise(renderer) {
  const rt = makeRT(512, 512, { type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, generateMipmaps: true });
  const p = new Pass(NOISE + `void main() { vec4 v = vo(vUv, ivec2(14), 5.0, 1.0), w = vo(vUv, ivec2(29), 6.0, 1.0); gl_FragColor = vec4(T(0.5 + fb(vUv, 4, 7, 1.0) * 0.85), T(0.5 + fb(vUv, 6, 6, 40.0) * 0.85), T(v.x * 0.75 + w.x * 0.25), H(ivec2(gl_FragCoord.xy), ivec2(512), 3.0).x); }`);
  p.render(renderer, rt);
  p.dispose();
  // Cópia do canal vermelho para a CPU: o som das ondas segue o mesmo vaivém desenhado na praia
  const px = new Uint8Array(512 * 512 * 4), r = new Uint8Array(512 * 512);
  renderer.readRenderTargetPixels(rt, 0, 0, 512, 512, px);
  for (let i = 0; i < r.length; i++) r[i] = px[i * 4];
  rt.texture.userData = { r };
  return rt.texture;
}

const NOISE3 = /* glsl */ `
uniform float uZ;
vec3 H3(ivec3 p, int n, float s) { ivec3 q = ((p % n) + n) % n; uvec3 v = pcg3(uvec3(q) + uvec3(uint(s), 17u, 91u)); return vec3(v) / 4294967295.0; }
float w3(vec3 u, int n, float s) { vec3 p = u * float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float a = 9.0; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 r = vec3(x, y, z) + H3(i + ivec3(x, y, z), n, s) - f; a = min(a, dot(r, r)); } return 1.0 - clamp(sqrt(a), 0.0, 1.0); }
float g3(vec3 u, int n, float s) { vec3 p = u * float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p), w = f * f * (3.0 - 2.0 * f); float r = 0.0; for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 c = vec3(o); vec3 q = mix(1.0 - w, w, c); r += q.x * q.y * q.z * dot(H3(i + o, n, s) * 2.0 - 1.0, f - c); } return r; }
vec2 v3(vec3 u, int n, float s) { vec3 p = u * float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); vec2 a = vec2(9.0); for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 r = vec3(x, y, z) + H3(i + ivec3(x, y, z), n, s) - f; float d = dot(r, r); if (d < a.x) a = vec2(d, a.x); else a.y = min(a.y, d); } return sqrt(a); }
`;

// Ruído 3D 64³ para nuvens: r = perlin-worley, g/b = worley em oitavas
export function genNoise3(renderer) {
  const n = 64;
  const rt = new WebGL3DRenderTarget(n, n, n, { type: UnsignedByteType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = RepeatWrapping;
  const uZ = { value: 0 };
  const p = new Pass(NOISE + NOISE3 + `
    void main() { vec3 u = vec3(vUv, uZ); float per = 0.5 + (g3(u, 4, 1.0) + g3(u, 8, 2.0) * 0.5 + g3(u, 16, 3.0) * 0.25) * 0.75; float w1 = w3(u, 4, 4.0), w2 = w3(u, 8, 5.0), w4 = w3(u, 16, 6.0); float wf = w1 * 0.6 + w2 * 0.27 + w4 * 0.13; gl_FragColor = vec4(T(mix(wf, 1.0, 0.0) * 0.55 + per * 0.5), w2 * 0.65 + w4 * 0.35, w4, 1.0); }`, { uZ });
  const draw = (i, to, layer) => {
    uZ.value = (i + 0.5) / n;
    p.render(renderer, to, layer);
  };
  for (let i = 0; i < n; i++) draw(i, rt, i);
  stacks.push({ rt, draw });
  renderer.setRenderTarget(null);
  p.dispose();
  return rt.texture;
}

// Ruído 3D 64³ das cavernas, sem direção privilegiada: r/g = relevos suaves, b = bordas de célula, a = pontos
export function genRock3(renderer) {
  const n = 64;
  const rt = new WebGL3DRenderTarget(n, n, n, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  const t = rt.texture;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  renderer.initRenderTarget(rt);
  t.generateMipmaps = false;
  const uZ = { value: 0 };
  const p = new Pass(NOISE + NOISE3 + `void main() { vec3 u = vec3(vUv, uZ);
    float r = g3(u, 3, 1.0) + g3(u, 6, 2.0) * 0.5 + g3(u, 12, 3.0) * 0.25, g = g3(u, 4, 7.0) + g3(u, 8, 8.0) * 0.5 + g3(u, 16, 9.0) * 0.25; vec2 c = v3(u, 5, 4.0);
    gl_FragColor = vec4(0.5 + r * 0.85, 0.5 + g * 0.85, c.y - c.x, v3(u, 9, 5.0).x); }`, { uZ });
  const draw = (i, to, layer) => {
    uZ.value = (i + 0.5) / n;
    p.render(renderer, to, layer);
  };
  for (let i = 0; i < n; i++) draw(i, rt, i);
  genMips(renderer, t, renderer.getContext().TEXTURE_3D);
  stacks.push({ rt, draw });
  renderer.setRenderTarget(null);
  p.dispose();
  return t;
}
