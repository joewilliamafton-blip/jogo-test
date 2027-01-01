// Arco de caça e flecha. O arco é esculpido reto e depois vergado: a mesma conta dá a forma em repouso, a puxada e a vibração.
// Referência: arcos de uma peça só (seção em D, mais grossa no punho), corda torcida presa em entalhes, flecha de ponta lascada com três penas.
// Origem no punho, +y = lâmina de cima, +z = para onde a flecha vai. A corda fica do lado de quem atira (-z).
import { BufferAttribute } from 'three';
import { Geo, srgb } from '../utils/geo.js';
import { Vector3 } from 'three';
import { LAYER as L } from '../render/layers.js';
import { TINTA as T, lascada, cabo, voltas, betume, no, punho, tira, sorte } from './craft-geo.js';

// H: meia altura  M: meio punho rígido  F0/F1: quanto a ponta vira em repouso e na puxada inteira (rad)
const H = 0.745, M = 0.08, F0 = 0.5, F1 = 1.20, LAM = H - M, FIO = H - 0.02;
// Flecha: origem no meio da haste. rabo: encaixe da corda; ponta: bico da pedra
export const FLECHA = { rabo: -0.383, ponta: 0.407 };
// Altura da flecha na corda e distância da palma até a dobra dos dedos que a seguram
export const NOCK = 0.066, GANCHO = 0.052;

// Lâmina com curva por igual: ponto que estava em (y, z) no arco reto
const verga = (y, z, F, o) => {
  const a = Math.abs(y), q = y < 0 ? -1 : 1;
  if (a <= M) {
    o[0] = y;
    o[1] = z;
    return 0;
  }
  const f = (F * (a - M)) / LAM, r = LAM / F;
  o[0] = q * (M + r * Math.sin(f) + z * Math.sin(f));
  o[1] = -r * (1 - Math.cos(f)) + z * Math.cos(f);
  return f * q;
};
const _o = [0, 0];
const ponta = (F) => {
  verga(FIO, -0.004, F, _o);
  return [_o[0], _o[1]];
};
// Meia corda não estica: a distância até o punho sai do quanto o arco vergou, e o contrário também
const MEIA = ponta(F0)[0], N = 32;
const dist = (F) => {
  const [y, z] = ponta(F);
  return -z + Math.sqrt(Math.max(0, MEIA * MEIA - y * y));
};
const TAB = Array.from({ length: N + 1 }, (_, i) => dist(F0 + ((F1 - F0) * i) / N));
export const REPOUSO = TAB[0], PUXADA = TAB[N];
const flexao = (D) => {
  if (D <= REPOUSO) return F0;
  let i = 0;
  while (i < N - 1 && TAB[i + 1] < D) i++;
  return F0 + ((F1 - F0) * (i + Math.min(1, (D - TAB[i]) / (TAB[i + 1] - TAB[i])))) / N;
};

