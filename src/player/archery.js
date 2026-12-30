// Arco e flecha: encaixa, puxa, mira e solta. A corda anda com os dedos, o arco verga de acordo e a flecha voa com peso,
// crava onde acerta e pode ser recolhida.
import { Mesh, Matrix4, Vector3, Quaternion } from 'three';
import { itemGeo } from '../systems/item-models.js';
import { ArcoVivo, FLECHA, REPOUSO, PUXADA, NOCK, GANCHO } from '../systems/bow-model.js';
import { FREEZE, GROUP } from '../physics/physics-world.js';
import { cast, uncast } from '../render/shadows.js';
import { SPECIES } from '../world/tree-models.js';
import { light } from '../utils/simplify.js';
import { bus } from '../utils/events.js';
import { clamp, damp, lerp, list, rnd, smoothstep } from '../utils/math.js';

const ENCAIXA = 0.5, PUXAR = 0.62, MIN = 0.42; // segundos até a flecha estar na corda e até a puxada inteira; menor puxada que atira
const V0 = 24, V1 = 48, G = 9.8, ZERO = 22; // m/s do tiro fraco e do inteiro; até ZERO metros a flecha chega onde a mira aponta
const MAX = 24; // flechas cravadas guardadas na ilha

export class Archery {
  constructor(g) {
    this.g = g;
    this.vivo = new ArcoVivo();
    this.geo = itemGeo('flecha');
    this.mao = this.nova();
    cast(this.mao, true, false);
    this.mao.visible = false;
    this.voando = [];
    this.presas = [];
    this.st = null; // encaixa | puxa | solta
    this.t = 0;
    this.p = 0; // 0..1 do gesto de puxar
    this.charge = 0;
    this.firme = 0; // tempo com a corda toda puxada
    this.larga = false; // o botão já foi solto: atira assim que a puxada mínima chegar
    this.fila = false;
    this.k = 0; // 0..1: arco erguido (câmera e tronco)
    this.corda = 0; // 0..1: dedos presos na corda
    this.vib = 9;
    this.amp = 0;
    this.chk = 0;
  }
  nova() {
    const m = new Mesh(this.geo, this.g.itemMat);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    this.g.scene.add(m);
    return m;
  }
  get on() {
    return this.st === 'encaixa' || this.st === 'puxa';
  }
  get n() {
    return this.g.inv.count('flecha');
  }
  get frente() {
    return this.g.player.cam.yaw + Math.PI;
  }

