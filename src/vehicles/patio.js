// Pátio: escolher o lugar e pôr um veículo no mundo, montado com material ou tirado das costas. A prévia já assenta na inclinação do chão.
import { Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { ORDER } from '../render/order.js';
import { BUILDS } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { clamp, rnd } from '../utils/math.js';
import { VEIC } from './specs.js';
import { malha } from './models.js';

const MAX = 14, _p = new Vector3(), _u = new Vector3(), _um = new Vector3(1, 1, 1);
// O que não impede: chão, gente e objeto solto pequeno
const PASSA = new Set(['terrain', 'player', undefined]);

export class Patio {
  constructor(g, C) {
    this.g = g;
    this.C = C;
  }
  // Meia medida e centro do veículo inteiro
  caixa(k) {
    const T = VEIC[k].tamanho;
    if (T) return { c: new Vector3(...T[0]), h: new Vector3(...T[1]) };
    const geo = malha(k, 'inteiro');
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox;
    return { h: b.getSize(new Vector3()).multiplyScalar(0.5), c: b.getCenter(new Vector3()) };
  }
  // de: casa da mochila com o veículo carregado. Sem ela, gasta o material
  start(k, de = null) {
    const C = this.C, m = new Mesh(malha(k, 'inteiro'), C.ghostMat);
    C.cancel(true);
    m.matrixAutoUpdate = m.frustumCulled = false;
    m.renderOrder = ORDER.PREVIA;
    this.g.scene.add(m);
    C.mode = { k, veic: VEIC[k], de, rot: 0, ok: false, why: null, x: 0, y: 0, z: 0, yaw: 0, cx: this.caixa(k), P: null, Q: new Quaternion(), V: null, VQ: new Quaternion(), M: new Matrix4(), m: [m] };
    bus.emit('buildMode', { k });
  }
  mira(m) {
    const g = this.g, p = g.player.ctrl.pos, y0 = g.player.cam.yaw + Math.PI, H = m.cx.h, perto = H.z * Math.abs(Math.cos(m.rot)) + H.x * Math.abs(Math.sin(m.rot)) + 0.55;
    this.C.casa.olho();
    const A = this.C.casa.alvo(), dx = A.x - p.x, dz = A.z - p.z, D = Math.hypot(dx, dz), r = clamp(D, perto, perto + 2.6), h = D > 0.05 ? [dx / D, dz / D] : [Math.sin(y0), Math.cos(y0)];
    m.x = p.x + h[0] * r;
    m.z = p.z + h[1] * r;
    m.yaw = y0 + m.rot;
    const L = g.veic.apoia(m.k, m.x, m.z, m.yaw, p.y);
    m.P = L.p;
    m.y = L.p[1];
    m.Q.set(...L.q);
  }
  check(m) {
    const g = this.g, w = g.world, E = m.veic, H = m.cx.h;
    if (m.de ? !g.inv.s.includes(m.de) : !g.inv.has(BUILDS[m.k].need)) return 'Faltam materiais';
    if (g.veic.list.length >= MAX) return 'Já há veículos demais na ilha. Guarde ou desmonte um';
    if (g.player.ctrl.inCave) return 'Só ao ar livre';
    const e = g.veic.recusa(m.k, m.x, m.y, m.z, m.yaw);
    if (e) return e;
    if (E.tipo !== 'agua') {
      if (w.waterLevel(m.x, m.z) > m.y + 0.15) return 'Não dá para montar dentro da água';
      if (w.lavaLevel(m.x, m.z) > -900) return 'Quente demais aqui';
      if (_u.set(0, 1, 0).applyQuaternion(m.Q).y < 0.79) return 'Inclinado demais: ele desceria sozinho';
    }
    // Espaço livre, um pouco acima do chão para o relevo não atrapalhar
    // Asa larga: só precisa de vão na altura dela e em volta da armação
    const C = m.cx.c, vaos = E.vaos || [[C.x, C.y + 0.18, C.z, H.x * 0.94, Math.max(0.05, H.y - 0.1), H.z * 0.96]];
    for (const [x, y, z, a, b, c] of vaos) {
      _p.set(x, y, z).applyQuaternion(m.Q).add(_u.set(m.x, m.y, m.z));
      if (g.phys.rw.intersectionWithShape(_p, m.Q, new RAPIER.Cuboid(a, b, c), undefined, GROUP.Q_ALL, undefined, undefined, (k) => !PASSA.has(g.phys.info.get(k.handle)?.type))) return E.balao ? 'O balão precisa de céu aberto em cima e em volta' : E.tipo === 'ar' ? 'A asa precisa de espaço aberto' : 'Algo está no caminho';
    }
    return null;
  }
  preview(dt) {
    const m = this.C.mode, g = this.g;
    if (g.dead || g.player.ctrl.swim) return this.C.cancel();
    this.mira(m);
    m.t = (m.t || 0) - dt;
    if (m.t <= 0) {
      m.t = 0.1;
      m.why = this.check(m);
      m.ok = !m.why;
    }
    if (!m.V) {
      m.V = [...m.P];
      m.VQ.copy(m.Q);
    }
    const f = Math.hypot(m.V[0] - m.x, m.V[2] - m.z) > 3 ? 1 : 1 - Math.exp(-20 * dt);
    m.P.forEach((v, i) => (m.V[i] += (v - m.V[i]) * f));
    m.VQ.slerp(m.Q, f);
    this.C.ghostU.uGhost.value.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2]));
    m.M.compose(_p.set(...m.V), m.VQ, _um);
    m.m[0].matrix.copy(m.M);
    m.m[0].matrixWorld.copy(m.M);
  }
  confirm() {
    const g = this.g, m = this.C.mode, p = g.player.ctrl.pos;
    if (g.busy) return;
    this.mira(m);
    m.why = this.check(m);
    if (m.why) {
      m.ok = false;
      bus.emit('buildDeny', { why: m.why });
      return;
    }
    const { k, x, y, z, yaw, de } = m, need = BUILDS[k].need, E = VEIC[k];
    g.act(de ? 'plant' : 'build', { faceYaw: Math.atan2(x - p.x, z - p.z), hit: () => {
      let hp = 1;
      if (de) {
        const i = g.inv.s.indexOf(de);
        if (i < 0) return;
        hp = clamp((de.d ?? 100) / 100, 0.01, 1);
        g.inv.removeAt(i, 1);
      } else {
        if (!g.inv.has(need)) return;
        for (const [id, n] of need) g.inv.take(id, n);
        g.stats.built++;
      }
      const v = g.veic.poe(k, x, z, yaw, { y, hp: E.hp * hp, meu: 1 });
      v.cresce = de ? 0.5 : 0;
      for (let i = 0; i < 6; i++) g.parts.dust(x + rnd(-1, 1) * m.cx.h.x, y, z + rnd(-1, 1) * m.cx.h.z, g.soil(x, z), 0.8);
      if (de) v.evento('posto');
      else bus.emit('built', { x, y, z, k, veic: 1 });
      this.C.cancel();
      if (E.dica && !g.veic.sabe.has(k)) {
        g.veic.sabe.add(k);
        bus.emit('toast', { t: E.dica, k: 'info' });
      }
    } });
  }
}
