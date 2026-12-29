// Agricultura: canteiros arados, plantio, rega, crescimento por luz, água e clima, animais e colheita.
import { Geo, srgb, xf } from '../utils/geo.js';
import { Rng } from '../utils/noise.js';
import { LAYER } from '../render/layers.js';
import { Inst } from '../world/vegetation.js';
import { crossed, strip, card, leafy, wood } from '../world/tree-models.js';
import { vegMat } from '../world/veg-material.js';
import { cast } from '../render/shadows.js';
import { ITEM_GEO } from './item-models.js';
import { CROPS, STAGES, ITEMS } from './items.js';
import { roll } from './inventory.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, list, num, rnd, smoothstep } from '../utils/math.js';
import { Vector4 } from 'three';

const HS = 0.52, GAP = 1.16, MAX = 48;
const SOIL = { grass: 1, forest: 1.05, dirt: 1, mud: 1.1, ash: 1.15, gravel: 0, rock: 0, sand: 0, snow: 0, ice: 0, water: 0 };
const STEM = srgb(0x5f7a35);

// ---- Modelos: folhagem crescendo e versão carregada de frutos ----
const put = (g, id, x, y, z, rx, ry, rz, s) => g.add(ITEM_GEO[id](), xf(x, y, z, rx, ry, rz, s));
const MODELS = {
  batata(g, r, ripe) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, q = i ? 0.17 : 0;
      card(g, r, [Math.cos(a) * q, 0.30 + r.next() * 0.16, Math.sin(a) * q], [Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6], 0.46, 'potato', [0, 0.12, 0], 0.42, { flex: 0.8 });
    }
    if (ripe) for (let i = 0; i < 4; i++) put(g, 'batata', Math.cos(i * 1.7) * 0.2, 0.015, Math.sin(i * 1.7) * 0.2, 0, i, 0.4, 0.85);
  },
  cenoura(g, r, ripe) {
    for (const [x, z] of [[-0.2, -0.17], [0.2, -0.15], [-0.17, 0.19], [0.19, 0.2], [0, 0]]) {
      for (let k = 0; k < 2; k++) {
        const c = crossed('carrot', 0.30, 0.42, 1, { flex: 1 })(0);
        g.add(c, xf(x, 0, z, 0, k * 1.57 + x * 9, 0));
      }
      if (ripe) g.set(srgb(0xe07b25), LAYER.SMOOTH, 0.7).push(x, -0.035, z).lathe([[0.001, 0.082, 0.8], [0.02, 0.078, 1], [0.031, 0.06, 1], [0.030, 0.0, 0.6]], 9, { us: 1, vs: 6 }).pop();
    }
  },
  milho(g, r, ripe) {
    for (const [x, z] of [[-0.2, -0.18], [0.21, -0.12], [0.02, 0.22]]) {
      const H = 1.75 + r.next() * 0.25, lx = r.range(-0.05, 0.05), lz = r.range(-0.05, 0.05);
      g.set(srgb(0x7d9a4c), LAYER.SMOOTH, 0.8, 0.25).tube([[x, -0.04, z], [x + lx * 0.5, H * 0.5, z + lz * 0.5], [x + lx, H, z + lz]], [0.019, 0.015, 0.008], 6, { us: 1, vs: 8 });
      for (let i = 0; i < 7; i++) {
        const t = 0.12 + i * 0.12, a = i * Math.PI + r.range(-0.4, 0.4) + x * 8;
        strip(g, r, [x + lx * t, H * t, z + lz * t], a, 1.05 - i * 0.02, 0.62 - Math.abs(i - 3) * 0.05, 0.10, 'corn', { droop: 2.0, seg: 5, fold: 0.18, flex: 0.9, ao0: 0.6 });
      }
      const T = crossed('tassel', 0.22, 0.34, 2, { flex: 0.6 })(0);
      g.add(T, xf(x + lx, H - 0.05, z + lz));
      if (ripe) for (let i = 0; i < 2; i++) {
        const a = i * 2.6 + x * 7, y = H * (0.42 + i * 0.13);
        g.push(x + Math.cos(a) * 0.045, y, z + Math.sin(a) * 0.045, 0, -a, -0.42);
        g.set(srgb(0xe7bd3a), LAYER.SCALE, 0.5).lathe([[0.012, 0.0, 0.7], [0.026, 0.05, 1], [0.026, 0.13, 1], [0.014, 0.19, 1], [0.001, 0.2, 1]], 9, { us: 6, vs: 20 });
        g.set(srgb(0x86a54e), LAYER.LEAF, 0.8, 0.1);
        for (let k = 0; k < 3; k++) g.push(0, 0, 0, 0, k * 2.09, 0).sheet(2, 3, (u, v) => [0.030 * (1 + v * 0.5) * Math.cos((u - 0.5) * 1.6), v * 0.15, 0.030 * Math.sin((u - 0.5) * 1.6) * (1 - v * 0.6)], {}).pop();
        g.pop();
      }
    }
  },
  feijao(g, r, ripe) {
    // Estacas em tripé com ramas subindo
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.4;
      g.set(srgb(0x7a5a38), LAYER.BARK, 1).tube([[Math.cos(a) * 0.26, -0.06, Math.sin(a) * 0.26], [Math.cos(a) * 0.03, 0.98, Math.sin(a) * 0.03]], [0.012, 0.009], 5, { us: 1, vs: 6 });
      wood(g, STEM, LAYER.SMOOTH, 0.2);
      g.tube(Array.from({ length: 14 }, (_, k) => {
        const t = k / 13, w = t * 17 + i;
        return [Math.cos(a) * (0.26 - 0.23 * t) + Math.cos(w) * 0.022, t * 0.92, Math.sin(a) * (0.26 - 0.23 * t) + Math.sin(w) * 0.022];
      }), 0.0055, 4, {});
      for (let k = 0; k < 5; k++) {
        const t = 0.12 + k * 0.18, w = k * 2.2 + i;
        card(g, r, [Math.cos(a) * (0.26 - 0.23 * t) + Math.cos(w) * 0.08, t * 0.9, Math.sin(a) * (0.26 - 0.23 * t) + Math.sin(w) * 0.08], [Math.cos(w), 0.5, Math.sin(w)], 0.27, 'bean', [0, 0.45, 0], 0.4, { flex: 0.7 });
        if (ripe && k < 4) g.set(srgb(0x86a83c), LAYER.SMOOTH, 0.6).tube([0, 1, 2, 3, 4].map((q) => [Math.cos(a) * (0.26 - 0.23 * t) + Math.cos(w + 1) * (0.05 + q * 0.004), t * 0.9 - q * 0.030, Math.sin(a) * (0.26 - 0.23 * t) + Math.sin(w + 1) * (0.05 + Math.sin(q * 0.8) * 0.012)]), [0.002, 0.0075, 0.0085, 0.0072, 0.001], 5, { flat: 0.6 });
      }
    }
  },
  repolho(g, r, ripe) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, q = 0.12 + (i > 4 ? 0.05 : 0);
      card(g, r, [Math.cos(a) * q, 0.10 + (i > 4 ? 0 : 0.05), Math.sin(a) * q], [Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55], 0.36, 'cabbage', [0, 0.05, 0], 0.3, { flex: 0.15, bow: -0.35, sss: 0.6 });
    }
    if (ripe) put(g, 'repolho', 0, 0.11, 0, 0, 0, 0, 1.25);
  },
  pimenta(g, r, ripe) {
    wood(g, STEM, LAYER.SMOOTH, 0.2);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256;
      g.tube([[0, -0.04, 0], [Math.cos(a) * 0.06, 0.24, Math.sin(a) * 0.06], [Math.cos(a) * 0.18, 0.5, Math.sin(a) * 0.18]], [0.011, 0.008, 0.004], 5, {});
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 0.28 + (i / 9) * 0.34;
      card(g, r, [Math.cos(a) * 0.16, y, Math.sin(a) * 0.16], [Math.cos(a), 0.7, Math.sin(a)], 0.30, 'pepper', [0, 0.35, 0], 0.32, { flex: 0.6 });
    }
    if (ripe) for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + 0.7, y = 0.27 + (i / 9) * 0.28;
      g.set(srgb(i % 4 === 3 ? 0xe59a22 : 0xd0241a), LAYER.PLASTIC, 0.5).push(Math.cos(a) * 0.19, y, Math.sin(a) * 0.19, 0, 0, 0.2).lathe([[0.001, -0.065, 1], [0.006, -0.045, 1], [0.0115, -0.012, 1], [0.010, 0.0, 0.9], [0.002, 0.004, 0.8]], 7, {}).pop();
    }
  },
  roseta(g, r, ripe) {
    for (let i = 0; i < 12; i++) strip(g, r, [0, 0.01, 0], i * 2.4, 0.95 - (i % 3) * 0.28, 0.34 + (i % 3) * 0.05, 0.13, 'roseta', { droop: 0.7, seg: 3, fold: -0.2, flex: 0.3, sss: 1.4, ao0: 0.6 });
    if (ripe) for (const [x, y, z, s] of [[0, 0.30, 0, 1.3], [0.12, 0.2, 0.08, 1], [-0.1, 0.22, 0.09, 0.95]]) {
      wood(g, srgb(0x5a4a8a), LAYER.SMOOTH, 0.2);
      g.tube([[x * 0.2, 0, z * 0.2], [x, y, z]], [0.009, 0.006], 5, {});
      g.set([0.32, 0.85, 1.0], LAYER.PLASTIC, 0.3, 0, 2.2).push(x, y, z).ball(0.034 * s, 0.045 * s, 0.034 * s, 9, 7).pop();
    }
  },
};
const sprout = () => {
  const g = new Geo(), r = new Rng(4);
  for (const [x, z] of [[-0.18, -0.16], [0.2, -0.14], [-0.16, 0.2], [0.18, 0.18], [0.01, 0.01]]) {
    wood(g, srgb(0x9db85a), LAYER.SMOOTH, 0.3);
    g.tube([[x, -0.02, z], [x + 0.006, 0.05, z]], [0.004, 0.003], 5, {});
    for (const s of [0, Math.PI]) strip(g, r, [x, 0.048, z], s + x * 9, 0.55, 0.062, 0.030, 'long', { droop: 0.6, seg: 2, fold: 0.2, flex: 0.4, ao0: 0.9 });
  }
  return g.build();
};
const seedMounds = () => {
  const g = new Geo();
  g.set(srgb(0x4a3322), LAYER.ROCK, 1.2);
  for (const [x, z] of [[-0.18, -0.16], [0.2, -0.14], [-0.16, 0.2], [0.18, 0.18], [0.01, 0.01]]) g.push(x, -0.012, z).rock(0.055, 0.032, 0.055, 3 + x * 9, 7, { cuts: 0, rough: 0.5 }).pop();
  return g.build();
};
const dead = () => {
  const g = new Geo(), r = new Rng(9);
  for (let i = 0; i < 6; i++) card(g, r, [Math.cos(i * 2.4) * 0.14, 0.13, Math.sin(i * 2.4) * 0.14], [Math.cos(i * 2.4), 0.5, Math.sin(i * 2.4)], 0.36, 'twigs', [0, 0, 0], 0.3, { flex: 0.6, sss: 0.2, tint: [1.2, 0.95, 0.6] });
  return g.build();
};

