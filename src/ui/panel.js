// Painel do jogo: a cena desfocada atrás, abas à esquerda e a folha aberta à direita.
import { bus } from '../utils/events.js';
import { view } from '../utils/view.js';
import { $, $$, el, glyph } from './dom.js';
import { InventoryUI } from './inventory-ui.js';
import { CraftUI, BuildUI } from './crafting-ui.js';
import { JournalUI, StatusUI } from './journal-ui.js';
import { MapUI } from './map-ui.js';

const TABS = [['mochila', 'Mochila'], ['criar', 'Criar'], ['construir', 'Construir'], ['mapa', 'Mapa'], ['diario', 'Diário'], ['estado', 'Estado']];
// Abas de leitura pausam o mundo; mexer na mochila não
export const PAUSES = new Set(['mapa', 'diario', 'estado']);

// Uma foto pequena e borrada da cena serve de fundo: com o painel aberto o mundo não precisa ser desenhado
function photo(g) {
  const c = el('canvas', 'fundo'), s = g.eng.canvas;
  c.width = 160;
  c.height = Math.max(60, Math.round((160 * view.h) / view.w));
  if (!g.eng.lost) try {
    g.render(0);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'medium';
    x.filter = 'blur(2.5px)';
    x.drawImage(s, 0, 0, c.width, c.height);
  } catch {}
  return c;
}

export class Panel {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.root = $('#painel');
    this.pages = { mochila: new InventoryUI(g, ui), criar: new CraftUI(g, ui), construir: new BuildUI(g, ui), mapa: new MapUI(g, ui), diario: new JournalUI(g, ui), estado: new StatusUI(g, ui) };
    this.tab = null;
    for (const e of ['inv', 'wearOn', 'craft', 'craftFail']) bus.on(e, () => this.tab && !this.lock && (this.dirty = true));
  }
  // Fundo e abas ficam montados enquanto o painel estiver aberto: só a folha troca
  shell() {
    const r = this.root;
    r.innerHTML = '';
    r.append(photo(this.g));
    this.nav = el('nav', 'trilha', '<i class="marca"></i>', r);
    for (const [k, n] of TABS) {
      const b = el('button', '', `${glyph(k)}<span>${n}</span>`, this.nav);
      b.onclick = () => {
        this.ui.sfx('pagina');
        this.ui.open(k);
      };
    }
    r.classList.add('abre');
    r.hidden = false;
  }
  open(tab, arg) {
    if (this.tab) this.pages[this.tab].unmount?.();
    else this.shell();
    const n = TABS.findIndex(([k]) => k === tab);
    this.nav.style.setProperty('--n', n);
    $$('button', this.nav).forEach((b, i) => b.classList.toggle('on', i === n));
    $('.folha', this.root)?.remove();
    const f = el('section', 'folha', `<div class="topo"><h2></h2></div><button class="fecha" aria-label="Fechar">${glyph('nao')}</button>`, this.root);
    $('.fecha', f).onclick = () => this.ui.close();
    this.root.dataset.aba = this.tab = tab;
    this.dirty = false;
    this.pages[tab].mount(f, $('.topo', f), arg);
  }
  close() {
    if (!this.tab) return;
    this.pages[this.tab].unmount?.();
    this.tab = null;
    this.root.hidden = true;
    this.root.innerHTML = ''; // a folha fechada não fica ocupando memória
  }
  update(dt) {
    if (!this.tab) return;
    const p = this.pages[this.tab];
    p.tick?.(dt);
    this.t = (this.t || 0) - dt;
    if (this.dirty && !p.drag?.on) {
      this.dirty = false;
      p.draw();
    } else if (this.tab === 'estado' && this.t <= 0) {
      this.t = 0.5;
      p.draw();
    }
  }
}
