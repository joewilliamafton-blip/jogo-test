// Roda rápida: segurar Mochila ou Criar abre; o mesmo dedo desliza até a fatia e solta. O mundo não para.
import { ITEMS, RECIPES, BUILDS, STATION } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { clamp } from '../utils/math.js';
import { $, $$, el, glyph, esc } from './dom.js';
import { slotHTML } from './hud.js';
import { ico } from './icons.js';
import { need } from './crafting-ui.js';
import { box, px, py } from '../utils/view.js';

const HOLD = 0.23, MIN = 6, MAX = 12; // segundos para virar “segurar”; menor e maior número de fatias
const R0 = 0.23, RM = 0.365; // raios do miolo e dos desenhos, em larguras da roda
const CAT = ['ferramenta', 'arma', 'comida', 'consumivel', 'equipamento', 'semente'];

export class Wheel {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.k = null; // botão que está sendo segurado
    this.on = null; // 'inventory' ou 'craft', com a roda na tela
    this.sel = -1;
    // Tocar fora da roda parada na tela fecha
    document.addEventListener('pointerdown', (e) => this.on && !this.k && !e.target.closest?.('.disco') && this.close(), true);
    addEventListener('blur', () => this.close());
  }
  arm(k) {
    if (this.on) return this.close();
    this.k = k;
    this.t = 0;
    this.moved = false;
    this.from = null;
  }
  update(dt) {
    const I = this.g.input;
    if (this.k && !this.on) {
      if (!I.held[this.k]) {
        const k = this.k;
        this.k = null;
        this.ui.open(k === 'craft' ? 'criar' : 'mochila');
        if (!this.ui.cfg.v.roda && !this.told) {
          this.told = true;
          bus.emit('toast', { t: `Segure o botão ${k === 'craft' ? 'Criar' : 'Mochila'} para abrir a roda rápida.` });
        }
      } else if ((this.t += dt) >= HOLD) this.show(this.k);
      return;
    }
    if (!this.on) return;
    // Mouse preso ou controle: o giro da câmera vira o ponteiro da roda
    if (this.k && !this.finger && (I.look.x || I.look.y)) {
      const w = this.w * 0.42;
      this.c.x += I.look.x * 300;
      this.c.y += I.look.y * 300;
      const l = Math.hypot(this.c.x, this.c.y);
      if (l > w) this.c.x *= w / l, this.c.y *= w / l;
      I.look.x = I.look.y = 0;
      this.aim(this.c.x, this.c.y);
    }
    if (this.k && !I.held[this.k]) this.release();
  }
  // Dedo na tela, em pontos da tela
  point(x, y) {
    if (!this.from) this.from = [x, y];
    if (Math.hypot(x - this.from[0], y - this.from[1]) > 14) this.moved = true;
    this.finger = true;
    if (this.on && this.moved) this.aim(x - this.x, y - this.y);
  }
  aim(dx, dy) {
    const r = Math.hypot(dx, dy) / this.w, n = this.n, a = Math.atan2(dx, -dy), i = r < R0 * 0.86 || r > 0.54 ? -1 : (Math.round((a / (Math.PI * 2)) * n) + n) % n;
    this.pick(this.list[i] ? i : -1);
  }
  release() {
    this.k = null;
    if (this.sel >= 0) this.choose();
    else if (this.moved || !this.finger) this.close();
    // Soltou sem sair do lugar: a roda fica na tela, esperando um toque
  }

  // ---- O que aparece ----
  // Uma fatia por tipo de item que serve para alguma coisa agora
  items() {
    const v = this.g.inv, M = new Map();
    v.s.forEach((s, i) => {
      const it = s && ITEMS[s.id];
      if (!it || !(it.tool || it.food || it.use || it.wear || it.seed)) return;
      const o = M.get(s.id);
      if (!o) return M.set(s.id, { i, n: s.n, id: s.id });
      o.n += s.n;
      if (i === v.sel || (o.i !== v.sel && (s.d ?? 0) > (v.s[o.i].d ?? 0))) o.i = i;
    });
    const ord = Object.keys(ITEMS), at = (o) => CAT.indexOf(ITEMS[o.id].cat) * 1000 + ord.indexOf(o.id);
    return [...M.values()].sort((a, b) => at(a) - at(b)).slice(0, MAX).map((o) => {
      const s = v.s[o.i], it = ITEMS[o.id], T = it.tool, clean = T?.cap && s.w > 0 && !s.q;
      o.name = it.name;
      o.go = o.i === v.sel ? 'Guardar' : clean ? 'Beber' : T || it.seed ? 'Segurar' : it.wear ? 'Vestir' : it.food ? 'Comer' : 'Usar';
      o.ok = true;
      o.html = slotHTML({ ...s, n: o.n }, undefined, this.g.bow.n);
      return o;
    });
  }
  // Primeiro o que dá para fazer já; o resto da roda mostra o que falta pouco
  recipes() {
    const g = this.g, v = g.inv, hand = v.held?.id, L = [];
    const add = (o, list, st) => {
      const have = list.reduce((a, [sp, n]) => a + clamp(v.count(sp) / n), 0) / list.length;
      if (have <= 0) return;
      o.ok = st && v.has(list);
      o.st = st;
      o.need = list;
      o.html = ico(o.icon) + (o.q > 1 ? `<b>${o.q}</b>` : '');
      o.go = o.ok ? (o.b ? 'Escolher o lugar' : o.r.boil ? 'Ferver' : 'Criar') : st ? 'Falta material' : `Precisa de ${STATION[o.r.st]}`;
      o.k = o.ok ? (o.r?.st ? -3 : 0) - (['Ferramentas', 'Armas'].includes(o.r?.g) ? 2 : 0) - (list.some(([sp]) => sp.split('|').includes(hand)) ? 2 : 0) + (o.r?.g === 'Plantio' ? 2 : 0) : 100 - have * 10 + (st ? 0 : 6);
      L.push(o);
    };
    const near = g.craft.stations();
    for (const r of RECIPES) add({ r, q: r.n, icon: r.out, name: r.name || ITEMS[r.out].name }, r.need, !r.st || near.has(r.st));
    for (const b of Object.values(BUILDS)) add({ b, icon: 'b_' + b.id, name: b.name }, b.need, true);
    return L.sort((a, b) => a.k - b.k).slice(0, MAX);
  }

  // ---- Tela ----
  show(kind) {
    const L = (this.list = kind === 'craft' ? this.recipes() : this.items());
    if (!L.length) {
      this.k = null;
      return bus.emit('toast', { t: kind === 'craft' ? 'Nada para fazer ainda. Junte galhos, pedras e fibras.' : 'Nada para usar na mochila ainda.' });
    }
    this.on = kind;
    this.sel = -1;
    this.c = { x: 0, y: 0 };
    this.finger = this.g.input.lastTouch;
    const n = (this.n = Math.max(MIN, L.length)), r = (this.root = el('div')), P = [];
    r.id = 'roda';
    const at = (R, a) => `${(R * Math.sin(a)).toFixed(2)} ${(-R * Math.cos(a)).toFixed(2)}`, st = (Math.PI * 2) / n, gap = 0.75;
    for (let i = 0; i < n; i++) {
      const a = i * st, f = (R, s) => at(R, a + s * (st / 2 - gap / R)), o = L[i];
      P.push(`<path class="${o ? (o.ok ? '' : 'nao') : 'vaga'}" style="--dx:${(2.4 * Math.sin(a)).toFixed(2)}px;--dy:${(-2.4 * Math.cos(a)).toFixed(2)}px" d="M${f(47, -1)}L${f(99, -1)}A99 99 0 0 1 ${f(99, 1)}L${f(47, 1)}A47 47 0 0 0 ${f(47, -1)}Z"/>`);
    }
    r.innerHTML = `<div class="disco"><svg class="anel" viewBox="-100 -100 200 200">${P.join('')}</svg>${L.map((o, i) => `<div class="s casa${o.ok ? '' : ' nao'}" style="--i:${i};--x:calc(var(--w)*${(RM * Math.sin(i * st)).toFixed(4)});--y:calc(var(--w)*${(-RM * Math.cos(i * st)).toFixed(4)})">${o.html}</div>`).join('')}<div class="miolo"></div></div>`;
    document.body.append(r);
    const d = (this.disc = $('.disco', r)), b = box(d);
    this.w = d.offsetWidth;
    this.x = b.left + b.width / 2;
    this.y = b.top + b.height / 2;
    d.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.touchAt(e);
    });
    d.addEventListener('pointermove', (e) => !this.k && (e.pressure > 0 || e.pointerType === 'mouse') && this.touchAt(e));
    d.addEventListener('pointerup', () => !this.k && (this.sel >= 0 ? this.choose() : this.close()));
    this.hub();
    this.ui.sfx('abrir');
    this.ui.touch.buzz(12);
  }
  touchAt(e) {
    this.aim(px(e) - this.x, py(e) - this.y);
  }
  pick(i) {
    if (i === this.sel) return;
    this.sel = i;
    $$('path', this.disc).forEach((e, k) => e.classList.toggle('on', k === i));
    $$('.s', this.disc).forEach((e, k) => e.classList.toggle('on', k === i));
    this.hub();
    if (i < 0) return;
    this.ui.sfx('toque');
    this.ui.touch.buzz(5);
  }
  hub() {
    const o = this.list[this.sel], m = $('.miolo', this.disc);
    if (!o) {
      m.innerHTML = `${glyph(this.on === 'craft' ? 'criar' : 'mochila')}<span>${this.finger ? 'Deslize até a fatia e solte' : 'Mova até a fatia e solte'}</span>`;
      return;
    }
    const mats = o.need ? `<div class="mats">${o.need.map(([sp, n]) => {
      const h = Math.floor(this.g.inv.count(sp));
      return `<div class="${h < n ? 'm' : ''}">${ico(need(sp).id)}${Math.min(h, 99)}/${n}</div>`;
    }).join('')}</div>` : '';
    m.innerHTML = `<strong>${esc(o.name)}</strong>${mats}<span class="${o.ok ? 'ja' : ''}">${esc(o.go)}</span>`;
  }
  close() {
    this.k = null;
    if (!this.on) return;
    this.on = null;
    const r = this.root;
    this.root = null;
    r.classList.add('sai');
    setTimeout(() => r.remove(), 160);
  }
  choose() {
    const o = this.list[this.sel], kind = this.on, g = this.g, c = g.player.ctrl;
    this.close();
    if (!this.ui.cfg.v.roda) this.ui.cfg.set('roda', 1);
    const no = (t) => (bus.emit('toast', { t, k: 'warn' }), false);
    if (g.busy && g.busy !== 'block' && g.busy !== 'charge') return no('Espere terminar o que está fazendo.');
    if (kind === 'craft') {
      if (c.trepa) return no('Suas mãos estão ocupadas. Desça primeiro.');
      if (c.swim || c.climb) return no('Saia da água para trabalhar com as mãos.');
      if (o.b) return o.ok ? g.build.start(o.b.id) : no(`Faltam materiais para: ${o.name}.`);
      const e = g.craft.craft(o.r);
      return e ? no(e) : true;
    }
    const v = g.inv, s = v.s[o.i];
    if (s?.id !== o.id) return false;
    if (o.go === 'Guardar') g.select(v.sel);
    else if (o.go === 'Segurar') g.wield(o.i);
    else if (o.go === 'Vestir') {
      v.putOn(o.i);
      bus.emit('wearOn', { id: s.id });
    } else g.equip.consume(o.i);
    this.ui.sfx('ok');
    return true;
  }
}
