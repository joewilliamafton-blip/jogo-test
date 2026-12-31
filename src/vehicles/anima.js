// Peças que se mexem em cada veículo primitivo: pedais, freios, vela, cordas e descanso. Chamado a cada quadro depois das rodas.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp } from '../utils/math.js';
import { BICI, CARRIN } from './models-prim.js';
import { VELEJ } from './models-vela.js';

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
export const ANIMA = {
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
void CARRIN;
