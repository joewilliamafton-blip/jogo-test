// Corpo animado de um animal: marcha calculada pela velocidade, patas presas ao chão por IK, pescoço, cauda, poses e queda.
import { Euler, Matrix4, Quaternion, Vector3, Vector4 } from 'three';
import { Rig, unpackModel, charMat } from '../render/rig.js';
import { cast, uncast, LAYER_NEAR, LAYER_REFL } from '../render/shadows.js';
import { angDiff, clamp, damp, lerp, smoothstep, TAU, rnd } from '../utils/math.js';

const models = {}, model = (g, k) => (models[k] ??= unpackModel(g.models, k));
export const EYE = { value: 0 }; // brilho dos olhos à noite, comum a todos
const X = new Vector3(1, 0, 0), Zp = new Vector3(0, 0, 1), Zn = new Vector3(0, 0, -1);
const _e = new Euler(), _q = new Quaternion(), _q2 = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _k = new Vector3(), _h = new Vector3(), _f = new Vector3(), _m = new Matrix4(), _m2 = new Matrix4();
const frac = (x) => x - Math.floor(x), ease = (t) => t * t * (3 - 2 * t);
const bump = (t, a, b, c) => smoothstep(a, b, t) * smoothstep(c, b, t);
// Fases em que cada pata toca o chão [mão E, mão D, pé E, pé D]
const LADO4 = ['a', 'b', 'c', 'd'];
// Dobra das juntas ao ajoelhar: mão, mão varrida no tropeço, pé
const JOELHO = { f: [-0.35, 0.15, 1.75, 0.3], t: [1.0, 0.25, 0.7, 0.3], h: [-0.55, 1.1, -1.0, 0.2] };
const WALK = [0.25, 0.75, 0, 0.5], TROT = [0.5, 1, 0, 0.5], RUN = [0.52, 0.64, 0, 0.12], HOP = [0.50, 0.58, 0.02, 0];

class Foot {
  constructor(r) {
    this.r = r; // apoio de repouso no espaço do modelo
    this.w = new Vector3(); // ponto preso no mundo
    this.a = new Vector3(); // de onde o passo saiu
    this.c = new Vector3(); // posição atual
    this.s = -1; // progresso do passo; -1 = apoiada
    this.T = 0.3;
    this.up = 0;
  }
}

export const beastMat = (wet, tint, fade) => charMat({
  wet, tint, uniforms: { uFade: fade, uEye: EYE },
  fpars: 'uniform float uFade;\nuniform float uEye;\n',
  frag: 's.emis *= uEye; if (uFade > 0.001 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) < uFade) discard;',
});

class Body {
  constructor(g, D) {
    this.g = g;
    this.D = D;
    const q = g.quality, a = model(g, D.model + (q === 0 ? 1 : 0)), b = model(g, D.model + 1);
    this.rig = new Rig(a.meta);
    this.wet = new Vector4();
    this.tint = new Vector4();
    this.fade = { value: 1 };
    this.mat = beastMat(this.wet, this.tint, this.fade);
    this.near = this.rig.mesh(a.geo, this.mat);
    this.far = q === 0 ? this.near : this.rig.mesh(b.geo, this.mat);
    this.shade = this.rig.mesh(b.geo, this.mat);
    this.shade.layers.set(LAYER_NEAR);
    this.shade.layers.enable(LAYER_REFL);
    this.root = new Matrix4();
    this.inv = new Matrix4();
    this.on = false;
    const p = this.rig.pts;
    this.nose = new Vector3(...p.nose);
    this.eye = new Vector3(...p.eye);
    [this.bw, this.belly, this.cy] = p.size;
    this.feet = [];
    this.reset({ scale: 1 });
  }
  meshes() {
    return this.near === this.far ? [this.near, this.shade] : [this.near, this.far, this.shade];
  }
  show(on) {
    if (on === this.on) return;
    this.on = on;
    for (const m of this.meshes()) on ? this.g.scene.add(m) : this.g.scene.remove(m);
    on ? cast(this.shade) : uncast(this.shade);
  }
  // Distância escolhe a malha; sombra só perto
  pick(d, vis) {
    const n = d < (this.g.reach === 2 ? 30 : 20) * Math.max(1, this.cy * 1.3);
    this.near.visible = vis && (n || this.near === this.far);
    if (this.near !== this.far) this.far.visible = vis && !n;
    this.shade.visible = d < 44;
  }
  reset(o) {
    this.S = o.scale;
    this.ph = Math.random();
    this.t = rnd(50);
    this.p = { graze: 0, lie: 0, sit: 0, alert: 0, low: 0, back: 0, tail: 0, look: 0, yaw: 0, pitch: 0, limp: 0, chew: 0, tuck: 0, ergue: 0, sono: 0, bola: 0 };
    this.sl = 0;
    this.rl = 0;
    this.turn = 0;
    this.lift = 0;
    this.hurt = 0;
    this.hs = 1;
    this.earT = [rnd(3), rnd(3)];
    this.earK = [0, 0];
    this.fresh = true;
    if (o.tint) this.tint.set(...o.tint);
    const h = this.rig.id.horn;
    if (h !== undefined) this.rig.s[h] = o.horn ?? 1;
    this.esfera(0);
  }
  // Tatu: ou o corpo, ou a bola (osso à parte, com a malha fechada)
  esfera(on) {
    const r = this.rig, b = r.id.bola;
    if (b === undefined) return;
    r.s[b] = on ? 1 : 0.001;
    r.s[r.id.hips] = on ? 0.001 : 1;
  }
  rot(b, x = 0, y = 0, z = 0) {
    const i = this.rig.id[b];
    if (i !== undefined) this.rig.l[i].setFromEuler(_e.set(x, y, z, 'YXZ'));
  }
  place() {
    for (const m of this.meshes()) {
      m.matrix.copy(this.root);
      m.matrixWorld.copy(this.root);
    }
  }
  // Ponto do modelo → mundo seguindo um osso
  at(bone, p, out) {
    const r = this.rig, i = r.id[bone];
    return out.copy(p).sub(r.rest[i]).applyQuaternion(r.gq[i]).multiplyScalar(r.gs[i]).add(r.gp[i]).applyMatrix4(this.root);
  }

