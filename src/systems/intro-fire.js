// Fogo da abertura, em etapas: o motor engole o estilhaço e estoura, engasga cuspindo labaredas pelos dois lados, perde as
// pás, a boca e as portas do capô; o combustível acende na asa e, visto de fora, tudo explode de novo, muito maior.
// Cada peça arrancada voa sozinha, com o vento de proa levando para trás. As contas são no referencial do avião.
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { ENG, RACHA, zs } from '../world/pois/plane-set.js';
import { asaEm } from '../world/pois/airliner.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { clamp, smoothstep } from '../utils/math.js';

export const BOOM = 17.2, BOOM2 = 20.75, PONTA_T = 68.0, RABO_T = 69.2, TRINCA = 22.88;
// Engasgadas: o ar volta pela boca do motor e a labareda sai pela frente e por trás. [segundo, força]
export const SURTOS = [[BOOM + 0.62, 0.8], [BOOM + 1.36, 1], [BOOM + 2.02, 0.8], [BOOM + 2.5, 0.65], [BOOM2 + 0.75, 0.7], [BOOM2 + 1.35, 0.9]];
export const pulse = (t, a, b, c) => smoothstep(a, b, t) * (1 - smoothstep(b, c, t));
// Força do fogo: treme sempre, salta nas engasgadas e triplica na segunda explosão
export function forca(t) {
  if (t < BOOM) return 0;
  let p = 1 + 1.2 * pulse(t, BOOM - 0.01, BOOM + 0.07, BOOM + 1.3) + 1.9 * pulse(t, BOOM2 - 0.01, BOOM2 + 0.08, BOOM2 + 1.6);
  for (const [a, k] of SURTOS) p += 0.9 * k * pulse(t, a - 0.01, a + 0.05, a + 0.36);
  return (0.74 + 0.15 * Math.sin(t * 23) * Math.sin(t * 9.3 + 1) + 0.11 * Math.sin(t * 41 + 2)) * p;
}
// Solavanco: o quanto cada estouro sacode quem está perto
export function tranco(t) {
  let p = pulse(t, BOOM - 0.02, BOOM + 0.05, BOOM + 1.3) + 1.3 * pulse(t, BOOM2 - 0.02, BOOM2 + 0.05, BOOM2 + 1.5);
  for (const [a, k] of SURTOS) p += 0.32 * k * pulse(t, a - 0.02, a + 0.04, a + 0.42);
  return p;
}

const _m = new Matrix4(), _n = new Matrix4(), _r = new Matrix3(), _v = new Vector3(), _q = new Quaternion(), _z = new Vector3(0, 0, 1);
const [EX, EY, EZ] = ENG, rr = (a = 1) => (Math.random() * 2 - 1) * a, entre = (a, b) => a + (b - a) * Math.random();
// Peças que se soltam: centro no referencial do motor e quanto o ar as freia
const PECAS = { boca: [[0, 0, 1.25], 0.0050], capoA: [[-0.86, 0.36, 0], 0.0085], capoB: [[0.90, 0.40, 0], 0.0085], ventRuim: [[0, 0, 0.75], 0.0030], pa0: [[0, 0, 0], 0.0018], pa1: [[0, 0, 0], 0.0018], pa2: [[0, 0, 0], 0.0018], pa3: [[0, 0, 0], 0.0018] };
const DOBRA = [Math.cos(1.6) * 1.17, Math.sin(1.6) * 1.17]; // por onde as portas do capô se prendem, em cima do motor
// Tamanho das chamas em cada plano: de longe elas precisam ser maiores para se ler
const ESCALA = { motor: 1, estouro: 1, panico: 1, queda: 1.9, fora: 1.35, rasga: 1.35, mergulho: 1.9 };
// Planos em que o avião pula de lugar: o fogo do plano anterior não vem junto
const PULA = { cockpit: 1, queda: 1, cartao: 1, fora: 1, impacto: 1, preto: 1 };

