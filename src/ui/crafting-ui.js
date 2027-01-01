// Criação e construção: lista filtrável, materiais disponíveis e motivo claro quando falta algo.
import { RECIPES, BUILDS, CASA, MATS, ITEMS, STATION } from '../systems/items.js';
import { FAMILIA, ORDEM } from '../systems/house.js';
import { PLANTAS, soma } from '../systems/house-plans.js';
import { exemplo } from '../systems/alturas.js';
import { bus } from '../utils/events.js';
import { $, $$, el, glyph, esc, chips } from './dom.js';
import { ico } from './icons.js';

export const need = (sp) => sp === '@peixe' ? { id: 'tilapia', n: 'Peixe' } : sp === '@agua' ? { id: 'cuia', n: 'Goles de água doce' } : sp === '@crua' ? { id: 'cuia', n: 'Goles de água sem tratar' } : { id: sp.split('|')[0], n: sp.split('|').map((k) => (k === '@peixe' ? 'peixe' : ITEMS[k].name)).join(' ou ') };

const POSTO = { bancada: 'bancada', fogo: 'fogueira', forno: 'forno' }; // desenho de cada estação
class ListUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.cat = null;
    this.cur = null;
  }
  base(at, head, title, cats) {
    $('h2', head).textContent = title;
    const d = el('div', cats ? 'corpo cat' : 'corpo', '', at);
    if (cats) {
      const f = chips(el('div', 'fichas col', '', d));
      for (const c of cats) {
        const b = el('button', c === (this.cat || cats[0]) ? 'on' : '', c, f);
        b.onclick = () => {
          this.cat = c === cats[0] ? null : c;
          $$('button', f).forEach((x) => x.classList.toggle('on', x === b));
          this.ui.sfx('toque');
          this.l.scrollTop = 0;
          this.draw();
        };
      }
    }
    this.l = el('div', 'lista cartas rola', '', d);
    this.det = el('div', 'det rola', '', d);
    this.key = null;
  }
  // As cartas entram em sequência quando a lista muda, e nunca durante o uso
  enter() {
    const l = this.l;
    [...l.children].forEach((b, i) => b.style.setProperty('--i', i));
    l.classList.remove('entra');
    void l.offsetWidth;
    l.classList.add('entra');
  }
  // O palco fica montado enquanto a escolha é a mesma: só o que vem embaixo se refaz
  top(of, id, name, desc) {
    const D = this.det;
    if (D.firstElementChild?.of === of) while (D.childElementCount > 1) D.lastElementChild.remove();
    else {
      D.innerHTML = '';
      el('div', 'cab', `<div class="palco">${ico(id)}</div><div><h3>${esc(name)}</h3><p>${esc(desc)}</p></div>`, D).of = of;
    }
  }
  mats(list, at, conta = (sp) => this.g.inv.count(sp)) {
    const u = el('ul', 'precisa', '', at);
    for (const [sp, n] of list) {
      const k = need(sp), h = conta(sp), li = el('li', h < n ? 'falta' : '', `<div class="casa">${ico(k.id)}</div><span>${esc(k.n)}</span><b>${Math.floor(h)} de ${n}</b>`, u);
      li.setAttribute('aria-label', `${k.n}: tem ${h}, precisa de ${n}`);
    }
  }
}

