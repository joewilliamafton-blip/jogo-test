// Filme da abertura: o voo 417 pelos olhos de Davi, os pilotos lutando com o avião e a queda vista de fora.
// Quase tudo é uma tomada só: OLHOS diz para onde ele olha, ETAPAS o que as mãos fazem, ENERGIA e voo() o que acontece em volta.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { seatZ, zs, BINS, COL, ENG, FL, MESA, NOSE, PILOTO, RACHA, MALAS } from './intro-plane.js';
import { CARTA } from '../world/pois/plane-set.js';
import { asaEm } from '../world/pois/airliner.js';
import { bus } from '../utils/events.js';
import { frameShot, ease } from '../utils/shot.js';
import { FX } from '../world/particles.js';
import { clamp, lerp, smoothstep, damp } from '../utils/math.js';

// Cortes da cena, em segundos
export const CUT = { notebook: 0, janela: 8.6, motor: 15.0, panico: 20.2, cockpit: 28.0, cartao: 38.0, mascara: 41.4, cinto: 45.6, abaixa: 49.6, fora: 55.0, rasga: 59.6, mergulho: 63.0, impacto: 66.4, preto: 69.0, olhos: 71.2, levanta: 80.4, fim: 83.2 };
export const ORDER = Object.keys(CUT);
export const LINES = [
  [0.8, '— Sessenta e um… sessenta e dois…', 3.2], [4.2, '— Sessenta e três. Fechou a conta.', 2.5], [6.9, '— E o seis A, não dorme?', 1.9], [8.9, '— Só quando pousar.', 1.8],
  [11.6, '— Que luz é aquela?', 2.0], [17.9, '— O motor! O motor está pegando fogo!', 2.7], [21.0, '— Que porra é essa? Justo no dia que eu ia viajar.', 3.7], [25.2, '— Todo mundo sentado! Cintos! Agora!', 2.5],
  [28.3, '— Fogo no motor um!', 1.7], [30.2, '— Não apaga! Está puxando para a esquerda!', 2.5], [32.9, '— Controle, Rotasul quatro um sete. Controle?', 2.8], [35.9, '— Terra… tem terra embaixo!', 2.0],
  [38.2, '— O cartão! Façam o que está no cartão!', 2.9], [41.6, '— Máscara no rosto! Respira!', 2.8], [45.8, '— Aperta o cinto! Mais forte!', 2.8], [49.8, '— Posição de impacto! Cabeça baixa!', 2.6], [52.6, '— Cabeça baixa! Ninguém levanta!', 2.3],
  [73.8, 'Fumaça. Gosto de sangue na boca. Estou vivo.', 3.4], [78.4, 'O corredor fechou. Preciso sair daqui.', 3.2],
];
export const BOOM = 17.2, PONTA_T = 60.1, RABO_T = 61.3, HIT1 = 66.75, HIT2 = 68.1;
// Deixas de som, disparadas uma vez quando o relógio passa por elas
export const CUES = [
  [0, 'cabine'], [11.4, 'clarao'], [15.9, 'estilhaco'], [BOOM, 'explode'], [20.3, 'panico'], [21.5, 'sino'], [21.9, 'mascaras'], [24.55, 'fecha'], [27.0, 'guarda'], [28, 'cockpit'], [35.3, 'terreno'], [38, 'cabine2'], [52.0, 'gritos'],
  [55, 'fora'], [PONTA_T, 'rasga'], [RABO_T, 'rasga2'], [63, 'mergulho'], [66.4, 'dentro'], [HIT1, 'batida'], [HIT2, 'batida2'], [69, 'agua'], [71.2, 'praia'],
];
// O que o jogador cumpre junto com Davi: [nome, quando aparece, quando ele faz sozinho, duração do gesto, texto do botão]
export const PASSOS = [['mascara', 41.9, 43.6, 1.25, 'Colocar a máscara'], ['cinto', 45.9, 47.7, 1.4, 'Apertar o cinto'], ['abaixa', 49.9, 51.4, 0.8, 'Baixar a cabeça']];

const SX = COL[2], SZ = seatZ(6) - 0.03, CX = PILOTO.x, CZ = PILOTO.z;
// Bola de fogo: fumaça acesa que incha e apaga
const BOLA = { ...FX.smoke, add: 3.2, a: 0.55, g: -1, drag: 1.6 };
const FORA = { fora: 1, rasga: 1, mergulho: 1 };
export const deFora = (S) => !!FORA[S];
// Olhos de Davi: [segundo, giro para a esquerda, para cima, inclinação, campo de visão, corpo para a esquerda, alto, frente]
const OLHOS = [
  [0, 0.05, -0.90, 0, 56, 0, 0, 0], [5.4, 0.03, -0.86, 0, 58, 0, 0, 0], [6.5, 0.03, -0.80, 0, 58, 0, 0, 0], [7.45, -1.40, 0.13, 0.02, 56, 0, 0, 0], [9.6, -1.52, 0.12, 0.02, 56, 0, 0, 0],
  [10.9, 1.05, -0.08, 0, 62, 0.03, 0, 0], [12.3, 1.58, -0.30, -0.02, 62, 0.07, -0.05, 0], [13.9, 1.88, -0.51, -0.03, 58, 0.08, -0.06, 0], [15.1, 1.90, -0.52, -0.03, 57, 0.08, -0.06, 0],
  [15.85, 1.42, -0.22, -0.02, 60, 0.08, -0.05, 0], [16.4, 1.46, -0.25, -0.02, 60, 0.08, -0.05, 0], [17.05, 1.82, -0.49, -0.02, 58, 0.08, -0.06, 0], [BOOM + 0.02, 1.88, -0.51, -0.02, 58, 0.08, -0.06, 0],
  [BOOM + 0.26, 1.50, -0.14, 0.15, 66, -0.06, 0.03, -0.05], [18.35, 1.88, -0.50, 0.03, 60, 0.08, -0.05, 0], [19.9, 1.95, -0.50, 0.02, 57, 0.09, -0.05, 0],
  [20.9, -0.46, 0.02, 0.02, 64, 0, 0, 0], [22.0, -0.60, 0.03, -0.03, 64, 0, 0, 0], [22.9, -1.72, -0.02, 0.05, 64, -0.04, 0.02, 0], [23.4, -1.62, -0.05, 0.03, 64, -0.03, 0.02, 0],
  [24.0, 0.03, -0.80, 0, 60, 0, 0, 0], [25.3, 0.0, -0.80, 0, 60, 0, 0, 0], [26.2, -0.06, -0.80, 0, 60, 0, 0, 0], [26.9, 0.0, -0.98, 0.02, 60, 0, 0, 0.02], [27.6, -0.40, -0.02, 0, 64, 0, 0, 0], [28.0, -0.46, 0.0, 0, 64, 0, 0, 0],
  [38.0, 0.02, -0.76, 0, 52, 0, 0, 0], [40.9, -0.02, -0.73, 0.02, 48, 0, 0, 0.02], [41.6, -0.74, -0.20, 0.02, 62, 0, 0, 0], [43.4, -0.70, -0.22, 0, 62, 0, 0, 0], [44.6, -0.52, 0.0, 0.02, 64, 0, 0, 0], [45.3, -0.95, 0.0, 0.03, 64, 0, 0, 0],
  [46.1, 0.0, -1.25, 0, 62, 0, 0.02, 0], [48.8, 0.0, -1.27, 0, 60, 0, 0.02, 0], [49.5, -0.55, -0.06, 0, 64, 0, 0, 0], [50.2, -0.70, -0.04, 0.02, 64, 0, 0, 0],
  [51.0, -0.62, -0.22, 0.04, 66, 0, 0, 0], [52.1, -1.02, -0.12, 0.10, 66, 0, 0, -0.10], [53.6, -1.24, -0.08, 0.12, 64, 0, 0, -0.10], [55.0, -0.95, -0.12, 0.06, 64, 0, 0, -0.10],
  [66.4, -0.98, -0.06, 0.08, 66, 0, 0.02, -0.10], [HIT1, -0.92, -0.08, 0.05, 66, 0, 0.02, -0.10], [HIT1 + 0.18, -0.80, -0.36, -0.16, 72, 0, -0.04, -0.04], [67.7, -0.95, 0.02, 0.16, 70, 0, 0.02, -0.10], [HIT2, -0.85, -0.06, 0.05, 68, 0, 0.02, -0.10],
  [HIT2 + 0.2, -0.60, -0.60, -0.40, 76, 0, -0.06, -0.04], [69.2, -0.50, -0.70, -0.45, 76, 0, -0.08, -0.04],
];
// Notebook no referencial de quem está sentado: [segundo, x, y, z, giros x y z, abertura da tampa]. Origem na dobradiça
const NB = [
  [0, 0, 0.687, 0.385, 0, 0, 0, 0.28], [23.95, 0, 0.687, 0.385, 0, 0, 0, 0.28], [24.6, 0, 0.687, 0.385, 0, 0, 0, -1.552], [24.85, 0, 0.687, 0.385, 0, 0, 0, -1.552], [25.45, -0.30, 0.83, 0.33, 0.30, 0.10, 0.16, -1.552],
  [26.0, -0.29, 0.82, 0.31, 0.45, 0.06, 0.12, -1.552], [26.5, -0.01, 0.76, 0.43, 1.20, 0, 0, -1.552], [27.0, 0, 0.475, 0.535, 1.385, 0, 0, -1.552],
];
const MESA_K = [[25.35, 0], [26.05, 1.37]];
// Inclinação do avião: [segundo, giro (negativo derruba a asa esquerda), nariz para cima]
const ATIT = [
  [0, 0.01, 0.02], [BOOM, 0, 0.02], [17.7, -0.22, -0.10], [18.7, -0.09, -0.03], [20.4, -0.15, -0.07], [24, -0.26, -0.13], [28, -0.36, -0.19], [38, -0.34, -0.22], [42, -0.50, -0.26], [45.6, -0.40, -0.30], [50, -0.52, -0.36], [55, -0.66, -0.44],
];
const COCK = [[28, -0.30, -0.12], [30, -0.44, -0.17], [32, -0.34, -0.20], [35, -0.52, -0.25], [38, -0.60, -0.32]];
const QUEDA = [[55, -0.34, 0.0], [57.4, -0.50, 0.0], [59.6, -0.62, 0.0], [PONTA_T, -0.66, 0], [61.2, -1.00, 0.0], [63, -1.24, 0.0], [64.6, -1.05, 0.0], [66.4, -0.80, 0.0]];
// Trajetória da queda: curva que sai do mar ao sul e desce na praia
const ROTA = [[330, 470, 1720], [210, 455, 1290], [-70, 250, 800], [-84, 9, 400]];

