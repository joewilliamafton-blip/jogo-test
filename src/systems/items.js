// Banco de dados do jogo: itens, receitas, plantações, peixes e construções.
export const CATS = [
  ['todos', 'Tudo'], ['recurso', 'Recursos'], ['material', 'Materiais'], ['ferramenta', 'Ferramentas'], ['arma', 'Armas'], ['comida', 'Comida'],
  ['semente', 'Sementes'], ['consumivel', 'Consumíveis'], ['equipamento', 'Equipamento'], ['diverso', 'Diversos'],
];
const I = {};
const add = (cat, list) => {
  for (const [id, name, w, max, desc, o = {}] of list) I[id] = { id, name, cat, w, max, desc, model: o.model || id, ...o };
};

add('recurso', [
  ['galho', 'Galho', 0.35, 30, 'Galho seco e firme. Base de quase toda ferramenta.', { fuel: 40, den: 0.55 }],
  ['galhoG', 'Galho longo', 0.7, 15, 'Vara comprida e reta, tirada da copa das árvores.', { fuel: 70, den: 0.55 }],
  ['pedra', 'Pedra pequena', 0.5, 30, 'Cabe na mão e lasca bem.', { den: 2.6, snd: 'pedra' }],
  ['fibra', 'Fibra vegetal', 0.05, 60, 'Fios resistentes de plantas. Servem para amarrar.', { fuel: 8, den: 0.4 }],
  ['folhas', 'Folhas largas', 0.05, 60, 'Boas para cobrir abrigos.', { fuel: 6, den: 0.3 }],
  ['bambu', 'Bambu', 0.6, 30, 'Leve e muito forte. Cresce em touceiras na mata. Bom para paredes, pisos e telhados.', { fuel: 45, den: 0.35 }],
  ['casca', 'Casca de árvore', 0.12, 40, 'Seca, acende fácil.', { fuel: 26, den: 0.4 }],
  ['madeira', 'Lenha', 1.1, 20, 'Madeira rachada de um tronco derrubado.', { fuel: 150, den: 0.62 }],
  ['resina', 'Resina', 0.1, 20, 'Seiva endurecida. Cola e mantém o fogo aceso.', { fuel: 90, den: 0.9 }],
  ['concha', 'Concha', 0.08, 30, 'Trazida pelas ondas. Lascada, vira anzol.', { den: 1.8, snd: 'pedra' }],
  ['carvao', 'Carvão', 0.25, 40, 'Queima devagar e muito quente.', { fuel: 260, den: 0.8, snd: 'pedra' }],
  ['obsidiana', 'Obsidiana', 0.4, 20, 'Vidro vulcânico. Corta como navalha.', { den: 2.4, snd: 'cristal' }],
  ['ferro', 'Minério de ferro', 0.8, 20, 'Pesado e avermelhado. Precisa de um forno.', { den: 4.2, snd: 'pedra' }],
  ['cobre', 'Minério de cobre', 0.75, 20, 'Manchas verdes sobre a rocha. Precisa de um forno.', { den: 4, snd: 'pedra' }],
  ['enxofre', 'Enxofre', 0.4, 20, 'Amarelo e de cheiro forte. Comum perto do vulcão. Base dos sinalizadores.', { den: 2, snd: 'pedra' }],
  ['cristal', 'Cristal violeta', 0.3, 30, 'Emite um brilho próprio e vibra de leve na mão.', { den: 2.4, snd: 'cristal' }],
  ['barro', 'Barro', 0.4, 60, 'Massa de terra molhada, tirada da beira de rio e lago. Fecha paredes e vira adobe.', { den: 1.7, snd: 'terra' }],
  ['areia', 'Areia', 0.4, 60, 'Fina e limpa, da praia ou do deserto. No forno, derrete e vira vidro.', { den: 1.5, snd: 'terra' }],
  ['couro', 'Couro cru', 0.6, 15, 'Pele limpa de um animal.', { den: 0.9 }],
  ['pena', 'Pena', 0.01, 40, 'Leve e colorida.', { den: 0.1 }],
]);
add('material', [
  ['corda', 'Corda', 0.25, 20, 'Fibras trançadas. Aguenta peso.', { den: 0.6 }],
  ['lamina', 'Lâmina de pedra', 0.4, 15, 'Pedra lascada até ficar com fio.', { den: 2.6, snd: 'pedra', model: 'obsidiana2' }],
  ['tabua', 'Tábua', 0.9, 20, 'Madeira cortada e aplainada.', { fuel: 110, den: 0.6 }],
  ['adobe', 'Adobe', 0.6, 40, 'Bloco de barro com palha, moldado e seco ao sol. Queimado no forno, vira tijolo.', { den: 1.6, snd: 'pedra' }],
  ['tijolo', 'Tijolo', 0.5, 40, 'Barro queimado no forno. Chuva nenhuma desmancha.', { den: 1.8, snd: 'pedra' }],
  ['vidro', 'Vidro', 0.4, 20, 'Placa transparente, derretida da areia.', { den: 2.4, snd: 'cristal' }],
  ['linha', 'Linha de pesca', 0.05, 10, 'Fina e difícil de ver na água.', { den: 0.6 }],
  ['anzol', 'Anzol', 0.02, 20, 'Gancho pequeno e afiado. Vai na vara reforçada e na isca brilhante.', { den: 7 }],
  ['lingote', 'Lingote de ferro', 1.2, 20, 'Ferro limpo, pronto para forjar.', { den: 7.5, snd: 'metal' }],
  ['lingoteC', 'Lingote de cobre', 1.2, 20, 'Conduz eletricidade muito bem.', { den: 8, snd: 'metal' }],
  ['tecido', 'Tecido', 0.15, 20, 'Retalhos de assentos e malas.', { fuel: 12, den: 0.6 }],
  ['sucata', 'Sucata de avião', 0.6, 20, 'Alumínio torcido e parafusos.', { den: 2.7, snd: 'metal' }],
  ['fio', 'Fio de cobre', 0.12, 20, 'Fiação elétrica reaproveitada.', { den: 4 }],
  // Peças de veículo
  ['rolamento', 'Rolamento', 0.2, 20, 'Dois anéis de aço com esferas no meio. Gira quase sem atrito.', { den: 7.5, snd: 'metal' }],
  ['pneu', 'Pneu', 9, 4, 'Já montado no aro, com garras para lama. Serve no jipe.', { den: 1.1 }],
  ['vela', 'Vela de ignição', 0.1, 12, 'Solta a faísca que queima o combustível dentro do motor.', { den: 3, snd: 'metal' }],
  ['batCarro', 'Bateria', 12, 2, 'Placas de metal em ácido. Dá a partida e acende os faróis.', { den: 2.2, snd: 'metal' }],
  ['correia', 'Correia do motor', 0.3, 6, 'Leva a força do motor até o ventilador que o esfria.', { den: 1.1 }],
  ['helice', 'Hélice', 3, 1, 'Duas pás de madeira coladas, lixadas e com ponta de cobre.', { den: 0.7 }],
  ['gasolina', 'Galão de combustível', 4.5, 4, 'Cinco litros. Abastece qualquer motor.', { den: 1 }],
]);
const T = (kind, o) => ({ max: 1, tool: { kind, reach: 2.4, ...o } });
add('ferramenta', [
  ['machado', 'Machado de pedra', 1.6, 1, 'Derruba árvores e racha troncos. Fraco contra pedra.', T('axe', { pow: 1, dur: 90, dmg: 14, stam: 9 })],
  ['machadoF', 'Machado de ferro', 2.0, 1, 'Corta quase o dobro a cada golpe.', T('axe', { pow: 1.9, dur: 260, dmg: 20, stam: 9 })],
  ['machadoE', 'Machado de emergência', 1.5, 1, 'Aço vermelho do cockpit. Corta madeira e arromba chapa, porta e cadeado.', T('axe', { pow: 1.35, dur: 320, dmg: 18, stam: 8 })],
  ['picareta', 'Picareta de pedra', 1.9, 1, 'Quebra rochas e veios de minério.', T('pick', { pow: 1, tier: 1, dur: 90, dmg: 11, stam: 10 })],
  ['picaretaF', 'Picareta de ferro', 2.4, 1, 'Quebra até os cristais gigantes.', T('pick', { pow: 1.9, tier: 2, dur: 260, dmg: 16, stam: 10 })],
  ['pa', 'Pá', 1.5, 1, 'Cava barro, areia e cascalho. Rende muito mais do que com a mão.', T('shovel', { pow: 1, dur: 100, dmg: 9, stam: 6 })],
  ['paF', 'Pá de ferro', 1.8, 1, 'Entra fundo na terra e tira quase o dobro de uma vez.', T('shovel', { pow: 1.8, dur: 280, dmg: 14, stam: 6 })],
  ['enxada', 'Enxada', 1.4, 1, 'Prepara a terra para o plantio.', T('hoe', { pow: 1, dur: 110, dmg: 8, stam: 7 })],
  ['vara', 'Vara de pesca', 0.8, 1, 'Precisa de isca para dar resultado.', T('rod', { pow: 1, dur: 70, dmg: 3, stam: 0, cast: 15, line: 1, carry: 'rod' })],
  ['varaF', 'Vara reforçada', 1.0, 1, 'Molinete e guias de metal. Lança mais longe e a linha aguenta mais.', T('rod', { pow: 1.4, dur: 200, dmg: 3, stam: 0, cast: 24, line: 1.7, carry: 'rod', model: 'varaF' })],
  ['martelo', 'Martelo de pedra', 1.0, 1, 'Abre o menu de construção e conserta estruturas.', T('hammer', { pow: 1, dur: 200, dmg: 9, stam: 6 })],
  ['tocha', 'Tocha', 0.7, 5, 'Ilumina, aquece um pouco e afasta animais.', { tool: { kind: 'torch', dur: 420, dmg: 7, stam: 6, reach: 2.2, carry: 'raise' } }],
  ['isqueiro', 'Isqueiro', 0.05, 1, 'Veio na bagagem do voo. Acende na hora, até o gás acabar.', { tool: { kind: 'spark', dur: 60 }, max: 1, den: 1.2 }],
  ['pederneira', 'Pederneira', 0.15, 1, 'Pedra e aço que soltam faísca. Acende o fogo bem mais rápido que girar um graveto.', { tool: { kind: 'spark', dur: 90 }, max: 1, den: 3, snd: 'pedra' }],
  ['lupa', 'Lupa', 0.3, 1, 'Junta a luz do sol num ponto e queima a isca. Não gasta nunca, mas só funciona de dia, com sol.', { tool: { kind: 'spark' }, max: 1, den: 2, snd: 'cristal' }],
  ['cuia', 'Cuia de coco', 0.3, 1, 'Guarda água para beber, regar ou ferver.', { tool: { kind: 'water', cap: 4, reach: 2.4, carry: 'cup' }, max: 1 }],
  ['cantil', 'Cantil de alumínio', 0.4, 1, 'Veio do avião. Leva bastante água.', { tool: { kind: 'water', cap: 8, reach: 2.4, carry: 'cup' }, max: 1 }],
]);
add('arma', [
  ['clava', 'Clava de madeira', 1.9, 1, 'Pesada, com puas de madeira na ponta. Segure o ataque para um golpe forte.', T('club', { dur: 110, dmg: 22, stam: 11, reach: 2.2 })],
  ['faca', 'Faca de caça', 0.3, 1, 'Leve e rápida. Aproveita melhor a carne e o couro de um animal.', T('knife', { dur: 240, dmg: 15, stam: 4, reach: 1.9 })],
  ['lanca', 'Lança de pedra', 1.3, 1, 'Alcance longo e golpe reto.', T('spear', { dur: 100, dmg: 26, stam: 9, reach: 3.0, carry: 'spear' })],
  ['lancaF', 'Lança de obsidiana', 1.4, 1, 'Ponta de vidro vulcânico. A melhor arma da ilha.', T('spear', { dur: 190, dmg: 42, stam: 9, reach: 3.1, carry: 'spear' })],
  ['arco', 'Arco de caça', 0.8, 1, 'Segure o ataque para puxar a corda e solte para atirar. Quanto mais puxada, mais longe e mais forte. Usa flechas.', T('bow', { dur: 160, dmg: 6, stam: 5, reach: 1.7, carry: 'bow' })],
  ['flecha', 'Flecha de pedra', 0.05, 24, 'Ponta lascada e três penas. Dá para arrancar do alvo e usar de novo.', { den: 0.6 }],
]);
const F = (h, w, o = {}) => ({ food: { h, w, ...o }, den: 0.9 });
add('comida', [
  ['banana', 'Bananas', 0.3, 12, 'Doces e cheias de energia.', F(16, 5, { st: 25 })],
  ['coco', 'Coco', 0.9, 8, 'Água fresca e polpa. A casca vira uma cuia.', { ...F(10, 28), den: 0.75 }],
  ['acai', 'Açaí', 0.2, 12, 'Frutinhas escuras do alto da palmeira.', F(13, 7, { st: 20 })],
  ['tamara', 'Tâmaras', 0.2, 12, 'Muito doces. Comuns nos oásis.', F(18, 2, { st: 25 })],
  ['figo', 'Figo-da-mata', 0.12, 16, 'Macio e perfumado.', F(9, 6)],
  ['cactoF', 'Fruto de cacto', 0.15, 16, 'Mata a sede no deserto.', F(6, 16)],
  ['fruta', 'Fruto de lumina', 0.15, 12, 'Brilha por dentro. Devolve o fôlego na hora.', F(8, 8, { st: 100, hp: 6, warm: 30 })],
  ['cogumelo', 'Cogumelo-pardo', 0.08, 20, 'Cru não sustenta. Serve de isca e engrossa o ensopado.', F(6, 1)],
  ['cogumeloV', 'Cogumelo-lume', 0.08, 20, 'Cru faz mal. Fervido, vira remédio.', F(3, 0, { bad: 0.8 })],
  ['batata', 'Batata', 0.2, 20, 'Crua é dura. Assada, sustenta.', { ...F(6, 1), seed: 'batata' }],
  ['batataA', 'Batata assada', 0.2, 16, 'Quente e macia por dentro.', F(26, 0, { hp: 3, warm: 40 })],
  ['cenoura', 'Cenoura', 0.12, 20, 'Crocante.', { ...F(9, 4), seed: null }],
  ['milho', 'Milho', 0.25, 16, 'Espiga dourada.', F(11, 3)],
  ['milhoA', 'Milho assado', 0.25, 16, 'Tostado na brasa.', F(24, 0, { hp: 3, warm: 40 })],
  ['feijao', 'Vagem', 0.1, 24, 'Rica em proteína.', F(10, 2)],
  ['repolho', 'Repolho', 0.6, 10, 'Folhas firmes e úmidas.', F(17, 9)],
  ['pimenta', 'Pimenta', 0.05, 30, 'Esquenta o corpo por um bom tempo.', F(2, -4, { warm: 150 })],
  ['rosetaF', 'Roseta-lume', 0.1, 16, 'Flor da ilha que só cresce plantada. Cura e ilumina.', F(12, 12, { hp: 16, st: 40 })],
  ['carne', 'Carne crua', 0.5, 12, 'Precisa de fogo.', F(8, 0, { bad: 0.6 })],
  ['carneA', 'Carne assada', 0.45, 12, 'Refeição completa.', F(38, 0, { hp: 8, warm: 40 })],
  ['peixeA', 'Peixe assado', 0.4, 12, 'Pele crocante.', F(30, 0, { hp: 6, warm: 40 })],
  ['ensopado', 'Ensopado', 0.7, 6, 'Legumes e carne no mesmo caldo. O melhor prato da ilha.', { ...F(55, 26, { hp: 18, st: 60, warm: 120 }), model: 'cuia2' }],
  ['racao', 'Comida enlatada', 0.45, 10, 'Refeição de bordo, pronta para comer.', F(32, 4)],
  ['barra', 'Barra de cereal', 0.08, 12, 'Da maleta de emergência.', F(15, -2, { st: 30 })],
  ['agua', "Garrafa d'água", 0.5, 8, 'Água limpa do carrinho de bordo.', F(0, 38)],
]);
add('semente', [
  ['s_batata', 'Batata-semente', 0.1, 30, 'Plante em terra preparada.', { seed: 'batata', model: 'semente' }],
  ['s_cenoura', 'Sementes de cenoura', 0.01, 60, 'Plante em terra preparada.', { seed: 'cenoura', model: 'semente' }],
  ['s_milho', 'Grãos de milho', 0.01, 60, 'Plante em terra preparada.', { seed: 'milho', model: 'sementeM' }],
  ['s_feijao', 'Feijões', 0.01, 60, 'Plante em terra preparada.', { seed: 'feijao', model: 'sementeF' }],
  ['s_repolho', 'Sementes de repolho', 0.01, 60, 'Plante em terra preparada.', { seed: 'repolho', model: 'semente' }],
  ['s_pimenta', 'Sementes de pimenta', 0.01, 60, 'Plante em terra preparada.', { seed: 'pimenta', model: 'sementeP' }],
  ['s_roseta', 'Bulbo de roseta', 0.03, 30, 'Pulsa devagar. Só vinga em terra bem úmida.', { seed: 'roseta', model: 'sementeR' }],
]);
add('consumivel', [
  ['bandagem', 'Bandagem', 0.05, 10, 'Recupera 35 de saúde.', { use: { hp: 35 }, den: 0.5 }],
  ['remedio', 'Remédio', 0.15, 10, 'Chá de cogumelo-lume. Recupera saúde e corta o mal-estar.', { use: { hp: 50, cure: 1 }, den: 0.9 }],
  ['isca', 'Isca', 0.02, 40, 'Minhoca gorda. Os peixes mordem mais rápido.', { bait: 1, den: 1 }],
  ['iscaB', 'Isca brilhante', 0.03, 40, 'Lasca de cristal com pena. Atrai peixes raros.', { bait: 2, model: 'cristal', den: 1 }],
  ['sinalizador', 'Sinalizador', 0.3, 5, 'Queima por dois minutos com luz vermelha muito forte.', { tool: { kind: 'flare', dur: 120, carry: 'raise' }, den: 1 }],
]);
add('equipamento', [
  ['cachecol', 'Cachecol de couro', 0.5, 1, 'Protege do frio da montanha.', { wear: 'pescoco', cold: 9, den: 0.5 }],
  ['chapeu', 'Chapéu de palha', 0.2, 1, 'Protege do sol do deserto.', { wear: 'cabeca', heat: 8, den: 0.2 }],
  ['mochilaG', 'Bolsas extras', 0.8, 1, 'Presas à mochila. Aumentam a carga em 20 kg.', { wear: 'costas', cap: 20, den: 0.5 }],
  // Veículos leves, que se leva nas costas até o lugar da descida
  ['rolima', 'Carrinho de rolimã', 12, 1, 'Vai nas costas até o alto da ladeira. Use para pôr no chão.', { tool: { kind: 'veic', dur: 100 }, den: 0.5 }],
  ['treno', 'Trenó', 16, 1, 'Vai nas costas até a neve. Use para pôr no chão.', { tool: { kind: 'veic', dur: 100 }, den: 0.5 }],
  ['planador', 'Planador dobrado', 17, 1, 'Asa de bambu e pano num fardo só. Vai nas costas até o alto do morro. Use para abrir.', { tool: { kind: 'veic', dur: 100 }, den: 0.5 }],
  ['patinete', 'Patinete de madeira', 9, 1, 'Vai nas costas onde não dá para andar nele. Use para pôr no chão.', { tool: { kind: 'veic', dur: 100 }, den: 0.5 }],
]);
add('diverso', [
  ['bateria', 'Bateria do avião', 3.5, 1, 'Ainda guarda carga. Parte do farol de resgate.', { key: 1, den: 3 }],
  ['circuito', 'Módulo de rádio', 0.5, 1, 'Placa intacta de um transmissor. Parte do farol de resgate.', { key: 1, den: 2 }],
  ['lente', 'Lente do altar', 1.2, 1, 'Cristal lapidado com perfeição. Parte do farol de resgate.', { key: 1, den: 3 }],
  ['antena', 'Antena', 0.8, 1, 'Resistiu ao calor do vulcão. Parte do farol de resgate.', { key: 1, den: 3 }],
]);

