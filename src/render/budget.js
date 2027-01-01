// Orçamento gráfico de cada nível, num lugar só. No celular o mesmo nível desenha menos linhas e menos geometria que no
// computador: numa tela de 6,7 polegadas a diferença não aparece, e a placa de um aparelho intermediário acompanha.
const Q = new URLSearchParams(location.search);
export const mobile = Q.has('celular') || (!Q.has('computador') && (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)));

const pick = (cel, pc) => (mobile ? cel : pc);
// Cada lista: nível baixo, médio e alto
export const BUDGET = {
  lines: pick([480, 600, 720], [480, 620, 900]), // linhas desenhadas em 100% de resolução
  film: pick(640, 0), // linhas mínimas de uma cena de cinema, que roda a 30 quadros por segundo
  canvas: pick([720, 900, 1080], [1440, 1440, 1440]), // linhas da tela onde a imagem final é ampliada e afiada
  minScale: 0.6,
  shadowTaps: pick([1, 1, 1], [1, 2, 2]), // 1 = 4 leituras por ponto, 2 = 9 leituras
  shNear: pick([768, 1024, 1536], [768, 1280, 2048]), // lado do mapa de sombra perto
  shHalf: pick([20, 26, 32], [22, 30, 36]), // metros cobertos para cada lado
  shSkip: pick([2, 2, 2], [2, 1, 1]), // refaz a sombra perto a cada tantos quadros
  shFar: pick([16, 768, 1024], [16, 1024, 1536]),
  refl: pick([0, 0.33, 0.42], [0, 0.33, 0.5]), // reflexo na água, em fração da imagem
  reflSkip: pick(2, 1),
  vol: pick([7, 9, 12], [9, 14, 20]), // passos da névoa com luz
  bloom: pick(4, 2), // primeira redução do brilho
  dof: pick(0, 0.16), // desfoque de lente andando (cenas e menus usam sempre)
  blades: pick([230, 400, 600], [270, 540, 860]), // lâminas de grama em cada 4 × 4 m
  grassR: pick([16, 25, 36], [17, 28, 44]),
  tree0: pick([18, 25, 32], [20, 30, 42]), // até onde a árvore tem o modelo completo
  tree1: pick([60, 90, 122], [66, 104, 146]), // até onde ela tem volume
  plantK: pick([0.5, 0.7, 0.9], [0.55, 0.8, 1.05]),
  aniso: pick(2, 4), // filtro das texturas vistas de raspão
  ground: pick([56, 80, 104], [58, 90, 116]), // malha fina do relevo
};
