// Interação contextual: cada sistema oferece alvos próximos e o melhor vira o aviso na tela.
import { angDiff, clamp } from '../utils/math.js';
import { bus } from '../utils/events.js';

export class Interaction {
  constructor(g) {
    this.g = g;
    this.prov = [];
    this.cur = null;
    this.alt = null;
    this.t = 0;
    this.hold = 0;
  }
  register(...l) {
    this.prov.push(...l);
  }
  scan() {
    const g = this.g, c = g.player.ctrl, p = c.pos, cy = g.player.cam.yaw + Math.PI, first = g.player.cam.k1 > 0.5;
    let a = null, b = null, sa = 1e9, sb = 1e9;
    const add = (o) => {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), dy = o.y - p.y - 1;
      if (d > (o.r || 2) || Math.abs(dy) > 2.3) return;
      const an = Math.atan2(dx, dz), e = d < 0.45 ? 0 : Math.min(Math.abs(angDiff(cy, an)), first ? 9 : Math.abs(angDiff(c.yaw, an)) * 1.15);
      if (e > (first ? 1.05 : 1.75) && !o.any) return;
      const s = d / (o.r || 2) + e * 0.75 - (o.pr || 0);
      if (o.key === 'use') {
        if (s < sb) {
          sb = s;
          b = o;
        }
      } else if (s < sa) {
        sa = s;
        a = o;
      }
    };
    for (const s of this.prov) s.provide(p, add);
    this.cur = a;
    this.alt = b;
  }
  update(dt) {
    const g = this.g;
    if (g.busy || g.player.ctrl.climb || g.dead || g.cine) {
      this.cur = this.alt = null;
      return;
    }
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.1;
      this.scan();
    }
  }
  press(which = 'cur') {
    const o = this[which], g = this.g;
    if (!o || g.busy) return false;
    if (o.off) {
      bus.emit('toast', { t: o.off, k: 'warn' });
      return true;
    }
    this.t = 0;
    if (!o.clip) {
      o.fn();
      return true;
    }
    g.act(o.clip, { face: o, hit: () => o.fn(), speed: o.speed, end: o.end });
    return true;
  }
}
export { clamp };
