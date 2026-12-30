// Céu dinâmico: dispersão atmosférica, sol, lua, estrelas, nuvens volumétricas em panorama e luz ambiente.
import { Mesh, SphereGeometry, BackSide, ShaderMaterial, RedFormat, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, Vector3, Vector4, Matrix3, NoBlending } from 'three';
import { Pass, makeRT } from '../render/gpu.js';
import { U } from '../render/uniforms.js';
import { PARS } from '../render/glsl.js';
import { clamp, lerp, smoothstep } from '../utils/noise.js';

const ATMO = /* glsl */ `
uniform vec3 uS; uniform vec3 uMn; uniform vec4 uAtm; // mie, céu fechado, noite, fase
const float Re = 6360e3, Ra = 6440e3;
vec3 dens(float h) { h = max(h, -9000.0); return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25e3) / 15e3)); }
float exitS(vec3 o, vec3 d, float R) { float b = dot(o, d), c = dot(o, o) - R * R; return -b + sqrt(max(b * b - c, 0.0)); }
vec3 ext(vec3 od) { return vec3(5.8e-6, 13.5e-6, 33.1e-6) * od.x + vec3(uAtm.x * 1.11) * od.y + vec3(0.65e-6, 1.881e-6, 0.085e-6) * od.z; }
vec3 odTo(vec3 p, vec3 d) { float L = exitS(p, d, Ra) / 6.0; vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) s += dens(length(p + d * L * (float(i) + 0.5)) - Re) * L; return s; }
vec3 atmo(vec3 d, vec3 s, float E) {
  vec3 o = vec3(0.0, Re + 80.0, 0.0); float T = exitS(o, d, Ra); vec3 od = vec3(0.0), R = vec3(0.0), M = vec3(0.0); float pt = 0.0;
  for (int i = 0; i < 16; i++) { float f = (float(i) + 1.0) / 16.0; float t = T * f * f; float dt = t - pt; vec3 p = o + d * (pt + dt * 0.5); pt = t; vec3 q = dens(length(p) - Re) * dt; od += q * 0.5; vec3 a = exp(-ext(od + odTo(p, s))); od += q * 0.5; R += a * q.x; M += a * q.y; }
  float c = dot(d, s); float g = 0.78, g2 = g * g; float pr = 0.0597 * (1.0 + c * c), pm = 0.1194 * (1.0 - g2) * (1.0 + c * c) / ((2.0 + g2) * pow(1.0 + g2 - 2.0 * g * c, 1.5));
  return E * 1.22 * (R * vec3(5.8e-6, 13.5e-6, 33.1e-6) * (pr + 0.030) + M * uAtm.x * (min(pm, 2.2) + 0.014));
}
vec3 unSky(vec2 uv) { float a = (uv.x - 0.5) * 6.2831853, v = uv.y * 2.0 - 1.0; float e = sign(v) * v * v * 1.5707963; return vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); }
vec3 skyClear(vec3 d) {
  vec3 q = normalize(vec3(d.x, max(d.y, 0.004), d.z));
  vec3 c = atmo(q, uS, 5.6);
  vec3 n = mix(vec3(0.0040, 0.0075, 0.0170), vec3(0.0020, 0.0040, 0.0115), saturate(q.y)) + atmo(q, uMn, 0.020 * uAtm.w);
  c += n * uAtm.z;
  // Hora azul: com o sol logo abaixo do horizonte, o céu ainda espalha luz violeta e azul
  c += exp(-pow((uS.y + 0.075) / 0.085, 2.0)) * mix(vec3(0.078, 0.052, 0.074), vec3(0.016, 0.032, 0.082), saturate(q.y * 1.5));
  float l = dot(c, vec3(0.3, 0.5, 0.2)); vec3 ov = mix(vec3(l), c, 0.22) * mix(vec3(1.02, 1.0, 0.98), vec3(0.72, 0.78, 0.86), saturate(q.y * 1.4)) * 0.62;
  c = mix(c, ov, uAtm.y);
  return d.y < 0.0 ? mix(c, c * vec3(0.32, 0.31, 0.28), smoothstep(0.0, -0.35, d.y)) : c;
}
vec2 domeUv(vec3 d) { float r = 1.0 - pow(asin(clamp(d.y, 0.0, 1.0)) / 1.5707963, 0.7); return 0.5 + 0.49 * d.xz / max(length(d.xz), 1e-4) * r; }
`;

