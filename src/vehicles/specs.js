// Ficha de cada veículo: medidas, física, assento e peças. Material e descrição ficam em BUILDS (items.js). Tudo no referencial do veículo: +z é a frente, +x a esquerda, origem no chão.
import { JIPE, ROLIMA, TRENO } from './models-land.js';
import { PATIN, BICI, CARRIN } from './models-prim.js';
import { VELEJ } from './models-vela.js';

// Chão: atrito e resistência a rolar (fração do peso)
export const CHAO = {
  rock: [0.95, 0.018], dirt: [0.82, 0.026], grass: [0.74, 0.045], forest: [0.68, 0.055], gravel: [0.70, 0.042], sand: [0.60, 0.10], mud: [0.46, 0.13], snow: [0.38, 0.085], ice: [0.14, 0.012], ash: [0.52, 0.075], wood: [0.86, 0.018],
};
// Quanto o trenó arrasta em cada chão
export const NEVE = { snow: 0.035, ice: 0.014, grass: 0.24, forest: 0.30, sand: 0.30, mud: 0.26, ash: 0.17, dirt: 0.36, gravel: 0.44, rock: 0.42, wood: 0.34 };

// Desenho de cada tipo na bússola e no mapa
export const SINAL = { terra: 'volante', agua: 'vela', ar: 'asa' };

// Quatro pontos de apoio: meia largura e posição da frente e de trás
const apoios = (x0, z0, x1, z1) => [[x0, z0, 1], [-x0, z0, 1], [x1, z1, 0], [-x1, z1, 0]].map(([x, z, g]) => ({ x, z, guia: g }));

