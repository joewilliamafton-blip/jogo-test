// Construção rápida: plantas de casas inteiras e o canteiro que ergue uma delas peça por peça.
// Cada peça é uma peça comum da casa: depois de pronta dá para reforçar, trocar, abrir portas e continuar à mão.
import { Mesh, Matrix4, Vector3, Quaternion } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { ORDER } from '../render/order.js';
import { G, SOBE, junta, lugar, arremates } from './house-models.js';
import { custo, classeDe, AGUENTA } from './house.js';
import { CASA, MATS } from './items.js';
import { bus } from '../utils/events.js';
import { clamp } from '../utils/math.js';

// ---- Plantas ----
// Peça: [k, i, j, n, d, q], na malha da casa. A frente (porta) fica para +z
const TRACO = { '#': 'parede', o: 'janela', D: 'porta', '-': 'mureta' };
class Planta {
  constructor(id, name, desc) {
    Object.assign(this, { id, name, desc, L: [], en: [] });
  }
  p(k, i, j, n, d = 0, q = 0) {
    this.L.push([k, i, j, n, d, q]);
    return this;
  }
  // Piso de w por d células, sem as células de fora ("i,j")
  piso(x, z, w, d, n, fora = '') {
    for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) if (!fora.split(' ').includes(`${i},${j}`)) this.p('piso', i, j, n);
    return this;
  }
  // Fileira de peças em uma borda: d = 0 corre para +x, d = 1 corre para +z. Espaço é passagem livre
  fila(s, x, z, n, d) {
    [...s].forEach((c, a) => TRACO[c] && this.p(TRACO[c], d ? x : x + a, d ? z + a : z, n, d));
    return this;
  }
  // Quatro lados de um cômodo: fundo, esquerda, direita, frente
  sala(x, z, w, d, n, f, e, r, a) {
    return this.fila(f, x, z, n, 0).fila(e, x, z, n, 1).fila(r, x + w, z, n, 1).fila(a, x, z + d, n, 0);
  }
  // Duas águas com a cumeeira no meio e as empenas nas pontas
  duas(x, z, w, n, empena = true) {
    for (let i = x; i < x + w; i++) this.p('telhado', i, z + 1, n).p('telhado', i, z, n, 0, 2);
    if (empena) for (const i of [x, x + w]) this.p('empena', i, z, n, 1, 1).p('empena', i, z + 1, n, 1, 0);
    return this;
  }
  pilares(n, xs, zs) {
    for (const i of xs) for (const j of zs) this.p('pilar', i, j, n);
    return this;
  }
  // Planta que se ergue presa a uma árvore; f monta a versão para tronco grosso
  grosso(f) {
    const P = new Planta(this.id, this.name);
    f(P);
    this.arvore = 1;
    this.largo = P.L;
    return this;
  }
  // Entrada sem porta: ganha degraus sozinha quando fica acima do chão
  entrada(i, j, n = 0, d = 0) {
    this.en.push([i, j, n, d]);
    return this;
  }
}
const nova = (...a) => new Planta(...a);
export const PLANTAS = Object.fromEntries([
  nova('cabana', 'Cabana', 'Um cômodo com porta e janelas. A mais barata para passar a primeira noite.')
    .piso(0, 0, 2, 2, 0).sala(0, 0, 2, 2, 0, '#o', 'o#', '#o', 'D#').duas(0, 0, 2, 2),
  nova('casa', 'Casa com varanda', 'Sala grande de pé-direito alto e uma varanda coberta na frente.')
    .piso(0, 0, 3, 3, 0).sala(0, 0, 3, 2, 0, 'o#o', '#o', 'o#', 'oDo').sala(0, 0, 3, 2, 2, '---', '--', '--', '---').duas(0, 0, 3, 3)
    .pilares(0, [0, 1, 2, 3], [3]).p('telhado', 0, 2, 2).p('telhado', 1, 2, 2).p('telhado', 2, 2, 2)
    .fila('- -', 0, 3, 0, 0).fila('-', 0, 2, 0, 1).fila('-', 3, 2, 0, 1).entrada(1, 3),
  nova('sobrado', 'Sobrado', 'Dois andares com escada por dentro, varanda embaixo e sacada em cima.')
    .piso(0, 0, 3, 3, 0).sala(0, 0, 3, 2, 0, 'o#o', '#o', 'o#', 'oDo').p('escada', 1, 0, 0, 0, 3)
    .pilares(0, [0, 1, 2, 3], [3]).fila('- -', 0, 3, 0, 0).fila('-', 0, 2, 0, 1).fila('-', 3, 2, 0, 1).entrada(1, 3)
    .piso(0, 0, 3, 3, 2, '1,0').sala(0, 0, 3, 2, 2, 'o#o', 'o#', '#o', 'oDo').p('mureta', 1, 1, 2, 0).p('mureta', 1, 0, 2, 1)
    .fila('---', 0, 3, 2, 0).fila('-', 0, 2, 2, 1).fila('-', 3, 2, 2, 1).duas(0, 0, 3, 4),
  nova('palafita', 'Palafita', 'Erguida em pilares, longe da água e dos bichos. Boa para margem, mangue e areia.')
    .pilares(0, [0, 1, 2], [0, 1, 2, 3]).p('escada', 0, 3, 0, 0, 0).piso(0, 0, 2, 3, 2).sala(0, 0, 2, 2, 2, 'oo', '#o', 'o#', '#D')
    .fila(' -', 0, 3, 2, 0).fila('-', 0, 2, 2, 1).fila('-', 2, 2, 2, 1).duas(0, 0, 2, 4),
  nova('mirante', 'Mirante', 'Torre aberta de três níveis para ver longe e caçar com o arco lá de cima.')
    .pilares(0, [0, 1, 2, 3], [0, 2]).p('escada', 1, 0, 0, 0, 3).piso(0, 0, 3, 2, 2, '1,0').sala(0, 0, 3, 2, 2, '---', '--', '--', '---').p('mureta', 1, 1, 2, 0).p('mureta', 1, 0, 2, 1)
    .pilares(2, [0, 1, 2, 3], [0, 2]).p('escada', 1, 0, 2, 0, 3).piso(0, 0, 3, 2, 4, '1,0').sala(0, 0, 3, 2, 4, '---', '--', '--', '---').p('mureta', 1, 1, 4, 0).p('mureta', 1, 0, 4, 1)
    .pilares(4, [0, 1, 2, 3], [0, 2]).duas(0, 0, 3, 6, false),
  nova('forte', 'Forte', 'Muro alto em volta de um pátio, com portão e dois passeios para vigiar por cima dele.')
    .sala(0, 0, 5, 5, 0, '#####', '#####', '#####', '##D##').p('escada', 0, 1, 0, 0, 0).p('escada', 4, 3, 0, 0, 2).piso(0, 0, 5, 1, 2).piso(0, 4, 5, 1, 2)
    .fila('-----', 0, 0, 2, 0).fila('-----', 0, 5, 2, 0).p('mureta', 0, 0, 2, 1).p('mureta', 5, 0, 2, 1).p('mureta', 0, 4, 2, 1).p('mureta', 5, 4, 2, 1),
  nova('galpao', 'Galpão', 'Coberta larga e aberta na frente, com chão de terra. Serve de oficina e de garagem.')
    .fila('###', 0, 0, 0, 0).fila('##', 0, 0, 0, 1).fila('##', 3, 0, 0, 1).pilares(0, [0, 3], [2]).fila('###', 0, 0, 2, 0)
    .p('mureta', 0, 0, 2, 1).p('mureta', 3, 0, 2, 1).p('empena', 0, 1, 2, 1, 0).p('empena', 3, 1, 2, 1, 0).p('empena', 0, 0, 3, 1, 0).p('empena', 3, 0, 3, 1, 0)
    .p('telhado', 0, 1, 2).p('telhado', 1, 1, 2).p('telhado', 2, 1, 2).p('telhado', 0, 0, 3).p('telhado', 1, 0, 3).p('telhado', 2, 0, 3),
  // Nas árvores: o tronco passa na quina das quatro células do meio. Tronco grosso passa pelo meio da célula 0,0 (lista `largo`)
  nova('plataforma', 'Plataforma', 'Piso preso no tronco, com alçapão para quem sobe por ele. É o começo de qualquer casa na árvore.')
    .p('alcapao', 0, 0, 0).piso(-1, -1, 2, 2, 0, '0,0').grosso((P) => P.p('alcapao', 0, 0, 0).piso(-1, -1, 3, 3, 0, '0,0')),
  nova('arvore', 'Casa na árvore', 'Um quarto em volta do tronco, com alçapão, janelas, porta e varanda.')
    .p('alcapao', 0, -1, 0, 0, 1).piso(-1, -1, 2, 3, 0, '0,-1').sala(-1, -1, 2, 2, 0, 'oo', 'o#', 'o#', '#D').fila('- ', -1, 2, 0, 0).fila('-', -1, 1, 0, 1).fila('-', 1, 1, 0, 1).duas(-1, -1, 2, 2)
    .grosso((P) => {
      P.p('alcapao', 0, 0, 0, 0, 0).piso(-1, -1, 3, 4, 0, '0,0').sala(-1, -1, 3, 3, 0, 'o#o', 'o#o', 'o#o', 'oDo').fila('- -', -1, 3, 0, 0).fila('-', -1, 2, 0, 1).fila('-', 2, 2, 0, 1);
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) P.p('teto', i, j, 2);
    }),
].map((P) => [P.id, P]));

