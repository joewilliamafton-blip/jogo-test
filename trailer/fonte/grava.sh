#!/bin/bash
# Operário contínuo: relê a fila a cada plano e só para quando existir o arquivo "encerra" e não houver mais nada
cd "$(dirname "$0")"; mkdir -p lock
while true; do
  achou=""
  for p in $(cat fila.txt); do if mkdir "lock/$p" 2>/dev/null; then achou=$p; break; fi; done
  if [ -z "$achou" ]; then [ -e encerra ] && break; sleep 2; continue; fi
  node filma.mjs "$achou" 1920 808 final e 2 "$PWD/../../dist/index.html" 2>&1 | cut -c1-300 | head -12 >> "w$1.txt"
done
echo "FILA VAZIA $1" >> "w$1.txt"