export class Fogo {
  constructor(g, P, V) {
    Object.assign(this, { g, P, V, ev: 0, sp: 0, gi: 0, rpm: 34, jatos: {}, nacos: [], soltas: {}, portas: {} });
    P.mostra(false, 'estilhaco', 'rasgoF', 'rasgoR', 'motorRuim', 'tiras', 'trinca', ...Object.keys(PECAS));
    P.brilho.visible = P.clarao.visible = false;
    this.roteiro = [
      [BOOM, this.primeira], [BOOM + 0.10, () => this.pas()], [BOOM + 0.24, () => this.arranca('boca', [-1.2, 7.5, 5], [-3.2, 1.4, 2.0])], [BOOM + 0.92, () => (this.portas.capoA = this.t)], [BOOM + 1.75, () => (this.portas.capoB = this.t)],
      ...SURTOS.map(([a, k]) => [a, () => this.surto(k)]),
      [BOOM2, this.segunda], [TRINCA, () => (P.mostra(true, 'trinca'), bus.emit('film', { k: 'trinca' }))],
      [PONTA_T, this.ponta], [RABO_T, this.rabo],
    ].sort((a, b) => a[0] - b[0]);
  }
  update(t, dt, S, cam, first) {
    const P = this.P, V = this.V;
    this.t = t;
    this.S = S;
    this.k = forca(t);
    this.G = ESCALA[S] || 0;
    _r.setFromMatrix4(P.G.matrix); // giro do avião: leva velocidades locais para o mundo
    if (first && PULA[S]) {
      V.limpa();
      this.nacos.length = 0;
      if (this.G && t > BOOM) this.queima(1.7, S); // visto de fora, já vem queimando: as chamas não nascem no corte
    }
    this.estilhaco(t);
    while (this.ev < this.roteiro.length && t >= this.roteiro[this.ev][0]) this.roteiro[this.ev++][1].call(this);
    // Ventoinha: inteira, gira no regime; quebrada, perde giro e bambeia
    if (t > BOOM) this.rpm += (5 - this.rpm) * (1 - Math.exp(-0.7 * dt));
    this.gi += dt * this.rpm;
    P.gira(this.gi);
    if (!this.soltas.ventRuim && t >= BOOM) P.dyn.ventRuim.q.matrix.copy(P.dyn.ventRuim.M0).multiply(_m.makeRotationY(this.gi)).multiply(_n.makeRotationX(0.035 * Math.sin(this.gi * 0.5)));
    if (!this.soltas.ventRuim) P.dyn.ventRuim.q.matrixWorldNeedsUpdate = true;
    this.voam(dt);
    if (this.G && t >= BOOM && !first) this.queima(dt, S);
    this.pedacos(dt);
    const c = 0.9 * pulse(t, BOOM - 0.02, BOOM + 0.05, BOOM + 0.55) + 0.7 * pulse(t, BOOM2 - 0.02, BOOM2 + 0.04, BOOM2 + 0.35) + SURTOS.reduce((s, [a, k]) => s + 0.22 * k * pulse(t, a - 0.01, a + 0.04, a + 0.26), 0);
    P.clarao.visible = c > 0.01;
    P.clarao.userData.u.uK.value = c * 0.5;
    const q = P.pt(EX, EY + 0.4, EZ - 1.6);
    V.luz.set(...q, this.k * (S === 'estouro' ? 1.25 : 1));
    V.update(dt, cam);
  }

