// Materiais da atualização 3.2.26 para as peças da casa: barro (pau a pique), tora, adobe, tijolo e cristal.
// Cada material traz o próprio pano de parede (PANOS) e só as peças que mudam (NOVO). Texto no lugar da função = usa a peça de outro material.
import { srgb } from '../utils/geo.js';
import { gnoise2 } from '../utils/noise.js';
import { LAYER as L } from '../render/layers.js';
import { G, H, LAJE, AP, SOBE, RAMPA, INCL, M, h01, COR, varia, sombra, corta, ret, placa, tora, caibro, viga, rebite, topo } from './house-kit.js';

const C = {
  barro: srgb(0xa9744c), barroE: srgb(0x6e4a31), chao: srgb(0x94684a), adobe: srgb(0xc19a6e), bloco: srgb(0xa87c54), calafeto: srgb(0x8d7f63), tora: srgb(0x94693f), toraE: srgb(0x6f4c2e), cavaco: srgb(0x8c6b4a),
  telha: srgb(0xb7643c), lajota: srgb(0xb9754e), lajotaE: srgb(0x9a5a3a), branco: [1, 1, 1], cimento: srgb(0x9b958a), cristal: srgb(0x7a48bd), cristalE: srgb(0x58329a), cristalC: srgb(0x9563d2), veio: srgb(0xd9a6ff),
  seixo: [srgb(0xcbbca6), srgb(0xb3a591), srgb(0xd8cbb6), srgb(0xbdae9c)],
};
// Meia largura do pilar e da viga de cada material: colisão, sombra e o ponto onde a tocha encosta
export const ESTEIO = { palha: 0.085, bambu: 0.1, barro: 0.085, madeira: 0.085, tora: 0.125, adobe: 0.17, pedra: 0.17, tijolo: 0.16, cristal: 0.15, ferro: 0.085 };
// Sem montantes: a parede é inteira de uma ponta à outra e fecha o canto sozinha
export const MACICO = new Set(['tora', 'adobe', 'pedra', 'tijolo', 'cristal']);
// Fundo da moldura de porta e janela, para cobrir a grossura da parede
export const FUNDO = { madeira: 0.13, barro: 0.19, tora: 0.275, adobe: 0.265, pedra: 0.24, tijolo: 0.225 };
// Desenhos diferentes da mesma parede, para o reboco caído não se repetir em todas. Do andar de cima (alto) não há pé de pedra nem baldrame
export const VARIAS = { barro: 3, adobe: 3, tijolo: 1 };
export const vez = { v: 0, alto: false };
// Onde o reboco caiu, por desenho e lado: [x, y] de 0 a 1 na parede e os dois raios
const CAIU = { barro: [[[[0.20, 0.27, 0.27, 0.19]], []], [[], []], [[], [[0.70, 0.74, 0.24, 0.15]]]], adobe: [[[[0.74, 0.60, 0.31, 0.20]], []], [[], [[0.27, 0.36, 0.26, 0.17]]], [[], []]] };