const CLOUD = /* glsl */ `
uniform highp sampler3D uN3; uniform vec4 uCl; uniform vec4 uCo; uniform vec3 uCSun; uniform vec3 uCAmb; uniform vec3 uCGnd; uniform int uSteps;
const float Rc = 900e3, B0 = 720.0, B1 = 1750.0;
float hOf(vec3 p) { return length(p) - Rc; }
float dn(vec3 p, bool hi) {
  float h = (hOf(p) - B0) / (B1 - B0); if (h < 0.0 || h > 1.0) return 0.0;
  vec2 w = p.xz + uCo.xy; float cv = textureLod(uNoise, w / 11000.0, 0.0).r * 0.62 + textureLod(uNoise, w / 4300.0 + 0.4, 0.0).g * 0.38;
  float th = 0.70 - uCl.x * 0.38, cov = smoothstep(th, th + 0.17, cv); if (cov < 0.05) return 0.0;
  float fat = smoothstep(0.30, 0.95, uCl.x), top = mix(0.13, mix(0.25, 1.0, fat), cov); /* tempo bom: cúmulos baixos e largos */ float prof = smoothstep(0.0, 0.08, h) * smoothstep(top, top * 0.42, h); if (prof <= 0.0) return 0.0;
  vec3 q = vec3(w.x, (p.y - Rc) * mix(2.1, 1.3, fat), w.y) / 2600.0; float n = textureLod(uN3, q, 0.0).r; float lo = mix(0.70, 0.20, cov), d = saturate((n - lo) / (1.0 - lo) * 1.35) * prof * smoothstep(0.05, 0.45, cov);
  if (d <= 0.0) return 0.0;
  if (hi) { float e = textureLod(uN3, q * 3.3 + vec3(0.0, uCo.z, 0.0), 0.0).g; d = saturate(d - (0.25 + e) * 0.42 * (1.0 - d) * (0.35 + 0.65 * smoothstep(0.0, 0.3, h))); }
  return d * uCl.y;
}
vec4 clouds(vec3 d, float jit) {
  // Passo largo no céu vazio; ao tocar numa nuvem, volta e segue em passos curtos até sair dela
  vec3 o = vec3(0.0, Rc, 0.0); float t0 = exitS(o, d, Rc + B0), t1 = min(exitS(o, d, Rc + B1), t0 + 8000.0), big = (t1 - t0) / 20.0, fine = big * 0.30, t = t0 + big * jit; int in_ = 0; vec3 L = vec3(0.0); float T = 1.0, tw = 0.0, w = 0.0;
  float c = dot(d, uSunDir); float ph = mix(0.0796 * (1.0 - 0.0225) / pow(1.0225 + 0.30 * c, 1.5), 0.0796 * (1.0 - 0.4624) / pow(1.4624 - 1.36 * c, 1.5), 0.52) + 0.028;
  for (int i = 0; i < 80; i++) {
    if (i >= uSteps || T < 0.02 || t > t1) break;
    vec3 p = o + d * t;
    if (in_ == 0) { if (dn(p, false) > 0.0) { t -= big * 0.85; in_ = 5; } else t += big; continue; }
    float s = dn(p, true);
    if (s > 0.001) {
      in_ = 4; float od = 0.0, ls = 46.0, lt = 0.0; for (int k = 0; k < 5; k++) { lt += ls; od += dn(p + uSunDir * lt, false) * ls; ls *= 1.75; }
      float a = exp(-od * 0.055) * 0.72 + exp(-od * 0.012) * 0.28; float pw = 1.0 - exp(-s * 110.0 * 0.05 - od * 0.05); float h = saturate((hOf(p) - B0) / (B1 - B0));
      vec3 S = uCSun * a * ph * 6.2 * mix(1.0, pw, 0.55) + mix(uCGnd, uCAmb, 0.25 + 0.75 * h) * (0.55 + 0.45 * h);
      float st = exp(-s * fine * 0.042); L += T * (1.0 - st) * S; tw += T * (1.0 - st) * t; w += T * (1.0 - st); T *= st;
    } else in_--;
    t += fine;
  }
  float dist = w > 0.0 ? tw / w : 0.0; float hz = exp(-max(dist - 1500.0, 0.0) * 0.00006 * (1.0 + uAtm.y * 2.0)); vec3 sk = skyClear(d);
  L = mix(sk * (1.0 - T), L, hz);
  // Cirros finos e altos
  vec2 cu = (d.xz / max(d.y, 0.09)) * 0.055 + uCo.xy / 90000.0; cu = mat2(0.82, 0.57, -0.57, 0.82) * cu; vec2 wr = vec2(textureLod(uNoise, cu * 0.7 + 0.31, 0.0).g, textureLod(uNoise, cu * 0.8 + 0.77, 0.0).r) - 0.5;
  float ci = textureLod(uNoise, cu * vec2(0.55, 1.05) + wr * 0.42, 0.0).r * 0.60 + textureLod(uNoise, cu * vec2(1.7, 3.1) + wr * 0.85 + 0.2, 0.0).g * 0.40; ci = smoothstep(0.40, 0.92, ci); ci *= ci * uCl.z * smoothstep(0.05, 0.34, d.y) * mix(0.55, 0.16, uAtm.z);
  L += T * ci * (uCSun * (ph * 1.5 + 0.02) + uCAmb * 0.6); T *= 1.0 - ci;
  return vec4(L, T);
}
`;

