// Pesca: arremesso, boia, mordida, fisgada e luta com tensão da linha. A linha é desenhada da ponta da vara até a boia.
import { BufferGeometry, BufferAttribute, Mesh, Vector3, Vector4, Matrix4, DoubleSide } from 'three';
import { Geo, srgb } from '../utils/geo.js';
import { LAYER } from '../render/layers.js';
import { makeMat, propMat } from '../render/materials.js';
import { FISH, ITEMS } from './items.js';
import { clamp, damp, rnd, smoothstep } from '../utils/math.js';
import { bus } from '../utils/events.js';

const REFUSE = { congelado: 'O lago está coberto de gelo.', quente: 'Água quente demais. Nenhum peixe vive aqui.' };
export class Fishing {
  constructor(g) {
    this.g = g;
    this.state = null;
    this.bob = new Vector3();
    this.vel = new Vector3();
    this.tip = new Vector3();
    this.bend = new Vector3();
    this.fish = null;
    // Linha: fita fina com espessura mínima na tela
    const n = 20, p = new Float32Array((n + 1) * 6), ix = [];
    for (let i = 0; i <= n; i++) {
      p.set([i / n, 1, 0, i / n, -1, 0], i * 6);
      if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(p, 3));
    geo.setIndex(ix);
    this.lu = { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uSag: { value: 0 } };
    this.line = new Mesh(geo, makeMat({
      name: 'linha', noNormal: true, unlit: true, side: DoubleSide, noFlip: true, shadow: false, uniforms: this.lu,
      vpars: 'uniform vec3 uA, uB; uniform float uSag;',
      vert: `float t = pos.x; vec3 p = mix(uA, uB, t); p.y -= uSag * 4.0 * t * (1.0 - t);
        vec3 T = normalize(uB - uA + vec3(0.0, -uSag * 4.0 * (1.0 - 2.0 * t), 0.0) + 1e-5); float d = distance(p, uCam);
        wp = p + normalize(cross(T, uCam - p)) * pos.y * max(0.0009, d * 0.00085); wn = vec3(0.0, 1.0, 0.0);`,
      frag: 's.emis = vec3(0.75, 0.77, 0.74) * (ambient(vec3(0.0, 1.0, 0.0)) * uAmbK * 0.7 + uSunCol * 0.12 * cloudShadow(vWP));',
    }));
    const b = new Geo();
    b.set(srgb(0xc43a22), LAYER.PAINT, 0.6).lathe([[0.001, 0.052, 1], [0.012, 0.046, 1], [0.024, 0.026, 1], [0.028, 0.0, 1]], 12, {});
    b.set(srgb(0xece6d8), LAYER.PAINT, 0.6).lathe([[0.028, 0.0, 1], [0.023, -0.022, 1], [0.010, -0.036, 1], [0.001, -0.04, 1]], 12, {});
    b.set(srgb(0x3a2a1a), LAYER.SMOOTH, 1).tube([[0, 0.045, 0], [0, 0.105, 0]], 0.0035, 5, { cap1: true });
    this.float = new Mesh(b.build(), g.itemMat);
    for (const m of [this.line, this.float]) {
      m.frustumCulled = false;
      m.visible = false;
      g.scene.add(m);
    }
    this.float.renderOrder = 3;
    // Vara flexível: a ponta segue o peso da linha
    this.ru = { uBend: { value: new Vector4(0, 0, 0, 1.9) } };
    g.rodMat = propMat({ vpars: 'uniform vec4 uBend;', uniforms: this.ru, vert: 'float bk = clamp(pos.y / uBend.w, 0.0, 1.05); vec3 bp = pos + uBend.xyz * bk * bk; bp.y -= dot(uBend.xz, uBend.xz) * bk * bk * 0.35; wp = (M * vec4(bp, 1.0)).xyz; wn = nmul(M, nor);' });
    this.mLine = 26;
  }
  get rod() {
    return this.g.held?.tool?.kind === 'rod' ? this.g.held.tool : null;
  }
  label() {
    return { cast: 'pesca', wait: 'recolher', nibble: 'esperar', bite: 'fisgar', fight: 'puxar', show: 'pesca' }[this.state] || 'pesca';
  }
  bait() {
    const i = this.g.inv;
    return i.count('iscaB') ? 'iscaB' : i.count('isca') ? 'isca' : null;
  }
  // Procura água na direção do olhar
  aim(max) {
    const g = this.g, c = g.player.ctrl.pos, y = g.player.cam.yaw + Math.PI, L = g.fishes;
    let best = null, why = null;
    if (g.player.ctrl.inCave) return { err: 'Nenhum peixe vem até aqui. Pesque lá fora.' };
    const want = clamp(max * (0.72 + g.player.cam.pitch * 0.9), 4, max);
    for (let d = 2.6; d <= max; d += 0.6) {
      const x = c.x + Math.sin(y) * d, z = c.z + Math.cos(y) * d, h = L.habitat(x, z);
      if (!h) continue;
      if (REFUSE[h]) {
        why = REFUSE[h];
        continue;
      }
      if (L.deep(x, z) < 0.4) continue;
      const s = Math.abs(d - want);
      if (!best || s < best.s) best = { x, z, d, s, hab: h, y: g.waterY(x, z), yaw: y };
    }
    return best || { err: why || 'Aponte para a água.' };
  }
  cast() {
    const g = this.g, c = g.player.ctrl, t = this.rod;
    if (g.busy || this.state || !t || !c.grounded || c.swim) return;
    if (c.depth > 0.9) return bus.emit('toast', { t: 'Fundo demais para pescar daqui.', k: 'warn' });
    const a = this.aim(t.cast);
    if (a.err) return bus.emit('toast', { t: a.err, k: 'warn' });
    if (!g.surv.spend(3, 1)) return;
    this.state = 'cast';
    this.a = a;
    this.air = false;
    g.act('cast', { tag: 'fish', faceYaw: a.yaw, force: true, hit: () => this.launch(), end: () => this.state && this.idle('fishIdle') });
    bus.emit('castStart', {});
  }
  launch() {
    if (this.state !== 'cast') return;
    this.tipAt(this.tip);
    const T = 0.45 + this.a.d * 0.034, y = this.a.y;
    this.bob.copy(this.tip);
    this.vel.set((this.a.x - this.tip.x) / T, (y - this.tip.y + 4.905 * T * T) / T, (this.a.z - this.tip.z) / T);
    this.air = true;
    this.g.inv.use(this.g.inv.sel, 1);
    bus.emit('cast', { x: this.tip.x, y: this.tip.y, z: this.tip.z, T });
  }
  idle(n) {
    this.clip = n;
    this.g.act(n, { tag: 'fish', loop: true, force: true, faceYaw: this.face() });
  }
  face() {
    const c = this.g.player.ctrl.pos;
    return Math.atan2(this.bob.x - c.x, this.bob.z - c.z);
  }
  // Botão principal conforme o momento
  primary() {
    const s = this.state;
    if (s === 'bite') return this.strike();
    if (s === 'nibble') {
      this.scare('Cedo demais! Espere a boia afundar.');
      return;
    }
    if (s === 'wait') this.stop();
  }
  scare(t) {
    if (this.fish) {
      this.fish.mode = 'swim';
      this.fish.flee = 2;
    }
    this.fish = null;
    this.state = 'wait';
    this.nt = rnd(3, 6);
    bus.emit('toast', { t, k: 'info' });
  }
  strike() {
    const g = this.g;
    this.state = 'fight';
    this.ten = 0.42;
    this.st = 1;
    this.over = this.slack = 0;
    this.run = 1.1;
    this.running = true;
    this.fish.mode = 'hook';
    this.useBait();
    const f = this.fish, F = FISH[f.k], u = (f.w - F.w[0]) / (F.w[1] - F.w[0]);
    this.pow = F.f * (0.8 + 0.55 * u);
    this.side = Math.random() < 0.5 ? -1 : 1;
    g.act('hook', { tag: 'fish', force: true, faceYaw: this.face(), end: () => this.state === 'fight' && this.idle('reel') });
    g.parts.splash(this.bob.x, this.bob.y, this.bob.z, 0.5);
    bus.emit('hooked', { x: this.bob.x, y: this.bob.y, z: this.bob.z, w: f.w });
  }
  useBait() {
    if (this.bt) this.g.inv.take(this.bt, 1);
  }
  // Recolhe tudo
  stop(quiet) {
    if (!this.state) return;
    if (this.fish && this.fish.mode !== 'gone') {
      this.fish.mode = 'swim';
      this.fish.flee = 1.5;
    }
    this.state = this.fish = null;
    this.air = false;
    this.line.visible = this.float.visible = false;
    if (this.g.busy === 'fish') this.g.stopAct();
    if (!quiet) bus.emit('reelIn', {});
  }
  lose(t, snap) {
    const g = this.g;
    if (snap) {
      g.inv.use(g.inv.sel, 4);
      g.player.cam.shake(0.25);
    }
    bus.emit(snap ? 'lineSnap' : 'fishLost', { x: this.bob.x, y: this.bob.y, z: this.bob.z });
    bus.emit('toast', { t, k: 'warn' });
    this.stop(true);
  }
  land() {
    const g = this.g, f = this.fish, it = ITEMS[f.k], cm = Math.round(f.s * 100 * (f.k === 'sardinha' || f.k === 'piaba' ? 0.16 : 0.42));
    g.fishes.drop(f);
    f.mode = 'gone';
    this.state = 'show';
    this.line.visible = this.float.visible = false;
    g.parts.splash(f.x, this.bob.y, f.z, 0.5);
    g.player.equip({ model: f.k, carry: 'cup', s: f.s });
    const done = () => {
      g.equip.sel = -1;
      this.state = this.fish = null;
    };
    const kg = +f.w.toFixed(2), left = g.inv.add(f.k, 1, { kg });
    if (left) g.drops.toss(f.k, 1, { kg });
    g.stats.fish++;
    g.stats.bigFish = Math.max(g.stats.bigFish || 0, kg);
    bus.emit('catch', { id: f.k, name: it.name, kg, cm });
    g.act('show', { tag: 'fish', force: true, end: done, cancel: done });
  }

