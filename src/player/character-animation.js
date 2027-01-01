// Animação do personagem: marcha com pés travados no chão, IK de pernas e braços, ações por quadros-chave, nado, queda, escalada e posturas.
import { Vector3, Quaternion, Euler, Matrix4 } from 'three';
import { basis } from '../render/rig.js';
import { CLIPS, POSES } from './clips.js';
import { setupHand, grasp, poseFingers } from './hands.js';
import { LADO } from './archer.js';
import { clamp, lerp, smoothstep, damp, angDiff, rnd, TAU } from '../utils/math.js';
import { bus } from '../utils/events.js';
import { GROUP } from '../physics/physics-world.js';

const D = Math.PI / 180, LEG = 0.8265;
const S0 = new Vector3(0, 1.415, -0.014), HIPY = 0.955;

// ---- Preparação dos quadros-chave: canais densos ----
function compile(c) {
  const n = c.k.length, near = (i, ch) => {
    for (let d = 0; d < n; d++) for (const j of [i - d, i + d]) if (c.k[j]?.[ch] !== undefined && c.k[j]?.[ch] !== null) return c.k[j][ch];
    return null;
  };
  const has = (ch) => c.k.some((k) => k[ch] !== undefined);
  const R = has('R'), L = has('L') || c.L, rows = [];
  for (let i = 0; i < n; i++) {
    const k = c.k[i], r = near(i, 'R') || [-0.2, -0.4, 0.2, 0, 0, 1, 0, -1, 0];
    let l = c.L || near(i, 'L'), lg = 0, lw = 0;
    if (typeof l === 'number') {
      lg = l;
      l = [0.2, -0.3, 0.3, 0, 0.5, 0.8, 0, 0, 1];
      lw = 2;
    } else if (l) lw = c.L || (k.L !== null && (k.L !== undefined || c.k.every((q) => q.L !== null))) ? 1 : 0;
    else l = [0.2, -0.4, 0.2, 0, 0, 1, 0, -1, 0];
    if (k.L === null) lw = 0;
    const rw = R && k.R !== null ? 1 : 0;
    rows.push([...r, rw, ...l, lw === 2 ? 1 : lw, lg, ...(k.sp || near(i, 'sp') || [0, 0, 0]), ...(k.hp || [0, 0, 0]), ...(k.hd || [0, 0]), k.fr ?? c.fr ?? near(i, 'fr') ?? -1, k.fl ?? c.fl ?? near(i, 'fl') ?? -1]);
  }
  const m = rows[0].length, t = c.k.map((k) => k.t), tan = rows.map((r, i) => {
    const o = new Float32Array(m);
    if (c.k[i].stop || (!c.loop && (i === 0 || i === n - 1))) return o;
    const a = i === 0 ? n - 2 : i - 1, b = i === n - 1 ? 1 : i + 1, dt = i === 0 ? t[1] - t[0] + t[n - 1] - t[n - 2] : i === n - 1 ? t[n - 1] - t[n - 2] + t[1] - t[0] : t[b] - t[a];
    for (let j = 0; j < m; j++) o[j] = (rows[b][j] - rows[a][j]) / dt;
    return o;
  });
  return { ...c, t, rows: rows.map((r) => Float32Array.from(r)), tan, m, grip: c.k.some((k) => typeof k.L === 'number'), hasL: !!L, hasR: R };
}
// Versão espelhada de uma ação de pegar: feita com a mão esquerda, a direita segue com a ferramenta
function espelho(c) {
  if (c.fp) c = { ...c, fp: espelho({ k: c.fp }).k };
  const v = (a) => a && [-a[0], a[1], a[2], -a[3], a[4], a[5], -a[6], a[7], a[8]], st = c.st && { L: [-c.st.R[0], c.st.R[1], -c.st.R[2], c.st.R[3]], R: [-c.st.L[0], c.st.L[1], -c.st.L[2], c.st.L[3]] };
  return {
    ...c, st, L: undefined, fl: c.fr, fr: undefined, esq: 1, tool: undefined, k: c.k.map(({ R, L, fr, sp, hp, hd, ...k }) => {
      void L;
      const o = { ...k };
      if (R !== undefined) o.L = v(R);
      if (fr !== undefined) o.fl = fr;
      if (sp) o.sp = [sp[0], -sp[1], -sp[2]];
      if (hp) o.hp = [-hp[0], hp[1], hp[2]];
      if (hd) o.hd = [hd[0], -hd[1]];
      return o;
    }),
  };
}
const BANK = {}, ESQ = {};
// fp: quadros próprios da primeira pessoa, com as mãos medidas a partir dos olhos
const pronto = (c) => {
  const r = compile(c);
  if (c.fp) r.fp = compile({ ...c, k: c.fp, fp: undefined });
  return r;
};
for (const k in CLIPS) {
  BANK[k] = pronto(CLIPS[k]);
  if (CLIPS[k].tool === 'L') ESQ[k] = pronto(espelho(CLIPS[k]));
}
const CH = { R: 0, RW: 9, L: 10, LW: 19, LG: 20, SP: 21, HP: 24, HD: 27, FR: 29, FL: 30 };

function sample(c, t, o) {
  const T = c.t, n = T.length;
  let i = 0;
  while (i < n - 2 && t >= T[i + 1]) i++;
  const h = T[i + 1] - T[i], u = clamp((t - T[i]) / h), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, d = -2 * u3 + 3 * u2, e = (u3 - u2) * h, A = c.rows[i], B = c.rows[i + 1], P = c.tan[i], Q = c.tan[i + 1];
  for (let j = 0; j < c.m; j++) o[j] = A[j] * a + P[j] * b + B[j] * d + Q[j] * e;
  return o;
}

const CARRY = {
  raise: [-0.27, -0.10, 0.34, -0.08, 1, 0.14, 0, -0.14, 1],
  spear: [-0.27, -0.40, 0.12, 0.02, 0.32, 0.95, 0.10, -0.95, 0.3],
  rod: [-0.24, -0.38, 0.20, -0.06, 0.72, 0.69, 0, -0.69, 0.72],
  cup: [-0.19, -0.27, 0.32, 0, 1, 0.05, 0, 0, 1],
  tool: [-0.25, -0.40, 0.16, -0.05, 0.42, 0.9, 0.2, -0.8, 0.4],
  bow: [0.27, -0.42, 0.13, -0.04, 0.34, 0.94, 0.12, -0.94, 0.34], // na esquerda, deitado ao longo do corpo com a corda para cima
};
// Alvos em primeira pessoa (relativos aos olhos)
const FPV = {
  raise: [-0.30, -0.17, 0.44, 0.06, 1, 0.10, 0, -0.1, 1],
  spear: [-0.235, -0.235, 0.36, 0.13, 0.10, 0.98, 0.42, -0.90, 0.05],
  rod: [-0.18, -0.26, 0.42, 0.02, 0.58, 0.81, 0, -0.81, 0.58],
  cup: [-0.22, -0.24, 0.46, 0.05, 1, 0.05, 0.2, 0, 1],
  tool: [-0.25, -0.27, 0.42, 0.10, 0.88, 0.40, 0.80, -0.26, 0.52],
  bow: [0.255, -0.275, 0.46, 0.20, 0.93, 0.30, -0.10, -0.28, 0.95],
};

class Foot {
  constructor(s) {
    this.s = s;
    this.p = new Vector3();
    this.from = new Vector3();
    this.to = new Vector3();
    this.n = new Vector3(0, 1, 0);
    this.yaw = 0;
    this.yaw0 = 0;
    this.pitch = 0;
    this.pitch0 = 0;
    this.sw = 0; // 0 = apoiado
    this.dur = 0.3;
    this.lift = 0;
    this.age = 0;
    this.chk = 0;
  }
}

