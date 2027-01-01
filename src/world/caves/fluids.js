// Líquidos das cavernas: poço violeta, lago congelado e rio de lava, com o fundo medido na malha assada.
import { ORDER } from '../../render/order.js';
import { BufferGeometry, BufferAttribute, Mesh, DoubleSide, Vector3, Vector4 } from 'three';
import { makeMat } from '../../render/materials.js';
import { LAYER_REFL } from '../../render/shadows.js';
import { LOOK } from '../water.js';
import { clamp } from '../../utils/math.js';

const TAU = Math.PI * 2;
const geo = (pos, at, idx) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aFlow', new BufferAttribute(new Float32Array(at), 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
};
const mesh = (g, m, order) => {
  const o = new Mesh(g, m);
  o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false;
  o.renderOrder = order;
  return o;
};
// Disco em anéis; o atributo leva a profundidade medida em cada vértice
function disc(c, p, rings) {
  const n = 40, pos = [p.x, p.y, p.z], at = [], idx = [], dep = (x, z) => clamp(p.y - (c.floorAt(x, z) ?? p.y), 0, 4);
  at.push(dep(p.x, p.z), 0, 0, 0);
  for (let k = 1; k <= rings; k++) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = (p.r * k) / rings, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    pos.push(x, p.y, z);
    at.push(dep(x, z), k / rings, 0, 0);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(0, 1 + j, 1 + i);
    for (let k = 0; k < rings - 1; k++) {
      const a = 1 + k * n;
      idx.push(a + i, a + j, a + n + i, a + j, a + n + j, a + n + i);
    }
  }
  return geo(pos, at, idx);
}
const VERT = { varyings: 'varying vec4 vF;\n', vpars: 'attribute vec4 aFlow;\n', vert: 'wp = pos; vF = aFlow; wn = vec3(0.0, 1.0, 0.0);', fpars: LOOK };

