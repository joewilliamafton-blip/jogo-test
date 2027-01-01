// Peixes vivos: nadam em cardumes, fogem do jogador, saltam e são atraídos pela isca. São os mesmos que a vara fisga.
import { Inst } from '../world/vegetation.js';
import { propMat } from '../render/materials.js';
import { itemGeo, FISH_LOOK } from './item-models.js';
import { FISH } from './items.js';
import { BIOME } from '../world/world-data.js';
import { angDiff, clamp, damp, dampAng, rnd, TAU } from '../utils/math.js';
import { bus } from '../utils/events.js';

const VPARS = 'attribute vec4 aI0; attribute vec4 aI1; uniform float uLen;';
// Ondulação do corpo: cresce da cabeça para a cauda
const VERT = /* glsl */ `
  float k = clamp(0.5 - pos.z / uLen, 0.0, 1.0), ph = aI1.y - k * 4.2;
  float bend = sin(ph) * aI1.w * uLen * (0.02 + 0.16 * k * k);
  float slope = -cos(ph) * aI1.w * 0.55 * k;
  vec3 q = vec3(pos.x + bend, pos.y, pos.z), m = normalize(vec3(nor.x, nor.y, nor.z + nor.x * slope));
  float cp = cos(aI1.z), sp = sin(aI1.z), cy = cos(aI1.x), sy = sin(aI1.x);
  q = vec3(q.x, cp * q.y + sp * q.z, -sp * q.y + cp * q.z) * aI0.w; m = vec3(m.x, cp * m.y + sp * m.z, -sp * m.y + cp * m.z);
  wp = aI0.xyz + vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z);
  wn = vec3(cy * m.x + sy * m.z, m.y, -sy * m.x + cy * m.z);
`;

export const fishMat = (k) => propMat({ vpars: VPARS, vert: VERT, uniforms: { uLen: { value: FISH_LOOK[k].l } } });

