// Controles na tela: manche analógico, câmera por arrasto, botões multitoque e avisos de interação.
import { ITEMS, CASA } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { clamp } from '../utils/math.js';
import { $, el, cls, gly, sty, txt, glyph, own } from './dom.js';
import { view, px, py, box } from '../utils/view.js';

// x e y: centro do botão a partir do canto inferior direito; d: diâmetro
const BT = [
  ['attack', 'soco', 68, 68, 82, 'Atacar ou usar o item da mão'], ['jump', 'pular', 152, 46, 60, 'Pular'], ['block', 'bloquear', 138, 116, 54, 'Bloquear'],
  ['use', 'usar', 62, 150, 52, 'Usar item'], ['dodge', 'esquivar', 212, 40, 46, 'Esquivar'], ['crouch', 'agachar', 202, 96, 46, 'Agachar'],
  ['baixa', 'baixa', 180, 148, 44, 'Descer a peça'], ['ergue', 'ergue', 138, 186, 44, 'Subir a peça'],
];
const OBRA = { use: 'rotate', dodge: 'use', crouch: 'encaixe' };
// Quem dirige: cada botão ganha a função do veículo; os que não servem somem
const GUIA = {
  motor: { attack: ['acelerar', 'Acelerar'], block: ['re', 'Frear e dar ré'], jump: ['freio', 'Freio de mão'], use: ['farolete', 'Farol'], dodge: ['buzina', 'Buzina'] },
  pe: { attack: ['impulso', 'Dar impulso'], block: ['freio', 'Frear'], dodge: ['recuo', 'Empurrar para trás'] },
  patinete: { attack: ['impulso', 'Dar impulso com o pé'], block: ['freio', 'Frear'], jump: ['pular', 'Pular'] },
  pedal: { attack: ['pedal', 'Pedalar com força'], block: ['freio', 'Frear'], jump: ['pular', 'Pular'], dodge: ['sino', 'Tocar a campainha'] },
  vela: { attack: ['vela', 'Subir ou baixar a vela'], block: ['freio', 'Frear'] },
  remo: { attack: ['remo', 'Remar com força'], block: ['freio', 'Segurar o barco e remar de ré'] },
  jangada: { attack: ['vela', 'Subir ou baixar a vela'], block: ['vento', 'Soltar a corda da vela'], use: ['ancora', 'Jogar ou recolher a âncora'] },
  balao: { attack: ['chama', 'Soprar o fogo e subir'], block: ['baixar', 'Abrir a tampa e descer'], use: ['ancora', 'Amarrar ou soltar a corda'] },
  ultraleve: { attack: ['acelerar', 'Mais motor'], block: ['freio', 'Menos motor e, no chão, frear'] },
  planador: { attack: ['correr', 'Correr e, no ar, mergulhar'], block: ['freio', 'Segurar e, no ar, ir devagar'], jump: ['pular', 'Saltar'] },
  mao: { block: ['caixa', 'Abrir a caçamba'], use: ['despejar', 'Despejar a carga'] },
  trepa: { jump: ['pular', 'Pular para trás'], crouch: ['descer', 'Escorregar para baixo'], sprint: ['correr', 'Subir depressa'] },
};
const DEAD = 0.13;