  // ---- Peças que o filme chama pelo nome da etapa ----
  // O estilhaço sobe da ilha, faz a curva à frente da asa e é engolido pelo motor
  estilhaco(t) {
    const P = this.P, e = clamp((t - 15.6) / (BOOM - 15.6)), vis = t > 15.6 && t < BOOM;
    P.mostra(vis, 'estilhaco');
    P.brilho.visible = vis;
    if (!vis) return;
    const u = e ** 1.35, v = 1 - u, p = [0, 1, 2].map((i) => v * v * [62, -26, 26][i] + 2 * u * v * [15, 0.5, 26][i] + u * u * [EX, EY + 0.1, EZ + 1.75][i]);
    P.poe('estilhaco', ...p, t * 9, t * 7, t * 5, 1.25);
    P.brilho.matrix.makeTranslation(...p);
    P.brilho.userData.u.uK.value = 1.1 + 0.3 * Math.sin(t * 50);
  }
  primeira() {
    const P = this.P;
    P.mostra(false, 'motorBom', 'ventoinha');
    P.mostra(true, 'motorRuim', 'ventRuim', 'boca', 'capoA', 'capoB');
    this.bola([EX - 0.1, EY + 0.35, EZ + 0.6], [0, 2, 0], { s0: 0.5, s1: 2.7, vida: 1.15, q1: 0.74, calor: 1.25, freio: 1.35, sobe: 2.2 });
    this.bola([EX, EY + 0.1, EZ + 1.9], [0, 1, 15], { s0: 0.35, s1: 1.7, vida: 0.55, q1: 0.5, calor: 1.3, est: 0.5 });
    this.bola([EX - 0.6, EY + 1.1, EZ + 0.1], [-5, 9, 1], { s0: 0.4, s1: 2.1, vida: 0.95, q0: 0.02, q1: 0.78, atraso: 0.05 });
    this.bola([EX + 0.5, EY - 0.2, EZ - 1.6], [2, -2, -9], { s0: 0.5, s1: 2.6, vida: 1.1, q1: 0.8, atraso: 0.08 });
    for (let i = 0; i < 8; i++) {
      const a = entre(0.2, 3.3), v = entre(5, 11);
      this.bola([EX + Math.cos(a), EY + Math.sin(a), EZ + rr(0.9)], [Math.cos(a) * v, Math.sin(a) * v, rr(4)], { s0: 0.3, s1: entre(1.1, 1.9), vida: entre(0.6, 1), q0: 0.03, q1: 0.8, atraso: 0.04 + 0.05 * i });
    }
    this.fumaca([EX, EY + 0.6, EZ - 0.8], 5, 5, 1.0, 3.8, 1.9);
    this.faiscas([EX, EY + 0.3, EZ + 1.2], 40, 26);
    this.g.player.cam.shake?.(0.6);
  }
  // Pás quebradas atravessam o capô; uma passa rente à janela
  pas() {
    this.arranca('pa0', [-11.5, 9.5, 2.5], [9, 6, 17], { em: [-0.6, 0.5, 0.62] });
    this.arranca('pa1', [2.5, 19, 3], [14, 3, -11], { em: [0.1, 0.8, 0.62] });
    this.arranca('pa2', [-6, 15, 7], [-8, 12, 9], { em: [-0.4, 0.7, 0.62] });
    this.arranca('pa3', [13, 5, 4], [5, -13, 8], { em: [0.8, 0.1, 0.62] });
    this.faiscas([EX - 0.6, EY + 0.9, EZ + 0.6], 16, 20);
  }
  // O ar volta: labareda pela boca e pelo escape, com estouro e clarão
  surto(k) {
    const antes = !this.soltas.boca || this.soltas.boca.t < 9, z = antes ? 1.6 : 1.0, G = this.G || 1;
    if (this.G) {
      this.bola([EX, EY, EZ + z], [0, 0.6, 17 * k], { s0: 0.45, s1: 1.5 * k * G, vida: 0.42, q0: 0.01, q1: 0.5, calor: 1.25, est: 0.7, freio: 2 });
      for (let i = 0; i < 3; i++) this.bola([EX + rr(0.2), EY + rr(0.2), EZ - 2.4 - i * 0.7], [rr(), rr(), -12], { s0: 0.45, s1: (1.7 - 0.2 * i) * k * G, vida: 0.5 + 0.12 * i, q0: 0.01, q1: 0.6, calor: 1.2, est: 0.9, atraso: 0.03 * i });
      this.bola([EX + rr(0.5), EY + 0.9, EZ - 0.2], [rr(3), 6, -2], { s0: 0.35, s1: 1.7 * k * G, vida: 0.8, q0: 0.03, q1: 0.82 });
      this.faiscas([EX, EY + 0.2, EZ + 0.5], 14, 20);
      this.fumaca([EX, EY + 0.4, EZ - 2.4], 2, 3, 0.8, 3.0, 1.5);
    }
    bus.emit('film', { k: 'surto' });
    this.g.player.cam.shake?.(0.25 * k);
  }
  // O combustível da asa explode: a bola cresce até engolir o motor, o fogo corre pela asa e os pedaços saem queimando
  segunda() {
    const c = [EX - 0.3, EY + 0.9, EZ - 1.8], fugaE = (e) => zs(asaEm(e).le + asaEm(e).corda);
    this.acesa = 1;
    this.bola(c, [0, 4, 1], { s0: 1.1, s1: 6.4, vida: 1.9, q1: 0.84, calor: 1.35, freio: 1.25, sobe: 3 });
    for (let i = 0; i < 12; i++) {
      const a = rr(Math.PI), b = Math.asin(rr()), d = [Math.cos(a) * Math.cos(b), Math.sin(b) + 0.15, Math.sin(a) * Math.cos(b)], v = entre(8, 19);
      this.bola(c.map((q, j) => q + d[j] * 1.1), d.map((q) => q * v), { s0: 0.7, s1: entre(2.6, 4.4), vida: entre(1.0, 1.8), q0: entre(0, 0.05), q1: 0.86, calor: 1.15, atraso: entre(0, 0.26), freio: 1.5, sobe: 2 });
    }
    for (let i = 0; i < 6; i++) {
      const e = 3.6 + i * 1.05;
      this.bola([e, asaEm(e).y + 0.2, fugaE(e) + 0.4], [rr(2), 4, -5], { s0: 0.5, s1: entre(2.0, 3.0), vida: 1.2, q0: 0.02, q1: 0.8, atraso: 0.06 + 0.07 * i });
    }
    this.fumaca([EX, EY + 1.4, EZ - 2.6], 7, 9, 1.8, 6.0, 2.4);
    this.faiscas([EX, EY + 0.6, EZ - 0.6], 46, 44, 0.14);
    this.faiscas([EX + 2, EY + 1, EZ - 3], 26, 34, 0.12);
    // Pedaços em chamas, cada um com a sua cauda
    for (const [x, y, z] of [[15, 10, 4], [5, 18, -3], [12, -8, 9], [20, 3, -8]]) this.naco(c, [x + rr(3), y + rr(3), z + rr(3)], entre(0.75, 1.15), entre(1.5, 2.1));
    // A ventoinha inteira se arranca; chapas da asa e do capô voam, e uma passa raspando na câmera
    this.arranca('ventRuim', [2.5, -1.5, 13], [0.6, 0.9, 24]);
    this.arranca('capoA', [9.5, 0.8, 19], [4, -7, 5], { em: [0.6, 0.9, -0.4], cd: 0.0018 });
    this.arranca('capoB', [-3, 14, 4], [-6, 3, 7], { em: [0.3, 1.2, -2.6], cd: 0.0045 });
    this.arranca('pa0', [16, 7, 15], [12, 9, -8], { em: [0.8, 0.6, 0.2] });
    this.arranca('pa1', [5, 21, 6], [-9, 14, 6], { em: [0.2, 1.1, -0.6] });
    this.arranca('pa2', [21, -3, 5], [7, -9, 15], { em: [1.0, 0.1, -0.8] });
    this.P.mostra(true, 'tiras');
    this.g.player.cam.shake?.(0.9);
  }
  ponta() {
    const e = 8.9, w = asaEm(e), p = [e, w.y, zs(w.le + 1.5)];
    this.P.solta('ponta', [13, asaEm(13).y, zs(asaEm(13).le + 1.4)], [3.5, 9, -20], [0.8, 0.6, -5.2]);
    for (let i = 0; i < 7; i++) this.bola([e + rr(0.8), p[1] + rr(0.3), p[2] + rr(1.2)], [entre(1, 8), rr(7), rr(6)], { s0: 0.6, s1: entre(2.2, 4.0), vida: entre(0.9, 1.5), q0: 0.02, q1: 0.85, calor: 1.15, atraso: 0.04 * i });
    this.fumaca(p, 4, 6, 1.2, 4.6, 1.9);
    this.faiscas(p, 34, 26, 0.11);
    for (let i = 0; i < 2; i++) this.naco(p, [entre(3, 12), entre(-4, 9), rr(8)], entre(0.6, 0.9), 1.8);
  }
  rabo() {
    const z = zs(RACHA);
    this.P.solta('rabo', [0, 0.6, zs(31)], [-1.5, 6, -19], [0.95, 0.30, 0.55]);
    this.P.mostra(true, 'rasgoF', 'rasgoR');
    this.caiu = 1;
    for (let i = 0; i < 9; i++) {
      const a = rr(Math.PI);
      this.bola([Math.cos(a) * 1.5, Math.sin(a) * 1.5, z + rr(0.8)], [Math.cos(a) * 8, Math.sin(a) * 8, rr(6)], { s0: 0.8, s1: entre(2.6, 4.6), vida: entre(0.9, 1.6), q0: 0.02, q1: 0.86, calor: 1.15, atraso: 0.03 * i });
    }
    this.fumaca([0, 0, z], 5, 8, 1.4, 5.2, 2.1);
    for (const y of [-1.6, 0, 1.7]) this.faiscas([rr(1.5), y, z], 16, 28, 0.12);
    for (let i = 0; i < 3; i++) this.naco([rr(1.5), rr(1.5), z], [rr(12), entre(-2, 12), rr(9)], entre(0.6, 1.0), 1.8);
  }

