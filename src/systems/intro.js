// Abertura: a última noite do voo 417, a queda e o despertar de Davi preso à poltrona, dentro dos destroços.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Plane, seatZ, winZ, FL, ROW, Z0, Z1, NOSE, CARD } from './intro-plane.js';
import { bus } from '../utils/events.js';
import { frameShot, ease, mix3 } from '../utils/shot.js';
import { FX } from '../world/particles.js';
import { clamp, lerp, smoothstep, damp } from '../utils/math.js';

const NIGHT = 3.15, MORNING = 8.4;
// Cortes da cena, em segundos
const CUT = { corredor: 0, conversa: 7.6, janela: 13.2, apaga: 19.6, telas: 23.4, bussola: 26.3, terra: 28.7, fora: 33.9, impacto: 38.1, batida: 43.6, preto: 47.2, olhos: 49.8, levanta: 59.0, fim: 61.8 };
const ORDER = Object.keys(CUT);
const LINES = [
  [0.9, '— Sessenta e um… sessenta e dois…', 3.4], [4.9, '— Sessenta e três. Fechou a conta.', 2.7], [8.0, '— E o quatorze C, não dorme?', 2.2], [10.6, '— Só quando pousar.', 2.3],
  [16.1, '— Que luz é aquela?', 1.7], [18.0, '— Relâmpago.', 1.3], [19.6, '— Relâmpago não é roxo.', 2.4],
  [23.7, '— Perdi as duas telas. A bússola está girando.', 3.2], [27.1, '— Controle, Rotasul quatro um sete. Controle?', 3.1], [30.6, '— Terra. Tem terra embaixo.', 1.9], [32.6, '— Então vai ser na água rasa. Avisa a cabine.', 3.0],
  [38.4, '— Posição de impacto! Cabeça baixa!', 2.7], [41.4, '— Cabeça baixa! Ninguém levanta!', 2.2], [44.7, '— Marina! Me dá a mão!', 1.8],
  [52.4, 'Fumaça. Gosto de sangue na boca. Estou vivo.', 3.4], [57.0, 'O corredor fechou. Preciso sair daqui.', 3.2],
];
// Deixas de som, disparadas uma vez quando o relógio passa por elas
const CUES = [[0, 'cabine'], [15.5, 'clarao'], [16.6, 'clarao'], [20.2, 'apaga'], [21.0, 'sino'], [21.5, 'mascaras'], [23.4, 'cockpit'], [33.9, 'fora'], [38.1, 'alarme'], [43.9, 'batida'], [46.4, 'batida2'], [47.2, 'agua'], [49.8, 'praia']];
const X = -0.895, ZD = seatZ(ROW) - 0.03, ZW = winZ(ROW);
const _m = new Matrix4(), _l = new Matrix4(), _a = new Vector3(), _b = new Vector3(), _up = new Vector3(0, 1, 0), _q = new Quaternion(), _e = new Euler(), _z = new Vector3(0, 0, 1);
// Para onde Davi olha ao acordar: [segundo, giro para a esquerda, para cima, inclinação da cabeça]
const OLHAR = [[0, 0.10, -0.92, 0.12], [2.3, 0.08, -0.88, 0.09], [3.7, 0.02, -0.16, 0.03], [4.7, 0.0, -0.06, 0], [5.6, 0.70, -0.40, -0.04], [6.5, 0.74, -0.36, -0.04], [7.5, -2.02, -0.06, 0.03], [8.5, -2.08, -0.10, 0.03], [9.4, -0.35, -0.72, 0], [10.2, -0.55, -0.30, -0.02], [11.4, -0.10, -0.06, 0], [12.0, 0, -0.05, 0]];
function keys(K, t) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], u = smoothstep(a[0], b[0], t);
  return [1, 2, 3].map((j) => lerp(a[j], b[j], u));
}
const pulse = (t, a, b, c) => smoothstep(a, b, t) * (1 - smoothstep(b, c, t));
const wob = (t, s) => Math.sin(t * 7.1 + s) * 0.5 + Math.sin(t * 13.7 + s * 2.3) * 0.32 + Math.sin(t * 23.9 + s * 4.1) * 0.18;

