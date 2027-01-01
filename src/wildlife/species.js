// Fauna da ilha: corpo, velocidade, sentidos, temperamento, habitat e o que rende. Velocidades em m/s, ângulos em rad.
import { BIOME as B } from '../world/world-data.js';
import { PRINT } from '../world/ground-fx.js';
import { Beast, Lizard, Turtle } from './beast.js';
import { NOVAS } from './fauna-nova.js';

export const FAUNA = {
  veado: {
    name: 'Veado-da-ilha', desc: 'Pasta em manada nas clareiras e foge ao menor barulho. Chegue agachado, por trás e contra o vento.',
    kind: Beast, model: 'veado', mind: 'presa', hp: 46, walk: 1.15, trot: 3.3, run: 10.2, acc: 11, turn: 3.4, r: 0.26, len: 0.42, h: 1.0,
    see: 38, fov: 2.55, hear: 1, smell: 1, flee: 62, range: 70, day: [5, 20.5], crop: true, slope: 0.95,
    groups: 7, herd: [3, 4], start: [120, 230], bio: { [B.MEADOW]: 1, [B.JUNGLE]: 0.45, [B.DARK]: 0.12 }, young: 0.3, casco: 1,
    loot: [['carne', 4], ['couro', 2]], print: [PRINT.HOOF, 0.055], tail: [0.12, 1.5], up: 0.14, bound: 0.17, flex: 0.2, kick: 0.34,
  },
  javali: {
    name: 'Javali', desc: 'Fuça a terra atrás de raízes. Se raspar o chão e bufar, saia da frente: a investida vem reta e pode acabar num tronco.',
    kind: Beast, model: 'javali', mind: 'javali', hp: 88, walk: 1.05, trot: 2.9, run: 8.4, acc: 9, turn: 2.6, r: 0.34, len: 0.42, h: 0.8,
    see: 17, fov: 1.7, hear: 1, smell: 1.3, flee: 46, range: 60, day: [16, 9], crop: true, slope: 0.85, dmg: 18, knock: 5.2,
    groups: 7, herd: [1, 2], start: [180, 290], bio: { [B.JUNGLE]: 0.7, [B.DARK]: 1, [B.MEADOW]: 0.15 }, young: 0.2, perigo: 150, casco: 1,
    aviso: 'Um javali vai investir. Saia da linha dele, bloqueie ou ponha um tronco no meio.', fim: 'O javali acertou em cheio.',
    loot: [['carne', 5], ['couro', 2]], print: [PRINT.HOOF, 0.05], tail: [0.3, 0.9], up: 0.05, graze: [0.35, 0.55, 0.95], stretch: 0.05, bound: 0.055, flex: 0.12,
  },
  coelho: {
    name: 'Tapiti', desc: 'Coelho do mato. Dispara em ziguezague assim que percebe alguém perto.',
    kind: Beast, model: 'coelho', mind: 'presa', hp: 12, walk: 0.9, trot: 2.2, run: 7.4, acc: 16, turn: 7, r: 0.10, len: 0.09, h: 0.24,
    see: 17, fov: 2.8, hear: 1.1, smell: 0.6, flee: 26, range: 30, day: [4.5, 21], crop: true, slope: 1, zig: 1, hop: true,
    groups: 11, herd: [2, 3], start: [55, 105], bio: { [B.MEADOW]: 1, [B.JUNGLE]: 0.35, [B.RED]: 0.15, [B.DESERT]: 0.05 }, young: 0.2,
    loot: [['carne', 1], ['couro', 1]], print: [PRINT.PAW, 0.045], tail: [0.05, 0.2], up: 0.05, graze: [0.35, 0.5, 0.9], stride: 1.9, bound: 0.52, pit: 0.24, flex: 0.30, reach: 0.85, kick: 0.5, tailRun: 0, sit: 0.75,
  },
  graxaim: {
    name: 'Graxaim', desc: 'Parente do cachorro, magro e esperto. À noite ronda acampamentos atrás de comida largada no chão.',
    kind: Beast, model: 'graxaim', mind: 'graxaim', hp: 24, walk: 1.0, trot: 2.8, run: 8.8, acc: 12, turn: 4.4, r: 0.17, len: 0.22, h: 0.5,
    see: 26, fov: 1.9, hear: 1.2, smell: 1.4, flee: 48, range: 85, day: [15, 9.5], slope: 1.05,
    groups: 7, herd: [1, 1], start: [150, 270], bio: { [B.MEADOW]: 1, [B.DESERT]: 0.7, [B.RED]: 0.7, [B.JUNGLE]: 0.15 }, caca: ['coelho'],
    loot: [['couro', 1], ['carne', 1]], print: [PRINT.PAW, 0.05], tail: [0.16, 0.8], up: 0.1, bound: 0.10, flex: 0.34, sit: 1,
  },
  cabra: {
    name: 'Cabra-da-serra', desc: 'Anda onde ninguém mais anda. Encurralada, baixa a cabeça e dá de chifre.',
    kind: Beast, model: 'cabra', mind: 'cabra', hp: 58, walk: 1.0, trot: 2.8, run: 7.6, acc: 9, turn: 3.6, r: 0.28, len: 0.34, h: 0.86,
    see: 30, fov: 2.4, hear: 1, smell: 0.9, flee: 44, range: 60, day: [5.5, 19.5], slope: 1.7, dmg: 10, knock: 4.6,
    groups: 5, herd: [3, 4], bio: { [B.SNOW]: 1, [B.VOLCANO]: 0.08, [B.RED]: 0.12 }, young: 0.25, casco: 1, chifre: [1, 0.62],
    aviso: 'A cabra está protegendo o território. Afaste-se.', fim: 'A cabrada foi forte demais.',
    loot: [['carne', 3], ['couro', 3]], print: [PRINT.HOOF, 0.05], tail: [0.12, 1.0], up: 0.1, bound: 0.10, flex: 0.18,
  },
  onca: {
    name: 'Onça-da-bruma', desc: 'Sombra de olhos amarelos na Mata Sombria. Segue em silêncio, rosna uma vez e ataca. Fogo a mantém longe.',
    kind: Beast, model: 'onca', mind: 'onca', hp: 135, walk: 1.2, trot: 3.2, run: 11.2, acc: 14, turn: 4.2, r: 0.28, len: 0.5, h: 0.8,
    see: 58, fov: 1.5, hear: 1.3, smell: 1, flee: 60, range: 150, day: [17.6, 6], slope: 1.2, dmg: 22, knock: 6,
    groups: 2, herd: [1, 1], bio: { [B.DARK]: 1, [B.JUNGLE]: 0.1 }, perigo: 330, pred: 1, caca: ['cutia', 'veado', 'capivara', 'quati'],
    aviso: 'Uma onça está à espreita. Fogo aceso a mantém longe; não dê as costas.', fim: 'A onça foi mais rápida.',
    loot: [['couro', 4], ['carne', 3]], print: [PRINT.PAW, 0.075], tail: [0.35, 0.6], up: 0.04, stretch: 0.16, bound: 0.08, flex: 0.36, tailRun: 0.25,
  },
  tartaruga: {
    name: 'Tartaruga-verde', desc: 'Sobe a praia para tomar sol e depois volta ao mar. O casco aguenta tudo; deixe ela em paz.',
    kind: Turtle, model: 'tartaruga', mind: 'tartaruga', hp: 999, walk: 0.32, trot: 0.4, run: 0.6, acc: 2, turn: 0.6, r: 0.34, len: 0.14, h: 0.3,
    see: 9, fov: 2, hear: 0.6, smell: 0, flee: 10, range: 30, day: [0, 24], slope: 0.7, safe: true,
    groups: 9, herd: [1, 1], start: [70, 190], shore: true, loot: [], print: [PRINT.DRAG, 0.2],
  },
  iguana: {
    name: 'Iguana-de-crista', desc: 'Toma sol em pedras e areia quente. Corre feito um risco quando alguém chega perto.',
    kind: Lizard, model: 'iguana', mind: 'presa', hp: 10, walk: 0.35, trot: 1.6, run: 4.8, acc: 14, turn: 6, r: 0.09, len: 0.14, h: 0.16,
    see: 9, fov: 2.6, hear: 0.6, smell: 0, flee: 14, range: 16, day: [7, 18], slope: 1.5, bask: true, stride: 2.4, reach: 1.1,
    groups: 11, herd: [1, 2], start: [60, 170], bio: { [B.BEACH]: 0.5, [B.DESERT]: 0.8, [B.RED]: 1, [B.VOLCANO]: 0.25 },
    loot: [['carne', 1]], print: [PRINT.TINY, 0.03], big: [0.9, 1.35],
  },
};
// Os novos entram sempre no fim: a ordem decide onde cada grupo nasce e o número de cada bicho nos salvamentos
for (const k in NOVAS) FAUNA[k] = { kind: Beast, ...NOVAS[k] };
for (const k in FAUNA) FAUNA[k].id = k;

// Aves e bichos pequenos: só vivem perto do jogador, mas entram no diário
export const SMALL = {
  gaivota: { name: 'Gaivota', desc: 'Onde há gaivota pousada, a água é rasa.' },
  arara: { name: 'Arara-vermelha', desc: 'Voa em par e grita alto por cima da copa.' },
  inhambu: { name: 'Inhambu', desc: 'Some no meio das folhas e levanta voo de repente. Que susto.' },
  urubu: { name: 'Urubu-rei', desc: 'Paira nas correntes quentes do vulcão e das mesas.' },
  siri: { name: 'Siri-fantasma', desc: 'Corre de lado e se enterra na areia num piscar.' },
  borboleta: { name: 'Borboleta-anil', desc: 'Aparece nas flores em dias sem chuva.' },
  morcego: { name: 'Morcego-fruteiro', desc: 'Dorme no teto das cavernas e sai em revoada quando escurece.' },
};