  // ---- O que queima sem parar ----
  // dt grande (no corte) enche o ar de uma vez com as chamas dos últimos segundos
  queima(dt, S) {
    const longe = S !== 'motor' && S !== 'estouro' && S !== 'panico', T = [0.75, 0.95, 1.15][this.g.quality] * (longe ? 1.15 : 1), G = this.G, k = clamp(this.k, 0.7, 1.5), cheio = dt > 0.5, L = longe ? 1.8 : 1, C = longe ? 0.72 : 1;
    // Fogo por fora do miolo, onde o capô se abriu
    this.jorra('capo', 30 * T, dt, 0.6, (a) => {
      const b = entre(-0.6, 3.8);
      this.bola([EX + Math.cos(b) * 0.75, EY + Math.sin(b) * 0.75 + 0.1, EZ - 0.6 + rr(0.9)], [Math.cos(b) * 2.6, Math.sin(b) * 2.6 + 1.2, rr()], { s0: 0.36 * G, s1: entre(0.9, 1.5) * G * k, vida: entre(0.40, 0.62), q0: 0.10, q1: 0.60, calor: C, est: 1.1 * L, sobe: 1, idade: a });
    });
    // Fogo agarrado ao miolo: não corre com o vento, só lambe para trás
    this.jorra('miolo', 16 * T, dt, 0.4, (a) => {
      const b = entre(0, 6.28);
      this.bola([EX + Math.cos(b) * 0.55, EY + Math.sin(b) * 0.55, EZ - 1.3 + rr(0.8)], [Math.cos(b) * 1.5, Math.sin(b) * 1.5 + 0.5, -5], { s0: 0.55 * G, s1: 1.15 * G * k, vida: entre(0.28, 0.42), q0: 0.09, q1: 0.44, calor: C, est: 0.9 * L, freio: 0.25, sobe: 0, idade: a });
    });
    // Jato pelo escape
    this.jorra('escape', 18 * T, dt, 0.36, (a) => this.bola([EX + rr(0.2), EY + rr(0.2), EZ - 2.6], [rr(), rr(), -7], { s0: 0.45 * G, s1: 1.0 * G * k, vida: 0.36, q0: 0.05, q1: 0.46, calor: 1.1 * C, est: 2.1 * L, freio: 0.8, sobe: 0, idade: a }));
    // Fumaça grossa, acesa por baixo
    this.jorra('fumo', 8 * T, dt, 1.6, (a) => this.bola([EX + rr(0.6), EY + 0.3, EZ - 3.0 - Math.random()], [rr(1.4), 1.6, 0], { s0: 0.8 * G, s1: entre(2.8, 3.8) * G, vida: 1.6, q0: 0.52, q1: 1, a: 0.85, freio: 1.2, idade: a }));
    // Combustível que arde na beirada de trás da asa
    if (this.acesa) this.jorra('asa', 26 * T, dt, 0.75, (a) => {
      const e = entre(3.4, this.P.livres.ponta ? 8.6 : 9.6), w = asaEm(e);
      this.bola([e, w.y + 0.05, zs(w.le + w.corda * entre(0.66, 1.0))], [rr(0.8), entre(0.5, 2.5), -2], { s0: 0.42 * G, s1: entre(1.2, 2.2) * G, vida: entre(0.45, 0.75), q0: 0.08, q1: 0.62, calor: C, est: 0.8 * L, sobe: 1.5, idade: a });
    });
    if (this.P.livres.ponta) this.jorra('toco', 12 * T, dt, 0.6, (a) => this.bola([8.9, asaEm(8.9).y + rr(0.15), zs(asaEm(8.9).le + entre(0.4, 2.6))], [1.5, rr(1.5), -2], { s0: 0.45 * G, s1: entre(1.3, 2.0) * G, vida: 0.6, q0: 0.08, q1: 0.62, calor: C, est: 1.3, idade: a }));
    if (this.caiu) this.jorra('racha', 18 * T, dt, 0.7, (a) => {
      const b = rr(Math.PI);
      this.bola([Math.cos(b) * entre(0.4, 1.7), Math.sin(b) * entre(0.4, 1.7), zs(RACHA) - 0.2], [rr(1.5), rr(1.5) + 1, -5], { s0: 0.6 * G, s1: entre(1.6, 2.6) * G, vida: 0.7, q0: 0.10, q1: 0.72, calor: C, est: 1.2, idade: a });
    });
    // Fagulhas e lascas que não param de cair
    if (cheio || (this.sp -= dt) > 0) return;
    this.sp = 0.045;
    this.faiscas([EX, EY, EZ - 2.6], 2, 8, 0.09, FX.ember);
    if (!this.caiu) return;
    this.faiscas([rr(1.6), rr(1.5), zs(RACHA) - 0.6], 2, 9, 0.09, FX.ember);
    if (Math.random() < 0.5) this.faiscas([rr(1.5), rr(1.3), zs(RACHA) - 1], 1, 10, 0.35, { ...FX.chip, life: 2.4, col: [0.8, 0.8, 0.78] });
    void S;
  }
  // taxa por segundo; vida: até quanto tempo atrás vale a pena encher
  jorra(nome, taxa, dt, vida, fn) {
    const T = Math.min(dt, vida), a = (this.jatos[nome] ?? Math.random()) + taxa * T, n = Math.floor(a);
    this.jatos[nome] = a - n;
    for (let i = 0; i < n; i++) fn((T * (i + Math.random())) / n);
  }

