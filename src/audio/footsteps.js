// Passos do jogador e dos bichos: cada superfície tem seu som, tocado no instante em que o pé encosta.
import { clamp, lerp } from '../utils/math.js';
import { bus } from '../utils/events.js';

export const SOLO = { sand: 'areia', grass: 'grama', forest: 'mata', leaves: 'mata', dirt: 'terra', mud: 'lama', snow: 'neve', ice: 'gelo', ash: 'cinza', rock: 'pedra', gravel: 'cascalho', wood: 'madeira', metal: 'metal', water: 'raso' };
const SOFT = new Set(['sand', 'grass', 'forest', 'leaves', 'dirt', 'gravel', 'ash']);
const HOOF = new Set(['veado', 'cabra', 'javali']);

export class Steps {
  constructor(A) {
    this.A = A;
    this.sw = 0;
    bus.on('step', (e) => this.step(e));
    bus.on('animalStep', (e) => this.beast(e));
    bus.on('land', (e) => this.land(e));
  }
  ground(su) {
    return 'passo_' + (SOLO[su] || 'terra');
  }
  step(e) {
    const A = this.A, g = A.g, run = clamp((e.v - 1.2) / 4.5), k = (e.low ? 0.42 : 1) * (e.idle ? 0.4 : lerp(0.72, 1.3, run)), at = { x: e.x, y: e.y, z: e.z, near: 2.4, far: 45, dr: 0.07 };
    if (e.depth > 0.05) {
      // Água pela canela ou pela coxa
      const h = clamp(e.depth / 0.7);
      A.play('passo_raso', { ...at, v: k * lerp(0.7, 1.25, h), rate: lerp(1.08, 0.86, h) });
      if (e.depth > 0.45 && e.v > 1) A.play('bracada', { ...at, v: 0.3 * k, rate: 1.1, cd: 0.3 });
    } else {
      A.play(this.ground(e.surface), { ...at, v: k, rate: lerp(1.04, 0.95, run) });
      const wet = g.player.ctrl.inCave ? 0 : g.weather.wetness;
      if (wet > 0.45 && SOFT.has(e.surface)) A.play('passo_lama', { ...at, v: k * 0.4 * wet });
      else if (wet > 0.55 && e.surface === 'rock') A.play('passo_raso', { ...at, v: k * 0.24, rate: 1.25 });
    }
    // Roupa e mochila acompanham o corpo
    if (!e.idle && Math.random() < 0.55) A.play('roupa', { ...at, y: e.y + 1, v: k * lerp(0.6, 1.2, run) });
    if (!e.low && run > 0.35 && Math.random() < 0.4) A.play('tralha', { ...at, y: e.y + 1, v: k });
  }
  land(e) {
    const A = this.A, p = A.g.player.ctrl.pos, k = clamp(e.v / 8), at = { x: p.x, y: p.y, z: p.z, near: 2.6, far: 60 };
    if (e.surface === 'water' || e.v < 1.4) return;
    A.play(this.ground(e.surface), { ...at, v: lerp(0.8, 2, k), rate: lerp(1, 0.84, k), cd: 0 });
    if (e.v > 3.6) A.play('tralha', { ...at, v: lerp(0.8, 1.8, k) });
    if (e.v > 5.5) A.play('tombo', { ...at, v: lerp(0.45, 1.2, k), pri: 2 });
    if (e.v > 6 && e.v <= 8.5) A.play('esforco', { ...at, y: p.y + 1.5, v: 0.9 });
  }
  beast(e) {
    const A = this.A, w = clamp(e.w / 0.5, 0.35, 1.5), at = { x: e.x, y: e.y, z: e.z, near: 1.8 + w * 2, far: 46, dr: 0.09 }, v = w * clamp(0.45 + e.v * 0.16, 0.4, 1.4);
    if (e.surface === 'water') return A.play('passo_raso', { ...at, v: v * 0.9 });
    if (HOOF.has(e.sp)) {
      A.play('casco', { ...at, v: v * (['rock', 'wood', 'metal', 'ice', 'gravel'].includes(e.surface) ? 1.5 : 0.8), rate: lerp(1.25, 0.85, clamp(w - 0.4)) });
      A.play(this.ground(e.surface), { ...at, v: v * 0.5, rate: 1.12 });
    } else {
      A.play('pata', { ...at, v, rate: lerp(1.3, 0.8, clamp(w - 0.35)) });
      A.play(this.ground(e.surface), { ...at, v: v * 0.38, rate: 1.15 });
    }
  }
  // Braçadas: seguem o ciclo da animação de nado
  swim(dt) {
    const A = this.A, g = A.g, c = g.player.ctrl, an = g.player.anim;
    if (!c.swim || g.dead) return (this.sw = 0);
    const q = Math.floor(an.swp * 2), p = c.pos, v = Math.hypot(c.vel.x, c.vel.y, c.vel.z);
    if (this.sw !== q && v > 0.35) {
      if (c.under) A.play('bracadaFunda', { v: clamp(v / 2.4, 0.4, 1.1), cd: 0.3 });
      else A.play('bracada', { x: p.x, y: p.y + 1.2, z: p.z, near: 2.6, far: 50, v: clamp(v / 2.4, 0.45, 1.15), cd: 0.3 });
    }
    this.sw = q;
  }
}
