// Acender fogo de verdade: isca seca e uma fonte de faísca, depois fumaça, brasa, sopro e a chama que cresce aos poucos.
// Com fogo vivo por perto basta encostar. Sem nada, o graveto gira entre as palmas até a madeira virar brasa.
import { Mesh, Vector3, Quaternion } from 'three';
import { itemGeo } from './item-models.js';
import { cast, uncast } from '../render/shadows.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { clamp, damp, rnd } from '../utils/math.js';

const ISCA = ['fibra', 'casca', 'folhas', 'resina'];
const FIO = { ...FX.smoke, s0: 0.03, s1: 0.36, a: 0.2, life: 2, col: [0.6, 0.6, 0.62] }; // fio de fumaça que sai da isca
const aviso = (t) => void bus.emit('toast', { t, k: 'warn' });
// Tempo que a chama leva para tomar a lenha toda, em segundos
export const CRESCE = { fogueira: 7, forno: 9, poste: 3, tochaP: 3 };
const EM_PE = new Set(['poste', 'tochaP']); // a cabeça fica na altura do peito: acende em pé

export class Fogo {
  constructor(g) {
    this.g = g;
    this.v = null; // o que está sendo aceso agora
    this.light = null;
    this.P = new Vector3();
    this.m = [];
    this.pitch = null;
  }
  // Andamento para o anel da mira: 0 a 1, ou -1 sem nada
  get k() {
    return this.v?.s ? this.v.k : -1;
  }
  // Chama acesa ao alcance da tocha
  chama(p, r = 2.6) {
    let o = null;
    for (const b of this.g.build.list) if (b.lit && Math.abs(b.y - p.y) < 2) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < r) r = d, o = b;
    }
    return o;
  }
  // O melhor jeito de fazer fogo com o que se tem agora
  jeito(b) {
    const g = this.g, S = g.inv.s;
    if (b && g.equip.lit) return { j: 'encosta' };
    if (!b) {
      const f = this.chama(g.player.ctrl.pos);
      if (f) return { j: 'encosta', f };
    }
    const isca = ISCA.find((k) => g.inv.count(k)), i = S.findIndex((s) => s?.id === 'isqueiro');
    if (i >= 0 && (!b || isca)) return { j: 'isqueiro', i, isca: b ? isca : null };
    if (!isca) return { falta: 'Precisa de fibra, casca ou folhas secas para pegar fogo.' };
    const lupa = g.inv.count('lupa') > 0;
    if (lupa && this.sol()) return { j: 'lupa', isca };
    const p = S.findIndex((s) => s?.id === 'pederneira');
    if (p >= 0) return { j: 'pederneira', i: p, isca };
    if (!g.inv.count('galho')) return { falta: lupa ? 'A lupa precisa de sol forte, longe da sombra.' : 'Precisa de um galho para girar, de uma pederneira ou de um isqueiro.' };
    return { j: 'broca', isca };
  }
  // Sol bastante para a lupa: alto, sem nuvem fechada e fora da sombra
  sol() {
    const g = this.g;
    return g.sky.sun.y > 0.22 && g.weather.s.over < 0.4 && g.weather.s.fog < 0.4 && g.weather.rain < 0.05 && !g.player.ctrl.inCave && g.shadeAt(g.player.ctrl.pos) < 0.6;
  }
  // b: fogueira, forno ou tocha fixa. Sem b, a tocha que está na mão
  acende(b = null) {
    const g = this.g, c = g.player.ctrl, W = g.weather;
    if (this.v || g.busy || g.vai) return;
    if (c.swim || g.player.wet.y > 0.85) return aviso('Molhado demais para acender.');
    if (b && b.fuel <= 0) return g.build.addFuel(b);
    if (b ? W.rain > 0.35 && !g.build.covered(b.x, b.y, b.z) : W.rain > 0.6 && !g.surv.shelter) return aviso('A chuva apaga a faísca. Procure um lugar coberto ou espere.');
    const J = this.jeito(b);
    if (J.falta) return aviso(J.falta);
    const q = b || J.f;
    if (!q) return this.comeca(b, J);
    // Chega perto antes: ninguém acende uma fogueira de longe
    const s = Math.sin(q.yaw), k = Math.cos(q.yaw), [f, r] = q.k === 'forno' ? [1.42, 0.22] : q.k === 'tochaP' ? [0.88, 0.18] : [0, EM_PE.has(q.k) ? 0.74 : 0.92];
    g.achega(q.x + s * f, q.z + k * f, r, () => this.comeca(b, J));
  }
  comeca(b, J) {
    const g = this.g, c = g.player.ctrl, q = b || J.f, L = [];
    if (this.v || g.busy || (q && !g.build.list.includes(q)) || (b && b.lit) || (!b && g.held?.tool?.kind !== 'torch')) return;
    const yaw = q ? Math.atan2(q.x - c.pos.x, q.z - c.pos.z) : g.player.cam.k1 > 0.5 ? g.player.cam.yaw + Math.PI : c.yaw, h = [Math.sin(yaw), Math.cos(yaw)], alto = q && EM_PE.has(q.k), P = this.P;
    // Ponto de trabalho: a beira da lenha, a boca do forno, a cabeça da tocha fixa ou o chão à frente
    if (alto) q.k === 'poste' ? P.set(q.x, q.y + 1.5, q.z) : P.set(q.x + Math.sin(q.yaw) * 0.255, q.y + 0.42, q.z + Math.cos(q.yaw) * 0.255);
    else if (q) {
      const D = Math.hypot(q.x - c.pos.x, q.z - c.pos.z), d = q.k === 'forno' ? 0.62 : Math.max(0.5, D - 0.3);
      P.set(c.pos.x + h[0] * d, q.y + (q.k === 'forno' ? 0.32 : 0.09), c.pos.z + h[1] * d);
    } else P.set(c.pos.x + h[0] * 0.62, 0, c.pos.z + h[1] * 0.62).setY((g.phys.floor(P.x, c.pos.y + 0.9, P.z, 2)?.y ?? c.pos.y) + 0.02);
    this.v = { b, J, L, yaw, k: 0, t: 0, s: null, alto, mov: 0, pega: false };
    const aimY = P.y - c.pos.y, vento = 1 + clamp(g.weather.s.wind - 0.6) * 0.5;
    if (J.j === 'encosta') L.push({ clip: alto ? 'encostaA' : 'encosta', aimY, k: [0, 1], hit: () => this.pega() });
    else if (J.j === 'isqueiro') L.push({ clip: b ? (alto ? 'levaF' : 'isqueiro') : 'isqueiroT', aimY, k: [0, 1], maos: b ? { R: 'isqueiro' } : { L: 'isqueiro' }, chama: b ? 'R' : 'L', hit: () => this.pega() });
    else {
      // Trabalho no chão: a tocha fica deitada com a estopa junto da isca
      if (J.j === 'lupa') L.push({ clip: 'lente', k: [0, 0.74], maos: { R: 'lupa' }, fuma: 1, sol: 1 });
      else if (J.j === 'broca') L.push({ clip: 'broca', loop: 3.1 * vento, k: [0, 0.74], fuma: 1, broca: 1 });
      else for (let n = 2 + (Math.random() < 0.5 * vento ? 1 : 0), i = 0; i < n; i++) L.push({ clip: 'risca', k: [(i / n) * 0.7, ((i + 1) / n) * 0.7], maos: { L: 'silexF', R: 'eslabao' }, fuma: i / n, hit: () => this.faisca() });
      L.push({ clip: 'sopra', k: [0.74, 1], fuma: 1.4, brasa: 1, ini: () => this.gasta(), hit: () => bus.emit('sopra', this.P), end: () => !alto && this.pega() });
      if (alto) L.push({ clip: 'levaF', aimY, k: [1, 1], tufo: 1, hit: () => this.pega() });
    }
    if (b && !alto && b.k !== 'forno' && J.j !== 'encosta') this.poe('iscaF', P.x, P.y - 0.04, P.z, yaw);
    if (!q && J.j !== 'isqueiro') {
      this.poe('iscaF', P.x, P.y, P.z, yaw);
      // A tocha deitada atravessada, com a cabeça na isca
      const m = this.poe('tocha', 0, 0, 0, 0);
      m.matrix.compose(_v.set(P.x + h[1] * 0.45 + h[0] * 0.05, P.y + 0.045, P.z - h[0] * 0.45 + h[1] * 0.05), _q.setFromAxisAngle(_z, Math.PI / 2 - 0.03).premultiply(_r.setFromAxisAngle(_y, yaw + Math.PI)), _um);
      m.matrixWorld.copy(m.matrix);
    }
    if (J.j === 'broca') this.g1 = this.poe('graveto', P.x, P.y, P.z, yaw);
    this.pitch0 = g.player.cam.pitch;
    this.passo();
  }
  // Próximo gesto da sequência
  passo() {
    const v = this.v, g = this.g, s = v?.L.shift();
    if (!v) return;
    this.solta();
    if (!s) return this.larga();
    v.troca = true;
    v.s = s;
    v.t = 0;
    s.ini?.();
    for (const k in s.maos || {}) {
      const m = this.malha(s.maos[k]);
      m.mao = k;
    }
    g.act(s.clip, {
      force: true, loop: !!s.loop, tag: 'fogo', faceYaw: v.yaw, aimY: s.aimY, hit: s.hit,
      end: () => {
        s.end?.();
        if (this.v === v) this.passo();
      },
      cancel: () => !v.troca && this.v === v && this.larga(),
    });
    v.troca = false;
  }
  malha(id) {
    const m = new Mesh(itemGeo(id), this.g.itemMat);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    cast(m, true, false);
    this.g.scene.add(m);
    this.m.push(m);
    return m;
  }
  poe(id, x, y, z, yaw) {
    const m = this.malha(id);
    m.matrix.makeRotationY(yaw).setPosition(x, y, z);
    m.matrixWorld.copy(m.matrix);
    return m;
  }
  tira(m) {
    uncast(m);
    this.g.scene.remove(m);
  }
  // Tira das mãos o que era do gesto anterior
  solta() {
    for (const m of this.m) if (m.mao) this.tira(m);
    this.m = this.m.filter((m) => !m.mao);
  }
  larga() {
    for (const m of this.m) this.tira(m);
    this.m = [];
    this.g1 = null;
    if (this.v && !this.v.b && this.g.player.cam.first) this.pitch = this.pitch0;
    this.v = this.light = null;
  }
  gasta() {
    const v = this.v, I = this.g.inv;
    if (v.J.isca) I.take(v.J.isca, 1);
    if (v.J.j === 'broca') I.take('galho', 1);
    if (this.g1) this.tira(this.g1), this.m = this.m.filter((m) => m !== this.g1), this.g1 = null;
  }
  faisca() {
    const g = this.g, P = this.P, i = g.inv.s.findIndex((s) => s?.id === 'pederneira');
    g.parts.sparks(P.x, P.y + 0.1, P.z, rnd(-0.5, 0.5), rnd(-0.5, 0.5), 14);
    g.flashes.push({ x: P.x, y: P.y + 0.15, z: P.z, r: 4, c: [2.4, 1.5, 0.7], t: 0.09, T: 0.09 });
    if (i >= 0) g.inv.use(i, 1);
    bus.emit('faisca', { x: P.x, y: P.y, z: P.z });
  }
  // A chama pegou
  pega() {
    const v = this.v, g = this.g;
    if (!v || v.pega) return;
    v.pega = true;
    if (v.J.j === 'isqueiro') {
      if (v.J.isca) g.inv.take(v.J.isca, 1);
      g.inv.use(v.J.i, 1);
    }
    if (v.b) g.build.light(v.b, true, 0.03);
    else g.equip.acendeu('torch');
    bus.emit('acendeu', { j: v.J.j, k: v.b?.k || 'tocha' });
  }
  update(dt) {
    const g = this.g, cam = g.player.cam, I = g.input, v = this.v, P = this.P;
    this.light = null;
    // Depois de acender a tocha, o olhar volta para onde estava
    if (this.pitch !== null) {
      cam.pitch = damp(cam.pitch, this.pitch, 7, dt);
      if (Math.abs(I.look.x) + Math.abs(I.look.y) > 0.002 || Math.abs(cam.pitch - this.pitch) < 0.01 || !cam.first) this.pitch = null;
    }
    if (!v?.s) return;
    v.mov = Math.hypot(I.move.x, I.move.y) > 0.5 ? v.mov + dt : 0;
    if (v.mov > 0.12) return g.stopAct();
    const s = v.s, an = g.player.anim, C = an.clip, u = clamp(s.loop ? v.t / s.loop : C ? C.t / C.c.T : 1);
    v.t += dt;
    v.k = s.k[0] + (s.k[1] - s.k[0]) * u;
    if (cam.first) cam.pitch = damp(cam.pitch, clamp(Math.atan2(P.y - g.player.ctrl.pos.y - 1.55, 0.72), -1, 0.1), 4.5, dt);
    for (const m of this.m) if (m.mao) m.matrixWorld.copy(m.matrix.copy(m.mao === 'R' ? an.itemM : an.itemL));
    const w = v.t;
    if (s.broca && this.g1) {
      // O graveto acompanha as palmas e gira no ritmo delas
      const a = an.itemM.elements, b = an.itemL.elements;
      _v.set((a[12] + b[12]) / 2 - P.x, (a[13] + b[13]) / 2 - P.y, (a[14] + b[14]) / 2 - P.z).normalize();
      _q.setFromUnitVectors(_y, _v).multiply(_r.setFromAxisAngle(_y, Math.cos(((C?.t || 0) / 0.12) * Math.PI) * 6));
      this.g1.matrixWorld.copy(this.g1.matrix.compose(P, _q, _um));
      if (((v.sm = (v.sm || 0) - dt), v.sm <= 0)) {
        v.sm = 0.96;
        bus.emit('broca', { x: P.x, y: P.y, z: P.z });
      }
    }
    // Fumaça: primeiro um fio, depois mais grossa conforme a brasa se forma
    const f = (s.fuma || 0) * (s.broca || s.sol ? u * u : 1);
    if (f > 0.04 && Math.random() < dt * 26 * f) g.parts.spawn(P.x + rnd(-0.02, 0.02), P.y + 0.03, P.z + rnd(-0.02, 0.02), rnd(-0.05, 0.05), rnd(0.35, 0.6), rnd(-0.05, 0.05), FIO);
    if (s.brasa || (s.broca && u > 0.7)) {
      // Brasa: acende um pouco mais a cada sopro
      const e = s.brasa ? 0.35 + 0.65 * u : (u - 0.7) * 1.1, n = 0.8 + 0.2 * Math.sin(g.t * 17);
      g.flames.put(P.x, P.y + 0.005, P.z, 0.05 + 0.10 * e, 0.03 + 0.12 * e * e, { k: 0.25 + 0.75 * e, seed: 0.3, wind: 0.2 });
      this.light = { x: P.x, y: P.y + 0.12, z: P.z, r: 5, c: [3.2 * e * n, 1 * e * n, 0.2 * e * n] };
      if (s.brasa && Math.random() < dt * 9 * u) g.parts.spawn(P.x, P.y + 0.04, P.z, rnd(-0.15, 0.15), rnd(0.4, 0.9), rnd(-0.15, 0.15), FX.ember);
    }
    // O ponto de sol na isca: branco, e cada vez mais firme
    if (s.sol && w > 0.5) {
      const e = clamp((w - 0.5) * 1.4) * (0.85 + 0.15 * Math.sin(g.t * 7));
      g.flames.put(P.x, P.y + 0.012, P.z, 0.018 + 0.02 * u, 0.016 + 0.05 * u * u, { k: 0.5 + 0.5 * e, seed: 0.2, wind: 0.1 });
      this.light = { x: P.x, y: P.y + 0.08, z: P.z, r: 1.6, c: [3 * e, 2.6 * e, 1.7 * e] };
    }
    // Chaminha do isqueiro, ou o tufo em brasa levado até a tocha
    const M = s.chama === 'L' ? an.itemL : an.itemM;
    if ((s.chama && w > 0.32) || s.tufo) {
      _v.set(0, s.chama ? 0.055 : 0.02, s.chama ? 0.004 : 0).applyMatrix4(M);
      g.flames.put(_v.x, _v.y, _v.z, s.chama ? 0.022 : 0.10, s.chama ? 0.05 : 0.17, { k: 1, seed: 0.6, wind: 0.15 });
      this.light = { x: _v.x, y: _v.y + 0.05, z: _v.z, r: 6, c: [2.2, 0.95, 0.3] };
    }
    if (s.chama && !v.clic && w > 0.26) {
      v.clic = true;
      bus.emit('isqueiro', { x: g.player.ctrl.pos.x, y: g.player.ctrl.pos.y + 1, z: g.player.ctrl.pos.z });
    }
    if (s.loop && v.t >= s.loop) this.passo();
  }
}
const _v = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _y = new Vector3(0, 1, 0), _z = new Vector3(0, 0, 1), _um = new Vector3(1, 1, 1);
