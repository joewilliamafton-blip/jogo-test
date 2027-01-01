// Na beira da água: empurrar o barco da areia até ele boiar, entrar, subir no convés, âncora, e sair pelo lado mais raso.
import { Vector3 } from 'three';
import { GROUP } from '../physics/physics-world.js';
import { clamp, damp } from '../utils/math.js';
import { bus } from '../utils/events.js';
import { nivel, fundura, rumoDaAgua, lancaAncora, recolheAncora } from './water.js';

const _a = new Vector3(), _p = new Vector3(), _f = new Vector3(), ATRAS = 0.36;
// Convés da jangada: lugares livres para pisar ao subir [x, z] e, com ela virada, por onde se cai na água
const LIVRES = [[-0.55, -0.25], [-0.55, 0.45], [-0.5, -1.15], [0, -0.75], [0, 2.05], [0.55, -0.55], [0.6, 0.72], [-0.6, 0.9]];
const BORDAS = [[1.6, 0, 0], [-1.6, 0, 0], [0, 0, -3.2]];

export class Beira {
  constructor(V) {
    this.V = V;
    this.g = V.g;
    this.e = null; // barco que está sendo empurrado: { v, s, a, vel, k, t… }
    this.maos = { L: new Array(9).fill(0), R: new Array(9).fill(0), f: 0.3, k: 0, peso: 2 };
  }
  // Ponto do casco mais perto de alguém
  casco(v, p, r) {
    const E = v.E, l = v.local(p, _a), w = v.pt(clamp(l.x, -E.boca, E.boca) * 0.7, 0.35, clamp(l.z, 0.25 - E.ponta, E.ponta - 0.25), _a);
    return { x: w.x, y: w.y, z: w.z, r };
  }
  raso(v, a = 0.07) {
    return fundura(this.g, v.pos.x, v.pos.z) < v.E.casco.calado + a;
  }
  ofertas(v, p, add) {
    const g = this.g, E = v.E, c = g.player.ctrl, aqui = { x: p.x, y: p.y + 1, z: p.z, any: true }, N = E.curto.toLowerCase();
    if (this.e?.v === v) return void add({ ...aqui, text: 'Parar de empurrar', pr: 3, fn: () => this.solta() });
    if (E.conves && c.grounded && c.ground?.info?.v === v) {
      // Em cima dela o que vale é a distância: ninguém precisa mirar o leme nem a âncora
      const l = v.local(p, _a), A = E.ancora, dl = Math.hypot(l.x - E.entra[0], l.z - E.entra[2]), da = Math.hypot(l.x - A[0], l.z - A[2]);
      if (v.hp > 0 && dl < 1.35) add({ ...aqui, text: E.sobe, pr: 0.6 - dl * 0.3, fn: () => this.V.monta(v) });
      if (da < 1.2) add({ ...aqui, text: v.S.ancora ? 'Recolher a âncora' : 'Jogar a âncora', pr: 0.6 - da * 0.3, fn: () => this.ancora(v) });
      return;
    }
    if (this.raso(v) && !c.swim) {
      const agua = rumoDaAgua(g, v.pos.x, v.pos.z, E.casco.calado + 0.12);
      add({ ...this.casco(v, p, 1.9), text: agua ? `Empurrar ${N} para a água` : `Empurrar ${N}`, pr: 0.2, fn: () => this.empurra(v) });
    } else if (E.conves) add({ ...this.casco(v, p, 2.1), text: `Subir na ${N}`, pr: 0.2, any: c.swim, fn: () => this.sobe(v) });
    else if (v.hp > 0) add({ ...this.casco(v, p, 1.7), text: E.sobe, pr: 0.2, any: c.swim, fn: () => this.V.monta(v) });
  }
  ancora(v) {
    const e = v.S.ancora ? recolheAncora(v) : lancaAncora(v);
    if (e) v.avisa(e);
  }