export class Intro {
  constructor(g) {
    this.g = g;
    this.on = false;
    this.t = 0;
    this.focus = new Vector3();
    bus.on('cineSkip', (e) => e.k === 'abertura' && this.finish(true));
  }
  get shot() {
    let k = ORDER[0];
    for (const n of ORDER) if (this.t >= CUT[n]) k = n;
    return k;
  }
  // Monta o avião em fatias, com a tela ainda escura, e começa a cena
  async start() {
    const g = this.g;
    if (this.on) return;
    this.on = true;
    g.cine = 'abertura';
    this.P = new Plane(g);
    let t0 = performance.now();
    for (const _ of this.P.it) if (performance.now() - t0 > 30) {
      await new Promise((r) => (g.lite ? r() : requestAnimationFrame(r)));
      t0 = performance.now();
    }
    await g.warm?.run(undefined, this.P.G);
    if (!this.on) return;
    this.t = -0.5;
    this.line = this.cue = 0;
    this.last = '';
    this.shakeV = 0;
    this.wake = false;
    this.clock(NIGHT);
    g.weather.load({ kind: 'limpo', left: 5, wet: 0 });
    g.player.visible = false;
    g.focus = this.focus;
    g.lights.film = this.L = [];
    g.lens = (post, dt) => this.lens(post, dt);
    g.player.cam.cut = (cam, dt) => this.film(cam, dt);
    bus.emit('cine', { on: true, k: 'abertura', skip: 'Pular abertura' });
    bus.emit('scene', { k: 'abertura' });
  }
  clock(h) {
    const T = this.g.time, d = Math.floor(T.total / 24);
    T.total = d * 24 + h;
    T.h = h;
    this.g.advance(0);
    this.g.sky.first = true;
  }

  // ---- Lente: olho acostumado à penumbra da cabine ----
  lens(post, dt) {
    const S = this.shot, U = post.uFin, k = this.wake;
    U.uLid.value = this.lid || 0;
    if (k) return;
    const inn = S !== 'fora';
    post.exposure = this.ex = damp(this.ex || 3.2, inn ? 3.0 : 4.2, S !== this.exS ? 60 : 3, dt);
    this.exS = S;
    U.uNt.value = inn ? 0.12 : 0.55;
    U.uFade.value = this.fade || 0;
    U.uFadeC.value.setScalar(this.white || 0);
  }
  pull(k, d, r, near) {
    const f = (this.g.focusPull ??= {});
    Object.assign(f, { k, d, r, near });
  }
  // Câmera presa ao avião: o horizonte inclina, a cabine não
  place(cam, p, q, fov, o = {}) {
    const s = this.shakeV, t = this.t;
    _a.set(p[0] + wob(t, 1) * s * 0.020, p[1] + wob(t, 2) * s * 0.028, p[2] + wob(t, 3) * s * 0.014);
    _b.set(q[0] + wob(t * 0.9, 4) * s * 0.03, q[1] + wob(t * 0.9, 5) * s * 0.04, q[2]);
    _l.lookAt(_a, _b, _up).setPosition(_a);
    const roll = (o.roll || 0) + wob(t * 0.8, 6) * s * 0.02;
    _m.multiplyMatrices(this.P.G.matrix, _l);
    cam.position.setFromMatrixPosition(_m);
    cam.quaternion.setFromRotationMatrix(_m);
    if (roll) cam.quaternion.multiply(_q.setFromAxisAngle(_z, roll));
    cam.fov = fov;
    cam.near = o.near ?? 0.05;
    cam.updateProjectionMatrix();
    this.pull(o.dof ?? 0.5, o.d ?? _a.distanceTo(_b), o.r ?? 2.4, o.nf ?? 0.5);
  }

