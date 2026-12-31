// Remada: por onde o remo passa em cada fase e em que lado, no referencial do barco. O desenho do remo e as mãos de quem rema leem a mesma conta.
import { clamp, lerp } from '../utils/math.js';
import { smoothstep } from '../utils/noise.js';

// Trecho da fase em que a pá puxa a água
export const PUXA = [0.16, 0.62];
export const mergulhada = (f) => f > PUXA[0] && f < PUXA[1];
// Curva suave que passa pelas chaves [t, valor, valor…]
function curva(K, t, out) {
  let i = 1;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i - 1], b = K[i], c = K[i + 1], d = K[Math.min(i + 2, K.length - 1)], h = c[0] - b[0], u = clamp((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < b.length; k++) {
    const m0 = ((c[k] - a[k]) / (c[0] - a[0])) * h, m1 = d === c ? 0 : ((d[k] - b[k]) / (d[0] - b[0])) * h;
    out[k - 1] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m1;
  }
  return out;
}
const norma = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= l;
  v[1] /= l;
  v[2] /= l;
  return v;
};
// Normal da pá: a referência sem a parte que corre ao longo do cabo
const face = (d, r, out) => {
  const k = d[0] * r[0] + d[1] * r[1] + d[2] * r[2];
  out[0] = r[0] - d[0] * k;
  out[1] = r[1] - d[1] * k;
  out[2] = r[2] - d[2] * k;
  return norma(out);
};

// ---- Uma pá: canoa. Medidas a partir do assento, com a remada do lado esquerdo ----
// fase, punho x y z, sentido do cabo x y z, quanto a pá vira de chapa no ar
const C0 = [
  [0.00, 0.05, 0.95, 0.30, 0.42, -0.55, 0.72, 0.15],
  [0.16, 0.08, 1.02, 0.38, 0.30, -0.88, 0.37, 0],
  [0.38, 0.12, 0.98, 0.44, 0.28, -0.955, -0.09, 0],
  [0.60, 0.16, 0.86, 0.48, 0.32, -0.85, -0.42, 0.05],
  [0.73, 0.12, 0.68, 0.42, 0.82, -0.34, -0.46, 0.85],
  [0.87, -0.02, 0.72, 0.31, 0.90, -0.30, 0.30, 1],
];
const CANOA = [[C0[5][0] - 1, ...C0[5].slice(1)], ...C0, [1, ...C0[0].slice(1)], [1.16, ...C0[1].slice(1)]];
// Trocando de lado, a pá passa por cima da proa
const CRUZA = [0, 0.90, 0.33, 0, -0.20, 0.98, 1], REPOUSA = [-0.44, 0.40, 0.33, 0.985, -0.05, 0.16, 1];
export const MAO = 0.60; // da mão de cima à mão de baixo

// ---- Duas pás: caiaque. Giro do cabo e mergulho da pá que está puxando ----
const DUPLO = [[-0.15, 0.76, -0.02, 0, 0], [0.00, 0.80, 0.06, 0.010, 0], [0.12, 0.84, 0.50, 0.03, 0.01], [0.20, 0.70, 0.64, 0.045, 0], [0.38, 0.08, 0.67, 0.05, -0.02], [0.57, -0.56, 0.52, 0.035, -0.03], [0.70, -0.74, 0.18, 0.02, -0.01], [0.86, -0.80, -0.02, 0, 0], [1.00, -0.80, -0.06, -0.010, 0], [1.15, -0.76, -0.4, -0.03, 0]];
export const PEGA = 0.34; // do meio do cabo a cada mão

const _a = new Array(7).fill(0), _b = new Array(7).fill(0), _r = [0, 0, 0];
const novo = () => ({ p: [0, 0, 0], d: [0, -1, 0], n: [0, 0, 1], lado: 1, k: 0, x: 1 });
// Onde está o remo agora. p: punho (uma pá) ou meio do cabo (duas); d: sentido do punho à pá, ou da pá direita à esquerda; n: face da pá
export function remo(V) {
  const R = (V.S.remo ??= { f: 0, lado: 1, x: 1, k: 0, n: 0, dir: 1, freia: 0, ativo: false }), o = (V.remoAgora ??= novo()), A = V.E.assento, duplo = V.E.remo.duplo, f0 = R.dir < 0 ? 1 - R.f : R.f, f = lerp(f0, 0.40, R.freia);
  o.lado = R.lado;
  o.k = R.k;
  if (duplo) {
    curva(DUPLO, f, _a);
    const s = R.lado, k = R.k, psi = _a[0] * s * k + 0.10 * (1 - k), t = _a[1] * s * k, ct = Math.cos(t);
    o.d[0] = ct * Math.cos(psi);
    o.d[1] = -Math.sin(t);
    o.d[2] = ct * Math.sin(psi);
    o.p[0] = A[0] - _a[2] * s * k;
    o.p[1] = A[1] + lerp(0.335, 0.425 + _a[3], k);
    o.p[2] = A[2] + lerp(0.40, 0.385, k);
    _r[0] = 0;
    _r[1] = 0.18 * k + 0.9 * (1 - k);
    _r[2] = 1;
    face(o.d, _r, o.n);
    return o;
  }
  // Lado já com a troca suave: no meio dela o remo passa por cima da proa
  const s = R.x < 0 ? -1 : 1, c = 1 - Math.abs(R.x);
  curva(CANOA, f, _a);
  for (let i = 0; i < 7; i++) {
    const m = i === 0 || i === 3 ? s : 1;
    _b[i] = lerp(REPOUSA[i] * m, lerp(_a[i] * m, CRUZA[i], smoothstep(0, 1, c)), smoothstep(0, 1, R.k));
  }
  o.x = R.x;
  o.p[0] = A[0] + _b[0];
  o.p[1] = A[1] + _b[1];
  o.p[2] = A[2] + _b[2];
  o.d[0] = _b[3];
  o.d[1] = _b[4];
  o.d[2] = _b[5];
  norma(o.d);
  _r[0] = 0;
  _r[1] = _b[6];
  _r[2] = 1 - _b[6] * 0.98;
  face(o.d, _r, o.n);
  return o;
}
// Ponta da pá que está na água, no referencial do barco
export function pontaDaPa(V, out) {
  const o = remo(V), duplo = V.E.remo.duplo, L = V.E.remo.c, s = duplo ? (V.S.remo.lado * L) / 2 : L;
  for (let i = 0; i < 3; i++) out[i] = o.p[i] + o.d[i] * s * 0.86;
  return out;
}