  // ---- Empurrar ----
  // Um toque basta: dá a volta até a ponta oposta à água, se abaixa com as mãos no casco e vai empurrando até ele boiar
  empurra(v) {
    const g = this.g, c = g.player.ctrl, E = v.E, R = rumoDaAgua(g, v.pos.x, v.pos.z, E.casco.calado + 0.12), a = R ? R.a : c.yaw, d = a - this.V.giro(v), l = v.local(c.pos, _a), lado = l.x < 0 ? -1 : 1, rota = [];
    if (g.busy) return;
    // Barco atravessado: vale a ponta mais perto de quem empurra
    const s = Math.abs(Math.cos(d)) > 0.3 ? -Math.sign(Math.cos(d)) : l.z < 0 ? -1 : 1, z = s * (E.ponta + ATRAS);
    if (l.z * s < E.ponta - 0.2) {
      const x = lado * (E.boca + 0.6);
      if (Math.abs(l.x) < E.boca + 0.35) rota.push([x, l.z]);
      rota.push([x, s * (E.ponta - 0.1)]);
    }
    rota.push([0, z]);
    const vai = () => {
      const q = rota.shift();
      if (!q) return this.agarraCasco(v, s, a, !!R);
      const w = v.pt(q[0], 0, q[1], _p);
      g.achega(w.x, w.z, rota.length ? 0.35 : 0.16, vai);
    };
    vai();
  }
  agarraCasco(v, s, a, agua) {
    const g = this.g, e = (this.e = { v, s, a, agua, vel: 0, k: 0, t: 0, r: 0, som: 0, x: v.pos.x, z: v.pos.z, preso: 0 });
    g.vai = e.vai = { faz: (dt, para) => this.passo(dt, para) };
    g.player.hideItem = true;
    v.fixa(false);
  }
  passo(dt, para) {
    const g = this.g, e = this.e, v = e.v, c = g.player.ctrl, E = v.E;
    if (para || g.busy || c.swim || c.climb || c.stagger > 0 || c.air > 0.3 || v.tomba || !this.V.list.includes(v)) return this.solta();
    e.t += dt;
    if (e.agua && !this.raso(v, 0.11)) {
      // Boiou: um último empurrão
      v.lanca = { a: e.a, t: 0.45, v: e.vel + 0.25 };
      return this.solta();
    }
    if ((e.r -= dt) <= 0) {
      e.r = 0.4;
      const R = rumoDaAgua(g, v.pos.x, v.pos.z, E.casco.calado + 0.12);
      if (R) e.a = R.a;
      // Parado contra pedra ou árvore
      const m = Math.hypot(v.pos.x - e.x, v.pos.z - e.z);
      e.preso = e.k >= 1 && m < 0.05 ? e.preso + 1 : 0;
      e.x = v.pos.x;
      e.z = v.pos.z;
      if (e.preso > 4) {
        this.solta();
        return v.avisa(`Algo segura ${E.fem ? 'a' : 'o'} ${E.curto.toLowerCase()}. Tente por outro lado.`);
      }
    }
    e.k = Math.min(1, e.k + dt / 0.5);
    // A pessoa acompanha a ponta do casco; se fica para trás, ele espera
    const t = v.pt(0, 0, e.s * (E.ponta + ATRAS), _p), dx = t.x - c.pos.x, dz = t.z - c.pos.z, d = Math.hypot(dx, dz), forca = g.surv.tired ? 0.45 : g.surv.spend(E.empurra[1] * dt, 0.5) ? 1 : 0.6;
    if (d > 1.5) return this.solta();
    e.vel = damp(e.vel, e.k < 1 || d > 0.55 ? 0 : E.empurra[0] * forca, 3.5, dt);
    if (e.vel > 0.03) {
      v.fixa(false);
      v.parado = -1;
      v.lanca = { a: e.a, t: 0.08, v: e.vel };
    }
    const wx = v.lv.x + dx * 4, wz = v.lv.z + dz * 4, w = Math.hypot(wx, wz) || 1;
    c.wish.x = wx / w;
    c.wish.z = wz / w;
    c.wish.m = d < 0.04 && e.vel < 0.05 ? 0 : clamp(w / 1.3);
    c.crouch = true;
    c.face = Math.atan2(v.pos.x - c.pos.x, v.pos.z - c.pos.z);
    // Madeira raspando na areia, um arranco de cada vez
    if ((e.som -= dt * (0.4 + e.vel)) <= 0 && e.vel > 0.1) {
      e.som = 0.95;
      v.evento('empurra');
    }
  }
  solta() {
    const g = this.g, e = this.e, P = g.player;
    if (!e) return;
    this.e = null;
    if (g.vai === e.vai) g.vai = null;
    P.hideItem = false;
    P.anim.maos = null;
    P.ctrl.face = null;
    P.ctrl.crouch = false;
  }
  // Depois de o corpo andar: mãos espalmadas na ponta do casco
  segue(dt) {
    const e = this.e;
    if (!e) return;
    const g = this.g, c = g.player.ctrl, M = this.maos, v = e.v, E = v.E, y = c.viewYaw, s = Math.sin(y), k = Math.cos(y), u = e.k * e.k * (3 - 2 * e.k);
    if (g.vai !== e.vai) return this.solta();
    for (const [H, l] of [[M.L, 1], [M.R, -1]]) {
      // Quem empurra olha para o casco: a esquerda dele fica no lado e.s · −1 do barco
      const q = v.pt(-e.s * l * E.empurra[2], E.empurra[3], e.s * (E.ponta - 0.06), _p), dx = q.x - c.view.x, dz = q.z - c.view.z;
      H[0] = dx * k - dz * s;
      H[1] = Math.max(0.30, q.y - c.view.y);
      H[2] = dx * s + dz * k;
      H[3] = -l * 0.70;
      H[4] = 0.60;
      H[5] = 0.25;
      H[6] = 0;
      H[7] = 0.70;
      H[8] = 0.70;
    }
    M.k = damp(M.k, u, 14, dt);
    M.peso = 1.2 + e.vel;
    g.player.anim.maos = M;
  }

