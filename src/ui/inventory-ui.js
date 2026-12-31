// Mochila e caixas: selecionar, arrastar, dividir, largar, segurar, vestir, consertar e guardar.
import { ITEMS, CATS, CROPS } from '../systems/items.js';
import { HOT } from '../systems/inventory.js';
import { bus } from '../utils/events.js';
import { clamp } from '../utils/math.js';
import { $, $$, el, glyph, esc, chips } from './dom.js';
import { ico } from './icons.js';
import { slotHTML } from './hud.js';
import { px, py } from '../utils/view.js';

const WEAR = { cabeca: ['Cabeça', 'olho'], pescoco: ['Pescoço', 'vestir'], costas: ['Costas', 'mochila'] };
const kg = (v) => `${v.toFixed(v < 10 ? 1 : 0).replace('.', ',')} kg`;
const TK = { axe: 'Corta madeira', pick: 'Quebra pedra e minério', hoe: 'Prepara a terra', shovel: 'Cava barro e areia', rod: 'Pesca', hammer: 'Constrói e conserta', torch: 'Ilumina e afasta animais', water: 'Guarda água', club: 'Golpe pesado', spear: 'Golpe longo', flare: 'Luz de emergência', bow: 'Atira flechas', spark: 'Acende fogo', veic: 'Vai nas costas até o lugar de usar' };