const _m = new Matrix4(), _l = new Matrix4(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _up = new Vector3(), _q = new Quaternion(), _e = new Euler(), _z = new Vector3(0, 0, 1), _v = new Vector3();
// Valor da tabela no instante t, com partida e parada macias entre as linhas
export function keys(K, t) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = smoothstep(a[0], b[0], t);
  return a.slice(1).map((v, j) => lerp(v, b[j + 1], u));
}
export const pulse = (t, a, b, c) => smoothstep(a, b, t) * (1 - smoothstep(b, c, t));
export const wob = (t, s) => Math.sin(t * 7.1 + s) * 0.5 + Math.sin(t * 13.7 + s * 2.3) * 0.32 + Math.sin(t * 23.9 + s * 4.1) * 0.18;
const dir = (yaw, pitch, o) => o.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
const bez = (u, o, k = 0) => {
  const v = 1 - u, w = k ? [-3 * v * v, 3 * v * v - 6 * u * v, 6 * u * v - 3 * u * u, 3 * u * u] : [v * v * v, 3 * u * v * v, 3 * u * u * v, u * u * u];
  return o.set(...[0, 1, 2].map((i) => ROTA.reduce((s, p, j) => s + p[i] * w[j], 0)));
};
// Instantes em que ele aperta cada tecla, com o ritmo irregular de quem pensa enquanto escreve
const TECLAS = (() => {
  const l = [], n0 = CARTA.length - 46;
  let t = 0.15;
  for (let i = n0; i < CARTA.length; i++) {
    const c = CARTA[i], r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    t += 0.075 + r * 0.075 + (c === '\n' ? 0.12 : c === '.' ? 0.1 : c === ' ' ? 0.03 : 0);
    l.push([t, i + 1, r < 0.5 ? 'R' : 'L', r]);
  }
  return l;
})();
export const DIGITA_FIM = TECLAS.at(-1)[0];

// Alvo de mão: [x, y, z, polegar xyz, dedos xyz], no referencial dos pés
const mixH = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const espelho = (h) => [-h[0], h[1], h[2], -h[3], h[4], h[5], -h[6], h[7], h[8]];
const par = (R, d = 0.35, L = espelho(R), e = d) => ({ R, L, dR: d, dL: e });
// Mão presa a um objeto: ponto e direções no referencial dele
const preso = (M, h) => {
  _a.set(h[0], h[1], h[2]).applyMatrix4(M);
  _b.set(h[3], h[4], h[5]).transformDirection(M);
  _c.set(h[6], h[7], h[8]).transformDirection(M);
  return [..._a.toArray(), ..._b.toArray(), ..._c.toArray()];
};

export class Film {
  constructor(g, P) {
    Object.assign(this, { g, P, k: 0, n: 0, feito: {}, pede: null, fogoK: 0, sp: 0, shakeV: 0, foco: new Vector3() });
    this.olho = new Vector3();
    this.nbM = new Matrix4();
    this.pend = { a: 0, va: 0, b: 0, vb: 0 };
    this.off = bus.on('filmDo', (e) => this.pede && e.k === this.pede[0] && this.faz(this.pede));
    P.davi.look = [0, -0.5];
    this.malas = MALAS.map((_, i) => ({ i, go: 0 }));
    for (const i of [0, 1, 2, 3, 4]) P.mostra(false, 'mala' + i);
    P.mostra(false, 'cartao', 'minhaMascara', 'mangueira', 'estilhaco', 'rasgoF', 'rasgoR', 'cintoP');
    P.brilho.visible = P.clarao.visible = false;
  }
  faz(p) {
    this.feito[p[0]] = this.t;
    this.pede = null;
    bus.emit('filmAsk', { k: null });
    bus.emit('filmStep', { k: p[0] });
  }
  // Quanto do gesto já aconteceu, de 0 a 1
  gesto(k) {
    const i = PASSOS.findIndex((p) => p[0] === k), t0 = this.feito[k];
    return t0 === undefined ? 0 : clamp((this.t - t0) / PASSOS[i][3]);
  }
  passos(t) {
    for (const p of PASSOS) {
      if (this.feito[p[0]] !== undefined) continue;
      if (t >= p[2]) this.faz(p);
      else if (t >= p[1] && this.pede !== p) {
        this.pede = p;
        bus.emit('filmAsk', { k: p[0], t: p[4], T: p[2] - p[1] });
      }
    }
  }