// ---- Peixes: habitat, hora ativa, força na linha e peso ----
export const FISH = {
  piaba: { name: 'Piaba', hab: ['rio', 'lago'], w: [0.05, 0.12], f: 0.25, rar: 5, food: 0.5, hours: null },
  tilapia: { name: 'Tilápia', hab: ['lago', 'rio'], w: [0.4, 1.3], f: 0.5, rar: 4, food: 1 },
  traira: { name: 'Traíra', hab: ['lago', 'rio'], w: [0.6, 2.1], f: 0.8, rar: 2, food: 1.2, hours: [17, 7] },
  tucunare: { name: 'Tucunaré', hab: ['lago', 'rio'], w: [1.0, 4.2], f: 1.05, rar: 1.4, food: 1.6, hours: [6, 18] },
  truta: { name: 'Truta-da-geleira', hab: ['gelo'], w: [0.6, 2.4], f: 0.75, rar: 5, food: 1.3 },
  sardinha: { name: 'Sardinha', hab: ['mar'], w: [0.06, 0.15], f: 0.25, rar: 5, food: 0.5 },
  papagaio: { name: 'Peixe-papagaio', hab: ['mar'], w: [0.5, 2.0], f: 0.65, rar: 3, food: 1, hours: [7, 18] },
  robalo: { name: 'Robalo', hab: ['mar', 'lagoa'], w: [1.0, 5.0], f: 1.05, rar: 2, food: 1.6 },
  baiacu: { name: 'Baiacu', hab: ['mar', 'lagoa'], w: [0.3, 1.0], f: 0.45, rar: 1.6, food: 0, bad: 1 },
  garoupa: { name: 'Garoupa', hab: ['mar'], w: [2.5, 9.0], f: 1.4, rar: 0.9, food: 2.2 },
  lumi: { name: 'Lumi', hab: ['cristal'], w: [0.2, 0.7], f: 0.7, rar: 5, food: 1, glow: 1 },
};
for (const k in FISH) {
  const f = FISH[k];
  I[k] = { id: k, name: f.name, cat: 'comida', w: (f.w[0] + f.w[1]) / 2, max: 8, model: k, den: 0.95, fish: 1, desc: f.bad ? 'Bonito, mas venenoso. Não coma.' : f.glow ? 'Brilha no escuro. Só existe nos lagos de cristal.' : 'Fresco. Asse antes de comer.', food: { h: Math.round(5 * (f.food || 1)), w: 0, bad: f.bad ? 1 : 0.35, ...(f.bad ? { hurt: 25 } : {}) } };
}
export const ITEMS = I;

