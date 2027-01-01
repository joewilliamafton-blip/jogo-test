// Casa por peças. Cada peça solta abre uma malha própria, em qualquer lugar e ângulo; as seguintes encaixam nela ou ficam livres.
// Aqui estão o encaixe, o apoio (chão, peças vizinhas, rochas e árvores), reforço, conserto, portas, colisão e desenho em blocos.
import { Mesh, Matrix4, Vector3, Quaternion } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { ORDER } from '../render/order.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { G, H, LAJE, SOBE, casaGeo, junta, lugar, arremates, solidos, variacao, POSE, ESTEIO, GONZO, FOLHA, VAOZINHO } from './house-models.js';
import { caixas, encosta, carga } from './house-contact.js';
import { CASA, MATS, ITEMS } from './items.js';
import { bus } from '../utils/events.js';
import { clamp, damp, list, plural, rnd } from '../utils/math.js';

const M = G / 2, BLOCO = G * 3, MAX = 420, PERNA = 3.2, ALCANCE = 3.6; // meia célula, lado do bloco de desenho, limite de peças, estaca mais comprida, células em volta da casa que seguem a malha dela
export const ORDEM = Object.keys(MATS);
const TIPO = { piso: 'f', alcapao: 'f', teto: 'f', parede: 'w', janela: 'w', porta: 'w', mureta: 'w', empena: 'w', telhado: 'r', escada: 's', pilar: 'p', viga: 'v' };
const ALT = { parede: 2, janela: 2, porta: 2, mureta: 1, empena: 1, escada: 2, pilar: 2 }; // altura em meios andares
const LADO = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // também é para onde sobe o telhado ou a escada de giro q
const POSES = { parede: ['Em pé', 'De lado', 'Deitada'], janela: ['Em pé', 'De lado', 'Deitada'], pilar: ['Em pé', 'Deitado'] };
// Peças que dividem o mesmo botão da barra
export const FAMILIA = [['piso', 'alcapao'], ['parede', 'janela', 'porta', 'mureta', 'empena'], ['telhado', 'teto'], ['escada'], ['pilar']];

