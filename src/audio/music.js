// Trilha adaptativa: escolhe a peça pelo lugar, pela hora e pelo que acontece, respeita longos silêncios
// e sobrepõe uma percussão de perigo que cresce com a ameaça.
import { SCORES, compile, midi } from './scores.js';
import { BIOME as B } from '../world/world-data.js';
import { bus } from '../utils/events.js';
import { clamp, damp, lerp, rnd } from '../utils/math.js';

const AHEAD = 0.75; // segundos agendados adiante: folga para um quadro longo
// Como cada timbre começa e termina: ataque, soltura e ganho relativo
const TONE = {
  violao: [0, 0.5, 0.68, 1.4], kalimba: [0, 0.6, 0.72, 1.6], flauta: [0.03, 0.16, 1.2, 0], cello: [0.05, 0.3, 0.72, 0], cordas: [1.4, 1.8, 1, 0], vidro: [1.2, 2.2, 1.3, 0], bordao: [2.5, 3, 0.6, 0],
  caxixi: [0, 0, 2.2, 9], udu: [0, 0, 1.4, 9], pele: [0, 0, 1.7, 9], surdo: [0, 0, 0.95, 9], berimbau: [0, 0, 1.45, 9], prato: [0, 0, 1.6, 9], arco: [0, 0, 1.8, 9],
};
const REGION = [[B.BEACH, 'praia'], [B.JUNGLE, 'selva'], [B.MEADOW, 'campina'], [B.DARK, 'escura'], [B.CRYSTAL, 'cristal'], [B.SNOW, 'neve'], [B.ICE, 'neve'], [B.VOLCANO, 'vulcao'], [B.DESERT, 'deserto'], [B.RED, 'deserto']];
// Compassos de perigo em oito colcheias, do sussurro ao ataque
const DRUM = [
  { surdo: 'x-------', pele: '----.---' },
  { surdo: 'x---x---', pele: '--.---.-', udu: 'x-----o-' },
  { surdo: 'x--x--x-', pele: '..-..-o.', udu: '--x---x-', caxixi: 'x.x.x.x.' },
  { surdo: 'x-xx-xx-', pele: 'o..o..oo', udu: 'x--x--x-', caxixi: 'xxxxxxxx' },
];
const CORDA = ['D2 - - - - - - -', 'D2 - - D2 - - F2 -', 'D2 D2 - D2 F2 - D2 -', 'D2 D2 F2 D2 D2 Eb2 D2 C2'].map((s) => s.split(' ').map((n) => (n === '-' ? 0 : midi(n))));

export class Music {
  constructor(A) {
    this.A = A;
    this.g = A.g;
    this.run = []; // peças soando
    this.quiet = 6; // silêncio até a próxima
    this.lastId = '';
    this.n = 1;
    this.dg = null;
    this.k = 0;
    this.duck = 1;
    this.scene = null;
    const on = (e, f) => bus.on(e, f);
    on('scene', (e) => this.enter(e.k));
    on('film', (e) => e.k === 'praia' && this.play('acordar', { late: 1 }));
    on('cineSkip', () => this.stop(1));
    on('place', () => this.sting(Math.random() < 0.5 ? 'achado' : 'achado2'));
    on('fact', (e) => e.id !== 'final' && this.sting('segredo'));
    on('beaconOn', () => this.sting('luz', 3.2));
    on('die', () => {
      this.stop(1.2);
      this.sting('morte', 0.8);
    });
    on('revive', () => (this.quiet = rnd(12, 25)));
    on('wake', (e) => e.why === 'manhã' && this.sting('manha', 0.6));
    on('altarOpen', () => this.hush(9));
    on('pillar', () => this.hush(4.5));
    on('loaded', () => {
      this.stop(0.8);
      this.quiet = rnd(5, 11);
    });
  }
  enter(k) {
    if (k === 'capa') this.stop(1.2), (this.quiet = 0.8);
    else if (k === 'abertura') this.stop(2.5);
    else if (k === 'jogo') {
      // O tema da capa se despede; o despertar na praia segue tocando
      for (const p of this.run) if (p.id !== 'acordar') this.fade(p, 3.5);
      this.quiet = rnd(16, 30);
    } else if (k === 'final') this.stop(2), this.play('final', { wait: 1.2 });
    else if (k === 'creditos') this.quiet = 3;
    this.scene = k;
  }
  // Silêncio breve para um som importante
  hush(T) {
    this.hu = T;
  }

