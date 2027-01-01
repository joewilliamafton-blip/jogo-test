// Construção nas alturas: a árvore que segura uma casa, o alçapão, os degraus no tronco, as escadas e a ponte de corda.
// A plataforma e a casa na árvore são plantas da construção rápida: viram peças comuns, e a pessoa continua à mão.
import { Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { ORDER } from '../render/order.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { vegU } from '../world/veg-material.js';
import { G, LAJE, SOBE, VAOZINHO } from './house-models.js';
import { PLANTAS, plantaGeo } from './house-plans.js';
import { AGUENTA, classeDe, custo } from './house.js';
import { CORDA, MAO, PASSO, PONTE, curva, degraus, escadaCorda, escadaMao, ponte } from './alturas-models.js';
import { BUILDS, ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { angDiff, clamp, damp, list, plural, rnd } from '../utils/math.js';

const M = G / 2, GROSSO = 0.50, LARGO = 0.85, FINO = 0.14; // raio do tronco: a partir de onde ele passa pelo meio de uma célula, o maior que cabe nela e o menor que aguenta a casa
const FRACA = { coqueiro: 1, acai: 1, tamareira: 1, bananeira: 1, carbonizada: 1, lumina: 1 };
const LADO = [[0, -1], [-1, 0], [0, 1], [1, 0]], QUINA = { '0,0': 0, '0,-1': 1, '-1,-1': 2, '-1,0': 3 }; // giro do alçapão para o vão ficar encostado no tronco
const SAI = 1.52; // do pé de quem sobe até o piso quando as mãos chegam na borda
const LEVE = new Set(['terrain', 'plant', 'stump', 'root', 'player', undefined]);
const PROCURE = 'Procure um jatobá, uma samaúma, um ipê, uma figueira ou um pinheiro';
// Material conforme o tamanho: metros de escada, número de degraus ou metros de ponte
const GASTO = {
  escadaMao: (m) => [['galhoG', Math.ceil(m) + 1], ['corda', Math.ceil(m / 1.8)]],
  escadaCorda: (m) => [['corda', Math.ceil(m * 0.9) + 1], ['galhoG', Math.ceil(m / 1.5)]],
  degraus: (n) => [['tabua', Math.ceil(n / 2)], ['galho', Math.ceil(n / 2)]],
  ponte: (m) => [['tabua', Math.ceil(m * 1.6)], ['corda', Math.ceil(m * 0.8) + 2], ['galhoG', 4]],
};
const metros = (v) => `${v.toFixed(1).replace('.', ',')} m`, lista = (need) => need.map(([id, n]) => `${n} ${plural(ITEMS[id].name.toLowerCase(), n)}`).join(need.length > 2 ? ', ' : ' e ');
// Quanto leva um tamanho comum, para a tela de construir
export const exemplo = (k) => `Gasta conforme o tamanho. ${k === 'degraus' ? 'Até 3 metros de altura' : k === 'ponte' ? 'Com 8 metros' : 'Com 3 metros'}: ${lista(GASTO[k](k === 'degraus' ? 10 : k === 'ponte' ? 8 : 3))}.`;

export class Alturas {
  constructor(g) {
    this.g = g;
    this.O = g.build;
    this.C = g.build.casa;
    this.list = []; // degraus, escadas e pontes
    this.uid = 0;
    this.tp = 0;
    this.avisado = -99;
    g.phys.fino = (t) => this.tronco(t);
    bus.on('treeFall', (e) => {
      for (const o of [...this.list]) if (o.t === e.t) this.cai(o);
      for (const b of this.C.bases) if (b.arv === e.t + 1) this.soltaArvore(b);
    });
  }

  // ---- A árvore ----
  prendeArvore(b, arv, an, ag) {
    Object.assign(b, { arv, an, ag });
    this.firma(arv - 1, true);
  }
  soltaArvore(b) {
    const t = b.arv - 1;
    b.arv = 0;
    if (t >= 0 && !this.C.bases.some((e) => e !== b && e.arv === t + 1)) this.firma(t, false);
  }
  // Quem segura uma casa não balança e tem o tronco de verdade na física, na grossura de cada altura
  firma(t, on) {
    const v = this.g.veg, ph = this.g.phys;
    if (v.quieta.has(t) === on) return;
    on ? v.quieta.add(t) : v.quieta.delete(t);
    v.stamp = -1;
    for (const id of ['T' + t, 'SH' + t]) ph.unlive(id);
    ph.sx = 1e9;
  }
  tronco(t) {
    const v = this.g.veg, T = this.g.trees;
    if (!v.quieta.has(t)) return null;
    const k = v.tk[t], a = v.ta[t], q = new Quaternion().setFromAxisAngle(_y, a);
    return T.trunkCols(k, v.ts[t], -0.3, T.profile(k).at(-1).y).map((d) => {
      _v.copy(d.translation).applyQuaternion(q);
      const r = _q.set(d.rotation.x, d.rotation.y, d.rotation.z, d.rotation.w).premultiply(q);
      return d.setTranslation(v.tx[t] + _v.x, v.ty[t] + _v.y, v.tz[t] + _v.z).setRotation({ x: r.x, y: r.y, z: r.z, w: r.w });
    });
  }
  // Alturas em que o tronco aguenta uma plataforma, contadas do pé dele: [de, até], ou null
  limites(t) {
    const v = this.g.veg, k = this.g.trees.sp(t).id, P = this.g.trees.profile(v.tk[t]), s = v.ts[t];
    if (FRACA[k] || (v.tst[t] !== 0 && v.tst[t] !== 2)) return null;
    let i = P.length - 1, a = 2.4;
    while (i > 0 && P[i].r * s < FINO) i--;
    const b = P[i].y * s - 0.25;
    while (a < b && this.g.trepa.eixo(t, v.ty[t] + a, _e).r > LARGO - 0.01) a += 0.1;
    return b >= a ? [a, b] : null;
  }
  // Árvore para onde se olha; a de agora segura um pouco
  olha(antes, max = 5.5) {
    const g = this.g, v = g.veg, p = g.player.ctrl.pos, C = this.C, yaw = g.player.cam.yaw + Math.PI;
    C.olho();
    const i = C.alvo().hit?.info;
    if (i?.type === 'tree') return i.i;
    if (i?.p?.b.arv) return i.p.b.arv - 1;
    let best = -1, bv = 1e9;
    v.treesNear(p.x, p.z, max, (t) => {
      if (v.tst[t] === 1 || v.tst[t] === 3) return;
      const e = g.trepa.eixo(t, p.y + 1.4, _e), dx = e.x - p.x, dz = e.z - p.z, w = Math.abs(angDiff(yaw, Math.atan2(dx, dz))), s = Math.hypot(dx, dz) - e.r + w * 2.4 - (t === antes ? 0.6 : 0);
      if (w < 1 && s < bv) bv = s, best = t;
    });
    return best;
  }
  // O tronco aguenta mais um andar nessa altura?
  segura(b, n) {
    if (n === b.an) return true;
    const t = b.arv - 1, L = this.limites(t), h = b.y + n * SOBE - this.g.veg.ty[t];
    return !!L && h > L[0] - 0.8 && h < L[1] + 0.3;
  }
  baseDe(t) {
    return this.C.bases.find((b) => b.arv === t + 1);
  }
  // Alçapões da árvore t: { q: peça, Y, a: lado do tronco }
  alcapoes(t) {
    const L = [];
    for (const b of this.C.bases) if (b.arv === t + 1) for (const q of b.L) if (q.k === 'alcapao' && q.pw && this.C.nucleo(b, q)) {
      const Y = b.y + q.n * SOBE, e = this.g.trepa.eixo(t, Y - 0.6, _e);
      L.push({ q, Y, a: Math.atan2(q.pw.x - e.x, q.pw.z - e.z) });
    }
    return L;
  }
  // Há um andar com alçapão logo acima de quem está na altura y?
  acima(t, y) {
    return this.g.veg.quieta.has(t) && this.alcapoes(t).some((e) => e.Y > y + 1 && e.Y < y + 4);
  }
  // Ponto dentro do vão do alçapão q?
  noVao(q, x, z, f = 0) {
    const dx = x - q.pw.x, dz = z - q.pw.z, s = Math.sin(q.b.yaw), c = Math.cos(q.b.yaw), e = (VAOZINHO[1] - VAOZINHO[0]) / 2 + f;
    return Math.abs(dx * c - dz * s) < e && Math.abs(dx * s + dz * c) < e;
  }

  // ---- Passar pelo alçapão ----
  // O que está acima da cabeça de quem sobe é um alçapão alinhado com ele?
  passa(i, p) {
    return !!i?.alto || (i?.type === 'build' && i.p?.k === 'alcapao' && this.noVao(i.p, p.x, p.z, 0.12));
  }
  // Subindo pelo tronco: quanto falta girar até o alçapão mais perto acima
  rumo(S) {
    let o = null, d = 4.2;
    for (const e of this.alcapoes(S.t)) if (e.Y > S.y + 0.3 && e.Y - S.y < d) d = e.Y - S.y, o = e;
    return o && angDiff(S.a, o.a);
  }
  // Mãos na borda: o lugar livre para pisar, ou null
  saida(t, y, topo) {
    for (const e of this.alcapoes(t)) {
      const f = e.Y - y;
      if (f < 0.5 || f > (topo ? 2.1 : SAI)) continue;
      const p = this.g.player.ctrl.pos;
      if (this.noVao(e.q, p.x, p.z, 0.15)) return this.pisa(e.q, t, e.Y);
    }
    return null;
  }
  pisa(q, t, Y) {
    const b = q.b, e = t >= 0 ? this.g.trepa.eixo(t, Y + 0.5, _e) : null, r = b.ag || !e ? 0 : e.r, d = r ? Math.sqrt(Math.max(0.16, (r + 0.34) ** 2 - 0.0961)) : 0.5;
    const c = this.g.player.ctrl.pos;
    let o = null, bv = 1e9;
    [[d, -0.33], [-0.33, d], [0.5, 1.34], [1.34, 0.5]].forEach(([u, w], i) => {
      _v.set(u - M, 0, w - M).applyMatrix4(q.ML).applyMatrix4(b.M);
      const v = Math.hypot(_v.x - c.x, _v.z - c.z) + (i > 1 ? 0.6 : 0);
      if (v < bv && this.cabe(_v.x, Y, _v.z)) bv = v, o = { x: _v.x, y: Y, z: _v.z };
    });
    return o;
  }
  // Há piso ali, e uma pessoa cabe em pé?
  cabe(x, y, z) {
    const f = this.C.piso(x, z, y + 0.3);
    return f !== null && Math.abs(f - y) < 0.1 && !this.g.phys.rw.intersectionWithShape({ x, y: y + 0.98, z }, _r0, (this.caps ??= new RAPIER.Capsule(0.56, 0.27)), undefined, GROUP.Q_SOLID, this.g.player.ctrl.col);
  }
  abreTampa(q, T = 1.1) {
    q.usa = T;
    this.C.tampa(q, true);
  }

  // ---- Modo de construção ----
  start(k, t) {
    const O = this.O, P = PLANTAS[k];
    O.cancel(true);
    if (P) this.C.t = t ??= this.C.t || 'madeira';
    O.mode = { k, alto: P ? 'planta' : k, planta: P, t, rot: 0, alt: null, ok: false, why: null, m: [], M: new Matrix4(), chave: '', mt: 0, tr: -1, a: null, pulso: 0 };
    bus.emit('buildMode', { k });
  }
  gira(s) {
    const m = this.O.mode;
    m.rot += s * 0.2618;
    m.quarto = ((m.quarto || 0) + s) & 3;
  }
  // Sobe ou desce a obra que tem altura livre
  altura(d) {
    const m = this.O.mode;
    if (m?.alto !== 'planta' && m?.alto !== 'degraus') return false;
    m.alt = (m.alt ?? 3) + d;
    return true;
  }
  // Subir e descer a altura da obra: um toque anda 30 cm; segurando, corre
  ajusta(P, H, dt) {
    for (const [a, s] of [['ergue', 1], ['baixa', -1]]) {
      const t = (this['t' + a] = H[a] ? (this['t' + a] || 0) + dt : 0);
      if (P[a]) this.altura(s * 0.3);
      if (t > 0.35) this.altura(s * dt * 1.8);
    }
  }
  // Desenho da prévia: só é refeito quando muda de forma
  molde(m, chave, f) {
    if (m.chave !== chave) {
      m.chave = chave;
      const geo = f();
      if (!m.m[0]) {
        const x = (m.m[0] = new Mesh(geo, this.O.ghostMat));
        x.matrixAutoUpdate = x.frustumCulled = false;
        x.renderOrder = ORDER.PREVIA;
        this.g.scene.add(x);
      } else {
        m.m[0].geometry.dispose();
        m.m[0].geometry = geo;
      }
      m.pulso = 1;
    }
    m.m[0].visible = true;
    return m.m[0];
  }
  preview(dt) {
    const g = this.g, m = this.O.mode;
    if (g.dead || g.player.ctrl.swim) return this.O.cancel();
    m.mt -= dt;
    this.mira(m, m.mt <= 0);
    if (m.mt <= 0) m.mt = 0.12;
    m.pulso = Math.max(0, m.pulso - dt * 4);
    this.O.ghostU.uGhost.value.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2])).multiplyScalar(1 + 1.3 * m.pulso);
    const x = m.m[0];
    if (x) x.matrixWorld.copy(x.matrix.copy(m.M));
  }
  mira(m, confere) {
    const why = m.alto === 'planta' ? this.miraPlanta(m, confere) : m.alto === 'degraus' ? this.miraDegraus(m, confere) : m.alto === 'ponte' ? this.miraPonte(m, confere) : this.miraEscada(m, confere);
    if (why !== undefined) m.why = why, m.ok = !why;
  }
  // Nada para mostrar aqui: some a prévia e explica
  nada(m, t) {
    if (m.m[0]) m.m[0].visible = false;
    return t;
  }
  falta(need) {
    return this.C.falta(need);
  }

  // ---- Plataforma e casa na árvore ----
  // Peças da planta no nível 0: quem olha de um lado ganha o alçapão daquele lado
  lista(P, ag, i, j) {
    if (P.id !== 'plataforma') return ag ? P.largo : P.L;
    if (ag) return P.largo.map((a) => (a[0] === 'alcapao' ? ['alcapao', 0, 0, 0, 0, i < 0 ? (j < 0 ? 0 : 1) : j < 0 ? 3 : 2] : a));
    return P.L.map(([, a, e]) => (a === i && e === j ? ['alcapao', a, e, 0, 0, QUINA[`${a},${e}`]] : ['piso', a, e, 0, 0, 0]));
  }
  miraPlanta(m, confere) {
    const g = this.g, v = g.veg, p = g.player.ctrl.pos, t = (m.tr = this.olha(m.tr)), P = m.planta;
    if (t < 0) return this.nada(m, 'Chegue perto de uma árvore grande e olhe para o tronco');
    const L = this.limites(t);
    if (!L) return this.nada(m, FRACA[g.trees.sp(t).id] || v.tst[t] ? `Essa árvore não aguenta uma casa. ${PROCURE}` : `Esse tronco é fino ou baixo demais. ${PROCURE}`);
    m.alt = clamp(m.alt ?? 3, L[0], L[1]);
    const b0 = this.baseDe(t);
    let Y = v.ty[t] + m.alt, yaw, n, ag;
    const e = g.trepa.eixo(t, Y, _e), r = e.r, ex = e.x, ez = e.z;
    let x, z;
    if (b0) {
      // Outro andar na mesma árvore entra na malha do primeiro
      ({ x, z, yaw, ag } = b0);
      n = Math.max(2, Math.round((Y - b0.y) / SOBE));
      Y = b0.y + n * SOBE;
    } else {
      yaw = Math.round(Math.atan2(p.x - ex, p.z - ez) / 0.2618) * 0.2618 + m.rot;
      ag = r > GROSSO ? 1 : 0;
      const s = Math.sin(yaw), c = Math.cos(yaw);
      x = ag ? ex : ex + M * (c + s);
      z = ag ? ez : ez + M * (c - s);
      n = Math.max(2, Math.ceil(m.alt / SOBE - 0.05));
    }
    const s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - ex, dz = p.z - ez, i = dx * c - dz * s > 0 ? 0 : -1, j = dx * s + dz * c > 0 ? 0 : -1, K = this.lista(P, ag, i, j);
    this.molde(m, `${P.id}${ag}${P.id === 'plataforma' ? `${i}${j}` : ''}${m.t}`, () => plantaGeo(K, m.t));
    m.M.makeRotationY(yaw).setPosition(x, Y, z);
    m.O = { t, x, y: Y - n * SOBE, z, yaw, n, ag, K, b: b0 };
    if (!confere) return undefined;
    return this.confereObra(m, Y);
  }
  confereObra(m, Y) {
    const g = this.g, C = this.C, w = g.world, { t, x, y, z, yaw, n, ag, K, b: b0 } = m.O, ph = g.phys;
    if (g.player.ctrl.inCave) return 'Só ao ar livre';
    if (C.n + K.length > AGUENTA) return 'Limite de peças atingido';
    if (b0?.obra) return 'Termine antes a obra que já está nesta árvore';
    if (b0 && !this.segura(b0, n)) return 'O tronco é fino demais para outro andar nessa altura';
    if (b0 && m.planta.id !== 'plataforma') return 'Esta árvore já segura uma plataforma. Continue a casa em cima dela com as peças soltas';
    const b = { M: m.M.clone().setPosition(x, y, z), x, y, z, yaw };
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, alto = 0;
    for (const [k, i, j, h] of K) {
      const f = classeDe(k) === 'f';
      if (b0 && f && ['f'].some((q) => b0.S.has(`${q}${i},${j},${n + h}`))) return 'Já existe um piso nessa altura';
      alto = Math.max(alto, h + (f ? 0 : k === 'telhado' || k === 'empena' || k === 'mureta' ? 1 : 2));
      if (!f || h) continue;
      a0 = Math.min(a0, i), a1 = Math.max(a1, i), c0 = Math.min(c0, j), c1 = Math.max(c1, j);
      if (C.relevo(b, i, j).a > Y - 1) return 'O chão sobe demais aqui. Ponha a plataforma mais alta ou gire';
      _v.set(i * G, 0, j * G).applyMatrix4(b.M);
      if (w.lavaLevel(_v.x, _v.z) > -900) return 'Quente demais aqui';
    }
    if (ag && g.trepa.eixo(t, Y, _e).r > LARGO) return 'O tronco é largo demais nessa altura. Suba mais';
    const hy = Math.max(1, alto * SOBE) / 2;
    _v.set(((a0 + a1) / 2) * G, n * SOBE + hy - 0.16, ((c0 + c1) / 2) * G).applyMatrix4(b.M);
    let o = null;
    ph.rw.intersectionsWithShape(_v, _q.setFromAxisAngle(_y, yaw), new RAPIER.Cuboid(((a1 - a0 + 1) * G) / 2 - 0.12, hy, ((c1 - c0 + 1) * G) / 2 - 0.12), (q) => {
      const e = ph.info.get(q.handle);
      if (LEVE.has(e?.type) || (e.type === 'tree' && e.i === t) || (b0 && e.p?.b === b0) || e.alto) return true;
      o = e;
      return false;
    }, undefined, GROUP.Q_SOLID);
    if (o) return o.type === 'tree' ? 'Outra árvore está no caminho. Gire ou mude a altura' : o.type === 'rock' ? 'Uma pedra está no caminho' : o.type === 'build' ? 'Já existe uma construção aqui' : 'Algo está no caminho';
    return this.O.rapida.alcance(K, m.t) ? null : C.falta(custo(K[0][0], m.t));
  }
  ergue(m) {
    const { t, x, y, z, yaw, n, ag, K, b: b0 } = m.O, R = this.O.rapida, P = m.planta, b = b0 || this.C.base(x, y, z, yaw);
    if (!b0) this.prendeArvore(b, t + 1, n, ag);
    b.en ??= [];
    // Primeiro o que se prende no tronco, depois o resto na ordem da planta
    const L = K.map(([k, i, j, h, d, q]) => [k, i, j, h + n, d, q]), c = (a) => (classeDe(a[0]) === 'f' && a[3] === n && this.C.nucleo(b, { k: a[0], i: a[1], j: a[2], n: a[3], o: 0 }) ? 0 : 1);
    L.sort((a, e) => c(a) - c(e));
    b.obra = { id: P.id, t: m.t, L, n: L.length, anda: true, s: 0 };
    R.fantasma(b);
    const q = R.alcance(L, m.t);
    bus.emit('toast', { t: q < L.length ? `${P.name}: há material para ${q} de ${L.length} peças. O resto fica marcado na árvore.` : `${P.name}: ${L.length} peças, subindo.` });
  }
  // Vigas que abraçam o tronco, mãos francesas e voltas de corda: seguram cada andar preso na árvore
  escoras(b) {
    const o = [], N = new Map(), t = b.arv - 1, g = this.g;
    for (const p of b.L) if (!p.novo && this.C.nucleo(b, p)) N.set(p.n, N.get(p.n) || p.t);
    const eixo = (y) => {
      const e = g.trepa.eixo(t, b.y + y, _e);
      _v.set(e.x, 0, e.z).applyMatrix4(b.inv);
      return [_v.x, _v.z, e.r];
    };
    for (const [n, mat] of N) {
      const Y = n * SOBE - LAJE, [x, z, r] = eixo(Y - 0.1), pau = (k, a, c, L0) => {
        _u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
        const d = _u.length();
        o.push({ k, t: mat, M: new Matrix4().compose(_w.set(...a), _q.setFromUnitVectors(_y, _u.multiplyScalar(1 / d)), _s.set(1, d / L0, 1)) });
      };
      const A = b.ag ? G * 1.5 - 0.1 : G - 0.12, y1 = Y - 0.055, y2 = Y - 0.155, f = r + 0.055;
      // Com o tronco grosso cada viga tem a largura de três células: duas emendadas
      const viga = (a, c) => {
        if (!b.ag) return pau('travessa', a, c, 4.3);
        const m = a.map((v, i) => (v + c[i]) / 2);
        pau('travessa', a, m, 4.3);
        pau('travessa', m, c, 4.3);
      };
      for (const s of [1, -1]) viga([x - A, y1, z + s * f], [x + A, y1, z + s * f]), viga([x + s * f, y2, z - A], [x + s * f, y2, z + A]);
      const baixo = Math.max(Y - (b.ag ? 2.1 : 1.45), g.veg.ty[t] - b.y + 0.55), [X, Z, R] = eixo(baixo), fora = b.ag ? 2.7 : 1.72;
      if (Y - baixo > 0.7) {
        // Longe do lado por onde se sobe: as do quadrante do alçapão nascem um pouco para trás
        const h = [...b.L].find((p) => p.k === 'alcapao' && p.n === n), hx = h ? (b.ag ? (h.q === 2 || h.q === 3 ? 1 : -1) : h.i ? -1 : 1) : 0, hz = h ? (b.ag ? (h.q === 1 || h.q === 2 ? 1 : -1) : h.j ? -1 : 1) : 0;
        for (const s of [1, -1]) {
          const q = b.ag ? [0.55 * R, -0.55 * R] : [s === hx ? -hz * R * 0.55 : 0], w = b.ag ? [0.55 * R, -0.55 * R] : [s === hz ? -hx * R * 0.55 : 0];
          for (const k of q) pau('escora', [X + s * Math.sqrt(R * R - k * k) * 0.96, baixo, Z + k], [x + s * fora, y1 - 0.05, z + k], 1.8);
          for (const k of w) pau('escora', [X + k, baixo, Z + s * Math.sqrt(R * R - k * k) * 0.96], [x + k, y2 - 0.05, z + s * fora], 1.8);
        }
        o.push({ k: 'volta', t: mat, M: new Matrix4().makeScale(R + 0.035, 1, R + 0.035).setPosition(X, baixo + 0.05, Z) });
      }
      o.push({ k: 'volta', t: mat, M: new Matrix4().makeScale(r + 0.02, 1, r + 0.02).setPosition(x, y2 - 0.12, z) });
    }
    return o;
  }
  // Cortar a árvore da casa derruba tudo: quem bate o machado é avisado
  avisa(t) {
    if (!this.g.veg.quieta.has(t) || this.g.t - this.avisado < 15) return;
    this.avisado = this.g.t;
    bus.emit('toast', { t: 'Esta árvore segura uma casa. Se ela cair, a casa cai junto.', k: 'warn' });
  }

  // ---- Beiradas livres de pisos ----
  // A mais perto do olhar: { q: peça, x, y, z, nx, nz, u }, com a normal para fora. vao: conta também a borda do alçapão
  beirada(max, min, vao) {
    const g = this.g, C = this.C, p = g.player.ctrl.pos, D = this.raio();
    let best = null, bv = 1e9;
    for (const b of C.bases) {
      if (Math.hypot(b.x - p.x, b.z - p.z) > b.r + max) continue;
      for (const q of b.L) {
        if (classeDe(q.k) !== 'f' && q.o !== 2) continue;
        const Y = b.y + q.n * SOBE, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
        if (Y - g.world.heightAt(q.w.x, q.w.z) < min) continue;
        const poe = (lx, lz, a, e, meia) => {
          // Meio da beirada no mundo, normal (a, e) e direção ao longo dela
          const X = b.x + lx * c + lz * s, Z = b.z - lx * s + lz * c, nx = a * c + e * s, nz = -a * s + e * c;
          for (let i = -4; i <= 4; i++) {
            const u = (i / 4) * meia, px = X - nz * u - D.x, pz = Z + nx * u - D.z, py = Y - D.y, k = px * D.dx + py * D.dy + pz * D.dz;
            if (k < 0.2 || k > max + 2) continue;
            const lat = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - k * k)), v = lat + k * 0.03 + Math.abs(i) * 0.012;
            if (v < bv) bv = v, best = { q, x: X - nz * u, y: Y, z: Z + nx * u, nx, nz, u, lat, d: k };
          }
        };
        for (const [a, e] of LADO) {
          if (b.S.has(`f${q.i + a},${q.j + e},${q.n}`)) continue;
          const [i, j, d] = e < 0 ? [q.i, q.j, 0] : a < 0 ? [q.i, q.j, 1] : e > 0 ? [q.i, q.j + 1, 0] : [q.i + 1, q.j, 1], w = b.S.get(`w${i},${j},${q.n},${d}`);
          if (!w || w.k === 'porta') poe((q.i + a / 2) * G, (q.j + e / 2) * G, a, e, w ? 0 : M - 0.36);
        }
        // Por dentro do alçapão: as duas bordas longe da quina
        if (vao && q.k === 'alcapao' && q.pw) for (const [a, e] of [[-1, 0], [0, -1]]) {
          const [A, E2] = [0, 1, 2, 3].reduce((n, i) => (i < (q.q & 3) ? [n[1], -n[0]] : n), [a, e]), h = (VAOZINHO[1] - VAOZINHO[0]) / 2;
          _v.copy(q.pw).applyMatrix4(b.inv);
          poe(_v.x - A * h, _v.z - E2 * h, A, E2, 0);
        }
      }
    }
    return best;
  }
  // Raio do olhar, a partir de quem olha
  raio() {
    this.C.olho();
    const A = this.C.alvo();
    return { x: A.ox, y: A.oy, z: A.oz, dx: (A.x - A.ox) / A.t, dy: (A.y - A.oy) / A.t, dz: (A.z - A.oz) / A.t };
  }

  // ---- Escada de mão e escada de corda ----
  miraEscada(m, confere) {
    const mao = m.alto === 'escadaMao', B = this.beirada(9, 1.1, true);
    if (!B || B.lat > 1.5) return this.nada(m, 'Olhe para a beirada livre de um piso alto ou para um alçapão');
    const F = this.peDaEscada(B, mao);
    m.M.makeRotationY(Math.atan2(B.nx, B.nz)).setPosition(B.x, B.y, B.z);
    m.E = { ...B, alt: F.alt, yaw: Math.atan2(B.nx, B.nz) };
    const alt = Math.min(F.alt, mao ? 7.6 : 18), dm = Math.round(alt * 10) / 10;
    this.molde(m, `${m.alto}${dm}`, () => (mao ? escadaMao(dm) : escadaCorda(dm)));
    const id = `${B.q.id}${B.nx.toFixed(1)}${B.nz.toFixed(1)}${B.u.toFixed(1)}`;
    if (id !== m.vaga) m.pulso = 1, (m.vaga = id);
    m.tam = alt;
    if (!confere) return undefined;
    if (F.alt < 1.1) return 'Baixo demais para precisar de escada';
    if (mao && F.alt > 7.5) return 'Alto demais para a escada de mão. Use a de corda';
    if (F.alt > 18) return 'Alto demais até para a escada de corda';
    if (this.list.some((o) => o.E && o.k !== 'degraus' && Math.hypot(o.x - B.x, o.z - B.z) < 0.55 && Math.abs(o.y - B.y) < 0.3)) return 'Já tem uma escada aqui';
    // O caminho do corpo, do chão até em cima do piso
    for (let y = -F.alt + 0.75; y < 0.7; y += 0.45) {
      const d = (mao ? MAO.fora - MAO.incl * y : CORDA.fora) + 0.30, h = this.bate(B.x + B.nx * d, B.y + y, B.z + B.nz * d, 0.17, B.q);
      if (h) return h.type === 'tree' ? 'O tronco está no caminho' : h.type === 'rock' ? 'Uma pedra está no caminho' : 'Algo está no caminho da escada';
    }
    if (!this.cabe(B.x - B.nx * 0.48, B.y, B.z - B.nz * 0.48)) return 'Não sobra lugar para pisar em cima';
    return this.falta(GASTO[m.alto](alt));
  }
  // Sólido que toca a bola, fora o alçapão por onde se passa
  bate(x, y, z, r, q) {
    const ph = this.g.phys;
    let o = null;
    ph.rw.intersectionsWithShape({ x, y, z }, _r0, new RAPIER.Ball(r), (c) => {
      const i = ph.info.get(c.handle);
      if (LEVE.has(i?.type) || i.alto || (q && i.p === q && q.k === 'alcapao')) return true;
      o = i;
      return false;
    }, undefined, GROUP.Q_SOLID);
    return o;
  }
  // Até onde a escada desce: o primeiro chão ou piso no caminho dela
  peDaEscada(B, mao) {
    const ph = this.g.phys, k = mao ? MAO.incl : 0, n = Math.hypot(1, k), f = (mao ? MAO.fora : CORDA.fora) + 0.3 * k;
    let alt = 99;
    for (const u of [-0.2, 0.2]) {
      const h = ph.cast(B.x + B.nx * f - B.nz * u, B.y - 0.3, B.z + B.nz * f + B.nx * u, (B.nx * k) / n, -1 / n, (B.nz * k) / n, 19, GROUP.Q_SOLID, this.g.player.ctrl.col, (c) => {
        const i = ph.info.get(c.handle);
        return !i?.alto && i?.type !== 'plant';
      });
      if (h) alt = Math.min(alt, B.y - h.y);
    }
    return { alt: mao ? alt : alt - 0.18 };
  }

  // ---- Degraus no tronco ----
  miraDegraus(m, confere) {
    const g = this.g, v = g.veg, p = g.player.ctrl.pos, t = (m.tr = this.olha(m.tr, 4.5));
    if (t < 0) return this.nada(m, 'Chegue perto de uma árvore e olhe para o tronco');
    const k = g.trees.sp(t).id, P = g.trees.profile(v.tk[t]), s = v.ts[t];
    if (k === 'bananeira' || k === 'carbonizada' || v.tst[t] === 1 || v.tst[t] === 3) return this.nada(m, 'Essa madeira não segura degraus');
    let i = P.length - 1;
    while (i > 0 && P[i].r * s < 0.085) i--;
    const fim = P[i].y * s - 0.1, e = g.trepa.eixo(t, p.y + 1, _e), a0 = Math.atan2(p.x - e.x, p.z - e.z);
    // Com alçapão em cima, os degraus vão direto para ele
    const A = this.alcapoes(t).filter((q) => q.Y > p.y + 1).sort((q, w) => q.Y - w.Y)[0], a = A ? A.a : a0 + m.rot;
    const R = g.trepa.pele(t, a, v.ty[t] + 0.6) + 0.2, y0 = Math.max(g.world.heightAt(v.tx[t] + Math.sin(a) * R, v.tz[t] + Math.cos(a) * R), v.ty[t] - 0.5), alt = A ? A.Y - y0 : clamp(m.alt ?? 3.6, 1.8, Math.max(1.8, fim - (y0 - v.ty[t])));
    if (fim < 1.8) return this.nada(m, 'Tronco baixo demais para degraus');
    if (!A) m.alt = alt;
    m.G = { t, a, y0, y1: y0 + alt };
    const Y = this.alturasDos(m.G);
    m.tam = Y.length;
    this.molde(m, `d${t}:${a.toFixed(2)}:${alt.toFixed(1)}`, () => this.geoDegraus(m.G));
    m.M.makeTranslation(v.tx[t], v.ty[t], v.tz[t]);
    if (!confere) return undefined;
    if (this.list.some((o) => o.t === t && Math.abs(angDiff(o.a, a)) < 0.7)) return 'Esse lado já tem degraus';
    return this.falta(GASTO.degraus(Y.length));
  }
  // Alturas de cada degrau, contadas de cima para baixo para o último ficar logo abaixo do piso
  alturasDos({ y0, y1 }) {
    const L = [];
    for (let y = y1 - 0.14; y > y0 + 0.22; y -= PASSO) L.push(y);
    return L;
  }
  naCasca(t, a, y, o) {
    const e = this.g.trepa.eixo(t, y, _e), r = this.g.trepa.pele(t, a, y);
    o.x = e.x + Math.sin(a) * r;
    o.z = e.z + Math.cos(a) * r;
    return o;
  }
  geoDegraus(D) {
    const v = this.g.veg, t = D.t, o = { x: 0, z: 0 };
    return degraus(this.alturasDos(D).map((y) => y - v.ty[t]), (y) => {
      this.naCasca(t, D.a, y + v.ty[t], o);
      return [o.x - v.tx[t], o.z - v.tz[t], D.a];
    });
  }

  // ---- Ponte de corda ----
  // Ponta da ponte para onde se olha: a beirada de um piso, ou o chão firme
  ponta(max) {
    const g = this.g, B = this.beirada(max, 0.25, false), D = this.raio(), h = g.phys.cast(D.x, D.y, D.z, D.dx, D.dy, D.dz, max + 3, GROUP.Q_SOLID, g.player.ctrl.col, (c) => !['plant', 'player', 'root'].includes(g.phys.info.get(c.handle)?.type));
    if (B && B.lat < 0.75 + B.d * 0.05 && !(h && h.d < B.d - 1.6)) return { x: B.x, y: B.y, z: B.z, nx: B.nx, nz: B.nz, q: B.q, solo: 0 };
    const i = h?.info;
    if (!h || h.ny < 0.8 || (i && !['terrain', 'site', 'rock', 'build'].includes(i.type)) || i?.p || i?.alto) return null;
    return { x: h.x, y: h.y + 0.05, z: h.z, solo: 1 };
  }
  miraPonte(m, confere) {
    const g = this.g, A = m.a, B = this.ponta(A ? 27 : 9);
    if (!A) {
      if (!B) return this.nada(m, 'Olhe para onde a ponte começa: a beirada de um piso ou o chão firme');
      const yaw = B.solo ? g.player.cam.yaw + Math.PI : Math.atan2(B.nx, B.nz);
      m.B = B;
      this.molde(m, `p${B.solo}`, () => ponte(3, 0, [B.solo, 0]));
      m.M.makeRotationY(yaw).setPosition(B.x, B.y, B.z);
      m.tam = 0;
      if (!confere) return undefined;
      if (g.world.waterLevel(B.x, B.z) > B.y) return 'O chão aqui está debaixo da água';
      return this.falta(GASTO.ponte(3));
    }
    if (!B) return this.nada(m, 'Agora olhe para onde a ponte chega. Cancelar volta ao começo');
    const dx = B.x - A.x, dz = B.z - A.z, D = Math.hypot(dx, dz), dy = B.y - A.y, ux = dx / (D || 1), uz = dz / (D || 1);
    m.B = B;
    m.tam = D;
    m.D = { a: [A.x, A.y, A.z], b: [B.x, B.y, B.z], solo: [A.solo, B.solo] };
    const d = clamp(D, 2.5, 25);
    this.molde(m, `p${A.solo}${B.solo}${d.toFixed(1)}:${dy.toFixed(1)}`, () => ponte(d, dy, [A.solo, B.solo]));
    m.M.makeRotationY(Math.atan2(dx, dz)).setPosition(A.x, A.y, A.z);
    if (!confere) return undefined;
    if (D < 2.5) return 'Perto demais: a ponte precisa de pelo menos 2,5 m';
    if (D > 24) return `Longe demais: ${metros(D)}. A corda aguenta 24 m`;
    if (Math.abs(dy) > D * 0.42) return 'Inclinada demais para andar em cima';
    if ((!A.solo && A.nx * ux + A.nz * uz < 0.45) || (!B.solo && B.nx * ux + B.nz * uz > -0.45)) return 'A ponte sairia de lado. Escolha uma beirada mais de frente';
    if (g.world.waterLevel(B.x, B.z) > B.y) return 'O chão aqui está debaixo da água';
    for (let s = 0.7; s < D - 0.5; s += 0.5) {
      const x = A.x + ux * s, z = A.z + uz * s, y = A.y + curva(D, dy, s);
      if (s > 1 && s < D - 1 && g.world.heightAt(x, z) > y - 0.04) return 'O chão sobe no meio do caminho';
      const h = this.bate(x, y + 0.85, z, 0.42);
      if (h && h.p !== A.q && h.p !== B.q) return h.type === 'tree' ? 'Uma árvore está no caminho' : h.type === 'rock' ? 'Uma pedra está no caminho' : 'Algo está no caminho';
    }
    return this.falta(GASTO.ponte(D));
  }

  confirm() {
    const g = this.g, m = this.O.mode, p = g.player.ctrl.pos;
    if (g.busy) return;
    this.mira(m, true);
    if (m.why) return bus.emit('buildDeny', { why: m.why });
    // A ponte tem duas pontas: a primeira confirmação prende o começo
    if (m.alto === 'ponte' && !m.a) {
      m.a = m.B;
      m.chave = '';
      return bus.emit('encaixou', { k: m.k });
    }
    const alvo = m.M.elements;
    g.act(m.alto === 'planta' ? 'monta' : 'build', { faceYaw: Math.atan2(alvo[12] - p.x, alvo[14] - p.z), aimY: 1, hit: () => {
      if (this.O.mode !== m) return;
      if (m.alto === 'planta') return this.O.cancel(), this.ergue(m);
      const need = GASTO[m.alto](m.tam), d = m.alto === 'ponte' ? m.D : m.alto === 'degraus' ? m.G : m.E;
      if (!this.C.tem(need)) return;
      this.C.gasta(need);
      const o = this.cria(m.alto, d);
      o.novo = 0.001;
      g.stats.built++;
      for (let i = 0; i < 5; i++) g.parts.dust(o.x + rnd(-0.5, 0.5), o.y, o.z + rnd(-0.5, 0.5), [0.4, 0.33, 0.25], 0.8);
      bus.emit('built', { x: o.x, y: o.y, z: o.z, k: m.alto, mat: 'madeira' });
      this.O.cancel();
    } });
  }
  // Cancelar a ponte pela metade volta para a escolha do começo
  volta() {
    const m = this.O.mode;
    if (m?.alto !== 'ponte' || !m.a) return false;
    m.a = null;
    m.chave = '';
    return true;
  }
  // Frase do botão de confirmar
  frase(m) {
    if (m.alto === 'planta') return `Erguer aqui: ${m.planta.name.toLowerCase()} a ${metros(m.alt || 3)} do chão`;
    if (m.alto === 'ponte' && !m.a) return 'Começar a ponte aqui';
    return `${m.alto === 'degraus' ? `Pregar ${m.tam} degraus` : `Prender aqui, ${metros(m.tam)}`}: ${lista(GASTO[m.alto](m.tam))}`;
  }

  // ---- Objetos prontos ----
  cria(k, d) {
    const g = this.g, o = { id: 'alto' + ++this.uid, k, M: new Matrix4(), p: null, q: null, t: -1, th: 0, seed: (this.uid * 0.37) % 1 }, C = this.C;
    if (k === 'ponte') {
      const { a, b, solo } = d, D = Math.hypot(b[0] - a[0], b[2] - a[2]), dy = b[1] - a[1], yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), ux = Math.sin(yaw), uz = Math.cos(yaw);
      Object.assign(o, { d: { a, b, solo }, x: a[0], y: a[1], z: a[2], D, dy, yaw, ux, uz, tam: D });
      if (!solo[0]) o.p = C.chao(a[0] - ux * 0.25, a[2] - uz * 0.25, a[1]);
      if (!solo[1]) o.q = C.chao(b[0] + ux * 0.25, b[2] + uz * 0.25, b[1]);
      o.geo = ponte(D, dy, solo);
      o.M.makeRotationY(yaw).setPosition(...a);
      g.phys.addStatic(o.id, a[0] + (ux * D) / 2, a[2] + (uz * D) / 2, D / 2 + 2, (ph, info) => this.pisoDaPonte(o, ph, info), { type: 'build', alto: o, mat: 'madeira', surface: 'wood' });
    } else if (k === 'degraus') {
      const { t, a, y0, y1 } = d;
      Object.assign(o, { d, t, a, x: g.veg.tx[t] + Math.sin(a) * 0.5, y: y0, z: g.veg.tz[t] + Math.cos(a) * 0.5, yaw: a, tam: this.alturasDos(d).length, geo: this.geoDegraus(d) });
      o.M.makeTranslation(g.veg.tx[t], g.veg.ty[t], g.veg.tz[t]);
      // O alçapão onde estes degraus terminam
      o.sai = () => this.alcapoes(t).find((e) => Math.abs(angDiff(e.a, a)) < 0.3 && Math.abs(e.Y - y1) < 0.3);
      o.E = this.subida(o);
    } else {
      const { x, y, z, yaw, alt } = d, nx = Math.sin(yaw), nz = Math.cos(yaw);
      Object.assign(o, { d: { x, y, z, yaw, alt }, x, y, z, yaw, nx, nz, alt, tam: alt, geo: k === 'escadaMao' ? escadaMao(alt) : escadaCorda(alt) });
      o.p = C.chao(x - nx * 0.25, z - nz * 0.25, y);
      o.M.makeRotationY(yaw).setPosition(x, y, z);
      o.E = this.subida(o);
      // A escada de mão é sólida; a de corda balança e deixa passar
      if (k === 'escadaMao') g.phys.addStatic(o.id, x, z, 3, (ph, info) => {
        const L = (alt + MAO.acima) / 2, c = (MAO.acima - alt) / 2;
        _q.setFromAxisAngle(_y, yaw).multiply(_q2.setFromAxisAngle(_x, -Math.atan(MAO.incl)));
        const f = MAO.fora - MAO.incl * c;
        return [ph.collider(RAPIER.ColliderDesc.cuboid(MAO.larg, L * Math.hypot(1, MAO.incl), 0.03).setTranslation(x + nx * f, y + c, z + nz * f).setRotation(_q), info, GROUP.THIN)];
      }, { type: 'build', alto: o, mat: 'madeira', surface: 'wood' });
    }
    o.m = new Mesh(o.geo, g.itemMat);
    o.m.matrixAutoUpdate = false;
    o.m.matrixWorld.copy(o.m.matrix.copy(o.M));
    cast(o.m, true, false);
    o.m.layers.enable(LAYER_REFL);
    g.scene.add(o.m);
    this.list.push(o);
    return o;
  }
  pisoDaPonte(o, ph, info) {
    const n = Math.max(3, Math.ceil(o.D / 1.1)), L = [], y = (s) => o.y + curva(o.D, o.dy, s);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * o.D, b = ((i + 1) / n) * o.D, s = (a + b) / 2, A = Math.atan2(y(b) - y(a), b - a), h = (b - a) / 2 / Math.cos(A);
      _q.setFromAxisAngle(_y, o.yaw).multiply(_q2.setFromAxisAngle(_x, -A));
      const poe = (x, Y, hx, hy, g) => L.push(ph.collider(RAPIER.ColliderDesc.cuboid(hx, hy, h + 0.02).setTranslation(o.x + o.ux * s + o.uz * x, (y(a) + y(b)) / 2 + Y, o.z + o.uz * s - o.ux * x).setRotation(_q).setFriction(0.9), info, g));
      poe(0, -0.05, PONTE.larg + 0.05, 0.05, GROUP.STATIC);
      for (const q of [1, -1]) poe(q * (PONTE.larg + 0.08), 0.5, 0.03, 0.5, GROUP.THIN);
    }
    return L;
  }
  // Linha por onde o corpo sobe (o que Trepa espera de uma escada)
  subida(o) {
    const g = this.g, self = this, tr = g.trepa;
    if (o.k === 'degraus') {
      const { t, a, y0, y1 } = o.d, s = Math.sin(a), k = Math.cos(a), at = (y, e) => {
        // Da casca até o eixo do corpo, na direção a, e o desvio de lado que o tronco torto pede
        const c = tr.eixo(t, y, e);
        return [c.x, c.z, tr.pele(t, a, y) + 0.048];
      };
      return {
        o, tipo: 'degraus', zero: y1 - 0.14, y0: y0 - 0.2, larg: 0.15, grosso: 0.026, pisa: 0.041,
        get y1() {
          return o.sai() ? y1 - SAI : y1 - 0.14 - 1.5;
        },
        get fora() {
          return !self.list.includes(o);
        },
        lugar(y, q) {
          const A = at(y + 0.35, _e), B = at(y + 1.4, _e3), h = clamp((B[2] + (B[0] - A[0]) * s + (B[1] - A[1]) * k - A[2]) / 1.05, -0.3, 0.3);
          // Plano dos degraus: recua h por metro. O corpo acompanha o meio dele
          const r = A[2] + h * 0.5 + 0.33;
          q.x = A[0] + (B[0] - A[0]) * 0.5 + s * r;
          q.z = A[1] + (B[1] - A[1]) * 0.5 + k * r;
          q.y = y;
          q.yaw = a + Math.PI;
          q.d = 0.33 + h * 0.85;
          q.incl = -h;
          return q;
        },
        sobe: () => o.sai() && self.pisa(o.sai().q, t, o.sai().Y),
      };
    }
    const mao = o.k === 'escadaMao', incl = mao ? MAO.incl : 0, fora = mao ? MAO.fora : CORDA.fora, d = mao ? 0.36 : 0.33;
    return {
      o, tipo: mao ? 'escada' : 'corda', incl, zero: o.y, y0: o.y - o.alt - 0.1, y1: o.y - 1.5, larg: mao ? 0.155 : 0.145, grosso: 0.0195,
      get fora() {
        return !self.list.includes(o);
      },
      lugar(y, q) {
        const r = fora + incl * (o.y - y) + d + Math.tan(o.th) * (o.y - y);
        q.x = o.x + o.nx * r;
        q.z = o.z + o.nz * r;
        q.y = y;
        q.yaw = o.yaw + Math.PI;
        q.d = d;
        q.incl = incl;
        return q;
      },
      sobe: () => {
        for (const k of [0.48, 0.66]) if (self.cabe(o.x - o.nx * k, o.y, o.z - o.nz * k)) return { x: o.x - o.nx * k, y: o.y, z: o.z - o.nz * k };
        return null;
      },
    };
  }
  tira(o, parte = 0) {
    const g = this.g, i = this.list.indexOf(o);
    if (i < 0) return;
    this.list.splice(i, 1);
    uncast(o.m);
    g.scene.remove(o.m);
    o.geo.dispose();
    g.phys.removeStatic(o.id);
    if (parte) {
      const x = o.k === 'ponte' ? o.x + (o.ux * o.D) / 2 : o.x + (o.nx || 0) * 0.5, z = o.k === 'ponte' ? o.z + (o.uz * o.D) / 2 : o.z + (o.nz || 0) * 0.5, y = Math.max(g.world.heightAt(x, z) + 0.4, o.y - (o.alt || 0) + 0.4);
      g.drops.scatter(GASTO[o.k](o.tam).map(([id, n]) => [id, Math.floor(n * parte)]).filter(([, n]) => n > 0), x, y, z, 0.5, 1.4);
    }
  }
  desmonta(o) {
    this.tira(o, 0.6);
    bus.emit('dismantle', { x: o.x, y: o.y, z: o.z });
  }
  cai(o) {
    bus.emit('collapse', { x: o.x, y: o.y, z: o.z, k: o.k });
    for (let i = 0; i < 6; i++) this.g.parts.dust(o.x + rnd(-0.6, 0.6), o.y - 0.3, o.z + rnd(-0.6, 0.6), [0.4, 0.33, 0.25], 1);
    this.tira(o, 0.5);
  }
  // A peça que segurava a escada ou a ponte deixou de existir
  perdeu(p) {
    if (this.mudo) return;
    for (const o of [...this.list]) if (o.p === p || o.q === p) this.cai(o);
  }
  // Degraus da árvore t do lado em que se está
  degrausEm(t) {
    const p = this.g.player.ctrl.pos;
    for (const o of this.list) if (o.t === t) {
      const e = this.g.trepa.eixo(t, p.y + 1, _e);
      if (Math.abs(angDiff(o.a, Math.atan2(p.x - e.x, p.z - e.z))) < 0.95) return o;
    }
    return null;
  }

  // ---- Avisos ----
  provide(p, add) {
    const g = this.g, C = this.C, T = g.trepa, c = g.player.ctrl;
    if (this.O.mode || !T.pode()) return;
    const ham = g.held?.tool?.kind === 'hammer';
    for (const o of this.list) {
      if (Math.hypot(o.x - p.x, o.z - p.z) > (o.D || 3) + 3) continue;
      const N = BUILDS[o.k].name.toLowerCase();
      if (o.k === 'ponte') {
        if (!ham) continue;
        const s = clamp((p.x - o.x) * o.ux + (p.z - o.z) * o.uz, 0, o.D);
        add({ x: o.x + o.ux * s, y: p.y + 1, z: o.z + o.uz * s, r: 2, any: true, key: 'use', item: 'martelo', clip: 'build', pr: 0.2, text: `Desmontar ${N}`, fn: () => this.desmonta(o) });
        continue;
      }
      const E = o.E, em = o.k === 'degraus' ? { x: 0, z: 0 } : null, yf = o.k === 'degraus' ? o.d.y1 : o.y;
      if (em) this.naCasca(o.t, o.a, p.y + 1, em);
      const L = E.lugar(clamp(p.y, E.y0, yf), _a), x = em ? em.x : L.x - Math.sin(L.yaw + Math.PI) * L.d, z = em ? em.z : L.z - Math.cos(L.yaw + Math.PI) * L.d, d = Math.hypot(p.x - x, p.z - z);
      if (ham && d < 2) add({ x, y: p.y + 1, z, r: 2, key: 'use', item: 'martelo', clip: 'build', pr: 0.3, text: `Desmontar ${N}`, fn: () => this.desmonta(o) });
      // De baixo, de frente para os degraus
      if (p.y < yf - 1.2 && p.y > E.y0 - 1.2 && d < 1.75 && (p.x - x) * Math.sin(L.yaw + Math.PI) + (p.z - z) * Math.cos(L.yaw + Math.PI) > -0.1) add({ x, y: p.y + 1.3, z, r: 1.75, pr: 0.05, text: o.k === 'degraus' ? 'Subir pelos degraus' : 'Subir a escada', fn: () => T.naEscada(E, Math.max(p.y + 0.16, E.y0 + 0.25)) });
      // De cima, pela beirada. Os degraus saem no alçapão, que tem o próprio aviso
      else if (o.k !== 'degraus' && Math.abs(p.y - o.y) < 0.5 && Math.hypot(p.x - o.x, p.z - o.z) < 1.5) add({ x: o.x, y: p.y + 0.9, z: o.z, r: 1.6, pr: 0.1, any: Math.hypot(p.x - o.x, p.z - o.z) < 0.9, text: 'Descer a escada', fn: () => this.desce(E) });
    }
    for (const q of C.portas) {
      if (q.k !== 'alcapao' || !q.b.arv || !C.nucleo(q.b, q) || Math.abs(q.b.y + q.n * SOBE - p.y) > 0.4 || Math.hypot(q.pw.x - p.x, q.pw.z - p.z) > 1.7) continue;
      const t = q.b.arv - 1, Y = q.b.y + q.n * SOBE, A = this.alcapoes(t).find((e) => e.q === q), o = this.list.find((e) => e.t === t && Math.abs(angDiff(e.a, A.a)) < 0.3 && Math.abs(e.d.y1 - Y) < 0.3);
      add({ x: q.pw.x, y: p.y + 0.9, z: q.pw.z, r: 1.9, pr: 0.12, any: Math.hypot(q.pw.x - p.x, q.pw.z - p.z) < 0.8, text: o ? 'Descer pelos degraus' : 'Descer pelo tronco', off: (!o && T.recusa(t, g.veg.ty[t])) || '', fn: () => {
        if (!c.grounded) return;
        this.abreTampa(q, 1.6);
        o ? this.desce(o.E) : T.sobe(t, { y: Math.min(Y - SAI - 0.03, T.topo(t)), a: A.a, T: 0.95, desce: 1 });
      } });
    }
  }
  desce(E) {
    this.g.trepa.naEscada(E, E.y1 - 0.02, 0.95, 1);
  }

  // ---- A cada quadro ----
  update(dt) {
    const g = this.g, c = g.player.ctrl, p = c.pos, S = g.trepa.S, sobe = S || c.climb;
    // Quem passa pelo alçapão não esbarra a câmera nele
    g.phys.vaza = sobe ? (this.vz ??= (k) => g.phys.info.get(k.handle)?.p?.k !== 'alcapao') : undefined;
    for (const q of this.C.portas) if (q.k === 'alcapao') {
      const Y = q.b.y + q.n * SOBE;
      if (S && Y - p.y < 3.1 && p.y - Y < 0.3 && this.noVao(q, p.x, p.z, 0.3)) q.usa = 0.9;
      if (c.climb && q.usa > 0) q.usa = Math.max(q.usa, 0.5);
      if (q.usa > 0) {
        q.usa -= dt;
        this.C.tampa(q, q.usa > 0);
      }
    }
    const W = g.weather.wind || 0;
    for (const o of this.list) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      o.m.visible = d < 190;
      if (o.novo) {
        // Aparece crescendo do lugar onde está presa
        o.novo = Math.min(1, o.novo + dt * 2.6);
        const u = 1 - (1 - o.novo) ** 3;
        o.m.matrixWorld.copy(o.m.matrix.copy(o.M).scale(_s.set(1, o.k === 'ponte' ? 1 : 0.15 + 0.85 * u, o.k === 'ponte' ? 0.1 + 0.9 * u : 1)));
        if (o.novo >= 1) o.novo = 0;
        continue;
      }
      if (o.k !== 'escadaCorda' || d > 60) continue;
      // A corda balança com o vento e com quem sobe nela
      const em = S?.E === o.E, A = 0.003 + 0.006 * W + (em ? 0.010 + 0.012 * Math.min(1, Math.abs(S.vy)) : 0);
      o.amp = damp(o.amp ?? A, A, em ? 3 : 0.8, dt);
      o.th = (o.amp * Math.min(1, 4 / o.alt) + 0.004) * (Math.sin(g.t * (em ? 2.3 : 1.15) + o.seed * 6.3) + 0.4 * Math.sin(g.t * 2.9 + o.seed * 11)) + 0.01;
      o.m.matrixWorld.copy(o.m.matrix.copy(o.M).multiply(_m.makeRotationX(-o.th)));
    }
    if ((this.tp -= dt) <= 0) this.tp = 0.5, this.poda();
  }
  // Folhas que entrariam na casa somem: a caixa da casa na árvore mais próxima vai para o desenho da mata
  poda() {
    const g = this.g, p = g.player.ctrl.pos, H = vegU.uPodaH.value;
    let b = null, d = 95;
    for (const e of this.C.bases) if (e.arv && e.L.size) {
      const q = Math.hypot(e.x - p.x, e.z - p.z);
      if (q < d) d = q, b = e;
    }
    if (!b) return void H.set(0, 0, 0);
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, n0 = 1e9, n1 = -1e9;
    for (const q of b.L) if (classeDe(q.k) === 'f' && q.n >= 2) {
      a0 = Math.min(a0, q.i), a1 = Math.max(a1, q.i), c0 = Math.min(c0, q.j), c1 = Math.max(c1, q.j), n0 = Math.min(n0, q.n), n1 = Math.max(n1, q.n + 2);
    }
    if (n1 < 0) return void H.set(0, 0, 0);
    // As águas do telhado: a cumeeira corre onde a fileira mais alta termina
    const T = vegU.uPodaT.value.set(0, 0, 0, 0), R = [...b.L].filter((q) => classeDe(q.k) === 'r');
    if (R.length) {
      const n = Math.max(...R.map((q) => q.n)), x = (q) => (q.q & 1 ? (q.i + LADO[q.q & 3][0] / 2 - (a0 + a1) / 2) * G : (q.j + LADO[q.q & 3][1] / 2 - (c0 + c1) / 2) * G), L = R.filter((q) => q.n === n), e = L[0].q & 1;
      n1 = Math.max(n1, n + 1);
      if (L.every((q) => (q.q & 1) === e && Math.abs(x(q) - x(L[0])) < 0.1)) T.set(e, 1 - e, x(L[0]), SOBE / G);
    }
    H.set(((a1 - a0 + 1) * G) / 2 - 0.05, ((n1 - n0) * SOBE) / 2 + 0.1, ((c1 - c0 + 1) * G) / 2 - 0.05);
    vegU.uPoda.value.makeTranslation((-(a0 + a1) / 2) * G, (-(n0 + n1) / 2) * SOBE + 0.1, (-(c0 + c1) / 2) * G).multiply(b.inv);
    return H;
  }

  // ---- Persistência ----
  save() {
    const r = (v) => +v.toFixed(3);
    return this.list.map((o) => (o.k === 'ponte' ? [o.k, ...o.d.a.map(r), ...o.d.b.map(r), ...o.d.solo] : o.k === 'degraus' ? [o.k, o.t, r(o.a), r(o.d.y0), r(o.d.y1)] : [o.k, r(o.x), r(o.y), r(o.z), r(o.yaw), r(o.alt)]));
  }
  limpa() {
    for (const o of [...this.list]) this.tira(o);
  }
  load(d) {
    this.limpa();
    const T = { ponte: 8, degraus: 4, escadaMao: 5, escadaCorda: 5 }, v = this.g.veg;
    for (const s of list(d)) {
      if (!Array.isArray(s) || !T[s[0]] || s.length !== T[s[0]] + 1 || !s.slice(1).every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)) continue;
      const [k, ...n] = s;
      if (k === 'degraus') {
        const [t, a, y0, y1] = n;
        if (!Number.isInteger(t) || !(t >= 0 && t < v.tk.length) || v.tst[t] === 1 || v.tst[t] === 3 || y1 - y0 < 1 || y1 - y0 > 30) continue;
        this.cria(k, { t, a, y0, y1 });
      } else if (k === 'ponte') {
        const D = Math.hypot(n[3] - n[0], n[5] - n[2]);
        if (D < 2 || D > 26) continue;
        const o = this.cria(k, { a: n.slice(0, 3), b: n.slice(3, 6), solo: [n[6] ? 1 : 0, n[7] ? 1 : 0] });
        if ((!n[6] && !o.p) || (!n[7] && !o.q)) this.tira(o);
      } else {
        const [x, y, z, yaw, alt] = n;
        if (alt < 0.8 || alt > 20) continue;
        const o = this.cria(k, { x, y, z, yaw, alt });
        if (!o.p) this.tira(o);
      }
    }
  }
}
const _v = new Vector3(), _u = new Vector3(), _w = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _m = new Matrix4(), _x = new Vector3(1, 0, 0), _y = new Vector3(0, 1, 0), _r0 = { x: 0, y: 0, z: 0, w: 1 };
const _e = { x: 0, z: 0, r: 0 }, _e3 = { x: 0, z: 0, r: 0 }, _a = { x: 0, y: 0, z: 0, yaw: 0, d: 0 };
