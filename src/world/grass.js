// Grama em lâminas: densidade contínua por distância, vento, curvatura ao pisar e iluminação por vértice.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, DynamicDrawUsage, Mesh, Frustum, Matrix4, DoubleSide, Vector4 } from 'three';
import { makeMat, U } from '../render/materials.js';
import { FRAG } from '../render/glsl.js';
import { BUDGET } from '../render/budget.js';
import { Rng } from '../utils/noise.js';
import { Q, HALF, MAT } from './world-data.js';

const T = 4; // lado do ladrilho em metros

function bladeGeo(n, seg) {
  const r = new Rng(77), g = new InstancedBufferGeometry(), vp = seg * 2 + 1, p = new Float32Array(n * vp * 3), b = new Float32Array(n * vp * 4), ix = [];
  for (let i = 0; i < n; i++) {
    const x = r.next(), z = r.next(), a = r.next(), c = r.next();
    for (let v = 0; v < vp; v++) {
      const o = i * vp + v, t = v === vp - 1 ? 1 : (v >> 1) / seg;
      p.set([v === vp - 1 ? 0 : v & 1 ? 1 : -1, t, (i + 0.5) / n], o * 3);
      b.set([x, z, a, c], o * 4);
    }
    for (let s = 0; s < seg; s++) {
      const o = i * vp + s * 2;
      if (s === seg - 1) ix.push(o, o + 1, o + 2);
      else ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('aB', new BufferAttribute(b, 4));
  g.setIndex(new BufferAttribute(n * vp > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1));
  return g;
}

export class Grass {
  constructor(world, scene, ground, matsTex, q) {
    this.w = world;
    this.scene = scene;
    this.fr = new Frustum();
    this.pm = new Matrix4();
    this.at = [0, 0, 0, 0, 0, 0];
    // Mapa de ladrilhos com grama
    const ok = (this.ok = new Uint8Array(Q * Q)), QQ = Q * Q, m = world.mats;
    const raw = new Uint8Array(QQ);
    for (let i = 0; i < QQ; i++) raw[i] = m[MAT.GRASS * QQ + i] + m[MAT.FOREST * QQ + i] * 0.45 > 40 && m[MAT.SNOW * QQ + i] < 150 ? 1 : 0;
    for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) {
      const i = y * Q + x;
      ok[i] = raw[i] | raw[i - 1] | raw[i + 1] | raw[i - Q] | raw[i + Q];
    }
    this.G = { value: new Vector4(1, 30, 1, 1) };
    this.u = { uTA: { value: ground.A }, uMats: { value: matsTex }, uWaterTex: U.uWaterTex, uTrample: U.uTrample, uTrampleP: U.uTrampleP, uG: this.G, uClr: U.uClr, uClrN: U.uClrN };
    this.mat = makeMat({
      name: 'grama',
      nevoa: true,
      noNormal: true,
      varyings: 'varying vec4 vG;\nvarying vec3 vC;\n',
      vpars: `#undef SHADOW_Q
#define SHADOW_Q 1
#define FAR_ONE
${FRAG}
attribute vec4 aB; attribute vec3 aT;
uniform highp sampler2DArray uTA; uniform highp sampler2DArray uMats; uniform sampler2D uWaterTex; uniform sampler2D uTrample; uniform vec4 uTrampleP; uniform vec4 uG; uniform vec4 uClr[16]; uniform int uClrN;
`,
      vert: /* glsl */ `
        float side = position.x, t = position.y, k = position.z;
        vec2 q = aT.z > 0.5 ? aB.yx : aB.xy; if (fract(aT.z * 4.0) > 0.5) q.x = 1.0 - q.x; if (fract(aT.z * 8.0) > 0.5) q.y = 1.0 - q.y;
        vec2 xz = aT.xy + q * ${T}.0; float d = distance(xz, uCam.xz);
        float dn = uG.x * mix(1.0, 0.13, smoothstep(5.0, uG.y * 0.75, d)) * (1.0 - smoothstep(uG.y * 0.72, uG.y, d));
        float keep = smoothstep(k - 0.02, k + 0.07, dn);
        // Lâmina que a distância já apagou: sai antes de ler qualquer textura
        wn = vec3(0.0, 1.0, 0.0); wp = vec3(0.0, -1e4, 0.0); vC = vec3(0.0); vG = vec4(0.0);
        if (keep > 0.01) {
        vec2 muv = xz / 2048.0 + 0.5; vec4 n1 = textureLod(uNoise, xz * 0.0137, 0.0), n2 = textureLod(uNoise, xz * 0.071 + 0.37, 0.0);
        vec4 m0 = textureLod(uMats, vec3(muv, 0.0), 0.0), m1 = textureLod(uMats, vec3(muv, 1.0), 0.0); vec4 tn = terrainN(xz); vec2 nq = tn.xy * 2.0 - 1.0; float up = sqrt(max(1.0 - dot(nq, nq), 0.02));
        float gw = smoothstep(0.16, 0.55, m0.z * 1.10 + m0.w * 0.62 * smoothstep(0.30, 0.60, n2.r) + (n1.g - 0.5) * 0.35) * (1.0 - smoothstep(0.22, 0.5, m1.x)) * (1.0 - smoothstep(0.1, 0.45, m1.z)) * smoothstep(0.74, 0.86, up);
        float y = terrainH(xz); vec2 wl = textureLod(uWaterTex, muv, 0.0).rg; gw *= step(0.75, y) * (1.0 - step(0.25, wl.y) * step(y, wl.x + 0.03));
        for (int i = 0; i < uClrN; i++) { float cd = distance(xz, uClr[i].xy); gw *= smoothstep(uClr[i].z - 0.12, uClr[i].z + 0.22, cd + (n2.r - 0.5) * 0.25); }
        float tall = 0.62 + 0.70 * smoothstep(0.35, 0.72, n1.r) + 0.5 * (n2.g - 0.5);
        float H = (0.24 + 0.36 * aB.z) * tall * uG.z * gw * keep; float W = (0.0105 + 0.0075 * aB.w) * mix(1.0, 3.4, smoothstep(4.0, 26.0, d)) * (0.55 + 0.45 * gw) * uG.w;
        float g = windGust(xz), an = aB.w * 6.283 + aT.z * 20.0;
        vec2 lean = vec2(cos(an), sin(an)) * (0.18 + 0.35 * aB.z) + uWind.xy * g * (0.75 + 0.42 * sin(uTime * (2.2 + aB.z) + an + dot(xz, uWind.xy) * 0.9));
        vec2 tp = (xz - uTrampleP.xy) * uTrampleP.z; if (max(abs(tp.x), abs(tp.y)) < 0.49) { vec4 tr = textureLod(uTrample, tp + 0.5, 0.0); vec2 pd = tr.xy * 2.0 - 1.0; lean = mix(lean, pd * 2.6, tr.z * 0.92); H *= 1.0 - tr.z * 0.25; }
        float lm = length(lean), bend = lm / sqrt(1.0 + lm * lm); vec2 ld = lean / max(lm, 1e-3);
        vec3 toC = normalize(uCam - vec3(xz.x, y, xz.y)); vec2 cr = normalize(vec2(toC.z, -toC.x) + 1e-4), rs = vec2(-sin(an), cos(an)); vec2 sd = normalize(mix(rs, cr * sign(dot(rs, cr) + 1e-4), 0.62));
        float hh = H * t; wp = vec3(xz.x, y - 0.01, xz.y); wp.xz += ld * bend * hh * t + sd * side * W * (1.0 - t * 0.72); wp.y += hh * (1.0 - bend * t * 0.72);
        if (H >= 0.015) {
        vec3 gn = vec3(nq.x, up, nq.y); wn = normalize(gn * 1.1 + vec3(ld.x, 0.0, ld.y) * 0.35 + vec3(sd.y, 0.0, -sd.x) * 0.25);
        vec3 ca = textureLod(uTA, vec3(xz * 0.36, 2.0), 5.0).rgb; ca *= ca; vec3 cb = textureLod(uTA, vec3(xz * 0.36, 3.0), 5.0).rgb; cb *= cb;
        vec3 c = mix(ca, mix(cb, ca, 0.55), saturate(m0.w - m0.z * 0.5)) * mix(vec3(0.62, 0.78, 0.50), vec3(1.10, 1.14, 0.84), n1.r) * (0.80 + 0.40 * n2.g);
        float dry = smoothstep(0.62, 0.95, aB.z * 0.55 + n2.r * 0.5); c = mix(c, vec3(0.20, 0.155, 0.055), dry * 0.42); c = mix(c, vec3(0.050, 0.105, 0.018), 0.34);
        vC = c * mix(0.62, 1.75, t) * (0.85 + 0.3 * aB.w);
        vG = vec4(sunVis(wp + vec3(0.0, 0.03, 0.0), vec3(0.0, 1.0, 0.0)), t, 0.35 + 0.65 * tn.z * tn.z, 1.0);
        } else wp = vec3(0.0, -1e4, 0.0); }`,
      frag: /* glsl */ `
        vec3 N = normalize(vN); float nl = dot(N, uSunDir), wt = uWeather.x; float back = pow(saturate(dot(V, -uSunDir)), 3.0);
        float ao = mix(0.30, 1.0, vG.y) * vG.z; vec3 a = vC * (1.0 - 0.2 * wt);
        vec3 c = a * uSunCol * vG.x * (saturate((nl + 0.35) / 1.45) * mix(0.55, 1.25, vG.y) + back * 1.1 * vG.y) / PI * 1.3;
        c += a * ambient(N) * uAmbK * ao * 1.25;
        vec3 Hf = normalize(uSunDir + V); float sp = pow(saturate(dot(N, Hf)), mix(18.0, 60.0, wt)) * vG.y;
        c += uSunCol * vG.x * sp * mix(0.012, 0.05, wt) + skyL(vec3(0.0, 0.8, 0.0), 5.0) * uAmbK * pow(1.0 - saturate(dot(N, V)), 4.0) * 0.05 * vG.y;
        for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 pd; c += pointLight(i, vWP, N, 0.5, pd) * a / PI; }
        s.emis = c;`,
      unlit: true,
      uniforms: this.u,
      side: DoubleSide,
      noFlip: true,
      shadow: false,
    });
    this.setQuality(q);
  }

  setQuality(q) {
    this.q = q;
    const n = BUDGET.blades[q], R = BUDGET.grassR[q];
    this.R = R;
    for (const m of [this.near, this.far]) if (m) {
      this.scene.remove(m.mesh);
      m.mesh.geometry.dispose();
    }
    const mk = (geo, max) => {
      const a = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
      a.setUsage(DynamicDrawUsage);
      geo.setAttribute('aT', a);
      geo.instanceCount = 0;
      const mesh = new Mesh(geo, this.mat);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      return { mesh, a, max, n: 0 };
    };
    this.near = mk(bladeGeo(n, 2), 90);
    this.far = mk(bladeGeo(Math.round(n * 0.42), 1), 700);
    // Mesma sequência aleatória nas duas malhas: as lâminas coincidem na transição
    this.far.mesh.geometry.attributes.position.array.forEach((v, i, a) => {
      if (i % 3 === 2) a[i] = v * 0.42;
    });
    this.G.value.set(1, R, 1, [1.7, 1.25, 1][q]);
    // Distância em que a densidade já cabe na malha simples
    this.dn = R * [0.36, 0.40, 0.42][q];
    this.key = null;
  }

  update(cam) {
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
    // Refaz a lista quando a câmera andou ou girou um pouco; a folga nas laterais cobre o que muda até lá
    const L = this.at, k = Math.abs(cx - L[0]) + Math.abs(cy - L[1]) + Math.abs(cz - L[2]) + (Math.abs(e[8] - L[3]) + Math.abs(e[9] - L[4]) + Math.abs(e[10] - L[5])) * 12;
    if (this.key === 1 && k < 0.8) return;
    this.key = 1;
    L[0] = cx;
    L[1] = cy;
    L[2] = cz;
    L[3] = e[8];
    L[4] = e[9];
    L[5] = e[10];
    this.pm.multiplyMatrices(cam.projectionMatrix, _i.copy(cam.matrixWorld).invert());
    this.fr.setFromProjectionMatrix(this.pm);
    const R = this.R, N = this.near, F = this.far, ok = this.ok, pl = this.fr.planes;
    N.n = F.n = 0;
    if (!this.off && cy - this.w.heightAt(cx, cz) < R) {
      const i0 = Math.floor((cx - R + HALF) / T), i1 = Math.floor((cx + R + HALF) / T), j0 = Math.floor((cz - R + HALF) / T), j1 = Math.floor((cz + R + HALF) / T);
      for (let j = Math.max(0, j0); j <= Math.min(Q - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(Q - 1, i1); i++) {
        if (!ok[j * Q + i]) continue;
        const x = -HALF + i * T, z = -HALF + j * T, mx = x + T / 2, mz = z + T / 2;
        const dx = Math.max(x - cx, 0, cx - x - T), dz = Math.max(z - cz, 0, cz - z - T), d = Math.hypot(dx, dz);
        if (d > R) continue;
        const y = this.w.heightAt(mx, mz);
        let out = false;
        for (let p = 0; p < 4 && !out; p++) out = pl[p].normal.x * mx + pl[p].normal.y * y + pl[p].normal.z * mz + pl[p].constant < -5.6;
        if (out) continue;
        const L = d < this.dn ? N : F;
        if (L.n >= L.max) continue;
        const o = L.n++ * 3, h = Math.imul(i * 374761393 + j * 668265263, 1274126177) >>> 0;
        L.a.array[o] = x;
        L.a.array[o + 1] = z;
        L.a.array[o + 2] = (h & 1023) / 1024;
      }
    }
    for (const L of [N, F]) {
      L.mesh.geometry.instanceCount = L.n;
      L.mesh.visible = L.n > 0;
      L.a.clearUpdateRanges();
      L.a.addUpdateRange(0, L.n * 3);
      L.a.needsUpdate = true;
    }
  }
}
const _i = new Matrix4();