export class CraftUI extends ListUI {
  mount(at, head, st) {
    this.base(at, head, 'Criar', ['Tudo', ...new Set(RECIPES.map((r) => r.g))]);
    const k = el('button', 'chave' + (this.only ? ' on' : ''), '<span>Só o que dá para fazer</span><i></i>', head);
    k.setAttribute('role', 'switch');
    k.setAttribute('aria-checked', !!this.only);
    k.onclick = () => {
      this.only = !this.only;
      k.classList.toggle('on', this.only);
      k.setAttribute('aria-checked', this.only);
      this.ui.sfx('toque');
      this.draw();
    };
    if (st) {
      this.st = st;
      this.cur = RECIPES.find((r) => r.st === st);
    }
    this.draw();
  }
  unmount() {
    this.st = this.view = null;
    this.g.craft.cancel();
  }
  draw() {
    const g = this.g, near = g.craft.stations();
    let L = RECIPES.map((r) => ({ r, s: g.craft.status(r) }));
    if (this.only) L = L.filter((x) => x.s.ok);
    if (this.cat) L = L.filter((x) => x.r.g === this.cat);
    // Perto de uma estação, as receitas dela vêm primeiro
    const rank = (x) => (x.s.ok ? 0 : x.s.station ? 1 : 2) - (x.r.st && near.has(x.r.st) ? 0.5 : 0) - (this.st && x.r.st === this.st ? 5 : 0);
    L.sort((a, b) => rank(a) - rank(b));
    const key = L.map((x) => x.r.id + (x.s.ok ? 1 : 0)).join() + this.cat, view = `${this.cat}|${this.only}`;
    if (!L.some((x) => x.r === this.cur)) this.cur = L[0]?.r;
    if (this.key !== key || !this.l.childElementCount) {
      this.key = key;
      const y = this.l.scrollTop;
      this.l.innerHTML = L.length ? '' : '<p class="vazio">Nada para fazer com o que você tem agora. Junte galhos, pedras e fibras.</p>';
      for (const { r, s } of L) {
        const nome = r.name || ITEMS[r.out].name;
        const b = el('button', s.ok ? '' : 'nao', `${ico(r.out)}<span>${esc(nome)}</span>${r.n > 1 ? `<b>${r.n}</b>` : ''}${s.ok ? glyph('sim', 'pronto') : r.st ? glyph(POSTO[r.st]) : ''}`, this.l);
        b.setAttribute('aria-label', `${nome}${r.n > 1 ? `, ${r.n} unidades` : ''}${s.ok ? ', dá para fazer' : r.st && !s.station ? `, precisa de ${STATION[r.st]}` : ', faltam materiais'}`);
        b.r = r;
        b.onclick = () => {
          this.cur = r;
          this.ui.sfx('toque');
          this.draw();
        };
      }
      this.l.scrollTop = y;
      if (this.view !== view) this.enter();
      this.view = view;
    }
    [...this.l.children].forEach((b) => b.classList?.toggle('on', !!b.r && b.r === this.cur));
    this.detail();
  }
  detail() {
    const D = this.det, r = this.cur, g = this.g;
    if (!r) return void (D.innerHTML = '');
    const it = ITEMS[r.out], s = g.craft.status(r);
    this.top(r, r.out, `${r.name || it.name}${r.n > 1 ? `, ${r.n} unidades` : ''}`, r.desc || it.desc);
    this.mats(r.need, D);
    if (r.st) el('p', s.station ? 'posto ok' : 'posto', `${glyph(POSTO[r.st])}<span>${s.station ? 'Você está perto de' : 'Fique perto de'}: ${STATION[r.st]}.</span>`, D);
    const b = (this.btn = el('button', 'btn larga forte', `<i style="transform:scaleX(0)"></i>${glyph('criar')}<span>${s.ok ? (r.boil ? 'Ferver' : 'Criar') : !s.station ? `Precisa de ${STATION[r.st]}` : 'Faltam materiais'}</span>`, D));
    b.style.marginTop = 'auto';
    b.disabled = !s.ok;
    b.onclick = () => {
      if (g.craft.busy) return;
      const e = g.craft.craft(r);
      if (e) {
        bus.emit('toast', { t: e, k: 'warn' });
        return this.ui.sfx('nao');
      }
      $('span', b).textContent = 'Fazendo…';
    };
  }
  tick() {
    const c = this.g.craft, i = this.btn && $('i', this.btn), n = this.g.stats.crafted;
    if (i) i.style.transform = `scaleX(${c.busy?.r === this.cur ? c.progress.toFixed(3) : 0})`;
    // Item pronto: um clarão no retrato
    if (this.made !== undefined && n > this.made) {
      const p = $('.palco', this.det);
      p?.classList.remove('feito');
      void p?.offsetWidth;
      p?.classList.add('feito');
    }
    this.made = n;
  }
}