  // ---- Instrumentos ----
  // A gravação mais próxima da nota pedida, com a rotação que falta
  pick(inst, n) {
    const S = this.A.bank.sons['m_' + inst], h = S.hz, f = 440 * 2 ** ((n - 69) / 12);
    let b = 0;
    for (let i = 1; i < h.length; i++) if (Math.abs(Math.log2(h[i] / f)) < Math.abs(Math.log2(h[b] / f))) b = i;
    return [b, f / h[b]];
  }
  sample(e) {
    const S = this.A.bank.sons['m_' + e.inst];
    return e.n < 0 ? [e.s % S.v.length, 1] : this.pick(e.inst, e.n);
  }
  // Agenda uma nota no contexto dado; serve também à mixagem de prova
  note(C, to, e, t) {
    const [i, rate] = this.sample(e), b = this.A.bank.get('m_' + e.inst, i, C);
    if (!b.buf) return false;
    const [at, rel, gain, ring] = TONE[e.inst], s = C.createBufferSource(), a = C.createGain(), loop = this.A.bank.sons['m_' + e.inst].loop, v = b.g * e.v * gain, N = [s, a], len = b.dur / rate;
    s.buffer = b.buf;
    s.playbackRate.value = rate;
    let end = t + len;
    if (loop) {
      s.loop = true;
      s.loopStart = b.m;
      s.loopEnd = b.m + b.dur;
      end = t + e.d + rel * 1.2;
      const up = Math.min(at, e.d * 0.5);
      // O valor inicial vale até o primeiro evento: sem ele a primeira amostra sai com volume 1 e estala
      a.gain.value = 0;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(v, t + up);
      a.gain.setTargetAtTime(0, t + Math.max(up, e.d - rel * 0.15), rel / 2.6);
    } else if (e.n < 0) a.gain.value = v;
    else {
      // Sopro e arco param com a nota; cordas dedilhadas soam até se apagar
      const hold = e.d + (ring || 0);
      a.gain.value = at ? v * 0.25 : v;
      if (at) {
        a.gain.setValueAtTime(v * 0.25, t);
        a.gain.linearRampToValueAtTime(v, t + at);
      }
      if (hold < len) {
        a.gain.setTargetAtTime(0, t + hold - rel * 0.2, rel / 3);
        end = t + hold + rel * 1.4;
      }
    }
    s.connect(a);
    let o = a;
    if (Math.abs(e.p) > 0.02) {
      o = C.createStereoPanner();
      o.pan.value = clamp(e.p, -1, 1);
      a.connect(o);
      N.push(o);
    }
    o.connect(to);
    s.start(t, loop ? b.m + (t * 0.37) % b.dur : 0);
    s.stop(end);
    b.use++;
    s.onended = () => {
      b.use--;
      for (const x of N) x.disconnect();
    };
    return true;
  }

  // ---- Peças ----
  play(id, o = {}) {
    if (!this.A.on) return null;
    const p = compile(id, (this.n = (this.n * 48271) % 2147483647)), C = this.A.ctx;
    // Em aparelho fraco os dobramentos de corda ficam de fora
    if (!this.A.rich && !p.curta) p.ev = p.ev.filter((e) => e.inst !== 'cordas' || e.v > 0.3);
    p.k = 0;
    p.G = C.createGain();
    p.G.connect(this.A.N.mus);
    p.wait = o.wait || 0;
    p.top = o.top;
    // Segura na memória as amostras da peça inteira
    const S = new Map();
    for (const e of p.ev) {
      const [i] = this.sample(e), key = e.inst + i;
      if (!S.has(key)) S.set(key, this.A.bank.get('m_' + e.inst, i, C));
    }
    p.S = [...S.values()];
    for (const b of p.S) b.use++;
    Promise.all(p.S.map((b) => b.wait)).then(() => (p.t0 = C.currentTime + 0.25 + p.wait));
    this.run.push(p);
    this.lastId = p.curta ? this.lastId : id;
    return p;
  }
  fade(p, T) {
    if (p.out) return;
    p.out = this.A.ctx.currentTime + T;
    p.G.gain.cancelScheduledValues(0);
    p.G.gain.setTargetAtTime(0, this.A.ctx.currentTime, T / 3.5);
  }
  stop(T = 2) {
    for (const p of this.run) this.fade(p, T);
  }
  drop(p) {
    p.G.disconnect();
    for (const b of p.S) b.use--;
    this.run.splice(this.run.indexOf(p), 1);
  }
  // Frase curta por cima do que estiver tocando
  sting(id, wait = 0.15) {
    if (!this.A.on || this.run.some((p) => p.curta && !p.out) || this.dg || (this.g.dead && id !== 'morte')) return;
    this.play(id, { wait, top: 1 });
    this.quiet = Math.max(this.quiet, 14);
  }

  // Peça do lugar onde o jogador está
  want() {
    const g = this.g, w = this.A.ambient.w;
    if (g.caves.k > 0.5) return 'gruta';
    let b = null, m = 0.3;
    for (const [k, id] of REGION) if (w[k] > m) (m = w[k]), (b = id);
    const n = g.sky.night || 0;
    // À noite a mata continua estranha e o vulcão continua vulcão
    if (n > 0.55 && !['escura', 'vulcao', 'cristal', 'neve'].includes(b)) return 'noite';
    return b;
  }