// Pele feita à mão: grade com ondas leves dos dois lados e a beirada fechada
function pele(g, x0, x1, y0, y1, e, amp, o = {}) {
  const nx = Math.max(1, Math.round((x1 - x0) / 0.4)), ny = Math.max(1, Math.round((y1 - y0) / 0.42)), us = o.us ?? 0.6, cor = o.cor, sm = vez.v * 7;
  // Em volta do reboco caído a parede é lisa, para a mancha assentar nela
  const liso = (x, y, s) => (o.falhas?.[s > 0 ? 0 : 1] || []).reduce((k, [a, b, rx, ry]) => Math.min(k, Math.min(1, Math.max(0, Math.hypot(Math.max(0, Math.abs(x - a) - rx), Math.max(0, Math.abs(y - b) - ry)) / 0.45 - 1) * 3)), 1);
  const on = (x, y, s) => amp * Math.max(0, 1 - Math.abs(x / M) ** 7) * liso(x, y, s) * (gnoise2(x * 1.7 + 9 * s, y * 1.9 + sm, 61) + 0.45 * gnoise2(x * 4.3, y * 3.9 + s * 5 + sm, 62)), id = {};
  for (const s of [1, -1]) {
    id[s] = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / nx, t = o.corte ? Math.min(y1, topo(o.corte, x)) : y1, y = y0 + ((t - y0) * j) / ny, d = 0.06;
      // Rente ao chão o barro fica mais escuro e úmido
      const k = 0.80 + 0.20 * Math.min(1, Math.max(0, (y + 0.10 + 0.14 * gnoise2(x * 2.6, s * 4, 63)) / 0.32));
      g.set(varia(cor, k), o.layer ?? L.ARGILA, 1);
      return { x, y, z: s * (e + on(x, y, s)), v: g.v(x, y, s * (e + on(x, y, s)), -(on(x + d, y, s) - on(x - d, y, s)) / (2 * d), -(on(x, y + d, s) - on(x, y - d, s)) / (2 * d), s, x * us + (s < 0 ? 0.37 : 0), y * us + sm * 0.13, sombra(y)) };
    }));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [a, b, c, d] = [id[s][j][i].v, id[s][j][i + 1].v, id[s][j + 1][i + 1].v, id[s][j + 1][i].v];
      if (s > 0) g.tri(a, b, c), g.tri(a, c, d);
      else g.tri(a, c, b), g.tri(a, d, c);
    }
  }
  const A = id[1], B = id[-1], volta = [];
  for (let i = 0; i < nx; i++) volta.push([0, i, 0, i + 1]);
  for (let j = 0; j < ny; j++) volta.push([j, nx, j + 1, nx]);
  for (let i = nx; i > 0; i--) volta.push([ny, i, ny, i - 1]);
  for (let j = ny; j > 0; j--) volta.push([j, 0, j - 1, 0]);
  g.set(varia(cor, 0.94), o.layer ?? L.ARGILA, 1);
  for (const [j, i, q, p] of volta) {
    const a = B[j][i], b = B[q][p], c = A[q][p], d = A[j][i], dx = c.x - d.x, dy = c.y - d.y, l = Math.hypot(dx, dy) || 1, e2 = (w, u) => g.v(w.x, w.y, w.z, dy / l, -dx / l, 0, (w.x + w.y) * us, u * us, sombra(w.y) * 0.9);
    const [p0, p1, p2, p3] = [e2(a, 0), e2(b, 0), e2(c, 0.2), e2(d, 0.2)];
    g.tri(p0, p1, p2);
    g.tri(p0, p2, p3);
  }
}
// Reboco caído: a beirada quebrada mais clara e, dentro, o que há por baixo. A sombra do beiço de cima dá a fundura
function falha(g, [x, y, rx, ry], z, s, claro, cor, layer, us, dentro) {
  const n = 22, volta = (q, d) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, r = q * (0.86 + 0.30 * gnoise2(Math.cos(a) * 1.3 + x * 3, Math.sin(a) * 1.3 + y * 5 + s, 64) + 0.13 * gnoise2(Math.cos(a) * 4 + d, Math.sin(a) * 4 + x * 7, 65));
    return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r, Math.sin(a)];
  });
  for (const [P, c, l, u, dz, ao] of [[volta(1.14, 0), claro, L.ARGILA, 1.6, 0.0008, () => 0.9], [volta(1, 1), cor, layer, us, 0.0020, (h) => 0.62 - 0.30 * h]]) {
    g.set(c, l, 1);
    const m = g.v(x, y, (z + dz) * s, 0, 0, s, x * u, y * u, ao(-0.2)), b = P.map(([px, py, h]) => g.v(px, py, (z + dz) * s, 0, 0, s, px * u, py * u, ao(h)));
    for (let i = 0; i < n; i++) s > 0 ? g.tri(m, b[i], b[(i + 1) % n]) : g.tri(m, b[(i + 1) % n], b[i]);
  }
  dentro?.();
}
// Manchas de uma parede inteira, já nas medidas dela. Parede cortada por porta ou janela e mureta ficam sem
const manchas = (t, x0, x1, y0, y1, o) => (o.corte || x1 - x0 < 1.9 || y1 - y0 < 1.9 ? undefined : CAIU[t][vez.v % 3].map((q) => q.map(([a, b, rx, ry]) => [x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, rx, ry])));
// Tora deitada em x, de seção oval (ry, rz)
const tronco = (g, xa, xb, y, ry, rz, j, o = {}) => {
  const q = h01(j, 5 + (o.k || 0), 65);
  g.set(varia(o.cor || C.tora, 0.76 + 0.40 * q), L.GRAIN, 1);
  return g.tube([[xa, y, o.z || 0], [(xa + xb) / 2, y, o.z || 0], [xb, y, o.z || 0]], (t, a) => (o.r || 1) / Math.hypot(Math.cos(a) / ry, Math.sin(a) / rz), o.seg || 8, { us: 2.3, vs: 0.42, v0: q * 3 + xa * 0.42, cap0: true, cap1: true, capMat: [srgb(0xb98d5a), L.RINGS, 1], up: [0, 1, 0] });
};
// Meia tora: chata em cima, na altura y
const rachada = (g, xa, xb, y, z, r, j) => {
  const h = r * 0.42;
  g.set(varia(C.tora, 0.78 + 0.36 * h01(j, 7, 66)), L.GRAIN, 1);
  return g.tube([[xa, y - h, z], [xb, y - h, z]], (t, a) => (Math.cos(a) > 0.02 ? Math.min(r, h / Math.cos(a)) : r), 10, { us: 2.3, vs: 0.42, v0: h01(j, 8, 66) * 4, cap0: true, cap1: true, capMat: [srgb(0xb98d5a), L.RINGS, 1], up: [0, 1, 0] });
};
// Cristal lapidado: o tom passeia entre o roxo fundo e o lilás, sem saltos
const cristal = (g, k, glow = 0.35) => g.set(C.cristalE.map((v, i) => v + (C.cristalC[i] - v) * k * k), L.CRYSTAL, 0.8, 0.1, glow * (0.12 + 0.22 * k));
// Lasca de cristal no plano da parede: cada uma tem o veio para um lado, como pedra lapidada
const lasca = (g, P, z0, z1, giro, o) => {
  const c = Math.cos(giro), s = Math.sin(giro);
  g.push(0, 0, 0, 0, 0, giro);
  placa(g, P.map(([x, y]) => [x * c + y * s, y * c - x * s]), z0, z1, o);
  return g.pop();
};
// Sextavado em pé, de y0 a y1
const sexta = (g, r, y0, y1, ch = 0.02, us = 0.7) => {
  g.push(0, 0, 0, -Math.PI / 2, 0, 0);
  placa(g, Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * Math.PI * 2 + 0.26) * r, Math.sin((i / 6) * Math.PI * 2 + 0.26) * r]), y0, y1, { us, ch });
  return g.pop();
};

