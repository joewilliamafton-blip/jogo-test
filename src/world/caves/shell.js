// Rocha das cavernas: paredes triplanares, piso, escorridos de calcário, algas, veios, gelo e brasas; na boca, o mesmo solo do terreno.
import { Vector4, Vector3 } from 'three';
import { makeMat, U } from '../../render/materials.js';
import { GROUND, GROUND_FRAG, GROUND_POST } from '../terrain.js';

export const shellU = { uCw: { value: new Vector4(12, 0, 0, 0) }, uCt: { value: new Vector3(1, 1, 1) }, uCf: { value: new Vector3(1, 1, 1) }, uCy: { value: 0 }, uCq: { value: new Vector4(0, 0, 0, -99) }, uN3: U.uN3 };

// uCw: camada da parede, camada do piso, umidade, tipo (0 maré, 1 violeta, 2 gelo, 3 fogo, 4 arenito); uCt/uCf: tons; uCy: nível do chão da entrada; uCq: poço (x, z, raio, nível)
const CAVE_FN = /* glsl */ `
uniform vec4 uCw; uniform vec3 uCt; uniform vec3 uCf; uniform float uCy; uniform vec4 uCq; uniform highp sampler3D uN3;
// Distância em metros até a linha onde o relevo cruza a média; y some onde o relevo é plano (viraria borrão ou anel)
vec3 isoLine(float v, float gm) {
  vec2 px = max(vec2(length(dFdx(vWP)), length(dFdy(vWP))), 1e-5); float g = length(vec2(dFdx(v), dFdy(v)) / px);
  return vec3(abs(v - 0.5) / max(g, gm * 0.5), smoothstep(gm * 0.55, gm * 1.25, g), max(px.x, px.y));
}
// Veio de largura constante: nunca mais estreito que um pixel, só mais apagado
float line(vec3 i, float w) { float q = max(w, i.z * 0.9); return smoothstep(q, q * 0.15, i.x) * min(1.0, 1.3 * w / q) * i.y; }
float vein(float v, float w, float gm) { return line(isoLine(v, gm), w); }
// Malha de luz da água rasa: fios claros entre células que se movem
float net(vec2 p) {
  vec2 q = p * 0.105 + (texture(uNoise, p * 0.05 + uTime * 0.003).rg - 0.5) * 0.10; float a = texture(uNoise, q + vec2(uTime * 0.010, uTime * 0.006)).b, b = texture(uNoise, q * 1.31 + vec2(-uTime * 0.008, uTime * 0.011)).b;
  return pow(saturate(min(a, b) * 1.75), 3.6) * 2.4;
}
void caveSurf(inout Surf s, vec3 ng, vec3 k) {
  float dist = distance(cameraPosition, vWP), kind = uCw.w;
  // Três escalas de relevo e um escorrido vertical, todos medidos no espaço: nada estica nas paredes
  vec4 a = texture(uN3, vWP * 0.043), b = texture(uN3, vWP * 0.163 + 0.37), c = texture(uN3, vWP * 0.61 + 0.2), fl = texture(uN3, vWP * vec3(0.36, 0.034, 0.36) + 0.6);
  vec3 q = vWP + (vec3(b.r, a.g, b.g) - 0.5) * 0.5;
  // Parede: duas escalas da mesma rocha
  vec4 w1 = triA(uTA, q * 0.23, ng, uCw.x); vec2 ra, rb = vec2(0.8, 1.0); vec3 n1 = triN(uTB, q * 0.23, ng, uCw.x, 1.25, ra);
  vec3 col = w1.rgb * w1.rgb; vec3 N = n1; float h = w1.a;
  #if QUALITY >= 1
  vec4 w2 = triA(uTA, q * 0.049 + 0.3, ng, uCw.x); vec3 n2 = triN(uTB, q * 0.049 + 0.3, ng, uCw.x, 1.1, rb);
  col = mix(col, w2.rgb * w2.rgb, 0.45); N = normalize(n1 + (n2 - ng) * 0.9); h = mix(h, w2.a, 0.35); ra = mix(ra, rb, 0.35);
  #endif
  col *= uCt * clamp(0.98 + 1.5 * (a.r - 0.5) + 0.9 * (b.g - 0.5), 0.5, 1.5);
  float rough = ra.x, ao = ra.y;
  // Escorrido de calcário: nas agulhas e em cortinas pelas paredes
  float sp = k.y, cu = smoothstep(0.60, 0.76, fl.r + (h - 0.5) * 0.16) * smoothstep(0.75, 0.2, abs(ng.y)) * step(kind, 1.5) * 0.75;
  float ca = max(sp, cu * (1.0 - sp));
  if (ca > 0.02) { float bn = texture(uN3, vec3(k.z * 7.0, vWP.y * 0.9, k.z)).r; vec3 fc = mix(vec3(0.40, 0.35, 0.28), vec3(0.58, 0.54, 0.46), saturate(bn + (fl.g - 0.5) * 2.0)) * mix(vec3(1.0), uCt, 0.6); if (kind > 2.5) fc = col * 1.15; float an = vWP.y * 26.0 + (c.r - 0.5) * 9.0; fc *= 0.60 + 0.26 * bn + 0.16 * sin(an) * sp; col = mix(col, fc * (0.62 + 0.6 * h), ca * mix(0.62, 0.8, sp)); N = normalize(mix(N, ng, ca * 0.35) + vec3((c.g - 0.5) * 0.5, cos(an) * 0.30, (c.r - 0.5) * 0.5) * sp); rough = mix(rough, 0.38, ca * step(kind, 2.5)); }
  // Piso
  float up = ng.y, fw = smoothstep(0.52, 0.80, up + (b.r - 0.5) * 0.5 + (h - 0.5) * 0.22) * (1.0 - sp * 0.85);
  if (fw > 0.01) {
    vec2 u = vWP.xz * 0.34; vec4 f = texture(uTA, vec3(u, uCw.y)), g = texture(uTB, vec3(u, uCw.y)); float vr = kind > 1.5 && kind < 2.5 ? 0.35 : 1.0; vec3 fc = f.rgb * f.rgb * uCf * clamp(1.0 + vr * (1.3 * (a.g - 0.5) + 0.7 * (b.g - 0.5)), 0.6, 1.4);
    float m = smoothstep(0.25, 0.75, fw + (f.a - h) * 0.5 * (1.0 - abs(fw * 2.0 - 1.0))); col = mix(col, fc, m); N = normalize(mix(N, vec3(ng.x + g.x * 2.0 - 1.0, ng.y, ng.z + g.y * 2.0 - 1.0), m)); rough = mix(rough, g.z, m); ao = mix(ao, g.w, m); fw = m;
  }
  float wet = uCw.z * smoothstep(0.44, 0.66, fl.g * 0.55 + b.b * 0.25 + (1.0 - h) * 0.22 + fw * 0.06 + cu * 0.2);
  vec3 em = vec3(0.0); s.sss = 0.0;
  if (kind < 0.5) {
    // Maré: faixa molhada, algas e cracas até onde a onda alcança; ferrugem e limo escorrendo no alto
    float y = vWP.y + (b.r - 0.5) * 1.0; wet = max(wet * 0.7, smoothstep(0.62, 0.22, y));
    col = mix(col, col * vec3(1.30, 0.86, 0.56), smoothstep(0.52, 0.66, fl.r) * (1.0 - fw) * 0.75); col = mix(col, vec3(0.075, 0.125, 0.040) * (0.7 + h), smoothstep(0.55, 0.70, a.g + (fl.g - 0.5) * 0.7) * (1.0 - fw) * 0.60);
    float al = smoothstep(0.72, 0.30, y) * smoothstep(-2.6, -0.4, y) * (1.0 - fw * 0.75); col = mix(col, mix(vec3(0.045, 0.085, 0.030), vec3(0.110, 0.150, 0.042), b.g) * (0.6 + h), al * 0.72);
    float wl = smoothstep(0.60, 0.20, abs(y - 0.14)) * (1.0 - fw); if (wl > 0.01) { float cr = smoothstep(0.34, 0.16, texture(uN3, vWP * 2.4).a) * smoothstep(0.42, 0.56, c.g + 0.06) * wl; col = mix(col, vec3(0.52, 0.49, 0.43) * (0.7 + 0.5 * h), cr * 0.8); rough = mix(rough, 0.95, cr); }
    float sl = smoothstep(0.07, 0.0, abs(y - 0.92)) * (1.0 - fw); col = mix(col, vec3(0.60, 0.58, 0.53), sl * 0.30);
  } else if (kind < 1.5) {
    // Veios de cristal: rede fina que brilha mais perto das drusas, com lampejos miúdos na pedra
    float zo = smoothstep(0.47, 0.60, a.g + (b.b - 0.35) * 0.12), v = 0.0, hz = 0.0;
    { vec3 i0 = isoLine(b.r + (c.r - 0.5) * 0.12 + (h - 0.5) * 0.05, 0.42); float th = smoothstep(0.30, 0.70, c.b * 1.6 + (a.b - 0.3) * 0.8); v = line(i0, mix(0.008, 0.030, th)) * zo; hz = smoothstep(0.24, 0.0, i0.x) * i0.y * zo; v += 0.55 * vein(c.g + (b.g - 0.5) * 0.30, 0.007, 1.9) * smoothstep(0.50, 0.62, a.r + (b.g - 0.5) * 0.3) * smoothstep(26.0, 8.0, dist); }
     v *= (1.0 - fw * 0.85) * (1.0 - sp);
    vec3 cl = caveL(vWP, ng).rgb; float li = saturate(dot(cl, vec3(0.8))), pu = 0.80 + 0.20 * sin(uTime * 0.7 + vWP.x * 0.3 + vWP.y); vec3 vc = mix(vec3(0.24, 0.26, 1.15), vec3(0.78, 0.18, 0.95), smoothstep(0.35, 0.65, a.r));
    em = vc * (v * (0.10 + 1.25 * li) + hz * (1.0 - fw * 0.85) * (0.012 + 0.10 * li)) * pu; col = mix(col, vec3(0.24, 0.13, 0.40), saturate(v + hz * 0.35) * 0.7); rough = mix(rough, 0.2, v);
    #if QUALITY >= 1
    if (dist < 14.0) { vec4 g = texture(uN3, vWP * 1.9); float gl = smoothstep(0.17, 0.05, g.a) * pow(saturate(0.5 + 0.5 * sin(dot(cameraPosition - vWP, vec3(5.1, 7.3, 6.2)) + g.r * 90.0)), 14.0) * smoothstep(14.0, 6.0, dist); em += vec3(0.75, 0.55, 1.3) * gl * (0.05 + 1.1 * li); }
    #endif
  } else if (kind < 2.5) {
    // Gelo azul: lâminas translúcidas sobre a rocha, mais grossas no alto
    float ic = smoothstep(0.50, 0.55, a.r * 0.6 + b.g * 0.4 + (c.r - 0.5) * 0.10 - (h - 0.5) * 0.12 + sp * 0.8 + smoothstep(1.5, 7.0, vWP.y - uCy) * 0.10) * (1.0 - fw); float ck = vein(b.r + (c.r - 0.5) * 0.16, 0.020, 0.42) + 0.6 * vein(c.g, 0.007, 1.9);
    vec3 ice = mix(vec3(0.16, 0.36, 0.48), vec3(0.42, 0.66, 0.78), saturate(b.g * 0.7 + h * 0.3)); col = mix(col, mix(ice, vec3(0.80, 0.90, 0.95), saturate(ck) * 0.55), ic); N = normalize(mix(N, normalize(ng + (c.rgb - 0.5) * vec3(0.55, 0.55, 0.0)), ic)); rough = mix(rough, 0.10 + 0.25 * ck, ic); s.sss = ic * 0.8; s.sssCol = vec3(0.10, 0.36, 0.50); s.wrap = ic * 0.3; ao = mix(ao, 1.0, ic * 0.6);
    // Geada nas arestas viradas para cima
    float fr = smoothstep(0.35, 0.75, up + (c.g - 0.5) * 1.1) * (1.0 - fw) * (1.0 - ic); col = mix(col, vec3(0.70, 0.78, 0.86), fr * 0.6);
  } else if (kind > 3.5) {
    // Arenito: camadas de duna antiga, levemente inclinadas, da mais clara à ferruginosa
    float st = vWP.y * 1.55 + dot(vWP.xz, vec2(0.06, -0.045)) + (a.r - 0.5) * 1.5 + (b.g - 0.5) * 0.22, wl = 1.0 - fw;
    float t1 = texture(uN3, vec3(0.31, st * 0.115, 0.67)).g, t2 = texture(uN3, vec3(0.77, st * 0.62, 0.13)).r;
    col *= mix(vec3(1.0), mix(vec3(0.70, 0.50, 0.42), vec3(1.34, 1.26, 1.10), smoothstep(0.30, 0.68, t1 + (t2 - 0.5) * 0.35)), wl * 0.85);
    col *= 1.0 - 0.34 * smoothstep(0.60, 0.72, t2) * wl; N = normalize(N + vec3(0.0, (t2 - 0.5) * 0.55, 0.0) * wl);
    // Onde a água já esteve: borda clara de sal, limo fino e pedra escura embaixo
    float hy = vWP.y - uCq.w + (b.r - 0.5) * 0.10, nq = smoothstep(uCq.z + 4.5, uCq.z + 1.0, distance(vWP.xz, uCq.xy));
    wet = max(wet, smoothstep(0.28, 0.02, hy) * nq); float sl = (smoothstep(0.05, 0.0, abs(hy - 0.42)) * 0.8 + smoothstep(0.035, 0.0, abs(hy - 0.74)) * 0.45) * wl * nq * smoothstep(0.25, 0.6, c.r + 0.2);
    col = mix(col, vec3(0.62, 0.56, 0.46), sl * 0.6); col = mix(col, vec3(0.055, 0.105, 0.045) * (0.6 + h), smoothstep(0.20, 0.0, hy) * smoothstep(-1.6, -0.2, hy) * nq * (0.35 + 0.4 * b.g) * mix(1.0, 0.5, fw));
  } else {
    // Basalto rachado: o brilho nas fendas cresce com a luz da lava assada no ponto
    vec3 cl = caveL(vWP, ng).rgb; float heat = saturate(cl.r * 0.95), wd = 0.012 + 0.030 * heat; float cr = vein(b.r + (c.r - 0.5) * 0.14, wd, 0.36) + 0.7 * vein(c.g + (b.g - 0.5) * 0.2, wd * 0.45, 1.7) * smoothstep(0.45, 0.6, a.r);
    cr = saturate(cr) * smoothstep(0.42, 1.0, heat + (a.g - 0.5) * 0.8) * (1.0 - fw * 0.6); em = mix(vec3(0.9, 0.06, 0.004), vec3(1.0, 0.34, 0.04), cr * heat) * cr * heat * (1.5 + 0.5 * sin(uTime * 1.3 + vWP.x + vWP.z)); col *= mix(1.0, 0.55, cr);
    // Enxofre depositado longe do calor
    col = mix(col, vec3(0.44, 0.36, 0.06) * (0.6 + 0.6 * h), smoothstep(0.50, 0.86, b.g + (fl.g - 0.5) * 0.7 + (c.g - 0.5) * 0.6 + (h - 0.5) * 0.4) * smoothstep(0.75, 0.30, heat) * 0.5 * (1.0 - fw));
  }
  // Onde a água escorre a pedra escurece e brilha
  if (wet > 0.01) { col *= mix(1.0, 0.62, wet); rough = mix(rough, 0.20, wet * 0.75); N = normalize(mix(N, normalize(ng + (N - ng) * 0.55), wet * 0.6)); }
  s.alb = col; s.N = N; s.rough = clamp(rough, 0.06, 1.0); s.ao = ao * (0.40 + 0.60 * k.x); s.emis = em; s.rim = 0.10; s.spec = 1.0 + wet * 0.35;
}
`;
const CPOST = /* glsl */ `
  // Rede de luz da água dançando nas paredes da gruta da maré
  if (uCw.w < 0.5 && uUnder.x < 0.5 && vWP.y < 9.0) { vec4 cv = caveL(vWP, ng); if (cv.a < 0.99) { float cs = caustic(vWP.xz * 1.1 + vWP.yy * vec2(0.55, -0.4)) * smoothstep(9.0, 0.5, vWP.y) * saturate(0.55 - ng.y * 0.5); col += s.alb * cs * (cv.rgb * 1.5 + (uAmb[2] * uAmbK + uSunCol * 0.10) * 0.5 * smoothstep(0.004, 0.10, cv.a) * (1.0 - cv.a * 0.7)); } }
  // Na cisterna a mesma rede vem do poço: no fundo, direto do sol; nas paredes, devolvida pela superfície
  if (uCw.w > 3.5 && uUnder.x < 0.5) {
    float hy = vWP.y - uCq.w, dq = distance(vWP.xz, uCq.xy) - uCq.z;
    if (hy < 7.0 && dq < 6.0) {
      vec4 cv = caveL(vWP, ng); float cs = net(vWP.xz * 1.15 + vWP.yy * vec2(0.6, -0.42));
      float up = hy > 0.0 ? smoothstep(7.0, 0.2, hy) * smoothstep(6.0, 0.0, dq) * saturate(0.62 - ng.y * 0.5) : 0.8 * saturate(ng.y + 0.3) * exp(hy * 0.25);
      col += s.alb * cs * up * (cv.rgb * 1.2 + (uAmb[2] * uAmbK * 0.7 + uSunCol * 0.16 * smoothstep(0.25, 0.7, uSunDir.y)) * smoothstep(0.004, 0.10, cv.a));
    }
  }
`;

