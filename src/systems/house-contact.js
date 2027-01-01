// Contato entre peças de casa em qualquer posição e ângulo: caixas giradas e o teste de separação por eixos.
import { G, H, LAJE, AP, SOBE } from './house-models.js';

const M = G / 2, AGUA = Math.atan2(SOBE, G), SUBIDA = Math.atan2(H, G);
const cx = (x0, x1, y0, y1, e = 0.06) => ({ c: [(x0 + x1) / 2, (y0 + y1) / 2, 0], h: [(x1 - x0) / 2, (y1 - y0) / 2, e], a: 0 });
const muro = [cx(-M, M, -LAJE, AP)], laje = [{ c: [0, -LAJE / 2, 0], h: [M, LAJE / 2, M], a: 0 }];
// Caixas de cada peça no espaço dela; a = inclinação em torno de x
const CAIXA = {
  parede: muro, janela: muro, porta: muro, mureta: [cx(-M, M, -LAJE, SOBE - LAJE)], empena: [cx(-M, 0, -LAJE, SOBE / 2), cx(0, M, -LAJE, SOBE)], piso: laje, teto: laje, alcapao: laje,
  telhado: [{ c: [0, SOBE / 2 + 0.07, 0], h: [M, 0.06, Math.hypot(G, SOBE) / 2 + 0.12], a: AGUA }], escada: [{ c: [0, H / 2 - 0.1, 0], h: [1.1, 0.12, Math.hypot(H, G) / 2 - 0.05], a: SUBIDA }],
  pilar: [{ c: [0, H / 2, 0], h: [0.09, H / 2, 0.09], a: 0 }], viga: [{ c: [0, 0, 0], h: [M, 0.09, 0.09], a: 0 }],
};
// Caixas da peça k no mundo, pela matriz dela: centro, três eixos, metades e a faixa de altura que ocupam
export function caixas(k, W) {
  const e = W.elements;
  return CAIXA[k].map(({ c, h, a }) => {
    const s = Math.sin(a), q = Math.cos(a), u = [[e[0], e[1], e[2]], [0, 1, 2].map((i) => e[4 + i] * q + e[8 + i] * s), [0, 1, 2].map((i) => e[8 + i] * q - e[4 + i] * s)];
    const o = [0, 1, 2].map((i) => e[i] * c[0] + e[4 + i] * c[1] + e[8 + i] * c[2] + e[12 + i]), r = Math.abs(u[0][1]) * h[0] + Math.abs(u[1][1]) * h[1] + Math.abs(u[2][1]) * h[2];
    return { c: o, u, h, y0: o[1] - r, y1: o[1] + r };
  });
}
const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], t = [0, 0, 0], ha = [0, 0, 0];
// As duas caixas se tocam, com folga f?
function toca(a, b, f) {
  const dx = b.c[0] - a.c[0], dy = b.c[1] - a.c[1], dz = b.c[2] - a.c[2], hb = b.h;
  for (let i = 0; i < 3; i++) {
    const u = a.u[i];
    t[i] = u[0] * dx + u[1] * dy + u[2] * dz;
    ha[i] = a.h[i] + f;
    for (let j = 0; j < 3; j++) {
      const v = b.u[j];
      R[i][j] = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      A[i][j] = Math.abs(R[i][j]) + 1e-6;
    }
  }
  for (let i = 0; i < 3; i++) if (Math.abs(t[i]) > ha[i] + hb[0] * A[i][0] + hb[1] * A[i][1] + hb[2] * A[i][2]) return false;
  for (let j = 0; j < 3; j++) if (Math.abs(t[0] * R[0][j] + t[1] * R[1][j] + t[2] * R[2][j]) > hb[j] + ha[0] * A[0][j] + ha[1] * A[1][j] + ha[2] * A[2][j]) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const i1 = (i + 1) % 3, i2 = (i + 2) % 3, j1 = (j + 1) % 3, j2 = (j + 2) % 3;
    if (Math.abs(t[i2] * R[i1][j] - t[i1] * R[i2][j]) > ha[i1] * A[i2][j] + ha[i2] * A[i1][j] + hb[j1] * A[i][j2] + hb[j2] * A[i][j1]) return false;
  }
  return true;
}
export const encosta = (P, Q, f = 0.07) => P.some((a) => Q.some((b) => toca(a, b, f)));
const baixo = (P) => Math.min(...P.map((a) => a.y0)), alto = (P) => Math.max(...P.map((a) => a.y1));
// Quanto de vão a peça P gasta apoiada em Q: nada quando Q está embaixo, uma célula quando só encosta de lado, e pendurada não vale
export function carga(P, Q) {
  const p0 = baixo(P), p1 = alto(P), q0 = baixo(Q), q1 = alto(Q);
  return q1 <= p0 + 0.3 ? 0 : q0 >= p1 - 0.16 ? Infinity : 1;
}
