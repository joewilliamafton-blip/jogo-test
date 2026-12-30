# Lista de cortes do trailer 2. Cada corte: quadro inicial no filme, pasta em f/, primeiro quadro da gravação, velocidade e opções
import json, os
AQ = os.path.dirname(os.path.abspath(__file__)); TOTAL = 2868
# (início, plano, quadro de origem, velocidade, opções)
#   lb: faixas de cinema   pára: congela a partir deste quadro do filme   var: transição de varredura (quadros)   rot: rótulo
C = [
 # A — a cena que a gente vai interromper
 (0, 'agora-cruz', 0, 1, dict(lb=1)),
 (62, 'agora-relo', 0, 1, dict(lb=1)),
 (114, 'agora-janela', 4, 1, dict(lb=1)),
 (174, 'agora-sobe', 33, 1, dict(lb=1)),
 (212, 'agora-engole', 7, 1, dict(lb=1)),
 (248, 'agora-boom', 0, 1, dict(lb=1, para=255)),
 (263, 'volta', 0, 1, dict(lb=1)),
 (302, 'agora-cruz', 30, 0, dict(lb=1)),
 (350, 'v1-fora1', 20, 1, dict(vhs=1)), (360, 'v1-fp_vazia', 16, 1, dict(vhs=1)), (370, 'v1-armasP', 8, 1, dict(vhs=1)), (380, 'abertura1-cabine', 24, 1, dict(vhs=1)), (390, 'v1-mp_lanca', 4, 1, dict(vhs=1)), (400, 'abertura2-bola', 30, 1, dict(vhs=1)), (409, 'relogio-porta', 50, 0, dict(vhs=1, tit=1)),
 # B — antes e depois
 (428, 'v1-fora1', 0, 1, dict(rot='A')),
 (499, 'agora-cruz', 0, 1, dict(rot='D', var=9)),
 (566, 'agora-passa', 3, 1, dict(rot='D', soco=.10)),
 (604, 'abertura1-cabine', 4, 1, dict(rot='A')),
 (658, 'agora-cabine', 58, 1, dict(rot='D', var=9)),
 (688, 'v1-fp_vazia', 22, 1, dict(rot='A', para=704)),
 (727, 'v1-mp_picareta', 0, 1, dict(rot='A')), (745, 'v1-mp_lanca', 0, 1, dict(rot='A')), (763, 'v1-mp_machado', 0, 1, dict(rot='A')),
 (780, 'agora-mp_machado', 17, 1, dict(rot='D', var=8)),
 (808, 'v1-armasP', 0, 1, dict(rot='A')),
 (841, 'agora-armasP', 33, 1, dict(rot='D', var=8)),
 (862, 'agora-golpeP', 20, 1, dict(rot='D', soco=.10)),
 (875, 'v1-pegaP', 9, 1, dict(rot='A')),
 (962, 'agora-pegaP', 12, 1, dict(rot='D', soco=.10)),
 (1004, 'fone', 0, 1, dict()),
 (1152, 'relogio-porta', 4, 1, dict(rot='A', para=1202, fecha=.05, foco=(.38, .33))),
 (1240, 'agora-porta', 40, 1, dict(rot='D', var=7)),
 (1264, 'menu', 0, 1, dict()),
 (1287, 'abertura2-bola', 0, 1, dict(rot='A')),
 (1349, 'agora-pulsoP', 3, 1, dict(rot='D', soco=.10)),
 (1380, 'agora-vitais', 0, 1, dict(rot='D', soco=.05)),
 (1433, 'agora-horaW', 0, 1, dict(rot='D', soco=.05)),
 (1446, 'agora-pulsoP', 50, 1, dict(rot='D', soco=.05)),
 # C — a queda
 (1469, 'agora-cruz2', 0, 1, dict()),
 (1534, 'v1-ponto', 0, 0.82, dict(rot='A')),
 (1606, 'agora-quase', 23, 1, dict(lb=1, entra=14)),
 (1660, 'agora-boom', 0, 1, dict(lb=1)), (1686, 'agora-estouro', 0, 1, dict(lb=1)), (1716, 'agora-panico', 0, 1, dict(lb=1)), (1734, 'agora-cockpit', 0, 1, dict(lb=1, lento=.05)), (1752, 'agora-queda', 0, 1, dict(lb=1)),
 (1774, 'agora-asa2', 0, 1, dict(lb=1)), (1788, 'agora-rasga', 0, 1, dict(lb=1)), (1816, 'agora-mergulha', 0, 1, dict(lb=1)), (1843, 'agora-bate', 4, 1, dict(lb=1)), (1851, None, 0, 1, dict(lb=1)),
 # Mecânicas, no compasso da música: dez quadros por tempo
 (1857, 'agora-mCai', 0, 1, dict()), (1864, 'agora-mCai', 36, 1.9, dict(soco=.09)), (1877, 'agora-mMina', 12, 1, dict(soco=.09)), (1897, 'agora-mCarpir', 4, 1, dict(soco=.09)), (1937, 'agora-mPlanta', 0, 1, dict(soco=.09)), (1957, 'agora-mCresce', 2, 1.35, dict(soco=.09)), (1987, 'agora-mPesca', 2, 1, dict(soco=.09)), (2007, 'agora-mCozinha', 0, 1, dict(soco=.09)), (2017, 'agora-mLuta', 13, 1, dict(soco=.09)),
 # D — o que vem
 (2035, 'agora-amanha', 0, 1, dict()),
 (2088, 'agora-monta1', 0, 1, dict(soco=.05)),
 (2173, 'agora-ima', 4, 1, dict(soco=.05)),
 (2224, 'agora-mat_palha', 0, 1, dict(soco=.07)), (2232, 'agora-mat_bambu', 0, 1, dict(soco=.07)), (2251, 'agora-mat_madeira', 0, 1, dict(soco=.07)), (2267, 'agora-mat_pedra', 0, 1, dict(soco=.07)), (2280, 'agora-mat_ferro', 0, 1, dict(soco=.07)),
 (2294, 'agora-sobeC', 0, 1.42, dict()),
 (2341, 'agora-dentro', 0, 1, dict(chic=1)), (2355, 'agora-gelo', 0, 1, dict(chic=1)), (2374, 'agora-raio2', 3, 1, dict(soco=.12)),
 (2400, 'agora-jipe', 0, 1, dict(chic=-1)), (2436, 'agora-barco', 0, 1, dict(chic=1)), (2446, 'agora-plana', 0, 1, dict(chic=-1)),
 (2469, 'agora-cervo', 0, 1, dict(chic=1)), (2478, 'agora-carga', 12, 1, dict(soco=.12)), (2496, 'agora-serra', 4, 1, dict(chic=1)), (2506, 'agora-olhos2', 0, 1, dict(soco=.12)),
 (2533, 'agora-geral', 0, 1, dict(soco=.05)),
 # E — o mistério
 (2563, None, 0, 1, dict(lb=1)), (2570, 'agora-turbL', 0, 1, dict(lb=1, lento=.03)), (2658, 'agora-turbP', 0, 1, dict(lb=1)), (2702, 'agora-doChao', 8, 1, dict(lb=1)), (2754, 'agora-turbM', 6, 1, dict(lb=1)),
 (2800, None, 0, 1, dict(lb=1)),
]
CUT = [dict(f=c[0], n=(C[i + 1][0] if i + 1 < len(C) else TOTAL) - c[0], id=c[1], a=c[2], v=c[3], **c[4]) for i, c in enumerate(C)]
def origem(c, n):
    'Quadro da gravação usado no quadro n do filme'
    k = min(n, c.get('para', 1 << 30)) - c['f']
    return int(round(c['a'] + k * c['v']))
