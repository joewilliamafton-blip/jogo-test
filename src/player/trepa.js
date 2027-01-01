// Subir em árvores, escadas e cordas. O corpo fica preso a uma linha (o tronco ou a escada) e a postura é refeita a cada
// quadro a partir da altura: quem está apoiado não escorrega, e cada mão e cada pé solta, sobe e agarra de novo.
import { Vector3 } from 'three';
import { GROUP } from '../physics/physics-world.js';
import { espalma, grasp } from './hands.js';
import { SHAKE, ITEMS } from '../systems/items.js';
import { roll } from '../systems/inventory.js';
import { bus } from '../utils/events.js';
import { angDiff, approach, clamp, damp, lerp, smoothstep, TAU } from '../utils/math.js';

const FOLGA = 0.29; // da casca até o meio do corpo
const GALHO = 0.17; // quanto o corpo ainda se afasta para passar pela base de um galho; mais que isso é preciso dar a volta
const CORPO = [[0.75, 0.17], [1.0, 0.17], [1.25, 0.18], [1.5, 0.23], [1.72, 0.23]]; // [altura, do meio do corpo até a frente dele]
const BRACOS = [[1.2, 0.36, 0.13], [1.35, 0.32, 0.06], [1.5, 0.30, 0.0]]; // antebraço: [altura, para o lado, da casca]
const APOIO = 0.62; // parte do ciclo em que a mão ou o pé fica firme
const CT = 0.70, CE = 0.60, VOLTA = 0.30; // metros por ciclo no tronco e na escada; meio passo ao dar a volta, em radianos
export const DEGRAU = 0.30; // distância entre os degraus
const GROSSO = 0.47, FINO = 0.06; // raio que os braços alcançam e raio que aguenta o peso
const MOLE = { bananeira: 'O tronco da bananeira é mole e não aguenta você.', carbonizada: 'Esse tronco queimado está oco e pode quebrar.' };
const PALMA = new Set(['coqueiro', 'acai', 'tamareira']);
const COPA = { coqueiro: 1.5, acai: 1.35, tamareira: 1.7, pinheiro: 1.2 }; // quanto os pés param abaixo do fim do tronco

const nova = () => ({ raiz: 1, pega: { L: null, R: null }, hip: [0.9, 0, 0], sp: [0, 0, 0], knee: [0.5, 0.35, 1], elbow: [0.8, -0.7, -0.2], f: 0.5, legs: { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0] }, hands: { L: new Array(9).fill(0), R: new Array(9).fill(0) } });
const poe = (d, ...v) => {
  for (let i = 0; i < v.length; i++) d[i] = v[i];
};
// Posição de um membro no ciclo: [altura de 1 a -1 enquanto apoia, quanto está solto no ar]
const _c = [0, 0];
function ciclo(f) {
  const u = f - Math.floor(f);
  if (u < APOIO) _c[0] = 1 - (2 * u) / APOIO, _c[1] = 0;
  else {
    const v = (u - APOIO) / (1 - APOIO);
    _c[0] = -1 + 2 * v * v * (3 - 2 * v);
    _c[1] = Math.sin(Math.PI * v);
  }
  return _c;
}

