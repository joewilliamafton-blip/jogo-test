// Frota da ilha: cria, guarda e atualiza os veículos, senta o jogador neles e cuida de peças, combustível, carga e conserto.
import { Matrix4, Quaternion, Vector3, Euler } from 'three';
import { bus } from '../utils/events.js';
import { clamp, lerp, angDiff, num, list } from '../utils/math.js';
import { smoothstep } from '../utils/noise.js';
import { GROUP } from '../physics/physics-world.js';
import { ITEMS, BUILDS } from '../systems/items.js';
import { VEIC } from './specs.js';
import { Veiculo, parado } from './vehicle.js';
import { pose } from './poses.js';
import { Empurra } from './handcart.js';
import { nivel, rumoDaAgua } from './water.js';
import { Beira } from './beira.js';
import { asas, embarca, amarraBalao } from './air.js';

// Nome curto com o artigo certo: o jipe, a bicicleta
const oCurto = (E) => `${E.fem ? 'a' : 'o'} ${E.curto.toLowerCase()}`, noCurto = (E) => `${E.fem ? 'na' : 'no'} ${E.curto.toLowerCase()}`;
const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ'), _p = new Vector3(), _a = new Vector3(), _s = new Vector3(), _one = new Vector3(1, 1, 1), _f = new Vector3();
// Quem dirige é animado parado na origem; a matriz do assento leva o corpo pronto até o veículo
const sombra = () => ({ view: new Vector3(), pos: new Vector3(), viewYaw: 0, yaw: 0, grounded: true, swim: false, under: false, speed: 0, vel: new Vector3(), low: false, climb: null, air: 0, inCave: false, normal: new Vector3(0, 1, 0), depth: -9, waterY: -Infinity });