  // Passos: cada pata fica parada no mundo até a hora de avançar
  walk(dt, A, G) {
    const S = this.S, h = this.hip * S, v = Math.abs(A.v), D = this.D, sy = Math.sin(A.yaw), cy = Math.cos(A.yaw);
    const u = v / Math.sqrt(9.81 * h), L = Math.max(0.55 * h, h * 2.3 * (D.stride || 1) * Math.pow(Math.max(u, 0.02), 0.6)), f = v / L;
    const k1 = D.hop ? 1 : smoothstep(D.walk * 1.3, D.trot * 0.9, v), k2 = D.hop ? 1 : smoothstep(D.trot * 1.2, D.run * 0.72, v);
    this.k1 = k1;
    this.k2 = k2;
    const reach = (D.reach || 0.44) * h, B = Math.min(lerp(lerp(0.64, 0.47, k1), 0.32, k2), (2 * reach) / L), moving = v > 0.07;
    if (moving) this.ph = frac(this.ph + f * dt * Math.sign(A.v));
    let sw = 0;
    for (const p of this.feet) if (p.s >= 0) sw++;
    for (let i = 0; i < this.feet.length; i++) {
      const p = this.feet[i], o = D.hop ? HOP[i] : lerp(lerp(WALK[i], TROT[i], k1), RUN[i], k2), t = frac(this.ph - o + 1);
      const rx = p.r.x * S, rz = p.r.z * S, X0 = A.x + rx * cy + rz * sy, Z0 = A.z - rx * sy + rz * cy;
      if (this.fresh) {
        p.w.set(X0, G(X0, Z0), Z0);
        p.c.copy(p.w);
        p.s = -1;
      }
      const d = Math.hypot(p.w.x - X0, p.w.z - Z0);
      if (p.s < 0) {
        const go = moving ? t > B || d > reach * 1.3 : d > 0.15 * h && sw < (Math.abs(A.w_) > 1.2 ? 2 : 1);
        if (go) {
          p.s = 0;
          p.a.copy(p.c);
          p.T = moving ? clamp((1 - t) / Math.max(f, 0.3), 0.08, 0.6) : 0.26 + h * 0.12;
          sw++;
        }
      }
      if (p.s >= 0) {
        p.s += dt / p.T;
        const left = Math.max(0, 1 - p.s) * p.T, ya = A.yaw + A.w_ * left, s2 = Math.sin(ya), c2 = Math.cos(ya), adv = moving ? v * (left + (B / Math.max(f, 0.2)) * 0.5) * Math.sign(A.v) : 0;
        const tx = A.x + rx * c2 + rz * s2 + s2 * adv, tz = A.z - rx * s2 + rz * c2 + c2 * adv, ty = G(tx, tz);
        if (p.s >= 1) {
          p.s = -1;
          p.up = 0;
          p.w.set(tx, ty, tz);
          p.c.copy(p.w);
          if (moving || d > 0.1 * h) this.onStep?.(i, p.w, A);
        } else {
          const e = ease(p.s);
          p.up = Math.sin(Math.PI * Math.pow(p.s, 0.85));
          p.c.set(lerp(p.a.x, tx, e), lerp(p.a.y, ty, e) + p.up * h * lerp(lerp(0.10, 0.17, k1), D.kick || 0.26, k2), lerp(p.a.z, tz, e));
        }
      } else p.c.copy(p.w);
    }
    this.fresh = false;
    return { f, B, v };
  }
}

