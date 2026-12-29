// Exploração: névoa do mapa, lugares e regiões descobertos, marcadores do jogador.
import { PLACES, CAVES, REGIONS } from '../world/places.js';
import { HALF, SIZE } from '../world/world-data.js';
import { bus } from '../utils/events.js';
import { clamp, list } from '../utils/math.js';

export const EN = 72, EC = SIZE / EN;

export class Explore {
  constructor(g) {
    this.g = g;
    this.mask = new Uint8Array(EN * EN);
    this.seen = new Set();
    this.regs = new Set();
    this.pins = [];
    this.coast = false; // carta de navegação encontrada
    this.t = 0;
    this.rt = 0;
    this.ver = 0;
    const S = g.world.meta.sites || {};
    this.places = Object.entries(PLACES).filter(([id]) => S[id]).map(([id, p]) => ({ id, ...p, x: S[id].x, z: S[id].z, y: S[id].y }));
  }
  // Cavernas entram na lista quando o sistema delas existe
  addCave(id, x, y, z) {
    if (CAVES[id] && !this.places.some((p) => p.id === id)) this.places.push({ id, ...CAVES[id], x, y, z });
  }
  reveal(x, z, r) {
    const a = Math.max(0, Math.floor((x - r + HALF) / EC)), b = Math.min(EN - 1, Math.floor((x + r + HALF) / EC)), c = Math.max(0, Math.floor((z - r + HALF) / EC)), d = Math.min(EN - 1, Math.floor((z + r + HALF) / EC));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const D = Math.hypot((i + 0.5) * EC - HALF - x, (j + 0.5) * EC - HALF - z), v = Math.round(255 * clamp((r - D) / (EC * 1.2) + 0.25)), k = j * EN + i;
      if (v > this.mask[k]) {
        this.mask[k] = v;
        this.ver++;
      }
    }
  }
  find(id) {
    const p = this.places.find((q) => q.id === id);
    if (!p || this.seen.has(id)) return;
    this.seen.add(id);
    this.ver++;
    bus.emit('place', { id, name: p.name, sub: p.sub });
  }
  get pct() {
    let n = 0, t = 0;
    for (let j = 0; j < EN; j++) for (let i = 0; i < EN; i++) {
      if (this.g.world.heightAt((i + 0.5) * EC - HALF, (j + 0.5) * EC - HALF) < 0.5) continue;
      t++;
      if (this.mask[j * EN + i] > 100) n++;
    }
    return t ? n / t : 0;
  }
  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    const g = this.g, c = g.player.ctrl, p = c.pos;
    if (g.cine || g.dead) return;
    if (!c.inCave) {
      const up = Math.max(0, p.y - 14), day = 1 - (g.sky.night || 0) * 0.35;
      this.reveal(p.x, p.z, (74 + Math.min(150, up * 1.7)) * day * (g.weather.s.fog > 0.5 ? 0.6 : 1));
    }
    // Quem entra por cima, caindo pela claraboia, também achou a caverna
    if (c.inCave && g.caves.cur) this.find(g.caves.cur.id);
    for (const q of this.places) if (!this.seen.has(q.id) && Math.hypot(q.x - p.x, q.z - p.z) < q.r && Math.abs((q.y ?? p.y) - p.y) < 30 && (c.inCave ? q.id.startsWith('c_') : true)) this.find(q.id);
    // Região: precisa ficar alguns segundos dentro dela
    const b = c.inCave ? null : REGIONS[g.world.biomeAt(p.x, p.z)];
    if (b && !this.regs.has(b.id) && b.id === this.cand) {
      if ((this.rt += 0.4) > 4) {
        this.regs.add(b.id);
        this.ver++;
        bus.emit('region', b);
      }
    } else {
      this.cand = b?.id;
      this.rt = 0;
    }
  }
  pin(x, z) {
    const i = this.pins.findIndex((p) => Math.hypot(p.x - x, p.z - z) < 26);
    if (i >= 0) this.pins.splice(i, 1);
    else {
      if (this.pins.length >= 8) this.pins.shift();
      this.pins.push({ x: Math.round(x), z: Math.round(z) });
    }
    return i < 0;
  }
  save() {
    let s = '';
    for (const v of this.mask) s += String.fromCharCode(v);
    return { m: btoa(s), s: [...this.seen], r: [...this.regs], p: this.pins, c: this.coast ? 1 : 0 };
  }
  load(d) {
    this.mask.fill(0);
    const txt = (k) => typeof k === 'string';
    this.seen = new Set(list(d?.s, txt));
    this.regs = new Set(list(d?.r, txt));
    this.pins = list(d?.p, (p) => Math.abs(p.x) < 3000 && Math.abs(p.z) < 3000).slice(0, 8);
    this.coast = !!d?.c;
    if (typeof d?.m === 'string') {
      try {
        const s = atob(d.m);
        if (s.length === this.mask.length) for (let i = 0; i < s.length; i++) this.mask[i] = s.charCodeAt(i);
      } catch {}
    }
    this.ver++;
  }
}