  // ---- Gesto ----
  begin() {
    const g = this.g;
    if (g.busy === 'tiro') this.fila = true;
    if (g.busy || this.on) return;
    if (!this.n) return bus.emit('toast', { t: 'Sem flechas. Faça com galho, pedra, pena e fibra.', k: 'warn' });
    if (g.surv.st < 6) return bus.emit('noStamina', {});
    this.st = 'encaixa';
    this.t = this.p = this.charge = this.firme = 0;
    this.larga = this.fila = false;
    g.act('arcoArma', { tag: 'charge', faceYaw: this.frente, end: () => this.puxa(), cancel: () => this.baixa() });
    bus.emit('arrowNock', {});
  }
  puxa() {
    this.g.act('arcoMira', { tag: 'charge', force: true, loop: true, faceYaw: this.frente, cancel: () => this.baixa() });
    this.st = 'puxa';
    this.t = 0;
    bus.emit('bowDraw', {});
  }
  // Interrompido por esquiva, dano, pulo ou troca de item: a flecha volta para a mochila
  baixa() {
    this.st = null;
    this.charge = this.p = 0;
    this.larga = false;
  }
  desiste() {
    if (!this.on) return;
    if (this.g.busy === 'charge') this.g.stopAct();
    this.baixa();
  }
  update(dt, held) {
    const g = this.g, c = g.player.ctrl;
    if (!this.on) return;
    if (g.held?.tool?.kind !== 'bow' || g.busy !== 'charge') return this.desiste();
    c.face = this.frente;
    this.t += dt;
    g.surv.lag = Math.max(g.surv.lag, 0.3); // com os braços ocupados o fôlego não volta
    if (!held) this.larga = true;
    if (this.st === 'encaixa') return;
    this.p = Math.min(1, this.p + dt / PUXAR);
    this.charge = Math.sin((this.p * Math.PI) / 2);
    if (this.p >= 1) {
      // Segurar a corda cansa; sem fôlego o braço cede
      this.firme += dt;
      if (this.firme > 2.5 && !g.surv.spend(dt * 7, 0.4)) {
        bus.emit('noStamina', {});
        return this.desiste();
      }
    }
    if (this.larga && this.charge >= MIN) this.solta();
  }
  // Ponto do mundo no centro da tela e a correção que o arqueiro faz: ergue o arco conforme a distância e adianta o alvo que corre
  aim(from, v, out) {
    const g = this.g, cam = g.camera, e = cam.matrixWorld.elements, P = g.player.cam, c = g.player.ctrl;
    _f.set(-e[8], -e[9], -e[10]).normalize();
    _c.set(e[12], e[13], e[14]);
    // Em terceira pessoa o raio começa adiante do corpo
    const s0 = P.k1 > 0.5 ? 0 : Math.max(0, (c.pos.x - _c.x) * _f.x + (c.pos.y + 1.4 - _c.y) * _f.y + (c.pos.z - _c.z) * _f.z) + 0.3;
    _c.addScaledVector(_f, s0);
    const r = g.phys.cast(_c.x, _c.y, _c.z, _f.x, _f.y, _f.z, 110, GROUP.Q_FLECHA, c.col), D = r ? r.d : 110, h = this.bicho(_c, _f, D, 0.02);
    out.copy(_c).addScaledVector(_f, h ? h.d : D);
    let a = h?.a;
    if (!a) {
      // Mira tolerante, maior no toque: vale quando o bicho está quase no centro e nada o esconde
      let best = Math.cos(g.input.lastTouch ? 0.045 : 0.017);
      for (const b of g.wild?.active || []) {
        if (b.st === 'dead' || b.D.safe) continue;
        this.centro(b, _p).sub(_c);
        const d = _p.length();
        if (d < 3 || d > 60 || d > D + 1.5) continue;
        const q = _p.dot(_f) / d;
        if (q < best) continue;
        best = q;
        a = b;
      }
      if (a) this.centro(a, out);
    }
    const d = Math.max(0.5, out.distanceTo(from)), t = d / v;
    if (a && a.v > 0.3) {
      out.x += Math.sin(a.yaw) * a.v * t;
      out.z += Math.cos(a.yaw) * a.v * t;
    }
    const z = Math.min(d, ZERO * lerp(0.45, 1, clamp((v - V0) / (V1 - V0)))), q = z / v;
    out.y += 0.5 * G * q * q * (d / z);
    return d;
  }
  centro(a, out) {
    return out.set(a.x, (a.yy ?? a.y) + (a.air || 0) + a.D.h * a.scale * 0.62, a.z);
  }
  solta() {
    const g = this.g, k = clamp((this.charge - MIN) / (1 - MIN)), v = lerp(V0, V1, k), cam = g.player.cam;
    if (!g.inv.take('flecha', 1)) return this.desiste();
    const m = this.nova();
    m.matrix.copy(this.mao.matrix);
    const X = _m.copy(m.matrix).elements;
    _d.set(X[4], X[5], X[6]).normalize();
    const f = { m, p: new Vector3(X[12], X[13], X[14]).addScaledVector(_d, FLECHA.ponta), v: new Vector3(), k, t: 0, giro: 0, molhada: false };
    this.aim(f.p, v, _t);
    // Alvo colado no arco: vale o olhar, para a flecha não sair torta
    if (_t.distanceTo(f.p) < 1.4) _d.copy(_f);
    else _d.subVectors(_t, f.p).normalize();
    // Cansaço e pressa abrem o tiro
    const e = (1 - k) * 0.012 + (g.surv.tired ? 0.012 : 0) + clamp((this.firme - 3) / 4) * 0.01 + clamp(g.player.ctrl.speed / 4) * 0.008;
    _d.x += rnd(-e, e);
    _d.y += rnd(-e, e);
    _d.z += rnd(-e, e);
    f.v.copy(_d.normalize()).multiplyScalar(v);
    this.voando.push(f);
    // Antes de mudar de estado: o gesto novo encerra o de mirar, que zera tudo
    g.act('arcoSolta', { tag: 'tiro', force: true, faceYaw: this.frente, end: () => this.depois(), cancel: () => (this.st = null) });
    this.st = 'solta';
    this.t = 0;
    this.corda = 0;
    this.vib = 0;
    this.amp = 0.012 + 0.020 * k;
    this.charge = this.p = 0;
    this.larga = false;
    this.ultima = f;
    g.surv.spend(4 + 4 * k, 0.5);
    g.inv.use(g.inv.sel, 1);
    cam.kick = 0.010 + 0.014 * k;
    bus.emit('arrowLoose', { k, x: f.p.x, y: f.p.y, z: f.p.z });
  }
  depois() {
    this.st = null;
    if (this.fila && this.g.held?.tool?.kind === 'bow') {
      this.begin();
      this.larga = !this.g.input.held.attack;
    }
    this.fila = false;
  }

