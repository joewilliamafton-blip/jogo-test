// Objetos presos numa superfície: parede, pilar, escada, rocha, ruína ou tronco. Na casa o ímã escolhe o lugar e a altura.
// O apoio fica guardado: quando a parede cai, a árvore tomba ou a pedra quebra, o que estava preso solta junto.
import { Matrix4, Vector3 } from 'three';
import { G, H, SOBE, VAO, GROSSO } from './house-models.js';
import { clamp } from '../utils/math.js';

const M = G / 2, ALTURAS = [0.7, 1.1, 1.5, 1.9];
const perto = (L, v) => L.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
// Parede com vão só aceita coisa dos lados dele
const COLUNAS = { porta: [-(VAO.porta[0] + M) / 2, (VAO.porta[0] + M) / 2], janela: [-(VAO.janela[0] + M) / 2, (VAO.janela[0] + M) / 2] };
const pilar = (t) => (t === 'pedra' ? 0.17 : 0.09);

// Lugar numa peça da casa, no espaço dela: x, y, z e a direção para fora. l: ponto olhado, n: lado olhado
function naPeca(p, l, n, solto, alt) {
  const k = p.k;
  if (p.o === 2) return null;
  if (k === 'pilar' && !p.o) {
    const r = pilar(p.t), lx = Math.abs(n.x) > Math.abs(n.z), s = Math.sign(lx ? n.x || l.x : n.z || l.z) || 1;
    return { x: lx ? r * s : 0, y: solto ? clamp(l.y, 0.4, H - 0.4) : perto(ALTURAS, l.y + 0.1), z: lx ? 0 : r * s, nx: lx ? s : 0, nz: lx ? 0 : s };
  }
  if (k === 'escada') {
    // Do lado do degrau olhado, na madeira que segura a escada
    const s = Math.sign(Math.abs(n.x) > 0.6 ? n.x : l.x) || 1, z = clamp(solto ? l.z : Math.round((l.z - 0.12) / 0.48) * 0.48 + 0.12, -0.84, 0.84);
    return { x: s * 1.13, y: (H * (M - z)) / G - 0.10, z, nx: s, nz: 0 };
  }
  if (p.o || !['parede', 'janela', 'porta', 'mureta', 'empena'].includes(k)) return null;
  const s = Math.sign(Math.abs(n.z) > 0.5 ? n.z : l.z) || 1, e = GROSSO[p.t];
  let x = solto ? clamp(l.x, -1.05, 1.05) : perto(COLUNAS[k] || [-0.8, 0, 0.8], l.x);
  if (solto && COLUNAS[k] && Math.abs(x) < VAO[k][0] + 0.12 && l.y > VAO[k][1] - 0.5 && l.y < VAO[k][2] + 0.1) x = perto(COLUNAS[k], x);
  // Empena: só onde o triângulo já tem altura
  const teto = k === 'mureta' ? SOBE - 0.42 : k === 'empena' ? (x + M) / 2 - 0.30 : H - 0.45;
  if (teto < 0.1) return null;
  return { x, y: solto || k === 'mureta' || k === 'empena' ? clamp(solto ? l.y : alt, 0.1, teto) : Math.min(teto, perto(ALTURAS, l.y + 0.05)), z: s * e, nx: 0, nz: s };
}
const _W = new Matrix4(), _I = new Matrix4(), _p = new Vector3(), _n = new Vector3();
const local = (p, x, y, z) => (_W.multiplyMatrices(p.b.M, p.ML), _I.copy(_W).invert(), _p.set(x, y, z).applyMatrix4(_I));

// Onde prender para o olhar A (casa.alvo()). solto: sem ímã. Devolve { x, y, z, yaw, em, onde } ou null
export function prende(g, A, { solto = false, alt = 1.5 } = {}) {
  const h = A.hit, c = g.player.ctrl.pos;
  if (!h || A.agua) return null;
  if (Math.hypot(h.x - c.x, h.z - c.z) > 3.6 || h.y - c.y > 3 || h.y < c.y - 1.2) return null;
  const i = h.info || {}, p = i.type === 'build' ? i.p : null;
  if (p) {
    const l = local(p, h.x, h.y, h.z).clone(), n = _n.set(h.nx, h.ny, h.nz).transformDirection(_I).clone(), q = naPeca(p, l, n, solto, alt);
    if (!q) return null;
    _p.set(q.x, q.y, q.z).applyMatrix4(_W);
    _n.set(q.nx, 0, q.nz).transformDirection(_W);
    return { x: _p.x, y: _p.y, z: _p.z, yaw: Math.atan2(_n.x, _n.z), em: 'p', p, onde: `${p.id}:${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}` };
  }
  if (i.type === 'build' || i.type === 'range') return null;
  if (i.type === 'tree') {
    const v = g.veg, t = i.i, a = Math.atan2(h.x - v.tx[t], h.z - v.tz[t]), y = solto || Math.abs(h.y - v.ty[t] - 1.6) > 0.5 ? h.y : v.ty[t] + 1.6, r = Math.min(Math.hypot(h.x - v.tx[t], h.z - v.tz[t]), g.trees.girth(t, a) + 0.02);
    return { x: v.tx[t] + Math.sin(a) * r, y, z: v.tz[t] + Math.cos(a) * r, yaw: a, em: 'a' + t, onde: `a${t}:${Math.round(a * 4)}` };
  }
  // Rocha, ruína, caverna, destroço: qualquer superfície em pé
  if (Math.abs(h.ny) > 0.62) return null;
  return { x: h.x, y: h.y, z: h.z, yaw: Math.atan2(h.nx, h.nz), em: i.type === 'rock' ? 'r' : 'm', onde: 'livre' };
}
// Peça da casa que segura o ponto (x, y, z), logo atrás dele
export function pecaDe(casa, x, y, z, yaw) {
  const X = x - Math.sin(yaw) * 0.07, Z = z - Math.cos(yaw) * 0.07;
  let o = null, od = 0.14;
  for (const b of casa.bases) if (Math.hypot(b.x - X, b.z - Z) < b.r + 1) for (const p of b.L) for (const c of p.cx) {
    const d = [X - c.c[0], y - c.c[1], Z - c.c[2]], k = Math.max(...[0, 1, 2].map((i) => Math.abs(d[0] * c.u[i][0] + d[1] * c.u[i][1] + d[2] * c.u[i][2]) - c.h[i]));
    if (k < od) od = k, o = p;
  }
  return o;
}
// O material da parede mudou de grossura: o objeto acompanha a face
export function assenta(p, b) {
  const l = local(p, b.x, b.y, b.z);
  if (p.k === 'escada') return;
  if (p.k === 'pilar') {
    const r = pilar(p.t);
    Math.abs(l.x) > Math.abs(l.z) ? (l.x = Math.sign(l.x) * r) : (l.z = Math.sign(l.z) * r);
  } else l.z = Math.sign(l.z) * GROSSO[p.t];
  l.applyMatrix4(_W);
  Object.assign(b, { x: l.x, y: l.y, z: l.z });
}