// ---- Receitas ----
const R = (out, n, need, o = {}) => ({ id: out, out, n, need, t: 1.6, group: 'mao', ...o });
export const RECIPES = [
  R('machado', 1, [['pedra', 1], ['galho', 2], ['fibra', 3]], { g: 'Ferramentas' }),
  R('picareta', 1, [['pedra', 2], ['galho', 2], ['fibra', 3]], { g: 'Ferramentas' }),
  R('corda', 1, [['fibra', 5]], { g: 'Materiais' }),
  R('clava', 1, [['galho', 3], ['fibra', 2]], { g: 'Armas' }),
  R('vara', 1, [['galhoG', 3], ['fibra', 3], ['linha|corda', 1]], { g: 'Ferramentas' }),
  R('lanca', 1, [['galhoG', 2], ['fibra', 2], ['pedra', 1]], { g: 'Armas' }),
  R('arco', 1, [['galhoG', 2], ['corda', 1], ['fibra', 2]], { g: 'Armas' }),
  R('flecha', 4, [['galho', 2], ['pedra', 1], ['pena', 2], ['fibra', 1]], { g: 'Armas' }),
  R('lamina', 1, [['pedra', 2]], { g: 'Materiais' }),
  R('enxada', 1, [['galho', 2], ['lamina', 1], ['fibra', 3]], { g: 'Ferramentas' }),
  R('pa', 1, [['galhoG', 1], ['lamina', 1], ['fibra', 4]], { g: 'Ferramentas' }),
  R('martelo', 1, [['pedra', 1], ['galho', 1], ['corda', 1]], { g: 'Ferramentas' }),
  R('tocha', 1, [['galho', 1], ['fibra', 3], ['resina|casca', 1]], { g: 'Ferramentas' }),
  R('pederneira', 1, [['pedra', 2], ['sucata', 1], ['fibra', 1]], { g: 'Ferramentas' }),
  R('lupa', 1, [['vidro', 1], ['galho', 1], ['fibra', 2]], { g: 'Ferramentas', st: 'bancada' }),
  R('galho', 4, [['madeira', 1]], { g: 'Materiais' }),
  R('adobe', 4, [['barro', 3], ['fibra|folhas', 2]], { g: 'Materiais' }),
  R('isca', 3, [['cogumelo|figo|carne|cactoF', 1]], { g: 'Pesca' }),
  R('cuia', 1, [['coco', 1]], { g: 'Ferramentas' }),
  R('linha', 1, [['fibra', 4], ['resina', 1]], { g: 'Pesca' }),
  R('anzol', 1, [['concha', 2]], { id: 'anzolC', name: 'Anzol de concha', desc: 'Concha lascada e afiada na pedra. Prende tão bem quanto o de metal e dispensa bancada.', g: 'Pesca' }),
  R('bandagem', 1, [['tecido', 1], ['fibra', 2]], { g: 'Saúde' }),
  R('s_batata', 2, [['batata', 1]], { g: 'Plantio' }),
  R('s_cenoura', 2, [['cenoura', 1]], { g: 'Plantio' }),
  R('s_milho', 3, [['milho', 1]], { g: 'Plantio' }),
  R('s_feijao', 3, [['feijao', 1]], { g: 'Plantio' }),
  R('s_repolho', 2, [['repolho', 1]], { g: 'Plantio' }),
  R('s_pimenta', 3, [['pimenta', 1]], { g: 'Plantio' }),
  R('chapeu', 1, [['folhas', 10], ['fibra', 6]], { g: 'Equipamento' }),
  // Bancada
  R('tabua', 2, [['madeira', 1]], { g: 'Materiais', st: 'bancada' }),
  R('anzol', 3, [['sucata', 1]], { g: 'Pesca', st: 'bancada' }),
  R('varaF', 1, [['galhoG', 2], ['linha', 2], ['anzol', 1], ['sucata', 2], ['corda', 1]], { g: 'Pesca', st: 'bancada' }),
  R('iscaB', 3, [['cristal', 1], ['pena', 2], ['anzol', 1]], { g: 'Pesca', st: 'bancada' }),
  R('lancaF', 1, [['galhoG', 2], ['obsidiana', 2], ['corda', 1], ['couro', 1]], { g: 'Armas', st: 'bancada' }),
  R('machadoF', 1, [['lingote', 2], ['galhoG', 1], ['couro', 1], ['corda', 1]], { g: 'Ferramentas', st: 'bancada' }),
  R('paF', 1, [['lingote', 2], ['galhoG', 1], ['corda', 1]], { g: 'Ferramentas', st: 'bancada' }),
  R('picaretaF', 1, [['lingote', 3], ['galhoG', 1], ['couro', 1], ['corda', 1]], { g: 'Ferramentas', st: 'bancada' }),
  R('cachecol', 1, [['couro', 2], ['tecido', 1], ['fibra', 4]], { g: 'Equipamento', st: 'bancada' }),
  R('mochilaG', 1, [['couro', 4], ['corda', 3], ['tecido', 2]], { g: 'Equipamento', st: 'bancada' }),
  R('fio', 2, [['lingoteC', 1]], { g: 'Materiais', st: 'bancada' }),
  R('rolamento', 2, [['lingote', 1]], { g: 'Veículos', st: 'bancada' }),
  R('vela', 2, [['lingote', 1], ['fio', 1], ['barro', 1]], { g: 'Veículos', st: 'bancada' }),
  R('correia', 1, [['couro', 2], ['resina', 1]], { g: 'Veículos', st: 'bancada', desc: 'Tiras de couro coladas com resina. Serve no lugar da correia de borracha.' }),
  R('pneu', 1, [['couro', 4], ['corda', 4], ['resina', 4]], { g: 'Veículos', st: 'bancada', name: 'Pneu de couro', desc: 'Couro cru esticado sobre corda enrolada e endurecido com resina. Roda como o de borracha.' }),
  R('batCarro', 1, [['lingoteC', 2], ['lingote', 1], ['enxofre', 3], ['@agua', 1]], { g: 'Veículos', st: 'bancada' }),
  R('helice', 1, [['tabua', 4], ['resina', 3], ['lingoteC', 1]], { g: 'Veículos', st: 'bancada' }),
  R('sinalizador', 1, [['enxofre', 2], ['carvao', 1], ['resina', 1], ['casca', 2]], { g: 'Ferramentas', st: 'bancada' }),
  // Fogueira
  R('carneA', 1, [['carne', 1]], { g: 'Cozinha', st: 'fogo', t: 3 }),
  R('peixeA', 1, [['@peixe', 1]], { g: 'Cozinha', st: 'fogo', t: 3 }),
  R('batataA', 1, [['batata', 1]], { g: 'Cozinha', st: 'fogo', t: 3 }),
  R('milhoA', 1, [['milho', 1]], { g: 'Cozinha', st: 'fogo', t: 3 }),
  R('cuia', 1, [['@crua', 1]], { id: 'ferver', boil: 1, name: 'Ferver água', desc: 'Deixa segura a água de rio e de lago que está na cuia ou no cantil. Não tira o sal do mar.', g: 'Cozinha', st: 'fogo', t: 4 }),
  R('ensopado', 1, [['carne|@peixe', 1], ['batata|cenoura|repolho', 1], ['feijao|milho|cogumelo', 1], ['@agua', 1]], { g: 'Cozinha', st: 'fogo', t: 4 }),
  R('remedio', 1, [['cogumeloV', 2], ['@agua', 1]], { g: 'Saúde', st: 'fogo', t: 3 }),
  R('carvao', 2, [['madeira', 1]], { g: 'Materiais', st: 'fogo', t: 3 }),
  // Forno
  R('lingote', 1, [['ferro', 2], ['carvao', 1]], { g: 'Metal', st: 'forno', t: 4 }),
  R('lingoteC', 1, [['cobre', 2], ['carvao', 1]], { g: 'Metal', st: 'forno', t: 4 }),
  R('tijolo', 4, [['adobe', 4], ['carvao', 1]], { g: 'Materiais', st: 'forno', t: 4 }),
  R('vidro', 1, [['areia', 3], ['carvao', 1]], { g: 'Materiais', st: 'forno', t: 4 }),
  R('gasolina', 1, [['resina', 4], ['coco', 3]], { g: 'Veículos', st: 'forno', t: 5, desc: 'Resina destilada com óleo de coco. Queima no motor como gasolina e enche um galão de cinco litros.' }),
];
export const STATION = { bancada: 'bancada', fogo: 'fogueira acesa', forno: 'forno aceso' };