  // ---- Um quadro do filme ----
  update(I, cam, dt, t, S, first) {
    const P = this.P;
    this.t = t;
    this.I = I;
    this.passos(t);
    // Turbulência: quase nada, a explosão, a queda e as duas batidas
    const b1 = pulse(t, HIT1 - 0.03, HIT1 + 0.05, HIT1 + 1.0), b2 = pulse(t, HIT2 - 0.03, HIT2 + 0.05, HIT2 + 1.6), ex = pulse(t, BOOM - 0.02, BOOM + 0.05, BOOM + 1.3);
    let r = 0.05 + ex * 2.2 + 0.42 * smoothstep(BOOM, BOOM + 0.6, t) + 0.35 * smoothstep(38, 44, t) + 0.25 * smoothstep(49, 54, t) + b1 * 2.8 + b2 * 4;
    if (deFora(S)) r = 0.12;
    this.shakeV = r;
    P.sway = [wob(t * 0.55, 8) * r * 0.7 - ex * 1.4, wob(t * 0.5, 9) * r * 0.35 + b1 * 2.4 + b2 * 3.4, wob(t * 0.8, 10) * r];
    this.fogoK = t < BOOM ? 0 : (0.72 + 0.16 * Math.sin(t * 23) * Math.sin(t * 9.3 + 1) + 0.12 * Math.sin(t * 41 + 2)) * (1 + 0.8 * pulse(t, BOOM, BOOM + 0.1, BOOM + 1.6));
    this.voo(t, S, r);
    const o = keys(OLHOS, t);
    this.mira = [o[0], o[1]];
    P.show(deFora(S) ? 'fora' : S === 'cockpit' ? 'cockpit' : 'cabine');
    this.energia(t, S, dt);
    this.coisas(t, dt, S);
    this.elenco(t, dt, S);
    P.maskK = Math.max(0, t - 21.95);
    P.update(dt);
    this.fogo(t, dt, S, cam, first);
    if (deFora(S)) this[S](cam, t - CUT[S], t, dt);
    else if (S === 'cockpit') this.cockpit(cam, t - CUT.cockpit, t);
    else this.olhar(cam, t, dt);
    this.foco.copy(S === 'mergulho' ? cam.position : P.pos);
  }

  // ---- Onde o avião está e como ele voa ----
  voo(t, S, r) {
    const P = this.P, ra = wob(t * 0.16, 11) * r * 0.05, pa = wob(t * 0.13, 12) * r * 0.02;
    if (S === 'cockpit') {
      const q = t - CUT.cockpit, [ro, pi] = keys(COCK, t);
      P.fly(120 - 4 * q, 900 - 6 * q - 2.6 * q * q, 2350 - 62 * q, Math.PI + 0.02 * q, pi + pa, ro + ra * 1.3, 62);
    } else if (deFora(S)) {
      const u = clamp((t - CUT.fora) / (CUT.impacto - CUT.fora)), [ro] = keys(QUEDA, t);
      bez(u, _a);
      bez(u, _d, 1).multiplyScalar(1 / (CUT.impacto - CUT.fora));
      const h = Math.hypot(_d.x, _d.z), solto = smoothstep(RABO_T, RABO_T + 1.6, t);
      P.fly(_a.x, _a.y, _a.z, Math.atan2(_d.x, _d.z) + 0.05 * Math.sin(t * 1.3) + solto * 0.16, Math.atan2(_d.y, h) - 0.05 - solto * 0.10 + pa * 2, ro + ra + solto * 0.10 * Math.sin(t * 3.1), 0, _d);
    } else if (t >= CUT.impacto) {
      // Já rente à água rasa: a barriga bate, quica e bate de novo
      const q = t - CUT.impacto, v = q < HIT1 - CUT.impacto ? 80 : 58, z = 690 - 80 * Math.min(q, HIT1 - CUT.impacto) - 58 * Math.max(0, q - (HIT1 - CUT.impacto)), k = clamp((t - HIT1) / (HIT2 - HIT1));
      const y = t < HIT1 ? lerp(7.5, 2.3, q / (HIT1 - CUT.impacto)) : t < HIT2 ? 2.3 + 1.7 * Math.sin(k * Math.PI) : 1.9;
      P.fly(-84, y, z, Math.PI, t < HIT1 ? -0.16 : 0.05 * Math.sin(k * 3), -0.34 + 0.16 * k + ra, v);
    } else {
      const [ro, pi] = keys(ATIT, t), B = t >= CUT.cartao, q = B ? t - CUT.cartao : t;
      const y = B ? 520 - 9 * q - 0.35 * q * q : 900 - 24 * Math.max(0, t - BOOM);
      P.fly(B ? 700 - 62 * q : 1044 - 62 * q, y, B ? -1400 : -1500, -Math.PI / 2, pi + pa, ro + ra, 62);
    }
  }