  // ---- Ferramentas: tudo no referencial do avião ----
  mundo(v) {
    return _v.set(...v).applyMatrix3(_r);
  }
  bola(p, v, o = {}) {
    const P = this.P, q = P.pt(...p), w = this.mundo(v), i = o.idade || 0, u = P.vel;
    if (o.atraso) o.preso = () => P.pt(...p);
    this.V.solta(q[0] - u.x * i, q[1] - u.y * i, q[2] - u.z * i, u.x + w.x, u.y + w.y, u.z + w.z, o);
  }
  fumaca(p, n, sp, s0, s1, vida) {
    for (let i = 0; i < n; i++) this.bola(p.map((q) => q + rr(0.6)), [rr(sp), entre(0.2, 1) * sp, rr(sp)], { s0, s1: s1 * entre(0.7, 1.1), vida: vida * entre(0.8, 1.15), q0: 0.46, q1: 1, a: 0.9, atraso: entre(0.05, 0.4), sobe: 1.6 });
  }
  faiscas(p, n, sp, s0 = 0.07, tipo = { ...FX.spark, life: 0.9, drag: 0.6, g: 5 }) {
    const q = this.P.pt(...p), v = this.P.vel;
    for (let i = 0; i < n; i++) this.g.parts.spawn(q[0], q[1], q[2], v.x + rr(sp / 2), v.y + rr(sp / 2) + sp * 0.1, v.z + rr(sp / 2), { ...tipo, s0, wind: 0 });
  }
  naco(p, v, s, vida) {
    const w = this.mundo(v), u = this.P.vel;
    this.nacos.push({ p: this.P.pt(...p), v: [u.x + w.x, u.y + w.y, u.z + w.z], s, vida, t: 0, a: Math.random() });
  }
  // Pedaços em chamas: caem deixando fogo que vira fumaça
  pedacos(dt) {
    for (const n of this.nacos) {
      const d = Math.exp(-0.55 * dt), f = 1 - n.t / n.vida, t0 = n.a;
      n.t += dt;
      n.v = [n.v[0] * d, n.v[1] * d - 9.8 * dt, n.v[2] * d];
      n.a += 24 * dt;
      for (let i = Math.floor(t0) + 1; i <= n.a; i++) {
        const b = ((n.a - i) / Math.max(1e-6, n.a - t0)) * dt;
        this.V.solta(n.p[0] + n.v[0] * (dt - b), n.p[1] + n.v[1] * (dt - b), n.p[2] + n.v[2] * (dt - b), n.v[0] * 0.55, n.v[1] * 0.55, n.v[2] * 0.55, { s0: 0.42 * n.s * (0.4 + 0.6 * f), s1: 1.0 * n.s * (0.4 + 0.6 * f), vida: 0.62, q0: 0.08, q1: 0.92, calor: 1.1, freio: 1.6, est: 1.9, idade: b });
      }
      for (let i = 0; i < 3; i++) n.p[i] += n.v[i] * dt;
    }
    this.nacos = this.nacos.filter((n) => n.t < n.vida);
  }
  // Solta uma peça do motor. v: velocidade; w: giro (rad/s); em: onde ela começa, no referencial do motor
  arranca(id, v, w, o = {}) {
    const [c, cd] = PECAS[id];
    this.soltas[id] = { c, cd: o.cd ?? cd, p: new Vector3(...(o.p || o.em || c)), q: o.q || new Quaternion().setFromUnitVectors(_z, _v.set(rr(o.em ? 1 : 0), rr(o.em ? 1 : 0), 1).normalize()), v: new Vector3(...v), w: new Vector3(...w), t: 0 };
    this.P.mostra(true, id);
  }
  poeSolta(id, p, q, c) {
    const d = this.P.dyn[id].q;
    d.matrix.makeTranslation(EX + p.x, EY + p.y, EZ + p.z).multiply(_m.makeRotationFromQuaternion(q)).multiply(_n.makeTranslation(-c[0], -c[1], -c[2]));
    if (id === 'ventRuim') d.matrix.multiply(_m.makeRotationX(Math.PI / 2));
    d.matrixWorldNeedsUpdate = true;
  }
  voam(dt) {
    // Portas do capô: o vento entra por baixo e as escancara pela dobradiça de cima, até arrancar
    for (const id of Object.keys(this.portas)) {
      const lado = id === 'capoA' ? -1 : 1, u = clamp((this.t - this.portas[id]) / 0.30), th = lado * (2.15 * u * u + 0.10 * Math.sin(u * 40) * (1 - u)), c = PECAS[id][0], cs = Math.cos(th), sn = Math.sin(th), x = c[0] - DOBRA[0], y = c[1] - DOBRA[1];
      const p = new Vector3(DOBRA[0] + x * cs - y * sn, DOBRA[1] + x * sn + y * cs, 0), q = new Quaternion().setFromAxisAngle(_z, th);
      this.poeSolta(id, p, q, c);
      if (u < 1) continue;
      delete this.portas[id];
      this.arranca(id, lado < 0 ? [-3.5, 8.5, 1] : [2.5, 9.5, 0], lado < 0 ? [-5, 2, -7] : [-6, -2, 6], { p: p.toArray(), q });
      this.P.mostra(true, 'tiras');
      this.faiscas([EX + p.x, EY + p.y, EZ], 14, 18);
      bus.emit('film', { k: 'chapa' });
    }
    const vento = this.P.vel.length(), G = this.P.baixo;
    for (const id of Object.keys(this.soltas)) {
      const s = this.soltas[id];
      if (s.t > 9) continue;
      const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n;
      for (let i = 0; i < n; i++) {
        _v.set(-s.v.x, -s.v.y, -vento - s.v.z);
        s.v.addScaledVector(_v, _v.length() * s.cd * h).addScaledVector(G, 9.8 * h);
        s.p.addScaledVector(s.v, h);
      }
      const a = s.w.length() * dt;
      if (a > 1e-5) s.q.premultiply(_q.setFromAxisAngle(_v.copy(s.w).normalize(), a));
      s.t += dt;
      if (s.t > 2.6 || s.p.length() > 90) {
        s.t = 10;
        this.P.mostra(false, id);
      } else this.poeSolta(id, s.p, s.q, s.c);
    }
  }
}
