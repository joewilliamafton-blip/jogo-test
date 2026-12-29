// Peças do avião em tamanho real, montadas fora do jogo para fotografar.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Site } from '../../src/world/pois/parts.js';
import * as A from '../../src/world/pois/airliner.js';

const chao = { heightAt: () => -30 };
const P = {
  trio: (S) => A.trio(S, 0, 0, {}),
  *janela(S) {
    yield* A.cabine(S, { s0: 9.2, s1: 10.7, whole: true, seed: 3, rows: () => null, bins: () => false, tetos: () => false });
  },
  *cabine(S) {
    yield* A.cabine(S, { s0: A.ST.bico, s1: 13.25, whole: true, seed: 3 });
  },
  *cabineRota(S) {
    yield* A.cabine(S, { s0: A.ST.bico, s1: 13.25, torn0: true, seed: 3, broken: 0.3, bins: (k, s) => (k === 1 && s > 0 ? 'aberto' : true), tetos: (k) => k !== 2 });
  },
  *meio(S) {
    yield* A.cabine(S, { s0: 13.25, s1: 24.18, torn0: true, torn1: true, seed: 8, broken: 0.5 });
  },
  *tras(S) {
    yield* A.cabine(S, { s0: 24.18, s1: A.ST.fim, torn1: true, seed: 5, broken: 0.4 });
  },
  bico: (S) => A.bico(S, { whole: true, luz: true }),
  bicoRoto: (S) => A.bico(S, {}),
  asa(S) {
    A.asa(S, 1, A.R0 - 0.3, A.ASA.ponta, 15, { winglet: true });
    A.pilone(S, 1, 15);
    S.push(A.MOTOR.e, A.MOTOR.y, 15 - A.MOTOR.s);
    A.motor(S);
    S.pop();
  },
  motor: (S) => A.motor(S),
  motorNu: (S) => A.motor(S, { casca: false, perdidas: 0.6 }),
  cauda: (S) => A.cauda(S),
  tremG: (S) => A.trem(S, true),
  tremP: (S) => A.trem(S, false),
  copa: (S) => A.copa(S, 1.5, 2.1, 0.7),
  sanitario: (S) => A.sanitario(S, 1.0, 2.1, 0.95),
  *inteiro(S) {
    const c = 18.785;
    yield* A.cabine(S, { s0: A.ST.bico, s1: A.ST.fim, whole: true, seed: 3 });
    S.push(0, 0, (A.ST.bico + A.ST.fim) / 2 - A.ST.bico);
    yield* A.bico(S, { whole: true, luz: true });
    S.pop();
    S.push(0, 0, (A.ST.bico + A.ST.fim) / 2 - A.ST.fim);
    A.cauda(S);
    S.pop();
    const m = (A.ST.bico + A.ST.fim) / 2;
    for (const q of [1, -1]) {
      A.asa(S, q, A.R0 - 0.3, A.ASA.ponta, m, { winglet: true });
      A.pilone(S, q, m);
      S.push(q * A.MOTOR.e, A.MOTOR.y, m - A.MOTOR.s);
      A.motor(S);
      S.pop();
    }
    void c;
  },
};
const feito = {};
export function aviao(id) {
  const k = id.split('@')[0];
  if (feito[k]) return feito[k].clone();
  const S = new Site(chao, k, { x: 0, y: 0, z: 0, r: 40 }, { seed: 417 }), r = P[k](S);
  if (r?.next) for (const _ of r);
  S.secao();
  const L = S.parts.flatMap((p) => [p.g, p.em]).filter((g) => g.count).map((g) => g.build());
  return (feito[k] = mergeGeometries(L)).clone();
}
// Câmeras próprias: posição, alvo e abertura
export const vistas = {
  'cabine@dentro': { p: [0.05, 0.55, -4.0], t: [0, 0.35, 3], fov: 70 },
  'cabine@assento': { p: [1.5, 0.62, 0.0], t: [2.2, 0.36, -0.3], fov: 75 },
  'cabine@frente': { p: [0.0, 0.7, 0.5], t: [0, 0.2, 4.4], fov: 70 },
  'cabineRota@dentro': { p: [0.0, 0.6, 2.5], t: [0, 0.3, -4], fov: 72 },
  'cabineRota@fora': { p: [4.5, 1.2, -9.5], t: [0, 0, -3], fov: 45 },
  'bico@piloto': { p: [-0.72, 0.70, 1.55], t: [-0.45, 0.42, 4], fov: 78 },
  'bico@corredor': { p: [0.0, 0.85, 0.25], t: [0, 0.35, 3], fov: 80 },
  'bicoRoto@dentro': { p: [0.0, 0.75, 0.35], t: [0, 0.2, 3], fov: 78 },
  'tras@dentro': { p: [0.0, 0.6, 2.4], t: [0, 0.2, -3], fov: 72 },
  'inteiro@nariz': { p: [7, 2.2, 22], t: [0, 0, 14.5], fov: 34 },
  'inteiro@frente': { p: [2.5, 0.8, 30], t: [0, -0.4, 14], fov: 32 },
  'inteiro@turbina': { p: [11, -1.0, 11], t: [5.5, -1.9, 4], fov: 40 },
  'inteiro@rabo': { p: [13, 6, -25], t: [0, 2.2, -14], fov: 42 },
  'motor@frente': { p: [2.2, 0.8, 5], t: [0, 0, 0.6], fov: 34 },
  'motorNu@lado': { p: [5, 1.5, 2.5], t: [0, 0, -0.6], fov: 40 },
  'copa@frente': { p: [0.8, 1.6, 3.4], t: [0, 1, 0], fov: 42 },
  'inteiro@tres': { p: [24, 9, 34], t: [0, 0, -1], fov: 42 },
  'inteiro@janela': { p: [1.55, 0.66, 6.4], t: [6, -1.2, 2.6], fov: 72 },
  'inteiro@lado': { p: [70, 4, 0], t: [0, 2, 0], fov: 32 },
  'inteiro@cima': { p: [0.1, 80, 0], t: [0, 0, 0], fov: 32 },
};
