// Liga cada acontecimento do jogo ao seu som. O evento só existe quando a ação deu certo, então nada soa em falso.
import { ITEMS } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { clamp, lerp, rnd } from '../utils/math.js';

const SOFTWOOD = new Set(['bananeira', 'coqueiro', 'acai', 'tamareira', 'lumina']);
const GLASS = new Set(['cristal', 'cristalG', 'obsidiana']);
// Som do material assentado na obra
const BATE = { barro: 'enxada', adobe: 'caiPedra', pedra: 'caiPedra', tijolo: 'caiPedra', cristal: 'vidro', ferro: 'chapa' };
const ORE = new Set(['ferro', 'cobre', 'enxofre', 'carvao']);
const FALL = { pedra: 'caiPedra', madeira: 'caiMadeira', metal: 'caiMetal', cristal: 'vidro', mole: 'caiMole' };
const at = (e, near, far, o) => ({ x: e.x, y: e.y ?? 0, z: e.z, near, far, ...o });
// Sons presos ao corpo do personagem
const me = (A, h = 1.4, o) => {
  const p = A.g.player.ctrl.pos;
  return { x: p.x, y: p.y + h, z: p.z, near: 2.6, far: 50, ...o };
};

// O que acontece com um veículo: bate é o som de pancada do material dele
const VEICULO = {
  chute: (e, A) => A.play('passo_terra', at(e, 2.4, 40, { v: 1.1, delay: 0.2 })),
  decola: (e, A) => A.play('velaEnche', at(e, 4, 90, { v: 0.55, rate: 1.1 })),
  fole: (e, A) => A.play('sopra', at(e, 2.2, 34, { v: 0.8, rate: 1.35, dr: 0.06, cd: 0.4 })),
  estol: (e, A) => A.play('velaEnche', at(e, 4, 90, { v: 0.8, rate: 0.72, cd: 0.8 })),
  pouso: (e, A, bate) => A.play(e.v2 > 3 ? bate : e.v?.E.tipo === 'ar' && !e.v.E.motor ? 'tralha' : 'cambio', at(e, 3, 80, { v: clamp(0.2 + e.v2 * 0.09, 0.2, 0.9), rate: 1.1 })),
  marcha: (e, A) => A.play('cambio', at(e, 2.4, 40, { v: 0.7 })),
  liga: (e, A) => A.play(e.v.E.pega || 'jipePega', at(e, 5, 160, { pri: 2, wait: 0.5 })),
  apaga: (e, A) => A.play('jipePara', at(e, 4, 120, { rate: e.v.E.som === 'jipe' ? 1 : 1.5 })),
  quebra: (e, A, bate) => {
    A.play('quebrou', at(e, 3, 70));
    A.play(bate, at(e, 5, 130, { v: 0.8, rate: 0.85 }));
  },
  batida: (e, A, bate) => {
    if (e.mole) A.play('impactoP', at(e, 4, 90, { v: 1.1 }));
    A.play(bate, at(e, 5, 160, { v: clamp(0.25 + e.f * 0.085, 0.3, 1.3) * (e.mole ? 0.5 : 1), pri: 2, cd: 0.2 }));
  },
  farol: (e, A) => A.play('trinco', at(e, 1.8, 20, { v: 0.7, rate: 1.5 })),
  buzina: (e, A) => A.play('jipeBuzina', at(e, 8, 320, { cd: 0.5, wait: 0.3 })),
  campainha: (e, A) => A.play('campainha', at(e, 5, 170, { cd: 0.25, wait: 0.3 })),
  salto: (e, A) => {
    A.play('roupa', at(e, 2.4, 30, { v: 1.2 }));
    A.play('tabua', at(e, 2.6, 46, { v: 0.45, rate: 1.25 }));
  },
  vela: (e, A) => A.play('icaVela', at(e, 4, 90, { v: e.on ? 1 : 0.75, rate: e.on ? 1 : 0.86, wait: 0.4 })),
  encheu: (e, A) => A.play('velaEnche', at(e, 5, 130, { v: 0.35 + 0.75 * e.f, cd: 0.8 })),
  cambo: (e, A) => {
    A.play('velaEnche', at(e, 5, 130, { v: 0.4 + 0.7 * e.f, rate: 1.18, cd: 0.6 }));
    A.play('tabua', at(e, 4, 80, { v: 0.5 + 0.5 * e.f, rate: 0.8, delay: 0.22 }));
  },
  despeja: (e, A) => {
    A.play('caiMadeira', at(e, 3.4, 80, { v: 0.9 }));
    A.play('madeiraBate', at(e, 3.4, 80, { v: 0.5, rate: 1.1, delay: 0.12 }));
  },
  desvira: (e, A, bate) => A.play(bate, at(e, 4, 90, { v: 0.6, delay: 0.25 })),
  peca: (e, A) => A.play('instala', at(e, 3, 50, { wait: 0.4 })),
  conserta: (e, A) => A.play('conserta', at(e, 4, 110, { wait: 0.4 })),
  abastece: (e, A) => A.play('encher', at(e, 2.4, 36, { rate: 0.85, wait: 0.4 })),
  agua: (e, A) => A.play('mergulho', at(e, 4, 90, { v: 0.4 + 0.6 * e.f, cd: 0.4 })),
  remada: (e, A) => A.play('remada', at(e, 3, 60, { v: 0.4 + 0.6 * e.f, dr: 0.07 })),
  ancora: (e, A) => A.play('ancora', at(e, 4, 100, { v: e.on ? 1 : 0.7, rate: e.on ? 1 : 1.12, wait: 0.4 })),
  empurra: (e, A) => {
    A.play('arrasta', at(e, 3.4, 70, { v: 1.1 }));
    A.play('tabua', at(e, 3, 50, { v: 0.4, rate: 0.8, delay: 0.1 }));
  },
  recorde: (e, A) => A.play('ui_ok', { bus: 'ui', wait: 0.4 }),
  posto: (e, A, bate) => A.play(bate, at(e, 3, 60, { v: 0.45, rate: 1.15 })),
  achou: (e, A) => A.play('ui_aviso', { bus: 'ui', wait: 0.4 }),
  reboca: (e, A) => A.play('arrasta', at(e, 4, 80, { v: 1.2, wait: 0.4 })),
};
const BEAST = {
  veado: { alarm: 'veadoAlarme', flee: ['veadoAlarme', 0.5], hurt: 'veadoDor', die: ['veadoDor', 1, 0.86], eat: 'pasta', drink: 'lambe', threat: 'veadoAlarme', charge: 'veadoAlarme', swipe: 'vento2' },
  javali: { alarm: 'javali', flee: ['javaliGrita', 0.4], threat: 'javali', growl: 'javali', charge: 'javaliBufa', hurt: 'javaliGrita', die: ['javaliGrita', 1, 0.84], eat: 'javali', drink: 'lambe', swipe: 'javaliBufa', pounce: 'javaliBufa' },
  coelho: { alarm: 'coelhoBate', flee: ['coelhoBate', 0.4], hurt: 'coelho', die: ['coelho', 1, 0.9], eat: ['pasta', 0.6, 1.3], drink: 'lambe' },
  graxaim: { alarm: 'graxaimLate', flee: ['graxaimGane', 0.5], threat: 'graxaimRosna', growl: 'graxaimRosna', stalk: null, steal: 'graxaimLate', hurt: 'graxaimGane', die: ['graxaimGane', 1, 0.82], eat: 'mastiga', drink: 'lambe', swipe: 'graxaimRosna', pounce: 'graxaimLate', charge: 'graxaimLate' },
  cabra: { alarm: 'cabra', flee: ['cabra', 0.8, 1.08], hurt: ['cabra', 1.3, 1.16], die: ['cabra', 1.2, 0.84], eat: 'pasta', drink: 'lambe', threat: 'cabra', charge: ['cabra', 1.2, 0.95] },
  onca: { alarm: 'oncaRosna', growl: 'oncaRosna', threat: 'oncaRosna', stalk: ['oncaRosna', 0.35, 0.86], swipe: ['oncaEsturra', 0.8, 1.12], pounce: 'oncaEsturra', charge: 'oncaEsturra', hurt: ['oncaEsturra', 0.7, 1.2], die: ['oncaRosna', 1, 0.78], flee: ['oncaRosna', 0.6, 1.1], eat: 'mastiga', drink: 'lambe' },
  tartaruga: { alarm: 'tartaruga', tuck: 'tartaruga', landed: 'casca', hurt: 'casca', die: 'tartaruga', eat: 'pasta', drink: 'lambe', flee: null },
  // Bichos novos
  cavalo: { alarm: 'relincho', flee: ['relincho', 0.8, 1.05], hurt: ['relincho', 1.2, 1.18], die: ['relincho', 1.1, 0.8], eat: 'pasta', drink: 'lambe', feliz: ['bufa', 1, 1] },
  guara: { alarm: 'guaraLate', flee: ['guaraLate', 0.5], hurt: ['graxaimGane', 1, 0.86], die: ['graxaimGane', 1, 0.72], eat: 'mastiga', drink: 'lambe', pounce: 'guaraLate' },
  tamandua: { alarm: 'bufa', flee: ['bufa', 0.6, 1.2], growl: ['ursoRonca', 0.7, 1.45], swipe: ['vento1', 1.3], hurt: ['ursoRonca', 1, 1.6], die: ['ursoRonca', 0.9, 1.2], eat: 'lambe', drink: 'lambe' },
  bufalo: { alarm: 'mugido', flee: ['mugido', 0.7, 1.1], threat: ['bufa', 1.4, 0.7], growl: 'mugido', charge: ['mugido', 1.3, 0.84], hurt: ['mugido', 1.2, 1.2], die: ['mugido', 1.2, 0.74], eat: 'pasta', drink: 'lambe' },
  anta: { alarm: 'antaAssobia', flee: ['antaAssobia', 0.8, 1.06], hurt: ['antaAssobia', 1.3, 1.2], die: ['antaAssobia', 1, 0.8], eat: 'pasta', drink: 'lambe', mergulha: ['mergulho', 0.5] },
  quati: { alarm: 'quatiChia', flee: ['quatiChia', 0.7, 1.1], steal: 'quatiChia', hurt: ['quatiChia', 1.3, 1.25], die: ['quatiChia', 1, 0.8], eat: 'mastiga', drink: 'lambe', feliz: ['quatiChia', 0.8, 0.9] },
  cutia: { alarm: 'coelhoBate', flee: ['quatiChia', 0.5, 1.35], hurt: ['coelho', 1, 0.86], die: ['coelho', 1, 0.76], eat: ['mastiga', 0.6, 1.3], drink: 'lambe' },
  capivara: { alarm: 'capivaraLate', flee: ['capivaraLate', 0.8, 1.06], hurt: ['capivaraLate', 1.3, 1.24], die: ['capivaraLate', 1, 0.74], eat: 'pasta', drink: 'lambe', mergulha: ['mergulho', 0.4, 1.1], feliz: ['capivaraLate', 0.5, 1.35] },
  macaco: { alarm: 'macacoGrita', flee: ['macacoGrita', 0.8, 1.08], steal: 'macacoGrita', hurt: ['macacoGrita', 1.3, 1.2], die: ['macacoGrita', 1, 0.8], eat: 'mastiga', drink: 'lambe', feliz: ['macacoGrita', 0.6, 0.9] },
  urso: { alarm: ['ursoRonca', 0.6], flee: ['ursoRonca', 0.6, 1.1], growl: 'ursoRonca', threat: 'ursoRonca', swipe: ['ursoRonca', 0.8, 1.18], pounce: 'ursoRonca', hurt: ['ursoRonca', 1.1, 1.24], die: ['ursoRonca', 1.1, 0.74], eat: 'mastiga', drink: 'lambe' },
  lobo: { alarm: ['graxaimLate', 1, 0.72], growl: ['graxaimRosna', 1.2, 0.76], stalk: ['loboUiva', 0.9], swipe: ['graxaimRosna', 1.1, 0.9], pounce: ['graxaimLate', 1.2, 0.68], hurt: ['graxaimGane', 1, 0.74], die: ['graxaimGane', 1, 0.62], flee: ['graxaimGane', 0.6, 0.8], eat: 'mastiga', drink: 'lambe', feliz: ['graxaimLate', 0.8, 0.8] },
  raposa: { alarm: ['graxaimLate', 0.8, 1.2], flee: ['graxaimGane', 0.5, 1.15], steal: ['graxaimLate', 0.8, 1.2], hurt: ['graxaimGane', 1, 1.12], die: ['graxaimGane', 1, 0.95], eat: 'mastiga', drink: 'lambe', pounce: ['graxaimLate', 0.8, 1.2], feliz: ['graxaimGane', 0.5, 1.3] },
  lebre: { alarm: 'coelhoBate', flee: ['coelhoBate', 0.4], hurt: ['coelho', 1, 0.9], die: ['coelho', 1, 0.8], eat: ['pasta', 0.6, 1.2], drink: 'lambe' },
  leopardo: { alarm: ['oncaRosna', 0.8, 1.16], growl: ['oncaRosna', 0.9, 1.16], stalk: ['oncaRosna', 0.3, 1], swipe: ['oncaEsturra', 0.7, 1.3], pounce: ['oncaEsturra', 0.9, 1.2], hurt: ['oncaEsturra', 0.7, 1.35], die: ['oncaRosna', 1, 0.9], flee: ['oncaRosna', 0.6, 1.2], eat: 'mastiga', drink: 'lambe' },
  lhama: { alarm: 'lhamaGeme', flee: ['lhamaGeme', 0.8, 1.12], hurt: ['lhamaGeme', 1.3, 1.3], die: ['lhamaGeme', 1.1, 0.8], eat: 'pasta', drink: 'lambe', cospe: ['vento1', 1.4, 1.4], feliz: ['lhamaGeme', 0.7, 0.92] },
  camelo: { alarm: 'cameloRonca', flee: ['cameloRonca', 0.8, 1.1], hurt: ['cameloRonca', 1.2, 1.2], die: ['cameloRonca', 1.1, 0.78], eat: 'pasta', drink: 'lambe', feliz: ['bufa', 1, 0.86] },
  feneco: { alarm: ['graxaimLate', 0.6, 1.5], flee: ['graxaimGane', 0.4, 1.4], steal: ['graxaimLate', 0.6, 1.5], hurt: ['graxaimGane', 0.8, 1.45], die: ['graxaimGane', 0.8, 1.2], eat: ['mastiga', 0.6, 1.3], drink: 'lambe', feliz: ['graxaimGane', 0.4, 1.6] },
  tatu: { alarm: ['quatiChia', 0.4, 0.8], flee: null, tuck: 'casca', abre: ['casca', 0.4, 1.3], hurt: 'casca', die: ['quatiChia', 0.6, 0.7], eat: ['mastiga', 0.6, 1.2], drink: 'lambe' },
  sucuarana: { alarm: ['oncaRosna', 0.8, 1.1], growl: ['oncaRosna', 0.9, 1.1], stalk: ['oncaRosna', 0.3, 0.95], swipe: ['oncaEsturra', 0.7, 1.24], pounce: ['oncaEsturra', 0.9, 1.16], hurt: ['oncaEsturra', 0.7, 1.3], die: ['oncaRosna', 1, 0.86], flee: ['oncaRosna', 0.6, 1.16], eat: 'mastiga', drink: 'lambe' },
  cervo: { alarm: 'cervoBrama', flee: ['cervoBrama', 0.6, 1.1], hurt: ['veadoDor', 1, 0.84], die: ['cervoBrama', 1, 0.78], eat: 'pasta', drink: 'lambe' },
  iguana: { alarm: 'chiado', threat: 'chiado', growl: 'chiado', swipe: ['vento1', 1.4], hurt: 'chiado', die: ['chiado', 0.8, 0.8], flee: ['folhagem', 0.4, 1.3], eat: ['pasta', 0.6, 1.2], drink: 'lambe' },
};
const VOICE = { cavalo: [9, 210], bufalo: [8, 170], urso: [9, 190], lobo: [8, 230], anta: [7, 150], camelo: [7, 150], lhama: [6, 130], cervo: [7, 180], macaco: [7, 160], leopardo: [8, 170], sucuarana: [8, 170], tatu: [2.5, 40], feneco: [3, 70], lebre: [3, 60], cutia: [3, 60], onca: [9, 190], javali: [5, 120], veado: [5, 120], graxaim: [5, 130], cabra: [6, 140], coelho: [3, 60], tartaruga: [2.5, 40], iguana: [2.5, 40] };
const BIRD = {
  gaivota: { call: 'gaivota', alarm: 'gaivota', wing: 'asa', die: 'gaivota' },
  arara: { call: 'arara', alarm: 'arara', wing: 'asa', die: 'arara' },
  inhambu: { call: 'inhambu', alarm: 'asaRapida', wing: 'asa', die: 'asa' },
  urubu: { call: 'urubu', alarm: 'urubu', wing: 'asaGrande', die: 'asa' },
  siri: { run: 'siri', dig: 'siri', die: 'caiMole' },
};
// Fundo contínuo de cada trecho da abertura
const FILM = {
  cabine: { cabine: 1 },
  explode: { cabine: 0.9, motorFogo: 1 },
  estouro: { motorFogo: 1.1 },
  panico: { cabine: 1, motorFogo: 0.6, panico: 0.7 },
  cockpit: { cockpit: 1, alarme: 0.6, motorFogo: 0.2 },
  terreno: { cockpit: 1, terreno: 0.9, motorFogo: 0.2 },
  cabine2: { cabine: 1.1, motorFogo: 0.7, panico: 1 },
  gritos: { cabine: 1.2, motorFogo: 0.8, panico: 1.25, respira: 0.9 },
  queda: { motorFogo: 0.55 },
  fora: { motorFogo: 0.8 },
  mergulho: { motorFogo: 0.35 },
  dentro: { cabine: 1.4, motorFogo: 0.9, panico: 1.3, respira: 0.8, terreno: 0.25 },
  batida2: {},
  agua: { submerso: 0.7 },
};
// Uma vez só, quando a deixa chega: [som, opções]
const DEIXA = {
  clarao: [['turbulencia'], ['clarao', { v: 0.6 }]],
  estilhaco: [['estilhaco']],
  explode: [['motorExplode'], ['turbulencia', { v: 0.9, delay: 0.5 }], ['gritos', { i: 0, v: 0.35, delay: 0.7 }]],
  estouro: [['aviaoFora', { v: 0.75, dr: 0 }]],
  explode2: [['asaExplode'], ['motorExplode', { v: 0.45, rate: 1.1, cd: 0, delay: 0.35 }]],
  surto: [['motorSurto', { cd: 0 }]],
  chapa: [['capoVoa', { cd: 0 }]],
  trinca: [['trinca'], ['turbulencia', { v: 0.8, delay: 0.1, cd: 0 }]],
  panico: [['turbulencia', { v: 0.8, delay: 0.4 }]],
  sino: [['sinal', { v: 0.9, dr: 0 }]],
  mascaras: [['mascaras']],
  fecha: [['fechaNote']],
  guarda: [['guarda']],
  cockpit: [['turbulencia', { v: 0.8, delay: 1.2 }], ['turbulencia', { v: 0.9, delay: 5.6, cd: 0 }]],
  gritos: [['gritos', { i: 1, v: 0.9 }], ['turbulencia', { v: 1, delay: 0.8 }]],
  queda: [['aviaoFora', { v: 0.8, dr: 0, cd: 0 }]],
  fora: [['aviaoFora', { dr: 0 }]],
  rasga: [['rasga', { i: 0 }]],
  rasga2: [['rasga', { i: 1, v: 1.1 }]],
  mergulho: [['despenca', { dr: 0 }]],
  dentro: [['gritos', { i: 2 }]],
  batida: [['queda', { i: 0 }]],
  batida2: [['queda', { i: 1 }]],
  agua: [['aguaInvade']],
  praia: [['zumbido', { dr: 0 }]],
};
const FALAS = new Set([...Object.values(DEIXA).flat().map((d) => d[0]), 'mascaraPoe', 'cinto', 'tecla']);
FALAS.delete('zumbido');
// Sons do cenário na cena final e na luneta continuam vindo do mundo real

