// Movimento físico do personagem: cápsula cinemática com aceleração, atrito por superfície, inclinação, salto, nado, mergulho e escalada curta.
import { Vector3 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { clamp, turnTo, angDiff, smoothstep } from '../utils/math.js';
import { bus } from '../utils/events.js';

const RAD = 0.3, TALL = 1.76, LOW = 1.2, FLOAT = 1.42, STEP_UP = 0.46;
// aderência, freio, multiplicador de velocidade, fator de dano de queda
const SURFACE = {
  sand: [15, 20, 0.90, 0.72], grass: [24, 28, 1, 0.95], forest: [22, 26, 0.97, 0.9], dirt: [24, 28, 1, 1], mud: [11, 13, 0.76, 0.75], snow: [12, 14, 0.80, 0.6], ice: [4.2, 2.2, 0.98, 1.1], ash: [15, 18, 0.88, 0.8], rock: [26, 30, 1, 1.12], gravel: [17, 19, 0.95, 1], wood: [26, 30, 1, 1], metal: [22, 25, 1, 1.12], leaves: [20, 24, 0.95, 0.85], water: [10, 9, 0.8, 0],
};

export class Controller {
  constructor(phys, world) {
    this.ph = phys;
    this.w = world;
    this.pos = new Vector3();
    this.prev = new Vector3();
    this.view = new Vector3();
    this.vel = new Vector3();
    this.yaw = 0;
    this.yaw0 = 0;
    this.viewYaw = 0;
    this.wish = { x: 0, z: 0, m: 0, y: 0 };
    this.sprint = this.crouch = this.jumpHeld = false;
    this.jumpBuf = 0;
    this.coyote = 0;
    this.lock = 1; // 0 = parado por ação
    this.face = null; // direção forçada (mira, ataque, 1ª pessoa)
    this.mul = 1;
    this.jumpMul = 1;
    this.grounded = false;
    this.swim = false;
    this.edge = 0;
    this.under = false;
    this.slide = false;
    this.climb = null;
    this.step = null;
    this.dash = null;
    this.stagger = 0;
    this.surface = 'sand';
    this.depth = -9;
    this.waterY = -Infinity;
    this.normal = new Vector3(0, 1, 0);
    this.h = TALL;
    this.off = 0;
    this.air = 0;
    this.speed = 0;
    this.low = false;
    this.ground = null;
    this.fly = false;
    this.monta = null; // veículo que o jogador dirige
    this.trepa = null; // tronco ou escada em que ele está agarrado
    this.conves = null; // barco em cujo convés ele pisa
    this.leva = { x: 0, z: 0 }; // embalo do convés, que continua valendo durante o pulo
    this.empurra = true;
    this.barco = false; // há um barco ao alcance: o empurrão genérico do corpo o viraria
    const rw = phys.rw;
    this.rb = rw.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.col = rw.createCollider(RAPIER.ColliderDesc.capsule(TALL / 2 - RAD, RAD).setCollisionGroups(GROUP.PLAYER).setSolverGroups(GROUP.CORPO).setFriction(0.3), this.rb);
    phys.info.set(this.col.handle, { type: 'player' });
    const k = (this.kcc = rw.createCharacterController(0.025));
    k.setUp({ x: 0, y: 1, z: 0 });
    k.enableAutostep(0.42, 0.14, false);
    k.enableSnapToGround(0.36);
    k.setMaxSlopeClimbAngle(0.90);
    k.setMinSlopeSlideAngle(0.95);
    k.setSlideEnabled(true);
    k.setApplyImpulsesToDynamicBodies(true);
    k.setCharacterMass(70);
  }

  teleport(x, y, z, yaw = this.yaw) {
    this.pos.set(x, y, z);
    this.prev.copy(this.pos);
    this.view.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.yaw = this.yaw0 = this.viewYaw = yaw;
    this.off = 0;
    this.air = 0;
    this.climb = this.dash = this.step = this.trepa = null;
    this.rb.setTranslation({ x, y: y + this.h / 2, z }, true);
    this.ph.refresh();
    this.ph.stream(x, z);
    this.ph.rw.propagateModifiedBodyPositionsToColliders();
  }

  setHeight(h) {
    if (h === this.h) return;
    this.h = h;
    this.col.setHalfHeight(h / 2 - RAD);
    this.rb.setTranslation({ x: this.pos.x, y: this.pos.y + h / 2, z: this.pos.z }, true);
    // Sem isto a forma nova ficaria um passo inteiro na posição antiga, enterrando os pés
    this.ph.rw.propagateModifiedBodyPositionsToColliders();
  }
  // Em pé ou agachado na hora, sem transição: usado ao carregar uma partida
  posture(low) {
    this.crouch = this.low = low;
    this.setHeight(low ? LOW : TALL);
  }
  headroom(h) {
    return !this.ph.cast(this.pos.x, this.pos.y + 0.5, this.pos.z, 0, 1, 0, h - 0.5 + 0.06);
  }

  // Encalhado numa fresta ou dentro de uma parede: sai pelo lado mais raso, sem atravessar nada
  unjam() {
    const p = this.pos, rw = this.ph.rw, rot = { x: 0, y: 0, z: 0, w: 1 }, c = { x: p.x, y: p.y + this.h / 2, z: p.z }, a = { ...c };
    for (let it = 0; it < 5; it++) {
      let D = -0.004, N = null;
      rw.intersectionsWithShape(c, rot, this.col.shape, (o) => {
        const k = o.contactShape(this.col.shape, c, rot, 0);
        if (k && k.distance < D) {
          D = k.distance;
          N = k.normal1;
        }
        return true;
      }, undefined, GROUP.PLAYER, this.col);
      if (!N) break;
      const s = Math.min(0.3, 0.012 - D);
      c.x += N.x * s;
      c.y += N.y * s;
      c.z += N.z * s;
    }
    const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, d = Math.hypot(dx, dy, dz);
    if (d < 0.004 || d > 1.2 || this.ph.cast(a.x, a.y, a.z, dx / d, dy / d, dz / d, d, GROUP.Q_ALL, this.col)) return false;
    p.set(c.x, c.y - this.h / 2, c.z);
    return true;
  }

  // Impulso externo (golpe, coice)
  knock(x, z, p, up = 1.4) {
    this.vel.x += x * p;
    this.vel.z += z * p;
    if (this.grounded) this.vel.y = up;
    this.grounded = false;
    this.stagger = 0.35;
    this.climb = this.trepa = null;
  }

  tryClimb() {
    if (this.climb) return false;
    if (this.swim && this.borda?.()) return true;
    if (this.swim && this.depth > 3) return false;
    const p = this.pos, dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), ph = this.ph;
    let hit = null;
    for (const y of [0.5, 0.95, 1.35]) {
      const h = ph.cast(p.x, p.y + y, p.z, dx, 0, dz, RAD + 0.55);
      if (h && h.ny < 0.55 && (!hit || h.d < hit.d)) hit = h;
    }
    if (hit?.info?.type === 'tree' || hit?.info?.alto) return !this.swim && this.wish.m > 0.3 && hit.d < RAD + 0.5 && !!this.agarra?.(hit.info.i, hit.info.alto);
    if (!hit) return false;
    const f = hit.d + 0.34, tx = p.x + dx * f, tz = p.z + dz * f, top = ph.cast(tx, p.y + 2.15, tz, 0, -1, 0, 1.85);
    if (!top || top.ny < 0.66) return false;
    const h = top.y - p.y;
    if (h < 0.46 || h > 1.8) return false;
    if (ph.cast(tx, top.y + 0.1, tz, 0, 1, 0, 1.15) || ph.cast(p.x, p.y + 1.2, p.z, 0, 1, 0, h + 0.5)) return false;
    this.climb = { t: 0, T: 0.42 + h * 0.36, from: p.clone(), to: new Vector3(tx, top.y + 0.02, tz), h };
    this.vel.set(0, 0, 0);
    this.jumpBuf = 0;
    bus.emit('climb', { h });
    return true;
  }

  // Degrau à frente que o passo consegue vencer: devolve a altura, ou 0
  stepAhead(dx, dz) {
    const p = this.pos, ph = this.ph, f = RAD + 0.1, t = ph.cast(p.x + dx * f, p.y + STEP_UP + 0.05, p.z + dz * f, 0, -1, 0, STEP_UP, GROUP.Q_ALL, this.col);
    if (!t || t.ny < 0.75) return 0;
    const h = t.y - p.y;
    if (h < 0.1 || h > STEP_UP) return 0;
    // Nada na altura da canela, do peito e da cabeça depois de subir
    for (const y of [0.22, 0.9, this.h - 0.12]) if (ph.cast(p.x, p.y + h + y, p.z, dx, 0, dz, RAD + 0.32, GROUP.Q_ALL, this.col)) return 0;
    if (ph.cast(p.x, p.y + this.h - 0.2, p.z, 0, 1, 0, h + 0.24, GROUP.Q_ALL, this.col)) return 0;
    return h;
  }

  fixed(dt) {
    const p = this.pos, v = this.vel, ph = this.ph, W = this.wish;
    this.prev.copy(p);
    this.yaw0 = this.yaw;
    this.stagger = Math.max(0, this.stagger - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);

    // Dirigindo: quem manda na posição é o veículo
    if (this.monta) {
      this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });
      return;
    }
    // Agarrado num tronco ou numa escada
    if (this.trepa) {
      this.trepa.passo(dt);
      this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });
      return;
    }
    // Em pé num barco que flutua: vai junto com o convés
    const chao = this.ground?.info, D = (this.conves = this.grounded && !this.climb && chao?.type === 'veic' && chao.v.E.conves && !chao.v.firme && !chao.v.fora ? chao.v : null);
    const B = this.leva;
    if (D) {
      this.yaw += D.carrega(p);
      this.rb.setTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z }, false);
      ph.rw.propagateModifiedBodyPositionsToColliders();
      D.pisada(p);
      const l = D.rb.linvel();
      B.x = l.x;
      B.z = l.z;
    } else if (this.grounded || this.swim || this.climb) B.x = B.z = 0;
    // O corpo de quem anda, pula ou nada junto de um barco não tem a força sem fim que a física daria a ele
    if (this.empurra === this.barco) this.kcc.setApplyImpulsesToDynamicBodies((this.empurra = !this.barco));
    if (this.climb) {
      const c = this.climb;
      if (c.v) c.v.pt(...c.o, c.to); // a borda de um barco não fica parada
      c.t += dt / c.T;
      const t = Math.min(1, c.t), u = smoothstep(0, 0.62, t), f = smoothstep(0.42, 1, t);
      p.set(c.from.x + (c.to.x - c.from.x) * f, c.from.y + (c.to.y - c.from.y) * u, c.from.z + (c.to.z - c.from.z) * f);
      if (c.y1 !== undefined) this.yaw = c.y0 + angDiff(c.y0, c.y1) * smoothstep(0, 0.45, t); // saindo de um alçapão: vira para a borda onde apoia as mãos
      this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });
      this.speed = 0;
      this.air = 0;
      if (t >= 1) {
        this.climb = null;
        this.grounded = true;
      }
      return;
    }

    // Passo alto em andamento: sobe e avança num movimento só
    if (this.step) {
      const c = this.step, t = Math.min(1, (c.t += dt / c.T)), u = smoothstep(0, 0.75, t);
      p.set(c.x + c.dx * RAD * 1.25 * t, c.y + c.h * u, c.z + c.dz * RAD * 1.25 * t);
      this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });
      this.speed = c.v;
      this.air = 0;
      this.grounded = true;
      if (t >= 1) this.step = null;
      return;
    }

    // Água no ponto
    const wl = ph.waterAt(p.x, p.z);
    this.waterY = wl;
    this.depth = wl - p.y;
    const wasSwim = this.swim;
    if (!this.swim && this.depth > 1.34) {
      this.swim = true;
      if (v.y < -2.5) bus.emit('splash', { x: p.x, y: wl, z: p.z, v: -v.y, big: true });
    } else if (this.swim && (this.depth < 1.12 || (this.depth < 1.3 && this.grounded))) this.swim = false;
    if (this.swim !== wasSwim) bus.emit(this.swim ? 'swimStart' : 'swimEnd', {});
    this.under = this.swim && wl - (p.y + 1.56) > 0.02;

    // Agachar
    const wantLow = this.crouch && !this.swim;
    if (wantLow !== this.low) {
      if (wantLow) {
        this.low = true;
        this.setHeight(LOW);
      } else if (this.headroom(TALL)) {
        this.low = false;
        this.setHeight(TALL);
      }
    }

    const S = SURFACE[this.surface] || SURFACE.dirt;
    let ax = W.x, az = W.z, m = this.stagger > 0 ? 0 : W.m * this.lock;
    if (this.fly) return this.flyStep(dt);

    // Velocidade desejada
    const wade = clamp((this.depth - 0.25) / 1.0, 0, 1);
    let sp;
    if (this.swim) sp = (this.sprint ? 2.75 : 1.75) * m;
    else if (this.low) sp = 1.45 * m;
    else if (this.sprint && m > 0.3) sp = 6.3;
    else sp = m < 0.6 ? 1.75 * (m / 0.6) : 1.75 + (3.9 - 1.75) * ((m - 0.6) / 0.4);
    if (!this.swim) sp *= S[2] * (1 - wade * 0.55);
    sp *= this.mul;
    if (this.grounded && !this.swim) {
      const g = -(ax * this.normal.x + az * this.normal.z) / Math.max(0.3, this.normal.y);
      sp *= g > 0 ? clamp(1 - g * 0.62, 0.36, 1) : 1 + Math.min(0.08, -g * 0.12);
    }

    let tx = ax * sp, tz = az * sp;
    if (this.dash) {
      const d = this.dash;
      d.t += dt;
      const k = d.t / d.T;
      if (k >= 1) this.dash = null;
      else {
        tx = d.x * d.v * (1 - k * 0.55);
        tz = d.z * d.v * (1 - k * 0.55);
      }
    }
    // Correnteza
    if (this.depth > 0.35) {
      const f = this.w.flowAt(p.x, p.z, _f), k = this.swim ? 0.85 : clamp(this.depth - 0.35) * 0.5;
      tx += f.x * k;
      tz += f.z * k;
    }

    let acc;
    if (this.swim) acc = 5.5;
    else if (this.grounded) acc = m > 0.05 || this.dash ? S[0] * (this.dash ? 2.2 : 1) : S[1];
    else acc = m > 0.05 ? 6 : 0.6;
    if (this.stagger > 0) acc = this.grounded ? 9 : 0.5;
    const ex = tx - v.x, ez = tz - v.z, el = Math.hypot(ex, ez), mx = acc * dt;
    if (el > mx && el > 0) {
      v.x += (ex / el) * mx;
      v.z += (ez / el) * mx;
    } else {
      v.x = tx;
      v.z = tz;
    }

    // Vertical
    this.coyote = this.grounded ? 0.12 : Math.max(0, this.coyote - dt);
    if (this.swim) {
      let want;
      if (this.crouch) want = -1.7;
      else if (this.jumpHeld) want = 1.9;
      else if (this.under) {
        // Só mergulha pela direção do olhar se ele aponta mesmo para baixo; perto da tona o ar dos pulmões puxa mais
        const u = W.y < 0 ? Math.min(0, W.y + 0.3) / 0.7 : W.y;
        want = u * 1.9 * m + 0.42 + 0.55 * clamp(1 - (wl - p.y - 1.56) / 2.6);
      }
      else want = clamp((wl - FLOAT - p.y) * 5, -2, 2);
      if (!this.crouch && p.y > wl - FLOAT && !this.under) want = Math.min(want, (wl - FLOAT - p.y) * 5);
      v.y += clamp(want - v.y, -9 * dt, 9 * dt) * (Math.abs(v.y) > 3 ? 1.6 : 1);
      if (Math.abs(v.y) > 3) v.y *= 1 - 3.2 * dt;
      if (this.jumpBuf > 0 && !this.under && this.tryClimb()) return;
      this.jumpBuf = 0;
    } else {
      if (this.jumpBuf > 0 && this.lock > 0.2 && this.stagger <= 0) {
        if (this.tryClimb()) return;
        if (this.coyote > 0 && !this.slide) {
          if (this.low && this.headroom(TALL)) this.crouch = false;
          v.y = 4.75 * this.jumpMul * (1 - wade * 0.4);
          if (D) {
            v.y += Math.max(0, D.rb.linvel().y);
            this.conves = null;
          }
          this.grounded = false;
          this.coyote = 0;
          this.jumpBuf = 0;
          this.jumped = true;
          bus.emit('jump', { surface: this.surface });
        }
      }
      if (this.grounded && v.y <= 0) v.y = -0.4;
      else v.y -= 9.81 * dt * (1 - wade * 0.35);
      if (this.depth > 0.5 && v.y < -3) v.y += 18 * dt * wade;
      v.y = Math.max(v.y, -46);
    }

    // Encosta íngreme: desce escorregando
    this.slide = false;
    if (this.grounded && this.ground && this.normal.y < 0.60 && !this.swim) {
      this.slide = true;
      const n = this.normal, k = 9.81 * n.y * dt * 1.6;
      v.x += n.x * k;
      v.z += n.z * k;
      v.y = Math.min(v.y, -3);
    }

    // Deslocamento com colisão
    const fallV = v.y, was = this.grounded;
    if (was && v.y <= 0 && !this.swim) this.kcc.enableSnapToGround(0.36);
    else this.kcc.disableSnapToGround();
    // No chão o passo acompanha o plano pisado: subir partindo do repouso não trava e descer não vira queda
    let sy = 0;
    if (was && v.y <= 0 && !this.swim && !this.slide) sy = clamp(-(this.normal.x * v.x + this.normal.z * v.z) / Math.max(0.55, this.normal.y), -9, 9);
    const ar = !was && !this.swim, bx = ar ? B.x : 0, bz = ar ? B.z : 0;
    _d.x = (v.x + bx) * dt;
    _d.y = (v.y + sy) * dt;
    _d.z = (v.z + bz) * dt;
    this.kcc.computeColliderMovement(this.col, _d, undefined, GROUP.PLAYER, (c) => c.handle !== this.col.handle);
    const mv = this.kcc.computedMovement();
    this.grounded = this.kcc.computedGrounded() && v.y <= 0.01;
    p.x += mv.x;
    p.y += mv.y;
    p.z += mv.z;
    // Quer sair do lugar e nada acontece: confere se o corpo ficou preso na geometria
    const want = Math.hypot(_d.x, _d.z) + (this.grounded ? 0 : Math.abs(_d.y));
    this.jam = want > 0.004 && Math.hypot(mv.x, mv.y, mv.z) < want * 0.2 ? (this.jam || 0) + dt : 0;
    if (this.jam > 0.3) {
      this.jam = 0;
      this.unjam();
    }

    // Rede de segurança contra atravessar o relevo
    const gy = this.w.heightAt(p.x, p.z);
    if (p.y < gy - 0.7 && !this.ph.holeTiles.size) p.y = gy + 0.02;
    else if (p.y < gy - 0.7 && !this.inCave && !this.ph.floor(p.x, p.y + 1, p.z, 30)) p.y = gy + 0.02;
    // Limite do mapa: correnteza empurra de volta
    const far = Math.hypot(p.x, p.z);
    if (far > 1010) {
      p.x *= 1010 / far;
      p.z *= 1010 / far;
      bus.emit('edge', {});
    }
    this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });

    // Parede: a velocidade real vira a nova velocidade
    const rx = mv.x / dt - bx, rz = mv.z / dt - bz;
    // Barrado no chão por um degrau que a perna alcança
    if (was && m > 0.1 && !this.swim && !this.slide && !this.dash && sp > 0.3 && rx * ax + rz * az < Math.min(sp, Math.hypot(v.x, v.z)) * 0.5) {
      const h = this.stepAhead(ax, az), q = Math.max(1.5, Math.min(sp, 4));
      if (h) {
        this.step = { t: 0, T: (RAD * 1.25 + h * 0.35) / q, x: p.x, y: p.y, z: p.z, dx: ax, dz: az, h: h + 0.01, v: q };
        v.set(ax * q, 0, az * q);
        return;
      }
    }
    // Nadando contra uma beirada baixa: apoia as mãos e sai da água
    this.edge = this.swim && !this.under && !this.crouch && m > 0.5 && rx * ax + rz * az < sp * 0.3 ? this.edge + dt : 0;
    if (this.edge > 0.3) {
      this.edge = 0;
      if (this.tryClimb()) return;
    }
    if (Math.hypot(rx - v.x, rz - v.z) > 0.4) {
      v.x += (rx - v.x) * 0.55;
      v.z += (rz - v.z) * 0.55;
    }
    if (v.y > 0 && mv.y < _d.y * 0.4) v.y = 0;
    this.speed = Math.hypot(rx, rz);

    // Chão
    const g = ph.cast(p.x, p.y + 0.6, p.z, 0, -1, 0, 1.2, GROUP.Q_ALL, this.col);
    this.ground = g;
    if (g && this.grounded) {
      this.normal.lerp(_n.set(g.nx, g.ny, g.nz), 0.35).normalize();
      this.surface = this.surfaceOf(g);
    } else if (!this.grounded) this.normal.lerp(_n.set(0, 1, 0), 0.1);
    if (this.grounded) {
      if (!was) {
        // Quem vem de fora chega com a velocidade do mundo; quem só pulou no convés já está na dele
        if (!bx && !bz && g?.info?.type === 'veic' && g.info.v.E.conves && !g.info.v.firme) {
          const l = g.info.v.rb.linvel();
          v.x -= l.x;
          v.z -= l.z;
        }
        if (this.air > 0.12 || fallV < -4) bus.emit('land', { v: -fallV, surface: this.surface, factor: S[3], air: this.air });
        v.y = 0;
        this.jumped = false;
      }
      this.air = 0;
      const dy = p.y - this.prev.y - 0;
      if (was && Math.abs(dy) > 0.07) this.off -= dy * 0.85;
    } else if (!this.swim) this.air += dt;
    else this.air = 0;
    this.off *= Math.exp(-11 * dt);

    // Giro do corpo
    if (this.stagger <= 0) {
      if (this.face !== null) this.yaw = turnTo(this.yaw, this.face, 13 * dt);
      else if (m > 0.08 && !this.dash) {
        const a = Math.atan2(ax, az), d = Math.abs(angDiff(this.yaw, a));
        this.yaw = turnTo(this.yaw, a, (this.swim ? 3.2 : this.grounded ? 7.5 + d * 3.2 : 3) * dt);
      }
    }
  }

  // Câmera livre de depuração
  flyStep(dt) {
    const p = this.pos, W = this.wish, s = (this.sprint ? 60 : 14) * dt * W.m;
    p.x += W.x * s;
    p.z += W.z * s;
    p.y += ((this.jumpHeld ? 1 : 0) - (this.crouch ? 1 : 0)) * 14 * dt;
    this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + this.h / 2, z: p.z });
  }

  surfaceOf(g) {
    const i = g.info;
    if (!i || i.type === 'terrain') return this.depth > 0.12 && this.depth < 1.3 ? 'water' : this.w.surfaceAt(this.pos.x, this.pos.z);
    if (i.surface) return i.surface;
    if (i.type === 'rock') return 'rock';
    if (i.type === 'veic') return i.v.E.motor ? 'metal' : 'wood';
    if (i.type === 'tree' || i.type === 'stump' || i.type === 'plant' || i.type === 'log') return 'wood';
    return 'dirt';
  }

  frame(alpha) {
    if (this.monta) return;
    this.view.lerpVectors(this.prev, this.pos, alpha);
    this.viewYaw = this.yaw0 + angDiff(this.yaw0, this.yaw) * alpha;
    // O barco já deu o passo que o corpo só vai acompanhar no próximo
    if (this.conves && !this.conves.fora) this.viewYaw += this.conves.carrega(this.view);
    this.view.y += this.off;
  }
}
const _d = { x: 0, y: 0, z: 0 }, _f = { x: 0, z: 0 }, _n = new Vector3();
