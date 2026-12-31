// Peças que se mexem em cada veículo primitivo: pedais, freios, vela, cordas e descanso. Chamado a cada quadro depois das rodas.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { angDiff, clamp, damp } from '../utils/math.js';
import { BICI } from './models-prim.js';
import { VELEJ } from './models-vela.js';
import { JANG, LEME } from './models-agua.js';
import { nivel } from './water.js';
import { remo } from './remos.js';
import { PLAN } from './models-ar.js';
import { BALAO, Pano, borda } from './models-balao.js';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { U } from '../render/uniforms.js';
import { FX } from '../world/particles.js';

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
// ---- Balão ----
// Relevo em volta, no referencial do balão: o pano deitado acompanha o chão
function relevo(V) {
  const n = 9, d = 3, H = new Float32Array(n * n), w = V.g.world, uy = Math.max(0.5, _d.set(0, 1, 0).applyQuaternion(V.G.quaternion).y);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    V.pt((i - 4) * d, 0, (j - 4) * d, _d);
    H[j * n + i] = clamp((w.heightAt(_d.x, _d.z) - _d.y) / uy, -5, 5);
  }
  return (x, z) => {
    const a = clamp(x / d + 4, 0, n - 1.001), b = clamp(z / d + 4, 0, n - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * n + i;
    return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + n] * (1 - u) + H[o + n + 1] * u) * v;
  };
}
// Para que lado o pano deita: a favor do vento, ou o primeiro lado sem árvore nem parede
function deita(V) {
  const g = V.g, w = U.uWind.value, a0 = Math.atan2(w.x, w.y) - g.veic.giro(V), caixa = new RAPIER.Cuboid(2.4, 0.9, 4.6);
  for (const da of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
    const a = a0 + da;
    V.pt(Math.sin(a) * 6.2, 2.1, Math.cos(a) * 6.2, _a);
    _q.setFromAxisAngle(_Y, a).premultiply(V.G.quaternion);
    if (!g.phys.rw.intersectionWithShape(_a, _q, caixa, undefined, GROUP.Q_SOLID, undefined, V.rb, (c) => g.phys.info.get(c.handle)?.type !== 'terrain')) return a + Math.PI;
  }
  return a0 + Math.PI;
}
const roda = (V, x, y, z, out) => {
  // Ponto no referencial de quem está no cesto, levado para o do balão
  const s = Math.sin(V.giroP || 0), c = Math.cos(V.giroP || 0), L = V.lugar;
  return out.set(L[0] + x * c + z * s, L[1] + y, L[2] + z * c - x * s);
};
const ROLDANA = [0.60, 3.05, 0.48];
export const ANIMA = {
  balao(V, dt) {
    const S = V.S, P = V.partes, g = V.g, B = BALAO, d = dt || 0, on = !!V.dono, e = V.e, F = B.fole;
    V.tv = (V.tv || 0) + d;
    if (V.pano?.malha !== P.pano) {
      V.pano?.larga();
      V.pano = new Pano(P.pano, P.tampa);
    }
    // Pano: em pé não há lado; ao começar a cair, escolhe para onde deita
    if (S.empe > 0.996) V.ladoOk = false;
    else if (!V.ladoOk && V.b) {
      V.ladoOk = true;
      S.vira = deita(V);
    }
    if (V.b && S.empe < 0.999) {
      const p = V.G.position, k = p.x * 7.1 + p.y * 13.7 + p.z * 5.3 + V.G.quaternion.x * 31 + V.G.quaternion.z * 47 + V.G.quaternion.y * 23;
      V.tR2 = (V.tR2 || 0) - d;
      if (V.tR2 <= 0 && Math.abs(k - (V.kR ?? 1e9)) > 0.05) {
        V.tR2 = 0.3;
        V.kR = k;
        V.chaoP = relevo(V);
      }
    }
    V.pano.poe(S.cheio, S.empe, S.vira || 0, S.abre, V.chaoP || null);
    // Onde a pessoa fica: junto da borda, virada para onde olha
    if (on) {
      const quer = g.player.cam.yaw + Math.PI - g.veic.giro(V);
      V.giroP = V.giroP === undefined ? quer : V.giroP + angDiff(V.giroP, quer) * (1 - Math.exp(-7 * d));
    }
    const a = V.giroP || 0, fora = borda(a) - 0.465, L = (V.lugar ??= [0, B.piso, 0]);
    L[0] = Math.sin(a) * fora;
    L[2] = Math.cos(a) * fora;
    // Fole: a mão puxa a corda, a tábua sobe e o ar vai para a brasa
    const sopra = on && e.forte && !S.semLenha;
    S.mF = damp(S.mF || 0, on && e.forte ? 1 : 0, 9, d);
    S.mV = damp(S.mV || 0, on && e.freio && !e.forte ? 1 : 0, 9, d);
    S.mR = damp(S.mR || 0, on && (S.rema || 0) > 0.05 && !e.forte && !e.freio ? 1 : 0, 6, d);
    if (sopra) {
      const n = Math.floor((S.ped || 0) / 6.2832);
      S.ped = (S.ped || 0) + d * 6.9;
      if (Math.floor(S.ped / 6.2832) !== n) V.evento('fole');
    } else S.ped = 0;
    S.sopro = damp(S.sopro || 0, sopra ? 0.5 - 0.5 * Math.cos(S.ped) : 0, 22, d);
    const alto = 0.17 * (1 - 0.60 * S.sopro);
    P.fole.scale.y = alto;
    // Fogo, brilho no pano, fagulhas
    const f = S.fogo * (0.86 + 0.14 * Math.sin(V.tv * 13 + Math.sin(V.tv * 7.3) * 2)) * (0.86 + 0.20 * S.sopro);
    V.pano.mat.userData.u.uFogo.value = f;
    if (f > 0.03 && V.b) {
      const w = V.pt(...B.fogo, _a), D = w.distanceTo(g.camera.position);
      g.flames.fire(w.x, w.y, w.z, 0.44 + 0.46 * f, f, D, { seed: 0.31, wind: 0 });
      if (D < 40 && Math.random() < d * 7 * f) g.parts.spawn(w.x + (Math.random() - 0.5) * 0.2, w.y + 0.5, w.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.5, 1.6 + Math.random(), (Math.random() - 0.5) * 0.5, FX.ember);
    }
    // Capim amassado debaixo do pano
    if (V.b && S.empe < 0.8 && !V.longe && (V.tC = (V.tC || 0) - d) <= 0) {
      V.tC = 0.35;
      const v = (S.vira || 0) + Math.PI;
      for (const [l, r] of [[2.4, 1.6], [4.8, 2.6], [7.4, 3.1], [9.8, 2.4]]) {
        V.pt(Math.sin(v) * l, 0, Math.cos(v) * l, _a);
        g.trample.press(_a.x, _a.z, r, 1, 0, 0);
      }
    }
    // Lenha que ainda resta no cesto
    const n = Math.min(8, Math.ceil(V.inv.count('madeira') + V.inv.count('galhoG') * 0.45 + V.inv.count('galho') * 0.27 - 0.01));
    if (n !== V.nL) {
      V.nL = n;
      for (let i = 0; i < 8; i++) P.lenha.setMatrixAt(i, _m.compose(_a.set(0.425 - (i % 2) * 0.095, B.piso + 0.046 + (i >> 1) * 0.086, -0.06 + ((i * 5) % 3) * 0.03), _iq.identity(), _s.setScalar(i < n ? 1 : 0.0001)));
      P.lenha.instanceMatrix.needsUpdate = true;
    }
    // Leque: pendurado do lado de fora até alguém remar
    const r = S.mR, fr = (V.fR = (V.fR || 0) + d * 4.4 * r), q = Math.max(0, Math.sin(fr)), z = Math.cos(fr);
    V.leq ??= { a: new Vector3(), b: new Vector3() };
    V.leq.a.set(-0.43 - 0.03 * q, 1.13 + 0.10 * q, 0.33 + 0.17 * z);
    V.leq.b.set(0.40, 0.33 + 0.16 * q, -0.10 - 0.20 * z).normalize();
    if (P.leque.visible) {
      const s = Math.sin(a), c = Math.cos(a), b = V.leq.b;
      _Yv.set(b.x * c + b.z * s, b.y, b.z * c - b.x * s);
      _Z.set(s, 0.12, c).addScaledVector(_Yv, -(_Yv.x * s + _Yv.y * 0.12 + _Yv.z * c)).normalize();
      _X.crossVectors(_Yv, _Z);
      _q.setFromRotationMatrix(_m.makeBasis(_X, _Yv, _Z));
      roda(V, V.leq.a.x, V.leq.a.y, V.leq.a.z, _a);
      P.leque.position.set(0.622, 0.82, 0.34).lerp(_a, r);
      P.leque.position.y += Math.sin(r * Math.PI) * 0.35;
      P.leque.quaternion.copy(P.leque.userData.q0).slerp(_q, r);
    }
    // Estaca e cordas
    const A = S.ancora;
    mostra(V, P.estaca, !!A);
    mostra(V, P.rolo, !A);
    if (P.corda.visible === V.longe) P.corda.visible = !V.longe;
    if (V.longe) return;
    // Corda da tampa: do topo à roldana do aro e dela à mão, ou amarrada na vara
    const M = S.mV, T = P.tampa.position;
    if (S.empe > 0.9) estica(P.corda, 0, _a.set(T.x, T.y + 0.25, T.z), _b.set(...ROLDANA), 1.1);
    else P.corda.setMatrixAt(0, _m.makeScale(0.0001, 0.0001, 0.0001));
    roda(V, 0.17, 1.62 - 0.26 * S.abre, 0.17, _b);
    estica(P.corda, 6, _c.set(0.487, 1.42, 0.487).lerp(_b, M), _a.set(...ROLDANA), 1.1);
    roda(V, -0.20, 1.60 - 0.17 * S.sopro, 0.17, _b);
    estica(P.corda, 7, _c.set(F[0], 1.72, F[2]).lerp(_b, S.mF), _a.set(F[0], F[1] - alto - 0.07, F[2]), 1.1);
    if (A) {
      V.local(_a.set(A.x, A.y, A.z), P.estaca.position);
      P.estaca.quaternion.copy(V.G.quaternion).invert();
      _a.set(0.02, 0.60, -0.60);
      _Z.copy(P.estaca.position);
      _Z.y += 0.17;
      const D = _a.distanceTo(_Z), folga = clamp((V.E.balao.corda - D) / V.E.balao.corda) * Math.min(2.2, D * 0.35), p0 = _Yv.copy(_a);
      for (let i = 1; i <= 5; i++) {
        const u = i / 5;
        _X.copy(_a).lerp(_Z, u);
        _X.y = Math.max(_X.y - Math.sin(u * Math.PI) * folga, _Z.y - 0.13);
        estica(P.corda, i, p0, _X, 1.35);
        p0.copy(_X);
      }
    } else for (let i = 1; i <= 5; i++) P.corda.setMatrixAt(i, _m.makeScale(0.0001, 0.0001, 0.0001));
    P.corda.instanceMatrix.needsUpdate = true;
  },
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
  ultraleve(V, dt) {
    const S = V.S, P = V.partes, d = dt || 1, A = V.E.asa.v, q = S.quer ?? A[1], f = q > A[1] ? (q - A[1]) / (A[2] - A[1]) : (q - A[1]) / (A[1] - A[0]), ok = !V.falta || (V.pe?.helice || 0) > 0;
    // Asa solta em cima do triciclo: barra puxada contra o peito abaixa o nariz dela, empurrada levanta, e para o lado ela deita antes do resto
    S.aP = damp(S.aP ?? 0.17, !V.dono ? 0.17 : S.voa ? f * (f > 0 ? 0.10 : 0.09) + S.estol * 0.05 : 0.04 - 0.12 * Math.max(0, V.e.sobe || 0), 6, d);
    S.aR = damp(S.aR ?? 0, V.dono ? -(V.e.vira || 0) * (S.voa ? 0.15 : 0.05) + Math.sin((V.tv = (V.tv || 0) + dt) * 2.3) * 0.006 : 0, 6, d);
    P.asa.rotation.set(S.aP, 0, S.aR, 'YXZ');
    P.garfo.rotation.y = S.giro;
    // Girando depressa, a hélice vira um disco
    P.helice.rotation.z = V.helice || 0;
    P.helice.visible = ok && S.rpm < 2100;
    V.vidro.visible = ok && S.rpm > 700;
    if (S.liga && dt && !V.longe && (V.tf = (V.tf || 0) - dt) <= 0) {
      // Fumaça fina do escapamento, mais grossa quando acaba de pegar
      V.tf = 0.10;
      const p = V.pt(-0.23, 0.66, -1.26, _a), v = V.lv, frio = S.rpm < 900 ? 1 : 0;
      V.g.parts.spawn(p.x, p.y, p.z, v.x * 0.35, 0.25 + v.y * 0.35, v.z * 0.35, { ...FX.smoke, col: [0.62, 0.64, 0.70], s0: 0.06, s1: 0.34 + 0.4 * frio, life: 0.9 + frio, a: 0.10 + 0.14 * frio });
    }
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