// ---- Construções ----
export const BUILDS = {
  fogueira: { name: 'Fogueira', desc: 'Luz, calor e comida quente. Apaga na chuva sem cobertura.', need: [['galho', 5], ['pedra', 4], ['fibra', 2]], r: 0.7, slope: 0.35, hp: 60 },
  cama: { name: 'Saco de dormir', desc: 'Durma até amanhecer e salve o jogo.', need: [['folhas', 12], ['fibra', 8], ['galho', 2]], r: 1.0, slope: 0.3, hp: 50 },
  abrigo: { name: 'Abrigo de folhas', desc: 'Protege da chuva, do vento, do frio e do sol.', need: [['galhoG', 6], ['folhas', 20], ['corda', 2], ['madeira', 2]], r: 1.9, slope: 0.28, hp: 160 },
  caixa: { name: 'Caixa de madeira', desc: 'Guarda 20 pilhas de itens.', need: [['tabua', 5], ['corda', 1]], r: 0.7, slope: 0.35, hp: 120 },
  bancada: { name: 'Bancada', desc: 'Libera ferramentas de metal, tábuas e equipamentos.', need: [['madeira', 5], ['pedra', 4], ['corda', 2]], r: 1.1, slope: 0.25, hp: 150 },
  forno: { name: 'Forno de pedra', desc: 'Funde minério em lingotes.', need: [['pedra', 14], ['madeira', 3], ['fibra', 4]], r: 1.0, slope: 0.25, hp: 220 },
  coletor: { name: 'Coletor de chuva', desc: 'Junta água potável quando chove. Orvalho rende pouco.', need: [['galhoG', 4], ['folhas', 10], ['tecido|couro', 1], ['corda', 1]], r: 1.0, slope: 0.3, hp: 90 },
  poste: { name: 'Tocha de chão', desc: 'Luz fixa para o acampamento.', need: [['galhoG', 1], ['fibra', 4], ['resina|casca', 2]], r: 0.35, slope: 0.6, hp: 40, tocha: 1 },
  tochaP: { name: 'Tocha de parede', desc: 'Prende em parede, pilar, escada, pedra e tronco. Dá para pegar de volta, acesa ou apagada.', need: [['tocha', 1]], r: 0.2, slope: 9, hp: 40, tocha: 1, mural: 1 },
  cerca: { name: 'Cerca', desc: 'Mantém os animais longe da horta.', need: [['galho', 6], ['corda', 1]], r: 1.0, slope: 0.6, hp: 90, line: 1 },
  // Veículos: depois de prontos saem do sistema de obras e passam para a frota (vehicles/fleet.js)
  rolima: { veic: 1, name: 'Carrinho de rolimã', desc: 'Tábua, dois eixos e quatro rolamentos. Não tem motor: escolha uma ladeira. A alavanca é o freio.', need: [['tabua', 4], ['galhoG', 2], ['corda', 2], ['rolamento', 4]], r: 0.7, slope: 1, hp: 160 },
  treno: { veic: 1, name: 'Trenó', desc: 'Patins de madeira com sola de ferro. Voa na neve e no gelo; na terra e na areia arrasta quase parado.', need: [['tabua', 5], ['galhoG', 4], ['corda', 4], ['lingote', 2]], r: 0.9, slope: 1, hp: 200 },
  patinete: { veic: 1, name: 'Patinete de madeira', desc: 'Empurre com o pé e deixe rolar. Deita na curva, pula raiz e vai nas costas quando o caminho aperta.', need: [['tabua', 3], ['galhoG', 2], ['corda', 1], ['rolamento', 2]], r: 0.7, slope: 1, hp: 140 },
  bicicleta: { veic: 1, name: 'Bicicleta de bambu', desc: 'Quadro de bambu amarrado com fibra e resina, transmissão de couro. É o jeito mais rápido de andar sem motor. O cesto leva 6 pilhas.', need: [['bambu', 8], ['couro', 4], ['corda', 4], ['resina', 4], ['rolamento', 4], ['correia', 1]], r: 0.9, slope: 1, hp: 220 },
  carrinho: { veic: 1, name: 'Carrinho de mão', desc: 'Leva 160 quilos em 12 pilhas, empurrado a pé. Serve de caixa durante a obra e despeja tudo de uma vez.', need: [['tabua', 5], ['galhoG', 4], ['corda', 2], ['lingote', 1]], r: 0.8, slope: 1, hp: 180 },
  velejador: { veic: 1, name: 'Carro a vela', desc: 'Três rodas de tábua e uma vela de retalhos. Com vento de lado voa na praia e no deserto. O cesto leva 8 pilhas.', need: [['bambu', 12], ['tabua', 6], ['corda', 8], ['tecido|couro', 8], ['rolamento', 4]], r: 1.5, slope: 1, hp: 320 },
  planador: { veic: 1, name: 'Planador', desc: 'Asa delta de bambu, corda e retalhos. Corra ladeira abaixo para decolar e pilote com o peso do corpo. Dobra num fardo e vai nas costas.', need: [['bambu', 10], ['tecido|couro', 8], ['corda', 8], ['resina', 2]], r: 2.2, slope: 1, hp: 140 },
  balao: { veic: 1, name: 'Balão de ar quente', desc: 'Cesto de vime, fogareiro de sucata e um pano enorme de retalhos. O fogo faz subir, a tampa do topo faz descer, e o vento de cada altura leva para um lado. Queima lenha.', need: [['tecido|couro', 14], ['bambu', 8], ['corda', 12], ['fibra', 20], ['resina', 6], ['sucata', 4]], r: 1.2, slope: 1, hp: 260 },
  canoa: { veic: 1, name: 'Canoa de tronco', desc: 'Um tronco só, cavado a fogo. Firme, leva 90 quilos em 10 pilhas e aguenta batida. Monte na beira da água.', need: [['madeira', 12], ['resina', 3], ['corda', 1]], r: 1.3, slope: 1, hp: 420 },
  caiaque: { veic: 1, name: 'Caiaque de couro', desc: 'Varas amarradas e couro esticado com resina. O mais rápido a remo e o mais leve; pedra e batida furam o couro.', need: [['galhoG', 8], ['couro|tecido', 5], ['corda', 4], ['resina', 4]], r: 1.3, slope: 1, hp: 240 },
  jangada: { veic: 1, name: 'Jangada', desc: 'Seis paus, vela de retalhos e remo de popa. Leva 200 quilos em 16 pilhas, tem âncora, e dá para andar e pescar em cima dela.', need: [['madeira', 14], ['tabua', 3], ['corda', 10], ['bambu', 3], ['tecido|couro', 6], ['pedra', 2]], r: 1.8, slope: 1, hp: 700 },
};
// Nas árvores: o que se vê aqui é o gasto do menor tamanho. Ele cresce com a altura ou com o vão, e quem faz a conta é alturas.js
Object.assign(BUILDS, {
  degraus: { alto: 1, name: 'Degraus no tronco', desc: 'Tábuas pregadas na casca, uma a cada 30 centímetros. Servem até em tronco grosso demais para abraçar, e subir por elas quase não cansa.', need: [['tabua', 3], ['galho', 3]], r: 0.5, slope: 1, hp: 120 },
  escadaMao: { alto: 1, name: 'Escada de mão', desc: 'Dois paus compridos e travessas amarradas, apoiada na beirada de um piso alto. Alcança até 7 metros e meio.', need: [['galhoG', 3], ['corda', 1]], r: 0.5, slope: 1, hp: 120 },
  escadaCorda: { alto: 1, name: 'Escada de corda', desc: 'Pendurada na beirada ou no vão do alçapão, desce até 18 metros. Balança com o vento e com quem sobe.', need: [['corda', 2], ['galhoG', 1]], r: 0.5, slope: 1, hp: 120 },
  ponte: { alto: 1, name: 'Ponte de corda', desc: 'Liga duas casas na árvore, ou uma delas ao barranco, com até 24 metros de vão. Escolha uma ponta e depois a outra.', need: [['tabua', 4], ['corda', 4], ['galhoG', 4]], r: 0.5, slope: 1, hp: 200 },
});
for (const k in BUILDS) BUILDS[k].id = k;

