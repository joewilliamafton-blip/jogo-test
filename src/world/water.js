// Água: oceano com ondas de Gerstner, rios e lagos com correnteza, cachoeiras e lava. A mesma função de onda roda na CPU para flutuação.
import { ORDER } from '../render/order.js';
import { BufferGeometry, BufferAttribute, Mesh, DoubleSide, FrontSide, Group, Vector3 } from 'three';
import { NC, HALF } from './world-data.js';
import { makeMat, U } from '../render/materials.js';
import { clamp, smoothstep } from '../utils/noise.js';

// [direção x, z, comprimento, amplitude relativa, inclinação]
const WAVES = [[0.92, 0.39, 41, 0.42, 0.6], [0.55, 0.83, 27, 0.27, 0.62], [0.98, -0.18, 17, 0.15, 0.7], [0.21, 0.97, 10.5, 0.08, 0.7], [-0.4, 0.91, 6.3, 0.042, 0.75]];
const G = 9.81;
const W = WAVES.map(([x, z, L, a, s]) => {
  const l = Math.hypot(x, z), k = (Math.PI * 2) / L;
  return { x: x / l, z: z / l, k, w: Math.sqrt(G * k), a, s };
});
const f = (v) => v.toFixed(5);
const WAVE_GLSL = /* glsl */ `
uniform float uSea;
vec3 gerst(vec2 p, float att, out vec3 nr) {
  vec3 o = vec3(0.0); vec2 sl = vec2(0.0); float jac = 0.0;
  ${W.map((w) => `{ float ph = dot(vec2(${f(w.x)}, ${f(w.z)}), p) * ${f(w.k)} - uTime * ${f(w.w)}; float a = ${f(w.a)} * uSea * att, s = sin(ph), c = cos(ph); o += vec3(${f(-w.x * w.s)} * a * s, a * c, ${f(-w.z * w.s)} * a * s); sl += vec2(${f(w.x)}, ${f(w.z)}) * ${f(w.k)} * a * s; jac += ${f(w.k * w.s)} * a * c; }`).join('\n')}
  nr = vec3(sl, jac); return o;
}
`;

// Ondulação, anéis de chuva, reflexo (céu, caverna e espelho planar) e espuma: comum a mar, rios e poços
export const LOOK = /* glsl */ `
  uniform float uSea; uniform sampler2D uWaterTex; uniform sampler2D uRefl; uniform vec4 uReflP; uniform mat4 uReflM; uniform sampler2D uCvF; uniform vec4 uCvG;
  vec2 rip(vec2 p, float t) { vec4 a = texture(uNoise, p * 0.043 + vec2(t * 0.0060, t * 0.0043)), b = texture(uNoise, p * 0.117 - vec2(t * 0.0101, -t * 0.0067)), c = texture(uNoise, p * 0.31 + vec2(-t * 0.021, t * 0.017)); return (a.rg - 0.5) * 0.85 + (b.gr - 0.5) * 0.62 + (c.rg - 0.5) * 0.34; }
  float rings(vec2 p, float t) { float r = 0.0; for (int k = 0; k < 2; k++) { vec2 q = p * (1.4 + float(k) * 0.9) + float(k) * 5.1, c = floor(q), f = fract(q) - 0.5; float h = h12(c + float(k) * 31.0), a = fract(t * 1.1 + h), d = length(f - (h22(c) - 0.5) * 0.5); r += sin((d - a * 0.46) * 40.0) * smoothstep(0.11, 0.0, abs(d - a * 0.46)) * (1.0 - a); } return r; }
  #if QUALITY < 1
  // Sem reflexo planar, a margem aparece na água por uma busca curta no relevo, somando a altura da mata
  vec3 shoreW(vec3 c, vec3 R) {
    float hz = max(length(R.xz), 1e-3), sl = R.y / hz, a = 0.0, t = 7.0;
    vec2 d = R.xz / hz;
    vec3 L = ambient(vec3(0.0, 1.0, 0.0)) * 0.55 + uSunCol * max(uSunDir.y, 0.0) * 0.10, q = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 p = vWP.xz + d * t;
      float w = terrainN(p).w, n = textureLod(uNoise, p * 0.047, 0.0).r;
      float h = terrainH(p) - vWP.y, k = (1.0 - a) * smoothstep(-0.10, 0.10, (h + w * (3.0 + 21.0 * n) * smoothstep(-0.3, 0.6, h)) / t - sl) * smoothstep(-0.2, 0.5, h);
      q += k * mix(c, L * mix(vec3(0.24, 0.20, 0.14), vec3(0.040, 0.075, 0.020) * (0.6 + n), min(w * 1.6, 1.0)), exp(-t * uFog.x * 0.7));
      a += k;
      t *= 2.15;
    }
    return c * (1.0 - a) + q;
  }
  #endif
  vec3 reflectW(vec3 V, vec3 N, float y, float rough) { vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.004; R = normalize(R); vec3 c = rough > 0.06 ? skyL(R, rough * 5.0 + 0.4) : skyS(R);
  #if QUALITY < 1
  c = shoreW(c, R);
  #endif
  if (uCvO.w > 0.5) { vec4 e = caveL(vWP, R * 2.2); c = c * e.a + e.rgb * 0.55; }
  #if QUALITY >= 1
  if (uReflP.y > 0.0) { vec4 rc = uReflM * vec4(vWP.x, uReflP.x, vWP.z, 1.0); vec2 ru = rc.xy / max(rc.w, 1e-3) * 0.5 + 0.5; ru += vec2(N.x, -N.z * 0.55 - abs(N.x) * 0.2) * 0.16; vec3 q = textureLod(uRefl, clamp(ru, vec2(0.002), vec2(0.998)), 0.0).rgb; c = mix(c, q, uReflP.y * smoothstep(1.4, 0.25, abs(y - uReflP.x))); }
  #endif
  return c; }
  float foamTex(vec2 p, float t) { float a = texture(uNoise, p * 0.19 + vec2(t * 0.006, 0.0)).b, b = texture(uNoise, p * 0.47 - vec2(0.0, t * 0.009)).b, c = texture(uNoise, p * 1.1).r; return smoothstep(0.24, 0.62, 1.0 - a * 0.95 + (c - 0.5) * 0.35) * 0.7 + smoothstep(0.4, 0.75, 1.0 - b) * 0.5; }
  // Renda de espuma: fios brancos em volta de bolhas; k de 0 (rala) a 1 (cheia)
  float lace(vec2 p, float t, float k) { vec2 q = p + (texture(uNoise, p * 0.09 + vec2(t * 0.004, 0.0)).rg - 0.5) * 2.2; float a = texture(uNoise, q * 0.23).b, b = texture(uNoise, q * 0.61 + vec2(0.31, t * 0.006)).b; float e = mix(0.60, 0.20, k); return saturate(smoothstep(e, e + 0.16, a) + smoothstep(e + 0.14, e + 0.30, b) * 0.75); }
`;

