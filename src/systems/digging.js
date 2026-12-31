// Cavar: barro perto de água doce e lama, areia na praia e no deserto, pedra no cascalho. O buraco fica no chão, esgota e se fecha com o tempo.
import { Geo, srgb } from '../utils/geo.js';
import { gnoise2 } from '../utils/noise.js';
import { LAYER as L } from '../render/layers.js';
import { cast } from '../render/shadows.js';
import { Inst } from '../world/vegetation.js';
import { vegMat } from '../world/veg-material.js';
import { Vector4 } from 'three';
import { roll } from './inventory.js';
import { bus } from '../utils/events.js';
import { clamp, list, num, rnd } from '../utils/math.js';
import { ITEMS } from './items.js';

const MAX = 64, VEZES = 4, FECHA = 48, PERTO = 0.95; // buracos na ilha, cavadas por buraco, horas até o chão se fechar, raio de um buraco
// O que sai de cada chão. cor: terra que voa e fica em volta
const SOLO = {
  barro: { id: 'barro', cor: [0.24, 0.145, 0.09], tom: srgb(0x7d5238), fundo: srgb(0x3a241a) },
  areia: { id: 'areia', cor: [0.62, 0.52, 0.34], tom: srgb(0xcbb381), fundo: srgb(0x8b744c) },
  pedra: { id: 'pedra', cor: [0.36, 0.34, 0.31], tom: srgb(0x8f897f), fundo: srgb(0x4a453e) },
  terra: { cor: [0.20, 0.13, 0.08], tom: srgb(0x6b4a33), fundo: srgb(0x33221a) },
};
const DURO = { rock: 'Pedra maciça: aqui é serviço de picareta.', ice: 'O gelo não cede à pá.', snow: 'Só neve por aqui.', wood: 'Não dá para cavar o piso.', metal: 'Não dá para cavar o piso.' };

// Cova rasa: beiço de terra revirada em volta e o fundo escuro. O chão de verdade não afunda; a sombra pintada dá a fundura
function cova(q) {
  const g = new Geo(), n = 20, R = [0.03, 0.19, 0.30, 0.37, 0.46, 0.60], H = [0.012, 0.014, 0.030, 0.088, 0.066, -0.035], A = [0.16, 0.20, 0.42, 1, 0.92, 0.7];
  const P = R.map((r, j) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = 1 + 0.24 * gnoise2(c * 1.4 + 3, s * 1.4 + j * 0.2, 71) * Math.min(1, j / 2), alto = j > 2 && j < 5 ? 1 + 0.75 * gnoise2(c * 2.6 + 7, s * 2.6 + 1, 72) + (s < 0 ? 0.35 : -0.15) : 1;
    return [c * r * w, H[j] * alto, s * r * w];
  }));
  const id = P.map((V, j) => V.map((p, i) => {
    const a = V[(i + n - 1) % n], b = V[(i + 1) % n], d = P[Math.max(0, j - 1)][i], e = P[Math.min(R.length - 1, j + 1)][i], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
    const m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) * (m[1] < 0 ? -1 : 1) || 1;
    g.set(j < 3 ? q.fundo : q.tom, L.ARGILA, 1);
    return g.v(...p, m[0] / l, m[1] / l, m[2] / l, p[0] * 1.6, p[2] * 1.6, A[j]);
  }));
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = id[j][i], b = id[j][(i + 1) % n], c = id[j + 1][(i + 1) % n], d = id[j + 1][i];
    g.tri(a, b, c);
    g.tri(a, c, d);
  }
  for (let i = 1; i < n - 1; i++) g.tri(id[0][0], id[0][i + 1], id[0][i]);
  // Torrões soltos na beirada
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.40 + 0.20 * ((i * 0.37) % 1), s = 0.018 + 0.022 * ((i * 0.61) % 1);
    g.set(q.tom, L.ARGILA, 1).push(Math.cos(a) * r, 0.04 - r * 0.02, Math.sin(a) * r, i, i * 2, 0).ball(s * 1.2, s, s, 6, 4, (d) => 1 + 0.3 * gnoise2(d[0] * 3 + i, d[2] * 3 + d[1], 73), { us: 1 }).pop();
  }
  return g.build();
}

