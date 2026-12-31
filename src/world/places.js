// Nomes da ilha: lugares marcantes e regiões, usados pelo mapa, pela história e pelos avisos de descoberta.
import { BIOME } from './world-data.js';

export const PLACES = {
  queda: { name: 'Destroços do voo 417', sub: 'O que restou do avião.', g: 'aviao', r: 46 },
  acampamento: { name: 'Acampamento da expedição', sub: 'Barracas rasgadas e caixas de equipamento.', g: 'acampamento', r: 34 },
  castelo: { name: 'Ruínas do Lago', sub: 'Torres de pedra tomadas pelo violeta.', g: 'ruina', r: 74 },
  cidadela: { name: 'Cidadela Caída', sub: 'Quem ergueu estas colunas sumiu há séculos.', g: 'ruina', r: 44 },
  estacao: { name: 'Estação meteorológica', sub: 'Abandonada na neve, com a porta aberta.', g: 'casa', r: 34 },
  templo: { name: 'Templo das Mesas', sub: 'Escavado na rocha vermelha.', g: 'ruina', r: 42 },
  farol: { name: 'Farol do Cabo Só', sub: 'Alto o bastante para ser visto de um navio.', g: 'farol', r: 40 },
  altar: { name: 'Altar de Cristal', sub: 'O chão vibra debaixo dos pés.', g: 'bandeira', r: 40 },
  agulhas: { name: 'Agulhas de Pedra', sub: 'O vento assobia entre as colunas.', g: 'bandeira', r: 32 },
  posto: { name: 'Posto do vulcão', sub: 'Instrumentos derretidos e uma antena de pé.', g: 'casa', r: 32 },
  santuario: { name: 'Santuário da Fonte', sub: 'Água quente brota entre as pedras.', g: 'ruina', r: 36 },
  mirante: { name: 'Mirante do Meio', sub: 'Dá para ver quase a ilha toda daqui.', g: 'bandeira', r: 26 },
  naufragio: { name: 'Naufrágio do Albatroz', sub: 'Um cargueiro antigo encalhado na areia.', g: 'aviao', r: 36 },
  cabana: { name: 'Cabana da margem', sub: 'Alguém morou aqui por muito tempo.', g: 'casa', r: 28 },
  pista: { name: 'Pista da Noemi', sub: 'Onze pousos e uma hélice quebrada.', g: 'biruta', r: 34 },
};
export const CAVES = {
  c_violeta: { name: 'Gruta Violeta', sub: 'Os cristais iluminam o caminho.', g: 'caverna', r: 14 },
  c_mar: { name: 'Gruta da Maré', sub: 'O mar entra e sai pela boca da caverna.', g: 'caverna', r: 14 },
  c_gelo: { name: 'Fenda do Assobio', sub: 'O vento canta lá dentro.', g: 'caverna', r: 14 },
  c_fogo: { name: 'Garganta de Fogo', sub: 'O ar queima a garganta.', g: 'caverna', r: 14 },
  c_sombra: { name: 'Poço da Sombra', sub: 'Água fresca debaixo da areia.', g: 'caverna', r: 12 },
};
// Regiões anunciadas na primeira visita
export const REGIONS = {
  [BIOME.JUNGLE]: { id: 'mata', name: 'Mata Funda', sub: 'Densa, úmida e cheia de vida.' },
  [BIOME.DARK]: { id: 'sombria', name: 'Mata Sombria', sub: 'Pouca luz chega ao chão.' },
  [BIOME.CRYSTAL]: { id: 'violeta', name: 'Bosque Violeta', sub: 'As pedras brilham de noite.' },
  [BIOME.SNOW]: { id: 'serra', name: 'Serra do Assobio', sub: 'Frio de verdade. Procure calor.' },
  [BIOME.VOLCANO]: { id: 'brasa', name: 'Monte Brasa', sub: 'Cinza no ar e rocha quente.' },
  [BIOME.DESERT]: { id: 'areal', name: 'Areal da Sede', sub: 'Leve água. Muita água.' },
  [BIOME.RED]: { id: 'mesas', name: 'Mesas Vermelhas', sub: 'Paredões cortados pelo vento.' },
  [BIOME.MEADOW]: { id: 'campina', name: 'Campina do Meio', sub: 'Capim alto e céu aberto.' },
};
// Letreiros do mapa: [texto, x, z, tamanho, região]
export const LABELS = [
  ['Serra do Assobio', -300, -560, 30, 'serra'], ['Monte Brasa', 420, -640, 28, 'brasa'], ['Areal da Sede', 640, 10, 28, 'areal'], ['Mesas Vermelhas', 560, -330, 24, 'mesas'],
  ['Bosque Violeta', -560, 40, 26, 'violeta'], ['Mata Funda', 40, 60, 30, 'mata'], ['Mata Sombria', -330, 250, 22, 'sombria'], ['Lago do Meio', -38, -108, 20, null], ['Oceano Atlântico Sul', -120, 930, 26, null],
];