  update(dt) {
    const A = this.A, g = this.g;
    if (!A.on || A.N === undefined) return;
    const t = A.ctx.currentTime;
    // Notas da vez
    for (const p of [...this.run]) {
      if (p.t0 !== undefined) {
        if (!p.out || p.out > t) while (p.k < p.ev.length && p.t0 + p.ev[p.k].t < t + AHEAD) {
          const e = p.ev[p.k++], at = p.t0 + e.t;
          // Depois de um travamento longo, notas perdidas não se acumulam
          if (at > t - 0.06) this.note(A.ctx, p.G, e, Math.max(t, at));
        }
        if ((p.out && t > p.out + 0.6) || t > p.t0 + p.T + 4.5) this.drop(p);
      }
    }
    const main = this.run.find((p) => !p.curta && !p.out), top = this.run.some((p) => p.top && !p.out && p.t0 !== undefined && t > p.t0 - 0.4 && t < p.t0 + p.T);
    this.hu = Math.max(0, (this.hu || 0) - dt);
    const say = A.ambient.radio > 0, duck = top || this.hu > 0 ? 0.22 : say ? 0.5 : 1;
    if (main && duck !== main.dk && !main.out) {
      main.dk = duck;
      main.G.gain.setTargetAtTime(duck, t, 0.35);
    }
    this.danger(dt, t);
    if (this.dg || main) return;
    // Tela de título e créditos repetem o tema com uma pausa
    const title = g.cine === 'capa' || this.scene === 'creditos';
    if (g.cine && !title) return;
    if (title || !(g.dead || g.sleeping)) this.quiet -= dt;
    if (this.quiet > 0 || this.run.length) return;
    if (title) {
      this.play('tema');
      this.quiet = 7;
      return;
    }
    if (g.dead || g.sleeping || A.paused || (g.fish?.state === 'fight')) return void (this.quiet = 4);
    const id = this.want();
    this.quiet = rnd(55, 130);
    if (id) this.play(id);
  }

  // Percussão de perigo: sobe com a proximidade e a intenção do bicho
  danger(dt, t) {
    const A = this.A, g = this.g, th = g.dead || g.cine ? 0 : this.level();
    this.k = damp(this.k, th, th > this.k ? 2.2 : 0.35, dt);
    if (!this.dg) {
      if (this.k < 0.3 || th < 0.3) return;
      const need = [];
      for (const [i, n] of [['surdo', 2], ['pele', 3], ['udu', 3], ['caxixi', 3]]) for (let j = 0; j < n; j++) need.push(A.bank.get('m_' + i, j, A.ctx).wait);
      for (const n of new Set(CORDA.flat())) if (n) need.push(A.bank.get('m_cello', this.pick('cello', n)[0], A.ctx).wait);
      const d = (this.dg = { t: null, G: A.ctx.createGain(), low: 0 });
      d.G.gain.value = 0.2;
      d.G.connect(A.N.mus);
      Promise.all(need).then(() => (d.t = A.ctx.currentTime + 0.12));
      for (const p of this.run) this.fade(p, 1.6);
      return;
    }
    const d = this.dg;
    d.low = this.k < 0.16 ? d.low + dt : 0;
    if (d.t === null) return;
    if (d.t < t) d.t = t + 0.05;
    while (d.t < t + AHEAD) {
      const q = clamp(Math.floor(this.k * 4.2 - 0.6), 0, 3), step = 60 / lerp(96, 138, clamp(this.k)) / 2, P = DRUM[q], at = d.t, v = lerp(0.42, 0.95, clamp(this.k));
      if (d.low > 1.2) {
        // Última batida, e o silêncio volta
        this.note(A.ctx, d.G, { inst: 'surdo', n: -1, s: 0, v: 0.6, p: 0, d: 1 }, at);
        this.note(A.ctx, d.G, { inst: 'cello', n: midi('D2'), v: 0.5, p: -0.1, d: 2.4 }, at);
        const G = d.G;
        setTimeout(() => G.disconnect(), 6000);
        this.dg = null;
        this.quiet = rnd(25, 50);
        return;
      }
      for (const inst in P) for (let i = 0; i < 8; i++) {
        const s = { x: 0, o: 1, '.': 2 }[P[inst][i]];
        if (s !== undefined) this.note(A.ctx, d.G, { inst, n: -1, s, v: v * (i % 4 ? 0.78 : 1) * rnd(0.88, 1.08), p: { surdo: 0, pele: 0.25, udu: -0.3, caxixi: 0.4 }[inst], d: 1 }, at + i * step + rnd(0, 0.008));
      }
      CORDA[q].forEach((n, i) => n && this.note(A.ctx, d.G, { inst: 'cello', n, v: v * (i ? 0.6 : 0.8), p: -0.1, d: step * 0.9 }, at + i * step));
      d.t += step * 8;
    }
  }
  // 0 calmo … 1 ataque: distância e estado de quem ameaça
  level() {
    const g = this.g;
    let k = 0;
    for (const a of g.wild.active) {
      if (!a.hostile && a.st !== 'swipe' && a.st !== 'recover') continue;
      const u = a.st === 'stalk' ? 0.42 : a.st === 'threat' || a.st === 'growl' ? 0.66 : a.st === 'circle' || a.st === 'close' ? 0.8 : 1;
      k = Math.max(k, u * clamp(1.3 - a.dp / 40));
    }
    return Math.min(1, k * (g.surv.hp < 30 ? 1.2 : 1));
  }
}
