// Balão de ar quente da ilha: cesto de vime, quatro varas até o aro da boca, fogareiro de sucata com fole de couro e um pano enorme de retalhos.
// O pano muda de forma de verdade: estendido no chão, enchendo deitado, em pé e murchando. Quem recalcula é a classe Pano.
import { DoubleSide, Sphere, Vector3 } from 'three';
import { Geo } from '../utils/geo.js';
import { propMat } from '../render/materials.js';
import { L, COR, FIBRA, TAU, HALF, srgb, mix, cl, ss, cx, barra, tubo, eixo, amarra, vara } from './kit.js';
import { PANO, RUBRO } from './models-ar.js';

// piso e beira: altura do chão e da borda do cesto. meia: meia largura. boca: altura e raio do aro. fogo: onde a chama nasce. fole e puxador: de onde descem as cordas
export const BALAO = { piso: 0.085, beira: 1.04, meia: 0.565, boca: [3.10, 0.80], R: 4.0, topo: 12.38, fogo: [0, 2.34, 0], fole: [-0.34, 2.115, 0.02], furo: 0.90, gomos: 12, lados: 4, faixas: 10 };
const NU = BALAO.gomos * BALAO.lados, NV = BALAO.faixas * 2, OLIVA = srgb(0x6f6b42), CREME = srgb(0xe2d6b4), AZUL = srgb(0x4b6676);

// ---- Perfil do pano, da boca ao topo: raio e altura, medidos pelo comprimento do pano ----
const PERFIL = [[0.80, 3.10], [1.16, 3.62], [1.84, 4.62], [2.70, 5.95], [3.44, 7.25], [3.88, 8.45], [4.0, 9.35], [3.84, 10.30], [3.34, 11.20], [2.50, 11.86], [1.45, 12.22], [0.70, 12.35], [0.0, 12.38]];
const FINO = [];
for (let i = 0; i < PERFIL.length - 1; i++) {
  const p = (k) => PERFIL[Math.min(PERFIL.length - 1, Math.max(0, k))], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  for (let j = 0; j < 8; j++) {
    const t = j / 8, q = [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    FINO.push([Math.max(0, q[0]), q[1], FINO.length ? FINO[FINO.length - 1][2] + Math.hypot(q[0] - FINO[FINO.length - 1][0], q[1] - FINO[FINO.length - 1][1]) : 0]);
  }
}
FINO.push([0, BALAO.topo, FINO[FINO.length - 1][2] + 0.09]);
const INTEIRO = FINO[FINO.length - 1][2];
export function perfil(v) {
  const s = cl(v) * INTEIRO;
  let i = 1;
  while (i < FINO.length - 1 && FINO[i][2] < s) i++;
  const a = FINO[i - 1], b = FINO[i], t = (s - a[2]) / (b[2] - a[2] || 1);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), s];
}
// Um anel por linha da malha
const ANEIS = Array.from({ length: NV + 1 }, (_, j) => perfil((j / NV) * BALAO.furo)), ALTO = BALAO.topo - BALAO.boca[0];
// Entre uma costura e outra o pano infla
const GOMO = Array.from({ length: NU + 1 }, (_, i) => 0.975 + 0.050 * Math.sin((Math.PI * (i % BALAO.lados)) / BALAO.lados) ** 0.8);
const SEN = Array.from({ length: NU + 1 }, (_, i) => Math.sin((i / NU) * TAU)), COS = Array.from({ length: NU + 1 }, (_, i) => Math.cos((i / NU) * TAU));
const ruga = (i, h, k) => Math.sin(i * 1.31 + h * 1.7 + k) * 0.5 + Math.sin(i * 2.57 - h * 2.9 + k * 3) * 0.3 + Math.sin(i * 0.52 + h * 4.1) * 0.2;

