# Arquitetura

Island Survival 3D é um site de um arquivo só. O código em `src/` é dividido em módulos ES pequenos, o `tools/build.mjs` junta tudo e embute CSS, fontes, WebAssembly da física e os quatro pacotes de dados de `assets/`.

1 unidade = 1 metro. `+x` é leste, `+z` é sul, `+y` é cima.

## Do disco à tela

```
tools/bake-*.mjs ──► assets/*.pack ─┐
src/**/*.js ────────────────────────┼─► tools/build.mjs ─► dist/index.html
index.html, styles.css, fontes ─────┘
```

| Pacote | Conteúdo | Gerado por |
| --- | --- | --- |
| `world.pack` | relevo de 2048 × 2048 m, biomas, solos, rios, lagos, lava, oclusão | `bake-world.mjs`, a partir da geografia traçada em `geo.mjs` sobre a imagem de referência |
| `models.pack` | protagonista e animais com esqueleto, esculpidos por funções de distância | `bake-models.mjs` |
| `caves.pack` | malha, piso e luz assada das cinco cavernas | `bake-caves.mjs` |
| `sounds.pack` | 233 sons sintetizados, 596 amostras em MP3 | `bake-sounds.mjs` |

Texturas de solo, rocha, madeira, couro e folhas são geradas na placa de vídeo durante o carregamento (`render/textures.js`, `world/foliage-atlas.js`).

## Partida

`main.js` segue sempre a mesma ordem: configurações, salvamentos, `boot.js` (motor, mundo, texturas, vegetação, física), ícones, `Game`, lugares, áudio, interface, carta do mapa, aquecimento dos materiais (`render/warm.js`), dois quadros escondidos e a capa.

O aquecimento compila em paralelo todos os shaders que o jogo pode usar e desenha cada um uma vez. Sem isso, a primeira árvore derrubada ou a primeira caverna travaria a imagem enquanto o celular compila. Entre um grupo e outro, `settle` (`render/gpu.js`) espera a placa sem prender a página, para a barra andar e os toques responderem.

## Ciclo de um quadro

`ui.frame(dt)` chama `game.update(dt)` e `game.render(dt)`.

```
controle ► relógio ► clima ► cavernas ► física ► personagem ► câmera
► ferramentas ► pesca ► plantas ► árvores ► mineração ► itens soltos
► criação ► construção ► bichos ► lugares ► história ► perigos
► corpo ► interação ► vida do ambiente ► áudio
```

O jogador dá uma ordem (`Controls`), o sistema dono valida, a animação toca, e só no quadro do impacto o efeito acontece e um evento é emitido. Se a ordem é recusada, nenhum evento de sucesso sai, então não há som nem partícula falsos.

## Eventos

`utils/events.js` é o único elo entre jogabilidade, efeitos, áudio, interface e história. Exemplos: `chop`, `treeFall`, `treeImpact`, `mine`, `rockBreak`, `gain`, `craft`, `craftFail`, `built`, `fireOn`, `hooked`, `catch`, `hurt`, `sleep`, `place`, `region`, `note`, `loaded`.

O teste “todo evento tem som e todo som tem uso” garante que nenhum evento fique mudo sem motivo declarado em `audio/sound-events.js`.

## Mundo

- **Relevo** (`world/terrain.js`): quadtree com transição contínua entre níveis e uma única chamada de desenho. 12 solos e 4 rochas misturados por altura.
- **Física do relevo** (`physics/physics-world.js`): blocos de 64 m criados em volta do jogador, com a mesma diagonal de triângulos da imagem, para o pé tocar onde se vê o chão.
- **Vegetação** (`world/vegetation.js`): posição determinística por bioma, instâncias com três níveis de detalhe e fotos 3D ao longe. O estado de cada árvore e pedra (viva, toco, quebrada) fica guardado. A natureza se refaz em dias, sempre longe do jogador: planta colhida em 4, muda no toco em 5, pedra em 9, árvore adulta em 11.
- **Lugares** (`systems/pois.js`, `world/pois/`): cada lugar é uma função que usa o kit de peças (`kit.js`, `parts.js`). Uma única descrição gera malha, silhueta distante e colisão. A montagem é fatiada em passos curtos e o lugar é descartado quando o jogador se afasta.
- **Cavernas** (`world/caves/`): o terreno abre um buraco na boca, a rocha é uma malha própria e a luz foi assada com o que emite luz lá dentro.
- **Água** (`world/water.js`): as ondas são calculadas igual na placa de vídeo e no processador, por isso barcos, itens e o nadador flutuam onde a onda aparece. No nível Baixo não há reflexo planar: a margem e o céu refletidos são aproximados no próprio shader.
- **Clima** (`world/weather.js`): chuva, tempestade, neve, névoa e cinza mudam vento, umidade do chão, temperatura, fogo, plantas e bichos.

