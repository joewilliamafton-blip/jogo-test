// Bichos por região: campina, matas, margens, serra, deserto, mesas e mata violeta. Mesmo formato de species.js.
// Extras: nada = quanto do corpo afunda; bando = caça em grupo; pe = ergue-se para ameaçar; abre = braços abertos quando em pé; caca = presas; doma = comida e confiança; perigo = distância mínima da queda.
import { BIOME as B } from '../world/world-data.js';
import { PRINT } from '../world/ground-fx.js';

const FRUTAS = ['banana', 'figo', 'acai', 'tamara', 'cenoura', 'milho', 'repolho', 'cactoF', 'batata'];
export const NOVAS = {
  // ---- Campina ----
  cavalo: {
    name: 'Cavalo-selvagem', desc: 'Descende dos que um navio perdeu há séculos. Vive em tropa na campina e só confia em quem chega devagar e traz comida.',
    model: 'cavalo', mind: 'presa', hp: 120, walk: 1.55, trot: 4.4, run: 13, acc: 10, turn: 2.6, r: 0.34, len: 0.62, h: 1.5,
    see: 40, fov: 2.6, hear: 1.1, smell: 1, flee: 66, range: 95, day: [5, 21], slope: 0.8,
    groups: 3, herd: [4, 5], bio: { [B.MEADOW]: 1, [B.RED]: 0.12 }, young: 0.25, casco: 1, cor: [0.24, 0.13, 0.07],
    pelagens: [[0, 0, 0, 0], [0, 0, 0, 0], [0.012, 0.010, 0.009, 0.72], [0.62, 0.58, 0.52, 0.66], [0.50, 0.33, 0.17, 0.5], [0.10, 0.045, 0.02, 0.45]],
    loot: [['carne', 6], ['couro', 4]], print: [PRINT.HOOF, 0.085], tail: [0.14, 0.7], up: 0.1, graze: [0.75, 0.95, 1.1], stretch: 0.22, bound: 0.10, flex: 0.12, kick: 0.30, tailRun: 0.5, stride: 1.05,
    doma: { come: FRUTAS, vezes: 4, faz: 'monta' },
  },
  guara: {
    name: 'Lobo-guará', desc: 'Pernas compridas para ver por cima do capim. Come fruta, caça de noite e tem mais medo de você do que você dele.',
    model: 'guara', mind: 'presa', hp: 36, walk: 1.15, trot: 3.3, run: 9.6, acc: 12, turn: 4, r: 0.18, len: 0.32, h: 0.85,
    see: 32, fov: 2.1, hear: 1.6, smell: 1.3, flee: 58, range: 110, day: [16.5, 8.5], slope: 1,
    groups: 4, herd: [1, 1], bio: { [B.MEADOW]: 1, [B.RED]: 0.3 }, caca: ['coelho', 'cutia'], cor: [0.45, 0.17, 0.05],
    loot: [['couro', 2], ['carne', 1]], print: [PRINT.PAW, 0.06], tail: [0.14, 0.8], up: 0.1, bound: 0.10, flex: 0.28, sit: 1,
  },
  tamandua: {
    name: 'Tamanduá-bandeira', desc: 'Passa o dia de cupinzeiro em cupinzeiro. Se ficar em pé de braços abertos, não é abraço: aquelas garras rasgam couro.',
    model: 'tamandua', mind: 'urso', hp: 84, walk: 0.75, trot: 1.9, run: 4.6, acc: 6, turn: 2.6, r: 0.26, len: 0.5, h: 0.62,
    see: 12, fov: 1.8, hear: 0.8, smell: 1.4, flee: 30, range: 70, day: [7, 20], slope: 0.85, dmg: 17, knock: 4.6,
    groups: 4, herd: [1, 1], bio: { [B.MEADOW]: 0.8, [B.JUNGLE]: 0.3, [B.RED]: 0.12 }, pe: 1, abre: 1, bravo: 3.4, perigo: 90, cor: [0.18, 0.15, 0.12],
    aviso: 'O tamanduá ficou em pé: está se defendendo. Recue devagar.', fim: 'As garras do tamanduá foram fundo.',
    loot: [['carne', 3], ['couro', 3]], print: [PRINT.PAW, 0.075], tail: [0.10, 0.1], graze: [0.1, 0.25, 0.55], up: 0.05, bound: 0.05, flex: 0.10, stride: 0.9, tailRun: 0.05,
  },
  bufalo: {
    name: 'Búfalo-do-brejo', desc: 'Uma tonelada de paciência curta. O macho da frente encara antes de investir; o resto da manada vai atrás do susto.',
    model: 'bufalo', mind: 'javali', soMacho: 1, hp: 230, walk: 0.95, trot: 2.8, run: 8.4, acc: 7, turn: 1.9, r: 0.46, len: 0.72, h: 1.35,
    see: 24, fov: 2.2, hear: 0.9, smell: 1.1, flee: 46, range: 70, day: [5, 20], slope: 0.7, dmg: 30, knock: 7.4, nada: 0.72, banho: [11, 16],
    groups: 3, herd: [4, 5], bio: { [B.MEADOW]: 1, [B.JUNGLE]: 0.1 }, young: 0.25, casco: 1, chifre: [1, 0.78], perigo: 230, cor: [0.05, 0.04, 0.04],
    aviso: 'O búfalo vai investir. Saia da linha e ponha uma árvore no meio.', fim: 'O búfalo passou por cima.',
    loot: [['carne', 9], ['couro', 5]], print: [PRINT.HOOF, 0.10], tail: [0.32, 0.4], up: 0.05, graze: [0.55, 0.8, 1.05], stretch: 0.06, bound: 0.05, flex: 0.08, tailRun: 0.3,
  },
  // ---- Mata Funda, rios e lagos ----
  anta: {
    name: 'Anta', desc: 'O maior bicho da mata, e um dos mais mansos. Assobia em vez de rugir e, no aperto, corre para dentro da água.',
    model: 'anta', mind: 'presa', hp: 115, walk: 0.95, trot: 2.8, run: 7.6, acc: 8, turn: 2.6, r: 0.33, len: 0.5, h: 1.0,
    see: 16, fov: 2, hear: 1.2, smell: 1.4, flee: 44, range: 80, day: [15, 9], slope: 0.9, nada: 0.66, crop: true,
    groups: 4, herd: [1, 2], bio: { [B.JUNGLE]: 1, [B.DARK]: 0.4 }, young: 0.4, cor: [0.10, 0.07, 0.05],
    loot: [['carne', 6], ['couro', 4]], print: [PRINT.PAW, 0.085], tail: [0.05, 0.1], graze: [0.4, 0.6, 0.85], up: 0.08, stretch: 0.08, bound: 0.055, flex: 0.12, tailRun: 0,
  },
  quati: {
    name: 'Quati', desc: 'Anda em bando com o rabo em pé, feito bandeira de excursão. Comida largada no acampamento some em segundos.',
    model: 'quati', mind: 'graxaim', hp: 16, walk: 0.85, trot: 2.3, run: 6.6, acc: 13, turn: 5, r: 0.11, len: 0.16, h: 0.32,
    see: 18, fov: 2.2, hear: 1.1, smell: 1.5, flee: 30, range: 60, day: [6, 18.5], slope: 1.3,
    groups: 4, herd: [4, 6], start: [90, 190], bio: { [B.JUNGLE]: 1, [B.DARK]: 0.3, [B.MEADOW]: 0.08 }, young: 0.3, cor: [0.28, 0.15, 0.07],
    loot: [['carne', 1], ['couro', 1]], print: [PRINT.PAW, 0.04], tail: [0.10, 0.1], graze: [0.35, 0.55, 0.85], up: 0.08, bound: 0.16, flex: 0.34, tailRun: 0.1, sit: 0.8,
    doma: { come: ['banana', 'figo', 'acai', 'isca', 'carneA', 'peixeA', 'tamara'], vezes: 3, faz: 'cata' },
  },
  cutia: {
    name: 'Cutia', desc: 'Enterra sementes e esquece metade: boa parte da mata foi plantada por ela.',
    model: 'cutia', mind: 'presa', hp: 12, walk: 0.8, trot: 2.4, run: 8.2, acc: 16, turn: 6.5, r: 0.10, len: 0.13, h: 0.28,
    see: 18, fov: 2.7, hear: 1.2, smell: 0.8, flee: 28, range: 34, day: [5, 19.5], slope: 1.1, zig: 1, crop: true,
    groups: 6, herd: [1, 2], start: [55, 130], bio: { [B.JUNGLE]: 1, [B.DARK]: 0.6 }, young: 0.2, cor: [0.34, 0.17, 0.06],
    loot: [['carne', 1], ['couro', 1]], print: [PRINT.TINY, 0.035], tail: [0.05, 0], up: 0.08, graze: [0.3, 0.5, 0.85], bound: 0.22, flex: 0.34, tailRun: 0, sit: 0.7,
  },
  capivara: {
    name: 'Capivara', desc: 'Mora na beira da água, em família. Late quando desconfia e some num mergulho. Todo mundo gosta de capivara, até jacaré respeita.',
    model: 'capivara', mind: 'presa', hp: 50, walk: 0.8, trot: 2.4, run: 6.8, acc: 9, turn: 3.4, r: 0.23, len: 0.3, h: 0.58,
    see: 18, fov: 2.4, hear: 1, smell: 1, flee: 34, range: 32, day: [5, 21], slope: 0.8, nada: 0.68, banho: [10.5, 16.5], margem: 1, crop: true,
    groups: 6, herd: [4, 6], start: [70, 330], bio: { [B.JUNGLE]: 1, [B.MEADOW]: 1, [B.DARK]: 0.7, [B.RED]: 0.4, [B.CRYSTAL]: 0.4 }, young: 0.4, cor: [0.25, 0.15, 0.08],
    loot: [['carne', 3], ['couro', 2]], print: [PRINT.PAW, 0.06], tail: [0, 0], graze: [0.45, 0.65, 0.95], up: 0.06, stretch: 0.05, bound: 0.07, flex: 0.18, tailRun: 0, sit: 0.9,
    doma: { come: FRUTAS, vezes: 2, faz: 'segue' },
  },
  macaco: {
    name: 'Macaco-prego', desc: 'Quebra coco com pedra e abre mochila com a mão. Se um deles chegou perto demais, confira a comida.',
    model: 'macaco', mind: 'graxaim', hp: 14, walk: 0.9, trot: 2.6, run: 7.2, acc: 15, turn: 6, r: 0.11, len: 0.14, h: 0.42,
    see: 24, fov: 2.3, hear: 1.2, smell: 0.7, flee: 32, range: 55, day: [5.5, 18.5], slope: 1.5, trepa: 1,
    groups: 5, herd: [3, 5], start: [80, 190], bio: { [B.JUNGLE]: 1, [B.DARK]: 0.2 }, young: 0.25, cor: [0.24, 0.15, 0.08],
    loot: [['carne', 1]], print: [PRINT.TINY, 0.045], tail: [0.18, 0.2], graze: [0.35, 0.6, 0.9], up: 0.2, bound: 0.22, flex: 0.34, tailRun: 0.1, sit: 1.15,
    doma: { come: ['banana', 'figo', 'coco', 'acai', 'tamara', 'milho'], vezes: 3, faz: 'cata' },
  },
  // ---- Mata Sombria ----
  urso: {
    name: 'Urso-de-óculos', desc: 'Dono da Mata Sombria durante o dia. Fica em pé e ronca antes de atacar: é a sua chance de ir embora andando de costas.',
    model: 'urso', mind: 'urso', hp: 260, walk: 0.95, trot: 2.7, run: 8.0, acc: 8, turn: 2.6, r: 0.42, len: 0.46, h: 0.95,
    see: 24, fov: 1.8, hear: 1.1, smell: 1.5, flee: 50, range: 110, day: [6, 20.5], slope: 1.1, dmg: 27, knock: 6.8,
    groups: 3, herd: [1, 1], bio: { [B.DARK]: 1, [B.SNOW]: 0.08 }, pe: 1, bravo: 9.5, persegue: 1, perigo: 390, pred: 1, caca: ['cutia', 'coelho'], cor: [0.03, 0.025, 0.02],
    aviso: 'Um urso ficou em pé. Afaste-se de costas, sem correr.', fim: 'O urso não estava blefando.',
    loot: [['carne', 8], ['couro', 6]], print: [PRINT.PAW, 0.12], tail: [0.02, 0], graze: [0.4, 0.6, 0.85], up: 0.05, stretch: 0.10, bound: 0.08, flex: 0.22, tailRun: 0, sit: 1,
  },
  // ---- Serra ----
  lobo: {
    name: 'Lobo-da-serra', desc: 'Nunca vem sozinho. Um aparece na frente para você olhar; os outros já estão dos lados. Fogo desmancha o cerco.',
    model: 'lobo', mind: 'onca', bando: 1, hp: 56, walk: 1.2, trot: 3.4, run: 10.4, acc: 13, turn: 4.4, r: 0.21, len: 0.4, h: 0.85,
    see: 52, fov: 1.8, hear: 1.4, smell: 1.4, flee: 60, range: 170, day: [16.5, 8], slope: 1.2, dmg: 13, knock: 3.6,
    groups: 3, herd: [3, 4], bio: { [B.SNOW]: 1, [B.DARK]: 0.3 }, perigo: 430, pred: 1, caca: ['lebre', 'cabra', 'veado', 'raposa'], cor: [0.22, 0.20, 0.18],
    pelagens: [[0, 0, 0, 0], [0, 0, 0, 0], [0.02, 0.018, 0.018, 0.6], [0.55, 0.53, 0.50, 0.4]],
    aviso: 'Lobos! Eles cercam antes de atacar. Encoste numa parede ou acenda fogo.', fim: 'A alcateia fechou o cerco.',
    loot: [['couro', 2], ['carne', 2]], print: [PRINT.PAW, 0.07], tail: [0.14, 0.7], up: 0.08, stretch: 0.14, bound: 0.09, flex: 0.30, tailRun: 0.3, sit: 1,
    doma: { come: ['carne', 'carneA', 'peixeA'], vezes: 4, faz: 'guarda' },
  },
  raposa: {
    name: 'Raposa-da-neve', desc: 'Branca na neve branca: quase sempre é ela que vê você primeiro.',
    model: 'raposa', mind: 'graxaim', hp: 22, walk: 1.0, trot: 2.8, run: 8.8, acc: 13, turn: 4.8, r: 0.15, len: 0.2, h: 0.48,
    see: 26, fov: 2, hear: 1.5, smell: 1.3, flee: 46, range: 80, day: [14, 10], slope: 1.2,
    groups: 4, herd: [1, 1], bio: { [B.SNOW]: 1 }, caca: ['lebre'], tinta: 0, cor: [0.80, 0.82, 0.85],
    loot: [['couro', 2], ['carne', 1]], print: [PRINT.PAW, 0.045], tail: [0.16, 0.8], up: 0.1, bound: 0.12, flex: 0.34, sit: 1,
    doma: { come: ['carne', 'carneA', 'peixeA', 'isca'], vezes: 3, faz: 'avisa' },
  },
  lebre: {
    name: 'Lebre-da-neve', desc: 'Só as pontas das orelhas são pretas. Parada, parece um monte de neve; correndo, parece um risco.',
    model: 'lebre', mind: 'presa', hp: 14, walk: 0.9, trot: 2.4, run: 8.6, acc: 17, turn: 7, r: 0.13, len: 0.13, h: 0.34,
    see: 20, fov: 2.8, hear: 1.3, smell: 0.6, flee: 30, range: 34, day: [4.5, 21], slope: 1.2, zig: 1, hop: true, crop: true,
    groups: 6, herd: [2, 3], bio: { [B.SNOW]: 1 }, young: 0.2, tinta: 0, cor: [0.82, 0.84, 0.88],
    loot: [['carne', 1], ['couro', 1]], print: [PRINT.PAW, 0.06], tail: [0.05, 0.2], up: 0.05, graze: [0.35, 0.5, 0.9], stride: 1.9, bound: 0.52, pit: 0.24, flex: 0.30, reach: 0.85, kick: 0.5, tailRun: 0, sit: 0.75,
  },
  leopardo: {
    name: 'Leopardo-da-neve', desc: 'Fantasma das encostas. Usa o rabo grosso de cachecol quando dorme e de leme quando salta sobre você.',
    model: 'leopardo', mind: 'onca', hp: 115, walk: 1.15, trot: 3.2, run: 11.4, acc: 14, turn: 4.6, r: 0.25, len: 0.45, h: 0.72,
    see: 56, fov: 1.6, hear: 1.3, smell: 1, flee: 60, range: 150, day: [15, 9.5], slope: 1.7, dmg: 20, knock: 5.4,
    groups: 2, herd: [1, 1], bio: { [B.SNOW]: 1 }, perigo: 430, pred: 1, caca: ['cabra', 'lebre', 'lhama'], tinta: 0, cor: [0.60, 0.57, 0.52],
    aviso: 'Pegadas redondas e um rosnado: leopardo-da-neve. Fogo o mantém longe.', fim: 'O leopardo-da-neve caiu de cima, sem um ruído.',
    loot: [['couro', 4], ['carne', 3]], print: [PRINT.PAW, 0.075], tail: [0.35, 0.5], up: 0.04, stretch: 0.16, bound: 0.10, flex: 0.38, tailRun: 0.25,
  },
  lhama: {
    name: 'Lhama', desc: 'Mansa até deixar de ser: cospe longe e com pontaria. Domada, leva carga serra acima sem reclamar. Muito.',
    model: 'lhama', mind: 'presa', hp: 90, walk: 1.05, trot: 3.0, run: 7.8, acc: 9, turn: 3.2, r: 0.32, len: 0.42, h: 1.4,
    see: 34, fov: 2.6, hear: 1, smell: 0.8, flee: 44, range: 60, day: [5.5, 20], slope: 1.5,
    groups: 3, herd: [4, 5], bio: { [B.SNOW]: 1, [B.RED]: 0.35 }, young: 0.25, casco: 1, cor: [0.72, 0.62, 0.48],
    pelagens: [[0, 0, 0, 0], [0, 0, 0, 0], [0.80, 0.77, 0.72, 0.55], [0.12, 0.07, 0.04, 0.6], [0.02, 0.018, 0.016, 0.6]],
    loot: [['carne', 4], ['couro', 3]], print: [PRINT.HOOF, 0.055], tail: [0.08, 0.6], graze: [1.15, 1.35, 1.25], up: 0.05, stretch: 0.28, bound: 0.10, flex: 0.14, tailRun: 0.1,
    doma: { come: FRUTAS, vezes: 3, faz: 'carga' },
  },
  // ---- Areal ----
  camelo: {
    name: 'Dromedário', desc: 'Atravessa o Areal inteiro sem beber. Montado nele, a areia cansa ele, não você.',
    model: 'camelo', mind: 'presa', hp: 190, walk: 1.35, trot: 3.8, run: 9.6, acc: 6, turn: 2.0, r: 0.46, len: 0.62, h: 1.85,
    see: 44, fov: 2.6, hear: 0.9, smell: 1.2, flee: 50, range: 110, day: [5, 20.5], slope: 0.75,
    groups: 3, herd: [2, 3], bio: { [B.DESERT]: 1 }, young: 0.25, cor: [0.50, 0.33, 0.15],
    loot: [['carne', 8], ['couro', 5]], print: [PRINT.PAW, 0.11], tail: [0.16, 0.3], graze: [0.7, 1.0, 1.2], up: 0.06, stretch: 0.10, bound: 0.07, flex: 0.06, tailRun: 0.15, stride: 1.05,
    doma: { come: FRUTAS, vezes: 4, faz: 'monta' },
  },
  feneco: {
    name: 'Feneco', desc: 'Raposinha de bolso. As orelhas ouvem besouro andando debaixo da areia, e ouviram você faz tempo.',
    model: 'feneco', mind: 'graxaim', hp: 12, walk: 0.8, trot: 2.4, run: 7.6, acc: 15, turn: 6, r: 0.09, len: 0.12, h: 0.32,
    see: 22, fov: 2.2, hear: 2, smell: 1.2, flee: 32, range: 60, day: [17, 8], slope: 1.2, zig: 1,
    groups: 5, herd: [1, 2], bio: { [B.DESERT]: 1, [B.RED]: 0.25 }, tinta: 0, cor: [0.66, 0.46, 0.24],
    loot: [['couro', 1]], print: [PRINT.PAW, 0.03], tail: [0.16, 0.8], up: 0.12, bound: 0.16, flex: 0.34, sit: 1,
    doma: { come: ['carne', 'carneA', 'isca', 'tamara', 'cactoF'], vezes: 3, faz: 'avisa' },
  },
  tatu: {
    name: 'Tatu-bola', desc: 'Assustado, fecha numa bola que nem onça abre. Espere quieto: em pouco tempo aparece o focinho.',
    model: 'tatu', mind: 'tatu', hp: 26, walk: 0.55, trot: 1.6, run: 4.2, acc: 11, turn: 5, r: 0.10, len: 0.10, h: 0.22,
    see: 8, fov: 1.8, hear: 1.1, smell: 1.2, flee: 18, range: 40, day: [16, 9.5], slope: 1.1,
    groups: 7, herd: [1, 1], bio: { [B.DESERT]: 0.8, [B.RED]: 0.8, [B.MEADOW]: 0.35, [B.JUNGLE]: 0.12 }, cor: [0.28, 0.20, 0.11],
    loot: [['carne', 1], ['casca', 2]], print: [PRINT.TINY, 0.03], tail: [0.05, 0], graze: [0.1, 0.25, 0.5], up: 0.05, bound: 0.10, flex: 0.06, tailRun: 0,
  },
  // ---- Mesas vermelhas ----
  sucuarana: {
    name: 'Suçuarana', desc: 'Observa do alto das mesas. Prefere não ser vista, mas de tardinha a fome fala mais alto.',
    model: 'sucuarana', mind: 'onca', hp: 120, walk: 1.2, trot: 3.3, run: 11.6, acc: 14, turn: 4.4, r: 0.27, len: 0.5, h: 0.76,
    see: 54, fov: 1.6, hear: 1.3, smell: 1, flee: 60, range: 150, day: [16, 8.5], slope: 1.5, dmg: 20, knock: 5.6,
    groups: 3, herd: [1, 1], bio: { [B.RED]: 1, [B.DESERT]: 0.15 }, perigo: 400, pred: 1, caca: ['tatu', 'coelho', 'lhama', 'veado'], tinta: 0, cor: [0.42, 0.24, 0.11],
    aviso: 'Uma suçuarana está seguindo você. Não dê as costas e acenda fogo.', fim: 'A suçuarana escolheu a hora certa.',
    loot: [['couro', 4], ['carne', 3]], print: [PRINT.PAW, 0.07], tail: [0.32, 0.6], up: 0.04, stretch: 0.16, bound: 0.09, flex: 0.38, tailRun: 0.25,
  },
  // ---- Mata Violeta ----
  cervo: {
    name: 'Cervo-violeta', desc: 'A galhada é de cristal, igual ao que nasce no chão daqui. À noite a manada acende a mata. Noemi anotou: "não adoecem nunca".',
    model: 'cervo', mind: 'presa', hp: 84, walk: 1.2, trot: 3.6, run: 11.4, acc: 11, turn: 3.2, r: 0.28, len: 0.5, h: 1.25,
    see: 40, fov: 2.6, hear: 1.2, smell: 1.1, flee: 64, range: 70, day: [16, 9], slope: 1.0,
    groups: 4, herd: [3, 4], bio: { [B.CRYSTAL]: 1 }, young: 0.2, tinta: 0, casco: 1, cor: [0.42, 0.37, 0.50],
    loot: [['carne', 4], ['couro', 3], ['cristal', 2]], print: [PRINT.HOOF, 0.065], tail: [0.12, 1.5], up: 0.14, bound: 0.17, flex: 0.2, kick: 0.34,
  },
};
