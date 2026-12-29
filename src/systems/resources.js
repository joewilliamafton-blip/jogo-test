// Coleta de plantas silvestres e água.
import { PLANTS } from '../world/tree-models.js';
import { PICKS, ITEMS } from './items.js';
import { roll } from './inventory.js';
import { bus } from '../utils/events.js';

const LOW = new Set(['galho', 'pedra', 'concha', 'cogumelo', 'cogumeloV', 'cenoura', 'batata']);
const COL = { fibra: [0.14, 0.3, 0.05], folhas: [0.09, 0.26, 0.04], cacto: [0.2, 0.35, 0.12], casca: [0.22, 0.15, 0.09] };
export class Resources {
  constructor(g) {
    this.g = g;
  }
  give(id, n, x, y, z) {
    if (n <= 0) return 0;
    const left = this.g.inv.add(id, n);
    if (left) {
      this.g.drops.spawn(id, left, x, y + 0.5, z, [0, 1.4, 0]);
      bus.emit('toast', { t: 'Sem espaço: ficou no chão.', k: 'warn' });
    }
    return n;
  }
  pick(p) {
    const g = this.g, t = PLANTS[p.k], k = PICKS[t.pick];
    if (p.gone || p.empty || g.veg.taken.has(p.id)) return;
    g.veg.takePlant(p);
    g.grab.add(k.items[0][0], p.x, p.y + (LOW.has(t.pick) ? 0.06 : 0.5), p.z);
    if (t.r) g.phys.unlive('P' + p.id);
    for (const [id, a, b] of k.items) this.give(id, roll(a, b), p.x, p.y, p.z);
    for (const [id, ch, a, b] of k.extra || []) if (Math.random() < ch) this.give(id, roll(a, b), p.x, p.y, p.z);
    if (k.hurt && g.held?.tool === undefined) {
      g.surv.damage(k.hurt, 'espinhos');
      bus.emit('toast', { t: 'Espinhos! Uma ferramenta na mão evita isso.', k: 'warn' });
    }
    if (COL[t.pick]) g.parts.leaves(p.x, p.y + 0.5, p.z, 0.35, COL[t.pick], 6, p.y);
    else g.parts.dust(p.x, p.y, p.z, g.soil(p.x, p.z), 0.4);
    g.stats.gathered++;
    bus.emit('harvest', { x: p.x, y: p.y, z: p.z, k: t.pick });
  }
  // Água alcançável à frente do jogador: { y, sea, x, z, pure }
  water(p, reach = 1.5) {
    const g = this.g, w = g.world, c = g.player.ctrl, y = c.yaw;
    for (const d of [0.1, 0.7, reach]) {
      const x = p.x + Math.sin(y) * d, z = p.z + Math.cos(y) * d;
      if (c.inCave) {
        const l = g.caves.waterAt(x, z, true);
        if (l > p.y - 1.1 && l < p.y + 0.75) return { x, y: l, z, sea: !!g.caves.cur.d.water.sea, pure: true };
        continue;
      }
      const q = g.pois?.poolOver(x, z);
      if (q?.drink && q.y > p.y - 1.1 && q.y < p.y + 1.25) return { x, y: q.y, z, sea: false, pure: true };
      const l = w.waterLevel(x, z), h = w.heightAt(x, z);
      if (l > h + 0.06 && l < p.y + 0.75 && l > p.y - 1.1) return { x, y: l, z, sea: w.isSea(x, z) || l < 0.35 };
    }
    return null;
  }
  provide(p, add) {
    const g = this.g;
    g.veg.plantsNear(p.x, p.z, 2.1, (q) => {
      const t = PLANTS[q.k];
      if (q.gone || q.empty || !t.pick) return;
      const k = PICKS[t.pick], low = LOW.has(t.pick);
      add({ x: q.x, y: q.y + (low ? 0.15 : 0.55), z: q.z, r: 1.95, text: k.verb, item: k.items[0][0], pr: low ? 0.12 : 0, clip: low ? 'pick' : 'forage', seq: 1, fn: () => this.pick(q) });
    });
    const w = this.water(p), s = g.inv.held, it = s && ITEMS[s.id];
    if (w && !g.player.ctrl.swim) {
      const cap = it?.tool?.cap;
      if (cap && (s.w || 0) < cap) add({ x: w.x, y: w.y + 0.1, z: w.z, r: 2.4, pr: 0.2, text: w.sea ? 'Encher (água do mar)' : `Encher ${it.name.toLowerCase()}`, item: it.id, clip: 'fill', fn: () => this.fill(s, it, w), any: true });
      else if (!w.sea) add({ x: w.x, y: w.y + 0.1, z: w.z, r: 2.4, pr: -0.35, text: 'Beber água', clip: 'drinkHands', fn: () => this.drink(w), any: true });
      else if (g.surv.water < 40) add({ x: w.x, y: w.y + 0.1, z: w.z, r: 2.4, pr: -0.7, text: 'Água salgada', off: 'Água do mar só aumenta a sede.', any: true });
    }
  }
  fill(s, it, w) {
    s.w = it.tool.cap;
    s.q = w.sea ? 'sal' : w.pure ? undefined : 'crua';
    this.g.parts.splash(w.x, w.y, w.z, 0.12);
    this.g.inv.changed();
    bus.emit('fill', { x: w.x, y: w.y, z: w.z });
  }
  drink(w) {
    const g = this.g;
    g.surv.drink(22, w.pure ? 0 : 0.1);
    g.parts.splash(w.x, w.y, w.z, 0.06);
    bus.emit('drink', {});
  }
}
