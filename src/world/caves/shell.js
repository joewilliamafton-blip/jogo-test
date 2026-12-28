// Rocha das cavernas: paredes triplanares, piso, escorridos de calcário, algas, veios, gelo e brasas; na boca, o mesmo solo do terreno.
import { Vector4, Vector3 } from 'three';
import { makeMat } from '../../render/materials.js';
import { GROUND, GROUND_FRAG, GROUND_POST } from '../terrain.js';

export const shellU = { uCw: { value: new Vector4(12, 0, 0, 0) }, uCt: { value: new Vector3(1, 1, 1) }, uCf: { value: new Vector3(1, 1, 1) }, uCy: { value: 0 } };

// uCw: camada da parede, camada do piso, umidade, tipo (0 maré, 1 violeta, 2 gelo, 3 fogo); uCt/uCf: tons; uCy: nível do chão da entrada
const CAVE_FN = /* glsl */ `
uniform vec4 uCw; uniform vec3 uCt; uniform vec3 uCf; uniform float uCy;
void caveSurf(inout Surf s, vec3 ng, vec3 k) {
  float dist = distance(cameraPosition, vWP), kind = uCw.w;
  vec4 a = texture(uNoise, vWP.xz * 0.037 + vWP.y * 0.029), b = texture(uNoise, vWP.zx * 0.13 + vWP.y * 0.11 + 0.37), c = texture(uNoise, (abs(ng.x) > abs(ng.z) ? vWP.zy : vWP.xy) * 0.21 + 0.2);
  vec3 q = vWP + (vec3(b.r, a.g, b.g) - 0.5) * 1.1;
  // Parede: duas escalas da mesma rocha
  vec4 w1 = triA(uTA, q * 0.23, ng, uCw.x); vec2 ra, rb = vec2(0.8, 1.0); vec3 n1 = triN(uTB, q * 0.23, ng, uCw.x, 1.25, ra);
  vec3 col = w1.rgb * w1.rgb; vec3 N = n1; float h = w1.a;
  #if QUALITY >= 1
  vec4 w2 = triA(uTA, q * 0.049 + 0.3, ng, uCw.x); vec3 n2 = triN(uTB, q * 0.049 + 0.3, ng, uCw.x, 1.1, rb);
  col = mix(col, w2.rgb * w2.rgb, 0.45); N = normalize(n1 + (n2 - ng) * 0.9); h = mix(h, w2.a, 0.35); ra = mix(ra, rb, 0.35);
  #endif
  col *= uCt * (0.66 + 0.62 * a.r) * (0.80 + 0.42 * b.g);
  float rough = ra.x, ao = ra.y;
  // Escorrido de calcário nas agulhas: liso, claro e molhado
  float sp = k.y; if (sp > 0.02) { float bn = texture(uNoise, vec2(vWP.y * 0.9, k.z * 7.0)).r; vec3 fl = mix(vec3(0.42, 0.37, 0.30), vec3(0.56, 0.52, 0.45), bn) * mix(vec3(1.0), uCt, 0.6); if (kind > 2.5) fl = col * 1.15; col = mix(col, fl * (0.75 + 0.5 * h), sp * 0.8); N = normalize(mix(N, ng, sp * 0.55)); rough = mix(rough, 0.34, sp * step(kind, 2.5)); }
  // Piso
  float up = ng.y, fw = smoothstep(0.52, 0.80, up + (b.r - 0.5) * 0.34 + (h - 0.5) * 0.22) * (1.0 - sp * 0.85);
  if (fw > 0.01) {
    vec2 u = vWP.xz * 0.34; vec4 f = texture(uTA, vec3(u, uCw.y)), g = texture(uTB, vec3(u, uCw.y)); vec3 fc = f.rgb * f.rgb * uCf * (0.70 + 0.55 * a.g);
    float m = smoothstep(0.25, 0.75, fw + (f.a - h) * 0.5 * (1.0 - abs(fw * 2.0 - 1.0))); col = mix(col, fc, m); N = normalize(mix(N, vec3(ng.x + g.x * 2.0 - 1.0, ng.y, ng.z + g.y * 2.0 - 1.0), m)); rough = mix(rough, g.z, m); ao = mix(ao, g.w, m); fw = m;
  }
  float wet = uCw.z * smoothstep(0.32, 0.66, a.b * 0.55 + b.b * 0.35 + (1.0 - h) * 0.25 + (1.0 - fw) * 0.1);
  vec3 em = vec3(0.0); s.sss = 0.0;
  if (kind < 0.5) {
    // Maré: faixa molhada, algas e cracas até onde a onda alcança
    float y = vWP.y + (b.r - 0.5) * 0.5; wet = max(wet * 0.75, smoothstep(0.62, 0.22, y)); float al = smoothstep(0.72, 0.30, y) * smoothstep(-2.6, -0.4, y) * (1.0 - fw * 0.75);
    col = mix(col, mix(vec3(0.030, 0.062, 0.022), vec3(0.075, 0.105, 0.030), b.g) * (0.6 + h), al * 0.72); float cr = smoothstep(0.60, 0.72, c.g + h * 0.18) * smoothstep(0.55, 0.15, abs(y - 0.12)) * (1.0 - fw); col = mix(col, vec3(0.50, 0.48, 0.42), cr * 0.6); rough = mix(rough, 0.95, cr);
    float sl = smoothstep(0.06, 0.0, abs(y - 0.86 - a.r * 0.2)) * (1.0 - fw); col = mix(col, vec3(0.62, 0.60, 0.55), sl * 0.35);
  } else if (kind < 1.5) {
    // Veios violeta correndo pela pedra
    float v = smoothstep(0.022, 0.0, abs(a.g - 0.5 + (b.r - 0.5) * 0.14)) * smoothstep(0.40, 0.62, b.b + 0.12) + 0.55 * smoothstep(0.016, 0.0, abs(c.r - 0.52)) * smoothstep(0.52, 0.72, a.b); v *= (1.0 - fw * 0.9) * (1.0 - sp);
    em = vec3(0.50, 0.20, 1.10) * v * (0.34 + 0.12 * sin(uTime * 0.7 + vWP.x * 0.3 + vWP.y)) * smoothstep(60.0, 20.0, dist); col = mix(col, vec3(0.20, 0.10, 0.34), v * 0.7); rough = mix(rough, 0.2, v);
  } else if (kind < 2.5) {
    // Gelo azul: lâminas translúcidas sobre a rocha, mais grossas no alto
    float ic = smoothstep(0.42, 0.60, a.r * 0.55 + b.g * 0.35 + sp * 0.8 + smoothstep(1.5, 7.0, vWP.y - uCy) * 0.16) * (1.0 - fw); float ck = smoothstep(0.030, 0.0, abs(c.r - 0.5)) + 0.6 * smoothstep(0.022, 0.0, abs(b.r - 0.47));
    vec3 ice = mix(vec3(0.16, 0.36, 0.48), vec3(0.42, 0.66, 0.78), b.g * 0.7 + h * 0.3); col = mix(col, mix(ice, vec3(0.80, 0.90, 0.95), saturate(ck) * 0.55), ic); N = normalize(mix(N, normalize(ng + (c.rgb - 0.5) * 0.30), ic)); rough = mix(rough, 0.10 + 0.25 * ck, ic); s.sss = ic * 0.8; s.sssCol = vec3(0.10, 0.36, 0.50); s.wrap = ic * 0.3; ao = mix(ao, 1.0, ic * 0.6);
    // Geada nas arestas viradas para cima
    float fr = smoothstep(0.35, 0.75, up + (c.g - 0.5) * 0.8) * (1.0 - fw) * (1.0 - ic); col = mix(col, vec3(0.70, 0.78, 0.86), fr * 0.6);
  } else {
    // Basalto rachado: o brilho nas fendas cresce com a luz da lava assada no ponto
    vec3 cl = caveL(vWP, ng).rgb; float heat = saturate(cl.r * 0.95); float cr = smoothstep(0.030, 0.0, abs(a.g - 0.5 + (c.r - 0.5) * 0.20)) + 0.7 * smoothstep(0.020, 0.0, abs(b.g - 0.5));
    cr = saturate(cr) * smoothstep(0.45, 1.0, heat) * (1.0 - fw * 0.5); em = mix(vec3(0.9, 0.06, 0.004), vec3(1.0, 0.34, 0.04), cr * heat) * cr * heat * (1.5 + 0.5 * sin(uTime * 1.3 + vWP.x + vWP.z)); col *= mix(1.0, 0.55, cr); col = mix(col, vec3(0.42, 0.34, 0.06), smoothstep(0.62, 0.80, b.b + (h - 0.5) * 0.3) * smoothstep(0.75, 0.35, heat) * 0.35 * (1.0 - fw));
  }
  // Gotas: brilho miúdo onde a água escorre
  if (wet > 0.01) { col *= mix(1.0, 0.58, wet); rough = mix(rough, 0.16, wet * 0.8); N = normalize(mix(N, normalize(ng + (N - ng) * 0.5 + (c.rgb - 0.5) * 0.10), wet * 0.6)); }
  s.alb = col; s.N = N; s.rough = clamp(rough, 0.06, 1.0); s.ao = ao * (0.30 + 0.70 * k.x); s.emis = em; s.rim = 0.10; s.spec = 1.0 + wet * 0.35;
}
`;
const CPOST = /* glsl */ `
  // Rede de luz da água dançando nas paredes da gruta da maré
  if (uCw.w < 0.5 && uUnder.x < 0.5 && vWP.y < 9.0) { vec4 cv = caveL(vWP, ng); float cs = caustic(vWP.xz * 1.25 + vWP.yy * vec2(0.55, -0.4)) * smoothstep(9.0, 0.5, vWP.y) * saturate(0.55 - ng.y * 0.5) * smoothstep(0.004, 0.10, cv.a) * (1.0 - cv.a * 0.7); col += s.alb * (uAmb[2] * uAmbK + uSunCol * 0.10) * cs * 0.55; }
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
      float cw = smoothstep(0.30, 1.35, dep + (nB.r - 0.5) * 0.9);
      if (cw > 0.005) { Surf c = newSurf(); caveSurf(c, g0, vK); s.alb = mix(s.alb, c.alb, cw); s.N = normalize(mix(s.N, c.N, cw)); s.rough = mix(s.rough, c.rough, cw); s.ao = mix(s.ao, c.ao, cw); s.emis = mix(s.emis, c.emis, cw); s.sss = mix(s.sss, c.sss, cw); s.sssCol = mix(s.sssCol, c.sssCol, cw); s.wrap = mix(s.wrap, c.wrap, cw); s.spec = mix(s.spec, c.spec, cw); s.rim = c.rim * cw; }
      s.ao *= mix(1.0, 0.45 + 0.55 * vK.x, smoothstep(0.0, 0.8, dep));`,
    post: GROUND_POST + CPOST,
  });
}
