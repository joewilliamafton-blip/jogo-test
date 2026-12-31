// Mochila: pilhas, peso, durabilidade, atalhos e equipamentos vestidos.
import { ITEMS, FISH } from './items.js';
import { bus } from '../utils/events.js';
import { list, num, rnd } from '../utils/math.js';

export const HOT = 6, SLOTS = 30, BASE_CAP = 45;
const matches = (sp, id) => sp.split('|').some((k) => k === id || (k === '@peixe' && ITEMS[id]?.fish && !FISH[id].bad));

export class Inventory {
  constructor(n = SLOTS, main = true) {
    this.s = Array(n).fill(null);
    this.main = main;
    this.kg = 400; // quanto a caixa ou bagagem aguenta
    this.sel = 0;
    this.wear = { cabeca: null, pescoco: null, costas: null };
    this.seen = new Set();
  }
  changed() {
    bus.emit('inv', this);
  }
  get cap() {
    return this.main ? BASE_CAP + (this.wear.costas ? ITEMS[this.wear.costas].cap : 0) : this.kg;
  }
  weight() {
    let w = 0;
    for (const s of this.s) if (s) w += this.itemW(s);
    for (const k in this.wear) if (this.wear[k]) w += ITEMS[this.wear[k]].w * 0.5;
    return w;
  }
  itemW(s) {
    return (s.kg ?? ITEMS[s.id].w) * s.n + (s.w || 0) * 0.25;
  }
  // Quanto cabe por peso e por espaço; devolve o que sobrou
  add(id, n = 1, x = {}) {
    const it = ITEMS[id], unit = x.kg ?? it.w;
    let left = n, room = Math.max(0, Math.floor((this.cap - this.weight() + 1e-6) / unit));
    let fit = Math.min(left, room);
    const put = (s, k) => {
      if (x.kg) s.kg = ((s.kg ?? it.w) * (s.n - k) + x.kg * k) / s.n;
    };
    if (it.max > 1) for (const s of this.s) {
      if (!fit) break;
      if (!s || s.id !== id || s.n >= it.max || s.d !== undefined) continue;
      const k = Math.min(fit, it.max - s.n);
      s.n += k;
      put(s, k);
      fit -= k;
      left -= k;
    }
    // Ferramentas preferem os atalhos; o resto preenche a mochila primeiro
    const ord = [...this.s.keys()], hot = this.main && (it.tool || it.cat === 'arma');
    if (this.main && !hot) ord.sort((a, b) => (a < HOT) - (b < HOT));
    for (const i of ord) {
      if (!fit) break;
      if (this.s[i]) continue;
      const k = Math.min(fit, it.max), s = (this.s[i] = { id, n: k });
      if (it.tool?.dur) s.d = x.d ?? it.tool.dur;
      if (it.tool?.cap) s.w = x.w ?? 0;
      if (it.tool?.cap && x.q) s.q = x.q;
      put(s, k);
      fit -= k;
      left -= k;
    }
    if (left < n) {
      if (this.main) {
        const first = !this.seen.has(id);
        this.seen.add(id);
        bus.emit('gain', { id, n: n - left, first });
      }
      this.changed();
    }
    return left;
  }
  count(sp) {
    // Água para cozinhar: qualquer uma, menos a do mar. '@crua' é a que ainda pede fervura
    if (sp === '@agua') return this.s.reduce((a, s) => a + (s ? (s.q === 'sal' ? 0 : s.w || 0) + (s.id === 'agua' ? s.n * 3 : 0) : 0), 0);
    if (sp === '@crua') return this.s.reduce((a, s) => a + (s?.q === 'crua' ? s.w || 0 : 0), 0);
    let n = 0;
    for (const s of this.s) if (s && matches(sp, s.id)) n += s.n;
    return n;
  }
  take(sp, n = 1) {
    if (this.count(sp) < n) return false;
    if (sp === '@agua') {
      for (const raw of [true, false]) for (const s of this.s) if (n > 0 && s?.w > 0 && s.q !== 'sal' && (s.q === 'crua') === raw) {
        const k = Math.min(n, s.w);
        s.w -= k;
        n -= k;
      }
      if (n > 0) this.take('agua', 1);
      this.changed();
      return true;
    }
    for (let i = this.s.length - 1; i >= 0 && n > 0; i--) {
      const s = this.s[i];
      if (!s || !matches(sp, s.id)) continue;
      const k = Math.min(n, s.n);
      s.n -= k;
      n -= k;
      if (!s.n) this.s[i] = null;
    }
    this.changed();
    return true;
  }
  // Ferve um recipiente inteiro: o da mão ou, sem ele, o primeiro com água sem tratar
  boil() {
    const raw = (s) => s?.w > 0 && s.q === 'crua', s = raw(this.held) ? this.held : this.s.find(raw);
    if (!s) return false;
    s.q = undefined;
    this.changed();
    return true;
  }
  has(need) {
    return need.every(([id, n]) => this.count(id) >= n);
  }
  removeAt(i, n = 1) {
    const s = this.s[i];
    if (!s) return null;
    const k = Math.min(n, s.n), o = { ...s, n: k };
    s.n -= k;
    if (!s.n) this.s[i] = null;
    this.changed();
    return o;
  }
  // Mover, juntar ou trocar pilhas (também entre recipientes)
  move(a, b, to = this) {
    const x = this.s[a], y = to.s[b];
    if (!x || (to === this && a === b)) return false;
    const it = ITEMS[x.id];
    if (to !== this && to.weight() - (y && y.id !== x.id ? to.itemW(y) : 0) + this.itemW(x) > to.cap + 1e-6) return false;
    if (y && y.id === x.id && it.max > 1 && x.d === undefined) {
      const k = Math.min(x.n, it.max - y.n);
      if (k > 0) {
        if (x.kg || y.kg) y.kg = ((y.kg ?? it.w) * y.n + (x.kg ?? it.w) * k) / (y.n + k);
        y.n += k;
        x.n -= k;
        if (!x.n) this.s[a] = null;
      }
    } else {
      if (to !== this && y && this.weight() - this.itemW(x) + to.itemW(y) > this.cap + 1e-6) return false;
      this.s[a] = y;
      to.s[b] = x;
    }
    this.changed();
    if (to !== this) to.changed();
    return true;
  }
  split(i) {
    const s = this.s[i];
    if (!s || s.n < 2) return -1;
    const j = this.s.findIndex((q, k) => !q && k >= (this.main ? HOT : 0)), f = j < 0 ? this.s.indexOf(null) : j;
    if (f < 0) return -1;
    const k = s.n >> 1;
    s.n -= k;
    this.s[f] = { ...s, n: k };
    this.changed();
    return f;
  }
  sort() {
    const o = ['ferramenta', 'arma', 'comida', 'consumivel', 'semente', 'recurso', 'material', 'equipamento', 'diverso'], r = this.s.slice(this.main ? HOT : 0).filter(Boolean);
    r.sort((a, b) => o.indexOf(ITEMS[a.id].cat) - o.indexOf(ITEMS[b.id].cat) || (a.id < b.id ? -1 : a.id > b.id ? 1 : b.n - a.n));
    const m = [];
    for (const s of r) {
      const l = m[m.length - 1], it = ITEMS[s.id];
      if (l && l.id === s.id && it.max > 1 && l.d === undefined && l.n < it.max) {
        const k = Math.min(s.n, it.max - l.n);
        l.n += k;
        s.n -= k;
      }
      if (s.n) m.push(s);
    }
    const b = this.main ? HOT : 0;
    for (let i = b; i < this.s.length; i++) this.s[i] = m[i - b] || null;
    this.changed();
  }
  get held() {
    return this.s[this.sel];
  }
  // Desgaste da ferramenta na mão. Devolve true se quebrou.
  use(i, k = 1) {
    const s = this.s[i];
    if (!s || s.d === undefined) return false;
    s.d -= k;
    if (s.d > 0) {
      bus.emit('wear', { i, s });
      return false;
    }
    const it = ITEMS[s.id];
    s.n--;
    if (s.n > 0) s.d = it.tool.dur;
    else this.s[i] = null;
    bus.emit('broke', { id: s.id });
    this.changed();
    return true;
  }
  // Conserto custa parte da receita
  repairCost(s) {
    const it = ITEMS[s.id];
    if (s.d === undefined || !it.tool || it.max > 1 || s.d >= it.tool.dur * 0.98 || ['flare', 'spark', 'veic'].includes(it.tool.kind)) return null;
    const f = 1 - s.d / it.tool.dur, metal = /F$/.test(s.id) && s.id !== 'lancaF' && s.id !== 'varaF';
    if (metal) return [['lingote', 1]];
    if (s.id === 'lancaF') return [['obsidiana', 1], ['fibra', 2]];
    if (s.id === 'varaF' || s.id === 'vara') return [['fibra', 3]];
    if (s.id === 'clava') return [['galho', 1], ['fibra', 1]];
    return f > 0.5 ? [['pedra', 1], ['fibra', 2]] : [['pedra', 1], ['fibra', 1]];
  }
  repair(i) {
    const s = this.s[i], c = s && this.repairCost(s);
    if (!c || !this.has(c)) return false;
    for (const [id, n] of c) this.take(id, n);
    s.d = ITEMS[s.id].tool.dur;
    this.changed();
    return true;
  }
  putOn(i) {
    const s = this.s[i], w = s && ITEMS[s.id].wear;
    if (!w) return false;
    const old = this.wear[w];
    this.wear[w] = s.id;
    this.s[i] = old ? { id: old, n: 1 } : null;
    this.changed();
    return true;
  }
  takeOff(slot) {
    const id = this.wear[slot];
    if (!id) return false;
    const f = this.s.indexOf(null);
    if (f < 0) return false;
    this.wear[slot] = null;
    if (this.weight() + ITEMS[id].w > this.cap) {
      this.wear[slot] = id;
      return false;
    }
    this.s[f] = { id, n: 1 };
    this.changed();
    return true;
  }
  save() {
    return { s: this.s.map((q) => q && { ...q, ...(q.kg ? { kg: +q.kg.toFixed(2) } : {}) }), sel: this.sel, wear: { ...this.wear }, seen: [...this.seen] };
  }
  clear() {
    this.s.fill(null);
    this.sel = 0;
    for (const k in this.wear) this.wear[k] = null;
    this.seen = new Set();
    this.changed();
  }
  load(d) {
    if (!Array.isArray(d?.s)) return;
    this.s = Array.from({ length: this.s.length }, (_, i) => {
      const q = d.s[i];
      if (!q || !ITEMS[q.id] || !(q.n > 0)) return null;
      const s = { ...q, n: Math.min(Math.ceil(q.n), ITEMS[q.id].max) };
      for (const k in s) if (typeof s[k] === 'number' && !Number.isFinite(s[k])) delete s[k];
      const D = ITEMS[q.id].tool?.dur;
      if (D) s.d = num(q.d, D, 0, D);
      return s;
    });
    this.sel = num(d.sel, 0, -1, HOT - 1);
    for (const k in this.wear) this.wear[k] = d.wear?.[k] && ITEMS[d.wear[k]]?.wear === k ? d.wear[k] : null;
    this.seen = new Set(list(d.seen, (k) => ITEMS[k]));
    this.changed();
  }
}
// Sorteio de quantidade entre mínimo e máximo
export const roll = (a, b) => a + Math.floor(rnd(b - a + 1));