  // ---- Corda e flecha na mão. Roda depois do corpo, com as mãos já no lugar ----
  pose(dt, an) {
    const on = this.on, arma = this.st === 'encaixa';
    this.k = damp(this.k, on ? 1 : this.st === 'solta' ? 0.8 : 0, on ? 9 : 5, dt);
    this.vib += dt;
    // Os dedos só pegam a corda no fim do encaixe
    this.corda = on ? (arma ? smoothstep(ENCAIXA - 0.13, ENCAIXA - 0.02, this.t) : 1) : 0;
    an.corda = this.corda;
    const D = this.D = lerp(REPOUSO, PUXADA * 0.985, this.charge);
    an.puxa = D + GANCHO;
    this.treme = on && this.p >= 1 ? 0.0016 + clamp((this.firme - 2) / 4) * 0.005 : 0;
  }
  frame(an, ver) {
    const arma = this.st === 'encaixa', v = this.vib, B = an.itemL, mao = this.mao;
    const D = this.on ? this.D : REPOUSO + (v < 0.5 ? this.amp * Math.exp(-v * 13) * Math.cos(v * 170) : 0);
    this.vivo.puxa(this.corda > 0.5 || !this.on ? D : REPOUSO, 0, NOCK);
    mao.visible = !!ver && (this.st === 'puxa' || (arma && this.t > 0.20));
    if (!mao.visible) return;
    // Rabo da flecha: na mão que vem das costas e, depois, na corda
    const k = arma ? smoothstep(ENCAIXA - 0.15, ENCAIXA - 0.03, this.t) : 1, R = an.itemM.elements;
    _p.set(0, 0.012, GANCHO).applyMatrix4(an.itemM);
    _c.set(0, NOCK, -this.vivo.D).applyMatrix4(B);
    _p.lerp(_c, k);
    _t.set(0.021, NOCK + 0.001, 0.004).applyMatrix4(B).sub(_p).normalize();
    // Vindo das costas ela aponta para a frente e para baixo, e só então deita no apoio
    if (k < 1) _t.lerp(_d.set(R[8] * 0.8 + R[4] * 0.2, R[9] * 0.8 + R[5] * 0.2, R[10] * 0.8 + R[6] * 0.2).normalize(), 1 - smoothstep(0, 1, k)).normalize();
    this.monta(mao.matrix, _p, _t, _x.setFromMatrixColumn(B, 0), -FLECHA.rabo);
    mao.matrixWorld.copy(mao.matrix);
  }
  // Matriz da flecha: ponto p a uma distância u do meio, haste em d, pena de cor virada para x
  monta(M, p, d, x, u) {
    _x.copy(x).addScaledVector(d, -x.dot(d));
    if (_x.lengthSq() < 1e-6) _x.set(d.z, 0, -d.x);
    _z.crossVectors(_x.normalize(), d);
    return M.makeBasis(_x, d, _z).setPosition(p.x + d.x * u, p.y + d.y * u, p.z + d.z * u);
  }

