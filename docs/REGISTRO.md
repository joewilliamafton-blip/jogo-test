# Registro do projeto

Versão 1.0.0, 29 de dezembro de 2026. Este arquivo diz o que está pronto, como foi conferido e o que ainda falta.

## 1. O que está pronto

Os nomes entre parênteses são os grupos de `npm test` que conferem cada parte.

| Parte | O que existe |
| --- | --- |
| **Abertura e história** (`abertura`, `historia`) | Filme da queda do voo 417 em 62 segundos, que pode ser pulado, e o despertar na praia. 30 anotações, objetivos no diário, enigma do altar, conserto do farol, chamada do navio, bote e final. Dá para embarcar ou continuar na ilha. |
| **Ilha** (`lugares`, `mundo`) | 2 × 2 km contínuos, sem tela de carregamento: mata, campo, montanha nevada, vulcão com lava, deserto com oásis, região de cristais, praias, ilhotas, rios, lagos e cachoeira. 14 lugares construídos e 5 cavernas, todos com colisão. |
| **Física** (`corpo`, `mundo`) | Rapier com passo fixo e interpolação. Gravidade, atrito, massa, empuxo, correnteza, objetos rápidos sem atravessar paredes. O resultado é o mesmo de 20 a 144 quadros por segundo. |
| **Ethan** (`corpo`) | Modelo próprio com esqueleto, dedos e roupas gastas do acidente. Marcha com pés travados no chão, nado, mergulho, queda, escalada curta, 38 ações e 11 posturas. A ferramenta encosta no ponto exato do golpe. |
| **Câmera e controles** (`corpo`, `toque`, `telas`, `quadro`) | Terceira e primeira pessoa, desvio de paredes e teto, zoom. Toque com vários dedos, teclado, mouse e controle. |
| **Árvores e pedras** (`corpo`, `mundo`, `sobrevivencia`) | 13 espécies de árvore: o corte aparece na madeira, a árvore cai para o lado certo, bate no chão e vira toras. 12 tipos de pedra trincam, quebram em pedaços físicos e se esgotam. O cristal gigante só cede à picareta de ferro. Plantas colhidas, tocos e pedras se refazem em 4 a 11 dias, longe dos olhos. |
| **Criar e construir** (`sobrevivencia`, `toque`) | 96 itens, todos com uso, 44 receitas e 9 construções com prévia, regra de terreno e conserto. As receitas pedidas usam as quantidades do pedido. |
| **Corpo** (`sobrevivencia`) | Vida, fôlego, ar, fome, sede, descanso, temperatura, doença e quedas. Água do mar piora a sede; água de lago e carne crua podem adoecer, e ferver ou cozinhar resolve. Fogo, abrigo, agasalho, chapéu, roupa molhada e sombra mudam o que o corpo sente. |
| **Bichos e combate** (`bichos`) | 8 animais com visão, audição, faro, medo e território: veado, javali, tapiti, graxaim, cabra, onça, tartaruga e iguana. Aves, siris, borboletas e morcegos. Golpe simples e forte, bloqueio, esquiva e ataque furtivo. |
| **Pesca** (`sobrevivencia`) | 11 peixes que nadam de verdade, cada um na sua água. Lançar, esperar, fisgar na hora certa e controlar a tensão da linha. |
| **Plantação** (`sobrevivencia`, `bichos`) | 7 cultivos que passam da terra preparada à planta esgotada em 8 estágios, solo que seca, chuva que rega, animais que comem a roça e cerca que impede. |
| **Ambiente** (`mundo`) | Dia de 24 horas, sol, lua com fases, estrelas, nuvens, 7 climas, neve na montanha e cinza no vulcão. O vento mexe árvores, grama, fumaça e chuva. A grama cede e se levanta; areia, neve e lama guardam pegadas. |
| **Áudio** (`audio`) | 233 sons em 596 amostras, som em 3D, eco de caverna, ambiente por região, passos pelo contato do pé e música que muda com a situação e sabe ficar em silêncio. |
| **Interface** (`telas`, `toque`) | Capa, pausa, configurações, mochila, criação, construção, mapa que se revela, diário, estado do corpo, salvamento e desmaio. Tudo em português e testado em nove tamanhos, de 720 × 232 a 1366 × 700. Com o giro do celular travado, um botão deita o jogo na tela. Os avisos aparecem por cima de qualquer tela. |
| **Salvamento** (`salvar`) | Automático, ao dormir e em três espaços manuais. Guarda jogador, itens, árvores, pedras, plantas, roça, construções, bichos, clima, mapa e história. Cópia anterior e recuperação de arquivo estragado. |
| **Desempenho** (`qualidade`) | Baixo, Médio e Alto, mais ajustes separados. Escolha automática, resolução que se adapta e descida de nível se o aparelho não acompanhar. |
| **Trailer** | 1 min 51 s em 1920 × 1080, só com imagens do jogo: o que se joga aparece em primeira pessoa, e a queda do avião e as paisagens são tomadas de fora. Arquivo e modo de refazer em [trailer/README.md](../trailer/README.md). |

