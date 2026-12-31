// População de animais da ilha: quem existe, quem está perto o bastante para ter corpo, golpes, ruídos, caça e diário.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { RAPIER } from '../physics/physics-world.js';
import { U } from '../render/uniforms.js';
import { FAUNA, SMALL } from '../wildlife/species.js';
import { ITEMS } from './items.js';
import { Animal } from '../wildlife/animal.js';
import { Birds } from '../wildlife/birds.js';
import { EYE } from '../wildlife/beast.js';
import { Rng } from '../utils/noise.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, lerp, list, num, rnd, smoothstep } from '../utils/math.js';

const RESPAWN = 72; // horas de jogo até o lugar ser ocupado de novo
const RANGE = [78, 95, 112]; // metros até onde um bicho tem corpo, por distância de visão
const _f = new Frustum(), _m = new Matrix4(), _s = new Sphere(), _o = { x: 0, z: 0 };
export class Wildlife {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.active = [];
    this.pool = {};
    this.seen = {};
    this.max = [7, 11, 15][g.quality];
    this.pl = { x: 0, y: 0, z: 0, v: 0, vx: 0, vz: 0, vis: 1, noise: 1, wx: 0, wz: 0, wind: 0, low: false, hidden: false, fire: false, fx: 0, fz: 1, head: new Vector3() };
    this.scan = 0;
    this.water = this.shores();
    this.populate();
    this.birds = new Birds(g, this);
    this.wire();
    g.inter.register(this, this.birds);
  }
  get range() {
    return RANGE[this.g.reach];
  }
  capsule(l, r) {
    return RAPIER.ColliderDesc.capsule(l, r).setFriction(0.3);
  }
  // Margens onde dá para beber
  shores() {
    const W = this.g.world, M = W.meta, out = [];
    const probe = (x, z, dx, dz) => {
      let lv = -1e9;
      for (let d = 0; d < 34; d += 0.5) {
        const X = x + dx * d, Z = z + dz * d, l = W.waterLevel(X, Z), h = W.heightAt(X, Z);
        if (l > h + 0.03) {
          lv = l;
          continue;
        }
        if (lv < -900) {
          if (d > 6) return;
          continue;
        }
        if (h - lv < 0.7 && W.slopeAt(X + dx, Z + dz) < 0.7) out.push({ x: X + dx * 0.5, z: Z + dz * 0.5, yaw: Math.atan2(-dx, -dz) });
        return;
      }
    };
    for (const l of M.lakes) if (!l.frozen && !l.hot && l.level > 0.5) for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283, r = l.r * 0.55;
      probe(l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, Math.cos(a), Math.sin(a));
    }
    for (const R of M.rivers) for (let i = 3; i < R.pts.length - 1; i += Math.max(2, Math.round(R.pts.length / 16))) {
      const a = R.pts[i - 1], b = R.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1;
      probe(R.pts[i][0], R.pts[i][1], -dz / n, dx / n);
      probe(R.pts[i][0], R.pts[i][1], dz / n, -dx / n);
    }
    return out;
  }
  shore(x, z, R) {
    let b = null, bd = R * R;
    for (const p of this.water) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
    return b;
  }
  populate() {
    const W = this.g.world, r = new Rng(4171), S = W.meta.sites, spots = [];
    let n = 0;
    for (const sp in FAUNA) {
      const D = FAUNA[sp];
      for (let k = 0; k < D.groups; k++) {
        for (let t = 0; t < 900; t++) {
          let x = r.range(-840, 840), z = r.range(-840, 840);
          const near = D.start && k < (sp === 'coelho' ? 2 : 1);
          if (near) {
            // Os primeiros grupos vivem ao alcance de quem acabou de cair
            const a = r.range(0, 6.283), q = r.range(...D.start);
            x = S.queda.x + Math.cos(a) * q;
            z = S.queda.z + Math.sin(a) * q;
          }
          const h = W.heightAt(x, z);
          if (D.shore) {
            // Tartarugas: metade na areia, metade na água rasa
            if (k % 2 ? h < -4 || h > -1.4 : h < 0.7 || h > 1.7) continue;
            if (W.biomeAt(x, z) !== (k % 2 ? 0 : 1) || W.slopeAt(x, z, 3) > 0.3) continue;
          } else {
            const p = D.bio[W.biomeAt(x, z)] || 0;
            if ((near ? !p : r.next() > p) || h < 1 || W.slopeAt(x, z, 2) > D.slope * 0.55 || W.waterLevel(x, z) > h || W.lavaLevel(x, z) > h - 1) continue;
          }
          const q = S.queda;
          if (Math.hypot(x - q.x, z - q.z) < (D.perigo || 45)) continue;
          if (D.margem && !this.shore(x, z, 16)) continue; // só na beira da água
          if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < (s.sp === sp ? 120 : 26))) continue;
          const grp = { x, z, sp, l: [] };
          spots.push(grp);
          for (let i = r.int(...D.herd); i > 0; i--) this.list.push(new Animal(this, sp, D, n++, grp, r));
          break;
        }
      }
    }
    this.groups = spots;
  }
  take(D) {
    const p = (this.pool[D.id] ??= []);
    return p.pop() || new D.kind(this.g, D);
  }
  give(a) {
    this.pool[a.sp].push(a.body);
  }
  wire() {
    const at = (r, k) => (e) => this.noise(e.x, e.z, r, k), P = this.pl;
    for (const [e, r, k] of [['chop', 34, 0.45], ['treeImpact', 90, 1.1], ['mine', 34, 0.45], ['rockBreak', 48, 0.8], ['clank', 24, 0.5], ['logCut', 26, 0.4], ['built', 18, 0.5], ['collapse', 40, 1]]) bus.on(e, at(r, k));
    bus.on('land', (e) => e.v > 4.5 && this.noise(P.x, P.z, 12, 0.4));
    bus.on('swing', () => this.noise(P.x, P.z, 9, 0.25));
    bus.on('hurt', (e) => FAUNA[e.cause]?.dmg && this.noise(P.x, P.z, 24, 0.6));
    // Rosnado espanta as presas
    bus.on('animal', (e) => {
      if (FAUNA[e.sp].pred && (e.k === 'growl' || e.k === 'pounce')) for (const a of this.active) if (!a.D.pred && a.D.mind !== 'tartaruga' && a.D.mind !== 'javali' && !a.dono && a.st !== 'dead' && a.st !== 'flee' && Math.hypot(a.x - e.x, a.z - e.z) < 42) a.flee(e.x, e.z, 14);
      if (e.k === 'die') this.birds.startle(e.x, e.z, 40);
    });
  }
  noise(x, z, r, k) {
    if (x === undefined) return;
    for (const a of this.active) {
      if (a.st === 'dead') continue;
      const d = Math.hypot(a.x - x, a.z - z), R = r * a.D.hear;
      if (d < R) a.hear((1 - d / R) * k * 1.4);
    }
    this.birds.startle(x, z, r * 0.7);
  }
  // Primeiro aviso de perigo: a interface e o áudio reagem
  warn(a) {
    bus.emit('danger', { sp: a.sp, x: a.x, z: a.z, d: a.dp });
  }

  player(dt) {
    const g = this.g, P = this.pl, c = g.player.ctrl, W = U.uWind.value, e = g.camera.matrixWorld.elements, n = Math.hypot(e[8], e[10]) || 1;
    P.x = c.pos.x;
    P.y = c.pos.y;
    P.z = c.pos.z;
    P.vx = c.vel.x;
    P.vz = c.vel.z;
    P.v = c.speed;
    P.low = c.low;
    P.head.set(P.x, P.y + (c.low ? 1.05 : 1.6), P.z);
    P.fx = -e[8] / n;
    P.fz = -e[10] / n;
    P.hidden = !!(g.dead || g.cine || g.sleeping || c.inCave || this.blind);
    const lit = !!g.equip.lit, grass = c.low && g.world.surfaceAt(P.x, P.z) === 'grass';
    P.vis = (c.low ? 0.42 : 1) * (P.v < 0.3 ? 0.8 : 1) * (grass ? 0.78 : 1) * (lit ? 1.25 : 1) * (g.weather.fog > 0.5 ? 0.8 : 1);
    P.noise = (c.swim ? 10 : P.v > 5 ? 34 : P.v > 2.7 ? 20 : P.v > 0.4 ? (c.low ? 2.6 : 9) : 1.2) * (1 - 0.4 * g.weather.rain);
    P.wx = W.x;
    P.wz = W.y;
    P.wind = W.z;
    this.ft = (this.ft || 0) - dt;
    if (this.ft <= 0) {
      this.ft = 0.4;
      P.fire = lit || g.build.nearFire(P.x, P.z, 9);
    }
  }
  update(dt, hours) {
    const g = this.g, T = g.time.total;
    this.player(dt);
    // Olhos acendem no escuro
    const nt = smoothstep(0.35, 0.95, g.sky.night || 0);
    EYE.value = lerp(0.10, 4.2, nt);
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.5;
      this.choose(T);
    }
    for (const a of this.list) if (!a.body && a.deadAt === null) a.abstract(dt + hours * 20);
    const cam = g.camera;
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, _m.copy(cam.matrixWorld).invert()));
    const e = cam.matrixWorld.elements;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      _s.center.set(a.x, a.y + a.D.h * 0.5 * a.scale, a.z);
      _s.radius = 0.7 + a.D.h * 1.2 * a.scale;
      const d = Math.hypot(a.x - e[12], a.z - e[14]), vis = _f.intersectsSphere(_s);
      a.body.pick(d, vis);
      a.frame(dt, vis || d < 12);
      if (a.st === 'dead' && a.fadeTo > 1 && a.body.fade.value >= 1) {
        this.active.splice(i, 1);
        a.leave();
        continue;
      }
      if (d < 17 && !g.lite && a.st !== 'dead' && !a.swim) g.trample.press(a.x, a.z, 0.22 + a.D.r * a.scale * 0.9, 0.9, Math.sin(a.yaw) * a.v, Math.cos(a.yaw) * a.v);
      if (vis && d < 30 && !a.saw && (a.seenT += dt) > 0.6) {
        a.saw = true;
        this.meet(a.sp, a.D.name);
      }
    }
    this.birds.update(dt, _f);
  }
  meet(id, name) {
    const s = this.seen[id];
    this.seen[id] = (s || 0) + 1;
    if (!s) bus.emit('species', { id, name });
  }
  choose(T) {
    const P = this.pl, R = this.range, L = [];
    for (const a of this.list) {
      a.dp = Math.hypot(a.x - P.x, a.z - P.z);
      if (a.deadAt !== null && !a.body) {
        if (T - a.deadAt > RESPAWN && a.dp > 130) this.respawn(a);
        else if (!a.loot || T - a.deadAt > 30) continue;
      }
      if (a.dp < (a.body ? R + 20 : R)) L.push(a);
    }
    // Perigo e manadas próximas têm prioridade
    L.sort((a, b) => a.dp - (a.hostile ? 60 : 0) - (a.body ? 8 : 0) - (b.dp - (b.hostile ? 60 : 0) - (b.body ? 8 : 0)));
    const keep = new Set(L.slice(0, this.max));
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      if (keep.has(a)) continue;
      this.active.splice(i, 1);
      a.leave();
      a.saw = false;
    }
    for (const a of keep) if (!a.body) {
      const dead = a.deadAt !== null;
      a.enter(this.take(a.D));
      if (dead) {
        a.pose();
        a.set('dead');
        a.dead = 9;
        a.want = 0;
        a.collide(false);
      }
      this.active.push(a);
    }
  }
  respawn(a) {
    a.deadAt = null;
    a.loot = null;
    a.hp = a.maxHp;
    a.x = a.grp.x + rnd(-5, 5);
    a.z = a.grp.z + rnd(-5, 5);
    if (!a.grp.l.some((q) => q.lead && q.deadAt === null)) a.lead = true;
  }

  // Passada: pegada no chão, poeira e som
  foot(a, i, p) {
    const g = this.g, P = this.pl, d = Math.hypot(p.x - P.x, p.z - P.z);
    if (d > 45) return;
    const su = g.world.surfaceAt(p.x, p.z), l = g.world.waterLevel(p.x, p.z), wet = l > p.y + 0.03;
    if (wet) g.parts.splash(p.x, l, p.z, 0.08 + a.v * 0.03);
    else if (d < 15) {
      const k = { sand: 0.7, snow: 0.95, mud: 0.9, ash: 0.6, dirt: 0.22, forest: 0.12, grass: 0.08 }[su];
      if (k) g.prints.stamp(p.x, p.z, a.yaw, a.D.print[0], a.D.print[1] * a.scale, k, su === 'mud' ? 1 : g.weather.wetness, i % 2 ? 1 : -1);
    }
    if (!wet && a.v > 4 && a.D.r > 0.15 && g.weather.wetness < 0.4 && (su === 'sand' || su === 'dirt' || su === 'ash' || su === 'snow')) g.parts.dust(p.x, p.y + 0.04, p.z, g.soil(p.x, p.z), 0.7);
    if (d < 34) bus.emit('animalStep', { sp: a.sp, x: p.x, y: p.y, z: p.z, v: a.v, surface: wet ? 'water' : su, w: a.D.r * a.scale });
  }

  // ---- Combate ----
  nearest(pos, r, yaw, cone = 1) {
    let b = null, bs = 1e9;
    for (const a of this.active) {
      if (a.st === 'dead' || a.D.safe) continue;
      const d = a.gap(pos.x, pos.z, _o);
      if (d > r || Math.abs(a.y - pos.y) > 2) continue;
      const e = Math.abs(angDiff(yaw, Math.atan2(_o.x - pos.x, _o.z - pos.z)));
      if (e > cone && d > 0.6) continue;
      const s = d + e * 1.6 - (a.hostile ? 1 : 0);
      if (s < bs) {
        bs = s;
        b = a;
      }
    }
    return b;
  }
  strike(pos, yaw, reach, arc, dmg, o = {}) {
    let n = 0;
    for (const a of this.active) {
      if (a.st === 'dead' || n > 1) continue;
      const d = a.gap(pos.x, pos.z, _o);
      if (d > reach || Math.abs(a.y + a.air + a.D.h * a.scale * 0.5 - pos.y - 0.8) > 1.35) continue;
      if (d > 0.3 && Math.abs(angDiff(yaw, Math.atan2(_o.x - pos.x, _o.z - pos.z))) > arc) continue;
      n++;
      this.hit(a, dmg, pos.x, pos.z, o);
    }
    return n + this.birds.strike(pos, yaw, reach, arc);
  }
  hit(a, dmg, x, z, o) {
    const sly = a.aw < 0.45 && !a.hostile && a.st !== 'flee' && !a.D.safe;
    if (sly) bus.emit('stealth', {});
    a.hurt(dmg * (sly ? 1.8 : 1), x, z, o);
    if (!a.D.safe) bus.emit('progress', { left: clamp(a.hp / a.maxHp), name: a.D.name });
    bus.emit('hitFlesh', { x: a.x, y: a.y + 0.5, z: a.z, k: clamp(dmg / 40, 0.2, 1), kind: o.kind });
  }
  // Tronco caindo
  crush(p, v, top, r, sp) {
    if (sp < 0.4) return;
    for (const a of this.active) {
      if (a.st === 'dead' || a.crushed === this.g.t) continue;
      const x = a.x - p.x, y = a.y + 0.4 - p.y, z = a.z - p.z, u = clamp(x * v.x + y * v.y + z * v.z, 0, top), d = Math.hypot(x - v.x * u, y - v.y * u, z - v.z * u);
      if (u > 1 && d < r + a.D.r) this.hit(a, 50 + sp * u * 9, p.x, p.z, { heavy: true, kind: 'arvore' });
    }
  }
  threat() {
    let t = 0;
    for (const a of this.active) if (a.hostile && a.dp < 48) t = Math.max(t, a.st === 'stalk' ? 1 : 2);
    return t;
  }

  // ---- Caça: aproveitar ----
  provide(p, add) {
    for (const a of this.active) {
      if (a.st !== 'dead' || !a.loot || a.dead < 0.8) continue;
      const nx = a.x;
      add({ x: nx, y: a.yy + 0.2, z: a.z, r: 2.1 + a.D.len * a.scale, text: `Aproveitar ${a.D.name.toLowerCase()}`, item: a.loot[0][0], clip: 'forage', pr: 0.15, fn: () => a.loot && a.skin() });
    }
  }

  book() {
    const o = {};
    for (const k in FAUNA) o[k] = { name: FAUNA[k].name, desc: FAUNA[k].desc, n: this.seen[k] || 0 };
    for (const k in SMALL) o[k] = { ...SMALL[k], n: this.seen[k] || 0 };
    return o;
  }
  save() {
    const d = {};
    for (const a of this.list) if (a.deadAt !== null) d[a.i] = [+a.deadAt.toFixed(2), a.loot ? a.loot.filter((l) => l[1] > 0) : 0, +a.x.toFixed(1), +a.z.toFixed(1), +a.yaw.toFixed(2)];
    return { d, seen: this.seen };
  }
  load(s) {
    for (const a of this.active) a.leave();
    this.active.length = 0;
    this.scan = 0;
    this.seen = {};
    for (const k of [...Object.keys(FAUNA), ...Object.keys(SMALL)]) if (s?.seen?.[k] > 0) this.seen[k] = num(s.seen[k], 1, 1);
    for (const a of this.list) {
      a.saw = false;
      if (a.deadAt !== null) this.respawn(a);
      const q = s?.d?.[a.i];
      if (!Array.isArray(q) || ![q[0], q[2], q[3]].every((v) => Number.isFinite(v) && Math.abs(v) < 1e6)) continue;
      a.deadAt = q[0];
      a.hp = 0;
      const sobra = list(q[1], (l) => Array.isArray(l) && ITEMS[l[0]] && l[1] > 0);
      a.loot = sobra.length ? sobra : null;
      a.x = q[2];
      a.z = q[3];
      a.yaw = num(q[4]);
      a.lead = false;
    }
    for (const h of this.groups) if (!h.l.some((a) => a.lead && a.deadAt === null)) {
      const m = h.l.find((a) => a.deadAt === null);
      if (m) m.lead = true;
    }
    this.birds.reset();
  }
  stats() {
    return { total: this.list.length, active: this.active.map((a) => `${a.sp}:${a.st}:${a.dp.toFixed(0)}`) };
  }
}