const DOME = /* glsl */ `
varying vec3 vD;
uniform sampler2D uClear; uniform sampler2D uPanA; uniform sampler2D uPanB; uniform float uPanK; uniform vec3 uSunDisc; uniform float uStarK; uniform mat3 uStarM; uniform float uDomeK; uniform vec3 uFl; uniform vec4 uRa; uniform float uRt;
// Linha quebrada: um desvio sorteado a cada trecho, ligado em reta ao seguinte
float zig(float y, float n, float s) { float i = floor(y * n), f = y * n - i; return mix(h32(vec2(i, s)).x, h32(vec2(i + 1.0, s)).x, f) - 0.5; }
float risco(float y, float s) { return zig(y, 5.0, s) * 0.150 + zig(y, 17.0, s + 3.0) * 0.052 + zig(y, 53.0, s + 7.0) * 0.019; }
// Clarão nas nuvens e o risco do raio. h = rumo na horizontal, cv = nuvem ou névoa à frente, px = tamanho de um ponto da tela
vec3 raio(vec3 d, vec2 h, float cv, float px) {
  float l = 0.5 + 0.5 * dot(h, uRa.xy); l *= l * l; float y = max(d.y, 0.0), nz = textureLod(uNoise, d.xz / (y + 0.28) * 0.30 + uRa.z * 0.13, 0.0).r;
  vec3 c = uFl * cv * (0.012 + 0.085 * l * exp(-y * 1.5) * (0.25 + 1.5 * nz * nz));
  float ax = atan(uRa.x * h.y - uRa.y * h.x, dot(h, uRa.xy));
  if (uRa.w > 0.004 && abs(ax) < 0.7 && d.y > -0.05 && d.y < uRt) {
    // Tronco e quatro galhos que nascem dele e se abrem ao descer
    float s = uRa.z, w = max(0.0022, px * 1.1), e = abs(ax - risco(d.y, s)), k = exp(-e * e / (w * w)) + 0.10 * exp(-e * 34.0);
    for (int i = 0; i < 4; i++) {
      vec3 q = h32(vec2(s + float(i) * 7.3, 5.1)); float y0 = uRt * mix(0.34, 0.92, q.x), t = y0 - d.y, len = uRt * mix(0.16, 0.42, q.y); if (t < 0.0 || t > len) continue;
      float b = abs(ax - risco(y0, s) - (i % 2 == 0 ? 1.0 : -1.0) * t * mix(0.45, 1.0, q.z) - (risco(d.y * 1.4, s + 21.0 + float(i)) - risco(y0 * 1.4, s + 21.0 + float(i))) * 0.7), v = w * 0.62; k += (exp(-b * b / (v * v)) * 0.55 + 0.03 * exp(-b * 60.0)) * (1.0 - t / len);
    }
    c += vec3(0.82, 0.92, 1.25) * k * uRa.w * 9.0 * smoothstep(uRt, uRt * 0.72, d.y);
  }
  return c;
}
vec3 stars(vec3 d) {
  vec3 col = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 46.0 : 92.0; vec3 a = abs(d); vec3 q; float f; if (a.x > a.y && a.x > a.z) { q = vec3(d.yz / a.x, 0.0); f = d.x > 0.0 ? 0.0 : 1.0; } else if (a.y > a.z) { q = vec3(d.xz / a.y, 0.0); f = d.y > 0.0 ? 2.0 : 3.0; } else { q = vec3(d.xy / a.z, 0.0); f = d.z > 0.0 ? 4.0 : 5.0; }
    vec2 g = q.xy * n, c = floor(g); vec3 h = h32(c + f * 137.0 + float(k) * 911.0); vec2 r = fract(g) - 0.5 - (h.xy - 0.5) * 0.8; float m = pow(h.z, k == 0 ? 22.0 : 11.0); float px = min(max(fwidth(g.x), fwidth(g.y)), 0.09) * 1.15, s0 = (k == 0 ? 0.022 : 0.034) + 0.042 * m, sz = max(s0, px); m *= min(1.0, (s0 * s0) / (sz * sz) * 1.9); float tw = 0.72 + 0.28 * sin(uTime * (2.0 + h.x * 5.0) + h.y * 40.0);
    col += smoothstep(sz, 0.0, length(r)) * m * tw * mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.82, 0.62), h.x) * (k == 0 ? 3.6 : 1.5);
  }
  vec3 gN = normalize(vec3(0.42, 0.55, -0.72)), gX = normalize(cross(gN, vec3(0.0, 1.0, 0.0))), gY = cross(gN, gX); float ac = dot(d, gN);
  // A volta completa cabe um número inteiro de vezes em cada textura: sem isso a emenda vira um risco reto no céu
  float band = exp(-pow(ac * 3.1, 2.0)); vec2 mu = vec2(atan(dot(d, gY), dot(d, gX)) * 0.4774648, ac * 0.62); float mw = textureLod(uNoise, mu, 0.0).r * 0.5 + textureLod(uNoise, mu * vec2(8.0 / 3.0, 2.7) + 0.3, 0.0).g * 0.32 + textureLod(uNoise, mu * vec2(6.0, 6.1) + 0.6, 0.0).r * 0.18;
  float dust = smoothstep(0.50, 0.72, textureLod(uNoise, mu * vec2(4.0 / 3.0, 2.1) + 0.13, 0.0).g) * exp(-pow(ac * 9.0, 2.0)); col += band * smoothstep(0.34, 0.80, mw) * (1.0 - 0.75 * dust) * vec3(0.026, 0.028, 0.038);
  return col;
}
void main() {
  vec3 d = normalize(vD); float px0 = length(fwidth(d)) * 0.7; vec3 c = texture(uClear, skyUvD(d)).rgb;
  if (uStarK > 0.01 && d.y > -0.05) c += stars(uStarM * d) * uStarK * smoothstep(-0.02, 0.22, d.y);
  float m = dot(d, uMn);
  if (uAtm.w > 0.0 && m > 0.99) {
    vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), uMn)), Y = cross(uMn, X); vec2 p = vec2(dot(d, X), dot(d, Y)) / 0.034; float r = length(p);
    if (r < 1.0) { vec3 n = vec3(p, sqrt(1.0 - r * r)); float ph = (uAtm.w - 0.5) * 3.1416; vec3 l = normalize(vec3(cos(ph), 0.12, sin(ph) + 0.35)); float cr = textureLod(uNoise, p * 0.23 + 0.3, 0.0).r * 0.7 + textureLod(uNoise, p * 0.61, 0.0).g * 0.3; c += (0.025 + saturate(dot(n, l)) * smoothstep(0.28, 0.72, cr) * 0.75 + 0.1 * saturate(dot(n, l))) * vec3(0.95, 0.97, 1.0) * smoothstep(1.0, 0.93, r) * uStarK * 1.6; }
    c += vec3(0.30, 0.36, 0.5) * exp(-(1.0 - m) * 900.0) * 0.05 * uStarK * uAtm.w;
  }
  float sd = dot(d, uS); vec3 sun = uSunDisc * (smoothstep(0.99990, 0.99996, sd) * 26.0 + pow(saturate(sd), 900.0) * 0.35 + pow(saturate(sd), 90.0) * 0.030); c += sun * smoothstep(-0.02, 0.01, d.y);
  float cv = 0.0; if (d.y > 0.0) { vec2 uv = domeUv(d); vec4 cl = vec4(0.0); vec2 px = 0.667 / vec2(textureSize(uPanA, 0)); for (int i = 0; i < 4; i++) { vec2 o = uv + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * px; cl += mix(texture(uPanA, o), texture(uPanB, o), uPanK) * 0.25; } float hz = smoothstep(0.0, 0.05, d.y); c = c * mix(1.0, cl.a, hz) + cl.rgb * hz; cv = (1.0 - cl.a) * hz; }
  // Funde o horizonte com a mesma névoa que cobre o relevo distante
  vec3 hzc = textureLod(uSkyLut, skyUvD(normalize(vec3(d.x, 0.035, d.z))), 3.4).rgb; hzc = mix(hzc, uFogTint.rgb * dot(hzc, vec3(0.33)), uFogTint.a); float fg = 1.0 - exp(-uFog.x * 9000.0 * exp(-max(d.y, 0.0) * 14.0)); fg = saturate(fg) * smoothstep(0.30, 0.0, d.y); /* logo abaixo do horizonte, onde a malha do mar já acabou, só existe a bruma */ fg = max(fg, smoothstep(0.004, -0.002, d.y)); c = mix(c, hzc, fg);
  if (uFl.r + uFl.g + uFl.b + uRa.w > 0.004) c += raio(d, d.xz / max(length(d.xz), 1e-3), max(cv, fg), px0);
  if (uUnder.x > 0.5) { float up = saturate((uUnder.z - cameraPosition.y) * 0.06); c = uUnderCol * (0.55 + 0.45 * saturate(d.y * 0.7 + 0.5)) * exp(-up * 0.7); }
  gl_FragColor = vec4(min(c * uDomeK, vec3(60.0)), 1.0);
}
`;

