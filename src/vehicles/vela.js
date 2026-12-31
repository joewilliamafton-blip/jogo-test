// Vento e vela: quanto sopra, de que lado chega, quanto o pano empurra e como ele se mexe. Serve ao carro a vela e à jangada.
import { Vector3 } from 'three';
import { U } from '../render/uniforms.js';
import { clamp, damp, lerp } from '../utils/math.js';

const RAD = Math.PI / 180, _w = new Vector3();
// Vento de verdade, em m/s, no lugar do veículo. A mata fechada segura boa parte dele
export function vento(g, x, z, out = _w) {
  const w = U.uWind.value, s = (4.6 + 7.8 * clamp((g.weather.wind || 0) / 0.62, 0, 1.7)) * (1 - 0.6 * clamp(g.world.forestAt?.(x, z) || 0));
  return out.set(w.x * s, 0, w.y * s);
}
// Força para a frente conforme o ângulo entre a proa e a origem do vento (graus): de proa o pano só bate
const CURVA = [[0, -0.12], [20, -0.06], [29, 0.05], [38, 0.42], [50, 0.80], [65, 1.06], [82, 1.24], [100, 1.26], [120, 1.15], [150, 0.95], [180, 0.86]];
export function empuxo(b) {
  for (let i = 1; i < CURVA.length; i++) if (b <= CURVA[i][0]) {
    const p = CURVA[i - 1], q = CURVA[i];
    return lerp(p[1], q[1], (b - p[0]) / (q[0] - p[0]));
  }
  return CURVA[CURVA.length - 1][1];
}
// Até este ângulo a vela não enche
export const MORTO = 29;

// Um passo da vela: devolve a força para a frente, em newtons. f e r: frente e esquerda do veículo no mundo
export function passoVela(V, dt, lv, f, r) {
  const S = V.S, N = V.E.vela, W = vento(V.g, V.G.position.x, V.G.position.z), ax = W.x - lv.x, az = W.z - lv.z;
  const va = Math.hypot(ax, az), af = ax * f.x + az * f.z, al = ax * r.x + az * r.z, b = Math.atan2(Math.abs(al), -af) / RAD;
  S.real = Math.hypot(W.x, W.z);
  S.va = va;
  S.vb = b;
  // Para onde o ar vai, no referencial do veículo: 0 é para a frente, positivo para a esquerda
  S.vd = Math.atan2(al, af);
  S.vr = Math.atan2(W.x * r.x + W.z * r.z, W.x * f.x + W.z * f.z);
  S.pano = clamp((S.pano ?? 0) + (S.vela ? dt : -dt) / N.ica);
  // Só troca de lado quando o vento passa de verdade para o outro
  if (!S.vl || Math.abs(al) > 0.12 * va) {
    const l = al >= 0 ? 1 : -1;
    if (S.vl && l !== S.vl && S.pano > 0.5 && va > 3) V.evento('cambo', { f: clamp(va / 12) });
    S.vl = l;
  }
  const cheia = clamp((b - MORTO + 5) / 12) * clamp(va / 2.4);
  S.cheia = damp(S.cheia ?? 0, cheia, 5, dt);
  S.bate = damp(S.bate ?? 0, (1 - cheia) * clamp(va / 5), 5, dt);
  if (S.pano > 0.6 && S.cheia > 0.55 && !S.encheu) {
    S.encheu = true;
    V.evento('encheu', { f: clamp(va / 10, 0.3, 1) });
  } else if (S.cheia < 0.25 || S.pano < 0.3) S.encheu = false;
  // A retranca abre metade do ângulo do vento, para o lado protegido
  const alvo = clamp((b * RAD) / 2, 0.14, N.abre ?? 1.35) * S.vl;
  S.boma = damp(S.boma ?? alvo, S.pano > 0.15 ? alvo : S.vl * 0.05, Math.sign(alvo) === Math.sign(S.boma || alvo) ? 4 : 2.6, dt);
  // Com vento forte a mão folga a corda: a força cresce cada vez menos
  const F = 0.6 * N.area * va * va * empuxo(b) * S.pano;
  return F > 0 && N.teto ? N.teto * (1 - Math.exp(-F / N.teto)) : F;
}
// O que o vento do lugar permite, em palavras, para o painel
export function rumoDaVela(b) {
  return b < MORTO ? 'Contra o vento: vire' : b < 50 ? 'Vento de quina' : b < 118 ? 'Vento de lado: o melhor' : 'Vento por trás';
}