// ---- Contato com a madeira ----
// E.eixo(h) -> [x, z, raio] e E.pele(q, h) -> distância do eixo até a casca de verdade, no referencial dos pés.
// q é o ângulo em volta do tronco: 0 de frente para o corpo, positivo para a direita
const _K = [0, 0, 0], _A = [0, 0, 0], _B = [0, 0, 0];
function casca(E, q, h, o) {
  const a = E.eixo(h), x = a[0], z = a[1], R = E.pele(q, h);
  o[0] = x - Math.sin(q) * R;
  o[1] = h;
  o[2] = z - Math.cos(q) * R;
  return R;
}
// Sobra (positiva) ou entrada (negativa) de um ponto em relação à casca
function fora(E, x, y, z) {
  const a = E.eixo(y), dx = a[0] - x, dz = a[1] - z;
  return Math.hypot(dx, dz) - E.pele(Math.atan2(dx, dz), y);
}
const AO_LONGO = [-0.08, -0.045, 0, 0.045, 0.08], DE_LADO = [-0.035, 0, 0.035], INCLINA = 0.34, VAO = 0.009; // vão embaixo da palma
// A palma deita na casca, com os dedos um pouco para cima e acompanhando a volta do tronco
function palma(P, k, s, E, q, y, ar, so) {
  const R = casca(E, q, y, _K), e = 0.05 / Math.max(0.07, R);
  casca(E, q - s * e, y, _A);
  casca(E, q + s * e, y, _B);
  let tx = _A[0] - _B[0], tz = _A[2] - _B[2], l = Math.hypot(tx, tz) || 1;
  tx /= l, tz /= l;
  // Para fora da madeira, na horizontal
  const g = tz * -Math.sin(q) - tx * -Math.cos(q) > 0 ? 1 : -1, nx = g * tz, nz = -g * tx, h = (_K[0] - (_A[0] + _B[0]) / 2) * nx + (_K[2] - (_A[2] + _B[2]) / 2) * nz;
  const c2 = Math.cos(INCLINA) ** 2, ro = clamp((h > 1e-4 ? (l * l * 0.25 + h * h) / (2 * h) : 9) / c2, 0.06, 1.2);
  casca(E, q, y + 0.05, _A);
  casca(E, q, y - 0.05, _B);
  // O tronco engorda ou afina ali: a mão se inclina junto
  const inc = clamp(((_A[0] - _B[0]) * nx + (_A[2] - _B[2]) * nz) / 0.1, -0.7, 0.7), m = 1 / Math.hypot(1, inc), n = [nx * m, -inc * m, nz * m], u = [nx * inc * m, m, nz * inc * m], ci = Math.cos(INCLINA), si = Math.sin(INCLINA);
  const F = [tx * ci + u[0] * si, u[1] * si, tz * ci + u[2] * si], W = [u[0] * ci - tx * si, u[1] * ci, u[2] * ci - tz * si];
  // Relevo da casca: a mão se afasta até nenhum ponto dela ficar dentro
  let sai = 0;
  for (const a of AO_LONGO) {
    const c = ro - Math.sqrt(Math.max(0, ro * ro - a * a));
    for (const b of DE_LADO) sai = Math.max(sai, -fora(E, _K[0] + F[0] * a + W[0] * b - n[0] * c, y + F[1] * a + W[1] * b - n[1] * c, _K[2] + F[2] * a + W[2] * b - n[2] * c));
  }
  if (so) {
    // Antebraço: do punho até perto do cotovelo, também fora da madeira
    let b = 0;
    const px = _K[0] - F[0] * 0.08 + n[0] * 0.03, py = y - F[1] * 0.08, pz = _K[2] - F[2] * 0.08 + n[2] * 0.03;
    for (const v of [0.3, 0.6, 0.9]) b = Math.max(b, 0.05 - fora(E, lerp(px, s * 0.40, v), lerp(py, 1.16, v), lerp(pz, 0.14, v)));
    return sai + b * 0.6;
  }
  // Solta no ar, a mão abre um pouco
  const aberta = ro * (1 + ar * 0.8), d = sai + E.toque + ar * 0.055 - aberta;
  poe(P.hands[k], _K[0] + n[0] * d, y + n[1] * d + ar * 0.02, _K[2] + n[2] * d, W[0], W[1], W[2], F[0], F[1], F[2]);
  P.pega[k] = E.arm && espalma(E.arm[k], aberta, VAO);
}
// Cada mão escolhe onde vai agarrar antes de soltar: perto do lugar natural, mas fora da quina de um galho. m: memória das últimas passadas
const DESVIO = [[0, 0], [-0.16, 0], [0, -0.07], [-0.32, 0], [-0.16, -0.10], [0.16, 0], [-0.50, 0], [-0.32, -0.12], [0, -0.16], [-0.70, 0]];
function apoio(m, n, k, s, E, q, y) {
  let o = m.find((a) => a.n === n);
  if (o) return o;
  let nota = 9;
  for (const [a, h] of DESVIO) {
    const Q = q - s * a, r = E.eixo(y + h)[2], v = 12 * Math.max(0, palma(null, k, s, E, Q, y + h, 0, true) - 0.012) + 2.5 * Math.max(0, E.pele(Q, y + h) - r - 0.08) + 0.35 * Math.abs(a) - 0.8 * h;
    if (v < nota - 1e-4) nota = v, o = { n, a, h };
  }
  if (m.length > 5) m.shift();
  m.push(o);
  return o;
}
// Pontos da bota esquerda que encostam primeiro, a partir do tornozelo
const BOTA = [[0.010, -0.065, 0.208], [0.043, -0.085, 0.195], [-0.019, -0.088, 0.193], [0.056, -0.098, 0.130], [-0.040, -0.098, 0.090], [0.006, -0.019, 0.185], [0.052, -0.098, 0.060], [-0.030, -0.098, 0.020]];
const BICO = -0.98; // quanto a ponta do pé sobe
// A sola encosta no tronco: o pé chega perto até o primeiro ponto dela tocar a casca. y: altura do tornozelo
function sola(P, k, s, E, q, y, gira, ar) {
  const cp = Math.cos(BICO + ar * 0.2), sp = Math.sin(BICO + ar * 0.2), cy = Math.cos(gira), sy = Math.sin(gira), a = E.eixo(y), ax = a[0], az = a[1];
  let D = E.pele(q, y) + 0.17;
  for (let i = 0; i < 4; i++) {
    const x = ax - Math.sin(q) * D, z = az - Math.cos(q) * D;
    let c = 9;
    for (const [bx, by, bz] of BOTA) {
      const px = s * bx, py = by * cp - bz * sp, pz = by * sp + bz * cp;
      c = Math.min(c, fora(E, x + px * cy + pz * sy, y + py, z - px * sy + pz * cy));
    }
    D += 0.003 - c;
  }
  D += ar * 0.05;
  // A postura pede o ponto do chão embaixo do tornozelo; aqui se faz a conta ao contrário
  const oy = 0.098 * cp - 0.062 * sp, oz = -0.062 + 0.098 * sp + 0.062 * cp;
  poe(P.legs[k], ax - Math.sin(q) * D - oz * sy, az - Math.cos(q) * D - oz * cy, gira * 57.2958, (BICO + ar * 0.2) * 57.2958, y - oy);
}