const ANEIS = [-1, -0.94, -0.6, -0.3, -0.085, -0.08, 0, 0.08, 0.085, 0.3, 0.6, 0.94, 1], GOMOS = 5;
const grosso = (u) => (Math.abs(u) <= 0.08 ? 0.0031 : Math.abs(u) > 0.9 ? 0.0028 : 0.0021);
function reto() {
  const g = new Geo();
  // Vara tirada de um galho longo: estreita e alta no punho, larga e fina nas lâminas
  const p = [];
  for (const [y, rx, rz] of [[0, 0.0142, 0.0178], [0.05, 0.0144, 0.0172], [0.095, 0.0172, 0.0140], [0.18, 0.0190, 0.0120], [0.33, 0.0175, 0.0107], [0.48, 0.0146, 0.0095], [0.63, 0.0108, 0.0081], [0.71, 0.0082, 0.0070], [H, 0.0062, 0.0060]]) {
    p.push([0, y, 0, rx, rz]);
    if (y) p.unshift([0, -y, 0, rx, rz]);
  }
  cabo(g, p, { seed: 61, n: 45, seg: 9, us: 1, vs: 1.5, tosco: 0.022, col: T.nogueira, tint: (t, q) => 1.02 + 0.26 * Math.max(0, Math.sin(q)) - 0.14 * Math.max(0, -Math.sin(q)) + 0.06 * Math.sin(t * 57) });
  // Pontas queimadas no fogo e entalhes por onde a corda entra
  for (const s of [1, -1]) {
    cabo(g, [[0, s * (H - 0.034), 0, 0.0090, 0.0077], [0, s * (H - 0.012), 0, 0.0076, 0.0070], [0, s * (H + 0.012), 0.001, 0.0048, 0.0050]].sort((a, b) => a[1] - b[1]), { seed: 64 + s, n: 7, seg: 8, col: srgb(0x35261b) });
    voltas(g, { y0: s * FIO - 0.007, y1: s * FIO + 0.007, n: 4, rx: 0.0088, rz: 0.0080, w: 0.0036, t: 0.0014, col: T.tendao, seed: 66 + s, layer: L.ROPE });
    // Tendão que segura a lâmina onde ela trabalha mais
    voltas(g, { y0: s * 0.128, y1: s * 0.150, n: 5, rx: 0.0182, rz: 0.0126, w: 0.0048, t: 0.0013, col: T.tendao, seed: 68 + s });
    voltas(g, { y0: s * 0.442, y1: s * 0.458, n: 4, rx: 0.0152, rz: 0.0097, w: 0.0044, t: 0.0012, col: T.tendao, seed: 70 + s });
  }
  no(g, 0.0155, 0.139, -0.007, 0.0044, { a: 0.6, l: 0.034 });
  punho(g, -0.062, 0.056, (y) => 0.0150 + Math.abs(y) * 0.02, (y) => 0.0186 - Math.abs(y) * 0.03, { seed: 73 });
  // Apoio da flecha: tira de couro dobrada logo acima da mão, do lado de fora
  tira(g, [[0.0165, 0.058, -0.008], [0.0205, 0.060, 0.000], [0.0215, 0.0605, 0.006], [0.0170, 0.058, 0.012]], [[0.4, 1, 0], [0.3, 1, 0], [0.3, 1, 0], [0.4, 1, 0]], 0.010, 0.004, { col: T.couro, layer: L.LEATHER, seed: 5 });
  // Corda por último: a posição dela é refeita a cada puxada
  g.fio = g.count;
  g.set(srgb(0xb9a67e), L.ROPE, 1).tube(ANEIS.map((u) => [0, u * MEIA, -REPOUSO]), 0.0016, GOMOS, { us: 0.5, vs: 26 });
  return g;
}
// p0/n0: arco reto; p/n: destino. D: distância da corda ao punho; x, y: por onde os dedos a seguram
function forma(p0, n0, p, n, fio, D, x = 0, y = 0) {
  const F = flexao(D);
  for (let i = 0; i < fio * 3; i += 3) {
    const f = verga(p0[i + 1], p0[i + 2], F, _o), c = Math.cos(f), s = Math.sin(f);
    p[i] = p0[i];
    p[i + 1] = _o[0];
    p[i + 2] = _o[1];
    n[i] = n0[i];
    n[i + 1] = n0[i + 1] * c + n0[i + 2] * s;
    n[i + 2] = n0[i + 2] * c - n0[i + 1] * s;
  }
  const [ty, tz] = ponta(F), puxa = D > REPOUSO + 0.004;
  ANEIS.forEach((u, k) => {
    const a = Math.abs(u), q = u < 0 ? -1 : 1, r = grosso(u), X = puxa ? x * (1 - a) : 0, Y = q * ty * a + (puxa ? y * (1 - a) : 0), Z = tz * a - D * (1 - a);
    for (let j = 0; j <= GOMOS; j++) {
      const i = (fio + k * (GOMOS + 1) + j) * 3, w = (j / GOMOS) * 6.28319, c = Math.cos(w), s = -Math.sin(w);
      p[i] = X + c * r;
      p[i + 1] = Y;
      p[i + 2] = Z + s * r;
      n[i] = c;
      n[i + 1] = 0;
      n[i + 2] = s;
    }
  });
}