  tipAt(out) {
    const g = this.g, L = (this.ru.uBend.value.w = g.held?.id === 'varaF' ? 2.13 : 1.88), b = this.ru.uBend.value;
    out.set(b.x, L + b.y - (b.x * b.x + b.z * b.z) * 0.35, 0.02 + b.z).applyMatrix4(g.player.anim.itemM);
    return out;
  }
  update(dt) {
    const g = this.g, c = g.player.ctrl, b = this.bob;
    if (!this.state) {
      const q = this.ru.uBend.value;
      q.x = damp(q.x, 0, 9, dt);
      q.z = damp(q.z, 0, 9, dt);
      return;
    }
    if (this.state === 'show') return;
    if (!this.rod || g.dead || c.swim || !c.grounded || c.stagger > 0.2) return this.stop();
    // Andar cancela a pescaria
    const mv = Math.hypot(g.input.move.x, g.input.move.y);
    this.mt = mv > 0.55 && this.state !== 'cast' ? (this.mt || 0) + dt : 0;
    if (this.mt > (this.state === 'fight' ? 1.2 : 0.35)) return this.stop();
    this.tipAt(this.tip);
    if (this.state === 'cast') {
      if (this.air) {
        this.vel.y -= 9.81 * dt;
        b.addScaledVector(this.vel, dt);
        const y = g.waterY(b.x, b.z);
        if (this.vel.y < 0 && b.y <= Math.max(y, g.world.heightAt(b.x, b.z))) {
          this.air = false;
          if (g.world.waterLevel(b.x, b.z) < g.world.heightAt(b.x, b.z) + 0.1) {
            this.stop();
            return bus.emit('toast', { t: 'A boia caiu em terra.', k: 'warn' });
          }
          this.state = 'wait';
          this.bt = this.bait();
          this.hab = g.fishes.habitat(b.x, b.z) || this.a.hab;
          this.nt = (this.bt ? rnd(1.2, 4.5) : rnd(9, 20)) * (g.weather.rain > 0.15 && g.weather.rain < 0.75 ? 0.65 : 1) * (g.time.h > 5 && g.time.h < 8.5 ? 0.7 : 1);
          this.dip = 0;
          this.fish = null;
          g.parts.splash(b.x, y, b.z, 0.28);
          bus.emit('bobber', { x: b.x, y, z: b.z });
          if (!this.bt) bus.emit('toast', { t: 'Sem isca: vai demorar bem mais.', k: 'info' });
        }
      }
    } else if (this.state === 'fight') this.fight(dt);
    else this.waiting(dt);
    if (!this.state || this.state === 'show') return;
    this.draw(dt);
  }
  waiting(dt) {
    const g = this.g, b = this.bob, y = g.waterY(b.x, b.z), fl = g.world.flowAt(b.x, b.z, _f);
    // Correnteza leva a boia até a linha esticar
    const d = Math.hypot(b.x + fl.x * dt - g.player.ctrl.pos.x, b.z + fl.z * dt - g.player.ctrl.pos.z);
    if (d < this.a.d + 1.2 && g.fishes.deep(b.x + fl.x * dt * 0.5, b.z + fl.z * dt * 0.5) > 0.3) {
      b.x += fl.x * dt * 0.5;
      b.z += fl.z * dt * 0.5;
    }
    let sink = 0;
    if (this.state === 'wait') {
      if (!this.fish) {
        this.nt -= dt;
        if (this.nt <= 0) {
          this.fish = g.fishes.lure(b.x, b.z, this.hab, g.time.h, this.bt === 'iscaB' ? 2 : this.bt ? 1 : 0);
          if (this.fish) this.fish.to = b;
          else this.nt = 5;
        }
      } else if (this.fish.near < 0.4 || this.fish.t > 14) {
        this.state = 'nibble';
        this.nb = 1 + ((Math.random() * 3) | 0);
        this.nt = rnd(0.5, 1.2);
        this.np = 0;
      } else if (this.fish.mode !== 'lure') {
        this.fish = null;
        this.nt = rnd(2, 5);
      }
    } else if (this.state === 'nibble') {
      this.nt -= dt;
      this.np = Math.max(0, this.np - dt * 3.2);
      if (this.nt <= 0) {
        if (this.nb-- > 0) {
          this.np = 1;
          this.nt = rnd(0.55, 1.3);
          g.parts.spawn(b.x, y + 0.02, b.z, 0, 0, 0, RING);
          bus.emit('nibble2', { x: b.x, y, z: b.z });
        } else {
          this.state = 'bite';
          this.nt = clamp(1.5 - this.fish.w * 0.06, 1.0, 1.5);
          g.parts.splash(b.x, y, b.z, 0.35);
          g.player.cam.shake(0.08);
          bus.emit('bite', { x: b.x, y, z: b.z });
        }
      }
      sink = Math.sin(this.np * Math.PI) * 0.045;
    } else {
      this.nt -= dt;
      sink = 0.13 + Math.sin(g.t * 26) * 0.02;
      if (this.nt <= 0) {
        this.useBait();
        this.fish.mode = 'swim';
        this.fish.flee = 1.5;
        this.fish = null;
        this.state = 'wait';
        this.bt = this.bait();
        this.nt = this.bt ? rnd(2, 6) : rnd(10, 20);
        bus.emit('toast', { t: this.bt ? 'Levou a isca. Fisgue quando a boia afundar.' : 'Levou a última isca.', k: 'info' });
      }
    }
    this.dip = damp(this.dip, sink, 16, dt);
    b.y = y - this.dip + 0.004;
    if (this.fish?.near < 0.6 && this.fish.mode === 'lure') this.fish.v = 0.1;
  }
  fight(dt) {
    const g = this.g, f = this.fish, c = g.player.ctrl.pos, b = this.bob, rod = this.rod, hold = !!g.input.held.attack && g.input.enabled;
    this.run -= dt;
    if (this.run <= 0) {
      this.running = !this.running;
      this.run = this.running ? rnd(0.8, 1.9) * (0.45 + 0.55 * this.st) : rnd(0.9, 1.9) * (1.7 - 0.7 * this.st);
      this.side = Math.random() < 0.55 ? -this.side : this.side;
      if (this.running) bus.emit('fishRun', { x: f.x, y: b.y, z: f.z, w: f.w });
    }
    const pull = this.running ? this.pow * (0.35 + 0.65 * this.st) : this.pow * 0.12, dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz) || 1;
    // Tensão sobe ao puxar e quando o peixe corre; a vara reforçada aguenta mais
    this.ten = clamp(this.ten + dt * ((hold ? 0.62 : -0.72) + pull * (hold ? 0.95 : 0.42)) / (0.6 + rod.line * 0.4), 0, 1.15);
    this.st = Math.max(0, this.st - (dt * (hold ? 0.085 : 0.035) * (0.6 + this.ten)) / (0.45 + this.pow * 0.65));
    this.over = this.ten >= 1 ? this.over + dt : Math.max(0, this.over - dt * 2);
    this.slack = this.ten < 0.05 ? this.slack + dt : 0;
    if (this.over > 0.45) return this.lose('A linha arrebentou! Solte quando a tensão subir.', true);
    if (this.slack > 1.9) return this.lose('Linha frouxa demais: o peixe se soltou.');
    if (d > this.a.d + 13) return this.lose('O peixe levou linha demais e escapou.');
    const reel = hold ? (1.55 * rod.pow * (this.running ? 0.35 : 1)) / (0.65 + this.pow * 0.45) : 0, out = this.running ? pull * 1.5 : 0.05;
    const nx = dx / d, nz = dz / d, sw = this.side * (this.running ? 1.1 : 0.35) * (0.3 + this.st * 0.7);
    let x = f.x + (nx * (out - reel) - nz * sw) * dt, z = f.z + (nz * (out - reel) + nx * sw) * dt;
    if (g.fishes.deep(x, z) < 0.16) {
      // Na margem: só avança se estiver sendo puxado
      this.side *= -1;
      x = f.x - nx * reel * dt * 0.8;
      z = f.z - nz * reel * dt * 0.8;
      if (g.fishes.deep(x, z) < 0.06 && d > 2.6) {
        x = f.x;
        z = f.z;
        if (hold && !this.running) return this.land();
      }
    }
    const vx = (x - f.x) / Math.max(dt, 1e-3), vz = (z - f.z) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz), y = g.waterY(x, z);
    f.x = x;
    f.z = z;
    if (v > 0.1) f.yaw += Math.atan2(Math.sin(Math.atan2(this.running ? vx : -nx, this.running ? vz : -nz) - f.yaw), Math.cos(Math.atan2(this.running ? vx : -nx, this.running ? vz : -nz) - f.yaw)) * Math.min(1, dt * 7);
    f.v = v + (this.running ? 1.6 : 0.4);
    f.amp = this.running ? 1.3 : 0.7;
    const bot = g.world.heightAt(x, z);
    f.y = damp(f.y, Math.max(bot + 0.06, y - 0.12 - (this.running ? 0.35 : 0.05) * this.st), 4, dt);
    b.set(x - nx * 0.25, y - 0.03 - this.ten * 0.05, z - nz * 0.25);
    this.sp = (this.sp || 0) - dt;
    if (this.sp <= 0 && (this.running || d < 3)) {
      this.sp = rnd(0.14, 0.35);
      g.parts.splash(x, y, z, 0.12 + 0.35 * clamp(f.w / 4));
      bus.emit('thrash', { x, y, z, w: f.w });
    }
    this.reeling = hold;
    this.dist = d;

    g.player.ctrl.face = Math.atan2(nx, nz);
    if (this.ten > 0.75) g.player.cam.shake((this.ten - 0.7) * 0.12);
    if (d < 2.1) this.land();
  }
  draw(dt) {
    const g = this.g, b = this.bob, u = this.ru.uBend.value, busy = this.state !== 'cast' || this.air;
    // Curva da vara na direção da linha
    const k = this.state === 'fight' ? 0.12 + this.ten * 0.55 : this.state === 'bite' ? 0.14 : this.state === 'nibble' ? this.np * 0.05 : 0.02;
    _m.copy(g.player.anim.itemM).invert();
    _a.copy(b).applyMatrix4(_m);
    _a.y -= 1.9;
    _a.normalize().multiplyScalar(k);
    u.x = damp(u.x, _a.x, 14, dt);
    u.z = damp(u.z, _a.z, 14, dt);
    this.line.visible = busy;
    this.float.visible = busy;
    if (!busy) return;
    this.lu.uA.value.copy(this.tip);
    this.lu.uB.value.copy(b);
    this.lu.uB.value.y += 0.05;
    const d = this.tip.distanceTo(b);
    this.lu.uSag.value = this.state === 'fight' ? d * 0.10 * (1 - smoothstep(0, 0.4, this.ten)) : this.air ? d * 0.05 : Math.min(this.tip.y - b.y, d * 0.12) * 0.7;
    this.float.position.copy(b);
    const tl = this.state === 'fight' ? 0.7 : this.air ? 0.9 : 0.08 * Math.sin(g.t * 1.7) + (this.np || 0) * 0.3;
    this.float.rotation.set(tl * 0.7, g.t * 0.2, tl);
  }
  // Dados para a barra de tensão
  get hud() {
    return this.state === 'fight' ? { ten: this.ten, st: this.st, dist: this.dist || 0, run: this.running, name: this.st < 0.45 || this.dist < 5 ? FISH[this.fish.k].name : null } : null;
  }
}
const _a = new Vector3(), _f = { x: 0, z: 0 }, RING = { tile: 'ring', s0: 0.06, s1: 0.55, life: 0.9, a: 0.5, type: 2, col: [0.95, 0.98, 1] };

const _m = new Matrix4();