// ---- Casa por peças: cinco materiais, do mais frágil ao mais forte ----
// hp: durabilidade. vao: quantas células a peça avança sem apoio embaixo. item: o que representa o material na tela
export const MATS = {
  palha: { name: 'Palha', de: 'de palha', hp: 80, vao: 1, item: 'folhas', desc: 'Rápida e barata. A tempestade estraga.' },
  bambu: { name: 'Bambu', de: 'de bambu', hp: 180, vao: 2, item: 'bambu', desc: 'Leve e resistente. O vento forte desgasta devagar.' },
  barro: { name: 'Barro', de: 'de barro', hp: 260, vao: 1, item: 'barro', desc: 'Pau a pique: varas cobertas de barro. Não liga para vento, mas a chuva derrete o que ficar sem telhado.' },
  madeira: { name: 'Madeira', de: 'de madeira', hp: 320, vao: 2, item: 'tabua', desc: 'Firme. Aguenta tempestade e bicho.' },
  tora: { name: 'Tora', de: 'de tora', hp: 480, vao: 2, item: 'madeira', desc: 'Troncos inteiros encaixados nos cantos. Gasta muita lenha e não precisa de bancada.' },
  adobe: { name: 'Adobe', de: 'de adobe', hp: 560, vao: 1, item: 'adobe', desc: 'Parede grossa de blocos secos ao sol, com pé de pedra e telha. Sem telhado, a chuva desgasta devagar.' },
  pedra: { name: 'Pedra', de: 'de pedra', hp: 800, vao: 1, item: 'pedra', desc: 'Muito forte e pesada: precisa de apoio por perto.' },
  tijolo: { name: 'Tijolo', de: 'de tijolo', hp: 1000, vao: 1, item: 'tijolo', desc: 'Barro queimado no forno, com cinta de cimento e telha. Nada do tempo mexe com ela.' },
  cristal: { name: 'Cristal', de: 'de cristal', hp: 1150, vao: 2, item: 'cristal', desc: 'Blocos do Bosque Violeta presos com ferro. Brilha sozinha no escuro.' },
  ferro: { name: 'Ferro', de: 'de ferro', hp: 1400, vao: 4, item: 'lingote', desc: 'A mais forte. Vence vãos grandes sem pilar.' },
};
const SUC = 'sucata|tabua';
export const CASA = {
  piso: { name: 'Piso', curto: 'Piso', desc: 'Vai no chão, na beira da água ou no alto, como andar de cima. Em terreno torto ganha estacas sozinho.',
    need: { palha: [['galho', 4], ['folhas', 4]], bambu: [['bambu', 5], ['corda', 1]], madeira: [['tabua', 5], ['madeira', 1]], pedra: [['pedra', 10]], barro: [['galho', 3], ['barro', 6]], tora: [['madeira', 5]], adobe: [['adobe', 8], ['barro', 2]], tijolo: [['tijolo', 8], ['barro', 2]], cristal: [['cristal', 6], ['lingote', 1]],
      ferro: [['lingote', 2], [SUC, 2]] } },
  alcapao: { name: 'Piso com alçapão', curto: 'Alçapão', de: 'piso', mais: ['corda', 1], desc: 'Piso com uma portinhola na quina, para passar a escada ou o tronco. Ela se abre quando você chega por baixo; girar troca a quina.' },
  parede: { name: 'Parede', curto: 'Parede', desc: 'Em pé no chão, na borda do piso ou em cima de outra parede. Pode ficar em pé, de lado ou deitada.',
    need: { palha: [['galho', 3], ['folhas', 6], ['fibra', 2]], bambu: [['bambu', 5], ['corda', 1]], madeira: [['tabua', 5], ['madeira', 1]], pedra: [['pedra', 12], ['madeira', 1]], barro: [['galho', 4], ['barro', 6], ['fibra', 2]], tora: [['madeira', 7], ['fibra', 2]], adobe: [['adobe', 10], ['barro', 3]], tijolo: [['tijolo', 12], ['barro', 3]], cristal: [['cristal', 8], ['lingote', 1]],
      ferro: [['lingote', 3], [SUC, 2]] } },
  janela: { name: 'Parede com janela', curto: 'Janela', de: 'parede', desc: 'Deixa entrar luz e dá para ver quem chega. Deitada, vira uma claraboia.' },
  porta: { name: 'Parede com porta', curto: 'Porta', de: 'parede', mais: ['corda', 1], desc: 'Vem com a porta pronta, que abre e fecha. Fechada, nenhum bicho entra.' },
  mureta: { name: 'Meia parede', curto: 'Mureta', de: 'parede', k: 0.5, desc: 'Para varanda e sacada. Também sobe o telhado meio andar.' },
  empena: { name: 'Empena', curto: 'Empena', de: 'parede', k: 0.5, desc: 'O triângulo que fecha a lateral embaixo do telhado.' },
  telhado: { name: 'Telhado', curto: 'Telhado', desc: 'Protege da chuva e do sol. A cumeeira e as pontas se fecham sozinhas quando as águas se encontram.',
    need: { palha: [['galho', 3], ['folhas', 8], ['fibra', 2]], bambu: [['bambu', 6], ['corda', 1]], madeira: [['tabua', 6], ['madeira', 1]], pedra: [['pedra', 8], ['tabua', 3]], barro: [['galhoG', 2], ['folhas', 8], ['fibra', 3]], tora: [['madeira', 5], ['fibra', 2]], adobe: [['barro', 9], ['galhoG', 3]], tijolo: [['tijolo', 8], ['tabua', 2]], cristal: [['cristal', 6], ['lingote', 1]],
      ferro: [['lingote', 2], [SUC, 3]] } },
  teto: { name: 'Teto plano', curto: 'Teto', desc: 'Cobre um cômodo sem inclinar e aguenta gente em cima. Vai em paredes, pilares ou nas próprias estacas.',
    need: { palha: [['galho', 3], ['folhas', 5], ['fibra', 1]], bambu: [['bambu', 4], ['corda', 1]], madeira: [['tabua', 4], ['madeira', 1]], pedra: [['pedra', 8], ['tabua', 2]], barro: [['galho', 4], ['barro', 4]], tora: [['madeira', 4]], adobe: [['galhoG', 3], ['barro', 5]], tijolo: [['tijolo', 7], ['tabua', 2]], cristal: [['cristal', 6], ['lingote', 1]],
      ferro: [['lingote', 1], [SUC, 3]] } },
  escada: { name: 'Escada', curto: 'Escada', desc: 'Sobe um andar inteiro ou encosta em qualquer coisa alta. Deixe um vão no piso de cima para passar.',
    need: { palha: [['galhoG', 4], ['fibra', 4]], bambu: [['bambu', 5], ['corda', 2]], madeira: [['tabua', 6], ['madeira', 2]], pedra: [['pedra', 16]], barro: [['galhoG', 3], ['barro', 8]], tora: [['madeira', 7]], adobe: [['adobe', 14], ['barro', 3]], tijolo: [['tijolo', 14], ['barro', 3]], cristal: [['cristal', 9], ['lingote', 2]],
      ferro: [['lingote', 3], [SUC, 3]] } },
  pilar: { name: 'Pilar', curto: 'Pilar', desc: 'Sustenta o que vier em cima sem fechar a vista. Deitado, vira viga.',
    need: { palha: [['galhoG', 2], ['fibra', 1]], bambu: [['bambu', 3], ['corda', 1]], madeira: [['madeira', 2]], pedra: [['pedra', 6]], barro: [['galhoG', 2], ['barro', 1]], tora: [['madeira', 3]], adobe: [['adobe', 5], ['barro', 1]], tijolo: [['tijolo', 5], ['barro', 1]], cristal: [['cristal', 4], ['lingote', 1]],
      ferro: [['lingote', 1]] } },
};
for (const k in CASA) {
  const c = CASA[k];
  c.id = k;
  if (!c.need) c.need = Object.fromEntries(Object.entries(CASA[c.de].need).map(([t, L]) => [t, L.map(([id, n]) => [id, Math.ceil(n * (c.k || 1))]).concat(c.mais && !L.some(([id]) => id === c.mais[0]) ? [c.mais] : [])]));
}
CASA.viga = { ...CASA.pilar, id: 'viga', name: 'Viga', solta: 1 };