export class Animator {
  constructor(rig, world, phys) {
    this.rig = rig;
    this.w = world;
    this.ph = phys;
    const id = rig.id, P = rig.pts, V = (a) => new Vector3(...a), M = (a) => new Vector3(-a[0], a[1], a[2]);
    this.B = { ...id };
    this.arm = [
      { s: 1, cl: id.clavL, u: id.uarmL, f: id.farmL, h: id.handL, th: [id.thaL, id.thbL, id.thcL], ix: [id.ixaL, id.ixbL, id.ixcL], md: [id.mdaL, id.mdbL, id.mdcL], hD: V(P.hD), hT: V(P.hT), hN: V(P.hN), grip: V(P.grip) },
      { s: -1, cl: id.clavR, u: id.uarmR, f: id.farmR, h: id.handR, th: [id.thaR, id.thbR, id.thcR], ix: [id.ixaR, id.ixbR, id.ixcR], md: [id.mdaR, id.mdbR, id.mdcR], hD: M(P.hD), hT: M(P.hT), hN: M(P.hN), grip: M(P.grip) },
    ];
    for (const a of this.arm) {
      a.rq = basis(new Quaternion(), a.hT, a.hD).conjugate();
      a.go = a.grip.clone().sub(rig.rest[a.h]);
      a.cx = new Vector3().crossVectors(a.hD, a.hN).normalize();
      a.W = new Vector3();
      a.Q = new Quaternion();
      a.pole = new Vector3();
      a.sw = 0;
      a.fw = 0;
      setupHand(a, P, a.s > 0 ? V : M);
    }
    this.hold(0.016);
    this.armOrder = [this.arm[1], this.arm[0]]; // direita primeiro: a esquerda pode segurar o mesmo cabo
    this.armArco = [this.arm[0], this.arm[1]]; // com o arco é o contrário: a direita vai até a corda dele
    this.arcoM = new Matrix4();
    this.arq = null; // postura de quem atira com arco (Arqueiro)
    this.itemLocal = new Matrix4();
    this.tAxis = new Vector3(0, 1, 0);
    this.tEdge = new Vector3(0, 0, 1);
    this.tGrip = new Vector3();
    this.leg = [{ s: 1, t: id.thighL, k: id.shinL, a: id.footL, e: id.toeL }, { s: -1, t: id.thighR, k: id.shinR, a: id.footR, e: id.toeR }];
    this.L1 = rig.off[id.farmL].length();
    this.L2 = rig.off[id.handL].length();
    this.foot = [new Foot(1), new Foot(-1)];
    this.phase = 0;
    this.spd = 0;
    this.crouchK = 0;
    this.airK = 0;
    this.swimK = 0;
    this.poseK = 0;
    this.maos = null; // só as mãos presas a algo (varais do carrinho): { L, R, f, k, peso } no referencial dos pés
    this.maosV = null;
    this.maosK = 0;
    this.mix = 1; // passagem de uma postura para outra
    this.prev = null;
    this.mute = false; // figurante: não deixa pegada nem som de passo
    this.pose = null;
    this.sq = 0;
    this.sqv = 0;
    this.lean = new Vector3();
    this.lv = new Vector3();
    this.turn = 0;
    this.pyaw = 0;
    this.t = 0;
    this.hy = 0;
    this.drop = 0;
    this.clip = null;
    this.cw = 0;
    this.buf = new Float32Array(32);
    this.old = null;
    this.add = null; // clipe aditivo (dano)
    this.blink = 2;
    this.lid = 0;
    this.head = new Vector3(0, 1.66, 0.08);
    this.itemM = new Matrix4();
    this.itemL = new Matrix4();
    this.lookK = 0.5;
    this.hYaw = 0;
    this.hPitch = 0;
    this.fingR = 0.25;
    this.fingL = 0.25;
    this.idleT = 6;
    this.swp = 0;
    this.interest = null;
    this.sway = 0;
    this.breath = 0;
    this.effort = 0;
    this.hipQ = new Quaternion();
    this.pv = 0;
    this.pvv = 0;
    this.rootM = new Matrix4();
    this.legsHidden = false;
  }

  // Grossura do cabo do que está na mão (m): os dedos fecham nessa medida
  hold(r) {
    for (const a of this.arm) {
      a.gr = grasp(a, r);
      a.go.copy(a.gr.go);
    }
  }
  play(name, o = {}) {
    // Com ferramenta na direita, quem pega é a esquerda
    const c = (this.armed && ESQ[name]) || BANK[name];
    // Emendado no gesto anterior, mesmo que ele tenha acabado agora: as mãos seguem de onde estão
    if (this.clip || this.cw > 0) this.old = { buf: Float32Array.from(this.buf) };
    this.clip = { name, c, dy: o.aimY === undefined || !c.hy ? 0 : clamp(o.aimY - c.hy, -0.75, 0.75), t: o.from || 0, sp: (o.speed || 1) * (c.vel || 1), hit: o.hit, end: o.end, done: false, hold: 0, loop: o.loop ?? c.loop, item: o.item, touch: o.touch && o.tip ? o.touch : null, tip: o.tip };
    // O corpo se abaixa ou se ergue pela altura em que a mão precisa ficar, não pela do alvo
    if (this.clip.touch) this.clip.dy = clamp(this.bite(this.clip, o.aimY) - c.hy, -0.6, 0.35);
    if (!this.old) this.cw = 0;
    this.xf = 0;
    this.esq = !!c.esq;
    return this.clip;
  }
  stop(fire = false) {
    if (!this.clip) return;
    const e = this.clip.end;
    this.fade = { c: this.clip.c };
    this.clip = null;
    if (fire) e?.();
  }
  hurt(k = 1, yaw = 0) {
    this.add = { c: BANK.hurt, t: 0, k, yaw };
  }
  // De uma postura para outra os alvos deslizam em T segundos, em vez de saltar
  // name: nome em POSES, ou uma postura própria (cenas em que as mãos seguem objetos)
  setPose(name, T = 0.9) {
    const P = typeof name === 'string' ? POSES[name] : name || null;
    if (P && this.pose && P !== this.pose && this.poseK > 0.5) {
      this.prev = this.pose;
      this.mix = 0;
      this.mixT = T;
    } else if (P !== this.pose) this.mix = 1;
    this.pose = P;
    this.poseName = name;
    if (this.pose) this.lastPose = this.pose;
    else for (const f of this.foot) f.sw = 0;
  }
  // Pé numa postura: tornozelo, orientação e direção do joelho, no referencial da raiz
  poseLeg(P, s, L, at, q, knee, root, sy, cy) {
    const rig = this.rig, h = rig.gq[this.B.hips];
    if (P.free) {
      // Deitado: uma perna quase esticada, a outra dobrada para o lado; os dois pés encostam no chão
      const de = P.hip[2] > 0, len = rig.rest[L.t].y - rig.rest[L.a].y;
      at.set(s > 0 ? (de ? 0.17 : 0.12) : -0.10, -len * (s > 0 ? 0.92 : 0.98), 0).applyQuaternion(h).add(rig.gp[L.t]);
      at.y = P.chao ? this.gnd(root.x + at.x * cy + at.z * sy, root.z - at.x * sy + at.z * cy, root.y) - root.y + 0.075 : rig.gp[L.t].y - 0.055;
      q.copy(h).multiply(_q3.setFromEuler(_e.set(de ? 1.2 : 0.55, s * 0.4, 0)));
      knee.set(s, 0, de ? 0.12 : 0.55).applyQuaternion(h);
    } else {
      const K = s > 0 ? P.legs.L : P.legs.R;
      at.set(K[0], K[4] || 0, K[1]); // quinta medida: altura do apoio (pedal, eixo, ripa)
      if (P.chao) at.y = this.gnd(root.x + K[0] * cy + K[1] * sy, root.z - K[0] * sy + K[1] * cy, root.y) - root.y;
      ankle(at, K[2] * D, K[3] * D, s, null, 0, q);
      knee.set(s * P.knee[0], P.knee[1], P.knee[2]);
    }
  }
  land(v) {
    this.sqv -= clamp((v - 2) * 0.32, 0, 4.2);
  }

  // Pés plantados num convés que anda: vão junto com ele. a, b: pose do barco antes e agora
  carrega(p0, q0, G) {
    const q = _q3.copy(q0).invert().premultiply(G.quaternion), a = 2 * Math.atan2(q.y, q.w);
    for (const f of this.foot) {
      for (const w of [f.p, f.from, f.to]) w.sub(p0).applyQuaternion(q).add(G.position);
      f.gy += G.position.y - p0.y;
      f.yaw += a;
      f.yaw0 += a;
    }
    return a;
  }
  // Passou a pisar num veículo, ou deixou de pisar: os pés parados procuram o chão novo
  piso(v, c) {
    if (v === this.conves) return;
    this.conves = v;
    for (const f of this.foot) f.gy = f.p.y = this.gnd(f.p.x, f.p.z, c.view.y, f.n);
  }
  gnd(x, z, y, out) {
    const V = this.conves, h = V ? this.ph.cast(x, y + 0.75, z, 0, -1, 0, 1.9, GROUP.Q_ALL, undefined, (c) => this.ph.info.get(c.handle)?.type === 'veic') : this.ph.floor(x, y + 0.75, z, 1.9), g = h ? h.y : Math.max(this.w.heightAt(x, z), y - 0.9);
    if (out) h ? out.set(h.nx, h.ny, h.nz) : out.set(0, 1, 0);
    return g;
  }
  plant(c, hard) {
    // Reposiciona os dois pés sob o corpo
    const sy = Math.sin(c.viewYaw), cy = Math.cos(c.viewYaw);
    for (const f of this.foot) {
      const lx = f.s * 0.105, lz = f.s * 0.02;
      if (hard || !f.sw) {
        f.p.set(c.view.x + lx * cy + lz * sy, 0, c.view.z - lx * sy + lz * cy);
        f.p.y = this.gnd(f.p.x, f.p.z, c.view.y, f.n);
        f.yaw = c.viewYaw + f.s * 8 * D;
        f.pitch = 0;
        f.sw = 0;
        f.lift = 0;
      }
    }
  }