export class Beast extends Body {
  constructor(g, D) {
    super(g, D);
    const r = this.rig, id = r.id, P = r.pts, ff = P.ff, hf = P.hf;
    this.hip = r.rest[id.haL].y;
    // Pernas: ombro/quadril, cotovelo/joelho, canela, casco
    this.legs = [['f', 'L', ff, 1], ['f', 'R', ff, -1], ['h', 'L', hf, 1], ['h', 'R', hf, -1]].map(([k, q, t, s]) => {
      const a = id[k + 'a' + q], b = id[k + 'b' + q], c = id[k + 'c' + q], d = id[k + 'd' + q], hoof = new Vector3(t[0] * s, t[1], t[2]);
      return {
        a, b, c, d, s, front: k === 'f', hoof, fet: r.rest[d].clone().sub(hoof), can: r.off[d].clone().negate(), max: (r.off[b].length() + r.off[c].length()) * 0.997,
        ang: Math.atan2(hoof.z - r.rest[a].z, r.rest[a].y - hoof.y), pole: k === 'f' ? Zn : Zp, fold: 0,
      };
    });
    this.feet = this.legs.map((l) => new Foot(l.hoof));
    this.gz = this.solveGraze();
    this.reset({ scale: 1 });
  }
  // Pose de pastar: pescoço esticado para a frente e para baixo; o que faltar vem da inclinação do corpo
  solveGraze() {
    const r = this.rig, id = r.id, R = r.rest, el = (a, b) => Math.atan2(b.y - a.y, b.z - a.z), n = R[id.neck], m = R[id.neck2], h = R[id.head], e = [el(n, m), el(m, h), el(h, this.nose)], T = this.D.graze || [0.78, 0.95, 1.12];
    let best = null;
    for (let dn = 0; dn < 0.7; dn += 0.1) for (let p = 0; p <= 0.36; p += 0.03) {
      const g = e.map((v, i) => v + T[i] + dn * (1 - i * 0.3)), G = { c: 0.10, n: g[0] - 0.10 - p, m: g[1] - g[0], h: g[2] - g[1], p };
      r.reset();
      this.rot('hips', p);
      this.rot('chest', G.c);
      this.rot('neck', G.n);
      this.rot('neck2', G.m);
      this.rot('head', G.h);
      r.fk();
      const y = _v.copy(this.nose).sub(R[id.head]).applyQuaternion(r.gq[id.head]).add(r.gp[id.head]).y, cost = Math.abs(y - 0.012) * 12 + dn * 0.55 + p * 1.1;
      if (!best || cost < best.cost) best = { ...G, cost, y };
    }
    r.reset();
    return best;
  }