// Forma do pano. cheio: quanto ar há; empe: 0 deitado, 1 em pé; vira: para que lado ele deita (0 é para trás); chao(x, z): altura do chão no referencial do balão
// P e N: posições e normais da grade de (NU+1) × (NV+1). Devolve onde fica o furo do topo, para a tampa acompanhar
export function forma(P, N, cheio, empe, vira = 0, chao = null) {
  const c = cl(cheio), e = cl(empe), W = NU + 1, sv = Math.sin(vira), cv = Math.cos(vira), deitado = 1 - e, mole = (1 - c) * deitado, nivel = 1.12 - c * 1.35, F = { x: 0, y: 0, z: 0, a: 0, r: 0, b: 0 };
  let y = BALAO.boca[0], z = 0, ang = 0, yL = y;
  for (let j = 0; j <= NV; j++) {
    const [r, h0, s0] = ANEIS[j], h = h0 - BALAO.boca[0], w = ss(0.0, 1.5, h), t = h / ALTO;
    // Deitado: achatado quando vazio, redondo quando cheio. Em pé: o ar quente fica em cima e a parte de baixo afina
    const cheia = mix(0.24 + 0.30 * t, 1, ss(nivel - 0.20, nivel + 0.22, t)), la = mix(1, mix(1.16, 1.0, c), w), ve = mix(1, mix(0.035, 0.97, c ** 0.85), w), A = r * mix(la, mix(1, cheia, w), e), B = r * mix(ve, mix(1, cheia, w), e);
    if (j) {
      const q = ANEIS[j - 1], dh = mix(s0 - q[2], h0 - q[1], Math.max(c, e)), pousa = mix(BALAO.boca[0], B + 0.05 + 0.10 * (1 - c), ss(0, 2.0 + 1.6 * c, h)), dy = Math.max(-dh * 0.94, Math.min(dh * 0.94, pousa - yL));
      yL += dy;
      const lado = Math.asin(cl(dy / dh, -1, 1));
      ang = mix(lado, HALF, e);
      y += Math.sin(ang) * dh;
      z -= Math.cos(ang) * dh;
    } else ang = mix(-0.5, HALF, e);
    const sa = Math.sin(ang), ca = Math.cos(ang);
    for (let i = 0; i <= NU; i++) {
      const g = mix(1, GOMO[i], w * (0.35 + 0.65 * c)), k = 1 + (1 - c) * 0.10 * w * ruga(i, h, 0.7) * (0.3 + 0.7 * deitado) + (1 - c) * e * 0.12 * w * Math.sin(i * 1.57 + h), a = A * SEN[i] * g * k, b = B * COS[i] * g * k;
      let X = a, Y = y + ca * b, Z = z + sa * b;
      // Dobras do pano jogado no chão
      if (mole > 0.01) Y += mole * w * (0.13 + 0.16 * ruga(i, h, 2.1)) * (0.35 + 0.65 * Math.max(0, COS[i]));
      if (sv) {
        const q = X;
        X = q * cv + Z * sv;
        Z = Z * cv - q * sv;
      }
      if (w > 0.02 && deitado > 0.02) {
        const f = (chao ? chao(X, Z) : 0) + 0.045 + 0.05 * mole * (0.5 + 0.5 * COS[i]) + 0.012 * (0.5 + 0.5 * SEN[i]);
        if (Y < f) Y = f + (Y - f) * 0.02;
      }
      const o = (j * W + i) * 3;
      P[o] = X;
      P[o + 1] = Y;
      P[o + 2] = Z;
    }
    if (j === NV) {
      F.x = z * sv;
      F.y = y;
      F.z = z * cv;
      F.a = ang;
      F.r = A;
      F.b = B;
    }
  }
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const o = (j * W + i) * 3, l = (j * W + (i ? i - 1 : NU - 1)) * 3, d = (j * W + (i < NU ? i + 1 : 1)) * 3, b = (Math.max(0, j - 1) * W + i) * 3, t = (Math.min(NV, j + 1) * W + i) * 3;
    const ax = P[d] - P[l], ay = P[d + 1] - P[l + 1], az = P[d + 2] - P[l + 2], bx = P[t] - P[b], by = P[t + 1] - P[b + 1], bz = P[t + 2] - P[b + 2];
    const x = ay * bz - az * by, yy = az * bx - ax * bz, zz = ax * by - ay * bx, m = Math.hypot(x, yy, zz) || 1;
    N[o] = x / m;
    N[o + 1] = yy / m;
    N[o + 2] = zz / m;
  }
  return F;
}