  // ---- Luzes: a cabine calma, o clarão do fogo pelas janelas e a emergência ----
  energia(t, S, dt) {
    const P = this.P, I = this.I, L = I.L, F = P.u.uCaF.value, V = P.u.uCaV.value, D = P.u.uCaD.value, cock = S === 'cockpit', fora = deFora(S), fk = this.fogoK;
    const pisca = Math.sin(t * 61) * Math.sin(t * 37 + 1) > 0.1 ? 1 : 0.12;
    const on = t < BOOM ? 1 : t < BOOM + 1.1 ? pisca : t < 21.2 ? (Math.sin(t * 3.1) > 0.92 ? pisca : 0.85) : t < 22.1 ? pisca * 0.6 : t < 28 ? 0.10 : 0;
    const em = smoothstep(21.4, 21.9, t) * (t > HIT1 ? (Math.sin(t * 47) > -0.1 ? 0.9 : 0.15) : 1) * (t > HIT2 ? 0.4 : 1), beat = 0.5 + 0.5 * Math.sin(t * 4.6), red = em * (0.5 + 0.5 * beat * beat);
    const roxo = t < 15 ? pulse(t, 11.2, 11.9, 14.6) : 0;
    P.power('sanca', 0.55 * on);
    P.power('leitura', 9 * on);
    P.power('piso', 0.12 + 1.7 * em);
    P.power('aviso', t > BOOM + 0.7 ? 2.6 * Math.max(on, em) * (0.6 + 0.4 * Math.sign(Math.sin(t * 9))) : 0);
    P.power('saida', 0.9 * on + 1.7 * em);
    P.power('alarme', cock ? 5.5 * (0.12 + 0.88 * beat ** 3) : 0);
    P.power('janelas', (fora ? 1.5 : 0) * (t > RABO_T ? pisca : 1));
    F.set(0.105 * on + 0.052 * em + 0.040 * red + 0.010, 0.076 * on + 0.043 * em + 0.006 * red + 0.010, 0.047 * on + 0.036 * em + 0.005 * red + 0.012, 0.18);
    if (cock) F.set(0.026 + 0.045 * beat ** 3, 0.028 + 0.006 * beat ** 3, 0.036 + 0.005 * beat ** 3, 0.30);
    // O fogo entra recortado pelas janelas da esquerda e treme na cabine
    const w = cock || fora ? 0 : fk;
    V.set(1.10 * w + 0.42 * roxo, 0.40 * w + 0.15 * roxo, 0.075 * w + 0.95 * roxo, 1);
    D.set(-0.86, 0.36 + 0.05 * Math.sin(t * 8.3), 0.30 + 0.06 * Math.sin(t * 5.7 + 1), fora ? 1 : 0).normalize();
    D.w = 0;
    P.uCl.uClV.value.set(0.9 * w + 0.3 * roxo, 0.32 * w + 0.1 * roxo, 0.06 * w + 0.7 * roxo);
    this.g.story?.flare?.(roxo);
    P.uBe.value = 1;
    L.length = 0;
    const put = (p, r, c, k) => {
      const q = P.pt(...p);
      if (k > 0.002) L.push({ x: q[0], y: q[1], z: q[2], r, c: c.map((v) => v * k) });
    };
    if (cock) {
      put([0, 1.05, NOSE + 0.7], 4, [0.55, 0.05, 0.03], 0.25 + beat ** 3);
      put([0, 0.42, NOSE + 2.2], 2.6, [0.16, 0.34, 0.36], P.scr.uPow.value);
      put([3.2, 0.2, NOSE - 2.0], 9, [1.4, 0.52, 0.12], fk * 0.8);
    } else if (fora) {
      put([ENG[0] + 0.4, ENG[1] + 1.4, ENG[2] - 1.2], 24, [9, 3.6, 0.9], fk);
      put([ENG[0] - 1.8, ENG[1] - 0.4, ENG[2] + 1.6], 16, [5, 2.1, 0.5], fk);
      if (t > PONTA_T) put([9.2, asaEm(9).y + 0.7, zs(asaEm(9).le + 1.4)], 14, [6, 2.4, 0.6], 0.6 + 0.4 * Math.sin(t * 27) + 2 * pulse(t, PONTA_T, PONTA_T + 0.06, PONTA_T + 0.7));
      if (t > RABO_T) put([0, 0.4, zs(RACHA) - 0.6], 18, [7, 2.9, 0.7], 0.6 + 0.3 * Math.sin(t * 21 + 1) + 2.5 * pulse(t, RABO_T, RABO_T + 0.06, RABO_T + 0.8));
    } else {
      const tela = clamp((keys(NB, t)[6] + 1.3) / 1.4), calmo = t < BOOM;
      put([SX - 0.28, 0.86, SZ + 0.16], 2.1, [0.85, 0.62, 0.40], on);
      put([SX, 0.26, SZ + 0.20], 1.25, [0.40, 0.52, 0.64], tela * (S === 'cartao' ? 0 : 1) * (t < 28 ? 1 : 0));
      if (calmo) put([2.5, 0.1, 8.0], 10, [1.0, 1.05, 1.15], 1.0); // farol que ilumina a asa e o motor
      else put([ENG[0] - 0.2, ENG[1] + 1.5, ENG[2] - 0.6], 11, [5.0, 2.0, 0.5], fk * lerp(0.10, 1, smoothstep(0.6, 1.2, this.mira?.[0] || 0)));
      if (t > 21) put([0, 1.5, 7.4], 5.5, [0.60, 0.07, 0.04], red);
      if (t >= 21.4) put([SX - 0.55, 1.08, SZ + 0.02], 2.7, [0.66, 0.52, 0.40], 0.8 * em); // luz de emergência sobre a poltrona
    }
    const gl = clamp(pulse(t, 28.2, 28.6, 29.6) + 0.8 * pulse(t, 33.8, 34.2, 35.2), 0, 1);
    P.scr.uPow.value = 1.05 * (gl > 0.3 && Math.sin(t * 71) > 0.4 ? 0.3 : 1);
    P.scr.uGl.value = gl;
    P.nbU.uPow.value = 0.55;
    P.cardU.uPow.value = damp(P.cardU.uPow.value, 0.17 + 0.05 * beat * em, 6, dt);
    P.cardU.uTom.value.set(1, 0.80 - 0.10 * beat, 0.66 - 0.14 * beat);
  }