export class Veiculos {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.dono = null; // veículo que o jogador está dirigindo
    this.mao = null; // carrinho que ele empurra a pé
    this.leva = new Empurra(this);
    this.beira = new Beira(this);
    this.n = 0;
    this.M = new Matrix4();
    this.M0 = new Matrix4();
    this.t = 0;
    this.corpo = sombra();
    this.rumo = 0;
    this.luzes = [];
    this.sabe = new Set(); // dicas já mostradas
    this.postos = new Set(); // veículos da ilha que já apareceram neste jogo
    g.phys.pre.push((dt) => {
      const c = g.player.ctrl;
      c.barco = false;
      for (const v of this.list) if (!v.firme && !v.b.off) {
        v.passo(dt);
        if (v.barco && Math.abs(v.pos.x - c.pos.x) < 5 && Math.abs(v.pos.z - c.pos.z) < 5) {
          c.barco = true;
          this.beira.afasta(v, dt);
        }
      }
    });
    // Nadando contra a borda de uma jangada, ou pulando ao lado dela, sobe no convés
    g.player.ctrl.borda = () => this.beira.agarra();
    bus.on('die', () => this.larga());
  }
  // Depois de o corpo andar e antes de ser posado: o que ele leva nas mãos ou empurra vai junto
  segue(dt) {
    this.leva.segue(dt);
    this.beira.segue(dt);
  }
  // O que o jogador está usando, montado ou empurrando
  get usa() {
    return this.dono || this.mao;
  }
  // Solta o que estiver usando, sem conversa
  larga() {
    this.beira.solta();
    if (this.dono) this.desce({ ja: true });
    this.leva.larga({ ja: true });
  }
  cria(k, x, y, z, yaw = 0, o = {}) {
    const v = new Veiculo(this.g, k, { ...o, id: o.id ?? `${k}${++this.n}`, p: [x, y, z], yaw });
    this.list.push(v);
    return v;
  }
  // Altura e inclinação para nascer apoiado nas rodas, no chão ou em cima de uma obra; barco, boiando se houver água
  apoia(k, x, z, yaw, y0) {
    const g = this.g, E = VEIC[k], W = E.contatos, boia = E.casco ? E.casco.calado * (E.massa / (E.massa + E.piloto)) : 0, s = Math.sin(yaw), c = Math.cos(yaw), X = W[0].x, X2 = W[2].x, F = W[0].z, T = W[2].z, at = (a, b) => {
      const px = x + c * a + s * b, pz = z - s * a + c * b, h = g.world.heightAt(px, pz);
      return Math.max(h, y0 === undefined ? -99 : (g.phys.floor(px, y0 + 0.8, pz, 3)?.y ?? -99), boia ? nivel(g, px, pz) - boia : -99);
    }, a = at(X, F), b = at(-X, F), d = at(X2, T), e = at(-X2, T);
    _e.set(-Math.atan2((a + b - d - e) / 2, F - T), yaw, Math.atan2(a + d - b - e, 2 * (X + X2)), 'YXZ');
    _q.setFromEuler(_e);
    const k0 = F / (F - T);
    return { p: [x, ((a + b) / 2) * (1 - k0) + ((d + e) / 2) * k0 + 0.02, z], q: [_q.x, _q.y, _q.z, _q.w] };
  }
  // Põe um veículo de terra no lugar, já inclinado como o chão
  poe(k, x, z, yaw = 0, o = {}) {
    const A = this.apoia(k, x, z, yaw, o.y);
    return this.cria(k, ...A.p, yaw, { ...o, q: A.q });
  }
  // Motivo para não poder montar o veículo aqui, além do espaço livre
  recusa(k, x, y, z, yaw) {
    const E = VEIC[k], g = this.g;
    if (E.tipo !== 'agua') return null;
    const L = g.world.meta.lakes.find((l) => (l.frozen || l.hot) && Math.hypot(x - l.x, z - l.z) < l.r + 16);
    if (L) return L.frozen ? 'O lago está coberto de gelo' : 'A água ferve aqui: estragaria o casco';
    if (!rumoDaAgua(g, x, z, E.casco.calado + 0.12, 9)) return `Monte ${oCurto(E)} na beira da água`;
    _e.set(0, yaw, 0, 'YXZ');
    return _f.set(0, 1, 0).applyQuaternion(_q.set(...this.apoia(k, x, z, yaw, y).q)).y < 0.86 ? 'Inclinado demais: escolha uma beira mais plana' : null;
  }
  remove(v) {
    if (this.usa === v) this.larga();
    this.list.splice(this.list.indexOf(v), 1);
    v.remove();
  }
  perto(x, z, r) {
    let b = null, d = r;
    for (const v of this.list) {
      const e = Math.hypot(v.pos.x - x, v.pos.z - z);
      if (e < d) {
        d = e;
        b = v;
      }
    }
    return b;
  }

  // ---- Subir e descer ----
  monta(v, ja) {
    const g = this.g, P = g.player, c = P.ctrl;
    if (this.usa || g.dead || g.cine) return false;
    if (v.tomba) return v.avisa(v.barco ? 'Está de casco para cima. Desvire primeiro.' : 'Está tombado. Desvire primeiro.');
    if (v.hp <= 0 && !v.E.motor) return v.avisa(`${v.E.nome} está ${v.E.fem ? 'quebrada' : 'quebrado'}. Conserte antes de usar.`);
    g.stand();
    g.stopAct();
    if (g.build.mode) g.build.cancel();
    if (g.combat.blocking) g.combat.unblock();
    g.bow.desiste();
    P.watch.baixa?.();
    this.M0.copy(P.anim.rootM);
    this.dono = v;
    v.dono = g;
    v.meu = 1;
    this.t = ja ? 1 : 0;
    this.livre = 0;
    P.hideItem = true;
    c.monta = v;
    c.col.setEnabled(false);
    c.climb = c.dash = c.step = null;
    c.crouch = c.sprint = false;
    c.vel.set(0, 0, 0);
    v.pesa(true);
    v.gonzo?.setEnabled(true);
    v.acorda();
    if (v.E.tipo === 'ar') embarca(v);
    v.e = parado();
    P.anim.setPose(pose(v));
    P.anim.poseK = ja ? 1 : Math.max(P.anim.poseK, 0.12);
    this.rumo = this.giro(v);
    P.cam.free = 0;
    if (P.cam.first) P.cam.pitch = v.E.cam.olho ?? -0.1;
    bus.emit('monta', { v, k: v.k });
    if (v.E.motor && !v.S.liga) v.liga();
    return true;
  }
  // o: { ja: sem procurar lugar com calma, cai: foi arremessado }
  desce(o = {}) {
    const v = this.dono, g = this.g;
    if (!v) return false;
    const P = g.player, c = P.ctrl, vel = v.rb.linvel(), sp = Math.hypot(vel.x, vel.y, vel.z);
    if (!o.ja && !o.cai && sp > 9 && (v.E.tipo === 'terra' || (v.E.motor && !v.noAlto))) return v.avisa('Rápido demais para descer. Freie primeiro.');
    if (!o.ja && !o.cai && v.noAlto) return v.avisa(v.E.comando === 'balao' ? 'Alto demais para sair. Deixe esfriar e pouse primeiro.' : 'Alto demais para sair. Pouse primeiro.');
    const q = v.barco ? this.beira.desembarca(v) : this.saida(v, o);
    this.dono = null;
    v.dono = null;
    v.gonzo?.setEnabled(false);
    v.pesa(false);
    v.e = parado(true);
    v.S.vela = false;
    v.parado = 0;
    if (v.S.liga) v.apaga();
    if (v.E.tipo === 'ar') asas(v, 0);
    P.hideItem = false;
    c.monta = null;
    c.col.setEnabled(true);
    P.anim.setPose(null);
    P.anim.poseK = 0;
    c.teleport(q.x, q.y, q.z, q.yaw);
    if (sp > 1.5) c.vel.set(vel.x * 0.5, Math.min(3, vel.y * 0.5 + (o.cai ? 2 : 0)), vel.z * 0.5);
    c.face = null;
    P.anim.plant(c, true);
    if (o.cai) c.knock(vel.x / (sp || 1), vel.z / (sp || 1), Math.min(4, sp * 0.4), 2);
    bus.emit('desmonta', { v, k: v.k, cai: !!o.cai });
    return true;
  }
  // Lugar livre ao lado para pisar; sem nenhum, fica em cima do próprio veículo
  saida(v, o) {
    const g = this.g, A = v.E.assento, s = v.pt(A[0], A[1] + 0.75, A[2], _a).clone(), yaw = this.giro(v);
    for (const [x, , z] of v.E.saida) {
      const t = v.pt(x, 0.4, z, _p), dx = t.x - s.x, dz = t.z - s.z, L = Math.hypot(dx, dz) || 1;
      const h = g.phys.cast(s.x, s.y + 0.15, s.z, dx / L, 0, dz / L, L + 0.3, GROUP.Q_ALL, undefined, undefined, v.rb);
      if (h) continue;
      // Na água funda, sai nadando na superfície
      const f = g.phys.floor(t.x, s.y + 1.2, t.z, 4.2), y = Math.max(f ? f.y : g.world.heightAt(t.x, t.z), nivel(g, t.x, t.z) - 1.3);
      if (Math.abs(y - v.pos.y) > 1.9 && !o.ja) continue;
      if (g.phys.cast(t.x, y + 0.35, t.z, 0, 1, 0, 1.45, GROUP.Q_SOLID)) continue;
      return { x: t.x, y: y + 0.03, z: t.z, yaw: yaw + (Math.abs(x) > 0.1 ? Math.sign(x) * 0.6 : 0) };
    }
    return { x: s.x, y: Math.max(v.pos.y + A[1] + 1.0, g.world.heightAt(s.x, s.z) + 0.1), z: s.z, yaw };
  }
  giro(v) {
    _f.set(0, 0, 1).applyQuaternion(v.G.quaternion);
    return Math.atan2(_f.x, _f.z);
  }

  // ---- Comando ----
  controla(I, dt) {
    const g = this.g, v = this.dono, P = I.press, H = I.held, e = v.e, E = v.E, x = clamp(I.move.x, -1, 1), y = clamp(I.move.y, -1, 1), toque = I.lastTouch;
    if (P.interact) {
      this.desce();
      return;
    }
    e.vira = -x * (Math.abs(x) < 0.06 ? 0 : 1);
    if (E.tipo === 'ar') this.pilota(v, I, x, y);
    else if (E.motor && E.tipo === 'terra') {
      // Acelerador no botão (toque) ou no direcional; ré e freio no mesmo lugar
      const f = toque ? (H.attack ? 1 : Math.max(0, y) > 0.35 ? (y - 0.35) / 0.65 : 0) : Math.max(0, y), t = toque ? (H.block ? 1 : y < -0.45 ? (-y - 0.45) / 0.55 : 0) : Math.max(0, -y);
      const vf = v.S.v;
      e.mao = !!H.jump;
      if (t > 0 && vf > 0.9) {
        e.freio = t;
        e.acel = 0;
      } else if (f > 0 && vf < -0.9) {
        e.freio = f;
        e.acel = 0;
      } else {
        e.freio = 0;
        e.acel = f - t;
      }
      if (P.use) {
        v.S.farol = !v.S.farol;
        v.evento('farol', { on: v.S.farol });
      }
      if (P.dodge) v.evento('buzina');
      if (Math.abs(e.acel) > 0.1 && !v.S.liga && v.S.gas > 0 && v.hp > 0 && !v.falta) v.liga();
    } else if (E.comando) {
      const rema = E.comando === 'remo', tras = y < -0.4 || (rema && !!H.block);
      e.mao = false;
      e.acel = 0;
      e.re = tras && v.S.v < 0.4;
      e.freio = (H.block && !rema) || (tras && !e.re) ? 1 : 0;
      if (E.comando === 'pedal') {
        // Direcional pedala; o botão de ação ou a corrida força
        e.forte = !!H.attack || !!H.sprint;
        e.acel = e.forte ? 1 : Math.max(0, y);
        if (P.dodge) {
          v.evento('campainha');
          g.wild?.noise(v.pos.x, v.pos.z, 24, 1);
        }
      } else if (E.comando === 'vela') {
        if (P.attack) {
          v.S.vela = !v.S.vela;
          v.evento('vela', { on: v.S.vela });
        }
        if (H.jump) e.freio = 1;
        // Sem vento que chegue, os pés ajudam a sair do lugar
        e.chuta = y > 0.4 && v.S.v < 1.7;
      } else if (E.comando === 'remo') {
        // O direcional rema; o botão de ação ou a corrida força; para trás, segura a água e depois rema de ré
        e.forte = !!H.attack || !!H.sprint;
        e.acel = tras ? 0 : e.forte ? 1 : Math.max(0, y);
        if (H.jump) e.freio = 1;
      } else if (E.comando === 'jangada') {
        if (P.attack) {
          v.S.vela = !v.S.vela;
          v.evento('vela', { on: v.S.vela });
        }
        if (P.use) this.beira.ancora(v);
        // Para a frente e para trás balança o remo de popa; frear solta a corda da vela
        e.acel = Math.abs(y) > 0.4 ? Math.sign(y) : 0;
        e.re = false;
        e.freio = H.block ? 1 : 0;
      } else e.chuta = !!H.attack || (toque ? y > 0.7 : y > 0.3);
      if (E.pula && P.jump) e.pula = true;
    } else if (E.tipo === 'terra') {
      e.acel = 0;
      e.chuta = !!H.attack || (toque ? y > 0.7 : y > 0.3);
      e.freio = H.block || H.jump || y < -0.4 ? 1 : 0;
      e.mao = false;
      if (P.dodge && v.S.v < 0.6) v.rb.applyImpulse(_a.set(0, 0, -1).applyQuaternion(v.G.quaternion).multiplyScalar(v.massa * 1.4), true);
    }
  }
  // Quem voa: o direcional inclina e escolhe a velocidade; os botões mudam em cada aeronave
  pilota(v, I, x, y) {
    const P = I.press, H = I.held, e = v.e, k = v.E.comando;
    e.acel = Math.abs(y) < 0.08 ? 0 : y;
    e.forte = !!H.attack || !!H.sprint;
    e.freio = H.block ? 1 : 0;
    e.mao = false;
    if (k === 'planador' && P.jump) e.pula = true;
    if (k === 'balao') {
      // Um empurrão para onde se olha, e a corda que amarra no chão
      e.vira = 0;
      e.acel = clamp(Math.hypot(x, y));
      if (e.acel > 0.1) v.S.mira = this.g.player.cam.yaw + Math.PI + Math.atan2(-x, y);
      if (P.use) amarraBalao(v);
    }
    if (k === 'ultraleve') {
      e.sobe = -e.acel;
      e.acel = 0;
      if (v.S.gas > 0 && !v.S.liga && P.attack && v.hp > 0 && !v.falta) v.liga();
    }
  }
  solta() {
    const v = this.dono;
    if (!v) return;
    v.e.acel = v.e.sobe = 0;
    v.e.vira = 0;
    v.e.chuta = v.e.forte = v.e.pula = v.e.re = false;
    v.e.freio = v.E.tipo === 'terra' ? 0.35 : 0;
  }

  // ---- Quadro: roda entre a física e o personagem ----
  frame(dt) {
    const g = this.g, c = g.player.ctrl;
    for (const v of this.list) v.frame(dt, this.usa === v ? 0 : Math.hypot(v.pos.x - c.pos.x, v.pos.z - c.pos.z));
    this.farois();
    const v = this.dono;
    if (!v) return;
    this.t = Math.min(1, this.t + dt / (v.E.pulo ? 0.8 : 0.5));
    const G = v.G, u = smoothstep(0, 1, this.t);
    pose(v);
    const A = v.lugar || v.E.assento; // pendurado na asa, o corpo se desloca para comandar
    // Assento: acompanha a inclinação inteira do veículo
    this.M.compose(G.position, G.quaternion, _one).multiply(_mt.makeTranslation(A[0], A[1], A[2]));
    if (v.giroP) this.M.multiply(_mt.makeRotationY(v.giroP)); // no cesto, a pessoa se vira para onde olha
    if (u < 1) {
      this.M0.decompose(_p, _q, _s);
      this.M.decompose(_a, _q2, _s);
      _p.lerp(_a, u);
      _p.y += Math.sin(u * Math.PI) * (v.E.pulo ?? 0.22);
      this.M.compose(_p, _q.slerp(_q2, u), _one);
    }
    const yaw = this.giro(v), l = v.rb.linvel();
    _p.setFromMatrixPosition(this.M);
    c.prev.copy(_p);
    c.pos.copy(_p);
    c.view.copy(_p);
    c.vel.set(l.x, l.y, l.z);
    c.speed = 0;
    c.yaw = c.yaw0 = c.viewYaw = yaw + (v.giroP || 0);
    c.grounded = true;
    c.swim = c.under = c.low = false;
    c.depth = -9;
    c.air = 0;
    c.off = 0;
    // A câmera gira junto com o veículo e, sem ninguém mexer nela, volta para trás dele
    const cam = g.player.cam, dy = angDiff(this.rumo, yaw);
    this.rumo = yaw;
    cam.yaw += dy;
    this.livre = cam.free > 0.84 ? 1.4 : Math.max(0, this.livre - dt);
    if (!this.livre && Math.abs(v.S.v) > 1.2 && !v.E.balao) {
      const alvo = yaw + Math.PI + (v.S.v < -1.2 && !cam.first ? Math.PI : 0), k = 1 - Math.exp(-(cam.first ? 3.4 : 2.2) * dt);
      cam.yaw += angDiff(cam.yaw, alvo) * k;
      cam.pitch = lerp(cam.pitch, cam.first ? (v.E.cam.olho ?? -0.1) : -0.2, k * 0.7);
    }
    this.corpo.vel.set(0, 0, 0);
  }
  // Faróis acesos: uma luz logo à frente e outra mais longe, para o clarão se espalhar no chão
  farois() {
    const L = this.luzes, g = this.g, c = g.player.ctrl.pos;
    L.length = 0;
    for (const v of this.list) {
      if (v.E.balao && v.S.fogo > 0.03 && Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < 90) {
        const p = v.pt(0, 2.95, 0, _p), k = v.S.fogo * (0.86 + 0.14 * Math.sin(g.t * 13 + Math.sin(g.t * 7.3) * 2));
        L.push({ x: p.x, y: p.y, z: p.z, r: 15, c: [3.4 * k, 1.62 * k, 0.58 * k] });
      }
      if (!v.E.farol || !v.aceso || Math.hypot(v.pos.x - c.x, v.pos.z - c.z) > 60) continue;
      for (const [z, y, r, k] of v.E.farol) {
        const p = v.pt(0, 0.9, z, _p), s = p.y - g.floorY(p.x, p.z);
        // Rente à subida ou à parede a luz não entra no chão
        L.push({ x: p.x, y: p.y + (s < 0.7 ? 0.7 - s : 0) + y, z: p.z, r, c: [1.0 * k, 0.86 * k, 0.62 * k] });
      }
    }
  }
  // Bicho na frente leva a pancada; o veículo perde embalo conforme o peso de cada um
  atropela(v, dt) {
    const g = this.g, l = v.lv, sp = Math.hypot(l.x, l.z);
    v.semB = Math.max(0, (v.semB || 0) - dt);
    if (sp < 0.3 || v.semB > 0) return;
    const c = v.meia ??= v.E.toca ? { c: new Vector3(...v.E.toca[0]), h: new Vector3(...v.E.toca[1]) } : g.build.patio.caixa(v.k);
    for (const a of g.wild?.active || []) {
      if (a.st === 'dead' || Math.abs(a.y - v.pos.y) > 2) continue;
      _a.set(a.x - v.pos.x, 0, a.z - v.pos.z).applyQuaternion(_q.copy(v.G.quaternion).invert());
      const R = (a.D.r || 0.3) * (a.scale || 1);
      if (Math.abs(_a.x - c.c.x) > c.h.x + R || Math.abs(_a.z - c.c.z) > c.h.z + R) continue;
      if (sp < 2.6) {
        // Devagar só empurra, e o bicho sai da frente
        a.kx = l.x * 1.3;
        a.kz = l.z * 1.3;
        v.semB = 0.12;
        g.wild.noise(v.pos.x, v.pos.z, 9, 0.8);
        break;
      }
      v.semB = 0.5;
      const pesado = v.E.massa > 300, f = (sp - 1.8) * (pesado ? 13 : 4.5);
      g.wild.hit(a, f, v.pos.x, v.pos.z, { heavy: true, kind: 'veiculo' });
      const k = pesado ? 0.12 : 0.45;
      v.rb.applyImpulse({ x: -l.x * v.massa * k, y: 0, z: -l.z * v.massa * k }, true);
      v.bateu = 0.4;
      v.machuca((sp - 2) * (pesado ? 3 : 5), 'bicho');
      v.evento('batida', { f: sp * 0.7, mole: 1 });
      if (v.dono) g.player.cam.shake(clamp(sp / 14, 0.15, 0.7));
      break;
    }
  }
  // Depois que o corpo foi posto na pose, leva tudo para o assento
  assenta(an) {
    an.rootM.premultiply(this.M);
    an.itemM.premultiply(this.M);
    an.itemL.premultiply(this.M);
  }
  get camera() {
    const v = this.dono;
    if (!v) return null;
    _e.setFromQuaternion(v.G.quaternion);
    return { v, alt: v.E.cam.alt, dist: v.E.cam.dist, rola: _e.z, sobe: -_e.x, vel: Math.abs(v.S.v), centro: v.pt(0, v.E.cam.alt, v.E.cam.z ?? -0.1, _c) };
  }

  // ---- Oferta de ações em volta ----
  provide(p, add) {
    const g = this.g;
    if (this.usa) return;
    for (const v of this.list) {
      const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
      if (d > 6) continue;
      const E = v.E, em = (q) => {
        const w = v.pt(q[0], q[1], q[2], _a);
        return { x: w.x, y: w.y, z: w.z, r: q[3] };
      };
      const N = E.curto.toLowerCase();
      if (v.imerso > (E.tipo === 'ar' ? 0.06 : 0.4) && !v.barco) {
        const tem = g.inv.count('corda') > 0;
        add({ ...em([0, 0.6, 0, 3.4]), y: p.y + 0.8, text: `Rebocar ${N} para a margem`, item: 'corda', off: tem ? '' : 'Precisa de 1 corda para rebocar', pr: 0.35, any: true, fn: () => this.reboca(v) });
        continue;
      }
      if (v.tomba) {
        add({ ...(v.barco ? this.beira.casco(v, p, 2.2) : em([0, 0.3, 0, 2.8])), text: `Desvirar ${N}`, pr: 0.3, fn: () => this.desvira(v) });
        continue;
      }
      if (v.meu && !v.velho && BUILDS[v.k] && g.held?.tool?.kind === 'hammer') add({ ...em([0, 0.4, 0, 2.2]), text: `Desmontar ${N}`, key: 'use', pr: 0.3, item: 'martelo', fn: () => this.desmancha(v) });
      if (v.falta) {
        const tem = Object.keys(E.pecas).find((k) => (v.pe[k] || 0) < E.pecas[k].n && g.inv.count(k) > 0);
        add({ ...em(E.capo), text: tem ? E.pecas[tem].faz || `Instalar ${ITEMS[tem].name.toLowerCase()}` : `Consertar ${oCurto(E)} (faltam ${v.falta} peças)`, item: tem, pr: 0.25, fn: () => this.instala(v, tem) });
      } else if (v.hp < E.hp * 0.75) add({ ...em(E.capo || [0, 0.3, 0.8, 1.6]), text: v.hp <= 0 ? `Consertar ${E.curto.toLowerCase()}` : `Reparar (${Math.round((v.hp / E.hp) * 100)}%)`, pr: 0.12, fn: () => this.repara(v) });
      if (v.barco) this.beira.ofertas(v, p, add);
      else if (E.comando === 'mao') v.hp > 0 && add({ ...em(E.entra), text: `Pegar ${oCurto(E)}`, pr: 0.2, fn: () => this.leva.chega(v) });
      else if (!v.falta && (v.hp > 0 || E.motor)) add({ ...em(E.entra), text: E.sobe || (E.motor ? `Dirigir ${oCurto(E)}` : `${E.em ? 'Subir' : 'Sentar'} ${noCurto(E)}`), pr: 0.2, fn: () => this.monta(v) });
      if (E.motor && E.bocal && v.S.gas < E.motor.tanque - 1 && !v.falta) {
        const tem = g.inv.count('gasolina') > 0;
        add({ ...em(E.bocal), text: tem ? 'Abastecer' : `Tanque: ${Math.round(v.S.gas)} L`, item: tem ? 'gasolina' : undefined, off: tem ? '' : 'Precisa de um galão de combustível', pr: 0.05, fn: () => this.abastece(v) });
      }
      if (v.inv) add({ ...em(E.mala || [0, 0.5, -0.6, 1.3]), text: 'Abrir a bagagem', pr: E.mala ? 0.16 : -0.05, key: E.mala ? E.mala[4] : 'use', fn: () => this.abre(v) });
      if (E.leva) add({ ...em([0, 0.25, 0, 1.6]), text: `Guardar ${E.curto.toLowerCase()} na mochila`, key: 'use', item: E.leva, pr: 0, fn: () => this.pega(v) });
    }
  }
  abre(v) {
    bus.emit('open', { menu: 'box', box: { inv: v.inv, name: `Bagagem: ${v.E.curto.toLowerCase()}`, x: v.pos.x, y: v.pos.y, z: v.pos.z } });
  }
  pega(v) {
    const g = this.g;
    if (v.inv?.s.some(Boolean)) return v.avisa('Esvazie a bagagem antes de guardar');
    g.act('forage', { faceYaw: Math.atan2(v.pos.x - g.player.ctrl.pos.x, v.pos.z - g.player.ctrl.pos.z), hit: () => {
      if (!this.list.includes(v)) return;
      if (g.inv.add(v.E.leva, 1, { d: Math.max(1, Math.round((v.hp / v.E.hp) * 100)) })) return v.avisa('Não cabe na mochila: pesa demais ou falta espaço');
      this.remove(v);
    } });
  }
  // Desfaz com o martelo: volta metade do material
  desmancha(v) {
    const g = this.g;
    if (v.inv?.s.some(Boolean)) return v.avisa('Esvazie a bagagem antes de desmontar');
    g.act('build', { faceYaw: Math.atan2(v.pos.x - g.player.ctrl.pos.x, v.pos.z - g.player.ctrl.pos.z), hit: () => {
      if (!this.list.includes(v)) return;
      const { x, y, z } = v.pos, L = BUILDS[v.k].need.map(([id, n]) => [id.split('|')[0], Math.floor(n / 2)]).filter(([, n]) => n > 0);
      this.remove(v);
      g.drops.scatter(L, x, y + 0.4, z, 0.5, 1.4);
      bus.emit('dismantle', { x, y, z, k: v.k });
    } });
  }
  // Puxa do fundo até o último lugar seco por onde passou
  reboca(v) {
    const g = this.g;
    if (!g.inv.count('corda')) return;
    g.inv.take('corda', 1);
    const s = v.seco || this.margem(v.pos.x, v.pos.z);
    if (!s) return v.avisa('Não há margem por perto');
    const A = this.apoia(v.k, s[0], s[1], s[2]);
    v.fixa(false);
    v.b.place(A.p, A.q);
    v.lv.set(0, 0, 0);
    v.bateu = 1;
    v.parado = 0;
    v.imerso = 0;
    v.evento('reboca');
    v.avisa(`${v.E.nome} está de volta à margem`, 'good');
  }
  // Chão seco mais perto de um ponto
  margem(x, z) {
    const w = this.g.world;
    for (let r = 3; r < 90; r += 3) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r;
      if (w.waterLevel(X, Z) < w.heightAt(X, Z) - 0.1 && w.slopeAt(X, Z) < 0.35 && w.heightAt(X, Z) > 0.3) return [X, Z, a];
    }
    return null;
  }
  desvira(v) {
    const g = this.g;
    g.act('empurra', { faceYaw: Math.atan2(v.pos.x - g.player.ctrl.pos.x, v.pos.z - g.player.ctrl.pos.z), hit: () => this.list.includes(v) && this.endireita(v) });
  }
  endireita(v) {
    const g = this.g;
    v.fixa(false);
    v.parado = -1;
    const yaw = this.giro(v), y = g.world.heightAt(v.pos.x, v.pos.z), A = this.apoia(v.k, v.pos.x, v.pos.z, yaw, v.pos.y);
    v.b.place([v.pos.x, v.barco ? A.p[1] + 0.12 : Math.max(v.pos.y, y) + 0.45, v.pos.z], A.q);
    v.flut = null;
    v.lv.set(0, 0, 0);
    v.bateu = 0.6;
    v.tomba = false;
    v.evento('desvira');
  }
  instala(v, k) {
    const g = this.g;
    if (!k) return v.avisa(`Faltam peças: ${v.lista()}`);
    g.act('monta', { aimY: v.pos.y + 0.9, hit: () => {
      if (!g.inv.take(k, 1)) return;
      v.pe[k] = (v.pe[k] || 0) + 1;
      v.evento('peca', { peca: k });
      const falta = v.falta;
      if (!falta) {
        v.velho = false;
        v.hp = v.E.hp;
      }
      v.redesenha();
      const E = v.E, pronto = `${E.nome} ${E.fem ? 'pronta' : 'pronto'} para ${{ agua: 'navegar', ar: 'voar' }[E.tipo] || 'rodar'}!`;
      bus.emit('toast', { t: falta ? `${E.pecas[k].nome} no lugar. Faltam: ${v.lista()}` : pronto, k: 'good' });
      if (!falta) bus.emit('veiculoPronto', { k: v.k });
    } });
  }
  repara(v) {
    const g = this.g, L = (v.E.conserto || (v.E.motor ? 'lingote' : 'corda')).split('|'), id = L.find((q) => g.inv.count(q)) || L[0];
    if (!g.inv.count(id)) return v.avisa(`Precisa de 1 × ${L.map((q) => ITEMS[q].name.toLowerCase()).join(' ou ')}`);
    g.act('monta', { aimY: v.pos.y + 0.6, hit: () => {
      if (!g.inv.take(id, 1)) return;
      v.hp = Math.min(v.E.hp, Math.max(0, v.hp) + v.E.hp * 0.4);
      if (v.hp > v.E.hp * 0.5 && v.velho && !v.falta) {
        v.velho = false;
        v.redesenha();
      }
      v.evento('conserta');
    } });
  }
  abastece(v) {
    const g = this.g;
    if (!g.inv.count('gasolina')) return v.avisa('Precisa de um galão de combustível');
    g.act('monta', { aimY: v.pos.y + 0.8, hit: () => {
      if (!g.inv.take('gasolina', 1)) return;
      v.S.gas = Math.min(v.E.motor.tanque, v.S.gas + 5);
      v.evento('abastece');
      bus.emit('toast', { t: `Tanque: ${Math.round(v.S.gas)} de ${v.E.motor.tanque} litros`, k: 'good' });
    } });
  }

  // ---- Salvar ----
  save() {
    return { n: this.n, l: this.list.map((v) => v.save()), m: this.dono?.id, pl: [...this.postos], di: [...this.sabe] };
  }
  load(d) {
    this.larga();
    for (const v of [...this.list]) this.remove(v);
    this.n = num(d?.n, 0, 0, 1e6);
    this.postos = new Set(list(d?.pl).filter((k) => typeof k === 'string'));
    this.sabe = new Set(list(d?.di).filter((k) => typeof k === 'string'));
    this.retoma = typeof d?.m === 'string' ? d.m : null;
    for (const s of Array.isArray(d?.l) ? d.l : []) {
      if (!VEIC[s?.k] || !Array.isArray(s.p) || s.p.length !== 3 || !s.p.every(Number.isFinite)) continue;
      const q = Array.isArray(s.q) && s.q.length === 4 && s.q.every(Number.isFinite) ? s.q : [0, 0, 0, 1];
      this.cria(s.k, ...s.p, 0, { id: s.id, q, vela: !!s.ve, hp: num(s.hp, VEIC[s.k].hp, 0, VEIC[s.k].hp), gas: num(s.gas, 0, 0, 200), gasA: num(s.ga, 0, 0, 1), quente: num(s.qu, 0, 0, 1), pe: s.pe && typeof s.pe === 'object' ? s.pe : undefined, velho: !!s.velho, farol: !!s.farol, km: num(s.km, 0, 0, 1e9), rec: num(s.rec, 0, 0, 1e6), ancora: list(s.an).length === 3 && s.an.every(Number.isFinite) ? s.an : null, c: s.c, meu: s.me ? 1 : 0, visto: s.vi ? 1 : 0, vel: list(s.vl).length === 3 && s.vl.every(Number.isFinite) ? s.vl : null });
    }
    this.planta();
  }
  // Jogo salvo ao volante volta ao volante, na mesma velocidade
  continua() {
    const v = this.retoma && this.list.find((q) => q.id === this.retoma);
    this.retoma = null;
    if (!v || !this.monta(v, true)) return;
    if (v.vel0) v.rb.setLinvel({ x: v.vel0[0], y: v.vel0[1], z: v.vel0[2] }, true), v.lv.set(...v.vel0);
    v.vel0 = null;
    this.frame(0);
    this.g.player.cam.snap(this.g.player.ctrl);
  }
  // Veículos que a ilha já tem: aparecem uma vez, mesmo num jogo salvo antes de existirem
  planta() {
    for (const [id, k, x, z, yaw, o] of DA_ILHA) {
      if (this.postos.has(id)) continue;
      this.postos.add(id);
      this.poe(k, x, z, yaw, { id, ...o });
    }
  }
}
// Abandonados na ilha: [id, tipo, x, z, giro, estado]
const DA_ILHA = [
  ['jipe1', 'jipe', -439.4, 335.5, 2.15, { velho: true, hp: 900, pe: {} }],
  ['ultra1', 'ultraleve', 618.6, -257.2, 1.64, { velho: true, hp: 210, pe: {} }],
];
const _mt = new Matrix4(), _q2 = new Quaternion(), _c = new Vector3();