As 12 técnicas gráficas pedidas estão listadas, com o arquivo de cada uma, em [ARQUITETURA.md](ARQUITETURA.md#imagem).

## 2. Decisões que tomei

- **Câmera:** o primeiro pedido falava em primeira pessoa e o documento principal em terceira. O jogo tem as duas, com botão para trocar, e começa em terceira.
- **Mapa:** segui a imagem. Nela os cristais ficam a oeste, então a região está lá, com pedras menores espalhadas para o sudoeste, como dizia o texto.
- **Um arquivo só:** o jogo inteiro é um HTML que abre sem servidor e sem internet.
- **Tudo por código:** nenhum modelo, textura, som ou música veio de fora.

## 3. Como foi testado

Em 29/12/2026 a suíte inteira rodou sobre o próprio `dist/index.html`: **121 casos, 1.317 verificações, nenhuma falha**. Ela cobre corpo e física, sobrevivência, bichos, os 14 lugares, as cinco cavernas, história, abertura, salvamento, telas, toque, som, mundo e qualidade gráfica.

Depois dessa rodada entraram três consertos achados na filmagem do trailer: raio visível no céu, mergulho sem mancha e Via Láctea sem emenda. Eles passaram nos próprios testes (12 de 12), e a suíte inteira **não** foi repetida em seguida.

Além da suíte, joguei o arquivo final sem o modo de teste, com toques na tela: capa, filme, praia, andar, mochila, salvar, recarregar a página e continuar. Nenhum erro no console.

O Chromium de teste abre o arquivo final, aperta botões e toca na tela. Ele também anda até cada caixa e anotação da ilha pelas regras do jogador, embaralha centenas de comandos, estraga salvamentos de propósito e simula o Android descarregando os gráficos. Erro no console reprova o caso.

Medidas feitas neste ambiente:

| Medida | Baixo | Médio | Alto |
| --- | --- | --- | --- |
| Limite de chamadas de desenho por quadro | 210 | 275 | 290 |
| Limite de triângulos por quadro | 420 mil | 990 mil | 1,35 milhão |
| Memória de vídeo | 82 MB | 196 MB | 254 MB |

Com o processador forçado a rodar 4 vezes mais devagar, no nível Baixo, a lógica levou de 3 a 9 ms por quadro e o envio do desenho de 4 a 6 ms (medianas em seis regiões). Um quadro a 30 por segundo dura 33 ms.

## 4. O que os testes não provam

- **Velocidade em celular de verdade.** O navegador de teste desenha por software. As medidas acima indicam folga no processador, mas só um aparelho real diz quantos quadros por segundo a placa de vídeo entrega.
- **Como o áudio soa.** Volume, espaço, repetição e falta de estalos foram medidos por análise de sinal. Ninguém ouviu ainda.
- **Outros navegadores.** Só o Chromium foi usado. Firefox e Safari não foram testados.
- **Uma tarde inteira num celular.** Um robô jogou o equivalente a 15 horas, em seis partidas aceleradas: cortou, minerou, construiu, viajou, entrou em cavernas, dormiu e morreu. Não houve erro, a memória ficou estável e as 203 partidas salvas, carregadas e comparadas voltaram iguais. Isso não mede o calor nem a bateria de um aparelho real.

## 5. Limites conhecidos

- As falas aparecem só em legenda. Não há dublagem; as vozes são respiração, esforço e dor.
- Os sons são sintetizados. São variados, mas não têm o detalhe de gravações reais.
- No nível Baixo, o reflexo da água é uma aproximação da margem e do céu.
- Folhas, lascas e respingos são partículas. Toras, pedaços de pedra, itens largados e boias são corpos físicos.
- Bichos distantes são guardados como dados e só ganham corpo perto do jogador, até 7, 11 ou 15 ao mesmo tempo, conforme o nível.
- O nível de rios e lagos não sobe com a chuva, e o fogo não se espalha pela mata.
- O controle de videogame joga, mas não navega nos menus.
- O salvamento fica no navegador do aparelho. Limpar os dados do site apaga a partida.

## 6. Defeitos corrigidos que merecem atenção

Cada um tem um teste para não voltar. Os últimos vieram de deixar um robô jogar por horas e apertar botões ao acaso.

- Salvamento parcialmente estragado impedia o carregamento. Agora cada parte é lida sozinha.
- Derrubar bananeira ou pinheiro podia travar o corte. As 13 espécies são derrubadas no teste.
- O navegador descarregava os gráficos e a partida se perdia. Agora o jogo salva, avisa e volta ao mesmo ponto.
- Dentro de uma página restrita o mouse não atacava. Agora a câmera segue o cursor solto.
- Entrar em região nova congelava a imagem enquanto a placa compilava materiais. Tudo é preparado na tela de carregamento.
- A câmera colada ao corpo mostrava a tocha flutuando na frente.
- Avisos como “Mochila cheia” sumiam atrás de painéis e da pausa. Agora têm camada própria.
- Em celular pequeno, a barra de atalhos ficava embaixo do botão de esquiva. Agora ela se encaixa no vão.
- Com o giro automático travado, o jogo ficava preso no aviso “Vire o celular”. Agora um botão deita a imagem inteira.
- Depois de um arrasto rápido, o Chrome engolia o primeiro toque em botões como “Continuar”. Agora ele não interfere nos gestos do jogo.
- Com o celular em pé, a partida corria escondida atrás do aviso. Agora ela pausa.
- Fechar ou recarregar a página de repente perdia o que foi jogado desde o último salvamento. Agora uma cópia instantânea é feita na saída.
- O gesto de voltar do Android tirava a pessoa da página no meio da partida. Agora ele fecha o que estiver aberto ou pausa.
- A tela do celular apagava durante a abertura e o sono. Agora fica acesa enquanto se joga e pode apagar na pausa.
- O fim do carregamento prendia a página enquanto a placa de vídeo trabalhava. Agora a barra anda e os toques respondem.
- Em placas de vídeo que só desenham em meia precisão, o jogo abria com a tela preta. Agora ele usa outro formato de cor, e o aparelho sem suporte nenhum recebe um aviso claro.
- O teste de telas examinava painéis ainda transparentes e aprovava sem ver nada. Agora espera a tela assentar e recusa exame vazio.
- Cada lugar visitado ficava preso na memória: em duas horas de jogo ela passava de 120 para mais de 400 MB. Agora tudo sai junto, e todo caso de teste confere isso ao terminar.
- Árvores cortadas, pedras quebradas e coqueiros sacudidos se refaziam em horas do jogo, quase um recurso infinito. Agora contam em dias: a muda nasce no quinto e fica adulta no décimo primeiro; a pedra volta no nono; cada árvore dá frutos uma vez por dia.
- Trocar de item com o golpe forte armado travava as mãos do personagem até recarregar.
- Com a guarda erguida, pular ou trocar de arma deixava a defesa valendo sem a pose. E apertar defesa sem parar aparava tudo. Agora pose e efeito andam juntos, e aparar exige meio segundo de descanso.
- Carregar uma partida salva na água, estando em terra seca, podia deixar a tela preta.
- Quem salvava agachado num vão baixo voltava em pé, preso na pedra. E a partida nova podia começar agachada.
- A semente dos testes ao acaso não mudava a sequência de botões. Agora muda, e foi assim que apareceram a tela preta e a partida nova agachada.
- Quando uma planta colhida voltava, toda a mata em volta era refeita e piscava. Agora só o pedaço dela muda, e nada brota diante de quem joga.
- Folhas de samambaias e arbustos atravessavam fogueiras e paredes recém-construídas. A planta que alcança a construção agora sai inteira, e volta se ela for desfeita.
- Os galhos com neve tinham risquinhos escuros entre as agulhas. A neve acumulada agora fecha esses vãos.
- À luz da fogueira o chão ganhava um relevo duro demais. A chama passou a iluminar como uma fonte larga.
- Depois da pinça, o dedo que sobrava na tela não girava mais a câmera.
- Com as barras do navegador à mostra e sem tela cheia, sobravam uns 240 pontos de altura e o botão de criar ficava fora da tela. Agora todas as telas cabem nisso.
- Textos que prometiam o que o jogo não fazia: ferver água, sombra contra o calor, cama que salva, uso para concha e enxofre. Tudo passou a funcionar de verdade.

## 7. Versão 2, em etapas

### Entrega 1: desempenho, mãos, rosto, coleta e modelos novos

**Desempenho no celular.** O alvo é o Galaxy A36 com tudo no máximo.

- O jogo desenha em ritmo fixo com a tela (60, 40 ou 30 quadros por segundo), medido no próprio aparelho, mesmo em telas de 90 e 120 Hz. Antes ele oscilava, e era isso que parecia travamento.
- Se o aparelho não dá conta, a resolução baixa primeiro e o ritmo só depois. A volta é lenta de propósito, para não ficar indo e voltando.
- No celular, o nível Alto desenha até 720 linhas, sombras e reflexos são refeitos em rodízio, a vegetação distante usa modelos mais leves e o chão lê menos texturas.
- Em quatro lugares medidos no mesmo computador, o custo do quadro caiu entre 39% e 51%. Não dá para medir o A36 daqui: o número real só aparece no aparelho.

**Mãos.** A palma estava espelhada desde o modelo, então o personagem segurava tudo pelas costas da mão. Foi corrigida na origem. Os dedos ganharam a terceira junta e fecham conforme a grossura do cabo.

**Rosto.** A pele seguia um pouco o pescoço enquanto olhos, sobrancelhas e cabelo seguiam só a cabeça, e tudo se separava ao virar. Agora a cabeça inteira anda junta. Orelhas, barba, costeletas, sobrancelhas e pálpebras foram refeitas.

**Coleta.** A animação parava um segundo inteiro na hora de pegar, porque a quantidade apanhada era lida como pausa de impacto. Agora leva menos de meio segundo, dá para continuar andando, o objeto vem até a mão e segurar o botão recolhe tudo em volta.

**Modelos.** Armas, ferramentas, minérios, comidas, peixes e objetos encontrados foram refeitos com base em peças reais: machado de pedra encabado, pontas de lança lascadas, lâminas de ferro forjado.

**Testes novos:** palma e polegar do lado certo, rosto em uma peça só, coleta rápida, ritmo constante em telas de 60, 90 e 120 Hz, e céu e sombra do relevo inteiros. Os três primeiros reprovam a versão antiga. O último nasceu de um defeito da própria otimização: ao economizar memória, ela apagava o céu que é desenhado aos pedaços. Foi achado antes da entrega.

## 8. Próximos passos sugeridos

1. Jogar em dois ou três celulares e anotar os quadros por segundo (**Configurações, Gráficos, Mostrar desempenho**).
2. Ouvir o jogo com fones e ajustar volumes e timbres.
3. Dublar as poucas falas da abertura e do rádio.
4. Acrescentar mais criaturas marinhas e um barco construído pelo jogador.
