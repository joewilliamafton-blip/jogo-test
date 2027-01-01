// Aves em bando, borboletas e siris. Vivem só em volta do jogador, com pouso, susto, voo circular e pena que cai.
import { Mesh } from 'three';
import { birdGeo, birdMat, N } from './bird-models.js';
import { SMALL } from './species.js';
import { cast } from '../render/shadows.js';
import { BIOME as B } from '../world/world-data.js';
import { SPECIES } from '../world/tree-models.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { sol, termica } from '../vehicles/ares.js';
import { angDiff, approach, clamp, damp, lerp, rnd, smoothstep, turnTo, TAU } from '../utils/math.js';

const K = {
  gaivota: { max: 14, flocks: 2, n: [4, 7], sp: 8.5, beat: 3.1, amp: 0.62, dih: 0.14, r: [12, 26], h: [7, 17], far: 150, scare: 8, sees: 34, size: [0.92, 1.1] },
  arara: { max: 8, flocks: 2, n: [2, 4], sp: 11, beat: 4.6, amp: 0.8, dih: 0.05, r: [16, 34], h: [21, 32], far: 150, scare: 9, sees: 42, size: [1.0, 1.15] },
  inhambu: { max: 5, flocks: 2, n: [1, 2], sp: 11, beat: 9.5, amp: 0.95, dih: 0.12, r: [10, 20], h: [3, 5], far: 90, scare: 4.6, sees: 16, size: [0.95, 1.1] },
  urubu: { max: 5, flocks: 1, n: [2, 4], sp: 10.5, beat: 1.7, amp: 0.4, dih: 0.17, r: [26, 48], h: [44, 74], far: 420, scare: 0, sees: 95, size: [1.05, 1.2] },
  borboleta: { max: 14, sees: 9 },
  siri: { max: 9, sees: 10 },
  morcego: { max: 18, sees: 13 },
};
const TINT = { gaivota: [[1, 1, 1], [1, 1, 1], [0.82, 0.74, 0.64]], arara: [[1, 1, 1]], inhambu: [[0.50, 0.36, 0.24], [0.44, 0.33, 0.24]], urubu: [[0.92, 0.88, 0.80]] };
const PERCH = { samauma: 0.62, jatoba: 0.86, embauba: 0.97, ipe: 0.92, coqueiro: 0.97, figueira: 0.9 };

export class Birds {
  constructor(g, wild) {
    this.g = g;
    this.wild = wild;
    this.flocks = [];
    this.flies = [];
    this.crabs = [];
    this.m = {};
    const q = [0.6, 0.85, 1][g.quality];
    for (const k in K) {
      const max = Math.max(3, Math.round(K[k].max * q)), G = birdGeo(k, max), m = new Mesh(G.geo, birdMat());
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      if (k !== 'borboleta' && g.quality > 0) cast(m, true, false);
      g.scene.add(m);
      this.m[k] = { ...G, max, mesh: m, n: 0, seen: 0 };
    }
    this.t = 0;
    this.think = 0;
    this.feathers = [];
  }
  emit(sp, k, b) {
    bus.emit('bird', { sp, k, x: b.x, y: b.y, z: b.z });
  }
  count(k) {
    let n = 0;
    for (const f of this.flocks) if (f.k === k) n += f.b.length;
    return n;
  }

