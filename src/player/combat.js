// Combate corpo a corpo: golpes leves e carregados, bloqueio, esquiva, dano recebido e reação.
import { bus } from '../utils/events.js';
import { angDiff, clamp, rnd } from '../utils/math.js';
import { COST } from './survival.js';
import { GROUP } from '../physics/physics-world.js';

const SETS = {
  axe: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 0.95 },
  pick: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 0.95 },
  hoe: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 0.95 },
  shovel: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 1.0 },
  hammer: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 0.95 },
  club: { l: ['swing1', 'swing2'], h: 'smashHold', H: 'smash', arc: 1.05 },
  torch: { l: ['swing1', 'swing2'], h: null, arc: 0.95 },
  spear: { l: ['thrust1', 'thrust2'], h: 'lungeHold', H: 'lunge', arc: 0.42 },
  knife: { l: ['swing1', 'swing2'], h: null, arc: 0.85, v: 1.5 },
  hand: { l: ['punch'], h: null, arc: 0.7 },
};
export class Combat {
  constructor(g) {
    this.g = g;
    this.combo = 0;
    this.comboT = 0;
    this.charge = 0;
    this.holding = null;
    this.blocking = false;
    this.blockT = 0;
    this.rest = 9; // tempo com a guarda baixa
    this.iframe = 0;
    this.cool = 0;
    this.queue = false;
  }
  set() {
    const k = this.g.held?.tool?.kind;
    return SETS[k] || SETS.hand;
  }
  stat() {
    const t = this.g.held?.tool;
    return t?.dmg ? t : { dmg: 6, stam: 5, reach: 1.7 };
  }
  // Direção do golpe: mira assistida no animal mais próximo do olhar
  aim() {
    const g = this.g, c = g.player.ctrl, y = g.player.cam.yaw + Math.PI, a = g.wild?.nearest(c.pos, 4.6, y, 0.75);
    return a ? Math.atan2(a.x - c.pos.x, a.z - c.pos.z) : y;
  }
  begin() {
    if (this.g.busy === 'light') this.queue = true;
    if (this.g.busy || this.cool > 0) return;
    // Sem golpe carregado (mãos, tocha) não há o que esperar: bate na hora
    if (!this.set().h) return this.light();
    this.holding = 0;
  }
  // Botão ainda pressionado: prepara golpe pesado
  update(dt, held) {
    const g = this.g, S = this.set();
    this.comboT -= dt;
    this.cool -= dt;
    this.iframe -= dt;
    this.rest += dt;
    if (this.holding !== null) {
      this.holding += dt;
      if (this.holding > 0.24 && S.h && held && !this.charging) {
        if (g.surv.st < COST.heavy) {
          this.holding = null;
          bus.emit('noStamina', {});
          return;
        }
        this.charging = true;
        this.charge = 0;
        g.act(S.h, { loop: true, force: true, tag: 'charge' });
      }
      if (this.charging) {
        this.charge = Math.min(1, this.charge + dt / 0.75);
        g.player.ctrl.face = this.aim();
      }
      if (!held) {
        const ch = this.charging ? this.charge : 0;
        this.holding = null;
        this.charging = false;
        ch > 0.25 ? this.strike(S.H, 1 + ch * 1.3, true) : this.light();
      }
    }
    if (this.blocking) {
      this.blockT += dt;
      g.player.ctrl.face = this.aim();
      if (g.surv.st <= 0) this.unblock();
    }
  }
  light() {
    const S = this.set();
    if (this.comboT <= 0) this.combo = 0;
    this.strike(S.l[this.combo % S.l.length], 1, false);
    this.combo++;
    this.comboT = 1.5;
  }
  strike(clip, k, heavy) {
    const g = this.g, w = this.stat();
    if (!g.surv.spend(heavy ? COST.heavy : w.stam, heavy ? COST.heavy * 0.6 : 3)) {
      if (heavy) g.stopAct();
      return;
    }
    const a = this.aim();
    this.queue = false;
    g.act(clip, {
      force: true, tag: heavy ? 'heavy' : 'light', faceYaw: a, speed: (g.surv.tired ? 0.8 : 1) * (this.set().v || 1),
      hit: () => this.land(w, k, heavy, a),
      end: () => {
        if (this.queue && !heavy) {
          this.queue = false;
          this.light();
        }
      },
    });
    bus.emit('swing', { heavy, kind: g.held?.tool?.kind || 'hand' });
  }
  land(w, k, heavy, a) {
    const g = this.g, c = g.player.ctrl, S = this.set(), i = g.inv.sel;
    const hit = g.wild?.strike(c.pos, a, w.reach + (heavy ? 0.35 : 0), S.arc, w.dmg * k * rnd(0.9, 1.12), { heavy, kind: g.held?.tool?.kind || 'hand' }) || 0;
    if (hit) {
      if (g.held?.tool) g.inv.use(i, heavy ? 2 : 1);
      g.player.cam.kick = heavy ? -0.03 : -0.014;
      return heavy ? 0.075 : 0.05; // pausa curta de impacto
    }
    // Golpe no vazio ainda encontra o mundo
    const dx = Math.sin(a), dz = Math.cos(a), r = g.phys.cast(c.pos.x, c.pos.y + 1.05, c.pos.z, dx, 0, dz, w.reach, GROUP.Q_ALL, c.col);
    // Peça emperrada: qualquer golpe conta, e o machado muito mais
    const Q = r?.info?.type === 'quebra' && g.pois.quebras.find((q) => q.id === r.info.i);
    if (Q) {
      const t = g.held?.tool, { left } = g.pois.hitQ(Q, (t?.kind === 'axe' ? t.pow : t?.kind === 'pick' ? 1 : t?.dmg ? 0.5 : 0.2) * (heavy ? 1.6 : 1), r, { x: dx, z: dz });
      if (t) g.inv.use(i, 1);
      bus.emit('progress', { left, name: Q.nome });
      return 0.06;
    }
    if (r && r.info?.type !== 'terrain') {
      const t = r.info?.type, m = t === 'tree' || t === 'stump' || t === 'log' || t === 'tora' ? 'madeira' : t === 'rock' ? 'pedra' : r.info?.mat || 'madeira';
      if (r.info?.body?.rb && r.info.body.rb.isDynamic()) r.info.body.rb.applyImpulseAtPoint({ x: dx * 6 * k, y: 1.5, z: dz * 6 * k }, { x: r.x, y: r.y, z: r.z }, true);
      if (m === 'pedra' || m === 'metal') g.parts.sparks(r.x, r.y, r.z, -dx, -dz, 5);
      else g.parts.chips(r.x, r.y, r.z, -dx, -dz, [0.4, 0.3, 0.2], 4, c.pos.y);
      bus.emit('clank', { x: r.x, y: r.y, z: r.z, mat: m });
      if (g.held?.tool) g.inv.use(i, 1);
      return 0.05;
    }
    return 0;
  }
  block(on) {
    const g = this.g, c = g.player.ctrl;
    if (on && !this.blocking && (!g.busy || g.busy === 'charge') && c.grounded && !(c.jumpBuf > 0) && !c.swim && !c.climb && !c.trepa) {
      this.blocking = true;
      this.holding = null;
      this.charging = false;
      // Aparar exige descanso: apertar defesa sem parar não apara tudo
      this.blockT = this.rest > 0.5 ? 0 : 1;
      const t = g.held?.tool?.kind;
      g.act(t === 'bow' ? 'blockBow' : t && t !== 'water' && t !== 'torch' && t !== 'rod' && t !== 'flare' ? 'block' : 'blockArm', { loop: true, force: true, tag: 'block' });
    } else if (!on && this.blocking) this.unblock();
  }
  lower() {
    if (this.blocking) this.rest = 0;
    this.blocking = false;
  }
  unblock() {
    this.lower();
    if (this.g.busy === 'block') this.g.stopAct();
    this.g.player.ctrl.face = null;
  }
  dodge() {
    const g = this.g, c = g.player.ctrl;
    if (!c.grounded || c.dash || c.stagger > 0 || c.climb || c.trepa || c.swim || (g.busy && g.busy !== 'block' && g.busy !== 'charge')) return;
    if (!g.surv.spend(COST.dodge, 8)) return;
    this.unblock();
    if (g.busy) g.stopAct();
    this.holding = null;
    this.charging = false;
    // Sem direção: recua
    let x = c.wish.x, z = c.wish.z;
    if (c.wish.m < 0.2) {
      x = -Math.sin(c.yaw);
      z = -Math.cos(c.yaw);
    }
    c.dash = { x, z, v: 7.2, t: 0, T: 0.36 };
    c.vel.y = 1.5;
    this.iframe = 0.32;
    bus.emit('dodge', {});
  }
  // Aparada na hora certa: faísca e poeira no ponto do choque, e a câmera sente o tranco
  faisca(x, z) {
    const g = this.g, p = g.player.ctrl.pos, X = p.x + x * 0.62, Y = p.y + 0.95, Z = p.z + z * 0.62;
    g.parts.sparks(X, Y, Z, x * 0.4, z * 0.4, 16);
    g.parts.dust(p.x + x * 0.5, p.y + 0.05, p.z + z * 0.5, g.soil(p.x, p.z), 1.2);
    g.player.cam.kick = 0.05;
  }
  // Dano recebido de um ponto do mundo
  hurt(n, fx, fz, o = {}) {
    const g = this.g, c = g.player.ctrl;
    if (g.dead || g.cine) return 0;
    if (this.iframe > 0 && !o.sure) {
      bus.emit('evade', {});
      return 0;
    }
    const a = Math.atan2(fx - c.pos.x, fz - c.pos.z), front = Math.abs(angDiff(c.yaw, a)) < 1.25;
    const dx = -Math.sin(a), dz = -Math.cos(a);
    if (this.blocking && front && !o.sure) {
      const arm = !g.held?.tool, parry = this.blockT < 0.28, k = parry ? 0 : arm ? 0.55 : 0.25;
      g.surv.spend(n * (parry ? 0.3 : 0.9), 0);
      if (g.held?.tool) g.inv.use(g.inv.sel, 2);
      c.knock(dx, dz, (o.knock || 2) * (parry ? 0.2 : 0.55), 0.3);
      c.stagger = 0.12;
      g.player.cam.shake(0.3);
      if (parry) this.faisca(-dx, -dz);
      bus.emit('blocked', { parry, x: c.pos.x - dx * 0.5, y: c.pos.y + 1.2, z: c.pos.z - dz * 0.5 });
      if (k) g.surv.damage(n * k, o.kind || 'ataque', { ang: a });
      return parry ? -1 : n * k;
    }
    this.unblock();
    this.holding = null;
    this.charging = false;
    if (g.busy) g.stopAct();
    c.knock(dx, dz, o.knock || 2.5, 1.2);
    g.player.anim.hurt(clamp(n / 18, 0.5, 1.5), angDiff(c.yaw, a));
    g.player.cam.shake(clamp(n / 26, 0.25, 0.9));
    g.surv.damage(n, o.kind || 'ataque', { ang: a });
    return n;
  }
}
