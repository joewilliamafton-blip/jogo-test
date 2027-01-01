# Trailer

`island-survival-3d-trailer.mp4`: 1 min 51 s, 1920 × 1080, 24 quadros por segundo.

Tudo o que aparece é imagem do próprio jogo, sem interface. O que é jogado aparece em primeira pessoa, pela câmera do jogador; a queda do avião, a ilha vista de cima, o farol e o vulcão são tomadas de fora. As frases são trechos do filme de abertura, dos bilhetes e do rádio. A trilha usa os instrumentos do jogo, e os sons são os mesmos da partida.

O trailer não mostra a solução do enigma, os finais nem todos os lugares.

## Refazer ou mudar cenas

Os arquivos ficam em `fonte/`. É preciso ter Node 22, Python 3 (numpy, scipy, Pillow), Playwright com Chromium e ffmpeg. Rode dentro de `fonte/`:

1. `python3 edl.py`: lista de cortes, com a cena, o primeiro quadro usado e a duração. É aqui que se muda a ordem.
2. `node filma.mjs machado,tomba 640 270 q1 6`: prévia de seis quadros por cena.
3. `echo "machado tomba" > fila.txt; touch encerra; ./grava.sh A`: gravação em 1920 × 808, um quadro por vez. Abra outros com letras diferentes para gravar em paralelo. Se parar no meio, é só chamar de novo.
4. `node som.mjs 2674` e `python3 mix.py -v`: trilha, ambiente e efeitos, com o volume de cada cena.
5. `node letras.mjs`: frases e título.
6. `python3 final.py 4` e depois `python3 final.py junta`: monta o vídeo.

As cenas estão em `planos.js` e `planos2.js` (tomadas de fora) e em `planos3.js` (primeira pessoa).

## Trailer 3 — a história do Ethan

`island-survival-3d-trailer-3.mp4` (2 min 59 s, 1080p, 24 quadros por segundo). Fontes em `fonte3/`: `roteiro.txt` (narração), `falas.json` (instante de cada palavra), `p/` (planos de câmera filmados dentro do jogo), `trio.py` (lista de cortes, legendas, cartelas e montagem), `som.js` + `mix.py` (trilha, efeitos e mixagem). O que ainda não existe no jogo aparece com a etiqueta "Em desenvolvimento".