export class InventoryUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.cat = 'todos';
    this.sel = null;
  }
  mount(at, head, box) {
    const g = this.g;
    this.box = box || null;
    this.sel = null;
    if (!box && g.inv.held) this.sel = { v: g.inv, i: g.inv.sel };
    $('h2', head).textContent = box ? 'Caixa de madeira' : 'Mochila';
    this.peso = el('div', 'peso', `${glyph('peso')}<div class="trilho"><i></i></div><span></span>`, head);
    const d = el('div', box ? 'corpo meio' : 'corpo cat mala', '', at);
    if (!box) {
      const f = chips(el('div', 'fichas col', '', d));
      for (const [k, n] of CATS) {
        const b = el('button', k === this.cat ? 'on' : '', n, f);
        b.onclick = () => {
          this.cat = k;
          $$('button', f).forEach((x) => x.classList.toggle('on', x === b));
          this.ui.sfx('toque');
          this.draw();
        };
      }
    }
    if (box) {
      const l = el('div', 'rola', '', d);
      this.g2 = el('div', 'grade', '', l);
      const r = el('div', 'rola', '', d);
      this.g1 = el('div', 'grade seis', '', r);
      this.det = el('div', 'acoes', '', r);
      this.det.style.marginTop = 'calc(var(--u)*8)';
    } else {
      const l = el('div', 'rola', '', d);
      this.g1 = el('div', 'grade seis', '', l);
      this.g2 = null;
      this.det = el('div', 'det rola', '', d);
    }
    this.cells(this.g1, g.inv);
    if (box) this.cells(this.g2, box.inv);
    this.draw();
  }
  unmount() {
    this.ghost?.remove();
    this.ghost = this.drag = null;
    if (this.box) this.box.opened = false;
    this.box = null;
  }
  cells(gr, v) {
    gr.v = v;
    for (let i = 0; i < v.s.length; i++) {
      const c = el('button', 'casa' + (v.main && i < HOT ? ' h' : ''), '', gr);
      c.i = i;
    }
    // Toque seleciona; arrastar move
    gr.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('.casa');
      if (!c || (e.button && e.button > 0)) return;
      this.drag = { v, i: c.i, c, x: px(e), y: py(e), id: e.pointerId, on: false, T: performance.now() };
    });
    gr.addEventListener('click', (e) => {
      const c = e.target.closest('.casa');
      if (!c || this.skip) return (this.skip = false);
      this.pick(v, c.i);
    });
    gr.addEventListener('touchmove', (e) => this.drag?.on && e.cancelable && e.preventDefault(), { passive: false });
    if (!this.bound) {
      this.bound = true;
      addEventListener('pointermove', (e) => this.move(e), { passive: false });
      addEventListener('pointerup', (e) => this.up(e));
      addEventListener('pointercancel', () => this.end());
    }
  }
  over(e) {
    const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.casa'), gr = c?.parentElement;
    return c && gr?.v ? { v: gr.v, i: c.i, c } : null;
  }
  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = px(e) - d.x, dy = py(e) - d.y;
    if (!d.on) {
      // Movimento vertical rápido no toque é rolagem, não arrasto
      if (Math.hypot(dx, dy) < 9 || !d.v.s[d.i]) return;
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.6 && performance.now() - d.T < 160 && d.c.parentElement.parentElement.scrollHeight > d.c.parentElement.parentElement.clientHeight + 4) return (this.drag = null);
      d.on = true;
      d.c.classList.add('pega');
      this.ghost = el('div', 'arr', ico(d.v.s[d.i].id), document.body);
      this.ui.sfx('pega');
    }
    this.ghost.style.transform = `translate(${px(e)}px,${py(e)}px)`;
    const o = this.over(e);
    $$('.casa.alvo').forEach((c) => c.classList.remove('alvo'));
    if (o) o.c.classList.add('alvo');
  }
  up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (d.on) {
      this.skip = e.pointerType === 'mouse';
      setTimeout(() => (this.skip = false), 60);
      const o = this.over(e);
      if (o && (o.v !== d.v || o.i !== d.i)) {
        if (d.v.move(d.i, o.i, o.v)) {
          this.sel = { v: o.v, i: o.i };
          this.ui.sfx('solta');
        } else {
          this.ui.sfx('nao');
          bus.emit('toast', { t: 'Pesado demais para caber aí.', k: 'warn' });
        }
      } else if (!o && !e.target?.closest?.('.det')) this.ui.sfx('solta');
    }
    this.end();
    this.draw();
  }
  end() {
    this.drag?.c.classList.remove('pega');
    this.drag = null;
    this.ghost?.remove();
    this.ghost = null;
    $$('.casa.alvo').forEach((c) => c.classList.remove('alvo'));
  }
  pick(v, i) {
    const m = this.moving;
    if (m) {
      this.moving = null;
      if (m.v.move(m.i, i, v)) this.ui.sfx('solta');
      else this.ui.sfx('nao');
      this.sel = { v, i };
      return this.draw();
    }
    this.sel = { v, i };
    this.ui.sfx('toque');
    this.draw();
  }
  draw() {
    const g = this.g, inv = g.inv;
    for (const gr of [this.g1, this.g2]) if (gr) [...gr.children].forEach((c, i) => {
      const s = gr.v.s[i], h = slotHTML(s, gr.v.main && i < HOT ? i + 1 : undefined, g.bow.n);
      if (c.h !== h) c.innerHTML = c.h = h;
      c.classList.toggle('on', this.sel?.v === gr.v && this.sel.i === i);
      c.classList.toggle('fora', !!s && gr.v.main && !this.box && this.cat !== 'todos' && ITEMS[s.id].cat !== this.cat);
      c.setAttribute('aria-label', s ? `${ITEMS[s.id].name}, ${s.n}` : 'Vazio');
    });
    const w = inv.weight(), k = w / inv.cap;
    this.peso.classList.toggle('cheia', k > 0.85);
    $('i', this.peso).style.transform = `scaleX(${clamp(k)})`;
    $('span', this.peso).textContent = `${kg(w)} de ${inv.cap} kg`;
    this.detail();
  }
  detail() {
    const g = this.g, D = this.det, S = this.sel, s = S && S.v.s[S.i], it = s && ITEMS[s.id], B = [];
    // O palco do item fica montado enquanto a escolha é a mesma
    if (s && !this.moving && !this.box && D.firstElementChild?.of === s.id) while (D.childElementCount > 1) D.lastElementChild.remove();
    else D.innerHTML = '';
    if (this.moving) {
      el('p', 'vazio', 'Toque no espaço para onde quer levar.', D);
      return;
    }
    if (this.box) {
      if (s) {
        const mine = S.v === g.inv, to = mine ? this.box.inv : g.inv;
        this.act(D, mine ? 'Guardar na caixa' : 'Pegar', mine ? 'caixa' : 'mao', 'forte', () => {
          const n = s.n, o = { ...s, n: 1 }, left = to.add(s.id, n, o);
          if (left === n) return this.no('Não cabe.');
          S.v.removeAt(S.i, n - left);
          this.ui.sfx('solta');
          this.draw();
        });
        if (s.n > 1) this.act(D, 'Dividir', 'dividir', '', () => this.split());
      } else el('p', 'vazio', 'Toque em um item para guardar ou pegar. Também dá para arrastar.', D);
      return;
    }
    if (!s) {
      el('p', 'vazio', 'Selecione um item para ver detalhes. Arraste para mudar de lugar. A primeira fileira são os seis atalhos da tela.', D);
    } else {
      if (!D.firstElementChild) el('div', 'cab', `<div class="palco">${ico(s.id)}</div><div><h3>${esc(it.name)}</h3><p>${esc(it.desc)}</p></div>`, D).of = s.id;
      const L = [], T = it.tool, li = (a, b) => L.push(`<li><span>${a}</span><b>${b}</b></li>`);
      li('Peso', s.n > 1 ? `${kg(g.inv.itemW(s))} (${s.n} de ${it.max})` : kg(g.inv.itemW(s)));
      if (T) li('Serve para', TK[T.kind] || 'Uso geral');
      if (s.d !== undefined && T.dur) li('Durabilidade', T.kind === 'torch' || T.kind === 'flare' ? `${Math.max(1, Math.round(s.d / 60))} min de luz` : `${Math.ceil(s.d)} de ${T.dur}`);
      if (T?.dmg) li('Dano', T.dmg);
      if (T?.cap) li('Água', s.w ? `${s.w} de ${T.cap} goles, ${s.q === 'sal' ? 'salgada' : s.q === 'crua' ? 'sem tratar' : 'potável'}` : 'Vazia');
      if (it.food) li('Alimenta', `${it.food.h > 0 ? '+' + it.food.h + ' fome' : ''}${it.food.w ? ` ${it.food.w > 0 ? '+' : ''}${it.food.w} sede` : ''}`.trim() || 'Quase nada');
      if (it.use?.hp) li('Recupera', `+${it.use.hp} saúde`);
      if (it.cold) li('Protege do frio', `+${it.cold}°`);
      if (it.heat) li('Protege do calor', `+${it.heat}°`);
      if (it.seed && CROPS[it.seed]) li('Colheita em', `cerca de ${Math.round(CROPS[it.seed].time / 24 * 10) / 10}`.replace('.', ',') + ' dias');
      if (it.fuel) li('Lenha', it.fuel >= 60 ? `queima ${String(Math.round(it.fuel / 6) / 10).replace('.', ',')} min` : `queima ${it.fuel} s`);
      el('ul', 'dados', L.join(''), D);
      const A = el('div', 'acoes', '', D), hot = S.i < HOT;
      if (it.food || it.use || (T?.cap && s.w)) B.push([T?.cap ? 'Beber' : it.use && !it.food ? 'Usar' : 'Comer', T?.cap ? 'beber' : 'comer', 'forte', () => this.eat(S.i)]);
      if (it.wear) B.push(['Vestir', 'vestir', 'forte', () => {
        g.inv.putOn(S.i);
        bus.emit('wearOn', { id: s.id });
        this.draw();
      }]);
      if (T || it.seed || it.food || it.use) B.push([hot && g.inv.sel === S.i ? 'Guardar' : 'Segurar', 'mao', B.length ? '' : 'forte', () => this.hold(S.i)]);
      const c = g.inv.repairCost(s);
      if (c) B.push([`Consertar (${c.map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ')})`, 'consertar', '', () => {
        if (!g.inv.repair(S.i)) return this.no('Falta material para o conserto.');
        this.ui.sfx('criar');
        this.draw();
      }, !g.inv.has(c)]);
      B.push(['Mover', 'mover', '', () => {
        this.moving = S;
        this.detail();
      }]);
      if (s.n > 1) B.push(['Dividir', 'dividir', '', () => this.split()]);
      if (!it.key) {
        B.push([s.n > 1 ? 'Largar 1' : 'Largar', 'largar', 'ruim', () => this.drop(1)]);
        if (s.n > 1) B.push(['Largar tudo', 'largar', 'ruim', () => this.drop(s.n)]);
      }
      for (const [t, gl, c2, f, off] of B) this.act(A, t, gl, c2, f, off);
    }
    // Equipamentos vestidos
    const W = el('div', 'vestes', '', D);
    for (const k in WEAR) {
      const id = g.inv.wear[k], b = el('button', 'casa', id ? ico(id) : glyph(WEAR[k][1]), W);
      b.setAttribute('aria-label', id ? `Tirar ${ITEMS[id].name}` : `${WEAR[k][0]}: vazio`);
      b.title = id ? `${ITEMS[id].name}. Toque para tirar.` : WEAR[k][0];
      if (id) b.onclick = () => {
        if (!g.inv.takeOff(k)) return this.no('Sem espaço ou peso demais para tirar agora.');
        this.ui.sfx('solta');
        this.draw();
      };
    }
    this.act(W, 'Organizar', 'ordenar', '', () => {
      g.inv.sort();
      this.ui.sfx('solta');
      this.draw();
    });
  }
  act(at, t, gl, c, f, off) {
    const b = el('button', 'btn ' + c, `${glyph(gl)}<span>${esc(t)}</span>`, at);
    b.disabled = !!off;
    b.onclick = f;
    return b;
  }
  no(t) {
    bus.emit('toast', { t, k: 'warn' });
  }
  split() {
    const S = this.sel, j = S.v.split(S.i);
    if (j < 0) return this.no('Não há espaço vazio.');
    this.ui.sfx('solta');
    this.sel = { v: S.v, i: j };
    this.draw();
  }
  drop(n) {
    const g = this.g, o = this.sel.v.removeAt(this.sel.i, n);
    if (!o) return;
    const { id, n: q, ...x } = o;
    g.drops.toss(id, q, x);
    this.ui.sfx('solta');
    this.draw();
  }
  eat(i) {
    if (this.g.busy) return this.no('Espere terminar o que está fazendo.');
    this.g.equip.consume(i);
    this.ui.sfx('toque');
  }
  hold(i) {
    const g = this.g;
    if (i < HOT) g.select(i);
    else this.sel = { v: g.inv, i: g.wield(i) };
    this.ui.sfx('ok');
    this.draw();
  }
}
