# Lista de cortes do trailer: [plano, primeiro quadro usado, duração em quadros]. "" = tela preta
import json, sys
FPS = 24
EDL = [
 ['', 0, 30],
 ['voo1', 4, 84], ['voo2', 0, 50], ['voo3', 2, 86], ['voo4', 0, 38], ['voo5', 0, 38], ['voo6', 0, 46], ['voo7', 2, 68], ['voo8', 0, 78],
 ['', 0, 108],
 ['olhos', 40, 68], ['levanta', 2, 96],
 ['ilha', 0, 108], ['queda', 4, 54], ['serra', 4, 54], ['veados', 3, 54], ['mergulho', 4, 54], ['machado', 2, 36], ['tomba', 0, 72], ['pesca', 0, 54], ['abrigo', 8, 54], ['fogueira', 0, 54],
 ['poente', 0, 90], ['camp78', 12, 54], ['diario', 8, 36], ['navio', 6, 54], ['espreita', 4, 72], ['violeta', 2, 72], ['olhosmato', 14, 54], ['castelo', 10, 36], ['gruta', 6, 54], ['rosto', 0, 60],
 ['tocha', 0, 72], ['farolraio', 0, 82],
 ['corre', 3, 20], ['picareta', 5, 20], ['javali', 17, 20], ['nevasca', 6, 20], ['morcegos', 8, 20], ['erupcao', 8, 30], ['bote2', 7, 30], ['clarao', 14, 44],
 ['', 0, 22],
 ['fim', 0, 216],
 ['', 0, 112],
]
CUT, f = [], 0
for i, a, n in EDL:
    CUT.append(dict(id=i, a=a, n=n, f=f)); f += n
TOTAL = f
if __name__ == '__main__':
    json.dump(dict(fps=FPS, total=TOTAL, cortes=CUT), open('edl.json', 'w'))
    for c in CUT: print(f"{c['f']:5d} {c['f']/24:7.2f}s  {c['id'] or '(preto)':10s} {c['a']:3d} +{c['n']}")
    print('total', TOTAL, 'quadros', round(TOTAL / 24, 2), 's')
    K = json.load(open('cortes.json'))
    for c in CUT:
        if c['id']:
            a, n = K[c['id']]
            if c['a'] < a or c['a'] + c['n'] > a + n: print('FALTA QUADRO', c, K[c['id']])
