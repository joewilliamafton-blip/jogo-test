// HUD: barras vitais, bússola, atalhos, avisos, ganhos, alvo, pescaria e legendas.
import { Vector3 } from 'three';
import { ITEMS } from '../systems/items.js';
import { HOT } from '../systems/inventory.js';
import { bus } from '../utils/events.js';
import { clamp, angDiff } from '../utils/math.js';
import { $, el, txt, sty, cls, gly, glyph, esc } from './dom.js';
import { ico } from './icons.js';
import { view } from '../utils/view.js';

const _v = new Vector3();
const CARD = [['N', 0], ['NE', 45], ['L', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];
const DEG = 2.35; // largura de 1 grau na bússola
const MED = [['fome', 'food', '--trigo', 'fome', 'Fome'], ['sede', 'water', '--ceu', 'sede', 'Sede'], ['sono', 'rest', '--sal', 'sono', 'Descanso'], ['temp', 'body', '--coral', 'calor', 'Temperatura'], ['ar', 'air', '--ceu', 'ar', 'Ar'], ['mal', 'sick', '--folha', 'mal', 'Enjoo']];
export const clock = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6)) + '0'}`;

// mun: flechas na mochila, mostradas sobre o arco
export function slotHTML(s, i, mun) {
  if (!s) return i === undefined ? '' : `<u>${i}</u>`;
  const it = ITEMS[s.id], T = it.tool;
  let h = ico(s.id);
  if (s.n > 1) h += `<b>${s.n}</b>`;
  if (T?.kind === 'bow' && mun !== undefined) h += `<b class="mun${mun ? '' : ' zero'}">${mun}</b>`;
  if (s.d !== undefined && T?.dur) h += `<s><i style="transform:scaleX(${clamp(s.d / T.dur).toFixed(3)});background:${s.d / T.dur < 0.25 ? 'var(--coral)' : s.d / T.dur < 0.55 ? 'var(--colete)' : 'var(--folha)'}"></i></s>`;
  if (T?.cap) h += `<s class="agua"><i style="transform:scaleX(${((s.w || 0) / T.cap).toFixed(3)})${s.q === 'sal' ? ';background:#9fb4b8' : ''}"></i></s>`;
  if (i !== undefined) h += `<u>${i}</u>`;
  return h;
}

export class Hud {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    const r = (this.root = $('#hud'));
    r.innerHTML = `
      <div class="vital">
        <div class="barra" style="--c:var(--coral)" id="hvida">${glyph('saude')}<div class="trilho"><i class="eco"></i><i></i></div><b></b></div>
        <div class="barra fina" style="--c:var(--folha)" id="hener">${glyph('energia')}<div class="trilho"><i></i><i class="teto"></i></div><b></b></div>
        <div class="medidores">${MED.map((m) => `<div class="med" data-m="${m[0]}" style="--c:var(${m[2]})"><svg class="anel" viewBox="0 0 26 26"><circle cx="13" cy="13" r="11.2"/><circle cx="13" cy="13" r="11.2" pathLength="100" stroke-dasharray="100 100"/></svg><span>${glyph(m[3])}</span></div>`).join('')}</div>
        <div class="agora"><span id="hceu">${glyph('limpo')}</span><span id="hhora"></span><span id="hgrau"></span></div>
      </div>
      <div class="bussola"><div class="fita"></div></div>
      <div class="meta"><span>${glyph('alfinete')}</span><span id="hmeta"></span></div>
      <div class="mira"></div><div class="tensao"></div><div class="ponto"></div><div class="golpeDir"></div><div class="perigoDir"></div>
      <div class="alvoB"><span></span><div class="trilho"><i></i></div></div>
      <div class="pescaria" hidden><div><span id="pnome"></span><span id="pdist"></span></div><div class="tensao"><i></i></div><div><span>Resistência da linha</span><span id="plinha"></span></div></div>
      <div class="faixa"><h2></h2><p></p></div>
      <div class="legenda" role="status"></div>
      <div class="fps" hidden></div>
      <div class="atalhos"><div class="nomeH"></div></div>`;
    const q = (s) => $(s, r);
    this.e = {
      vida: q('#hvida'), vI: q('#hvida i:last-child'), vE: q('#hvida .eco'), vN: q('#hvida b'), ener: q('#hener'), eI: q('#hener i'), eT: q('#hener .teto'), eN: q('#hener b'),
      ceu: q('#hceu'), hora: q('#hhora'), grau: q('#hgrau'), fita: q('.fita'), bus: q('.bussola'), meta: q('.meta'), metaT: q('#hmeta'), av: $('#notas .avisos'), gan: $('#notas .ganhos'), mira: q('.mira'), tensao: q('.tensao'), ponto: q('.ponto'), dir: q('.golpeDir'), per: q('.perigoDir'),
      alvo: q('.alvoB'), alvoT: q('.alvoB span'), alvoI: q('.alvoB i'), pesca: q('.pescaria'), pN: q('#pnome'), pD: q('#pdist'), pT: q('.tensao i'), pL: q('#plinha'), faixa: q('.faixa'), leg: q('.legenda'), fps: q('.fps'), at: q('.atalhos'), nome: q('.nomeH'),
    };
    this.med = MED.map((m) => ({ k: m[1], id: m[0], el: q(`[data-m=${m[0]}]`), ring: q(`[data-m=${m[0]}] circle + circle`), g: q(`[data-m=${m[0]}] span`) }));
    // Fita da bússola: três voltas para nunca acabar
    let h = '';
    for (let t = -360; t < 720; t += 360) for (const [n, a] of CARD) {
      h += `<span class="${n.length > 1 ? 'm' : ''}" style="left:calc(var(--u)*${(a + t) * DEG})">${n}</span>`;
      for (const d of [15, 30]) h += `<span class="t" style="left:calc(var(--u)*${(a + t + d) * DEG})"></span>`;
    }
    this.e.fita.innerHTML = h;
    this.rumos = new Map();
    this.arco = 56; // graus que cabem de cada lado da bússola
    this.hot = [];
    for (let i = 0; i < HOT; i++) {
      const b = el('button', 'casa', '', this.e.at);
      b.setAttribute('aria-label', `Atalho ${i + 1}`);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        g.input.lastTouch = e.pointerType !== 'mouse';
        ui.sfx('toque');
        g.input.tap('slot' + i);
      });
      this.hot.push(b);
    }
    this.gains = new Map();
    this.eco = 1;
    this.tick = 0;
    this.metaUntil = 0;
    this.dirT = 0;
    this.wire();
    this.slots();
  }
  wire() {
    const on = (e, f) => bus.on(e, f);
    on('inv', (v) => v === this.g.inv && this.slots());
    on('wear', () => this.slots());
    on('select', () => {
      this.slots();
      const s = this.g.inv.held;
      this.e.nome.textContent = s ? ITEMS[s.id].name : 'Mãos livres';
      sty(this.e.nome, 'opacity', '1');
      this.nomeT = 1.5;
    });
    on('toast', (e) => this.toast(e.t, e.k));
    on('gain', (e) => this.gain(e));
    on('progress', (e) => {
      txt(this.e.alvoT, e.name || '');
      sty(this.e.alvoI, 'transform', `scaleX(${clamp(e.left).toFixed(3)})`);
      sty(this.e.alvo, 'opacity', '1');
      this.alvoT = 2.2;
    });
    on('hurt', (e) => {
      if (e.ang === undefined || e.ang === null) return;
      this.dirA = e.ang;
      this.dirT = 1;
    });
    on('danger', (e) => {
      this.perA = [e.x, e.z];
      this.perT = 2.4;
      if ((this.seenDanger ??= {})[e.sp] >= 2) return;
      this.seenDanger[e.sp] = (this.seenDanger[e.sp] || 0) + 1;
      this.toast({ javali: 'Um javali vai investir. Saia da linha dele, bloqueie ou ponha um tronco no meio.', onca: 'Uma onça está à espreita. Fogo aceso a mantém longe; não dê as costas.', cabra: 'A cabra está protegendo o território. Afaste-se.' }[e.sp], 'warn');
    });
    on('species', (e) => this.toast(`Nova espécie no diário: ${e.name}`, 'good'));
    on('stealth', () => this.toast('Golpe furtivo: o animal não percebeu você.', 'good'));
    on('noStamina', () => (this.semT = 0.6));
    on('broke', (e) => this.toast(`${ITEMS[e.id].name} quebrou.`, 'bad'));
    on('buildDeny', (e) => this.toast(e.why, 'warn'));
    on('craftFail', () => this.toast('Os ingredientes sumiram antes de terminar.', 'warn'));
    on('day', (e) => this.banner(`Dia ${e.day}`, 'Você passou mais uma noite na ilha.'));
    on('weather', (e) => this.ui.state === 'jogo' && ['tempestade', 'chuva', 'nevoa', 'vento'].includes(e.kind) && this.toast({ tempestade: 'Uma tempestade se aproxima.', chuva: 'Vem chuva forte.', nevoa: 'A névoa está subindo.', vento: 'O vento ficou mais forte.' }[e.kind], 'info'));
  }
  slots() {
    const v = this.g.inv;
    this.hot.forEach((b, i) => {
      const s = v.s[i], T = s && ITEMS[s.id].tool, mun = T?.kind === 'bow' ? this.g.bow.n : undefined, k = s ? `${s.id}|${s.n}|${s.d === undefined ? '' : Math.round((s.d / (T?.dur || 1)) * 40)}|${s.w ?? ''}|${s.q ?? ''}|${mun ?? ''}` : '';
      if (b.k !== k) {
        b.k = k;
        b.innerHTML = slotHTML(s, i + 1, mun);
      }
      cls(b, 'sel', v.sel === i);
    });
  }
  // Avisos vivem numa camada própria: valem no jogo, com painel aberto, na pausa e na capa
  notes() {
    const now = performance.now();
    for (const e of [...this.e.av.children]) if (e.until < now) {
      if (!e.dataset.fim) {
        e.dataset.fim = 1;
        e.style.opacity = 0;
        e.until = now + 420;
      } else e.remove();
    }
    for (const [k, o] of this.gains) if (o.until < now) this.drop(k);
    // A placa do lugar desce para não ficar atrás dos avisos
    const n = this.e.av.children.length;
    if (n !== this.avN) this.root.style.setProperty('--avisos', (this.avN = n));
  }
  hush() {
    this.e.av.innerHTML = this.e.gan.innerHTML = '';
    this.gains.clear();
  }
  toast(t, k = 'info') {
    if (!t) return;
    const a = this.e.av, old = [...a.children].find((c) => c.dataset.t === t && !c.dataset.fim);
    if (old) {
      old.until = performance.now() + 2600;
      return;
    }
    const e = el('div', 'aviso ' + k, `${glyph({ warn: 'alerta', bad: 'alerta', good: 'sim' }[k] || 'info')}<span>${esc(t)}</span>`);
    e.dataset.t = t;
    e.until = performance.now() + 2200 + t.length * 38;
    a.prepend(e);
    while (a.children.length > 3) a.lastChild.remove();
    this.ui.sfx(k === 'warn' || k === 'bad' ? 'nao' : 'aviso');
  }
  gain({ id, n, first }) {
    const o = this.gains.get(id);
    if (o) {
      o.n += n;
      o.b.textContent = '+' + o.n;
      o.until = performance.now() + 2400;
      return;
    }
    const e = el('div', 'ganho', `${ico(id)}<b>+${n}</b><span>${esc(ITEMS[id].name)}</span>${first ? '<em>novo</em>' : ''}`, this.e.gan);
    this.gains.set(id, { e, n, b: $('b', e), until: performance.now() + (first ? 3600 : 2400) });
    // Pegou muita coisa de uma vez: a linha mais velha sai na hora, sem empilhar para fora da tela
    if (this.gains.size > 5) {
      const [k, q] = this.gains.entries().next().value;
      q.e.remove();
      this.gains.delete(k);
    }
  }
  drop(id) {
    const o = this.gains.get(id);
    this.gains.delete(id);
    if (!o) return;
    o.e.style.opacity = 0;
    setTimeout(() => o.e.remove(), 420);
  }
  banner(t, sub = '', T = 3.6) {
    const f = this.e.faixa;
    f.children[0].textContent = t;
    f.children[1].textContent = sub;
    f.style.opacity = 1;
    this.faixaT = T;
  }
  legend(t, T = 4) {
    this.e.leg.textContent = t || '';
    sty(this.e.leg, 'opacity', t ? '1' : '0');
    this.legT = T;
  }
  goal(t) {
    if (this.metaNow === t) return;
    this.metaNow = t;
    txt(this.e.metaT, t || '');
    sty(this.e.meta, 'opacity', t ? '1' : '0');
    this.metaUntil = 9;
  }
  update(dt) {
    const g = this.g, s = g.surv, E = this.e, c = g.player.ctrl, cam = g.player.cam;
    // Barras a cada quadro só por transform
    const hp = clamp(s.hp / 100), st = clamp(s.st / 100);
    this.eco = this.eco > hp ? hp : hp;
    sty(E.vI, 'transform', `scaleX(${hp.toFixed(3)})`);
    sty(E.vE, 'transform', `scaleX(${this.eco.toFixed(3)})`);
    txt(E.vN, String(Math.ceil(Math.max(0, s.hp))));
    cls(E.vida, 'pulsa', s.hp < 25 && !g.dead);
    sty(E.eI, 'transform', `scaleX(${st.toFixed(3)})`);
    sty(E.eT, 'transform', `scaleX(${(1 - s.maxSt / 100).toFixed(3)})`);
    txt(E.eN, String(Math.round(s.st)));
    this.semT = Math.max(0, (this.semT || 0) - dt);
    cls(E.ener, 'pulsa', this.semT > 0 || s.tired);
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 0.25;
      for (const m of this.med) {
        let v = s[m.k], show = true, low = false;
        if (m.k === 'body') {
          show = Math.abs(v) > 18;
          low = Math.abs(v) > 60;
          sty(m.el, '--c', v < 0 ? 'var(--ceu)' : 'var(--coral)');
          gly(m.g, v < 0 ? 'frio' : 'calor');
          v = Math.abs(v);
        } else if (m.k === 'air') {
          show = v < 99;
          low = v < 35;
        } else if (m.k === 'sick') {
          show = v > 0;
          low = v > 0;
          v = clamp(v / 60) * 100;
        } else {
          low = v < 22;
          show = v < 50 || this.ui.cfg.v.medidores === 'sempre';
        }
        sty(m.el, 'display', show ? '' : 'none');
        cls(m.el, 'baixo', low);
        sty(m.ring, 'strokeDasharray', `${Math.round(v)} 100`);
      }
      const W = g.weather;
      gly(E.ceu, W.ash > 0.35 ? 'cinzas' : W.snow > 0.2 ? 'neve' : W.kind === 'limpo' && g.time.night ? 'lua' : W.kind);
      txt(E.hora, clock(g.time.h));
      txt(E.grau, `${Math.round(W.temp)}°C`);
    }
    // Bússola e marcadores
    const mag = g.story?.mag || 0, hd = ((((mag - cam.yaw) * 180) / Math.PI) % 360 + 360) % 360;
    sty(E.fita, 'transform', `translateX(calc(var(--u)*${(-hd * DEG).toFixed(1)}))`);
    const L = this.ui.markers(), seen = new Set();
    for (const m of L) {
      seen.add(m.id);
      let e = this.rumos.get(m.id);
      if (!e) this.rumos.set(m.id, (e = el('div', 'rumo ' + (m.c || ''), glyph(m.g || 'alfinete'), E.bus)));
      const a = Math.atan2(m.x - c.pos.x, -(m.z - c.pos.z)), d = angDiff(mag - cam.yaw, a) * (180 / Math.PI);
      sty(e, 'transform', `translateX(calc(var(--u)*${(clamp(d, -this.arco, this.arco) * DEG * 0.9).toFixed(1)}))`);
      sty(e, 'opacity', Math.abs(d) > this.arco ? '.55' : '1');
    }
    for (const [k, e] of this.rumos) if (!seen.has(k)) {
      e.remove();
      this.rumos.delete(k);
    }
    // Alvo da interação preso ao objeto
    const t = g.inter.cur, P = E.ponto;
    if (t && !g.menu && !g.build.mode) {
      _v.set(t.x, t.y, t.z).project(g.camera);
      const on = _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1;
      sty(P, 'opacity', on ? '1' : '0');
      if (on) sty(P, 'transform', `translate(${((_v.x * 0.5 + 0.5) * view.w).toFixed(1)}px,${((0.5 - _v.y * 0.5) * view.h).toFixed(1)}px)`);
    } else sty(P, 'opacity', '0');
    sty(E.mira, 'opacity', cam.k1 > 0.5 || g.combat.charging || g.bow.on || g.held?.tool?.kind === 'rod' ? '.9' : '0');
    // Corda do arco: o anel fecha e se enche conforme a puxada; cheio, o tiro sai com tudo
    const fz = g.bow.st === 'puxa' ? Math.round(g.bow.forca * 40) / 40 : g.fogo.k >= 0 ? Math.round(g.fogo.k * 40) / 40 : -1;
    if (fz !== this.fz) {
      this.fz = fz;
      sty(E.tensao, 'opacity', fz < 0 ? '0' : '1');
      if (fz >= 0) E.tensao.style.setProperty('--f', fz);
      E.tensao.classList.toggle('cheio', fz >= 1);
    }
    if (this.perT > 0) {
      this.perT -= dt;
      const c = this.g.player.ctrl.pos, a = Math.atan2(this.perA[0] - c.x, this.perA[1] - c.z);
      sty(E.per, 'opacity', clamp(this.perT * 1.4).toFixed(2));
      sty(E.per, 'transform', `rotate(${(-angDiff(cam.yaw + Math.PI, a)).toFixed(3)}rad)`);
    }
    if (this.dirT > 0) {
      this.dirT -= dt * 1.1;
      sty(E.dir, 'opacity', Math.max(0, this.dirT).toFixed(2));
      sty(E.dir, 'transform', `rotate(${(-angDiff(cam.yaw + Math.PI, this.dirA)).toFixed(3)}rad)`);
    }
    // Pescaria
    const f = g.fish, h = f.state === 'fight' ? f.hud : null;
    if (E.pesca.hidden === !!h) E.pesca.hidden = !h;
    if (h) {
      sty(E.pT, 'left', `${(clamp(h.ten) * 100).toFixed(1)}%`);
      txt(E.pN, h.run ? 'Ele está fugindo. Solte!' : h.ten < 0.3 ? 'Linha frouxa. Puxe!' : 'Puxe devagar');
      txt(E.pD, `${h.dist.toFixed(1)} m`);
      txt(E.pL, `${Math.round(clamp(h.st) * 100)}%`);
    }
    // Trabalho em andamento fora do painel: o item com um anel que enche
    const cr = g.craft.busy?.r || null;
    if (cr !== this.crR) {
      this.crR = cr;
      this.faz?.remove();
      this.faz = cr && el('div', 'fazendo', `<div><svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="11.5"/><circle cx="13" cy="13" r="11.5" pathLength="100" stroke-dasharray="0 100"/></svg>${ico(cr.out)}</div><span>${esc(cr.name || ITEMS[cr.out].name)}</span>`, this.root);
    }
    if (cr) sty(this.faz.querySelector('circle + circle'), 'strokeDasharray', `${Math.round(g.craft.progress * 100)} 100`);
    // Prazos
    const end = (k, e) => {
      if (this[k] > 0 && (this[k] -= dt) <= 0) sty(e, 'opacity', '0');
    };
    end('nomeT', E.nome);
    end('alvoT', E.alvo);
    end('faixaT', E.faixa);
    end('legT', E.leg);
    if (this.metaUntil > 0 && (this.metaUntil -= dt) <= 0) sty(E.meta, 'opacity', '.0');
    if (this.ui.cfg.v.mostrarFps) {
      this.fT = (this.fT || 0) - dt;
      if (this.fT <= 0) {
        this.fT = 0.5;
        const i = g.eng.renderer.info.render, mem = performance.memory?.usedJSHeapSize;
        E.fps.hidden = false;
        txt(E.fps, `${Math.round(g.eng.fpsAvg)} quadros/s  ${Math.round(g.eng.post.w)}×${Math.round(g.eng.post.h)}\n${i.calls} chamadas  ${(i.triangles / 1000) | 0} mil triângulos${mem ? `\n${Math.round(mem / 1048576)} MB de memória` : ''}`);
      }
    } else if (!E.fps.hidden) E.fps.hidden = true;
  }
}