  // ---- Motor: a ventoinha, o estilhaço, a explosão e o que queima ----
  fogo(t, dt, S, cam, first) {
    const P = this.P, G = this.g.parts, k = this.fogoK, fora = deFora(S);
    P.queima(k, t >= BOOM);
    P.chama.userData.u.uL.value.set(fora ? 10 : 7, fora ? 1.55 : 1.15, fora ? 1 : 0.8);
    this.gi = (this.gi || 0) + dt * 34;
    P.gira(this.gi);
    // O estilhaço sobe da ilha, faz a curva à frente da asa e é engolido pelo motor
    const e = clamp((t - 15.6) / (BOOM - 15.6)), vis = t > 15.6 && t < BOOM;
    P.mostra(vis, 'estilhaco');
    P.brilho.visible = vis;
    if (vis) {
      const u = e ** 1.35, v = 1 - u, p = [0, 1, 2].map((i) => v * v * [62, -26, 26][i] + 2 * u * v * [15, 0.5, 26][i] + u * u * [ENG[0], ENG[1] + 0.1, ENG[2] + 1.75][i]);
      P.poe('estilhaco', ...p, t * 9, t * 7, t * 5, 1.25);
      P.brilho.matrix.makeTranslation(...p);
      P.brilho.userData.u.uK.value = 1.1 + 0.3 * Math.sin(t * 50);
    }
    const c = pulse(t, BOOM - 0.02, BOOM + 0.05, BOOM + 0.6);
    P.clarao.visible = c > 0.01;
    P.clarao.userData.u.uK.value = c * 0.9;
    const solta = (p, n, sp, o) => {
      const q = P.pt(...p), v = P.vel;
      for (let i = 0; i < n; i++) G.spawn(q[0], q[1], q[2], v.x + (Math.random() - 0.5) * sp, v.y + (Math.random() - 0.4) * sp, v.z + (Math.random() - 0.5) * sp, { ...o, wind: 0 });
    };
    if (t >= BOOM && !this.boom) {
      this.boom = 1;
      solta([ENG[0], ENG[1] + 0.3, ENG[2] + 1.2], 34, 26, { ...FX.spark, s0: 0.07, life: 0.9, drag: 0.6, g: 5 });
      solta([ENG[0], ENG[1] + 0.4, ENG[2] + 0.2], 12, 9, { ...BOLA, s0: 1.0, s1: 3.2, life: 0.6, col: [1, 0.40, 0.09] });
      solta([ENG[0], ENG[1] + 0.4, ENG[2] + 0.2], 8, 8, { ...FX.smoke, s0: 1.2, s1: 4.5, life: 1.6, drag: 1.4, a: 0.5, col: [0.16, 0.15, 0.15] });
      this.g.player.cam.shake?.(0.6);
    }
    if (t > PONTA_T && !this.ponta) {
      this.ponta = 1;
      P.solta('ponta', [13, asaEm(13).y, zs(asaEm(13).le + 1.4)], [3.5, 9, -20], [0.8, 0.6, -5.2]);
      solta([8.9, asaEm(8.9).y, zs(asaEm(8.9).le + 1.5)], 30, 24, { ...FX.spark, s0: 0.10, life: 1.0, drag: 0.5, g: 5 });
      solta([8.9, asaEm(8.9).y, zs(asaEm(8.9).le + 1.5)], 12, 10, { ...BOLA, s0: 0.9, s1: 3.4, life: 0.7, col: [1, 0.38, 0.08] });
    }
    if (t > RABO_T && !this.rabo) {
      this.rabo = 1;
      P.solta('rabo', [0, 0.6, zs(31)], [-1.5, 6, -19], [0.95, 0.30, 0.55]);
      P.mostra(true, 'rasgoF', 'rasgoR');
      for (const y of [-1.6, 0, 1.7]) solta([(Math.random() - 0.5) * 3, y, zs(RACHA)], 16, 26, { ...FX.spark, s0: 0.11, life: 1.1, drag: 0.5, g: 5 });
      solta([0, 0, zs(RACHA)], 14, 12, { ...BOLA, s0: 1.2, s1: 4.2, life: 0.7, col: [1, 0.38, 0.08] });
    }
    // Destroços e fagulhas que continuam caindo de quem se rasgou
    if (fora && (this.sp -= dt) <= 0) {
      this.sp = 0.05;
      solta([ENG[0], ENG[1], ENG[2] - 2.6], 2, 7, { ...FX.ember, s0: 0.09, life: 1.4, g: 2 });
      if (this.rabo) solta([(Math.random() - 0.5) * 3.2, (Math.random() - 0.5) * 3, zs(RACHA) - 0.6], 2, 9, { ...FX.ember, s0: 0.09, life: 1.2, g: 2 });
      if (this.rabo && Math.random() < 0.5) solta([(Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2.6, zs(RACHA) - 1], 1, 10, { ...FX.chip, s0: 0.35, life: 2.4, col: [0.8, 0.8, 0.78] });
    }
    P.chamaAsa.visible = !!this.ponta;
    P.chamaRabo.visible = !!this.rabo;
    if (first && (S === 'fora' || S === 'cartao' || S === 'cockpit' || S === 'impacto')) {
      P.rastro.clear();
      P.rastroR.clear();
    }
    const q = P.pt(ENG[0], ENG[1] + 0.2, ENG[2] - 3.4), on = t >= BOOM && S !== 'cockpit';
    P.rastro.update(dt, ...q, P.vel, on, cam.position);
    if (this.rabo && fora) {
      const f = P.livres.rabo.p;
      P.rastroR.update(dt, f.x, f.y, f.z, P.livres.rabo.v, true, cam.position);
    } else P.rastroR.update(dt, 0, 0, 0, P.vel, false, cam.position);
    P.uCl.uRun.value += dt * 58;
    P.uCl.uClK.value = S === 'janela' || S === 'motor' ? 0.22 : 0;
  }

  // ---- Objetos nas mãos de Davi ----
  coisas(t, dt, S) {
    const P = this.P, dentro = !deFora(S) && S !== 'cockpit', x = SX, y = FL, z = SZ;
    if (!dentro) return;
    // Texto que aparece letra por letra, com um toque para cada uma
    while (this.n < TECLAS.length && t >= TECLAS[this.n][0]) {
      P.nota.escreve(TECLAS[this.n][1]);
      bus.emit('filmKey', { i: this.n++ });
    }
    if (!this.n) P.nota.escreve(CARTA.length - 46);
    const N = keys(NB, t), pulo = 0.018 * pulse(t, BOOM, BOOM + 0.08, BOOM + 0.35);
    this.nbM.makeRotationFromEuler(_e.set(N[3], N[4], N[5], 'YXZ')).setPosition(N[0], N[1] + pulo, N[2]);
    const base = _m.makeTranslation(x, y, z).multiply(this.nbM), poeM = (id, M) => {
      P.dyn[id].q.matrix.copy(M);
      P.dyn[id].q.matrixWorldNeedsUpdate = true;
    };
    poeM('nbBase', base);
    poeM('nbTampa', _l.copy(base).multiply(new Matrix4().makeRotationX(N[6]).setPosition(0, 0.0165, 0)));
    // Mesinha: aberta, depois dobrada contra a poltrona da frente
    this.mesaA = t < 28 ? keys(MESA_K, t)[0] : MESA_K[1][1];
    P.poe('mesa', MESA.x, MESA.y, MESA.z, this.mesaA, 0, 0);
    // Copo de café: escorrega e voa na explosão
    const c = (this.copo ??= { p: [x - 0.150, MESA.y, z + 0.150], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0] });
    if (t > BOOM && t < BOOM + 3) {
      if (!c.go) Object.assign(c, { go: 1, v: [0.9, 1.5, 0.3], w: [5, 2, -9] });
      c.v[1] -= 9.8 * dt;
      for (let i = 0; i < 3; i++) (c.p[i] += c.v[i] * dt), (c.r[i] += c.w[i] * dt);
    }
    P.mostra(t < BOOM + 0.9, 'copo');
    P.poe('copo', ...c.p, ...c.r);
    // Cartão de segurança seguro pelas duas mãos
    const card = t > CUT.cartao - 0.1 && t < 41.75, desce = smoothstep(41.1, 41.7, t);
    P.mostra(card, 'cartao');
    if (card) {
      this.cardM ??= new Matrix4();
      this.cardM.makeRotationFromEuler(_e.set(0.70 + 0.5 * desce, 0, 0.02 * Math.sin(t * 5) + wob(t, 31) * this.shakeV * 0.03)).setPosition(-0.055 + wob(t, 32) * this.shakeV * 0.006, 0.905 - 0.36 * desce + wob(t, 33) * this.shakeV * 0.008, 0.300 + 0.06 * desce);
      poeM('cartao', _m.makeTranslation(x, y, z).multiply(this.cardM));
    }
    // Cinto: tiras do quadril à fivela e a ponta solta que ele puxa
    const g = this.gesto('cinto'), puxa = g < 0.45 ? smoothstep(0.08, 0.36, g) * 0.55 : 0.55 + 0.45 * smoothstep(0.55, 0.88, g), F = [0, lerp(0.625, 0.600, puxa), lerp(0.150, 0.118, puxa)];
    this.puxa = puxa;
    this.fiv = F;
    const w3 = (p) => [x + p[0], y + p[1], z + p[2]], bra = this.gesto('abaixa') > 0.05;
    P.mostra(!bra, 'fivela', 'lingueta', 'cintoE', 'cintoD');
    P.mostra(!bra && t > CUT.cinto - 0.4, 'cintoP');
    P.poe('fivela', ...w3([F[0] + 0.014, F[1], F[2]]), 0.42, Math.PI / 2, 0);
    P.poe('lingueta', ...w3([F[0] - 0.024, F[1] - 0.001, F[2]]), 0.42, Math.PI / 2, 0);
    P.estica('cintoE', w3([0.215, 0.520, -0.075]), w3([F[0] + 0.040, F[1], F[2]]));
    P.estica('cintoD', w3([-0.215, 0.520, -0.075]), w3([F[0] - 0.045, F[1], F[2]]));
    this.pontaC = [F[0] - 0.085 - 0.125 * puxa, F[1] + 0.030 + 0.085 * puxa, F[2] + 0.055 + 0.05 * puxa];
    P.estica('cintoP', w3([F[0] - 0.030, F[1] + 0.008, F[2]]), w3(this.pontaC));
    this.mascara(t, dt);
    this.bagagem(t, dt);
  }
  // Máscara de Davi: pendurada pela mangueira, depois na mão, depois no rosto
  mascara(t, dt) {
    const P = this.P, on = t > 21.95, m = this.pend, G = P.baixo;
    P.mostra(on, 'minhaMascara', 'mangueira');
    if (!on) return;
    const T = t - 22.2, cai = T <= 0 ? 0 : 1 - Math.exp(-T * 5) * Math.cos(T * 15), A = [SX - 0.44, 0.935, SZ + 0.14], l = 0.52 * cai;
    for (const [k, v, f] of [['a', 'va', Math.atan2(G.z, -G.y)], ['b', 'vb', Math.atan2(G.x, -G.y)]]) {
      m[v] += (-(m[k] - f) * 22 - m[v] * 1.5 + Math.sin(t * 13 + (k === 'a' ? 0 : 2)) * this.shakeV * 1.2) * dt;
      m[k] = clamp(m[k] + m[v] * dt, -0.6, 0.6);
    }
    const p = _v.set(0, -Math.max(0.05, l), 0).applyEuler(_e.set(-m.a, 0, m.b)).add(_d.set(...A)).toArray();
    this.penM = p; // onde ela balança; a mão vai buscar aqui
    const k = smoothstep(0.16, 0.80, this.gesto('mascara'));
    // No rosto: acompanha os olhos
    this.rosto ??= new Vector3();
    const [ya, pi] = this.mira || [0, 0];
    this.visao(ya, pi, 0.42);
    this.rosto.copy(this.olho).addScaledVector(_d, 0.060).addScaledVector(_up, -0.103);
    const q = [0, 1, 2].map((i) => lerp(p[i], this.rosto.getComponent(i), k) + (i === 1 ? 0.05 * Math.sin(k * Math.PI) : 0));
    this.mP = q;
    P.poe('minhaMascara', ...q, lerp(0.75 - m.a, -pi, k), lerp(0.2, ya, k), lerp(m.b, 0, k));
    // A mangueira sai do copo, dá a volta por fora do rosto e sobe até o teto: não cruza a vista
    const a = [q[0], q[1] - 0.04, q[2] + 0.03], c = (u, x, y, z) => [0, 1, 2].map((i) => lerp(a[i] + (A[i] - a[i]) * u, (u < 0.5 ? a : A)[i] + [x, y, z][i], k));
    P.arco('mangueira', a, c(0.33, -0.17, -0.11, 0.0), c(0.67, -0.10, -0.44, -0.10), A);
  }
  // Bagagem: um compartimento cede no pânico, os outros na batida
  bagagem(t, dt) {
    const P = this.P, T = [22.35, HIT1 + 0.05, HIT1 + 0.1], B = [[0, -0.98, 1.10, 0.9], [1, 1.12, 1.10, 0.5], [2, -1.1, 1.10, 0.6], [1, 1.05, 1.10, 1.4], [2, -1.05, 1.10, 1.5]];
    BINS.forEach((_, i) => {
      const s = t - T[i];
      P.folha(i, s < 0 ? 0 : clamp(s * 7) * (1 - 0.18 * Math.exp(-s * 3) * Math.cos(s * 20)));
    });
    this.malas.forEach((q, i) => {
      const [b, X, Y, dz] = B[i], t0 = T[b] + 0.08 + i * 0.05, lado = BINS[b][0];
      P.mostra(t > t0 - 0.05 && !(i > 0 && t < HIT1), 'mala' + i);
      if (t < t0) return;
      if (!q.go) Object.assign(q, { go: 1, p: [X, Y, zs(6.47 + BINS[b][1] * 2.132 + dz)], v: [-lado * (0.9 + (i % 3) * 0.5), 0.5, i ? 3.0 + (i % 2) : 0.5], r: [0, lado * 1.57, 0], w: [3 + i, 2 - i, 4 - i * 0.7] });
      const h = MALAS[i][1] / 2, g = P.baixo;
      for (let k = 0; k < 3; k++) {
        q.v[k] += g.getComponent(k) * 9.8 * dt;
        q.p[k] += q.v[k] * dt;
        q.r[k] += q.w[k] * dt;
      }
      // Chão do corredor, encosto das poltronas e o outro lado da cabine
      const chao = Math.abs(q.p[0]) > 0.42 ? FL + 0.62 : FL;
      if (q.p[1] < chao + h) {
        q.p[1] = chao + h;
        q.v = q.v.map((v, k) => (k === 1 ? Math.abs(v) * 0.25 : v * 0.6));
        q.w = q.w.map((v) => v * 0.4);
      }
      if (Math.abs(q.p[0]) > 1.55) (q.p[0] = Math.sign(q.p[0]) * 1.55), (q.v[0] *= -0.3);
      P.poe('mala' + i, ...q.p, ...q.r);
    });
    if (t > HIT1 && t < 69 && (this.sq = (this.sq || 0) - dt) <= 0) {
      this.sq = 0.07;
      const p = P.pt((Math.random() - 0.5) * 1.8, 1.45, SZ + 0.6 + Math.random() * 4), v = P.vel;
      const voa = (n, sp, o) => {
        for (let i = 0; i < n; i++) this.g.parts.spawn(p[0], p[1], p[2], v.x + (Math.random() - 0.5) * sp, v.y + (Math.random() - 0.6) * sp, v.z + (Math.random() - 0.3) * sp, { ...o, drag: 0, wind: 0 });
      };
      voa(6, 3, FX.spark);
      voa(2, 3.5, { ...FX.chip, s0: 0.05 + Math.random() * 0.05, col: [0.85, 0.82, 0.74], life: 1.2, g: 6 });
      voa(1, 1.2, { ...FX.smoke, s0: 0.25, s1: 1.3, a: 0.22, life: 1.3, g: 0, col: [0.34, 0.31, 0.28] });
    }
  }

