// Carrinho de mão: vai a pé, com as duas mãos nos varais. Quem anda é o personagem; o carrinho segue as mãos, sobe e desce com o chão
// e para no que estiver na frente. Solto, volta a ser um corpo da física e assenta sozinho nos pés.
import { Euler, Quaternion, Vector3 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, damp, lerp, rnd } from '../utils/math.js';
import { CARRIN } from './models-prim.js';
import { parado } from './vehicle.js';

const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ'), _p = new Vector3(), _c = new Vector3();
// Da pega ao eixo da roda, e o ângulo dessa reta com o carrinho em pé
const DY = CARRIN.pega[1] - CARRIN.r, DZ = CARRIN.eixo - CARRIN.pega[2], VARAL = Math.hypot(DY, DZ), A0 = Math.atan2(DY, DZ), FRENTE = 0.12, ALTO = 0.835, ANDA = 0.13;
const PASSA = new Set(['terrain', 'player', 'animal', undefined]), CAIXA = new RAPIER.Cuboid(0.27, 0.16, 0.50);
const parada = () => new Array(9).fill(0);

export class Empurra {
  constructor(V) {
    this.V = V;
    this.g = V.g;
    this.v = null;
    this.maos = { L: parada(), R: parada(), f: 0.95 };
  }
  // Quanto a carga pesa no passo: 1 vazio, 0,55 cheio
  get passo() {
    return this.v ? lerp(0.86, 0.55, clamp(this.v.inv.weight() / this.v.E.kg)) : 1;
  }
  // Vai até atrás dos varais e pega
  chega(v) {
    const g = this.g, t = v.pt(0, 0, CARRIN.pega[2] - FRENTE, _p);
    if (v.hp <= 0) return v.avisa(`${v.E.nome} está quebrado. Conserte antes de usar.`);
    g.achega(t.x, t.z, 0.16, () => this.pega(v));
  }
  pega(v) {
    const g = this.g, P = g.player, c = P.ctrl;
    if (this.v || this.V.dono || g.dead || g.cine || v.tomba || c.swim || !this.V.list.includes(v)) return false;
    g.stand();
    g.stopAct();
    if (g.build.mode) g.build.cancel();
    if (g.combat.blocking) g.combat.unblock();
    g.bow.desiste();
    P.watch.baixa?.();
    this.v = v;
    this.V.mao = v;
    v.mao = 1;
    v.meu = 1;
    this.yaw = this.V.giro(v);
    this.h = CARRIN.pega[1];
    this.k = 0;
    this.v0 = 0;
    this.tip = 0;
    this.solo = 0;
    this.nao = null;
    // A mão começa onde a pega está e o corpo ocupa o lugar dele no primeiro terço de segundo
    this.de = [c.pos.x - (v.pos.x - Math.sin(this.yaw) * (FRENTE - CARRIN.pega[2])), c.pos.z - (v.pos.z - Math.cos(this.yaw) * (FRENTE - CARRIN.pega[2]))];
    this.a = [c.pos.x, c.pos.z];
    v.fixa(false);
    v.b.freeze(true);
    P.hideItem = true;
    P.anim.maos = this.maos;
    c.crouch = c.sprint = false;
    bus.emit('monta', { v, k: v.k });
    return true;
  }
  // o.ja: sem conversa (morte, cena, mergulho)
  larga(o = {}) {
    const v = this.v, g = this.g, P = g.player;
    if (!v) return;
    this.v = null;
    this.V.mao = null;
    v.mao = 0;
    P.hideItem = false;
    P.anim.maos = null;
    P.ctrl.face = null;
    v.b.freeze(false);
    v.lv.set(0, 0, 0);
    v.bateu = 0.8;
    v.e = parado(true);
    v.S.v = 0;
    v.parado = -0.4;
    for (const w of v.rodas) w.vel = 0;
    bus.emit('desmonta', { v, k: v.k, cai: false, ja: o.ja });
  }
  // ---- Comando: vira devagar, anda para a frente e dá ré ----
  controla(I, dt) {
    const g = this.g, c = g.player.ctrl, cam = g.player.cam, P = I.press, v = this.v, mx = I.move.x, my = I.move.y, m = Math.min(1, Math.hypot(mx, my)), carga = clamp(v.inv.weight() / v.E.kg);
    if (P.interact || P.jump || P.dodge) return this.larga();
    if (P.block) return this.V.abre(v);
    if (P.use && !this.tip) this.vira();
    let alvo = this.yaw, anda = 0;
    if (cam.first) {
      alvo = cam.yaw + Math.PI;
      cam.yaw -= mx * 1.3 * dt;
      anda = Math.abs(my) > 0.12 ? my : 0;
    } else if (m > 0.12) {
      const s = Math.sin(cam.yaw), k = Math.cos(cam.yaw), rumo = Math.atan2(-s * my + k * mx, -k * my - s * mx), e = angDiff(this.yaw, rumo);
      // Direcional para trás do carrinho: puxa de ré
      if (Math.abs(e) > 2.25) {
        alvo = rumo + Math.PI;
        anda = -m;
      } else {
        alvo = rumo;
        anda = m * Math.max(0, Math.cos(e)) ** 0.7;
      }
    }
    if (this.tip) anda = 0;
    const e = angDiff(this.yaw, alvo), r = (1.75 - 0.8 * carga) * dt, y = this.yaw + clamp(e * Math.min(1, 9 * dt), -r, r), p = c.pos;
    this.nao = null;
    if (Math.abs(e) > 0.01) {
      if (this.livre(p.x, p.z, y, p.y)) this.yaw = y;
      else this.nao = 'Sem espaço para virar';
    }
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw);
    if (anda > 0) {
      const q = this.livre(p.x + s * ANDA, p.z + k * ANDA, this.yaw, p.y, true);
      if (!q) anda = 0;
    }
    if (I.lastTouch) {
      if (P.sprint) g.run = !g.run;
      if (m < 0.35 || g.surv.tired) g.run = false;
    } else g.run = !!I.held.sprint;
    c.sprint = g.run && anda > 0.6 && !g.surv.tired && carga < 0.45;
    c.wish.x = s * Math.sign(anda || 1);
    c.wish.z = k * Math.sign(anda || 1);
    c.wish.m = anda < 0 ? Math.min(0.62, -anda) : anda;
    c.face = this.yaw;
    c.crouch = false;
  }
  // O carrinho cabe com o personagem neste ponto? frente: também confere degrau e água
  livre(x, z, yaw, y, frente) {
    const g = this.g, s = Math.sin(yaw), k = Math.cos(yaw), D = FRENTE + VARAL * 0.93, rx = x + s * D, rz = z + k * D, h = this.chao(rx, rz, y);
    if (frente) {
      if (h === null || h - (this.y ?? h) > 0.20) return this.para('Degrau alto demais');
      if ((this.y ?? h) - h > 0.9) return this.para('Barranco à frente');
      const a = g.waterY(rx, rz);
      if (Number.isFinite(a) && a - h > 0.42) return this.para('Fundo demais');
    }
    const c = _c.set(x + s * (D - 0.46), Math.max(h ?? y, y) + 0.56, z + k * (D - 0.46));
    _q.setFromEuler(_e.set(0, yaw, 0));
    const b = g.phys.rw.intersectionWithShape(c, _q, CAIXA, undefined, GROUP.Q_ALL, undefined, this.v?.rb, (q) => !PASSA.has(g.phys.info.get(q.handle)?.type));
    return b ? this.para('Algo na frente') : true;
  }
  para(t) {
    this.nao = t;
    return false;
  }
  chao(x, z, y) {
    const g = this.g, f = g.phys.floor(x, y + 0.75, z, 2.4), h = g.floorY(x, z);
    return f ? Math.max(f.y, h) : h > y - 1.8 ? h : null;
  }
  // ---- Depois do personagem: põe o carrinho nas mãos dele ----
  segue(dt) {
    const v = this.v, g = this.g;
    if (!v) return;
    const P = g.player, c = P.ctrl, w = c.view;
    if (c.swim || c.climb || c.air > 0.5 || c.stagger > 0 || g.dead || g.cine || g.sleeping || g.sitting || (g.busy && g.busy !== 'watch') || Math.hypot(c.pos.x - this.a[0], c.pos.z - this.a[1]) > 1.6) return this.larga({ ja: true });
    this.a[0] = c.pos.x;
    this.a[1] = c.pos.z;
    this.k = Math.min(1, this.k + dt / 0.4);
    const u = this.k * this.k * (3 - 2 * this.k), yaw = c.viewYaw, s = Math.sin(yaw), k = Math.cos(yaw), S = v.S;
    const mx = w.x + s * FRENTE - this.de[0] * (1 - u), mz = w.z + k * FRENTE - this.de[1] * (1 - u);
    // Despejar: ergue os varais até a caçamba virar para a frente
    if (this.tip) {
      this.tip += dt / 0.95;
      if (this.tip > 0.5 && !this.jogou) this.derrama();
      if (this.tip >= 1) this.tip = 0;
    }
    const t = this.tip ? Math.sin(Math.min(1, this.tip * 1.15) * Math.PI) ** 0.8 : 0;
    let D = VARAL * 0.93, h = this.y ?? w.y, th = A0;
    for (let i = 0; i < 2; i++) {
      h = this.chao(mx + s * D, mz + k * D, w.y) ?? w.y;
      this.y = this.y === undefined ? h : damp(this.y, h, 18, dt / 2);
      const quer = clamp(this.y + CARRIN.r - w.y + ALTO - CARRIN.r, 0.66, 0.95);
      this.h = damp(this.h, lerp(CARRIN.pega[1] + 0.02, quer, u) + t * 0.56, t ? 14 : 9, dt / 2);
      th = Math.asin(clamp((w.y + this.h - this.y - CARRIN.r) / VARAL, -0.35, 0.92));
      D = VARAL * Math.cos(th);
    }
    const fi = th - A0;
    _q.setFromEuler(_e.set(fi, yaw, 0));
    // Origem do carrinho: o eixo está em (0, r, eixo)
    _p.set(0, CARRIN.r, CARRIN.eixo).applyQuaternion(_q);
    const x = mx + s * D - _p.x, y = this.y + CARRIN.r - _p.y, z = mz + k * D - _p.z, ox = v.pos.x, oz = v.pos.z;
    v.b.place([x, y, z], [_q.x, _q.y, _q.z, _q.w]);
    const vel = dt > 0 && this.k > 0.2 ? ((x - ox) * s + (z - oz) * k) / dt : 0;
    S.v = damp(S.v, clamp(vel, -8, 8), 16, dt);
    v.lv.set(s * S.v, 0, k * S.v);
    S.sag = 0;
    S.solo = 4;
    v.imerso = 0;
    const sf = g.world.surfaceAt(x + s * CARRIN.eixo, z + k * CARRIN.eixo);
    v.rodas.forEach((q, i) => {
      q.toca = i < 2;
      q.comp = 0;
      q.vel = i < 2 ? S.v : 0;
      q.solo = sf;
      q.desliza = 0;
      q.guia = 0; // a roda da frente é a que deixa marca
      q.px = x + s * CARRIN.eixo;
      q.py = this.y;
      q.pz = z + k * CARRIN.eixo;
    });
    // Mãos fechadas nos varais, que descem para a frente
    const M = this.maos, a = Math.sin(th - 0.02), b = Math.cos(th), hy = this.h + 0.004;
    for (const [H, l] of [[M.L, 1], [M.R, -1]]) {
      H[0] = l * CARRIN.pega[0];
      H[1] = hy;
      H[2] = FRENTE;
      H[3] = -l * 0.13;
      H[4] = -a;
      H[5] = b;
      H[6] = -l * 0.10;
      H[7] = -0.96;
      H[8] = 0.26;
    }
    M.k = clamp(this.k * 2.2);
    M.peso = clamp(v.inv.weight() / v.E.kg);
  }
  vira() {
    if (!this.v.inv.s.some(Boolean)) return void this.v.avisa('A caçamba está vazia', 'info');
    this.tip = 0.001;
    this.jogou = false;
  }
  // A carga cai na frente da roda
  derrama() {
    const g = this.g, v = this.v, s = Math.sin(this.yaw), k = Math.cos(this.yaw), I = v.inv;
    this.jogou = true;
    const p = v.pt(0, 0.62, 0.55, _p).clone();
    I.s.forEach((q, i) => {
      if (!q) return;
      const { id, n, ...x } = q;
      I.s[i] = null;
      g.drops.spawn(id, n, p.x + rnd(-0.18, 0.18), p.y + rnd(0, 0.18), p.z + rnd(-0.18, 0.18), [s * rnd(0.8, 1.7) + rnd(-0.4, 0.4), rnd(0.2, 0.9), k * rnd(0.8, 1.7) + rnd(-0.4, 0.4)], Object.keys(x).length ? x : undefined);
    });
    I.changed?.();
    v.evento('despeja');
  }
}