  // ---- Quem deve existir por aqui ----
  populate() {
    const g = this.g, P = this.wild.pl, W = g.world, h = g.time.h, rain = g.weather.rain, cave = g.player.ctrl.inCave;
    for (let i = this.flocks.length - 1; i >= 0; i--) {
      const f = this.flocks[i], D = K[f.k];
      if (Math.hypot(f.x - P.x, f.z - P.z) > D.far + (f.k === 'urubu' ? 0 : 25) || (f.k !== 'gaivota' && (h < 4.8 || h > 19.8) && !f.b.some((b) => b.seen))) this.flocks.splice(i, 1);
    }
    if (cave) return;
    for (const k of ['gaivota', 'arara', 'inhambu', 'urubu']) {
      const D = K[k], have = this.flocks.filter((f) => f.k === k).length, day = h > 5.2 && h < 19;
      if (have >= D.flocks || (k !== 'gaivota' && !day) || (k === 'urubu' && (rain > 0.2 || h < 8 || h > 17)) || rain > 0.8) continue;
      const n = Math.min(Math.round(rnd(...D.n)), this.m[k].max - this.count(k));
      if (n < 1) continue;
      for (let t = 0; t < 14; t++) {
        const a = rnd(TAU), r = k === 'urubu' ? rnd(40, 170) : k === 'inhambu' ? rnd(20, 60) : rnd(34, 88), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, bi = W.biomeAt(x, z), y = W.heightAt(x, z);
        if (k === 'gaivota' && !(bi === B.BEACH && y > 0.3 && y < 1.9)) continue;
        if (k === 'arara' && !(bi === B.JUNGLE && Math.random() < 0.7)) continue;
        if (k === 'inhambu' && !((bi === B.JUNGLE || bi === B.MEADOW || bi === B.DARK) && y > 1 && W.waterLevel(x, z) < y && W.slopeAt(x, z) < 0.5)) continue;
        // Urubu gira em cima do ar quente: serve de aviso para quem voa de planador
        const T = k === 'urubu' ? termica(g, x, z, 190) : null;
        if (k === 'urubu' && !(T && T.f * sol(g) > 0.5 && (bi === B.VOLCANO || bi === B.DESERT || bi === B.RED || (bi === B.MEADOW && Math.random() < 0.4)))) continue;
        const f = this.spawn(k, T ? T.x : x, T ? T.z : z, n);
        if (T) {
          f.r = T.r * 0.9;
          f.fixo = true;
        }
        break;
      }
    }
    // Borboletas perto de flores, em dia seco
    const M = this.m.borboleta, bi = W.biomeAt(P.x, P.z), ok = h > 6.5 && h < 18 && rain < 0.1 && (bi === B.MEADOW || bi === B.JUNGLE), want = ok ? Math.round(M.max * (bi === B.MEADOW ? 1 : 0.45)) : 0;
    if (this.flies.length < want) {
      const a = rnd(TAU), r = rnd(5, 15), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = W.heightAt(x, z);
      if (y > 0.6 && W.waterLevel(x, z) < y) this.flies.push({ x, y: y + rnd(0.4, 1.4), z, vx: 0, vy: 0, vz: 0, yaw: rnd(TAU), ph: rnd(9), s: rnd(0.85, 1.35), v: Math.random() < 0.55 ? 0 : 1, t: 0, tx: x, ty: y + 0.7, tz: z, rest: 0, k: 0 });
    }
    // Siris na faixa de areia molhada
    const S = this.m.siri;
    if (this.crabs.length < S.max && y0(W, P) < 3.5) for (let t = 0; t < 4; t++) {
      const a = rnd(TAU), r = rnd(9, 26), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = W.heightAt(x, z);
      if (y < 0.25 || y > 1.15 || W.biomeAt(x, z) !== B.BEACH) continue;
      this.crabs.push({ x, z, y, yaw: rnd(TAU), s: rnd(0.8, 1.25), v: 0, ph: 0, st: 'hide', t: rnd(0, 3), up: 0, dir: 1, hx: x, hz: z });
      break;
    }
  }
  spawn(k, x, z, n) {
    const D = K[k], f = { k, x, z, b: [], air: k === 'urubu' ? 1 : 0, T: rnd(18, 50), spin: Math.random() < 0.5 ? 1 : -1, ph: rnd(TAU), r: rnd(...D.r), h: rnd(...D.h) };
    for (let i = 0; i < n; i++) {
      const b = { x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw: rnd(TAU), pitch: 0, roll: 0, fold: 1, amp: 0, dih: 0, ph: rnd(TAU), head: 0, s: rnd(...D.size), st: 'perch', t: rnd(0, 4), T: rnd(1, 5), dl: -1, tint: TINT[k][Math.floor(rnd(TINT[k].length))], o: rnd(-0.5, 0.5), oh: rnd(-0.25, 0.25), call: rnd(2, 16), seen: false, f };
      const p = k === 'urubu' ? null : this.perch(f, b);
      if (k !== 'urubu' && !p) continue;
      if (k === 'urubu') {
        const a = rnd(TAU);
        Object.assign(b, { x: x + Math.cos(a) * f.r, z: z + Math.sin(a) * f.r, y: this.g.world.heightAt(x, z) + f.h, st: 'fly', fold: 0 });
      } else Object.assign(b, p, { py: p.y });
      f.b.push(b);
    }
    if (f.b.length) this.flocks.push(f);
    return f;
  }
  perch(f, b) {
    const g = this.g, W = g.world, V = g.veg, P = this.wild.pl;
    if (f.k === 'arara') {
      let best = null;
      V.treesNear(f.x + rnd(-14, 14), f.z + rnd(-14, 14), 26, (t) => {
        const s = SPECIES[V.tk[t]], k = PERCH[s.id];
        if (!k || V.tst[t] || V.ts[t] < 0.7) return;
        const q = Math.random();
        if (!best || q > best.q) best = { q, x: V.tx[t] + rnd(-0.3, 0.3), z: V.tz[t] + rnd(-0.3, 0.3), y: V.ty[t] + s.h * V.ts[t] * k };
      });
      return best;
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd(TAU), r = rnd(0.5, f.k === 'gaivota' ? 9 : 5), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, y = W.heightAt(x, z);
      if (f.k === 'gaivota' ? y < 0.32 || y > 2.4 : y < 0.8 || W.waterLevel(x, z) > y || W.slopeAt(x, z) > 0.6) continue;
      if (Math.hypot(x - P.x, z - P.z) < 14 || V.blocked?.(x, z, 0.3)) continue;
      return { x, z, y: y + this.m[f.k].stand * b.s };
    }
    return null;
  }
  // Barulho ou aproximação: decola em sequência
  startle(x, z, r) {
    for (const f of this.flocks) if (!f.air && K[f.k].scare && f.b.some((b) => Math.hypot(b.x - x, b.z - z) < r)) this.takeoff(f, x, z);
  }
  takeoff(f, x, z) {
    f.air = 1;
    f.t = 0;
    f.T = f.k === 'inhambu' ? rnd(2.4, 4) : rnd(16, 38);
    const g = this.g, a = Math.atan2(f.x - x, f.z - z);
    // Foge para longe de quem assustou
    if (f.k === 'inhambu') {
      f.x += Math.sin(a) * rnd(30, 44);
      f.z += Math.cos(a) * rnd(30, 44);
    }
    f.b.forEach((b, i) => (b.dl = i * rnd(0.04, 0.16)));
    const b0 = f.b[0];
    if (this.feathers.length < 4 && Math.random() < (f.k === 'arara' ? 0.75 : 0.55) && Math.hypot(b0.x - g.player.ctrl.pos.x, b0.z - g.player.ctrl.pos.z) < 60) {
      const y = f.k === 'arara' ? g.world.heightAt(b0.x, b0.z) + 1.4 : b0.y + 0.15;
      this.feathers.push(g.drops.spawn('pena', f.k === 'arara' ? 2 : 1, b0.x, y, b0.z, [rnd(-0.6, 0.6), 0.7, rnd(-0.6, 0.6)]));
    }
    this.feathers = this.feathers.filter((d) => g.drops.list.has(d));
    this.emit(f.k, 'alarm', b0);
  }
  land(f) {
    const P = this.wild.pl, W = this.g.world;
    if (f.k === 'gaivota' || f.k === 'arara') for (let t = 0; t < 24; t++) {
      const a = rnd(TAU), r = rnd(24, 60), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = W.heightAt(x, z);
      if (f.k === 'gaivota' ? W.biomeAt(x, z) === B.BEACH && y > 0.4 && y < 1.8 : W.biomeAt(x, z) === B.JUNGLE) {
        f.x = x;
        f.z = z;
        break;
      }
    }
    let ok = 0;
    for (const b of f.b) {
      const p = this.perch(f, b);
      if (!p) continue;
      b.px = p.x;
      b.py = p.y;
      b.pz = p.z;
      b.st = 'land';
      b.t = 0;
      ok++;
    }
    f.air = ok ? 0 : 1;
    f.t = 0;
    f.T = ok ? rnd(20, 70) : 8;
  }