// O que se constrói: peça por peça, a casa inteira de uma vez, os objetos do acampamento e os veículos
const MODOS = ['Livre', 'Rápida', 'Nas árvores', 'Acampamento', 'Veículos'];
export class BuildUI extends ListUI {
  mount(at, head) {
    this.cat = null;
    this.base(at, head, 'Construir', MODOS);
    if (this.cur && !this.cur.casa) $$('.fichas button', at)[this.cur.planta && !this.cur.planta.arvore ? 1 : this.cur.planta || this.cur.alto ? 2 : this.cur.veic ? 4 : 3].click();
    this.draw();
    this.enter();
  }
  // Material da casa: o último usado, ou o melhor que dá para pagar
  get mat() {
    const C = this.g.build.casa;
    return (this.t ??= C.t || [...ORDEM].reverse().find((t) => C.tem(CASA.parede.need[t])) || 'palha');
  }
  draw() {
    const g = this.g, C = g.build.casa, modo = this.cat || MODOS[0], t = this.mat, inteira = (P) => ({ planta: P, id: P.id, name: P.name, desc: P.desc, need: soma(P.L, t) }), casas = Object.values(PLANTAS);
    const L = modo === 'Livre' ? FAMILIA.flat().map((k) => ({ casa: 1, id: k, name: CASA[k].name, desc: CASA[k].desc, need: CASA[k].need[t] }))
      : modo === 'Rápida' ? casas.filter((P) => !P.arvore).map(inteira)
        : modo === 'Nas árvores' ? [...casas.filter((P) => P.arvore).map(inteira), ...Object.values(BUILDS).filter((b) => b.alto)]
          : Object.values(BUILDS).filter((b) => !b.alto && !b.veic === (modo !== 'Veículos'));
    const pode = (b) => (b.planta ? C.tem(b.need) : b.casa ? C.tem(b.need) : g.inv.has(b.need));
    this.cur = L.find((b) => b.id === this.cur?.id) || L[0];
    this.l.innerHTML = '';
    for (const b of L) {
      const ok = pode(b), e = el('button', ok ? '' : 'nao', `${ico((b.planta ? 'r_' : 'b_') + b.id)}<span>${esc(b.name)}</span>${ok ? glyph('sim', 'pronto') : ''}`, this.l);
      e.setAttribute('aria-label', `${b.name}${ok ? ', dá para construir' : ', faltam materiais'}`);
      e.classList.toggle('on', b === this.cur);
      e.onclick = () => {
        this.cur = b;
        this.ui.sfx('toque');
        this.draw();
      };
    }
    const D = this.det, b = this.cur, P = b.planta, n = P ? g.build.rapida.alcance(P.L, t) : 0, ok = P ? n > 0 : pode(b);
    this.top(b.id, (P ? 'r_' : 'b_') + b.id, b.name, b.desc);
    if (b.casa || P) this.escolha(D, (m) => (P ? g.build.rapida.alcance(P.L, m) > 0 : C.tem(CASA[b.id].need[m])));
    this.mats(b.need, D, b.casa || P ? (sp) => C.conta(sp) : undefined);
    // Casa inteira pode começar com o que houver: o resto fica marcado no lugar
    if (P) el('p', 'fraco', n >= P.L.length ? `${P.L.length} peças. Você tem tudo.` : `${P.L.length} peças. ${n ? `Agora dá para erguer ${n}; o resto fica marcado no lugar até você trazer mais.` : 'Ainda não dá para erguer a primeira.'}`, D);
    if (P?.arvore) el('p', 'fraco', 'Serve em jatobá, samaúma, ipê, figueira, pinheiro e embaúba. Você escolhe a altura.', D);
    if (b.alto) el('p', 'fraco', exemplo(b.id), D);
    if (b.casa || P) el('p', 'fraco', 'Vale o material da mochila e o das caixas por perto.', D);
    const k = el('button', 'btn larga forte', `${glyph('construir')}<span>${ok ? 'Escolher o lugar' : 'Faltam materiais'}</span>`, D);
    k.style.marginTop = 'auto';
    k.disabled = !ok || g.player.ctrl.swim;
    k.onclick = () => {
      this.ui.close();
      g.build.start(b.id, b.casa || P ? t : undefined);
    };
  }
  // Os dez materiais, com a resistência de cada um
  escolha(D, tem) {
    const f = el('div', 'escolhe', '', D), M = MATS[this.mat], max = MATS.ferro.hp;
    for (const t of ORDEM) {
      const e = el('button', (t === this.mat ? 'on' : '') + (tem(t) ? '' : ' nao'), `${ico(MATS[t].item)}<span>${MATS[t].name}</span>`, f);
      e.setAttribute('aria-label', `${MATS[t].name}, resistência ${MATS[t].hp}`);
      e.onclick = () => {
        this.t = t;
        this.ui.sfx('toque');
        this.draw();
      };
    }
    // Na fila do celular o material escolhido fica à vista
    const on = f.querySelector('.on');
    if (on && f.scrollWidth > f.clientWidth + 2) f.scrollLeft = on.offsetLeft - f.offsetLeft - (f.clientWidth - on.offsetWidth) / 2;
    el('div', 'forca', `<span>Resistência</span><div class="trilho"><i style="transform:scaleX(${Math.sqrt(M.hp / max).toFixed(3)})"></i></div><b>${M.hp}</b>`, D);
    el('p', 'fraco', esc(M.desc), D);
  }
}
