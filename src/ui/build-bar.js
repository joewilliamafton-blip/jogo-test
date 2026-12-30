// Barra da obra: no modo de construção de casas fica no lugar dos atalhos. Peças e ferramentas embaixo, materiais e custo em cima.
import { CASA, MATS, ITEMS } from '../systems/items.js';
import { FAMILIA, ORDEM, custo } from '../systems/house.js';
import { $, el, txt, sty, cls, glyph } from './dom.js';
import { ico } from './icons.js';

const FERR = [['reforca', 'reforcar', '6', 'Reforçar ou consertar uma peça'], ['desmonta', 'desmontar', 'X', 'Desmontar uma peça']];

export class BuildBar {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    const r = (this.root = el('div', 'obra', '', $('#hud')));
    r.hidden = true;
    const t = el('div', 'nomeO', '<b></b><span></span>', r);
    this.nome = t.children[0];
    this.pose = t.children[1];
    const l = el('div', 'linhaO', '', r), at = el('div', 'matsO', '', l);
    this.custo = el('div', 'custoO', '', l);
    this.m = ORDEM.map((k) => this.tecla(at, 'fio', ico(MATS[k].item), MATS[k].name, () => g.build.casa.material(k)));
    const p = el('div', 'pecasO', '', r);
    this.f = FAMILIA.map((F, i) => this.tecla(p, 'casa', '', CASA[F[0]].name, () => g.input.tap('slot' + i)));
    this.q = FERR.map(([k, gl, n, l2], i) => this.tecla(p, 'casa ferr', glyph(gl) + `<u>${n}</u>`, l2, () => g.input.tap(i ? 'drop' : 'slot5')));
  }
  tecla(at, c, h, label, f) {
    const b = el('button', c, h, at);
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.g.input.lastTouch = e.pointerType !== 'mouse';
      this.ui.sfx('toque');
      this.ui.touch.buzz(7);
      f();
    });
    return b;
  }
  // O que falta e o que já tem para a peça ou o serviço da vez
  need(m, C) {
    if (m.tool === 'desmonta') return null;
    if (m.tool) return m.acao?.need || null;
    return custo(C.peca, C.t);
  }
  update() {
    const g = this.g, m = g.build.mode?.casa ? g.build.mode : null, r = this.root;
    if (r.hidden === !!m) {
      r.hidden = !m;
      cls(document.body, 'obrando', !!m);
    }
    if (!m) return;
    const C = g.build.casa, v = g.inv, a = m.alvo;
    // Peça da vez, com a variação escolhida em cada família
    FAMILIA.forEach((F, i) => {
      const b = this.f[i], k = F.includes(m.k) ? m.k : C.ult?.[i] || F[0], s = k + F.length;
      if (b.k !== s) {
        b.k = s;
        b.innerHTML = `${ico('b_' + k)}<u>${i + 1}</u>${F.length > 1 ? `<em>${F.map((q) => `<i${q === k ? ' class="on"' : ''}></i>`).join('')}</em>` : ''}`;
        b.setAttribute('aria-label', CASA[k].name);
      }
      cls(b, 'sel', !m.tool && F.includes(m.k));
    });
    FERR.forEach(([k], i) => cls(this.q[i], 'sel', m.tool === k));
    ORDEM.forEach((t, i) => {
      cls(this.m[i], 'sel', t === C.t && m.tool !== 'desmonta');
      cls(this.m[i], 'nao', !m.tool && !v.has(custo(C.peca, t)));
    });
    // Nome, posição e custo
    const N = (k, t) => `${k === 'viga' ? 'Viga' : CASA[k].name} ${MATS[t].de}`;
    txt(this.nome, m.tool ? (a ? `${N(a.k, a.t)}, ${Math.max(1, Math.round((a.hp / MATS[a.t].hp) * 100))}%` : m.tool === 'reforca' ? `Reforçar com ${MATS[C.t].name.toLowerCase()}` : 'Desmontar') : N(C.peca, C.t));
    const cm = m.livre ? Math.round(m.alt * 100) : 0;
    txt(this.pose, m.tool ? (a && m.tool === 'desmonta' ? 'Volta parte do material' : '') : [C.pose(), cm && `${cm > 0 ? '+' : '−'}${Math.abs(cm)} cm`].filter(Boolean).join(', '));
    sty(this.pose, 'display', this.pose.textContent ? '' : 'none');
    const L = this.need(m, C), key = L ? L.map(([id, n]) => `${id}${Math.floor(v.count(id))}/${n}`).join() : '';
    if (this.ck === key) return;
    this.ck = key;
    this.custo.innerHTML = (L || []).map(([sp, n]) => {
      const h = Math.floor(v.count(sp)), id = sp.split('|').find((q) => v.count(q)) || sp.split('|')[0];
      return `<span class="${h < n ? 'falta' : ''}" aria-label="${ITEMS[id].name}: tem ${h}, precisa de ${n}">${ico(id)}<b>${Math.min(h, 999)}/${n}</b></span>`;
    }).join('');
  }
}