  // ---- Filme ----
  film(cam, dt) {
    const P = this.P;
    if (!this.on || !P) return;
    this.t += dt;
    const t = this.t, S = this.shot, first = S !== this.last, u = clamp((t - CUT[S]) / (CUT[ORDER[ORDER.indexOf(S) + 1]] - CUT[S])), s = t - CUT[S];
    while (this.line < LINES.length && t >= LINES[this.line][0]) {
      const l = LINES[this.line++];
      bus.emit('legend', { t: l[1], T: l[2] });
      bus.emit('filmLine', { i: this.line - 1, T: l[2] });
    }
    while (this.cue < CUES.length && t >= CUES[this.cue][0]) bus.emit('film', { k: CUES[this.cue++][1] });
    if (t >= CUT.olhos) return this.morning(cam, dt, S, s, u, first);
    this.last = S;

    // Turbulência
    const flash = Math.max(pulse(t, 15.4, 15.6, 16.5), pulse(t, 16.5, 16.75, 19.4), pulse(t, 19.9, 20.05, 20.9) * 0.8, pulse(t, 30.0, 30.3, 32.0) * 0.8, pulse(t, 36.2, 36.4, 37.8) * 0.9);
    let rough = 0.06 + 0.5 * pulse(t, 16.4, 17.0, 19.0) + 0.75 * smoothstep(19.6, 20.6, t) * (1 - 0.35 * smoothstep(23, 25, t)) + 0.5 * smoothstep(38.0, 40, t);
    const hit1 = pulse(t, 43.85, 43.95, 45.2), hit2 = smoothstep(46.35, 46.45, t);
    rough += hit1 * 2.6 + hit2 * 4;
    this.shakeV = rough;
    P.sway = [wob(t * 0.55, 8) * rough * 0.9, wob(t * 0.5, 9) * rough * 0.4 + hit1 * 2.2 + hit2 * 3.2, wob(t * 0.8, 10) * rough];
    const rollA = wob(t * 0.16, 11) * rough * 0.10, pitchA = wob(t * 0.13, 12) * rough * 0.035;

    // Onde o avião está em cada plano
    if (t < CUT.telas) {
      const x = t < CUT.janela ? -1500 + 60 * t : 400 + 62 * (t - CUT.janela);
      P.fly(x, t < CUT.janela ? 900 : 400, t < CUT.janela ? -1750 : -1500, Math.PI / 2, 0.015 + pitchA, rollA + 0.02 - 0.06 * smoothstep(13.2, 19, t), 62);
    } else if (t < CUT.fora) {
      const q = t - CUT.telas;
      P.fly(120 - 6 * q, 420 - 9 * q, 2350 - 62 * q, Math.PI + 0.03, -0.05 + pitchA, rollA * 1.2, 62);
    } else if (t < CUT.impacto) P.fly(-100, 62 - 7.2 * s, 1480 - 74 * s, Math.PI, 0.035 + pitchA, rollA * 0.7 + 0.05 * Math.sin(s * 1.3), 74);
    else {
      const q = t - CUT.impacto, v = q < 5.8 ? q * 62 : 5.8 * 62 + (q - 5.8) * 40;
      P.fly(-100, Math.max(1.9, 30 - 4.95 * q), 1560 - v, Math.PI, 0.07 + pitchA - hit1 * 0.06, rollA * 0.8, 62);
    }
    this.focus.copy(P.pos);
    P.show(S === 'fora' ? 'fora' : t >= CUT.telas && t < CUT.fora ? 'cockpit' : 'cabine');
    P.uCl.uRun.value += dt * 58;
    P.uCl.uClK.value = S === 'janela' ? 0.30 : 0;

    this.power(t, flash, dt);
    P.maskK = Math.max(0, t - 21.5);
    this[S]?.(cam, s, u, dt, first);
    this.cast(dt, t, S);
    this.bags(dt, t);
    P.update(dt);
    this.white = t > 46.4 && t < 47.2 ? 1 : 0;
    this.fade = t < 0.6 ? 1 - smoothstep(-0.4, 0.6, t) : t >= CUT.preto ? 1 : t > 46.4 ? smoothstep(46.4, 46.9, t) * 0.92 : 0;
  }