export class Water {
  constructor(world, scene, q) {
    this.world = world;
    this.sea = { value: 1 };
    this.map = { value: 1 }; // 0: mar aberto por toda parte, como se a ilha não existisse (cena do voo)
    this.group = new Group();
    scene.add(this.group);
    const shared = { uSea: this.sea, uMapa: this.map, uWaterTex: U.uWaterTex, uRefl: U.uRefl, uReflP: U.uReflP, uReflM: U.uReflM, uCvF: U.uCvF, uCvG: U.uCvG };
    this.uni = shared;

    // ---- oceano: grade radial que acompanha a câmera
    const rings = [90, 130, 170][q], seg = [72, 104, 144][q];
    const pos = new Float32Array((rings + 1) * seg * 3), idx = [];
    for (let i = 0; i <= rings; i++) {
      // Os últimos anéis vão até 48 km: visto de cima de um morro ou do avião, o mar chega no horizonte
      const t = i / rings, r = 0.4 + 60 * t * 0.9 + 2600 * Math.pow(t, 6) + 45400 * Math.pow(t, 46);
      for (let j = 0; j < seg; j++) {
        const a = ((j + (i & 1) * 0.5) / seg) * Math.PI * 2, o = (i * seg + j) * 3;
        pos[o] = Math.cos(a) * r;
        pos[o + 1] = r;
        pos[o + 2] = Math.sin(a) * r;
        if (i < rings) {
          const b = i * seg + j, c = i * seg + ((j + 1) % seg), d = b + seg, e = c + seg;
          if (i & 1) idx.push(b, e, d, b, c, e);
          else idx.push(b, c, d, c, e, d);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.ocean = new Mesh(g, makeMat({
      name: 'oceano', noNormal: true, transparent: true, premultiplied: true, depthWrite: true, side: DoubleSide, noSea: true, shadow: false,
      uniforms: shared,
      varyings: 'varying vec4 vW;\nvarying vec2 vBase;\n',
      vpars: WAVE_GLSL + 'uniform vec4 uCvG; uniform float uMapa;\n',
      vert: `vec2 xz = uCam.xz + position.xz; float r = position.y; float th = terrainH(clamp(xz, vec2(-1022.0), vec2(1022.0))); float dep = max(-th, 0.0); if (max(abs(xz.x), abs(xz.y)) > 1020.0) dep = 45.0; if (uMapa < 0.5) { th = -45.0; dep = 45.0; }
        float att = smoothstep(0.1, 9.0, dep) * smoothstep(1500.0, 500.0, r); vec3 nr; vec3 o = gerst(xz, att, nr);
        // Vaivém da maré na praia
        float sw = sin(uTime * 0.62 + (texture(uNoise, xz * 0.0021).r) * 14.0); o.y += (sw * 0.5 + 0.35) * 0.22 * uSea * smoothstep(5.0, 0.3, dep) * step(-0.9, th);
        if (uCvG.w > 0.0) { vec2 cq = (xz - uCvG.xy) * uCvG.zw; if (all(greaterThan(cq, vec2(0.0))) && all(lessThan(cq, vec2(1.0)))) o.y = mix(o.y, 0.05 + 0.05 * sin(uTime * 0.62 + xz.x * 0.05), smoothstep(-0.3, 0.8, th)); }
        vBase = xz; vW = vec4(nr.xy, nr.z, dep); wp = vec3(xz.x + o.x, o.y, xz.y + o.z); wn = vec3(0.0, 1.0, 0.0);`,
      fpars: LOOK + 'uniform float uMapa;\n',
      frag: `
        vec2 muv = vBase / 2048.0 + 0.5; bool inMap = uMapa > 0.5 && all(greaterThan(muv, vec2(0.001))) && all(lessThan(muv, vec2(0.999)));
        if (inMap) { vec2 wl = texture(uWaterTex, muv).rg; if (wl.y > 0.5 && wl.x > 0.12) discard; }
        float th = inMap ? terrainH(vWP.xz) : -45.0, d0 = vWP.y - th;
        // Mar que entra pela gruta: o fundo passa a ser o piso da caverna
        vec4 cl = vec4(0.0, 0.0, 0.0, 1.0); if (uCvG.w > 0.0) { vec2 cq = (vWP.xz - uCvG.xy) * uCvG.zw; if (all(greaterThan(cq, vec2(0.0))) && all(lessThan(cq, vec2(1.0)))) { vec2 cf = texture(uCvF, cq).rg; th = mix(th, min(th, cf.x), smoothstep(0.02, 0.4, cf.y)); cl = caveL(vWP + vec3(0.0, 0.5, 0.0), vec3(0.0, 1.0, 0.0)); } }
        float dep = vWP.y - th; if (dep < -0.6) discard; float dist = distance(cameraPosition, vWP);
        vec2 rp = rip(vWP.xz, uTime) * (0.24 + 0.20 * uSea) * smoothstep(900.0, 60.0, dist) + rip(vWP.xz * 0.13, uTime * 0.6) * 0.10; if (uWeather.y > 0.02 && dist < 40.0) rp += rings(vWP.xz, uTime) * uWeather.y * 0.22;
        vec3 N = normalize(vec3(vW.x * 0.9 + rp.x, 1.0, vW.y * 0.9 + rp.y)); bool under = !gl_FrontFacing;
        // Longe, cada ponto da tela junta centenas de ondas: o mar deixa de ser espelho, escurece contra o céu e o brilho do sol se espalha
        float lj = smoothstep(350.0, 5000.0, dist), nv = saturate(abs(dot(N, V))); nv = mix(nv, sqrt(nv * nv + 0.045), lj); float shal = saturate(dep / 9.0);
        // Cor do volume: turquesa no raso, azul profundo no fundo
        float path = max(dep, 0.0) * (1.0 + 0.9 / max(V.y, 0.2)); vec3 T = exp(-vec3(0.42, 0.088, 0.07) * path); float trn = dot(T, vec3(0.2, 0.45, 0.35));
        float sv = sunVis(vWP, vec3(0.0, 1.0, 0.0)); vec3 light = uSunCol * saturate(uSunDir.y * 1.1 + 0.05) * sv / PI + uAmb[2] * uAmbK * cl.a + cl.rgb; vec3 body = mix(vec3(0.018, 0.215, 0.215), vec3(0.004, 0.052, 0.098), smoothstep(0.0, 22.0, dep)) * light * (1.0 - T * 0.9);
        // Luz atravessando a crista das ondas
        float cr = saturate(vWP.y * 0.9 / max(uSea, 0.3)) * saturate(dep * 0.25); body += vec3(0.02, 0.20, 0.17) * uSunCol * sv * cr * pow(saturate(dot(-V, uSunDir) * 0.5 + 0.55), 4.0) * 0.36;
        float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 wc; float al;
        if (under) { vec3 R = refract(-V, -N, 1.33); vec3 ab = dot(R, R) < 0.01 ? uUnderCol * 0.8 : skyL(normalize(vec3(R.x, abs(R.y), R.z)), 1.0) * 0.85 * cl.a + cl.rgb + uSunCol * sv * pow(saturate(dot(R, uSunDir)), 220.0) * 6.0; s.emis = ab; s.alpha = 1.0; }
        else {
          // Cintilação: faíscas de sol ou de lua que acendem e apagam na esteira de luz. O desenho cresce com a distância, em oitavas que se fundem
          float ce = log2(max(dist, 300.0) / 300.0), ci = floor(ce); vec2 cp = vWP.xz * 0.012 * exp2(-ci), cv = uTime * vec2(0.011, -0.008);
          float cint = mix(textureLod(uNoise, cp + cv, 1.0).r, textureLod(uNoise, cp * 0.5 + cv, 1.0).r, ce - ci) * 0.5 + mix(textureLod(uNoise, cp.yx * 2.3 - cv, 1.0).g, textureLod(uNoise, cp.yx * 1.15 - cv, 1.0).g, ce - ci) * 0.5; cint = 0.25 + 3.4 * smoothstep(0.46, 0.70, cint);
          vec3 rf = reflectW(V, N, vWP.y, 0.05); vec3 H = normalize(uSunDir + V); float sp = min(ggx(saturate(dot(N, H)), saturate(dot(N, uSunDir)), max(nv, 0.05), 0.085 + 0.05 * smoothstep(50.0, 500.0, dist) + 0.13 * lj), 90.0); sp *= mix(1.0, cint, smoothstep(250.0, 900.0, dist)); vec3 spec = uSunCol * sv * sp * saturate(dot(N, uSunDir)) * (0.02 + 0.98 * pow(1.0 - saturate(dot(V, H)), 5.0));
          for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 pd; vec3 pl = pointLight(i, vWP, N, 0.2, pd); vec3 ph = normalize(pd + V); spec += pl * min(ggx(saturate(dot(N, ph)), saturate(dot(N, pd)), nv, 0.12), 30.0) * 0.06; }
          // Espuma: beira, arrebentação e cristas
          float ft = foamTex(vWP.xz + vW.xy * 1.5, uTime), edge = 0.0, band = 0.0;
          // No canal que entra na gruta a onda segue o fundo da praia e não quebra na parte escavada
          float fora = smoothstep(-0.05, 0.25, d0), fd = mix(dep, d0, fora), cava = 1.0 - fora * smoothstep(0.15, 0.7, dep - d0);
          if (fd < 3.2) {
            // Distância horizontal até a beira: em praia quase plana a espuma continua sendo uma faixa, não um lençol
            vec2 gr = vec2(terrainH(vWP.xz + vec2(3.0, 0.0)) - terrainH(vWP.xz - vec2(3.0, 0.0)), terrainH(vWP.xz + vec2(0.0, 3.0)) - terrainH(vWP.xz - vec2(0.0, 3.0))) / 6.0; float hd = max(fd, 0.0) / max(length(gr), 0.012);
            float ph = uTime * 0.62 + texture(uNoise, vBase * 0.0021).r * 14.0, sw = sin(ph), run = 3.0 + 1.5 * sw, ed = saturate(1.0 - hd / run) * step(-0.6, fd) * smoothstep(1.5, 0.6, fd) * cava;
            // A onda sobe com a beira cheia e deixa para trás uma renda que afina até sumir
            float lip = smoothstep(0.76, 0.97, ed + (ft - 0.5) * 0.16) * (0.5 + 0.5 * saturate(0.7 - cos(ph) * 0.5)); edge = max(lip, lace(vWP.xz + vW.xy, uTime, ed * 0.75) * smoothstep(0.0, 0.3, ed));
            // Linhas de arrebentação que andam para a praia
            float b = fract(hd * 0.105 + uTime * 0.12 + texture(uNoise, vWP.xz * 0.011).r * 3.0); band = cl.a * smoothstep(0.62, 0.97, b) * smoothstep(1.0, 0.975, b) * smoothstep(26.0, 7.0, hd) * smoothstep(0.08, 0.4, fd) * smoothstep(3.0, 1.6, fd) * cava; band *= max(smoothstep(0.90, 0.97, b), lace(vWP.xz * 1.3, uTime, b * 0.8));
          }
          float cap = smoothstep(0.30, 0.62, vW.z * 1.15 + (ft - 0.5) * 0.15) * smoothstep(1.0, 3.5, dep) * smoothstep(0.7, 1.5, uSea); float foam = saturate(edge * 0.92 + band * 0.9 + cap * ft); foam *= smoothstep(400.0, 60.0, dist) * 0.75 + 0.25;
          float soft = smoothstep(0.0, 0.10, dep + foam * 0.05); al = mix(1.0 - trn, 1.0, F); wc = body * (1.0 - F) + rf * F + spec; vec3 fc = vec3(0.80, 0.85, 0.86) * light * (0.82 + 0.18 * ft); wc = mix(wc, fc, foam * 0.92); al = mix(al, 1.0, foam * 0.9); s.emis = wc * soft; s.alpha = al * soft;
        }`,
      unlit: true,
      // Nos últimos quilômetros a água vira a cor da bruma: a borda da malha some dentro dela
      post: `float fa = s.alpha; vec3 fogged = applyFog(col / max(fa, 0.02), vWP); if (dist > 9000.0) fogged = mix(fogged, horizonte(vWP - cameraPosition), smoothstep(9000.0, 40000.0, dist)); col = fogged * fa;`,
      noFog: true,
    }));
    this.ocean.frustumCulled = false;
    this.ocean.matrixAutoUpdate = false;
    this.ocean.renderOrder = ORDER.MAR;
    this.group.add(this.ocean);

    // ---- rios e lagos: malha única por blocos sobre o mapa de níveis
    this.fresh = makeMat({
      name: 'agua-doce', noNormal: true, transparent: true, premultiplied: true, depthWrite: true, side: DoubleSide, noSea: true, shadow: false, unlit: true, noFog: true,
      uniforms: shared,
      varyings: 'varying vec4 vF;\n',
      vpars: 'attribute vec4 aFlow;\n',
      vert: `wp = pos; vF = aFlow; wp.y += (texture(uNoise, wp.xz * 0.05 - aFlow.xy * uTime * 0.03).r - 0.5) * 0.05 * (1.0 + aFlow.z * 2.0); wn = vec3(0.0, 1.0, 0.0);`,
      fpars: LOOK,
      frag: `
        float th = terrainH(vWP.xz); float dep = vWP.y - th; if (dep < -0.05) discard; float dist = distance(cameraPosition, vWP); vec2 fl = vF.xy; float sp = length(fl), rough = vF.z, frozen = step(0.5, vF.w) * step(vF.w, 1.5), hot = step(1.5, vF.w);
        if (frozen > 0.5) {
          vec4 a = texture(uNoise, vWP.xz * 0.031), b = texture(uNoise, vWP.xz * 0.14); vec4 v1 = texture(uNoise, vWP.xz * 0.052 + a.rg * 0.05); float ck = smoothstep(0.045, 0.0, abs(a.r - b.g * 0.25 - 0.37)) + smoothstep(0.03, 0.0, abs(v1.g - 0.5)) * 0.7; float sn = smoothstep(0.52, 0.70, a.g * 0.7 + b.r * 0.4);
          s.alb = mix(mix(vec3(0.10, 0.26, 0.34), vec3(0.32, 0.55, 0.64), b.g), vec3(0.75, 0.86, 0.92), ck * 0.6); s.alb = mix(s.alb, vec3(0.82, 0.87, 0.94), sn); s.rough = mix(0.10, 0.75, sn); s.N = normalize(vec3((b.r - 0.5) * 0.10 * (1.0 + sn * 3.0), 1.0, (b.g - 0.5) * 0.10 * (1.0 + sn * 3.0))); s.sss = 0.6; s.sssCol = vec3(0.12, 0.35, 0.45); s.wrap = 0.2; s.emis = shade(s, vWP, V, vec3(0.0, 1.0, 0.0)); s.alpha = 1.0;
        } else {
          float t0 = fract(uTime * 0.32), t1 = fract(uTime * 0.32 + 0.5), k = abs(t0 * 2.0 - 1.0); vec2 fd = fl * 3.0; vec2 p0 = vWP.xz - fd * t0, p1 = vWP.xz - fd * t1; float am = mix(0.10, 0.42, saturate(sp * 0.42 + rough)); vec2 rp = mix(rip(p0 * 1.5, uTime * 0.6), rip(p1 * 1.5 + 9.0, uTime * 0.6), k) * am; if (uWeather.y > 0.02 && dist < 40.0) rp += rings(vWP.xz, uTime) * uWeather.y * 0.22;
          // Ondas de contato com quem está na água
          vec2 pd = vWP.xz - uPlayerPos.xz; float pl = length(pd); if (pl < 5.0 && uPlayerPos.w > 0.0) rp += pd / max(pl, 0.1) * sin(pl * 9.0 - uTime * 7.0) * exp(-pl * 0.9) * 0.22 * uPlayerPos.w;
          vec3 N = normalize(vec3(rp.x, 1.0, rp.y)); bool under = !gl_FrontFacing; float nv = saturate(abs(dot(N, V)));
          if (under) { vec3 R = refract(-V, -N, 1.33); s.emis = dot(R, R) < 0.01 ? uUnderCol * 0.8 : skyL(normalize(vec3(R.x, abs(R.y), R.z)), 1.0) * 0.8; s.alpha = 1.0; }
          else {
            float path = max(dep, 0.0) * (1.0 + 0.9 / max(V.y, 0.2)); float a = 1.0 - exp(-0.17 * path); float sv = sunVis(vWP, vec3(0.0, 1.0, 0.0)); vec3 light = uSunCol * saturate(uSunDir.y * 1.1 + 0.05) * sv / PI + uAmb[2] * uAmbK; vec3 deepc = mix(vec3(0.016, 0.080, 0.062), vec3(0.02, 0.16, 0.17), hot); vec3 body = deepc * light * a * 1.5;
            float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 rf = reflectW(V, N, vWP.y, 0.05); vec3 H = normalize(uSunDir + V); vec3 spec = uSunCol * sv * min(ggx(saturate(dot(N, H)), saturate(dot(N, uSunDir)), max(nv, 0.05), 0.09), 90.0) * saturate(dot(N, uSunDir)) * (0.02 + 0.98 * pow(1.0 - saturate(dot(V, H)), 5.0));
            float fo = mix(foamTex(p0 * 1.6, uTime), foamTex(p1 * 1.6 + 5.0, uTime), k); float foam = saturate(smoothstep(0.25 + sp * 0.06, 0.0, dep) * 0.8 * step(0.05, sp) + smoothstep(0.9, 2.1, sp + rough * 2.2) * smoothstep(0.35, 0.9, fo + rough * 0.35) + rough * fo * 1.1); foam *= fo * 0.9 + 0.15;
            float soft = smoothstep(0.0, 0.09, dep) * smoothstep(0.03, 0.22, vWP.y + 0.0); vec3 wc = body * (1.0 - F) + rf * F + spec; float al = mix(a, 1.0, F); wc = mix(wc, vec3(0.80, 0.86, 0.86) * light, foam * 0.85); al = mix(al, 1.0, foam * 0.85); wc += hot * vec3(0.7, 0.8, 0.85) * light * 0.10; s.emis = wc * soft; s.alpha = al * soft;
          }
        }`,
      post: `float fa = s.alpha; col = applyFog(col / max(fa, 0.02), vWP) * fa;`,
    });
    this.buildFresh();
    this.lavaU = { uPulse: { value: 1 } };
    this.lavaMat = makeMat({
      name: 'lava', noNormal: true, side: FrontSide, shadow: false, unlit: true, noSea: true,
      uniforms: this.lavaU,
      varyings: 'varying vec4 vF;\n',
      vpars: 'attribute vec4 aFlow;\n',
      vert: `wp = pos; vF = aFlow; wp.y += (texture(uNoise, wp.xz * 0.04 - aFlow.xy * uTime * 0.012).r - 0.5) * 0.35; wn = vec3(0.0, 1.0, 0.0);`,
      fpars: 'uniform float uPulse;',
      frag: `
        float t0 = fract(uTime * 0.07), t1 = fract(uTime * 0.07 + 0.5), k = abs(t0 * 2.0 - 1.0); vec2 fd = vF.xy * 5.0; vec2 p0 = vWP.xz - fd * t0, p1 = vWP.xz - fd * t1 + 7.0; vec4 a = mix(texture(uNoise, p0 * 0.052), texture(uNoise, p1 * 0.052), k), b = mix(texture(uNoise, p0 * 0.19), texture(uNoise, p1 * 0.19), k), c = mix(texture(uNoise, p0 * 0.62), texture(uNoise, p1 * 0.62), k);
        float crack = 1.0 - smoothstep(0.0, 0.34, a.b * 0.9 + (b.r - 0.5) * 0.35); float crust = smoothstep(0.20, 0.52, a.b * 0.62 + b.b * 0.42 + (c.r - 0.5) * 0.30); crust *= mix(1.0, 0.55, vF.z); float edge = smoothstep(0.75, 0.15, vF.w); crust = max(crust, edge * 0.92);
        float heat = saturate(1.0 - crust + crack * 0.25) * (0.85 + 0.15 * sin(uTime * 0.7 + a.r * 9.0)); vec3 hot = mix(vec3(0.75, 0.035, 0.002), vec3(1.0, 0.27, 0.025), smoothstep(0.1, 0.55, heat)); hot = mix(hot, vec3(1.0, 0.72, 0.22), smoothstep(0.62, 1.0, heat)); float bu = buried(vWP), lum = pow(heat, 2.4 + bu * 0.6) * mix(8.0, 4.6, bu) + 0.10 * heat;
        s.alb = vec3(0.035, 0.028, 0.027) * (0.6 + c.g); s.N = normalize(vec3((b.r - 0.5) * 1.2 + (c.r - 0.5) * 0.6, 1.0, (b.g - 0.5) * 1.2 + (c.g - 0.5) * 0.6)); s.rough = 0.72; vec3 lit = shade(s, vWP, V, vec3(0.0, 1.0, 0.0)); s.emis = lit * crust * (1.0 - bu * 0.80) + hot * lum * uPulse;`,
    });
    this.buildLava();
    this.buildFalls();
  }

  // Cena do voo: só o mar aberto; rios, lagos, lava e cachoeiras ficam com a ilha, fora de cena
  sozinho(on) {
    this.map.value = on ? 0 : 1;
    for (const m of this.group.children) m.visible = !on || m === this.ocean;
  }
  gridMesh(level, extra, mat, name, lift = 0) {
    const B = 64, out = [];
    for (let bj = 0; bj < NC / B; bj++) {
      for (let bi = 0; bi < NC / B; bi++) {
        const map = new Map(), pos = [], fl = [], idx = [];
        const vert = (i, j) => {
          const k = j * NC + i;
          let v = map.get(k);
          if (v === undefined) {
            v = pos.length / 3;
            map.set(k, v);
            const x = -HALF + (i + 0.5) * 2, z = -HALF + (j + 0.5) * 2;
            pos.push(x, level[k] + lift, z);
            fl.push(...extra(x, z, i, j));
          }
          return v;
        };
        for (let j = bj * B; j < Math.min(NC - 1, (bj + 1) * B); j++) {
          for (let i = bi * B; i < Math.min(NC - 1, (bi + 1) * B); i++) {
            const k = j * NC + i, a = level[k] > -900, b = level[k + 1] > -900, c = level[k + NC] > -900, d = level[k + NC + 1] > -900;
            const n = a + b + c + d;
            if (n < 3) continue;
            const mxl = Math.max(level[k], level[k + 1], level[k + NC], level[k + NC + 1]), mnl = Math.min(a ? level[k] : 1e9, b ? level[k + 1] : 1e9, c ? level[k + NC] : 1e9, d ? level[k + NC + 1] : 1e9);
            if (mxl - mnl > 2.4) continue;
            if (a && b && c && (d || n === 3)) idx.push(vert(i, j), vert(i, j + 1), vert(i + 1, j));
            if (d && b && c) idx.push(vert(i + 1, j), vert(i, j + 1), vert(i + 1, j + 1));
            if (n === 3 && !b) idx.push(vert(i, j), vert(i, j + 1), vert(i + 1, j + 1));
            if (n === 3 && !c) idx.push(vert(i, j), vert(i + 1, j + 1), vert(i + 1, j));
          }
        }
        if (!idx.length) continue;
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute('aFlow', new BufferAttribute(new Float32Array(fl), 4));
        g.setIndex(idx);
        g.computeBoundingSphere();
        const m = new Mesh(g, mat);
        m.matrixAutoUpdate = false;
        m.name = name;
        out.push(m);
        this.group.add(m);
      }
    }
    return out;
  }

  buildFresh() {
    const w = this.world, o = { x: 0, z: 0 }, lakes = w.meta.lakes, lv = w.water;
    this.freshMeshes = this.gridMesh(lv, (x, z, i, j) => {
      w.flowAt(x, z, o);
      const k = j * NC + i;
      let fz = 0;
      for (const l of lakes) if ((l.frozen || l.hot) && Math.hypot(x - l.x, z - l.z) < l.r + 8) fz = l.frozen ? 1 : 2;
      // Corredeiras onde o nível cai rápido
      let drop = 0;
      for (const n of [k - 1, k + 1, k - NC, k + NC]) if (lv[n] > -900) drop = Math.max(drop, Math.abs(lv[n] - lv[k]));
      return [o.x, o.z, clamp((drop - 0.10) * 1.6), fz];
    }, this.fresh, 'agua-doce');
    for (const m of this.freshMeshes) m.renderOrder = ORDER.RIO;
  }

  buildLava() {
    const w = this.world, o = { x: 0, z: 0 }, lv = w.lava;
    this.lavaMeshes = this.gridMesh(lv, (x, z, i, j) => {
      w.flowAt(x, z, o);
      let n = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if ((lv[(j + b) * NC + i + a] ?? -999) > -900) n++;
      const l = Math.hypot(o.x, o.z) || 1;
      return [l > 0.05 ? o.x / l : 0, l > 0.05 ? o.z / l : 0, n > 24 && lv[j * NC + i] > 200 ? 1 : 0, clamp((n / 25 - 0.35) * 1.6)];
    }, this.lavaMat, 'lava');
    // Pontos de emissão de luz e calor ao longo dos canais
    this.lavaPts = [];
    for (let j = 0; j < NC; j += 7) for (let i = 0; i < NC; i += 7) if (lv[j * NC + i] > -900) this.lavaPts.push(new Vector3(-HALF + (i + 0.5) * 2, lv[j * NC + i], -HALF + (j + 0.5) * 2));
  }

  // Cachoeiras: detecta quedas bruscas no perfil dos rios e cria lâminas de água
  buildFalls() {
    this.falls = [];
    const w = this.world, pos = [], uv = [], idx = [], par = [];
    const addFall = (x, z, dx, dz, top, bot, hw) => {
      const n = 18, m = 28, base = pos.length / 3, H = top - bot, px = -dz, pz = dx, fall = (t) => t * t * 0.92 + t * 0.08;
      // A lâmina acompanha a face do paredão, sempre à frente da rocha
      let face = [], mx = 0.3;
      for (let j = 0; j <= m; j++) {
        const y = top - H * fall(j / m);
        for (const s of [-0.8, -0.4, 0, 0.4, 0.8]) for (let d = 0; d < 16; d += 0.25) if (w.heightAt(x + dx * d + px * s * hw, z + dz * d + pz * s * hw) > y - 0.3) mx = Math.max(mx, d);
        face.push(mx + 0.3 + (j / m) * 0.5);
      }
      // Arredonda os degraus sem nunca entrar na pedra
      const rock = [...face];
      for (let k = 0; k < 60; k++) face = face.map((f, j) => (j && j < m ? Math.max(rock[j], (face[j - 1] + face[j + 1]) / 2) : f));
      const out = face[m];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const t = j / m, s = (i / n) * 2 - 1, y = top + 0.05 - H * fall(t) - 0.12 * t, f2 = face[j] + (Math.sin(s * hw * 1.9 + x) * 0.16 + Math.sin(s * hw * 0.7 + z) * 0.2) * t * (1 - t * 0.6) - 0.9 * (j === 0 ? 1 : 0);
        pos.push(x + dx * f2 + px * s * hw * (1 - 0.1 * t), y, z + dz * f2 + pz * s * hw * (1 - 0.1 * t));
        uv.push(s * hw, t * H);
        par.push(t, 1 - Math.abs(s), H * (1 - fall(t)), hw);
      }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i;
        idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
      // Espuma que se espalha pelo poço: disco rente à água, marcado com altura negativa
      const c0 = pos.length / 3, A = 28, R = [0, 0.3, 0.62, 1], ex = hw * 1.25 + 1.4, ez = Math.min(6, 2.2 + H * 0.12 + hw * 0.35);
      for (const q of R) for (let i = 0; i <= A; i++) {
        const a = (i / A) * Math.PI * 2, u = Math.cos(a) * q * ex, v = Math.sin(a) * q * ez + ez * 0.22;
        pos.push(x + dx * (out + v) + px * u, bot + 0.05, z + dz * (out + v) + pz * u);
        uv.push(u, v);
        par.push(q, 1, -1, hw);
      }
      for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < A; i++) {
        const a = c0 + k * (A + 1) + i;
        idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1);
      }
      this.falls.push({ x: x + dx * out, z: z + dz * out, top, bot, hw, dx, dz });
    };
    for (const r of w.meta.rivers) {
      const p = r.pts, last = p[p.length - 1];
      const n = p.length;
      const a = p[Math.max(0, n - 3)];
      const dx = last[0] - a[0], dz = last[1] - a[1], l = Math.hypot(dx, dz) || 1;
      // Procura o próximo corpo d'água abaixo do fim do rio
      for (let d = 1; d < 34; d++) {
        const lv = w.waterCell(last[0] + (dx / l) * d, last[1] + (dz / l) * d);
        if (lv > -50 && last[2] - lv > 3) {
          let e = 0;
          while (e < d && w.heightAt(last[0] + (dx / l) * e, last[1] + (dz / l) * e) > last[2] - 1.6) e += 0.5;
          addFall(last[0] + (dx / l) * (e - 0.6), last[1] + (dz / l) * (e - 0.6), dx / l, dz / l, last[2], lv, last[3] + 0.6);
          break;
        }
      }
      for (let i = 1; i < n; i++) {
        const D = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1, drop = p[i - 1][2] - p[i][2];
        if (drop / D > 0.42 && drop > 2.6) addFall(p[i - 1][0], p[i - 1][1], (p[i][0] - p[i - 1][0]) / D, (p[i][1] - p[i - 1][1]) / D, p[i - 1][2], p[i][2], p[i][3]);
      }
    }
    if (!idx.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('aPar', new BufferAttribute(new Float32Array(par), 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.fallMesh = new Mesh(g, makeMat({
      name: 'cachoeira', transparent: true, side: DoubleSide, depthWrite: false, shadow: false, noSea: true,
      varyings: 'varying vec2 vUv;\nvarying vec4 vP;\n',
      vpars: 'attribute vec4 aPar;\n',
      vert: `vUv = uv; vP = aPar; vec3 q = pos; if (aPar.z >= 0.0) q += normal * (texture(uNoise, vec2(uv.x * 0.11, uv.y * 0.04 - uTime * 0.22)).r - 0.5) * 0.8 * aPar.x * smoothstep(0.0, 1.5, aPar.z); wp = q; wn = normal;`,
      frag: /* glsl */ `
        vec3 foam = vec3(0.90, 0.94, 0.95);
        s.wrap = 0.6; s.sss = 0.8; s.sssCol = vec3(0.5, 0.65, 0.65);
        if (vP.z < -0.5) {
          // Espuma do poço: fervura no centro e rendas que se afastam da queda
          // Coordenadas polares: o desenho anda para fora sem se esticar com o passar do tempo
          float r = vP.x, an = atan(vUv.y, vUv.x) * 0.1591549, L = length(vUv); vec2 gx = vec2(dFdx(L), dFdy(L)) * 0.3;
          float a = textureGrad(uNoise, vec2(an * 4.0, L * 0.20 - uTime * 0.09), gx.xx, gx.yy).r, b = textureGrad(uNoise, vec2(an * 9.0 + 0.4, L * 0.46 - uTime * 0.17), gx.xx * 2.0, gx.yy * 2.0).b, c = texture(uNoise, vUv * 0.55 + vec2(uTime * 0.03, 0.0)).b;
          float d = a * 0.42 + b * 0.34 + c * 0.42 + (1.0 - r) * 0.62;
          s.alb = foam * (0.80 + 0.28 * c); s.rough = 0.6; s.N = normalize(vec3((a - 0.5) * 0.7, 1.0, (b - 0.5) * 0.7));
          s.alpha = smoothstep(0.64, 1.18, d) * smoothstep(1.0, 0.70, r) * 0.92;
        } else {
          vec2 u = vec2(vUv.x * 0.16, vUv.y * 0.045 - uTime * 0.30);
          float a = texture(uNoise, u).r, b = texture(uNoise, u * vec2(2.7, 1.9) + 0.3).g, c = texture(uNoise, vec2(vUv.x * 0.9, vUv.y * 0.10 - uTime * 0.62)).r;
          float st = a * 0.5 + b * 0.35 + c * 0.35, low = smoothstep(4.5, 0.3, vP.z);
          float d = smoothstep(0.38, 0.86, st + vP.x * 0.16 + low * 0.22);
          s.alb = mix(vec3(0.36, 0.52, 0.54), foam, d); s.rough = 0.35;
          s.N = normalize(ng + vec3((a - 0.5) * 0.8, (c - 0.5) * 0.5, (b - 0.5) * 0.8));
          // As bordas são roídas pelo ruído e a queda se desfaz ao tocar o poço
          float edge = smoothstep(0.02, 0.20, vP.y - (1.0 - b) * (0.10 + 0.14 * vP.x)), foot = smoothstep(-0.05, 0.9, vP.z + (c - 0.5) * 1.4);
          s.alpha = (0.42 + 0.58 * d) * edge * foot * smoothstep(0.0, 0.05, vP.x + 0.02) * mix(1.0, smoothstep(0.30, 0.62, st + 0.1), low * 0.6);
        }`,
    }));
    this.fallMesh.renderOrder = ORDER.CACHOEIRA;
    this.fallMesh.matrixAutoUpdate = false;
    this.group.add(this.fallMesh);
  }

  // Altura da superfície com ondas (metros). -Infinity se não há água no ponto.
  surface(x, z, t = U.uTime.value) {
    const lv = this.world.waterLevel(x, z);
    if (lv === -Infinity || !this.world.isSea(x, z)) return lv;
    const dep = Math.max(0, -this.world.heightAt(x, z)), att = smoothstep(0.1, 9, dep) * this.sea.value;
    let y = 0;
    // Uma iteração inverte o deslocamento horizontal das ondas
    let px = x, pz = z;
    for (let it = 0; it < 2; it++) {
      let ox = 0, oz = 0;
      y = 0;
      for (const w of W) {
        const ph = (w.x * px + w.z * pz) * w.k - t * w.w, a = w.a * att, s = Math.sin(ph);
        ox -= w.x * w.s * a * s;
        oz -= w.z * w.s * a * s;
        y += a * Math.cos(ph);
      }
      px = x - ox;
      pz = z - oz;
    }
    return y;
  }

  nearestFall(p) {
    let b = null, d = 1e9;
    for (const f2 of this.falls) {
      const q = Math.hypot(f2.x - p.x, f2.z - p.z);
      if (q < d) {
        d = q;
        b = f2;
      }
    }
    return b ? { fall: b, d } : null;
  }
}
