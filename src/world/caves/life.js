// Vida das cavernas: goteiras com pontos fixos no teto, brasas, poeira de cristal, geada no ar e a colônia de morcegos.
import { FX } from '../particles.js';
import { bus } from '../../utils/events.js';
import { angDiff, clamp, damp, rnd, TAU } from '../../utils/math.js';

const CALM = { wind: 0 };
const DRIP = { ...FX.drop, ...CALM, s0: 0.03, s1: 0.034, drag: 0, a: 0.85 }, PING = { ...FX.ring, s0: 0.03, s1: 0.55, life: 0.9, a: 0.55 }, SPLAT = { tile: 'splash', s0: 0.03, s1: 0.11, life: 0.2, a: 0.5, rot: 0, wind: 0, col: [0.95, 0.98, 1] };
// Pontos de goteira por caverna e intervalo médio entre gotas
const WET = { c_mar: [9, 1.7], c_violeta: [7, 2.4], c_gelo: [4, 4.5], c_sombra: [6, 3.1] };
// Dormitórios [x, z, raio, quantos], volta do voo [x, z, raio, altura] e caminho da saída ao anoitecer, no referencial da caverna
const BATS = {
  c_mar: { roost: [[-8.6, 35.6, 1.5, 7]], orb: [-12.6, 33, 4.6, 3.6], out: [[-14, 3.5, 32], [-14, 9, 32], [-14, 17, 32], [-15, 25, 29], [-30, 33, 8], [-62, 42, -40]] },
  c_violeta: { roost: [[4.6, 49.5, 2, 9], [-6.2, 38.6, 1.6, 6]], orb: [1, 45, 7.4, 1.6], out: [[0, -0.4, 37], [-1.6, -0.6, 28], [-0.8, 0.2, 20], [1.6, 1, 12], [0, 1.9, 4], [0, 2.4, -5], [0, 9, -17], [10, 20, -46]] },
  // Saem pelo poço e se espalham por cima do templo
  c_sombra: { roost: [[-23.4, 30.4, 1.5, 6], [-33.2, 40.2, 1.4, 5]], orb: [-27.4, 35.6, 5.4, -2.3], out: [[-28, -2.4, 36], [-28, 3, 36], [-28, 10, 36], [-28.4, 15, 37], [-34, 22, 46], [-52, 30, 84]] },
};
const LEAVE = 18.3, BACK = 5.1;