# Voz: (início na gravação, fim, deslocamento no filme), em segundos
VOZ = [(0.0, 9.97, 0.40), (10.15, 17.05, 0.75), (17.10, 35.33, 0.80), (36.15, 46.62, 0.35), (46.66, 61.12, 0.15), (61.30, 66.85, -0.05), (67.50, 69.60, -0.25), (70.70, 92.62, 14.20), (93.20, 102.03, 14.40)]
def filme(t):
    for a, b, d in VOZ:
        if a - 0.02 <= t <= b + 0.05: return t + d
    raise ValueError(t)
if __name__ == '__main__':
    U = {}
    for c in CUT:
        if c['id'] and '-' in c['id']:
            for n in range(c['f'], c['f'] + c['n']): U.setdefault(c['id'], set()).add(origem(c, n))
    for c, d in zip(CUT[1:], CUT):   # a varredura mostra os dois lados ao mesmo tempo
        if c.get('var') and d['id'] in U:
            for n in range(c['f'], c['f'] + c['var']): U[d['id']].add(origem(d, n))
    falta = 0
    for k, s in sorted(U.items()):
        p = f'{AQ}/f/{k}'; h = {int(f[:4]) for f in os.listdir(p) if f.endswith('.jpg')} if os.path.isdir(p) else set(); f = sorted(s - h); falta += len(f)
        print(f"{k:20s} usa {min(s):3d}-{max(s):3d}  gravados {len(h):3d}  faltam {len(f):3d} {(str(f[0]) + '-' + str(f[-1])) if f else ''}")
    print('faltam', falta, 'de', sum(len(s) for s in U.values()), ' cortes', len(CUT), ' tempo', TOTAL / 24)