export const SOUNDS = {
  // ---- Corpo ----
  jump: (e, A) => {
    A.play('roupa', me(A, 1, { v: 1.2 }));
    A.play('passo_' + (e.surface === 'water' ? 'raso' : 'terra'), me(A, 0, { v: 0.6, rate: 1.1 }));
    if (Math.random() < 0.6) A.play('esforco', me(A, 1.5, { v: 0.6, rate: 1.06 }));
  },
  climb: (e, A) => {
    A.play('escalar', me(A, 1.1, { v: 1 }));
    if (!e.leve) A.play('esforco', me(A, 1.5, { v: 0.9, delay: 0.12 }));
  },
  trepa: (e, A) => {
    A.play('escalar', me(A, 1.2, { v: 0.9 }));
    A.play('roupa', me(A, 0.8, { v: 1.2 }));
  },
  // Cada vez que uma mão agarra de novo: casca no tronco, madeira na escada, corda que range na de corda
  agarra: (e, A) => {
    if (e.k === 'tronco') {
      A.play('casca', me(A, 1.4, { v: 0.42, rate: 0.8, dr: 0.12 }));
      if (Math.random() < 0.3 && !e.desce) A.play('esforco', me(A, 1.5, { v: 0.45, cd: 1.6 }));
    } else {
      A.play('passo_madeira', me(A, 0.6, { v: e.k === 'corda' ? 0.5 : 0.8, rate: 1.25, dr: 0.09 }));
      if (e.k === 'corda' && Math.random() < 0.5) A.play('puxa', me(A, 1.4, { v: 0.3, rate: 0.6 }));
    }
  },
  raspa: (e, A) => A.play('rolar', me(A, 0.8, { v: 0.6, rate: 1.3, cd: 0.14 })),
  dodge: (e, A) => {
    A.play('rolar', me(A, 0.4));
    A.play('vento1', me(A, 1, { v: 0.8 }));
  },
  evade: (e, A) => A.play('vento2', me(A, 1.2, { v: 0.8, rate: 1.1 })),
  splash: (e, A) => {
    A.play(e.v > 4 ? 'mergulho' : 'respingo', at(e, 5, 130, { v: clamp(0.4 + e.v / 9, 0.4, 1.25), pri: 2 }));
  },
  camUnder: (e, A) => {
    if (A.g.cine) return;
    A.play(e.on ? 'bolhas' : 'emerge', { v: e.on ? 0.9 : 0.7, cd: 0.5 });
  },
  sit: (e, A) => A.play('roupa', me(A, 0.6, { v: 1.3 })),
  stand: (e, A) => A.play('roupa', me(A, 0.6, { v: 1.3 })),
  sleep: (e, A) => A.play('suspiro', me(A, 0.4, { v: 0.9, delay: 0.5, wait: 1 })),
  wake: (e, A) => e.why !== 'morte' && A.play(e.why === 'manhã' ? 'suspiro' : 'engasgo', me(A, 0.8, { v: 0.7, wait: 1 })),
  hurt: (e, A) => {
    const n = e.n || 0;
    if (/afog|ar/i.test(e.cause || '') && A.under) return A.play('bolhas', { v: 1, cd: 0.8 });
    if (/calor|lava|fogo|queim|brasa/i.test(e.cause || '')) A.play('apaga', me(A, 0.8, { v: 0.35, rate: 1.4, cd: 0.6 }));
    if (/veneno/i.test(e.cause || '')) return A.play('tosse', me(A, 1.5, { v: 1, cd: 1.5, pri: 2, wait: 0.4 }));
    if (/frio/i.test(e.cause || '')) return A.play('tremeFrio', me(A, 1.5, { v: 1, cd: 2 }));
    if (n >= 1) A.play(n > 24 ? 'dorForte' : 'dor', me(A, 1.5, { v: clamp(0.55 + n / 26, 0.55, 1.15), cd: 0.45, pri: 3 }));
  },
  gasp: (e, A) => A.play('engasgo', me(A, 1.5, { pri: 3, wait: 0.5 })),
  noStamina: (e, A) => A.play('folego', me(A, 1.5, { v: 1.4, cd: 1.6, wait: 0.5 })),
  die: (e, A) => A.play('morre', { v: 0.9, pri: 3, wait: 1, delay: 0.1 }),
  revive: (e, A) => A.play('suspiro', me(A, 1.2, { v: 1, wait: 2 })),
  eat: (e, A) => A.play('mastiga', me(A, 1.5, { v: 0.9, pri: 2 })),
  drink: (e, A) => A.play('gole', me(A, 1.5, { v: 0.95, pri: 2 })),
  heal: (e, A) => e.item && A.play(e.item === 'bandagem' ? 'costura' : 'gole', me(A, 1.1, { v: 0.9 })),
  wearOn: (e, A) => A.play('costura', me(A, 1.3, { v: 0.7, rate: 1.15 })),
  broke: (e, A) => A.play('quebrou', me(A, 1.1, { pri: 3 })),

  // ---- Ferramentas, madeira e pedra ----
  swing: (e, A) => {
    A.play(e.heavy ? 'vento2' : 'vento1', me(A, 1.3, { v: e.heavy ? 1.1 : 0.9, rate: e.kind === 'hand' ? 1.18 : 1 }));
    if (Math.random() < (e.heavy ? 0.85 : 0.28)) A.play('esforco', me(A, 1.5, { v: e.heavy ? 1.1 : 0.65, cd: 0.5 }));
  },
  arrowNock: (e, A) => A.play('pega', me(A, 1.2, { v: 0.4, rate: 1.4, delay: 0.16 })),
  bowDraw: (e, A) => A.play('arcoPuxa', me(A, 1.2, { v: 0.95, pri: 2 })),
  arrowLoose: (e, A) => A.play('arcoSolta', me(A, 1.2, { v: lerp(0.75, 1.15, e.k), rate: lerp(0.92, 1.06, e.k), pri: 3 })),
  arrowHit: (e, A) => {
    if (e.mat === 'agua') return A.play('respingo', at(e, 4, 70, { v: 0.6, rate: 1.25 }));
    if (e.mat === 'carne') return A.play('flechaCrava', at(e, 5, 90, { v: 0.6, rate: 0.8, pri: 3 }));
    const n = { metal: 'tine', pedra: 'picaretaPedra', gelo: 'gelo', ice: 'gelo', cristal: 'vidro', concreto: 'picaretaPedra' }[e.mat] || 'flechaCrava';
    A.play(n, at(e, 5, 90, { v: n === 'flechaCrava' ? 1 : 0.5, rate: n === 'flechaCrava' ? (e.mat === 'terra' ? 0.86 : 1.04) : 1.3, pri: 2 }));
  },
  arrowBreak: (e, A) => A.play('racha', at(e, 4, 60, { v: 0.5, rate: 1.5, delay: 0.03 })),
  chop: (e, A) => {
    const soft = e.soft || SOFTWOOD.has(e.k);
    A.play(soft ? 'cortaMole' : 'machado', at(e, 4, 150, { rate: e.log ? 0.94 : e.big ? 0.9 : 1.04, pri: 2 }));
    if (e.left < 0.3 && !soft) A.play('racha', at(e, 4, 120, { v: lerp(0.9, 0.35, e.left / 0.3), delay: 0.06, rate: e.big ? 0.86 : 1.05 }));
  },
  treeShake: (e, A) => A.play('folhagem', at({ ...e, y: e.y + 3 }, 5, 70, { v: 0.9 })),
  treeFall: (e, A) => {
    A.play(e.big ? 'tombaG' : 'tombaP', at(e, 11, 300, { pri: 3, wait: 0.6, rate: clamp(1.18 - e.h / 90, 0.78, 1.15) }));
    A.play('folhagem', at({ ...e, y: e.y + 6 }, 9, 120, { v: 1.2, delay: 0.7 }));
  },
  treeImpact: (e, A) => {
    const k = clamp(0.55 + Math.sqrt(e.e || 0) * 0.02, 0.55, 1.15);
    A.play(e.big ? 'impactoG' : 'impactoP', at(e, 13, 380, { v: k, pri: 3, wait: 0.4 }));
  },
  crownCut: (e, A) => A.play('copaCai', at(e, 6, 120, { v: e.rest ? 0.8 : 1, pri: 2, wait: 0.4 })),
  logCut: (e, A) => A.play('tora', at(e, 5, 130, { rate: clamp(1.2 - e.r * 0.9, 0.75, 1.2), pri: 2 })),
  mine: (e, A) => {
    if (e.hard) return A.play('tine', at(e, 4, 120, { v: 0.8, pri: 2 }));
    const g = GLASS.has(e.mat), n = g ? 'vidro' : e.mat === 'gelo' || e.mat === 'ice' ? 'gelo' : ORE.has(e.mat) ? 'minerio' : 'picaretaPedra';
    A.play(n === 'picaretaPedra' && A.g.held?.id === 'picaretaF' ? 'picaretaFerro' : n, at(e, 4, 150, { v: g ? 0.8 : 1, rate: e.mat === 'arenito' ? 0.9 : e.mat === 'basalto' ? 0.94 : 1, pri: 2 }));
    if (e.crack) A.play(g ? 'vidro' : 'caiPedra', at(e, 4, 90, { v: 0.55, delay: 0.09, rate: 0.9 }));
  },
  rockBreak: (e, A) => {
    const g = GLASS.has(e.mat) || GLASS.has(e.id);
    A.play(g ? 'quebraCristal' : 'quebraPedra', at(e, 7, 220, { rate: e.big ? 0.86 : 1.06, pri: 3, wait: 0.4 }));
    if (ORE.has(e.id)) A.play('minerio', at(e, 5, 120, { v: 0.8, delay: 0.1 }));
  },
  clank: (e, A) => {
    const n = { ice: 'gelo', gelo: 'gelo', madeira: 'machado', metal: 'tine', cristal: 'vidro' }[e.mat] || 'picaretaPedra';
    A.play(n, at(e, 4, 120, { v: 0.75, pri: 2 }));
  },
  arromba: (e, A) => {
    A.play(e.mat === 'metal' ? 'tine' : 'machado', at(e, 5, 150, { v: 1, rate: 0.72, pri: 2 }));
    A.play('chapa', at(e, 5, 130, { v: e.fim ? 1.2 : 0.7, rate: e.fim ? 0.8 : 1.1, delay: 0.03, pri: 2 }));
    if (e.fim) A.play('caiMetal', at(e, 6, 150, { v: 1.2, rate: 0.7, delay: 0.62, pri: 3 }));
  },
  cadeado: (e, A) => {
    A.play('tine', at(e, 4, 120, { v: 0.9, rate: 1.25, pri: 2 }));
    if (e.fim) A.play('trinco', at(e, 4, 90, { v: 1.2, rate: 0.8, delay: 0.05, pri: 2 }));
  },
  impact: (e, A) => {
    const k = clamp(Math.sqrt(e.F || 0) / 16, 0, 1.3), big = e.kind === 'log' || e.kind === 'tree';
    if (k < 0.12) return;
    A.play(FALL[e.a] || 'caiMole', at(e, big ? 6 : 2.6, big ? 160 : 45, { v: k, rate: big ? 0.72 : 1, cd: 0.07 }));
  },
  objSplash: (e, A) => A.play(e.k > 1.2 ? 'mergulho' : e.k > 0.06 ? 'respingo' : 'gota', at(e, 3.5, 90, { v: clamp(0.35 + e.k, 0.35, 1.1), rate: e.k > 0.4 ? 0.9 : 1.2 })),

  // ---- Coleta e itens ----
  harvest: (e, A) => {
    const n = { galho: 'pega', pedra: 'pega', concha: 'pega', casca: 'racha', folhas: 'folhagem', fibra: 'arranca' }[e.k] || 'arranca';
    A.play(n, at(e, 3, 40, { v: n === 'racha' ? 0.5 : 1 }));
  },
  gain: (e, A) => {
    const s = ITEMS[e.id]?.snd;
    A.play(s === 'metal' ? 'pegaMetal' : 'pega', { v: 0.75, cd: 0.13, delay: 0.05 });
    if (e.first) A.play('ui_aviso', { bus: 'ui', delay: 0.16, wait: 0.5 });
  },
  boxOpen: (e, A) => A.play(e.kind === 'pedra' ? 'arrasta' : e.kind || 'dobradica', at(e, 3, 50, { pri: 2, wait: 0.4 })),
  loot: (e, A) => A.play('pega', { v: 0.8, cd: 0.1 }),
  note: (e, A) => A.play('ui_pagina', { bus: 'ui', wait: 0.4 }),
  readNote: (e, A) => A.play('papel', { v: 0.8, wait: 0.4 }),
  select: (e, A) => A.play('ui_toque', { bus: 'ui', v: 0.55, rate: 0.9 }),
  watchPage: (e, A) => A.play('ui_toque', { bus: 'ui', v: 0.6, rate: 1.5 }),

  // ---- Criar e construir ----
  craftStart: (e, A) => A.play('trabalho', me(A, 1, { v: 1, wait: 0.4 })),
  craft: (e, A) => A.play('ui_criar', { bus: 'ui', wait: 0.4 }),
  craftFail: (e, A) => A.play('ui_nao', { bus: 'ui' }),
  buildMode: (e, A) => A.play(e.k ? 'ui_abrir' : 'ui_fechar', { bus: 'ui' }),
  buildDeny: (e, A) => A.play('ui_nao', { bus: 'ui', cd: 0.3 }),
  encaixou: (e, A) => A.play('ui_toque', { bus: 'ui', v: 0.6, rate: 1.7, cd: 0.07 }),
  built: (e, A) => {
    if (e.prega) return void A.play('montar', at(e, 3.5, 60, { v: 0.6, rate: 1.35, wait: 0.4 }));
    // Peça de casa: duas marteladas no ritmo da mão, com o som do material
    if (e.mat) {
      // Obra rápida: uma batida por peça, sem encobrir a seguinte
      if (e.rapido) return void A.play(BATE[e.mat] || 'martelo', at(e, 4, 110, { v: 0.62, cd: 0.1, wait: 0.3 }));
      A.play('montar', at(e, 5, 110, { pri: 2, wait: 0.4, v: 0.8, rate: { palha: 1.25, bambu: 1.12, barro: 0.9, tora: 0.85, adobe: 0.86, pedra: 0.82, tijolo: 0.94, cristal: 1.3, ferro: 0.92 }[e.mat] || 1 }));
      return void A.play(BATE[e.mat] || 'martelo', at(e, 4, 130, { v: 0.8, wait: 0.5 }));
    }
    A.play('montar', at(e, 5, 110, { pri: 2, wait: 0.4 }));
    if (!['fogueira', 'cama'].includes(e.k)) for (let i = 0; i < 3; i++) A.play('martelo', at(e, 4, 130, { delay: 0.35 + i * 0.24, v: 0.75, cd: 0, wait: 0.5 }));
  },
  casaPronta: (e, A) => A.play('ui_criar', { bus: 'ui', wait: 0.4 }),
  porta: (e, A) => {
    A.play('dobradica', at(e, 2.4, 40, { v: 0.9, rate: e.mat === 'ferro' ? 0.8 : e.mat === 'palha' || e.mat === 'bambu' ? 1.3 : 1 }));
    A.play('trinco', at(e, 2, 34, { v: 0.8, delay: e.on ? 0 : 0.42 }));
  },
  // ---- Veículos ----
  veic: (e, A) => VEICULO[e.nome]?.(e, A, e.v?.E.motor ? 'metalBate' : 'madeiraBate'),
  monta: (e, A) => {
    A.play('roupa', me(A, 0.8, { v: 1.4 }));
    A.play(e.v.E.motor ? 'cambio' : 'tabua', me(A, 0.4, { v: 0.6, delay: 0.32 }));
  },
  desmonta: (e, A) => A.play(e.cai ? 'tombo' : 'roupa', me(A, 0.6, { v: 1.3 })),
  veiculoPronto: (e, A) => A.play('ui_criar', { bus: 'ui', wait: 0.4 }),
  dismantle: (e, A) => A.play('desmonta', at(e, 5, 110, { wait: 0.4 })),
  repair: (e, A) => A.play('conserta', at(e, 4, 110, { wait: 0.4 })),
  collapse: (e, A) => A.play('desaba', at(e, 7, 200, { pri: 2, wait: 0.5 })),
  broca: (e, A) => A.play('broca', at(e, 2.2, 26, { v: 0.9, cd: 0 })),
  faisca: (e, A) => A.play('faisca', at(e, 2.6, 40, { cd: 0 })),
  sopra: (e, A) => A.play('sopra', me(A, 0.7, { v: 0.9 })),
  isqueiro: (e, A) => A.play('isqueiro', at(e, 1.8, 20)),
  fuel: (e, A) => A.play('lenha', at(e, 3, 50, { v: 0.9 })),
  fireOn: (e, A) => A.play('acende', at(e, 3.5, 60, { pri: 2, wait: 0.4 })),
  fireOff: (e, A) => A.play('apaga', at(e, 3, 50, { v: 0.8, wait: 0.4 })),
  torchOn: (e, A) => A.play(e.kind === 'flare' ? 'sinalizador' : 'acende', me(A, 1.6, { v: e.kind === 'flare' ? 1 : 0.7, rate: e.kind === 'flare' ? 1 : 1.25, wait: 0.4 })),
  torchOff: (e, A) => A.play('apaga', me(A, 1.6, { v: e.wet ? 0.8 : 0.35, rate: 1.3 })),

  // ---- Roça e pesca ----
  dig: (e, A) => {
    A.play('enxada', at(e, 3.5, 60, { pri: 2, v: e.pow ? 1 : 0.6, rate: { barro: 0.84, areia: 1.18, pedra: 1.06 }[e.k] || 0.95 }));
    A.play({ barro: 'passo_lama', areia: 'passo_areia', pedra: 'passo_cascalho' }[e.k] || 'passo_terra', at(e, 3, 40, { v: 1.6, delay: e.pow ? 0.5 : 0.12, rate: 0.8 }));
  },
  till: (e, A) => A.play('enxada', at(e, 3.5, 60, { pri: 2 })),
  sow: (e, A) => A.play('planta', at(e, 3, 40)),
  water: (e, A) => A.play('rega', at(e, 3, 50, { wait: 0.4 })),
  fill: (e, A) => A.play('encher', at(e, 3, 45, { wait: 0.4 })),
  cropHarvest: (e, A) => A.play('arranca', at(e, 3, 45, { v: 1.1 })),
  biruta: (e, A) => A.play('ui_aviso', { bus: 'ui', wait: 0.4 }),
  cropReady: (e, A) => e.p && A.play('ui_aviso', { bus: 'ui', cd: 1 }),
  cropDead: (e, A) => e.p?.x !== undefined && A.play('folhagem', at(e.p, 2.5, 30, { v: 0.6, rate: 0.8 })),
  nibble: (e, A) => A.play('pasta', at(e, 3, 50, { cd: 0.4 })),
  castStart: (e, A) => A.play('vento1', me(A, 1.8, { v: 1.1, rate: 0.85 })),
  cast: (e, A) => A.play('arremesso', at(e, 3, 50, { pri: 2 })),
  bobber: (e, A) => A.play('boia', at(e, 7, 70)),
  nibble2: (e, A) => A.play('belisca', at(e, 9, 80, { pri: 2 })),
  bite: (e, A) => A.play('puxa', at(e, 9, 90, { pri: 3 })),
  hooked: (e, A) => A.play('peixeBate', at(e, 8, 90, { v: lerp(0.7, 1.2, clamp(e.w / 12)), rate: lerp(1.15, 0.8, clamp(e.w / 12)), pri: 2 })),
  reelIn: (e, A) => A.play('recolhe', me(A, 1.2)),
  fishRun: (e, A) => A.play('respingo', at(e, 7, 80, { v: 0.7, rate: 1.1 })),
  thrash: (e, A) => A.play('peixeBate', at(e, 8, 90, { v: 0.8, rate: lerp(1.15, 0.8, clamp(e.w / 12)), cd: 0.3 })),
  fishJump: (e, A) => A.play('respingo', at(e, 6, 80, { v: 0.6, rate: 1.2 })),
  fishSplash: (e, A) => A.play('peixeBate', at(e, 6, 90, { v: 0.7, rate: lerp(1.2, 0.85, clamp((e.w || 1) / 12)), cd: 0.2 })),
  catch: (e, A) => {
    A.play('peixeBate', me(A, 1, { v: 0.8 }));
    A.play('ui_ok', { bus: 'ui', delay: 0.35, wait: 0.5 });
  },
  lineSnap: (e, A) => A.play('linhaParte', me(A, 1.6, { pri: 3 })),

  // ---- Combate e bichos ----
  hitFlesh: (e, A) => A.play('carne', at(e, 3.5, 60, { v: lerp(0.7, 1.15, e.k || 0.5), rate: lerp(1.1, 0.88, e.k || 0.5), pri: 2 })),
  blocked: (e, A) => {
    A.play('apara', at(e, 4, 80, { v: e.parry ? 1.2 : 0.9, rate: e.parry ? 1.1 : 0.95, pri: 3 }));
    if (e.parry) A.play('tine', at(e, 4, 90, { v: 0.5 }));
  },
  animal: (e, A) => {
    if (e.k === 'skin') return A.play('tiraCouro', at(e, 3, 40, { pri: 2 }));
    if (e.k === 'crash') {
      A.play('impactoP', at(e, 6, 120, { v: 0.7, rate: 1.15, pri: 2 }));
      return A.play('folhagem', at(e, 5, 70, { v: 0.8 }));
    }
    if (e.k === 'hit') return A.play('carne', at(e, 3, 50, { v: 0.9, rate: 0.9, pri: 2 }));
    if (e.k === 'landed' && e.sp !== 'tartaruga') return A.play('tombo', at(e, 3.5, 60, { v: 0.6, rate: 1.1 }));
    const m = BEAST[e.sp]?.[e.k];
    if (!m) return;
    const [n, v = 1, r = 1] = Array.isArray(m) ? m : [m], [near, far] = VOICE[e.sp] || [4, 90];
    // Filhotes têm voz mais fina
    const size = e.young ? 1.32 : lerp(1.1, 0.94, clamp((e.s || 1) - 0.5));
    A.play(n, at({ ...e, y: e.y + 0.6 }, near, far, { v, rate: r * size, cd: 0.35, wait: 0.4, pri: ['growl', 'charge', 'pounce', 'swipe'].includes(e.k) ? 3 : 2 }));
  },
  bird: (e, A) => {
    const n = BIRD[e.sp]?.[e.k];
    if (n) A.play(n, at(e, e.sp === 'siri' ? 2.5 : 11, e.sp === 'siri' ? 30 : 150, { wait: 0.5, cd: 0.25, v: n === 'asa' ? 0.8 : 1 }));
  },
  bat: (e, A) => {
    if (e.k === 'susto') A.play('morcego', at(e, 5, 45, { cd: 0.09 }));
    else A.play('revoada', at(e, 6, 80, { v: clamp(0.35 + (e.n || 1) / 14, 0.35, 1), cd: 1, wait: 0.5, pri: 2 }));
  },

  // ---- Natureza ----
  lightning: (e, A) => {
    const d = e.d, n = d < 420 ? 'trovaoPerto' : d < 900 ? 'trovaoMeio' : 'trovaoLonge';
    const g = A.g, c = g.caves.k > 0.5 ? 0.16 : 1 - (g.indoor || 0) * 0.45;
    A.play(n, { v: c * clamp(1.15 - (d - (d < 420 ? 180 : d < 900 ? 420 : 900)) / 1500, 0.4, 1.1), delay: e.delay, wait: 3, pri: 3, dr: 0.09, bus: 'amb', pan: clamp(((e.x - A.L.x) * A.L.rx + (e.z - A.L.z) * A.L.rz) / d, -1, 1) * 0.55, lp: g.caves.k > 0.5 ? 380 : 21000 });
  },
  drip: (e, A) => A.play(e.water ? 'gota' : 'pingo', at(e, 2.6, 34, { rate: clamp(1.25 - (e.h || 3) * 0.03, 0.8, 1.25), dr: 0.16, cd: 0.03 })),
  lavaPop: (e, A) => A.play('lavaEstoura', at(e, 5, 55, { dr: 0.14, wait: 0.4 })),
  volcano: (e, A) => {
    // Longe, só o grave chega; dentro de caverna, um baque surdo
    const v = e.v * clamp(1.1 - e.d / 2100, 0.12, 1) * (A.g.caves.k > 0.5 ? 0.3 : 1);
    A.play('explosao', { v, delay: e.delay, wait: 6, pri: 2, dr: 0.12, bus: 'amb', lp: A.g.caves.k > 0.5 ? 300 : clamp(9000 * Math.exp(-e.d / 420), 260, 21000), pan: clamp(((e.x - A.L.x) * A.L.rx + (e.z - A.L.z) * A.L.rz) / Math.max(60, e.d), -1, 1) * 0.6 });
  },

  // ---- História ----
  engrave: (e, A) => A.play('risca', at(e, 3, 40, { wait: 0.4 })),
  pillar: (e, A) => A.play('pilar', at(e, 9, 160, { i: { chama: 0, onda: 1, lua: 2, vento: 3 }[e.k] ?? 0, dr: 0, pri: 3, wait: 0.6 })),
  altarFail: (e, A) => A.play('altarErro', at(e, 9, 160, { dr: 0, pri: 3, wait: 0.6 })),
  altarOpen: (e, A) => A.play('altarAbre', at(e, 12, 260, { dr: 0, pri: 3, wait: 0.8 })),
  altarOff: (e, A) => A.play('altarErro', at(e, 9, 160, { rate: 0.8, v: 0.7, dr: 0, wait: 0.8 })),
  pulse: (e, A) => A.play('pulso', at(e, 60, 1500, { delay: Math.min(4, (e.d || 0) / 343), dr: 0, pri: 3, wait: 4 })),
  install: (e, A) => A.play('instala', at(e, 3.5, 50, { pri: 2, wait: 0.5 })),
  beaconOn: (e, A) => {
    A.play('chave', at(e, 4, 60, { pri: 2 }));
    A.play('liga', at(e, 6, 90, { delay: 0.15, pri: 3, wait: 0.8, dr: 0 }));
  },
  beaconOff: (e, A) => {
    A.play('chave', at(e, 4, 60, { pri: 2 }));
    A.play('desliga', at(e, 6, 90, { delay: 0.1, wait: 0.8, dr: 0 }));
  },
  radio: (e, A) => {
    const T = e.T || 2.4, B = A.ambient, p = at(e, 2.4, 40);
    B.rp = { x: e.x, y: e.y, z: e.z };
    A.play('radioBip', { ...p, i: 0, cd: 0 });
    if (e.me) return;
    // Voz da estação: chega picada, por baixo do chiado
    B.radio = T;
    let t = 0.25;
    for (let i = 0; t < T - 0.7 && i < 4; i++) {
      const j = T - t > 2.4 ? 1 + ((Math.random() * 3) | 0) : 0, d = e.marina ? [1.5, 2.2, 2.9, 1.9][j % 4] : [1.4, 2, 2.6, 3.2, 1.8][j];
      A.play(e.marina ? 'radioMarina' : 'radioVoz', { ...p, i: j, delay: t, cut: Math.min(d, T - t - 0.15), v: 0.9, dr: 0.02, cd: 0, wait: 1 });
      t += d + 0.3;
    }
    A.play('radioBip', { ...p, i: 1, delay: T, cd: 0, wait: 1 });
  },
  horn: (e, A) => A.play('buzina', at(e, e.far ? 110 : 60, 3500, { v: e.far ? 0.55 : 1, lp: e.far ? 700 : 21000, delay: e.far ? 0.4 : 0, dr: 0, pri: 3, wait: 2 })),
  film: (e, A) => {
    const B = A.ambient;
    if (FILM[e.k]) B.film = { ...FILM[e.k] };
    for (const [n, o] of DEIXA[e.k] || []) A.play(n, { pri: 3, wait: 0.8, ...o });
    if (e.k === 'praia') (B.film = null), (B.first = true);
  },
  filmKey: (e, A) => A.play('tecla', { v: 0.55 + Math.random() * 0.3, cd: 0.03, dr: 0.07 }),
  filmStep: (e, A) => {
    A.play({ mascara: 'mascaraPoe', cinto: 'cinto', abaixa: 'roupa' }[e.k], { v: e.k === 'abaixa' ? 2.4 : 1, pri: 3, wait: 0.5, delay: e.k === 'mascara' ? 0.35 : 0 });
    if (e.k === 'mascara' && A.ambient.film) A.ambient.film.respira = 0.8;
  },
  filmMove: (e, A) => A.play(e.n % 2 ? 'roupa' : 'passo_areia', { v: 1, cd: 0.2 }),
  cine: (e, A) => {
    if (e.on || e.k !== 'abertura') return;
    A.ambient.film = null;
    A.ambient.first = true;
    for (const q of [...A.voices]) if (FALAS.has(q.name)) A.stop(q, 0.4);
  },
  ui: (e, A) => A.play('ui_' + e.k, { bus: 'ui', dr: 0.02 }),
};
// Eventos que não têm som de propósito: estado interno, texto na tela ou assunto da trilha
export const SILENT = new Set(['trepaFim', 'acendeu', 'rompeu', 'watch', 'toast', 'scene', 'legend', 'open', 'progress', 'paused', 'wear', 'weather', 'view', 'unlock', 'stealth', 'species', 'slept', 'settings', 'region', 'place', 'loaded', 'inv', 'filmLine', 'filmAsk', 'filmDo', 'fact', 'edge', 'day', 'danger', 'cineSkip', 'swimStart', 'swimEnd', 'caveIn', 'caveOut', 'fishLost', 'step', 'land', 'animalStep']);