const base = { vpars: 'attribute vec4 aK;\n', varyings: 'varying vec3 vK;\n', vert: 'wp = position; wn = normal; vK = aK.xyz;', shadow: false };

export function shellMat(terrain) {
  const { uTA, uTB } = terrain.uniforms;
  return makeMat({
    ...base, name: 'caverna',
    uniforms: { uTA, uTB, ...shellU },
    fpars: 'uniform highp sampler2DArray uTA;\nuniform highp sampler2DArray uTB;\n' + CAVE_FN,
    frag: 'caveSurf(s, ng, vK);',
    post: CPOST,
  });
}
// Faixa da boca: parte do terreno que mergulha para dentro do morro
export function mouthMat(terrain) {
  return makeMat({
    ...base, name: 'boca',
    uniforms: { ...terrain.uniforms, ...shellU },
    defines: { CANOPY_A: '300.0', CANOPY_B: '520.0' },
    fpars: GROUND + CAVE_FN,
    frag: /* glsl */ `
      vec3 g0 = ng; float dep = terrainH(vWP.xz) - vWP.y;
      vec4 tn0 = texture(uNormTex, vWP.xz / 2048.0 + 0.5); vec2 nq = tn0.xy * 2.0 - 1.0; vec3 nt = normalize(vec3(nq.x, sqrt(max(1.0 - dot(nq, nq), 0.02)), nq.y));
      ng = normalize(mix(nt, g0, smoothstep(0.10, 0.60, dep)));
    ` + GROUND_FRAG + /* glsl */ `
      // Rocha viva assume cedo nas faces a pique, onde o solo de cima só escorreria
      float cw = max(smoothstep(0.30, 1.35, dep + (texture(uN3, vWP * 0.21).r - 0.5) * 1.6), smoothstep(0.62, 0.36, g0.y) * smoothstep(0.02, 0.35, dep));
      if (cw > 0.005) { Surf c = newSurf(); caveSurf(c, g0, vK); s.alb = mix(s.alb, c.alb, cw); s.N = normalize(mix(s.N, c.N, cw)); s.rough = mix(s.rough, c.rough, cw); s.ao = mix(s.ao, c.ao, cw); s.emis = mix(s.emis, c.emis, cw); s.sss = mix(s.sss, c.sss, cw); s.sssCol = mix(s.sssCol, c.sssCol, cw); s.wrap = mix(s.wrap, c.wrap, cw); s.spec = mix(s.spec, c.spec, cw); s.rim = c.rim * cw; }
      s.ao *= mix(1.0, 0.60 + 0.40 * vK.x, smoothstep(0.0, 0.8, dep) * (1.0 - cw));`,
    post: GROUND_POST + CPOST,
  });
}