  // A: estado vindo da IA. Tudo em suavização aqui para não haver trancos.
  update(dt, A) {
    const { D, rig: r, p: P, S } = this, W = this.g.world, dead = A.dead >= 0;
    this.t += dt;
    const T = this.t, to = (k, v, s) => (P[k] = damp(P[k], v, s, dt));
    to('graze', dead ? 0 : A.graze || 0, A.graze ? 2.6 : 5);
    to('lie', dead ? 0 : A.lie || 0, 1.9);
    to('sit', dead ? 0 : A.sit || 0, 3.5);
    to('alert', dead ? 0 : A.alert || 0, 7);
    to('low', dead ? 0 : A.low || 0, 4);
    to('back', A.back || 0, 9);
    to('tail', A.tail || 0, 7);
    to('look', dead || !A.look ? 0 : 1, 5);
    to('chew', A.chew ? 1 : 0, 5);
    to('ergue', dead ? 0 : A.ergue || 0, dead ? 2.2 : 5.5);
    to('sono', dead ? 0 : A.sono || 0, 1.4);
    to('bola', dead ? 0 : A.bola || 0, 15);
    this.turn = damp(this.turn, clamp(A.w_, -3, 3), 6, dt);
    this.hurt = Math.max(0, this.hurt - dt * 2.6);
    const G = A.ground || ((x, z) => W.heightAt(x, z));
    // Chão sob as mãos e sob os pés inclina o corpo
    const sy = Math.sin(A.yaw), cy = Math.cos(A.yaw), zf = this.feet[0].r.z * S, zh = this.feet[2].r.z * S, hf = G(A.x + sy * zf, A.z + cy * zf), hh = G(A.x + sy * zh, A.z + cy * zh);
    const wx = this.feet[0].r.x * S * 1.6, hl = G(A.x + cy * wx, A.z - sy * wx), hr = G(A.x - cy * wx, A.z + sy * wx);
    const first = this.fresh, sl = clamp(-Math.atan2(hf - hh, zf - zh), -0.8, 0.8), rl = clamp(Math.atan2(hl - hr, wx * 2), -0.5, 0.5);
    this.sl = first ? sl : damp(this.sl, sl, 9, dt);
    this.rl = first ? rl : damp(this.rl, rl, 7, dt);
    const g0 = hh + (hf - hh) * (-zh / (zf - zh));
    this.gy = first ? g0 : damp(this.gy, g0, 16, dt);

    const st = this.walk(dt, A, G), { k1, k2, ph } = this, run = clamp(st.v / D.run);
    const lean = clamp(-st.v * this.turn * 0.045, -0.3, 0.3);
    r.reset();
    for (let i = 0; i < r.n; i++) r.gs[i] = 1;

    if (dead) return this.fall(dt, A);
    const mv = smoothstep(0.05, 0.4, st.v), s1 = Math.sin(TAU * ph), c2 = Math.cos(TAU * 2 * ph), kw = mv * (1 - k1), kt = mv * k1 * (1 - k2), kr = mv * k2, cw = (a) => Math.cos(TAU * (ph - a));
    // Sobe e desce, arfa e dobra a coluna conforme a marcha
    const bob = this.hip * (kw * 0.013 * c2 + kt * 0.036 * Math.cos(TAU * 2 * (ph - 0.32)) + kr * (D.hop ? D.bound * (0.42 + 0.58 * cw(0.36)) - 0.07 : (D.bound || 0.085) * cw(0.36) - 0.035)), amp = D.pit ?? (D.bound ? D.bound * 1.7 : 0.13);
    const pit = kr * -amp * cw(0.10) + kw * 0.012 * s1, flex = kr * (D.flex || 0.24) * cw(0.92), leap = A.leap || 0;
    const br = Math.sin(T * (1.7 + run * 5)) * 0.006 * (1 + P.back);
    const tw = this.turn * 0.09, sway = kw * 0.05 * s1;
    const er = P.ergue * 1.12, so = P.sono * P.lie;
    this.esfera(P.bola > 0.5);
    const drop = P.lie * (this.belly - this.cy * 0.03) + P.sit * this.hip * 0.42 + P.low * this.hip * 0.17 + P.graze * this.hip * 0.02;
    const id = r.id;
    r.t[id.hips].set(0, bob - drop + br * this.hip + P.ergue * this.hip * 0.05, 0);
    if (id.bola !== undefined) this.rot('bola', A.giro || 0);
    const hx = this.hurt * Math.sin(this.hurt * 9) * 0.16 * this.hs;
    r.l[id.hips].setFromEuler(_e.set(pit - flex * 0.6 - P.sit * 0.62 - er + P.graze * this.gz.p + (A.tilt || 0), sway * 0.6 - tw * 0.4, lean * 0.4 + sway * 0.4 + hx, 'YXZ'));
    this.rot('spine', flex + P.sit * 0.10, -sway * 0.6 + tw * 0.8, hx);
    // Olhar
    let ly = 0, lp = 0;
    if (A.look) {
      _v.set(A.look.x - A.x, A.look.y - (this.gy + this.eye.y * S), A.look.z - A.z);
      ly = clamp(angDiff(A.yaw, Math.atan2(_v.x, _v.z)), -1.35, 1.35);
      lp = clamp(-Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) - this.sl * 0.8, -0.7, 0.6);
    }
    P.yaw = damp(P.yaw, ly * P.look + (1 - P.look) * (Math.sin(T * 0.37) * Math.sin(T * 0.23 + 1) * 0.5 * (1 - mv) * (1 - P.graze) + tw * 2), 5.5, dt);
    P.pitch = damp(P.pitch, lp * P.look, 5.5, dt);
    const Z = this.gz, gz = P.graze * (1 - 0.05 * Math.max(0, Math.sin(T * 2.3)) * P.chew), keep = -(pit + flex * 0.8) * 0.9 + this.sl * -0.55 * (1 - P.graze), at = A.act;
    let nx = -P.alert * (D.up ?? 0.16) + P.low * 0.30 + kr * (D.stretch ?? 0.32) + kw * 0.03 * Math.cos(TAU * 2 * ph + 0.8) + P.lie * 0.05 + P.sit * 0.42 + (A.head || 0), toss = 0;
    if (at?.k === 'gore') {
      const t = at.t / 0.36;
      toss = 0.55 * smoothstep(0, 0.25, t) * smoothstep(0.42, 0.25, t) - 0.95 * bump(t, 0.28, 0.5, 1);
    }
    nx += toss;
    this.rot('chest', Z.c * gz - flex * 0.2 + keep * 0.12 + (leap ? -0.12 : 0), tw * 0.8 - sway * 0.4, 0);
    this.rot('neck', Z.n * gz + nx * 0.6 + P.pitch * 0.3 + keep * 0.35 + er * 0.42 + so * 0.62, P.yaw * 0.36, 0);
    this.rot('neck2', Z.m * gz + nx * 0.4 + P.pitch * 0.3 + keep * 0.3 + er * 0.33 + so * 0.5, P.yaw * 0.32, 0);
    this.rot('head', Z.h * gz - nx * 0.72 + P.pitch * 0.4 + keep * 0.3 + P.lie * 0.04 + er * 0.24 - so * 0.35, P.yaw * 0.32, Math.sin(T * 0.6) * 0.05 * (1 - mv));
    const open = Math.max(A.jaw || 0, P.chew * Math.max(0, Math.sin(T * 13)) * 0.16);
    this.rot('jaw', open * 0.55, P.chew * Math.sin(T * 6.5) * 0.05, 0);
    // Orelhas: giram para o som, tremem à toa, deitam na raiva
    for (let i = 0; i < 2; i++) {
      if ((this.earT[i] -= dt) < 0) {
        this.earT[i] = rnd(0.8, 4.5);
        this.earK[i] = 1;
      }
      this.earK[i] = Math.max(0, this.earK[i] - dt * 4);
      const s = i ? -1 : 1, fl = Math.sin(this.earK[i] * 14) * this.earK[i] * 0.35;
      this.rot(i ? 'earR' : 'earL', P.back * -0.85 + P.alert * 0.22 - kr * 0.35 + fl * 0.4, s * (fl - P.alert * 0.35 + P.back * 0.4), s * (P.graze * 0.25 - P.alert * 0.22 + P.lie * 0.15));
    }
    // Cauda em três ossos com atraso
    const tl = D.tail || [0.05, 0.1], ts = tl[0] + kw * 0.05, tf = tl[1];
    for (let i = 0; i < 3; i++) {
      const s = Math.sin(T * (1.1 + P.back * 3.2) - i * 0.9) * ts * (1 + i * 0.7) + Math.sin(T * 0.43 - i) * ts * 0.6 - tw * 0.8;
      this.rot(i ? 'tail' + (i + 1) : 'tail', (i ? 0.4 : 1) * (-P.tail * tf * 1.1) - kr * (D.tailRun ?? 0.35) * (i ? 0.35 : 1) + kr * 0.12 * Math.sin(TAU * ph - i) + P.lie * (i ? 0.02 : 0.25), s, 0);
    }
    this.lift = damp(this.lift, A.air || 0, 40, dt);
    _q.setFromEuler(_e.set(this.sl * (1 - leap * 0.7), A.yaw, this.rl * 0.45 + lean * 0.6, 'YXZ'));
    this.root.compose(_v.set(A.x, this.gy + (A.air || 0), A.z), _q, _w.setScalar(S));
    this.inv.copy(this.root).invert();
    // Escápula acompanha a mão para dar alcance
    for (let i = 0; i < 4; i++) {
      const l = this.legs[i];
      _v.copy(this.feet[i].c).applyMatrix4(this.inv);
      const dz = _v.z - l.hoof.z;
      r.t[l.a].set(0, -Math.abs(dz) * 0.10 * mv, clamp(dz * (l.front ? 0.24 : 0.10), -0.08 * this.hip, 0.08 * this.hip) * mv);
    }
    r.fk();
    for (let i = 0; i < 4; i++) {
      const l = this.legs[i], p = this.feet[i];
      _h.copy(p.c).applyMatrix4(this.inv);
      let fx = p.up * lerp(lerp(0.5, 0.8, k1), 1.15, k2), foot = p.up * (l.front ? 1.1 : 0.9);
      // Poses que tiram as patas do chão
      if (P.lie > 0.01) {
        _f.set(l.hoof.x * (l.front ? 0.92 : 1.32), this.hip * 0.035, l.front ? r.rest[l.a].z + this.hip * 0.02 : r.rest[l.a].z + this.hip * 0.42);
        _h.lerp(_f, ease(clamp(P.lie * 1.05)));
      }
      if (P.sit > 0.01 && !l.front) _h.lerp(_f.set(l.hoof.x * 1.25, 0, r.rest[l.a].z + this.hip * 0.34), P.sit);
      if (leap > 0.01) {
        l.front ? _f.set(l.hoof.x * 1.1, this.hip * 0.34, l.hoof.z + this.hip * 0.62) : _f.set(l.hoof.x, this.hip * 0.10, l.hoof.z - this.hip * 0.62);
        _h.lerp(_f, leap);
        fx *= 1 - leap;
      }
      if (er > 0.05 && l.front) {
        // Em pé: as mãos pendem na frente do peito; quem abraça para se defender abre os braços
        const H = this.hip, o = r.gp[l.a], ab = D.abre || 0, bal = Math.sin(T * 1.9 + i * 1.3) * 0.03;
        _f.set(o.x + l.s * H * (0.05 + 0.62 * ab), o.y - H * (0.50 - 0.50 * ab + bal), o.z + H * (0.30 - 0.04 * ab));
        foot = lerp(foot, 0.75 - 1.1 * ab, P.ergue);
        if (at?.k === 'swipe' && i === (at.e ? 0 : 1)) {
          const t = at.t / 0.5, up = bump(t, 0, 0.28, 0.6), go = smoothstep(0.26, 0.55, t) * smoothstep(1.1, 0.75, t);
          _f.x += l.s * H * (0.34 * up - 0.5 * go);
          _f.y += H * (0.42 * up - 0.35 * go);
          _f.z += H * (0.42 * go - 0.12 * up);
        }
        _h.lerp(_f, clamp(P.ergue * 1.7));
      } else if (at) {
        if (at.k === 'paw' && i === 0) {
          // Raspa o chão antes de investir
          const t = frac(at.t / 0.52), up = bump(t, 0, 0.3, 0.62);
          _h.z += this.hip * (0.30 * smoothstep(0, 0.34, t) - 0.44 * smoothstep(0.40, 0.78, t) + 0.14 * smoothstep(0.8, 1, t));
          _h.y += up * this.hip * 0.18;
          fx += up * 0.7;
        } else if (at.k === 'swipe' && i === 1) {
          const t = at.t / 0.42, k = bump(t, 0, 0.4, 1);
          _f.set(l.hoof.x + this.hip * 0.35 * smoothstep(0.3, 0.7, t), this.hip * (0.55 + 0.35 * bump(t, 0.05, 0.35, 0.8)), l.hoof.z + this.hip * (0.35 + 0.5 * smoothstep(0.15, 0.5, t)));
          _h.lerp(_f, clamp(k * 1.3));
        }
      }
      this.leg(l, _h, fx, foot, P.lie, P.sit);
    }
    r.upload();
    this.place();
  }
  leg(l, hoof, fx, foot, lie, sit) {
    const r = this.rig, A = r.gp[l.a], f = l.front ? 1 : -1;
    // Quartela: aponta para baixo no ar
    const fa = foot + lie * f * 1.1;
    _q2.setFromAxisAngle(X, fa);
    _w.copy(l.fet).applyQuaternion(_q2).add(hoof); // boleto
    const psi = -(Math.atan2(hoof.z - A.z, A.y - hoof.y) - l.ang) * (l.front ? 1 : 0.8) + fx * (l.front ? 1.25 : 0.85), full = lerp(psi, f * 1.42, clamp(lie * 1.1)) + (l.front ? 0 : -sit * 1.05);
    _q.setFromAxisAngle(X, full);
    _k.copy(l.can).applyQuaternion(_q).add(_w); // joelho/jarrete
    // Fora de alcance: a canela alinha com a perna
    let d = _k.distanceTo(A);
    if (d > l.max) {
      const L = l.can.length();
      _v.subVectors(A, _w).normalize().multiplyScalar(L);
      _f.subVectors(_k, _w);
      for (let t = 0.3; t <= 1.001; t += 0.35) {
        _k.copy(_f).lerp(_v, Math.min(1, t)).normalize().multiplyScalar(L).add(_w);
        d = _k.distanceTo(A);
        if (d <= l.max) break;
      }
      _q.setFromUnitVectors(_f.copy(l.can).normalize(), _v.subVectors(_k, _w).normalize());
    }
    r.ik(l.a, l.b, l.c, _k, l.pole, 1, l.pole);
    r.setG(l.c, _q);
    r.gp[l.d].copy(r.off[l.d]).applyQuaternion(_q).add(r.gp[l.c]);
    r.setG(l.d, _q2);
  }
  // Mortes: de lado, tropeçando na corrida, de joelhos (os pesados), num salto (os pequenos) ou tombando de pé
  fall(dt, A) {
    const r = this.rig, P = this.p, t = A.dead, q = A.queda || 'lado', s = A.side || 1, S = this.S, H = this.hip, W = clamp((this.D.r * S) / 0.32, 0.75, 1.35);
    let e, kf = 0, kb = 0, ar = 0, gi = 0, nz = 0, F = JOELHO.f, Tf = 0.62;
    if (q === 'tropeca') {
      kf = smoothstep(0, 0.15, t);
      kb = 0.55 * bump(t, 0.05, 0.30, 0.8);
      e = smoothstep(0.17, 0.78, t);
      gi = s * 0.75 * smoothstep(0.12, 1.0, t);
      nz = -0.75 * bump(t, 0.02, 0.17, 0.6);
      ar = 0.10 * bump(t, 0.08, 0.24, 0.5);
      F = JOELHO.t;
      Tf = 0.85;
    } else if (q === 'joelhos') {
      const u = t / W;
      kf = smoothstep(0, 0.42, u);
      kb = smoothstep(0.50, 0.95, u);
      e = smoothstep(0.98, 1.62, u) ** 1.4;
      nz = 0.55 * smoothstep(0.1, 0.9, u) * (1 - e);
      Tf = 1.62 * W;
    } else if (q === 'salta') {
      const k = clamp(t / 0.46);
      ar = 4 * k * (1 - k) * 0.30;
      e = smoothstep(0.06, 0.50, t);
      nz = -0.5 * bump(t, 0, 0.16, 0.46);
      gi = s * 1.1 * smoothstep(0, 0.5, t);
      Tf = 0.5;
    } else e = smoothstep(q === 'tomba' ? 0.18 : 0, q === 'tomba' ? 1.05 : 0.62, t);
    if (q === 'tomba') Tf = 1.05;
    const d = t - Tf, b = d > 0 ? Math.exp(-d * 7) * Math.sin(d * 22) * 0.05 : 0, tr = d > 0 ? Math.exp(-d * 2.4) * Math.sin(t * 27) * 0.13 : 0, ang = s * (e * 1.52 - b), lm = (P.limp = damp(P.limp, 1, 5, dt)), er = P.ergue * 1.12;
    this.esfera(0);
    this.rot('hips', -er, 0, 0);
    this.rot('spine', 0.05, 0, 0);
    this.rot('neck', 0.25 * lm + nz * 0.6 + er * 0.4, -s * 0.30 * lm * e, 0);
    this.rot('neck2', 0.15 * lm + nz * 0.4 + er * 0.3, -s * 0.22 * lm * e, 0);
    this.rot('head', -0.1 * lm - nz * 0.4, -s * 0.10 * lm * e, 0);
    this.rot('jaw', 0.14 * lm, 0, 0);
    for (let i = 0; i < 3; i++) this.rot(i ? 'tail' + (i + 1) : 'tail', -0.1, -s * 0.12 * lm, 0);
    for (const l of this.legs) {
      const u = l.s === s ? 1 : 0.5, f = l.front ? 1 : -1, k = l.front ? kf : kb, J = l.front ? F : JOELHO.h, w = [-0.28 * f * u, 0.42 * f, -0.5 * f * u, 0.55];
      LADO4.forEach((n, i) => r.l[l[n]].setFromEuler(_e.set(lerp(J[i] * k, w[i] * lm, e) + tr * u * (i % 2 ? -1 : 1), 0, i ? 0 : -s * 0.10 * lm * e * (l.s === s ? -1 : 1))));
    }
    r.t[r.id.hips].y = 0;
    r.fk();
    // Joelhos dobrados baixam a frente, depois a garupa
    const zf = this.feet[0].r.z, zh = this.feet[2].r.z, df = kf * H * (q === 'tropeca' ? 0.62 : 0.40) * (1 - e), dh = kb * H * 0.44 * (1 - e);
    _q.setFromEuler(_e.set(this.sl + Math.atan2(df - dh, zf - zh), A.yaw + gi, 0, 'YXZ'));
    _m.makeRotationFromQuaternion(_q);
    _m2.makeRotationZ(ang + this.rl * e);
    _m.multiply(_m2);
    // Centro do corpo desce até meia largura acima do chão
    _v.set(0, this.cy * S, 0).applyMatrix4(_m);
    const y = lerp(this.cy - (df + dh) / 2, this.bw * 0.86, e) * S, g0 = A.boia ? A.yy : this.gy;
    _q.setFromRotationMatrix(_m);
    this.root.compose(_w.set(A.x - _v.x * 0.62, g0 + y - _v.y + ar, A.z - _v.z * 0.62), _q, _f.setScalar(S));
    r.upload();
    this.place();
  }
  flinch(side, k = 1) {
    this.hurt = Math.min(1.2, 0.7 + k * 0.4);
    this.hs = side;
  }
}