// ---- Plantações: tempo total em horas de jogo ----
export const CROPS = {
  batata: { name: 'Batata', time: 26, tile: 'potato', h: 0.62, out: [['batata', 2, 4]], seed: 's_batata', water: 0.9 },
  cenoura: { name: 'Cenoura', time: 20, tile: 'carrot', h: 0.46, out: [['cenoura', 2, 4]], seed: 's_cenoura', water: 0.9 },
  milho: { name: 'Milho', time: 36, tile: 'corn', h: 1.95, out: [['milho', 2, 3]], seed: 's_milho', water: 1.2 },
  feijao: { name: 'Feijão', time: 24, tile: 'bean', h: 0.95, out: [['feijao', 3, 6]], seed: 's_feijao', regrow: 12, water: 1 },
  repolho: { name: 'Repolho', time: 30, tile: 'cabbage', h: 0.42, out: [['repolho', 1, 2]], seed: 's_repolho', water: 1.1 },
  pimenta: { name: 'Pimenta', time: 28, tile: 'pepper', h: 0.72, out: [['pimenta', 3, 6]], seed: 's_pimenta', regrow: 13, water: 0.7 },
  roseta: { name: 'Roseta-lume', time: 42, tile: 'roseta', h: 0.55, out: [['rosetaF', 1, 3], ['s_roseta', 0, 1]], seed: 's_roseta', water: 1.5, glow: 1 },
};
export const STAGES = ['Terra preparada', 'Semente', 'Broto', 'Muda', 'Crescendo', 'Madura', 'Pronta para colher', 'Esgotada'];

