// Uso do item na mão: escolhe a ação certa para a ferramenta e o alvo, com desgaste e custo de fôlego.
import { Vector3 } from 'three';
import { ITEMS } from '../systems/items.js';
import { HOT } from '../systems/inventory.js';
import { SPECIES, ROCKS } from '../world/tree-models.js';
import { CUT } from '../systems/trees.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, damp, lerp } from '../utils/math.js';
import { FX } from '../world/particles.js';
import { FIRE, FLARE } from '../world/flames.js';

// Distância do corpo ao ponto de contato em que cada golpe rende melhor
const REACH = { axe: 0.82, pick: 0.84, log: 0.80, hoe: 0.94, shovel: 0.92 };

export class Equipment {
  constructor(g) {
    this.g = g;
    this.lit = false;
    this.flT = 0;
    this.tgt = null;
    this.tt = 0;
    this.sel = -1;
    this.wearM = {};
    this.lean = [0, 0, 0]; // inclinação da chama da tocha
  }
  // Melhor alvo para a ferramenta atual dentro do alcance
  target(kind) {
    const g = this.g, c = g.player.ctrl, p = c.pos, cy = g.player.cam.yaw + Math.PI, v = g.veg;
    let best = null, bs = 1e9;
    const test = (x, y, z, surf, max, o) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), gap = d - surf;
      if (gap > max || Math.abs(y - p.y - 0.8) > 2.2) return;
      const a = Math.atan2(dx, dz), e = Math.min(Math.abs(angDiff(cy, a)), g.player.cam.k1 > 0.5 ? 9 : Math.abs(angDiff(c.yaw, a)) + 0.15);
      if (e > 1.1 && gap > 0.5) return;
      const s = gap + e * 1.4;
      if (s < bs) {
        bs = s;
        best = { ...o, x, y, z, d, gap, a, surf };
      }
    };
    if (kind === 'axe') {
      v.treesNear(p.x, p.z, 4, (t) => {
        if (v.tst[t] === 1 || v.ts[t] < 0.45) return;
        test(v.tx[t], v.ty[t] + CUT, v.tz[t], g.trees.girth(t, Math.atan2(p.x - v.tx[t], p.z - v.tz[t])), 1.7, { type: 'tree', i: t });
      });
      for (const L of g.trees.logs) {
        if (!L.rest || L.m.position.distanceToSquared(p) > 900) continue;
        g.trees.at(L, L.y0, _a);
        g.trees.at(L, L.bare ? L.y1 : L.y1 * 1.02, _b);
        _c.subVectors(_b, _a);
        const u = clamp(((p.x - _a.x) * _c.x + (p.z - _a.z) * _c.z) / (_c.x * _c.x + _c.z * _c.z + 1e-6), 0.02, 0.98);
        test(_a.x + _c.x * u, _a.y + _c.y * u, _a.z + _c.z * u, SPECIES[L.k].r * L.sc * 0.9, 1.7, { type: 'log', L });
      }
      g.pois.alvos(p, (x, y, z, surf, o) => test(x, y, z, surf, 1.5, o));
    } else if (kind === 'pick') {
      v.rocksNear(p.x, p.z, 6, (k) => {
        if (v.rst[k]) return;
        const r = ROCKS[v.rk[k]];
        test(v.rx[k], v.ry[k] + 0.4 * v.rs[k], v.rz[k], r.r * v.rs[k] * 0.9, 1.7, { type: 'rock', i: k });
      });
    }
    return best && this.free(best) ? best : null;
  }
  // Nada no caminho: não se corta uma árvore através de outra nem de uma parede
  free(t) {
    const g = this.g, p = g.player.ctrl.pos, dy = clamp(t.y - p.y, 0.5, 1.2) - 1.1, dx = t.x - p.x, dz = t.z - p.z, l = Math.hypot(dx, dy, dz), m = l - t.surf - 0.12;
    return m < 0.05 || !g.phys.cast(p.x, p.y + 1.1, p.z, dx / l, dy / l, dz / l, m, undefined, undefined, (c) => {
      const o = g.phys.info.get(c.handle);
      return o?.type !== 'terrain' && !(o?.type === t.type && o.i === t.i);
    });
  }
  // Rótulo do botão principal conforme o contexto
  label() {
    const g = this.g, it = g.held, k = it?.tool?.kind;
    if (g.fish.state) return g.fish.label();
    if (k === 'axe') return this.tgt ? (this.tgt.type === 'log' ? 'tronco' : 'machado') : 'golpe';
    if (k === 'pick') return this.tgt ? 'picareta' : 'golpe';
    if (k === 'hoe') return 'enxada';
    if (k === 'shovel') return 'cavar';
    if (k === 'rod') return 'pesca';
    if (k === 'water') return g.farm.near ? 'regar' : 'beber';
    if (k === 'spear') return 'estocada';
    if (k === 'bow') return 'arco';
    if (k === 'veic') return 'volante';
    if (it?.food || it?.use) return 'comer';
    if (it?.seed) return 'plantar';
    return k ? 'golpe' : 'soco';
  }

  attack() {
    const g = this.g, c = g.player.ctrl, it = g.held, k = it?.tool?.kind;
    if (g.fish.state) return g.fish.primary();
    if (c.swim || c.climb || c.trepa) return;
    if (k === 'axe' || k === 'pick') {
      const t = this.target(k);
      if (t) return this.work(k, t);
    }
    if (k === 'hoe' && !g.wild?.nearest(c.pos, 3.2, g.player.cam.yaw + Math.PI, 0.8)) return this.till();
    if (k === 'shovel' && !g.wild?.nearest(c.pos, 3.2, g.player.cam.yaw + Math.PI, 0.8)) return this.cava();
    if (k === 'rod') return g.fish.cast();
    if (k === 'water') return this.pour();
    if (k === 'flare') return this.toggle();
    if (k === 'veic') return g.busy ? undefined : g.build.start(it.id, g.inv.held);
    if (it?.seed && !k) return this.plant();
    if (it && !it.tool && (it.food || it.use)) return this.consume(g.inv.sel);
    if (k === 'bow') return g.bow.begin();
    g.combat.begin();
  }
  // Põe na mão a melhor ferramenta desse tipo que houver na mochila. Devolve se conseguiu
  arma(kind) {
    const g = this.g, inv = g.inv;
    if (g.busy) return g.held?.tool?.kind === kind;
    if (g.held?.tool?.kind !== kind) {
      let b = -1;
      inv.s.forEach((s, i) => {
        const t = s && ITEMS[s.id].tool;
        if (t?.kind === kind && (b < 0 || t.pow > ITEMS[inv.s[b].id].tool.pow)) b = i;
      });
      if (b < 0) return false;
      // Fora dos atalhos: troca de lugar com o que está selecionado
      if (b >= HOT) {
        [inv.s[inv.sel], inv.s[b]] = [inv.s[b], inv.s[inv.sel]];
        b = inv.sel;
      }
      inv.sel = b;
      inv.changed();
      this.update(0);
    }
    return true;
  }
  // Golpe num alvo escolhido pelo botão de contexto, sem precisar mirar
  golpeia(t) {
    const g = this.g, p = g.player.ctrl.pos, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
    this.work('axe', { ...t, d, a: Math.atan2(dx, dz), surf: 0.05, gap: d - 0.05 });
  }
  // Botão segurado enquanto outra ação terminava: começa a trabalhar assim que as mãos ficam livres
  keep() {
    const g = this.g, c = g.player.ctrl, k = g.held?.tool?.kind;
    if (g.busy || g.combat.holding !== null || c.swim || c.climb || c.trepa || (k !== 'axe' && k !== 'pick')) return;
    const t = this.target(k);
    if (t) this.work(k, t);
  }
  // Ponto exato em que a ferramenta toca o alvo. up: quanto a superfície olha para cima (0 = parede, 1 = chão)
  touch(t) {
    const g = this.g, p = g.player.ctrl.pos, s = Math.sin(t.a), k = Math.cos(t.a);
    if (t.type === 'tree') {
      // Casca à frente do corpo, um pouco à direita de quem bate, e dali para dentro do entalhe já aberto
      const T = g.trees, o = Math.min(0.28 * t.surf, 0.14), x = p.x - k * o, z = p.z + s * o, d = (T.toBark(t.i, x, z, t.a) ?? t.d - t.surf) + Math.min(0.24, T.cutDepth(t.i, t.a + Math.PI) * 0.8);
      return new Vector3(x + s * d, g.veg.ty[t.i] + CUT, z + k * d);
    }
    const at = (x, y, z, up) => Object.assign(new Vector3(x, y, z), { up: clamp(up) });
    if (t.type === 'quebra') return at(t.x - s * 0.03, t.y, t.z - k * 0.03, 0);
    if (t.type === 'cadeado') return at(t.x, t.y + 0.02, t.z, 1);
    if (t.type === 'log') return at(t.x - s * t.surf * 0.55, t.y + t.surf * 0.8, t.z - k * t.surf * 0.55, 0.85);
    // Rocha: raios em várias alturas; vale o ponto mais perto do corpo e do golpe natural
    const so = (c) => {
      const o = g.phys.info.get(c.handle);
      return o?.type === 'rock' && o.i === t.i;
    };
    let b = null, bs = 1e9;
    for (const [y0, y1] of [[0.35, 0.35], [0.55, 0.55], [0.75, 0.75], [0.95, 0.95], [1.12, 1.12], [1.3, 0.25], [1.5, 0.6]]) {
      const dy = y1 - y0, l = Math.hypot(t.d, dy), h = g.phys.cast(p.x, p.y + y0, p.z, (t.x - p.x) / l, dy / l, (t.z - p.z) / l, l, undefined, undefined, so);
      if (!h) continue;
      const q = Math.hypot(h.x - p.x, h.z - p.z) + 0.6 * Math.abs(h.y - p.y - lerp(1.05, 0.5, clamp(h.ny)));
      if (q < bs) {
        bs = q;
        b = h;
      }
    }
    return b ? at(b.x, b.y, b.z, b.ny) : at(t.x - s * t.surf, t.y + 0.1, t.z - k * t.surf, 0.6);
  }
  // Passo curto até a distância em que a ferramenta alcança o ponto
  near(p, want) {
    const c = this.g.player.ctrl, dx = p.x - c.pos.x, dz = p.z - c.pos.z, l = Math.hypot(dx, dz) || 1, off = clamp(l - want, -0.35, 1.3), T = clamp(Math.abs(off) / 3.4, 0.2, 0.4), s = Math.sign(off) / l;
    if (Math.abs(off) > 0.02 && c.grounded) c.dash = { x: dx * s, z: dz * s, v: Math.abs(off) / (T * 0.725), t: 0, T };
  }
  // Golpe de trabalho em árvore, tronco ou rocha
  work(kind, t) {
    const g = this.g, tool = g.held.tool;
    if (g.busy) {
      if (g.busy === 'work') this.again = true;
      return;
    }
    if (!g.surv.spend(tool.stam, 4)) return;
    this.again = false;
    // Ajusta a distância para a lâmina encostar no alvo
    const p = this.touch(t);
    const baixo = t.type === 'log' || t.type === 'cadeado';
    this.near(p, REACH[baixo ? 'log' : kind]);
    const i = g.inv.sel;
    g.act(baixo ? 'mine' : kind === 'axe' ? 'chop' : 'mine', {
      tag: 'work', faceYaw: t.a, speed: g.surv.tired ? 0.72 : 1, touch: p,
      hit: () => {
        const dx = Math.sin(t.a), dz = Math.cos(t.a);
        let r;
        if (t.type === 'tree') r = { left: g.trees.chop(t.i, { x: dx, z: dz }, p, tool.pow) };
        else if (t.type === 'quebra') r = g.pois.hitQ(t.Q, tool.pow, p, { x: dx, z: dz });
        else if (t.type === 'cadeado') r = g.pois.hitCad(t.L, tool.pow, p);
        else if (t.type === 'log') r = g.trees.cutLog(t.L, { x: t.x, y: t.y + 0.1, z: t.z }, { x: dx, z: dz }, tool.pow);
        else r = g.mining.hit(t.i, { x: dx, z: dz }, p, null, tool.pow, tool.tier);
        g.player.cam.kick = -0.012;
        if (r?.hard) {
          g.player.cam.shake(0.22);
          bus.emit('toast', { t: 'Duro demais. Precisa de uma picareta de ferro.', k: 'warn' });
        }
        g.inv.use(i, r?.hard ? 3 : 1);
        bus.emit('progress', { left: r?.left ?? null, name: t.type === 'tree' ? SPECIES[g.veg.tk[t.i]].name : t.type === 'quebra' ? t.Q.nome : t.type === 'cadeado' ? 'Cadeado' : t.type === 'log' ? (r?.what === 'copa' ? 'Limpando a copa' : 'Cortando tora') : ROCKS[g.veg.rk[t.i]].name });
        return 0.07;
      },
      end: () => {
        if (this.again || this.holdAtk) {
          const n = g.held?.tool?.kind === kind && this.target(kind);
          if (n) this.work(kind, n);
        }
      },
    });
  }
  till() {
    const g = this.g, c = g.player.ctrl;
    if (g.busy) {
      this.again = g.busy === 'work';
      return;
    }
    const spot = g.farm.spot();
    if (spot.err) return bus.emit('toast', { t: spot.err, k: 'warn' });
    if (!g.surv.spend(g.held.tool.stam, 4)) return;
    const i = g.inv.sel, p = Object.assign(new Vector3(spot.x, g.world.heightAt(spot.x, spot.z) - 0.03, spot.z), { up: 1 });
    this.near(p, REACH.hoe);
    g.act('hoe', { tag: 'work', faceYaw: Math.atan2(spot.x - c.pos.x, spot.z - c.pos.z), touch: p, hit: () => {
      g.farm.till(spot);
      g.inv.use(i, 1);
      return 0.05;
    } });
  }
  // Pá: uma cavada por golpe. Com o botão preso segue cavando até o buraco esgotar
  cava() {
    const g = this.g, c = g.player.ctrl;
    if (g.busy) {
      this.again = g.busy === 'work';
      return;
    }
    const o = g.cava.lugar();
    if (o.err) return bus.emit('toast', { t: o.err, k: 'warn' });
    if (!g.surv.spend(g.held.tool.stam, 4)) return;
    this.again = false;
    const i = g.inv.sel, tool = g.held.tool, p = Object.assign(new Vector3(o.x, o.y - 0.09, o.z), { up: 1 });
    this.near(p, REACH.shovel);
    g.act('cava', { tag: 'work', faceYaw: Math.atan2(o.x - c.pos.x, o.z - c.pos.z), speed: g.surv.tired ? 0.75 : 1, touch: p, hit: () => {
      g.cava.cava(o, tool.pow);
      g.inv.use(i, 1);
      g.player.cam.kick = -0.008;
      return 0.06;
    }, end: () => {
      if ((this.again || this.holdAtk) && g.held?.tool?.kind === 'shovel' && !g.cava.lugar().err) this.cava();
    } });
  }
  plant() {
    const g = this.g, c = g.player.ctrl;
    if (g.busy) return;
    const f = g.farm.freePlot();
    if (!f) return bus.emit('toast', { t: 'Prepare a terra com a enxada antes de plantar.', k: 'warn' });
    const i = g.inv.sel;
    g.act('plant', { faceYaw: Math.atan2(f.x - c.pos.x, f.z - c.pos.z), hit: () => g.farm.sow(f, i) });
  }
  pour() {
    const g = this.g, c = g.player.ctrl, s = g.inv.held;
    if (g.busy) return;
    const f = g.farm.thirsty();
    if (f && s.w > 0) {
      if (s.q === 'sal') return bus.emit('toast', { t: 'Água salgada mataria a planta.', k: 'warn' });
      return g.act('pour', { faceYaw: Math.atan2(f.x - c.pos.x, f.z - c.pos.z), hit: () => g.farm.water(f, s) });
    }
    this.consume(g.inv.sel);
  }
  consume(i) {
    const g = this.g, s = g.inv.s[i], it = s && ITEMS[s.id];
    if (!it || g.busy) return;
    if (it.tool?.cap && !(s.w > 0)) return bus.emit('toast', { t: 'Está vazia. Encha em um rio, lago ou coletor.', k: 'warn' });
    if (it.use?.hp && g.surv.hp > 99 && !g.surv.sick) return bus.emit('toast', { t: 'Você está bem.', k: 'info' });
    if (!it.food && !it.use && !it.tool?.cap) return;
    const drink = it.tool?.cap || it.id === 'agua' || it.id === 'remedio', held = g.inv.sel === i;
    if (!held) g.player.equip({ model: it.model, carry: 'cup' });
    const done = () => !held && (this.sel = -1);
    g.act(it.use && !it.use.cure ? 'craft' : drink ? 'drink' : 'eat', {
      hit: () => {
        const e = g.inv.s[i] === s && g.surv.consume(i);
        if (e) bus.emit('toast', { t: e, k: 'warn' });
      },
      end: done, cancel: done,
    });
  }
  // Botão "usar": consome, acende ou apaga
  use() {
    const g = this.g, it = g.held;
    if (!it) return;
    const k = it.tool?.kind;
    if (k === 'torch' || k === 'flare') return this.toggle();
    if (k === 'hammer') return bus.emit('open', { menu: 'build' });
    if (k === 'veic') return g.busy ? undefined : g.build.start(it.id, g.inv.held);
    if (k === 'water') return this.pour();
    if (it.seed && !it.food) return this.plant();
    if (it.wear) return g.inv.putOn(g.inv.sel) && bus.emit('wearOn', { id: it.id });
    if (it.food || it.use) return this.consume(g.inv.sel);
  }
  toggle() {
    const g = this.g, it = g.held;
    if (this.lit && it.tool.kind === 'torch') {
      this.lit = false;
      bus.emit('torchOff', {});
      return;
    }
    if (it.tool.kind === 'torch') return g.fogo.acende();
    if (g.busy) return;
    if (g.player.ctrl.swim || g.player.wet.y > 0.85) return bus.emit('toast', { t: 'Molhado demais para acender.', k: 'warn' });
    // Sinalizador: a tampa risca a ponta
    g.act('isqueiroT', { speed: 1.7, hit: () => g.held === it && this.acendeu('flare') });
  }
  acendeu(kind) {
    this.lit = kind;
    this.fg = 0;
    bus.emit('torchOn', { kind });
  }

  update(dt) {
    // Na obra a mão é do martelo; a tocha acesa continua iluminando
    const g = this.g, inv = g.inv, s = (g.build.mode?.casa || g.build.mode?.planta || (g.build.rapida.ativa && Math.hypot(g.player.ctrl.vel.x, g.player.ctrl.vel.z) < 0.4)) && !this.lit ? inv.s.find((q) => q && ITEMS[q.id].tool?.kind === 'hammer') || null : inv.held, it = s && ITEMS[s.id];
    // Troca de item visível
    const key = s ? s.id + (it.tool?.cap && s.w > 0 ? '+' : '') : '';
    if (this.sel !== key && !g.busy) {
      this.sel = key;
      this.lit = false;
      const model = it?.tool?.cap && s.id === 'cuia' && s.w > 0 ? 'cuiaC' : it?.model;
      // Veículo carregado vai nas costas: as mãos ficam livres
      g.player.equip(it && it.tool?.kind !== 'veic' ? { model, carry: it.tool?.carry || (it.tool ? 'tool' : 'cup'), item: it } : null);
      // Tocha tirada da parede ainda acesa
      if (this.passa && it?.tool?.kind === this.passa) this.lit = this.passa, this.fg = 1;
      this.passa = null;
    }
    // Vestíveis presos ao esqueleto
    this.dress();
    this.tt -= dt;
    if (this.tt <= 0) {
      this.tt = 0.15;
      const k = it?.tool?.kind;
      this.tgt = k === 'axe' || k === 'pick' ? this.target(k) : null;
    }
    // Tocha e sinalizador: luz, chama, consumo, chuva e água apagam
    this.light = null;
    if (this.lit && it?.tool && s) {
      const c = g.player.ctrl, fl = this.lit === 'flare';
      if (c.swim || (!fl && g.weather.rain > 0.6 && !g.surv.shelter && Math.random() < dt * 0.05)) {
        this.lit = false;
        bus.emit('torchOff', { wet: true });
        return;
      }
      s.d ??= it.tool.dur;
      s.d -= dt;
      _a.set(0, fl ? 0.12 : 0.42, 0).applyMatrix4(g.player.anim.itemM);
      // A chama nasce pequena e toma a estopa em pouco mais de um segundo
      this.fg = Math.min(1, (this.fg ?? 1) + dt / 1.3);
      const cg = 0.25 + 0.75 * this.fg, f = (0.86 + 0.14 * Math.sin(g.t * 17) * Math.sin(g.t * 23.7)) * (0.12 + 0.88 * this.fg);
      this.light = fl ? { x: _a.x, y: _a.y, z: _a.z, r: 26, c: [9 * f, 1.1 * f, 0.7 * f] } : { x: _a.x, y: _a.y + 0.05, z: _a.z, r: 16, c: [9.5 * f, 3.9 * f, 1.1 * f] };
      // A chama fica para trás de quem corre; o rastro acompanha com atraso
      const vv = c.vel, L = this.lean;
      for (const [i, q] of [[0, vv.x], [1, vv.y * 0.6], [2, vv.z]]) L[i] = damp(L[i], clamp(-q * 0.075, -0.4, 0.4), 6, dt);
      const fo = { kind: fl ? FLARE : FIRE, seed: 0.41, lx: L[0], ly: L[1], lz: L[2], wind: 0.35 };
      if (g.player.close) {
        // Corpo escondido pela câmera colada: fica só a luz
      } else if (fl) g.flames.put(_a.x, _a.y - 0.02, _a.z, 0.16 * cg, 0.30 * cg, { ...fo, k: 1.6 });
      else {
        // Uma língua alta por trás da estopa e outra baixa e translúcida pela frente: o fogo envolve a cabeça da tocha
        const e = g.camera.position, ex = e.x - _a.x, ey = e.y - _a.y, ez = e.z - _a.z, el = 0.07 / (Math.hypot(ex, ey, ez) || 1);
        g.flames.put(_a.x, _a.y - 0.13 * cg, _a.z, 0.30 * cg, 0.56 * cg, fo);
        g.flames.put(_a.x + ex * el, _a.y + ey * el - 0.15 * cg, _a.z + ez * el, 0.24 * cg, 0.36 * cg, { ...fo, seed: 0.77, k: 0.42 });
      }
      this.flT -= dt;
      if (this.flT <= 0) {
        this.flT = 0.055;
        const v = c.vel;
        if (fl) g.parts.spawn(_a.x, _a.y, _a.z, v.x * 0.4, 0.8, v.z * 0.4, TRAIL);
        if (Math.random() < 0.18) g.parts.spawn(_a.x, _a.y, _a.z, v.x * 0.4, 1.2, v.z * 0.4, FX.ember);
      }
      if (s.d <= 0) {
        this.lit = false;
        s.n--;
        if (s.n > 0) s.d = it.tool.dur;
        else inv.s[inv.sel] = null;
        inv.changed();
        bus.emit('toast', { t: fl ? 'O sinalizador queimou até o fim.' : 'A tocha se consumiu.', k: 'info' });
      }
    }
  }
  dress() {
    const g = this.g, w = g.inv.wear, a = g.player.anim, P = g.player;
    const map = { cabeca: ['head', [0, 1.735, -0.012], [-0.10, 0, 0], 1.0], pescoco: ['chest', [0, 1.452, 0.004], [0.22, 0, 0], 0.98], costas: ['pack', [0, 1.02, -0.30], [0, Math.PI, 0], 0.95] };
    for (const slot in map) {
      const id = w[slot], cur = this.wearM[slot], [bone, off, rot, sc] = map[slot];
      if (cur?.id !== (id || undefined)) {
        if (cur) g.dropMesh(cur.m);
        this.wearM[slot] = id ? { id, m: g.addMesh(ITEMS[id].model) } : undefined;
      }
      const c = this.wearM[slot];
      if (!c) continue;
      a.attach(bone, off, rot, sc, c.m);
      c.m.visible = P.visible && !P.close && !(slot !== 'costas' && P.cam.k1 > 0.6);
    }
    this.carga(a, P);
  }
  // Veículo pequeno guardado na mochila vai em pé nas costas, à vista de todos
  carga(a, P) {
    const g = this.g, s = g.inv.s.find((q) => q && ITEMS[q.id].tool?.kind === 'veic'), id = s?.id, cur = this.cargaM;
    if (cur?.id !== id) {
      if (cur) g.dropMesh(cur.m);
      this.cargaM = id ? { id, m: g.addMesh(ITEMS[id].model) } : null;
    }
    const c = this.cargaM, L = id && NAS_COSTAS[id];
    if (!c || !L) return;
    a.attach('pack', L[0], L[1], L[2], c.m);
    c.m.visible = P.visible && !P.close && P.cam.k1 < 0.6 && !g.veic.dono;
  }
}
// Onde e como cada veículo pequeno vai preso nas costas: posição, giro e escala
const NAS_COSTAS = {
  rolima: [[0, 1.10, -0.50], [-Math.PI / 2, 0, Math.PI], 1],
  treno: [[0, 1.32, -0.78], [-Math.PI / 2, 0, Math.PI], 0.92],
  patinete: [[0.10, 0.66, -0.40], [0.72, Math.PI / 2, 0, 'YXZ'], 0.92],
  planador: [[0.02, 1.36, -0.40], [0, 0, 0.62], 1],
};
const TRAIL = { ...FX.smoke, col: [0.8, 0.25, 0.2], s0: 0.15, s1: 1.2, a: 0.24, life: 2.4 };
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3();
