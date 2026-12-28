// Gerente de áudio: ouvido do jogador, vozes com distância e direção, laços contínuos, volumes e estados (água, caverna, pausa).
import { Bank } from './bank.js';
import { graph, impulse, level, CANAL } from './graph.js';
import { Ambient } from './ambient-audio.js';
import { Steps } from './footsteps.js';
import { Music } from './music.js';
import { wire, body } from './sound-events.js';
import { bus } from '../utils/events.js';
import { clamp, lerp, smoothstep } from '../utils/math.js';

const MUTE = 0.0012, GEST = ['pointerup', 'touchend', 'mousedown', 'keydown', 'click'];
const put = (p, v, t, k) => {
  p.cancelScheduledValues(t);
  p.setTargetAtTime(v, t, k);
};

// Som contínuo: liga sozinho quando fica audível e desliga quando some
export class Loop {
  constructor(A, name, o = {}) {
    Object.assign(this, { A, name, bus: 'amb', wide: 0, k: 0.4 }, o);
    this.v = 0;
    this.pan = 0;
    this.lp = 21000;
    this.rate = o.rate || 1;
    this.src = null;
    this.idle = 0;
    this.i = o.i || 0;
  }
  // Volume 0..1 e, se houver, lado e abafamento
  to(v, o) {
    this.v = v;
    this.pan = o?.pan ?? 0;
    this.lp = o?.lp ?? 21000;
    if (o?.rate) this.rate = o.rate;
    return this;
  }
  // Fonte no mundo: calcula distância e lado
  at(p, near, far, v = 1, rate) {
    const s = this.A.space(p.x, p.y, p.z, near, far);
    return this.to(v * s.g, { pan: s.pan, lp: s.lp, rate });
  }
  begin() {
    const A = this.A, e = A.bank.get(this.name, this.i, A.ctx);
    if (!e.buf) return;
    const C = A.ctx, a = C.createGain(), f = C.createBiquadFilter(), t = C.currentTime;
    f.type = 'lowpass';
    f.Q.value = 0.3;
    f.frequency.value = this.lp;
    a.gain.value = 0;
    f.connect(a);
    a.connect(A.N[this.bus]);
    e.use++;
    this.e = e;
    this.a = a;
    this.f = f;
    // Dois pontos diferentes da mesma gravação, um de cada lado: largura sem gastar memória
    const m = this.wide && A.rich ? 2 : 1, o0 = Math.random() * e.dur;
    this.src = [];
    for (let i = 0; i < m; i++) {
      const s = C.createBufferSource(), p = C.createStereoPanner();
      s.buffer = e.buf;
      s.loop = true;
      s.loopStart = e.m;
      s.loopEnd = e.m + e.dur;
      s.playbackRate.value = this.rate * (i ? 0.985 : 1);
      s.connect(p);
      p.connect(f);
      s.start(t, e.m + ((o0 + i * e.dur * 0.43) % e.dur));
      this.src.push({ s, p, side: m > 1 ? (i ? 1 : -1) * this.wide : 0 });
    }
    this.n = 1 / Math.sqrt(m);
    this.w = {};
  }
  end() {
    for (const { s, p } of this.src) {
      try {
        s.stop();
      } catch {}
      s.disconnect();
      p.disconnect();
    }
    this.f.disconnect();
    this.a.disconnect();
    this.e.use--;
    this.src = null;
  }
  tick(dt) {
    const on = this.v > MUTE;
    if (!this.src) {
      if (!on) return;
      this.begin();
      if (!this.src) return;
    }
    this.idle = on ? 0 : this.idle + dt;
    if (this.idle > this.k * 6) return this.end();
    // Só escreve o que mudou
    const t = this.A.ctx.currentTime, w = this.w, set = (k, p, v, q, tau) => {
      if (w[k] !== undefined && Math.abs(w[k] - v) <= q) return;
      w[k] = v;
      put(p, v, t, tau);
    }, v = on ? this.v * this.e.g * this.n : 0;
    set('v', this.a.gain, v, v ? v * 0.015 : 0, this.k);
    set('lp', this.f.frequency, clamp(this.lp, 60, 21000), this.lp * 0.03, 0.15);
    this.src.forEach(({ s, p, side }, i) => {
      set('p' + i, p.pan, clamp(this.pan + side * (1 - Math.abs(this.pan) * 0.7), -1, 1), 0.02, 0.12);
      set('r' + i, s.playbackRate, this.rate * (i ? 0.985 : 1), 0.002, 0.12);
    });
  }
}