  // ---- Energia, clarão e luzes da cabine ----
  power(t, flash, dt) {
    const P = this.P, L = this.L, F = P.u.uCaF.value, V = P.u.uCaV.value, D = P.u.uCaD.value, cock = t >= CUT.telas && t < CUT.fora;
    const dead = smoothstep(20.1, 20.25, t), fl = t > 19.7 && t < 20.9 ? (Math.sin(t * 61) * Math.sin(t * 37 + 1) > 0.15 ? 1 : 0.1) : 1;
    const on = t < 20.2 ? fl : t < 20.9 ? fl * 0.35 * (1 - dead * 0.3) : 0, em = smoothstep(21.0, 21.25, t) * (t < 21.7 ? (Math.sin(t * 53) > -0.2 ? 1 : 0.2) : 1) * (t > 46.4 ? 0.2 : 1);
    const beat = 0.5 + 0.5 * Math.sin(t * 4.6), red = em * (0.45 + 0.55 * beat * beat);
    P.power('sanca', 0.55 * on);
    P.power('leitura', 9 * on);
    P.power('piso', 0.12 + 1.6 * em);
    P.power('aviso', (t > 17.2 ? 2.4 : 0) * Math.max(on, em));
    P.power('saida', 0.9 * on + 1.7 * em);
    P.power('alarme', cock ? 5 * (0.15 + 0.85 * beat ** 3) : 0);
    // Teto âmbar; depois só a emergência
    F.set(0.052 * on + 0.050 * red + 0.005, 0.034 * on + 0.0075 * red + 0.005, 0.019 * on + 0.006 * red + 0.006, 0.16);
    if (cock) F.set(0.012 + 0.030 * beat ** 3, 0.013 + 0.004 * beat ** 3, 0.018 + 0.003 * beat ** 3, 0.22);
    // O clarão varre a cabine enquanto o avião passa pela ilha
    const k = flash * (0.75 + 0.25 * Math.sin(t * 47));
    V.set(0.62 * k, 0.22 * k, 1.35 * k, -1);
    const face = this.shot === 'apaga'; // no rosto de Davi, a luz sobe da ilha e corre pela janela dele
    D.set(face ? 0.958 : 0.86, face ? 0.27 : -0.30 + 0.08 * Math.sin(t * 0.7), face ? 0.055 + 0.34 * (t - 20.1) : clamp(0.42 - 0.13 * (t - 15.4), -0.95, 0.95), cock || this.shot === 'fora' ? 1 : 0);
    P.uCl.uClV.value.set(0.35 * k, 0.12 * k, 0.8 * k);
    this.g.story?.flare?.(flash);
    // Até quatro lâmpadas de verdade
    L.length = 0;
    const put = (p, r, c, w) => {
      const q = P.pt(...p);
      if (w > 0.002) L.push({ x: q[0], y: q[1], z: q[2], r, c: c.map((v) => v * w) });
    };
    if (cock) {
      put([0, 1.25, NOSE + 0.7], 4, [0.55, 0.05, 0.03], 0.25 + beat ** 3);
      put([0, 0.42, NOSE + 2.2], 2.6, [0.16, 0.34, 0.36], P.scr.uPow.value);
      put([0, 0.9, NOSE + 3.4], 6, [0.30, 0.10, 0.62], flash);
    } else if (this.shot !== 'fora') {
      put([X - 0.05, 0.86, ZD + 0.12], 2.3, [0.85, 0.60, 0.36], on);
      put([1.0, 0.86, seatZ(7)], 2.3, [0.8, 0.56, 0.33], on);
      const caiu = t > CUT.batida;
      put([0, 1.5, caiu ? 0.2 : Z1 - 0.5], caiu ? 4.5 : 6, [0.9, 0.07, 0.04], red);
      if (caiu) put([-0.34, -0.36, -1.55], 2.6, [0.40, 0.60, 0.44], em * 1.5); // clarão das faixas do piso em quem está caído
      else put([0, 1.5, Z0 + 0.6], 6, [0.8, 0.06, 0.035], red);
      const close = face && t < CUT.apaga + 1.7; // câmera colada na janela: o facho não pode esconder o rosto
      P.uBe.value = close ? 0.07 : 1;
      put([-2.6, 0.7, ZW + 0.4], 5, [0.5, 0.17, 1.05], flash * (close ? 0.12 : 1));
      if (this.shot === 'impacto') put([-0.42, 0.42, -2.0], 2.0, [0.62, 0.22, 0.13], em * (t < CUT.impacto + 2.2 ? 0.75 : 0.3));
    }
    const gl = clamp(pulse(t, 23.4, 24.2, 26.4) + pulse(t, 23.3, 23.5, 24), 0, 1), off = t < 24.9 ? 1 : t < 25.5 ? (Math.sin(t * 71) > 0 ? 0.7 : 0.05) : 0.015;
    P.scr.uPow.value = off;
    P.scr.uGl.value = gl;
    P.card.uPow.value = 0.9;
    this.spin = (this.spin || 0) + dt * (t < 15.5 ? 0 : 2.2 + 3.4 * Math.sin(t * 1.3) + 1.2 * Math.sin(t * 3.7));
    P.spin(this.spin);
  }

