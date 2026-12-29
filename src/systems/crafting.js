// Criação de itens: valida ingredientes e estação, toca a animação e só então entrega o resultado.
import { RECIPES, ITEMS, STATION } from './items.js';
import { bus } from '../utils/events.js';

export class Crafting {
  constructor(g) {
    this.g = g;
    this.busy = null;
  }
  // Estações ativas ao redor do jogador
  stations() {
    return this.g.build.stationsNear(this.g.player.ctrl.pos, 4.2);
  }
  status(r) {
    const inv = this.g.inv, st = !r.st || this.stations().has(r.st);
    return { ok: st && inv.has(r.need), station: st, have: r.need.map(([id, n]) => ({ id, n, have: inv.count(id) })) };
  }
  list() {
    return RECIPES;
  }
  craft(r) {
    const g = this.g, s = this.status(r);
    if (this.busy) return 'Já estou fazendo outra coisa.';
    if (!s.station) return `Precisa de ${STATION[r.st]} por perto.`;
    if (!s.ok) return 'Faltam ingredientes.';
    const it = ITEMS[r.out];
    if (!r.boil && g.inv.s.every(Boolean) && !g.inv.s.some((q) => q.id === r.out && it.max > q.n)) {
      // Verifica se algum ingrediente libera espaço
      if (!r.need.some(([id, n]) => g.inv.s.some((q) => q.id === id && q.n <= n))) return 'Mochila cheia.';
    }
    this.busy = { r, t: 0 };
    const clip = r.st === 'fogo' || r.st === 'forno' ? 'warm' : 'craft';
    // Vira para a bancada ou para o fogo em que vai trabalhar
    const at = r.st && g.build.station(r.st, g.player.ctrl.pos, 4.2);
    g.act(clip, { loop: true, force: true, face: at ? { x: at.x, z: at.z } : undefined });
    bus.emit('craftStart', { r });
    return null;
  }
  cancel() {
    if (!this.busy) return;
    this.busy = null;
    this.g.stopAct();
  }
  update(dt) {
    const b = this.busy;
    if (!b) return;
    b.t += dt;
    if (b.t < b.r.t) return;
    this.busy = null;
    const g = this.g, r = b.r;
    g.stopAct();
    if (!this.status(r).ok) return bus.emit('craftFail', { r });
    if (r.boil) {
      g.inv.boil();
      bus.emit('toast', { t: 'Água fervida. Agora é segura para beber.', k: 'good' });
      return bus.emit('craft', { r });
    }
    for (const [id, n] of r.need) g.inv.take(id, n);
    const left = g.inv.add(r.out, r.n);
    if (left) g.drops.toss(r.out, left);
    g.stats.crafted++;
    bus.emit('craft', { r });
  }
  get progress() {
    return this.busy ? this.busy.t / this.busy.r.t : 0;
  }
}
