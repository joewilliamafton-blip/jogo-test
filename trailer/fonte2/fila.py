# Divide o que falta gravar em raias de custo parecido. fila.py <raias> <largura> <altura>
import json, os, sys
from edl import CUT, origem, AQ
U = {}
for i, c in enumerate(CUT):
    if c['id'] and '-' in c['id']:
        for n in range(c['f'], c['f'] + c['n']): U.setdefault(c['id'], set()).add(origem(c, n))
        d = CUT[i - 1]
        if c.get('var') and d['id'] and '-' in d['id']:
            for n in range(c['f'], c['f'] + c['var']): U[d['id']].add(origem(d, n))
FEIO = {'v1-fora1': 71, 'v1-mp_machado': 24}
T = []
for k, s in U.items():
    s = {i for i in s if i <= FEIO.get(k, 999)}; p = f'{AQ}/f/{k}'; h = {int(f[:4]) for f in os.listdir(p) if f.endswith('.jpg')} if os.path.isdir(p) else set(); f = sorted(s - h)
    if f:
        g = [[f[0], f[0]]]
        for i in f[1:]:
            if i - g[-1][1] <= 4: g[-1][1] = i
            else: g.append([max(g[-1][1] + 1, i - 4), i])
        n = sum(b - a + 1 for a, b in g); T.append((22 + n * 2.0 + f[-1] * .15, k, '+'.join(f'{a}-{b}' for a, b in g), '', n))
T.sort(reverse=True); R = [[0, []] for _ in range(int(sys.argv[1]))]
for t in T: r = min(R, key=lambda r: r[0]); r[0] += t[0]; r[1].append(t)
W, H = sys.argv[2], sys.argv[3]; B = 'base.js,planos.js,voo.js,ad.js'; A = open(AQ + '/ordem.txt').read().strip()
for i, (c, L) in enumerate(R):
    with open(f'{AQ}/raia{i}.sh', 'w') as o:
        o.write(f'cd {AQ}; export NODE_PATH=/opt/node22/lib/node_modules SOMA=1\n')
        for _, k, a, b, n in L:
            v, p = k.split('-', 1); arq = B + ',voo1.js' if k == 'v1-fora1' else B + ',cab.js' if p == 'cabine' else B if v != 'agora' else A
            o.write(f'node filma.mjs {v} {p}:{a} {W} {H} f 0 1 {arq} 2>&1 | grep -v "GPU stall" | cut -c1-160 >> log/r{i}.txt\n')
        o.write(f'echo FIM >> log/r{i}.txt\n')
    print(i, round(c), 's', ' '.join(f'{k}:{a}' for _, k, a, b, n in L))
print(sum(t[4] for t in T), 'quadros')