// Abraçado ao tronco. E: { f: fase, kv, ka: peso de subir e de dar a volta, dir, desl: escorregando, cansa, eixo, pele, arm: braços de quem sobe }
export function abraca(P, E) {
  const a = (CT * APOIO) / 2, solto = 1 - E.desl, cansa = E.cansa || 0;
  E.toque ??= 0.001;
  for (const [k, s, fm, fp] of [['L', 1, 0, 0.5], ['R', -1, 0.5, 0]]) {
    let [n, ar] = ciclo(E.f + fm);
    let y = lerp(1.36, 1.42 + n * a * E.kv, solto);
    const [x, z, r] = E.eixo(y);
    // Até onde o braço dá a volta: o punho não passa do que ele alcança no alto da passada
    let t0 = 0.3, t1 = Math.min(2, 0.35 + 0.5 / (r + 0.2));
    const longe = (t) => Math.hypot(s * x + Math.sin(t) * r - 0.078 * Math.cos(t) - 0.17, z - Math.cos(t) * r - 0.078 * Math.sin(t) - 0.05);
    if (longe(t1) > 0.36) for (let i = 0; i < 10; i++) {
      const m = (t0 + t1) / 2;
      longe(m) > 0.36 ? (t1 = m) : (t0 = m);
    }
    let q = -s * (t1 - 0.12 * E.ka) + E.ka * E.dir * n * VOLTA * solto;
    if (E.mem && solto > 0.5) {
      // Onde a passada N agarra, visto de agora: o mesmo lugar do mundo enquanto a mão está firme
      const f = E.f + fm, N = Math.floor(f), u = f - N, v = u < APOIO ? 0 : smoothstep(APOIO, 1, u);
      const em = (i) => apoio(E.mem[k], i, k, s, E, -s * (t1 - 0.12 * E.ka) + E.ka * E.dir * VOLTA * (1 - (2 * (f - i)) / APOIO), 1.42 + E.kv * (a - CT * (f - i)));
      const o = em(N), d = v ? em(N + 1) : o;
      q -= s * lerp(o.a, d.a, v);
      y += lerp(o.h, d.h, v);
    }
    palma(P, k, s, E, q, y, ar);
    [n, ar] = ciclo(E.f + fp);
    y = lerp(0.30, 0.36 + n * a * E.kv, solto);
    const w = Math.asin(Math.min(0.9, 0.13 / (E.eixo(y)[2] + 0.17)));
    q = -s * w + E.ka * E.dir * n * VOLTA * 0.8 * solto;
    sola(P, k, s, E, q, y, q * 0.55 + s * 0.12, ar);
  }
  const m = Math.sin(E.f * TAU);
  P.hip[0] = 0.83 + 0.02 * Math.sin(E.f * TAU * 2) * E.kv - 0.05 * cansa;
  P.hip[1] = -0.07;
  P.hip[2] = 10;
  P.sp[0] = 5 + 4 * E.kv * Math.abs(m) + 8 * cansa;
  P.sp[1] = m * 7 * E.kv;
  P.sp[2] = m * 6 * E.kv + E.dir * E.ka * 5;
  poe(P.knee, 0.95, 0.35, 0.8);
  poe(P.elbow, 0.95, -0.55, -0.1);
  P.f = 0.2;
}
// Na escada: as mãos nos degraus na altura do rosto, a mão de um lado com o pé do outro. d: distância até os degraus; incl: quanto a escada foge para a frente por metro
export function galga(P, E) {
  const a = (CE * APOIO) / 2, d = E.d, L = E.larg ?? 0.16, r = E.grosso ?? 0.019;
  for (const [k, s, fm, fp] of [['L', 1, 0, 0.5], ['R', -1, 0.5, 0]]) {
    let [n, ar] = ciclo(E.f + fm);
    let y = 1.5 - a + n * a, z = d + E.incl * y - ar * 0.07;
    poe(P.hands[k], s * L, y, z, -s, 0.05, 0, 0, 0.42, 0.9);
    P.pega[k] = E.arm && grasp(E.arm[k], r + ar * 0.02);
    [n, ar] = ciclo(E.f + fp);
    y = 0.3 - a + n * a;
    z = d + E.incl * y - ar * 0.06;
    poe(P.legs[k], s * (L - 0.05), z - 0.075, s * 5, 6 + ar * 14, y + (E.pisa ?? 0.02) + ar * 0.03);
  }
  const m = Math.sin(E.f * TAU);
  P.hip[0] = 0.90;
  P.hip[1] = -0.05 + E.incl * 0.9;
  P.hip[2] = 7 + Math.atan(E.incl) * 57.3;
  P.sp[0] = 3;
  P.sp[1] = m * 5;
  P.sp[2] = m * 4;
  poe(P.knee, 0.35, 0.3, 1);
  poe(P.elbow, 0.75, -0.8, -0.15);
  P.f = 0.95;
}