  startSwing(f, dur) {
    f.from.copy(f.p);
    f.yaw0 = f.yaw;
    f.pitch0 = f.pitch;
    f.sw = 1e-4;
    f.dur = dur;
    f.chk = 0;
    f.to.copy(f.p);
  }

  gait(dt, c, o) {
    const v = this.spd, sy = Math.sin(c.viewYaw), cy = Math.cos(c.viewYaw), moving = v > 0.22 && c.lock > 0.05;
    const stride = v < 1.75 ? lerp(0.95, 1.5, v / 1.75) : v < 3.9 ? lerp(1.5, 2.5, (v - 1.75) / 2.15) : lerp(2.5, 3.65, clamp((v - 3.9) / 2.4));
    const kc = 1 - this.crouchK * 0.3, freq = Math.max(moving ? 0.75 : 0, v / (stride * kc)), duty = v < 1.75 ? 0.62 : v < 3.9 ? lerp(0.6, 0.37, (v - 1.75) / 2.15) : lerp(0.37, 0.27, clamp((v - 3.9) / 2.4));
    this.run = smoothstep(2.2, 4.2, v);
    this.duty = duty;
    const ph0 = this.phase;
    if (moving) this.phase = (this.phase + freq * dt) % 1;
    const dx = moving ? c.vel.x / Math.max(v, 0.3) : 0, dz = moving ? c.vel.z / Math.max(v, 0.3) : 0, stT = duty / Math.max(freq, 0.5), ahead = Math.min(0.5 * stT * v, 0.42) * (1 - this.crouchK * 0.2);
    const hw = lerp(0.102, 0.06, this.run) + this.crouchK * 0.03, st = this.stance;
    for (let i = 0; i < 2; i++) {
      const f = this.foot[i], g = this.foot[1 - i], pi = (this.phase + (i ? 0.5 : 0)) % 1, p0 = (ph0 + (i ? 0.5 : 0)) % 1;
      f.age += dt;
      let tx, tz, ty = 0;
      if (moving) {
        const rem = (1 - f.sw) * f.dur;
        tx = c.view.x + c.vel.x * rem + dx * ahead + f.s * hw * cy;
        tz = c.view.z + c.vel.z * rem + dz * ahead - f.s * hw * sy;
        ty = c.viewYaw + f.s * lerp(7, 2, this.run) * D;
      } else {
        const S = st ? (i ? st.R : st.L) : null, lx = S ? S[0] : f.s * (0.108 + this.crouchK * 0.035), lz = S ? S[1] : f.s * 0.022 + this.crouchK * f.s * 0.09;
        tx = c.view.x + lx * cy + lz * sy;
        tz = c.view.z - lx * sy + lz * cy;
        ty = c.viewYaw + (S ? S[2] : f.s * 9) * D;
      }
      if (!f.sw) {
        const crossed = moving && ((p0 < duty && pi >= duty) || (pi >= duty && f.age > stT * 1.4));
        if (crossed) this.startSwing(f, Math.max(0.14, (1 - duty) / freq));
        else if (!moving && !g.sw) {
          const e = Math.hypot(tx - f.p.x, tz - f.p.z), a = Math.abs(angDiff(f.yaw, ty));
          if (e > (st ? (st.folga ?? 0.05) : 0.13) || a > (st ? (st.giro ?? 14) : 38) * D) this.startSwing(f, 0.24 + Math.min(0.12, e * 0.2));
        }
      }
      if (f.sw) {
        f.sw += dt / f.dur;
        if (f.chk === 0 || (f.chk === 1 && f.sw > 0.55)) {
          f.gy = this.gnd(tx, tz, c.view.y, f.n);
          f.chk++;
        }
        f.to.set(tx, f.gy, tz);
        if (f.sw >= 1) {
          f.sw = 0;
          f.age = 0;
          f.p.set(tx, this.gnd(tx, tz, c.view.y, f.n), tz);
          f.yaw = ty;
          f.lift = 0;
          if (!this.mute) bus.emit('step', { x: f.p.x, y: f.p.y, z: f.p.z, yaw: f.yaw, side: f.s, v, surface: c.surface, low: this.crouchK > 0.5, depth: c.depth, idle: !moving });
        } else {
          const s = f.sw, e = lerp(s, s * s * (3 - 2 * s), 0.55);
          f.p.lerpVectors(f.from, f.to, e);
          const up = Math.max(0, Math.max(f.from.y, f.to.y) - lerp(f.from.y, f.to.y, e));
          const H = moving ? lerp(0.055, 0.235, smoothstep(1.2, 5.6, v)) : 0.045;
          f.lift = H * Math.sin(Math.PI * Math.pow(s, 0.82)) + up * 0.9 * Math.sin(Math.PI * s);
          f.yaw = f.yaw0 + angDiff(f.yaw0, ty) * e;
          const mid = lerp(24, 72, this.run), end = moving ? lerp(-20, -3, this.run) : 0;
          f.pitch = moving ? (s < 0.32 ? lerp(f.pitch0, mid, smoothstep(0, 0.32, s)) : lerp(mid, end, smoothstep(0.32, 0.95, s))) : f.pitch0 * (1 - s) + 9 * Math.sin(Math.PI * s);
        }
      } else if (moving) {
        const q = clamp(pi / duty), off = lerp(40, 50, this.run);
        const roll = q < 0.22 ? lerp(f.pitch, 0, 1 - Math.exp(-26 * dt)) : lerp(0, off, smoothstep(lerp(0.60, 0.42, this.run), 1.02, q));
        f.pitch = pi < duty ? roll : f.pitch;
        // Terreno que cede: o pé acompanha a encosta sem deslizar
      } else f.pitch = damp(f.pitch, st && st !== LADO ? (i ? st.R[3] : st.L[3]) : this.crouchK * (f.s < 0 ? 34 : 0), 12, dt);
    }
    return moving;
  }

  update(dt, c, o = {}) {
    const rig = this.rig, B = this.B, k1 = o.k1 || 0;
    this.t += dt;
    rig.reset();
    const root = c.view, yaw = c.viewYaw, sy = Math.sin(yaw), cy = Math.cos(yaw);
    this.spd = damp(this.spd, c.grounded || c.swim ? c.speed : Math.hypot(c.vel.x, c.vel.z), 13, dt);
    const v = this.spd;
    this.crouchK = damp(this.crouchK, c.low ? 1 : 0, 9, dt);
    const air = !c.grounded && !c.swim && !c.climb && c.air > 0.07 && !this.pose;
    this.airK = damp(this.airK, air ? 1 : 0, air ? 9 : 14, dt);
    this.swimK = damp(this.swimK, c.swim && !c.climb ? 1 : 0, 6, dt);
    this.poseK = clamp(this.poseK + (this.pose ? dt : -dt) / (this.pose?.free ? 0.7 : 0.55));
    const pk = smoothstep(0, 1, this.poseK), PO = this.pose || this.lastPose;
    if (this.maos) this.maosV = this.maos;
    this.maosK = damp(this.maosK, this.maos ? this.maos.k : 0, 16, dt);
    const mo = this.maosK > 0.004 ? this.maosK : 0;
    if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / this.mixT);
    const mk = smoothstep(0, 1, this.mix), PA = mk < 1 ? this.prev : null, mx = (k, i) => (PA ? lerp(PA[k][i], PO[k][i], mk) : PO[k][i]);
    const rest = (P) => (P.free && !P.olha ? 1 : 0), lying = this.pose ? (PA ? lerp(rest(PA), rest(PO), mk) : rest(PO)) : 0; // 1: a cabeça descansa com o corpo
    // Aceleração local para inclinação do corpo
    const ax = (c.vel.x - this.lv.x) / Math.max(dt, 1e-3), az = (c.vel.z - this.lv.z) / Math.max(dt, 1e-3);
    this.lv.copy(c.vel);
    const lf = clamp((ax * sy + az * cy) * 0.012, -0.2, 0.2), ls = clamp((ax * cy - az * sy) * 0.010, -0.16, 0.16);
    this.lean.x = damp(this.lean.x, lf, 7, dt);
    this.lean.y = damp(this.lean.y, ls, 6, dt);
    const tv = angDiff(this.pyaw, yaw) / Math.max(dt, 1e-3);
    this.pyaw = yaw;
    this.turn = damp(this.turn, clamp(tv, -6, 6), 6, dt);
    this.effort = damp(this.effort, o.effort ?? clamp(v / 6), o.effort > this.effort ? 0.6 : 0.12, dt);
    this.breath += dt * lerp(1.5, 4.4, this.effort);