  // ---- Mãos: cada etapa diz onde elas estão; de uma para a outra elas deslizam ----
  maos(t) {
    const E = this.ETAPAS;
    let i = E.length - 1;
    while (i > 0 && t < E[i][0]) i--;
    const [t0, T, f] = E[i], a = f.call(this, t);
    if (!i || t >= t0 + T) return a;
    const b = E[i - 1][2].call(this, t), k = ease(clamp((t - t0) / T));
    return { R: mixH(b.R, a.R, k), L: mixH(b.L, a.L, k), dR: lerp(b.dR, a.dR, k), dL: lerp(b.dL, a.dL, k) };
  }
  get ETAPAS() {
    return (this.et ??= [
      [-9, 0.1, this.digita], [DIGITA_FIM + 0.05, 0.4, this.descansa], [11.0, 0.8, this.parede], [BOOM + 0.03, 0.16, this.agarra], [18.05, 0.35, this.parede], [20.25, 0.4, this.agarra], [23.35, 0.55, this.tampa], [24.72, 0.35, this.ergue], [26.98, 0.45, this.agarra],
      [38.0, 0.01, this.segura], [41.35, 0.55, this.pega], [44.75, 0.6, this.fivela], [49.05, 0.5, this.agarra], [51.0, 0.7, this.protege],
    ]);
  }
  digita(t) {
    const h = par([-0.078, 0.746, 0.268, 1, 0.10, 0.10, 0.10, -0.24, 0.96], 0.10);
    for (const [a, , m, r] of TECLAS) {
      const d = t - a;
      if (d < -0.09 || d > 0.08) continue;
      const k = 1 - Math.abs(d) / 0.09;
      h[m][1] -= 0.011 * Math.max(0, k);
      h[m][0] += (r - 0.5) * 0.03 * Math.max(0, k);
      h['d' + m] += 0.12 * Math.max(0, k);
    }
    return h;
  }
  descansa() {
    return par([-0.085, 0.728, 0.235, 1, 0.10, 0.2, 0.18, -0.16, 0.97], 0.24);
  }
  parede(t) {
    const d = this.descansa(t);
    return { ...d, L: [0.262, 0.905, 0.135, 0.05, 0.1, 1, 0.12, 1, 0.05], dL: 0.12 };
  }
  agarra(t) {
    // Esquerda na poltrona da frente, direita no braço da própria poltrona: a cabine fica à vista
    const s = this.shakeV * 0.006;
    return { R: [-0.236 + wob(t, 21) * s, 0.672, 0.115, 0.95, -0.15, 0.35, -0.10, -0.30, 0.95], L: [0.130, 1.150 + wob(t, 22) * s, 0.395, -0.95, 0.1, 0.1, 0, 0.30, 0.95], dR: 0.70, dL: 0.62 };
  }
  // Posição de impacto: palmas contra a poltrona da frente, cabeça entre os braços
  protege(t) {
    const s = this.shakeV * 0.005, k = this.gesto('abaixa'), a = this.agarra(t);
    const b = { R: [-0.205 + wob(t, 21) * s, 0.86, 0.440, 0.95, 0.1, 0, 0.05, 0.96, 0.24], L: [0.150, 1.02 + wob(t, 22) * s, 0.405, -0.95, 0.1, 0, 0, 0.96, 0.24] };
    return { R: mixH(a.R, b.R, k), L: mixH(a.L, b.L, k), dR: lerp(a.dR, 0.20, k), dL: lerp(a.dL, 0.20, k) };
  }
  tampa(t) {
    // Dedos na borda de cima da tela; ao fechar, as palmas empurram a tampa
    const a = keys(NB, t)[6], c = Math.cos(a), s = Math.sin(a), y = 0.703 + 0.216 * c, z = 0.385 + 0.216 * s, k = clamp((0.28 - a) / 1.8), h = [-0.088, y + 0.012 + 0.012 * k, z - 0.028 + 0.03 * k, 0.9, 0.05, 0.2 * (1 - k), 0.05, -0.25 - 0.1 * k, 0.97];
    return par(h, lerp(0.42, 0.10, k));
  }
  ergue(t) {
    // A direita leva o notebook por baixo; a esquerda dobra a mesinha e volta para ajudar a guardar
    const R = preso(this.nbM, [-0.128, -0.022, -0.115, 0.1, 0, 1, 1, 0.05, 0.1]), a = this.mesaA, d = MESA.prof * 0.92, sol = smoothstep(26.10, 26.45, t);
    const m = [0.10, MESA.y - FL + d * Math.sin(a) - 0.012 * Math.cos(a), MESA.z - SZ - d * Math.cos(a) - 0.020, -0.85, 0.35 * Math.sin(a), 0.2, 0.05, 0.25 + 0.65 * Math.sin(a), 0.75 - 0.3 * Math.sin(a)];
    const L = preso(this.nbM, [0.128, -0.022, -0.150, -0.1, 0, 1, -1, 0.05, 0.1]);
    return { R, L: mixH(m, L, sol), dR: 0.38, dL: lerp(0.30, 0.38, sol) };
  }
  segura() {
    if (!this.cardM) return this.agarra(this.t);
    return { R: preso(this.cardM, [-0.140, -0.050, 0.012, 0.15, 1, -0.25, 0.42, 0.10, 0.9]), L: preso(this.cardM, [0.140, -0.050, 0.012, -0.15, 1, -0.25, -0.42, 0.10, 0.9]), dR: 0.55, dL: 0.55 };
  }
  pega(t) {
    // A mão vai até a máscara que balança, leva ao rosto, ajeita e solta
    const m = this.mP || [SX - 0.2, 0.4, SZ + 0.3], g = this.gesto('mascara'), a = this.agarra(t), k = smoothstep(0.25, 0.85, g), solta = this.feito.mascara === undefined ? 0 : smoothstep(1.5, 2.1, t - this.feito.mascara);
    const chega = this.feito.mascara === undefined ? 0.88 : 1, r = [m[0] - SX, m[1] - FL, m[2] - SZ];
    const R = [r[0] - 0.035 - 0.05 * (1 - chega), r[1] - 0.045, r[2] + lerp(0.035, 0.050, k), lerp(-0.2, -0.55, k), 0.8, lerp(0.2, 0.1, k), 0.75, lerp(0.25, 0.55, k), lerp(0.55, -0.15, k)];
    return { R: mixH(R, a.R, solta), L: a.L, dR: lerp(0.55, a.dR, solta), dL: a.dL };
  }
  fivela(t) {
    const F = this.fiv || [0, 0.62, 0.14], p = this.pontaC || [-0.1, 0.65, 0.2];
    void t;
    return { R: [p[0] - 0.012, p[1] + 0.012, p[2] + 0.004, 0.75, 0.35, 0.5, 0.55, -0.35, 0.72], L: [F[0] + 0.052, F[1] + 0.030, F[2] - 0.004, -0.75, 0.10, 0.55, -0.62, -0.42, 0.55], dR: 0.66, dL: 0.42 };
  }

