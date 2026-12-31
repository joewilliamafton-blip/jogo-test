// Gerente da interface: estados do jogo (capa, abertura, jogando, pausa), painéis, salvamento automático e legendas.
import { Vector3 } from 'three';
import { bus } from '../utils/events.js';
import { damp, smoothstep } from '../utils/math.js';
import { $, sty, txt } from './dom.js';
import { PainelVeiculo } from './vehicle-hud.js';
import { Hud, clock } from './hud.js';
import { Touch } from './mobile-ui.js';
import { BuildBar } from './build-bar.js';
import { Panel, PAUSES } from './panel.js';
import { Wheel } from './wheel.js';
import { Menus, NOSTORE } from './menus.js';
import { collect, restore } from '../systems/save.js';
import { REGIONS } from '../world/places.js';
import { U } from '../render/uniforms.js';
import { view } from '../utils/view.js';
import { Awake, Back } from '../utils/device.js';
import { SINAL } from '../vehicles/specs.js';

const _p = new Vector3(), _t = new Vector3();
const GRADE = [1.42, 1.1, 0, 0.24]; // brilho, saturação, contraste e vinheta do jogo
const KEYTAB = { inventory: 'mochila', craft: 'criar', build: 'construir', map: 'mapa', journal: 'diario' };

export class UI {
  constructor(g, cfg, saves) {
    this.g = g;
    this.cfg = cfg;
    this.saves = saves;
    this.state = 'capa';
    this.paused = false;
    this.fresh = false;
    this.frozen = 0;
    this.auto = 0;
    this.tt = 0;
    this.hud = new Hud(g, this);
    this.dir = new PainelVeiculo(g, this);
    this.touch = new Touch(g, this);
    this.bar = new BuildBar(g, this);
    this.panel = new Panel(g, this);
    this.wheel = new Wheel(g, this);
    this.menus = new Menus(this);
    this.sh = $('#sombra');
    this.awake = new Awake();
    this.back = new Back(() => this.state === 'jogo' || (!!this.menus.at && this.menus.at !== 'capa'), () => !this.cena && this.g.input.tap('pause'));
    this.style();
    this.wire();
  }
  sfx(k) {
    bus.emit('ui', { k });
  }
  wire() {
    const on = (e, f) => bus.on(e, f);
    this.g.input.onFree = () => bus.emit('toast', { t: 'O navegador não prendeu o mouse. Leve o cursor até a borda para continuar girando.' });
    document.addEventListener('fullscreenchange', () => this.menus.at === 'pausa' && this.menus.pause());
    on('open', (e) => {
      if (e.menu === 'craft') this.open('criar', e.st);
      else if (e.menu === 'box') this.open('mochila', e.box);
      else if (e.menu === 'build') this.open('construir');
      else if (e.menu === 'note') this.open('diario', { note: e.id });
    });
    on('place', (e) => {
      this.hud.banner(e.name, e.sub, 4.4);
      this.fresh = true;
      this.auto = Math.max(this.auto, 150);
    });
    on('region', (e) => this.hud.banner(e.name, e.sub, 4.4));
    on('note', (e) => {
      this.fresh = true;
      this.hud.toast(`Anotação guardada no diário: ${e.title}`, 'good');
    });
    on('hurt', (e) => e.n > 3 && this.panel.tab && this.close());
    on('settings', () => this.style());
    // Deitar é pedir para salvar: vale mesmo com o salvamento automático desligado
    on('slept', () => {
      this.auto = 1e3;
      this.bed = true;
    });
    on('legend', (e) => this.cfg.v.legendas && this.hud.legend(e.t, e.T));
    on('cine', (e) => this.scene(e.on ? e.k : null, e.skip));
    $('#pular').onclick = () => {
      this.sfx('toque');
      this.skip();
    };
    on('filmAsk', (e) => this.pedir(e));
    $('#gesto').onpointerdown = (e) => {
      e.preventDefault();
      this.gesto();
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || this.state !== 'jogo') return;
      if (!this.g.dead && this.cfg.v.autosalvar) this.save('auto', true);
      if (!this.paused && !this.panel.tab && !this.g.dead) this.pause();
    });
    addEventListener('resize', () => {
      this.g.eng.resize();
      this.touch.fit();
      this.frozen = 3;
      // O aviso de virar o celular tampa o jogo: nada pode acontecer atrás dele
      if (view.upright) this.pause();
    });
    this.g.eng.onLost = () => this.gone();
  }
  // O Android pode descarregar os gráficos de uma aba parada: guarda a partida e avisa, porque só recarregar refaz tudo
  async gone() {
    this.paused = this.g.menu = true;
    this.lockInput(true);
    const ok = await this.save('auto').catch(() => false);
    this.menus.confirm(ok ? 'O navegador descarregou os gráficos do jogo. A partida foi salva: recarregue a página e toque em Continuar.' : 'O navegador descarregou os gráficos do jogo. Recarregue a página para voltar.', 'Recarregar', () => location.reload(), null);
  }
  set(k, v, own) {
    // Escolher “Automática” de propósito faz o aparelho ser medido de novo
    if (k === 'preset' && v === 'auto' && !own) this.cfg.v.medido = 9;
    this.cfg.set(k, v);
    this.frozen = 4;
    if (this.g.warm && ['preset', 'sombras', 'vegetacao', 'efeitos'].includes(k)) this.tune();
  }
  // Trocar de nível recompila os materiais: a imagem espera parada em vez de travar a cada novidade
  async tune() {
    this.again = true;
    if (this.tuning) return;
    this.tuning = true;
    document.body.classList.add('afina');
    while (this.again) {
      this.again = false;
      await this.g.warm.run().catch((e) => console.error(e));
    }
    this.tuning = false;
    this.frozen = 4;
    document.body.classList.remove('afina');
  }
  // Qualidade automática: se nem a menor resolução segura a fluidez por vários segundos, desce um nível e guarda para a próxima vez
  watch(ms) {
    const E = this.g.eng, c = this.cfg;
    if (this.state !== 'jogo' || this.g.voo || this.paused || this.tuning || c.v.preset !== 'auto' || !c.v.dinamica || c.base < 1) return;
    const bad = E.scale <= E.min + 0.01 && E.fpsAvg < (E.cap === 30 ? 23 : 26);
    this.slow = Math.max(0, (this.slow || 0) + (bad ? ms : -2 * ms));
    if (this.slow < 10000) return;
    this.slow = 0;
    c.v.medido = c.base - 1;
    this.set('preset', 'auto', true);
    bus.emit('toast', { t: 'Gráficos reduzidos para o jogo ficar fluido. Você pode mudar em Configurações.', k: 'info' });
  }
  style() {
    const v = this.cfg.v, r = document.documentElement.style;
    r.setProperty('--op', v.opacidade / 100);
    this.touch?.fit();
    this.g.eng.cap = this.g.eng.pace.fps = v.fps;
  }
  confirm(t, y, f, no) {
    this.menus.confirm(t, y, f, no);
  }
  // Pergunta feita no meio do jogo: tudo espera a resposta
  ask(t, y, f) {
    if (this.state !== 'jogo' || this.paused || this.g.cine) return;
    const end = (h) => () => {
      this.paused = this.g.menu = false;
      this.lockInput(false);
      this.show(true);
      h?.();
    };
    this.paused = this.g.menu = true;
    this.frozen = 24;
    this.lockInput(true);
    this.show(false);
    this.menus.confirm(t, y, end(f), end());
  }
  // Cena: some a interface, entram as tarjas e o botão de pular
  scene(k, skip) {
    this.cena = k;
    document.body.classList.toggle('cena', !!k);
    const b = $('#pular');
    b.hidden = !k;
    if (skip) b.textContent = skip;
    if (k) {
      this.close();
      this.wheel.close();
    } else this.hud.legend('', 0);
  }
  // Abertura: o gesto que o jogador faz junto com o personagem. Sem resposta, ele faz sozinho
  pedir(e) {
    const b = $('#gesto');
    this.pede = e.k;
    b.hidden = !e.k;
    if (!e.k) return;
    b.style.setProperty('--T', `${e.T}s`);
    b.querySelector('span').textContent = e.t;
    b.replaceWith(b); // recomeça o anel
  }
  gesto() {
    if (!this.pede) return;
    this.sfx('toque');
    this.soft = performance.now() + 900;
    bus.emit('filmDo', { k: this.pede });
  }
  skip() {
    if (this.cena && !this.sh.on) bus.emit('cineSkip', { k: this.cena });
  }
  // Depois do final: números da estada e a escolha de ficar ou sair
  finale() {
    this.paused = true;
    this.g.menu = true;
    this.lockInput(true);
    this.show(false);
    this.hud.hush();
    this.menus.ending();
  }
  stay() {
    this.fade(async () => {
      this.menus.clear();
      this.g.cine = null;
      this.g.menu = this.paused = false;
      this.lockInput(false);
      this.show(true);
      bus.emit('scene', { k: 'jogo' });
    });
  }

  // ---- Fluxo ----
  title() {
    this.state = 'capa';
    this.paused = false;
    this.panel.close();
    this.g.cine = 'capa';
    this.g.menu = false;
    this.show(false);
    this.hud.hush();
    this.menus.title();
    this.tt = 0;
    this.g.eng.post.grade.set(1.7, 1.42, 0.12, 0.1);
    bus.emit('scene', { k: 'capa' });
  }
  show(on) {
    $('#hud').classList.toggle('off', !on);
    $('#toque').style.visibility = on ? '' : 'hidden';
    $('#hud').style.visibility = on ? '' : 'hidden';
    $('#notas').className = on ? '' : this.panel.tab ? 'painel' : 'menu';
  }
  // Sem tela cheia no navegador, o botão nem aparece
  get canFull() {
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  }
  fullscreen(ask) {
    const d = document, e = d.documentElement, no = () => ask && bus.emit('toast', { t: 'O navegador não permitiu a tela cheia nesta página.', k: 'warn' });
    if (!this.canFull) return;
    try {
      if (d.fullscreenElement) d.exitFullscreen?.()?.catch?.(() => {});
      else (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' })?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {}))?.catch?.(no);
    } catch {
      no();
    }
  }
  begin() {
    if (this.g.input.lastTouch && !document.fullscreenElement) this.fullscreen();
    bus.emit('unlock', {});
  }
  async fade(f, t = '') {
    txt(this.sh, t);
    sty(this.sh, 'opacity', '1');
    this.sh.on = true;
    await new Promise((r) => setTimeout(r, 850));
    await f();
    await new Promise((r) => setTimeout(r, 120));
    this.sh.on = false;
    sty(this.sh, 'opacity', '0');
  }
  newGame() {
    if (this.busy) return;
    this.busy = true;
    this.begin();
    this.fade(async () => {
      this.menus.clear();
      restore(this.g, null);
      this.enter();
      this.busy = false;
      await this.g.intro?.start();
    });
  }
  async load(s) {
    if (this.busy) return;
    this.busy = true;
    this.begin();
    const r = await this.saves.read(s);
    if (!r) {
      this.busy = false;
      return this.menus.confirm('Este salvamento está danificado e não pôde ser recuperado.', 'Entendi', () => {});
    }
    this.fade(async () => {
      this.menus.clear();
      const lost = restore(this.g, r.data);
      this.enter();
      this.busy = false;
      if (r.rec) this.hud.toast('O último salvamento estava danificado. Recuperei a cópia anterior.', 'warn');
      if (lost.length) this.hud.toast(`Parte do salvamento não pôde ser lida e voltou ao começo: ${lost.join(', ')}.`, 'warn');
    });
  }
  enter() {
    const g = this.g;
    this.state = 'jogo';
    g.eng.post.grade.set(...GRADE);
    this.paused = false;
    g.cine = null;
    g.menu = false;
    this.scene(null);
    this.auto = 0;
    this.bed = false;
    this.show(true);
    this.lockInput(false);
    bus.emit('scene', { k: 'jogo' });
  }
  async toTitle(noSave) {
    if (!noSave && !this.g.dead) await this.save('auto');
    this.fade(async () => {
      this.g.dead = null;
      this.title();
    });
  }
  revive() {
    this.fade(async () => {
      this.menus.clear();
      this.g.revive();
      this.paused = false;
      this.over = false;
      this.show(true);
      this.lockInput(false);
    }, 'Algumas horas depois');
  }
  async save(slot, leaving) {
    const g = this.g, x = g.player.ctrl.pos;
    if (this.state !== 'jogo' || g.cine || g.dead) return false;
    const near = g.explore.places.find((p) => g.explore.seen.has(p.id) && Math.hypot(p.x - x.x, p.z - x.z) < p.r + 30), reg = REGIONS[g.world.biomeAt(x.x, x.z)];
    const data = collect(g), meta = { day: g.time.day, h: g.time.h, place: near?.name || reg?.name || 'Costa da ilha', when: Date.now(), foto: this.saves.meta[slot]?.foto || '' };
    if (leaving) this.saves.rush(data, meta);
    if (!g.eng.lost) try {
      g.render(0);
      const c = document.createElement('canvas'), s = g.eng.canvas, a = s.width / s.height;
      c.width = 200;
      c.height = 150;
      const w = Math.min(s.width, s.height * (4 / 3));
      c.getContext('2d').drawImage(s, (s.width - w) / 2, 0, w, w * 0.75, 0, 0, 200, 150 * Math.min(1, a / 1.34));
      meta.foto = c.toDataURL('image/jpeg', 0.6);
    } catch {}
    this.auto = 0;
    this.bed = false;
    return this.saves.write(slot, data, meta);
  }

  // ---- Painéis ----
  lockInput(on) {
    const I = this.g.input;
    I.enabled = !on;
    I.wantLock = !on;
    if (on) {
      I.clear();
      I.release();
      this.touch.reset();
    }
  }
  open(tab, arg) {
    const g = this.g;
    if (this.state !== 'jogo' || g.dead || g.cine || g.sleeping || this.paused) return;
    this.wheel.close();
    if (g.build.mode) g.build.cancel();
    if (g.fish.state) g.fish.stop();
    g.bow.desiste();
    if (tab === 'mapa') this.panel.pages.mapa.chart = this.chart;
    this.panel.open(tab, arg);
    g.menu = true;
    this.frozen = 24;
    this.lockInput(true);
    this.show(false);
    this.sfx('abrir');
  }
  close() {
    if (!this.panel.tab) return;
    this.panel.close();
    this.g.menu = false;
    this.lockInput(false);
    this.show(true);
    this.sfx('fechar');
  }
  pause() {
    if (this.state !== 'jogo' || this.g.dead || this.g.cine || this.paused) return;
    this.close();
    this.wheel.close();
    this.paused = true;
    this.g.menu = true;
    this.frozen = 24;
    this.lockInput(true);
    this.show(false);
    this.menus.pause();
    this.sfx('abrir');
    bus.emit('paused', { on: true });
  }
  resume() {
    this.paused = false;
    this.g.menu = false;
    this.menus.clear();
    this.lockInput(false);
    this.show(true);
    this.sfx('fechar');
    bus.emit('paused', { on: false });
  }
  markers() {
    const g = this.g, L = (this.mk ??= []);
    L.length = 0;
    const o = g.story?.target?.();
    if (o) L.push({ id: 'o', x: o.x, z: o.z, g: 'alfinete' });
    for (const [i, p] of g.explore.pins.entries()) L.push({ id: 'p' + i, x: p.x, z: p.z, g: 'bandeira', c: 'pino' });
    if (g.bed) L.push({ id: 'b', x: g.bed.x, z: g.bed.z, g: 'casa', c: 'casa' });
    // Veículos que a pessoa conhece
    for (const v of g.veic.list) if (v.visto && v !== g.veic.dono) L.push({ id: 'v' + v.id, x: v.pos.x, z: v.pos.z, g: SINAL[v.E.tipo], c: 'veic' });
    return L;
  }

  // ---- Quadro ----
  // Voo lento ao redor da ilha atrás do menu, da tarde dourada ao céu cor de rosa e de volta, com as cores mais vivas.
  // Só mexe na hora mostrada: começar ou carregar um jogo acerta o relógio de verdade
  fly(dt) {
    const g = this.g, c = g.camera;
    this.tt += dt;
    g.time.h = 17.59 - 0.2 * Math.cos(this.tt * 0.05);
    U.uTime.value += dt;
    g.t += dt;
    const a = -0.55 + this.tt * 0.011, R = 800 - 130 * Math.sin(this.tt * 0.03);
    _p.set(Math.sin(a) * R - 40, 0, Math.cos(a) * R + 40);
    const h = Math.max(g.world.heightAt(_p.x, _p.z), g.world.heightAt(_p.x * 0.93, _p.z * 0.93), 0);
    this.ty = damp(this.ty ?? h + 60, h + 58, 0.5, dt);
    _p.y = this.ty;
    _t.set(60, 38, -150);
    c.position.copy(_p);
    c.fov = 50;
    c.updateProjectionMatrix();
    c.matrixWorld.setPosition(_p);
    c.lookAt(_t);
    c.updateMatrix();
    c.matrixWorld.copy(c.matrix);
    c.updateMatrixWorld(true);
    g.weather.update(dt, 0, _p, { h: g.time.h, night: g.sky.night || 0 }, {});
    g.ambient(dt);
  }
  frame(dt) {
    if (this.tuning) return;
    this.hud.notes();
    this.drawn = false;
    const g = this.g, I = g.input, P = I.press;
    this.awake.set(this.state === 'jogo' && !this.paused);
    this.back.update();
    if (this.state === 'capa') {
      if (P.pause) this.menus.esc();
      this.fly(dt);
      g.render(dt);
      this.drawn = true;
      I.end();
      return;
    }
    if (this.cena && !this.paused && (P.pause || P.interact || P.jump)) {
      // Quem responde ao pedido com um toque a mais não pode pular a cena sem querer
      if (this.pede && !P.pause) this.gesto();
      else if (P.pause || !(performance.now() < this.soft)) this.skip();
      P.pause = P.interact = P.jump = false;
    }
    // Teclas de interface
    if (P.pause) {
      if (this.panel.tab) this.close();
      else if (this.paused) this.menus.esc();
      else if (g.build.mode) g.build.cancel();
      else if (!g.dead) this.pause();
      P.pause = false;
    } else if (!this.paused && !g.dead && !g.sleeping) for (const k in KEYTAB) if (P[k] && !(k === 'build' && g.build.mode)) {
      // Mochila e Criar: segurar abre a roda rápida
      if (I.held[k] && !this.panel.tab && !g.cine && (k === 'inventory' || k === 'craft')) this.wheel.arm(k);
      else this.panel.tab === KEYTAB[k] ? this.close() : this.open(KEYTAB[k]);
      break;
    }
    if (g.dead || g.sleeping || g.cine) this.wheel.close();
    this.wheel.update(dt);
    const still = this.paused || PAUSES.has(this.panel.tab);
    if (!still) {
      g.played = (g.played || 0) + dt;
      g.update(dt);
      g.explore.update(dt);
      g.audio?.update(dt);
      this.auto += dt;
      if (this.auto > 180 && (this.cfg.v.autosalvar || this.bed) && !g.cine && !g.dead && !g.busy && !g.sleeping && !g.trees.falling.size && !g.wild?.threat?.()) {
        const bed = this.bed;
        this.save('auto').then((ok) => (ok ? this.hud.toast('Progresso salvo.', 'good') : bed && this.hud.toast(NOSTORE, 'warn')));
      }
    } else if (this.frozen > 0) {
      g.t += dt;
      g.optics(dt);
      g.audio?.update(dt);
    }
    // Com o painel aberto o fundo é uma foto da cena. Pausado, desenha só até a imagem assentar e para, poupando bateria
    if (!this.panel.tab && (!still || this.frozen > 0)) {
      if (!g.lite) g.render(dt);
      this.drawn = !g.lite;
    }
    if (this.frozen > 0) this.frozen--;
    this.hud.update(dt);
    this.dir.update(dt);
    this.touch.update();
    this.bar.update();
    this.panel.update(dt);
    this.goal();
    // Sono e desmaio
    const S = g.sleeping;
    if (!this.sh.on) {
      sty(this.sh, 'opacity', S ? String(smoothstep(0.2, 1.2, S.T).toFixed(2)) : '0');
      if (S) txt(this.sh, `Dormindo. ${clock(g.time.h)}`);
    }
    if (g.dead && g.dead.t > 2.8 && !this.over) {
      this.over = true;
      this.paused = true;
      this.close();
      this.lockInput(true);
      this.show(false);
      this.hud.hush();
      this.menus.over(g.dead.cause);
    }
    if (!g.dead) this.over = false;
    I.end();
  }
  goal() {
    const o = this.g.story?.goals().find((q) => !q.done && !q.extra);
    this.hud.goal(o ? o.t : '');
  }
}