// ---------- Iguana: patas abertas e corpo serpenteando ----------
export class Lizard extends Body {
  constructor(g, D) {
    super(g, D);
    const r = this.rig, id = r.id;
    this.hip = r.rest[id.haL].y;
    this.legs = [['f', 'L', 1], ['f', 'R', -1], ['h', 'L', 1], ['h', 'R', -1]].map(([k, q]) => {
      const a = id[k + 'a' + q], b = id[k + 'b' + q], c = id[k + 'c' + q], t = r.rest[c].clone(), m = r.rest[b].clone().sub(r.rest[a].clone().lerp(t, 0.5));
      return { a, b, c, hoof: new Vector3(t.x, 0, t.z), h: t.y, pole: m.normalize() };
    });
    this.feet = this.legs.map((l) => new Foot(l.hoof));
  }
  update(dt, A) {
    const { rig: r, p: P, S } = this, W = this.g.world, G = A.ground || ((x, z) => W.heightAt(x, z));
    this.t += dt;
    const T = this.t, dead = A.dead >= 0, first = this.fresh;
    P.alert = damp(P.alert, dead ? 0 : A.alert || 0, 5, dt);
    P.lie = damp(P.lie, dead ? 1 : A.lie || 0, 3, dt);
    P.look = damp(P.look, A.look && !dead ? 1 : 0, 4, dt);
    this.turn = damp(this.turn, clamp(A.w_, -3, 3), 6, dt);
    const sy = Math.sin(A.yaw), cy = Math.cos(A.yaw), z = 0.13 * S, x = 0.12 * S, hf = G(A.x + sy * z, A.z + cy * z), hh = G(A.x - sy * z, A.z - cy * z), sl = clamp(-Math.atan2(hf - hh, z * 2), -1, 1), rl = clamp(Math.atan2(G(A.x + cy * x, A.z - sy * x) - G(A.x - cy * x, A.z + sy * x), x * 2), -0.7, 0.7);
    this.sl = first ? sl : damp(this.sl, sl, 10, dt);
    this.rl = first ? rl : damp(this.rl, rl, 10, dt);
    this.gy = first ? (hf + hh) / 2 : damp(this.gy, (hf + hh) / 2, 16, dt);
    const st = this.walk(dt, A, G), mv = smoothstep(0.02, 0.3, st.v), a = TAU * this.ph, w = 0.24 * mv, tw = this.turn * 0.10;
    r.reset();
    const id = r.id, bow = P.alert * 0.32 + P.alert * Math.max(0, Math.sin(T * 6)) * 0.10;
    r.t[id.hips].set(0, -P.lie * 0.030 + mv * 0.004, 0);
    this.rot('hips', -bow * 0.15, w * Math.sin(a) - tw, 0);
    this.rot('chest', -bow * 0.5, -2 * w * Math.sin(a) + tw * 2, 0);
    let ly = 0;
    if (A.look) ly = clamp(angDiff(A.yaw, Math.atan2(A.look.x - A.x, A.look.z - A.z)), -1, 1);
    P.yaw = damp(P.yaw, ly * P.look, 4, dt);
    this.rot('neck', -bow * 0.4 + P.lie * 0.06, w * 0.7 * Math.sin(a) + P.yaw * 0.5, 0);
    this.rot('head', bow * 0.5, w * 0.4 * Math.sin(a) + P.yaw * 0.5, 0);
    for (let i = 0; i < 4; i++) this.rot(i ? 'tail' + (i + 1) : 'tail', 0, (w * 1.3 + 0.03) * Math.sin(a - 0.8 - i * 0.9 + (mv ? 0 : T * 0.7)) + tw * 0.8, 0);
    const roll = dead ? smoothstep(0, 0.5, A.dead) * 2.9 * (A.side || 1) : 0;
    _q.setFromEuler(_e.set(this.sl, A.yaw, this.rl + roll, 'YXZ'));
    this.root.compose(_v.set(A.x, this.gy + (dead ? smoothstep(0, 0.5, A.dead) * 0.12 * S : 0), A.z), _q, _w.setScalar(S));
    this.inv.copy(this.root).invert();
    r.fk();
    if (!dead) for (let i = 0; i < 4; i++) {
      const l = this.legs[i], p = this.feet[i];
      _h.copy(p.c).applyMatrix4(this.inv);
      _h.y += l.h;
      r.ik(l.a, l.b, l.c, _h, l.pole, 1, l.pole);
      r.setG(l.c, _q2.setFromAxisAngle(X, p.up * 0.7));
    }
    r.upload();
    this.place();
  }
}

