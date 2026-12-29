// Criação e construção: lista filtrável, materiais disponíveis e motivo claro quando falta algo.
import { RECIPES, BUILDS, ITEMS, STATION } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { $, $$, el, glyph, esc, chips } from './dom.js';
import { ico } from './icons.js';

const need = (sp) => sp === '@peixe' ? { id: 'tilapia', n: 'Peixe' } : sp === '@agua' ? { id: 'cuia', n: 'Goles de água doce' } : sp === '@crua' ? { id: 'cuia', n: 'Goles de água sem tratar' } : { id: sp.split('|')[0], n: sp.split('|').map((k) => (k === '@peixe' ? 'peixe' : ITEMS[k].name)).join(' ou ') };

class ListUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.cat = null;
    this.cur = null;
  }
  base(at, head, title, cats) {
    $('h2', head).textContent = title;
    if (cats) {
      const f = chips(el('div', 'fichas', '', head));
      for (const c of cats) {
        const b = el('button', c === (this.cat || cats[0]) ? 'on' : '', c, f);
        b.onclick = () => {
          this.cat = c === cats[0] ? null : c;
          $$('button', f).forEach((x) => x.classList.toggle('on', x === b));
          this.ui.sfx('toque');
          this.draw();
        };
      }
    }
    const d = el('div', 'duas', '', at);
    this.l = el('div', 'lista rola', '', d);
    this.det = el('div', 'det rola', '', d);
  }
  mats(list, at) {
    const u = el('ul', 'precisa', '', at);
    for (const [sp, n] of list) {
      const k = need(sp), h = this.g.inv.count(sp), li = el('li', h < n ? 'falta' : '', `${ico(k.id)}<span>${esc(k.n)}</span><b>${Math.floor(h)} de ${n}</b>`, u);
      li.setAttribute('aria-label', `${k.n}: tem ${h}, precisa de ${n}`);
    }
  }
}

export class CraftUI extends ListUI {
  mount(at, head, st) {
    this.base(at, head, 'Criar', ['Tudo', 'Dá para fazer', ...new Set(RECIPES.map((r) => r.g))]);
    if (st) {
      this.st = st;
      this.cur = RECIPES.find((r) => r.st === st);
    }
    this.draw();
  }
  unmount() {
    this.st = null;
    this.g.craft.cancel();
  }
  draw() {
    const g = this.g, near = g.craft.stations();
    let L = RECIPES.map((r) => ({ r, s: g.craft.status(r) }));
    if (this.cat === 'Dá para fazer') L = L.filter((x) => x.s.ok);
    else if (this.cat) L = L.filter((x) => x.r.g === this.cat);
    // Perto de uma estação, as receitas dela vêm primeiro
    const rank = (x) => (x.s.ok ? 0 : x.s.station ? 1 : 2) - (x.r.st && near.has(x.r.st) ? 0.5 : 0) - (this.st && x.r.st === this.st ? 5 : 0);
    L.sort((a, b) => rank(a) - rank(b));
    const key = L.map((x) => x.r.id + (x.s.ok ? 1 : 0)).join() + this.cat;
    if (!L.some((x) => x.r === this.cur)) this.cur = L[0]?.r;
    if (this.key !== key || !this.l.childElementCount) {
      this.key = key;
      const y = this.l.scrollTop;
      this.l.innerHTML = L.length ? '' : '<p class="vazio">Nada para fazer com o que você tem agora. Junte galhos, pedras e fibras.</p>';
      for (const { r, s } of L) {
        const b = el('button', s.ok ? '' : 'nao', `${ico(r.out)}<span>${esc(r.name || ITEMS[r.out].name)}${r.n > 1 ? ` (${r.n})` : ''}${r.st ? `<small>${esc(STATION[r.st][0].toUpperCase() + STATION[r.st].slice(1))}</small>` : ''}</span>${s.ok ? glyph('sim') : ''}`, this.l);
        b.r = r;
        b.onclick = () => {
          this.cur = r;
          this.ui.sfx('toque');
          this.draw();
        };
      }
      this.l.scrollTop = y;
    }
    [...this.l.children].forEach((b) => b.classList?.toggle('on', !!b.r && b.r === this.cur));
    this.detail();
  }
  detail() {
    const D = this.det, r = this.cur, g = this.g;
    D.innerHTML = '';
    if (!r) return;
    const it = ITEMS[r.out], s = g.craft.status(r);
    el('div', 'cab', `${ico(r.out)}<div><h3>${esc(r.name || it.name)}${r.n > 1 ? `, ${r.n} unidades` : ''}</h3><p>${esc(r.desc || it.desc)}</p></div>`, D);
    this.mats(r.need, D);
    if (r.st && !s.station) el('p', 'fraco', `Fique perto de: ${STATION[r.st]}.`, D);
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
    const c = this.g.craft, i = this.btn && $('i', this.btn);
    if (i) i.style.transform = `scaleX(${c.busy?.r === this.cur ? c.progress.toFixed(3) : 0})`;
  }
}

export class BuildUI extends ListUI {
  mount(at, head) {
    this.base(at, head, 'Construir');
    this.draw();
  }
  draw() {
    const g = this.g, L = Object.values(BUILDS);
    this.cur ??= L[0];
    this.l.innerHTML = '';
    for (const b of L) {
      const ok = g.inv.has(b.need), e = el('button', ok ? '' : 'nao', `${ico('b_' + b.id)}<span>${esc(b.name)}</span>${ok ? glyph('sim') : ''}`, this.l);
      e.classList.toggle('on', b === this.cur);
      e.onclick = () => {
        this.cur = b;
        this.ui.sfx('toque');
        this.draw();
      };
    }
    const D = this.det, b = this.cur, ok = g.inv.has(b.need);
    D.innerHTML = '';
    el('div', 'cab', `${ico('b_' + b.id)}<div><h3>${esc(b.name)}</h3><p>${esc(b.desc)}</p></div>`, D);
    this.mats(b.need, D);
    const k = el('button', 'btn larga forte', `${glyph('construir')}<span>${ok ? 'Escolher o lugar' : 'Faltam materiais'}</span>`, D);
    k.style.marginTop = 'auto';
    k.disabled = !ok || g.player.ctrl.swim;
    k.onclick = () => {
      this.ui.close();
      g.build.start(b.id);
    };
  }
}