export class Cava {
  constructor(g) {
    this.g = g;
    this.L = []; // { x, z, y, a, k: solo, n: cavadas, t: horas }
    this.inst = {};
    this.sujo = true;
    this.q = { x: 1e9 };
  }
  // Que solo é este ponto
  solo(x, z) {
    const w = this.g.world, s = w.surfaceAt(x, z), h = w.heightAt(x, z);
    if (DURO[s]) return { err: DURO[s] };
    if (s === 'mud') return { k: 'barro' };
    // Beira de rio e lago: a terra encharcada é barro. O mar não conta
    if (s !== 'sand' || h > 3) for (let i = 0; i < 12; i++) {
      const a = i * 0.5236, r = i % 2 ? 4 : 8, l = w.waterLevel(x + Math.sin(a) * r, z + Math.cos(a) * r);
      if (l > 0.6 && l < h + 0.4 && h - l < 2.6) return { k: 'barro' };
    }
    return { k: s === 'sand' ? 'areia' : s === 'gravel' ? 'pedra' : 'terra' };
  }
  // Ponto à frente do corpo: o buraco começado que estiver ali ou um lugar novo
  lugar() {
    const g = this.g, c = g.player.ctrl, w = g.world, y = c.yaw;
    let x = c.pos.x + Math.sin(y) * 0.95, z = c.pos.z + Math.cos(y) * 0.95, b = null, d0 = PERTO;
    if (c.inCave) return { err: 'O chão da caverna é pedra pura.' };
    for (const q of this.L) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < d0) d0 = d, b = q;
    }
    if (b) x = b.x, z = b.z;
    if (b && b.n >= VEZES) return { err: 'Este buraco já deu o que tinha. Cave um passo ao lado.', b };
    const h = w.heightAt(x, z), l = w.waterLevel(x, z), s = this.solo(x, z);
    if (s.err) return s;
    if (l > h + 0.35) return { err: 'Fundo demais para cavar.' };
    if (w.slopeAt(x, z, 0.8) > 0.6) return { err: 'Terreno inclinado demais.' };
    if (c.pos.y > h + 0.8 || g.build.blocks(x, z, 0.45)) return { err: 'Algo está no caminho.' };
    if (g.farm.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) return { err: 'Isso estragaria o canteiro.' };
    let bate = false;
    g.veg.treesNear(x, z, 2, (t, d) => (bate ||= g.veg.tst[t] !== 1 && d < (g.veg.treeRadius(t) + 0.35) ** 2));
    g.veg.rocksNear(x, z, 3, (k, d) => (bate ||= !g.veg.rst[k] && d < (g.veg.rs[k] + 0.2) ** 2));
    if (bate) return { err: 'Raiz ou pedra no caminho.' };
    return { x, z, y: h, k: s.k, b };
  }
  // Uma cavada: pow 0 = com as mãos
  cava(o, pow = 0) {
    const g = this.g, S = SOLO[o.k], y = o.y;
    let b = o.b;
    if (!b) {
      if (this.L.length >= MAX) this.tapa(this.L[0]);
      b = { id: 'v' + (this.uid = (this.uid || 0) + 1), x: o.x, z: o.z, y, a: rnd(0, 6.28), k: o.k, n: 0, t: 0 };
      this.L.push(b);
      g.zones.add(b.id, b.x, b.z, 0.5);
    }
    b.n++;
    b.t = 0;
    this.sujo = true;
    const cy = g.player.ctrl.yaw, m = pow ? 1 : 0.55;
    for (let i = 0; i < 4; i++) g.parts.dust(o.x + rnd(-0.2, 0.2), y + 0.1, o.z + rnd(-0.2, 0.2), S.cor, 0.6 * m);
    g.parts.chips(o.x, y + 0.06, o.z, -Math.sin(cy), -Math.cos(cy), S.cor, pow ? 14 : 6, y);
    const n = pow ? Math.round(rnd(3, 4.4) * pow) : roll(1, 2);
    if (S.id) g.res.give(S.id, n, o.x, y, o.z);
    // Minhoca na terra comum e no barro; concha enterrada na praia
    if (o.k !== 'areia' && o.k !== 'pedra' && Math.random() < (o.k === 'terra' ? 0.45 : 0.18)) g.res.give('isca', 1, o.x, y, o.z);
    if (o.k === 'areia' && y < 4 && Math.random() < 0.12) g.res.give('concha', 1, o.x, y, o.z);
    if (!S.id && (this.dica || -1e9) < g.t - 25) {
      this.dica = g.t;
      bus.emit('toast', { t: 'Terra comum. O barro fica na lama e na beira de rio e lago; a areia, na praia e no deserto.', k: 'info' });
    }
    bus.emit('dig', { x: o.x, y, z: o.z, k: o.k, pow });
  }
  tapa(b) {
    this.L.splice(this.L.indexOf(b), 1);
    this.g.zones.remove(b.id);
    this.sujo = true;
  }
  // Sem pá, dá para tirar barro com as mãos
  provide(p, add) {
    const g = this.g, c = g.player.ctrl, t = g.held?.tool;
    if (t?.kind === 'shovel' || c.inCave || c.swim || g.fish.state || g.build.mode) return;
    const q = this.q;
    if (Math.hypot(q.x - p.x, q.z - p.z) > 0.35 || Math.abs(q.yaw - c.yaw) > 0.3 || q.n !== this.L.length) {
      Object.assign(q, { x: p.x, z: p.z, yaw: c.yaw, n: this.L.length, o: this.lugar() });
    }
    const o = q.o;
    if (o.err || o.k !== 'barro' || (o.b && o.b.n >= VEZES)) return;
    const pa = g.inv.s.some((s) => s && ITEMS[s.id].tool?.kind === 'shovel');
    add({ x: o.x, y: o.y + 0.3, z: o.z, r: 1.9, pr: -0.7, item: 'barro', text: pa ? 'Cavar barro com a pá' : 'Tirar barro com as mãos', clip: pa ? undefined : 'forage', seq: pa ? 0 : 1, fn: () => {
      if (pa) return g.equip.arma('shovel') && g.equip.cava();
      const v = this.lugar();
      q.x = 1e9;
      if (v.err) return bus.emit('toast', { t: v.err, k: 'warn' });
      this.cava(v);
    } });
  }
  info() {
    const o = this.lugar();
    return o.err ? null : o.k;
  }
  update(dt, hours) {
    const g = this.g, c = g.player.ctrl.pos;
    if (hours > 0) for (let i = this.L.length - 1; i >= 0; i--) {
      const b = this.L[i];
      // Chuva fecha mais depressa; na areia o vento faz o serviço
      b.t += hours * (1 + g.weather.rain * 2) * (b.k === 'areia' ? 1.8 : 1);
      if (b.t > FECHA) this.tapa(b);
    }
    this.r = (this.r || 0) - dt;
    if (this.r > 0 && !this.sujo) return;
    this.r = 1.1;
    this.sujo = false;
    for (const k in this.inst) this.inst[k].begin();
    for (const b of this.L) if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 < 4900) {
      // Cresce a cada cavada e, no fim da vida, o chão vai engolindo
      const some = clamp((FECHA - b.t) / (FECHA * 0.35)), s = (0.62 + 0.14 * b.n) * (0.45 + 0.55 * some);
      this.malha(b.k).add(b.x, b.y - 0.05 * (1 - some), b.z, s, b.a, 0.5, 0, 0);
    }
    for (const k in this.inst) this.inst[k].end();
  }
  malha(k) {
    if (this.inst[k]) return this.inst[k];
    const i = (this.inst[k] = new Inst(cova(SOLO[k]), (this.mat ??= vegMat({ name: 'cova', uniforms: { uLod: { value: new Vector4(-2, -1, 60, 70) } } })), MAX));
    cast(i.mesh, false, false);
    this.g.scene.add(i.mesh);
    return i;
  }
  save() {
    const r = (v) => +v.toFixed(2);
    return this.L.map((b) => [r(b.x), r(b.z), r(b.a), b.k, b.n, r(b.t)]);
  }
  load(l) {
    for (const b of [...this.L]) this.tapa(b);
    for (const [x, z, a, k, n, t] of list(l, Array.isArray).slice(-MAX)) {
      if (![x, z].every((v) => Math.abs(v) < 3000) || !SOLO[k]) continue;
      const b = { id: 'v' + (this.uid = (this.uid || 0) + 1), x, z, y: this.g.world.heightAt(x, z), a: num(a), k, n: num(n, 1, 1, VEZES), t: num(t, 0, 0, FECHA) };
      this.L.push(b);
      this.g.zones.add(b.id, x, z, 0.5);
    }
    this.sujo = true;
  }
}