export class FishLife {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.max = [14, 20, 28][g.quality];
    this.inst = {};
    this.t = 0;
    this.lakes = Object.fromEntries(g.world.meta.lakes.map((l) => [l.id, l]));
  }
  mesh(k) {
    if (this.inst[k]) return this.inst[k];
    const i = (this.inst[k] = new Inst(itemGeo(k), fishMat(k), 32));
    this.g.scene.add(i.mesh);
    return i;
  }
  // Tipo de água do ponto; null quando não há peixe possível
  habitat(x, z) {
    const w = this.g.world, l = w.waterLevel(x, z), h = w.heightAt(x, z);
    if (!(l > h + 0.25)) return null;
    for (const id in this.lakes) {
      const k = this.lakes[id];
      if (Math.abs(l - k.level) < 0.35 && Math.hypot(x - k.x, z - k.z) < k.r + 25) {
        if (id === 'gelo') return 'congelado';
        if (id === 'termas') return 'quente';
        return id === 'norte' ? 'gelo' : id === 'lagoa' ? 'lagoa' : id === 'sudoeste' || id === 'castelo' ? 'cristal' : 'lago';
      }
    }
    if (w.isSea(x, z) || l < 0.4) return 'mar';
    return w.biomeAt(x, z) === BIOME.SNOW || z < -430 ? 'gelo' : 'rio';
  }
  // Sorteia espécie para o habitat e a hora
  species(hab, h, bait = 0) {
    let s = 0;
    const l = [];
    for (const k in FISH) {
      const f = FISH[k];
      if (!f.hab.includes(hab) && !(hab === 'cristal' && f.hab.includes('lago') && k !== 'tucunare')) continue;
      let w = f.rar;
      if (f.hours) {
        const [a, b] = f.hours, on = a < b ? h >= a && h < b : h >= a || h < b;
        if (!on) w *= 0.08;
      }
      if (bait > 1) w = Math.pow(w, 0.35) * (f.bad ? 0.3 : 1);
      s += w;
      l.push([k, w]);
    }
    let r = Math.random() * s;
    for (const [k, w] of l) if ((r -= w) <= 0) return k;
    return l[0]?.[0] || null;
  }
  spawn(k, x, z, o = {}) {
    const f = FISH[k], g = this.g, u = Math.pow(Math.random(), 1.7), w = f.w[0] + (f.w[1] - f.w[0]) * u, mid = f.w[0] + (f.w[1] - f.w[0]) * 0.35;
    const top = g.world.waterLevel(x, z), bot = g.world.heightAt(x, z), dep = top - bot;
    const q = { k, w, s: clamp(Math.cbrt(w / mid), 0.6, 1.75), x, z, y: bot + dep * rnd(0.35, 0.75), yaw: rnd(TAU), ty: 0, pitch: 0, v: 0.3, ph: rnd(9), amp: 0.5, t: 0, mode: 'swim', off: rnd(0.3, 0.75), ...o };
    q.ty = q.yaw;
    this.list.push(q);
    return q;
  }
  // Escolhe quem vai morder: de preferência um peixe que já está por perto
  lure(x, z, hab, h, bait) {
    let b = null, bd = 196;
    for (const f of this.list) {
      if (f.mode !== 'swim') continue;
      const d = (f.x - x) ** 2 + (f.z - z) ** 2;
      if (d < bd && (bait < 2 || Math.random() < 0.5) && Math.random() < 0.7) {
        bd = d;
        b = f;
      }
    }
    if (!b) {
      const k = this.species(hab, h, bait);
      if (!k) return null;
      for (let i = 0; i < 24 && !b; i++) {
        const a = rnd(TAU), d = rnd(4, 9), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.deep(px, pz) > 0.4) b = this.spawn(k, px, pz);
      }
      b ??= this.spawn(k, x, z);
    }
    b.mode = 'lure';
    b.t = 0;
    return b;
  }
  deep(x, z) {
    const w = this.g.world;
    return w.waterLevel(x, z) - w.heightAt(x, z);
  }
  drop(f) {
    const i = this.list.indexOf(f);
    if (i >= 0) this.list.splice(i, 1);
  }

  update(dt) {
    const g = this.g, c = g.player.ctrl, p = c.pos, w = g.world;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.5;
      this.list = this.list.filter((f) => f.mode === 'hook' || f.mode === 'lure' || (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < 46 * 46);
      for (let n = 0; n < 4 && this.list.length < this.max; n++) {
        const a = rnd(TAU), d = rnd(9, 36), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (this.deep(x, z) < 0.45 || this.deep(x, z) > 14) continue;
        const hab = this.habitat(x, z), k = hab && this.species(hab, g.time.h);
        if (!k) continue;
        // Espécies pequenas andam em grupo
        const m = FISH[k].w[1] < 0.2 ? 5 : FISH[k].w[1] < 1.5 ? 2 : 1, yaw = rnd(TAU);
        for (let i = 0; i < m && this.list.length < this.max; i++) {
          const f = this.spawn(k, x + rnd(-0.6, 0.6), z + rnd(-0.6, 0.6));
          f.yaw = f.ty = yaw;
        }
      }
    }
    for (const k in this.inst) this.inst[k].begin();
    const loud = c.depth > 0.2 ? 1.2 + c.speed * 1.1 : 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      f.t += dt;
      if (f.mode === 'jump') this.jump(f, dt);
      else if (f.mode !== 'hook') this.swim(f, dt, p, loud, w);
      f.ph += dt * (5 + f.v * 9);
      if (f.gone) {
        this.list.splice(i, 1);
        continue;
      }
      this.mesh(f.k).add(f.x, f.y, f.z, f.s, f.yaw, f.ph, f.pitch, f.amp);
    }
    for (const k in this.inst) this.inst[k].end();
  }
  swim(f, dt, p, loud, w) {
    const top = w.waterLevel(f.x, f.z), bot = w.heightAt(f.x, f.z), dep = top - bot;
    if (!(dep > 0.12)) {
      f.gone = true;
      return;
    }
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    let v = f.mode === 'lure' ? 1.0 : 0.28 + 0.25 * Math.sin(f.ph * 0.02 + f.off * 9);
    if (f.mode !== 'lure' && d < loud + 0.4) {
      f.flee = 1.4;
      f.ty = Math.atan2(f.x - p.x, f.z - p.z) + rnd(-0.6, 0.6);
    }
    if (f.flee > 0) {
      f.flee -= dt;
      v = 2.6;
    } else if (f.mode === 'lure' && f.to) {
      const dx = f.to.x - f.x, dz = f.to.z - f.z, q = Math.hypot(dx, dz);
      f.ty = Math.atan2(dx, dz);
      v = clamp(q * 0.8, 0.12, 1.15);
      f.near = q;
    } else if (Math.random() < dt * 0.5) f.ty += rnd(-1.1, 1.1);
    // Desvia do raso: compara a profundidade à frente e dos lados
    const L = 0.8 + v * 0.5, ah = (a) => this.deep(f.x + Math.sin(f.yaw + a) * L, f.z + Math.cos(f.yaw + a) * L);
    if (f.mode !== 'lure' && ah(0) < 0.35) {
      f.ty = f.yaw + (ah(0.9) > ah(-0.9) ? 1.5 : -1.5);
      if (ah(0) < 0.15) v *= 0.3;
    }
    f.yaw = dampAng(f.yaw, f.ty, f.flee > 0 ? 9 : 2.4, dt);
    f.v = damp(f.v, v, f.flee > 0 ? 8 : 2, dt);
    f.amp = damp(f.amp, clamp(0.35 + f.v * 0.4 + Math.abs(angDiff(f.yaw, f.ty)) * 0.4, 0, 1.3), 4, dt);
    const nx = f.x + Math.sin(f.yaw) * f.v * dt, nz = f.z + Math.cos(f.yaw) * f.v * dt;
    if (this.deep(nx, nz) > 0.14) {
      f.x = nx;
      f.z = nz;
    } else f.ty += 2;
    const half = 0.08 * f.s, goal = f.mode === 'lure' && f.to ? clamp(f.to.y - 0.22, bot + half, top - half) : bot + half + (dep - half * 2.4) * clamp(f.off + 0.12 * Math.sin(f.t * 0.4), 0.1, 0.85), y0 = f.y;
    f.y = damp(f.y, goal, 1.2, dt);
    f.pitch = damp(f.pitch, clamp((f.y - y0) / Math.max(dt, 1e-3) / Math.max(f.v, 0.3), -0.5, 0.5), 5, dt);
    // Salto ocasional
    if (f.mode === 'swim' && f.w > 0.3 && dep > 0.8 && !this.g.cine && Math.random() < dt * 0.0035) {
      f.mode = 'jump';
      f.vy = rnd(2.6, 3.8);
      f.y = top;
      f.top = top;
      this.g.parts.splash(f.x, top, f.z, 0.3);
      bus.emit('fishJump', { x: f.x, y: top, z: f.z, w: f.w });
    }
  }
  jump(f, dt) {
    f.vy -= 9.81 * dt;
    f.y += f.vy * dt;
    f.x += Math.sin(f.yaw) * 1.5 * dt;
    f.z += Math.cos(f.yaw) * 1.5 * dt;
    f.pitch = Math.atan2(f.vy, 1.5);
    f.amp = 1.2;
    if (f.vy < 0 && f.y < f.top) {
      f.mode = 'swim';
      f.pitch = -0.4;
      this.g.parts.splash(f.x, f.top, f.z, 0.45);
      bus.emit('fishSplash', { x: f.x, y: f.top, z: f.z, w: f.w });
    }
  }
}
