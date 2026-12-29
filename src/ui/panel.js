// Painel do jogo: trilha de abas à esquerda e a folha aberta à direita.
import { bus } from '../utils/events.js';
import { $, el, glyph } from './dom.js';
import { InventoryUI } from './inventory-ui.js';
import { CraftUI, BuildUI } from './crafting-ui.js';
import { JournalUI, StatusUI } from './journal-ui.js';
import { MapUI } from './map-ui.js';

const TABS = [['mochila', 'mochila', 'Mochila'], ['criar', 'criar', 'Criar'], ['construir', 'construir', 'Construir'], ['mapa', 'mapa', 'Mapa'], ['diario', 'diario', 'Diário'], ['estado', 'estado', 'Estado']];
// Abas de leitura pausam o mundo; mexer na mochila não
export const PAUSES = new Set(['mapa', 'diario', 'estado']);

export class Panel {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.root = $('#painel');
    this.pages = { mochila: new InventoryUI(g, ui), criar: new CraftUI(g, ui), construir: new BuildUI(g, ui), mapa: new MapUI(g, ui), diario: new JournalUI(g, ui), estado: new StatusUI(g, ui) };
    this.tab = null;
    for (const e of ['inv', 'wearOn', 'craft', 'craftFail']) bus.on(e, () => this.tab && !this.lock && (this.dirty = true));
  }
  open(tab, arg) {
    this.close(true);
    const r = this.root;
    r.innerHTML = '<nav class="trilha"></nav><section class="folha"><div class="topo"><h2></h2></div><button class="fecha" aria-label="Fechar"></button></section>';
    const nav = $('.trilha', r);
    for (const [k, gl, n] of TABS) {
      const b = el('button', k === tab ? 'on' : '', `${glyph(gl)}<span>${n}</span>`, nav);
      b.onclick = () => {
        this.ui.sfx('pagina');
        this.ui.open(k);
      };
    }
    const x = $('.fecha', r);
    x.innerHTML = glyph('nao');
    x.onclick = () => this.ui.close();
    this.tab = tab;
    this.dirty = false;
    r.hidden = false;
    this.pages[tab].mount($('.folha', r), $('.topo', r), arg);
  }
  close(quiet) {
    if (!this.tab) return;
    this.pages[this.tab].unmount?.();
    this.tab = null;
    if (quiet) return;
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