    // ---- Ação atual ----
    const buf = this.buf;
    let cl = this.clip, C = cl?.c;
    this.stance = null;
    if (cl) {
      if (cl.hold > 0) cl.hold -= dt;
      else {
        cl.t += dt * cl.sp;
        if (C.hit && !cl.done && cl.t >= C.hit) {
          cl.done = true;
          const r = cl.hit?.();
          if (r > 0) cl.hold = Math.min(r, 0.1); // pausa curta do impacto
        }
        // Dali em diante o gesto só termina: a pessoa já está livre para outra coisa
        if (C.livre && cl.t >= C.livre && cl.end) {
          const e = cl.end;
          cl.end = null;
          e();
        }
        if (cl.t >= C.T) {
          if (cl.loop) {
            cl.t %= C.T;
            cl.done = false;
          } else {
            cl.t = C.T;
            if (this.clip === cl) {
              this.stop();
              cl.end?.();
            }
          }
        }
      }
      if (this.clip === cl || !this.clip) {
        sample(k1 > 0.5 && C.fp ? C.fp : C, Math.min(cl.t, C.T), buf);
        this.lastC = C;
      }
      if (C.st && c.speed < 0.4) this.stance = C.st;
      this.cw = Math.min(1, this.cw + dt / 0.13);
    } else {
      this.cw = Math.max(0, this.cw - dt / 0.17);
      C = this.lastC;
    }
    if (this.old) {
      // Transição entre ações: mistura com o quadro anterior congelado
      this.xf = (this.xf || 0) + dt / 0.11;
      if (this.xf >= 1) this.old = null;
      else {
        const k = smoothstep(0, 1, this.xf);
        for (let j = 0; j < 31; j++) buf[j] = lerp(this.old.buf[j], buf[j], k);
      }
    }
    const cw = C ? smoothstep(0, 1, this.cw) : 0;
    // Tiro com arco: o corpo inteiro se arruma pela geometria da flecha
    const aq = this.arq?.ativo && !c.climb ? this.arq : null, ak = aq ? clamp(aq.e.x) * (1 - this.swimK) * (1 - pk) : 0;
    if (ak > 0.3 && c.speed < 0.4) this.stance = LADO;
    // Aproxima a ferramenta da altura real do alvo no instante do contato
    const near = cl?.dy && C?.hit ? smoothstep(C.hit * 0.45, C.hit, cl.t) * (1 - smoothstep(C.hit + 0.08, C.T * 0.92, cl.t)) : 0;
    this.dy = near ? cl.dy * near : 0;
    this.tk = cl?.touch && C?.hit ? smoothstep(C.hit * 0.5, C.hit, cl.t) * (1 - smoothstep(C.hit + 0.1, C.T * 0.86, cl.t)) : 0;

    // ---- Pernas ----
    let moving = false;
    const free = this.swimK > 0.5 || c.climb || this.airK > 0.6 || (this.pose && this.poseK > 0.1);
    if (!free) {
      if (this.wasFree) this.plant(c, true);
      moving = this.gait(dt, c, o);
    }
    this.wasFree = free;
    const far = this.foot[0].p.distanceToSquared(root) > 2.6;
    if (far && !free) this.plant(c, true);

    // Mola de impacto
    this.sqv += (-this.sq * 210 - this.sqv * 21) * dt;
    this.sq = clamp(this.sq + this.sqv * dt, -0.42, 0.06);

    // ---- Quadril ----
    const ph = this.phase * TAU, run = this.run || 0, gk = clamp(v / 1.2) * (free ? 0 : 1), sinp = Math.sin(ph), cosp = Math.cos(ph);
    let hx = 0, hz = 0, hy = -(0.010 + gk * lerp(0.020, 0.052, run)) - this.crouchK * 0.43 + this.sq;
    hy += gk * (run > 0.5 ? 1 : 0.6) * lerp(0.014, -0.034, run) * -Math.cos(ph * 2 - lerp(0.9, 0.9, run));
    const idle = 1 - gk;
    this.sway += dt * 0.55;
    hx += Math.sin(this.sway) * 0.012 * idle + gk * (1 - run) * 0.020 * Math.cos(ph - 0.75);
    hy += Math.sin(this.breath) * 0.0022 * idle;
    let hp = this.lean.x * 0.5 + gk * lerp(0.03, 0.15, run) + this.crouchK * 0.12, hyaw = gk * lerp(0.10, 0.17, run) * -Math.cos(ph - 0.15), hr = gk * lerp(0.055, 0.045, run) * Math.cos(ph - 0.9) - this.lean.y * 0.6;
    // Deslocamento lateral ou para trás: quadril gira em direção ao passo
    if (moving && v > 0.4) {
      const mv = Math.atan2(c.vel.x, c.vel.z);
      let a = angDiff(yaw, mv);
      if (Math.abs(a) > 1.75) a = a > 0 ? a - Math.PI : a + Math.PI;
      this.str = damp(this.str || 0, clamp(a, -1.0, 1.0) * 0.55, 8, dt);
    } else this.str = damp(this.str || 0, 0, 8, dt);
    hyaw += this.str;
    if (ak) hyaw += aq.quadril(gk) * ak;
    if (cw) {
      hx += buf[CH.HP] * cw;
      hy += buf[CH.HP + 1] * cw;
      hz += buf[CH.HP + 2] * cw;
    }
    // Encosta: inclina contra a subida
    const slope = c.grounded ? -(c.normal.x * sy + c.normal.z * cy) : 0;
    this.slp = damp(this.slp || 0, slope * gk, 6, dt);
    hp += this.slp * 0.30;

    // Postura (sentado, deitado, ajoelhado)
    let bodyPitch = 0;
    const first = this.poseK < 0.05 || (this.pose && this.dec === undefined);
    if (pk > 0 && PO) {
      hy = lerp(hy, mx('hip', 0) - HIPY + Math.sin(this.breath * 0.7) * 0.002, pk);
      hz = lerp(hz, mx('hip', 1), pk);
      bodyPitch = mx('hip', 2) * D * pk;
      const ck = (PA ? lerp(PA.chao || 0, PO.chao || 0, mk) : PO.chao || 0) * pk;
      if (ck > 0) {
        // Rente ao chão: o corpo acompanha o declive, dos pés à cabeça
        const a = this.gnd(root.x + sy * 0.7, root.z + cy * 0.7, root.y), b = this.gnd(root.x - sy * 0.7, root.z - cy * 0.7, root.y), m = this.gnd(root.x, root.z, root.y);
        this.dec = damp(this.dec || 0, Math.atan2(b - a, 1.4), first ? 1e3 : 10, dt);
        this.dey = damp(this.dey || 0, Math.max(m, (a + b) / 2) - root.y, first ? 1e3 : 10, dt);
        bodyPitch += this.dec * ck;
        hy += this.dey * ck;
      }
      hp *= 1 - pk;
      hr *= 1 - pk;
      hyaw *= 1 - pk;
    }
    // Nado: horizontal em movimento, vertical ao boiar
    let swimPitch = 0;
    if (this.swimK > 0.01) {
      const mvk = clamp(v / 1.1), vy = clamp(c.vel.y / 2, -1, 1), ud = c.under ? 1 : 0;
      this.uk = damp(this.uk || 0, ud, 4, dt);
      this.swk = damp(this.swk || 0, Math.max(mvk, ud * Math.min(1, Math.abs(vy))), 3.2, dt);
      swimPitch = lerp(0.18, lerp(1.22, 1.45, this.uk), this.swk) - vy * 0.75 * this.uk * this.swk;
      this.swp += dt * lerp(0.72, c.sprint ? 1.12 : 0.86, mvk);
      const k = this.swimK;
      hp = lerp(hp, swimPitch, k);
      hyaw *= 1 - k;
      hr = lerp(hr, 0, k) + k * this.swk * (1 - this.uk) * 0.0;
      const s = Math.sin(this.swp * TAU);
      // Mantém o peito na altura certa enquanto o corpo deita
      const L = 0.40, target = lerp(1.30, 1.33, this.swk) + s * 0.022;
      hy = lerp(hy, target - L * Math.cos(swimPitch) - HIPY, k);
      hz = lerp(hz, -L * Math.sin(swimPitch) + 0.1, k);
    }
    if (c.climb) {
      const t = c.climb.t;
      hp = 0.18 + 0.55 * smoothstep(0.35, 0.7, t) * (1 - smoothstep(0.75, 1, t));
      hz = 0.02 - 0.08 * (1 - smoothstep(0.4, 0.8, t));
      hy = -0.05 - 0.22 * smoothstep(0.4, 0.72, t) * (1 - smoothstep(0.8, 1, t));
    }
    if (this.airK > 0.01) {
      const k = this.airK, up = clamp(c.vel.y / 4, -1, 1);
      hp = lerp(hp, 0.10 + up * 0.05, k * 0.7);
      hyaw *= 1 - k;
    }

