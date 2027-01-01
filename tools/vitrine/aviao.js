// Peças do avião em tamanho real, montadas fora do jogo para fotografar.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Site } from '../../src/world/pois/parts.js';
import * as A from '../../src/world/pois/airliner.js';
import { LAYER as L } from '../../src/render/layers.js';
import { srgb } from '../../src/utils/geo.js';

const chao = { heightAt: () => -30 };
// Amostra de material em escala real: almofada de 32 cm, para conferir o tamanho do grão e do fio
const amostra = (cor, camada, us, metal = 0, rough = 1) => (S) => {
  S.g.set(srgb(cor), camada, rough, metal);
  A.pad(S.g, [[-0.16, 0, 0.32, 0.05, 0], [-0.15, 0, 0.35, 0.09, 0], [0, 0, 0.36, 0.13, 0], [0.15, 0, 0.35, 0.09, 0], [0.16, 0, 0.32, 0.05, 0]].map(([a, , w, t]) => [0, a, w, t, 0]), 28, us);
};
const P = {
  m_painel: amostra(0xe4e3de, L.SATIN, 4), m_tecido: amostra(0x3b5666, L.TWEED, 8), m_carpete: amostra(0x33474f, L.PILE, 2.5), m_aluminio: amostra(0xb4b8ba, L.BRUSHED, 3, 0.9),
  trio: (S) => A.trio(S, 0, 0, {}), trio1: (S) => A.trio(S, 0, 0, { nivel: 1 }), trio2: (S) => A.trio(S, 0, 0, { nivel: 2 }), encosto: (S) => A.encosto(S),
  *janela(S) {
    yield* A.cabine(S, { s0: 9.2, s1: 11.9, whole: true, seed: 3, rows: () => null, fino: (k) => k > 4 && k < 9, binFino: () => true, psu: () => 2, cortina: (k) => (k === 6 ? 0.4 : 0) });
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
const PERTO = { p: [0.10, 0.52, 0.42], t: [0, 0.01, 0], fov: 32 };
export const vistas = {
  'm_painel@perto': PERTO, 'm_tecido@perto': PERTO, 'm_carpete@perto': PERTO, 'm_aluminio@perto': PERTO,
  'trio@frente': { p: [0.9, 1.0, 2.0], t: [0, -0.06, 0], fov: 38 }, 'trio1@frente': { p: [0.9, 1.0, 2.0], t: [0, -0.06, 0], fov: 38 }, 'trio2@frente': { p: [0.9, 1.0, 2.0], t: [0, -0.06, 0], fov: 38 },
  'trio@costas': { p: [-0.7, 0.9, -2.0], t: [0, 0, 0], fov: 38 }, 'trio1@costas': { p: [-0.7, 0.9, -2.0], t: [0, 0, 0], fov: 38 }, 'trio2@costas': { p: [-0.7, 0.9, -2.0], t: [0, 0, 0], fov: 38 },
  'trio2@perto': { p: [0.55, 0.75, 0.75], t: [0.30, 0.10, -0.1], fov: 42 }, 'trio2@lado': { p: [2.2, 0.35, 0.1], t: [0, 0, 0], fov: 32 }, 'encosto@frente': { p: [0.12, 0.48, -0.85], t: [0, 0.34, 0], fov: 50 },
  'janela@vidro': { p: [0.95, 0.60, 0.05], t: [1.9, 0.36, 0.0], fov: 60 }, 'janela@psu': { p: [1.15, 0.30, -0.55], t: [1.12, 0.95, 0.1], fov: 70 }, 'janela@rodape': { p: [0.7, 0.2, 0.6], t: [1.8, -0.35, -0.1], fov: 60 }, 'janela@bagageiro': { p: [-0.2, 0.75, 0.9], t: [0.95, 1.10, -0.2], fov: 60 },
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
