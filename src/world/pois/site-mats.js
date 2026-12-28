// Materiais dos lugares: cobertura natural por bioma, escorridos de chuva, vidro sujo e peças que acendem.
import { DoubleSide, Vector4, Vector3 } from 'three';
import { makeMat, propMat, propTex, U } from '../../render/materials.js';

// cor da cobertura (linear) + quantidade 0..1
export const COVER = {
  limpo: [0, 0, 0, 0], sal: [0.55, 0.47, 0.34, 0.30], musgo: [0.060, 0.092, 0.022, 0.55], mata: [0.072, 0.080, 0.026, 0.72], neve: [0.80, 0.86, 0.95, 0.90],
  areia: [0.62, 0.40, 0.22, 0.62], violeta: [0.16, 0.085, 0.24, 0.50], cinza: [0.055, 0.050, 0.050, 0.72], praia: [0.60, 0.50, 0.36, 0.42],
};
export function siteMat(cover = 'limpo', o = {}) {
  const c = COVER[cover] || COVER.limpo;
  return propMat({
    fpars: 'uniform vec4 uTop; uniform vec4 uAge;',
    frag: /* glsl */ `
      float n1 = texture2D(uNoise, vWP.xz * 0.043 + vWP.y * 0.031).r, n2 = texture2D(uNoise, vWP.zx * 0.31 + vWP.y * 0.23).g;
      // Manchas largas e escorridos verticais de chuva
      s.alb *= mix(1.0, 0.72 + 0.56 * n1, uAge.w);
      float run = texture2D(uNoise, vec2((vWP.x * ng.z - vWP.z * ng.x) * 0.42, vWP.y * 0.035)).g;
      float st = smoothstep(0.50, 0.78, run) * (1.0 - smoothstep(0.35, 0.8, abs(ng.y))) * uAge.w;
      s.alb = mix(s.alb, s.alb * uAge.rgb, st);
      s.rough = mix(s.rough, 0.92, st * 0.6);
      // O que cai do céu fica nas faces viradas para cima
      float up = smoothstep(0.42, 0.86, ng.y + (n2 - 0.5) * 0.55) * smoothstep(0.55, 0.92, vCol.a);
      float cv = up * smoothstep(1.02 - uTop.w, 1.22 - uTop.w, n1 * 0.55 + n2 * 0.45 + 0.12);
      s.alb = mix(s.alb, uTop.rgb * (0.62 + 0.76 * n2), cv);
      s.rough = mix(s.rough, 0.95, cv); s.metal *= 1.0 - cv; s.N = normalize(mix(s.N, ng, cv * 0.7));
      s.emis *= 1.0 - cv;`,
    uniforms: { uTop: { value: new Vector4(...c) }, uAge: { value: new Vector4(...(o.stain || [0.42, 0.38, 0.33]), o.age ?? 0.8) } },
  });
}
// Vidro com poeira, reflexo do céu e transparência por vértice (brilho = opacidade)
export function glassMat() {
  return makeMat({
    name: 'vidro', transparent: true, side: DoubleSide, shadow: false,
    varyings: 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\n', vpars: 'attribute vec4 color; attribute vec4 aMat;',
    vert: 'vUv = uv; vCol = color; vMat = aMat; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    frag: /* glsl */ `
      float n = texture2D(uNoise, vWP.zy * 0.9 + vWP.x * 0.6).g, fr = pow(1.0 - abs(dot(ng, V)), 4.0);
      s.alb = mix(vCol.rgb * 0.35, vec3(0.55, 0.50, 0.42), smoothstep(0.35, 0.9, n) * 0.7); s.rough = mix(0.08, 0.6, smoothstep(0.4, 0.9, n)); s.spec = 1.0;
      s.alpha = clamp(vMat.w * (0.45 + 0.9 * n) + fr * 0.55, 0.0, 0.95);`,
  });
}
// Manchas no chão: acompanham o relevo e somem nas bordas com ruído
export function stainMat() {
  return makeMat({
    name: 'mancha', transparent: true, shadow: false, polygonOffset: -4,
    varyings: 'varying vec2 vUv;\nvarying vec4 vCol;\nvarying vec4 vMat;\n', vpars: 'attribute vec4 color; attribute vec4 aMat;', fpars: 'uniform highp sampler2DArray uPA;\nuniform highp sampler2DArray uPB;',
    vert: 'vUv = uv; vCol = color; vMat = aMat; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    frag: /* glsl */ `
      float a = texture2D(uNoise, vWP.xz * 0.13).r, b = texture2D(uNoise, vWP.zx * 0.47).g, c = texture2D(uNoise, vWP.xz * 1.9).b;
      s.alb = vCol.rgb * (0.55 + 0.9 * b);
      if (vMat.x > 0.5) { vec3 q = vec3(vWP.xz * 0.5, vMat.x); vec4 t = texture(uPA, q), n = texture(uPB, q); s.alb = t.rgb * t.rgb * 2.0 * vCol.rgb * (0.8 + 0.4 * b); s.N = bumpN(ng, vWP, vWP.xz, n.xy * 2.0 - 1.0, 1.0); }
      s.rough = mix(vMat.y, 1.0, c * 0.4);
      float e = clamp(vCol.a, 0.0, 1.0);
      s.alpha = vMat.w * smoothstep(0.0, 0.55, e * 1.25 + (a * 0.6 + b * 0.5 - 0.62) * 1.1 * (1.0 - e * 0.55)) * smoothstep(120.0, 70.0, distance(vWP, cameraPosition));`,
    uniforms: propTex,
  });
}
// Peças acesas: o brilho segue uPow (lâmpadas, cristais do altar, faixas do piso)
export function glowMat() {
  const u = { uPow: { value: 1 }, uHue: { value: new Vector3(1, 1, 1) } };
  const m = makeMat({
    name: 'aceso', uniforms: u, varyings: 'varying vec4 vCol;\nvarying vec4 vMat;\nvarying vec3 vLP;\n', vpars: 'attribute vec4 color; attribute vec4 aMat;', fpars: 'uniform float uPow; uniform vec3 uHue;',
    vert: 'vCol = color; vMat = aMat; vLP = pos; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    frag: 's.alb = vCol.rgb * 0.5; s.rough = 0.35; s.emis = vCol.rgb * uHue * vMat.w * uPow;',
  });
  m.userData.u = u;
  return m;
}
export { U };