const classe = (p) => (p.o === 2 ? 'f' : TIPO[p.k]);
export const classeDe = (k) => TIPO[k], AGUENTA = MAX;
const vaga = (c, i, j, n, d = 0) => (c === 'w' || c === 'v' ? `${c}${i},${j},${n},${d}` : `${c}${i},${j},${n}`);
const altura = (p) => { const c = classe(p); return c === 'f' || c === 'r' || c === 'v' ? 1 : ALT[p.k]; };
const vagas = (p) => Array.from({ length: altura(p) }, (_, e) => vaga(classe(p), p.i, p.j, p.n + e, p.d));
const topo = (p) => (classe(p) === 'f' || classe(p) === 'v' ? p.n : p.n + altura(p));
const borda = (i, j, s) => (s === 0 ? [i, j, 0] : s === 1 ? [i, j, 1] : s === 2 ? [i, j + 1, 0] : [i + 1, j, 1]);
const lados = (i, j, d) => (d ? [[i, j], [i - 1, j]] : [[i, j], [i, j - 1]]); // células dos dois lados de uma borda
const pontas = (i, j, d) => (d ? [[i, j], [i, j + 1]] : [[i, j], [i + 1, j]]); // quinas nas pontas de uma borda
const juntoDaQuina = (i, j) => [[i, j, 0], [i - 1, j, 0], [i, j, 1], [i, j - 1, 1]]; // bordas que chegam numa quina
const QUINA = [[0, 0], [1, 0], [0, 1], [1, 1]];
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
const PASSA = { parede: [0, 0], janela: [0.30, 0.42], porta: [0.40, 0.34], mureta: [0], empena: [0.05] }, FRESTA = { palha: 0.10, bambu: 0.12, barro: 0, madeira: 0.03, tora: 0, adobe: 0, pedra: 0, tijolo: 0, cristal: 0.20, ferro: 0 };
const SOM = { palha: 'madeira', bambu: 'madeira', barro: 'madeira', madeira: 'madeira', tora: 'madeira', adobe: 'pedra', pedra: 'pedra', tijolo: 'pedra', cristal: 'cristal', ferro: 'metal' };
const PISA = { palha: 'leaves', bambu: 'wood', barro: 'dirt', madeira: 'wood', tora: 'wood', adobe: 'rock', pedra: 'rock', tijolo: 'rock', cristal: 'rock', ferro: 'metal' };
const COR = { palha: [0.5, 0.42, 0.22], bambu: [0.45, 0.42, 0.2], barro: [0.42, 0.26, 0.15], madeira: [0.4, 0.3, 0.2], tora: [0.38, 0.26, 0.16], adobe: [0.52, 0.38, 0.24], pedra: [0.42, 0.41, 0.38], tijolo: [0.5, 0.24, 0.15], cristal: [0.55, 0.35, 0.8], ferro: [0.4, 0.42, 0.44] };
const QUEIMA = { palha: 7, bambu: 2.2 }, DERRETE = { barro: 5, adobe: 2.4 }; // vida perdida por hora no vendaval; e na chuva, sem telhado por cima
const NADA = { casa: 1 };
// Peça solta: ponto dela que fica embaixo do olhar, dentro da própria malha
const ANCORA = { f: [0, 0], r: [0, 0], s: [0, 0], w: [0, -M], v: [0, -M], p: [-M, -M] };
const LEVE = new Set(['plant', 'root', 'stump', 'player']); // o que o olhar atravessa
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
    this.solta = false; // encaixe desligado: a peça vai exatamente para onde se olha
    this.firmes = (q) => !LEVE.has(g.phys.info.get(q.handle)?.type); // o que o olhar não atravessa
    this.B = new Map(); // blocos de desenho, por pedaço do mundo
    this.abalo = new Set(); // casas que precisam conferir o apoio
    // Árvore que cai em cima quebra o que estiver embaixo
    bus.on('treeImpact', (e) => this.fereEm(e.x, e.y + 1, e.z, 3, e.e * (e.big ? 260 : 110)));
    // Peça presa a um tronco ou a uma pedra solta quando eles somem
    bus.on('treeFall', (e) => this.larga((p) => p.fx === e.t + 1));
    bus.on('rockBreak', (e) => (this.pedra = { x: e.x, z: e.z, t: 2 }));
  }
  larga(f) {
    const L = this.bases.flatMap((b) => [...b.L]).filter((p) => p.fx && f(p));
    for (const p of L) p.fx = 0, this.abalo.add(p.b);
    if (L.length) this.muda(L[0].b, true);
  }

  // ---- Modo de construção ----
  start(k, t) {
    this.obra.cancel(true);
    this.solta = false; // o ímã sempre começa ligado
    if (t) this.t = t;
    else if (!this.t || !this.tem(custo(k, this.t))) this.t = [...ORDEM].reverse().find((m) => this.tem(custo(k, m))) || this.t || 'palha';
    this.k = k;
    this.obra.mode = { ...NADA, k, rot: 0, alt: 0, o: 0, ok: false, why: null, tool: null, m: [] };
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
    // Segurado, gira sem parar até o ângulo que se quer
    this.girando = H.rotate && m.livre ? (this.girando || 0) + dt : 0;
    if (this.girando > 0.35) this.gira(dt * 5);
    for (const [a, s] of [['ergue', 1], ['baixa', -1]]) {
      if (P[a]) this.ergue(s);
      const t = (this['t' + a] = H[a] ? (this['t' + a] || 0) + dt : 0);
      if (t > 0.35) this.ergue(s * dt * 8, true);
    }
    if (P.use) this.vira();
    if (P.dodge) this.material(1);
    if (P.encaixe) this.encaixe();
    // Botão segurado continua a obra: basta ir andando
    this.seg = H.attack ? (this.seg || 0) + dt : 0;
    if (P.attack || P.interact || (this.seg > 0.45 && m.ok && !m.tool && !m.livre && !this.g.busy)) this.confirm();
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
    m.o = m.rot = m.alt = 0;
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
  // Um toque: 15 graus na peça solta, um quarto de volta na encaixada
  gira(s = 1) {
    const m = this.modo;
    if (!m) return;
    m.rot = Number.isInteger(s) ? Math.round(m.rot) + s : m.rot + s;
    m.vaga = null;
    this.mt = 0;
  }
  // Sobe ou desce a peça solta, de 10 em 10 cm
  ergue(s, fino) {
    const m = this.modo;
    if (!m || m.tool || !m.livre) return false;
    const a = m.alt + s * 0.1;
    m.alt = clamp(fino ? a : Math.round(a * 10) / 10, -1.2, 3.2);
    this.mt = 0;
    return true;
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
    bus.emit('toast', { t: this.solta ? 'Encaixe desligado: a peça fica exatamente onde você olhar.' : 'Encaixe ligado: perto de outra peça, ela se junta sozinha.' });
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
    m.m = m.tool ? [] : [poe(casaGeo(this.peca, this.t)), ...(FOLHA[m.k] ? [poe(casaGeo(FOLHA[m.k], this.t))] : [])];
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
    // Parede e viga ficam de frente para quem olha; o botão de girar troca para a que cruza
    const e = _m.elements, h = Math.hypot(_D.x, _D.z) || 1, c = classe(p), f = (e[8] * _D.x + e[10] * _D.z) / h, r = (e[8] * _D.z - e[10] * _D.x) / h, x = Math.abs(f) - Math.abs(r);
    const giro = 'wv'.includes(c) && Math.round(this.modo?.rot || 0) & 1 ? 1 : 0;
    return { lat, dist, v: lat + 0.15 * dist + (c !== 'w' && c !== 'v' ? 0 : giro ? 0.9 * clamp(x * 2 + 0.5) : 0.55 * clamp(-x * 2)) };
  }
  // Giro que sobe para onde o jogador olha
  rumo(b) {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = _D.x * c - _D.z * s, z = _D.x * s + _D.z * c;
    return LADO.reduce((o, [a, q], i) => (a * x + q * z > o[1] ? [i, a * x + q * z] : o), [0, -9])[0];
  }
  // Vagas que as peças existentes abrem para a peça k: ao lado, na quina, em cima, embaixo e no pé
  candidatas(b, k, o, A) {
    const C = new Map(), c = o === 2 ? 'f' : TIPO[k], S = b.S, giro = Math.round(this.modo.rot), a = ALT[k] || 1, laje = k === 'teto';
    _v.copy(_P).applyMatrix4(b.inv);
    const pi = _v.x / G, pj = _v.z / G, pn = _v.y / SOBE, R = this.rumo(b) + giro;
    const add = (i, j, n, d = 0, q = 0, solo = 0) => {
      const key = vaga(c, i, j, n, d);
      if (!C.has(key) && Math.abs(i - pi) < 3 && Math.abs(j - pj) < 3 && n > pn - 6 && n < pn + 6) C.set(key, { i, j, n, d, q: q & 3, solo });
    };
    const muro = (x, z, m, e, s = 0) => add(x, z, m, e, (k === 'empena' ? this.sobe(b, x, z, m, e) : 0) + (giro >> 1), s);
    const L = [...b.L].filter((p) => Math.abs(p.i - pi) < 4 && Math.abs(p.j - pj) < 4).sort((x, y) => (classe(y) === 'r') - (classe(x) === 'r')), E = k === 'empena';
    for (const p of L) {
      const cp = classe(p), { i, j, n, d } = p, T = topo(p), q = p.q & 3, [hx, hz] = LADO[q], plano = cp === 'w' && p.k !== 'empena', fio = plano || cp === 'v';
      if (c === 'f') {
        if (cp === 'f') (!laje || p.k === 'teto' || n > 1) && LADO.forEach(([x, z]) => add(i + x, j + z, n, 0, giro));
        else if (fio) for (const [x, z] of lados(i, j, d)) {
          add(x, z, T, 0, giro);
          if (plano && (!laje || n > 1)) add(x, z, n, 0, giro);
        } else if (cp === 'p') for (const [x, z] of QUINA) {
          add(i - x, j - z, T, 0, giro);
          if (!laje || n > 1) add(i - x, j - z, n, 0, giro);
        } else if (cp === 's') {
          add(i + hx, j + hz, T, 0, giro);
          if (!laje) add(i, j, n, 0, giro), add(i - hx, j - hz, n, 0, giro);
        } else if (cp === 'r') add(i, j, n, 0, giro);
      } else if (c === 'w') {
        if (cp === 'f') for (let s = 0; s < 4; s++) {
          const [x, z, e] = borda(i, j, s);
          muro(x, z, n, e);
          if (n > 1 && !E) muro(x, z, n - a, e);
        } else if (fio) {
          muro(i, j, T, d);
          if (cp === 'v' && !E) muro(i, j, n - a, d);
          if (plano && !E) for (const [x, z] of pontas(i, j, d)) for (const [u, w, e] of juntoDaQuina(x, z)) muro(u, w, n, e);
        } else if (cp === 'w') E && [1, -1].forEach((s) => (d ? muro(i, j + s, n, d) : muro(i + s, j, n, d)));
        else if (cp === 'p') for (const [x, z, e] of juntoDaQuina(i, j)) {
          muro(x, z, T, e);
          if (!E) muro(x, z, n, e);
        } else if (cp === 'r') {
          // Empena nos lados do telhado; parede embaixo do beiral e da parte alta
          if (E) for (const s of [q + 1, q + 3]) {
            const [x, z, e] = borda(i, j, s & 3);
            muro(x, z, n, e);
          } else {
            const [x, z, e] = borda(i, j, (q + 2) & 3), [u, w, f] = borda(i, j, q);
            muro(x, z, n - a, e);
            muro(u, w, n + 1 - a, f);
          }
        } else if (cp === 's' && !E) for (const s of [q + 1, q + 3]) {
          const [x, z, e] = borda(i, j, s & 3);
          muro(x, z, n, e);
        }
      } else if (c === 'r') {
        if (cp === 'r') {
          for (const s of [1, -1]) add(i + hz * s, j + hx * s, n, 0, q + giro);
          add(i + hx, j + hz, n, 0, q + 2 + giro);
          add(i + hx, j + hz, n + 1, 0, q + giro);
          add(i - hx, j - hz, n - 1, 0, q + giro);
        } else if (fio) lados(i, j, d).forEach(([x, z], s) => add(x, z, T, 0, (d ? [3, 1] : [2, 0])[s] + giro));
        else if (p.k === 'empena') for (const [x, z] of lados(i, j, d)) add(x, z, n, 0, (d ? [0, 2] : [3, 1])[p.q & 1] + giro);
        else if (cp === 'p') for (const [x, z] of QUINA) add(i - x, j - z, T, 0, R);
        else if (cp === 'f' && n > 1) add(i, j, n, 0, R);
      } else if (c === 's') {
        if (cp === 'f') {
          add(i, j, n, 0, R);
          LADO.forEach(([x, z], s) => add(i + x, j + z, n - 2, 0, s + 2));
        } else if (cp === 's') {
          for (const s of [1, -1]) add(i + hz * s, j + hx * s, n, 0, q + giro);
          add(i + hx, j + hz, n + 2, 0, q + giro);
        } else if (plano) for (const [x, z] of lados(i, j, d)) add(x, z, n, 0, R);
        else if (cp === 'p') for (const [x, z] of QUINA) add(i - x, j - z, n, 0, R);
      } else if (c === 'p') {
        if (cp === 'f') for (const [x, z] of QUINA) {
          add(i + x, j + z, n);
          if (n > 1) add(i + x, j + z, n - 2);
        } else if (cp === 'p') {
          add(i, j, T);
          for (const [x, z] of LADO) add(i + x, j + z, n);
        } else if (fio) for (const [x, z] of pontas(i, j, d)) {
          add(x, z, T);
          add(x, z, cp === 'v' ? n - 2 : n);
        } else if (cp === 'r') for (const [x, z] of QUINA) add(i + x, j + z, (x - 0.5) * hx + (z - 0.5) * hz > 0 ? n - 1 : n - 2);
      } else if (c === 'v') {
        if (cp === 'p') for (const [x, z, e] of juntoDaQuina(i, j)) add(x, z, T, e);
        else if (fio) {
          if (plano) add(i, j, T, d);
          for (const [x, z] of pontas(i, j, d)) for (const [u, w, e] of juntoDaQuina(x, z)) add(u, w, T, e);
        }
      }
    }
    // Olhando para cima ninguém procura o chão
    if (A && !E && _D.y < 0.3) this.noChao(b, k, o, c, A, (i, j, n, d) => (c === 'w' ? muro(i, j, n, d, 1) : add(i, j, n, d, c === 'f' ? giro : R, 1)), R);
    return [...C.values()].filter((q) => !S.has(vaga(c, q.i, q.j, q.n, q.d)));
  }
  // Perto de uma construção, o que vai direto no chão também segue a malha dela: nada fica fora do lugar
  noChao(b, k, o, c, A, add, q) {
    _v.set(A.x, b.y, A.z).applyMatrix4(b.inv);
    const x = _v.x / G, z = _v.z / G, wv = c === 'w' || c === 'v';
    if (![...b.L].some((p) => Math.abs(p.i - x) < ALCANCE && Math.abs(p.j - z) < ALCANCE)) return;
    for (const d of wv ? [0, 1] : [0]) {
      const I = Math.round(x + (c === 'p' || (wv && d) ? 0.5 : 0)), J = Math.round(z + (c === 'p' || (wv && !d) ? 0.5 : 0));
      for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) {
        const n = this.terreo(b, { k, t: this.t, o, i, j, n: 0, d, q });
        if (n !== null) add(i, j, n, d);
      }
    }
  }
  // Andar mais baixo em que a peça fica de pé sozinha no terreno
  terreo(b, p) {
    const c = classe(p);
    let a;
    if (c === 'f') {
      _v.set(p.i * G, 0, p.j * G).applyMatrix4(b.M);
      a = Math.max(this.relevo(b, p.i, p.j).a - 0.01, this.g.world.waterLevel(_v.x, _v.z) + 0.11);
    } else if (c === 's' || c === 'p') a = this.pe(b, p) - (c === 's' ? 0.3 : 0.6);
    else a = this.faixa(b, p).a - (c !== 'w' ? 0.2 : p.k === 'porta' ? 0.25 : 0.6);
    p.n = Math.ceil((a - b.y) / SOBE - 1e-6);
    return this.firme(b, p) ? p.n : null;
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
      const [x, z] = LADO[p.q & 3], e = at('s', i - x, j - z, n - 2);
      soma(at('f', i, j, n), 0);
      soma(at('f', i + x, j + z, n + 2), 0);
      if (e && (e.q & 3) === (p.q & 3)) soma(e, 1);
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
    // Peças de outras malhas encostadas nesta
    if (p.viz) for (const q of p.viz) {
      const k = carga(p.cx, q.cx);
      if (k < 9) L.push([q, k]);
    }
    return L;
  }
  // Menor vão até um apoio firme; infinito quando nada segura
  vao(b, p) {
    if (p.fx || (p.chao ?? (p.chao = this.firme(b, p)))) return 0;
    let v = Infinity;
    for (const [q, k] of this.apoios(b, p)) v = Math.min(v, (q.v ?? Infinity) + k);
    return v;
  }
  // Refaz o apoio das casas e de tudo que encosta nelas, e devolve o que ficou solto no ar
  firma(...b) {
    const C = new Set(b.filter((c) => this.bases.includes(c)));
    for (const c of C) for (const p of c.L) for (const q of p.viz) C.add(q.b);
    const L = [...C].flatMap((c) => [...c.L]), A = L.map((p) => (p.chao || p.fx ? null : this.apoios(p.b, p)));
    for (const p of L) p.v = p.chao || p.fx ? 0 : Infinity;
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
  // Chão ao longo do pé da peça: a parede e a viga inteiras, o telhado só no beiral
  faixa(b, p) {
    const w = this.g.world, L = lugar(p.k, p.i, p.j, p.n, p.d, p.q), z0 = classe(p) === 'r' ? M : 0;
    let a = -1e9, z = 1e9;
    for (let i = -2; i <= 2; i++) {
      _v.set(i * 0.49 * M, 0, z0).applyMatrix4(L).applyMatrix4(b.M);
      const h = w.heightAt(_v.x, _v.z);
      a = Math.max(a, h);
      z = Math.min(z, h);
    }
    return { a, z };
  }
  // A peça alcança o chão por conta própria: estacas do piso, base da parede, pé da escada, beiral do telhado
  firme(b, p) {
    const y = b.y + p.n * SOBE, c = classe(p);
    if (c === 'f') return y - this.relevo(b, p.i, p.j).z <= (b.pe === 0 ? 0.5 : p.n < 2 ? PERNA : 1);
    if (c === 's' || c === 'p') return y - this.pe(b, p) <= (c === 's' ? 0.4 : p.n < 2 ? PERNA : 1);
    const F = this.faixa(b, p);
    if (c === 'w') return y - F.a <= 1 && y - F.z <= 1.6;
    return y - F.a <= (c === 'r' ? 0.4 : 0.25 + ESTEIO[p.t]);
  }
  // Altura do terreno onde pisa a escada ou o pilar
  pe(b, p) {
    const [x, z] = LADO[p.q & 3], s = classe(p) === 's' ? [p.i - x * 0.5, p.j - z * 0.5] : [p.i - 0.5, p.j - 0.5];
    _v.set(s[0] * G, 0, s[1] * G).applyMatrix4(b.M);
    return this.g.world.heightAt(_v.x, _v.z);
  }
  // Terreno alto demais para a peça ali
  coberta(b, p) {
    const c = classe(p), y = b.y + p.n * SOBE;
    if (c === 'f') return this.relevo(b, p.i, p.j).a > y + (b.solta ? 0.05 : 0.01) ? 'O chão está mais alto que o piso aqui' : null;
    if (c !== 'w' || p.k === 'empena') return null;
    const F = this.faixa(b, p);
    if (p.k === 'porta' && !p.o && F.z > y + 0.35) return 'O chão tampa a porta aqui';
    return F.z > y + altura(p) * SOBE - 0.5 ? 'O chão cobre essa peça aqui' : null;
  }
  // Prepara uma peça que ainda não existe: onde fica e em quem encosta
  sonda(b, p) {
    p.ML = matriz(p);
    _m.multiplyMatrices(b.M, p.ML);
    p.w = (p.w || new Vector3()).set(...pts(p)[0]).applyMatrix4(_m);
    p.cx = caixas(p.k, _m);
    p.viz = this.vizinhas(b, p);
    p.fx = 0;
    p.chao = false;
  }
  // Peças de outras malhas que tocam nesta
  vizinhas(b, p) {
    const V = new Set(), w = p.w;
    for (const e of this.bases) {
      if (e === b || Math.hypot(e.x - w.x, e.z - w.z) > e.r + 4) continue;
      for (const q of e.L) if (Math.abs(q.w.x - w.x) < 3.6 && Math.abs(q.w.z - w.z) < 3.6 && Math.abs(q.w.y - w.y) < 3.6 && encosta(p.cx, q.cx)) V.add(q);
    }
    return V;
  }
  // Rocha, ruína ou árvore que segura a peça: 0 = nenhuma, -1 = fixa, número da árvore + 1
  fixo(p) {
    const ph = this.g.phys;
    let r = 0;
    for (const { c, u, h } of p.cx) {
      _q.setFromRotationMatrix(_m.makeBasis(_v.set(...u[0]), _w.set(...u[1]), _s.set(...u[2])));
      ph.rw.intersectionsWithShape({ x: c[0], y: c[1], z: c[2] }, _q, new RAPIER.Cuboid(h[0] + 0.05, h[1] + 0.05, h[2] + 0.05), (k) => {
        const t = ph.info.get(k.handle);
        if (t?.type === 'rock' || t?.type === 'site') r = -1;
        else if (t?.type === 'tree' && !r) r = t.i + 1;
        return r >= 0;
      }, undefined, GROUP.Q_SOLID);
    }
    return r;
  }

  // Casa na árvore: as células em volta do tronco se prendem direto nele, em cada andar. Tronco grosso passa pelo meio da célula 0,0
  nucleo(b, p) {
    if (!b.arv || p.n < 2 || p.k === 'teto' || classe(p) !== 'f') return 0;
    const { i, j } = p;
    return (b.ag ? Math.abs(i) + Math.abs(j) < 2 : (i === 0 || i === -1) && (j === 0 || j === -1)) && this.g.alto.segura(b, p.n) ? b.arv : 0;
  }

  // ---- Conferência ----
  // Motivo para não caber, ou null
  confere(b, p) {
    const g = this.g, w = g.world, c = classe(p), y = b.y + p.n * SOBE;
    if (this.n >= MAX) return 'Limite de peças atingido';
    for (const v of vagas(p)) if (b.S.has(v)) return 'Já existe uma peça aqui';
    if (c === 'f' && b.S.has(vaga('s', p.i, p.j, p.n - 1))) return 'A escada precisa desse vão';
    if (c === 's' && (b.S.has(vaga('f', p.i, p.j, p.n + 2)) || b.S.has(vaga('f', p.i, p.j, p.n + 1)))) return 'Tire o piso de cima para a escada passar';
    this.sonda(b, p);
    for (const q of p.viz) if (this.igual(p, q)) return 'Já existe uma peça aqui';
    if (w.lavaLevel(p.w.x, p.w.z) > -900) return 'Quente demais aqui';
    const alto = this.coberta(b, p);
    if (alto) return alto;
    if (c === 'f' || c === 's') {
      const R = this.relevo(b, p.i, p.j);
      if (c === 's' && R.z > y + H - 0.4) return 'O chão está alto demais para uma escada';
      if (c === 'f' && w.waterLevel(p.w.x, p.w.z) > y - 0.10) return 'A água chega até aqui';
      // Teto apoiado em outra peça não ganha estacas até o chão
      if (b.solta) b.pe = c === 'f' && y - R.a > 0.9 && [...p.viz].some((q) => carga(p.cx, q.cx) < 9) ? 0 : 1;
    }
    p.chao = this.firme(b, p);
    p.fx = this.nucleo(b, p);
    let v = this.vao(b, p);
    if (v > MATS[p.t].vao && (p.fx = this.fixo(p))) v = 0;
    if (v === Infinity) return b.solta ? 'Sem apoio: encoste em alguma coisa' : c === 'f' ? 'Sem apoio: falta parede, pilar ou chão por perto' : 'Sem apoio embaixo';
    if (v > MATS[p.t].vao) return `${MATS[p.t].name} não vence esse vão. Ponha um pilar ou uma parede embaixo`;
    return this.obstaculo(b, p) || this.falta(custo(p.k, p.t));
  }
  // Mesma peça, no mesmo lugar e na mesma direção
  igual(p, q) {
    const c = classe(p);
    if (c !== classe(q) || p.w.distanceTo(q.w) > (c === 'p' ? 0.15 : 0.28)) return false;
    const i = c === 'r' || c === 's' ? 2 : 0, a = p.cx[0].u[i], e = q.cx[0].u[i];
    return c === 'f' || c === 'p' || Math.abs(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) > 0.94;
  }
  // ---- Material: o da mochila e o das caixas em volta de quem constrói ----
  caixas() {
    const g = this.g, p = g.player.ctrl.pos;
    if (this.cxT !== g.t) {
      this.cxT = g.t;
      this.cxL = this.obra.list.filter((b) => b.inv && !b.leva && Math.hypot(b.x - p.x, b.z - p.z) < 12 && Math.abs(b.y - p.y) < 6);
      // Bagagem de veículo parado por perto também serve: carrinho de mão, jipe
      for (const v of g.veic.list) if (v.inv && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) < 12 && Math.abs(v.pos.y - p.y) < 6) this.cxL.push(v);
    }
    return this.cxL;
  }
  conta(id) {
    return this.caixas().reduce((a, b) => a + b.inv.count(id), Math.floor(this.g.inv.count(id)));
  }
  tem(need) {
    return need.every(([id, n]) => this.conta(id) >= n);
  }
  gasta(need) {
    for (let [id, n] of need) for (const v of [this.g.inv, ...this.caixas().map((b) => b.inv)]) {
      const k = Math.min(n, Math.floor(v.count(id)));
      if (k > 0) v.take(id, k), n -= k;
    }
  }
  falta(need) {
    const L = need.map(([id, n]) => [id, n - this.conta(id)]).filter(([, n]) => n > 0);
    return L.length ? `Falta${L[0][1] > 1 ? 'm' : ''} ${L.map(([id, n]) => `${n} ${plural(ITEMS[id.split('|')[0]].name.toLowerCase(), n)}`).join(' e ')}` : null;
  }
  // Móveis no lugar da peça; com o encaixe ligado, também árvores, rochas e ruínas. A peça solta pode abraçar um tronco ou uma pedra
  obstaculo(b, p) {
    const g = this.g, c = classe(p), ph = g.phys, ctrl = g.player.ctrl;
    const [cy, hx, hy, hz] = { f: [0.62, 1.08, 0.5, 1.08], w: [altura(p) * 0.6 - 0.04, 1.02, altura(p) * 0.6 - 0.16, 0.05], r: [0.75, 1.05, 0.4, 1.05], s: [1.5, 1.0, 0.8, 1.0], p: [1.25, 0.09, 1.0, 0.09], v: [0, 1.0, 0.07, 0.07] }[c];
    _m.multiplyMatrices(b.M, lugar(p.o === 2 ? 'piso' : p.k, p.i, p.j, p.n, p.o === 2 ? 0 : p.d, p.q)).decompose(_v, _q, _s);
    _v.y += cy;
    let q = null;
    ph.rw.intersectionsWithShape(_v, _q, new RAPIER.Cuboid(hx, hy, hz), (k) => {
      const t = ph.info.get(k.handle);
      if (!t || t.type === 'terrain' || t.type === 'plant' || t.type === 'stump' || t.type === 'root' || t.type === 'player' || t.p || (b.solta && !t.b) || (t.type === 'tree' && b.arv === t.i + 1 && c !== 'p')) return true;
      q = t;
      return false;
    }, undefined, GROUP.Q_SOLID);
    if (q) return q.type === 'tree' ? 'Uma árvore está no caminho. Corte, ou desligue o encaixe' : q.type === 'rock' ? 'Uma pedra está no caminho. Desligue o encaixe para passar por ela' : 'Algo está no caminho';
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
      this.mt = 0.07;
      this.acha(m);
    }
    this.segue(m, dt);
    this.fantasma(m, dt);
  }
  // Vaga de encaixe perto do olhar. Longe de tudo, ou com o encaixe desligado, a peça fica solta
  acha(m) {
    const A = this.alvo();
    if (this.solta) m.livre = true;
    else this.busca(m, A);
    if (m.livre) this.destino(m, A);
    // Um estalo quando a peça gruda numa vaga nova
    const s = m.livre ? '' : this.nome(m.b, m.p);
    if (s && s !== m.vaga) {
      m.pulso = 1;
      bus.emit('encaixou', { k: m.k });
    }
    m.vaga = s;
  }
  nome(b, p) {
    return `${b.id}${vaga(classe(p), p.i, p.j, p.n, p.d)}q${p.q}`;
  }
  // Ponto para onde se olha: a primeira superfície no caminho, a água, ou alguns metros à frente
  alvo() {
    const g = this.g, w = g.world, ph = g.phys, rh = Math.hypot(_D.x, _D.z), s = Math.max(0, _w.copy(_P).sub(_E).dot(_D) - 0.15), ox = _E.x + _D.x * s, oy = _E.y + _D.y * s, oz = _E.z + _D.z * s;
    let hit = ph.cast(ox, oy, oz, _D.x, _D.y, _D.z, 5.4, GROUP.Q_SOLID, undefined, this.firmes), t = hit ? hit.d : rh > 0.25 ? Math.min(5.4, 3.2 / rh) : 2.2, agua = false;
    const l = w.waterLevel(ox + _D.x * t, oz + _D.z * t);
    if (l > oy + _D.y * t + 0.03 && oy > l && _D.y < -0.02) t = (oy - l) / -_D.y, hit = null, agua = true;
    return { hit, t, agua, ox, oy, oz, x: ox + _D.x * t, y: oy + _D.y * t, z: oz + _D.z * t };
  }
  // Procura a melhor vaga para o olhar de agora
  busca(m, A) {
    const k = this.peca, t = this.t, o = k === 'viga' ? 0 : m.o;
    let L = [];
    for (const b of this.bases) {
      if (Math.hypot(b.x - _P.x, b.z - _P.z) > b.r + 14) continue;
      for (const c of this.candidatas(b, k, o, A)) {
        const p = { k, t, o, ...c }, s = this.nota(b, p);
        if (s.dist > 5.6) continue;
        if (c.solo) {
          // Longe das outras peças vale a distância até o ponto olhado no chão
          _v.setFromMatrixPosition(_m);
          const q = Math.max(0, Math.hypot(_v.x - A.x, _v.z - A.z) - 0.4);
          s.v += Math.min(q, s.lat) - s.lat + (k === 'telhado' ? 0.9 : 0.3);
          s.lat = Math.min(q, s.lat);
        }
        if (s.lat < (c.solo ? 2.6 : 2.1)) L.push({ b, p, ...s });
      }
    }
    L = L.sort((a, b) => a.v - b.v).slice(0, 16);
    // Entre vagas parecidas, prefere a que tem apoio e não está bloqueada, e a de agora segura um pouco, como um ímã
    let best = null, bv = 1e9;
    for (const c of L) {
      if (c.v > bv + 0.12) break;
      const v = c.v + (this.vao(c.b, c.p) > MATS[t].vao || this.coberta(c.b, c.p) ? 0.9 : 0) - (m.vaga === this.nome(c.b, c.p) ? 0.12 : 0);
      if (v < bv) bv = v, best = c;
    }
    if (best && best.lat > (best.p.solo ? 2.4 : 1.3)) best = null;
    m.livre = !best;
    if (!best) return;
    m.b = best.b;
    m.p = best.p;
    m.why = this.confere(best.b, best.p);
    m.ok = !m.why;
  }
  // ---- Peça solta ----
  // Malha provisória com a peça k no ponto do mundo e no giro pedidos
  molde(b, c, x, y, z, yaw) {
    const s = Math.sin(yaw), k = Math.cos(yaw), [a, e] = ANCORA[c];
    b.x = x - a * k - e * s;
    b.y = y;
    b.z = z + a * s - e * k;
    b.yaw = yaw;
    b.M.makeRotationY(yaw).setPosition(b.x, b.y, b.z);
    b.inv.copy(b.M).invert();
    return b;
  }
  // Alturas das peças de perto que podem segurar um piso, um telhado ou uma viga
  niveis(P) {
    const N = new Map();
    for (const b of this.bases) {
      if (Math.hypot(b.x - P.x, b.z - P.z) > b.r + 5) continue;
      for (const q of b.L) {
        const c = classe(q);
        if (c === 's' || q.k === 'empena' || Math.abs(q.w.x - P.x) > 5.5 || Math.abs(q.w.z - P.z) > 5.5) continue;
        const y = b.y + (c === 'r' ? q.n : topo(q)) * SOBE;
        N.set(Math.round(y * 50), y);
      }
    }
    return N.values();
  }
  // Parede, viga ou pilar em cima do qual cabe outra parede ou pilar: o olhar passa entre a beirada de cima dele e um andar acima
  emCima(P, ox, oy, oz, hit, t) {
    let o = null, e = 1e9;
    for (const b of this.bases) {
      if (Math.hypot(b.x - P.x, b.z - P.z) > b.r + 5) continue;
      for (const q of b.L) {
        const k = classe(q), { c, u } = q.cx[0], a = u[q.o === 1 ? 1 : 0];
        if (!'wvp'.includes(k) || q.k === 'empena' || Math.hypot(c[0] - P.x, c[2] - P.z) > 5.5) continue;
        const [nx, nz] = k === 'p' ? [_D.x, _D.z] : [u[2][0], u[2][2]], d = nx * _D.x + nz * _D.z, v = (nx * (c[0] - ox) + nz * (c[2] - oz)) / d;
        if (Math.abs(d) < 0.12 || v < 0.4 || v > 5.6 || (hit && v > t + 0.35 && hit.info?.p !== q)) continue;
        const X = ox + _D.x * v - c[0], y = oy + _D.y * v, Z = oz + _D.z * v - c[2], T = b.y + topo(q) * SOBE, s = X * a[0] + Z * a[2];
        if (y < T - 0.5 || y > T + 2.3 || (k === 'p' ? Math.hypot(X, Z) > 0.4 : Math.abs(s) > M) || v - T * 0.2 >= e) continue;
        e = v - T * 0.2;
        const r = k === 'p' || Math.abs(s) < 0.14 ? 0 : s;
        o = { x: c[0] + a[0] * r, y: T, z: c[2] + a[2] * r, yaw: k === 'p' ? null : Math.atan2(-a[2], a[0]) };
      }
    }
    return o;
  }
  // Altura em que a peça assenta no terreno, medida embaixo dela inteira. Com o encaixe ligado sobra um pouco, para a casa crescer para os lados
  assento(c, x, z, yaw) {
    const w = this.g.world, s = Math.sin(yaw), k = Math.cos(yaw), P = [-1, -0.5, 0, 0.5, 1];
    const linha = (a, e) => Math.max(...P.map((q) => w.heightAt(x + (a + q * M) * k + e * s, z - (a + q * M) * s + e * k))), area = (a, e) => Math.max(...P.map((q) => linha(a, e + q * M)));
    if (c === 'p') return w.heightAt(x, z) - 0.02;
    if (c === 's') return linha(0, -M);
    if (c === 'r') return linha(0, -M) + 0.12;
    if (c === 'v') return linha(0, 0) + 0.09 + ESTEIO[this.t];
    const y = c === 'w' ? linha(0, 0) + 0.02 : area(0, 0) + 0.09, l = c === 'f' ? w.waterLevel(x, z) : -1e9;
    let a = y;
    if (!this.solta) for (const [i, j] of c === 'w' ? [[0, 0.5], [0, -0.5]] : LADO) a = Math.max(a, area(i * G, j * G) + 0.08);
    a = Math.min(a, y + 0.34);
    return l > w.heightAt(x, z) ? Math.max(a, l + 0.42) : a;
  }
  // Para onde vai a peça solta: a superfície para onde se olha, ou a altura das peças de perto que podem segurá-la
  destino(m, A) {
    const g = this.g, ph = g.phys, P = g.player.ctrl.pos, k = this.peca, o = m.k === 'pilar' ? 0 : m.o, c = classe({ k, o }), gr = ESTEIO[this.t], { hit, t, agua, ox, oy, oz } = A;
    let { x, y, z } = A, Y;
    // Com uma construção por perto a peça já sai no esquadro dela; longe de tudo, cada toque gira 15 graus
    const olhar = g.player.cam.yaw + Math.PI, ref = hit?.info?.p?.b || this.bases.reduce((a, b) => { const d = Math.hypot(b.x - x, b.z - z) - b.r; return d < a[1] ? [b, d] : a; }, [null, 3])[0], passo = this.solta || !ref ? Math.PI / 12 : M90;
    const giro = (a, k) => a + Math.round((olhar - a) / k) * k + m.rot * passo;
    let yaw = ref ? giro(ref.yaw, M90) : olhar + m.rot * passo;
    if (ref && !this.solta) {
      const lado = Math.abs(Math.cos(yaw - ref.yaw)) > 0.7, na = (v, meia) => (Math.round(v / G + (meia ? 0.5 : 0)) - (meia ? 0.5 : 0)) * G, wv = c === 'w' || c === 'v';
      _v.set(x, 0, z).applyMatrix4(ref.inv);
      _v.set(na(_v.x, c === 'p' || (wv && !lado)), 0, na(_v.z, c === 'p' || (wv && lado))).applyMatrix4(ref.M);
      x = _v.x, z = _v.z;
    }
    const b = (m.nova ??= { M: new Matrix4(), inv: new Matrix4(), S: new Map(), L: new Set(), solta: 1, pe: 1 }), p = { k, t: this.t, o, i: 0, j: 0, n: 0, d: 0, q: c === 'r' || c === 's' ? 2 : 0 };
    if (c === 'f' || c === 'r' || c === 'v') {
      let e = 1e9;
      const x0 = x, z0 = z;
      for (const N of this.niveis(P)) {
        const v = Math.abs(_D.y) < 0.02 ? -1 : (N - 0.07 - oy) / _D.y, X = ox + _D.x * v, Z = oz + _D.z * v;
        if (v < 0.25 || v > 5.6 || (hit && v > t + 0.3) || Math.abs(v - t) >= e || Math.hypot(X - P.x, Z - P.z) > 4.6) continue;
        this.sonda(this.molde(b, c, X, N + m.alt, Z, yaw), p);
        if (this.vao(b, p) > MATS[p.t].vao) continue;
        e = Math.abs(v - t), x = X, z = Z, Y = N;
      }
      if (Y === undefined) x = x0, z = z0;
    } else if (c !== 's') {
      const q = this.emCima(P, ox, oy, oz, hit, t);
      if (q) {
        ({ x, y: Y, z } = q);
        if (q.yaw !== null) yaw = giro(q.yaw, c === 'w' ? Math.PI : M90);
      }
    }
    if (Y === undefined) {
      const lado = hit && hit.ny <= 0.5, livre = !hit && !agua, q0 = hit?.info?.p, alto = (q) => (q && q.k !== 'empena' && 'wpvf'.includes(classe(q)) ? q.b.y + topo(q) * SOBE : null);
      let em = hit;
      if (lado) {
        const h = Math.hypot(hit.nx, hit.nz) || 1, r = { f: M - 0.04, r: M - 0.04, v: gr, w: 0.07, p: gr, s: M + 0.05 }[c], T = q0 && classe(q0) !== 'f' ? alto(q0) : null, perto = T !== null && y > T - 0.9 ? T : null;
        let lado = 1;
        if (perto !== null && (c === 'f' || c === 'r')) {
          // Para fora ou para dentro da parede: vale o lado em que mais peças seguram
          const segura = (s) => {
            this.sonda(this.molde(b, c, x + (hit.nx / h) * r * s, (c === 'r' && s > 0 ? T - SOBE : T) + m.alt, z + (hit.nz / h) * r * s, yaw), p);
            return [...p.viz].filter((q) => !carga(p.cx, q.cx)).length;
          };
          if (segura(-1) > segura(1)) lado = -1;
        }
        x += (hit.nx / h) * r * lado;
        z += (hit.nz / h) * r * lado;
        if (c === 'f') Y = perto ?? y + 0.07;
        else if (c === 'r') Y = (perto ?? y) - (lado > 0 ? SOBE : 0);
        else if (c === 'v') Y = y + 0.1;
      } else if (livre) {
        if (c === 'f') Y = y + 0.07;
        else if (c === 'r' || c === 'v') Y = y;
      }
      if (Y === undefined) {
        if (!agua && (lado || livre)) em = ph.cast(x, lado ? y + 0.1 : Math.max(y, P.y + 1.2), z, 0, -1, 0, 9, GROUP.Q_SOLID, undefined, this.firmes);
        const q = em?.info?.p, T = alto(q), piso = q && classe(q) === 'f';
        if (!em || em.info?.type === 'terrain') Y = this.assento(c, x, z, yaw);
        else if (T !== null) {
          Y = T + (!piso ? 0 : { f: LAJE, r: 0.04, v: 0.1 + gr }[c] || 0);
          // Em cima de outra parede ou pilar, alinha pelo meio dela
          if (c === 'p' && classe(q) === 'p') x = q.w.x, z = q.w.z;
          else if ((c === 'w' || c === 'v') && (classe(q) === 'w' || classe(q) === 'v') && Math.abs(Math.sin(yaw - Math.atan2(q.cx[0].u[2][0], q.cx[0].u[2][2]))) < 0.05) {
            const u = q.cx[0].u[2], d = (x - q.cx[0].c[0]) * u[0] + (z - q.cx[0].c[2]) * u[2];
            x -= u[0] * d;
            z -= u[2] * d;
          }
        } else Y = em.y + ({ f: LAJE, r: 0.1, v: 0.1 + gr, w: 0.06, p: -0.04 }[c] || 0);
      }
    }
    this.molde(b, c, x, Y + m.alt, z, yaw);
    m.b = b;
    m.p = p;
    m.why = this.confere(b, p);
    m.ok = !m.why;
  }
  // A prévia corre até o lugar, puxada como um ímã, em vez de pular
  segue(m, dt) {
    _m.multiplyMatrices(m.b.M, matriz(m.p)).decompose(_v, _q, _s);
    const V = (m.V ??= { p: new Vector3(), q: new Quaternion(), M: new Matrix4(), k: null }), k = this.peca + m.o, f = V.k !== k || V.p.distanceTo(_v) > 3.4 ? 1 : 1 - Math.exp(-24 * dt);
    V.k = k;
    V.p.lerp(_v, f);
    V.q.slerp(_q, f);
    V.M.compose(V.p, V.q, _um);
  }
  fantasma(m, dt) {
    const U = this.obra.ghostU.uGhost.value;
    U.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2])).multiplyScalar(1 + 1.3 * (m.pulso = Math.max(0, (m.pulso || 0) - dt * 4)));
    for (const x of m.m) x.visible = true;
    m.m[0].matrixWorld.copy(m.m[0].matrix.copy(m.V.M));
    if (m.m[1]) m.m[1].matrixWorld.copy(m.m[1].matrix.copy(m.V.M).multiply(GONZO[m.k]));
  }
  // Reforçar e desmontar: a peça para onde se olha acende
  mira(m) {
    const g = this.g, h = g.phys.cast(_E.x, _E.y, _E.z, _D.x, _D.y, _D.z, 9, GROUP.Q_SOLID, g.player.ctrl.col), p = h?.info?.p, perto = p && p.w.distanceTo(_P) < 5.4;
    const alvo = perto && p.b.L.has(p) ? p : null, lista = alvo && m.tool === 'reforca';
    if (alvo !== m.alvo) {
      for (const x of m.m) g.scene.remove(x);
      m.alvo = alvo;
      m.m = alvo ? [this.poeM(casaGeo(alvo.k, alvo.t)), ...(FOLHA[alvo.k] ? [this.poeM(casaGeo(FOLHA[alvo.k], alvo.t))] : [])] : [];
      m.m.forEach((x, i) => {
        x.visible = true;
        x.matrix.multiplyMatrices(alvo.b.M, alvo.ML);
        if (i) x.matrix.multiply(GONZO[alvo.k]).multiply(girada(alvo, alvo.ang || 0));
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
    if (p.chao || p.fx) return 0;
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
    this.acha(m);
    if (!m.ok) return bus.emit('buildDeny', { why: m.why });
    const { b, p } = m, nova = m.livre, W = p.w, c = g.player.ctrl.pos, base = nova ? [b.x, b.y, b.z, b.yaw, b.pe] : null;
    g.act('monta', {
      faceYaw: Math.atan2(W.x - c.x, W.z - c.z), aimY: clamp(W.y - c.y, 0.3, 2.1),
      hit: () => {
        const need = custo(p.k, p.t);
        if (!this.tem(need) || (!nova && !this.bases.includes(b))) return;
        this.gasta(need);
        const B = nova ? this.base(...base) : b, q = this.poe(B, p, true);
        this.muda(B);
        this.empurra(q);
        // A próxima parede volta a ficar de frente para quem olha
        if (!nova && 'wv'.includes(classe(p))) m.rot -= m.rot & 1;
        this.poeira(q, 4);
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
          if (!this.tem(a.need)) return;
          this.gasta(a.need);
          if (a.reforco) this.reforca(p, t);
          else p.hp = MATS[p.t].hp;
          bus.emit('repair', p.w);
        }
        if (i >= 0) g.inv.use(i, 1);
        m.alvo = null;
      },
    });
  }
  poeira(q, n) {
    for (let i = 0; i < n; i++) this.g.parts.dust(q.w.x + rnd(-0.9, 0.9), q.w.y - 0.3 + rnd(-0.4, 0.4), q.w.z + rnd(-0.9, 0.9), COR[q.t], 0.7);
  }
  // Troca o material sem sair do lugar; metade do antigo volta
  reforca(p, t) {
    this.devolve(p, 0.5);
    p.t = t;
    p.hp = MATS[t].hp;
    this.colide(p);
    this.obra.reassenta(p);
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
  // pe = 0: teto apoiado em outra peça, que não desce estacas até o chão
  base(x, y, z, yaw, pe = 1) {
    const b = { id: 'C' + ++this.uid, x, y, z, yaw, pe, M: new Matrix4().makeRotationY(yaw).setPosition(x, y, z), S: new Map(), L: new Set(), B: new Map(), Z: [], r: 3 };
    b.inv = b.M.clone().invert();
    this.bases.push(b);
    return b;
  }
  // Peça de mentira numa malha que não existe: só para conferir uma planta antes de erguer
  ensaia(b, p) {
    for (const v of vagas(p)) b.S.set(v, p);
    b.L.add(p);
  }
  poe(b, o, novo) {
    const p = { id: 'P' + ++this.pid, b, k: o.k, t: o.t, i: o.i, j: o.j, n: o.n, d: o.d || 0, q: (o.q || 0) & 3, o: o.o || 0, hp: o.hp ?? MATS[o.t].hp, a: o.a || 0 };
    this.sonda(b, p);
    for (const q of p.viz) q.viz.add(p);
    p.fx = o.fx || 0;
    p.chao = this.firme(b, p);
    for (const v of vagas(p)) b.S.set(v, p);
    b.L.add(p);
    b.r = Math.max(b.r, Math.hypot(p.i, p.j) * G + 2);
    this.n++;
    if (classe(p) === 'f' && p.n < 2 && p.w.y - this.g.world.heightAt(p.w.x, p.w.z) < 1.6) this.g.trees.enterra(_v.set(p.i * G, 0, p.j * G).applyMatrix4(b.M).x, _v.z, M * 1.2);
    this.colide(p);
    if (FOLHA[p.k] && !p.o) this.folha(p);
    if (novo) {
      const m = new Mesh(casaGeo(p.k, p.t, 0, variacao(p)), this.g.itemMat);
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
    for (const q of p.viz) q.viz.delete(p), this.abalo.add(q.b);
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
    this.obra.despenca((o) => o.peca === p);
    g.alto?.perdeu(p);
    // O que estava em cima do piso não fica flutuando
    if (classe(p) === 'f') for (const o of [...this.obra.list]) if (!o.fixed && !o.em) {
      _w.set(o.x, o.y, o.z).applyMatrix4(b.inv);
      if (Math.abs(_w.x - p.i * G) < M && Math.abs(_w.z - p.j * G) < M && Math.abs(_w.y - p.n * SOBE) < 0.2) this.obra.remove(o, 0.6);
    }
  }
  // Desaba: a peça despenca girando e deixa parte do material
  cai(p) {
    const g = this.g;
    this.devolve(p, 0.4);
    if (this.caem.length < 30) {
      const m = new Mesh(casaGeo(p.k, p.t, 0, variacao(p)), g.itemMat);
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
      p.f = new Mesh(casaGeo(FOLHA[p.k], p.t), g.itemMat);
      p.f.matrixAutoUpdate = false;
      cast(p.f, true, false);
      p.f.layers.enable(LAYER_REFL);
      g.scene.add(p.f);
      this.portas.add(p);
      p.ang = p.a * ABRE;
      p.k === 'porta' ? _v.set(0, 1, 0) : _v.set((VAOZINHO[0] + VAOZINHO[1]) / 2, 0, (VAOZINHO[2] + VAOZINHO[3]) / 2);
      p.pw = _v.applyMatrix4(p.ML).applyMatrix4(p.b.M).clone();
    } else p.f.geometry = casaGeo(FOLHA[p.k], p.t);
    this.poeFolha(p);
    this.tranca(p);
  }
  poeFolha(p) {
    p.f.matrix.multiplyMatrices(p.b.M, p.ML).multiply(GONZO[p.k]).multiply(girada(p, p.ang));
    p.f.matrixWorld.copy(p.f.matrix);
  }
  tranca(p) {
    if (p.k !== 'porta') return; // o piso do alçapão é firme por cima, aberto ou fechado: quem sobe passa pela escalada
    const L = p.ML.clone().multiply(GONZO.porta).multiply(new Matrix4().makeRotationY(p.a * ABRE)), info = { type: 'build', p, porta: 1, mat: SOM[p.t], surface: PISA[p.t] };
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
  // Tampa do alçapão: abre para quem passa e se fecha atrás
  tampa(p, on) {
    if (!!p.a === !!on) return;
    p.a = on ? 1 : 0;
    p.mexe = true;
    bus.emit('porta', { x: p.pw.x, y: p.pw.y, z: p.pw.z, on: !!on, mat: p.t });
  }
  provide(p, add) {
    for (const q of this.portas) {
      const d = q.pw;
      if (q.k !== 'porta') continue;
      if (Math.abs(d.x - p.x) > 3 || Math.abs(d.z - p.z) > 3) continue;
      add({ x: d.x, y: d.y, z: d.z, r: 1.9, pr: 0.1, text: q.a ? 'Fechar a porta' : 'Abrir a porta', fn: () => this.abre(q) });
    }
  }

  // ---- Depois de cada mudança ----
  // Confere o apoio da casa e das vizinhas, derruba o que ficou solto e redesenha o que mudou
  muda(b, ja) {
    const V = new Set([b]);
    this.abalo.add(b);
    for (let k = 0; k < 8; k++) {
      const L = this.firma(...this.abalo);
      if (!L.length) break;
      if (k === 0) bus.emit('collapse', { x: L[0].w.x, y: L[0].w.y, z: L[0].w.z, k: L[0].k });
      for (const p of L) V.add(p.b), this.cai(p);
      ja = true;
    }
    this.abalo.clear();
    for (const e of V) this.arruma(e, ja);
  }
  // Refaz a luz, o chão limpo, os arremates e o desenho de uma casa
  arruma(b, ja) {
    if (!b.L.size) return this.apaga(b);
    b.r = 3;
    for (const p of b.L) b.r = Math.max(b.r, Math.hypot(p.i, p.j) * G + 2);
    const antes = b.L3?.sig;
    this.clareia(b);
    this.limpa(b);
    // O que esta casa cobre escurece as peças soltas que estão embaixo
    if (antes !== b.L3?.sig) for (const e of this.bases) if (e !== b && Math.hypot(e.x - b.x, e.z - b.z) < e.r + b.r) for (const k of e.B.keys()) this.fila.add(this.B.get(k));
    // Cantos, cumeeira, estacas e base entram sozinhos. Cada bloco só é redesenhado quando algo nele mudou
    const B = new Map(), poe = (q, s) => {
      const e = q.M.elements;
      _v.set(e[12], e[13], e[14]).applyMatrix4(b.M);
      const k = `${Math.floor(_v.x / BLOCO)},${Math.floor(_v.z / BLOCO)}`;
      if (!B.has(k)) B.set(k, { L: [], s: '' });
      const o = B.get(k);
      o.L.push(q);
      o.s += s + this.brilho(b, e[12], e[13], e[14]);
    };
    for (const p of b.L) if (!p.novo) poe({ k: p.k, t: p.t, M: p.ML, v: variacao(p) }, p.id + p.t);
    for (const a of [...arremates([...b.L].filter((p) => !p.novo)), ...this.estacas(b), ...this.alicerce(b), ...this.degraus(b), ...(b.arv ? this.g.alto.escoras(b) : [])]) {
      const e = a.M.elements;
      poe({ k: a.k, t: a.t, M: a.M, v: a.v }, `${a.k}${a.t}${e[12].toFixed(1)},${e[13].toFixed(2)},${e[14].toFixed(1)},${e[0].toFixed(1)}`);
    }
    for (const [k, q] of B) {
      if (b.B.get(k)?.s === q.s) continue;
      let o = this.B.get(k);
      if (!o) {
        const [x, z] = k.split(',').map(Number);
        this.B.set(k, (o = { k, x: (x + 0.5) * BLOCO, y: b.y, z: (z + 0.5) * BLOCO, por: new Map() }));
      }
      o.por.set(b, q);
      this.fila.add(o);
    }
    for (const k of b.B.keys()) if (!B.has(k)) this.saiDoBloco(b, k);
    b.B = B;
    if (ja) for (const o of [...this.fila]) if (o.por.has(b)) this.desenha(o);
  }
  saiDoBloco(b, k) {
    const o = this.B.get(k);
    if (!o) return;
    o.por.delete(b);
    if (o.por.size) return this.fila.add(o);
    this.solta1(o);
    this.fila.delete(o);
    this.B.delete(k);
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
  // Parede direto no terreno: fiadas embaixo dela fecham o vão até o chão torto
  alicerce(b) {
    const o = [];
    for (const p of b.L) {
      if (p.novo || !p.chao || p.fx || p.o === 1 || classe(p) !== 'w' || b.S.has(vaga('w', p.i, p.j, p.n - 1, p.d)) || lados(p.i, p.j, p.d).some(([i, j]) => b.S.has(vaga('f', i, j, p.n)))) continue;
      const y = p.n * SOBE - LAJE, e = ESTEIO[p.t] * 2, n = Math.min(10, Math.ceil((b.y + y - this.faixa(b, p).z - 0.02) / e));
      for (let k = 0; k < n; k++) {
        const L = lugar('viga', p.i, p.j, 0, p.d);
        o.push({ k: 'viga', t: p.t, M: L.setPosition(L.elements[12], y - (k + 0.5) * e, L.elements[14]) });
      }
    }
    return o;
  }
  // Porta que dá para fora, acima do chão, ganha degraus sozinha
  degraus(b) {
    const o = [], w = this.g.world, ph = this.g.phys;
    let sig = '';
    // Entrada de varanda, sem porta, ganha degraus do mesmo jeito enquanto o piso dela existir
    const E = (b.en || []).map(([i, j, n, d]) => {
      const f = lados(i, j, d).map(([x, z]) => b.S.get(vaga('f', x, z, n))).find((q) => q && !q.novo);
      return f && !b.S.has(vaga('w', i, j, n, d)) && { i, j, n, d, t: f.t, dono: f };
    }).filter(Boolean);
    for (const p of [...[...b.L].filter((q) => q.k === 'porta' && !q.o && !q.novo), ...E]) {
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
          o.push({ k: 'degrau', t: p.t, p: p.dono || p, M: new Matrix4().makeRotationY(p.d ? Math.PI / 2 : 0).setPosition(cx + nx * d, y - k * alto, cz + nz * d) });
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
    for (const p of b.L) if (p.n < 2 && (classe(p) === 'f' || classe(p) === 's') && p.w.y - this.g.world.heightAt(p.w.x, p.w.z) < 1.7) {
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
    b.L3 = null;
    if (![...b.L].some((p) => 'fr'.includes(classe(p)))) return;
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
    let sig = '';
    for (const p of b.L) if ('fr'.includes(classe(p))) sig += `${p.i},${p.j},${p.n};`;
    b.L3 = { a, z, c, e, m0, m1, id, cob, luz, sig };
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
  // Marca do quanto está claro em volta de um ponto da casa, para saber se o bloco precisa ser redesenhado
  brilho(b, x, y, z) {
    const L = b.L3;
    if (!L) return '|';
    const i = Math.round(x / G), j = Math.round(z / G), m = Math.floor(y / SOBE + 0.02);
    let h = 7;
    for (let c = Math.max(L.m0, m - 1); c <= Math.min(L.m1, m + 2); c++) for (let e = Math.max(L.c, j - 1); e <= Math.min(L.e, j + 1); e++) for (let a = Math.max(L.a, i - 1); a <= Math.min(L.z, i + 1); a++) h = (h * 31 + Math.round(L.luz[L.id(a, e, c)] * 12)) | 0;
    return `|${h}`;
  }

  // ---- Desenho ----
  // Um bloco junta as peças de todas as malhas daquele pedaço do mundo num desenho só
  desenha(o) {
    const g = this.g, L = [], O = _a.makeTranslation(o.x, o.y, o.z).clone(), Oi = O.clone().invert();
    this.fila.delete(o);
    for (const [b, q] of o.por) {
      // De ponto do bloco para ponto da casa, e das outras casas que fazem sombra aqui
      const I = [b, ...this.bases.filter((e) => e !== b && e.L3 && Math.hypot(e.x - o.x, e.z - o.z) < e.r + BLOCO)].filter((e) => e.L3).map((e) => ({ b: e, e: new Matrix4().multiplyMatrices(e.inv, O).elements })), W = new Matrix4().multiplyMatrices(Oi, b.M);
      for (const p of q.L) L.push({ k: p.k, t: p.t, v: p.v, M: new Matrix4().multiplyMatrices(W, p.M), I });
    }
    const luz = (x, y, z, nx, ny, nz, q) => {
      if (ny > 0.1 && (q.k === 'telhado' || q.k === 'aba' || q.k === 'cumeeira')) return ABERTO;
      const X = x + nx * 0.22, Y = y + ny * 0.22, Z = z + nz * 0.22;
      let a = 1, c = 0;
      for (const { b, e } of q.I) {
        const l = this.em(b, e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]);
        if (l[0] < a) a = l[0];
        if (l[1]) c = 1;
      }
      _r[0] = 0.26 + 0.74 * a;
      _r[1] = c;
      return _r;
    };
    this.solta1(o);
    [0, 1].forEach((lod) => {
      const m = new Mesh(junta(L, lod, luz), g.itemMat);
      m.matrixAutoUpdate = false;
      m.matrixWorld.copy(m.matrix.copy(O));
      if (lod) {
        cast(m, true, true);
        m.layers.enable(LAYER_REFL);
      }
      g.scene.add(m);
      o[lod ? 'far' : 'near'] = m;
    });
    o.c = o.near.geometry.boundingSphere.center.clone().applyMatrix4(O);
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
    const prontas = this.nasce.filter((q) => q.fim).length, cheio = prontas > 9, mudou = new Set();
    for (let i = this.nasce.length - 1; i >= 0; i--) {
      const q = this.nasce[i];
      q.t += dt * 4;
      if (q.t < 1) {
        this.cresce(q.p, q.t);
        continue;
      }
      // Na obra rápida as peças prontas esperam as próximas, para o bloco não ser refeito a cada uma
      if (q.p.b.obra?.anda && !cheio) {
        if (!q.fim) q.fim = 1, this.cresce(q.p, 1);
        continue;
      }
      // Pronta: passa a fazer parte do bloco, sem piscar entre um desenho e outro
      this.nasce.splice(i, 1);
      uncast(q.m);
      g.scene.remove(q.m);
      q.p.novo = null;
      mudou.add(q.p.b);
    }
    for (const b of mudou) if (this.bases.includes(b)) this.muda(b, true);
    for (const o of this.fila) {
      this.desenha(o);
      break;
    }
    for (const o of this.B.values()) this.nivel(o);
    // A pedra quebrada só sai da física no quadro seguinte
    const R = this.pedra;
    if (R && --R.t < 0) {
      this.pedra = null;
      this.larga((p) => p.fx < 0 && Math.hypot(p.w.x - R.x, p.w.z - R.z) < 6 && !this.fixo(p));
    }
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
    // Tempo ruim desgasta a casa: conta uma vez a cada dois segundos
    this.mau = (this.mau || 0) + hours;
    this.tm = (this.tm || 0) + dt;
    if (this.tm > 2) this.desgasta(W, this.mau), (this.tm = this.mau = 0);
  }
  // Vento de tempestade leva palha e bambu; chuva derrete barro que não tem telhado por cima
  desgasta(W, h) {
    const g = this.g, vento = clamp((W.wind - 0.6) / 0.25), chuva = clamp((W.rain - 0.25) / 0.5);
    if (!(h > 0) || (vento <= 0 && chuva <= 0)) return;
    for (const b of [...this.bases]) for (const p of [...b.L]) {
      const v = vento * (QUEIMA[p.t] || 0) * (classe(p) === 'r' ? 1.4 : 1), a = chuva && DERRETE[p.t] && classe(p) !== 'r' && !this.seca(p) ? chuva * DERRETE[p.t] : 0;
      if (!v && !a) continue;
      const max = MATS[p.t].hp, antes = p.hp / max;
      p.hp -= h * (v + a);
      if (antes >= 0.35 && p.hp / max < 0.35 && (this.aviso || -1e9) < g.t - 90) {
        this.aviso = g.t;
        bus.emit('toast', { t: a > v ? 'A chuva está derretendo o barro. Cubra com telhado ou reforce o material.' : 'A tempestade está desfazendo a casa. Conserte com o martelo ou reforce o material.', k: 'warn' });
      }
      if (p.hp <= 0) this.fere(p, 0.1);
    }
  }
  // Peça protegida da chuva: coberta por cima, de um dos lados ou pela aba do telhado
  seca(p) {
    const y = p.w.y + (classe(p) === 'f' ? 0.5 : 0.2);
    return [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([x, z]) => this.teto(p.w.x + x, y, p.w.z + z));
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
      for (const p of b.L) {
        const c = classe(p);
        if (p.n > 1 || p.w.y - this.g.world.heightAt(p.w.x, p.w.z) > 1.7) continue;
        if (c === 'f') Math.hypot(p.w.x - x, p.w.z - z) < r && o.push({ x: p.w.x, z: p.w.z, r: M * 1.15, hard: 1 });
        else if (c === 'w' && !lados(p.i, p.j, p.d).some(([i, j]) => b.S.has(vaga('f', i, j, p.n)))) for (const s of [-0.75, 0, 0.75]) {
          const u = p.cx[0].u[p.o === 1 ? 1 : 0], X = p.w.x + u[0] * s, Z = p.w.z + u[2] * s;
          if (Math.hypot(X - x, Z - z) < r) o.push({ x: X, z: Z, r: 0.5, hard: 1 });
        }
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
      for (const p of b.L) if (p.n < 2 && Math.abs(p.i * G - _w.x) < M + r && Math.abs(p.j * G - _w.z) < M + r && p.w.y - this.g.world.heightAt(p.w.x, p.w.z) < 2.2) return true;
      return false;
    });
  }

  // ---- Persistência ----
  apaga(b) {
    b.obra = null;
    this.obra.rapida.fantasma(b);
    for (const p of [...b.L]) this.some(p);
    for (const k of b.B.keys()) this.saiDoBloco(b, k);
    b.B.clear();
    for (const id of b.Z) this.g.zones.remove(id);
    for (const id of b.D || []) this.g.phys.removeStatic(id);
    const i = this.bases.indexOf(b);
    if (i >= 0) this.bases.splice(i, 1);
    if (b.arv) this.g.alto.soltaArvore(b);
  }
  save() {
    const r = (v) => +v.toFixed(3);
    return this.bases.map((b) => [r(b.x), r(b.y), r(b.z), r(b.yaw), [...b.L].map((p) => [p.k, p.t, p.i, p.j, p.n, p.d, p.q, p.o, Math.round(p.hp), p.k === 'porta' ? p.a : 0, ...(p.fx ? [p.fx] : [])]), ...(b.arv ? [b.pe, b.obra || b.en?.length ? this.obra.rapida.save(b) : 0, [b.arv, b.an, b.ag]] : b.obra || b.en?.length ? [b.pe, this.obra.rapida.save(b)] : b.pe === 0 ? [0] : [])]);
  }
  load(d) {
    for (const b of [...this.bases]) this.apaga(b);
    for (const q of this.caem.splice(0)) this.g.scene.remove(q.m);
    for (const s of list(d)) {
      if (!Array.isArray(s) || !s.slice(0, 4).every((v) => Number.isFinite(v) && Math.abs(v) < 3000)) continue;
      const b = this.base(...s.slice(0, 4), s[5] === 0 ? 0 : 1);
      if (Array.isArray(s[7]) && s[7].every(Number.isInteger)) this.g.alto.prendeArvore(b, ...s[7]);
      for (const q of list(s[4])) {
        if (!Array.isArray(q) || !CASA[q[0]] || !MATS[q[1]] || !q.slice(2, 10).every((v) => Number.isInteger(v)) || Math.abs(q[2]) > 60 || Math.abs(q[3]) > 60 || Math.abs(q[4]) > 40 || this.n >= MAX) continue;
        const [k, t, i, j, n, e, g, o, hp, a] = q, p = { k, t, i, j, n, d: e ? 1 : 0, q: g & 3, o: POSES[k]?.[o] && k !== 'pilar' ? o : 0, hp: clamp(hp, 1, MATS[t].hp), a: Math.sign(a || 0), fx: Number.isInteger(q[10]) ? q[10] : 0 };
        if (!vagas(p).some((v) => b.S.has(v))) this.poe(b, p);
      }
      if (s[6]) this.obra.rapida.load(b, s[6]);
    }
    // Só depois de todas no lugar: uma peça pode estar apoiada em outra que vem adiante
    const L = [...this.bases];
    for (const b of L) this.abalo.add(b);
    if (L.length) this.muda(L[0], true);
    for (const b of L.slice(1)) if (this.bases.includes(b)) this.arruma(b, true);
  }
}
const girada = (p, a) => (p.k === 'porta' ? _a.makeRotationY(a) : _a.makeRotationZ(-a));
const M90 = Math.PI / 2, ABRE = 1.68, FORA = [1, 0], ABERTO = [1, 0], _l = [1, 0], _r = [1, 0];
const _um = new Vector3(1, 1, 1), _E = new Vector3(), _D = new Vector3(), _P = new Vector3(), _v = new Vector3(), _w = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _a = new Matrix4();