  // ---- Planos ----
  corredor(cam, s, u) {
    const e = ease(u);
    this.place(cam, [0.10 - 0.06 * e, 0.66 + 0.05 * e, -4.35 + 0.75 * e], [0.02, 0.62, 1.2], 44, { d: lerp(5.6, 2.2, e), r: 3.2, dof: 0.55, nf: 0.4 });
  }
  conversa(cam, s, u) {
    // Os dois juntos, depois o rosto de Davi
    if (s < 2.7) this.place(cam, [-0.38, 0.94, -0.24 - 0.04 * s], [-0.40, 0.60, -2.0], 40, { d: 1.75, r: 1.2, dof: 0.6 });
    else this.place(cam, [-0.30 + 0.03 * s, 0.70, -1.28], [X - 0.02, 0.60, ZD - 0.02], 33, { d: 1.0, r: 0.9, dof: 0.85, nf: 0.7 });
  }
  janela(cam, s, u) {
    // Davi se inclina até o vidro e olha para trás da asa
    const e = ease(clamp(s / 2.4)), p = mix3([-1.04, 0.66, ZW + 0.10], [-1.50, 0.435, ZW + 0.17], e), q = mix3([-1.82, 0.36, ZW - 0.02], [-2.37, 0.215, ZW - 0.32], e);
    this.place(cam, p, q, lerp(44, 60, e), { d: lerp(1.0, 60, e), r: lerp(1.4, 60, e), dof: lerp(0.6, 0.25, e), nf: 0 });
  }
  apaga(cam, s) {
    if (s < 1.7) this.place(cam, [-1.60, 0.47, ZW + 0.33 - 0.03 * s], [X - 0.02, 0.585, ZD + 0.06], 40, { d: 0.78, r: 0.8, dof: 0.8, nf: 0.3 });
    else this.place(cam, [0.18, 0.60, -4.15 + 0.12 * s], [0.0, 0.52, 1.5], 50, { d: 3.4, r: 4, dof: 0.35, nf: 0.3 });
  }
  telas(cam, s) {
    this.place(cam, [0.05, 0.86, NOSE + 0.66 + 0.12 * s], [0.02, 0.36, NOSE + 2.6], 50, { d: 1.8, r: 2.6, dof: 0.3, nf: 0.2 });
  }
  bussola(cam, s) {
    this.place(cam, [0.10 - 0.02 * s, CARD + 0.045, NOSE + 2.08 + 0.035 * s], [0.0, CARD + 0.004, NOSE + 2.50], 30, { d: 0.42, r: 0.25, dof: 1, nf: 0.2, near: 0.03 });
  }
  terra(cam, s, u) {
    this.place(cam, [0.0, 0.86, NOSE + 0.70 + 0.14 * s], [-0.02, 0.61, NOSE + 2.62], 56 - 1.6 * s, { d: 60, r: 80, dof: 0.12, nf: 0 });
  }
  fora(cam, s) {
    // Rente à água: o avião passa por cima e segue para a ilha
    const P = this.P.pos, w = ease(clamp((s - 1.5) / 1.6)), c = [-66, 2.6 + 0.35 * s, 1330];
    frameShot(cam, c, mix3([-120, 46, 1100], [P.x, P.y - 2, P.z], w), lerp(54, 33, ease(clamp((s - 2.2) / 3))), 0.035, 0.2);
    this.pull(0.1, 90, 120, 0);
  }
  impacto(cam, s) {
    // Marina no corredor, Davi se abaixando, a cabine inteira
    if (s < 2.2) this.place(cam, [-0.40, 0.60, -2.05 + 0.03 * s], [0.03, 0.86, -0.95], 44, { d: 1.2, r: 1.2, dof: 0.6 });
    else if (s < 3.9) this.place(cam, [-0.08, 0.80, -0.98 - 0.05 * s], [X + 0.10, 0.42, ZD + 0.16], 46, { d: 1.45, r: 1.6, dof: 0.6 });
    else this.place(cam, [-0.02, 0.74, -4.05], [0.05, 0.34, 1.2], 54, { d: 3, r: 5, dof: 0.25, nf: 0.3 });
  }
  batida(cam, s) {
    // Pelos olhos de Davi: Marina cai no corredor e ele estende a mão
    const k = ease(clamp((s - 0.5) / 0.9)), p = [X + 0.10 + 0.12 * k, 0.55 - 0.12 * k, ZD + 0.16], q = mix3([X + 0.3, 0.1, ZD + 1.4], [0.18, -0.38, ZD + 1.18], k);
    this.place(cam, p, q, 62, { d: 1.1, r: 2.5, dof: 0.4, nf: 0.1, near: 0.04 });
  }