  // ---- Voo ----
  // Primeiro bicho no trecho de p até p + d*m
  bicho(p, d, m, folga = 0.05) {
    let b = null, bd = m;
    for (const a of this.g.wild?.active || []) {
      if (a.st === 'dead') continue;
      const u = clamp((a.x - p.x) * d.x + (a.z - p.z) * d.z, 0, m), R = a.D.len * a.scale * 1.3 + a.D.r * a.scale + 0.3;
      if (Math.hypot(a.x - p.x - d.x * u, a.z - p.z - d.z * u) > R) continue;
      const y0 = (a.yy ?? a.y) + (a.air || 0), h = a.D.h * a.scale;
      for (let s = Math.max(0, u - R); s <= Math.min(bd, u + R); s += 0.06) {
        const y = p.y + d.y * s;
        if (y < y0 + h * 0.22 - folga || y > y0 + h * 1.06 + folga) continue;
        if (a.gap(p.x + d.x * s, p.z + d.z * s, _o) > folga) continue;
        b = a;
        bd = s;
        break;
      }
    }
    return b && { a: b, d: bd };
  }
  voo(dt) {
    const g = this.g, c = g.player.ctrl;
    for (let i = this.voando.length - 1; i >= 0; i--) {
      const f = this.voando[i], n = Math.max(1, Math.ceil((f.v.length() * dt) / 0.5)), h = dt / n;
      let fim = false;
      f.t += dt;
      for (let k = 0; k < n && !fim; k++) {
        f.v.y -= G * h;
        f.v.multiplyScalar(Math.exp(-(f.molhada ? 4.5 : 0.05) * h));
        const v = f.v.length(), m = v * h;
        _d.copy(f.v).divideScalar(v || 1);
        const r = g.phys.cast(f.p.x, f.p.y, f.p.z, _d.x, _d.y, _d.z, m + 0.01, GROUP.Q_FLECHA, c.col) || this.longe(f.p, _d, m), b = this.bicho(f.p, _d, r ? r.d : m);
        if (b) fim = this.fere(f, b, v);
        else if (r) fim = this.bate(f, r, v);
        else if (g.wild?.birds.flechada(f.p, _d, m)) {
          // A ave cai e a flecha segue, mais fraca
          f.v.multiplyScalar(0.55);
          f.p.addScaledVector(_d, m);
        } else f.p.addScaledVector(_d, m);
        if (!fim && !f.molhada) {
          const y = g.waterY(f.p.x, f.p.z);
          if (f.p.y < y) {
            f.molhada = true;
            g.parts.splash(f.p.x, y, f.p.z, 0.35);
            bus.emit('arrowHit', { x: f.p.x, y, z: f.p.z, mat: 'agua' });
          }
        }
      }
      // Perdida: fora da ilha, fundo demais ou longe
      if (!fim && (f.t > 9 || f.p.y < -14)) {
        this.some(f.m);
        fim = true;
      }
      if (fim) this.voando.splice(i, 1);
      else {
        f.giro += dt * 14;
        _d.copy(f.v).normalize();
        _y.set(0, 1, 0);
        this.monta(f.m.matrix, f.p, _d, _x2.crossVectors(_y, _d).applyAxisAngle(_d, f.giro), -FLECHA.ponta);
        f.m.matrixWorld.copy(f.m.matrix);
      }
    }
  }
  // Longe do jogador a física dorme: tronco, pedra e chão são conferidos pela forma do mundo
  longe(p, d, m) {
    const g = this.g, c = g.player.ctrl.pos, V = g.veg;
    if (Math.hypot(p.x - c.x, p.z - c.z) < FREEZE) return null;
    let r = null;
    const poe = (s, nx, ny, nz, info) => {
      if (s >= 0 && s <= m && (!r || s < r.d)) r = { d: s, x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s, nx, ny, nz, info };
    };
    // Entrada num cilindro em pé de raio R; o trecho é curto, então basta o ponto mais próximo do eixo
    const pilar = (x, z, R, y0, y1, info) => {
      const h = Math.hypot(d.x, d.z) || 1, u = ((x - p.x) * d.x + (z - p.z) * d.z) / (h * h), q = Math.hypot(p.x + d.x * u - x, p.z + d.z * u - z);
      if (q > R) return;
      const s = Math.max(0, u - Math.sqrt(R * R - q * q) / h), y = p.y + d.y * s;
      if (u < -R || y < y0 || y > y1) return;
      const nx = (p.x + d.x * s - x) / R, nz = (p.z + d.z * s - z) / R;
      poe(s, nx, 0, nz, info);
    };
    V.treesNear(p.x, p.z, 4, (t) => V.tst[t] < 2 && pilar(V.tx[t], V.tz[t], V.treeRadius(t), V.ty[t] - 0.3, V.ty[t] + (V.tst[t] ? 0.7 : SPECIES[V.tk[t]].h * V.ts[t] * 0.6), { type: 'tree', i: t }));
    V.rocksNear(p.x, p.z, 5, (k) => !V.rst[k] && pilar(V.rx[k], V.rz[k], V.rs[k] * 0.8, V.ry[k] - 1, V.ry[k] + V.rs[k] * 0.6, { type: 'rock', i: k }));
    const y1 = p.y + d.y * m - g.world.heightAt(p.x + d.x * m, p.z + d.z * m);
    if (y1 < 0) {
      const y0 = p.y - g.world.heightAt(p.x, p.z);
      poe(y0 > 0 ? (m * y0) / (y0 - y1) : 0, 0, 1, 0, { type: 'terrain' });
    }
    return r;
  }
  some(m) {
    uncast(m);
    this.g.scene.remove(m);
  }
  fere(f, b, v) {
    const g = this.g, a = b.a, e = clamp(v / V1), x = f.p.x + _d.x * b.d, y = f.p.y + _d.y * b.d, z = f.p.z + _d.z * b.d, y0 = (a.yy ?? a.y) + (a.air || 0);
    // Casco: a ponta escorrega
    if (a.D.safe) {
      g.wild.hit(a, 1, f.p.x - _d.x, f.p.z - _d.z, { kind: 'bow' });
      this.ricocheteia(f, x, y, z, -_d.x, 0.4, -_d.z);
      return true;
    }
    // Pescoço e peito, na frente do corpo e no alto, ferem mais
    const u = ((x - a.x) * Math.sin(a.yaw) + (z - a.z) * Math.cos(a.yaw)) / Math.max(0.1, a.D.len * a.scale), vital = u > 0.45 && y - y0 > a.D.h * a.scale * 0.5;
    f.p.set(x, y, z).addScaledVector(_d, 0.10 + 0.08 * e);
    this.monta(f.m.matrix, f.p, _d, _x2.set(_d.z, 0, -_d.x), -FLECHA.ponta);
    this.crava(f, { a });
    g.wild.hit(a, (15 + 31 * e * e) * (vital ? 1.45 : 1) * rnd(0.95, 1.1), x - _d.x * 6, z - _d.z * 6, { heavy: f.k > 0.7, kind: 'bow', vital });
    bus.emit('arrowHit', { x, y, z, mat: 'carne', vital });
    return true;
  }
  ricocheteia(f, x, y, z, nx, ny, nz) {
    const g = this.g, v = f.v, q = v.x * nx + v.y * ny + v.z * nz, d = g.drops.spawn('flecha', 1, x + nx * 0.08, y + ny * 0.08 + 0.03, z + nz * 0.08, [(v.x - 1.6 * q * nx) * 0.12, Math.abs(v.y - 1.6 * q * ny) * 0.10 + 1.2, (v.z - 1.6 * q * nz) * 0.12]);
    d.age = 0;
    this.some(f.m);
  }
  bate(f, r, v) {
    const g = this.g, t = r.info?.type, e = clamp(v / V1), dura = t === 'rock' || ['pedra', 'metal', 'gelo', 'ice', 'cristal', 'concreto'].includes(r.info?.mat), chao = !r.info || t === 'terrain';
    const mat = dura ? (r.info?.mat && r.info.mat !== 'madeira' ? r.info.mat : 'pedra') : chao ? 'terra' : 'madeira', reto = -(_d.x * r.nx + _d.y * r.ny + _d.z * r.nz);
    bus.emit('arrowHit', { x: r.x, y: r.y, z: r.z, mat, k: e });
    const corpo = r.info?.body?.rb;
    if (corpo?.isDynamic?.()) corpo.applyImpulseAtPoint({ x: _d.x * v * 0.05, y: _d.y * v * 0.05, z: _d.z * v * 0.05 }, { x: r.x, y: r.y, z: r.z }, true);
    if (dura) g.parts.sparks(r.x, r.y, r.z, r.nx, r.nz, 4);
    else if (chao) g.parts.dust(r.x, r.y, r.z, g.soil(r.x, r.z), 0.5);
    else g.parts.chips(r.x, r.y, r.z, r.nx, r.nz, [0.42, 0.31, 0.2], 3, g.player.ctrl.pos.y);
    // Pedra parte ou devolve a flecha; de raspão ela também escapa
    if (rnd(0, 1) < (dura ? 0.32 * e : chao ? 0.04 : 0.08 * e) && !f.molhada) {
      g.parts.chips(r.x, r.y + 0.05, r.z, r.nx, r.nz, [0.62, 0.5, 0.33], 7, r.y - 0.05);
      bus.emit('arrowBreak', { x: r.x, y: r.y, z: r.z });
      this.some(f.m);
      return true;
    }
    if (dura || reto < 0.16 || corpo?.isDynamic?.()) {
      this.ricocheteia(f, r.x, r.y, r.z, r.nx, r.ny, r.nz);
      return true;
    }
    f.p.set(r.x, r.y, r.z).addScaledVector(_d, chao ? 0.09 + 0.08 * e : 0.035 + 0.05 * e);
    this.monta(f.m.matrix, f.p, _d, _x2.set(_d.z, 0, -_d.x), -FLECHA.ponta);
    this.crava(f, {});
    return true;
  }