// ---------- Tartaruga: rema na areia, plana na água, encolhe no casco ----------
export class Turtle extends Body {
  constructor(g, D) {
    super(g, D);
    this.hip = 0.13;
  }
  update(dt, A) {
    const { rig: r, p: P, S } = this, W = this.g.world, G = A.ground || ((x, z) => W.heightAt(x, z)), sw = A.swim || 0, first = this.fresh;
    this.fresh = false;
    this.t += dt;
    P.tuck = damp(P.tuck, A.tuck || 0, A.tuck ? 9 : 1.6, dt);
    P.look = damp(P.look, A.look ? 1 : 0, 2.5, dt);
    P.lie = damp(P.lie, sw, 3, dt);
    this.turn = damp(this.turn, clamp(A.w_, -1.5, 1.5), 4, dt);
    const sy = Math.sin(A.yaw), cy = Math.cos(A.yaw), z = 0.25 * S, x = 0.2 * S, hf = G(A.x + sy * z, A.z + cy * z), hh = G(A.x - sy * z, A.z - cy * z);
    const sl = sw > 0.5 ? A.tilt || 0 : clamp(-Math.atan2(hf - hh, z * 2), -0.7, 0.7), rl = sw > 0.5 ? this.turn * -0.4 : clamp(Math.atan2(G(A.x + cy * x, A.z - sy * x) - G(A.x - cy * x, A.z + sy * x), x * 2), -0.6, 0.6);
    this.sl = first ? sl : damp(this.sl, sl, 5, dt);
    this.rl = first ? rl : damp(this.rl, rl, 5, dt);
    // Ciclo de remada: A.v já vem em pulsos da IA pela mesma fase
    this.ph = frac(this.ph + dt * (sw > 0.5 ? 0.35 + A.v * 0.35 : A.v > 0.01 ? 0.62 : 0));
    const t = this.ph, pull = smoothstep(0.35, 0.95, t), up = bump(t, 0, 0.18, 0.36), mv = sw > 0.5 ? 1 : A.v > 0.01 ? 1 : 0, K = (this.mv = damp(this.mv || 0, mv, 5, dt)), W2 = Math.sin(TAU * t), f = P.tuck;
    this.push = Math.sin(Math.PI * clamp((t - 0.36) / 0.58)); // força da remada, usada pela IA
    r.reset();
    r.t[r.id.hips].y = lerp(-0.047 + 0.020 * this.push * K, 0, P.lie);
    this.rot('hips', lerp(-0.07 * this.push * K, 0, P.lie), 0, 0);
    let ly = 0;
    if (A.look) ly = clamp(angDiff(A.yaw, Math.atan2(A.look.x - A.x, A.look.z - A.z)), -0.7, 0.7);
    P.yaw = damp(P.yaw, ly * P.look, 2.5, dt);
    r.t[r.id.neck].set(0, -0.012 * f, -0.105 * f);
    this.rot('neck', 0.12 + 0.05 * Math.sin(this.t * 0.8) - K * 0.12 * this.push, P.yaw * 0.6 + this.turn * 0.1, 0);
    this.rot('head', -0.05, P.yaw * 0.4, 0);
    for (const s of [1, -1]) {
      const q = s > 0 ? 'L' : 'R', land = K * (1 - P.lie), fwd = lerp(0.55, -0.45, t < 0.36 ? 1 - smoothstep(0, 0.34, t) : pull);
      this.rot('fa' + q, 0, s * -(land * fwd + this.turn * 0.12 * s) + s * f * 0.35, s * lerp(land * up * 0.34 - f * 0.10 - 0.02, W2 * 0.62, P.lie));
      this.rot('fb' + q, P.lie * Math.cos(TAU * t) * 0.35, s * (f * 0.6), s * lerp(land * up * 0.22 - 0.05, Math.sin(TAU * t - 0.9) * 0.55, P.lie));
      this.rot('ha' + q, 0, s * (land * 0.30 * Math.sin(TAU * t + (s > 0 ? 0 : 0.4)) - f * 0.2), s * (land * up * 0.15 + P.lie * 0.12 * Math.sin(TAU * t + 1)));
    }
    r.fk();
    _q.setFromEuler(_e.set(this.sl, A.yaw, this.rl, 'YXZ'));
    this.root.compose(_v.set(A.x, sw > 0.5 ? A.y : (hf + hh) / 2, A.z), _q, _w.setScalar(S));
    r.upload();
    this.place();
  }
}
