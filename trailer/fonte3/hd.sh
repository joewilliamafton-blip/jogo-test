#!/bin/bash
# hd.sh <raias> <plano> ... : grava em 1600x900 os planos pedidos, só os quadros que faltam, dividindo entre as raias
cd "$(dirname "$0")"; export NODE_PATH=/opt/node22/lib/node_modules SOMA=1; N=$1; shift; ARQ=${ARQ:-base.js,planos.js,velho1.js,velho2.js,t3a.js}; mkdir -p log
printf '%s\n' "$@" | xargs -P $N -I{} sh -c 'nice -n 8 node filma.mjs agora "{}" 1600 900 f 0 2 '"$ARQ"' > "log/hd-$(echo {} | tr ":/" "__").txt" 2>&1; grep -v "GPU stall" "log/hd-$(echo {} | tr ":/" "__").txt" | cut -c1-200'
