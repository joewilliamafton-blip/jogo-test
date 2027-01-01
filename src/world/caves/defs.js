// As cinco cavernas: traçado dos túneis, fontes de luz própria e pontos de interesse.
// O mesmo arquivo serve ao escultor offline (tools/bake-caves.mjs) e ao jogo.
// Referencial de cada caverna: origem na boca, +z = para dentro do morro, +x = lado esquerdo de quem entra, y = 0 no chão da entrada.

// Caminhos: listas de [x, z, piso, raio, altura]. rough = irregularidade das paredes.
export const CAVES = {
  c_mar: {
    x: 108, z: 524, yaw: -Math.PI / 2, y: 0,
    look: { wall: 12, floor: 0, tint: [0.92, 0.95, 0.92], ftint: [0.82, 0.80, 0.76], wet: 1, kind: 0 },
    rough: 0.62, echo: 0.75,
    paths: [
      // Canal por onde o mar entra
      [[-1.2, -5, -1.0, 3.0, 4.4], [-1.2, 4, -1.3, 3.1, 4.8], [-2.4, 14, -1.6, 3.0, 4.6], [-6.5, 23, -2.1, 3.8, 5.6], [-13, 32, -3.3, 7.6, 9.2]],
      // Degrau seco na lateral
      [[3.1, -3.4, 0.25, 1.35, 3.0], [3.1, 5, 0.5, 1.5, 3.4], [2.2, 14, 0.55, 1.45, 3.3], [0.4, 22, 0.6, 1.5, 3.4], [-2.4, 30, 0.6, 1.7, 3.6], [-5.6, 38, 0.6, 2.2, 4.0], [-10, 43, 0.55, 3.6, 4.6]],
      // Subida para a câmara seca
      [[-7.2, 41, 0.6, 2.2, 3.6], [-3, 49, 1.4, 1.7, 2.8], [3, 55, 2.0, 1.8, 2.8], [7.5, 62, 2.2, 4.2, 4.6], [9.5, 67, 2.2, 4.4, 4.8]],
    ],
    // Buraco no teto: claraboia natural sobre a parte funda
    shafts: [{ x: -14, z: 32, r: 1.9, y0: 5, y1: 16 }],
    water: { sea: true, y: 0, x: -7, z: 18, r: 34 },
    // Sol que entra pelo fundo do mar e acende a água por baixo (p = tamanho da mancha; y conta do leito)
    glow: [
      { x: -1.2, z: 5, s: 0, p: 2.2, y: 1.25, c: [0.048, 0.480, 0.504] }, { x: -2.4, z: 14, s: 0, p: 2.2, y: 1.5, c: [0.048, 0.480, 0.528] }, { x: -6.5, z: 23, s: 0, p: 2.8, y: 2.0, c: [0.043, 0.504, 0.576] },
      { x: -11, z: 29.5, s: 0, p: 3.4, y: 3.0, c: [0.038, 0.528, 0.648] }, { x: -15.5, z: 35, s: 0, p: 3.2, y: 3.0, c: [0.034, 0.480, 0.648] },
    ],
    ores: [['ferro', 4.6, 58.5, 0.9], ['pedra', -14.5, 45, 0.8], ['carvao', 11.8, 63.5, 0.9]],
    stele: { id: 'onda', n: 2, x: 9.6, z: 70.2, yaw: Math.PI },
  },
  c_violeta: {
    x: -750, z: -122, yaw: (5 * Math.PI) / 8, y: 15.9,
    look: { wall: 15, floor: 11, tint: [0.78, 0.70, 0.92], ftint: [0.60, 0.54, 0.72], wet: 0.35, kind: 1 },
    rough: 0.62, echo: 1,
    paths: [
      [[0, -5, 0, 2.5, 3.6], [0, 4, 0, 2.3, 3.4], [1.6, 12, -0.6, 2.1, 3.2], [-0.8, 20, -1.8, 2.3, 3.4], [-1.6, 28, -2.8, 3.2, 4.8], [0, 36, -3.8, 7, 8], [1, 45, -4.2, 12.5, 12]],
      [[8, 51, -4.0, 2.6, 4], [13, 57, -3.3, 1.9, 3.0], [16, 64, -2.7, 1.9, 2.9], [17.5, 71, -2.4, 5.4, 6]],
      // Passagem baixa, só agachado
      [[-9, 47, -4.1, 2.4, 3], [-14.5, 50, -3.7, 1.15, 1.5], [-19, 54, -3.2, 1.1, 1.42], [-23, 58, -2.9, 3.1, 3.8]],
    ],
    pits: [{ x: -4.5, z: 42.5, r: 5.2, d: 1.5 }],
    water: { y: -4.62, x: -4.5, z: 42.5, r: 6.2, heal: 1, warm: 0.5 },
    // Cristais: [x, z, tamanho, inclinação, direção] — claridade assada e geometria usam a mesma lista
    glow: [
      { x: 6.8, z: 41.5, s: 2.9, c: [0.50, 0.20, 1.15] }, { x: 4.4, z: 51.8, s: 2.2, c: [0.46, 0.22, 1.2] }, { x: -8.8, z: 51.5, s: 1.7, c: [0.62, 0.20, 1.0] }, { x: -7.6, z: 36.6, s: 1.3, c: [0.40, 0.26, 1.25] },
      { x: 2.9, z: 26.6, s: 0.8, c: [0.5, 0.22, 1.1] }, { x: -2.6, z: 16.6, s: 0.5, c: [0.5, 0.22, 1.1] }, { x: 20.8, z: 73, s: 1.3, c: [0.40, 0.30, 1.3] }, { x: 14.2, z: 74.6, s: 0.9, c: [0.55, 0.22, 1.1] }, { x: -25, z: 59.6, s: 0.9, c: [0.7, 0.25, 0.95] },
    ],
    ores: [['cristal', 9.2, 47, 1.1], ['cristal', -2.6, 54.2, 1], ['ferro', 14.9, 67.5, 0.9], ['cobre', -23.7, 55.5, 0.9], ['cristal', -5.4, 34, 0.9]],
    stele: { id: 'lua', n: 3, x: 17.6, z: 75.4, yaw: Math.PI },
  },
  c_gelo: {
    x: -152, z: -676, yaw: (7 * Math.PI) / 8, y: 34.3,
    look: { wall: 12, floor: 6, tint: [0.72, 0.80, 0.92], ftint: [0.92, 0.96, 1.0], wet: 0.5, kind: 2 },
    rough: 0.55, echo: 0.85,
    paths: [
      // Fenda estreita e alta
      [[0, -5, 0, 2.2, 6], [0, 3, 0.1, 1.75, 8], [-1.6, 11, 0.4, 1.5, 8.6], [1.2, 19, 0.9, 1.55, 8], [0, 27, 1.2, 2.1, 6.4], [2, 35, 0.7, 6, 8], [3, 41, 0.6, 8.6, 10]],
      [[10, 46, 1.0, 2.4, 3.6], [15.5, 52, 2.2, 1.9, 2.9], [17.5, 60, 3.6, 1.8, 2.9], [13, 67, 4.2, 2.1, 3.4], [7.5, 72, 4.3, 4.8, 5.4]],
    ],
    pits: [{ x: 3.4, z: 42, r: 5.4, d: 0.5 }],
    water: { ice: true, y: 0.36, x: 3.4, z: 42, r: 6.4 },
    glow: [{ x: 2.2, z: 48.6, s: 0, y: 6, c: [0.12, 0.34, 0.52] }, { x: 5.6, z: 75.6, s: 0, y: 3.4, c: [0.10, 0.30, 0.48] }],
    ores: [['ferro', 9.2, 37.4, 1], ['ferro', 10.4, 69.4, 0.9], ['cobre', -4.8, 44.5, 1], ['enxofre', 16.2, 63.6, 0.8]],
    stele: { id: 'vento', n: 4, x: 6.6, z: 75.3, yaw: Math.PI },
  },
  c_fogo: {
    x: 230, z: -430, yaw: Math.PI, y: 18.5,
    look: { wall: 14, floor: 8, tint: [2.1, 1.86, 1.70], ftint: [1.75, 1.60, 1.52], alb: [0.24, 0.21, 0.19], wet: 0, kind: 3 },
    rough: 0.7, echo: 0.8,
    paths: [
      [[0.4, -5, 0, 2.6, 3.8], [0.4, 4, 0, 2.5, 3.7], [0.4, 12, -1.0, 2.3, 3.5], [3, 20, -2.4, 2.7, 4.2], [2, 28, -3.6, 3.4, 5], [0, 35, -4.2, 6, 7.6], [-1.5, 43, -4.3, 11, 11]],
      [[1.6, 52, -4.2, 3.0, 4.2], [5.5, 59, -3.7, 2.1, 3.2], [8, 66, -3.2, 2.0, 3.1], [6, 73, -3.0, 5.0, 5.4]],
      // Boca do rio de lava dos dois lados do salão
      [[-19, 39.5, -6.2, 2.2, 3.4], [-12, 41, -6.2, 2.4, 3.6]], [[9, 46, -6.2, 2.3, 3.6], [17, 47.5, -6.2, 2.2, 3.2]],
    ],
    // Leito da lava, com uma ponte natural no meio
    trench: { pts: [[-20, 39.4], [-12, 41], [-5, 43.8], [3, 44.6], [9, 46], [18, 47.6]], r: 2.3, y: -6.4, bridge: { x: -1.2, z: 44.2, w: 1.7 } },
    lava: { y: -5.25, r: 2.9 },
    glow: [],
    ores: [['enxofre', 7.4, 38.2, 1], ['obsidiana', -9.4, 47.5, 1.1], ['obsidiana', 2.6, 71.6, 1], ['enxofre', 10.4, 71, 0.9], ['ferro', -8.6, 37.6, 1]],
    stele: { id: 'chama', n: 1, x: 6.2, z: 77.2, yaw: Math.PI },
  },
  // Cisterna do deserto: a fenda fica no paredão ao sul do templo; o poço abre ao lado dele e a última sala passa por baixo
  c_sombra: {
    x: 492.5, z: -230, yaw: (9 * Math.PI) / 8, y: 13.5,
    look: { wall: 13, floor: 0, tint: [1.0, 0.94, 0.86], ftint: [0.92, 0.82, 0.70], alb: [0.42, 0.29, 0.20], wet: 0.25, kind: 4 },
    rough: 0.55, echo: 0.95,
    paths: [
      [[0, -5, 0, 2.1, 4.4], [0, 3, 0, 1.6, 4.6], [0.6, 11, -0.9, 1.55, 3.8], [-0.4, 20, -2.8, 1.9, 3.3], [-4.3, 27.4, -4.4, 1.8, 3.0], [-11.6, 32, -5.9, 1.8, 2.9], [-19, 34.3, -7.1, 2.7, 4.2], [-27, 35.4, -7.5, 9.6, 7.6]],
      // Galeria até a sala debaixo do templo
      [[-33.5, 38.2, -7.4, 2.2, 3.0], [-38, 40.2, -7.2, 1.55, 2.6], [-42.3, 42, -6.8, 1.45, 2.5], [-47.4, 45.3, -6.3, 1.6, 2.7], [-53.7, 48.7, -6.1, 4.7, 4.6]],
    ],
    // Poço cavado à mão: quase reto (wob = irregularidade)
    shafts: [{ x: -28, z: 36, r: 2.25, y0: -0.6, y1: 9.5, wob: 0.22 }],
    pits: [{ x: -28, z: 36, r: 5.6, d: 2.7 }],
    water: { y: -7.95, x: -28, z: 36, r: 6.4 },
    // O que o sol e o céu devolvem depois de bater na água e na areia: some junto com o dia
    day: true,
    glow: [{ x: 0.3, z: 8.5, s: 0, p: 2.6, y: 2.0, c: [0.30, 0.22, 0.15] }, { x: -28, z: 36, s: 0, p: 3.8, y: 2.2, c: [0.13, 0.33, 0.36] }, { x: -28, z: 36, s: 0, p: 1.8, y: 8.4, c: [0.86, 0.70, 0.52] }, { x: -21.5, z: 34.8, s: 0, p: 1.6, y: 1.4, c: [0.40, 0.27, 0.16] }],
    ores: [['cobre', -19.3, 39.4, 1], ['ferro', -31.8, 28.0, 0.9], ['cobre', -54.3, 52.7, 0.8], ['cristal', -57.0, 46.4, 0.8]],
  },
};
export const CAVE_IDS = Object.keys(CAVES);

// Referencial local -> mundo
export function toWorld(d, x, z, y = 0) {
  const s = Math.sin(d.yaw), c = Math.cos(d.yaw);
  return [d.x + x * c + z * s, d.y + y, d.z - x * s + z * c];
}
export function toLocal(d, X, Z) {
  const s = Math.sin(d.yaw), c = Math.cos(d.yaw), a = X - d.x, b = Z - d.z;
  return [a * c - b * s, a * s + b * c];
}
