// Ficha de cada veículo: medidas, física, assento, peças e textos. Tudo no referencial do veículo: +z é a frente, +x a esquerda, origem no chão.
import { JIPE, ROLIMA, TRENO } from './models-land.js';

// Chão: atrito e resistência a rolar (fração do peso)
export const CHAO = {
  rock: [0.95, 0.018], dirt: [0.82, 0.026], grass: [0.74, 0.045], forest: [0.68, 0.055], gravel: [0.70, 0.042], sand: [0.60, 0.10], mud: [0.46, 0.13], snow: [0.38, 0.085], ice: [0.14, 0.012], ash: [0.52, 0.075], wood: [0.86, 0.018],
};
// Quanto o trenó arrasta em cada chão
export const NEVE = { snow: 0.035, ice: 0.014, grass: 0.24, forest: 0.30, sand: 0.30, mud: 0.26, ash: 0.17, dirt: 0.36, gravel: 0.44, rock: 0.42, wood: 0.34 };

export const VEIC = {
  rolima: {
    nome: 'Carrinho de rolimã', curto: 'Rolimã', tipo: 'terra', hud: 'rolima',
    desc: 'Tábua, dois eixos e quatro rolamentos. Não tem motor: escolha uma ladeira. A alavanca é o freio.',
    need: { tabua: 4, galhoG: 2, corda: 2, rolamento: 4 }, st: 'bancada',
    leva: 'rolima', massa: 14, piloto: 68, cm: [0, 0.27, -0.10], raio: [0.42, 0.50, 0.34], hp: 160, bate: 1.3,
    caixas: [[0, 0.125, -0.02, 0.19, 0.022, 0.63], [0, 0.30, -0.64, 0.17, 0.11, 0.03]], corpo: [0, 0.62, -0.30, 0.22, 0.24],
    contatos: [[ROLIMA.bit, ROLIMA.ef, 1], [-ROLIMA.bit, ROLIMA.ef, 1], [ROLIMA.bit, ROLIMA.er, 0], [-ROLIMA.bit, ROLIMA.er, 0]].map(([x, z, g]) => ({ x, z, guia: g })),
    r: ROLIMA.r, curso: 0.05, mola: 21000, amort: 700, kap: 0.55, resist: 1.25, extra: 0.004, giro: [0.46, 0.15, 14], vgiro: 2.6, freio: 5.4, arrasto: 0.32, macio: 0.35,
    chuta: { v: 1.15, max: 3.4, T: 0.72 },
    assento: [0, 0, -0.38], saida: [[0.62, 0, -0.2], [-0.62, 0, -0.2], [0, 0, -1.15], [0, 0, 1.1]], entra: [0, 0.2, -0.1, 1.5],
    rastro: { amassa: [[0, 0.42]], passo: 0.26, marca: 8, fundo: 0.7, po: 0.35 },
    cam: { alt: 0.92, dist: 3.0, olho: -0.34 }, som: 'rolima',
  },
  treno: {
    nome: 'Trenó', curto: 'Trenó', tipo: 'terra', hud: 'treno',
    desc: 'Patins de madeira com sola de ferro. Voa na neve e no gelo; na terra e na areia arrasta quase parado.',
    need: { tabua: 5, galhoG: 4, corda: 4, lingote: 2, pelego: 0 }, st: 'bancada',
    leva: 'treno', massa: 24, piloto: 68, cm: [0, 0.36, -0.12], raio: [0.55, 0.72, 0.42], hp: 200, bate: 1.4, carga: 8,
    caixas: [[0, 0.30, -0.05, 0.30, 0.035, 0.92], [0.29, 0.16, 0.0, 0.02, 0.10, 0.86], [-0.29, 0.16, 0.0, 0.02, 0.10, 0.86], [0, 0.56, -0.96, 0.29, 0.22, 0.04]], corpo: [0, 0.82, -0.36, 0.24, 0.24],
    contatos: [[TRENO.bit, TRENO.f, 1], [-TRENO.bit, TRENO.f, 1], [TRENO.bit, TRENO.t, 0], [-TRENO.bit, TRENO.t, 0]].map(([x, z, g]) => ({ x, z, guia: g })),
    r: 0.012, curso: 0.10, mola: 14000, amort: 620, kap: 0.5, patim: 1, giro: [0.34, 0.14, 16], vgiro: 1.8, freio: 4.6, arrasto: 0.30, macio: 0,
    chuta: { v: 1.05, max: 3.0, T: 0.85 },
    assento: [0, 0, -0.36], saida: [[0.72, 0, -0.2], [-0.72, 0, -0.2], [0, 0, -1.6], [0, 0, 1.6]], entra: [0, 0.4, -0.1, 1.7],
    rastro: { amassa: [[0.5, 0.45], [-0.5, 0.45]], passo: 0.28, marca: 8, fundo: 1, po: 0.5 },
    cam: { alt: 1.15, dist: 3.4, olho: -0.26 }, som: 'treno',
  },
  jipe: {
    nome: 'Jipe da expedição', curto: 'Jipe', tipo: 'terra', hud: 'jipe',
    desc: 'Jipe da expedição de 1978. Tração nas quatro rodas, três marchas e lugar para muita bagagem.',
    massa: 1050, piloto: 68, cm: [0, 0.50, -0.05], raio: [0.62, 1.16, 1.10], hp: 900, bate: 1, carga: 20,
    caixas: [[0, 0.78, 0.92, 0.50, 0.22, 0.53], [0, 0.62, -0.60, 0.76, 0.12, 1.02], [0.75, 0.84, -1.06, 0.03, 0.15, 0.54], [-0.75, 0.84, -1.06, 0.03, 0.15, 0.54], [0, 0.76, -1.60, 0.76, 0.24, 0.03], [0, 0.54, 1.62, 0.74, 0.08, 0.05], [0.64, 0.86, 1.02, 0.15, 0.04, 0.58], [-0.64, 0.86, 1.02, 0.15, 0.04, 0.58], [0, 1.32, 0.26, 0.68, 0.30, 0.03]], corpo: [0.36, 1.18, -0.40, 0.22, 0.26],
    contatos: [[JIPE.bit, JIPE.ef, 1], [-JIPE.bit, JIPE.ef, 1], [JIPE.bit, JIPE.er, 0], [-JIPE.bit, JIPE.er, 0]].map(([x, z, g]) => ({ x, z, guia: g })),
    r: JIPE.r, curso: 0.24, repouso: 0.10, mola: 46000, amort: 3400, kap: 0.8, resist: 1, extra: 0, giro: [0.60, 0.10, 24], vgiro: 2.1, freio: 7.8, arrasto: 0.95, macio: 0.25,
    motor: { torque: 142, final: 4.88, marchas: [2.67, 1.56, 1.0], re: 3.55, lenta: 750, corta: 4000, sobe: 3350, desce: 1500, teto: 21, reducao: 1.45, tanque: 40, gasto: 0.0011 },
    pecas: { pneu: { n: 2, nome: 'Pneu' }, batCarro: { n: 1, nome: 'Bateria' }, vela: { n: 4, nome: 'Vela de ignição' }, correia: { n: 1, nome: 'Correia' } },
    assento: [0.36, 0.53, -0.36], saida: [[1.35, 0, -0.1], [-1.35, 0, -0.1], [0, 0, -2.5], [0, 0, 2.5]], entra: [0.72, 0.9, -0.2, 1.9], capo: [0, 0.95, 1.55, 1.9], mala: [0, 0.95, -1.75, 1.7], bocal: [0.78, 0.86, -1.2, 1.3],
    rastro: { amassa: [[1.1, 0.95], [-0.9, 0.95]], passo: 0.34, marca: 7, fundo: 0.85, po: 1 },
    cam: { alt: 1.5, dist: 4.7, olho: -0.10 }, som: 'jipe',
  },
};
