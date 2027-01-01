// Um animal: memória, sentidos, decisões e deslocamento. O corpo só existe quando está perto do jogador.
import { Quaternion, Vector3 } from 'three';
import { SPECIES, ROCKS } from '../world/tree-models.js';
import { BUILDS, ITEMS } from '../systems/items.js';
import { GROUP } from '../physics/physics-world.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { angDiff, approach, clamp, lerp, rnd, smoothstep, turnTo, TAU } from '../utils/math.js';

const _p = new Vector3(), _c = new Vector3(), _um = new Vector3(1, 1, 1), _q = new Quaternion(), _d = new Quaternion(), CIMA = new Vector3(0, 1, 0), FRENTE = new Vector3(0, 0, 1);
const OFFS = [0, 0.32, -0.32, 0.68, -0.68, 1.1, -1.1, 1.65, -1.65, 2.4, -2.4, Math.PI];
const FUR = { veado: [0.42, 0.26, 0.13], javali: [0.16, 0.12, 0.09], coelho: [0.40, 0.32, 0.22], graxaim: [0.34, 0.31, 0.27], cabra: [0.80, 0.77, 0.70], onca: [0.07, 0.06, 0.06], iguana: [0.2, 0.3, 0.1] };

export class Animal {
  constructor(w, sp, D, i, grp, r) {
    this.w = w;
    this.g = w.g;
    this.sp = sp;
    this.D = D;
    this.i = i;
    this.grp = grp;
    this.lead = grp.l.length === 0;
    grp.l.push(this);
    this.young = !this.lead && r.next() < (D.young || 0);
    this.male = this.lead || r.next() < 0.35;
    const [a, b] = D.big || [0.92, 1.1];
    this.scale = this.young ? r.range(0.56, 0.68) : r.range(a, b);
    this.horn = this.young ? 0 : D.chifre ? D.chifre[this.male ? 0 : 1] : this.male ? r.range(0.85, 1.1) : 0;
    const k = r.range(0, 0.16);
    this.tintC = D.tinta === 0 || sp === 'onca' ? [0, 0, 0, 0] : [r.range(0.1, 0.5), r.range(0.08, 0.34), r.range(0.05, 0.2), k];
    if (D.pelagens) this.tintC = r.pick(D.pelagens);
    this.maxHp = Math.round(D.hp * (this.young ? 0.5 : 1));
    this.x = grp.x + r.range(-5, 5);
    this.z = grp.z + r.range(-5, 5);
    this.yaw = r.range(0, TAU);
    this.hp = this.maxHp;
    this.deadAt = null;
    this.body = null;
    this.far = r.next() * 3;
    this.clear();
  }
  clear() {
    Object.assign(this, { v: 0, w_: 0, want: 0, hd: this.yaw, aw: 0, st: 'idle', t: 0, T: rnd(1, 4), gx: this.x, gz: this.z, kx: 0, kz: 0, obs: [], obT: 0, th: rnd(0.2), last: 0, los: 1, losT: 0, dead: -1, stuck: 0, rounds: 0, cool: 0, carry: null, step: 0, hitP: false, ph: 0, seenT: 0, swim: 0, boia: 0, fundo: 0, giro: 0, atrito: 6, ground: null, alvo: null, bote: 0 });
    this.pose();
  }
  pose(o) {
    this.look = null;
    this.graze = this.lie = this.sit = this.alert = this.low = this.back = this.tail = this.head = this.air = this.leap = this.tilt = this.jaw = this.tuck = this.ergue = this.sono = this.bola = 0;
    this.chew = false;
    this.act = null;
    if (o) Object.assign(this, o);
  }
  // Interface lida pelo corpo animado
  get y() {
    return this.body ? this.yy : this.g.world.heightAt(this.x, this.z);
  }
  emit(k, o) {
    bus.emit('animal', { sp: this.sp, k, x: this.x, y: this.y, z: this.z, s: this.scale, young: this.young, ...o });
  }
  set(st, T = 1e9) {
    this.st = st;
    this.t = 0;
    this.T = T;
  }
  go(x, z, v) {
    this.gx = x;
    this.gz = z;
    this.want = v;
  }
  get awake() {
    const [a, b] = this.D.day, h = this.g.time.h;
    return a < b ? h >= a && h < b : h >= a || h < b;
  }
  get hostile() {
    return this.st === 'threat' || this.st === 'charge' || this.st === 'stalk' || this.st === 'growl' || this.st === 'pounce' || this.st === 'close' || this.st === 'circle';
  }

  // ---- Entrar e sair de cena ----
  enter(body) {
    this.clear();
    this.body = body;
    this.yy = this.g.world.heightAt(this.x, this.z);
    body.reset({ scale: this.scale, tint: this.tintC, horn: this.horn });
    body.onStep = (i, p) => this.w.foot(this, i, p);
    body.fade.value = 1;
    body.show(true);
    this.fadeTo = 0;
    if (this.D.mind === 'tartaruga') this.swim = this.g.world.heightAt(this.x, this.z) < -0.5 ? 1 : 0;
    this.collide(true);
    this.decide();
  }
  collide(on) {
    const ph = this.g.phys;
    if (!on) {
      if (this.pb) ph.removeBody(this.pb);
      this.pb = null;
      return;
    }
    const D = this.D, S = this.scale, r = D.r * S, l = Math.max(0.01, D.len * S);
    this.cyc = Math.max(r, (D.h - D.r) * 0.62 * S);
    const q = Math.SQRT1_2; // cápsula deitada ao longo do corpo
    this.pb = ph.addBody({ fixed: true, desc: [this.w.capsule(l, r).setRotation({ x: q, y: 0, z: 0, w: q })], pos: [this.x, this.yy + this.cyc, this.z], rot: [0, Math.sin(this.yaw / 2), 0, Math.cos(this.yaw / 2)], kind: 'animal', group: GROUP.ANIMAL, info: { animal: this, mat: 'bicho' } });
  }
  leave() {
    this.collide(false);
    this.body.show(false);
    this.body.onStep = null;
    this.w.give(this);
    this.body = null;
    this.engole();
  }

