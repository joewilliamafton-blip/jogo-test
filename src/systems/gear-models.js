// Modelos da atualização 3.2.26: fogo, obra, eletricidade e veículos. Origem na empunhadura, +y = cabeça, +z = frente.
import { LAYER as L } from '../render/layers.js';
import { Geo, srgb } from '../utils/geo.js';
import { sorte } from './craft-geo.js';

const C = {
  galho: srgb(0x8a6a48), galhoE: srgb(0x5d4430), cinza: srgb(0x2a211b), palha: srgb(0xb79a5e), fibra: srgb(0x9c8a4f), silex: srgb(0x5b5750), silexE: srgb(0x35332f), aco: srgb(0x8e959b), acoE: srgb(0x55595e), corda: srgb(0xb49862),
  laranja: srgb(0xd8571f), prata: srgb(0xc9ced2), preto: srgb(0x1b1b1d), vermelho: srgb(0xb3231c),
};
export const M = {};
// Graveto liso da broca de mão, com a ponta queimada na base
M.graveto = () => {
  const g = new Geo();
  g.set(C.galho, L.GRAIN, 0.9).tube([[0, 0.012, 0], [0.002, 0.16, 0.001], [-0.001, 0.33, 0.001], [0, 0.5, 0]], [0.0068, 0.0078, 0.0072, 0.0062], 7, { cap0: true, cap1: true, vs: 4 });
  g.set(C.cinza, L.GRAIN, 1).tube([[0, 0, 0], [0, 0.028, 0]], [0.0055, 0.0077], 7, { cap0: true });
  return g;
};
// Tabuinha com o entalhe e o ninho de fibra seca que recebe a brasa
M.iscaF = () => {
  const g = new Geo(), r = sorte(41);
  g.set(C.galhoE, L.GRAIN, 1).push(0, 0.008, 0.015).box(0.24, 0.016, 0.055, { bevel: 0.005, us: 3 }).pop();
  g.set(C.cinza, L.GRAIN, 1).push(0, 0.0165, 0).cyl(0.011, 0.009, 0.0012, 9).pop();
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, R = 0.018 + r() * 0.052, y = 0.004 + r() * 0.03 * (1 - R / 0.09), b = a + 1.2 + r() * 1.4, l = 0.03 + r() * 0.05, cx = Math.cos(a) * R, cz = -0.045 + Math.sin(a) * R;
    g.set(r() < 0.5 ? C.palha : C.fibra, L.ROPE, 1.1).tube([[cx - Math.cos(b) * l, y, cz - Math.sin(b) * l], [cx, y + 0.008 + r() * 0.012, cz], [cx + Math.cos(b) * l, y * 0.7, cz + Math.sin(b) * l]], 0.0011, 3);
  }
  return g;
};
M.silexF = () => {
  const g = new Geo();
  g.set(C.silex, L.FLINT, 0.55).push(0, 0.012, 0.012, 0.3, 0.4, 0).rock(0.026, 0.034, 0.016, 23, 12, { cuts: 9 }).pop();
  g.set(C.silexE, L.FLINT, 0.4).push(0, 0.034, 0.014, 0.2, 0.9, 0.4).rock(0.016, 0.016, 0.010, 51, 9, { cuts: 9 }).pop();
  return g;
};
// Eslabão: o aço curvo que raspa a pedra
M.eslabao = () => {
  const g = new Geo(), n = 16, P = Array.from({ length: n }, (_, i) => {
    const a = -0.6 + (i / (n - 1)) * (Math.PI + 1.2);
    return [Math.cos(a) * 0.026, Math.sin(a) * 0.036, 0.018];
  });
  g.set(C.aco, L.STEEL, 0.5, 0.9).tube(P, 0.0035, 6, { cap0: true, cap1: true });
  g.push(0, 0.040, 0.018).box(0.05, 0.009, 0.005, { bevel: 0.002 }).pop();
  return g;
};
// Pederneira: a pedra e o aço presos no mesmo cordão
M.pederneira = () => {
  const g = new Geo();
  g.add(M.silexF());
  g.push(0.05, -0.02, 0, 0, 0, -0.5).add(M.eslabao()).pop();
  g.set(C.corda, L.ROPE, 1).tube([[0.004, -0.004, 0.014], [0.012, -0.045, 0.012], [0.036, -0.062, 0.016], [0.052, -0.050, 0.018]], 0.0024, 5, { cap0: true, cap1: true, vs: 30 });
  return g;
};
M.isqueiro = () => {
  const g = new Geo();
  g.set(C.laranja, L.PLASTIC, 0.35).push(0, -0.006, 0).box(0.024, 0.062, 0.0115, { bevel: 0.0045 }).pop();
  g.set(C.prata, L.STEEL, 0.35, 1).push(0, 0.0335, 0).box(0.0225, 0.017, 0.0108, { bevel: 0.002 }).pop();
  for (const x of [-0.006, 0, 0.006]) g.set(C.preto, L.STEEL, 0.9, 0.4).push(x, 0.036, 0.0052, Math.PI / 2, 0, 0).cyl(0.0013, 0.0013, 0.0008, 7).pop();
  g.set(C.acoE, L.STEEL, 0.6, 0.9).push(-0.0035, 0.044, 0.004, Math.PI / 2, 0, 0).push(0, -0.004, 0).cyl(0.0046, 0.0046, 0.008, 14).pop().pop();
  g.set(C.vermelho, L.PLASTIC, 0.5).push(0.0082, 0.0425, 0).box(0.0065, 0.005, 0.009, { bevel: 0.0015 }).pop();
  return g;
};
export const NOVOS = M;
