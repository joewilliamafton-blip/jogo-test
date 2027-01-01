// Luzes pontuais dinâmicas: junta fogueiras, tocha, lava, cristais e escolhe as quatro mais importantes para o shader.
import { U } from './uniforms.js';
import { ROCKS, SPECIES } from '../world/tree-models.js';
import { clamp, smoothstep } from '../utils/math.js';

export class Lights {
  constructor(g) {
    this.g = g;
    this.near = [];
    this.t = 0;
    this.extra = []; // luzes fixas de cavernas e pontos de interesse
    this.film = null; // cena dentro do avião: só estas luzes valem
  }
  // Fontes fixas do cenário ao redor (refeitas duas vezes por segundo)
  scan(p) {
    const g = this.g, l = (this.near = []), v = g.veg;
    const cave = g.player.ctrl.inCave ? 1 : 0;
    v.rocksNear(p.x, p.z, 26, (k) => {
      const r = ROCKS[v.rk[k]];
      if (r.crystal && !v.rst[k] && v.rcv[k] === cave) l.push({ x: v.rx[k], y: v.ry[k] + 1.1 * v.rs[k], z: v.rz[k], r: 7 + 4 * v.rs[k], c: [1.15 * v.rs[k], 0.42 * v.rs[k], 2.2 * v.rs[k]], amb: cave ? 0 : 1 });
    });
    if (!cave) {
      v.treesNear(p.x, p.z, 24, (t) => {
        const s = SPECIES[v.tk[t]];
        if (s.id === 'lumina' && !v.tst[t]) l.push({ x: v.tx[t], y: v.ty[t] + s.h * v.ts[t] * 0.55, z: v.tz[t], r: 11, c: [0.7, 0.45, 1.7], amb: 1 });
      });
      let n = 0;
      for (const q of g.water.lavaPts) {
        const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
        if (d < 60 * 60 && n < 12) {
          n++;
          l.push({ x: q.x, y: q.y + 1.6, z: q.z, r: 26, c: [7.5, 2.3, 0.4], lava: 1 });
        }
      }
    }
    for (const e of this.extra) if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 < 70 * 70) l.push(e);
  }
  // Claridade das luzes ativas num ponto (a pupila se ajusta a ela)
  at(x, y, z) {
    let e = 0;
    for (let i = 0; i < U.uPN.value; i++) {
      const L = U.uPL.value[i], c = U.uPC.value[i], l2 = (L.x - x) ** 2 + (L.y - y) ** 2 + (L.z - z) ** 2, w = clamp(1 - l2 / (L.w * L.w));
      e += ((c.x * 0.3 + c.y * 0.6 + c.z * 0.1) * w * w) / (1 + l2 * 0.35);
    }
    return e;
  }
  update(dt, cam) {
    const g = this.g, p = g.player.ctrl.pos, all = [], dayK = 1 - g.sky.day * 0.75;
    if (this.film) {
      const L = this.film.filter((s) => Math.max(...s.c) > 0.004).slice(0, 4);
      L.forEach((s, i) => {
        U.uPL.value[i].set(s.x, s.y, s.z, s.r);
        U.uPC.value[i].set(...s.c);
      });
      U.uPN.value = L.length;
      return;
    }
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.5;
      this.scan(p);
    }
    const put = (s, k = 1) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y - 1, s.z - p.z), dc = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z), m = Math.max(...s.c) * k;
      if (dc > 85 || !(m > 0.004)) return; // luz apagada: além de inútil, dividiria zero por zero
      all.push({ s, k, w: (m * s.r) / (6 + Math.min(d, dc) ** 2) });
    };
    for (const s of this.near) put(s, s.amb ? dayK : s.lava ? 0.85 + 0.15 * Math.sin(g.t * 1.7 + s.x) : 1);
    for (const s of g.build.lights || []) put(s);
    if (g.equip.light) put(g.equip.light, 1);
    if (g.fogo?.light) put(g.fogo.light, 1);
    for (const s of g.veic?.luzes || []) put(s, dayK);
    if (g.weather.boltLight) put(g.weather.boltLight);
    for (const s of g.flashes) put(s, clamp(s.t / s.T));
    all.sort((a, b) => b.w - a.w);
    const n = Math.min(4, all.length), lim = all[4]?.w || 0;
    for (let i = 0; i < n; i++) {
      const { s, k, w } = all[i], f = k * smoothstep(0, 0.35, (w - lim) / w); // apaga suavemente quem está no limite
      U.uPL.value[i].set(s.x, s.y, s.z, s.r);
      U.uPC.value[i].set(s.c[0] * f, s.c[1] * f, s.c[2] * f);
    }
    U.uPN.value = n;
  }
}