export class Farming {
  constructor(g) {
    this.g = g;
    this.plots = [];
    this.near = null;
    this.t = 0;
    this.inst = {};
    this.mat = vegMat({ name: 'plantacao', plant: true, uniforms: { uLod: { value: new Vector4(-2, -1, 60, 70) } } });
    this.dirty = true;
  }
  mesh(key) {
    if (this.inst[key]) return this.inst[key];
    let geo;
    if (key === 'sprout') geo = sprout();
    else if (key === 'seed') geo = seedMounds();
    else if (key === 'dead') geo = dead();
    else {
      const [k, ripe] = key.split('+'), b = new Geo();
      MODELS[k](b, new Rng(31), ripe !== undefined);
      geo = b.build();
    }
    const i = (this.inst[key] = new Inst(geo, this.mat, MAX));
    cast(i.mesh, true, false);
    this.g.scene.add(i.mesh);
    return i;
  }
  stage(p) {
    if (!p.k) return p.old ? 7 : 0;
    const f = p.g / CROPS[p.k].time;
    return f >= 1 ? 6 : f < 0.10 ? 1 : f < 0.25 ? 2 : f < 0.45 ? 3 : f < 0.78 ? 4 : 5;
  }
  // Local do próximo canteiro: alinha com canteiros vizinhos
  spot() {
    const g = this.g, c = g.player.ctrl, y = c.yaw, px = c.pos.x + Math.sin(y) * 1.15, pz = c.pos.z + Math.cos(y) * 1.15;
    // Canteiro esgotado ou vazio à frente: revira a mesma terra
    let old = null, od = 0.75;
    for (const p of this.plots) {
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < od && !p.k) {
        od = d;
        old = p;
      }
    }
    if (old?.old) return { x: old.x, z: old.z, old };
    let x = px, z = pz, a = Math.round(y / 0.2618) * 0.2618, n = null, nd = 3.2;
    for (const p of this.plots) {
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < nd) {
        nd = d;
        n = p;
      }
    }
    if (n) {
      a = n.a;
      const ca = Math.cos(a), sa = Math.sin(a), dx = px - n.x, dz = pz - n.z, u = Math.round((ca * dx - sa * dz) / GAP) * GAP, v = Math.round((sa * dx + ca * dz) / GAP) * GAP;
      x = n.x + ca * u + sa * v;
      z = n.z - sa * u + ca * v;
    }
    const w = g.world, s = w.surfaceAt(x, z), h = w.heightAt(x, z);
    if (this.plots.length >= MAX) return { err: 'Você já tem canteiros demais.' };
    if (this.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 0.9)) return { err: 'Esta terra já está preparada.' };
    if (c.inCave || !(SOIL[s] > 0)) return { err: s === 'sand' ? 'Areia não segura as plantas. Procure terra ou grama.' : 'Este solo não serve para plantar.' };
    if (w.slopeAt(x, z, 0.8) > 0.42) return { err: 'Terreno inclinado demais.' };
    if (w.waterLevel(x, z) > h - 0.05) return { err: 'Encharcado demais.' };
    let hit = false;
    g.veg.treesNear(x, z, 2, (t, d) => (hit ||= g.veg.tst[t] !== 1 && d < (g.veg.treeRadius(t) + 0.6) ** 2));
    g.veg.rocksNear(x, z, 3, (k, d) => (hit ||= !g.veg.rst[k] && d < (g.veg.rs[k] + 0.4) ** 2));
    if (hit || g.build.blocks(x, z, 0.6)) return { err: 'Algo está no caminho.' };
    return { x, z, a };
  }
  till(s) {
    const g = this.g, y = g.world.heightAt(s.x, s.z);
    if (s.old) {
      s.old.old = 0;
      s.old.rich = 1;
    } else {
      const p = { id: 'c' + (this.uid = (this.uid || 0) + 1), x: s.x, z: s.z, y, a: s.a, wet: g.weather.rain > 0.1 ? 0.8 : 0.12, k: null, g: 0, dry: 0, old: 0, soil: SOIL[g.world.surfaceAt(s.x, s.z)] || 1, seed: Math.random() };
      this.plots.push(p);
      g.zones.add(p.id, p.x, p.z, 0.72);
    }
    for (let i = 0; i < 3; i++) g.parts.dust(s.x + rnd(-0.3, 0.3), y, s.z + rnd(-0.3, 0.3), [0.18, 0.11, 0.07], 0.7);
    g.parts.chips(s.x, y + 0.05, s.z, 0, 0, [0.2, 0.12, 0.07], 8, y);
    // Minhocas às vezes aparecem na terra revirada
    if (Math.random() < 0.35) g.inv.add('isca', 1);
    this.dirty = true;
    bus.emit('till', { x: s.x, y, z: s.z });
  }
  find(r, f) {
    const c = this.g.player.ctrl, cy = c.yaw;
    let b = null, bs = 1e9;
    for (const p of this.plots) {
      const dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d > r || !f(p)) continue;
      const s = d + (d < 0.4 ? 0 : Math.abs(angDiff(cy, Math.atan2(dx, dz))) * 0.8);
      if (s < bs) {
        bs = s;
        b = p;
      }
    }
    return b;
  }
  freePlot() {
    return this.find(2.1, (p) => !p.k && !p.old);
  }
  thirsty() {
    return this.find(2.2, (p) => p.wet < 0.8);
  }
  sow(p, i) {
    const g = this.g, s = g.inv.s[i], k = s && ITEMS[s.id].seed;
    if (!k || p.k) return;
    g.inv.removeAt(i, 1);
    p.k = k;
    p.g = 0;
    p.dry = 0;
    p.dead = 0;
    this.dirty = true;
    g.stats.planted++;
    bus.emit('sow', { x: p.x, y: p.y, z: p.z, k });
  }
  water(p, s) {
    if (!(s.w > 0)) return;
    s.w--;
    p.wet = Math.min(1, p.wet + 0.85);
    this.g.parts.splash(p.x, p.y, p.z, 0.15);
    this.g.inv.changed();
    this.dirty = true;
    bus.emit('water', { x: p.x, y: p.y, z: p.z });
  }
  harvest(p) {
    const g = this.g, c = CROPS[p.k];
    for (const [id, a, b] of c.out) g.res.give(id, roll(a, b + (p.soil > 1.04 ? 1 : 0)), p.x, p.y, p.z);
    if (Math.random() < 0.85) g.res.give(c.seed, roll(1, 2), p.x, p.y, p.z);
    g.parts.leaves(p.x, p.y + c.h * 0.6, p.z, 0.3, [0.16, 0.34, 0.07], 8, p.y);
    if (c.regrow) p.g = c.time - c.regrow;
    else {
      p.k = null;
      p.old = 1;
    }
    this.dirty = true;
    g.stats.harvested++;
    bus.emit('cropHarvest', { x: p.x, y: p.y, z: p.z, k: c });
  }
  info(p) {
    if (!p.k) return p.old ? 'Terra esgotada: revire com a enxada' : `Terra preparada · ${p.wet > 0.35 ? 'úmida' : 'seca'}`;
    if (p.dead) return `${CROPS[p.k].name}: secou`;
    const c = CROPS[p.k], left = Math.max(0, c.time - p.g);
    return `${c.name} · ${STAGES[this.stage(p)]} · ${p.wet > 0.55 ? 'solo úmido' : p.wet > 0.18 ? 'pede água em breve' : 'com sede'}${left > 0 ? ` · ~${Math.ceil(left)} h` : ''}`;
  }
  provide(p, add) {
    const h = this.g.held;
    for (const q of this.plots) {
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d > 5) continue;
      const st = this.stage(q), base = { x: q.x, y: q.y + 0.35, z: q.z, r: 1.9 };
      if (q.dead) add({ ...base, text: 'Limpar planta seca', clip: 'pick', pr: 0.1, fn: () => {
        q.k = null;
        q.dead = 0;
        q.old = 1;
        this.dirty = true;
        this.g.res.give('fibra', 1, q.x, q.y, q.z);
      } });
      else if (st === 6) add({ ...base, text: `Colher ${CROPS[q.k].name.toLowerCase()}`, item: CROPS[q.k].out[0][0], clip: 'forage', pr: 0.4, fn: () => this.stage(q) === 6 && this.harvest(q) });
      else if (!h?.seed && !h?.tool?.cap) add({ ...base, text: this.info(q), look: true, pr: -0.55, fn: () => bus.emit('toast', { t: this.info(q), k: 'info' }) });
    }
  }
  // Animais herbívoros procuram plantas crescidas sem cerca por perto
  bait(x, z, r) {
    let b = null, bd = r * r;
    for (const p of this.plots) {
      if (!p.k || p.dead || this.stage(p) < 3 || this.fenced(p)) continue;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return b;
  }
  // Protegido quando há cercas em pelo menos cinco dos oito lados
  fenced(p) {
    if (p.fc !== undefined && p.ft === this.g.build.stamp) return p.fc;
    const f = new Set();
    for (const b of this.g.build.list) if (b.k === 'cerca') {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < 7) f.add(Math.round((Math.atan2(b.x - p.x, b.z - p.z) / 6.283) * 8 + 8) % 8);
    }
    p.ft = this.g.build.stamp;
    return (p.fc = f.size >= 5);
  }
  nibble(p) {
    if (!p.k) return;
    p.g = Math.max(0, p.g - CROPS[p.k].time * 0.18);
    this.dirty = true;
    this.g.parts.leaves(p.x, p.y + 0.3, p.z, 0.25, [0.16, 0.34, 0.07], 5, p.y);
    bus.emit('nibble', { x: p.x, y: p.y, z: p.z });
  }

  update(dt, hours) {
    const g = this.g, W = g.weather, c = g.player.ctrl.pos, day = g.sky.day;
    for (const p of this.plots) {
      const a = this.stage(p), rain = W.rain;
      const dry = (1 / 20) * (p.k ? CROPS[p.k].water : 0.7) * (0.6 + day * 0.7 + clamp((W.temp - 26) / 12) * 0.8);
      p.wet = clamp(p.wet + hours * (rain > 0.08 ? rain * 1.6 : -dry));
      if (p.k && !p.dead) {
        const light = 0.3 + 0.7 * day, ok = smoothstep(0.02, 0.22, p.wet), cold = W.temp < 6 ? 0.1 : 1;
        p.g = Math.min(CROPS[p.k].time, p.g + hours * light * ok * p.soil * cold * 1.25);
        p.dry = p.wet < 0.04 ? p.dry + hours : Math.max(0, p.dry - hours * 2);
        if (p.dry > 22) {
          p.dead = 1;
          this.dirty = true;
          bus.emit('cropDead', { p });
        }
        if (this.stage(p) !== a) {
          this.dirty = true;
          if (this.stage(p) === 6) bus.emit('cropReady', { p, name: CROPS[p.k].name });
        }
      }
    }
    this.t -= dt;
    if (this.t > 0 && !this.dirty) return;
    this.t = 1.5;
    this.dirty = false;
    this.near = this.thirsty();
    // Solo molhado fica escuro no terreno
    const l = this.plots.filter((p) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < 6400).sort((a, b) => (a.x - c.x) ** 2 + (a.z - c.z) ** 2 - (b.x - c.x) ** 2 - (b.z - c.z) ** 2);
    g.terrain.setTilled(l.slice(0, 24).map((p) => [p.x, p.z, HS, Math.round((((p.a % 6.2832) + 6.2832) % 6.2832) * 100) + Math.min(0.95, p.wet * 0.95)]));
    for (const k in this.inst) this.inst[k].begin();
    for (const p of l) {
      if (!p.k) continue;
      const st = this.stage(p), y = p.y, f = clamp(p.g / CROPS[p.k].time);
      const o = (key, s) => this.mesh(key).add(p.x, y, p.z, s, p.a + 0.2, p.seed, 0, 0.5);
      if (p.dead) o('dead', 1);
      else if (st === 1) o('seed', 1);
      else if (st === 2) o('sprout', 0.7 + smoothstep(0.1, 0.25, f) * 0.6);
      else if (st < 6) o(p.k, st === 3 ? 0.38 + 0.2 * smoothstep(0.25, 0.45, f) : st === 4 ? 0.58 + 0.24 * smoothstep(0.45, 0.78, f) : 0.82 + 0.16 * smoothstep(0.78, 1, f));
      else o(p.k + '+1', 1);
    }
    for (const k in this.inst) this.inst[k].end();
  }
  save() {
    const r = (v) => +v.toFixed(2);
    return this.plots.map((p) => [r(p.x), r(p.z), r(p.a), r(p.wet), p.k, r(p.g), r(p.dry), p.old, p.dead || 0, p.soil]);
  }
  load(l) {
    for (const p of this.plots) this.g.zones.remove(p.id);
    this.plots = [];
    for (const [x, z, a, wet, k, gr, dry, old, d, soil] of list(l, Array.isArray)) {
      if (![x, z].every((v) => Math.abs(v) < 3000)) continue;
      const p = { id: 'c' + (this.uid = (this.uid || 0) + 1), x, z, y: this.g.world.heightAt(x, z), a: num(a), wet: num(wet, 0, 0, 1), k: CROPS[k] ? k : null, g: num(gr, 0, 0), dry: num(dry, 0, 0), old: num(old, 0, 0), dead: num(d), soil: num(soil, 1, 0.1, 3), seed: Math.random() };
      this.plots.push(p);
      this.g.zones.add(p.id, x, z, 0.72);
    }
    this.dirty = true;
  }
}
export { leafy };
