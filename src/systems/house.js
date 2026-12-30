// Casa por peças: malha de encaixe, apoio, reforço, conserto, portas, colisão e desenho em blocos.
import { Mesh, Matrix4, Vector3, Quaternion } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { ORDER } from '../render/order.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { G, H, LAJE, SOBE, casaGeo, junta, lugar, arremates, solidos, POSE } from './house-models.js';
import { CASA, MATS, ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { clamp, damp, list, rnd } from '../utils/math.js';

const M = G / 2, BL = 3, MAX = 420, PERNA = 3.2; // meia célula, células por bloco de desenho, limite de peças, estaca mais comprida
export const ORDEM = Object.keys(MATS);
const TIPO = { piso: 'f', parede: 'w', janela: 'w', porta: 'w', mureta: 'w', empena: 'w', telhado: 'r', escada: 's', pilar: 'p', viga: 'v' };
const ALT = { parede: 2, janela: 2, porta: 2, mureta: 1, empena: 1, escada: 2, pilar: 2 }; // altura em meios andares
const LADO = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // também é para onde sobe o telhado ou a escada de giro q
const POSES = { parede: ['Em pé', 'De lado', 'Deitada'], janela: ['Em pé', 'De lado', 'Deitada'], pilar: ['Em pé', 'Deitado'] };
// Peças que dividem o mesmo botão da barra
export const FAMILIA = [['piso'], ['parede', 'janela', 'porta', 'mureta', 'empena'], ['telhado'], ['escada'], ['pilar']];

const classe = (p) => (p.o === 2 ? 'f' : TIPO[p.k]);
const vaga = (c, i, j, n, d = 0) => (c === 'w' || c === 'v' ? `${c}${i},${j},${n},${d}` : `${c}${i},${j},${n}`);
const altura = (p) => { const c = classe(p); return c === 'f' || c === 'r' || c === 'v' ? 1 : ALT[p.k]; };
const vagas = (p) => Array.from({ length: altura(p) }, (_, e) => vaga(classe(p), p.i, p.j, p.n + e, p.d));
const topo = (p) => (classe(p) === 'f' || classe(p) === 'v' ? p.n : p.n + altura(p));
const borda = (i, j, s) => (s === 0 ? [i, j, 0] : s === 1 ? [i, j, 1] : s === 2 ? [i, j + 1, 0] : [i + 1, j, 1]);
const lados = (i, j, d) => (d ? [[i, j], [i - 1, j]] : [[i, j], [i, j - 1]]); // células dos dois lados de uma borda
const pontas = (i, j, d) => (d ? [[i, j], [i, j + 1]] : [[i, j], [i + 1, j]]); // quinas nas pontas de uma borda
const juntoDaQuina = (i, j) => [[i, j, 0], [i - 1, j, 0], [i, j, 1], [i, j - 1, 1]]; // bordas que chegam numa quina
const matriz = (p) => {
  const L = lugar(p.o === 2 ? 'piso' : p.k, p.i, p.j, p.n, p.o === 2 ? 0 : p.d, p.q);
  return p.o ? L.multiply(POSE[p.o]) : L;
};
// Pontos da peça que o olhar procura
const PTS = {
  w2: [[0, 1.06, 0], [0.6, 1.06, 0], [-0.6, 1.06, 0], [0, 0.4, 0], [0, 1.75, 0]], w1: [[0, 0.46, 0], [0.6, 0.46, 0], [-0.6, 0.46, 0], [0, 0.15, 0], [0, 0.85, 0]],
  f: [[0, 0, 0], [0.6, 0, 0], [-0.6, 0, 0], [0, 0, 0.6], [0, 0, -0.6]], r: [[0, 0.6, 0], [0.6, 0.6, 0], [-0.6, 0.6, 0], [0, 0.3, 0.6], [0, 0.9, -0.6]],
  s: [[0, 1.2, 0], [0, 0.6, 0.6], [0, 1.8, -0.6]], p: [[0, 1.2, 0], [0, 0.5, 0], [0, 1.9, 0]], v: [[0, 0, 0], [0.6, 0, 0], [-0.6, 0, 0]],
};
const pts = (p) => (TIPO[p.k] === 'w' ? PTS['w' + ALT[p.k]] : PTS[TIPO[p.k]]);
// Quanto de luz passa por cada parede, na metade de baixo e na de cima
const PASSA = { parede: [0, 0], janela: [0.30, 0.42], porta: [0.40, 0.34], mureta: [0], empena: [0.05] }, FRESTA = { palha: 0.10, bambu: 0.12, madeira: 0.03, pedra: 0, ferro: 0 };
const SOM = { palha: 'madeira', bambu: 'madeira', madeira: 'madeira', pedra: 'pedra', ferro: 'metal' }, PISA = { palha: 'leaves', bambu: 'wood', madeira: 'wood', pedra: 'rock', ferro: 'metal' };
const COR = { palha: [0.5, 0.42, 0.22], bambu: [0.45, 0.42, 0.2], madeira: [0.4, 0.3, 0.2], pedra: [0.42, 0.41, 0.38], ferro: [0.4, 0.42, 0.44] };
const NADA = { casa: 1 };
export const custo = (k, t) => CASA[k].need[t];

export class Casa {
  constructor(g, obra) {
    this.g = g;
    this.obra = obra;
    this.bases = [];
    this.uid = 0;
    this.pid = 0;
    this.n = 0;
    this.nasce = []; // peças recém-colocadas, crescendo
    this.caem = []; // peças que perderam o apoio, caindo
    this.portas = new Set();
    this.fila = new Set(); // blocos para redesenhar
    this.k = 'parede';
    this.t = null; // material escolhido; vazio = o melhor que dá para pagar
    this.solta = false; // encaixe desligado: o piso vai para onde se olha
    // Árvore que cai em cima quebra o que estiver embaixo
    bus.on('treeImpact', (e) => this.fereEm(e.x, e.y + 1, e.z, 3, e.e * (e.big ? 260 : 110)));
  }

  // ---- Modo de construção ----
  start(k, t) {
    this.obra.cancel(true);
    if (t) this.t = t;
    else if (!this.t || !this.g.inv.has(custo(k, this.t))) this.t = [...ORDEM].reverse().find((m) => this.g.inv.has(custo(k, m))) || this.t || 'palha';
    this.k = k;
    this.obra.mode = { ...NADA, k, rot: 0, o: 0, ok: false, why: null, tool: null, m: [], x: 0, z: 0 };
    this.mt = 0;
    this.troca();
    bus.emit('buildMode', { k });
  }
  get modo() {
    return this.obra.mode?.casa ? this.obra.mode : null;
  }
  // Peça que será colocada: pilar deitado é uma viga
  get peca() {
    const m = this.modo;
    return m.k === 'pilar' && m.o === 1 ? 'viga' : m.k;
  }
  // Botões do modo de construção
  controla(P, H, dt) {
    const m = this.modo;
    for (let i = 0; i < FAMILIA.length; i++) if (P['slot' + i]) this.familia(i);
    if (P['slot' + FAMILIA.length]) this.ferramenta('reforca');
    if (P.drop) this.ferramenta('desmonta');
    if (P.slotNext || P.slotPrev) this.passa(P.slotNext ? 1 : -1);
    if (P.rotate) this.gira(1);
    if (P.use) this.vira();
    if (P.dodge) this.material(1);
    if (P.encaixe) this.encaixe();
    // Botão segurado continua a obra: basta ir andando
    this.seg = H.attack ? (this.seg || 0) + dt : 0;
    if (P.attack || P.interact || (this.seg > 0.45 && m.ok && !m.tool && !this.g.busy)) this.confirm();
    if (P.block || P.build) this.obra.cancel();
  }
  // Próxima peça da lista inteira
  passa(s) {
    const L = FAMILIA.flat(), i = L.indexOf(this.modo.k);
    this.escolhe(L[(i + s + L.length) % L.length]);
  }
  escolhe(k) {
    const m = this.modo;
    if (!m) return;
    m.tool = null;
    this.k = m.k = k;
    m.o = m.rot = 0;
    this.troca();
  }
  // Botão da família: a mesma escolha de novo passa para a próxima variação
  familia(i) {
    const m = this.modo, F = FAMILIA[i];
    if (!m || !F) return;
    const at = F.indexOf(m.k);
    this.ult ??= {};
    if (at >= 0 && !m.tool) this.ult[i] = F[(at + 1) % F.length];
    this.escolhe(this.ult[i] || F[0]);
  }
  ferramenta(q) {
    const m = this.modo;
    if (!m) return;
    m.tool = m.tool === q ? null : q;
    bus.emit('ui', { k: 'toque' });
    this.troca();
  }
  material(t) {
    const m = this.modo;
    this.t = typeof t === 'string' ? t : ORDEM[(ORDEM.indexOf(this.t) + (t || 1) + ORDEM.length) % ORDEM.length];
    if (m) this.troca();
  }
  gira(s = 1) {
    if (this.modo) this.modo.rot += s;
    this.mt = 0;
  }
  // Em pé, de lado ou deitada
  vira() {
    const m = this.modo, P = m && POSES[m.k];
    if (!P || m.tool) return false;
    m.o = (m.o + 1) % P.length;
    this.troca();
    return true;
  }
  pose() {
    const m = this.modo;
    return (m && !m.tool && POSES[m.k]?.[m.o]) || '';
  }
  encaixe() {
    this.solta = !this.solta;
    this.mt = 0;
    bus.emit('toast', { t: this.solta ? 'Encaixe desligado: o piso começa onde você olhar.' : 'Encaixe ligado: as peças se juntam sozinhas.' });
  }
  // Troca o desenho da prévia
  troca() {
    const m = this.modo, g = this.g;
    if (!m) return;
    this.mt = 0;
    for (const x of m.m) g.scene.remove(x);
    const poe = (geo) => {
      const x = new Mesh(geo, this.obra.ghostMat);
      x.matrixAutoUpdate = x.frustumCulled = x.visible = false;
      x.renderOrder = ORDER.PREVIA;
      g.scene.add(x);
      return x;
    };
    m.alvo = null;
    m.m = m.tool ? [] : [poe(casaGeo(this.peca, this.t)), ...(m.k === 'porta' ? [poe(casaGeo('folha', this.t))] : [])];
    this.poeM = poe;
  }

  // ---- Olhar ----
  olho() {
    const e = this.g.camera.matrixWorld.elements, p = this.g.player.ctrl.pos;
    _E.set(e[12], e[13], e[14]);
    _D.set(-e[8], -e[9], -e[10]);
    _P.set(p.x, p.y + 1.2, p.z);
  }
  // Distância do olhar até a vaga, mais um pouco pela distância até ela
  nota(b, p) {
    _m.multiplyMatrices(b.M, matriz(p));
    let lat = 9, dist = 9;
    pts(p).forEach((q, i) => {
      _v.set(q[0], q[1], q[2]).applyMatrix4(_m);
      if (!i) dist = _v.distanceTo(_P);
      if (_w.copy(_v).sub(_P).dot(_D) < -0.7) return;
      const t = _w.copy(_v).sub(_E).dot(_D);
      if (t > 0.2) lat = Math.min(lat, _w.addScaledVector(_D, -t).length());
    });
    return { lat, dist, v: lat + 0.15 * dist };
  }
  // Giro que sobe para onde o jogador olha
  rumo(b) {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = _D.x * c - _D.z * s, z = _D.x * s + _D.z * c;
    return LADO.reduce((o, [a, q], i) => (a * x + q * z > o[1] ? [i, a * x + q * z] : o), [0, -9])[0];
  }
  // Vagas que as peças existentes abrem para a peça k
  candidatas(b, k, o) {
    const C = new Map(), c = o === 2 ? 'f' : TIPO[k], S = b.S, giro = this.modo.rot;
    _v.copy(_P).applyMatrix4(b.inv);
    const pi = _v.x / G, pj = _v.z / G, pn = _v.y / SOBE, R = this.rumo(b);
    const add = (i, j, n, d = 0, q = 0) => {
      const key = vaga(c, i, j, n, d);
      if (!C.has(key) && Math.abs(i - pi) < 3 && Math.abs(j - pj) < 3 && n > pn - 6 && n < pn + 6) C.set(key, { i, j, n, d, q: q & 3 });
    };
    const L = [...b.L].filter((p) => Math.abs(p.i - pi) < 4 && Math.abs(p.j - pj) < 4).sort((a, e) => (classe(e) === 'r') - (classe(a) === 'r'));
    for (const p of L) {
      const cp = classe(p), { i, j, n, d } = p, T = topo(p), plano = cp === 'w' && p.k !== 'empena';
      if (c === 'f') {
        if (cp === 'f') for (const [x, z] of LADO) add(i + x, j + z, n, 0, giro);
        else if (plano || cp === 'v') for (const [x, z] of lados(i, j, d)) add(x, z, T, 0, giro);
        else if (cp === 'p') for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(i - x, j - z, T, 0, giro);
        else if (cp === 's') add(i + LADO[p.q][0], j + LADO[p.q][1], T, 0, giro);
      } else if (c === 'w') {
        const poe = (x, z, m, e) => add(x, z, m, e, k === 'empena' ? this.sobe(b, x, z, m, e) + giro : giro);
        if (cp === 'f') for (let s = 0; s < 4; s++) {
          const [x, z, e] = borda(i, j, s);
          poe(x, z, n, e);
        } else if (plano || cp === 'v') poe(i, j, T, d);
        else if (cp === 'p') for (const [x, z, e] of juntoDaQuina(i, j)) poe(x, z, T, e);
      } else if (c === 'r') {
        const q = p.q & 3, [hx, hz] = LADO[q];
        if (cp === 'r') {
          for (const s of [1, -1]) add(i + hz * s, j + hx * s, n, 0, q + giro);
          add(i + hx, j + hz, n, 0, q + 2 + giro);
          add(i + hx, j + hz, n + 1, 0, q + giro);
          add(i - hx, j - hz, n - 1, 0, q + giro);
        } else if (plano || cp === 'v') lados(i, j, d).forEach(([x, z], s) => add(x, z, T, 0, (d ? [3, 1] : [2, 0])[s] + giro));
        else if (p.k === 'empena') for (const [x, z] of lados(i, j, d)) add(x, z, n, 0, (d ? [0, 2] : [3, 1])[p.q & 1] + giro);
        else if (cp === 'p') for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(i - x, j - z, T, 0, R + giro);
      } else if (c === 's' && cp === 'f') {
        add(i, j, n, 0, R + giro);
        LADO.forEach(([x, z], s) => add(i + x, j + z, n - 2, 0, s + 2));
      } else if (c === 'p') {
        if (cp === 'f') for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(i + x, j + z, n);
        else if (cp === 'p') add(i, j, T);
      } else if (c === 'v') {
        if (cp === 'p') for (const [x, z, e] of juntoDaQuina(i, j)) add(x, z, T, e);
        else if (cp === 'v') for (const s of [1, -1]) d ? add(i, j + s, n, d) : add(i + s, j, n, d);
      }
    }
    return [...C.values()].filter((q) => !S.has(vaga(c, q.i, q.j, q.n, q.d)));
  }
  // Lado para onde a empena sobe: segue o telhado vizinho ou o meio da casa
  sobe(b, i, j, n, d) {
    for (const [x, z] of lados(i, j, d)) {
      const r = b.S.get(vaga('r', x, z, n));
      if (r) return d ? (r.q === 0 ? 0 : 1) : r.q === 3 ? 0 : 1;
    }
    const par = (s) => (d ? b.S.has(vaga('w', i, j + s, n - 1, d)) : b.S.has(vaga('w', i + s, j, n - 1, d))) || (d ? lados(i, j + s, d) : lados(i + s, j, d)).some(([x, z]) => b.S.has(vaga('f', x, z, n)));
    const a = par(1), z = par(-1);
    return a === z ? 0 : d ? (z ? 0 : 1) : a ? 0 : 1;
  }

  // ---- Apoio ----
  // Quem pode segurar a peça p, e quantas células de vão isso gasta
  apoios(b, p) {
    const S = b.S, L = [], c = classe(p), { i, j, n, d } = p, at = (t, a, e, m, q) => S.get(vaga(t, a, e, m, q));
    const soma = (q, v) => q && q !== p && L.push([q, v]), muro = (a, e, m, q) => {
      const w = at('w', a, e, m, q);
      return w && w.k !== 'empena' && topo(w) === m + 1 ? w : null;
    };
    if (c === 'f' || c === 'r') {
      for (let s = 0; s < 4; s++) {
        const [a, e, q] = borda(i, j, s), [x, z] = LADO[s];
        soma(muro(a, e, n - 1, q), 0);
        soma(at('v', a, e, n, q), 0);
        soma(at(c, i + x, j + z, n), 1);
        if (c === 'r') soma(at('w', a, e, n, q), 0);
      }
      const P = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, z]) => at('p', i + x, j + z, n - 1)).filter(Boolean);
      for (const q of P) soma(q, P.length > 1 ? 0 : 1);
      if (c === 'r') {
        const [x, z] = LADO[p.q & 3];
        soma(at('r', i + x, j + z, n + 1), 1);
        soma(at('r', i - x, j - z, n - 1), 1);
        soma(at('f', i, j, n), 0);
      } else soma(at('s', i, j, n - 1), 9);
    } else if (c === 'w') {
      soma(muro(i, j, n - 1, d), 0);
      soma(at('v', i, j, n, d), 0);
      for (const [x, z] of lados(i, j, d)) soma(at('f', x, z, n), 0);
      const P = pontas(i, j, d).map(([x, z]) => at('p', x, z, n - 1)).filter(Boolean);
      if (P.length > 1) for (const q of P) soma(q, 0);
    } else if (c === 's') {
      const [x, z] = LADO[p.q & 3];
      soma(at('f', i, j, n), 0);
      soma(at('f', i + x, j + z, n + 2), 0);
    } else if (c === 'p') {
      for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) soma(at('f', i - x, j - z, n), 0);
      soma(at('p', i, j, n - 1), 0);
      for (const [x, z, q] of juntoDaQuina(i, j)) soma(muro(x, z, n - 1, q), 0);
    } else {
      const P = pontas(i, j, d).map(([x, z]) => at('p', x, z, n - 1)).filter(Boolean);
      for (const q of P) soma(q, P.length > 1 ? 0 : 1);
      soma(muro(i, j, n - 1, d), 0);
      for (const s of [1, -1]) soma(d ? at('v', i, j + s, n, d) : at('v', i + s, j, n, d), 1);
    }
    return L;
  }
  // Menor vão até um apoio firme; infinito quando nada segura
  vao(b, p) {
    if (p.chao ?? (p.chao = this.firme(b, p))) return 0;
    let v = Infinity;
    for (const [q, k] of this.apoios(b, p)) v = Math.min(v, (q.v ?? Infinity) + k);
    return v;
  }
  // Refaz o apoio da casa inteira e devolve o que ficou solto no ar
  firma(b) {
    const L = [...b.L], A = L.map((p) => (p.chao ? null : this.apoios(b, p)));
    for (const p of L) p.v = p.chao ? 0 : Infinity;
    for (let mudou = true, k = 0; mudou && k < 60; k++) {
      mudou = false;
      L.forEach((p, i) => {
        if (!A[i]) return;
        let v = Infinity;
        for (const [q, c] of A[i]) v = Math.min(v, q.v + c);
        if (v <= MATS[p.t].vao && v < p.v) p.v = v, mudou = true;
      });
    }
    return L.filter((p) => p.v === Infinity);
  }
  // Alturas do chão sob uma célula, em relação ao mundo
  relevo(b, i, j) {
    const w = this.g.world;
    let a = -1e9, z = 1e9;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      _v.set((i + x * 0.49) * G, 0, (j + y * 0.49) * G).applyMatrix4(b.M);
      const h = w.heightAt(_v.x, _v.z);
      a = Math.max(a, h);
      z = Math.min(z, h);
    }
    return { a, z };
  }
  // A peça alcança o chão por conta própria (estacas, pé da escada)
  firme(b, p) {
    const y = b.y + p.n * SOBE, c = classe(p);
    if (c === 'f') return y - this.relevo(b, p.i, p.j).z <= (p.n < 2 ? PERNA : 1);
    if (c === 's' || c === 'p') {
      const [x, z] = LADO[p.q & 3], s = c === 's' ? [p.i - x * 0.5, p.j - z * 0.5] : [p.i - 0.5, p.j - 0.5];
      _v.set(s[0] * G, 0, s[1] * G).applyMatrix4(b.M);
      return y - this.g.world.heightAt(_v.x, _v.z) <= (c === 's' ? 0.4 : p.n < 2 ? PERNA : 1);
    }
    return false;
  }

  // ---- Conferência ----
  // Motivo para não caber, ou null
  confere(b, p) {
    const g = this.g, w = g.world, c = classe(p), y = b.y + p.n * SOBE, falta = this.falta(custo(p.k, p.t));
    if (this.n >= MAX) return 'Limite de peças atingido';
    for (const v of vagas(p)) if (b.S.has(v)) return 'Já existe uma peça aqui';
    if (c === 'f' && b.S.has(vaga('s', p.i, p.j, p.n - 1))) return 'A escada precisa desse vão';
    if (c === 's' && (b.S.has(vaga('f', p.i, p.j, p.n + 2)) || b.S.has(vaga('f', p.i, p.j, p.n + 1)))) return 'Tire o piso de cima para a escada passar';
    if (c === 'f' || c === 's' || c === 'r') {
      const R = this.relevo(b, p.i, p.j);
      _v.set(p.i * G, 0, p.j * G).applyMatrix4(b.M);
      if (c === 'f' && R.a > y + 0.01) return 'O chão está mais alto que o piso aqui';
      if (c === 's' && R.z > y + H - 0.4) return 'O chão está alto demais para uma escada';
      const l = w.waterLevel(_v.x, _v.z);
      if (c === 'f' && l > y - 0.10) return 'A água chega até aqui';
      if (w.lavaLevel(_v.x, _v.z) > -900) return 'Quente demais aqui';
    }
    const v = this.vao(b, p);
    if (v === Infinity) return c === 'f' ? 'Sem apoio: falta parede, pilar ou chão por perto' : 'Sem apoio embaixo';
    if (v > MATS[p.t].vao) return `${MATS[p.t].name} não vence esse vão. Ponha um pilar ou uma parede embaixo`;
    const o = this.obstaculo(b, p);
    if (o) return o;
    return falta;
  }
  falta(need) {
    const L = need.map(([id, n]) => [id, n - Math.floor(this.g.inv.count(id))]).filter(([, n]) => n > 0);
    return L.length ? `Falta ${L.map(([id, n]) => `${n} ${ITEMS[id.split('|')[0]].name.toLowerCase()}`).join(' e ')}` : null;
  }
  // Árvores, rochas, ruínas e móveis no lugar da peça
  obstaculo(b, p) {
    const g = this.g, c = classe(p), ph = g.phys, ctrl = g.player.ctrl;
    const [cy, hx, hy, hz] = { f: [0.62, 1.08, 0.5, 1.08], w: [altura(p) * 0.6 - 0.04, 1.02, altura(p) * 0.6 - 0.16, 0.05], r: [0.75, 1.05, 0.4, 1.05], s: [1.5, 1.0, 0.8, 1.0], p: [1.25, 0.09, 1.0, 0.09], v: [0, 1.0, 0.07, 0.07] }[c];
    _m.multiplyMatrices(b.M, lugar(p.o === 2 ? 'piso' : p.k, p.i, p.j, p.n, p.o === 2 ? 0 : p.d, p.q)).decompose(_v, _q, _s);
    _v.y += cy;
    let q = null;
    ph.rw.intersectionsWithShape(_v, _q, new RAPIER.Cuboid(hx, hy, hz), (k) => {
      const t = ph.info.get(k.handle);
      if (!t || t.type === 'terrain' || t.type === 'plant' || t.type === 'stump' || t.type === 'root' || t.type === 'player' || t.p?.b === b) return true;
      q = t;
      return false;
    }, undefined, GROUP.Q_SOLID);
    if (q) return q.type === 'tree' ? 'Uma árvore está no caminho' : q.type === 'rock' ? 'Uma pedra está no caminho' : 'Algo está no caminho';
    // O próprio jogador
    _w.copy(ctrl.pos).sub(_v.setY(b.y + p.n * SOBE)).applyQuaternion(_q.invert());
    const alto = altura(p) * SOBE;
    if ((c === 'w' || c === 'p') && Math.abs(_w.x) < (c === 'w' ? M : 0.2) + 0.12 && Math.abs(_w.z) < 0.36 && _w.y > -1.6 && _w.y < alto - 0.1) return 'Você está no caminho';
    if (c === 's' && Math.abs(_w.x) < M && Math.abs(_w.z) < M + 0.1 && _w.y > -1.2 && _w.y < H) return 'Dê um passo para trás';
    if (c === 'f' && Math.abs(_w.x) < M && Math.abs(_w.z) < M && _w.y < -0.7 && _w.y > -1.75) return 'Sua cabeça está no caminho';
    return null;
  }

  // ---- Prévia ----
  preview(dt) {
    const m = this.modo, g = this.g, c = g.player.ctrl;
    if (g.dead || c.swim) return this.obra.cancel();
    if (c.inCave) {
      bus.emit('toast', { t: 'Casas só ao ar livre.', k: 'warn' });
      return this.obra.cancel();
    }
    this.olho();
    if (m.tool) return this.mira(m);
    this.mt -= dt;
    if (this.mt <= 0) {
      this.mt = 0.09;
      this.busca(m);
    }
    if (m.livre) this.solto(m, dt);
    this.fantasma(m);
  }
  // Procura a melhor vaga para o olhar de agora
  busca(m) {
    const k = this.peca, t = this.t, o = k === 'viga' ? 0 : m.o;
    let L = [];
    if (!(this.solta && k === 'piso')) for (const b of this.bases) {
      if (Math.hypot(b.x - _P.x, b.z - _P.z) > b.r + 9) continue;
      for (const c of this.candidatas(b, k, o)) {
        const p = { k, t, o, ...c }, s = this.nota(b, p);
        if (s.dist < 5.6 && s.lat < 2.1) L.push({ b, p, ...s });
      }
    }
    L = L.sort((a, b) => a.v - b.v).slice(0, 14);
    // Entre vagas parecidas, prefere a que tem apoio e não está bloqueada
    let best = null, bv = 1e9;
    for (const c of L) {
      if (c.v > bv) break;
      const v = c.v + (this.vao(c.b, c.p) > MATS[t].vao ? 0.9 : 0);
      if (v < bv) bv = v, best = c;
    }
    if (best && k === 'piso' && o !== 2 && best.lat > 1.45) best = null;
    m.livre = !best;
    m.b = best?.b || null;
    m.p = best?.p || null;
    if (best) m.why = this.confere(best.b, best.p);
    m.ok = !!best && !m.why;
  }
  // Piso novo, longe de outra casa: segue o olhar e o relevo
  solto(m, dt) {
    const g = this.g, P = g.player.cam, c = g.player.ctrl, y = P.yaw + Math.PI, w = g.world;
    const r = P.k1 > 0.5 ? clamp(1.6 / Math.max(0.12, Math.tan(clamp(-P.pitch + 0.02, 0.05, 1.4))) + 0.3, 1.9, 4.4) : 3.4, x = c.pos.x + Math.sin(y) * r, z = c.pos.z + Math.cos(y) * r;
    m.x = damp(m.x || x, x, 20, dt);
    m.z = damp(m.z || z, z, 20, dt);
    m.yaw = y + (m.rot * Math.PI) / 12;
    const b = (m.nova ??= { M: new Matrix4(), S: new Map(), L: new Set(), inv: new Matrix4() });
    b.M.makeRotationY(m.yaw).setPosition(m.x, 0, m.z);
    const R = this.relevo(b, 0, 0), l = w.waterLevel(m.x, m.z), molhado = l > R.z;
    // Em terreno inclinado o piso já nasce um pouco mais alto, para a casa poder crescer para os quatro lados
    let alto = R.a;
    for (const [i, j] of LADO) alto = Math.max(alto, this.relevo(b, i * 1.6, j * 1.6).a);
    alto = Math.min(alto, R.a + 0.34) + 0.09;
    Object.assign(b, { x: m.x, z: m.z, yaw: m.yaw, y: molhado ? Math.max(alto, l + 0.42) : alto });
    b.M.setPosition(m.x, b.y, m.z);
    m.b = b;
    m.p = { k: this.peca, t: this.t, o: m.k === 'pilar' ? 0 : m.o, i: 0, j: 0, n: 0, d: 0, q: 0 };
    if (this.mt < 0.09 - dt * 1.5) return;
    if (m.k !== 'piso') m.why = this.bases.some((q) => Math.hypot(q.x - m.x, q.z - m.z) < q.r + 6) ? 'Olhe para um lugar da casa onde a peça encaixa' : 'Comece a casa por um piso';
    else if (b.y - R.z > PERNA) m.why = molhado ? 'Fundo demais aqui' : 'Terreno inclinado demais';
    else m.why = this.confere(b, m.p);
    m.ok = !m.why;
  }
  fantasma(m) {
    const U = this.obra.ghostU.uGhost.value;
    U.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2]));
    const p = m.p;
    for (const x of m.m) x.visible = !!p;
    if (!p) return;
    _m.multiplyMatrices(m.b.M, matriz(p));
    m.m[0].matrixWorld.copy(m.m[0].matrix.copy(_m));
    if (m.m[1]) m.m[1].matrixWorld.copy(m.m[1].matrix.copy(_m).multiply(DOBRA));
  }
  // Reforçar e desmontar: a peça para onde se olha acende
  mira(m) {
    const g = this.g, h = g.phys.cast(_E.x, _E.y, _E.z, _D.x, _D.y, _D.z, 9, GROUP.Q_SOLID, g.player.ctrl.col), p = h?.info?.p, perto = p && p.w.distanceTo(_P) < 5.4;
    const alvo = perto && p.b.L.has(p) ? p : null, lista = alvo && m.tool === 'reforca';
    if (alvo !== m.alvo) {
      for (const x of m.m) g.scene.remove(x);
      m.alvo = alvo;
      m.m = alvo ? [this.poeM(casaGeo(alvo.k, alvo.t)), ...(alvo.k === 'porta' ? [this.poeM(casaGeo('folha', alvo.t))] : [])] : [];
      m.m.forEach((x, i) => {
        x.visible = true;
        x.matrix.multiplyMatrices(alvo.b.M, alvo.ML);
        if (i) x.matrix.multiply(DOBRA).multiply(_a.makeRotationY(alvo.ang || 0));
        // Um fio maior que a peça, para a luz não brigar com ela
        x.matrix.multiply(_a.makeTranslation(0, i ? 1 : 1.1, 0)).scale(_s.set(1.012, 1.012, i || TIPO[alvo.k] === 'w' ? 1.25 : 1.012)).multiply(_a.makeTranslation(0, i ? -1 : -1.1, 0));
        x.matrixWorld.copy(x.matrix);
      });
    }
    m.acao = lista ? this.plano(alvo) : null;
    m.why = !alvo ? 'Olhe para uma peça da casa' : m.tool === 'desmonta' ? null : m.acao.why;
    m.ok = !m.why;
    this.obra.ghostU.uGhost.value.set(...(!m.ok ? [1.2, 1.1, 1.0] : m.tool === 'desmonta' ? [2.6, 0.5, 0.2] : [0.5, 1.6, 2.6]));
  }
  // O que o martelo faria nesta peça com o material escolhido
  plano(p) {
    const max = MATS[p.t].hp, a = MATS[this.t], dano = 1 - p.hp / max, N = CASA[p.k].name.toLowerCase();
    if (a.hp > max) {
      const need = custo(p.k, this.t), v = this.vaoDe(p);
      return { reforco: 1, need, text: `Reforçar com ${a.name.toLowerCase()}`, why: v > a.vao ? `${a.name} pesa demais para esse vão. Ponha um pilar embaixo` : this.falta(need) };
    }
    if (dano < 0.02) return { why: a.hp === max ? `${CASA[p.k].name} ${MATS[p.t].de}, inteira. Escolha um material mais forte para reforçar` : `Já é ${MATS[p.t].de}, mais forte que ${a.name.toLowerCase()}` };
    const need = custo(p.k, p.t).map(([id, n]) => [id, Math.ceil(n * 0.5 * dano)]).filter(([, n], i) => i === 0 && n > 0);
    return { need, text: `Consertar ${N} (${Math.round((p.hp / max) * 100)}%)`, why: this.falta(need) };
  }
  vaoDe(p) {
    if (p.chao) return 0;
    let v = Infinity;
    for (const [q, k] of this.apoios(p.b, p)) v = Math.min(v, q.v + k);
    return v;
  }

  // ---- Ações ----
  confirm() {
    const m = this.modo, g = this.g;
    if (!m || g.busy) return;
    this.olho();
    if (m.tool) return this.martela(m);
    this.busca(m);
    if (m.livre) this.mt = 0.09, this.solto(m, 0);
    if (!m.ok) return bus.emit('buildDeny', { why: m.why });
    const { b, p } = m, nova = m.livre, W = new Vector3(...pts(p)[0]).applyMatrix4(_m.multiplyMatrices(b.M, matriz(p)));
    const base = nova ? [b.x, b.y, b.z, b.yaw] : null, c = g.player.ctrl.pos;
    g.act('monta', {
      faceYaw: Math.atan2(W.x - c.x, W.z - c.z), aimY: clamp(W.y - c.y, 0.3, 2.1),
      hit: () => {
        const need = custo(p.k, p.t);
        if (!g.inv.has(need) || (!nova && !this.bases.includes(b))) return;
        for (const [id, n] of need) g.inv.take(id, n);
        const B = nova ? this.base(...base) : b, q = this.poe(B, p, true);
        this.muda(B);
        this.empurra(q);
        for (let i = 0; i < 4; i++) g.parts.dust(q.w.x + rnd(-0.9, 0.9), q.w.y - 0.3 + rnd(-0.4, 0.4), q.w.z + rnd(-0.9, 0.9), COR[p.t], 0.7);
        g.stats.built++;
        bus.emit('built', { x: q.w.x, y: q.w.y, z: q.w.z, k: p.k, mat: p.t });
        this.mt = 0;
      },
    });
  }
  martela(m) {
    const g = this.g, p = m.alvo;
    this.mira(m);
    if (!m.ok || !p) return bus.emit('buildDeny', { why: m.why });
    if (!g.inv.s.some((s) => s && ITEMS[s.id].tool?.kind === 'hammer')) return bus.emit('buildDeny', { why: 'Precisa de um martelo na mochila' });
    const tira = m.tool === 'desmonta', a = m.acao, t = this.t, c = g.player.ctrl.pos;
    g.act('monta', {
      faceYaw: Math.atan2(p.w.x - c.x, p.w.z - c.z), aimY: clamp(p.w.y - c.y, 0.3, 2.1),
      hit: () => {
        if (!p.b.L.has(p)) return;
        const i = g.inv.s.findIndex((s) => s && ITEMS[s.id].tool?.kind === 'hammer');
        if (tira) {
          bus.emit('dismantle', p.w);
          this.tira(p, 0.6);
        } else {
          if (!g.inv.has(a.need)) return;
          for (const [id, n] of a.need) g.inv.take(id, n);
          if (a.reforco) this.reforca(p, t);
          else p.hp = MATS[p.t].hp;
          bus.emit('repair', p.w);
        }
        if (i >= 0) g.inv.use(i, 1);
        m.alvo = null;
      },
    });
  }
  // Troca o material sem sair do lugar; metade do antigo volta
  reforca(p, t) {
    this.devolve(p, 0.5);
    p.t = t;
    p.hp = MATS[t].hp;
    this.colide(p);
    if (p.f) this.folha(p);
    this.muda(p.b);
    for (let i = 0; i < 6; i++) this.g.parts.dust(p.w.x + rnd(-1, 1), p.w.y + rnd(-0.8, 0.8), p.w.z + rnd(-1, 1), COR[t], 0.7);
    bus.emit('toast', { t: `${CASA[p.k].name} agora é ${MATS[t].de}.`, k: 'good' });
  }
  devolve(p, k) {
    const L = custo(p.k, p.t).map(([id, n]) => [id.split('|')[0], Math.floor(n * k)]).filter(([, n]) => n > 0);
    this.g.drops.scatter(L, p.w.x, p.w.y, p.w.z, 0.4, 1.4);
  }
  tira(p, k = 0) {
    if (k) this.devolve(p, k);
    for (let q = 0; q < 5; q++) this.g.parts.dust(p.w.x + rnd(-0.8, 0.8), p.w.y + rnd(-0.6, 0.4), p.w.z + rnd(-0.8, 0.8), COR[p.t], 0.9);
    this.some(p);
    this.muda(p.b, true);
  }
  // Dano de fora: bicho, árvore, tempestade
  fere(p, n, x = p.w.x, y = p.w.y, z = p.w.z) {
    if (!p.b.L.has(p)) return;
    p.hp -= n;
    this.g.parts.chips(x, y, z, 0, 0, COR[p.t], 5, p.b.y);
    if (p.hp > 0) return;
    bus.emit('collapse', { x: p.w.x, y: p.w.y, z: p.w.z, k: p.k });
    bus.emit('toast', { t: `${CASA[p.k].name} ${MATS[p.t].de}: desabou.`, k: 'warn' });
    this.cai(p);
    this.muda(p.b, true);
  }
  fereEm(x, y, z, r, n) {
    for (const b of [...this.bases]) if (Math.hypot(b.x - x, b.z - z) < b.r + r) for (const p of [...b.L]) {
      const d = p.w.distanceTo(_v.set(x, y, z));
      if (d < r + 1) this.fere(p, n * clamp(1.3 - d / (r + 1)));
    }
  }

  // ---- Peças ----
  base(x, y, z, yaw) {
    const b = { id: 'C' + ++this.uid, x, y, z, yaw, M: new Matrix4().makeRotationY(yaw).setPosition(x, y, z), S: new Map(), L: new Set(), B: new Map(), Z: [], r: 3 };
    b.inv = b.M.clone().invert();
    this.bases.push(b);
    return b;
  }
  poe(b, o, novo) {
    const p = { id: 'P' + ++this.pid, b, k: o.k, t: o.t, i: o.i, j: o.j, n: o.n, d: o.d || 0, q: (o.q || 0) & 3, o: o.o || 0, hp: o.hp ?? MATS[o.t].hp, a: o.a || 0 };
    p.ML = matriz(p);
    p.w = new Vector3(...pts(p)[0]).applyMatrix4(p.ML).applyMatrix4(b.M);
    p.chao = this.firme(b, p);
    for (const v of vagas(p)) b.S.set(v, p);
    b.L.add(p);
    b.r = Math.max(b.r, Math.hypot(p.i, p.j) * G + 2);
    this.n++;
    if (classe(p) === 'f' && p.n < 2) this.g.trees.enterra(_v.set(p.i * G, 0, p.j * G).applyMatrix4(b.M).x, _v.z, M * 1.2);
    this.colide(p);
    if (p.k === 'porta' && !p.o) this.folha(p);
    if (novo) {
      const m = new Mesh(casaGeo(p.k, p.t), this.g.itemMat);
      m.matrixAutoUpdate = false;
      cast(m, true, false);
      this.g.scene.add(m);
      p.novo = m;
      this.nasce.push({ p, m, t: 0 });
      this.cresce(p, 0);
    }
    return p;
  }
  // Colisores da peça, no espaço do mundo
  colide(p) {
    const b = p.b, info = { type: 'build', p, mat: SOM[p.t], surface: PISA[p.t] };
    this.g.phys.addStatic(p.id, p.w.x, p.w.z, 2.2, (ph) => solidos(p.k, p.t).map((s) => ph.collider(this.forma(b.M, p.ML, s), info, GROUP.STATIC)), info);
  }
  forma(B, L, s) {
    _m.multiplyMatrices(B, L);
    if (s.P) return RAPIER.ColliderDesc.convexHull(new Float32Array(s.P.flatMap((q) => _v.set(...q).applyMatrix4(_m).toArray()))).setFriction(0.85);
    _m.decompose(_v, _q, _s);
    _v.set(...s.c).applyMatrix4(_m);
    return RAPIER.ColliderDesc.cuboid(...s.h).setTranslation(_v.x, _v.y, _v.z).setRotation(_q).setFriction(0.85);
  }
  // Quem estava onde o piso nasceu sobe junto; quem estava dentro da parede já foi recusado antes
  empurra(p) {
    const c = this.g.player.ctrl, y = p.b.y + p.n * SOBE;
    if (classe(p) !== 'f') return;
    _w.copy(c.pos).applyMatrix4(p.b.inv);
    if (Math.abs(_w.x - p.i * G) > M + 0.25 || Math.abs(_w.z - p.j * G) > M + 0.25 || c.pos.y > y || c.pos.y < y - 0.75) return;
    c.pos.y = y + 0.03;
    c.vel.y = 0;
    c.rb.setTranslation({ x: c.pos.x, y: c.pos.y + c.h / 2, z: c.pos.z }, true);
  }
  some(p) {
    const b = p.b, g = this.g;
    if (!b.L.delete(p)) return;
    for (const v of vagas(p)) if (b.S.get(v) === p) b.S.delete(v);
    this.n--;
    g.phys.removeStatic(p.id);
    if (p.f) {
      uncast(p.f);
      g.scene.remove(p.f);
      g.phys.removeStatic(p.id + 'f');
      this.portas.delete(p);
      p.f = null;
    }
    const i = this.nasce.findIndex((q) => q.p === p);
    if (i >= 0) {
      uncast(this.nasce[i].m);
      g.scene.remove(this.nasce[i].m);
      this.nasce.splice(i, 1);
    }
    p.novo = null;
    // O que estava em cima do piso não fica flutuando
    if (classe(p) === 'f') for (const o of [...this.obra.list]) if (!o.fixed) {
      _w.set(o.x, o.y, o.z).applyMatrix4(b.inv);
      if (Math.abs(_w.x - p.i * G) < M && Math.abs(_w.z - p.j * G) < M && Math.abs(_w.y - p.n * SOBE) < 0.2) this.obra.remove(o, 0.6);
    }
  }
  // Desaba: a peça despenca girando e deixa parte do material
  cai(p) {
    const g = this.g;
    this.devolve(p, 0.4);
    if (this.caem.length < 30) {
      const m = new Mesh(casaGeo(p.k, p.t), g.itemMat);
      m.matrixAutoUpdate = false;
      g.scene.add(m);
      this.caem.push({ m, W: new Matrix4().multiplyMatrices(p.b.M, p.ML), c: new Vector3(...pts(p)[0]), y: 0, v: 0, t: -rnd(0, 0.35), a: rnd(-1, 1), e: rnd(-1, 1), chao: g.world.heightAt(p.w.x, p.w.z) - p.w.y, w: p.w, cor: COR[p.t] });
      m.matrixWorld.copy(m.matrix.copy(this.caem.at(-1).W));
    }
    this.some(p);
  }

  // ---- Portas ----
  folha(p) {
    const g = this.g;
    if (!p.f) {
      p.f = new Mesh(casaGeo('folha', p.t), g.itemMat);
      p.f.matrixAutoUpdate = false;
      cast(p.f, true, false);
      p.f.layers.enable(LAYER_REFL);
      g.scene.add(p.f);
      this.portas.add(p);
      p.ang = p.a * ABRE;
      _v.set(0, 1, 0).applyMatrix4(p.ML).applyMatrix4(p.b.M);
      p.pw = _v.clone();
    } else p.f.geometry = casaGeo('folha', p.t);
    this.poeFolha(p);
    this.tranca(p);
  }
  poeFolha(p) {
    p.f.matrix.multiplyMatrices(p.b.M, p.ML).multiply(DOBRA).multiply(_a.makeRotationY(p.ang));
    p.f.matrixWorld.copy(p.f.matrix);
  }
  tranca(p) {
    const L = p.ML.clone().multiply(DOBRA).multiply(new Matrix4().makeRotationY(p.a * ABRE)), info = { type: 'build', p, porta: 1, mat: SOM[p.t], surface: PISA[p.t] };
    this.g.phys.addStatic(p.id + 'f', p.w.x, p.w.z, 2, (ph) => [ph.collider(this.forma(p.b.M, L, { c: [0.465, 1.0, 0], h: [0.45, 0.97, 0.03] }), info, GROUP.THIN)], info);
  }
  abre(p) {
    const c = this.g.player.ctrl.pos;
    if (p.a) p.a = 0;
    else {
      // Abre para longe de quem empurra
      _w.copy(c).applyMatrix4(p.b.inv).applyMatrix4(_a.copy(p.ML).invert());
      p.a = _w.z > 0 ? 1 : -1;
    }
    this.g.phys.removeStatic(p.id + 'f');
    p.mexe = true;
    bus.emit('porta', { x: p.w.x, y: p.w.y, z: p.w.z, on: !!p.a, mat: p.t });
  }
  provide(p, add) {
    for (const q of this.portas) {
      const d = q.pw;
      if (Math.abs(d.x - p.x) > 3 || Math.abs(d.z - p.z) > 3) continue;
      add({ x: d.x, y: d.y, z: d.z, r: 1.9, pr: 0.1, text: q.a ? 'Fechar a porta' : 'Abrir a porta', fn: () => this.abre(q) });
    }
  }

  // ---- Depois de cada mudança ----
  muda(b, ja) {
    for (let k = 0; k < 8; k++) {
      const L = this.firma(b);
      if (!L.length) break;
      if (k === 0) bus.emit('collapse', { x: L[0].w.x, y: L[0].w.y, z: L[0].w.z, k: L[0].k });
      for (const p of L) this.cai(p);
      ja = true;
    }
    if (!b.L.size) return this.apaga(b);
    b.r = 3;
    for (const p of b.L) b.r = Math.max(b.r, Math.hypot(p.i, p.j) * G + 2);
    this.clareia(b);
    this.limpa(b);
    // Cantos, cumeeira e estacas entram sozinhos. Cada bloco só é redesenhado quando algo nele mudou
    const B = new Map(), at = (i, j) => {
      const k = `${Math.floor(i / BL)},${Math.floor(j / BL)}`;
      if (!B.has(k)) B.set(k, []);
      return B.get(k);
    };
    for (const p of b.L) if (!p.novo) at(p.i, p.j).push({ k: p.k, t: p.t, M: p.ML, s: p.id + p.t });
    for (const a of [...arremates([...b.L].filter((p) => !p.novo)), ...this.estacas(b), ...this.degraus(b)]) {
      const e = a.M.elements;
      at(Math.round(e[12] / G), Math.round(e[14] / G)).push({ ...a, s: `${a.k}${a.t}${e[12].toFixed(1)},${e[13].toFixed(1)},${e[14].toFixed(1)},${e[0].toFixed(1)}` });
    }
    for (const [k, L] of B) {
      const [x, z] = k.split(',').map(Number), sig = L.map((q) => q.s).join() + this.brilho(b, x, z), o = b.B.get(k) || { b, k };
      if (o.sig === sig) continue;
      o.sig = sig;
      o.L = L;
      b.B.set(k, o);
      this.fila.add(o);
    }
    for (const [k, o] of b.B) if (!B.has(k)) {
      this.solta1(o);
      this.fila.delete(o);
      b.B.delete(k);
    }
    if (ja) for (const o of [...this.fila]) if (o.b === b) this.desenha(o);
  }
  // Estacas dos pisos que não encostam no chão
  estacas(b) {
    const o = [], feito = new Set(), w = this.g.world;
    for (const p of [...b.L].sort((a, c) => a.n - c.n)) {
      const c = classe(p);
      if (p.novo || !p.chao || (c !== 'f' && c !== 'p')) continue;
      for (const [x, z] of c === 'p' ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = p.i + x, j = p.j + z, k = `${i},${j}`;
        if (feito.has(k) || (c === 'f' && b.S.has(vaga('p', i, j, p.n - 1)))) continue;
        feito.add(k);
        _v.set((i - 0.5) * G, 0, (j - 0.5) * G).applyMatrix4(b.M);
        const y = p.n * SOBE - (c === 'f' ? LAJE : 0), vao = b.y + y - w.heightAt(_v.x, _v.z);
        if (vao < 0.10 || (c === 'p' && p.v === 0 && b.S.has(vaga('f', p.i, p.j, p.n)))) continue;
        for (let m = 1; m <= Math.ceil(vao + 0.15); m++) o.push({ k: 'pe', t: p.t, M: lugar('pe', i, j, 0).setPosition((i - 0.5) * G, y - m, (j - 0.5) * G) });
      }
    }
    return o;
  }
  // Porta que dá para fora, acima do chão, ganha degraus sozinha
  degraus(b) {
    const o = [], w = this.g.world, ph = this.g.phys;
    let sig = '';
    for (const p of b.L) {
      if (p.k !== 'porta' || p.o || p.novo) continue;
      lados(p.i, p.j, p.d).forEach(([i, j], s) => {
        if ([0, -1].some((n) => b.S.has(vaga('f', i, j, p.n + n)) || b.S.has(vaga('s', i, j, p.n + n)))) return;
        // Para fora: da borda para dentro da célula sem piso
        const nx = p.d ? (s ? -1 : 1) : 0, nz = p.d ? 0 : s ? -1 : 1, cx = (p.i - (p.d ? 0.5 : 0)) * G, cz = (p.j - (p.d ? 0 : 0.5)) * G, y = p.n * SOBE;
        const cai = (d) => (_v.set(cx + nx * d, 0, cz + nz * d).applyMatrix4(b.M), b.y + y - w.heightAt(_v.x, _v.z));
        let m = 0;
        while (m < 6 && cai(0.12 + m * 0.3 + 0.1) / (m + 1) > 0.27) m++;
        const alto = cai(0.12 + m * 0.3 + 0.1) / (m + 1);
        if (!m || alto > 0.36) return;
        for (let k = 1; k <= m; k++) {
          const d = 0.10 + (k - 0.5) * 0.3;
          o.push({ k: 'degrau', t: p.t, p, M: new Matrix4().makeRotationY(p.d ? Math.PI / 2 : 0).setPosition(cx + nx * d, y - k * alto, cz + nz * d) });
        }
      });
    }
    for (const q of o) sig += q.t + q.M.elements.slice(12, 15).map((v) => v.toFixed(2)).join();
    if (sig !== (b.dg || '')) {
      for (const id of b.D || []) ph.removeStatic(id);
      b.dg = sig;
      b.D = o.map((q, i) => {
        const id = `${b.id}d${i}`, info = { type: 'build', p: q.p, mat: SOM[q.t], surface: PISA[q.t] };
        _v.setFromMatrixPosition(q.M).applyMatrix4(b.M);
        ph.addStatic(id, _v.x, _v.z, 1, (f) => [f.collider(this.forma(b.M, q.M, { c: [0, -0.45, 0], h: [0.55, 0.45, 0.155] }), info, GROUP.STATIC)], info);
        return id;
      });
    }
    return o;
  }
  // Grama e plantas somem embaixo da casa: um círculo por par de células, para caber na lista do gramado
  limpa(b) {
    const g = this.g, C = new Map(), Z = [];
    for (const p of b.L) if (p.n < 2 && (classe(p) === 'f' || classe(p) === 's')) {
      const k = `${p.i >> 1},${p.j >> 1}`;
      if (!C.has(k)) C.set(k, new Set());
      C.get(k).add(`${p.i},${p.j}`);
    }
    for (const [k, S] of C) {
      const L = [...S].map((q) => q.split(',').map(Number)), [a, c] = k.split(',').map(Number);
      if (S.size > 2) Z.push([a * 2 + 0.5, c * 2 + 0.5, 3.35]);
      else for (const [i, j] of L) Z.push([i, j, 1.72]);
    }
    const s = Z.join(';');
    if (s === b.zs) return;
    b.zs = s;
    for (const id of b.Z) g.zones.remove(id);
    b.Z = Z.map(([i, j, r], q) => {
      const id = `${b.id}z${q}`;
      _v.set(i * G, 0, j * G).applyMatrix4(b.M);
      g.zones.add(id, _v.x, _v.z, r);
      return id;
    });
    g.phys.refresh();
  }

  // ---- Luz de dentro ----
  // Espalha a claridade de fora pelas células cobertas: por portas e janelas ela entra, por parede quase não
  clareia(b) {
    let a = 1e9, z = -1e9, c = 1e9, e = -1e9, m0 = 1e9, m1 = -1e9;
    for (const p of b.L) {
      a = Math.min(a, p.i - 2), z = Math.max(z, p.i + 2), c = Math.min(c, p.j - 2), e = Math.max(e, p.j + 2);
      m0 = Math.min(m0, p.n - 1), m1 = Math.max(m1, p.n + 3);
    }
    const W = z - a + 1, D = e - c + 1, K = m1 - m0 + 1, n = W * D * K, cob = new Uint8Array(n), luz = new Float32Array(n), S = b.S, id = (i, j, m) => i - a + (j - c) * W + (m - m0) * W * D;
    const F = new Uint8Array(n), N = new Float32Array(n).fill(1), O = new Float32Array(n).fill(1);
    for (const p of b.L) {
      const k = classe(p);
      if (k === 'f' || k === 'r') {
        if (k === 'f') F[id(p.i, p.j, p.n)] = p.k === 'janela' ? 2 : 1;
        for (let m = k === 'f' ? p.n - 1 : p.n; m >= m0; m--) cob[id(p.i, p.j, m)] = 1;
      } else if (k === 'w') PASSA[p.k].forEach((v, h) => ((p.d ? O : N)[id(p.i, p.j, p.n + h)] = Math.max(v, FRESTA[p.t])));
    }
    for (let q = 0; q < n; q++) luz[q] = cob[q] ? 0 : 1;
    for (let r = 0; r < 9; r++) {
      let mudou = false;
      for (let m = m0; m <= m1; m++) for (let j = c + 1; j < e; j++) for (let i = a + 1; i < z; i++) {
        const q = id(i, j, m);
        if (!cob[q]) continue;
        let v = Math.max(luz[q - 1] * O[q], luz[q + 1] * O[q + 1], luz[q - W] * N[q], luz[q + W] * N[q + W]) * 0.86;
        if (m < m1) v = Math.max(v, luz[q + W * D] * (F[q + W * D] === 1 ? 0 : 0.8) * (S.has(vaga('r', i, j, m)) ? 0 : 1));
        if (m > m0) v = Math.max(v, luz[q - W * D] * (F[q] === 1 ? 0 : 0.7));
        if (v > luz[q] + 0.004) luz[q] = v, mudou = true;
      }
      if (!mudou) break;
    }
    b.L3 = { a, z, c, e, m0, m1, id, cob, luz };
  }
  // [claridade, coberto] num ponto da casa
  em(b, x, y, z) {
    const L = b.L3, i = Math.round(x / G), j = Math.round(z / G), m = Math.floor(y / SOBE + 0.02);
    if (!L || i < L.a || i > L.z || j < L.c || j > L.e || m < L.m0 || m > L.m1) return FORA;
    const q = L.id(i, j, m);
    _l[0] = L.luz[q];
    _l[1] = L.cob[q];
    return _l;
  }
  // Marca do quanto está claro no bloco, para saber se precisa redesenhar
  brilho(b, x, z) {
    let s = '|';
    const L = b.L3;
    for (let m = L.m0; m <= L.m1; m++) for (let j = z * BL - 1; j <= (z + 1) * BL; j++) for (let i = x * BL - 1; i <= (x + 1) * BL; i++) if (i >= L.a && i <= L.z && j >= L.c && j <= L.e) s += Math.round(L.luz[L.id(i, j, m)] * 12).toString(36);
    return s;
  }

  // ---- Desenho ----
  desenha(o) {
    const g = this.g, b = o.b;
    this.fila.delete(o);
    const luz = (x, y, z, nx, ny, nz, q) => {
      if (ny > 0.1 && (q.k === 'telhado' || q.k === 'aba' || q.k === 'cumeeira')) return ABERTO;
      const L = this.em(b, x + nx * 0.22, y + ny * 0.22, z + nz * 0.22);
      _r[0] = 0.26 + 0.74 * L[0];
      _r[1] = L[1];
      return _r;
    };
    this.solta1(o);
    [0, 1].forEach((lod) => {
      const m = new Mesh(junta(o.L, lod, luz), g.itemMat);
      m.matrixAutoUpdate = false;
      m.matrixWorld.copy(m.matrix.copy(b.M));
      if (lod) {
        cast(m, true, true);
        m.layers.enable(LAYER_REFL);
      }
      g.scene.add(m);
      o[lod ? 'far' : 'near'] = m;
    });
    o.c = o.near.geometry.boundingSphere.center.clone().applyMatrix4(b.M);
    o.R = o.near.geometry.boundingSphere.radius;
    this.nivel(o);
  }
  solta1(o) {
    for (const k of ['near', 'far']) if (o[k]) {
      uncast(o[k]);
      this.g.scene.remove(o[k]);
      o[k].geometry.dispose();
      o[k] = null;
    }
  }
  // De perto, todas as peças; de longe, a versão leve, que também faz a sombra
  nivel(o) {
    if (!o.near) return;
    const e = this.g.camera.matrixWorld.elements, d = Math.hypot(o.c.x - e[12], o.c.y - e[13], o.c.z - e[14]) - o.R * 0.6, perto = d < [11, 17, 26][this.g.quality ?? 1] + (o.perto ? 1.5 : 0);
    o.perto = perto;
    o.near.visible = perto;
    o.far.visible = d < 460;
    if (perto) o.far.layers.disable(0);
    else o.far.layers.enable(0);
  }
  cresce(p, k) {
    const s = 0.72 + 0.28 * k + Math.sin(k * Math.PI) * 0.05;
    p.novo.matrix.multiplyMatrices(p.b.M, p.ML);
    if (TIPO[p.k] === 'w' || TIPO[p.k] === 's' || p.k === 'pilar') p.novo.matrix.scale(_s.set(1, s, 1));
    else p.novo.matrix.multiply(_a.makeTranslation(0, (1 - k) * 0.22, 0));
    p.novo.matrixWorld.copy(p.novo.matrix);
  }
  update(dt, hours) {
    const g = this.g, W = g.weather;
    for (let i = this.nasce.length - 1; i >= 0; i--) {
      const q = this.nasce[i];
      q.t += dt * 4;
      if (q.t < 1) {
        this.cresce(q.p, q.t);
        continue;
      }
      // Pronta: passa a fazer parte do bloco, sem piscar entre um desenho e outro
      this.nasce.splice(i, 1);
      uncast(q.m);
      g.scene.remove(q.m);
      q.p.novo = null;
      this.muda(q.p.b, true);
    }
    for (const o of this.fila) {
      this.desenha(o);
      break;
    }
    for (const b of this.bases) for (const o of b.B.values()) this.nivel(o);
    for (const p of this.portas) {
      p.f.visible = Math.hypot(p.w.x - g.player.ctrl.pos.x, p.w.z - g.player.ctrl.pos.z) < 220;
      if (!p.mexe) continue;
      p.ang = damp(p.ang, p.a * ABRE, 7, dt);
      if (Math.abs(p.ang - p.a * ABRE) < 0.02) {
        p.ang = p.a * ABRE;
        p.mexe = false;
        this.tranca(p);
      }
      this.poeFolha(p);
    }
    for (let i = this.caem.length - 1; i >= 0; i--) {
      const q = this.caem[i];
      q.t += dt;
      if (q.t < 0) continue;
      q.v -= 9.8 * dt;
      q.y += q.v * dt;
      const fim = q.y < q.chao + 0.25;
      if (fim || q.t > 3) {
        for (let k = 0; k < 6; k++) g.parts.dust(q.w.x + rnd(-1, 1), q.w.y + q.chao + 0.15, q.w.z + rnd(-1, 1), q.cor, 1.2);
        g.scene.remove(q.m);
        this.caem.splice(i, 1);
        continue;
      }
      q.m.matrix.copy(_m.makeTranslation(0, q.y, 0)).multiply(q.W).multiply(_a.makeTranslation(q.c.x, q.c.y, q.c.z)).multiply(_m.makeRotationX(q.a * q.t * 1.6)).multiply(_m.makeRotationZ(q.e * q.t * 1.2)).multiply(_a.makeTranslation(-q.c.x, -q.c.y, -q.c.z));
      q.m.matrixWorld.copy(q.m.matrix);
    }
    // Vento de tempestade desgasta palha e bambu
    const vento = clamp((W.wind - 0.6) / 0.25);
    if (vento > 0 && hours > 0) for (const b of [...this.bases]) for (const p of [...b.L]) {
      const k = { palha: 7, bambu: 2.2 }[p.t];
      if (!k) continue;
      const max = MATS[p.t].hp, antes = p.hp / max;
      p.hp -= hours * vento * k * (classe(p) === 'r' ? 1.4 : 1);
      if (antes >= 0.35 && p.hp / max < 0.35 && (this.aviso || -1e9) < g.t - 90) {
        this.aviso = g.t;
        bus.emit('toast', { t: 'A tempestade está desfazendo a casa. Conserte com o martelo ou reforce o material.', k: 'warn' });
      }
      if (p.hp <= 0) this.fere(p, 0.1);
    }
  }

  // ---- Perguntas de outros sistemas ----
  // Piso da casa sob um ponto, até a altura do jogador: a peça, ou null
  chao(x, z, y) {
    let o = null;
    for (const b of this.bases) {
      if (Math.hypot(b.x - x, b.z - z) > b.r + 1) continue;
      _w.set(x, y, z).applyMatrix4(b.inv);
      const i = Math.round(_w.x / G), j = Math.round(_w.z / G);
      for (let n = Math.floor((_w.y + 0.7) / SOBE); n >= -2; n--) {
        const p = b.S.get(vaga('f', i, j, n));
        if (!p) continue;
        if (!o || b.y + n * SOBE > o.b.y + o.n * SOBE) o = p;
        break;
      }
    }
    return o;
  }
  piso(x, z, y) {
    const p = this.bases.length ? this.chao(x, z, y) : null;
    return p && p.b.y + p.n * SOBE;
  }
  // Obstáculos para os bichos que andam longe da física
  cerca(x, z, r, o) {
    for (const b of this.bases) {
      if (Math.hypot(b.x - x, b.z - z) > b.r + r) continue;
      for (const p of b.L) if (p.n < 2 && classe(p) === 'f') {
        _v.set(p.i * G, 0, p.j * G).applyMatrix4(b.M);
        if (Math.hypot(_v.x - x, _v.z - z) < r) o.push({ x: _v.x, z: _v.z, r: M * 1.15, hard: 1 });
      }
    }
  }
  // Célula coberta que contém o ponto: { dark } diz quanto o interior escurece
  teto(x, y, z) {
    for (const b of this.bases) {
      if (Math.hypot(b.x - x, b.z - z) > b.r + 1) continue;
      _w.set(x, y, z).applyMatrix4(b.inv);
      const L = this.em(b, _w.x, _w.y, _w.z);
      if (L[1]) return { dark: clamp(1 - L[0]) * 0.72, b };
    }
    return null;
  }
  // Até onde vai a cobertura em volta do ponto: a chuva desenhada só começa depois disso
  seco(p) {
    let r = 0;
    const T = this.teto(p.x, p.y + 0.8, p.z);
    if (!T) return 0;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      for (let d = 1.2; d < 8.5 && this.teto(p.x + Math.sin(a) * d, p.y + 0.8, p.z + Math.cos(a) * d); d += 1.2) r = Math.max(r, d);
    }
    return r + 0.8;
  }
  ocupa(x, z, r) {
    return this.bases.some((b) => {
      if (Math.hypot(b.x - x, b.z - z) > b.r + r) return false;
      _w.set(x, b.y, z).applyMatrix4(b.inv);
      for (const p of b.L) if (p.n < 2 && Math.abs(p.i * G - _w.x) < M + r && Math.abs(p.j * G - _w.z) < M + r) return true;
      return false;
    });
  }

  // ---- Persistência ----
  apaga(b) {
    for (const p of [...b.L]) this.some(p);
    for (const o of b.B.values()) this.solta1(o), this.fila.delete(o);
    for (const id of b.Z) this.g.zones.remove(id);
    for (const id of b.D || []) this.g.phys.removeStatic(id);
    const i = this.bases.indexOf(b);
    if (i >= 0) this.bases.splice(i, 1);
  }
  save() {
    const r = (v) => +v.toFixed(3);
    return this.bases.map((b) => [r(b.x), r(b.y), r(b.z), r(b.yaw), [...b.L].map((p) => [p.k, p.t, p.i, p.j, p.n, p.d, p.q, p.o, Math.round(p.hp), p.a])]);
  }
  load(d) {
    for (const b of [...this.bases]) this.apaga(b);
    for (const q of this.caem.splice(0)) this.g.scene.remove(q.m);
    for (const s of list(d)) {
      if (!Array.isArray(s) || !s.slice(0, 4).every((v) => Number.isFinite(v) && Math.abs(v) < 3000)) continue;
      const b = this.base(...s.slice(0, 4));
      for (const q of list(s[4])) {
        if (!Array.isArray(q) || !CASA[q[0]] || !MATS[q[1]] || !q.slice(2, 10).every((v) => Number.isInteger(v)) || Math.abs(q[2]) > 60 || Math.abs(q[3]) > 60 || Math.abs(q[4]) > 40 || this.n >= MAX) continue;
        const [k, t, i, j, n, e, g, o, hp, a] = q, p = { k, t, i, j, n, d: e ? 1 : 0, q: g & 3, o: POSES[k]?.[o] && k !== 'pilar' ? o : 0, hp: clamp(hp, 1, MATS[t].hp), a: Math.sign(a || 0) };
        if (!vagas(p).some((v) => b.S.has(v))) this.poe(b, p);
      }
      this.muda(b, true);
    }
  }
}
const ABRE = 1.68, DOBRA = new Matrix4().makeTranslation(-0.465, 0, 0), FORA = [1, 0], ABERTO = [1, 0], _l = [1, 0], _r = [1, 0];
const _E = new Vector3(), _D = new Vector3(), _P = new Vector3(), _v = new Vector3(), _w = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _a = new Matrix4();