## Imagem

Um só modelo de iluminação (`render/glsl.js`), usado por todos os materiais de `render/materials.js`.

| Técnica | Onde |
| --- | --- |
| 1. Texturas com ruído procedural | `render/textures.js`, `world/foliage-atlas.js` |
| 2. Mapas de normal | `textures.js` (par de cada textura), água, rochas |
| 3. Rugosidade, seco e molhado | `glsl.js`, com a umidade do clima e da beira d’água |
| 4. Oclusão de ambiente | por vértice nos modelos, assada no relevo, em tela no nível alto |
| 5. Sombras suaves | `render/shadows.js`, duas cascatas |
| 6. Luz através da matéria | pele, folhas, cera, gelo e água (`s.sss`) |
| 7. Reflexo planar | `engine.js`, em lagos, mar e poças, nos níveis Médio e Alto |
| 8. Luz de contorno | `s.rim` |
| 9. Névoa volumétrica acesa por dentro | `render/post.js` com as luzes de `render/lights.js` |
| 10. Profundidade de campo | `post.js`, ao mirar, conversar e nos filmes |
| 11. Brilho | `post.js` |
| 12. Tom e cor de filme | `post.js` |

Ordem do que é transparente: `render/order.js`. Nada translúcido pode ficar abaixo do mar nessa lista.

## Personagem

- `character-controller.js`: cápsula física com inclinação, degraus, escalada curta, nado e mergulho.
- `character-animation.js`: marcha com pés travados no chão por IK, mistura de posturas e 38 ações por quadros-chave de `clips.js`. A ferramenta segue o osso da mão.
- `hands.js`: fecha os dedos em volta do cabo. A grossura sai da própria malha do item (`gripOf`), e cada dedo dobra em três juntas até encostar.
- `systems/grab.js`: o objeto apanhado voa até a mão que pega e some nela. As ações que juntam coisas têm `seq`: segurar o botão passa para a próxima.
- `camera.js`: primeira e terceira pessoa, desvio de paredes e teto, zoom e mira no ombro.
- `survival.js`: necessidades, temperatura, ferimentos e causas de dano. A sombra é medida por um raio até o sol contra relevo, paredes, rochas e a copa de cada árvore (`game.js`, `shadeAt`).
- `equipment.js`: a ferramenta procura o ponto exato do golpe no tronco, na raiz ou na pedra, e o corte pode ser aberto dos dois lados da árvore.

## Interface

`ui/ui.js` controla os estados (capa, abertura, jogo, pausa) e quem recebe o toque. `panel.js` abre as abas de mochila, criação, construção, mapa, diário e estado; `menus.js` cuida das telas inteiras.

- Avisos e ganhos ficam em uma camada própria (`#notas`), por cima de painéis e menus, para “Mochila cheia” ou “Jogo salvo” aparecerem onde a pessoa está olhando.
- `utils/view.js` é a única fonte de medidas da tela e de posição do dedo. Com o celular em pé e o giro travado, o botão **Girar o jogo** deita a página inteira por CSS e pede a trava de orientação; se o aparelho virar de verdade, a página volta ao normal sozinha; toques, mapa, arrastos e controles deslizantes continuam certos porque leem dali. No CSS, use `--vw` e `--vh` em vez de `vw` e `vh`. As classes `deitado`, `baixa` (até 380 px de altura), `rasa` (menos de 296 px) e `curta` (tela pouco comprida) saem do mesmo lugar.
- O jogo trata sozinho os gestos na câmera, no manche, nos botões e no mapa (`own` em `dom.js`). Sem isso o Chrome toma um arrasto rápido por rolagem e engole o clique seguinte.
- `mobile-ui.js` mede a tela e encaixa a barra de atalhos entre o manche e os botões, em qualquer tamanho e lado escolhidos.
- `utils/device.js` cuida do aparelho: a tela fica acesa enquanto se joga e o gesto de voltar do Android age como Esc. Dois gestos seguidos, sem tocar na tela entre eles, saem da página.
- Se o navegador recusar prender o mouse ou abrir tela cheia, comum em página dentro de outra página, a câmera segue o cursor solto e o botão some.
- Se o Android descarregar os gráficos, `ui.gone()` salva a partida e pede para recarregar.