  // ---- Cravadas ----
  crava(f, o) {
    const s = { m: f.m, M: new Matrix4().copy(f.m.matrix), t: 0, bal: o.fixa ? 9 : 0, ...o };
    if (o.a?.body?.rig) {
      // Presa ao tronco do bicho, para acompanhar a corrida e a queda
      const R = this.osso(o.a, _m);
      s.L = new Matrix4().copy(R).invert().multiply(s.M);
    }
    s.m.matrix.copy(s.M);
    s.m.matrixWorld.copy(s.M);
    this.presas.push(s);
    if (this.presas.length > MAX) this.tira(this.presas[0]);
    return s;
  }
  osso(a, out) {
    const B = a.body, r = B.rig, i = r.id.chest ?? r.id.spine ?? r.id.hips ?? 0;
    _q.copy(r.gq[i]);
    return out.compose(r.gp[i], _q, _s.setScalar(1)).premultiply(B.root);
  }
  tira(s) {
    const i = this.presas.indexOf(s);
    if (i < 0) return;
    this.presas.splice(i, 1);
    this.some(s.m);
  }
  cai(s) {
    const e = s.m.matrix.elements;
    this.tira(s);
    this.g.drops.spawn('flecha', 1, e[12], e[13] + 0.05, e[14], [0, 0.4, 0]);
  }
  apoio(s) {
    const e = s.M.elements, x = e[12], y = e[13], z = e[14], c = this.g.player.ctrl;
    return Math.hypot(x - c.pos.x, z - c.pos.z) > FREEZE - 2 || !!this.g.phys.cast(x, y, z, e[4], e[5], e[6], FLECHA.ponta + 0.12, GROUP.Q_FLECHA, c.col);
  }
  frameSolto(dt) {
    const p = this.g.player.ctrl.pos;
    this.chk = (this.chk + 1) % 40;
    for (let i = this.presas.length - 1; i >= 0; i--) {
      const s = this.presas[i], a = s.a;
      s.t += dt;
      if (a) {
        // Corpo recolhido ou longe demais: a flecha fica no chão daquele lugar
        if (!a.body?.rig || !this.g.wild.active.includes(a)) {
          if (Math.hypot(s.m.matrix.elements[12] - p.x, s.m.matrix.elements[14] - p.z) < 60) this.cai(s);
          else this.tira(s);
          continue;
        }
        s.M.multiplyMatrices(this.osso(a, _m), s.L);
      } else if (i === this.chk && s.t > 0.4 && !this.apoio(s)) {
        // O que a segurava saiu do lugar
        this.cai(s);
        continue;
      }
      // A haste treme ao cravar
      const M = s.m.matrix.copy(s.M);
      if (s.t < 0.7 && !s.bal) {
        const w = 0.075 * Math.exp(-s.t * 9) * Math.sin(s.t * 120);
        M.multiply(_m.makeTranslation(0, FLECHA.ponta - 0.06, 0)).multiply(_m2.makeRotationX(w)).multiply(_m.makeTranslation(0, 0.06 - FLECHA.ponta, 0));
      }
      s.m.matrixWorld.copy(M);
      const dd = (M.elements[12] - p.x) ** 2 + (M.elements[14] - p.z) ** 2;
      s.m.visible = dd < 3600;
      s.m.geometry = dd > 64 ? light(this.geo) : this.geo;
    }
  }
  provide(p, add) {
    for (const s of this.presas) {
      if (s.a && s.a.st !== 'dead') continue;
      const e = s.m.matrix.elements, x = e[12], y = e[13], z = e[14];
      if ((x - p.x) ** 2 + (z - p.z) ** 2 > 6 || y - p.y > 2.5 || y - p.y < -1.2) continue;
      add({ x, y, z, r: 2.1, text: 'Arrancar flecha', item: 'flecha', pr: 0.3, clip: y - p.y > 0.7 ? 'reach' : 'pick', seq: 1, fn: () => this.presas.includes(s) && this.pega(s) });
    }
  }
  pega(s) {
    const g = this.g, m = s.m.matrix;
    if (g.inv.add('flecha', 1)) return void bus.emit('toast', { t: 'Mochila cheia.', k: 'warn' });
    m.decompose(_p, _q, _s);
    g.grab.add('flecha', _p.x, _p.y, _p.z, _q);
    this.tira(s);
  }