export const PANOS = {
  // Pau a pique: barro sobre uma grade de varas
  barro(g, x0, x1, y0, y1, o) {
    const falhas = manchas('barro', x0, x1, y0, y1, o), e = 0.068;
    pele(g, x0, x1, y0, y1, e, 0.012, { cor: C.barro, us: 0.62, falhas, ...o });
    falhas?.forEach((q, i) => q.forEach((f) => {
      const [x, y, rx, ry] = f, s = i ? -1 : 1, z = (e - 0.004) * s;
      falha(g, f, e, s, varia(C.barro, 1.22), C.barroE, L.ARGILA, 1.3, () => {
        for (const d of [-0.66, -0.22, 0.24, 0.68]) {
          const m = ry * 0.88 * Math.sqrt(1 - d * d), dx = 0.012 * h01(d * 9, x);
          g.set(varia(COR.casca, 1.15), L.BARK, 1).tube([[x + d * rx, y - m, z], [x + d * rx + dx, y + m, z]], 0.0125, 6, { us: 0.5, vs: 1.4 });
        }
        for (const d of [-0.58, -0.05, 0.50]) {
          const m = rx * 0.88 * Math.sqrt(1 - d * d);
          g.set(varia(COR.bambu, 0.86), L.CANA, 1).tube([[x - m, y + d * ry, z + 0.011 * s], [x + m, y + d * ry + 0.008, z + 0.011 * s]], 0.0085, 6, { us: 0.5, vs: 2 });
        }
      });
    }));
  },
  tora(g, x0, x1, y0, y1, o) {
    const P = 0.24, R = 0.127;
    g.set(C.calafeto, L.ARGILA, 1);
    placa(g, o.corte ? corta(ret(x0, x1, y0, y1), o.corte) : ret(x0, x1, y0, y1), -0.060, 0.060, { us: 0.9, ao: () => 0.6 });
    for (let j = Math.floor((y0 + LAJE) / P + 1e-3); j < Math.ceil((y1 + LAJE) / P - 1e-3); j++) {
      const yc = -LAJE + (j + 0.5) * P, a = Math.max(y0, yc - R), b = Math.min(y1, yc + R);
      if (b - a < 0.045) continue;
      const fora = a > yc ? a - yc : b < yc ? yc - b : 0, y = (a + b) / 2, xa = o.corte ? Math.max(x0, (y - 0.02 - SOBE / 2) * (G / SOBE)) : x0;
      if (x1 - xa > 0.05) tronco(g, xa, x1, y, (b - a) / 2, Math.sqrt(R * R - fora * fora), j);
    }
  },
  adobe(g, x0, x1, y0, y1, o) {
    const falhas = manchas('adobe', x0, x1, y0, y1, o);
    pele(g, x0, x1, y0, y1, 0.112, 0.009, { cor: C.adobe, us: 0.55, falhas, ...o });
    falhas?.forEach((q, i) => q.forEach((f) => falha(g, f, 0.112, i ? -1 : 1, varia(C.adobe, 1.10), C.bloco, L.ADOBE, 1.4)));
    // Pé de pedra: afasta o barro da água que respinga
    if (y0 < 0 && !vez.alto) for (let i = 0, x = -M; x < x1 - 0.02; i++) {
      const w = 0.24 + 0.22 * h01(i, 1, 67), a = Math.max(x0, x) + 0.006, b = Math.min(x1, x + w) - 0.006, t = 0.17 + 0.07 * h01(i, 2, 67);
      x += w;
      if (b - a < 0.05) continue;
      g.set(varia(C.seixo[(i * 3 + 1) & 3], 0.84 + 0.30 * h01(i, 3, 67)), L.ROCK, 1);
      let Q = [[a, y0], [b, y0], [b, t - 0.02 * h01(i, 4, 67)], [a, t]];
      if (o.corte) Q = corta(Q, o.corte);
      placa(g, Q, -0.128 - 0.012 * h01(i, 5, 67), 0.128 + 0.012 * h01(i, 6, 67), { us: 0.8, ou: i * 0.41, ch: 0.024, ao: sombra });
    }
  },
  tijolo(g, x0, x1, y0, y1, o) {
    let P = ret(x0, x1, y0, y1);
    if (o.corte) P = corta(P, o.corte);
    g.set(C.branco, L.TIJOLO, 1);
    placa(g, P, -0.098, 0.098, { us: 1 / 0.96, ul: 1.25, ov: LAJE * 1.25, ao: sombra });
    // Baldrame e cinta de cimento
    g.set(C.cimento, L.CONCRETE, 1);
    const faixa = (a, b, e, q = ret(x0, x1, a, b)) => placa(g, o.corte ? corta(q, o.corte) : q, -e, e, { us: 0.9, ch: 0.006, ao: sombra });
    if (y0 < 0 && !vez.alto) faixa(y0, 0.10, 0.112);
    if (y1 > AP - 0.01 && !o.corte) faixa(AP - 0.10, AP, 0.106);
  },
  cristal(g, x0, x1, y0, y1, o) {
    let N = ret(x0, x1, y0, y1);
    if (o.corte) N = corta(N, o.corte);
    // Veio de luz por dentro, que aparece entre os blocos
    g.set(C.veio, L.CRYSTAL, 1, 0, 0.8);
    placa(g, N, -0.045, 0.045, { us: 0.5 });
    const nx = Math.max(1, Math.round((x1 - x0) / 0.62)), ny = Math.max(1, Math.round((y1 - y0) / 0.60)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
    const pt = (i, j) => [x0 + i * w + (i > 0 && i < nx ? (h01(i + x0, j + y0, 68) - 0.5) * w * 0.55 : 0), y0 + j * h + (j > 0 && j < ny ? (h01(i + x0, j + y0, 69) - 0.5) * h * 0.55 : 0)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const c = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], mx = c.reduce((s, p) => s + p[0], 0) / 4, my = c.reduce((s, p) => s + p[1], 0) / 4, k = h01(i + x0, j + y0, 70), e = 0.078 + 0.022 * h01(j, i + x0, 71);
      let P = c.map(([x, y]) => [mx + (x - mx) * (1 - 0.012 / w), my + (y - my) * (1 - 0.012 / h)]);
      if (o.corte) P = corta(P, o.corte);
      cristal(g, k);
      lasca(g, P, -e, e, (h01(i + x0, j, 92) - 0.5) * 2.4, { us: 0.34, ou: i * 0.37 + k, ov: j * 0.53, ch: 0.040, ao: () => (y0 < 0 && j === 0 ? 0.8 : 1) });
    }
  },
};