// ---- Retalhos: cada pano tem vértices próprios, presos a pontos da grade ----
// MAPA: por vértice, coluna, linha, quanto anda para o lado e quanto sai da superfície
const MAPA = [];
const ZIG = [0, 1, 2, 1];
function cor(k, f) {
  const z = f - ZIG[k % 4];
  if (z === 3) return RUBRO;
  if (z === 4) return AZUL;
  if (f === 9) return k % 2 ? RUBRO : CREME;
  return f < 1 ? PANO[3] : [CREME, PANO[0], PANO[2], PANO[4], CREME, PANO[2], PANO[0]][(k * 5 + f * 3) % 7];
}
export function balaoPano() {
  const g = new Geo(), P = new Float32Array((NU + 1) * (NV + 1) * 3), N = new Float32Array(P.length), W = NU + 1, n = BALAO.lados;
  forma(P, N, 1, 1);
  MAPA.length = 0;
  const em = (col, lin, lado, fora) => {
    const i = Math.floor(col), j = Math.floor(lin), fu = col - i, fv = lin - j, at = (A, k) => {
      const v = (a, b) => A[(Math.min(NV, j + b) * W + Math.min(NU, i + a)) * 3 + k];
      return mix(mix(v(0, 0), v(1, 0), fu), mix(v(0, 1), v(1, 1), fu), fv);
    };
    return ponto(at, lado, fora);
  };
  const ponto = (at, lado, fora) => {
    const q = [at(P, 0), at(P, 1), at(P, 2)], m = [at(N, 0), at(N, 1), at(N, 2)], l = Math.hypot(m[2], m[0]) || 1;
    return { p: [q[0] + (m[2] / l) * lado + m[0] * fora, q[1] + m[1] * fora, q[2] - (m[0] / l) * lado + m[2] * fora], m };
  };
  const pedaco = (nu, nv, f, o) => {
    const M = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) M.push(f(i / nu, j / nv));
    let q = 0;
    g.sheet(nu, nv, () => em(...M[q++]).p, { ...o, normal: (_, __, u, v) => em(...M[Math.round(v * nv) * (nu + 1) + Math.round(u * nu)]).m });
    MAPA.push(...M);
  };
  for (let k = 0; k < BALAO.gomos; k++) for (let f = 0; f < BALAO.faixas; f++) {
    const tom = 0.93 + 0.14 * (((k * 13 + f * 29) % 7) / 6), u = k * 1.7, v = f * 1.9;
    g.set(cor(k, f).map((x) => x * tom), L.CANVAS, 1);
    pedaco(n, 2, (a, b) => [k * n + a * n, f * 2 + b * 2, 0, 0], { rect: [u, v, u + 3.6, v + 2.6], ao: (a, b) => 0.74 + 0.26 * Math.min(1, 3.2 * Math.min(a, 1 - a) + 0.25) * Math.min(1, 4 * Math.min(b, 1 - b) + 0.45) });
  }
  // Fitas de carga: a corda chata que segue cada costura, do aro da boca ao topo
  g.set(COR.corda.map((x) => x * 0.86), L.ROPE, 1);
  for (let k = 0; k < BALAO.gomos; k++) pedaco(1, NV, (a, b) => [k * n, b * NV, (a - 0.5) * 0.075, 0.016], { rect: [0, 0, 0.5, 26] });
  // Remendos costurados por cima
  for (const [k, f, w, h, c] of [[1.3, 4.4, 0.55, 0.9, OLIVA], [4.55, 11.2, 0.42, 0.8, PANO[3]], [7.2, 13.1, 0.5, 1.1, PANO[1]], [9.5, 3.6, 0.45, 0.8, AZUL], [10.6, 13.2, 0.4, 0.9, PANO[1]], [3.2, 2.3, 0.6, 0.8, RUBRO]]) {
    g.set(c, L.CLOTH, 1);
    pedaco(2, 2, (a, b) => [(k + a * w) * n, f + b * h, 0, 0.022], { rect: [0, 0, 2, 2], ao: (a, b) => (a === 0.5 && b === 0.5 ? 1 : 0.72) });
  }
  return g;
}
// Tampa do topo: puxada pela corda, desce e deixa o ar quente sair
export function balaoTampa() {
  const g = new Geo(), y0 = perfil(BALAO.furo)[1], n = 5, R = perfil(BALAO.furo - 0.010);
  for (let k = 0; k < BALAO.gomos; k++) {
    g.set(k % 2 ? CREME : RUBRO, L.CANVAS, 1);
    g.sheet(4, n, (a, b) => {
      const q = b ? perfil(mix(BALAO.furo - 0.010, 1, b)) : R, f = ((k + a) / BALAO.gomos) * TAU;
      return [Math.sin(f) * q[0] * 0.978, q[1] - y0 - 0.06, Math.cos(f) * q[0] * 0.978];
    }, { rect: [k, 0, k + 1, 2.4], ao: (a) => 0.78 + 0.22 * Math.sin(Math.PI * a) ** 0.5 });
  }
  return g;
}
export const FURO = perfil(BALAO.furo);