  // ---- Atores ----
  cast(dt, t, S) {
    const P = this.P, D = P.davi, M = P.marina, a = M.an, c = M.c;
    if (!D.mesh.visible) return;
    // Davi: olha para Marina, depois para a janela, encolhe-se no impacto e estende a mão
    let yaw = 0, pitch = -0.1;
    if (t < 7.6) yaw = 0.18;
    else if (t < 13.2) [yaw, pitch] = [0.72 - 0.25 * smoothstep(12.2, 13.2, t), 0.24];
    else if (t < 20.6) [yaw, pitch] = [-0.95, -0.05];
    else if (t < 38.1) [yaw, pitch] = [0.35 * Math.sin(t * 1.4), 0.12];
    else if (t < 40.6) [yaw, pitch] = [0.30, 0.02];
    D.look = [yaw, pitch];
    const want = t > 44.3 ? 'estende' : t > 40.4 ? 'brace' : 'seat';
    if (want !== this.pose) {
      this.pose = want;
      D.an.setPose(want, want === 'seat' ? 0.45 : 0.7);
    }
    D.geo.setDrawRange(0, S === 'batida' ? D.geo.userData.body : Infinity); // nos olhos dele, a cabeça não aparece
    P.actor(D, dt, X, ZD);
    P.u.uBr.value = damp(P.u.uBr.value, t > 38.9 ? 1 : 0, 3.2, dt);
    // Marina: vem contando pelo corredor, para ao lado do 14C
    const stop = -1.62;
    if (t < CUT.apaga) {
      const z = Math.max(stop, 3.0 - Math.max(0, t) * 0.70), going = z > stop;
      c.vel.set(0, 0, going ? -0.70 : 0);
      c.speed = going ? 0.70 : 0;
      c.view.set(0.06, 0, z);
      const w = going ? Math.PI : Math.PI + 0.75;
      c.viewYaw = damp(c.viewYaw || Math.PI, w, 5, dt);
      const n = Math.floor(t * 1.1) % 2 ? 1 : -1;
      M.look = going && t < 4.6 ? [Math.PI + n * 0.75, -0.42] : [Math.PI + 0.95, -0.42];
    } else if (t < CUT.batida + 0.35) {
      c.vel.set(0, 0, 0);
      c.speed = 0;
      c.view.set(0.02, 0, t < CUT.impacto ? 0.9 : -0.95);
      c.viewYaw = Math.PI;
      M.look = [Math.PI, -0.15];
      if (!this.brk) {
        this.brk = true;
        a.plant(c, true);
      }
    } else {
      // A primeira batida a derruba
      if (!this.fall) {
        this.fall = true;
        a.setPose('caida');
      }
      const k = clamp((t - CUT.batida - 0.35) / 0.5);
      c.view.set(0.14, 0, lerp(-0.95, -0.55, k));
      c.viewYaw = Math.PI + 0.25 * k;
      M.look = [Math.PI + 0.75, 0.55];
    }
    const o = P.sway;
    P.actor(M, dt, 0, 0);
    void o;
  }
  // Bagagem: três compartimentos cedem na primeira batida
  bags(dt, t) {
    const P = this.P, T = t - 43.95, B = [[1.15, 1.10, seatZ(4) + 0.3, 0], [-1.12, 1.085, seatZ(6) + 0.4, 0.06], [1.1, 1.095, seatZ(8) + 0.2, 0.1], [-1.1, 1.085, seatZ(6) - 0.1, 0.18], [1.2, 1.065, seatZ(5) + 0.1, 0.24]];
    for (const [i, r] of [[0, 4], [1, 6], [2, 8]]) P.door(r, T < 0 ? 0 : clamp((T - i * 0.05) * 7) * (1 - 0.18 * Math.exp(-T * 3) * Math.cos(T * 20)));
    this.bg ??= B.map((b) => ({ p: [b[0], b[1], b[2]], v: [0, 0, 0], r: [0, b[0] > 0 ? 1.57 : -1.57, 0], w: [0, 0, 0] }));
    this.bg.forEach((q, i) => {
      if (T > B[i][3]) {
        if (!q.go) {
          q.go = 1;
          q.v = [-Math.sign(B[i][0]) * (1.5 + (i % 3) * 0.5), 0.8, 2.6 + (i % 2)];
          q.w = [3 + i, 2 - i, 4 - i * 0.7];
        }
        q.v[1] -= 9.8 * dt;
        for (let k = 0; k < 3; k++) {
          q.p[k] += q.v[k] * dt;
          q.r[k] += q.w[k] * dt;
        }
        if (q.p[1] < FL + 0.13) {
          q.p[1] = FL + 0.13;
          q.v = q.v.map((v, k) => (k === 1 ? Math.abs(v) * 0.25 : v * 0.6));
          q.w = q.w.map((v) => v * 0.4);
        }
      }
      P.bag(i, ...q.p, ...q.r);
    });
    if (T > 0 && t < 47 && (this.sp = (this.sp || 0) - dt) <= 0) {
      this.sp = 0.09;
      const x = (Math.random() - 0.5) * 1.6, p = P.pt(x, 1.55, ZD + 0.8 + Math.random() * 4), v = P.vel;
      for (let i = 0; i < 5; i++) this.g.parts.spawn(p[0], p[1], p[2], v.x + (Math.random() - 0.5) * 3, v.y - 0.5, v.z + (Math.random() - 0.5) * 3, { ...FX.spark, drag: 0 });
    }
  }

