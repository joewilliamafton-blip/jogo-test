# Define tudo o que é escrito na tela: legendas palavra por palavra, rótulos, títulos e rabiscos → letras.json
import json, re
from edl import filme, VOZ
W = json.load(open('voz/tudo.json'))
# Correções de escrita da legenda (a voz não muda)
TX = {1: 'quatro-um-sete.', 48: '37'}
# Grupos da legenda, por índice de palavra: quebra onde a fala respira
G = [(0,1),(2,6),(7,9),(10,12),(13,15),(16,18),(19,21),(22,25),(26,29),(30,33),(34,37),
 (38,41),(42,44),(45,49),(50,54),(55,57),(58,59),(60,62),(63,67),(68,71),(72,74),(75,75),(76,79),(80,82),
 (83,87),(88,90),(91,92),(93,93),(94,94),(95,95),(96,99),(100,102),(103,105),(106,108),(109,109),
 (110,113),(114,116),(117,120),(121,122),(123,124),(125,127),(128,131),(132,134),(135,137),(138,138),(139,139),(140,140),(141,141),(142,144),
 (145,149),(150,152),(153,155),(156,159),(160,161),(162,162),(163,163),
 (164,168),(169,171),(172,174),(175,177),(178,180),(181,183),(184,185),(186,186),(187,187),(188,188),(189,189),(190,190),(191,192),(193,194),
 (195,195),(196,196),(197,197),(198,199),(200,201),(202,202),(203,203),(204,204),(205,205),(206,206),(207,208),(209,211),
 (212,212),(213,215),(216,218),(219,222),(223,226),(227,230)]
assert [i for a, b in G for i in range(a, b + 1)] == list(range(len(W))), 'faltou palavra'
L = []
for a, b in G:
    ps = [TX.get(i, W[i][0]) for i in range(a, b + 1)]
    t0 = [filme(W[i][1]) for i in range(a, b + 1)]; t1 = filme(W[b][2])
    L.append(dict(p=ps, t=[round(x * 24) for x in t0], fim=round(t1 * 24)))
for g, h in zip(L, L[1:]):   # a legenda fica até perto da próxima, sem encostar
    g['fim'] = min(max(g['fim'] + 5, g['t'][0] + 9), h['t'][0])
L[-1]['fim'] += 6
json.dump(L, open('legendas.json', 'w'), ensure_ascii=False)
if __name__ == '__main__':
    for g in L: print(g['t'][0], g['fim'], ' '.join(g['p']))