export const VEIC = {
  rolima: {
    nome: 'Carrinho de rolimã', curto: 'Rolimã', tipo: 'terra', hud: 'rolima',
    leva: 'rolima', massa: 14, piloto: 68, cm: [0, 0.27, -0.10], raio: [0.42, 0.50, 0.34], hp: 160, bate: 1.3,
    caixas: [[0, 0.125, -0.02, 0.19, 0.022, 0.63], [0, 0.30, -0.64, 0.17, 0.11, 0.03]], corpo: [0, 0.62, -0.30, 0.22, 0.24],
    contatos: apoios(ROLIMA.bit, ROLIMA.ef, ROLIMA.bit, ROLIMA.er),
    r: ROLIMA.r, curso: 0.05, mola: 21000, amort: 700, kap: 0.55, resist: 1.25, extra: 0.004, giro: [0.46, 0.15, 14], vgiro: 2.6, freio: 5.4, arrasto: 0.32, macio: 0.35,
    vau: 0.16, dica: 'Leve até uma ladeira, sente e dê impulso. A alavanca do lado direito freia.',
    chuta: { v: 1.15, max: 3.4, T: 0.72 },
    assento: [0, 0, -0.38], saida: [[0.62, 0, -0.2], [-0.62, 0, -0.2], [0, 0, -1.15], [0, 0, 1.1]], entra: [0, 0.2, -0.1, 1.5],
    rastro: { amassa: [[0, 0.42]], passo: 0.26, marca: 8, fundo: 0.7, po: 0.35 },
    cam: { alt: 0.75, dist: 3.3, olho: -0.34 }, som: 'rolima',
  },
  treno: {
    nome: 'Trenó', curto: 'Trenó', tipo: 'terra', hud: 'treno',
    leva: 'treno', massa: 24, piloto: 68, cm: [0, 0.36, -0.12], raio: [0.55, 0.72, 0.42], hp: 200, bate: 1.4, carga: 8,
    caixas: [[0, 0.30, -0.05, 0.30, 0.035, 0.92], [0.29, 0.16, 0.0, 0.02, 0.10, 0.86], [-0.29, 0.16, 0.0, 0.02, 0.10, 0.86], [0, 0.56, -0.96, 0.29, 0.22, 0.04]], corpo: [0, 0.82, -0.36, 0.24, 0.24],
    contatos: apoios(TRENO.bit, TRENO.f, TRENO.bit, TRENO.t),
    r: 0.012, curso: 0.10, mola: 14000, amort: 620, kap: 0.5, patim: 1, giro: [0.34, 0.14, 16], vgiro: 1.8, freio: 4.6, arrasto: 0.30, macio: 0,
    vau: 0.22, dica: 'Só anda bem na neve e no gelo. Sente, dê impulso e deixe a encosta fazer o resto.',
    chuta: { v: 1.05, max: 3.0, T: 0.85 },
    assento: [0, 0, -0.36], saida: [[0.72, 0, -0.2], [-0.72, 0, -0.2], [0, 0, -1.6], [0, 0, 1.6]], entra: [0, 0.4, -0.1, 1.7],
    rastro: { amassa: [[0.5, 0.45], [-0.5, 0.45]], passo: 0.28, marca: 8, fundo: 1, po: 0.5 },
    cam: { alt: 0.95, dist: 3.6, olho: -0.26 }, som: 'treno',
  },
  patinete: {
    nome: 'Patinete de madeira', curto: 'Patinete', tipo: 'terra', hud: 'patinete', comando: 'patinete', em: 1,
    leva: 'patinete', massa: 9, piloto: 68, cm: [0, 0.36, -0.03], raio: [0.40, 0.46, 0.34], hp: 140, bate: 1.3,
    caixas: [[0, 0.115, -0.03, 0.075, 0.03, 0.42], [0, 0.62, 0.37, 0.06, 0.42, 0.06]], corpo: [0, 1.05, -0.06, 0.22, 0.52],
    contatos: apoios(0.19, 0.42, 0.19, -0.40),
    r: PATIN.r, curso: 0.06, mola: 20000, amort: 760, kap: 0.6, resist: 0.62, extra: 0.003, giro: [0.50, 0.10, 11], vgiro: 3.0, freio: 4.6, arrasto: 0.36, macio: 0.3,
    chao: { sand: 2.6, mud: 2.2, snow: 2.4, forest: 1.5, grass: 1.25, gravel: 1.5, rock: 0.8 },
    vau: 0.2, dica: 'Empurre com o pé e deixe rolar. Rende mais em pedra e terra batida; na areia ele atola.',
    chuta: { v: 1.45, max: 5.0, T: 0.78 }, pula: 2.5, re: 0.7, deita: { max: 0.34, parado: 0.15, eixos: 0.93 },
    assento: [0, PATIN.alt + 0.006, -0.05], saida: [[0.6, 0, -0.1], [-0.6, 0, -0.1], [0, 0, -1.1]], entra: [0, 0.3, 0, 1.5],
    rastro: { amassa: [[0, 0.32]], passo: 0.24, marca: 8, fundo: 0.6, po: 0.25 },
    cam: { alt: 1.35, dist: 3.5, olho: -0.16 }, som: 'madeira',
  },
  bicicleta: {
    nome: 'Bicicleta de bambu', curto: 'Bicicleta', fem: 1, tipo: 'terra', hud: 'bicicleta', comando: 'pedal', em: 1,
    massa: 15, piloto: 68, cm: [0, 0.42, -0.10], raio: [0.42, 0.50, 0.36], hp: 220, bate: 1.2, carga: 6,
    caixas: [[0, 0.60, -0.02, 0.05, 0.22, 0.36], [0, 0.34, 0.56, 0.03, 0.30, 0.30], [0, 0.34, -0.47, 0.03, 0.30, 0.30], [0, 0.95, 0.40, 0.16, 0.10, 0.18]], corpo: [0, 1.28, -0.16, 0.22, 0.32],
    contatos: apoios(0.20, BICI.f, 0.20, BICI.t),
    r: BICI.r, curso: 0.08, mola: 22000, amort: 900, kap: 0.65, resist: 0.32, extra: 0.004, giro: [0.52, 0.085, 13], vgiro: 2.6, freio: 5.6, arrasto: 0.42, macio: 0.3,
    chao: { sand: 1.9, mud: 1.7, snow: 1.9, forest: 1.05, grass: 0.85, dirt: 0.9, gravel: 1.05, rock: 0.8 },
    vau: 0.42, dica: 'Pedale para andar e segure o impulso para forçar. O cesto da frente leva carga.',
    pedal: { calmo: 270, forte: 560, F: 185, rel: 1 / 0.726, corta: 15.5, custo: 7 }, pula: 2.6, re: 0.8, deita: { max: 0.42, parado: 0.13, eixos: 1.03 },
    assento: [0, 0, BICI.sela[2]], saida: [[0.7, 0, -0.2], [-0.7, 0, -0.2], [0, 0, -1.3]], entra: [0, 0.8, -0.1, 1.6], mala: [0, 0.85, 0.62, 1.1],
    rastro: { amassa: [[0, 0.32]], passo: 0.3, marca: 8, fundo: 0.6, po: 0.3 },
    cam: { alt: 1.45, dist: 3.8, olho: -0.18 }, som: 'bicicleta',
  },
  velejador: {
    nome: 'Carro a vela', curto: 'Carro a vela', tipo: 'terra', hud: 'velejador', comando: 'vela',
    massa: 62, piloto: 68, cm: [0, 0.36, -0.22], raio: [0.78, 0.92, 0.66], hp: 320, bate: 1.2, carga: 8,
    caixas: [[0, 0.36, 0.15, 0.06, 0.06, 1.18], [0, 0.29, VELEJ.t, 0.90, 0.05, 0.07], [0, 0.58, -0.52, 0.23, 0.16, 0.28], [0, 0.95, VELEJ.mastro[2], 0.05, 0.50, 0.05]], corpo: [0, 0.86, -0.42, 0.23, 0.20],
    contatos: apoios(0.10, VELEJ.f, VELEJ.bit, VELEJ.t),
    r: VELEJ.r, curso: 0.09, mola: 26000, amort: 1500, kap: 0.72, resist: 0.5, extra: 0.002, giro: [0.44, 0.075, 15], vgiro: 1.8, freio: 4.6, arrasto: 0.62, macio: 0.3,
    chao: { sand: 0.62, dirt: 0.9, grass: 1.0, forest: 1.5, gravel: 1, snow: 0.8, mud: 1.3 },
    vela: { area: 13, teto: 640, ica: 1.2, abre: 1.32 },
    vau: 0.36, dica: 'Vire de lado para o vento e suba a vela. De frente para o vento ela só bate; a fita no mastro mostra de onde ele vem.',
    chuta: { v: 0.62, max: 1.9, T: 0.95 }, re: 0.7,
    assento: [0, 0.355, -0.25], saida: [[1.35, 0, -0.1], [-1.35, 0, -0.1], [0, 0, -1.7], [0, 0, 2.0]], entra: [0, 0.5, -0.2, 1.9], mala: [0, 0.6, -1.05, 1.1],
    rastro: { amassa: [[1.1, 0.4], [-0.75, 0.95]], passo: 0.3, marca: 8, fundo: 0.8, po: 0.6 },
    cam: { alt: 1.35, dist: 5.6, olho: -0.05 }, som: 'velejador',
  },
  carrinho: {
    nome: 'Carrinho de mão', curto: 'Carrinho', tipo: 'terra', hud: 'carrinho', comando: 'mao',
    massa: 17, piloto: 0, cm: [0, 0.30, 0.10], raio: [0.34, 0.50, 0.32], hp: 180, bate: 1.1, carga: 12, kg: 160,
    caixas: [[0, 0.43, 0.10, 0.23, 0.12, 0.37], [0, 0.17, -0.26, 0.26, 0.15, 0.04]],
    contatos: apoios(0.06, CARRIN.eixo, 0.25, CARRIN.pe - 0.045),
    r: CARRIN.r, curso: 0.05, mola: 15000, amort: 560, kap: 0.6, resist: 2.2, extra: 0.02, giro: [0, 0, 10], vgiro: 1, freio: 5, arrasto: 0.3, macio: 0.3,
    vau: 0.42, dica: 'Pegue pelos varais e empurre. Leva 160 quilos, e quanto mais cheio, mais devagar e mais difícil de virar.',
    assento: [0, 0, 0], saida: [[0, 0, -1]], entra: [0, 0.55, -0.90, 1.35], mala: [0, 0.6, 0.20, 1.5],
    rastro: { amassa: [[0.64, 0.24]], passo: 0.22, marca: 8, fundo: 0.8, po: 0.25 },
    cam: { alt: 1.4, dist: 3.8 }, som: 'madeira',
  },
  jipe: {
    nome: 'Jipe da expedição', curto: 'Jipe', tipo: 'terra', hud: 'jipe',
    massa: 1050, piloto: 68, cm: [0, 0.50, -0.05], raio: [0.62, 1.16, 1.10], hp: 900, bate: 1, carga: 20,
    caixas: [[0, 0.78, 0.92, 0.50, 0.22, 0.53], [0, 0.62, -0.60, 0.76, 0.12, 1.02], [0.75, 0.84, -1.06, 0.03, 0.15, 0.54], [-0.75, 0.84, -1.06, 0.03, 0.15, 0.54], [0, 0.76, -1.60, 0.76, 0.24, 0.03], [0, 0.54, 1.62, 0.74, 0.08, 0.05], [0.64, 0.86, 1.02, 0.15, 0.04, 0.58], [-0.64, 0.86, 1.02, 0.15, 0.04, 0.58], [0, 1.32, 0.26, 0.68, 0.30, 0.03]], corpo: [0.36, 1.18, -0.40, 0.22, 0.26],
    contatos: apoios(JIPE.bit, JIPE.ef, JIPE.bit, JIPE.er),
    r: JIPE.r, curso: 0.24, repouso: 0.10, mola: 32000, amort: 3000, kap: 0.8, resist: 1, extra: 0, giro: [0.60, 0.10, 24], vgiro: 2.1, freio: 7.8, arrasto: 0.95, macio: 0.25,
    motor: { torque: 142, final: 4.88, marchas: [2.67, 1.56, 1.0], re: 3.55, lenta: 750, corta: 4000, sobe: 3350, desce: 1500, teto: 21, reducao: 1.45, tanque: 40, gasto: 0.0011 },
    pecas: { pneu: { n: 2, nome: 'Pneu' }, batCarro: { n: 1, nome: 'Bateria' }, vela: { n: 4, nome: 'Vela de ignição' }, correia: { n: 1, nome: 'Correia' } },
    assento: [0.36, 0.53, -0.36], saida: [[1.35, 0, -0.1], [-1.35, 0, -0.1], [0, 0, -2.5], [0, 0, 2.5]], entra: [0.72, 0.9, -0.2, 1.9], capo: [0, 0.95, 1.55, 1.9], mala: [0, 0.95, -1.75, 1.7], bocal: [0.78, 0.86, -1.2, 1.3],
    rastro: { amassa: [[1.1, 0.95], [-0.9, 0.95]], passo: 0.34, marca: 7, fundo: 0.85, po: 1 },
    vau: 0.72, farol: [[4.6, 0.25, 15, 7.5], [10.5, 0.7, 22, 11]],
    cam: { alt: 1.25, dist: 5.2, olho: -0.10 }, som: 'jipe',
  },
};
