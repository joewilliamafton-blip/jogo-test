// Abertura: a última noite do voo 417, a queda e o despertar de Ethan preso à poltrona, dentro dos destroços.
// O filme em si está em intro-film.js; aqui ficam o relógio, a lente, o despertar e a passagem para o jogo.
import { Euler, Quaternion, Vector3 } from 'three';
import { Plane } from './intro-plane.js';
import { Cenario } from './intro-scenery.js';
import { Fogareu } from '../render/fogareu.js';
import { Film, CUT, CUES, LINES, ORDER, HIT2, deFora, keys, pulse } from './intro-film.js';
import { ALCANCE } from '../render/post.js';
import { bus } from '../utils/events.js';
import { clamp, lerp, smoothstep, damp } from '../utils/math.js';

const NIGHT = 3.15, MORNING = 8.4;
const _a = new Vector3(), _q = new Quaternion(), _e = new Euler();
// Para onde Ethan olha ao acordar: [segundo, giro para a esquerda, para cima, inclinação da cabeça]
const OLHAR = [
  [0, 0.10, -0.92, 0.12], [2.3, 0.08, -0.88, 0.09], [3.6, 0.02, -0.16, 0.03], [4.1, 0.0, -0.10, 0], [5.2, 1.82, -0.44, -0.04], [6.1, 1.92, -0.42, -0.04], [7.7, -1.92, -0.06, 0.03], [8.5, -2.08, -0.10, 0.03],
  [9.4, -0.35, -0.72, 0], [10.2, -0.55, -0.30, -0.02], [11.4, -0.10, -0.06, 0], [12.0, 0, -0.05, 0],
];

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
  // Monta o avião e o cenário em fatias, com a tela ainda escura, e começa a cena
  async start() {
    const g = this.g;
    if (this.on) return;
    this.on = true;
    g.cine = 'abertura';
    // A noite entra antes: a sombra das serras depende de onde a lua está
    this.clock(NIGHT);
    g.weather.load({ kind: 'limpo', left: 5, wet: 0 });
    g.sky.setTime(NIGHT, g.time.day, g.weather.sky);
    this.P = new Plane(g);
    this.C = new Cenario(g);
    this.V = new Fogareu(g, this.C.G);
    let t0 = performance.now();
    for (const it of [this.P.it, this.C.it, this.V.it]) for (const _ of it) if (performance.now() - t0 > 30) {
      await new Promise((r) => (g.lite ? r() : requestAnimationFrame(r)));
      t0 = performance.now();
    }
    for (const G of [this.P.G, this.C.G]) await g.warm?.run(undefined, G);
    if (!this.on) return;
    this.t = -0.5;
    this.line = this.cue = 0;
    this.last = '';
    this.wake = false;
    this.F = new Film(g, this.P, this.C, this.V);
    g.pois.oculta('queda', true); // os destroços só existem depois da queda
    g.voar(1);
    g.eng.cinema(true);
    g.eng.post.vol = 0; // no alto o ar é limpo: sem feixes de névoa atravessando o céu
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
    post.uAO.uAr.value.set(...(deFora(S) ? ALCANCE.fora : ALCANCE.dentro));
    U.uLid.value = this.lid || 0;
    if (k) return;
    const inn = !deFora(S);
    post.exposure = this.ex = damp(this.ex || 3.2, inn ? 3.0 : 4.2, S !== this.exS ? 60 : 3, dt);
    this.exS = S;
    U.uNt.value = inn ? 0.12 : 0.55;
    U.uFade.value = this.fade || 0;
    U.uFadeC.value.setScalar(0);
  }
  pull(k, d, r, near) {
    const f = (this.g.focusPull ??= {});
    Object.assign(f, { k, d, r, near });
  }
  // ---- Filme ----
  film(cam, dt) {
    if (!this.on || !this.P) return;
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
    this.F.update(this, cam, dt, t, S, first);
    this.focus.copy(this.F.foco);
    // Começa no escuro; na segunda batida ele apaga
    this.fade = t < 0.6 ? 1 - smoothstep(-0.4, 0.6, t) : t >= CUT.preto ? 1 : smoothstep(HIT2 + 0.12, HIT2 + 0.55, t);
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
    this.F.dispose();
    this.P.dispose();
    this.V.dispose();
    this.C.dispose();
    g.voar(0);
    g.eng.cinema(false);
    g.eng.shadows.folga(false);
    g.eng.post.vol = 1;
    g.lights.film = null;
    g.pois.oculta('queda', false);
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
      g.eng.post.uAO.uAr.value.set(...ALCANCE.fora);
      U.uLid.value = U.uFade.value = 0;
      if (skip) {
        m.release(0);
        g.player.anim.poseK = 0;
        m.snap(g.player.ctrl);
      } else m.release(0.8);
      g.cine = null;
      this.P = this.F = this.C = this.V = null;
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
