// Diário (objetivos, anotações, descobertas, números) e estado do corpo.
import { FISH } from '../systems/items.js';
import { clamp } from '../utils/math.js';
import { $, $$, el, glyph, esc, chips } from './dom.js';
import { ico } from './icons.js';

const PAGES = ['Objetivos', 'Anotações', 'Descobertas', 'Números'];

export class JournalUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.pg = 0;
  }
  mount(at, head, arg) {
    const ui = this.ui;
    if (arg?.note) {
      this.pg = 1;
      this.cur = arg.note;
    }
    $('h2', head).textContent = 'Diário';
    const d = el('div', 'corpo so', '', at), f = chips(el('div', 'fichas col', '', d));
    PAGES.forEach((n, i) => {
      const b = el('button', i === this.pg ? 'on' : '', n, f);
      b.onclick = () => {
        this.pg = i;
        $$('button', f).forEach((x) => x.classList.toggle('on', x === b));
        ui.sfx('pagina');
        this.draw();
      };
    });
    this.at = el('div', '', '', d);
    this.at.style.cssText = 'min-height:0;display:grid';
    ui.fresh = false;
    this.draw();
  }
  draw() {
    this.at.innerHTML = '';
    [this.goals, this.notes, this.found, this.nums][this.pg].call(this, this.at);
  }
  goals(at) {
    const G = this.g.story?.goals() || [], u = el('ul', 'metas rola', '', at);
    for (const o of G) el('li', o.done ? 'feito' : o.extra ? 'extra' : '', `${glyph(o.done ? 'sim' : 'alfinete')}<div>${esc(o.t)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</div>`, u);
  }
  notes(at) {
    const N = this.g.story?.notes() || [];
    if (!N.length) return el('p', 'vazio', 'Nenhuma anotação ainda. Procure papéis e gravadores nos destroços, nos acampamentos e nas ruínas.', at);
    const d = el('div', 'corpo', '', at), l = el('div', 'lista rola', '', d), p = el('div', 'pagina rola', '', d);
    d.style.gridTemplateColumns = 'minmax(0,.8fr) minmax(0,1.3fr)';
    this.cur = N.find((n) => n.id === this.cur) ? this.cur : N[N.length - 1].id;
    for (const n of [...N].reverse()) {
      const b = el('button', n.id === this.cur ? 'on' : '', `<span>${esc(n.title)}<small>${esc(n.who)}</small></span>`, l);
      b.onclick = () => {
        this.cur = n.id;
        this.ui.sfx('pagina');
        this.draw();
      };
    }
    const n = N.find((q) => q.id === this.cur);
    p.innerHTML = `<h3>${esc(n.title)}</h3>${esc(n.text)}`;
  }
  found(at) {
    const g = this.g, X = g.explore, w = el('div', 'rola', '', at), sec = (t, h) => el('div', '', `<h3 style="font-size:calc(var(--u)*13.5);margin:calc(var(--u)*4) 0 calc(var(--u)*7)">${t}</h3>${h}`, w);
    const P = X.places.map((p) => (X.seen.has(p.id) ? `<li class="feito">${glyph(p.g)}<div style="color:var(--sal)">${esc(p.name)}<small>${esc(p.sub)}</small></div></li>` : `<li>${glyph('cadeado')}<div class="fraco">Lugar ainda não encontrado</div></li>`));
    sec(`Lugares (${X.seen.size} de ${X.places.length})`, `<ul class="metas" style="grid-template-columns:repeat(2,minmax(0,1fr))">${P.join('')}</ul>`);
    const F = Object.keys(FISH), A = Object.values(g.wild?.book?.() || {});
    if (A.length) sec(`Animais (${A.filter((a) => a.n).length} de ${A.length})`, `<ul class="metas" style="grid-template-columns:repeat(2,minmax(0,1fr))">${A.map((a) => (a.n ? `<li class="feito">${glyph('olho')}<div style="color:var(--sal)">${esc(a.name)}<small>${esc(a.desc)}</small></div></li>` : `<li>${glyph('cadeado')}<div class="fraco">Animal ainda não visto</div></li>`)).join('')}</ul>`);
    sec(`Peixes (${F.filter((k) => g.inv.seen.has(k)).length} de ${F.length})`, `<div class="grade">${F.map((k) => `<div class="casa" title="${esc(g.inv.seen.has(k) ? FISH[k].name : 'Desconhecido')}">${g.inv.seen.has(k) ? ico(k) : glyph('peixe')}</div>`).join('')}</div>`);
  }
  nums(at) {
    const g = this.g, s = g.stats, min = Math.floor((g.played || 0) / 60), row = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
    el('ul', 'dados rola', [
      row('Dias na ilha', g.time.day), row('Tempo de jogo', min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`), row('Distância a pé', `${(s.walked / 1000).toFixed(1).replace('.', ',')} km`), row('Ilha explorada', `${Math.round(g.explore.pct * 100)}%`),
      row('Árvores derrubadas', s.trees), row('Rochas quebradas', s.rocks), row('Itens criados', s.crafted), row('Estruturas erguidas', s.built), row('Colheitas', s.harvested), row('Peixes pescados', s.fish), row('Maior peixe', s.bigFish ? `${s.bigFish.toFixed(2).replace('.', ',')} kg` : 'Nenhum'), row('Animais abatidos', s.hunted), row('Vezes que caiu', s.deaths),
    ].join(''), at);
  }
}

export class StatusUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
  }
  mount(at, head) {
    $('h2', head).textContent = 'Estado do corpo';
    this.at = el('div', 'rola', '', at);
    this.draw();
  }
  draw() {
    const g = this.g, s = g.surv, W = g.weather, bar = (gl, c, n, v, t, p) => `<div class="sinal" style="--c:var(${c})"><div>${glyph(gl)}<span>${n}</span><b>${t}</b></div><div class="trilho"><i style="transform:scaleX(${clamp(v).toFixed(3)})"></i></div><p>${p}</p></div>`;
    const lv = (v, a, b, c) => (v < 22 ? a : v < 55 ? b : c), pc = (v) => `${Math.round(v)} de 100`, f = Math.round(s.feel ?? W.temp);
    const eff = [];
    if (s.sick > 0) eff.push('Enjoo: a saúde não se recupera sozinha até passar. Remédio resolve.');
    if (s.wetT > 0.3 || g.player.wet.y > 0.4) eff.push('Roupa molhada: você sente mais frio. Fique perto do fogo.');
    if (g.build.heatAt(g.player.ctrl.pos) > 0.1) eff.push('Aquecido pelo fogo: a roupa seca e o frio passa.');
    if (s.shelter) eff.push('Abrigado da chuva e do vento.');
    if (W.temp > 30 && !g.player.ctrl.inCave) eff.push(s.shade > 0.5 ? 'Na sombra: o calor pesa menos.' : 'Sol forte: sombra, chapéu ou roupa molhada aliviam.');
    if (g.inv.weight() / g.inv.cap > 0.85) eff.push('Carga pesada: você anda mais devagar.');
    this.at.innerHTML = `<div class="sinais">${[
      bar('saude', '--coral', 'Saúde', s.hp / 100, pc(s.hp), 'Volta aos poucos quando você está alimentado, hidratado e aquecido.'),
      bar('energia', '--folha', 'Energia', s.st / 100, `${Math.round(s.st)} de ${Math.round(s.maxSt)}`, 'Correr, golpear e nadar gastam. O limite cai com fome, sede e cansaço.'),
      bar('fome', '--trigo', 'Alimentação', s.food / 100, pc(s.food), lv(s.food, 'Você precisa comer logo.', 'Uma refeição cairia bem.', 'Bem alimentado.')),
      bar('sede', '--ceu', 'Hidratação', s.water / 100, pc(s.water), lv(s.water, 'Beba água doce agora.', 'Procure um rio ou lago.', 'Bem hidratado.')),
      bar('sono', '--sal', 'Descanso', s.rest / 100, pc(s.rest), lv(s.rest, 'Exausto. Durma em um saco de dormir.', 'Sentar perto do fogo ajuda.', 'Descansado.')),
      bar(s.body < 0 ? 'frio' : 'calor', s.body < 0 ? '--ceu' : '--coral', 'Temperatura', Math.abs(s.body) / 100, `sente ${f}°C`, s.body < -60 ? 'Congelando. Fogo, abrigo ou roupa quente, rápido.' : s.body < -18 ? 'Com frio.' : s.body > 60 ? 'Superaquecido. Sombra e água.' : s.body > 18 ? 'Com calor.' : 'Confortável.'),
    ].join('')}</div>${eff.length ? `<ul class="metas" style="margin-top:calc(var(--u)*14)">${eff.map((e) => `<li class="feito">${glyph('info')}<div>${esc(e)}</div></li>`).join('')}</ul>` : ''}`;
  }
}