  // Todo quadro, com ou sem o arco na mão
  tick(dt) {
    this.voo(dt);
    this.frameSolto(dt);
  }
  limpa() {
    for (const f of this.voando) this.some(f.m);
    for (const s of this.presas) this.some(s.m);
    this.voando.length = this.presas.length = 0;
    this.baixa();
    this.corda = this.k = 0;
  }
  save() {
    return this.presas.filter((s) => !s.a).map((s) => {
      const e = s.M.elements;
      return [e[12], e[13], e[14], e[4], e[5], e[6]].map((v) => +v.toFixed(3));
    });
  }
  load(l) {
    this.limpa();
    for (const v of list(l, Array.isArray).slice(0, MAX)) {
      if (v.length !== 6 || !v.every(Number.isFinite) || Math.abs(v[0]) > 3000 || Math.abs(v[2]) > 3000) continue;
      _d.set(v[3], v[4], v[5]);
      if (_d.lengthSq() < 0.5) continue;
      _d.normalize();
      const m = this.nova();
      this.monta(m.matrix, _p.set(v[0], v[1], v[2]), _d, _x2.set(_d.z, 0, -_d.x), 0);
      this.crava({ m }, { fixa: true });
    }
  }
}
const _f = new Vector3(), _c = new Vector3(), _d = new Vector3(), _p = new Vector3(), _t = new Vector3(), _x = new Vector3(), _x2 = new Vector3(), _y = new Vector3(), _z = new Vector3(), _s = new Vector3(), _o = {}, _q = new Quaternion(), _m = new Matrix4(), _m2 = new Matrix4();