// Versão em JavaScript da mesma dispersão: gera a luz do sol e a luz ambiente
const Re = 6360e3, Ra = 6440e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6];
const od3 = [0, 0, 0];
function odTo(px, py, pz, dx, dy, dz) {
  const b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - Ra * Ra, L = (-b + Math.sqrt(Math.max(b * b - c, 0))) / 6;
  od3[0] = od3[1] = od3[2] = 0;
  for (let i = 0; i < 6; i++) {
    const t = L * (i + 0.5), h = Math.max(-9000, Math.hypot(px + dx * t, py + dy * t, pz + dz * t) - Re);
    od3[0] += Math.exp(-h / 8000) * L;
    od3[1] += Math.exp(-h / 1200) * L;
    od3[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * L;
  }
  return od3;
}
function transmit(s, mie) {
  const o = odTo(0, Re + 80, 0, s.x, s.y, s.z);
  return [0, 1, 2].map((i) => Math.exp(-(BR[i] * o[0] + mie * 1.11 * o[1] + BO[i] * o[2])));
}
function atmoJS(dx, dy, dz, s, mie, E, out) {
  dy = Math.max(dy, 0.004);
  const oy = Re + 80, b0 = oy * dy, T = -b0 + Math.sqrt(b0 * b0 - oy * oy + Ra * Ra);
  let pt = 0, a = 0, b = 0, c = 0;
  const R = [0, 0, 0], M = [0, 0, 0];
  for (let i = 0; i < 10; i++) {
    const f = (i + 1) / 10, t = T * f * f, dt = t - pt, m = pt + dt / 2;
    pt = t;
    const px = dx * m, py = oy + dy * m, pz = dz * m, h = Math.hypot(px, py, pz) - Re;
    const q0 = Math.exp(-h / 8000) * dt, q1 = Math.exp(-h / 1200) * dt, q2 = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt;
    const o = odTo(px, py, pz, s.x, s.y, s.z);
    for (let k = 0; k < 3; k++) {
      const v = Math.exp(-(BR[k] * (a + q0 / 2 + o[0]) + mie * 1.11 * (b + q1 / 2 + o[1]) + BO[k] * (c + q2 / 2 + o[2])));
      R[k] += v * q0;
      M[k] += v * q1;
    }
    a += q0;
    b += q1;
    c += q2;
  }
  const cs = dx * s.x + dy * s.y + dz * s.z, g = 0.78, g2 = g * g, pr = 0.0597 * (1 + cs * cs), pm = Math.min(2.2, (0.1194 * (1 - g2) * (1 + cs * cs)) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * cs, 1.5)));
  for (let k = 0; k < 3; k++) out[k] = E * 1.22 * (R[k] * BR[k] * (pr + 0.030) + M[k] * mie * (pm + 0.014));
  return out;
}
const DIRS = [];
for (let i = 0; i < 22; i++) {
  const y = (i + 0.5) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]);
}
const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export class Sky {
  constructor(renderer, n3, q) {
    this.r = renderer;
    this.sun = new Vector3(0, 1, 0);
    this.moon = new Vector3(0, -1, 0);
    this.exposure = 1;
    this.day = 1;
    this.night = 0;
    const lutOpts = { minFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping };
    this.clear = makeRT(256, 128, lutOpts);
    this.lut = makeRT(256, 128, { ...lutOpts, minFilter: LinearMipmapLinearFilter, generateMipmaps: true });
    U.uSkyLut.value = this.lut.texture;
    this.u = {
      uS: { value: this.sun }, uMn: { value: this.moon }, uAtm: { value: new Vector4(6e-6, 0, 0, 0.8) },
      uClear: { value: this.clear.texture }, uPanA: { value: null }, uPanB: { value: null }, uPanK: { value: 0 },
      uSunDisc: { value: new Vector3() }, uStarK: { value: 0 }, uStarM: { value: new Matrix3() }, uDomeK: { value: 1 },
      uN3: { value: n3 }, uCl: { value: new Vector4(0.35, 1, 0.4, 0) }, uCo: { value: new Vector4() },
      uCSun: { value: new Vector3() }, uCAmb: { value: new Vector3() }, uCGnd: { value: new Vector3() }, uSteps: { value: 24 },
      uFl: { value: new Vector3() }, uRa: { value: new Vector4(1, 0, 0, 0) }, uRt: { value: 0.6 },
    };
    for (const k of ['uTime', 'uNoise', 'uSunDir', 'uSkyLut', 'uFog', 'uFogTint', 'uUnder', 'uUnderCol', 'uWind', 'uWeather', 'uCam', 'uPlayerPos', 'uHeightTex', 'uNormTex']) this.u[k] = U[k];
    const skyUvD = /* glsl */ `vec2 skyUvD(vec3 d) { float e = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963; return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, 0.5 + 0.5 * sign(e) * sqrt(abs(e))); }\n`;
    this.pClear = new Pass(PARS + ATMO + `void main() { gl_FragColor = vec4(skyClear(unSky(vUv)), 1.0); }`, this.u);
    this.pLut = new Pass(PARS + ATMO + `uniform sampler2D uClear; uniform sampler2D uPanA; uniform sampler2D uPanB; uniform float uPanK; uniform vec3 uSunDisc; void main() { vec3 d = unSky(vUv); vec3 c = texture(uClear, vUv).rgb; vec3 e = vec3(d.x, abs(d.y), d.z); vec2 uv = domeUv(e); vec4 cl = mix(textureLod(uPanA, uv, 0.0), textureLod(uPanB, uv, 0.0), uPanK); float hz = smoothstep(0.0, 0.05, e.y) * step(0.0, d.y + 0.2); c = c * mix(1.0, cl.a, hz) + cl.rgb * hz * (d.y < 0.0 ? 0.3 : 1.0); c += uSunDisc * pow(saturate(dot(d, uS)), 260.0) * 0.5 * cl.a; gl_FragColor = vec4(min(c, vec3(14.0)), 1.0); }`, this.u);
    this.pCloud = new Pass(PARS + 'uniform vec3 uSunDir;\n' + ATMO + CLOUD + `void main() { vec2 p = (vUv - 0.5) / 0.49; float r = length(p); if (r > 1.02) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; } float y = max(sin(pow(max(1.0 - r, 0.0), 1.0 / 0.7) * 1.5707963), 0.012); vec3 d = vec3(p / max(r, 1e-4) * sqrt(max(1.0 - y * y, 0.0)), y).xzy; float ig = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); gl_FragColor = clouds(normalize(d), fract(ig + uCo.w)); }`, this.u);
    this.pTsh = new Pass(PARS + `uniform vec3 uSunDir; void main() { vec2 xz = (vUv - 0.5) * 2048.0; vec2 d = uSunDir.xz; float l = max(length(d), 1e-3); d /= l; float te = max(uSunDir.y, 0.0) / l; float s = -60.0, t = 5.0; for (int i = 0; i < 44; i++) { vec2 q = xz + d * t; if (abs(q.x) > 1023.0 || abs(q.y) > 1023.0) break; s = max(s, terrainH(q) - t * te); t *= 1.135; } gl_FragColor = vec4(s, 0.0, 0.0, 1.0); }`, { uSunDir: U.uSunDir, uHeightTex: U.uHeightTex, uNormTex: U.uNormTex, uNoise: U.uNoise, uTime: U.uTime, uWind: U.uWind, uWeather: U.uWeather, uCam: U.uCam, uPlayerPos: U.uPlayerPos });
    this.mesh = new Mesh(new SphereGeometry(1, 32, 20), new ShaderMaterial({
      name: 'ceu', uniforms: this.u, side: BackSide, depthWrite: false, blending: NoBlending, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.999999; }',
      fragmentShader: PARS + 'uniform vec4 uFog; uniform vec4 uFogTint; uniform vec4 uUnder; uniform vec3 uUnderCol; uniform sampler2D uSkyLut;\n' + ATMO + skyUvD + DOME,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    this.tile = 0;
    this.shRow = 0;
    this.shSun = new Vector3(9, 9, 9);
    this.ambT = 0;
    this.setQuality(q);
  }

  setQuality(q) {
    this.q = q;
    for (const t of [...(this.pans || []), this.tsh]) t?.dispose();
    const s = [640, 1024, 1280][q];
    this.pans = [makeRT(s, s), makeRT(s, s), makeRT(s, s)];
    this.tiles = 10; // pedaços menores, mesma conta por quadro e o dobro de nitidez
    this.u.uSteps.value = [30, 46, 60][q];
    this.tsh = makeRT([512, 1024, 1024][q], [512, 1024, 1024][q], { format: RedFormat });
    U.uTerrSh.value = this.tsh.texture;
    this.shSun.set(9, 9, 9);
    this.first = true;
  }

  // hora 0..24, clima { cloud, over, haze, ... }
  setTime(h, day, w) {
    const a = ((h - 6) / 12) * Math.PI, tilt = 0.42;
    this.sun.set(Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).normalize();
    const ma = a + Math.PI + 0.18, mt = -0.28;
    this.moon.set(Math.cos(ma), Math.sin(ma) * Math.cos(mt), Math.sin(ma) * Math.sin(mt)).normalize();
    this.phase = 0.5 + 0.5 * Math.cos(((day % 14) / 14) * Math.PI * 2);
    const phase = 0.25 + 0.75 * this.phase;
    const sy = this.sun.y;
    this.day = smoothstep(-0.08, 0.16, sy);
    this.night = smoothstep(0.02, -0.16, sy);
    const at = this.u.uAtm.value, mie = lerp(5e-6, 16e-6, w.haze) * (1 + 0.7 * (1 - this.day));
    at.x = mie;
    at.y = clamp(w.over);
    at.z = this.night;
    at.w = phase;
    const tr = transmit(this.sun, mie), sunVis = smoothstep(-0.025, 0.045, sy);
    const moonVis = smoothstep(-0.02, 0.12, this.moon.y) * smoothstep(-0.06, -0.14, sy);
    const dim = lerp(1, 0.045, Math.pow(clamp(w.over), 0.8)) * lerp(1, 0.86, w.cloud);
    const S = U.uSunCol.value;
    if (sunVis > 0.001) {
      U.uSunDir.value.copy(this.sun);
      if (U.uSunDir.value.y < 0.03) U.uSunDir.value.setY(0.03).normalize();
      S.set(tr[0], tr[1] * 0.985, tr[2] * 0.95).multiplyScalar(5.4 * sunVis * dim);
    } else {
      U.uSunDir.value.copy(this.moon);
      if (U.uSunDir.value.y < 0.06) U.uSunDir.value.setY(0.06).normalize();
      S.set(0.46, 0.60, 0.88).multiplyScalar(0.55 * phase * moonVis * dim);
    }
    this.u.uSunDisc.value.set(tr[0], tr[1], tr[2]).multiplyScalar(5.5 * (1 - clamp(w.over) * 0.97));
    this.u.uStarK.value = this.night * (1 - clamp(w.over) * 0.96);
    const rot = h * 0.2618, c = Math.cos(rot), s = Math.sin(rot);
    this.u.uStarM.value.set(c, 0, -s, s * 0.42, 0.906, c * 0.42, s * 0.9, -0.423, c * 0.9);
    this.exposure = lerp(1, lerp(3.4, 2.8, phase * moonVis), this.night) * lerp(1, 1.3, clamp(w.over) * this.day) * lerp(1.45, 1, smoothstep(0, 0.35, sy));
    this.w = w;
  }

  ambient() {
    const w = this.w, at = this.u.uAtm.value, A = U.uAmb.value, c = [0, 0, 0], m = [0, 0, 0];
    for (const v of A) v.set(0, 0, 0);
    const over = at.y, sums = new Float32Array(6), tw = Math.exp(-(((this.sun.y + 0.075) / 0.085) ** 2));
    for (const d of DIRS) {
      atmoJS(d[0], d[1], d[2], this.sun, at.x, 5.6, c);
      atmoJS(d[0], d[1], d[2], this.moon, at.x, 0.02 * at.w, m);
      for (let k = 0; k < 3; k++) c[k] += ([0.012, 0.020, 0.035][k] * (1 - d[1]) + [0.008, 0.014, 0.028][k] * d[1] + m[k]) * at.z + lerp([0.078, 0.052, 0.074][k], [0.016, 0.032, 0.082][k], Math.min(1, d[1] * 1.5)) * tw;
      const l = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2;
      for (let k = 0; k < 3; k++) c[k] = lerp(c[k], (l * 0.78 + c[k] * 0.22) * 0.62, over);
      for (let i = 0; i < 6; i++) {
        const dt = d[0] * AX[i][0] + d[1] * AX[i][1] + d[2] * AX[i][2];
        if (dt > 0) {
          A[i].x += c[0] * dt;
          A[i].y += c[1] * dt;
          A[i].z += c[2] * dt;
          sums[i] += dt;
        }
      }
    }
    const S = U.uSunCol.value, sy = U.uSunDir.value.y, cl = w.cloud * 0.35;
    const gx = (S.x * sy * 0.10) / 3.14, gy = (S.y * sy * 0.10) / 3.14, gz = (S.z * sy * 0.065) / 3.14;
    for (let i = 0; i < 6; i++) {
      const k = i === 3 ? 0 : 1 / Math.max(sums[i], 1e-3), half = i === 2 ? 1 : 0.62;
      A[i].multiplyScalar(k * half * 2.2);
      const l = (A[i].x + A[i].y + A[i].z) / 3;
      A[i].x = lerp(A[i].x, l * 1.12, cl);
      A[i].y = lerp(A[i].y, l * 1.08, cl);
      A[i].z = lerp(A[i].z, l * 1.05, cl);
    }
    A[3].set(A[2].x * 0.20 + gx * 1.3, A[2].y * 0.20 + gy * 1.25, A[2].z * 0.13 + gz * 1.1);
    for (const i of [0, 1, 4, 5]) {
      A[i].x += gx * 0.6;
      A[i].y += gy * 0.58;
      A[i].z += gz * 0.5;
    }
    const cs = this.u.uCSun.value.copy(S);
    if (this.night > 0.5) cs.multiplyScalar(0.7);
    this.u.uCAmb.value.copy(A[2]).multiplyScalar(1.05 - 0.35 * over);
    this.u.uCGnd.value.copy(A[2]).multiplyScalar(0.42).addScaledVector(A[3], 0.6);
  }

  // Clarão nas nuvens e risco do raio, com a cor e o lado que o clima manda
  glow(w) {
    const u = this.u, v = w.flash > 0.01 ? w.flash : 0, c = w.flashC;
    u.uFl.value.set(c[0] * v, c[1] * v, c[2] * v);
    u.uRa.value.copy(w.ray);
    u.uRt.value = w.rayTop;
  }

  update(dt, h, day, w) {
    const r = this.r;
    this.setTime(h, day, w);
    this.ambT -= dt;
    if (this.ambT <= 0 || this.first) {
      this.ambT = 0.4;
      this.ambient();
      this.pClear.render(r, this.clear);
    }
    const W = U.uWind.value, cl = this.u.uCl.value, n = this.tiles, tot = n * n;
    const draw = (rt, all) => {
      // Bordas inteiras: com largura quebrada sobrariam fios sem desenhar entre um bloco e outro
      const e = (i) => Math.floor((rt.width * i) / n), i = this.tile % n, j = Math.floor(this.tile / n);
      rt.scissorTest = !all;
      if (!all) rt.scissor.set(e(i), e(j), e(i + 1) - e(i), e(j + 1) - e(j));
      this.pCloud.render(r, rt);
      rt.scissorTest = false;
    };
    const latch = () => {
      const co = this.u.uCo.value;
      co.x = -W.x * W.w * 1.6;
      co.y = -W.y * W.w * 1.6;
      co.z = U.uTime.value * 0.002;
      co.w = (co.w + 0.618) % 1; // sorteio diferente a cada panorama: a fusão dos dois cancela o ruído
      cl.x = w.cloud;
      cl.y = lerp(0.75, 1.25, w.over);
      cl.z = 0.75 * (1 - w.over);
    };
    // Três panoramas: a tela funde dois prontos enquanto o terceiro é desenhado aos pedaços
    const P = this.pans;
    if (this.first) {
      latch();
      draw(P[0], true);
      draw(P[1], true);
      this.first = false;
      this.back = 2;
      this.tile = 0;
      this.lutT = 0;
    }
    draw(P[this.back], false);
    this.tile++;
    if (this.tile >= tot) {
      this.tile = 0;
      this.back = (this.back + 1) % 3;
      latch();
    }
    this.u.uPanA.value = P[(this.back + 1) % 3].texture;
    this.u.uPanB.value = P[(this.back + 2) % 3].texture;
    this.u.uPanK.value = this.tile / tot;
    this.lutT = (this.lutT || 0) - 1;
    if (this.lutT <= 0) {
      this.lutT = 12;
      this.pLut.render(r, this.lut);
    }
    // Sombra do relevo: refeita em faixas quando o sol anda
    if (this.shRow > 0 || this.shSun.angleTo(U.uSunDir.value) > 0.006) {
      const H = this.tsh.height, bands = this.shSun.x > 5 ? 1 : 8, bh = H / bands;
      if (this.shRow === 0) this.shSun.copy(U.uSunDir.value);
      this.tsh.scissorTest = true;
      this.tsh.scissor.set(0, this.shRow * bh, H, bh);
      this.pTsh.render(r, this.tsh);
      this.tsh.scissorTest = false;
      this.shRow = (this.shRow + 1) % bands;
    }
    const cs = U.uCloudSh.value;
    cs.x = (-W.x * W.w * 1.6) / 11000 % 1;
    cs.y = (-W.y * W.w * 1.6) / 11000 % 1;
    cs.z = lerp(0.66, 0.40, w.cloud);
    cs.w = 0.62 * smoothstep(0.08, 0.4, w.cloud) * (1 - w.over);
    r.setRenderTarget(null);
  }
}