    // ---- Coluna ----
    let sp = hp * lerp(0.5, 0.75, run) + this.crouchK * 0.50 + this.lean.x * 0.8 + Math.sin(this.breath) * 0.006, sw = -hyaw * 1.75, sr = -hr * 1.3 - clamp(this.turn * v * 0.012, -0.22, 0.22);
    sp += gk * run * 0.13;
    if (c.sprint && run > 0.8) sp += 0.05;
    if (pk > 0 && PO) {
      sp = lerp(sp, mx('sp', 0) * D + Math.sin(this.breath * 0.7) * 0.012, pk);
      sw = lerp(sw, mx('sp', 1) * D, pk);
      sr = lerp(sr, mx('sp', 2) * D, pk);
    }
    if (this.swimK > 0.01) {
      const k = this.swimK, s = Math.sin(this.swp * TAU);
      sp = lerp(sp, -0.12 * this.swk - s * 0.09 * this.swk, k);
      sw *= 1 - k;
      sr *= 1 - k;
    }
    if (this.airK > 0.01) sp = lerp(sp, 0.06 + clamp(-c.vel.y / 14, -0.1, 0.35), this.airK);
    const calm = C?.idle ? 0 : 1;
    if (cw) {
      sp = lerp(sp, sp * 0.35, cw * calm) + buf[CH.SP] * D * cw * (1 - k1 * 0.75);
      sw = lerp(sw, sw * 0.35, cw * calm) + buf[CH.SP + 1] * D * cw * (1 - k1 * 0.45);
      sr += buf[CH.SP + 2] * D * cw * (1 - k1);
    }
    if (this.dy) {
      const k = cl?.touch && this.dy < 0 ? 1.55 : 1; // golpe em alvo baixo: dobra mais os joelhos e o tronco
      sp -= this.dy * 0.62 * k;
      hy += Math.min(0, this.dy) * 0.42 * k;
    }
    let hdx = cw ? buf[CH.HD] * D * cw : 0;
    if (this.add) {
      const a = this.add;
      a.t += dt;
      if (a.t >= a.c.T) this.add = null;
      else {
        sample(a.c, a.t, _tmp);
        const ca = Math.cos(a.yaw), sa = Math.sin(a.yaw), k = a.k;
        sp += _tmp[CH.SP] * D * ca * k;
        sr += -_tmp[CH.SP] * D * sa * k;
        sw += _tmp[CH.SP + 1] * D * k;
        hy += _tmp[CH.HP + 1] * k;
        hdx += _tmp[CH.HD] * D * k;
      }
    }

    // Alcance das pernas apoiadas: baixa o quadril quando necessário
    if (!free) {
      let need = 0;
      for (let i = 0; i < 2; i++) {
        const f = this.foot[i];
        if (f.sw > 0.12 && f.sw < 0.85) continue;
        const X = f.p.x - root.x, Z = f.p.z - root.z, lx = X * cy - Z * sy - f.s * 0.092 * Math.cos(hyaw) - hx, lz = X * sy + Z * cy + f.s * 0.092 * Math.sin(hyaw) - hz, hh = Math.hypot(lx, lz + (f.pitch > 5 ? 0.06 : 0)), an = f.p.y - root.y + 0.098 + (f.pitch > 0 ? Math.sin(Math.min(1.1, f.pitch * D)) * 0.125 : 0), mxv = Math.sqrt(Math.max(0.09, LEG * LEG - hh * hh));
        need = Math.min(need, an + mxv - (0.925 + hy));
      }
      this.drop = need < this.drop ? damp(this.drop, need, 30, dt) : damp(this.drop, need, 9, dt);
      hy += Math.max(this.drop, -0.45);
    } else this.drop = damp(this.drop, 0, 10, dt);

    // Monta hierarquia
    rig.t[B.hips].set(hx, hy, hz);
    if (mo) bodyPitch += mo * (0.035 + 0.13 * (this.maosV.peso || 0)); // carga pesada: o corpo se joga para a frente
    rig.l[B.hips].setFromEuler(_e.set(hp + bodyPitch, hyaw, hr, 'YXZ'));
    rig.l[B.spine].setFromEuler(_e.set(sp * 0.45, sw * 0.42, sr * 0.45, 'YXZ'));
    const br = Math.sin(this.breath) * lerp(0.010, 0.026, this.effort);
    rig.l[B.chest].setFromEuler(_e.set(sp * 0.55 - br, sw * 0.58, sr * 0.55, 'YXZ'));

    // ---- Cabeça e olhar ----
    const bodyYaw = hyaw + sw, bodyP = hp + bodyPitch + sp;
    let ly = 0, lp = 0;
    if (lying < 1) {
      if (this.interest) {
        _a.copy(this.interest).sub(root);
        ly = angDiff(yaw, Math.atan2(_a.x, _a.z));
        lp = -Math.atan2(_a.y - 1.62, Math.hypot(_a.x, _a.z));
      } else if (o.lookYaw !== undefined) {
        ly = angDiff(yaw, o.lookYaw);
        lp = -(o.lookPitch || 0);
      }
      if (Math.abs(ly) > 2.0) ly = 0;
      ly = clamp(ly, -1.15, 1.15);
      lp = clamp(lp, -0.7, 0.85);
    } else {
      ly = bodyYaw;
      lp = bodyP;
    }
    const kl = 1 - lying;
    this.hYaw = damp(this.hYaw, clamp(ly - bodyYaw * kl, -1.2, 1.2), 7, dt);
    this.hPitch = damp(this.hPitch, clamp(lp - bodyP * kl, -1.25, 0.8), 8, dt);
    const hY = this.hYaw * kl, hP = this.hPitch * kl + hdx;
    rig.l[B.neck].setFromEuler(_e.set(hP * 0.42, hY * 0.42, -sr * 0.4 - hY * 0.06, 'YXZ'));
    rig.l[B.head].setFromEuler(_e.set(hP * 0.58, hY * 0.58, -sr * 0.4 - hr * 0.3, 'YXZ'));
    // Piscar e micromovimento dos olhos
    this.blink -= dt;
    if (this.blink < 0) this.blink = rnd(2.2, 5.5);
    const bl = this.blink < 0.16 ? Math.sin((this.blink / 0.16) * Math.PI) : 0;
    this.lid = damp(this.lid, o.lid || 0, 8, dt);
    rig.l[B.lids].setFromEuler(_e.set(Math.max(bl, this.lid) * 0.62 + clamp(lp, -0.2, 0.3) * 0.25, 0, 0));
    this.sac = (this.sac || 0) - dt;
    if (this.sac < 0) {
      this.sac = rnd(0.5, 2.2);
      this.ex = rnd(-0.16, 0.16);
      this.ey = rnd(-0.07, 0.07);
    }
    let gy = clamp(ly - (bodyYaw * kl + hY), -0.4, 0.4) + this.ex * 0.6, gp = this.ey;
    if (ak) {
      aq.corpo(o.lookYaw === undefined ? 0 : angDiff(yaw, o.lookYaw), o.lookPitch || 0, ak, k1);
      gy = lerp(gy, 0.10, ak);
      gp *= 1 - ak;
    }
    rig.l[B.eyeL].setFromEuler(_e.set(gp, gy, 0));
    rig.l[B.eyeR].setFromEuler(_e.set(gp, gy, 0));

