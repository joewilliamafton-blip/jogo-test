// Câmera em terceira e primeira pessoa: segue com suavidade, desvia de obstáculos, zoom, mira no ombro e tremor.
import { Vector3, Quaternion, Euler } from 'three';
import { angDiff, clamp, damp, lerp, smoothstep } from '../utils/math.js';

export class CameraRig {
  constructor(cam, phys, world) {
    this.cam = cam;
    this.ph = phys;
    this.w = world;
    this.yaw = 0;
    this.pitch = -0.12;
    this.first = false;
    this.k1 = 0; // 0 = terceira, 1 = primeira pessoa
    this.zoom = 3.4;
    this.dist = 3.4;
    this.pivot = new Vector3();
    this.pos = new Vector3();
    this.head = new Vector3();
    this.shakeV = 0;
    this.t = 0;
    this.fov = 62;
    this.baseFov = 62;
    this.aim = 0;
    this.kick = 0;
    this.roll = 0;
    this.cut = null; // cena controlada: função (cam, dt)
    this.from = null; // último quadro da cena, enquanto a câmera volta ao jogador
    this.free = 0; // tempo em que quem joga está mandando no olhar
    this.waterAt = () => -Infinity;
    this.sens = 1;
    this.shakeK = 1;
  }
  look(dx, dy) {
    const k = this.sens * lerp(1, this.sensAim ?? 0.8, this.aim);
    if (dx || dy) this.free = 0.9;
    this.yaw -= dx * k;
    this.pitch = clamp(this.pitch - dy * k * (this.invY ? -1 : 1), this.first ? -1.42 : -1.25, this.first ? 1.42 : 1.12);
  }
  shake(v) {
    this.shakeV = Math.min(1.2, Math.max(this.shakeV, v));
  }
  // Fim de cena: a câmera desliza do último quadro até o lugar dela atrás do jogador
  release(T = 1.2) {
    const c = this.cam;
    this.cut = null;
    this.from = T ? { p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov, t: 0, T } : null;
  }
  snap(c, head) {
    this.pivot.set(c.view.x, c.view.y + 1.5, c.view.z);
    if (head) this.head.copy(head);
    this.dist = this.zoom;
  }
  // c: controlador; o: { head: posição da cabeça, aim: mirando, speed, low }
  update(dt, c, o = {}) {
    this.t += dt;
    const cam = this.cam;
    if (this.cut) {
      this.cut(cam, dt);
      cam.matrixWorld.compose(cam.position, cam.quaternion, _one);
      return;
    }
    this.k1 = damp(this.k1, this.first ? 1 : 0, 9, dt);
    if (this.first && this.k1 > 0.995) this.k1 = 1;
    if (!this.first && this.k1 < 0.005) this.k1 = 0;
    this.aim = damp(this.aim, o.aim ? 1 : 0, 9, dt);

    // Pivô no tronco superior; dirigindo, no meio do veículo
    const ve = o.veic, tall = o.low ? 1.02 : o.swim ? 1.35 : 1.5, v = c.view;
    this.ph1 = damp(this.ph1 ?? tall, tall, 9, dt);
    this.vk = damp(this.vk || 0, ve ? 1 : 0, 5, dt);
    if (ve) {
      // Segue de perto na horizontal e com folga na vertical, para os buracos não sacudirem a tela
      const m = ve.centro;
      if (!this.vm) this.vm = this.pivot.clone().sub(m);
      this.vm.x = damp(this.vm.x, 0, 7, dt);
      this.vm.z = damp(this.vm.z, 0, 7, dt);
      this.vm.y = damp(this.vm.y - (m.y - (this.vy ?? m.y)) * 0.55, 0, 7, dt);
      this.vy = m.y;
      this.pivot.copy(m).add(this.vm);
    } else {
      this.vm = null;
      this.vy = undefined;
      this.pivot.x = damp(this.pivot.x, v.x, 26, dt);
      this.pivot.z = damp(this.pivot.z, v.z, 26, dt);
      this.pivot.y = damp(this.pivot.y, v.y + this.ph1, 15, dt);
      if (this.pivot.distanceToSquared(_a.set(v.x, v.y + this.ph1, v.z)) > 4) this.pivot.copy(_a);
    }

    // Primeira pessoa: enquanto trabalha, o olhar desce até o ponto do golpe, a menos que a pessoa mova a câmera
    this.free = Math.max(0, this.free - dt);
    const w = o.focus;
    if (this.first && w && !this.free) {
      const x = w.x - this.head.x, z = w.z - this.head.z, p = Math.atan2(w.y - this.head.y, Math.hypot(x, z)) + 0.27, e = angDiff(this.yaw, Math.atan2(-x, -z)), n = Math.abs(e);
      if (this.pitch > p) this.pitch = damp(this.pitch, p, 5, dt);
      if (n > 0.16) this.yaw += Math.sign(e) * (n - 0.16) * (1 - Math.exp(-4 * dt));
    }

    _e.set(this.pitch, this.yaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    _f.set(0, 0, -1).applyQuaternion(_q);
    _r.set(1, 0, 0).applyQuaternion(_q);

    // Terceira pessoa: deslocamento de ombro e recuo limitado por colisão
    this.bk = damp(this.bk || 0, o.build ? 1 : 0, 6, dt);
    if (ve) this.vd = ve.dist * (this.zoom / 3.4) * (1 + clamp(ve.vel / 26) * 0.22);
    const side = lerp(lerp(lerp(0.34, 0.52, this.aim), 1.05, this.bk), 0, this.vk), want = lerp(lerp(lerp(this.zoom, Math.min(this.zoom, 2.1), this.aim), Math.max(this.zoom, 4.2), this.bk), this.vd || this.zoom, this.vk) * (o.cave ? 0.72 : 1) * (this.pitch > 0.3 ? lerp(1, 0.62, smoothstep(0.3, 1.1, this.pitch)) : 1);
    _b.copy(this.pivot);
    const sd = this.ph.sphere(_b.x, _b.y, _b.z, _r.x, _r.y, _r.z, 0.16, side + 0.05);
    const s2 = sd === null ? side : Math.max(0, sd - 0.05);
    this.side = damp(this.side ?? s2, s2, 14, dt);
    _b.addScaledVector(_r, Math.min(this.side, s2 + 0.02));
    let d = want;
    const h = this.ph.sphere(_b.x, _b.y, _b.z, -_f.x, -_f.y, -_f.z, 0.2, want + 0.1);
    if (h !== null) d = Math.max(0.28, h - 0.06);
    // Relevo entre o personagem e a câmera
    if (!o.cave && !o.gate) for (let i = 1; i <= 7; i++) {
      const t = (want * i) / 7;
      if (t > d) break;
      const x = _b.x - _f.x * t, y = _b.y - _f.y * t, z = _b.z - _f.z * t;
      if (y < this.w.heightAt(x, z) + 0.24) {
        d = Math.max(0.35, t - want / 7);
        break;
      }
    }
    // Mergulhado, a câmera entra na água junto; na tona, fica fora dela
    const wl0 = o.under ? this.waterAt(_b.x, _b.z) : 0;
    if (o.under && Number.isFinite(wl0) && _f.y < -0.05) d = Math.min(d, Math.max(0.9, (wl0 - 0.2 - _b.y) / -_f.y));
    this.dist = d < this.dist ? damp(this.dist, d, 28, dt) : damp(this.dist, d, 3.6, dt);
    if (this.dist > d + 0.25) this.dist = d + 0.25;
    _c.copy(_b).addScaledVector(_f, -this.dist);
    // Evita cortar a linha da água
    const wl = this.waterAt(_c.x, _c.z);
    if (Number.isFinite(wl) && (o.under ? _c.y > wl - 0.17 : _c.y < wl + 0.17)) {
      const y = o.under ? wl - 0.17 : wl + 0.17;
      // Acomoda sem saltos quando a cabeça cruza a superfície
      this.wy = damp(this.wy ?? _c.y - wl, y - wl, 14, dt);
      _c.y = wl + (Math.abs(this.wy) < 0.1 ? Math.sign(y - wl) * 0.1 : this.wy);
    } else this.wy = Number.isFinite(wl) ? _c.y - wl : null; // sem água embaixo não há altura para guardar

    // Primeira pessoa: olhos do personagem com balanço suavizado
    if (o.head) {
      const k = 1 - Math.exp(-30 * dt);
      _h.copy(o.head).sub(v);
      this.hl = this.hl || _h.clone();
      this.hl.x += (_h.x - this.hl.x) * k * 0.55;
      this.hl.y += (_h.y - this.hl.y) * k * 0.55;
      this.hl.z += (_h.z - this.hl.z) * k * 0.55;
      this.head.copy(this.hl).add(v);
    }
    const k = smoothstep(0, 1, this.k1);
    this.pos.lerpVectors(_c, _g.copy(this.head).addScaledVector(_f, 0.03), k);

    // Campo de visão responde à velocidade
    const tf = lerp(this.baseFov, this.baseFov + 6, k) + (ve ? clamp((ve.vel - 4) / 18, 0, 1) * 11 : clamp((o.speed - 4) / 3, 0, 1) * 6) - this.aim * 7 - (o.watch || 0) * k * 33;
    this.fov = damp(this.fov, tf, 6, dt);
    if (Math.abs(cam.fov - this.fov) > 0.02) {
      cam.fov = this.fov;
      cam.near = lerp(0.12, 0.05, k);
      cam.updateProjectionMatrix();
    }

    // Tremor por impacto
    this.shakeV = Math.max(0, this.shakeV - dt * 1.7);
    this.kick = damp(this.kick, 0, 9, dt);
    const s = this.shakeV * this.shakeV * this.shakeK, t = this.t * 27;
    // Dentro do veículo, a cabeça acompanha a inclinação dele: metade do balanço, para não enjoar
    const da = ve ? this.yaw - c.viewYaw - Math.PI : 0;
    this.vr = damp(this.vr || 0, ve ? (ve.rola * Math.cos(da) + ve.sobe * Math.sin(da)) * lerp(0.12, 0.6, k) : 0, 10, dt);
    this.vp = damp(this.vp || 0, ve ? (ve.sobe * Math.cos(da) - ve.rola * Math.sin(da)) * lerp(0, 0.55, k) : 0, 10, dt);
    _e.set(this.pitch + this.vp + this.kick + s * 0.045 * Math.sin(t * 1.13), this.yaw + s * 0.04 * Math.sin(t * 0.91 + 2), this.roll - this.vr + s * 0.05 * Math.sin(t * 0.77 + 4), 'YXZ');
    cam.quaternion.setFromEuler(_e);
    cam.position.copy(this.pos);
    if (s > 0) cam.position.y += s * 0.05 * Math.sin(t * 1.4);
    const F = this.from;
    if (F) {
      const u = Math.min(1, (F.t += dt) / F.T), e = smoothstep(0, 1, u);
      cam.position.lerpVectors(F.p, this.pos, e);
      cam.quaternion.slerp(F.q, 1 - e);
      cam.fov = lerp(F.fov, this.fov, e);
      cam.near = 0.12;
      cam.updateProjectionMatrix();
      if (u >= 1) this.from = null;
    }
    cam.matrixWorld.compose(cam.position, cam.quaternion, _one);
  }
}
const _one = new Vector3(1, 1, 1), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _f = new Vector3(), _r = new Vector3(), _g = new Vector3(), _h = new Vector3(), _q = new Quaternion(), _e = new Euler();