// Material do pano: o sol atravessa de dia e, com o fogo aceso, ele brilha por dentro
export function panoMat() {
  const u = { uFogo: { value: 0 } };
  const m = propMat({
    uniforms: u, side: DoubleSide, varyings: 'varying float vBoca;\n', fpars: 'uniform float uFogo;',
    vert: `vBoca = length(pos - vec3(0.0, ${BALAO.boca[0].toFixed(2)}, 0.0)); wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);`,
    frag: /* glsl */ `
      s.sss = 0.85; s.sssCol = s.alb * s.alb * 1.5 + s.alb * 0.15; s.wrap = 0.18; s.rough = 0.95;
      float fg = uFogo * (0.10 + 1.5 * exp(-vBoca * 0.36)) * (gl_FrontFacing ? 0.62 : 1.0);
      s.emis += s.alb * vec3(1.0, 0.46, 0.15) * fg * (0.7 + 0.3 * s.ao);`,
  });
  m.name = 'pano-balao';
  m.userData.u = u;
  return m;
}

// Pano de um balão no mundo: cópia própria da malha, refeita só enquanto a forma muda
export class Pano {
  constructor(malha, tampa) {
    this.malha = malha;
    this.tampa = tampa;
    this.modelo = malha.geometry;
    this.geo = malha.geometry.clone();
    this.geo.boundingSphere = new Sphere(new Vector3(0, 6, 0), 14);
    malha.geometry = this.geo;
    malha.material = this.mat = panoMat();
    tampa.material = this.mat;
    this.P = new Float32Array((NU + 1) * (NV + 1) * 3);
    this.N = new Float32Array(this.P.length);
    this.c = this.e = this.v = -1;
  }
  poe(cheio, empe, vira, abre, chao) {
    const c = Math.round(cheio * 400) / 400, e = Math.round(empe * 400) / 400;
    if (c !== this.c || e !== this.e || vira !== this.v || chao !== this.chao) {
      this.c = c;
      this.e = e;
      this.v = vira;
      this.chao = chao;
      this.F = forma(this.P, this.N, c, e, vira, chao);
      this.costura();
    }
    // A tampa fica encostada por dentro no furo do topo
    const F = this.F, T = this.tampa, d = abre * 0.62;
    T.rotation.set(-(HALF - F.a), vira, 0, 'YXZ');
    T.position.set(F.x, F.y, F.z);
    T.translateY(-d - (1 - c) * 0.14); // murcho, as costuras afundam e a tampa vai junto
    T.scale.set(F.r / FURO[0], Math.max(0.15, c), Math.max(0.05, F.b / FURO[0]));
  }
  costura() {
    const { P, N, geo } = this, A = geo.attributes.position, B = geo.attributes.normal, p = A.array, m = B.array, W = NU + 1;
    for (let k = 0; k < MAPA.length; k++) {
      const [col, lin, lado, fora] = MAPA[k], i = Math.floor(col), j = Math.floor(lin), fu = col - i, fv = lin - j, o = (j * W + i) * 3, t = k * 3;
      let x = P[o], y = P[o + 1], z = P[o + 2], nx = N[o], ny = N[o + 1], nz = N[o + 2];
      if (fu || fv) {
        const a = o + (i < NU ? 3 : 0), b = o + (j < NV ? W * 3 : 0), c = b + a - o, w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv;
        x = x * w0 + P[a] * w1 + P[b] * w2 + P[c] * w3;
        y = y * w0 + P[a + 1] * w1 + P[b + 1] * w2 + P[c + 1] * w3;
        z = z * w0 + P[a + 2] * w1 + P[b + 2] * w2 + P[c + 2] * w3;
        nx = nx * w0 + N[a] * w1 + N[b] * w2 + N[c] * w3;
        ny = ny * w0 + N[a + 1] * w1 + N[b + 1] * w2 + N[c + 1] * w3;
        nz = nz * w0 + N[a + 2] * w1 + N[b + 2] * w2 + N[c + 2] * w3;
      }
      if (lado || fora) {
        // Para o lado: na direção da coluna vizinha
        const a = o + (i < NU ? 3 : -3), s = i < NU ? 1 : -1, dx = (P[a] - P[o]) * s, dy = (P[a + 1] - P[o + 1]) * s, dz = (P[a + 2] - P[o + 2]) * s, l = Math.hypot(dx, dy, dz) || 1;
        x += (dx / l) * lado + nx * fora;
        y += (dy / l) * lado + ny * fora;
        z += (dz / l) * lado + nz * fora;
      }
      p[t] = x;
      p[t + 1] = y;
      p[t + 2] = z;
      m[t] = nx;
      m[t + 1] = ny;
      m[t + 2] = nz;
    }
    A.needsUpdate = B.needsUpdate = true;
  }
  larga() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ---- Cesto e fogareiro ----
// Quadrado de cantos redondos
const canto = (f, s) => {
  const c = Math.abs(Math.cos(f)), d = Math.abs(Math.sin(f)), r = s / (c ** 5 + d ** 5) ** 0.2;
  return [Math.sin(f) * r, Math.cos(f) * r];
};
// Distância do centro à borda do cesto numa direção
export const borda = (f) => Math.hypot(...canto(f, BALAO.meia));
const volta = (y, s, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
  const q = canto((i / n) * TAU, s);
  return [q[0], y, q[1]];
});
// Vara do canto do cesto ao aro da boca
export const mastro = (y) => mix(0.425, 0.566, (y - 0.09) / (BALAO.boca[0] - 0.09));
export function balaoCorpo() {
  const g = new Geo(), B = BALAO, H = B.beira - 0.02, s = (v) => mix(0.505, B.meia, v) + 0.016 * Math.sin(Math.PI * v);
  // Parede de vime, por fora e por dentro
  const parede = (d, sinal) => g.sheet(48, 6, (u, v) => {
    const q = canto(sinal * u * TAU, s(v) - d);
    return [q[0], mix(0.055, H, v), q[1]];
  }, { rect: [0, 0, 15, 5.2], ao: (u, v) => (sinal > 0 ? 0.72 + 0.28 * ss(0, 0.25, v) : 0.42 + 0.50 * v) });
  g.set(srgb(0xb08a55), L.WICKER, 1);
  parede(0, 1);
  parede(0.032, -1);
  // Hastes de pé, cintas trançadas e barra de couro embaixo
  for (let i = 0; i < 24; i++) {
    const f = ((i + 0.5) / 24) * TAU;
    g.set(COR.bambu.map((v) => v * 0.82), L.CANA, 0.9).tube(Array.from({ length: 5 }, (_, j) => {
      const q = canto(f, s(j / 4) + 0.006);
      return [q[0], mix(0.05, H, j / 4), q[1]];
    }), 0.0085, 5, { us: 0.3, vs: 3 });
  }
  g.set(FIBRA, L.ROPE, 1);
  for (const [y, r] of [[0.36, 0.013], [0.385, 0.011], [0.70, 0.013]]) g.tube(volta(y, s((y - 0.055) / (H - 0.055)) + 0.010), r, 6, { us: 0.5, vs: 5 });
  g.set(COR.couro.map((v) => v * 0.62), L.LEATHER, 1).sheet(48, 2, (u, v) => {
    const q = canto(u * TAU, s(v * 0.15) + 0.010);
    return [q[0], mix(0.05, 0.20, v), q[1]];
  }, { rect: [0, 0, 18, 0.8], ao: (u, v) => 0.6 + 0.4 * v });
  // Borda estofada de couro, costurada com tira
  g.set(COR.couro, L.LEATHER, 1).tube(volta(B.beira - 0.005, B.meia - 0.012, 64), 0.037, 10, { us: 1.1, vs: 5 });
  g.set(COR.couro.map((v) => v * 0.55), L.LEATHER, 1);
  for (let i = 0; i < 36; i++) {
    const f = ((i + 0.5) / 36) * TAU, q = canto(f, B.meia - 0.012), k = Math.atan2(q[0], q[1]);
    g.push(q[0], B.beira - 0.005, q[1], 0, k, 0.35).tube(Array.from({ length: 9 }, (_, j) => [0, Math.cos((j / 8) * TAU) * 0.0385, Math.sin((j / 8) * TAU) * 0.0385]), 0.0035, 4, { us: 0.3, vs: 2 }).pop();
  }
  // Piso de tábuas e patins
  g.set(COR.madeira, L.GRAIN, 1);
  for (let i = 0; i < 6; i++) cx(g, (i - 2.5) * 0.163, B.piso - 0.014, 0, 0.157, 0.026, i === 0 || i === 5 ? 0.80 : 0.96, { bevel: 0.004, us: 1.4 });
  g.set(COR.escura, L.GRAIN, 1);
  for (const x of [0.33, -0.33]) cx(g, x, 0.026, 0, 0.075, 0.052, 1.12, { bevel: 0.012, us: 1.6 });
  // Alças de corda
  for (let i = 0; i < 4; i++) {
    g.push(0, 0, 0, 0, (i / 4) * TAU, 0).set(COR.corda, L.ROPE, 1);
    const z = s(0.66) + 0.016;
    g.tube(Array.from({ length: 9 }, (_, j) => {
      const t = j / 8, a = Math.PI * t;
      return [0.10 * Math.cos(a), 0.74 - 0.10 * Math.sin(a) ** 0.8, z + 0.028 * Math.sin(a)];
    }), 0.0085, 6, { us: 0.5, vs: 6, cap0: true, cap1: true }).pop();
  }
  // Quatro varas do cesto à boca, forradas de couro na altura das mãos
  const y1 = B.boca[0];
  for (const a of [1, -1]) for (const b of [1, -1]) {
    const m = (y) => [a * mastro(y), y, b * mastro(y)];
    vara(g, m(0.09), m(y1 + 0.05), 0.024, { no: 0.36, seg: 8 });
    g.set(COR.couro, L.LEATHER, 1).tube([m(1.10), m(1.32), m(1.54)], 0.030, 8, { us: 0.8, vs: 5 });
    for (const y of [0.98, 1.10, 1.54]) amarra(g, ...m(y), y < 1 ? 0.034 : 0.033, { n: y < 1 ? 5 : 3 });
    amarra(g, ...m(y1), 0.034, { n: 5, rx: 0.9, ry: Math.atan2(a, b) });
    amarra(g, ...m(2.16), 0.040, { n: 5, rx: 0.8, ry: Math.atan2(a, b) });
  }
  // Aro da boca: duas canas curvadas e amarradas
  g.set(COR.bambu, L.CANA, 0.85);
  for (const [r, y] of [[B.boca[1], y1], [B.boca[1] - 0.022, y1 - 0.028]]) g.tube(Array.from({ length: 41 }, (_, i) => [Math.sin((i / 40) * TAU) * r, y, Math.cos((i / 40) * TAU) * r]), 0.0165, 7, { us: 0.4, vs: 2 });
  for (let i = 0; i < 12; i++) {
    const f = (i / 12) * TAU;
    amarra(g, Math.sin(f) * (B.boca[1] - 0.010), y1 - 0.012, Math.cos(f) * (B.boca[1] - 0.010), 0.030, { n: 3, rz: HALF, ry: f });
  }
  // Quadro do fogareiro
  const q = mastro(2.16);
  for (const k of [1, -1]) {
    vara(g, [-q - 0.07, 2.145, k * q], [q + 0.07, 2.145, k * q], 0.019, { no: 0.3, seg: 7 });
    vara(g, [k * q, 2.178, -q - 0.07], [k * q, 2.178, q + 0.07], 0.019, { no: 0.3, seg: 7 });
    g.set(COR.escuro, L.RUST, 0.75, 0.6);
    barra(g, [-q, 2.172, k * 0.105], [q, 2.172, k * 0.105], 0.0095, { seg: 7 });
  }
  // Panela de ferro furada, feita de sucata
  g.set(COR.ferrugem, L.RUST, 0.82, 0.55).push(0, 2.185, 0);
  g.lathe([[0.001, 0, 0.6], [0.125, 0.002, 0.7], [0.196, 0.062], [0.222, 0.165], [0.236, 0.172], [0.236, 0.184], [0.214, 0.184], [0.186, 0.070, 0.6], [0.120, 0.016, 0.45], [0.001, 0.014, 0.4]], 20, { us: 3, vs: 6 }).pop();
  // Lenha queimando dentro
  for (const [x, z, a, k] of [[0.03, 0.05, 0.5, 0], [-0.04, -0.04, -0.7, 0.03], [0.02, -0.02, 1.6, 0.06]]) {
    g.set([0.035, 0.028, 0.024], L.BARK, 1);
    barra(g, [x - Math.sin(a) * 0.15, 2.285 + k, z - Math.cos(a) * 0.15], [x + Math.sin(a) * 0.15, 2.300 + k, z + Math.cos(a) * 0.15], 0.026, { seg: 7 });
  }
  // Saia de chapa em volta da chama: pedaço da fuselagem do voo 417, com a faixa azul
  for (const [c, a, b, l] of [[srgb(0xdfe2e0), 0, 0.62, L.PAINT], [srgb(0x2d5d86), 0.62, 0.80, L.PAINT], [srgb(0xdfe2e0), 0.80, 1, L.PAINT]]) for (const f of [0, 1]) {
    g.set(f ? c.map((v) => v * 0.35) : c, l, 0.55, 0.25).sheet(22, 1, (u, v) => {
      const t = f ? 1 - u : u, h = mix(a, b, v), r = mix(0.345, 0.262, h) - f * 0.004, w = t * TAU;
      return [Math.sin(w) * r, 2.515 + h * 0.30, Math.cos(w) * r];
    }, { rect: [0, a * 1.2, 7, b * 1.2], ao: () => (f ? 0.7 : 0.95) });
  }
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) barra(g.set(COR.escuro, L.RUST, 0.75, 0.6), [a * 0.212, 2.18, b * 0.105], [a * 0.225, 2.60, b * 0.225], 0.007, { seg: 6 });
  // Tábua de cima do fole e o bico que sopra na brasa
  const F = B.fole;
  g.set(COR.madeira, L.GRAIN, 1);
  cx(g, F[0], F[1] + 0.012, F[2], 0.19, 0.020, 0.27, { bevel: 0.006, us: 2.4 });
  g.set(COR.ferrugem, L.RUST, 0.8, 0.6);
  tubo(g, [[F[0] + 0.06, F[1] + 0.02, F[2]], [F[0] + 0.13, F[1] + 0.045, F[2] * 0.6], [-0.150, 2.215, 0]], 0.014, { n: 8, seg: 7 });
  amarra(g, F[0] - 0.02, F[1] + 0.03, F[2] - 0.10, 0.024, { n: 3, rz: HALF });
  amarra(g, F[0] - 0.02, F[1] + 0.03, F[2] + 0.10, 0.024, { n: 3, rz: HALF });
  return g;
}
// Parte de baixo do fole: couro sanfonado e a tábua que sobe e desce. Origem na tábua de cima, uma unidade de altura
export function balaoFole() {
  const g = new Geo();
  g.set(COR.couro.map((v) => v * 0.8), L.LEATHER, 1).sheet(24, 12, (u, v) => {
    const f = u * TAU, k = 1 - 0.16 * Math.abs(Math.sin(v * Math.PI * 4)), c = Math.abs(Math.cos(f)) ** 4, d = Math.abs(Math.sin(f)) ** 4, r = 1 / (c + d) ** 0.25;
    return [Math.sin(f) * r * 0.082 * k, -v, Math.cos(f) * r * 0.122 * k];
  }, { rect: [0, 0, 4, 2], vira: true, normal: (p) => {
    const l = Math.hypot(p[0], p[2]) || 1;
    return [p[0] / l, 0, p[2] / l];
  }, ao: (u, v) => 0.55 + 0.45 * Math.abs(Math.cos(v * Math.PI * 4)) });
  g.set(COR.madeira, L.GRAIN, 1);
  g.push(0, -1, 0);
  cx(g, 0, -0.03, 0, 0.18, 0.10, 0.26, { bevel: 0.01, us: 2.4 });
  return g.pop();
}
// Brasa: o que acende na panela e nos furos dela
export function balaoBrasa() {
  const g = new Geo();
  g.set([1.0, 0.30, 0.06], L.ROCK, 1, 0, 3.2).push(0, 2.262, 0);
  g.lathe([[0.001, 0.034], [0.07, 0.030], [0.13, 0.012], [0.176, 0]], 14, { us: 2, vs: 2 }).pop();
  for (let i = 0; i < 10; i++) {
    const f = (i / 10) * TAU, r = 0.212;
    g.set([1.0, 0.36, 0.08], L.ROCK, 1, 0, 2.4).push(Math.sin(f) * r, 2.292, Math.cos(f) * r, 0, f, 0);
    g.sheet(4, 2, (u, v) => [Math.cos(u * TAU) * 0.013 * v, Math.sin(u * TAU) * 0.013 * v, 0.004], { normal: () => [0, 0, 1], vira: true }).pop();
  }
  return g;
}
// Um pau de lenha, deitado ao longo de z
export function balaoLenha() {
  const g = new Geo();
  g.set(COR.casca, L.BARK, 1).tube([[0, 0, -0.25], [0.004, 0.003, 0], [0, 0, 0.25]], 0.046, 9, { us: 1, vs: 2.4 });
  g.set(CREME.map((v) => v * 0.8), L.RINGS, 1);
  for (const s of [1, -1]) g.push(0, 0, s * 0.25, s > 0 ? HALF : -HALF, 0, 0).lathe([[0.046, 0], [0.001, 0.002]], 9, { us: 0.5, vs: 0.5 }).pop();
  return g;
}
// Leque de remar: cabo de bambu e pá de pano esticado num arco. Origem na mão de baixo, cabo para cima (+y), pá para baixo
export const LEQUE = { cima: 0.52, baixo: -0.62, pa: 0.66 };
export function balaoLeque() {
  const g = new Geo(), K = LEQUE;
  vara(g, [0, K.cima + 0.06, 0], [0, K.baixo - K.pa * 0.96, 0], 0.0165, { no: 0.32, seg: 7 });
  const f = (u, v) => {
    const y = K.baixo - v * K.pa, w = 0.235 * Math.sin(Math.PI * (0.10 + 0.82 * v)) ** 0.62;
    return [(u * 2 - 1) * w, y, 0.05 * (1 - (u * 2 - 1) ** 2) * Math.sin(Math.PI * v)];
  };
  g.set(PANO[1], L.CANVAS, 1).sheet(8, 8, f, { two: true, rect: [0, 0, 1.6, 2.2], ao: (u) => 0.8 + 0.2 * Math.sin(Math.PI * u) });
  g.set(COR.bambu, L.CANA, 0.85).tube([...Array.from({ length: 11 }, (_, i) => f(0, i / 10)), ...Array.from({ length: 11 }, (_, i) => f(1, 1 - i / 10))], 0.009, 6, { us: 0.4, vs: 2, cap0: true, cap1: true });
  for (const y of [K.baixo + 0.01, K.baixo - K.pa * 0.93]) amarra(g, 0, y, 0, 0.024, { n: 4 });
  g.set(COR.couro, L.LEATHER, 1);
  for (const y of [K.cima - 0.02, 0]) g.push(0, y, 0).cyl(0.0205, 0.0205, 0.13, 9).pop();
  return g;
}
// Estaca que prende a corda no chão, e o rolo de corda pendurado no cesto
export function balaoEstaca() {
  const g = new Geo();
  g.push(0, 0, 0, 0.32, 0, 0).set(COR.escura, L.GRAIN, 1).tube([[0, 0.30, 0], [0, 0.0, 0], [0, -0.24, 0], [0, -0.36, 0]], [0.028, 0.030, 0.024, 0.004], 8, { cap0: true, us: 0.6, vs: 2 });
  amarra(g, 0, 0.17, 0, 0.034, { n: 5 });
  return g.pop();
}
export function balaoRolo() {
  const g = new Geo();
  g.set(COR.corda, L.ROPE, 1).tube(Array.from({ length: 97 }, (_, i) => {
    const f = (i / 96) * TAU * 6, k = i / 96;
    return [Math.sin(f) * (0.115 + 0.012 * Math.sin(i * 0.9)), Math.cos(f) * (0.155 + 0.010 * Math.cos(i * 1.3)), 0.012 + 0.034 * Math.abs(Math.sin(k * 9)) + (i % 7) * 0.002];
  }), 0.0085, 6, { us: 0.5, vs: 6, cap0: true, cap1: true });
  eixo(g.set(COR.escura, L.GRAIN, 1).push(0, 0.150, 0, 0, HALF, 0), 0, 0, 0, 0.016, 0.10, 8).pop();
  return g;
}