    // Mochila balança com mola
    const ay = clamp((c.vel.y - this.pv) / Math.max(dt, 1e-3) + gk * run * Math.cos(ph * 2) * 26, -60, 60);
    this.pv = c.vel.y;
    this.pvv += (-(this.pp || 0) * 260 - this.pvv * 15 - ay * 0.32) * dt;
    this.pp = clamp((this.pp || 0) + this.pvv * dt, -0.12, 0.12);
    rig.l[B.pack].setFromEuler(_e.set(this.pp, 0, gk * sinp * 0.02));
    rig.t[B.pack].set(0, this.pp * 0.10, 0);
    rig.fk();

    // ---- Pernas: IK ----
    this.rootM.makeRotationY(yaw).setPosition(root.x, root.y, root.z);
    for (let i = 0; i < 2; i++) {
      const L = this.leg[i], f = this.foot[i], s = L.s;
      let fyaw = 0, fp = 0;
      // Alvo do tornozelo no espaço do modelo
      if (!free || this.airK < 1) {
        const X = f.p.x - root.x, Z = f.p.z - root.z;
        _a.set(X * cy - Z * sy, f.p.y - root.y + f.lift - (this.sink || 0), X * sy + Z * cy);
        fyaw = angDiff(yaw, f.yaw);
        fp = f.pitch * D;
        ankle(_a, fyaw, fp, s, f.sw ? null : f.n, yaw, _q);
      }
      _p.set(Math.sin(fyaw * 0.7) + s * 0.08, 0, Math.cos(fyaw * 0.7));
      if (this.airK > 0.01) {
        const up = clamp(c.vel.y / 3.5, -1, 1), k = this.airK, lead = this.foot[0].s === s ? 1 : -1, t = this.t * 7;
        const fall = clamp(-c.vel.y / 9), kick = Math.sin(t + (s > 0 ? 0 : 2.6)) * 0.07 * fall;
        _b.set(s * (0.10 + fall * 0.05), 0.925 + hy - lerp(0.70, lead > 0 ? 0.50 : 0.72, clamp(up * 0.6 + 0.5)) + kick * 0.4, (lead > 0 ? 0.20 : -0.20) * (0.6 + run * 0.7) + kick);
        _q2.setFromEuler(_e.set(lerp(0.55, 0.9, clamp(up)), 0, 0));
        _a.lerp(_b, k);
        _q.slerp(_q2, k);
      }
      if (this.swimK > 0.01) {
        // Pernada: tesoura ao nadar, bicicleta ao boiar
        const k = this.swimK, w = this.swp * TAU * 2 + (s > 0 ? 0 : Math.PI), bk = this.swk;
        const flut = Math.sin(w * 1.25) * 0.13, tr = Math.sin(w * 0.5), tc = Math.cos(w * 0.5);
        _b.set(s * lerp(0.17 + tc * 0.10, 0.09, bk), -lerp(0.60 + tr * 0.10, 0.80, bk), lerp(0.10 + tc * 0.12, flut, bk)).applyQuaternion(rig.gq[B.hips]).add(rig.gp[L.t]);
        _q2.copy(rig.gq[B.hips]).multiply(_q3.setFromEuler(_e.set(lerp(0.7, 1.25, bk), 0, 0)));
        _a.lerp(_b, k);
        _q.slerp(_q2, k);
        _c.set(0, 0, 1).applyQuaternion(rig.gq[B.hips]);
        _p.lerp(_c, k);
      }
      if (pk > 0 && PO) {
        this.poseLeg(PO, s, L, _b, _q2, _c, root, sy, cy);
        if (PA) {
          this.poseLeg(PA, s, L, _b2, _q4, _c3, root, sy, cy);
          const far = Math.hypot(_b.x - _b2.x, _b.z - _b2.z), low = Math.min(PA.hip[0], PO.hip[0]) < 0.3 ? 0.12 : 1; // de bruços, o pé se arrasta
          _b.lerpVectors(_b2, _b, mk).y += Math.min(0.16, far * 0.3) * low * Math.sin(Math.PI * mk); // o pé sai do chão para trocar de lugar
          _q2.copy(_q4.slerp(_q2, mk));
          _c.lerpVectors(_c3, _c, mk);
        }
        _a.lerp(_b, pk);
        _q.slerp(_q2, pk);
        _p.lerp(_c, pk);
      }
      if (c.climb) {
        const t = c.climb.t, a = s > 0 ? smoothstep(0.40, 0.78, t) : smoothstep(0.62, 0.98, t);
        const wall = c.climb.to, X = wall.x - root.x, Z = wall.z - root.z, lz = X * sy + Z * cy, ty = wall.y - root.y;
        _b.set(s * 0.12, lerp(0.10 - 0.1 * Math.sin(t * 9 + s), ty + 0.1 + 0.16 * Math.sin(Math.PI * a), a), lerp(0.05, Math.max(0.0, lz) + (s > 0 ? 0.1 : -0.06), a));
        _q2.setFromEuler(_e.set(lerp(0.7, 0, a), 0, 0));
        _a.copy(_b);
        _q.copy(_q2);
        _p.set(s * 0.25, 0.3, 1);
      }
      rig.ik(L.t, L.k, L.a, _a, _p, 1, _zf);
      rig.setG(L.a, _q);
      // Dedos do pé ficam no chão quando o calcanhar sobe
      const bend = this.airK > 0.5 || this.swimK > 0.5 || (PO?.free && pk > 0.5) ? 0 : clamp(f.sw ? fp * 0.35 * (1 - f.sw) : fp, 0, 0.95);
      rig.l[L.e].setFromEuler(_e.set(-bend, 0, 0));
      rig.fkFrom(L.a);
    }