// De baixo para cima; no mesmo nível: piso, pilar, parede, escada, viga e telhado
// Escada que nasce no alto se segura no piso onde chega: vem logo depois dele
const FASE = { f: 0, p: 1, w: 2, s: 3, v: 4, r: 5 }, ordem = (a) => (a[0] === 'escada' && a[3] ? (a[3] + 2) * 10 + 0.5 : a[3] * 10 + FASE[classeDe(a[0])]);
for (const P of Object.values(PLANTAS)) {
  for (const L of [P.L, P.largo || []]) L.sort((a, b) => ordem(a) - ordem(b) || b[2] - a[2] || a[1] - b[1]);
  // Tamanho em células: as bordas e quinas ficam meia célula para trás do próprio número
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0;
  for (const [k, i, j, n, d] of P.L) {
    const c = classeDe(k), w = c === 'w' || c === 'v', a = c === 'p' || (w && d) ? 0 : 1, b = c === 'p' || (w && !d) ? 0 : 1;
    x0 = Math.min(x0, i), x1 = Math.max(x1, i + a), z0 = Math.min(z0, j), z1 = Math.max(z1, j + b), y1 = Math.max(y1, n + (c === 'f' ? 0 : c === 'r' || k === 'mureta' || k === 'empena' ? 1 : 2));
  }
  Object.assign(P, { z1, w: x1 - x0, d: z1 - z0, alto: y1, cx: (x0 + x1 - 1) / 2, cz: (z0 + z1 - 1) / 2 });
}
const peca = (a, t) => ({ k: a[0], t, i: a[1], j: a[2], n: a[3], d: a[4], q: a[5], o: 0 });
// Material de uma lista de peças: [[item, n], …]
export function soma(L, t) {
  const S = new Map();
  for (const a of L) for (const [id, n] of custo(a[0], t)) S.set(id, (S.get(id) || 0) + n);
  return [...S];
}
// Desenho leve da lista inteira, com os arremates quando a casa está completa
export function plantaGeo(L, t, fim = true, tronco = false) {
  const P = L.map((a) => peca(a, t));
  return junta([...P.map((p) => ({ k: p.k, t, M: lugar(p.k, p.i, p.j, p.n, p.d, p.q) })), ...(fim ? arremates(P) : []), ...(tronco ? [{ k: 'tronco', t, M: lugar('pilar', 0, 0, 0) }] : [])], 1);
}
const PASSO = 0.2, PERTO = 9; // segundos por peça; até onde se afastar sem parar a obra
const nPecas = (n) => `${n} ${n === 1 ? 'peça' : 'peças'}`;