export class CaveLife {
  constructor(g, caves) {
    this.g = g;
    this.caves = caves;
    this.bats = [];
    this.spots = [];
    this.falls = [];
    this.id = null;
    this.t = 0;
    this.pop = 3;
    for (const k of ['mine', 'treeFall', 'clank', 'rockBreak']) bus.on(k, (e) => e.x !== undefined && this.scare(e.x, e.z, 13));
  }
  // Teto acima do ponto, lido direto na malha: vale mesmo sem a física por perto
  ceil(c, x, y, z) {
    const P = c.pos, I = c.ix;
    let best = Infinity;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3, ax = P[a] - x, az = P[a + 2] - z, bx = P[b] - x, bz = P[b + 2] - z, cx = P[d] - x, cz = P[d + 2] - z;
      const u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx;
      if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
      const s = u + v + w;
      if (Math.abs(s) < 1e-9) continue;
      const h = (u * P[a + 1] + v * P[b + 1] + w * P[d + 1]) / s;
      if (h > y && h < best) best = h;
    }
    return best;
  }

  // ---- Morcegos ----
  settle(c) {
    this.id = c?.id || null;
    this.bats.length = this.spots.length = this.falls.length = 0;
    const B = c && BATS[c.id];
    if (!B) return;
    const out = this.away(this.g.time.h);
    for (const [lx, lz, r, n] of B.roost) for (let i = 0; i < n; i++) {
      const a = rnd(TAU), d = Math.sqrt(Math.random()) * r, [x, , z] = c.world(lx + Math.cos(a) * d, lz + Math.sin(a) * d), f = c.floorAt(x, z);
      if (f === null) continue;
      const y = this.ceil(c, x, f + 1.2, z), s = rnd(0.85, 1.15);
      if (!(y < f + 14)) continue;
      const hx = x, hy = y - 0.082 * s, hz = z;
      this.bats.push({ hx, hy, hz, x: hx, y: hy, z: hz, vx: 0, vy: 0, vz: 0, s, yaw: rnd(TAU), hyaw: rnd(TAU), pitch: Math.PI / 2, roll: 0, fold: 1, amp: 0, ph: rnd(TAU), dih: 0, st: out ? 'fora' : 'dorme', t: 0, T: 0, k: rnd(TAU), dir: Math.random() < 0.5 ? 1 : -1, r: rnd(0.55, 1.1), oh: rnd(-0.9, 1.3), off: rnd(-0.22, 0.22), tint: [rnd(0.8, 1.15), rnd(0.8, 1.05), rnd(0.8, 1)] });
    }
  }
  away(h) {
    return h > LEAVE && h < 24 || h < BACK;
  }
  scare(x, z, r) {
    for (const b of this.bats) if (b.st === 'dorme' && Math.hypot(b.x - x, b.z - z) < r) this.wake(b, rnd(0.02, 0.7), rnd(13, 26));
  }
  wake(b, delay, T) {
    b.st = 'susto';
    b.t = -delay;
    b.T = T;
  }
  bat(c, b, dt) {
    const B = BATS[c.id], h = this.g.time.h;
    b.t += dt;
    if (b.st === 'fora') {
      if (!this.away(h + b.off)) {
        // Amanheceu: entra pelo mesmo caminho
        b.st = 'chega';
        b.i = B.out.length - 1;
        const [x, y, z] = B.out[b.i], w = c.world(x + rnd(-3, 3), z + rnd(-3, 3));
        b.x = w[0];
        b.y = c.d.y + y;
        b.z = w[2];
      }
      return;
    }
    if (b.st === 'dorme') {
      b.fold = damp(b.fold, 1, 9, dt);
      b.amp = damp(b.amp, 0, 8, dt);
      b.pitch = damp(b.pitch, Math.PI / 2, 10, dt);
      b.roll = 0.05 * Math.sin(this.t * 0.7 + b.k);
      b.yaw = b.hyaw + 0.12 * Math.sin(this.t * 0.31 + b.k);
      if (this.away(h + b.off)) {
        b.st = 'sai';
        b.i = 0;
        b.t = 0;
      }
      return;
    }
    if (b.t < 0) return;
    // Alvo conforme o que está fazendo
    let tx, ty, tz, sp = 5.6;
    if (b.st === 'susto') {
      const [ox, oz, or, oy] = B.orb, w = c.world(ox, oz);
      b.k += (b.dir * dt * 5.4) / (or * b.r);
      tx = w[0] + Math.cos(b.k) * or * b.r;
      ty = c.d.y + oy + b.oh + 0.5 * Math.sin(this.t * 1.3 + b.ph);
      tz = w[2] + Math.sin(b.k) * or * b.r;
      if (b.t > b.T) b.st = this.away(h + b.off) ? 'sai' : 'volta', (b.i = 0);
    } else if (b.st === 'volta') {
      tx = b.hx;
      ty = b.hy - 0.05;
      tz = b.hz;
      const d = Math.hypot(tx - b.x, ty - b.y, tz - b.z);
      sp = clamp(d * 3, 1.2, 5.2);
      if (d < 0.16) {
        b.x = b.hx;
        b.y = b.hy;
        b.z = b.hz;
        b.vx = b.vy = b.vz = 0;
        b.st = 'dorme';
        return;
      }
    } else {
      const [x, y, z] = B.out[b.i], w = c.world(x, z);
      tx = w[0];
      ty = c.d.y + y + 0.35 * Math.sin(b.ph * 3);
      tz = w[2];
      sp = 7;
      if (Math.hypot(tx - b.x, ty - b.y, tz - b.z) < 1.5) {
        b.i += b.st === 'sai' ? 1 : -1;
        if (b.i >= B.out.length) {
          b.st = 'fora';
          return;
        }
        if (b.i < 0) b.st = 'volta';
      }
    }
    const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, l = Math.hypot(dx, dy, dz) || 1, near = b.st === 'volta' ? clamp(l * 0.5) : 1, T = this.t + b.ph * 7;
    // Voo picado: guinadas curtas em volta da rota
    const jx = Math.sin(T * 5.3) + 0.6 * Math.sin(T * 9.1), jy = 0.8 * Math.sin(T * 6.7 + 1) + 0.5 * Math.cos(T * 11), jz = Math.cos(T * 4.7) + 0.6 * Math.cos(T * 8.3);
    b.vx = damp(b.vx, (dx / l) * sp + jx * 1.25 * near, 5, dt);
    b.vy = damp(b.vy, (dy / l) * sp + jy * 1.0 * near, 6, dt);
    b.vz = damp(b.vz, (dz / l) * sp + jz * 1.25 * near, 5, dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const hv = Math.hypot(b.vx, b.vz), yw = Math.atan2(b.vx, b.vz), turn = angDiff(b.yaw, yw);
    b.yaw += turn * Math.min(1, dt * 9);
    b.roll = damp(b.roll, clamp(-turn * 1.6, -0.9, 0.9), 8, dt);
    b.pitch = damp(b.pitch, clamp(-Math.atan2(b.vy, Math.max(hv, 1.5)) * 0.8, -0.9, 0.9), 8, dt);
    b.fold = damp(b.fold, 0, 12, dt);
    b.amp = damp(b.amp, 0.85, 9, dt);
    b.dih = 0.12;
    b.ph = (b.ph + dt * TAU * (8.2 + 1.5 * Math.sin(b.k))) % (TAU * 64);
  }

  // ---- Goteiras ----
  drips(c, dt) {
    const g = this.g, p = g.player.ctrl.pos, W = WET[c.id];
    if (W && this.spots.length < Math.round(W[0] * (0.6 + 0.4 * g.parts.k))) {
      const a = rnd(TAU), d = 1.5 + Math.sqrt(Math.random()) * 10, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, f = c.floorAt(x, z);
      if (f !== null && Math.abs(f - p.y) < 6) {
        const wl = this.caves.waterAt(x, z, true), wet = wl !== null && wl > f, y = wet ? wl : c.pool?.ice && Math.hypot(x - c.pool.x, z - c.pool.z) < c.pool.r ? Math.max(f, c.pool.y) : f, h = g.phys.cast(x, y + 0.5, z, 0, 1, 0, 13);
        if (h && h.info?.type === 'cave' && h.d > 1.3 && h.ny < -0.2) this.spots.push({ x, z, y, wet, H: h.d + 0.47, t: rnd(0.2, W[1]), T: W[1] * rnd(0.55, 1.6) });
      }
    }
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const s = this.spots[i];
      if (Math.hypot(s.x - p.x, s.z - p.z) > 14.5) {
        this.spots.splice(i, 1);
        continue;
      }
      if ((s.t -= dt) > 0) continue;
      s.t = s.T * rnd(0.85, 1.2);
      const T = Math.sqrt((2 * s.H) / 9.8);
      g.parts.spawn(s.x, s.y + s.H, s.z, 0, 0, 0, { ...DRIP, life: T });
      this.falls.push({ s, t: T });
    }
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      if ((f.t -= dt) > 0) continue;
      this.falls.splice(i, 1);
      const { x, y, z, wet, H } = f.s;
      if (wet) g.parts.spawn(x, y + 0.02, z, 0, 0, 0, PING);
      else g.parts.spawn(x, y + 0.05, z, 0, 0, 0, SPLAT);
      bus.emit('drip', { x, y, z, water: wet, h: H });
    }
  }
  // Poeira e brasas no ar
  air(c, dt) {
    const g = this.g, P = g.parts, k = P.k, p = g.player.ctrl.pos, e = (n, r, f) => g.amb.every(n, r, dt, f);
    if (c.lava) {
      const L = c.lava.pts, at = () => {
        const i = 1 + ((Math.random() * (L.length - 1)) | 0), t = Math.random(), s = rnd(-0.7, 0.7) * c.lava.r;
        return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t + s, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t + s];
      }, far = Math.hypot(L[2][0] - p.x, L[2][1] - p.z) > 34;
      if (!far) {
        e('cbrasa', 15 * k, () => {
          const [x, z] = at();
          P.spawn(x, c.lava.y + 0.1, z, rnd(-0.5, 0.5), rnd(0.7, 2.6), rnd(-0.5, 0.5), { ...FX.ember, ...CALM, s0: rnd(0.02, 0.045), life: rnd(1.8, 3.6) });
        });
        // Bolha que estoura na lava
        if ((this.pop -= dt) <= 0) {
          this.pop = rnd(1.4, 4.2);
          const [x, z] = at();
          P.burst(9, x, c.lava.y + 0.1, z, 0.22, 1.1, 3.4, { ...FX.ember, ...CALM, s0: 0.05, g: 6, life: 0.9 });
          bus.emit('lavaPop', { x, y: c.lava.y, z });
        }
      }
    }
    if (c.d.look.kind === 1) e('cmote', 9 * k, () => {
      const l = c.m.glow[(Math.random() * c.m.glow.length) | 0], [x, , z] = c.world(l.x, l.z);
      if (Math.hypot(x - p.x, z - p.z) > 20) return;
      const a = rnd(TAU), d = rnd(0.3, 1 + l.s), q = Math.max(...l.c);
      P.spawn(x + Math.cos(a) * d, c.d.y + l.f + rnd(0.1, 0.6 + l.s), z + Math.sin(a) * d, rnd(-0.12, 0.12), rnd(0.03, 0.22), rnd(-0.12, 0.12), { ...FX.mote, ...CALM, s0: rnd(0.014, 0.036), col: l.c.map((v) => v / q) });
    });
    if (c.d.look.kind === 2) e('cgeada', 9 * k, () => {
      const a = rnd(TAU), d = rnd(1, 8);
      P.spawn(p.x + Math.cos(a) * d, p.y + rnd(0.3, 3.4), p.z + Math.sin(a) * d, rnd(-0.12, 0.12), -0.12, rnd(-0.12, 0.12), { tile: 'spark', s0: 0.011, s1: 0.009, life: 3.4, drag: 0.3, add: 2.2, g: 0.03, wind: 0, col: [0.66, 0.88, 1] });
    });
    // Ciscos que só aparecem dentro da coluna de sol
    const S = c.d.shafts?.[0], day = 1 - clamp(g.sky.night || 0);
    if (S && day > 0.4) e('cpo', 7 * k * day, () => {
      const a = rnd(TAU), d = Math.sqrt(Math.random()) * S.r, [x, , z] = c.world(S.x + Math.cos(a) * d, S.z + Math.sin(a) * d);
      if (Math.hypot(x - p.x, z - p.z) < 26) P.spawn(x, c.d.y + rnd(0.4, 7), z, rnd(-0.1, 0.1), rnd(-0.12, 0.05), rnd(-0.1, 0.1), { ...FX.mote, ...CALM, s0: 0.018, s1: 0.016, add: 1.2, col: [1, 0.95, 0.75] });
    });
  }

  update(dt) {
    const c = this.caves.cur, g = this.g, k = g.player.ctrl, p = k.pos;
    this.t += dt;
    if (c?.id !== this.id && (!c || Math.hypot(c.d.x - p.x, c.d.z - p.z) < 190)) this.settle(c);
    // Outra caverna virou a mais próxima, mas ainda longe: os bichos daqui esperam a volta do jogador
    if (!c || c.id !== this.id) return;
    if (this.bats.length) {
      const r = (k.low ? 3 : 5.5) + (k.speed > 4.6 ? 3 : 0) + (g.equip.lit ? 2.5 : 0);
      for (const b of this.bats) {
        if (b.st === 'dorme' && k.inCave && Math.hypot(b.x - p.x, b.z - p.z) < r) {
          // Um acorda, os vizinhos vão junto
          for (const q of this.bats) if (q.st === 'dorme' && Math.hypot(q.hx - b.hx, q.hz - b.hz) < 3.2) this.wake(q, rnd(0, 0.8), rnd(14, 27));
          bus.emit('bat', { k: 'susto', x: b.x, y: b.y, z: b.z });
        }
        this.bat(c, b, dt);
      }
      // Guincho esporádico de quem está no ar
      if ((this.sq = (this.sq ?? 1) - dt) <= 0) {
        this.sq = rnd(0.5, 1.6);
        const v = this.bats.filter((b) => b.st !== 'dorme' && b.st !== 'fora' && b.t > 0);
        if (v.length) {
          const b = v[(Math.random() * v.length) | 0];
          bus.emit('bat', { k: 'voa', x: b.x, y: b.y, z: b.z, n: v.length });
        }
      }
    }
    if (k.inCave && !g.lite) {
      this.drips(c, dt);
      this.air(c, dt);
    }
  }
}