export function wire(A) {
  for (const k in SOUNDS) bus.on(k, (e) => SOUNDS[k](e || {}, A));
}

// Corpo em esforço, frio ou ferido: sons que dependem do estado, não de um evento
export function body(A, dt) {
  const g = A.g, s = g.surv, S = (A.bd ??= { br: 1, hb: 0, sh: 4, bub: 1.5, w: 0 });
  if (g.dead || g.cine || g.sleeping) return;
  const ef = Math.max(g.player.effort, s.st < 18 ? 0.9 : 0);
  S.br -= dt;
  if (ef > 0.62 && S.br <= 0 && !A.under) {
    S.br = lerp(1.7, 1.05, clamp((ef - 0.62) / 0.38));
    A.play('folego', me(A, 1.5, { v: lerp(0.45, 1.25, clamp((ef - 0.6) / 0.4)), cd: 0.5, wait: 0.5 }));
  }
  if (s.hp < 26) {
    S.hb -= dt;
    if (S.hb <= 0) {
      S.hb = lerp(0.62, 0.95, s.hp / 26);
      A.play('coracao', { v: lerp(1.1, 0.5, s.hp / 26), dr: 0, cd: 0.2 });
    }
  }
  if (s.body < -45) {
    S.sh -= dt;
    if (S.sh <= 0) {
      S.sh = rnd(5, 9);
      A.play('tremeFrio', me(A, 1.5, { v: 1, wait: 0.6 }));
    }
  }
  if (A.under) {
    S.bub -= dt;
    if (S.bub <= 0) {
      S.bub = rnd(2.6, 3.6);
      A.play('bolhas', { v: 0.7, wait: 0.5 });
    }
  }
  // Cinza no ar arranha a garganta de quem não cobre o rosto
  if (g.weather.ash > 0.3 && !s.shelter && !g.inv.wear.pescoco && g.caves.k < 0.5) {
    S.co = (S.co ?? 6) - dt;
    if (S.co <= 0) {
      S.co = rnd(11, 22);
      A.play('tosse', me(A, 1.5, { v: 0.8, wait: 0.5 }));
    }
  }
  // Trabalho manual enquanto fabrica
  if (g.craft.busy) {
    S.w -= dt;
    if (S.w <= 0) {
      S.w = rnd(0.95, 1.25);
      if (g.craft.busy.r.boil) A.play('bolhas', me(A, 0.5, { v: 0.5, rate: 1.25, wait: 0.2 }));
      else A.play('trabalho', me(A, 1, { v: 0.9, wait: 0.4 }));
    }
  } else S.w = 0.9;
}