export const ARCOS = {
  arco: () => {
    const g = reto(), p0 = Float64Array.from(g.p), n0 = Float64Array.from(g.n);
    forma(p0, n0, g.p, g.n, g.fio, REPOUSO);
    return g;
  },
  flecha: () => {
    const g = new Geo(), { rabo, ponta: P } = FLECHA, q = P - 0.052;
    cabo(g, [[0, rabo, 0, 0.0046, 0.0046], [0.0007, rabo + 0.05, 0, 0.0040, 0.0040], [-0.0008, 0, 0.0006, 0.0043, 0.0043], [0, q - 0.03, 0, 0.0044, 0.0044], [0, q + 0.008, 0, 0.0034, 0.0044]], { seed: 81, n: 11, seg: 6, tosco: 0.03, p1: false, col: srgb(0xc3a87a), tint: (t) => 0.86 + 0.2 * t });
    // Ponta em folha, com a base amarrada na fenda da haste
    lascada(g, { seed: 83, n: 15, th: 0.0036, cova: 0.42, serra: 0.0009, lente: 1.6, col: srgb(0x857d70), clara: 0.18, out: [[P, 0, 1], [P - 0.014, 0.0062], [P - 0.030, 0.0104], [P - 0.041, 0.0106, 1], [P - 0.045, 0.0048], [P - 0.052, 0.0042], [P - 0.052, -0.0042], [P - 0.045, -0.0048], [P - 0.041, -0.0106, 1], [P - 0.030, -0.0104], [P - 0.014, -0.0062]],
      eixo: [[P - 0.052, 0, 0.8], [P - 0.030, 0, 1], [P - 0.010, 0, 0.5]], ao: (y) => (y < P - 0.042 ? 0.6 : 1) });
    betume(g, P - 0.046, 0.0052, 0.0058, 0.007, { seed: 9 });
    voltas(g, { y0: q - 0.020, y1: q + 0.006, n: 8, rx: 0.0050, rz: 0.0052, w: 0.0034, t: 0.0010, col: T.tendao, seed: 85 });
    // Três penas; a de cor mostra o lado de fora do encaixe
    const y0 = rabo + 0.022, l = 0.112;
    [[0, srgb(0xd9772b)], [2.0944, srgb(0xd8d0be)], [4.1888, srgb(0xd8d0be)]].forEach(([a, c]) => {
      g.push(0, y0, 0, 0, a, 0);
      g.set(c, L.HAIR, 1).sheet(1, 6, (u, v) => [0.0040 + u * 0.0132 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.95) ** 0.72), 0.7), v * l - u * 0.006, u * 0.0016 * Math.sin(v * 5)], { two: true, rect: [0, 0, 0.3, 0.6], tint: (u, v) => (Math.sin(v * 23 + a) > 0.45 ? 0.62 : 1) * (0.84 + 0.16 * u) });
      g.pop();
    });
    voltas(g, { y0: y0 - 0.008, y1: y0 + 0.004, n: 4, rx: 0.0048, rz: 0.0048, w: 0.0032, t: 0.0009, col: T.tendao, seed: 87 });
    voltas(g, { y0: y0 + l - 0.002, y1: y0 + l + 0.012, n: 5, rx: 0.0046, rz: 0.0046, w: 0.0032, t: 0.0009, col: T.tendao, seed: 88 });
    return g;
  },
};

