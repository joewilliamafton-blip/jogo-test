// Peças que se mexem em cada veículo primitivo: pedais, freios, vela, cordas e descanso. Chamado a cada quadro depois das rodas.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp } from '../utils/math.js';
import { BICI } from './models-prim.js';
import { VELEJ } from './models-vela.js';
import { JANG, LEME } from './models-agua.js';
import { nivel } from './water.js';
import { remo } from './remos.js';
import { PLAN } from './models-ar.js';

const _X = new Vector3(), _Yv = new Vector3(), _Z = new Vector3(), _c = new Vector3(), _iq = new Quaternion();
const _m = new Matrix4(), _q = new Quaternion(), _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _s = new Vector3(1, 1, 1), _Y = new Vector3(0, 1, 0);
const mostra = (V, p, on) => {
  if (p) p.visible = on && (!V.longe || p.userData.longe);
};
// Vareta que segura o veículo em pé quando está parado
function descanso(V, dt) {
  const p = V.partes.descanso, S = V.S;
  if (!p) return;
  S.pe = damp(S.pe ?? (V.dono ? 0 : 1), V.dono ? 0 : 1, 9, dt || 1);
  p.rotation.set(1.52 * (1 - S.pe), 0, 0.42 * S.pe);
}
// Corda esticada entre dois pontos do veículo
function estica(M, i, a, b, k = 1) {
  _d.subVectors(b, a);
  const l = _d.length() || 0.001;
  M.setMatrixAt(i, _m.compose(a, _q.setFromUnitVectors(_Y, _d.multiplyScalar(1 / l)), _s.set(k, l, k)));
  M.instanceMatrix.needsUpdate = true;
}
// Onde fica o moitão da retranca agora
export function moitao(V, out) {
  const N = VELEJ.vela, a = -(V.S.boma || 0), z = N.fora * N.b - N.b * N.escota;
  return out.set(Math.sin(a) * z, VELEJ.boca - 0.125, VELEJ.mastro[2] + Math.cos(a) * z);
}
// Remo na mão de quem rema; sem ninguém, deitado no barco
function remando(V, dt, p) {
  const P = V.partes.remo, duplo = V.E.remo.duplo, o = remo(V);
  V.pega = damp(V.pega ?? (V.dono ? 1 : 0), V.dono ? 1 : 0, 9, dt || 1);
  _Z.set(...o.n);
  if (duplo) _X.set(...o.d);
  else _Yv.set(-o.d[0], -o.d[1], -o.d[2]);
  if (duplo) _Yv.crossVectors(_Z, _X);
  else _X.crossVectors(_Yv, _Z);
  _q.setFromRotationMatrix(_m.makeBasis(_X, _Yv, _Z));
  P.position.set(p[0], p[1], p[2]).lerp(_a.set(...o.p), V.pega);
  P.quaternion.copy(P.userData.q0).slerp(_q, V.pega);
}
// Ponta do remo de governo, no referencial da jangada: onde a mão segura
export const giroDoLeme = (V) => -0.85 * V.S.giro + Math.sin(V.S.ped) * 0.44 * (V.S.zinga || 0);
export function punhoDoLeme(V, out) {
  const a = giroDoLeme(V), c = LEME.cabo;
  return out.set(JANG.leme[0] + Math.sin(a) * c[2] * 0.95, JANG.leme[1] + c[1] * 0.95, JANG.leme[2] + Math.cos(a) * c[2] * 0.95);
}
// Moitão da tranca da jangada
function moitaoJ(V, out) {
  const N = JANG.vela, d = N.b * N.escota, r = -(V.S.boma || 0);
  return out.set(-Math.sin(r) * d, JANG.boca + N.sobe * N.escota - 0.15, JANG.mastro[2] - Math.cos(r) * d);
}
// Onde o corpo de quem voa fica pendurado: o peso vai para o lado da curva, para a frente no mergulho e para trás ao frear
function peso(V, dt, d) {
  const S = V.S, A = V.E.assento, v = V.E.asa.v, L = (V.lugar ??= [...A]), q = S.quer ?? v[1], f = q > v[1] ? (q - v[1]) / (v[2] - v[1]) : (q - v[1]) / (v[1] - v[0]);
  S.px = damp(S.px || 0, V.dono ? V.e.vira * 0.17 * d : 0, 7, dt);
  S.pz = damp(S.pz ?? 0, V.dono ? (f > 0 ? f * 0.26 : f * 0.09) * d : 0, 7, dt);
  L[0] = A[0] + S.px;
  L[2] = A[2] - 0.15 * d + S.pz;
}
export const ANIMA = {
  planador(V, dt) {
    const S = V.S, P = V.partes, d = V.dono ? S.deita || 0 : 0;
    peso(V, dt || 1, d);
    // Forquilha do rabo: recolhida junto da quilha enquanto alguém carrega a asa
    S.peR = damp(S.peR ?? (V.dono ? 1 : 0), V.dono ? 1 : 0, 6, dt || 1);
    P.pe.rotation.x = -(Math.PI / 2 + PLAN.inc) * S.peR;
    const on = !!V.dono && !V.longe;
    if (P.alca.visible !== on) P.alca.visible = on;
    if (!on) return;
    // Tiras do colete até a quilha: das costas quando deitado, dos ombros quando em pé
    const L = V.lugar, y = L[1] + 1.36 - 0.42 * d, z = L[2] - 0.12 - 0.10 * d;
    for (const s of [1, -1]) estica(P.alca, s > 0 ? 0 : 1, _a.set(L[0] + s * (0.13 - 0.05 * d), y, z + 0.16 * d * s), _b.set(s * 0.03, PLAN.H - 0.08, -0.02), 1.5);
  },
  canoa(V, dt) {
    remando(V, dt, [0.11, 0.115, -0.44]);
  },
  caiaque(V, dt) {
    remando(V, dt, [0, 0.345, 0.38]);
  },
  jangada(V, dt) {
    const S = V.S, P = V.partes, p = S.pano ?? 0, b = Math.max(S.bate || 0, S.folga || 0), t = (V.tv = (V.tv || 0) + dt), r = -(S.boma || 0) + Math.sin(t * 6.1) * 0.05 * b * p, abre = clamp((p - 0.3) / 0.7), sobe = 1 - clamp(p / 0.42);
    P.leme.rotation.set(0.05 * Math.sin(S.ped * 2) * (S.zinga || 0), giroDoLeme(V), Math.cos(S.ped) * 0.5 * (S.zinga || 0), 'YXZ');
    // Arriada, a vela fica enrolada no mastro e a tranca sobe junto dele
    P.tranca.rotation.set(1.44 * sobe * sobe * (3 - 2 * sobe), r, 0, 'YXZ');
    P.vela.rotation.y = P.velaBaixa.rotation.y = r;
    const bojo = (S.vl || 1) * (0.25 + 0.75 * (S.cheia || 0) * (1 - (S.folga || 0) * 0.7)) * (1 - 0.5 * b) + Math.sin(t * 12) * 0.5 * b;
    P.vela.scale.set(Math.abs(bojo) < 0.02 ? 0.02 : bojo, 1, Math.max(0.03, abre));
    mostra(V, P.vela, abre > 0.02);
    mostra(V, P.velaBaixa, abre < 0.92);
    P.velaBaixa.scale.set(1 - 0.72 * abre, 1, 1 - 0.72 * abre);
    P.fita.rotation.set(0.12 + 1.2 * (1 - clamp((S.va || 0) / 5)) + Math.sin(t * 9) * 0.07, (S.vd ?? 0) + Math.sin(t * 7.1) * 0.13, 0, 'YXZ');
    // Âncora: no convés, descendo até o fundo ou voltando
    _iq.copy(V.G.quaternion).invert();
    const A = S.ancora, K = S.cai, O = P.ancora.position, casa = _c.set(...JANG.ancora);
    if (A) {
      if (K) {
        const molhada = K.y < nivel(V.g, A.x, A.z);
        K.v = damp(K.v, molhada ? 3.2 : 6, molhada ? 6 : 2, dt);
        K.y -= K.v * dt;
        if (K.y <= A.y) S.cai = null;
      }
      O.set(A.x, S.cai ? S.cai.y : A.y, A.z).sub(V.G.position).applyQuaternion(_iq);
      S.volta = 0;
    } else if (S.volta < 1) {
      S.volta = Math.min(1, S.volta + dt / 1.1);
      const u = S.volta * S.volta * (3 - 2 * S.volta);
      O.lerp(casa, u);
      O.y += Math.sin(u * Math.PI) * 0.05;
    } else O.copy(casa);
    if (P.cabo.visible === V.longe) P.cabo.visible = !V.longe;
    if (P.escota.visible === V.longe) P.escota.visible = !V.longe;
    if (V.longe) return;
    // Corda da âncora com a barriga da folga
    _a.set(JANG.cunho[0] + 0.03, JANG.cunho[1] + 0.03, JANG.cunho[2]);
    _Z.copy(O);
    _Z.y += 0.36;
    const n = 6, L = _a.distanceTo(_Z), solta = (A ? 0.10 + 0.16 * (1 - (S.estica || 0)) : 0.10) * L, q = _Yv.copy(_a);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      _X.copy(_a).lerp(_Z, u);
      _X.y -= Math.sin(u * Math.PI) * solta;
      estica(P.cabo, i - 1, q, _X, 1.35);
      q.copy(_X);
    }
    // Escota: da tranca à mão esquerda e dela ao convés
    moitaoJ(V, _X);
    const mao = V.dono && p > 0.3 ? _Yv.set(...JANG.mao) : _Yv.set(0.34, 0.80, -1.30).lerp(_X, 0.25);
    if (sobe > 0.6) _X.set(0.10, 2.0, JANG.mastro[2] - 0.12);
    estica(P.escota, 0, mao, _X);
    estica(P.escota, 1, _a.set(0.34, 0.37, -1.36), mao);
  },
  patinete(V, dt) {
    V.partes.freio.rotation.x = -0.20 * V.S.freio;
    descanso(V, dt);
  },
  bicicleta(V, dt) {
    const f = V.S.ped || 0, P = V.partes.pedal;
    V.partes.pedivela.rotation.x = f;
    for (let i = 0; i < 2; i++) {
      const a = f + i * Math.PI, s = i ? -1 : 1;
      P.setMatrixAt(i, _m.makeRotationX(0.14 * Math.sin(a)).setPosition(s * BICI.pedal, BICI.mov[1] + BICI.biela * Math.cos(a), BICI.mov[2] + BICI.biela * Math.sin(a)));
    }
    P.instanceMatrix.needsUpdate = true;
    descanso(V, dt);
  },
  velejador(V, dt) {
    const S = V.S, P = V.partes, p = S.pano ?? 0, b = S.bate || 0, t = (V.tv = (V.tv || 0) + dt), g = S.giro;
    // A vela sobe pela altura; arriada, vira um rolo em cima da retranca
    const r = -(S.boma || 0) + Math.sin(t * 6.3) * 0.045 * b * p;
    P.retranca.rotation.y = P.vela.rotation.y = P.velaBaixa.rotation.y = r;
    const bojo = (S.vl || 1) * (0.25 + 0.75 * (S.cheia || 0)) * (1 - 0.5 * b) + Math.sin(t * 13) * 0.5 * b;
    P.vela.scale.set(Math.abs(bojo) < 0.02 ? 0.02 : bojo, Math.max(0.04, p), 1);
    mostra(V, P.vela, p > 0.06);
    mostra(V, P.velaBaixa, p < 0.5);
    P.velaBaixa.scale.set(1, 1 - 0.75 * clamp(p * 2), 1);
    P.pedais.rotation.y = g;
    P.freio.rotation.x = -0.34 * S.freio;
    // Fita: mostra para onde o ar vai; cai quando quase não venta
    P.fita.rotation.set(0.12 + 1.2 * (1 - clamp((S.va || 0) / 5)) + Math.sin(t * 9) * 0.07, (S.vd ?? 0) + Math.sin(t * 7.1) * 0.13, 0, 'YXZ');
    // Escota: do moitão da retranca à mão direita e dela ao moitão da viga
    if (P.escota.visible !== !V.longe) P.escota.visible = !V.longe;
    if (!V.longe) {
      moitao(V, _a);
      const M = V.dono ? _b.set(...VELEJ.mao) : _b.copy(_a).lerp(_d.set(...VELEJ.ponto), 0.5);
      estica(P.escota, 0, M, _a);
      estica(P.escota, 1, _a.set(VELEJ.ponto[0], VELEJ.ponto[1] + 0.03, VELEJ.ponto[2]), M);
      // Cordas dos pedais ao garfo: acompanham o giro dos dois
      for (const s of [-1, 1]) {
        const c = Math.cos(g) * 0.205 * s, z = -Math.sin(g) * 0.205 * s;
        estica(P.tirante, s > 0 ? 0 : 1, _a.set(c, VELEJ.pedal[1] + 0.004, VELEJ.pedal[2] + z), _b.set(c, VELEJ.dir.p[1] + 0.036, VELEJ.dir.p[2] - 0.012 + z), 0.9);
      }
    }
    if (P.tirante.visible === V.longe) P.tirante.visible = !V.longe;
  },
  carrinho(V) {
    // A carga aparece conforme o peso guardado
    const w = V.inv.weight(), n = w < 2 ? 0 : w < 40 ? 1 : w < 95 ? 2 : 3;
    for (let i = 1; i <= 3; i++) mostra(V, V.partes['carga' + i], n === i);
  },
};
