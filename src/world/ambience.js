// Vida do ambiente: névoa das cachoeiras, vaga-lumes, folhas ao vento, areia, brasas, vapor, respiração e bolhas.
import { SPECIES } from './tree-models.js';
import { BIOME } from './world-data.js';
import { FX } from './particles.js';
import { clamp, rnd, TAU } from '../utils/math.js';
import { Vector3 } from 'three';

const LEAF = { ipe: ['petal', [1, 0.80, 0.10]], lumina: ['leaf0', [0.5, 0.3, 0.85]], pinheiro: null, carbonizada: null, coqueiro: null, tamareira: null, acai: null, bananeira: null };
export class Ambience {
  constructor(g) {
    this.g = g;
    this.acc = {};
    this.br = 2;
    this.fallT = 0;
    this.fall = null;
  }
  // Emissão por segundo, acumulada entre quadros
  every(k, rate, dt, f) {
    let a = (this.acc[k] || 0) + rate * dt;
    for (let n = 0; a >= 1 && n < 8; n++) {
      a--;
      f();
    }
    this.acc[k] = a % 1;
  }
  update(dt) {
    const g = this.g, P = g.parts, W = g.weather, c = g.player.ctrl, p = c.pos, w = g.world, k = P.k, night = g.sky.night, b = W.region, wind = W.wind;
    if (c.inCave) return this.body(dt);
    // Cachoeira: névoa, espuma e respingos na base
    this.fallT -= dt;
    if (this.fallT <= 0) {
      this.fallT = 0.7;
      this.fall = g.water.nearestFall(p);
    }
    const F = this.fall;
    if (F && F.d < 110) {
      const f = F.fall, H = clamp((f.top - f.bot) / 12, 0.35, 2);
      this.every('mist', 16 * k * H, dt, () => {
        const s = rnd(-1, 1) * f.hw, r = rnd(0.2, 2.2);
        P.spawn(f.x - f.dz * s + f.dx * r, f.bot + 0.3, f.z + f.dx * s + f.dz * r, f.dx * rnd(0.5, 2) + rnd(-0.6, 0.6), rnd(0.8, 2.6) * H, f.dz * rnd(0.5, 2) + rnd(-0.6, 0.6), { ...FX.mist, s1: 2.6 + 1.8 * H, a: 0.20 });
      });
      if (F.d < 45) this.every('foam', 22 * k * H, dt, () => {
        const s = rnd(-1, 1) * f.hw;
        P.spawn(f.x - f.dz * s, f.bot + 0.12, f.z + f.dx * s, rnd(-1.2, 1.2), rnd(1.5, 3.4), rnd(-1.2, 1.2), Math.random() < 0.5 ? FX.drop : FX.foam);
      });
    }
    // Vaga-lumes nas noites secas
    const green = b === BIOME.JUNGLE || b === BIOME.MEADOW || b === BIOME.DARK;
    if (green && night > 0.5 && W.rain < 0.1) this.every('fly', 9 * k * night, dt, () => {
      const a = rnd(TAU), d = rnd(3, 17), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, h = w.heightAt(x, z);
      const e = g.camera.position;
      if (w.waterLevel(x, z) > h + 0.6 || Math.hypot(x - e.x, z - e.z) < 4) return;
      P.spawn(x, h + rnd(0.4, 2.4), z, rnd(-0.35, 0.35), rnd(-0.08, 0.12), rnd(-0.35, 0.35), FX.firefly);
    });
    if (b === BIOME.CRYSTAL) this.every('mote', 5 * k, dt, () => {
      const a = rnd(TAU), d = rnd(2, 15), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      P.spawn(x, w.heightAt(x, z) + rnd(0.1, 3), z, rnd(-0.1, 0.1), rnd(0.05, 0.25), rnd(-0.1, 0.1), FX.mote);
    });
    // Folhas soltas pelo vento
    if (wind > 0.12) this.every('leaf', clamp(wind * 3.2, 0.3, 4) * k, dt, () => {
      const c0 = [];
      g.veg.treesNear(p.x, p.z, 17, (t) => g.veg.tst[t] === 0 && c0.length < 14 && c0.push(t));
      if (!c0.length) return;
      const v = g.veg, t = c0[(Math.random() * c0.length) | 0], s = SPECIES[v.tk[t]], L = s.id in LEAF ? LEAF[s.id] : ['leaf' + ((Math.random() * 2) | 0), [0.2, 0.36, 0.08]];
      if (!L) return;
      const a = rnd(TAU), r = s.crown * v.ts[t] * rnd(0.2, 0.9), x = v.tx[t] + Math.cos(a) * r, z = v.tz[t] + Math.sin(a) * r;
      P.spawn(x, v.ty[t] + s.h * v.ts[t] * rnd(0.55, 0.9), z, 0, -0.2, 0, { ...FX.leaf, tile: L[0], col: L[1], life: 6.5, g: 1.0, ground: w.heightAt(x, z) });
    });
    // Areia rasteira e poeira do deserto
    if ((b === BIOME.DESERT || b === BIOME.RED || b === BIOME.BEACH) && wind > 0.30 && W.wetness < 0.3) this.every('sand', (b === BIOME.BEACH ? 3 : 9) * (wind - 0.2) * k, dt, () => {
      const W0 = g.windDir, x = p.x + rnd(-13, 13), z = p.z + rnd(-13, 13), h = w.heightAt(x, z);
      if (w.waterLevel(x, z) > h) return;
      P.spawn(x, h + 0.12, z, W0.x * wind * 6, 0.25, W0.y * wind * 6, { ...FX.dust, col: b === BIOME.RED ? [0.66, 0.38, 0.24] : [0.80, 0.68, 0.48], s0: 0.35, s1: 1.7, a: 0.17, life: 1.5, drag: 0.5 });
    });
    if (b === BIOME.SNOW && wind > 0.25) this.every('snow', 9 * wind * k, dt, () => {
      const W0 = g.windDir, x = p.x + rnd(-13, 13), z = p.z + rnd(-13, 13);
      P.spawn(x, w.heightAt(x, z) + 0.1, z, W0.x * wind * 6, 0.25, W0.y * wind * 6, { ...FX.dust, col: [0.92, 0.95, 1], s0: 0.3, s1: 1.8, a: 0.20, life: 1.3, drag: 0.5 });
    });
    // Brasas e bolhas da lava
    const lp = g.lights.near.filter((l) => l.lava);
    if (lp.length) this.every('lava', 7 * k, dt, () => {
      const l = lp[(Math.random() * lp.length) | 0];
      P.spawn(l.x + rnd(-2, 2), l.y - 1.4, l.z + rnd(-2, 2), rnd(-0.5, 0.5), rnd(1, 3.2), rnd(-0.5, 0.5), { ...FX.ember, s0: 0.05, life: 2.8 });
      if (Math.random() < 0.3) P.spawn(l.x + rnd(-2, 2), l.y - 1.3, l.z + rnd(-2, 2), 0, 0.7, 0, { ...FX.steam, col: [0.35, 0.32, 0.31], a: 0.22 });
    });
    if (b === BIOME.VOLCANO) this.every('emb', 2.2 * k, dt, () => P.spawn(p.x + rnd(-14, 14), p.y + rnd(0.2, 5), p.z + rnd(-14, 14), rnd(-0.4, 0.4), rnd(0.2, 0.9), rnd(-0.4, 0.4), FX.ember));
    // Águas termais fumegam
    for (const l of w.meta.lakes) if (l.hot && Math.hypot(l.x - p.x, l.z - p.z) < l.r + 45) this.every('hot', 9 * k, dt, () => {
      const a = rnd(TAU), d = Math.sqrt(Math.random()) * l.r;
      P.spawn(l.x + Math.cos(a) * d, l.level + 0.1, l.z + Math.sin(a) * d, rnd(-0.1, 0.1), rnd(0.4, 0.8), rnd(-0.1, 0.1), { ...FX.steam, s1: 3.4 });
    });
    // Panela no fogo: o vapor sobe da fogueira enquanto algo cozinha
    const pot = g.craft.busy?.r.st === 'fogo' && g.build.station('fogo', p, 4.2);
    if (pot) this.every('panela', 5, dt, () => P.spawn(pot.x + rnd(-0.12, 0.12), pot.y + 0.55, pot.z + rnd(-0.12, 0.12), rnd(-0.08, 0.08), rnd(0.5, 0.9), rnd(-0.08, 0.08), { ...FX.steam, s0: 0.12, s1: 0.75, life: 1.6, a: 0.3 }));
    this.body(dt);
  }
  // Efeitos presos ao corpo do personagem
  body(dt) {
    const g = this.g, P = g.parts, W = g.weather, c = g.player.ctrl, p = c.pos;
    this.br -= dt * (1 + g.player.effort * 1.6);
    if (this.br <= 0 && !g.dead) {
      this.br = 3.1;
      const e = g.player.eye, y = c.viewYaw;
      if (c.under) for (let i = 0; i < 6; i++) P.spawn(e.x + Math.sin(y) * 0.12 + rnd(-0.05, 0.05), e.y - 0.1, e.z + Math.cos(y) * 0.12 + rnd(-0.05, 0.05), rnd(-0.2, 0.2), rnd(0.3, 0.9), rnd(-0.2, 0.2), FX.bubble);
      else if (W.temp < 9 && !c.swim) P.spawn(e.x + Math.sin(y) * 0.14, e.y - 0.09, e.z + Math.cos(y) * 0.14, Math.sin(y) * 0.5 + c.vel.x, 0.05, Math.cos(y) * 0.5 + c.vel.z, FX.breath);
    }
    const wl = c.waterY, v = c.speed;
    if (c.swim && !c.under && v > 0.3) {
      // Batida das pernas: espuma rala que se abre atrás dos pés e fica como rastro
      const kx = c.vel.x / v, kz = c.vel.z / v;
      this.every('kick', 5 + v * 7, dt, () => {
        const s = rnd(-0.2, 0.2), b = rnd(0.75, 1.15);
        P.spawn(p.x - kx * b - kz * s, wl + 0.02, p.z - kz * b + kx * s, c.vel.x * 0.12, 0, c.vel.z * 0.12, FX.kick);
      });
      this.every('ring', 1.1 + v * 0.6, dt, () => P.spawn(p.x + rnd(-0.2, 0.2), wl + 0.02, p.z + rnd(-0.2, 0.2), c.vel.x * 0.2, 0, c.vel.z * 0.2, FX.ring));
      this.every('sw', v * 4, dt, () => P.spawn(p.x + rnd(-0.4, 0.4), wl + 0.03, p.z + rnd(-0.4, 0.4), rnd(-0.5, 0.5) + c.vel.x * 0.4, rnd(0.5, 1.3), rnd(-0.5, 0.5) + c.vel.z * 0.4, Math.random() < 0.6 ? FX.drop : { ...FX.foam, s0: 0.12, s1: 0.4 }));
    }
    if (c.slide && c.grounded) this.every('sl', 24, dt, () => P.dust(p.x + rnd(-0.3, 0.3), p.y + 0.05, p.z + rnd(-0.3, 0.3), g.soil(p.x, p.z), 0.8));
  }
}
export { Vector3 };