  // ---- Elenco ----
  elenco(t, dt, S) {
    const P = this.P, D = P.davi, M = P.marina;
    if (S === 'cockpit') return this.pilotos(t, dt);
    if (deFora(S)) return;
    // Davi: corpo de quem olha; a cabeça não aparece para os próprios olhos
    const o = keys(OLHOS, t), p = D.pose;
    const h = this.maos(t);
    p.hands.R = h.R;
    p.hands.L = h.L;
    p.dedos.R = h.dR;
    p.dedos.L = h.dL;
    p.sp[0] = 6 + 2 * (1 - smoothstep(6.3, 7, t)) + 6 * smoothstep(23.4, 24, t) * (1 - smoothstep(27, 27.6, t)) + 20 * ease(this.gesto('abaixa'));
    p.sp[1] = clamp(o[0] * 16, -22, 22);
    p.sp[2] = clamp(-o[4] * 60, -10, 10);
    D.look = [clamp(o[0], -1.1, 1.1) * 0.75, clamp(o[1], -0.6, 0.4) * 0.6];
    D.geo.setDrawRange(0, D.geo.userData.body);
    P.actor(D, dt, SX, SZ);
    P.u.uBr.value = damp(P.u.uBr.value, t > 50.4 ? 2 : t > BOOM + 0.35 ? 1 : 0, t > 50 ? 2.6 : 3.4, dt);
    P.u.uTr.value = damp(P.u.uTr.value, t > BOOM ? 1 : 0, 2, dt);
    // Marina vem contando pelo corredor, para ao lado do 6A e segue; depois da explosão, segura-se nos encostos
    const a = M.an, c = M.c, para = 6.62, z0 = para + 0.70 * 6.2;
    if (t < BOOM) {
      const z = t < 6.2 ? Math.min(z0 + 0.4, z0 - Math.max(0, t) * 0.70) : t < 9.9 ? para : para - (t - 9.9) * 0.75, anda = (t > 0 && t < 6.2) || t > 9.9;
      c.vel.set(0, 0, anda ? -0.70 : 0);
      c.speed = anda ? 0.70 : 0;
      c.view.set(0.02, 0, z);
      const perto = t > 5.9 && t < 9.7;
      c.viewYaw = damp(c.viewYaw || Math.PI, perto ? Math.PI - 0.85 : Math.PI, 5, dt);
      const n = Math.floor(t * 1.1) % 2 ? 1 : -1;
      M.look = perto ? [Math.PI - 1.25, -0.30] : [Math.PI + n * 0.75, -0.38];
    } else {
      const caida = t > HIT1 + 0.12;
      c.vel.set(0, 0, 0);
      c.speed = 0;
      const k = clamp((t - HIT1 - 0.12) / 0.5);
      c.view.set(0.02 + 0.08 * k, 0, 8.35 + 0.5 * k);
      c.viewYaw = Math.PI + 0.12 * Math.sin(t * 0.9);
      M.look = [Math.PI + 0.7 * Math.sin(t * 1.7) - (t > 25 && t < 28 ? 0.35 : 0), -0.12];
      if (!this.mar) {
        this.mar = 1;
        a.plant(c, true);
        a.setPose('agarra', 0.35);
      }
      if (caida && this.mar < 2) {
        this.mar = 2;
        a.setPose('caida', 0.4);
      }
    }
    P.actor(M, dt, 0, 0);
  }
  pilotos(t, dt) {
    const P = this.P, q = t - CUT.cockpit;
    P.pilotos.forEach((a, i) => {
      const s = i ? -1 : 1, forca = smoothstep(0, 2, q) * (i ? smoothstep(1.2, 2.6, q) : 1), tr = wob(t * 1.4, 40 + i * 3);
      P.manche(i, 0.10 + 0.13 * forca + 0.018 * tr, 0.28 * forca + 0.35 * Math.sin(q * 0.9 + i * 0.1) * forca + 0.05 * tr);
      a.pose.hip[2] = -6 - 5 * forca;
      a.pose.sp[0] = 5 + 3 * Math.sin(q * 1.7 + i) * forca;
      a.pose.sp[2] = 4 * Math.sin(q * 1.1 + i);
      // O comandante olha o motor pela janela dele, os instrumentos e quem está ao lado
      a.look = i ? [q > 1.6 && q < 3.2 ? 0.9 : 0.1, -0.2] : q < 1.3 ? [0.95, -0.1] : q < 3.3 ? [0.1, -0.28] : q < 5.2 ? [-0.75, -0.05] : q < 7.6 ? [0.05, -0.25] : [0.0, 0.05];
      a.geo.setDrawRange(0, i && q >= 3.6 ? a.geo.userData.body : Infinity);
      P.actor(a, dt, s * CX, CZ);
    });
  }

