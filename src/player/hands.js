// Mãos: três juntas por dedo. Livres, os dedos dobram juntos; com algo na mão, cada junta fecha até encostar no cabo
// e o polegar passa por cima, do outro lado, como em qualquer empunhadura de verdade.
import { Quaternion, Vector3 } from 'three';
import { clamp, lerp } from '../utils/math.js';

const PALMA = 0.011, POLPA = 0.0088; // altura da palma no referencial da mão e meia espessura do dedo
// Direções do polegar em (dedos, polegar, palma): descansado, punho fechado, cabo fino e cabo grosso
const POLEGAR = {
  solto: [[0.80, 0.42, 0.42], [0.93, 0.16, 0.32], [0.95, 0.02, 0.30]],
  punho: [[0.50, 0.25, 0.83], [0.82, -0.26, 0.51], [0.70, -0.70, -0.10]],
  fino: [[0.60, 0.25, 0.76], [0.80, -0.15, 0.58], [0.90, -0.40, -0.10]],
  grosso: [[0.30, 0.30, 0.90], [0.35, 0.0, 0.94], [0.70, -0.10, 0.70]],
  aberto: [[0.74, 0.66, 0.05], [0.87, 0.48, 0.06], [0.93, 0.36, 0.06]], // mão espalmada num tronco
};
const DOBRA = { ix: [1.35, 1.50, 0.90], md: [1.45, 1.60, 1.0] }, SOLTO = 0.28;

const _d = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _x = new Vector3();
const dir = (A, v, o) => o.copy(A.hD).multiplyScalar(v[0]).addScaledVector(A.hT, v[1]).addScaledVector(A.hN, v[2]).normalize();
// Rotações locais das três juntas do polegar para apontar cada falange numa direção
function polegar(A, D) {
  const out = [], pai = new Quaternion();
  for (let k = 0; k < 3; k++) {
    const g = new Quaternion().setFromUnitVectors(A.thR[k], dir(A, D[k], _d));
    out.push(pai.clone().conjugate().multiply(g));
    pai.copy(g);
  }
  return out;
}
// Prepara um braço: P são os pontos do modelo (lado esquerdo), m espelha para o direito
export function setupHand(A, P, m) {
  const pts = (l) => l.map(m), th = pts(P.th);
  A.thR = [0, 1, 2].map((k) => new Vector3().subVectors(th[k + 1], th[k]).normalize());
  A.thP = { solto: polegar(A, POLEGAR.solto), punho: polegar(A, POLEGAR.punho) };
  // Perfil de cada dedo no plano (dedos, palma)
  const wr = new Vector3(...P.wr), D = new Vector3(...P.hD), N = new Vector3(...P.hN);
  A.perfil = {};
  for (const k of ['ix', 'md']) A.perfil[k] = P[k].map((p) => (_x.set(...p).sub(wr), [_x.dot(D), _x.dot(N)]));
  A.go0 = A.go.clone();
  A.gk = 0;
}
const segDist = (cx, cy, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, t = clamp(((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(cx - ax - dx * t, cy - ay - dy * t);
};
// Fecha um dedo, junta por junta, até tocar um cabo de raio r centrado em (cx, cy). min: quanto cada junta pode esticar antes
function fecha(F, cx, cy, r, max, min = [-0.3, 0, 0]) {
  const out = [], alvo = r + POLPA;
  let [x, y] = F[0], base = 0;
  for (let k = 0; k < 3; k++) {
    const dx = F[k + 1][0] - F[k][0], dy = F[k + 1][1] - F[k][1], L = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx) + base;
    let th = min[k], ex, ey;
    for (;; th += 0.03) {
      ex = x + L * Math.cos(a0 + th);
      ey = y + L * Math.sin(a0 + th);
      if (th >= max[k] || segDist(cx, cy, x, y, ex, ey) < alvo) break;
    }
    out.push(th);
    base += th;
    x = ex;
    y = ey;
  }
  return out;
}
// Medida do cabo no ponto em que a mão segura
export function gripOf(geo) {
  return (geo.userData.cabo ??= (() => {
    const p = geo.attributes.position, l = [];
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 0.05) l.push(Math.hypot(p.getX(i), p.getZ(i)));
    l.sort((a, b) => a - b);
    return l.length ? clamp(l[Math.floor(l.length * 0.6)], 0.008, 0.05) : 0.016;
  })());
}
// Empunhadura para um cabo de raio r: dobra das juntas e lugar do cabo na palma
export function grasp(A, r) {
  const cx = 0.078, cy = PALMA + r, t = clamp((r - 0.010) / 0.02), mix = POLEGAR.fino.map((v, k) => v.map((c, i) => lerp(c, POLEGAR.grosso[k][i], t)));
  return { r, ix: fecha(A.perfil.ix, cx, cy, r, [1.5, 1.75, 1.2]), md: fecha(A.perfil.md, cx, cy, r, [1.5, 1.8, 1.25]), th: polegar(A, mix), go: A.go0.clone().addScaledVector(A.hN, cy - 0.026) };
}
// Mão espalmada numa superfície que faz curva de raio r (tronco): os dedos seguem a volta e o polegar fica deitado nela.
// folga: vão embaixo da palma, que é mais grossa no punho e na base do polegar
export function espalma(A, r, folga = 0) {
  const cx = 0.078, cy = PALMA + r + folga, max = [1.2, 1.2, 0.8], min = [-0.3, -0.32, -0.28];
  return { r, ix: fecha(A.perfil.ix, cx, cy, r + 0.004, max, min), md: fecha(A.perfil.md, cx, cy, r + 0.006, max, min), th: (A.thP.aberto ??= polegar(A, POLEGAR.aberto)), go: A.go0.clone().addScaledVector(A.hN, cy - 0.026) };
}
// Dedos do quadro: cu = dobra livre (0 aberta, 1 punho), A.gk = quanto a mão está em volta do cabo A.gr
export function poseFingers(A, rig, cu) {
  const G = A.gx || A.gr, k = G ? A.gk : 0;
  for (const nm of ['ix', 'md']) for (let j = 0; j < 3; j++) {
    const a = DOBRA[nm][j] * cu;
    rig.l[A[nm][j]].setFromAxisAngle(A.cx, k ? lerp(a, G[nm][j], k) : a);
  }
  const s = clamp(cu / SOLTO), f = clamp((cu - SOLTO) / (1 - SOLTO));
  for (let j = 0; j < 3; j++) {
    _q.identity().slerp(A.thP.solto[j], s);
    if (f) _q.slerp(A.thP.punho[j], f);
    if (k) _q.slerp(_r.copy(G.th[j]), k);
    rig.l[A.th[j]].copy(_q);
  }
}