// O que cada planta silvestre rende
export const PICKS = {
  fibra: { items: [['fibra', 2, 4]], verb: 'Colher fibras' },
  folhas: { items: [['folhas', 3, 5], ['fibra', 0, 1]], verb: 'Colher folhas', extra: [['figo', 0.12, 1, 2], ['s_feijao', 0.10, 1, 2], ['s_pimenta', 0.07, 1, 2]] },
  galho: { items: [['galho', 1, 1]], verb: 'Pegar galho', extra: [['galhoG', 0.3, 1, 1]] },
  pedra: { items: [['pedra', 1, 1]], verb: 'Pegar pedra' },
  concha: { items: [['concha', 1, 1]], verb: 'Pegar concha' },
  cacto: { items: [['cactoF', 1, 3]], verb: 'Colher frutos', hurt: 3, extra: [['fibra', 0.6, 1, 2]] },
  cogumelo: { items: [['cogumelo', 1, 3]], verb: 'Colher cogumelos' },
  cogumeloV: { items: [['cogumeloV', 1, 2]], verb: 'Colher cogumelos' },
  casca: { items: [['casca', 1, 3]], verb: 'Vasculhar tronco', extra: [['isca', 0.75, 1, 3], ['resina', 0.4, 1, 1], ['cogumelo', 0.3, 1, 2]] },
  cenoura: { items: [['cenoura', 1, 2]], verb: 'Arrancar cenoura', extra: [['s_cenoura', 0.7, 1, 2]] },
  batata: { items: [['batata', 1, 2]], verb: 'Arrancar batata', extra: [['s_batata', 0.7, 1, 1]] },
};
// O que cai ao limpar a copa de uma árvore
export const CROWN = {
  samauma: [['galho', 5, 7], ['galhoG', 3, 4], ['folhas', 6, 9], ['fibra', 4, 6]],
  jatoba: [['galho', 4, 6], ['galhoG', 2, 4], ['folhas', 4, 7], ['resina', 1, 3]],
  embauba: [['galho', 3, 4], ['galhoG', 2, 3], ['folhas', 4, 6]],
  coqueiro: [['coco', 2, 5], ['folhas', 5, 8], ['fibra', 3, 5]],
  acai: [['acai', 3, 5], ['folhas', 3, 5], ['galhoG', 1, 2]],
  bananeira: [['banana', 1, 3], ['folhas', 5, 8], ['fibra', 4, 7]],
  pinheiro: [['galho', 4, 6], ['galhoG', 2, 4], ['resina', 1, 3]],
  tamareira: [['tamara', 2, 4], ['folhas', 4, 6], ['fibra', 3, 5]],
  acacia: [['galho', 4, 6], ['galhoG', 1, 2], ['resina', 1, 2]],
  figueira: [['figo', 3, 6], ['galho', 4, 6], ['galhoG', 2, 3], ['folhas', 4, 6]],
  carbonizada: [['galho', 2, 4], ['carvao', 2, 4]],
  lumina: [['fruta', 1, 3], ['galho', 2, 3], ['cristal', 0, 1]],
  ipe: [['galho', 4, 6], ['galhoG', 2, 4], ['folhas', 3, 5]],
  bambu: [['bambu', 7, 10], ['folhas', 2, 4]],
};
// Frutas ao alcance ou derrubadas sacudindo a árvore
export const SHAKE = { coqueiro: ['coco', 1, 2], bananeira: ['banana', 1, 2], acai: ['acai', 1, 2], tamareira: ['tamara', 1, 2], figueira: ['figo', 1, 3], lumina: ['fruta', 1, 1] };