  // ---- Longe do jogador: vida resumida ----
  abstract(dt) {
    this.far -= dt;
    if (this.far > 0) return;
    this.far = 4 + Math.random() * 3;
    if (this.D.mind === 'tartaruga') return;
    const h = this.grp, a = Math.random() * TAU, r = Math.random() * this.D.range * 0.5, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
    if (this.awake && Math.random() < 0.3 && !this.bad(x, z)) {
      const d = Math.hypot(x - this.x, z - this.z), k = Math.min(1, 9 / (d || 1));
      const nx = lerp(this.x, x, k), nz = lerp(this.z, z, k);
      if (!this.bad(nx, nz)) {
        this.x = nx;
        this.z = nz;
        this.yaw = a;
      }
    }
    if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 2);
  }

  // Terreno que este bicho não pisa: 0 = livre
  bad(x, z, h0) {
    const W = this.g.world, h = W.heightAt(x, z), l = W.waterLevel(x, z);
    if (this.D.shore) return h > 2.6 || h < -7 ? 4 : 0;
    if (l > h + 0.10 + this.D.h * 0.28) return this.D.nada && l > 0.5 && l - h < 6 ? 0 : 5;
    if (h < 0.25) return 4;
    if (W.lavaLevel(x, z) > h - 0.4) return 9;
    if (h0 !== undefined && Math.abs(h - h0) > this.D.slope * 1.6) return 3;
    return 0;
  }
  around() {
    const g = this.g, o = (this.obs.length = 0, this.obs), R = 5 + this.v * 0.9, v = g.veg;
    v.treesNear(this.x, this.z, R, (t) => {
      if (v.tst[t] === 1 || v.ts[t] < 0.35) return;
      o.push({ x: v.tx[t], z: v.tz[t], r: SPECIES[v.tk[t]].r * v.ts[t], tree: t });
    });
    v.rocksNear(this.x, this.z, R + 3, (k) => {
      if (v.rst[k] || v.rcv[k]) return;
      const s = v.rs[k];
      if (s * ROCKS[v.rk[k]].r > 0.35) o.push({ x: v.rx[k], z: v.rz[k], r: ROCKS[v.rk[k]].r * s * 0.85, hard: 1 });
    });
    for (const m of g.caves.mouths) if (Math.abs(m.x - this.x) < 26 && Math.abs(m.z - this.z) < 26) o.push(m);
    for (const b of g.build.list) {
      const d = Math.hypot(b.x - this.x, b.z - this.z);
      if (d < 12) o.push({ x: b.x, z: b.z, r: (BUILDS[b.k]?.r || 0.8) * 0.9, hard: BUILDS[b.k]?.mural ? 0 : 1, fire: b.lit && (b.k === 'fogueira' || b.k === 'forno' || BUILDS[b.k]?.tocha) ? 1 : 0 });
    }
    g.build.casa.cerca(this.x, this.z, R + 2, o);
    for (const L of g.trees.logs) if (L.rest) {
      const p = L.m.position;
      if (Math.hypot(p.x - this.x, p.z - this.z) < 7) o.push({ x: p.x, z: p.z, r: 0.5 });
    }
  }
  steer() {
    const S = this.scale, W = this.g.world, D = this.D, dx = this.gx - this.x, dz = this.gz - this.z, dg = Math.hypot(dx, dz), want = Math.atan2(dx, dz), L = Math.min(Math.max(0.9, 1.3 + this.v * 0.6), dg + 0.6), h0 = W.heightAt(this.x, this.z), rr = D.r * S + 0.12;
    let best = want, bs = 1e9;
    for (const f of OFFS) {
      const a = want + f * (this.bias || 1), sx = Math.sin(a), sz = Math.cos(a);
      let c = Math.abs(f) + Math.abs(angDiff(this.yaw, a)) * 0.18, ph = h0;
      for (const k of [0.5, 1]) {
        const X = this.x + sx * L * k, Z = this.z + sz * L * k, b = this.bad(X, Z);
        if (b) c += b * (1.6 - k);
        else {
          const h = W.heightAt(X, Z), s = Math.abs(h - ph) / (L * 0.5);
          if (s > D.slope) c += 3 * (1.5 - k);
          else c += s * 0.35;
          ph = h;
        }
      }
      // Em plena investida o javali só vê o alvo: troncos e pedras viram defesa do jogador
      if (this.st !== 'charge') for (const o of this.obs) {
        const ox = o.x - this.x, oz = o.z - this.z, t = clamp(ox * sx + oz * sz, 0, L), d = Math.hypot(ox - sx * t, oz - sz * t), m = o.r + rr;
        if (d < m) c += 1.2 + (1 - t / L) * 3.5;
        if (o.fire && Math.hypot(ox - sx * L, oz - sz * L) < 6) c += 4;
      }
      if (c < bs) {
        bs = c;
        best = a;
      }
      if (f === 0 && c < 0.6) break;
    }
    // Paredes e destroços só existem na física, perto do jogador
    if (this.dp < 38 && this.v > 0.2) {
      const h = this.g.phys.cast(this.x, this.yy + Math.max(0.15, this.cyc), this.z, Math.sin(best), 0, Math.cos(best), 0.8 + this.v * 0.35 + D.len * S, GROUP.Q_SOLID);
      if (h && h.info?.type !== 'terrain' && h.ny < 0.6) {
        if (this.st === 'charge') {
          // Cego de raiva não desvia: vai de cabeça no tronco ou na parede
          if (h.d < 0.9 + D.len * S) this.crash({ x: h.x, z: h.z, tree: h.info?.type === 'tree' ? h.info.i : undefined, peca: h.info?.type === 'build' ? h.info.p : undefined });
        } else {
          const n = Math.atan2(h.nx, h.nz), s = angDiff(n, best) > 0 ? 1 : -1;
          best = n + s * 1.25;
        }
      }
    }
    this.hd = best;
  }

  // ---- Sentidos ----
  sense(dt) {
    const P = this.w.pl, D = this.D, dx = P.x - this.x, dz = P.z - this.z, d = (this.dp = Math.hypot(dx, dz));
    if (P.hidden) {
      this.aw = Math.max(0, this.aw - dt * 0.4);
      return;
    }
    let s = 0;
    const an = Math.abs(angDiff(this.yaw, Math.atan2(dx, dz)));
    const range = D.see * P.vis * (D.mind === 'onca' ? 1 : lerp(1, 0.6, this.g.sky.night || 0));
    if (d < range * 1.25 && an < D.fov) {
      this.losT -= dt;
      if (this.losT <= 0) {
        this.losT = 0.3 + Math.random() * 0.2;
        const y = this.yy + this.D.h * this.scale * 0.9, ey = P.y + (P.low ? 0.7 : 1.3) - y, l = Math.hypot(dx, ey, dz) || 1;
        this.los = !this.g.phys.cast(this.x, y, this.z, dx / l, ey / l, dz / l, l - 0.5, GROUP.Q_SOLID);
      }
      if (this.los) s += clamp(1.25 - d / range) * 1.4 * (this.graze > 0.5 ? 0.62 : this.lie > 0.5 ? 0.5 : 1) * (an > 1.6 ? 0.6 : 1) * (P.low && D.mind !== 'onca' ? 0.7 : 1.6);
    }
    const nr = P.noise * D.hear;
    if (d < nr) s += (1 - d / nr) * 3;
    // Vento soprando do jogador para o animal leva o cheiro
    if (D.smell && P.wind > 0.12) {
      const R = 24 * D.smell * clamp(0.5 + P.wind * 0.6, 0.5, 1.2), c = -(P.wx * dx + P.wz * dz) / (d || 1);
      if (d < R && c > 0.72) s += (1 - d / R) * 0.9;
    }
    if (d < 1.6) s += 3;
    this.aw = clamp(this.aw + (s * 0.55 - 0.16) * dt, 0, 1.7);
    this.sees = s > 0.25;
    if (this.sees) {
      this.px = P.x;
      this.pz = P.z;
    }
  }
  hear(k) {
    this.aw = Math.min(1.7, this.aw + k);
    this.px = this.w.pl.x;
    this.pz = this.w.pl.z;
  }
  gaze() {
    const P = this.w.pl;
    this.look = P.head;
  }

  // ---- Rotina ----
  decide() {
    const D = this.D, g = this.g, r = Math.random(), h = g.time.h, W = g.weather, home = Math.hypot(this.x - this.grp.x, this.z - this.grp.z);
    this.pose();
    this.want = 0;
    if (D.mind === 'tartaruga') return this.turtle();
    if (this.boia) return this.nada();
    if (!this.awake || (W.rain > 0.65 && r < 0.6)) {
      if (r > 0.8) return this.idle();
      this.rest();
      this.sono = !this.awake && this.i % 4 ? 1 : 0; // sempre sobra um de vigia
      return;
    }
    if (home > D.range * 1.1) return this.roam(this.grp.x + rnd(-8, 8), this.grp.z + rnd(-8, 8), D.trot * 0.8);
    if (!this.lead) {
      // Segue o líder da manada
      const l = this.grp.l.find((a) => a.deadAt === null);
      if (l && l !== this) {
        const d = Math.hypot(l.x - this.x, l.z - this.z);
        if (d > (this.young ? 6 : 13)) return this.roam(l.x + rnd(-4, 4), l.z + rnd(-4, 4), d > 22 ? D.trot : D.walk * 1.2);
      }
    }
    if (D.crop && r < 0.5) {
      const p = g.farm.bait(this.x, this.z, 34);
      if (p) {
        this.crop = p;
        this.roam(p.x + rnd(-0.6, 0.6), p.z + rnd(-0.6, 0.6), D.walk * 1.3);
        this.st = 'crop';
        return;
      }
    }
    if (((h > 6 && h < 8.5) || (h > 16.5 && h < 19)) && r < 0.35) {
      const q = this.w.shore(this.x, this.z, 70);
      if (q) {
        this.roam(q.x, q.z, D.walk * 1.15);
        this.st = 'thirst';
        this.wt = q;
        return;
      }
    }
    if (D.caca && this.cacar()) return;
    if (D.banho && h > D.banho[0] && h < D.banho[1] && r < 0.6) {
      const q = this.w.shore(this.x, this.z, 60);
      if (q) {
        this.roam(q.x + Math.sin(q.yaw) * 7, q.z + Math.cos(q.yaw) * 7, D.walk * 1.2);
        this.st = 'banho';
        return;
      }
    }
    if (D.bask) return r < 0.62 ? this.rest(rnd(9, 26)) : r < 0.8 ? this.idle(1) : this.wander();
    if (D.mind === 'onca') return r < 0.75 ? this.wander(D.walk) : this.idle();
    if (D.mind === 'graxaim') {
      if (this.steal()) return;
      return r < 0.62 ? this.wander(r < 0.3 ? D.trot * 0.8 : D.walk) : r < 0.85 ? this.idle() : this.rest(rnd(5, 12));
    }
    if (r < 0.56) return this.feed();
    if (r < 0.88) return this.wander();
    return this.idle();
  }
  idle(al = 0) {
    this.set('idle', rnd(2, 6));
    this.alert = al;
    this.sit = this.D.sit && Math.random() < 0.5 ? this.D.sit : 0;
  }
  feed() {
    this.set('graze', rnd(6, 17));
    this.graze = 1;
    this.chew = true;
  }
  rest(T = rnd(14, 34)) {
    this.set('rest', T);
    this.lie = 1;
  }
  wander(v = this.D.walk) {
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * TAU, r = rnd(0.12, 0.6) * this.D.range, x = this.x + Math.cos(a) * r, z = this.z + Math.sin(a) * r;
      if (!this.bad(x, z) && Math.hypot(x - this.grp.x, z - this.grp.z) < this.D.range) return this.roam(x, z, v);
    }
    this.idle();
  }
  roam(x, z, v) {
    this.set('roam', clamp((Math.hypot(x - this.x, z - this.z) / v) * 1.8 + 3, 4, 40));
    this.go(x, z, v);
  }
  // Boiando: fica parado com o focinho de fora, muda de lugar, e uma hora volta para a margem
  nada() {
    const q = this.w.shore(this.x, this.z, 90), h = this.g.time.h, D = this.D, quer = D.banho && h > D.banho[0] && h < D.banho[1];
    if (!q || (quer && Math.random() < 0.75) || this.aw > 0.3) {
      this.set('boia', rnd(6, 16));
      if (Math.random() < 0.6) this.go(this.x + rnd(-6, 6), this.z + rnd(-6, 6), D.walk * 0.7);
      return;
    }
    this.roam(q.x - Math.sin(q.yaw) * 5, q.z - Math.cos(q.yaw) * 5, D.walk * 1.2);
  }
  // Predador com fome escolhe uma presa que esteja solta por perto
  cacar() {
    if (this.g.t < (this.farto || 0) || this.young) return false;
    let b = null, bd = 55;
    for (const a of this.w.active) if (a !== this && a.st !== 'dead' && !a.boia && !a.dono && this.D.caca.includes(a.sp)) {
      const d = Math.hypot(a.x - this.x, a.z - this.z);
      if (d < bd) {
        bd = d;
        b = a;
      }
    }
    if (!b) return false;
    this.alvo = b;
    this.bote = 0;
    this.set('caca', 24);
    this.low = 0.9;
    return true;
  }
  persegue() {
    const a = this.alvo, D = this.D, d = a ? Math.hypot(a.x - this.x, a.z - this.z) : 99;
    if (!a?.body || a.st === 'dead' || this.t > this.T || d > 80 || a.bola || a.boia) {
      this.farto = this.g.t + rnd(40, 90);
      return this.decide();
    }
    if (!this.bote && d > 13 && a.st !== 'flee') return this.go(a.x, a.z, D.walk * 1.7);
    if (!this.bote) {
      this.bote = 1;
      this.pose({ back: 0.6 });
      this.emit('pounce');
      a.flee(this.x, this.z, 14);
      a.escape();
    }
    a.fx = this.x;
    a.fz = this.z;
    this.go(a.x, a.z, D.run * 0.94);
    if (d < 0.75 + (D.len + a.D.len) * 0.9) {
      this.kx = this.kz = 0;
      a.die(1, this);
      this.pose({ graze: 1, chew: true });
      this.set('come', rnd(26, 44));
      this.go(a.x, a.z, 0);
      this.want = 0;
      this.hd = Math.atan2(a.x - this.x, a.z - this.z);
      this.farto = this.g.t + rnd(500, 900);
    }
  }
  // Comida largada perto de um acampamento é um convite
  steal() {
    let best = null, bd = 48 * 48;
    for (const d of this.g.drops.list) {
      if (!ITEMS[d.id].food || d.taken) continue;
      const p = d.mesh.position, q = (p.x - this.x) ** 2 + (p.z - this.z) ** 2;
      if (q < bd && Math.hypot(p.x - this.w.pl.x, p.z - this.w.pl.z) > 6 && !this.g.build.nearFire(p.x, p.z, 4)) {
        bd = q;
        best = d;
      }
    }
    if (!best) return false;
    this.prey = best;
    this.set('steal', 30);
    this.low = 0.5;
    this.go(best.mesh.position.x, best.mesh.position.z, this.D.trot * 0.8);
    return true;
  }
  // Foge com a comida atravessada na boca; acertado, larga e ela volta para o chão
  abocanha(d) {
    this.engole();
    const it = ITEMS[d.id], m = this.g.addMesh(it.model), G = m.geometry;
    G.boundingBox || G.computeBoundingBox();
    const s = G.boundingBox.getSize(new Vector3());
    // Lado mais comprido do objeto fica de través, como cachorro com graveto
    this.leva = { id: d.id, n: d.n, extra: d.extra, m, c: G.boundingBox.getCenter(new Vector3()), t: 12, gy: s.z > s.x && s.z >= s.y ? Math.PI / 2 : 0, gz: s.y > s.x && s.y > s.z ? Math.PI / 2 : 0 };
    this.g.drops.remove(d);
    this.boca(0);
  }
  boca(dt) {
    const o = this.leva;
    if ((o.t -= dt) < 0) return this.engole();
    this.mouth(_p);
    _q.setFromAxisAngle(CIMA, this.yaw + o.gy).multiply(_d.setFromAxisAngle(FRENTE, o.gz));
    _p.sub(_c.copy(o.c).applyQuaternion(_q));
    _p.y -= 0.012;
    o.m.matrix.compose(_p, _q, _um);
    o.m.matrixWorldNeedsUpdate = true;
  }
  engole() {
    if (this.leva) this.g.dropMesh(this.leva.m);
    this.leva = null;
  }
  larga() {
    const o = this.leva;
    if (!o) return;
    this.engole();
    this.mouth(_p);
    this.g.drops.spawn(o.id, o.n, _p.x, _p.y + 0.05, _p.z, [rnd(-0.5, 0.5), 1.4, rnd(-0.5, 0.5)], o.extra);
  }
  turtle() {
    const W = this.g.world;
    if (this.swim) {
      this.set('swim', rnd(10, 26));
      let k = 0;
      do {
        const a = Math.random() * TAU, r = rnd(6, 26);
        this.gx = this.x + Math.cos(a) * r;
        this.gz = this.z + Math.sin(a) * r;
      } while ((W.heightAt(this.gx, this.gz) > -1.1 || W.heightAt(this.gx, this.gz) < -6.5) && k++ < 14);
      this.want = rnd(0.5, 1.0);
    } else if (Math.random() < 0.55) this.set('sun', rnd(12, 40));
    else {
      this.set('crawl', rnd(9, 22));
      const a = Math.random() * TAU;
      this.gx = this.x + Math.cos(a) * 9;
      this.gz = this.z + Math.sin(a) * 9;
      this.want = 0.34;
    }
  }

  // ---- Reações ----
  flee(px = this.w.pl.x, pz = this.w.pl.z, T = 14, herd = true) {
    if (this.st === 'dead') return;
    const was = this.st === 'flee';
    this.pose({ tail: 1, back: this.D.mind === 'onca' ? 0.6 : 0.1 });
    this.set('flee', T);
    this.fx = px;
    this.fz = pz;
    this.rf = 0;
    this.carryLook = 0;
    if (!was) this.emit('flee');
    if (herd) for (const m of this.grp.l) if (m !== this && m.body && m.st !== 'dead' && m.st !== 'flee' && Math.hypot(m.x - this.x, m.z - this.z) < 30) m.scare = rnd(0.06, 0.5);
  }
  escape() {
    const D = this.D, away = Math.atan2(this.x - this.fx, this.z - this.fz) + (D.zig ? rnd(-0.9, 0.9) : 0);
    let best = away, bs = 1e9;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = away + o, x = this.x + Math.sin(a) * 24, z = this.z + Math.cos(a) * 24;
      let c = Math.abs(o) - (D.nada && this.g.world.waterLevel(x, z) > this.g.world.heightAt(x, z) + 0.6 ? 1.6 : 0) + (this.bad(x, z) ? 4 : 0) + (this.bad(this.x + Math.sin(a) * 11, this.z + Math.cos(a) * 11) ? 5 : 0) + Math.hypot(x - this.grp.x, z - this.grp.z) * 0.006;
      if (c < bs) {
        bs = c;
        best = a;
      }
    }
    const q = D.nada && !this.boia && this.w.shore(this.x, this.z, 46), P = this.w.pl;
    if (q && Math.hypot(q.x - P.x, q.z - P.z) > this.dp * 0.7) best = Math.atan2(q.x + Math.sin(q.yaw) * 9 - this.x, q.z + Math.cos(q.yaw) * 9 - this.z);
    this.go(this.x + Math.sin(best) * 30, this.z + Math.cos(best) * 30, D.run * (this.hp < this.maxHp * 0.5 ? 0.66 : 1) * (this.young ? 0.86 : 1));
    this.rf = D.zig ? rnd(0.35, 0.8) : rnd(1.0, 1.7);
  }
  wary() {
    this.pose({ alert: 1 });
    this.set('alert', rnd(3, 5));
    this.want = 0;
    this.gaze();
    if (this.D.hop) this.sit = 1;
    if (Math.random() < 0.6) this.emit('alarm');
  }

  think(dt) {
    const D = this.D, P = this.w.pl;
    this.t += dt;
    this.cool -= dt;
    this.sense(dt);
    if (this.scare !== undefined && (this.scare -= dt) <= 0) {
      this.scare = undefined;
      if (this.st !== 'flee' && !this.hostile) this.flee(P.x, P.z, 12, false);
    }
    if (++this.obT % 2 === 0) this.around();
    if (this.st === 'caca' && (this.dp > 14 || P.hidden || this.aw < 0.5)) this.persegue();
    else if (this.st === 'come' && this.t > this.T) {
      // Terminou a refeição: não sobra nada da presa
      if (this.alvo?.st === 'dead') {
        this.alvo.loot = null;
        this.alvo.fadeTo = 1.01;
      }
      this.alvo = null;
      this.rest(rnd(20, 40));
    } else this['mind_' + D.mind](dt, P);
    if (this.want > 0.05) this.steer();
  }
  // Estados calmos comuns; devolve true se cuidou de tudo
  calm(dt) {
    const g = this.g, dg = Math.hypot(this.gx - this.x, this.gz - this.z), D = this.D;
    switch (this.st) {
      case 'roam':
        if (dg < 0.8 + this.v * 0.3 || this.t > this.T) this.decide();
        break;
      case 'crop':
        if (!this.crop.k || this.t > this.T + 20) return this.decide();
        if (dg < 0.75 + D.len * this.scale) {
          this.want = 0;
          this.pose({ graze: 1, chew: true });
          if ((this.eat = (this.eat || 0) + dt) > 4.5) {
            this.eat = 0;
            g.farm.nibble(this.crop);
            if (Math.random() < 0.3) this.wander();
          }
        }
        break;
      case 'thirst':
        if (dg < 0.7 || (this.v < 0.1 && this.t > 5) || this.t > this.T) {
          this.want = 0;
          this.hd = this.wt.yaw;
          this.pose({ graze: 0.92 });
          this.set('drink', rnd(5, 9));
        }
        break;
      case 'drink':
        this.hd = this.wt.yaw;
        if ((this.rip = (this.rip || 0) - dt) < 0 && this.t > 1.4) {
          this.rip = rnd(0.7, 1.5);
          const l = g.world.waterLevel(this.x + Math.sin(this.yaw) * D.len * 2.2, this.z + Math.cos(this.yaw) * D.len * 2.2);
          if (l > -900) g.parts.spawn(this.x + Math.sin(this.yaw) * D.len * 2.2, l + 0.02, this.z + Math.cos(this.yaw) * D.len * 2.2, 0, 0, 0, FX.ring);
          this.emit('drink');
        }
        if (this.t > this.T) this.decide();
        break;
      case 'graze':
        if (this.t > this.T) this.decide();
        else if (this.t > 3 && Math.random() < dt * 0.13) {
          this.pose({ alert: 0.5 }); // ergue a cabeça para conferir
          this.set('idle', rnd(1.2, 2.6));
        } else if (Math.random() < dt * 0.35) this.emit('eat');
        break;
      default:
        if (this.t > this.T) this.decide();
    }
  }
  react() {
    // Comum às presas: congela, depois dispara
    const D = this.D;
    if (this.boia && D.nada) {
      // Já está na água: afunda quando alguém chega perto e fica de olho
      if (this.dp < 11 && this.fundo <= 0 && this.aw > 0.5) {
        this.fundo = rnd(3, 5.5);
        this.emit('mergulha');
      }
      if (this.st === 'flee' && this.t > 1.5 && this.dp > 8) return this.nada(), true;
      if (this.st !== 'flee') {
        if (this.dp < 9 && this.aw > 0.6) return this.flee(), this.escape(), true;
        return false;
      }
    }
    if (this.st === 'flee') {
      this.rf -= this.dtk;
      if (this.rf <= 0) this.escape();
      if (this.t > 3 && (this.dp > D.flee || this.t > this.T)) {
        this.aw = 0.45;
        this.wary();
      }
      return true;
    }
    if (this.aw > 1) {
      this.flee();
      this.escape();
      return true;
    }
    if (this.aw > 0.42 && this.st !== 'alert') {
      this.wary();
      return true;
    }
    if (this.st === 'alert') {
      this.gaze();
      this.hd = this.D.hop ? this.yaw : turnTo(this.yaw, Math.atan2(this.w.pl.x - this.x, this.w.pl.z - this.z) + 0.6, 0.4);
      if (this.aw < 0.22 && this.t > 2.2) this.decide();
      return true;
    }
    return false;
  }
  mind_presa(dt) {
    this.dtk = dt;
    if (!this.react()) this.calm(dt);
  }
  mind_graxaim(dt, P) {
    this.dtk = dt;
    if (this.st === 'steal') {
      const d = this.prey;
      if (!d || d.taken || !this.g.drops.list.has(d) || this.t > this.T) return this.decide();
      if (this.dp < 5.5 || this.aw > 1.35) {
        this.flee();
        return this.escape();
      }
      this.go(d.mesh.position.x, d.mesh.position.z, this.D.trot * 0.8);
      if (Math.hypot(this.gx - this.x, this.gz - this.z) < 0.55) {
        const nm = ITEMS[d.id].name;
        this.abocanha(d);
        this.emit('steal');
        if (this.dp < 45) bus.emit('toast', { t: `${this.D.name} levou: ${nm}. Acerte antes que suma ou guarde comida em caixas.`, k: 'warn' });
        this.flee(P.x, P.z, 9);
        return this.escape();
      }
      return;
    }
    if (!this.react()) this.calm(dt);
  }
  mind_cabra(dt, P) {
    this.dtk = dt;
    if (this.st === 'butt') return this.butt();
    // Encurralada e com alguém colado: investe curto
    if (!this.young && this.male && this.dp < 3.4 && this.aw > 0.8 && this.cool <= 0 && !P.hidden) {
      this.pose({ back: 1, head: 0.5 });
      this.set('butt', 1.6);
      this.hitP = false;
      this.emit('threat');
      return;
    }
    if (!this.react()) this.calm(dt);
  }
  butt() {
    const P = this.w.pl;
    if (this.t < 0.55) {
      this.want = 0;
      this.hd = Math.atan2(P.x - this.x, P.z - this.z);
      return;
    }
    this.go(P.x, P.z, 6);
    this.hd = Math.atan2(P.x - this.x, P.z - this.z);
    if (this.hitP || this.t > this.T) {
      this.cool = 6;
      this.flee();
      this.escape();
    }
  }

  // ---- Javali: avisa, investe em linha reta, passa do ponto ----
  mind_javali(dt, P) {
    this.dtk = dt;
    const D = this.D, d = this.dp;
    if (this.young || (D.soMacho && !this.male)) return this.mind_presa(dt);
    switch (this.st) {
      case 'threat':
        this.want = 0;
        this.hd = Math.atan2(P.x - this.x, P.z - this.z);
        this.gaze();
        this.act ??= { k: 'paw', t: 0 };
        if ((this.snT = (this.snT || 0) - dt) < 0) {
          this.snT = rnd(0.6, 1.0);
          this.emit('threat');
          const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
          for (let i = 0; i < 3; i++) this.g.parts.spawn(this.x + s * 0.8 * this.scale, this.yy + 0.38 * this.scale, this.z + c * 0.8 * this.scale, s * 1.6 + rnd(-0.3, 0.3), -0.1, c * 1.6 + rnd(-0.3, 0.3), FX.breath);
          this.g.parts.dust(this.x + s * 0.3, this.yy + 0.03, this.z + c * 0.3, this.g.soil(this.x, this.z), 0.7);
        }
        if (d > 16 && this.t > 0.8) {
          this.aw = 0.4;
          this.wary();
        } else if ((this.t > this.T || (d < 3.2 && this.t > 0.7)) && Math.abs(angDiff(this.yaw, this.hd)) < 0.3) this.charge();
        return;
      case 'charge': {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        // Curva pouco durante a corrida: dá para sair da frente
        if (!this.past) {
          const a = Math.atan2(P.x - this.x, P.z - this.z), e = angDiff(this.yaw, a);
          if (Math.abs(e) > 1.15 && d < 6 && this.t > 0.35) this.past = true;
          else {
            const y = turnTo(this.yaw, a, 0.5);
            this.gx = this.x + Math.sin(y) * 12;
            this.gz = this.z + Math.cos(y) * 12;
          }
        } else {
          this.gx = this.x + s * 10;
          this.gz = this.z + c * 10;
          this.pt = (this.pt || 0) + dt;
        }
        this.want = D.run * (this.pt > 0.45 ? 0.35 : 1);
        if (this.t > 2.8 || this.pt > 1.1 || this.hitP) this.recover(this.hitP ? 2.4 : 1.5);
        return;
      }
      case 'recover':
        // Toma distância antes de encarar de novo
        if (this.t < this.T) {
          if (this.t < this.T * 0.62 && d < 11) {
            const a = Math.atan2(this.x - P.x, this.z - P.z) + 0.45 * (this.i % 2 ? 1 : -1);
            this.go(this.x + Math.sin(a) * 6, this.z + Math.cos(a) * 6, D.trot * 1.35);
          } else {
            this.want = 0;
            this.hd = Math.atan2(P.x - this.x, P.z - this.z);
          }
          return;
        }
        if (++this.rounds >= 3 || this.hp < this.maxHp * 0.35 || P.hidden) {
          this.rounds = 0;
          this.cool = 25;
          this.flee();
          return this.escape();
        }
        return d < 15 ? this.menace(0.9) : this.wary();
      case 'stun':
        this.want = 0;
        if (this.t > this.T) this.recover(1.6);
        return;
      default:
    }
    if (this.st === 'flee') return void this.react();
    if (this.cool <= 0 && !P.hidden) {
      const near = d < (this.g.time.night ? 11 : 8.5);
      if (near && this.aw > 0.55) return this.menace(1.7);
      if (this.aw > 0.5 && this.st !== 'alert') return this.wary();
      if (this.st === 'alert') {
        this.gaze();
        if (this.aw > 1.25 && d < 22 && this.t > 2) {
          // Prefere se afastar quando ainda há distância
          const a = Math.atan2(this.x - P.x, this.z - P.z);
          this.aw = 0.5;
          this.pose();
          return this.roam(this.x + Math.sin(a) * 18, this.z + Math.cos(a) * 18, D.trot);
        }
        if (this.aw < 0.25 && this.t > 2) this.decide();
        return;
      }
    } else if (this.st === 'alert') return void this.react();
    this.calm(dt);
  }
  menace(T) {
    this.pose({ back: 1, head: 0.24 });
    this.set('threat', T);
    this.act = { k: 'paw', t: 0 };
    this.want = 0;
    this.snT = 0;
    this.w.warn(this);
  }
  charge() {
    this.pose({ back: 1, head: 0.34 });
    this.set('charge');
    this.past = this.hitP = false;
    this.pt = 0;
    this.emit('charge');
  }
  recover(T) {
    this.pose({ back: 0.4 });
    this.set('recover', T);
  }
  crash(o) {
    if (this.st !== 'charge' || this.v < 4.5) return;
    this.v = 0;
    this.want = 0;
    this.pose({ head: 0.35, jaw: 0.3 });
    this.set('stun', 2.6);
    this.body.flinch?.(1, 1);
    this.hp -= 8;
    const y = this.yy + 0.6;
    if (o.tree !== undefined) this.g.trees.shake?.(o.tree, 0.7);
    if (o.peca) this.g.build.casa.fere(o.peca, 40, o.x, y, o.z);
    this.g.parts.chips(o.x, y, o.z, -Math.sin(this.yaw), -Math.cos(this.yaw), [0.35, 0.26, 0.18], 8, this.yy);
    this.g.player.cam.shake(clamp(0.6 - this.dp / 30) * 0.5);
    this.emit('crash');
    if (this.hp <= 0) this.die(1);
  }

  // ---- Onça: ronda, espreita, rosna, salta ----
  mind_onca(dt, P) {
    this.dtk = dt;
    const D = this.D, d = this.dp, day = !this.awake, fire = P.fire, face = Math.atan2(P.x - this.x, P.z - this.z);
    const seen = P.fx * -Math.sin(face) + P.fz * -Math.cos(face); // 1 = o jogador olha para ela
    switch (this.st) {
      case 'stalk': {
        this.pose({ low: 1, back: 0.35, tail: 0.1 });
        this.gaze();
        if (P.hidden || d > 75) return this.decide();
        if (fire) {
          // Fogo segura a distância; depois de um tempo ela desiste
          this.fear = (this.fear || 0) + dt;
          if (this.fear > 26) {
            this.fear = 0;
            this.cool = 60;
            this.flee(P.x, P.z, 9);
            return this.escape();
          }
        } else this.fear = Math.max(0, (this.fear || 0) - dt * 0.5);
        const ring = fire ? 19 : lerp(19, 9, clamp(this.t / 20)), look = !D.bando && seen > 0.72 && d < 26 && this.los;
        if (look && d > 8) this.want = 0; // parada quando encarada
        else if (d > ring + 2) this.go(P.x, P.z, look ? 0 : d > 34 ? D.trot : D.walk * 1.25);
        else {
          // Rodeia fora do campo de visão
          const a = D.bando ? this.lado() : Math.atan2(this.x - P.x, this.z - P.z) + this.dir * 0.6;
          this.go(P.x + Math.sin(a) * ring, P.z + Math.cos(a) * ring, D.bando ? D.trot : D.walk);
        }
        if (!fire && (this.t > this.T || d < 7)) this.growl();
        return;
      }
      case 'growl':
        this.want = 0;
        this.hd = face;
        this.gaze();
        if (this.t > this.T) {
          if (day && d > 13) return this.leaveAlone();
          if (fire && d > 4) {
            this.set('stalk', 14);
            return;
          }
          if (this.vez()) this.close();
          else this.circle();
        }
        return;
      case 'close':
        this.gaze();
        if (P.hidden || (fire && d > 5)) return this.leaveAlone();
        this.go(P.x, P.z, D.run * 0.85);
        if (d < 1.7 && this.cool <= 0) return this.swipe();
        if (d < 5.6 && d > 2.4 && Math.abs(angDiff(this.yaw, face)) < 0.35) return this.pounce();
        if (this.t > 7) this.circle();
        return;
      case 'circle': {
        const a = D.bando ? this.lado() : Math.atan2(this.x - P.x, this.z - P.z) + this.dir * 0.8;
        this.pose({ low: 0.5, back: 0.8 });
        this.gaze();
        this.go(P.x + Math.sin(a) * 9.5, P.z + Math.cos(a) * 9.5, D.trot * 1.4);
        if (this.t > this.T) this.rounds >= 3 ? this.leaveAlone() : fire ? this.set('stalk', 12) : this.growl(0.8);
        return;
      }
      case 'swipe':
        this.want = 0;
        this.hd = face;
        if (this.t > 0.5) this.circle();
        return;
      case 'stun':
        this.want = 0;
        if (this.t > this.T) this.circle();
        return;
      case 'pounce':
        return;
      default:
    }
    if (this.st === 'flee') return void this.react();
    if (this.cool <= 0 && !P.hidden && !this.g.sleeping) {
      if (day) {
        // De dia descansa; só reage a quem invade
        if (d < 15 && this.aw > 0.35) return this.growl(2.6);
      } else if (this.aw > 0.4 || (d < 30 && this.sees)) {
        this.set('stalk', rnd(10, 20));
        this.dir = Math.random() < 0.5 ? 1 : -1;
        this.emit('stalk');
        if (D.bando) for (const m of this.grp.l) if (m !== this && m.body && m.st !== 'dead' && !m.hostile && m.cool <= 0) {
          m.set('stalk', rnd(10, 20));
          m.dir = 1;
          m.aw = Math.max(m.aw, 0.6);
        }
        return;
      }
    }
    this.calm(dt);
  }
  // Alcateia: cada um tem o seu lado do cerco, que gira devagar, e só um ataca por vez
  lado() {
    const L = this.grp.l.filter((m) => m.deadAt === null);
    return (Math.max(0, L.indexOf(this)) / Math.max(1, L.length)) * TAU + this.g.t * 0.16 + (this.grp.x % 6);
  }
  vez() {
    return !this.D.bando || !this.grp.l.some((m) => m !== this && m.body && (m.st === 'close' || m.st === 'pounce' || m.st === 'swipe'));
  }
  // ---- Urso e tamanduá: ficam em pé, avisam, e só então usam as garras ----
  mind_urso(dt, P) {
    this.dtk = dt;
    const D = this.D, d = this.dp, face = Math.atan2(P.x - this.x, P.z - this.z);
    switch (this.st) {
      case 'threat':
        this.want = 0;
        this.hd = face;
        this.gaze();
        this.ergue = this.t > 0.15 && this.t < this.T ? 1 : 0;
        if ((this.snT = (this.snT || 0) - dt) < 0) {
          this.snT = rnd(1.0, 1.6);
          this.emit('growl');
        }
        this.jaw = Math.max(0, Math.sin(this.t * 3.4)) * 0.9;
        if (P.hidden || d > D.bravo * 1.7) {
          this.aw = 0.3;
          this.cool = 5;
          return this.decide();
        }
        if (d < 2.1 && this.t > 0.6) return this.swipe();
        if (this.t > this.T) {
          if (D.persegue && d < D.bravo * 1.25) return this.close();
          // Quem só se defende espera um pouco e vai embora
          this.cool = 3;
          this.flee(P.x, P.z, 8, false);
          this.escape();
        }
        return;
      case 'close':
        this.gaze();
        if (P.hidden || d > 26) return this.leaveAlone();
        this.go(P.x, P.z, D.run * (this.hp < this.maxHp * 0.4 ? 0.8 : 0.95));
        if (d < 1.9 + D.len * 0.5 && Math.abs(angDiff(this.yaw, face)) < 0.7) return this.swipe();
        if (this.t > 6) return ++this.rounds > 3 ? this.leaveAlone() : this.brada(1.6);
        return;
      case 'swipe':
        this.hd = face;
        this.want = this.t < 0.2 && d > 1.2 ? D.trot : 0;
        if (this.t > 0.62) {
          if (!D.persegue) return this.recover(0.9);
          if (d < 2.4 && this.seq < 2) {
            this.seq++;
            return this.swipe(true);
          }
          return this.recover(1.3);
        }
        return;
      case 'recover':
        this.want = 0;
        this.hd = face;
        if (this.t < this.T) return;
        if (!D.persegue || ++this.rounds > 4 || this.hp < this.maxHp * 0.22) {
          this.rounds = 0;
          return this.leaveAlone();
        }
        return d < 12 ? this.close() : this.brada(1.4);
      case 'stun':
        this.want = 0;
        if (this.t > this.T) this.recover(0.8);
        return;
      default:
    }
    if (this.st === 'flee') return void this.react();
    if (!P.hidden && this.cool <= 0 && d < D.bravo && (this.aw > 0.5 || d < D.bravo * 0.5)) return this.brada(D.persegue ? 2.6 : 2.2);
    if (!D.persegue) {
      if (!this.react()) this.calm(dt);
      return;
    }
    if (this.aw > 0.5 && this.st !== 'alert' && d < 30) return this.wary();
    if (this.st === 'alert') {
      this.gaze();
      this.hd = face;
      if (this.aw < 0.3 && this.t > 2) this.decide();
      return;
    }
    this.calm(dt);
  }
  // Ergue-se e ronca
  brada(T) {
    this.pose({ back: 0.6 });
    this.set('threat', T);
    this.want = 0;
    this.snT = 0;
    this.seq = 0;
    this.w.warn(this);
  }
  // ---- Tatu-bola: corre pouco e fecha ----
  mind_tatu(dt, P) {
    this.dtk = dt;
    if (this.st === 'bola') {
      this.bola = 1;
      this.want = 0;
      if (this.dp < 4 && !P.hidden && this.t > this.T - 1.5) this.T = this.t + 1.6; // só abre quando sossega
      if (this.t > this.T) {
        this.pose();
        this.aw = 0.5;
        this.set('idle', rnd(1.2, 2.4));
        this.alert = 0.6;
        this.emit('abre');
      }
      return;
    }
    if (!P.hidden && this.dp < 3.4 && this.aw > 0.5) return this.fecha();
    if (!this.react()) this.calm(dt);
  }
  fecha() {
    const v = this.v;
    this.pose({ bola: 1 });
    this.set('bola', rnd(5, 9));
    this.want = 0;
    // Embalado na corrida, sai rolando
    if (v > 1.5) {
      this.kx += Math.sin(this.yaw) * v * 1.2;
      this.kz += Math.cos(this.yaw) * v * 1.2;
    }
    this.v = 0;
    this.emit('tuck');
  }
  growl(T = 1.9) {
    this.pose({ low: 0.6, back: 1, jaw: 0.7, tail: 0.2 });
    this.set('growl', T);
    this.dir ??= 1;
    this.emit('growl');
    this.w.warn(this);
  }
  close() {
    this.pose({ back: 0.8, low: 0.2 });
    this.set('close');
    this.hitP = false;
  }
  circle() {
    this.rounds++;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.set('circle', rnd(1.6, 3.2));
  }
  leaveAlone() {
    this.rounds = 0;
    this.cool = rnd(50, 90);
    this.flee(this.w.pl.x, this.w.pl.z, 10);
    this.escape();
  }
  swipe(seg) {
    this.pose({ back: 1, jaw: 0.8, ergue: this.D.pe ? 0.55 : 0, act: { k: 'swipe', t: 0, e: seg && this.seq % 2 ? 1 : 0 } });
    if (!seg) this.seq = 0;
    this.set('swipe');
    this.cool = 1.2;
    this.hitP = false;
    this.emit('swipe');
  }
  pounce() {
    const P = this.w.pl, T = 0.56, tx = P.x + P.vx * T * 0.75, tz = P.z + P.vz * T * 0.75;
    this.pose({ back: 1, jaw: 1 });
    this.set('pounce', T);
    this.jx = this.x;
    this.jz = this.z;
    const d = Math.hypot(tx - this.x, tz - this.z) || 1, k = Math.min(d + 0.4, 6.4) / d;
    this.tx = this.x + (tx - this.x) * k;
    this.tz = this.z + (tz - this.z) * k;
    this.yaw = this.hd = Math.atan2(tx - this.x, tz - this.z);
    this.hitP = false;
    this.emit('pounce');
  }
  mind_tartaruga(dt, P) {
    const d = this.dp, W = this.g.world, h = W.heightAt(this.x, this.z);
    if (!this.swim && d < 2.6 && !P.hidden) {
      if (!this.tuck) this.emit('tuck');
      this.pose({ tuck: 1 });
      this.want = 0;
      this.set('tuck', 3);
      return;
    }
    if (this.st === 'tuck') {
      if (this.t > this.T) this.decide();
      return;
    }
    if (d < 9 && !this.swim) this.gaze();
    else this.look = null;
    if (this.swim && h > -0.55) this.swim = 0;
    else if (!this.swim && h < -0.75) {
      this.swim = 1;
      this.decide();
    }
    if (Math.hypot(this.gx - this.x, this.gz - this.z) < 1 || this.t > this.T) this.decide();
    this.hd = Math.atan2(this.gx - this.x, this.gz - this.z);
  }

  // ---- Movimento a cada quadro ----
  move(dt) {
    const D = this.D, S = this.scale, W = this.g.world, P = this.w.pl;
    if (this.act) this.act.t += dt;
    if (this.st === 'pounce') return this.fly(dt);
    const y0 = this.yaw, want = this.want, sp = this.v;
    let v = approach(sp, this.boia ? Math.min(want, D.trot * 0.8) : want, (want > sp ? D.acc : D.acc * 1.1) * dt);
    if (D.hop && v > 0.05 && this.body) v = Math.max(0.3, v); // saltita, não desliza
    this.v = v;
    const rate = D.turn * lerp(1.25, 0.55, clamp(v / D.run)) * (this.st === 'charge' ? 0.55 : 1), e = angDiff(this.yaw, this.hd);
    if (v > 0.05 || Math.abs(e) > 0.25 || this.st === 'threat' || this.st === 'growl') this.yaw = turnTo(this.yaw, this.hd, rate * dt * clamp(Math.abs(e) * 2.2, 0.15, 1));
    this.w_ = lerp(this.w_, angDiff(y0, this.yaw) / Math.max(dt, 1e-4), 1 - Math.exp(-12 * dt));
    let m = v;
    if (D.mind === 'tartaruga') m = this.swim ? v : v * (this.body.push || 0) * 1.7;
    // Só avança com o corpo mais ou menos alinhado
    m *= clamp(1.25 - Math.abs(e) * 0.7, 0.15, 1);
    let nx = this.x + Math.sin(this.yaw) * m * dt + this.kx * dt, nz = this.z + Math.cos(this.yaw) * m * dt + this.kz * dt;
    const kd = Math.exp(-5.5 * dt);
    this.kx *= kd;
    this.kz *= kd;
    const rr = D.r * S;
    for (const o of this.obs) {
      const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz) || 1e-3, q = o.r + rr;
      if (d < q) {
        if (this.st === 'charge' && v > 5) this.crash({ ...o, x: o.x + (dx / d) * o.r, z: o.z + (dz / d) * o.r });
        nx = o.x + (dx / d) * q;
        nz = o.z + (dz / d) * q;
      }
    }
    // Não atravessa o jogador
    const px = nx - P.x, pz = nz - P.z, pd = Math.hypot(px, pz) || 1e-3, pr = rr + 0.3;
    if (pd < pr && Math.abs(this.yy - P.y) < 1.2 && !D.safe) {
      nx = P.x + (px / pd) * pr;
      nz = P.z + (pz / pd) * pr;
    }
    const b = this.bad(nx, nz);
    if (b && !this.bad(this.x, this.z)) {
      this.v *= 0.5;
      this.stuck += dt * 3;
    } else {
      const adv = Math.hypot(nx - this.x, nz - this.z);
      if (want > 0.3 && adv < want * dt * 0.2) this.stuck += dt;
      else this.stuck = Math.max(0, this.stuck - dt);
      this.x = nx;
      this.z = nz;
    }
    if (this.stuck > 1.1) {
      this.stuck = 0;
      this.bias = -(this.bias || 1);
      if (this.st === 'flee') this.rf = 0;
      else if (!this.hostile) this.decide();
      else if (this.st === 'charge') this.recover(0.5);
    }
    const h = W.heightAt(this.x, this.z);
    if (D.nada) this.flutua(h, dt);
    if (this.boia) return this.contact();
    if (this.bola) this.rola(dt);
    if (D.mind === 'tartaruga' && this.swim) {
      // Nada a meia água e sobe para respirar
      const dp = -h, t = this.g.t * 0.12 + this.i, up = smoothstep(0.82, 1, Math.sin(t)), ty = lerp(-Math.min(dp - 0.45, 0.9 + dp * 0.35), -0.12, up);
      this.tilt = clamp((this.yy - ty) * 0.5, -0.45, 0.45);
      this.yy = lerp(this.yy, ty, 1 - Math.exp(-0.8 * dt));
    } else this.yy = h;
    this.contact();
  }
  // Onde o fundo some debaixo das patas, boia com o lombo de fora
  flutua(h, dt) {
    const D = this.D, S = this.scale, l = this.g.world.waterLevel(this.x, this.z), f = D.nada * D.h * S;
    if (l < h + f || l < 0.3) {
      if (this.boia) {
        this.boia = this.fundo = 0;
        this.ground = null;
        this.body.fresh = true;
      }
      return;
    }
    if (!this.boia) {
      this.boia = 1;
      this.ground = this.chaoAgua ??= () => this.yy;
      this.yy = h;
      if (this.v > 2) this.g.parts.splash(this.x, l, this.z, 0.7 + D.r);
      if (this.lie) this.pose();
    }
    this.fundo -= dt;
    // De mergulho só sobram os anéis na superfície
    const alvo = l - f - (this.fundo > 0 ? D.h * S * (1.05 - D.nada) + 0.10 : 0) + Math.sin(this.g.t * 1.7 + this.i) * 0.02;
    this.yy += (Math.max(h, alvo) - this.yy) * (1 - Math.exp(-3.2 * dt));
    if (this.v > D.trot * 0.8) this.v = Math.max(D.trot * 0.8, this.v - 14 * dt);
    if ((this.anel = (this.anel || 0) - dt * (0.6 + this.v)) < 0) {
      this.anel = 0.9;
      this.g.parts.spawn(this.x, l + 0.02, this.z, 0, 0, 0, FX.ring);
    }
  }
  // Bola: rola com o empurrão e com a ladeira
  rola(dt) {
    const W = this.g.world, e = 0.35, gx = (W.heightAt(this.x + e, this.z) - W.heightAt(this.x - e, this.z)) / (2 * e), gz = (W.heightAt(this.x, this.z + e) - W.heightAt(this.x, this.z - e)) / (2 * e), k = Math.exp(4.4 * dt);
    this.kx = this.kx * k - gx * 5 * dt;
    this.kz = this.kz * k - gz * 5 * dt;
    const v = Math.hypot(this.kx, this.kz), P = this.w.pl;
    if (v > 6) (this.kx *= 6 / v), (this.kz *= 6 / v);
    this.giro += (v * dt) / (0.108 * this.scale);
    if (v > 0.4) this.yaw = this.hd = Math.atan2(this.kx, this.kz);
    else if (Math.hypot(gx, gz) < 0.12) (this.kx *= 0.9), (this.kz *= 0.9);
    // Um esbarrão de quem passa correndo é um chute
    if (this.dp < 0.75 && P.v > 1.5) {
      this.kx += P.vx * 0.55;
      this.kz += P.vz * 0.55;
    }
  }
  // Salto da onça: arco balístico até onde o jogador estava indo
  fly(dt) {
    this.jt = (this.jt || 0) + dt;
    const k = clamp(this.jt / this.T), P = this.w.pl;
    this.x = lerp(this.jx, this.tx, k);
    this.z = lerp(this.jz, this.tz, k);
    this.yy = this.g.world.heightAt(this.x, this.z);
    this.air = 4 * k * (1 - k) * 0.85;
    this.leap = smoothstep(0, 0.25, k) * smoothstep(1, 0.72, k);
    this.tilt = lerp(-0.42, 0.35, k);
    this.v = this.D.run * 0.7;
    if (!this.hitP && k > 0.35 && Math.hypot(P.x - this.x, P.z - this.z) < 1.15 && Math.abs(P.y - this.yy - this.air) < 1.5) this.bite(this.D.dmg, this.D.knock);
    if (k >= 1) {
      this.jt = 0;
      this.air = this.leap = this.tilt = 0;
      this.body.fresh = true;
      this.g.parts.dust(this.x, this.yy + 0.05, this.z, this.g.soil(this.x, this.z), 0.9);
      this.emit('landed');
      if (this.st === 'pounce') this.circle();
    }
  }
  // Contato de ataque sincronizado com a pose
  contact() {
    const P = this.w.pl, S = this.scale, D = this.D;
    if (this.hitP || P.hidden) return;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = D.len * S + 0.35, d = Math.hypot(P.x - this.x - s * f, P.z - this.z - c * f);
    if (Math.abs(P.y - this.yy) > 1.3) return;
    if ((this.st === 'charge' && !this.past) || (this.st === 'butt' && this.t > 0.55)) {
      if (d < 0.72 && this.v > 2.2) {
        this.act = { k: 'gore', t: 0 };
        this.bite(D.dmg * clamp(this.v / D.run + 0.25, 0.6, 1.1), D.knock);
      }
    } else if (this.st === 'swipe' && this.t > 0.17 && this.t < 0.34 && d < 1.15) this.bite(D.dmg * 0.6, D.knock * 0.5);
  }
  bite(n, knock) {
    this.hitP = true;
    const r = this.g.combat.hurt(n, this.x, this.z, { kind: this.sp, knock });
    this.emit('hit', { n: r });
    if (r === -1) {
      // Defesa perfeita atordoa
      this.kx = -Math.sin(this.yaw) * 5;
      this.kz = -Math.cos(this.yaw) * 5;
      this.air = this.leap = this.tilt = 0;
      this.jt = 0;
      this.body.fresh = true;
      this.pose({ head: 0.3 });
      this.set('stun', 1.7);
      this.want = 0;
    }
    return r;
  }

  // ---- Ferimento e morte ----
  hurt(n, fx, fz, o = {}) {
    if (this.st === 'dead') return;
    const g = this.g, a = Math.atan2(this.x - fx, this.z - fz), side = angDiff(this.yaw, a) > 0 ? 1 : -1;
    if (this.D.safe) {
      this.pose({ tuck: 1 });
      this.set('tuck', 6);
      this.want = 0;
      this.emit('tuck');
      bus.emit('clank', { x: this.x, y: this.yy + 0.2, z: this.z, mat: 'madeira' });
      return;
    }
    if (this.bola) {
      // Fechado, quase nada atravessa
      n *= 0.12;
      this.kx += Math.sin(a) * 3.4;
      this.kz += Math.cos(a) * 3.4;
      this.T = this.t + rnd(5, 8);
      bus.emit('clank', { x: this.x, y: this.yy + 0.12, z: this.z, mat: 'madeira' });
    }
    this.hp -= n;
    this.larga();
    const k = clamp(n / this.maxHp, 0.15, 1), f = (o.heavy ? 5.2 : 2.6) / Math.sqrt(0.5 + this.D.r * 3);
    this.kx = Math.sin(a) * f;
    this.kz = Math.cos(a) * f;
    this.body.flinch?.(side, k);
    const c = this.D.cor || FUR[this.sp], y = this.yy + this.D.h * this.scale * 0.6;
    for (let i = 0; i < 5; i++) g.parts.spawn(this.x + rnd(-0.12, 0.12) - Math.sin(a) * this.D.r, y + rnd(-0.1, 0.15), this.z + rnd(-0.12, 0.12) - Math.cos(a) * this.D.r, Math.sin(a) * rnd(0.3, 1.4), rnd(0.2, 1.1), Math.cos(a) * rnd(0.3, 1.4), { ...FX.fur, col: c });
    if (this.hp <= 0) return this.die(side);
    this.emit('hurt', { n });
    this.aw = 1.6;
    this.jt = 0;
    this.air = this.leap = this.tilt = 0;
    if (this.D.mind === 'tatu') return this.bola ? undefined : this.fecha();
    if (this.D.mind === 'urso') {
      if (this.hostile || this.st === 'swipe' || this.st === 'recover') return;
      if (this.hp < this.maxHp * 0.2 || (!this.D.persegue && this.dp > 6)) return this.flee(fx, fz, 16), this.escape();
      this.cool = 0;
      return this.brada(0.8);
    }
    if (this.D.mind === 'javali' && !this.young && (!this.D.soMacho || this.male) && this.hp > this.maxHp * 0.3) {
      if (this.st === 'charge' || this.st === 'recover') return;
      this.cool = 0;
      return this.menace(0.55);
    }
    if (this.D.mind === 'onca') {
      if (this.hp < this.maxHp * 0.4) {
        this.leaveAlone();
        this.cool = 400;
        return;
      }
      if (n > 14 || Math.random() < 0.4) return this.circle();
      return;
    }
    if (this.D.mind === 'cabra' && this.male && !this.young && Math.random() < 0.5 && this.hp > this.maxHp * 0.4) {
      this.pose({ back: 1, head: 0.5 });
      this.hitP = false;
      return this.set('butt', 1.6);
    }
    this.flee(fx, fz, 18);
    this.escape();
  }
  // por: outro bicho que o caçou
  die(side = 1, por) {
    this.hp = 0;
    // O jeito de cair depende do corpo e do que ele fazia
    const D = this.D, v = this.v, peso = D.r * this.scale;
    this.queda = this.boia ? 'lado' : v > D.run * 0.42 ? 'tropeca' : D.pe && this.ergue ? 'tomba' : peso < 0.19 ? (Math.random() < 0.6 ? 'salta' : 'lado') : Math.random() < (peso > 0.3 ? 0.75 : 0.4) ? 'joelhos' : 'lado';
    this.pose({ dead: 0 });
    this.dead = 0;
    this.side = side;
    this.set('dead');
    this.want = this.v = 0;
    if (this.queda === 'tropeca') {
      // Caiu correndo: o embalo leva o corpo
      this.kx = this.kx * 0.4 + Math.sin(this.yaw) * v;
      this.kz = this.kz * 0.4 + Math.cos(this.yaw) * v;
      this.atrito = 2.6;
    } else this.atrito = 6;
    this.corte = false;
    this.deadAt = this.g.time.total;
    this.loot = this.D.loot.map(([id, n]) => [id, Math.max(1, Math.round(n * (this.young || por ? 0.5 : 1)))]);
    if (!por) this.g.stats.hunted++;
    this.collide(false);
    this.emit('die');
    if (this.lead) {
      this.lead = false;
      const m = this.grp.l.find((a) => a.deadAt === null && !a.young) || this.grp.l.find((a) => a.deadAt === null);
      if (m) m.lead = true;
    }
    for (const m of this.grp.l) if (m !== this && m.body && m.st !== 'dead') m.scare = rnd(0.05, 0.3);
  }
  // Aproveitar a caça em etapas visíveis
  skin() {
    const g = this.g, L = this.loot;
    let n = 0;
    // Com uma faca na mochila sobra mais um pedaço de cada coisa
    if (!this.corte && g.inv.count('faca')) for (const l of L) l[1]++;
    this.corte = true;
    for (const l of L) n += l[1];
    const take = Math.ceil(n / Math.max(1, Math.ceil(n / 3)));
    for (let i = 0; i < take; i++) {
      const l = L.filter((q) => q[1] > 0).sort((a, b) => b[1] - a[1])[0];
      if (!l) break;
      l[1]--;
      g.res.give(l[0], 1, this.x, this.yy + 0.4, this.z);
    }
    n -= take;
    const c = this.D.cor || FUR[this.sp];
    for (let i = 0; i < 4; i++) g.parts.spawn(this.x + rnd(-0.2, 0.2), this.yy + 0.25, this.z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(0.2, 0.6), rnd(-0.4, 0.4), { ...FX.fur, col: c });
    this.emit('skin');
    if (n <= 0) {
      this.loot = null;
      this.fadeTo = 1.01;
    }
  }

  // Tudo por quadro
  frame(dt, vis) {
    const b = this.body;
    if (this.st === 'dead') {
      this.dead += dt;
      if (this.v > 0) this.v = 0;
      this.x += this.kx * dt;
      this.z += this.kz * dt;
      const k = Math.exp(-this.atrito * dt), h = this.g.world.heightAt(this.x, this.z);
      this.kx *= k;
      this.kz *= k;
      if (this.atrito < 4 && this.dead < 0.9 && Math.hypot(this.kx, this.kz) > 1.6) this.g.parts.dust(this.x + rnd(-0.3, 0.3), h + 0.05, this.z + rnd(-0.3, 0.3), this.g.soil(this.x, this.z), 0.5);
      // Na água o corpo boia
      if (this.boia) this.yy = Math.max(h, this.g.world.waterLevel(this.x, this.z) - this.D.r * this.scale * 1.2);
      else this.yy = h;
    } else {
      this.th -= dt;
      this.last += dt;
      if (this.th <= 0) {
        this.th = this.hostile ? 0.06 : 0.14 + Math.random() * 0.07;
        this.think(this.last);
        this.last = 0;
        if (!this.body || this.st === 'dead') return;
      }
      this.move(dt);
    }
    b.fade.value = approach(b.fade.value, this.fadeTo, dt * (this.fadeTo > 0.5 ? 0.7 : 1.6));
    this.skip = (this.skip || 0) + dt;
    // Longe ou fora de vista: pose atualiza menos vezes
    if (vis || this.skip > 0.1) {
      b.wet.set(5, clamp(this.g.weather.rain * 0.7 - (this.g.surv.shelter ? 0 : 0)), 0, 0);
      b.update(Math.min(this.skip, 0.1), this);
      this.skip = 0;
    }
    if (this.leva) this.boca(dt);
    if (this.pb) {
      const q = this.pb.rb, y = this.yy + this.cyc + this.air;
      q.setNextKinematicTranslation({ x: this.x, y: this.swim ? this.yy : y, z: this.z });
      q.setNextKinematicRotation({ x: 0, y: Math.sin(this.yaw / 2), z: 0, w: Math.cos(this.yaw / 2) });
    }
  }
  // Distância de um ponto ao segmento do corpo
  gap(x, z, out) {
    const l = this.D.len * this.scale * 1.25, s = Math.sin(this.yaw), c = Math.cos(this.yaw), u = clamp((x - this.x) * s + (z - this.z) * c, -l, l);
    out.x = this.x + s * u;
    out.z = this.z + c * u;
    return Math.hypot(x - out.x, z - out.z) - this.D.r * this.scale;
  }
  mouth(out) {
    return this.body.at ? this.body.at('head', this.body.nose, out) : out.set(this.x, this.yy, this.z);
  }
}