// Água parada e translúcida: acende com a luz dos cristais na gruta violeta; limpa e turquesa na cisterna do deserto
const TINT = {
  1: { a: [0.10, 0.20, 0.42], b: [0.075, 0.045, 0.26], g: [0.05, 0.07, 0.20, 0.55], s: [0, 0, 0] },
  4: { a: [0.13, 0.34, 0.31], b: [0.018, 0.150, 0.165], g: [0.01, 0.03, 0.03, 0.26], s: [0.045, 0.20, 0.185] },
};
export function poolMesh(c, water) {
  const T = TINT[c.d.look.kind] || TINT[1], V3 = (v) => ({ value: new Vector3(...v) });
  const m = makeMat({
    ...VERT, name: 'poco', noNormal: true, transparent: true, premultiplied: true, depthWrite: true, side: DoubleSide, noSea: true, noFog: true, shadow: false, unlit: true, uniforms: { ...water.uni, uPa: V3(T.a), uPb: V3(T.b), uPg: { value: new Vector4(...T.g) }, uPs: V3(T.s) },
    fpars: LOOK + 'uniform vec3 uPa; uniform vec3 uPb; uniform vec4 uPg; uniform vec3 uPs;\n',
    frag: /* glsl */ `
      float dep = vF.x + (texture(uNoise, vWP.xz * 0.4).r - 0.5) * 0.06; bool under = !gl_FrontFacing;
      vec2 rp = rip(vWP.xz * 1.6, uTime * 0.35) * 0.055, pd = vWP.xz - uPlayerPos.xz; float pl = length(pd);
      if (pl < 6.0 && uPlayerPos.w > 0.0) rp += pd / max(pl, 0.1) * sin(pl * 8.0 - uTime * 6.0) * exp(-pl * 0.8) * 0.20 * uPlayerPos.w;
      vec3 N = normalize(vec3(rp.x, 1.0, rp.y)); float nv = saturate(abs(dot(N, V))); vec4 cl = caveL(vWP + vec3(0.0, 0.7, 0.0), vec3(0.0, 1.0, 0.0));
      // De baixo: espelho fora do ângulo crítico; dentro dele a gruta aparece através da superfície
      if (under) { float win = smoothstep(0.62, 0.74, nv + (rp.x + rp.y) * 0.6); s.alpha = mix(1.0, 0.28, win); s.emis = mix(uUnderCol, cl.rgb * 0.07 + uUnderCol * 0.13, win) * (1.0 + 2.2 * max(rp.x, 0.0)); }
      else {
        float path = max(dep, 0.0) * (1.0 + 0.8 / max(V.y, 0.25)), a = 1.0 - exp(-uPg.w * path), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
        // Fundo pontilhado de cristais miúdos: o azul-violeta vem de baixo
        float ca = caustic(vWP.xz * 1.3 + rp * 2.0); vec3 light = cl.rgb + uAmb[2] * uAmbK * cl.a; vec3 body = (mix(uPa, uPb, smoothstep(0.2, 1.4, dep)) * (light * 1.5 + 0.03) + uPg.rgb * dot(cl.rgb, vec3(0.6)) * ca) * a;
        // Sol a pino pelo poço: a mancha de luz atravessa a água e a superfície faísca
        if (uPs.y > 0.0) { float sv = caveSun(vWP); if (sv > 0.0) body += uSunCol * sv * (uPs * (0.55 + 0.9 * ca) * a + min(ggx(saturate(dot(N, normalize(uSunDir + V))), saturate(dot(N, uSunDir)), nv, 0.07), 60.0) * 0.02); }
        for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 q; vec3 L0 = pointLight(i, vWP, N, 0.2, q); body += L0 * min(ggx(saturate(dot(N, normalize(q + V))), saturate(dot(N, q)), nv, 0.12), 30.0) * 0.06 + L0 * uPa * 0.3 * a; }
        vec3 wc = body * (1.0 - F) + reflectW(V, N, vWP.y, 0.05) * F; float rim = smoothstep(0.10, 0.02, dep); wc = mix(wc, light * 0.55, rim * 0.35);
        float soft = smoothstep(0.0, 0.05, dep); s.emis = wc * soft; s.alpha = mix(a, 1.0, max(F, rim * 0.3)) * soft;
      }`,
  });
  return mesh(disc(c, c.pool, 8), m, ORDER.MAR);
}
// Gelo firme: rachaduras por dentro, neve soprada em cima e reflexo da rocha
export function iceMesh(c, water) {
  const m = makeMat({
    ...VERT, name: 'gelo', noNormal: true, noSea: true, transparent: true, depthWrite: true, shadow: false, uniforms: water.uni,
    frag: /* glsl */ `
      vec2 u = vWP.xz; vec4 a = texture(uNoise, u * 0.031), b = texture(uNoise, u * 0.14), d = texture(uNoise, u * 0.052 + a.rg * 0.05);
      float ck = smoothstep(0.045, 0.0, abs(a.r - b.g * 0.25 - 0.37)) + smoothstep(0.03, 0.0, abs(d.g - 0.5)) * 0.7, sn = smoothstep(0.55, 0.74, a.g * 0.7 + b.r * 0.4 + smoothstep(0.80, 1.0, vF.y) * 0.25); sn = max(sn, smoothstep(0.16, 0.03, vF.x + (b.g - 0.5) * 0.12));
      // Rachadura funda: a mesma linha vista com paralaxe
      vec2 pu = u - V.xz / max(V.y, 0.25) * 0.22; float dk = smoothstep(0.05, 0.0, abs(texture(uNoise, pu * 0.052 + a.rg * 0.05).g - 0.5));
      s.alb = mix(mix(vec3(0.07, 0.22, 0.31), vec3(0.24, 0.47, 0.58), b.g), vec3(0.75, 0.86, 0.92), saturate(ck * 0.6 + dk * 0.25)); s.alb = mix(s.alb, vec3(0.82, 0.87, 0.94), sn); s.rough = mix(0.09, 0.75, sn);
      s.N = normalize(vec3((b.r - 0.5) * 0.10 * (1.0 + sn * 3.0), 1.0, (b.g - 0.5) * 0.10 * (1.0 + sn * 3.0))); s.sss = 0.6; s.sssCol = vec3(0.12, 0.35, 0.45); s.wrap = 0.2; s.spec = 0.3; s.alpha = smoothstep(0.0, 0.11, vF.x + (b.g - 0.5) * 0.07);
      float fr = 0.04 + 0.72 * pow(1.0 - saturate(dot(s.N, V)), 4.0); s.emis = reflectW(V, s.N, vWP.y, 0.08) * fr * (1.0 - sn);`,
  });
  return mesh(disc(c, c.pool, 6), m, 5);
}
// Rio de lava: faixa que segue o leito, mais fria e escura nas margens
export function lavaMesh(c, water) {
  const P = c.lava.pts, pos = [], at = [], idx = [], W = 8, line = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(3, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.8));
    for (let k = 0; k < n + (i === P.length - 2 ? 1 : 0); k++) {
      const t = k / n;
      line.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t)));
    }
  }
  line.forEach((q, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let k = 0; k <= W; k++) {
      const s = (k / W) * 2 - 1;
      pos.push(q[0] - dz * s * c.lava.r, c.lava.y, q[1] + dx * s * c.lava.r);
      at.push(dx, dz, 0, clamp((1 - Math.abs(s)) * 1.7));
      if (i && k) {
        const e = i * (W + 1) + k;
        idx.push(e - W - 2, e - 1, e - W - 1, e - W - 1, e - 1, e);
      }
    }
  });
  const m = mesh(geo(pos, at, idx), water.lavaMat, 4);
  // Sentido dos triângulos para cima, qualquer que seja a direção do leito
  const g = m.geometry, p = g.attributes.position, I = g.index.array, v = (i) => [p.getX(I[i]), p.getZ(I[i])], [A, B, C] = [v(0), v(1), v(2)];
  if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  m.layers.enable(LAYER_REFL);
  return m;
}