export class Trepa {
  constructor(g) {
    this.g = g;
    this.S = null;
    this.PT = nova(); // tronco
    this.PE = nova(); // escada
    this.salto = 0; // tempo em que o pulo ainda não agarra de novo, depois de soltar
    this.bracos = { L: g.player.anim.arm[0], R: g.player.anim.arm[1] };
    this.avisoT = 0;
    g.player.ctrl.agarra = (t, o) => this.agarra(t, o);
  }
  get ativo() {
    return this.S;
  }
  // Centro e raio do tronco da árvore t na altura y do mundo
  eixo(t, y, o) {
    const v = this.g.veg, P = this.g.trees.profile(v.tk[t]), s = v.ts[t], h = (y - v.ty[t]) / s;
    let i = 0;
    while (i < P.length - 2 && P[i + 1].y < h) i++;
    const a = P[i], b = P[i + 1] || a, f = clamp((h - a.y) / Math.max(1e-3, b.y - a.y)), x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f), c = Math.cos(v.ta[t]), n = Math.sin(v.ta[t]);
    o.x = v.tx[t] + (c * x + n * z) * s;
    o.z = v.tz[t] + (c * z - n * x) * s;
    o.r = lerp(a.r, b.r, f) * s;
    return o;
  }
  // Do eixo do tronco até a madeira de verdade, na direção a do mundo e na altura y
  pele(t, a, y) {
    const v = this.g.veg, s = v.ts[t];
    return this.g.trees.casca(v.tk[t]).raio(a - v.ta[t], (y - v.ty[t]) / s) * s;
  }
  // Quanto o corpo precisa ficar longe da casca para nada dele entrar num galho nem no colarinho dele
  corpo(t, a, y) {
    const e = this.eixo(t, y + 0.9, _e), x = e.x, z = e.z, r = e.r, s = Math.sin(a), k = Math.cos(a);
    let d = FOLGA;
    for (const [h, f] of CORPO) {
      const q = this.eixo(t, y + h, _e2), o = (q.x - x) * s + (q.z - z) * k - r, l = (h > 0.9 ? 0.21 : 0.16) / (q.r + 0.25);
      for (const w of [-l, 0, l]) d = Math.max(d, o + this.pele(t, a + w, y + h) * Math.cos(w) + f);
    }
    // Galho de verdade na altura dos braços, dos lados
    for (const [h, l, f] of BRACOS) {
      const q = this.eixo(t, y + h, _e2), w = Math.atan2(l, q.r + f), D = Math.hypot(l, q.r + f);
      for (const u of [-w, w]) {
        const R = this.pele(t, a + u, y + h);
        if (R > q.r + 0.15 && R > D - 0.04) d = Math.max(d, FOLGA + GALHO + R - D + 0.05);
      }
    }
    return d;
  }
  // Um galho fecha a passagem indo para a altura y e o lado a?
  galho(S, y, a) {
    const d = this.corpo(S.t, a, y);
    if (d < FOLGA + GALHO || d < this.corpo(S.t, S.a, S.y) + 0.004) return false;
    S.copa = true;
    this.nota('Tem um galho no caminho. Dê a volta no tronco para passar.');
    return true;
  }
  // Até onde os pés sobem nessa árvore, em altura do mundo
  topo(t) {
    const v = this.g.veg, k = this.g.trees.sp(t).id, P = this.g.trees.profile(v.tk[t]), s = v.ts[t];
    let i = P.length - 1;
    while (i > 1 && P[i].r * s < 0.085 && !PALMA.has(k)) i--;
    return v.ty[t] + P[i].y * s - (COPA[k] ?? 1.05);
  }
  // Por que não dá para subir nela, ou null
  recusa(t, y = this.g.player.ctrl.pos.y) {
    const g = this.g, v = g.veg, k = g.trees.sp(t).id;
    if (MOLE[k]) return MOLE[k];
    const r = this.eixo(t, y + 1.2, _e).r;
    if (r > GROSSO) return 'Esse tronco é grosso demais para abraçar. Pregue degraus nele para subir.';
    if (r < FINO || v.ts[t] < 0.6) return 'Essa árvore ainda é fina e não aguenta você.';
    if (this.topo(t) < y + 1) return 'Daqui para cima só há galhos finos.';
    if (g.trees.hp.get(t)?.[0] < g.trees.sp(t).hp * v.ts[t] * 0.45) return 'O tronco já está muito cortado para aguentar você.';
    return null;
  }
  pode() {
    const g = this.g, c = g.player.ctrl;
    return !(this.S || c.monta || c.climb || c.swim || c.stagger > 0 || g.dead || g.cine || g.sleeping || g.sitting || g.veic.mao);
  }
  // Pulo contra uma árvore ou uma escada (o): agarra nela
  agarra(t, o) {
    const g = this.g;
    if (!this.pode() || g.build.mode || this.salto > 0 || (g.busy && g.busy !== 'block')) return false;
    const E = (o || g.alto.degrausEm(t))?.E;
    if (E) this.naEscada(E, clamp(g.player.ctrl.pos.y + 0.16, E.y0 + 0.25, E.y1 - 0.05));
    if (E || o) return !!E;
    const r = this.recusa(t);
    if (r) {
      this.nota(r);
      return false;
    }
    this.sobe(t);
    return true;
  }
  nota(t) {
    if (this.avisoT > 0) return;
    this.avisoT = 3;
    bus.emit('toast', { t, k: 'warn' });
  }

  comeca(S) {
    const g = this.g, c = g.player.ctrl;
    if (g.busy) g.stopAct();
    if (g.fish.state) g.fish.stop();
    if (g.combat.blocking) g.combat.unblock();
    if (g.build.mode) g.build.cancel();
    g.craft.cancel();
    g.player.watch.baixa();
    c.posture(false);
    this.S = c.trepa = Object.assign(S, { de: c.pos.clone(), dy: c.yaw, tt: 0, T: S.T || 0.36, vy: 0, va: 0, my: 0, mx: 0, desl: 0, cansa: 0, rapido: false, larga: false, volta: { x: c.pos.x, y: c.pos.y, z: c.pos.z }, passo: (dt) => this.passo(dt) });
    c.vel.set(0, 0, 0);
    c.climb = c.dash = c.step = null;
    c.grounded = false;
    c.ground = null;
    c.face = null;
    c.air = c.off = c.speed = 0;
    g.run = false;
    g.player.anim.setPose(S.kind === 'tronco' ? this.PT : this.PE, 0.4);
    this.fundo = 0;
    this.posa(0);
    bus.emit('trepa', { k: S.kind, x: c.pos.x, y: c.pos.y + 1.3, z: c.pos.z });
  }
  // Abraça a árvore t de onde está. y: altura inicial dos pés; a: lado do tronco
  sobe(t, o = {}) {
    const c = this.g.player.ctrl, p = c.pos, y = o.y ?? p.y + 0.32, e = this.eixo(t, y + 0.9, _e);
    this.g.trees.hero(t);
    const a = o.a ?? Math.atan2(p.x - e.x, p.z - e.z);
    this.comeca({ kind: 'tronco', t, a, y, d: Math.min(FOLGA + GALHO, this.corpo(t, a, y)), top: this.topo(t), f: 0, kv: 1, ka: 0, dir: 0, T: o.T, desce: o.desce });
  }
  // Pega a escada E, a partir da altura y dos pés. As passadas contam do degrau mais alto: mão e pé caem sempre em cima de um.
  // desce: quem estava em cima do piso primeiro passa para fora dele e depois abaixa
  naEscada(E, y, T, desce) {
    this.comeca({ kind: 'escada', E, y, f: (y - (E.zero || 0)) / CE, T, desce });
  }
  // Solta: v é a velocidade com que o corpo sai
  solta(x = 0, y = 0, z = 0) {
    const c = this.g.player.ctrl;
    if (!this.S) return;
    c.trepa = null;
    c.vel.set(x, y, z);
    c.grounded = false;
    this.fim();
  }
  fim() {
    const S = this.S, a = this.g.player.anim;
    this.S = null;
    if (!S) return;
    this.salto = 0.35;
    if (a.pose === this.PT || a.pose === this.PE) a.setPose(null);
    bus.emit('trepaFim', { k: S.kind });
  }
  // Passa do tronco ou da escada para um piso, apoiando as mãos na borda
  sai(to) {
    const c = this.g.player.ctrl, h = Math.max(0.3, to.y - c.pos.y), y0 = c.yaw;
    c.trepa = null;
    this.fim();
    c.vel.set(0, 0, 0);
    c.climb = { t: 0, T: 0.40 + h * 0.34, from: c.pos.clone(), to: new Vector3(to.x, to.y + 0.02, to.z), h, y0, y1: Math.atan2(to.x - c.pos.x, to.z - c.pos.z) };
    bus.emit('climb', { h, leve: 1 });
  }
  // Onde a partida salva deixa quem estava no alto
  get salvo() {
    return this.S?.volta;
  }
  larga() {
    if (this.S) this.solta();
  }

  // ---- Botões ----
  controla(I) {
    const g = this.g, S = this.S, P = I.press, H = I.held, c = g.player.ctrl;
    if (!S) return;
    const y = clamp(I.move.y, -1, 1), x = clamp(I.move.x, -1, 1), toque = I.lastTouch;
    S.my = Math.abs(y) < 0.12 ? 0 : y;
    S.mx = Math.abs(x) < 0.25 || Math.abs(x) < Math.abs(y) * 0.5 ? 0 : x;
    if (toque) {
      if (P.sprint) g.run = !g.run;
      if (Math.abs(y) < 0.3) g.run = false;
    } else g.run = !!H.sprint;
    S.rapido = g.run && !g.surv.tired;
    S.larga = !!H.crouch;
    if (P.interact) return this.solta();
    if (P.jump) {
      // Empurra o tronco com os pés e cai para trás
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      this.solta(-s * 2.6, 2.6, -k * 2.6);
      bus.emit('jump', { surface: 'wood' });
      return;
    }
    if (P.use && this.extra) this.extra.fn();
  }
  // Fruta madura ao alcance de quem chegou à copa
  get extra() {
    const S = this.S, g = this.g;
    if (S?.kind !== 'tronco' || (S.y < S.top - 0.7 && !S.copa)) return null;
    const f = g.trees.canShake(S.t);
    return f ? { text: `Colher ${ITEMS[f[0]].name.toLowerCase()}`, item: f[0], fn: () => this.colhe(S.t) } : null;
  }
  colhe(t) {
    const g = this.g, f = SHAKE[g.trees.sp(t).id], n = roll(f[1], f[2]) + 1, p = g.player.ctrl.pos;
    g.trees.shook.set(t, Math.floor(g.time.total / 24));
    const h = g.trees.hero(t);
    h.shake = 0.6;
    const l = g.inv.add(f[0], n);
    if (l) g.drops.toss(f[0], l);
    bus.emit('treeShake', { x: p.x, y: p.y + 2, z: p.z });
  }

  // ---- Um passo da física ----
  passo(dt) {
    const S = this.S, g = this.g, c = g.player.ctrl;
    if (!S || c.trepa !== S) return;
    S.kind === 'tronco' ? this.tronco(dt, S, c) : this.escada(dt, S, c);
    if (this.S !== S) return;
    const L = this.alvo(S, _a);
    if (S.tt < 1) {
      S.tt = Math.min(1, S.tt + dt / S.T);
      const u = smoothstep(0, S.desce ? 0.55 : 1, S.tt), v = S.desce ? smoothstep(0.30, 1, S.tt) : u;
      c.pos.set(lerp(S.de.x, L.x, u), lerp(S.de.y, L.y, v), lerp(S.de.z, L.z, u));
      c.yaw = S.dy + angDiff(S.dy, L.yaw) * u;
    } else {
      c.pos.set(L.x, L.y, L.z);
      c.yaw = L.yaw;
    }
    c.speed = c.air = 0;
    c.vel.set(0, 0, 0);
  }
  // Lugar do corpo para a altura e o lado atuais
  alvo(S, o) {
    if (S.kind === 'escada') return S.E.lugar(S.y, o);
    const e = this.eixo(S.t, S.y + 0.9, _e), d = e.r + S.d;
    o.x = e.x + Math.sin(S.a) * d;
    o.y = S.y;
    o.z = e.z + Math.cos(S.a) * d;
    o.yaw = S.a + Math.PI;
    return o;
  }
  tronco(dt, S, c) {
    const g = this.g, sv = g.surv, molhado = clamp(g.weather.wetness || 0), exausto = sv.st <= 0.5 || (sv.tired && S.cansa > 0.5);
    S.cansa = approach(S.cansa, exausto ? 1 : 0, dt * (exausto ? 3 : 1.2));
    const cai = S.larga ? 3.4 : exausto ? 1.7 : 0;
    // A subida vai aos puxões: devagar ao trocar as mãos, forte ao esticar as pernas
    const ritmo = 1 + 0.38 * Math.sin(S.f * TAU * 2 - 0.6);
    let want = cai ? -cai : S.my > 0 ? S.my * 0.92 * (S.rapido ? 1.45 : 1) * (1 - molhado * 0.25) * ritmo : S.my * 1.45 * (S.rapido ? 1.3 : 1) * ritmo;
    if (want > 0 && (!this.livre(c, S) || this.galho(S, S.y + 0.10, S.a))) want = 0;
    S.vy = approach(S.vy, want, want ? dt * (cai ? 7 : 5) : dt * 9);
    // Com um alçapão em cima, quem só sobe é levado para o lado dele
    const rumo = !cai && S.my > 0.3 && !S.mx ? g.alto.rumo(S) : null, e = this.eixo(S.t, S.y + 0.9, _e), lado = cai ? 0 : ((rumo === null ? S.mx : clamp(rumo * 4, -1, 1)) * 0.80 * (S.rapido ? 1.3 : 1)) / (e.r + FOLGA);
    // Para a direita de quem olha o tronco, o ângulo em volta dele cresce
    S.va = approach(S.va, lado, dt * 7);
    if (S.va && (!this.lado(c, S, dt) || this.galho(S, S.y, S.a + Math.sign(S.va) * 0.10))) S.va = 0;
    const y0 = S.y;
    S.y = Math.min(S.top, S.y + S.vy * dt);
    if (S.y >= S.top && S.vy > 0) S.vy = 0;
    S.a += S.va * dt;
    // Olha um pouco à frente: o corpo já se afasta antes de chegar na base do galho
    S.d = damp(S.d, Math.min(FOLGA + GALHO, Math.max(this.corpo(S.t, S.a, S.y), this.corpo(S.t, S.a + S.va * 0.12, S.y + S.vy * 0.12))), 11, dt);
    const dy = S.y - y0, qv = Math.abs(dy) / CT, qa = Math.abs(S.va * dt) * (APOIO / (2 * VOLTA)), q = qv + qa;
    S.desl = approach(S.desl, cai ? 1 : 0, dt * 5);
    if (q > 1e-6 && !cai) {
      const k = 1 - Math.exp(-10 * dt);
      S.kv += (qv / q - S.kv) * k;
      S.ka += (qa / q - S.ka) * k;
      if (S.va) S.dir = Math.sign(S.va) * (dy < -1e-5 ? -1 : 1);
      this.anda(S, dy < -1e-5 ? -q : q);
    }
    // Fôlego: o que cansa é erguer o próprio peso; pendurado, os braços só não descansam
    const gasto = cai ? 0 : (S.vy > 0.05 ? 5.2 * Math.max(0.4, S.vy / 0.92) : S.vy < -0.05 ? 1.6 : 0) + (S.va ? 2.6 : 0) + (q > 1e-6 ? 0 : 0.9);
    if (gasto) {
      sv.st = Math.max(0, sv.st - gasto * dt);
      sv.lag = Math.max(sv.lag, 0.25);
      if (sv.st <= 0) {
        sv.tired = true;
        this.nota('Sem fôlego: os braços não aguentam. Desça e descanse.');
      }
    }
    if (cai && S.vy < -1) this.raspa(dt, S, c, e);
    if (S.my > 0.3 && !cai && S.tt >= 1) {
      const to = g.alto.saida(S.t, S.y, S.copa || S.y >= S.top - 0.03);
      if (to) return this.sai(to);
    }
    this.pousa(S, c);
  }
  // Troca de apoio: cada meio ciclo uma mão agarra de novo
  anda(S, q) {
    const a = Math.floor(S.f * 2 + 0.76);
    S.f += q;
    if (Math.floor(S.f * 2 + 0.76) !== a) {
      const p = this.g.player.ctrl.pos;
      bus.emit('agarra', { k: S.kind === 'tronco' ? 'tronco' : S.E.tipo, x: p.x, y: p.y + 1.5, z: p.z, desce: q < 0 });
      if (S.kind === 'tronco') this.lasca(p, S, 2);
    }
  }
  lasca(p, S, n) {
    const e = this.eixo(S.t, p.y + 1.3, _e2), s = Math.sin(S.a), k = Math.cos(S.a);
    this.g.parts.chips(e.x + s * (e.r + 0.03), p.y + 1.35, e.z + k * (e.r + 0.03), s, k, [0.24, 0.17, 0.11], n, this.g.veg.ty[S.t]);
  }
  raspa(dt, S, c, e) {
    this.fundo -= dt;
    if (this.fundo > 0) return;
    this.fundo = 0.16;
    const s = Math.sin(S.a), k = Math.cos(S.a);
    this.g.parts.dust(e.x + s * (e.r + 0.05), c.pos.y + 0.5, e.z + k * (e.r + 0.05), [0.36, 0.28, 0.2], 0.5);
    this.lasca(c.pos, S, 3);
    bus.emit('raspa', { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z });
  }
  // Nada acima da cabeça? Um alçapão no caminho se abre
  livre(c, S) {
    const p = c.pos, h = this.g.phys.cast(p.x, p.y + 1.3, p.z, 0, 1, 0, 0.62, GROUP.Q_SOLID, c.col, (k) => {
      const i = this.g.phys.info.get(k.handle);
      return i?.type !== 'tree' && i?.type !== 'plant' && !this.g.alto.passa(i, p);
    });
    if (h && S.my > 0.3 && !(S.kind === 'tronco' && Math.abs(this.g.alto.rumo(S) ?? 0) > 0.06)) this.nota('Tem um piso no caminho. Dê a volta no tronco ou suba pelo alçapão.');
    return !h;
  }
  // Nada do lado para onde vai?
  lado(c, S, dt) {
    const p = c.pos, s = Math.sin(S.a + Math.sign(S.va) * 1.5708), k = Math.cos(S.a + Math.sign(S.va) * 1.5708);
    for (const y of [0.35, 1.2, 1.7]) {
      const h = this.g.phys.cast(p.x, p.y + y, p.z, s, 0, k, 0.40 + Math.abs(S.va * dt), GROUP.Q_SOLID, c.col, (q) => {
        const i = this.g.phys.info.get(q.handle);
        return i?.type !== 'tree' && i?.type !== 'plant' && !(i?.type === 'build' && (i.p?.k === 'piso' || i.p?.k === 'alcapao') && y > 1);
      });
      if (h) return false;
    }
    return true;
  }
  // Os pés acharam chão ou piso ao descer
  pousa(S, c) {
    if (S.vy >= 0 || S.tt < 1) return;
    const p = c.pos, f = this.g.phys.floor(p.x, S.y + 0.45, p.z, 0.75);
    if (!f || S.y > f.y + 0.03) return;
    const v = S.vy;
    c.pos.y = S.y = f.y + 0.01;
    this.solta();
    if (v < -2.6) bus.emit('land', { v: -v, surface: c.surfaceOf(f), factor: 0, air: 0.3 });
  }
  escada(dt, S, c) {
    const E = S.E, sv = this.g.surv;
    if (E.fora) return this.solta();
    const cai = S.larga ? 3.6 : 0, ritmo = 1 + 0.30 * Math.sin(S.f * TAU * 2 - 0.6);
    let want = cai ? -cai : S.my * (S.my > 0 ? 1.15 : 1.35) * (S.rapido ? 1.45 : 1) * ritmo;
    if (want > 0 && !E.sobe && S.y >= E.y1) want = 0;
    if (want > 0 && !this.livre(c, S)) want = 0;
    S.vy = approach(S.vy, want, dt * (cai ? 8 : 6));
    const y0 = S.y;
    S.y = Math.min(E.y1, S.y + S.vy * dt);
    S.desl = approach(S.desl, cai ? 1 : 0, dt * 6);
    this.anda(S, (S.y - y0) / CE);
    if (S.vy > 0.05 && S.rapido) {
      sv.st = Math.max(0, sv.st - 3 * dt);
      sv.lag = Math.max(sv.lag, 0.2);
    }
    if (cai && S.vy < -1) {
      this.fundo -= dt;
      if (this.fundo <= 0) {
        this.fundo = 0.2;
        bus.emit('raspa', { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z });
      }
    }
    if (S.tt >= 1 && S.vy > 0 && S.y >= E.y1 - 0.02 && E.sobe) {
      const to = E.sobe();
      if (to) return this.sai(to);
    }
    this.pousa(S, c);
  }

  // ---- A cada quadro, antes de o corpo ser desenhado ----
  frame(dt) {
    const c = this.g.player.ctrl;
    this.salto = Math.max(0, this.salto - dt);
    this.avisoT = Math.max(0, this.avisoT - dt);
    if (this.S && c.trepa !== this.S) this.fim();
    if (!this.S) return;
    if (this.S.kind === 'tronco') this.g.trees.hero(this.S.t);
    this.posa(dt);
  }
  posa() {
    const S = this.S, c = this.g.player.ctrl;
    if (S.kind === 'escada') {
      const L = S.E.lugar(S.y, _a);
      galga(this.PE, { f: S.f, d: L.d ?? 0.33, incl: L.incl ?? S.E.incl ?? 0, larg: S.E.larg, grosso: S.E.grosso, pisa: S.E.pisa, arm: this.bracos });
      return;
    }
    const v = c.view, y = c.viewYaw, s = Math.sin(y), k = Math.cos(y);
    abraca(this.PT, {
      f: S.f, kv: S.kv, ka: S.ka, dir: S.dir, desl: S.desl, cansa: S.cansa, arm: this.bracos, mem: (S.mem ??= { L: [], R: [] }),
      eixo: (h) => {
        const e = this.eixo(S.t, v.y + h, _e), dx = e.x - v.x, dz = e.z - v.z;
        return [dx * k - dz * s, dx * s + dz * k, e.r];
      },
      pele: (q, h) => this.pele(S.t, y + Math.PI + q, v.y + h),
    });
  }

  // ---- Avisos ----
  provide(p, add) {
    const g = this.g, c = g.player.ctrl;
    if (!this.pode() || g.build.mode) return;
    const usa = g.held && (g.held.food || g.held.use || g.held.wear || ['torch', 'flare', 'water', 'hammer', 'veic'].includes(g.held.tool?.kind));
    g.veg.treesNear(p.x, p.z, 2.4, (t) => {
      if (g.veg.tst[t] === 1 || g.veg.tst[t] === 3) return;
      if (g.alto.degrausEm(t)) return; // tem degraus deste lado: quem oferece é a escada
      const e = this.eixo(t, p.y + 1, _e), dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) - e.r;
      // Só de frente e bem perto: árvore é o que mais tem na ilha
      if (d > 0.85 || Math.abs(angDiff(g.player.cam.yaw + Math.PI, Math.atan2(dx, dz))) > 0.6) return;
      const cima = g.alto.acima(t, p.y), tem = !cima && g.trees.canShake(t) && g.held?.tool?.kind !== 'axe', off = this.recusa(t);
      if (off && (tem || MOLE[g.trees.sp(t).id] || g.veg.ts[t] < 0.6)) return;
      if (tem && usa) return;
      add({ x: e.x, y: p.y + 1.35, z: e.z, r: e.r + 1.25, text: cima ? 'Subir para o outro andar' : 'Subir na árvore', key: tem ? 'use' : undefined, pr: cima ? 0.45 : tem ? 0.1 : -0.35, off: off || '', fn: () => c.grounded && this.sobe(t) });
    });
  }
}
const _a = { x: 0, y: 0, z: 0, yaw: 0, d: 0 }, _e = { x: 0, z: 0, r: 0 }, _e2 = { x: 0, z: 0, r: 0 };