  // ---- Despertar: preso ao cinto na poltrona 6A, dentro do que sobrou da frente do avião ----
  morning(cam, dt, S, s, u, first) {
    const g = this.g, c = g.player.ctrl, an = g.player.anim, m = g.player.cam;
    if (!this.wake) this.desperta();
    this.last = S;
    if (S === 'fim') return this.finish(false);
    const A = this.seat, B = g.spawn;
    if (S === 'olhos') {
      // As pálpebras pesam: abre, pisca duas vezes, o foco demora a chegar
      const o = smoothstep(0.5, 1.3, s) * 0.45 - pulse(s, 1.4, 1.75, 2.2) * 0.5 + smoothstep(2.1, 3.2, s) * 0.45 - pulse(s, 3.5, 3.7, 4.05) * 0.95 + smoothstep(4.0, 4.5, s) * 0.2;
      this.lid = clamp(1 - o);
      if (s > 2.4 && this.up < 1) this.rise(1);
    } else {
      this.lid = damp(this.lid, 0, 8, dt);
      if (this.up < 2) this.rise(2); // solta o cinto
      if (s > 0.55 && this.up < 3) {
        this.rise(3);
        an.setPose(null);
      }
      // Passa curvado por baixo do bagageiro e só endireita o corpo no corredor
      const k = smoothstep(0.6, 1.9, s);
      c.low = k < 0.72;
      for (const q of [c.prev, c.pos]) q.set(lerp(A.x, B.x, k), lerp(A.y, B.y, k), lerp(A.z, B.z, k));
    }
    const [ya, pi, ro] = keys(OLHAR, this.t - CUT.olhos), b = Math.sin(s * 1.9) * 0.006, y0 = B.yaw || 0;
    this.focus.set(c.pos.x, c.pos.y, c.pos.z);
    this.eyeP = this.eyeP ? this.eyeP.lerp(g.player.eye, 1 - Math.exp(-14 * dt)) : g.player.eye.clone();
    m.yaw = y0 + Math.PI + ya * 0.92;
    m.pitch = clamp(pi, -1.2, 1);
    _q.setFromEuler(_e.set(pi + b, y0 + Math.PI + ya, ro, 'YXZ'));
    cam.quaternion.copy(_q);
    cam.position.copy(this.eyeP).add(_a.set(0, 0, -0.03).applyQuaternion(_q));
    if (cam.fov !== 66 || first) {
      cam.fov = 66;
      cam.near = 0.05;
      cam.updateProjectionMatrix();
    }
    const T = this.t - CUT.olhos, k = smoothstep(2.6, 5.0, T);
    this.pull(lerp(1, 0.1, k), lerp(0.35, 3, k), lerp(0.5, 30, k), 0);
  }
  rise(n) {
    this.up = n;
    bus.emit('filmMove', { n });
  }
  // Troca a noite pela manhã com a tela preta
  desperta() {
    const g = this.g, a = g.spawn, c = g.player.ctrl, m = g.player.cam, U = g.eng.post.uFin;
    this.wake = true;
    this.up = 0;
    this.lid = 1;
    this.P.dispose();
    this.P.gone = true;
    g.lights.film = null;
    this.clock(MORNING);
    g.weather.load({ kind: 'limpo', left: 6, wet: 0 });
    this.seat = g.pois.spot('queda', 'poltrona') || a;
    g.goto(this.seat.x, this.seat.z, a.yaw || 0, this.seat.y);
    c.teleport(this.seat.x, this.seat.y, this.seat.z, a.yaw || 0);
    c.fly = true; // sentado entre as almofadas, a colisão não pode empurrá-lo para fora
    c.lock = 0;
    m.first = true;
    m.k1 = 1;
    m.yaw = (a.yaw || 0) + Math.PI;
    m.pitch = 0;
    this.eyeP = null;
    g.player.visible = true;
    g.player.anim.setPose('seat');
    g.player.anim.poseK = 1;
    U.uFade.value = 0;
    U.uFadeC.value.setScalar(0);
    g.eng.post.exposure = 3.0;
  }
  finish(skip) {
    const g = this.g, ui = g.ui;
    if (!this.on || this.ending) return;
    const go = () => {
      const m = g.player.cam, U = g.eng.post.uFin, a = g.spawn;
      if (!this.wake) this.desperta();
      this.on = this.ending = false;
      g.player.anim.setPose(null);
      g.player.ctrl.fly = false;
      g.player.ctrl.posture(false);
      g.goto(a.x, a.z, a.yaw || 0, a.y);
      g.player.visible = true;
      g.free();
      g.focus = g.focusPull = g.lens = null;
      U.uLid.value = U.uFade.value = 0;
      if (skip) {
        m.release(0);
        g.player.anim.poseK = 0;
        m.snap(g.player.ctrl);
      } else m.release(0.8);
      g.cine = null;
      this.P = this.bg = null;
      this.pose = this.hand = this.fall = this.brk = undefined;
      bus.emit('cine', { on: false, k: 'abertura' });
      bus.emit('scene', { k: 'jogo' });
      g.story?.begin?.(!skip);
    };
    if (skip && ui?.fade) {
      this.ending = true;
      ui.fade(async () => go());
    } else go();
  }
}