export class Rapida {
  constructor(g, obra) {
    this.g = g;
    this.obra = obra;
    this.casa = obra.casa;
  }
  // Quantas peças, na ordem da obra, dá para erguer com o que se tem agora
  alcance(L, t) {
    const T = new Map(), C = this.casa;
    let n = 0;
    for (const a of L) {
      for (const [id, q] of custo(a[0], t)) {
        if (!T.has(id)) T.set(id, C.conta(id));
        if (T.get(id) < q) return n;
      }
      for (const [id, q] of custo(a[0], t)) T.set(id, T.get(id) - q);
      n++;
    }
    return n;
  }

  // ---- Escolher o lugar ----
  start(id, t) {
    const P = PLANTAS[id], O = this.obra;
    if (!P) return;
    O.cancel(true);
    this.casa.t = t;
    const x = new Mesh(plantaGeo(P.L, t), O.ghostMat), b = { M: new Matrix4(), inv: new Matrix4(), S: new Map(), L: new Set(), pe: 1, x: 0, y: 0, z: 0, yaw: 0, r: 3 };
    x.matrixAutoUpdate = x.frustumCulled = false;
    x.renderOrder = ORDER.PREVIA;
    this.g.scene.add(x);
    // A planta inteira numa malha de mentira: serve para conferir o apoio sem criar nada
    const L = P.L.map((a) => peca(a, t));
    for (const p of L) this.casa.ensaia(b, p);
    O.mode = { planta: P, t, k: P.id, rot: 0, ok: false, why: null, m: [x], b, L, A: L.map((p) => this.casa.apoios(b, p)), V: null, mt: 0 };
    bus.emit('buildMode', { k: P.id });
  }
  mira(m) {
    const g = this.g, C = this.casa, p = g.player.ctrl.pos, y0 = g.player.cam.yaw + Math.PI, P = m.planta;
    C.olho();
    const A = C.alvo(), dx = A.x - p.x, dz = A.z - p.z, D = Math.hypot(dx, dz), h = [Math.sin(y0), Math.cos(y0)], par = !(m.rot & 1), meio = ((par ? P.d : P.w) * G) / 2;
    let r = clamp(D, meio + 1.6, meio + 13), yaw = Math.round(y0 / 0.2618) * 0.2618 + Math.PI + (m.rot * Math.PI) / 2, x = p.x + h[0] * r, z = p.z + h[1] * r;
    // Perto de outra construção, entra no esquadro e na malha dela
    const ref = C.bases.reduce((a, b) => {
      const d = Math.hypot(b.x - x, b.z - z) - b.r - Math.max(P.w, P.d) * G * 0.5;
      return d < a[1] ? [b, d] : a;
    }, [null, 1.6])[0];
    if (ref) yaw = ref.yaw + Math.round((yaw - ref.yaw) / (Math.PI / 2)) * (Math.PI / 2);
    const s = Math.sin(yaw), c = Math.cos(yaw), cx = P.cx * G, cz = P.cz * G;
    x -= cx * c + cz * s;
    z -= -cx * s + cz * c;
    if (ref) {
      _v.set(x, 0, z).applyMatrix4(ref.inv);
      _v.set(Math.round(_v.x / G) * G, 0, Math.round(_v.z / G) * G).applyMatrix4(ref.M);
      x = _v.x, z = _v.z;
    }
    const b = m.b, poe = (y) => {
      Object.assign(b, { x, y, z, yaw });
      b.inv.copy(b.M.makeRotationY(yaw).setPosition(x, y, z)).invert();
    };
    poe(0);
    // Altura da casa: a menor que deixa tudo acima do terreno e da água
    const w = g.world, F = new Set(m.L.filter((q) => q.n === 0 && classeDe(q.k) === 'f').map((q) => q.i + ',' + q.j));
    let y = -1e9, baixo = 99, alto = -1e9, fundo = 1e9, raso = 1e9, porta = -1e9;
    for (const q of m.L) {
      const k = classeDe(q.k);
      if (k === 'f' && q.n < 3) {
        y = Math.max(y, C.relevo(b, q.i, q.j).a + 0.09 - q.n * SOBE + (q.n ? 0.25 : 0));
        baixo = Math.min(baixo, q.n);
      } else if (q.n === 0 && k === 's') y = Math.max(y, C.pe(b, q) + 0.02);
      else if (q.n === 0 && k === 'w' && !F.size) {
        const f = C.faixa(b, q);
        alto = Math.max(alto, f.a), fundo = Math.min(fundo, f.z), raso = Math.min(raso, f.a);
        if (q.k === 'porta') porta = f.a;
      }
    }
    // Muro direto na terra: em terreno torto entra um pouco no chão da parte alta, sem tampar o portão
    if (!F.size && alto > -1e8) y = Math.max(y, Math.min(alto, Math.max(Math.min(fundo + 1.5, raso + 0.95), alto - 0.6, porta)) + 0.02);
    for (const q of m.L) if (classeDe(q.k) === 'f' && q.n === baixo) {
      _v.set(q.i * G, 0, q.j * G).applyMatrix4(b.M);
      const l = w.waterLevel(_v.x, _v.z);
      if (l > w.heightAt(_v.x, _v.z)) y = Math.max(y, l + 0.42 - baixo * SOBE);
    }
    if (ref && Math.abs(ref.y - y) < 0.45 && ref.y > y - 0.02) y = ref.y;
    poe(y);
    if (ref && m.ref !== ref) m.pulso = 1, bus.emit('encaixou', { k: P.id });
    m.ref = ref;
  }
  check(m) {
    const g = this.g, C = this.casa, P = m.planta, b = m.b, w = g.world, c = g.player.ctrl;
    if (c.inCave) return 'Só ao ar livre';
    if (C.n + m.L.length > AGUENTA) return 'Limite de peças atingido';
    // Terreno: ninguém enterrado, e tudo com apoio
    for (const q of m.L) {
      const e = q.n < 2 && C.coberta(b, q);
      if (e) return 'Terreno inclinado demais aqui';
      _v.set(q.i * G, 0, q.j * G).applyMatrix4(b.M);
      if (w.lavaLevel(_v.x, _v.z) > -900) return 'Quente demais aqui';
    }
    for (const q of m.L) q.v = C.firme(b, q) ? 0 : Infinity;
    for (let mudou = true; mudou;) {
      mudou = false;
      m.L.forEach((q, i) => {
        for (const [a, k] of m.A[i]) if (a.v + k < q.v && a.v + k <= MATS[q.t].vao) q.v = a.v + k, mudou = true;
      });
    }
    if (m.L.some((q) => q.v === Infinity)) return !m.L.some((q) => C.firme(b, q)) ? 'Fundo demais aqui' : 'Terreno inclinado demais aqui';
    // Porta alta demais para os degraus alcançarem
    for (const [i, j, n, d] of [...P.en, ...m.L.filter((q) => q.k === 'porta' && q.n < 2 && q.j === P.z1).map((q) => [q.i, q.j, q.n, q.d])]) {
      _v.set((i - (d ? 0.5 : 0)) * G, 0, (j - (d ? 0 : 0.5)) * G + 1).applyMatrix4(b.M);
      if (b.y + n * SOBE - w.heightAt(_v.x, _v.z) > 1.55 && w.waterLevel(_v.x, _v.z) < b.y) return 'A entrada fica alta demais. Gire a casa ou mude o lugar';
    }
    // Caixa inteira livre de árvores, pedras, ruínas e de outras construções
    const hy = (P.alto * SOBE) / 2 - 0.2;
    _v.set(P.cx * G, hy + 0.3, P.cz * G).applyMatrix4(b.M);
    _q.setFromRotationMatrix(b.M);
    let t = null;
    g.phys.rw.intersectionsWithShape(_v, _q, new RAPIER.Cuboid((P.w * G) / 2 - 0.14, hy, (P.d * G) / 2 - 0.14), (k) => {
      const e = g.phys.info.get(k.handle);
      if (!e || ['terrain', 'plant', 'stump', 'root', 'player'].includes(e.type)) return true;
      t = e;
      return false;
    }, undefined, GROUP.Q_SOLID);
    if (t) return t.type === 'tree' ? 'Uma árvore está no caminho' : t.type === 'rock' ? 'Uma pedra está no caminho' : t.type === 'build' ? 'Já existe uma construção aqui' : 'Algo está no caminho';
    _w.copy(c.pos).applyMatrix4(b.inv);
    if (Math.abs(_w.x - P.cx * G) < (P.w * G) / 2 + 0.3 && Math.abs(_w.z - P.cz * G) < (P.d * G) / 2 + 0.3) return 'Dê um passo para trás';
    return this.alcance(P.L, m.t) ? null : C.falta(custo(P.L[0][0], m.t));
  }
  preview(dt) {
    const g = this.g, m = this.obra.mode;
    if (g.dead || g.player.ctrl.swim) return this.obra.cancel();
    this.mira(m);
    if ((m.mt -= dt) <= 0) {
      m.mt = 0.15;
      m.why = this.check(m);
      m.ok = !m.why;
    }
    const b = m.b, V = (m.V ??= [b.x, b.y, b.z, b.yaw]), f = Math.hypot(V[0] - b.x, V[2] - b.z) > 9 ? 1 : 1 - Math.exp(-16 * dt), x = m.m[0];
    [b.x, b.y, b.z].forEach((v, i) => (V[i] += (v - V[i]) * f));
    V[3] += Math.atan2(Math.sin(b.yaw - V[3]), Math.cos(b.yaw - V[3])) * f;
    m.pulso = Math.max(0, (m.pulso || 0) - dt * 4);
    this.obra.ghostU.uGhost.value.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2])).multiplyScalar(1 + 1.3 * m.pulso);
    x.matrixWorld.copy(x.matrix.makeRotationY(V[3]).setPosition(V[0], V[1], V[2]));
  }
  confirm() {
    const g = this.g, m = this.obra.mode;
    if (g.busy) return;
    this.mira(m);
    m.why = this.check(m);
    m.ok = !m.why;
    if (m.why) return bus.emit('buildDeny', { why: m.why });
    const P = m.planta, { x, y, z, yaw } = m.b, c = g.player.ctrl.pos;
    g.act('monta', {
      faceYaw: Math.atan2(x - c.x, z - c.z), aimY: 1, hit: () => {
        if (this.obra.mode !== m) return;
        this.obra.cancel();
        const b = this.casa.base(x, y, z, yaw);
        b.en = P.en.map((e) => [...e]);
        b.obra = { id: P.id, t: m.t, L: P.L.map((a) => [...a]), n: P.L.length, anda: true, s: 0 };
        this.fantasma(b);
        const n = this.alcance(b.obra.L, m.t);
        bus.emit('toast', { t: n < P.L.length ? `${P.name}: há material para ${n} de ${nPecas(P.L.length)}. O resto fica marcado no terreno.` : `${P.name}: ${nPecas(P.L.length)}, subindo.` });
      },
    });
  }

  // ---- Canteiro ----
  // O que ainda falta fica desenhado de leve no lugar
  fantasma(b) {
    const g = this.g, o = b.obra;
    if (b.fan) {
      g.scene.remove(b.fan);
      b.fan.geometry.dispose();
      b.fan = null;
    }
    if (!o?.L.length) return;
    const x = (b.fan = new Mesh(plantaGeo(o.L, o.t, o.L.length === o.n), this.obra.faltaMat));
    x.matrixAutoUpdate = false;
    x.renderOrder = ORDER.PREVIA;
    x.matrixWorld.copy(x.matrix.copy(b.M));
    g.scene.add(x);
  }
  get ativa() {
    return this.casa.bases.find((b) => b.obra?.anda);
  }
  para(b, why) {
    const o = b.obra;
    if (!o) return;
    o.anda = false;
    this.casa.muda(b, true);
    if (why) bus.emit('toast', { t: `${PLANTAS[o.id].name}: obra parada, ${o.n - o.L.length} de ${nPecas(o.n)} no lugar. ${why}`, k: 'warn' });
  }
  segue(b) {
    const o = b.obra, falta = !this.alcance(o.L, o.t) && this.casa.falta(custo(o.L[0][0], o.t));
    if (falta) return bus.emit('toast', { t: `${falta}.`, k: 'warn' });
    o.anda = true;
    o.s = 0;
  }
  desiste(b) {
    b.obra = null;
    this.fantasma(b);
    this.casa.muda(b, true);
  }
  ergue(b, dt) {
    const g = this.g, o = b.obra, C = this.casa, c = g.player.ctrl;
    if (g.dead || g.sleeping || Math.hypot(b.x - c.pos.x, b.z - c.pos.z) > Math.max(b.r, raio(PLANTAS[o.id])) + PERTO) return this.para(b, 'Volte para perto dela para continuar.');
    if ((o.s -= dt) > 0) return;
    o.s = PASSO;
    let why = null;
    // Se alguém está no caminho de uma peça, ou falta o apoio dela, passa para outra
    const i = o.L.findIndex((a, k) => k < 24 && (!(why = C.confere(b, peca(a, o.t))) || (/^Já existe/.test(why) && ((why = null), true))));
    if (i < 0) {
      const f = C.falta(custo(o.L[0][0], o.t));
      if (f) return this.para(b, `${f}.`);
      o.trava = (o.trava || 0) + PASSO;
      if (o.trava > 4) o.trava = 0, this.para(b, `${why}.`);
      return;
    }
    o.trava = 0;
    const a = o.L.splice(i, 1)[0], p = peca(a, o.t);
    if (C.confere(b, p) === null) {
      C.gasta(custo(p.k, p.t));
      const q = C.poe(b, p, true);
      C.muda(b);
      C.empurra(q);
      C.poeira(q, 3);
      g.stats.built++;
      bus.emit('built', { x: q.w.x, y: q.w.y, z: q.w.z, k: p.k, mat: p.t, rapido: 1 });
      // Parado por perto, quem constrói acompanha com o martelo
      if (!g.busy && !g.sitting && c.ground && !c.swim && Math.hypot(c.vel.x, c.vel.z) < 0.4) g.act('monta', { faceYaw: Math.atan2(q.w.x - c.pos.x, q.w.z - c.pos.z), aimY: clamp(q.w.y - c.pos.y, 0.4, 2), speed: 1.5 });
    }
    this.fantasma(b);
    if (o.L.length) return;
    b.obra = null;
    C.muda(b, true);
    bus.emit('toast', { t: `Obra pronta: ${PLANTAS[o.id].name.toLowerCase()}.`, k: 'good' });
    bus.emit('casaPronta', { x: b.x, y: b.y, z: b.z, id: o.id });
  }
  update(dt) {
    for (const b of this.casa.bases) if (b.obra) {
      if (b.obra.anda) this.ergue(b, dt);
      if (b.fan) b.fan.visible = Math.hypot(b.x - this.g.player.ctrl.pos.x, b.z - this.g.player.ctrl.pos.z) < b.r + 70;
    }
    const k = 0.75 + 0.25 * Math.sin(this.g.t * 2.2);
    this.obra.faltaU.uGhost.value.set(0.5 * k, 0.62 * k, 0.7 * k);
  }
  provide(p, add) {
    if (this.obra.mode) return;
    for (const b of this.casa.bases) {
      const o = b.obra;
      if (!o || Math.hypot(b.x - p.x, b.z - p.z) > b.r + 4) continue;
      // Oferece no ponto mais perto do que falta
      let e = null, d = 3.4;
      for (const a of o.L) {
        if (a[3] - (b.an || 0) > 3) continue;
        const M = lugar(a[0], a[1], a[2], 0, a[4], a[5]).elements, D = _v.set(M[12], 0, M[14]).applyMatrix4(b.M).distanceTo(_w.set(p.x, b.y, p.z));
        if (D < d) d = D, e = { x: _v.x, z: _v.z };
      }
      if (!e) continue;
      const base = { ...e, y: p.y + 1, r: 3.6, any: true, item: 'martelo' };
      if (o.anda) add({ ...base, pr: -0.1, text: `Parar a obra (faltam ${o.L.length})`, fn: () => this.para(b) });
      else {
        add({ ...base, pr: 0.15, text: `Continuar a obra (${o.L.length === 1 ? 'falta 1 peça' : `faltam ${nPecas(o.L.length)}`})`, fn: () => this.segue(b) });
        add({ ...base, pr: 0.15, key: 'use', text: 'Desistir do que falta', fn: () => this.desiste(b) });
      }
    }
  }
  // Registro da obra parada: planta, material e as peças que faltam
  save(b) {
    const o = b.obra;
    return { e: b.en || [], ...(o ? { o: [o.id, o.t, o.n, o.L] } : 0) };
  }
  load(b, d) {
    const ok = (a, n) => Array.isArray(a) && a.slice(n).every((v) => Number.isInteger(v) && Math.abs(v) < 60);
    if (Array.isArray(d?.e)) b.en = d.e.filter((a) => ok(a, 0) && a.length === 4).slice(0, 4);
    const [id, t, n, L] = Array.isArray(d?.o) ? d.o : [];
    if (!PLANTAS[id] || !MATS[t] || !Array.isArray(L)) return;
    const l = L.filter((a) => CASA[a?.[0]] && a.length === 6 && ok(a, 1));
    if (!l.length) return;
    b.obra = { id, t, n: Math.max(l.length, Number.isInteger(n) ? n : 0), L: l, anda: false, s: 0 };
    this.fantasma(b);
  }
}
// Do canto de origem até o ponto mais longe da planta: é a distância que conta como "perto da obra"
const raio = (P) => Math.hypot(Math.abs(P.cx) + P.w / 2, Math.abs(P.cz) + P.d / 2) * G + 1;
const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion();
