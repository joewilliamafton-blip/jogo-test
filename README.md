# Island Survival 3D

Jogo de sobrevivência em mundo aberto que roda no navegador, feito para celular Android na horizontal e também jogável no computador. O voo 417 cai perto de uma ilha que não está nas cartas. Ethan acorda na praia com fome, molhado e sozinho, e precisa viver tempo suficiente para acender o farol e ser encontrado.

![O personagem na praia, diante dos destroços do avião](docs/imagens/praia.jpg)

[Assista ao trailer](trailer/island-survival-3d-trailer.mp4) (1 min 51 s).

Não há inimigos humanos. O perigo vem do frio, da fome, das quedas, da água, do clima, do vulcão e dos bichos.

Tudo é original e gerado por código: relevo, modelos, animações, texturas, sons e música. O jogo inteiro cabe em um único arquivo, `dist/index.html` (cerca de 13 MB), e funciona sem internet depois de aberto.

| | |
| --- | --- |
| ![A fortaleza do lago ao entardecer](docs/imagens/castelo.jpg) | ![Uma onça-preta encara o jogador no acampamento da expedição](docs/imagens/onca.jpg) |
| ![Golpes de machado abrem um corte no tronco do jatobá](docs/imagens/machado.jpg) | ![Fogueira e abrigo de folhas à noite](docs/imagens/acampamento.jpg) |
| ![A estação meteorológica entre pinheiros com neve](docs/imagens/serra.jpg) | ![Lago e cristais dentro da Gruta Violeta](docs/imagens/gruta.jpg) |

As fotos saíram do próprio jogo, no nível de gráficos Alto.

## Como abrir no celular Android

1. **Pelo link publicado:** abra no Chrome e deite o celular. É o jeito mais simples.
2. **Pelo arquivo:** copie `dist/index.html` para o celular e abra com o Chrome. Alguns aparelhos não deixam uma página aberta assim guardar o salvamento; nesse caso o jogo avisa, e o link é a melhor escolha.
3. **Pela rede de casa:** no computador, rode `npm install` e `npm run dev`. No celular, no mesmo Wi-Fi, abra `http://IP-DO-COMPUTADOR:5173`.

Se a tela não virar porque o giro automático está travado, toque em **Girar o jogo** e segure o aparelho deitado.

Toque em **Tela cheia** no menu de pausa para esconder as barras do navegador. O primeiro carregamento prepara as texturas e os gráficos, então demora mais.

## Como rodar no computador

Abra `dist/index.html` no Chrome ou no Edge atuais. O Firefox tem o que o jogo precisa (WebGL 2 e WebAssembly), mas ainda não foi testado.

Para desenvolver, com Node 20 ou mais novo:

| Comando | O que faz |
| --- | --- |
| `npm install` | instala as dependências |
| `npm run dev` | abre um servidor em `http://localhost:5173` que remonta o jogo a cada recarga |
| `npm run build` | gera `dist/index.html`, o arquivo final |
| `npm test` | joga sozinho num Chromium sem tela e confere os sistemas (precisa do Playwright) |
| `npm run lint` | procura nomes que não existem, variáveis sem uso e chaves repetidas |
| `npm run bake` | refaz o mundo, os modelos, as cavernas e os sons em `assets/` |

## Controles

| Ação | Celular | Teclado e mouse | Controle |
| --- | --- | --- | --- |
| Andar | manche à esquerda | W A S D | analógico esquerdo |
| Olhar | arrastar à direita | mouse | analógico direito |
| Correr | botão do corredor ou manche todo para cima | Shift | clique do analógico esquerdo |
| Pular, escalar | botão de pular | Espaço | A |
| Agachar, mergulhar | botão de agachar | C | B |
| Interagir | aviso amarelo que surge na tela | E | X |
| Usar o item | botão de usar | F | Y |
| Atacar e trabalhar | botão grande (segure para golpe forte) | botão esquerdo | RT ou RB |
| Bloquear | botão do escudo | botão direito | LT |
| Esquivar | botão de esquiva | Q | LB |
| Trocar câmera (1ª ou 3ª pessoa) | olho | V | clique do analógico direito |
| Mochila, criar | ícones ao lado dos atalhos | I, K | direcional para cima (mochila) |
| Construir | aba Construir da mochila | B | |
| Mapa, diário | ícones no alto | M, J | Select, direcional para baixo |
| Atalhos | tocar no espaço | 1 a 6 | direcional para os lados |
| Pausar, fechar | ícone no alto ou gesto de voltar | Esc | Start |

O controle serve para jogar. Nos menus, use o toque ou o mouse. Se o navegador não deixar prender o mouse, a câmera segue o cursor solto e continua girando na borda da tela.

Em **Configurações** dá para mudar tamanho, transparência e lado dos botões, manche fixo ou livre e sua sensibilidade, sensibilidade da câmera, vibração, qualidade gráfica, distância de visão, volumes, duração do dia, ritmo de fome e sede e se esses medidores ficam sempre na tela.

## O que dá para fazer

- Explorar a ilha: montanhas nevadas a noroeste, vulcão ativo a nordeste, deserto a leste, mata no centro, cristais a oeste e praias ao sul, com 14 lugares, 5 cavernas e 30 textos que contam a história.
- Coletar, derrubar árvores, minerar, pescar (11 espécies), plantar (7 cultivos), caçar e se defender.
- Criar 44 receitas e erguer 9 construções com fogo, água da chuva, cama, baú e abrigo de verdade.
- Cuidar de fome, sede, sono, fôlego, ar, temperatura, doença e ferimentos. Água de rio pode fazer mal até ser fervida, e a sombra alivia o calor.
- Resolver o enigma do altar, consertar o farol, chamar o resgate e decidir se vai embora.

O jogo salva sozinho a cada três minutos, ao dormir e ao sair, e há três espaços para salvar à mão. Quem preferir pode desligar o salvamento automático; dormir continua salvando.

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): como o código está organizado e como os sistemas conversam.
- [docs/REGISTRO.md](docs/REGISTRO.md): o que está pronto, como foi testado e o que falta.

## Licenças de terceiros

Three.js, fflate e meshoptimizer (MIT), Rapier (Apache 2.0). Fontes B612, Saira Stencil One e Caveat (SIL Open Font License 1.1).