  update(dt, frustum) {
    const g = this.g, P = this.wild.pl;
    this.t += dt;
    if ((this.think -= dt) < 0) {
      this.think = 0.9;
      this.populate();
    }
    for (const f of this.flocks) {
      const D = K[f.k];
      f.t = (f.t || 0) + dt;
      if (!f.air) {
        if (D.scare && !P.hidden) {
          const r = D.scare * (P.low ? 0.5 : 1) * (P.v > 4.6 ? 1.7 : 1) + (P.noise > 12 ? 1.5 : 0);
          for (const b of f.b) if (b.st === 'perch' && Math.hypot(b.x - P.x, b.z - P.z) < r && Math.abs(b.y - P.y) < 9) {
            this.takeoff(f, P.x, P.z);
            break;
          }
        }
        // De vez em quando levantam voo sozinhas
        if (f.t > f.T && f.k !== 'inhambu' && f.b.every((b) => b.st === 'perch') && !(g.sky.night > 0.5)) this.takeoff(f, f.x + rnd(-1, 1), f.z + rnd(-1, 1));
      } else if (f.t > f.T && f.k !== 'urubu') this.land(f);
      if (f.k === 'urubu' && !f.fixo) {
        f.x += Math.sin(this.t * 0.013 + f.ph) * dt * 0.8;
        f.z += Math.cos(this.t * 0.011 + f.ph) * dt * 0.8;
      }
      for (const b of f.b) this.bird(f, b, D, dt);
    }
    this.butterflies(dt);
    this.crab(dt);
    if (!g.lite) this.fill(frustum, dt);
  }
  bird(f, b, D, dt) {
    const W = this.g.world, P = this.wild.pl;
    b.t += dt;
    if (b.dl >= 0 && (b.dl -= dt) < 0) {
      b.dl = -1;
      b.st = 'fly';
      b.t = 0;
      const a = f.k === 'inhambu' ? Math.atan2(f.x - b.x, f.z - b.z) : rnd(TAU);
      b.vx = Math.sin(a) * D.sp * 0.4;
      b.vz = Math.cos(a) * D.sp * 0.4;
      b.vy = f.k === 'inhambu' ? 4.2 : 3;
      b.yaw = a;
      this.emit(f.k, 'wing', b);
      for (let i = 0; i < 2; i++) this.g.parts.spawn(b.x, b.y, b.z, rnd(-1, 1), rnd(0.3, 1), rnd(-1, 1), { ...FX.feather, col: f.k === 'arara' ? [0.8, 0.12, 0.08] : f.k === 'inhambu' ? [0.45, 0.33, 0.22] : [0.95, 0.95, 0.93] });
    }
    if ((b.call -= dt) < 0) {
      b.call = rnd(6, 26) * (b.st === 'perch' ? 1.5 : 1);
      this.emit(f.k, 'call', b);
    }
    if (b.st === 'perch') {
      // No chão: anda, bica, olha em volta
      b.vx = b.vy = b.vz = 0;
      b.fold = approach(b.fold, 1, dt * 3.5);
      b.amp = approach(b.amp, 0, dt * 3);
      b.dih = 0;
      b.roll = damp(b.roll, 0, 6, dt);
      if (b.t > b.T) {
        b.t = 0;
        b.T = rnd(0.8, 3.6);
        const r = Math.random();
        b.do = f.k === 'arara' ? (r < 0.4 ? 'turn' : 'look') : r < 0.42 ? 'peck' : r < 0.7 ? 'walk' : r < 0.85 ? 'turn' : 'look';
        b.ty = b.yaw + rnd(-1.6, 1.6);
      }
      let hd = 0.28, v = 0;
      if (b.do === 'peck') hd = 0.28 + Math.max(0, Math.sin(b.t * 9)) * (f.k === 'inhambu' ? 1.5 : 1.05);
      else if (b.do === 'walk') v = 0.42 * b.s;
      else if (b.do === 'look') hd = 0.18 + Math.sin(b.t * 3) * 0.12;
      if (b.do === 'walk' || b.do === 'turn') b.yaw = turnTo(b.yaw, b.ty, dt * 4);
      if (v) {
        const x = b.x + Math.sin(b.yaw) * v * dt, z = b.z + Math.cos(b.yaw) * v * dt, y = W.heightAt(x, z);
        if (y > 0.3 && W.waterLevel(x, z) < y) {
          b.x = x;
          b.z = z;
          b.y = y + this.m[f.k].stand * b.s + Math.abs(Math.sin(b.t * 11)) * 0.006;
          hd += Math.sin(b.t * 22) * 0.12; // cabeça avança a cada passo
        } else b.ty = b.yaw + 2;
      }
      b.head = damp(b.head, hd, 16, dt);
      b.pitch = damp(b.pitch, f.k === 'arara' ? -0.75 : -0.24, 7, dt);
      return;
    }
    // Voo: persegue um ponto do círculo ou o poleiro
    let tx, ty, tz, sp = D.sp;
    if (b.st === 'land') {
      tx = b.px;
      ty = b.py;
      tz = b.pz;
      const d = Math.hypot(tx - b.x, tz - b.z);
      ty += clamp(d * 0.22, 0, 7);
      sp = lerp(1.1, D.sp, clamp(d / 11));
      if (d < 0.35 && Math.abs(b.y - b.py) < 0.5) {
        b.st = 'perch';
        b.x = b.px;
        b.y = b.py;
        b.z = b.pz;
        b.t = 0;
        b.T = 0.8;
        b.do = 'look';
        return;
      }
      if (b.t > 24) {
        b.t = 0;
        const p = this.perch(f, b);
        if (p) [b.px, b.py, b.pz] = [p.x, p.y, p.z];
      }
    } else if (f.k === 'inhambu') {
      tx = f.x;
      tz = f.z;
      ty = W.heightAt(b.x, b.z) + f.h;
    } else {
      const a = f.ph + f.spin * (this.t * (D.sp / f.r) * 0.92) + b.o, r = f.r * (1 + b.oh);
      tx = f.x + Math.cos(a) * r;
      tz = f.z + Math.sin(a) * r;
      ty = Math.max(0, W.heightAt(f.x, f.z)) + f.h * (1 + b.oh * 0.6) + Math.sin(this.t * 0.4 + b.o * 9) * 1.5;
      ty = Math.max(ty, W.heightAt(b.x, b.z) + f.h * 0.45);
    }
    const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = Math.hypot(dx, dy, dz) || 1, near = b.st === 'land' ? 1 : clamp(d / 5, 0.5, 1), ac = (b.st === 'land' ? 15 : 8.5) * dt;
    b.vx += clamp((dx / d) * sp * near - b.vx, -ac, ac);
    b.vz += clamp((dz / d) * sp * near - b.vz, -ac, ac);
    b.vy += clamp(clamp(dy * 0.9, -4, 3.6) - b.vy, -ac, ac);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const g0 = W.heightAt(b.x, b.z) + 0.2;
    if (b.y < g0) b.y = g0;
    const hv = Math.hypot(b.vx, b.vz), yw = hv > 0.4 ? Math.atan2(b.vx, b.vz) : b.yaw, e = angDiff(b.yaw, yw), flare = b.st === 'land' ? 1 - clamp(Math.hypot(b.px - b.x, b.pz - b.z) / 6) : 0;
    b.yaw = turnTo(b.yaw, yw, dt * 5);
    b.roll = damp(b.roll, clamp(-e * 2.6, -0.9, 0.9), 4, dt);
    b.pitch = damp(b.pitch, clamp(-b.vy * 0.075, -0.5, 0.5) - flare * 0.75, 6, dt);
    b.fold = approach(b.fold, 0, dt * 6);
    b.dih = damp(b.dih, D.dih, 5, dt);
    // Bate para subir, plana para descer
    const work = clamp((b.vy + 0.4) * 0.5) + (b.t < 1.6 ? 1 : 0) + flare * 1.2 + (hv < D.sp * 0.6 ? 0.5 : 0), g1 = f.k === 'inhambu' ? 1 : f.k === 'arara' ? 0.72 : f.k === 'urubu' ? 0 : smoothstep(0.1, 0.5, Math.sin(this.t * 0.8 + b.o * 20)) * 0.75;
    b.amp = damp(b.amp, D.amp * clamp(Math.max(work, g1)), 5, dt);
    b.ph += dt * TAU * D.beat * (0.8 + 0.35 * clamp(work));
    b.head = damp(b.head, -b.pitch * 0.5, 6, dt);
    void P;
  }
  butterflies(dt) {
    const g = this.g, W = g.world, P = this.wild.pl, wet = g.weather.rain > 0.15 || g.time.h > 18.5 || g.time.h < 6;
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const b = this.flies[i], d = Math.hypot(b.x - P.x, b.z - P.z);
      b.k = approach(b.k, wet || d > 22 ? 0 : 1, dt * 1.4);
      if (b.k <= 0 && (wet || d > 22)) {
        this.flies.splice(i, 1);
        continue;
      }
      b.t -= dt;
      if (b.rest > 0) {
        b.rest -= dt;
        b.dih = damp(b.dih ?? 0.3, 1.36, 6, dt);
        b.amp = damp(b.amp ?? 1, 0.07, 6, dt);
        b.ph += dt * 5;
        if (d < 1.5 || b.rest <= 0) b.rest = 0;
        continue;
      }
      b.dih = damp(b.dih ?? 0.3, 0.32, 8, dt);
      b.amp = damp(b.amp ?? 1, 1.08, 8, dt);
      const e = Math.hypot(b.tx - b.x, b.ty - b.y, b.tz - b.z);
      if (e < 0.16 && b.sit) {
        b.sit = false;
        b.rest = rnd(1.5, 5);
        continue;
      }
      if (b.t < 0 || (e < 0.3 && !b.sit)) {
        b.t = rnd(1.2, 3.5);
        const a = rnd(TAU), r = rnd(0.8, 4);
        b.tx = b.x + Math.cos(a) * r;
        b.tz = b.z + Math.sin(a) * r;
        b.sit = Math.random() < 0.3;
        b.ty = W.heightAt(b.tx, b.tz) + (b.sit ? rnd(0.22, 0.4) : rnd(0.5, 1.7));
      }
      const s = d < 1.8 ? 2.6 : 1.5, j = this.t * 9 + b.ph;
      b.vx = damp(b.vx, ((b.tx - b.x) / (e || 1)) * s + Math.sin(j * 1.3) * 0.7 + (g.weather.wind || 0) * 0.15, 5, dt);
      b.vz = damp(b.vz, ((b.tz - b.z) / (e || 1)) * s + Math.cos(j * 1.1) * 0.7, 5, dt);
      b.vy = damp(b.vy, ((b.ty - b.y) / (e || 1)) * s + Math.sin(j * 1.7) * 1.0, 6, dt);
      b.x += b.vx * dt;
      b.y = Math.max(W.heightAt(b.x, b.z) + 0.12, b.y + b.vy * dt);
      b.z += b.vz * dt;
      b.yaw = turnTo(b.yaw, Math.atan2(b.vx, b.vz), dt * 7);
      b.ph += dt * TAU * 8;
    }
  }
  crab(dt) {
    const g = this.g, W = g.world, P = this.wild.pl;
    for (let i = this.crabs.length - 1; i >= 0; i--) {
      const c = this.crabs[i], dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz);
      if (d > 34) {
        this.crabs.splice(i, 1);
        continue;
      }
      c.t -= dt;
      const scare = (P.low ? 1.35 : P.v > 4 ? 6 : 3.6) * (P.hidden ? 0 : 1);
      let v = 0;
      if (c.st === 'hide') {
        c.up = approach(c.up, 0, dt * 3.4);
        if (c.t < 0 && d > scare + 2.5) {
          c.st = 'idle';
          c.t = rnd(1, 4);
        }
      } else {
        c.up = approach(c.up, 1, dt * 1.6);
        if (d < scare && c.st !== 'run') {
          c.st = 'run';
          c.t = rnd(0.7, 1.5);
          // Corre de lado: o corpo fica perpendicular à fuga
          const a = Math.atan2(dx, dz) + rnd(-0.6, 0.6);
          c.dir = Math.random() < 0.5 ? 1 : -1;
          c.yaw = a - c.dir * Math.PI * 0.5;
          this.emit('siri', 'run', c);
        }
        if (c.st === 'run') {
          v = 2.3;
          if (c.t < 0) {
            c.st = 'hide';
            c.t = rnd(4, 12);
            g.parts.dust(c.x, c.y, c.z, g.soil(c.x, c.z), 0.6);
            this.emit('siri', 'dig', c);
          }
        } else if (c.st === 'walk') {
          v = 0.35;
          if (c.t < 0) {
            c.st = 'idle';
            c.t = rnd(1, 5);
          }
        } else if (c.t < 0) {
          c.st = 'walk';
          c.t = rnd(0.5, 1.8);
          c.dir = Math.random() < 0.5 ? 1 : -1;
          c.yaw += rnd(-0.8, 0.8);
        }
      }
      c.v = damp(c.v, v, 14, dt);
      if (c.v > 0.02) {
        const x = c.x + Math.cos(c.yaw) * c.v * c.dir * dt, z = c.z - Math.sin(c.yaw) * c.v * c.dir * dt, y = W.heightAt(x, z);
        if (y > 0.12 && y < 2) {
          c.x = x;
          c.z = z;
          c.y = y;
        } else c.dir *= -1;
        c.ph += c.v * c.dir * dt * 62;
      }
    }
  }
  // Pegar um siri rende isca
  provide(p, add) {
    for (const c of this.crabs) if (c.up > 0.6 && Math.hypot(c.x - p.x, c.z - p.z) < 1.9) add({
      x: c.x, y: c.y + 0.05, z: c.z, r: 1.7, text: 'Pegar siri', item: 'isca', clip: 'pick', pr: 0.05,
      fn: () => {
        const q = this.g.player.ctrl.pos;
        if (this.crabs.includes(c) && c.up > 0.4 && Math.hypot(c.x - q.x, c.z - q.z) < 1.5) {
          this.crabs.splice(this.crabs.indexOf(c), 1);
          this.g.res.give('isca', 3, c.x, c.y + 0.2, c.z);
          this.wild.meet('siri', SMALL.siri.name);
        } else bus.emit('toast', { t: 'O siri escapou.', k: 'info' });
      },
    });
  }
  // Golpe em ave pousada
  strike(pos, yaw, reach, arc) {
    let n = 0;
    for (const f of this.flocks) for (let i = f.b.length - 1; i >= 0; i--) {
      const b = f.b[i], dx = b.x - pos.x, dz = b.z - pos.z;
      if (Math.hypot(dx, dz) > reach || Math.abs(b.y - pos.y - 0.6) > 1.3 || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > arc) continue;
      n++;
      this.abate(f, i);
    }
    this.varre();
    return n;
  }
  abate(f, i) {
    const b = f.b[i];
    f.b.splice(i, 1);
    this.g.parts.burst(9, b.x, b.y, b.z, 0.2, 1.4, 1.6, { ...FX.feather, col: f.k === 'inhambu' ? [0.45, 0.33, 0.22] : f.k === 'arara' ? [0.8, 0.12, 0.08] : [0.95, 0.95, 0.93] });
    this.g.drops.scatter([['pena', 2], ['carne', 1]], b.x, b.y + 0.1, b.z, 0.25, 1.4);
    this.g.stats.hunted++;
    this.emit(f.k, 'die', b);
  }
  varre() {
    for (let i = this.flocks.length - 1; i >= 0; i--) if (!this.flocks[i].b.length) this.flocks.splice(i, 1);
  }
  // Flecha no ar: vale a ave que estiver no trecho de p até p + d*m
  flechada(p, d, m) {
    for (const f of this.flocks) for (let i = f.b.length - 1; i >= 0; i--) {
      const b = f.b[i], x = b.x - p.x, y = b.y - p.y, z = b.z - p.z, u = clamp(x * d.x + y * d.y + z * d.z, 0, m);
      if (Math.hypot(x - d.x * u, y - d.y * u, z - d.z * u) > 0.3) continue;
      this.abate(f, i);
      this.varre();
      return true;
    }
    return false;
  }

  // ---- Envio para a placa ----
  fill(fr, dt) {
    const cam = this.g.camera, e = cam.matrixWorld.elements;
    for (const k in this.m) this.m[k].n = 0;
    const put = (k, x, y, z, s, yaw, pitch, roll, fold, amp, ph, head, dih, tint, uv, see) => {
      const M = this.m[k];
      if (M.n >= M.max) return;
      const o = M.n++ * N, d = M.data;
      d[o] = x;
      d[o + 1] = y;
      d[o + 2] = z;
      d[o + 3] = s;
      d[o + 4] = yaw;
      d[o + 5] = pitch;
      d[o + 6] = roll;
      d[o + 7] = fold;
      d[o + 8] = amp;
      d[o + 9] = ph % TAU;
      d[o + 10] = head;
      d[o + 11] = dih;
      d[o + 12] = tint[0];
      d[o + 13] = tint[1];
      d[o + 14] = tint[2];
      d[o + 15] = uv;
      // Avistou de perto o bastante para reconhecer
      if (see && !this.wild.seen[k] && Math.hypot(x - e[12], z - e[14]) < K[k].sees) {
        const w = (e[8] * (e[12] - x) + e[9] * (e[13] - y) + e[10] * (e[14] - z)) / (Math.hypot(e[12] - x, e[13] - y, e[14] - z) || 1);
        if (w > 0.84 && (M.seen += dt) > 0.7) this.wild.meet(k, SMALL[k].name);
      }
    };
    const W1 = [1, 1, 1];
    for (const f of this.flocks) for (const b of f.b) put(f.k, b.x, b.y, b.z, b.s, b.yaw, b.pitch, b.roll, b.fold, b.amp, b.ph, b.head, b.dih, b.tint, 0, true);
    for (const b of this.flies) put('borboleta', b.x, b.y, b.z, b.s * (0.2 + 0.8 * b.k), b.yaw, b.rest > 0 ? 0 : -0.25, 0, 0, b.amp ?? 1, b.ph, 0, b.dih ?? 0.3, W1, b.v, true);
    for (const c of this.crabs) if (c.up > 0.02) put('siri', c.x, c.y - (1 - c.up) * 0.065 * c.s, c.z, c.s, c.yaw, 0, 0, 0, clamp(c.v * 0.02, 0, 0.022), c.ph, 0, 0, W1, 0, c.up > 0.7);
    for (const b of this.g.caves?.life?.bats || []) if (b.st !== 'fora') put('morcego', b.x, b.y, b.z, b.s, b.yaw, b.pitch, b.roll, b.fold, b.amp, b.ph, 0, b.dih, b.tint, 0, true);
    for (const k in this.m) {
      const M = this.m[k];
      M.mesh.visible = M.n > 0;
      M.geo.instanceCount = M.n;
      if (!M.n) continue;
      M.ib.clearUpdateRanges();
      M.ib.addUpdateRange(0, M.n * N);
      M.ib.needsUpdate = true;
    }
    void fr;
  }
  reset() {
    this.flocks.length = this.flies.length = this.crabs.length = 0;
    this.feathers.length = 0;
    this.think = 0;
  }
}
const y0 = (W, P) => W.heightAt(P.x, P.z);