  // ---- Subir e sair ----
  // Da água, ou da margem, para o convés: no lugar livre mais perto
  sobe(v) {
    const c = this.g.player.ctrl, E = v.E, l = v.local(c.pos, _a);
    let b = null, d = 1e9;
    for (const q of LIVRES) {
      const e = Math.hypot(q[0] - l.x, q[1] - l.z);
      if (e < d) {
        d = e;
        b = q;
      }
    }
    const o = [b[0], E.conves + 0.03, b[1]], to = v.pt(...o, new Vector3()), h = clamp(to.y - c.pos.y, 0.3, 1.8);
    c.climb = { t: 0, T: 0.42 + h * 0.36, from: c.pos.clone(), to, h, v, o };
    c.vel.set(0, 0, 0);
    c.jumpBuf = 0;
    c.face = null;
    c.yaw = Math.atan2(to.x - c.pos.x, to.z - c.pos.z);
    bus.emit('climb', { h });
    return true;
  }
  // Nadando contra a borda, ou pulando ao lado dela
  agarra() {
    const p = this.g.player.ctrl.pos;
    for (const v of this.V.list) {
      if (!v.E.conves || v.tomba || Math.abs(v.pos.y - p.y) > 2.5) continue;
      const l = v.local(p, _a);
      if (Math.abs(l.x) < v.E.boca + 0.75 && Math.abs(l.z) < v.E.ponta + 0.6) return this.sobe(v);
    }
    return false;
  }
  // Do barco se sai para a areia ou para a água, pelo lado mais raso; da jangada, para o convés
  desembarca(v) {
    const g = this.g, E = v.E, A = E.assento, s = v.pt(A[0], A[1] + 0.6, A[2], _a).clone(), yaw = this.V.giro(v);
    if (E.conves && !v.tomba) for (const [x, , z] of E.saida) {
      const t = v.pt(x, E.conves + 0.03, z, _p);
      if (!g.phys.cast(t.x, t.y + 0.3, t.z, 0, 1, 0, 1.4, GROUP.Q_SOLID)) return { x: t.x, y: t.y, z: t.z, yaw };
    }
    let b = null;
    for (const [x, , z] of E.conves ? BORDAS : E.saida) {
      const t = v.pt(x, 0.4, z, _p), dx = t.x - s.x, dz = t.z - s.z, L = Math.hypot(dx, dz) || 1;
      if (g.phys.cast(s.x, s.y, s.z, dx / L, 0, dz / L, L + 0.3, GROUP.Q_ALL, undefined, undefined, v.rb)) continue;
      const w = nivel(g, t.x, t.z), f = g.phys.floor(t.x, s.y + 1.2, t.z, 5)?.y ?? g.floorY(t.x, t.z), d = w - f, y = d > 1.34 ? w - 1.42 : f, k = Math.max(0, d) + (Math.abs(x) < 0.1 ? 0.25 : 0);
      if (y - v.pos.y > 1.4 || (b && k > b.k - 0.05)) continue;
      b = { k, x: t.x, y: y + 0.02, z: t.z, yaw: yaw + Math.sign(x) * 0.6 };
    }
    return b || { x: s.x, y: Math.max(g.floorY(s.x, s.z), nivel(g, s.x, s.z) - 1.42) + 0.02, z: s.z, yaw };
  }
  // Casco que vem para cima de quem nada: a pessoa escorrega para o lado mais perto
  afasta(v, dt) {
    const c = this.g.player.ctrl, E = v.E;
    if (c.monta || c.climb || c.conves === v || v.tomba) return;
    const l = v.local(c.pos, _a), dx = E.boca + 0.28 - Math.abs(l.x), dz = E.ponta + 0.2 - Math.abs(l.z);
    if (dx <= 0 || dz <= 0 || l.y < -1.75 || l.y > 0.1) return;
    const k = Math.min(dx, dz, 2.6 * dt);
    if (dx < dz) _f.set(l.x < 0 ? -k : k, 0, 0);
    else _f.set(0, 0, l.z < 0 ? -k : k);
    c.pos.add(_f.applyQuaternion(v.G.quaternion).setY(0));
  }
}