export class Touch {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.I = g.input;
    const r = (this.root = $('#toque'));
    r.innerHTML = '<div class="stick"><i></i></div>';
    this.stick = $('.stick', r);
    this.knob = $('i', this.stick);
    this.b = {};
    for (const [a, gl, x, y, d, l] of BT) this.b[a] = this.button(r, a, gl, x, y, d, l);
    this.b.sprint = this.button(r, 'sprint', 'correr', 0, 0, 48, 'Correr');
    // Aviso de interação: toque ou tecla
    const h = $('#hud');
    this.pil = el('div', 'pil', '', h);
    this.p1 = this.pill('interact', '', 'E');
    this.p2 = this.pill('use', 'alt', 'F');
    this.top = el('div', 'cima', '', h);
    this.nav = {};
    for (const [a, gl, l] of [['watch', 'relogio', 'Olhar o relógio'], ['view', 'olho', 'Trocar câmera'], ['journal', 'diario', 'Diário'], ['map', 'mapa', 'Mapa'], ['pause', 'pausa', 'Pausar']]) this.nav[a] = this.simple(this.top, a, gl, l);
    // Com o braço levantado: troca a página do relógio
    this.modo = this.simple(h, 'watchPage', 'relogio', 'Trocar a página do relógio');
    this.modo.className = 'modoR';
    this.modo.innerHTML = 'MODO<kbd>clique</kbd>';
    this.modo.hidden = true;
    const at = $('.atalhos');
    this.nav.inventory = this.hold(at, 'inventory', 'mochila', 'Mochila');
    this.nav.craft = this.hold(at, 'craft', 'criar', 'Criar');
    // Dirigindo, os atalhos dão lugar ao painel, e a mochila passa para o alto
    this.nav.mala = this.simple(this.top, 'inventory', 'mochila', 'Mochila');
    this.nav.mala.classList.add('mala');
    this.ptr = new Map();
    this.sid = null;
    this.lid = null;
    for (const e of [this.I.el, r, h]) own(e);
    this.look();
    this.vib();
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.cancelable && !e.target.closest?.('.rola') && e.preventDefault(), { passive: false });
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }
  button(at, a, gl, x, y, d, label) {
    const b = el('button', 'bt', glyph(gl), at);
    b.setAttribute('aria-label', label);
    if (a === 'sprint') {
      b.classList.add('corre');
      b.style.cssText = `--d:${d}`;
    } else b.style.cssText = `--x:${x};--y:${y};--d:${d}`;
    // No modo de construção os botões mudam de função
    const act = () => {
      const m = this.g.build.mode;
      return (m && (m.casa ? OBRA[a] : a === 'use' && 'rotate')) || a;
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.touched(e);
      const k = act();
      this.ptr.set(e.pointerId, { k, b, x: px(e), y: py(e) });
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      b.classList.add('ap');
      this.I.down(k);
      this.buzz(7);
    });
    // Arrastar a partir do botão também gira a câmera
    b.addEventListener('pointermove', (e) => {
      const p = this.ptr.get(e.pointerId);
      if (p && a !== 'sprint') this.turn(e, p);
    });
    const end = (e) => {
      const p = this.ptr.get(e.pointerId);
      if (!p) return;
      this.ptr.delete(e.pointerId);
      b.classList.remove('ap');
      this.I.up(p.k);
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end);
    return b;
  }
  pill(a, c, key) {
    const b = el('button', c, `<span></span><span></span><kbd>${key}</kbd>`, this.pil);
    b.hidden = true;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType !== 'mouse') this.touched(e);
      b.classList.add('ap');
      this.I.tap(a);
      this.buzz(9);
    });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('ap'));
    return { b, g: b.children[0], t: b.children[1], k: b.children[2] };
  }
  simple(at, a, gl, label) {
    const b = el('button', 'bt', glyph(gl), at);
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType !== 'mouse') this.touched(e);
      this.I.tap(a);
      this.buzz(7);
    });
    return b;
  }
  // Toque curto abre a tela inteira; segurar abre a roda rápida, e o mesmo dedo escolhe
  hold(at, a, gl, label) {
    const b = el('button', 'bt', glyph(gl), at);
    let id = null;
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType !== 'mouse') this.touched(e);
      id = e.pointerId;
      try {
        b.setPointerCapture(id);
      } catch {}
      b.classList.add('segura');
      this.I.down(a);
      this.ui.wheel.from = null;
      this.ui.wheel.point(px(e), py(e));
      this.buzz(7);
    });
    b.addEventListener('pointermove', (e) => e.pointerId === id && this.ui.wheel.point(px(e), py(e)));
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      b.classList.remove('segura');
      if (e.type === 'pointercancel') this.ui.wheel.close();
      this.I.up(a);
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end);
    return b;
  }
  touched(e) {
    if (e.pointerType === 'mouse') return;
    this.I.lastTouch = true;
  }
  turn(e, p) {
    const k = 2.15 / Math.max(300, view.h), dx = px(e) - p.x, dy = py(e) - p.y;
    p.x = px(e);
    p.y = py(e);
    this.I.look.x += dx * k;
    this.I.look.y += dy * k * 0.82;
  }
  // Toques livres: lado do manche move, o resto da tela gira a câmera
  // A barra de atalhos ocupa o vão entre o manche e os botões, do tamanho que couber. Se nem assim couber, os botões encolhem
  fit() {
    const at = this.nav.inventory.parentElement, D = this.b.dodge.style, hid = D.display, page = document.documentElement.style;
    let kb = this.ui.cfg.v.tamanho / 100;
    const bar = this.ui.bar?.root.style, same = () => {
      // A barra da obra fica no mesmo vão, com casas do mesmo tamanho
      if (!bar) return;
      bar.left = at.style.left;
      bar.setProperty('--q', at.style.getPropertyValue('--q'));
    };
    at.style.cssText = '';
    page.setProperty('--kb', kb);
    same();
    this.alto(page);
    if (this.root.hidden) return;
    D.display = '';
    const n = at.querySelectorAll('.casa, .bt').length, w = at.offsetWidth, g = parseFloat(getComputedStyle(at).columnGap) || 0, m = g * 1.6;
    for (;;) {
      const a = box(this.stick), b = box(this.b.dodge), [x0, x1] = a.left < b.left ? [a.right + m, b.left - m] : [b.right + m, a.left - m], q = Math.min(w, x1 - x0);
      if (q >= n * 31 + (n - 1) * g || kb <= 0.66) {
        if (q < w) at.style.setProperty('--q', `${((q - (n - 1) * g) / n).toFixed(2)}px`);
        at.style.left = `${clamp(view.w / 2, x0 + q / 2, x1 - q / 2).toFixed(1)}px`;
        break;
      }
      page.setProperty('--kb', (kb -= 0.04).toFixed(2));
    }
    same();
    D.display = hid;
  }
  // Bússola e objetivo cabem no vão entre as barras de vida e os botões do alto, sem encostar em nenhum dos dois
  alto(page) {
    const v = $('#hud .vital'), u = $('#hud .trilho').offsetWidth / 142, a = box(v), b = this.root.hidden ? null : box(this.top);
    if (!u) return;
    const x0 = a.right + u * 5, x1 = (b && b.left > a.right ? b.left : view.w) - u * 5, w = Math.min(u * 250, Math.max(u * 90, x1 - x0));
    page.setProperty('--bx', `${clamp(view.w / 2, x0 + w / 2, Math.max(x0 + w / 2, x1 - w / 2)).toFixed(1)}px`);
    page.setProperty('--bw', `${w.toFixed(1)}px`);
    page.setProperty('--bl', w < u * 180 ? 15 : 0);
    if (this.ui.hud) this.ui.hud.arco = clamp((w / u / 2 - 9) / 2.12, 20, 56);
  }
  look() {
    const cv = this.I.el;
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      this.touched(e);
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
      const left = this.ui.cfg.v.canhoto ? px(e) > view.w * 0.6 : px(e) < view.w * 0.4;
      if (left && this.sid === null && py(e) > view.h * 0.28) return this.grab(e);
      if (this.lid === null) {
        this.lid = e.pointerId;
        this.lp = { x: px(e), y: py(e) };
      } else if (this.pid === undefined || this.pid === null) {
        // Segundo dedo do lado da câmera: pinça aproxima e afasta
        this.pid = e.pointerId;
        this.pp = { x: px(e), y: py(e) };
        this.pd = Math.hypot(this.pp.x - this.lp.x, this.pp.y - this.lp.y);
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.sid) return this.drag(e);
      if (e.pointerId === this.pid) {
        this.pp = { x: px(e), y: py(e) };
        return this.pinch();
      }
      if (e.pointerId !== this.lid) return;
      if (this.pid !== null && this.pid !== undefined) {
        this.lp = { x: px(e), y: py(e) };
        return this.pinch();
      }
      this.turn(e, this.lp);
    });
    const end = (e) => {
      if (e.pointerId === this.sid) this.drop();
      if (e.pointerId === this.pid) this.pid = null;
      if (e.pointerId !== this.lid) return;
      // Da pinça sobrou um dedo: ele assume a câmera, sem salto
      this.lid = this.pid ?? null;
      if (this.pid != null) this.lp = this.pp;
      this.pid = null;
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, end);
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => document.hidden && this.reset());
  }
  pinch() {
    const d = Math.hypot(this.pp.x - this.lp.x, this.pp.y - this.lp.y);
    this.I.zoomD += ((this.pd - d) / view.h) * 9;
    this.pd = d;
  }
  grab(e) {
    this.sid = e.pointerId;
    const s = this.stick;
    s.style.transform = '';
    const r = box(s), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = (this.R = r.width / 2);
    this.c = { x: cx, y: cy };
    if (this.ui.cfg.v.manche === 'livre' || Math.hypot(px(e) - cx, py(e) - cy) > R * 1.2) {
      this.c = { x: clamp(px(e), R + 4, view.w - R - 4), y: clamp(py(e), R, view.h - R - 4) };
      s.style.transform = `translate(${this.c.x - cx}px,${this.c.y - cy}px)`;
    }
    this.drag(e);
  }
  drag(e) {
    const I = this.I, R = this.R * 0.8;
    let x = (px(e) - this.c.x) / R, y = (py(e) - this.c.y) / R;
    const l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1;
    // Puxar bem além do anel para a frente trava a corrida, qualquer que seja a sensibilidade
    if (l > 1.75 && -y / l > 0.72 && !this.g.run && !this.lockT) {
      this.lockT = true;
      I.tap('sprint');
      this.buzz(14);
    }
    if (l < 1.3) this.lockT = false;
    x *= k;
    y *= k;
    this.knob.style.transform = `translate(${x * R}px,${y * R}px)`;
    // Sensibilidade: acima de 100% chega ao máximo antes da borda; abaixo dá mais curso para andar devagar
    const m = Math.min(1, l), u = Math.max(0, m - DEAD) / (1 - DEAD), q = this.ui.cfg.v.mancheSens / 100, v = q >= 1 ? Math.min(1, u * q) : u ** (1 / q), f = m > 0 ? v / m : 0;
    I.stick.x = x * f;
    I.stick.y = -y * f;
  }
  drop() {
    this.sid = null;
    this.lockT = false;
    this.I.stick.x = this.I.stick.y = 0;
    this.knob.style.transform = '';
    this.stick.style.transform = '';
  }
  reset() {
    this.drop();
    this.lid = this.pid = null;
    for (const p of this.ptr.values()) {
      p.b.classList.remove('ap');
      this.I.up(p.k);
    }
    this.ptr.clear();
  }
  buzz(ms) {
    if (!this.ui.cfg.v.vibrar || !this.I.lastTouch) return;
    try {
      navigator.vibrate?.(ms);
    } catch {}
  }
  vib() {
    const on = (e, f) => bus.on(e, f);
    on('hurt', (e) => this.buzz(clamp(e.n * 5, 25, 140)));
    on('chop', () => this.buzz(16));
    on('encaixou', () => this.buzz(6));
    on('mine', () => this.buzz(18));
    on('bite', () => this.buzz([40, 40, 40]));
    on('treeImpact', (e) => this.buzz(clamp(e.e * 90, 20, 90)));
    on('hooked', () => this.buzz(50));
  }
  update() {
    const g = this.g, I = this.I, touch = I.lastTouch, B = g.build.mode, c = g.player.ctrl, v = this.ui.cfg.v;
    cls(document.body, 'mouse', !touch);
    cls(document.body, 'canhoto', v.canhoto);
    cls(this.root, 'canhoto', v.canhoto);
    if (this.root.hidden === touch || this.left !== v.canhoto) {
      this.root.hidden = !touch;
      this.left = v.canhoto;
      this.fit();
    }
    if (touch) {
      const D = g.veic.usa, V = D ? GUIA[D.E.comando || (D.E.motor ? 'motor' : 'pe')] : c.trepa ? GUIA.trepa : null;
      if (this.dir !== V) {
        this.dir = V;
        for (const [a, , , , , l] of BT) this.b[a].setAttribute('aria-label', V?.[a]?.[1] || l);
      }
      cls(this.b.sprint, 'nada', !!g.veic.dono);
      cls(this.b.sprint, 'on', g.run);
      if (V) {
        const S = D?.S, on = D ? { attack: D.E.vela && S.vela, use: D.E.motor ? S.farol : S.ancora, jump: D.e.mao } : { crouch: c.trepa?.larga };
        for (const [a] of BT) {
          const b = V[a];
          sty(this.b[a], 'display', b ? '' : 'none');
          if (!b) continue;
          gly(this.b[a], b[0]);
          cls(this.b[a], 'nada', false);
          cls(this.b[a], 'on', !!on[a]);
        }
      }
      const it = g.held, k = it?.tool?.kind, l = g.equip.label();
      if (!V) {
        gly(this.b.attack, B ? 'sim' : l);
        gly(this.b.block, B ? 'nao' : g.fish.state ? 'nao' : 'bloquear');
        const u = B ? 'girar' : k === 'hammer' ? 'construir' : k === 'torch' || k === 'flare' ? 'tocha' : k === 'water' ? 'beber' : it?.food || it?.use ? 'comer' : it && ITEMS[it.id].wear ? 'vestir' : k === 'veic' ? 'volante' : 'usar';
        gly(this.b.use, u);
        cls(this.b.use, 'nada', u === 'usar');
        const K = B?.casa ? g.build.casa : null, peca = K && !B.tool;
        gly(this.b.jump, c.swim ? 'subir' : 'pular');
        gly(this.b.dodge, K ? 'virar' : 'esquivar');
        gly(this.b.crouch, K ? 'encaixe' : c.swim ? 'mergulhar' : 'agachar');
        cls(this.b.crouch, 'on', K ? !K.solta : c.crouch);
        cls(this.b.sprint, 'on', g.run);
        cls(this.stick, 'corre', g.run);
        cls(this.b.block, 'on', g.combat.blocking);
        // Na casa por peças dá para pular e continuar a obra; virar, encaixe, subir e descer só aparecem quando servem
        const alt = (peca && B.livre) || B?.alto === 'planta' || B?.alto === 'degraus', h = { jump: B && !K, dodge: B && !(peca && K.pose()), crouch: B && !peca, use: K && B.tool, ergue: !alt, baixa: !alt };
        for (const a in h) sty(this.b[a], 'display', h[a] ? 'none' : '');
        for (const a of ['attack', 'block']) sty(this.b[a], 'display', '');
      }
    }
    // Avisos de interação
    const D = g.veic.usa, T = c.trepa, a = D?.noAlto ? null : T ? { text: 'Soltar' } : D ? { text: D.mao ? 'Soltar o carrinho' : D.descer || 'Descer', off: !!D.preso } : g.sitting ? { text: 'Levantar' } : g.busy || B ? null : g.inter.cur, b = T ? g.trepa.extra || (touch ? null : { text: 'W e S sobem e descem, A e D dão a volta, C escorrega', off: 1 }) : D || g.sitting || g.busy || B ? null : g.inter.alt;
    this.show(this.p1, a, D ? 'descer' : T ? 'largar' : 'mao', touch);
    this.show(this.p2, b, T && !b?.off ? 'mao' : 'usar', touch);
    if (B) {
      const K = B.casa && g.build.casa, sim = B.alto ? g.alto.frase(B) : B.planta ? `Erguer aqui: ${B.planta.name.toLowerCase()}` : B.veic ? (B.de ? `Pôr aqui: ${B.veic.curto.toLowerCase()}` : `Montar aqui: ${B.veic.curto.toLowerCase()}`) : !K ? 'Construir aqui' : B.tool === 'desmonta' ? 'Desmontar' : B.tool ? B.acao?.text : `Colocar ${CASA[K.peca].curto.toLowerCase()}`;
      this.show(this.p1, { text: B.ok ? sim : B.why || 'Olhe para onde a peça vai', off: !B.ok }, 'construir', touch);
      if (!touch) this.show(this.p2, { text: B.alto ? (B.alto === 'ponte' ? (B.a ? 'B volta ao começo' : 'Cancelar com B') : B.alto === 'planta' || B.alto === 'degraus' ? 'R gira, roda sobe e desce, B cancela' : 'Cancelar com B') : !K ? 'Girar com R, cancelar com B' : B.tool ? 'Sair com B' : `R gira${K.pose() ? ', F vira' : ''}, ${B.livre ? 'roda sobe e desce' : 'Q troca o material'}, G ${K.solta ? 'liga' : 'desliga'} o encaixe`, off: 1 }, 'girar', true);
    }
    cls(this.nav.journal, 'novo', this.ui.fresh);
    const rel = g.player.watch.on;
    cls(this.nav.watch, 'on', rel);
    if (this.modo.hidden === rel) this.modo.hidden = !rel;
  }
  show(p, o, gl, touch) {
    if (p.b.hidden === !!o) p.b.hidden = !o;
    if (!o) return;
    txt(p.t, o.text);
    gly(p.g, o.off ? (gl === 'mao' ? 'cadeado' : gl) : gl);
    cls(p.b, 'off', !!o.off);
    if (p.k.hidden !== touch) p.k.hidden = touch;
  }
}