// Telha de barro capa e canal: ondas que correm em y, fiadas que se cobrem
const ONDA = 0.24;
function telhas(g, x0, x1, y0, y1) {
  const n = 7, hh = (y1 - y0) / n, f = (x) => 0.092 + 0.032 * Math.cos((x * Math.PI * 2) / ONDA), df = (x) => -0.84 * Math.sin((x * Math.PI * 2) / ONDA);
  // Forro de tábua por baixo
  g.set(COR.tabuaE, L.PLANK, 1);
  placa(g, ret(x0, x1, y0 + 0.04, y1), 0.030, 0.050, { us: 0.9, ao: () => 0.72 });
  for (let j = 0; j < n; j++) for (let c = Math.floor(x0 / ONDA + 0.001); c * ONDA < x1 - 0.01; c++) {
    const a = Math.max(x0, c * ONDA), b = Math.min(x1, (c + 1) * ONDA), k = h01(c + 40, j, 72), m = Math.max(1, Math.round((b - a) / 0.06)), ya = y0 + j * hh - 0.03 * k, yb = Math.min(y1, y0 + (j + 1) * hh + 0.05);
    g.set(varia(C.telha, (0.70 + 0.48 * k) * (h01(j, c + 9, 73) > 0.9 ? 0.72 : 1)), L.ARGILA, 1);
    const cima = [], baixo = [], fr = [];
    for (let i = 0; i <= m; i++) {
      const x = a + ((b - a) * i) / m, d = df(x), l = Math.hypot(d, 1), ao = 0.62 + 0.38 * (f(x) - 0.06) / 0.064;
      cima.push(g.v(x, ya, f(x) + 0.026, -d / l, -0.06, 1 / l, x * 1.3, ya * 1.3, ao));
      baixo.push(g.v(x, yb, f(x) - 0.004, -d / l, -0.06, 1 / l, x * 1.3, yb * 1.3, ao * 0.72));
      fr.push([g.v(x, ya, f(x) - 0.006, 0, -1, 0.1, x * 1.3, 0, 0.45), g.v(x, ya, f(x) + 0.026, 0, -1, 0.1, x * 1.3, 0.05, 0.85)]);
    }
    for (let i = 0; i < m; i++) {
      g.tri(cima[i], cima[i + 1], baixo[i + 1]);
      g.tri(cima[i], baixo[i + 1], baixo[i]);
      g.tri(fr[i][0], fr[i + 1][0], fr[i + 1][1]);
      g.tri(fr[i][0], fr[i + 1][1], fr[i][1]);
    }
  }
}
// Cobertura no plano inclinado do telhado, com os caibros por baixo
const agua = (g, x0, x1, faz, caib = true) => {
  const y0 = -0.30, y1 = RAMPA + 0.02, w = x1 - x0;
  g.push(0, 0.02, M, INCL, 0, 0);
  faz(y0, y1, w);
  if (caib) for (const x of w < G ? [x1 - 0.05] : [-M + 0.05, 0, M - 0.05]) caib === 'tora' ? tora(g, [x, y0 + 0.06, -0.01], [x, y1, -0.01], 0.052) : caib === 'viga' ? viga(g, x, (y0 + y1) / 2, 0, 0.05, y1 - y0 - 0.06, 0.06, 0.8) : caibro(g, x, (y0 + y1) / 2, 0, 0.07, y1 - y0 - 0.06, 0.08, 0.8);
  g.pop();
};
const telhadoTelha = (g, x0 = -M, x1 = M) => agua(g, x0, x1, (y0, y1) => telhas(g, x0, x1, y0, y1));
const cumeeiraTelha = (g) => {
  for (let i = 0; i < 7; i++) {
    const x = -M + (i * G) / 7, k = h01(i, 3, 74);
    g.set(varia(C.telha, 0.74 + 0.42 * k), L.ARGILA, 1).tube([[x - 0.02, 0.120, 0], [x + G / 7 + 0.02, 0.105, 0]], (t) => 0.128 - 0.016 * t, 9, { us: 1, vs: 1.3, v0: k * 3, cap0: true, cap1: true });
  }
};
// Lajotas quadradas sobre contrapiso
const lajotas = (g, n, cor, cor2, base) => {
  g.set(base[0], base[1], 1).push(0, -0.075, 0).box(G, 0.125, G, { bevel: 0, us: 0.8, ao: 0.7 }).pop();
  g.push(0, 0, 0, -Math.PI / 2, 0, 0);
  const w = G / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = h01(i, j, 75);
    g.set(varia((i + j) & 1 ? cor : cor2, 0.80 + 0.36 * k), L.ARGILA, 0.78);
    placa(g, ret(-M + i * w + 0.005, -M + (i + 1) * w - 0.005, -M + j * w + 0.005, -M + (j + 1) * w - 0.005), -0.02, -0.003 * k, { us: 0.9, ou: k * 5, ov: i * 0.7, ch: 0.006, so: 1 });
  }
  g.pop();
};
// Vigas roliças com barro batido em cima (teto de casa de adobe)
const tetoBarro = (g, r) => {
  for (const x of [-M + 0.06, -0.575, 0, 0.575, M - 0.06]) tora(g, [x, -0.128 + r, -M], [x, -0.128 + r, M], r, x);
  g.set(varia(COR.casca, 0.9), L.BARK, 1).push(0, 0, 0, -Math.PI / 2, 0, 0);
  placa(g, ret(-M, M, -M, M), -0.050, -0.036, { us: 2.4, deita: true, ao: () => 0.7 });
  g.set(C.chao, L.ARGILA, 1);
  placa(g, ret(-M, M, -M, M), -0.036, -0.002, { us: 0.6 });
  g.pop();
};
const degraus = (g, faz) => {
  for (let i = 0; i < 10; i++) faz(((i + 1) / 10) * H, M - ((i + 0.5) / 10) * G, i);
};
// Folha da porta emprestada de outro material: 'madeira' e 'pedra' têm travas diferentes
export const NOVO = {
  barro: {
    piso(g) {
      for (const x of [-M + 0.06, 0, M - 0.06]) tora(g, [x, -0.105, -M], [x, -0.105, M], 0.045);
      g.push(0, 0, 0, -Math.PI / 2, 0, 0);
      g.set(C.barroE, L.ARGILA, 1);
      placa(g, ret(-M, M, -M, M), -0.085, -0.012, { us: 0.6 });
      // Terra batida: quase lisa, com as marcas da mão
      g.set(C.chao, L.ARGILA, 1).sheet(6, 6, (u, v) => {
        const x = (u - 0.5) * G, y = (v - 0.5) * G, b = Math.max(Math.abs(x), Math.abs(y)) > M - 0.01;
        return [x, y, b ? -0.006 : 0.002 * gnoise2(x * 2.3, y * 2.3, 76) - 0.001];
      }, { rect: [0, 0, 1.5, 1.5], normal: (p, n) => [n[0], n[1], Math.abs(n[2])] });
      g.pop();
    },
    teto: (g) => tetoBarro(g, 0.040),
    telhado: 'palha', cumeeira: 'palha', pilar: 'palha', folha: 'madeira',
    escada(g) {
      degraus(g, (y, z, i) => {
        g.set(varia(C.chao, 0.9 + 0.16 * h01(i, 77)), L.ARGILA, 1).push(0, y - 0.135, z - 0.01).box(2.1, 0.27, 0.25, { bevel: 0.02, us: 0.7, ou: i * 0.3 }).pop();
        tora(g, [-1.1, y - 0.045, z + 0.115], [1.1, y - 0.045, z + 0.115], 0.044, i);
      });
      const a = [M - 0.04, -0.02], b = [-M + 0.02, H - 0.12];
      for (const s of [-1, 1]) tora(g, [s * 1.08, a[1], a[0]], [s * 1.08, b[1], b[0]], 0.062, s);
    },
    degrau(g) {
      g.set(C.chao, L.ARGILA, 1).push(0, -0.45, -0.02).box(1.04, 0.9, 0.24, { bevel: 0.02, us: 0.7 }).pop();
      tora(g, [-0.55, -0.045, 0.115], [0.55, -0.045, 0.115], 0.045);
    },
  },
  tora: {
    piso(g) {
      for (let i = 0; i < 10; i++) rachada(g, -M, M, 0, -M + (i + 0.5) * 0.24, 0.124, i);
      for (const x of [-M + 0.07, 0, M - 0.07]) tora(g, [x, -0.090, -M], [x, -0.090, M], 0.05, x);
    },
    teto: 'madeira', cumeeira: 'madeira', folha: 'madeira',
    // Cavacos: tábuas curtas rachadas à mão, em fiadas que se cobrem
    telhado: (g, x0 = -M, x1 = M) => agua(g, x0, x1, (y0, y1, w) => {
      const n = 9, hh = (y1 - y0) / n;
      g.set(COR.tabuaE, L.PLANK, 1);
      placa(g, ret(x0, x1, y0 + 0.05, y1), 0.036, 0.052, { us: 0.9, ao: () => 0.7 });
      for (let j = 0; j < n; j++) for (let x = x0, i = 0; x < x1 - 0.01; i++) {
        const l = w < G ? w : 0.15 + 0.12 * h01(i, j, 78), b = x1 - x - l < 0.06 ? x1 : x + l, k = h01(i, j, 79), ya = y0 + j * hh - 0.035 * k, yb = Math.min(y1, y0 + (j + 1) * hh + 0.06), z = 0.078 + 0.010 * k;
        g.set(varia(C.cavaco, 0.62 + 0.55 * h01(j, i, 80)), L.GRAIN, 1);
        const e = (px, py, pz, nx, ny, nz, ao) => g.v(px, py, pz, nx, ny, nz, px * 2.4 + k * 3, py * 0.5 + i * 0.31, ao);
        g.quad(e(x + 0.003, ya, z, 0, -0.08, 1, 1), e(b - 0.003, ya, z, 0, -0.08, 1, 1), e(b - 0.003, yb, 0.056, 0, -0.08, 1, 0.62), e(x + 0.003, yb, 0.056, 0, -0.08, 1, 0.62));
        g.quad(e(x + 0.003, ya, z - 0.028, 0, -1, 0, 0.5), e(b - 0.003, ya, z - 0.028, 0, -1, 0, 0.5), e(b - 0.003, ya, z, 0, -1, 0, 0.9), e(x + 0.003, ya, z, 0, -1, 0, 0.9));
        x = b;
      }
    }, 'tora'),
    escada(g) {
      degraus(g, (y, z, i) => rachada(g, -1.10, 1.10, y, z, 0.135, i));
      for (const s of [-1, 1]) tora(g, [s * 1.04, -0.06, M - 0.02], [s * 1.04, H - 0.20, -M + 0.04], 0.085, s);
    },
    pilar(g, h = H - 0.012) {
      g.set(varia(C.tora, 0.95), L.GRAIN, 1).tube([[0, -0.02, 0], [0, h / 2, 0], [0, h, 0]], [0.130, 0.123, 0.120], 10, { us: 2.3, vs: 0.42, cap0: true, cap1: true, capMat: [srgb(0xb98d5a), L.RINGS, 1] });
    },
    // Canto encaixado: as pontas das toras se cruzam e passam para fora
    quina: (g) => cantoTora(g, 10),
    quininha: (g) => cantoTora(g, 5),
    degrau(g) {
      for (const x of [-0.42, 0.42]) tora(g, [x, -0.9, 0], [x, -0.10, 0], 0.07, x);
      rachada(g, -0.58, 0.58, 0, 0, 0.155, 3);
    },
  },
  adobe: {
    piso: (g) => lajotas(g, 5, C.lajota, varia(C.adobe, 0.86), [C.barroE, L.ARGILA]),
    teto: (g) => tetoBarro(g, 0.050),
    telhado: telhadoTelha, cumeeira: cumeeiraTelha, folha: 'pedra',
    escada(g) {
      degraus(g, (y, z, i) => {
        g.set(C.bloco, L.ADOBE, 1).push(0, y - 0.18, z).box(2.16, 0.32, 0.24, { bevel: 0.012, us: 1.3, ou: i * 0.2 }).pop();
        g.set(varia(C.lajota, 0.85 + 0.25 * h01(i, 81)), L.ARGILA, 0.85).push(0, y - 0.018, z + 0.004).box(2.2, 0.036, 0.262, { bevel: 0.008, us: 0.9, ou: i * 0.4 }).pop();
      });
    },
    pilar(g, h = H - 0.012) {
      g.set(C.adobe, L.ARGILA, 1).push(0, h / 2, 0).box(0.32, h, 0.32, { bevel: 0.045, us: 0.7 }).pop();
      if (h > 1.1) g.set(C.seixo[1], L.ROCK, 1).push(0, 0.10, 0).box(0.37, 0.20, 0.37, { bevel: 0.03, us: 0.8 }).pop(), caibro(g, 0, h - 0.05, 0, 0.36, 0.10, 0.36);
    },
    quina: (g) => cantoCheio(g, H, 0.262, C.adobe, L.ARGILA, 0.045, 0.62),
    quininha: (g) => cantoCheio(g, SOBE, 0.262, C.adobe, L.ARGILA, 0.045, 0.62),
    degrau(g) {
      g.set(C.bloco, L.ADOBE, 1).push(0, -0.47, 0).box(1.06, 0.86, 0.29, { bevel: 0.014, us: 1.3 }).pop();
      g.set(C.lajota, L.ARGILA, 0.85).push(0, -0.02, 0).box(1.12, 0.04, 0.33, { bevel: 0.008, us: 0.9 }).pop();
    },
  },
  tijolo: {
    piso: (g) => lajotas(g, 6, C.lajotaE, C.lajota, [C.cimento, L.CONCRETE]),
    teto(g) {
      for (const x of [-M + 0.05, -0.575, 0, 0.575, M - 0.05]) caibro(g, x, -0.100, 0, 0.085, 0.080, G, 0.8);
      g.push(0, 0, 0, -Math.PI / 2, 0, 0).set(C.branco, L.TIJOLO, 1);
      placa(g, ret(-M, M, -M, M), -0.062, -0.040, { us: 1 / 0.96, ul: 1.25, ao: () => 0.8 });
      g.set(C.cimento, L.CONCRETE, 1);
      placa(g, ret(-M, M, -M, M), -0.040, -0.002, { us: 0.8, ch: 0.004 });
      g.pop();
    },
    telhado: telhadoTelha, cumeeira: cumeeiraTelha, folha: 'pedra',
    escada(g) {
      degraus(g, (y, z, i) => {
        bloco(g, 2.16, 0.30, 0.24, 0, y - 0.19, z);
        g.set(varia(C.lajotaE, 0.92 + 0.2 * h01(i, 82)), L.ARGILA, 0.8).push(0, y - 0.020, z + 0.004).box(2.2, 0.040, 0.262, { bevel: 0.006, us: 0.9, ou: i * 0.4 }).pop();
      });
    },
    pilar(g, h = H - 0.012) {
      bloco(g, 0.30, h, 0.30, 0, h / 2, 0);
      if (h > 1.1) for (const y of [0.05, h - 0.05]) g.set(C.cimento, L.CONCRETE, 1).push(0, y, 0).box(0.35, 0.10, 0.35, { bevel: 0.012, us: 0.9 }).pop();
    },
    quina: (g) => cantoTijolo(g, H),
    quininha: (g) => cantoTijolo(g, SOBE),
    degrau(g) {
      bloco(g, 1.06, 0.86, 0.29, 0, -0.47, 0);
      g.set(C.lajotaE, L.ARGILA, 0.8).push(0, -0.02, 0).box(1.12, 0.04, 0.33, { bevel: 0.006, us: 0.9 }).pop();
    },
  },
  cristal: {
    piso(g) {
      g.set(varia(C.veio, 0.6), L.CRYSTAL, 1, 0, 0.22).push(0, -0.078, 0).box(G, 0.120, G, { bevel: 0, us: 0.5, ao: 0.8 }).pop();
      g.push(0, 0, 0, -Math.PI / 2, 0, 0);
      const n = 3, pt = (i, j) => [-M + (i / n) * G + (i > 0 && i < n ? (h01(i, j, 83) - 0.5) * 0.36 : 0), -M + (j / n) * G + (j > 0 && j < n ? (h01(i, j, 84) - 0.5) * 0.36 : 0)];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const c = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], mx = c.reduce((s, p) => s + p[0], 0) / 4, my = c.reduce((s, p) => s + p[1], 0) / 4;
        cristal(g, h01(i, j, 85), 0.22);
        lasca(g, c.map(([x, y]) => [mx + (x - mx) * 0.982, my + (y - my) * 0.982]), -0.03, 0, (h01(i, j, 93) - 0.5) * 2.4, { us: 0.34, ou: i * 0.4, ov: j * 0.6, ch: 0.010, so: 1 });
      }
      g.pop();
    },
    teto(g) {
      for (const x of [-M + 0.05, 0, M - 0.05]) viga(g, x, -0.092, 0, 0.05, 0.096, G, 0.8);
      g.push(0, 0, 0, -Math.PI / 2, 0, 0);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        cristal(g, h01(i, j, 86), 0.28);
        placa(g, ret(-M + i * 1.2 + 0.006, -M + (i + 1) * 1.2 - 0.006, -M + j * 1.2 + 0.006, -M + (j + 1) * 1.2 - 0.006), -0.046, -0.002, { us: 0.6, ou: i, ov: j * 0.7, ch: 0.012 });
      }
      g.pop();
    },
    // Lascas grandes sobrepostas, como escamas
    telhado: (g, x0 = -M, x1 = M) => agua(g, x0, x1, (y0, y1, w) => {
      const n = 6, hh = (y1 - y0) / n, m = w < G ? 1 : 4, l = w / m;
      g.set(C.cristalE, L.CRYSTAL, 1, 0.1, 0.3);
      placa(g, ret(x0, x1, y0 + 0.10, y1), 0.034, 0.048, { us: 0.6 });
      for (let j = 0; j < n; j++) for (let i = j % 2 && m > 1 ? -1 : 0; i < m; i++) {
        const o = j % 2 && m > 1 ? l / 2 : 0, a = Math.max(x0, x0 + i * l + o) + 0.005, b = Math.min(x1, x0 + (i + 1) * l + o) - 0.005, c = (a + b) / 2, ya = y0 + j * hh, k = h01(i + 3, j, 87);
        if (b - a < 0.05) continue;
        cristal(g, k, 0.30);
        g.push(0, 0, 0.052, 0.062, 0, 0);
        g.push(0, ya, 0);
        lasca(g, [[a, 0.10], [c, -0.02 - 0.04 * k], [b, 0.10], [b, hh + 0.06], [a, hh + 0.06]], 0, 0.030, (k - 0.5) * 1.6, { us: 0.34, ou: k * 4, ov: j * 0.4, ch: 0.010 });
        g.pop().pop();
      }
    }, 'viga'),
    cumeeira(g) {
      for (const s of [1, -1]) {
        g.push(0, 0.125, 0, s * Math.atan2(SOBE, G), 0, 0);
        for (let i = 0; i < 4; i++) cristal(g, h01(i, s, 88), 0.4), g.push(-M + (i + 0.5) * 0.6, 0, s * 0.11).box(0.590, 0.034, 0.24, { bevel: 0.012, us: 0.7, ou: i * 0.4 }).pop();
        g.pop();
      }
    },
    escada(g) {
      degraus(g, (y, z, i) => {
        cristal(g, h01(i, 3, 89), 0.25);
        g.push(0, y - 0.10, z).box(2.18, 0.20, 0.25, { bevel: 0.022, us: 0.7, ou: i * 0.37 }).pop();
      });
      for (const s of [-1, 1]) g.push(s * 1.06, H / 2 - 0.16, 0, -Math.PI / 4, 0, 0), viga(g, 0, 0, 0, 0.05, Math.hypot(H, G) - 0.14, 0.13), g.pop();
    },
    pilar(g, h = H - 0.012) {
      cristal(g, 0.5, 0.45);
      sexta(g, 0.155, 0, h, 0.022);
      if (h > 1.1) for (const y of [0.30, h - 0.30]) g.set(COR.acoE, L.STEEL, 1, 0.75), sexta(g, 0.168, y - 0.035, y + 0.035, 0.004);
    },
    degrau(g) {
      cristal(g, 0.4, 0.25);
      g.push(0, -0.45, 0).box(1.10, 0.90, 0.31, { bevel: 0.024, us: 0.7 }).pop();
    },
    folha(g) {
      const w = 0.93, h = 1.97;
      for (const [x, y, a, b] of [[0.035, h / 2, 0.07, h], [w - 0.035, h / 2, 0.07, h], [w / 2, 0.045, w, 0.07], [w / 2, h - 0.035, w, 0.07], [w / 2, 1.0, w, 0.08]]) viga(g, x, y, 0, a, b, 0.05);
      for (const [a, b, k] of [[0.08, 0.96, 0.3], [1.04, h - 0.07, 0.75]]) {
        cristal(g, k, 0.4);
        const m = (a + b) / 2, P = [[0.07, a], [w - 0.07, a], [w - 0.07, b], [0.07, b]];
        P.forEach((p, i) => cristal(g, h01(i, k, 90), 0.4) && placa(g, [p, P[(i + 1) % 4], [w / 2 + (k - 0.5) * 0.3, m]], -0.018, 0.018, { us: 0.8, ou: i, ch: 0.012 }));
      }
      for (const y of [0.14, 1.0, 1.83]) for (const s of [1, -1]) for (const x of [0.035, w - 0.035]) rebite(g, x, y, 0.025 * s, s);
      for (const s of [1, -1]) g.set(COR.acoE, L.STEEL, 1, 0.75).tube([[w - 0.11, 0.98, 0.03 * s], [w - 0.11, 1.0, 0.085 * s], [w - 0.11, 1.16, 0.085 * s], [w - 0.11, 1.18, 0.03 * s]], 0.011, 5, { us: 1, vs: 6 });
    },
  },
};
// Bloco de tijolo à vista, centrado em (x, y, z): as fiadas seguem as quatro faces
function bloco(g, w, h, d, x, y, z) {
  g.set(C.branco, L.TIJOLO, 1).push(x, y, z);
  const o = { us: 1 / 0.96, ul: 1.25, ov: h * 0.625, ao: () => 0.95 };
  g.push(0, 0, 0), placa(g, ret(-w / 2, w / 2, -h / 2, h / 2), -d / 2, d / 2, o), g.pop();
  // As laterais são refeitas de frente para o desenho não esticar
  for (const s of [1, -1]) {
    g.push((s * w) / 2, 0, 0, 0, (s * Math.PI) / 2, 0);
    placa(g, ret(-d / 2, d / 2, -h / 2, h / 2), -0.02, 0.0015, { ...o, so: 1, ou: 0.52 });
    g.pop();
  }
  g.pop();
}
const cantoTijolo = (g, h) => {
  bloco(g, 0.196, h, 0.196, 0, h / 2 - LAJE, 0);
  g.set(C.cimento, L.CONCRETE, 1);
  if (!vez.alto) g.push(0, (0.10 - LAJE) / 2, 0).box(0.224, 0.10 + LAJE, 0.224, { bevel: 0.006, us: 0.9 }).pop();
  if (h > 2) g.push(0, AP - 0.05, 0).box(0.212, 0.10, 0.212, { bevel: 0.006, us: 0.9 }).pop();
};
const cantoCheio = (g, h, w, cor, layer, bevel, us) => {
  g.set(varia(cor, 0.97), layer, 1).push(0, h / 2 - LAJE, 0).box(w - 0.024, h, w - 0.024, { bevel, us, ao: 0.95 }).pop();
  if (!vez.alto) g.set(C.seixo[0], L.ROCK, 1).push(0, (0.24 - LAJE) / 2, 0).box(w + 0.02, 0.24 + LAJE, w + 0.02, { bevel: 0.03, us: 0.8 }).pop();
};
const cantoTora = (g, n) => {
  for (let j = 0; j < n; j++) {
    const y = -LAJE + (j + 0.5) * 0.24, l = 0.27 + 0.07 * h01(j, 9, 91);
    tronco(g, -l, l, y, 0.1285, 0.1285, j, { seg: 7 });
    g.push(0, 0, 0, 0, Math.PI / 2, 0);
    tronco(g, -l + 0.02, l - 0.02, y, 0.1280, 0.1280, j, { seg: 7 });
    g.pop();
  }
};
// Verga e peitoril: o que segura a parede pesada em cima do vão
export function verga(g, t, x, y0, y1, base) {
  if (t === 'tijolo') {
    g.set(C.cimento, L.CONCRETE, 1).push(0, y1 + 0.095, 0).box(2 * x + 0.36, 0.13, 0.216, { bevel: 0.006, us: 0.9 }).pop();
    if (base) g.push(0, y0 - 0.055, 0).box(2 * x + 0.22, 0.05, 0.29, { bevel: 0.008, us: 0.9 }).pop();
  } else if (t === 'adobe') {
    caibro(g, 0, y1 + 0.095, 0, 2 * x + 0.44, 0.13, 0.278, 0.95);
    if (base) g.set(C.lajota, L.ARGILA, 0.85).push(0, y0 - 0.055, 0).box(2 * x + 0.20, 0.045, 0.32, { bevel: 0.008, us: 0.9 }).pop();
  } else if (t === 'barro' && base) caibro(g, 0, y0 - 0.055, 0, 2 * x + 0.16, 0.045, 0.24, 0.95);
}

// ---- Versão de longe ----
export const PELES = {
  barro: [C.barro, L.ARGILA, 0, 0.62, 0.62, 0.070], tora: [varia(C.tora, 0.92), L.PLANK, 1, 0.9, 0.5, 0.110], adobe: [C.adobe, L.ARGILA, 0, 0.55, 0.55, 0.115], tijolo: [C.branco, L.TIJOLO, 0, 1 / 0.96, 1.25, 0.098], cristal: [C.cristal, L.CRYSTAL, 0, 0.6, 0.6, 0.085, 0.10],
};
export const LENHO = { palha: L.BARK, barro: L.BARK, bambu: L.GRAIN, madeira: L.GRAIN, tora: L.GRAIN, adobe: L.ARGILA, pedra: L.ROCK, tijolo: L.TIJOLO, cristal: L.CRYSTAL, ferro: L.STEEL };
export const CORPO = { barro: varia(COR.casca, 1), tora: C.tora };
export const COBRE = { pedra: [srgb(0x5d6266), L.ROCK], adobe: [varia(C.telha, 0.86), L.ARGILA], tijolo: [varia(C.telha, 0.86), L.ARGILA], tora: [varia(C.cavaco, 0.85), L.PLANK] };