    // ---- Braços ----
    const held = o.held, carry = held?.carry, arco = carry === 'bow';
    this.armed = !!held && !arco; // o arco vai na esquerda e deixa a direita livre para pegar
    const fpv = k1 > 0.01 && (held || cw > 0.01);
    _qc.copy(rig.gq[B.chest]);
    // Referencial das ações: tronco; em 1ª pessoa acompanha a câmera
    _o.copy(S0).sub(rig.rest[B.chest]).applyQuaternion(_qc).add(rig.gp[B.chest]);
    this.head.copy(HEAD_OFF).sub(rig.rest[B.head]).applyQuaternion(rig.gq[B.head]).add(rig.gp[B.head]);
    if (fpv) {
      _qf.setFromEuler(_e.set(-(o.lookPitch || 0), angDiff(yaw, o.lookYaw ?? yaw) + (C?.mira ? 0 : sw * 0.55 * cw), 0, 'YXZ'));
      _c.set(0, cw > 0.02 && !C?.fp ? lerp(0, -0.09, cw) : 0, 0).applyQuaternion(_qf).add(this.head);
    }
    if (this.lado !== arco) {
      this.lado = arco;
      this.ck = 0;
    }
    for (const A of arco ? this.armArco : this.armOrder) {
      const s = A.s, Rr = s < 0;
      // Balanço natural
      const am = gk * lerp(0.42, 0.72, run) * (1 - this.crouchK * 0.4), th = -s * am * cosp + (Rr && held ? 0.08 : 0.02), fl = lerp(0.24 + (th > 0 ? th * 0.6 : 0), 1.50 + th * 0.35, run) * (gk > 0.2 ? 1 : 0.75) + this.crouchK * 0.5, ab = lerp(0.16, 0.20, run) + this.crouchK * 0.08;
      const sh = rig.gp[A.u];
      _qa.setFromEuler(_e.set(bodyP * 0.45, bodyYaw * lerp(0.9, 0.7, run), hr + sr, 'YXZ'));
      _u.set(s * Math.sin(ab), -Math.cos(ab) * Math.cos(th), Math.cos(ab) * Math.sin(th)).normalize().applyQuaternion(_qa);
      _f.set(s * Math.sin(ab) * 0.4 - s * 0.24 * Math.sin(Math.min(fl, 1.6)), -Math.cos(th + fl), Math.sin(th + fl)).normalize().applyQuaternion(_qa);
      A.W.copy(sh).addScaledVector(_u, this.L1).addScaledVector(_f, this.L2);
      A.pole.copy(_u).multiplyScalar(this.L1).addScaledVector(_d.subVectors(A.W, sh), -0.5).addScaledVector(_g.set(0, 0, -1).applyQuaternion(_qa), 0.02).normalize();
      let hw = 0; // peso da orientação de mão imposta
      A.Q.identity();
      if (this.airK > 0.01) {
        const k = this.airK, fall = clamp(-c.vel.y / 8), t = this.t * 6 + s;
        _b.set(s * (0.42 + 0.08 * Math.sin(t) * fall), -0.12 + fall * 0.22 + 0.05 * Math.cos(t * 1.3) * fall, 0.18 * (Rr ? 1 : -0.4)).applyQuaternion(_qc).add(_o);
        A.W.lerp(_b, k * 0.9);
        A.pole.lerp(_g.set(s * 0.4, -0.6, -0.7).applyQuaternion(_qc), k);
      }
      if (this.swimK > 0.01) {
        const k = this.swimK, bk = this.swk, q = (this.swp + (s > 0 ? 0 : 0.5)) % 1;
        // Nado crawl na superfície, peito debaixo d'água, palmateio ao boiar
        const a = q * TAU, cx = 0.10 * s, cr = 1 - this.uk;
        const qb = this.swp % 1, br1 = smoothstep(0, 0.35, qb) * (1 - smoothstep(0.62, 1, qb));
        _b.set(s * 0.17 + cx * Math.sin(a), 0.10 + 0.44 * Math.cos(a), 0.06 - 0.26 * Math.sin(a));
        _c2.set(s * lerp(0.10, 0.46, br1), lerp(0.50, -0.04, br1), lerp(0.02, 0.12, br1));
        _b.lerp(_c2, 1 - cr);
        const w = this.swp * TAU * 1.4;
        _c2.set(s * (0.40 + 0.10 * Math.cos(w)), -0.20 + 0.03 * Math.sin(w * 2), 0.24 + 0.09 * Math.sin(w));
        _b.lerp(_c2, 1 - bk).applyQuaternion(_qc).add(_o);
        A.W.lerp(_b, k);
        A.pole.lerp(_g.set(s * 0.9, 0.1, -0.5).applyQuaternion(_qc), k);
      }
      if (pk > 0 && PO?.hands) {
        // raiz: mãos no referencial dos pés, para alcançar mesa, cinto e volante sem depender do tronco
        target(s > 0 ? PO.hands.L : PO.hands.R, A, PO.raiz ? _qI : _qc, PO.raiz ? _v0 : _o, _b, _q2, PO.pega?.[s > 0 ? 'L' : 'R']?.go);
        if (PA?.hands) {
          target(s > 0 ? PA.hands.L : PA.hands.R, A, PA.raiz ? _qI : _qc, PA.raiz ? _v0 : _o, _b2, _q4, PA.pega?.[s > 0 ? 'L' : 'R']?.go);
          _b.lerpVectors(_b2, _b, mk);
          _q2.copy(_q4.slerp(_q2, mk));
        }
        A.W.lerp(_b, pk);
        A.Q.slerp(_q2, 1);
        hw = pk;
        const e = PO.elbow;
        A.pole.lerp((e ? _g.set(s * e[0], e[1], e[2]) : _g.set(s * 0.8, -0.4, -0.5)).applyQuaternion(_qc), pk);
      }
      if (mo) {
        const M = this.maosV;
        target(s > 0 ? M.L : M.R, A, _qI, _v0, _b, _q2);
        A.W.lerp(_b, mo);
        A.Q.slerp(_q2, 1);
        hw = Math.max(hw, mo);
        A.pole.lerp(_g.set(s * 0.55, -0.25, -0.8).applyQuaternion(_qc), mo);
      }
      if (c.climb) {
        const t = c.climb.t, wall = c.climb.to, X = wall.x - root.x, Z = wall.z - root.z, lz = X * sy + Z * cy, ty = wall.y - root.y, r = smoothstep(0, 0.16, t) * (1 - smoothstep(0.72, 0.95, t));
        _b.set(s * 0.2, ty + 0.03, Math.max(0.12, lz - 0.16));
        A.W.lerp(_b, r);
        basis(_q2, _g.set(-s, 0.05, 0.1), _d.set(0, -0.1, 1)).multiply(A.rq);
        A.Q.copy(_q2);
        hw = r;
        A.pole.lerp(_g.set(s * 0.9, -0.2, -0.5), r);
      }
      // Objeto carregado: na direita, ou na esquerda quando é o arco
      const dono = Rr !== arco, ck = dono && carry && CARRY[carry] ? (1 - this.swimK) * (1 - pk) * (1 - this.airK * 0.6) * (c.climb ? 0 : 1) * (carry === 'tool' ? (1 - k1) * 0 + k1 : 1) : 0;
      if (dono) this.ck = damp(this.ck || 0, ck, 9, dt);
      if (dono && this.ck > 0.01 && carry) {
        const bob = gk * 0.022 * Math.sin(ph * 2), sd = gk * 0.02 * cosp;
        target(CARRY[carry], A, _qc, _o, _b, _q2);
        _b.y += bob;
        _b.z += sd;
        if (k1 > 0.01) {
          target(FPV[carry], A, _qf, _c, _c2, _q3);
          _c2.y += bob * 0.7 + Math.sin(this.breath) * 0.003 - this.sq * 0.2;
          _c2.addScaledVector(_g.set(1, 0, 0).applyQuaternion(_qf), sd * 0.8);
          _b.lerp(_c2, k1);
          _q2.slerp(_q3, k1);
        }
        A.W.lerp(_b, this.ck);
        A.Q.copy(_q2);
        hw = Math.max(hw, this.ck);
        A.pole.lerp(_g.set(s * 0.5, -0.75, -0.45).applyQuaternion(_qc), this.ck);
      }
      // Ação em andamento
      const o0 = Rr ? CH.R : CH.L;
      let w = cw * (C ? (Rr ? (C.hasR ? buf[CH.RW] : 0) : C.hasL ? buf[CH.LW] : 0) : 0);
      if (w > 0.002) {
        if (!Rr && C.grip) {
          // Segura o cabo: posição ao longo da ferramenta
          w *= held || o.gripAny ? 1 : 0;
          _d.copy(this.tAxis).multiplyScalar(buf[CH.LG]).add(this.tGrip);
          _u.copy(this.tEdge);
          if (C.le) _u.applyAxisAngle(this.tAxis, C.le * D);
          basis(_q2, _g.copy(this.tAxis), _u.addScaledVector(this.tAxis, 0.05)).multiply(A.rq);
          _b.copy(A.go).applyQuaternion(_q2).multiplyScalar(-1).add(_d);
        } else {
          for (let j = 0; j < 9; j++) _tg[j] = buf[o0 + j];
          target(_tg, A, _qc, _o, _b, _q2);
          if (k1 > 0.01) {
            target(_tg, A, _qf, _c, _c2, _q3);
            _b.lerp(_c2, k1);
            _q2.slerp(_q3, k1);
          }
          if (this.dy && Rr === !C.esq) _b.y += this.dy * (this.dy < 0 ? 0.30 : 0.62);
          if (this.tk && Rr) this.seek(cl, A, _b, _q2);
        }
        A.W.lerp(_b, w);
        if (hw < 0.01) A.Q.copy(_q2);
        else A.Q.slerp(_q2, w);
        hw = Math.max(hw, w);
        const po = C.po;
        A.pole.lerp(_g.set(s * (po ? po[0] : 0.62), po ? po[1] : -0.62, po ? po[2] : -0.42).applyQuaternion(_qc), w);
      }
      const ka = ak && arco ? aq.peso(A) : 0;
      if (ka) hw = aq.braco(A, hw, k1, _o, _qc);
      // Clavícula acompanha braço erguido
      _d.subVectors(A.W, sh);
      const el = clamp(_d.y / (this.L1 + this.L2)), fw = clamp((_d.x * Math.sin(bodyYaw) + _d.z * Math.cos(bodyYaw)) / 0.6, -0.5, 1);
      if (el > 0.02 || fw > 0.4) {
        rig.l[A.cl].slerp(_q2.setFromEuler(_e.set(0, -s * Math.max(0, fw - 0.4) * 0.5, s * el * 0.42, 'YXZ')), 1 - ka);
        rig.fkFrom(A.cl);
      }
      if (A.pole.lengthSq() < 1e-4) A.pole.set(0, 0, -1);
      rig.ik(A.u, A.f, A.h, A.W, A.pole, 1, _zb);
      // Mão: segue o antebraço ou a orientação imposta, com torção dividida no antebraço
      _f.copy(rig.off[A.h]).normalize();
      const ax = _d.copy(_f);
      _f.applyQuaternion(rig.gq[A.f]);
      _u.set(1, 0, 0).applyQuaternion(_qa);
      _g.crossVectors(_f, _u).addScaledVector(_u, -s * lerp(0.42, 0.12, run)).normalize();
      _x.copy(_u).multiplyScalar(-s * 0.16).add(_f).normalize();
      basis(_q2, _g, _x).multiply(A.rq);
      {
        if (hw > 0.001) _q2.slerp(A.Q, hw);
        _q3.copy(rig.gq[A.f]).conjugate().multiply(_q2);
        const tw = 2 * Math.atan2(_q3.x * ax.x + _q3.y * ax.y + _q3.z * ax.z, _q3.w), t2 = angDiff(0, tw) * 0.5;
        _q3.setFromAxisAngle(ax, clamp(t2, -1.1, 1.1));
        rig.setG(A.f, _q3.premultiply(rig.gq[A.f]));
      }
      rig.setG(A.h, _q2);
      // Dedos: soltos, em punho ou em volta do cabo
      const hide = cw > 0.05 && C && C.tool === 'hide', cabo = dono ? held && !hide && !(pk > 0.5) : !Rr && C?.grip && w > 0.3;
      let want = lerp(0.28, 0.72, run) + this.swimK * -0.1;
      if (pk > 0 && PO?.f !== undefined) want = lerp(want, PO.f, pk);
      if (pk > 0 && PO?.dedos) want = lerp(want, PO.dedos[s > 0 ? 'L' : 'R'], pk);
      if (mo) want = lerp(want, this.maosV.f, mo);
      if (cw > 0.05 && C) {
        const v2 = buf[Rr ? CH.FR : CH.FL];
        if (v2 >= 0) want = lerp(want, v2, cw);
      }
      if (c.climb) want = 0.45;
      const ad = ka && Rr ? aq.dedos() : null;
      if (ad !== null) want = lerp(want, ad, ka);
      const kf = 1 - Math.exp(-(C?.fast || ad !== null ? 34 : 16) * dt);
      A.fw += (want - A.fw) * kf;
      // pega: a postura diz em volta de que cada mão fecha (tronco, degrau, corda)
      const px = pk > 0.3 ? PO?.pega?.[s > 0 ? 'L' : 'R'] : null;
      if (px) A.gx = px;
      else if (cabo || A.gk < 0.05) A.gx = null;
      A.gk += ((cabo || px ? 1 : 0) - A.gk) * kf;
      poseFingers(A, rig, clamp(A.fw));
      rig.fkFrom(A.h);
      // Eixo da ferramenta (mão direita) para a mão esquerda e para o item
      _g.copy(A.go).applyQuaternion(rig.gq[A.h]).add(rig.gp[A.h]);
      _q3.copy(A.rq).conjugate().premultiply(rig.gq[A.h]);
      if (Rr) {
        this.tGrip.copy(_g);
        this.tAxis.set(0, 1, 0).applyQuaternion(_q3);
        this.tEdge.set(0, 0, 1).applyQuaternion(_q3);
        this.itemLocal.compose(_g, _q3, _one);
        this.itemM.multiplyMatrices(this.rootM, this.itemLocal);
      } else {
        this.arcoM.compose(_g, _q3, _one);
        this.itemL.multiplyMatrices(this.rootM, this.arcoM);
      }
    }
    rig.gs[B.head] = 1;
    rig.upload();
  }

  // Direção do cabo e do fio no contato e altura em que a mão fica (tudo no referencial do corpo). y: altura do contato
  bite(cl, y) {
    const t = cl.tip, F = cl.c.tc;
    if (F) {
      _ta.set(...F[0]);
      _te.set(...F[1]);
    } else {
      // A ponta entra de frente na superfície, dentro do que as mãos alcançam (entre o joelho e o peito)
      const f = Math.atan2(t.z, t.y), r = Math.hypot(t.y, t.z), a = (h) => f + Math.asin(clamp((y - h) / r, -1, 1));
      const e = clamp(Math.min(1.05, Math.PI / 2 - Math.asin(cl.touch.up ?? 1)), a(1.0), a(cl.c.low ?? 0.6)), s = Math.sin(e), c = Math.cos(e);
      _ta.set(-0.03, s, c);
      _te.set(0, -c, s);
    }
    return y - t.y * _ta.y - t.z * _te.y;
  }
  // Leva a ponta da ferramenta até o ponto de contato do golpe, com o fio virado para ele. P: punho; Q: orientação da mão
  seek(cl, A, P, Q) {
    const k = this.tk;
    _x.copy(cl.touch).applyMatrix4(_m.copy(this.rootM).invert());
    this.bite(cl, _x.y);
    Q.slerp(basis(_q4, _ta, _te).multiply(A.rq), k);
    _q4.copy(A.rq).conjugate().premultiply(Q);
    _x.sub(_y.copy(cl.tip).applyQuaternion(_q4)).sub(_y.copy(A.go).applyQuaternion(Q)).sub(P);
    const l = (this.off = _x.length());
    P.addScaledVector(_x, l > 0.65 ? (k * 0.65) / l : k);
  }
  // Prende um objeto rígido a um osso (posição e giro no espaço de repouso)
  attach(bone, off, rot, sc, mesh) {
    const i = this.B[bone], r = this.rig;
    _a.set(...off).sub(r.rest[i]).applyQuaternion(r.gq[i]).add(r.gp[i]);
    _q.copy(r.gq[i]).multiply(_q2.setFromEuler(_e.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ')));
    mesh.matrix.compose(_a, _q, _b.set(sc, sc, sc)).premultiply(this.rootM);
    mesh.matrixWorld.copy(mesh.matrix);
  }
  // Posição mundial da cabeça (olhos)
  eyes(out) {
    return out.copy(this.head).applyMatrix4(this.rootM);
  }
}

const HEAD_OFF = new Vector3(0, 1.665, 0.075);
function target(H, A, q, o, P, Q, go = A.go) {
  // Converte alvo do referencial do tronco para punho e orientação da mão
  _x.set(H[3], H[4], H[5]).applyQuaternion(q);
  _y.set(H[6], H[7], H[8]).applyQuaternion(q);
  basis(Q, _x, _y).multiply(A.rq);
  P.set(H[0], H[1], H[2]).applyQuaternion(q).add(o);
  _y.copy(go).applyQuaternion(Q);
  P.sub(_y);
}
// Tornozelo a partir do contato do pé, rolando sobre calcanhar ou ponta
function ankle(p, yaw, pitch, s, n, wyaw, q) {
  q.setFromEuler(_e.set(0, yaw, 0));
  if (n && n.y < 0.999) {
    const c = Math.cos(wyaw), si = Math.sin(wyaw);
    _x.set(n.x * c - n.z * si, n.y, n.x * si + n.z * c);
    if (_x.y > 0.5) q.premultiply(_qt.setFromUnitVectors(_yU, _x.normalize()));
  }
  const pz = pitch > 0 ? 0.122 : -0.062, sp = Math.sin(pitch), cp = Math.cos(pitch), y = 0.098, z = -pz;
  _y.set(0, y * cp - z * sp, pz + y * sp + z * cp).applyQuaternion(q);
  p.add(_y);
  q.multiply(_qt.setFromEuler(_e.set(pitch, 0, 0)));
}

const _m = new Matrix4(), _ta = new Vector3(), _te = new Vector3(), _tmp = new Float32Array(32), _tg = new Float32Array(9), _e = new Euler(), _one = new Vector3(1, 1, 1), _yU = new Vector3(0, 1, 0), _zf = new Vector3(0, 0, 1), _zb = new Vector3(0, 0, -1);
const _a = new Vector3(), _b = new Vector3(), _b2 = new Vector3(), _c = new Vector3(), _c2 = new Vector3(), _c3 = new Vector3(), _d = new Vector3(), _f = new Vector3(), _g = new Vector3(), _u = new Vector3(), _p = new Vector3(), _o = new Vector3(), _x = new Vector3(), _y = new Vector3();
const _qI = new Quaternion(), _v0 = new Vector3();
const _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _q4 = new Quaternion(), _qa = new Quaternion(), _qc = new Quaternion(), _qf = new Quaternion(), _qt = new Quaternion();