// Aljava: tubo de couro cru costurado, preso ao lado direito da mochila, com as flechas de ponta para baixo.
// Modelada no lugar em que o personagem a veste (espaço do modelo, osso da mochila). rabo: encaixe da flecha mais à mão
const FUNDO = new Vector3(-0.188, 0.880, -0.300), BOCAL = new Vector3(-0.238, 1.372, -0.226);
const EIXO = new Vector3().subVectors(FUNDO, BOCAL).normalize();
export const ALJAVA = { eixo: EIXO, rabo: new Vector3().copy(FUNDO).addScaledVector(EIXO, -0.725) };
let ALJ = null;
export function aljavaGeo() {
  if (ALJ) return ALJ;
  const g = new Geo(), R = sorte(97), P = (t, a = 0, r = 0) => {
    // Ponto na altura t do tubo, ao redor do eixo
    const q = new Vector3().lerpVectors(FUNDO, BOCAL, t);
    return q.addScaledVector(LX, Math.cos(a) * r).addScaledVector(LZ, Math.sin(a) * r).toArray();
  }, LX = new Vector3(1, 0, 0).addScaledVector(EIXO, -EIXO.x).normalize(), LZ = new Vector3().crossVectors(LX, EIXO).normalize();
  const raio = (t) => 0.034 + 0.010 * t;
  g.set(srgb(0x7a4e2e), L.LEATHER, 1).tube([0, 0.02, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((t) => P(t)), (t) => raio(t) * (1 + 0.025 * Math.sin(t * 23)), 12, { up: [0, 0, 1], us: 0.7, vs: 3, cap0: true, tint: (t, a) => 0.9 + 0.16 * Math.sin(a * 6.28 + t * 9) });
  // Boca: borda virada e o escuro de dentro
  const aro = (t, r, w, col, layer) => g.set(col, layer, 1).tube(Array.from({ length: 13 }, (_, i) => P(t, (i / 12) * Math.PI * 2, r)), w, 5, { up: EIXO.toArray(), us: 0.2, vs: 6 });
  aro(1, raio(1), 0.0062, srgb(0x4e301c), L.LEATHER);
  g.set(srgb(0x120c08), L.LEATHER, 1.3).tube([P(0.93), P(0.985)], raio(1) - 0.004, 10, { up: [0, 0, 1], cap1: true });
  // Cintas de couro que a prendem à mochila e a costura do lado
  for (const t of [0.22, 0.80]) {
    aro(t, raio(t) + 0.002, 0.0052, srgb(0x35210f), L.LEATHER);
    const a = P(t), b = [-0.120, a[1] + 0.012, -0.262];
    g.set(srgb(0x35210f), L.LEATHER, 1).tube([P(t, 0.2, raio(t)), [(a[0] + b[0]) / 2 + 0.01, a[1] + 0.008, (a[2] + b[2]) / 2 + 0.012], b], 0.0062, 4, { up: [0, 1, 0], flat: 0.4, us: 0.3, vs: 3 });
  }
  g.set(T.tendao, L.ROPE, 1);
  for (let i = 0; i < 11; i++) {
    const t = 0.08 + i * 0.082, A = 2.4;
    g.tube([P(t, A - 0.13, raio(t) + 0.0016), P(t + 0.022, A + 0.13, raio(t) + 0.0016)], 0.0013, 4, { us: 0.2, vs: 5 });
  }
  const tubo = g.i.length, max = 8;
  // Só o que sai da boca do tubo: ponta da haste, encaixe e penas
  for (let k = 0; k < max; k++) {
    const a = k * 2.4 + 0.4, r = k ? 0.010 + 0.017 * Math.sqrt(k / max) : 0, up = 0.725 + (k ? R() * 0.045 - 0.030 : 0), b = P(0.96, a, r), e = new Vector3().copy(FUNDO).addScaledVector(EIXO, -up).addScaledVector(LX, Math.cos(a) * r * 1.7).addScaledVector(LZ, Math.sin(a) * r * 1.7), d = new Vector3().fromArray(b).sub(e).normalize();
    g.set(srgb(0xc3a87a), L.PLANK, 1).tube([e.toArray(), b], 0.0043, 5, { us: 0.3, vs: 3, cap0: true, tint: () => 0.86 + R() * 0.02 });
    const x = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), z = new Vector3().crossVectors(x, d);
    for (let j = 0; j < 3; j++) {
      const w = a + j * 2.0944, ox = x.x * Math.cos(w) + z.x * Math.sin(w), oy = x.y * Math.cos(w) + z.y * Math.sin(w), oz = x.z * Math.cos(w) + z.z * Math.sin(w);
      g.set(j ? srgb(0xd8d0be) : srgb(0xd9772b), L.HAIR, 1).sheet(1, 5, (u, v) => {
        const h = 0.0040 + u * 0.0132 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.95) ** 0.72), 0.7), s = 0.022 + v * 0.112 - u * 0.006;
        return [e.x + d.x * s + ox * h, e.y + d.y * s + oy * h, e.z + d.z * s + oz * h];
      }, { two: true, rect: [0, 0, 0.3, 0.6], tint: (u, v) => (Math.sin(v * 23 + a) > 0.45 ? 0.62 : 1) * (0.84 + 0.16 * u) });
    }
    if (!k) ALJ = { uma: g.i.length - tubo };
  }
  const { uma } = ALJ;
  ALJ = g.build();
  ALJ.userData = { tubo, uma, max };
  return ALJ;
}

// Arco da mão: geometria própria, refeita só quando a corda anda
export class ArcoVivo {
  constructor() {
    const g = reto();
    this.fio = g.fio;
    this.p0 = Float32Array.from(g.p);
    this.n0 = Float32Array.from(g.n);
    this.geo = g.build();
    for (const k of ['position', 'normal']) this.geo.setAttribute(k, new BufferAttribute(this.geo.attributes[k].array, 3).setUsage(35048));
    this.D = this.x = this.y = -1;
    this.puxa(REPOUSO);
    this.geo.computeBoundingSphere();
    this.geo.computeBoundingBox();
  }
  puxa(D, x = 0, y = 0) {
    if (Math.abs(D - this.D) < 4e-4 && Math.abs(x - this.x) < 4e-4 && Math.abs(y - this.y) < 4e-4) return;
    this.D = D;
    this.x = x;
    this.y = y;
    const p = this.geo.attributes.position, n = this.geo.attributes.normal;
    forma(this.p0, this.n0, p.array, n.array, this.fio, D, x, y);
    p.needsUpdate = n.needsUpdate = true;
  }
}