  // ---- Câmeras ----
  // Para onde a cabeça aponta, no referencial do avião: _d é o olhar e _up o alto da cabeça.
  // O corpo compensa parte da inclinação do avião, como faz quem está sentado; olhando para o colo, não há o que nivelar
  visao(yaw, pitch, nivel) {
    dir(yaw, pitch, _d);
    dir(yaw, pitch + Math.PI / 2, _up);
    _c.crossVectors(_d, _up);
    const w = this.P.baixo, a = Math.atan2(-w.dot(_c), -w.dot(_up)) * nivel * Math.cos(pitch) ** 2;
    _up.multiplyScalar(Math.cos(a)).addScaledVector(_c, Math.sin(a));
  }
  mirar(cam, p, yaw, pitch, roll, fov, o = {}) {
    const P = this.P, I = this.I, s = this.shakeV, t = this.t;
    _a.set(p[0] + wob(t, 1) * s * 0.012, p[1] + wob(t, 2) * s * 0.018, p[2] + wob(t, 3) * s * 0.010);
    this.visao(yaw + wob(t * 0.8, 4) * s * 0.018, pitch + wob(t * 0.9, 5) * s * 0.022, o.nivel ?? 0.42);
    _l.lookAt(_a, _b.copy(_a).add(_d), _up).setPosition(_a);
    _m.multiplyMatrices(P.G.matrix, _l);
    cam.position.setFromMatrixPosition(_m);
    cam.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_z, roll + wob(t * 0.8, 6) * s * 0.02));
    cam.fov = fov;
    cam.near = o.near ?? 0.045;
    cam.updateProjectionMatrix();
    I.pull(o.dof ?? 0.3, o.d ?? 2, o.r ?? 4, o.nf ?? 0);
  }
  olhar(cam, t, dt) {
    const D = this.P.davi, o = keys(OLHOS, t), w = _v.copy(D.an.head).add(_d.set(SX, FL, SZ));
    void dt;
    this.olho.copy(w).add(_d.set(o[4] * 0.15, o[5], o[6]));
    // Foco: a tela e o cartão de perto; pela janela, tudo longe
    const janela = o[0] > 1.0, perto = o[1] < -0.5 && !janela, S = this.I.shot;
    this.mirar(cam, this.olho.toArray(), o[0], o[1], o[2], o[3], { d: janela ? 60 : perto ? 0.62 : 2.4, r: janela ? 90 : perto ? 0.8 : 4, dof: janela ? 0.15 : perto ? 0.55 : 0.25, nf: S === 'cartao' ? 0 : 0.1 });
  }
  cockpit(cam, s, t) {
    if (s < 3.6) {
      // Atrás dos dois: braços tensos, telas em falha, o mundo torto no para-brisa
      this.mirar(cam, [0.02 - 0.03 * s, 0.70 + 0.012 * s, NOSE + 0.62 + 0.09 * s], 0.0, -0.20 + 0.02 * s, 0, 58 - 1.5 * s, { d: 1.6, r: 2.4, nivel: 0.25 });
      return;
    }
    const b = this.P.pilotos[1], K = [[3.6, 0.30, -0.42, 0, 60], [4.7, 0.34, -0.40, 0, 60], [5.4, 1.20, -0.06, 0.02, 60], [6.7, 1.16, -0.08, 0, 60], [7.6, 0.20, 0.03, 0, 58], [10, 0.12, -0.05, 0, 50]], o = keys(K, s);
    _v.copy(b.an.head).add(_d.set(-CX, FL, CZ));
    this.mirar(cam, _v.toArray(), o[0], o[1], o[2], o[3], { d: s > 7 ? 60 : 1.2, r: s > 7 ? 90 : 1.6, dof: 0.22, nivel: 0.3 });
    void t;
  }
  // Helicóptero ao lado: a câmera fica reta, o avião é que está torto
  segue(cam, alvo, off, fov, o = {}) {
    const P = this.P, t = this.t, y = o.yaw ?? Math.atan2(P.vel.x, P.vel.z), c = Math.cos(y), s = Math.sin(y), p = P.pos, a = P.pt(...alvo);
    const q = [p.x + off[0] * c + off[2] * s + wob(t * 0.35, 51) * 0.25, p.y + off[1] + wob(t * 0.4, 52) * 0.25, p.z - off[0] * s + off[2] * c + wob(t * 0.3, 53) * 0.25];
    frameShot(cam, q, a, fov, o.roll || 0, 0.25);
    this.I.pull(0.08, 30, 60, 0);
  }
  fora(cam, s) {
    const u = ease(clamp(s / 4.6));
    this.segue(cam, [lerp(4.6, 1.5, u), lerp(-1.6, -0.6, u), lerp(3.4, 0.5, u)], [lerp(17, 27, u), lerp(-0.5, 2.5, u), lerp(17, 23, u)], lerp(44, 50, u));
  }
  rasga(cam, s) {
    const u = clamp(s / 3.4);
    this.segue(cam, [lerp(3.5, 0, u), 0.4, lerp(-3, -9, u)], [lerp(23, 19, u), lerp(8, 7, u), lerp(-20, -38, u)], lerp(54, 56, u));
  }
  mergulho(cam, s) {
    // Da praia, olhando para cima: o que sobrou do avião passa por cima da câmera
    const P = this.P.pos, x = -119, z = 452, h = Math.max(1.2, this.g.world.heightAt(x, z) + 1.6);
    // Teleobjetiva que abre conforme ele chega: o avião nunca vira um pontinho no céu
    const d = Math.hypot(P.x - x, P.y - h, P.z - z), tr = smoothstep(1.4, 3.4, s);
    frameShot(cam, [x + 0.2 * s, h + 0.1 * s, z], [P.x, P.y + wob(s, 61) * tr * 1.4, P.z + wob(s, 62) * tr * 1.4], clamp((2 * Math.atan(24 / d) * 180) / Math.PI, 7, 52), 0.05 * Math.sin(s * 9) * tr, 0.2);
    this.I.pull(0.05, 80, 120, 0);
  }
  dispose() {
    this.off?.();
    if (this.pede) bus.emit('filmAsk', { k: null });
    this.pede = null;
  }
}