## Bichos

`systems/wildlife.js` guarda a população inteira como dados. Só os mais próximos ganham corpo (`wildlife/animal.js`, `beast.js`), com visão, audição, medo e território. Aves, siris e borboletas (`birds.js`) existem em volta do jogador.

## Salvamento

`systems/save.js` grava só dados em IndexedDB. Se o navegador não deixar, usa `localStorage` e, por último, a memória da página, avisando o jogador. O navegador não espera o IndexedDB quando a página é fechada; por isso, ao sair, uma cópia síncrona vai para o `localStorage` e vira o salvamento automático na abertura seguinte. Cada arquivo tem versão e soma de verificação, e a cópia anterior fica guardada. Na leitura, cada parte é validada sozinha: se uma estiver estragada, o jogo abre com o resto e avisa o que se perdeu.

## Desempenho

- Três níveis de qualidade, escolhidos pelo aparelho. `render/budget.js` diz o que cada nível gasta e tem valores próprios para celular.
- `render/pace.js` mede a tela (60, 90 ou 120 Hz) e desenha a cada tantas batidas iguais. Quando falta força, baixa primeiro a resolução e depois o ritmo; a volta é devagar para não oscilar.
- `utils/simplify.js` faz a versão leve dos itens largados no chão, usada além de 7 m.
- `node tools/perfil.mjs` mede o custo de cada parte do quadro (com `--contra`, compara com uma medida anterior) e `tools/perfil-js.mjs` mostra quais funções gastam o tempo do processador.
- Instâncias, descarte por visão e distância, sombra distante refeita raramente, no máximo quatro luzes pontuais por vez.
- Animais, árvores próximas, lugares e colisores existem só perto do jogador.
- `tests/casos/qualidade.js` mede chamadas de desenho e triângulos em dez regiões, confere que nada compila no meio do jogo e que a memória volta ao mesmo valor depois de várias voltas pela ilha.

## Testes

`npm test` abre o jogo num Chromium sem tela e joga por código: aperta botões, anda, corta, constrói, salva e carrega. Um caso falha também se surgir erro no console ou operação inválida do WebGL.

```
node tests/run.mjs corpo fogo          só casos com esse nome
node tests/run.mjs --tudo --jobs=4     mostra cada verificação, quatro navegadores
node tests/run.mjs --pagina=$PWD/dist/index.html   testa o arquivo final
node tests/run.mjs acaso --semente=7   repete a mesma sequência de sorteios
npm run lint                           confere nomes e variáveis no código
```

Ao terminar, todo caso confere também se algo que saiu do mundo ficou preso na lista de sombras (`lost`, em `render/shadows.js`): uma malha esquecida ali segura a memória do lugar inteiro.

`tests/kit.js` tem os ajudantes. Um deles explora cada lugar com as mesmas regras do jogador e só aprova se todas as caixas e anotações puderem ser alcançadas a pé.

O Chromium de teste desenha por software. Ele prova a lógica e a imagem, mas não a velocidade em um celular de verdade.

## Como acrescentar coisas

- **Item:** `systems/items.js` e, para o modelo, `item-models.js`. O ícone é fotografado do modelo.
- **Receita ou construção:** `items.js`. A tela de criação lê dali.
- **Som:** receita em `tools/sounds/`, depois `npm run bake`, e a ligação em `audio/sound-events.js`.
- **Lugar:** função em `world/pois/`, entrada em `world/pois/index.js` e nome em `world/places.js`.
- **Material que só aparece durante o jogo:** um exemplar em `render/late-mats.js`, senão o teste de compilação acusa.