export class AudioManager {
  constructor(g) {
    this.g = g;
    this.bank = new Bank();
    this.ctx = null;
    this.N = null;
    this.voices = [];
    this.loops = new Set();
    this.seen = new Map(); // último uso de cada som: repetição e variação
    this.hist = []; // últimos sons pedidos, para diagnóstico e testes
    this.L = { x: 0, y: 0, z: 0, rx: 1, rz: 0, fx: 0, fz: 1, under: false };
    this.S = { g: 0, pan: 0, lp: 21000, d: 0 };
    this.max = 28;
    this.rich = true;
    this.auto = true;
    this.under = false;
    this.paused = false;
    this.t = 0;
    this.sv = null;
    this.ambient = new Ambient(this);
    this.steps = new Steps(this);
    this.music = new Music(this);
    wire(this);
    const on = (e, f) => bus.on(e, f);
    on('settings', (e) => {
      this.sv = e.v;
      this.volumes();
    });
    on('camUnder', (e) => (this.under = e.on));
    on('paused', (e) => (this.paused = e.on));
    const go = () => this.unlock();
    for (const e of GEST) addEventListener(e, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else this.ctx.resume().catch(() => {});
    });
    // Relógio próprio: segue com o jogo pausado ou na tela de título
    let last = performance.now();
    setInterval(() => {
      const n = performance.now(), dt = Math.min(0.5, (n - last) / 1000);
      last = n;
      if (this.auto && !document.hidden) this.tick(dt);
    }, 90);
  }
  get on() {
    return !!this.tape || this.ctx?.state === 'running'; // tape: mixagem de prova gravada em memória
  }
  // O navegador só libera som depois de um toque
  unlock() {
    if (this.dead) return;
    if (!this.ctx) {
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        this.ctx = new C({ latencyHint: 'balanced' });
        this.N = graph(this.ctx);
      } catch (e) {
        this.dead = true;
        return console.warn('Sem áudio neste navegador:', e?.message || e);
      }
      this.volumes(true);
      const q = this.g.quality;
      this.rich = q > 0;
      this.max = [16, 24, 30][q] || 24;
      this.bank.max = [26e6, 40e6, 60e6][q] || 40e6;
      this.warm();
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume?.()?.catch?.(() => {});
  }
  volumes(cut) {
    if (!this.N || !this.sv) return;
    const t = this.ctx.currentTime;
    for (const b in CANAL) {
      const p = this.N[b].gain, v = level(CANAL[b], this.sv[CANAL[b]]);
      if (cut) p.value = v;
      else put(p, v, t, 0.04);
    }
  }
  // Deixa prontos os sons que não podem atrasar: passos, golpes e interface
  warm() {
    const B = this.bank, L = [];
    for (const n of ['ui_toque', 'ui_abrir', 'ui_fechar', 'ui_pagina', 'ui_nao', 'ui_ok', 'ui_aviso', 'ui_pega', 'ui_solta', 'passo_areia', 'passo_mata', 'passo_grama', 'passo_terra', 'passo_raso', 'passo_pedra', 'machado', 'vento1', 'vento2', 'pega', 'roupa', 'esforco', 'dor', 'respingo', 'mergulho', 'racha', 'carne', 'gole', 'mastiga']) for (let i = 0; i < B.sons[n].v.length; i++) L.push([n, i]);
    const next = () => {
      if (!L.length || B.bytes > B.max * 0.6) return;
      B.get(...L.shift(), this.ctx).wait.then(() => setTimeout(next, 12));
    };
    next();
    next();
  }

  // ---- Espaço ----
  listen() {
    const g = this.g, e = g.camera.matrixWorld.elements, L = this.L, c = g.player.ctrl, n = Math.hypot(e[0], e[2]) || 1, m = Math.hypot(e[8], e[10]) || 1, cam = g.cine || g.player.cam.first ? 1 : 0.35, v = c.view;
    L.rx = e[0] / n;
    L.rz = e[2] / n;
    L.fx = -e[8] / m;
    L.fz = -e[10] / m;
    // Em terceira pessoa o ouvido fica entre a câmera e o personagem
    L.x = lerp(v.x, e[12], cam);
    L.y = lerp(v.y + 1.6, e[13], cam);
    L.z = lerp(v.z, e[14], cam);
  }
  space(x, y, z, near = 2.5, far = 60) {
    const L = this.L, S = this.S, dx = x - L.x, dy = y - L.y, dz = z - L.z, d = Math.hypot(dx, dy, dz), g = this.g;
    S.d = d;
    const n = near * (1 + (this.echo || 0) * 0.8);
    S.g = d > far ? 0 : Math.pow(n / Math.max(n, d), 0.95) * (1 - smoothstep(far * 0.55, far, d));
    const h = Math.max(1.6, Math.hypot(dx, dz));
    S.pan = clamp(((dx * L.rx + dz * L.rz) / h) * 0.86, -0.86, 0.86);
    // O ar come os agudos de longe; o que está atrás soa mais fechado
    const back = clamp(-(dx * L.fx + dz * L.fz) / h);
    S.lp = Math.min(21000, (24000 / (1 + Math.pow(Math.max(0, d - near) / 55, 1.25))) * (1 - back * 0.38));
    // Rocha entre quem ouve e quem soa: um dentro da caverna, outro fora
    const c = g.caves?.cur;
    if (c && Math.hypot(x - c.d.x, z - c.d.z) < 130) {
      const inS = y < g.world.heightAt(x, z) - 1.4, inL = g.caves.k > 0.5;
      if (inS !== inL && d > 3) {
        S.g *= 0.22;
        S.lp = Math.min(S.lp, 620);
      }
    }
    return S;
  }

  // ---- Vozes ----
  // o: x,y,z (posição) near far v rate dr (variação de tom) delay lp i pri bus cd (repouso) wait (atraso tolerado) cut (duração)
  play(name, o = {}) {
    const S = this.bank.sons?.[name];
    if (!S) {
      if (this.bank.sons && !this.miss?.has(name)) (this.miss ??= new Set()).add(name), console.error('Som ausente:', name);
      return null;
    }
    const now = performance.now() / 1000, T = this.g.t, u = this.seen.get(name) || { r: -9, t: -9, i: -1 }, cd = o.cd ?? 0.045;
    if (now - u.r < cd && Math.abs(T - u.t) < cd) return null;
    let v = o.v ?? 1, pan = o.pan || 0, lp = o.lp || 21000, d = 0;
    if (o.x !== undefined) {
      const s = this.space(o.x, o.y, o.z, o.near, o.far);
      v *= s.g;
      pan = s.pan;
      lp = Math.min(lp, s.lp);
      d = s.d;
    }
    if (v < MUTE) return null;
    const n = S.v.length;
    let i = o.i ?? (Math.random() * n) | 0;
    if (o.i === undefined && n > 1 && i === u.i) i = (i + 1) % n;
    i %= n;
    this.seen.set(name, { r: now, t: T, i });
    this.hist.push({ n: name, i, t: T, v, d });
    if (this.hist.length > 400) this.hist.splice(0, 200);
    if (!this.on) return null;
    const e = this.bank.get(name, i, this.ctx), q = { e, o, name, v, pan, lp, rate: (o.rate || 1) * Math.exp((Math.random() * 2 - 1) * (o.dr ?? 0.05)), pri: o.pri || 1, due: this.ctx.currentTime + (o.delay || 0) };
    if (!e.buf) {
      e.wait.then(() => e.buf && this.on && this.ctx.currentTime - q.due < (o.wait ?? 0.2) && !q.off && this.start(q));
      return q;
    }
    this.start(q);
    return q;
  }
  start(q) {
    const C = this.ctx, { e, o } = q, t = Math.max(C.currentTime, q.due);
    // Teto de vozes: a mais fraca das menos importantes cede o lugar
    if (this.voices.length >= this.max) {
      let w = null;
      for (const x of this.voices) if (!w || x.pri < w.pri || (x.pri === w.pri && x.v < w.v)) w = x;
      if (w.pri > q.pri || (w.pri === q.pri && w.v > q.v)) return;
      this.stop(w, 0.02);
    }
    const s = C.createBufferSource(), a = C.createGain(), N = [s, a];
    s.buffer = e.buf;
    s.playbackRate.value = q.rate;
    let n = s;
    if (q.lp < 13000 || o.x !== undefined) {
      q.f = C.createBiquadFilter();
      q.f.type = 'lowpass';
      q.f.Q.value = 0.3;
      q.f.frequency.value = clamp(q.lp, 60, 21000);
      n.connect(q.f);
      n = q.f;
      N.push(n);
    }
    a.gain.value = e.g * q.v;
    n.connect(a);
    n = a;
    if (o.x !== undefined || Math.abs(q.pan) > 0.02) {
      q.p = C.createStereoPanner();
      q.p.pan.value = q.pan;
      n.connect(q.p);
      n = q.p;
      N.push(n);
    }
    n.connect(this.N[o.bus || 'fx']);
    e.use++;
    q.s = s;
    q.a = a;
    q.end = t + e.dur / q.rate;
    if (o.cut) {
      a.gain.setValueAtTime(e.g * q.v, t + o.cut);
      a.gain.setTargetAtTime(0, t + o.cut, 0.05);
      s.start(t, 0, (o.cut + 0.3) * q.rate);
      q.end = t + o.cut + 0.3;
    } else s.start(t);
    this.voices.push(q);
    s.onended = () => {
      for (const x of N) x.disconnect();
      e.use--;
      const i = this.voices.indexOf(q);
      if (i >= 0) this.voices.splice(i, 1);
    };
  }
  stop(q, T = 0.15) {
    if (!q) return;
    q.off = true;
    if (!q.s) return;
    const t = this.ctx.currentTime;
    put(q.a.gain, 0, t, T / 3);
    try {
      q.s.stop(t + T * 1.4);
    } catch {}
    const i = this.voices.indexOf(q);
    if (i >= 0) this.voices.splice(i, 1);
  }
  loop(name, o) {
    const l = new Loop(this, name, o);
    this.loops.add(l);
    return l;
  }

  // ---- Ciclo ----
  update() {
    if (this.on) this.listen();
  }
  tick(dt) {
    if (!this.bank.sons) return;
    this.t += dt;
    this.listen();
    this.ambient.update(dt);
    body(this, dt);
    this.music.update(dt);
    if (!this.on) return;
    const C = this.ctx, t = C.currentTime, N = this.N, g = this.g;
    // Sons longos acompanham o giro da câmera e quem se move
    for (const q of this.voices) if (q.f && q.o.x !== undefined && q.end - t > 0.3) {
      const p = q.o.obj || q.o, s = this.space(p.x, p.y ?? q.o.y, p.z, q.o.near, q.o.far);
      if (!q.o.cut) q.a.gain.setTargetAtTime(q.e.g * (q.o.v ?? 1) * s.g, t, 0.07);
      q.p.pan.setTargetAtTime(s.pan, t, 0.06);
      q.f.frequency.setTargetAtTime(Math.min(s.lp, q.o.lp || 21000), t, 0.1);
    }
    for (const l of this.loops) l.tick(dt);
    // Eco da gruta em que se está; salas de pedra respondem de leve
    const cv = g.caves, k = cv?.cur && !g.cine ? cv.echo : 0, room = k > 0.01 ? cv.cur.id : g.indoor > 0.05 && !g.cine ? 'sala' : null;
    this.echo = k;
    if (room && this.room !== room) {
      this.room = room;
      this.imp ??= {};
      N.rev.buffer = this.imp[room] ??= impulse(C, room);
    }
    const send = k > 0.01 ? k * 0.55 : (g.indoor || 0) * 0.24;
    if (Math.abs(send - (this.sw || 0)) > 0.004) {
      this.sw = send;
      put(N.send.gain, send, t, 0.12);
      if (send > 0.004 && !this.wired) {
        this.wired = true;
        N.send.connect(N.rev);
      }
    }
    if (this.wired && send < 0.004 && (this.dry = (this.dry || 0) + dt) > 4) {
      this.wired = false;
      this.dry = 0;
      N.send.disconnect();
    } else if (send >= 0.004) this.dry = 0;
    // Abafamento: água, desmaio, sono e pausa
    const z = g.sleeping, cut = this.under ? 560 : g.dead ? 900 : z ? lerp(21000, 420, clamp(z.T / 1.2)) : this.paused ? 760 : 21000;
    const lv = g.dead ? 0.45 : z ? lerp(1, 0.4, clamp(z.T / 1.2)) : this.paused ? 0.34 : this.under ? 0.8 : 1;
    if (cut !== this.cw) put(N.muf.frequency, (this.cw = cut), t, 0.09);
    if (lv !== this.lw) put(N.world.gain, (this.lw = lv), t, 0.16);
    const mc = this.under ? 900 : 21000;
    if (mc !== this.mc) put(N.musF.frequency, (this.mc = mc), t, 0.2);
  }
}
