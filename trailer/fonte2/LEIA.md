# Trailer 2: "antes e depois"

Vlog de até 2 minutos narrado (voz Dudu, ElevenLabs), filmado quadro a quadro dentro do próprio jogo. O "antes" sai das versões antigas de verdade, abertas nos commits antigos; nada foi redesenhado.

1. `voz/tudo.mp3` e `voz/tudo.json`: narração inteira numa tomada só, com o tempo de cada palavra.
2. `edl.py`: lista de cortes (quadro do filme, gravação, quadro de origem, velocidade, efeitos).
3. `filma.mjs` + `planos/` + `kits/`: grava cada plano em `f/<versão>-<plano>/`. `fila.py` divide o que falta em raias.
4. `fone.mjs`, `carga.mjs`: cena do celular. `segue.py`: segue as linhas do relógio para o marca-texto.
5. `letras.py` e `letras.mjs`: legendas palavra por palavra e letreiros.
6. `som.js`, `som.mjs`, `mix.py`: trilha, ambientes, efeitos e mixagem com a voz.
7. `monta.py`: cor, varredura, fita, rabiscos, legendas e vídeo final.
