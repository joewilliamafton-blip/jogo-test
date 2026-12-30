# Montagem do trailer 2: cortes, varredura antes/depois, fita, faixas de cinema, legendas, rabiscos e cor.
# Uso: monta.py -v q1,q2,... folha.jpg [colunas] | monta.py -p a b (partes em hd/) | monta.py junta saida.mp4 crf
import json, os, sys, math, subprocess
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import uniform_filter1d
from edl import CUT, TOTAL, origem
AQ = os.path.dirname(os.path.abspath(__file__)); W, H, BAR = 1920, 1080, 136; F = np.float32
sua = lambda u: (lambda v: v * v * (3 - 2 * v))(min(1, max(0, u)))
sai = lambda u: 1 - (1 - min(1, max(0, u))) ** 3
# ---------- cor ----------
PADRAO = dict(g=1.03, y=1.0, c=0.22, s=1.06, sb=(0, 0, 0), lz=(1, 1, 1), v=0.16)
COR = json.load(open(AQ + '/cor.json')) if os.path.exists(AQ + '/cor.json') else {}
x = np.linspace(0, 1, 256, dtype=F); yy, xx = np.mgrid[0:H, 0:W].astype(F); R2 = (((xx / W - .5) * 2) ** 2 * .6 + ((yy / H - .5) * 2) ** 2 * .4) ** 1.25
LUT = {}
def grade(im, id):
    p = {**PADRAO, **COR.get(id, {})}
    if id not in LUT:
        y = np.clip(x * p['g'], 0, None) ** p['y']; s = np.where(y < 1, y * y * (3 - 2 * y), y); y = y + (s - y) * p['c']
        LUT[id] = (np.stack([np.clip(p['sb'][k] + y * (p['lz'][k] - p['sb'][k]), 0, 1.05) for k in range(3)], 1).astype(F), (1 - p['v'] * R2)[..., None])
    L, V = LUT[id]; a = np.asarray(im); o = np.empty(a.shape, F)
    for k in range(3): o[..., k] = L[:, k][a[..., k]]
    l = (o @ np.array([.2126, .7152, .0722], F))[..., None]
    return (l + (o - l) * p['s']) * V
# ---------- quadros gravados ----------
LISTA = {}
def pega(id, k):
    'Quadro k da gravação; se faltar, o vizinho mais perto (e, na prévia, a versão pequena)'
    if id not in LISTA:
        for d in ('f', 'q'):
            p = f'{AQ}/{d}/{id}'
            if os.path.isdir(p):
                h = sorted(int(f[:4]) for f in os.listdir(p) if f.endswith('.jpg'))
                if h and (d == 'f' or id not in LISTA): LISTA[id] = (p, h)
                if h: break
        else: LISTA[id] = None
    if not LISTA[id]: return Image.new('RGB', (W, H), (70, 30, 30))
    p, h = LISTA[id]; j = min(h, key=lambda i: (abs(i - k), i > k)); im = Image.open(f'{p}/{j:04d}.jpg').convert('RGB')
    return im if im.size == (W, H) else im.resize((W, H), Image.BICUBIC)
def zoom(im, z, cx=.5, cy=.5, dx=0, dy=0):
    if abs(z - 1) < 1e-4 and not dx and not dy: return im
    w, h = W / z, H / z; l = min(max(cx * W - w * cx + dx, 0), W - w); t = min(max(cy * H - h * cy + dy, 0), H - h)
    return im.resize((W, H), Image.BICUBIC, box=(l, t, l + w, t + h))
# Tremor de câmera nos golpes: quadro, força em pixels, duração
TREME = [(248, 16, 7), (1660, 22, 16), (1705, 20, 11), (1716, 12, 12), (1774, 7, 14), (1800, 22, 16), (1843, 34, 8), (1857, 14, 6), (1893, 9, 5), (1907, 9, 5), (2032, 12, 3), (2110, 5, 4), (2135, 5, 4), (2160, 5, 4), (2378, 9, 9), (2534, 7, 8), (2708, 8, 12)]
CORTE = {n: i for i, c in enumerate(CUT) for n in range(c['f'], c['f'] + c['n'])}
MENU = {}
def menu(k):
    if k not in MENU: MENU[k] = Image.open(f'{AQ}/tl/{k}.png').convert('RGB').resize((W, H), Image.LANCZOS)
    return MENU[k]
def moldura(k):
    'A tela do menu sobre um fundo escuro borrado'
    if k + 'M' not in MENU:
        m = menu(k); f = Image.fromarray((uniform_filter1d(uniform_filter1d(np.asarray(m).astype(F), 121, axis=0), 121, axis=1) * .42).astype(np.uint8)); w, h, r = 1620, 911, 26; s = m.resize((w, h), Image.LANCZOS)
        M = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(M).rounded_rectangle([0, 0, w * 2 - 1, h * 2 - 1], r * 2, fill=255); f.paste(s, ((W - w) // 2, 140), M.resize((w, h), Image.LANCZOS)); MENU[k + 'M'] = f
    return MENU[k + 'M']
# ---------- fita: volta no tempo ----------
RG = np.random.default_rng(5); RUIDO = RG.random((H + 64, W + 64)).astype(F)
def fita(a, n, k):
    'Imagem de fita: linhas rasgadas, cores fora do lugar e chuvisco. k = força'
    r = np.random.default_rng(n * 97 + 3); d = int(3 + 9 * k)
    o = np.empty_like(a); o[..., 0] = np.roll(a[..., 0], d, 1); o[..., 1] = a[..., 1]; o[..., 2] = np.roll(a[..., 2], -d, 1)
    for _ in range(int(2 + 7 * k)):
        y0 = int(r.integers(0, H - 30)); h = int(r.integers(6, 26 + 90 * k)); s = int(r.normal(0, 14 + 90 * k)); o[y0:y0 + h] = np.roll(o[y0:y0 + h], s, 1)
    y0 = int((n * 71) % (H + 200)) - 100; f0, f1 = max(0, y0), min(H, y0 + int(40 + 70 * k))
    if f1 > f0:
        i, j = int(r.integers(0, 60)), int(r.integers(0, 60)); q = RUIDO[f0 % 60:f0 % 60 + f1 - f0, j:j + W]; q = q[:f1 - f0]
        o[f0:f1] = o[f0:f1] * .55 + (uniform_filter1d(q, 9, axis=1) > .62 - .08 * k)[..., None] * .5
    o[::4] *= .86; o[1::4] *= .93
    l = o.mean(-1, keepdims=True); return (l + (o - l) * (.86 - .2 * k)) * (1 + .06 * r.normal())
# ---------- imagem de um corte ----------
def imagem(i, n, limpo=False):
    'Imagem do corte i no quadro n do filme, já com cor'
    c = CUT[i]; id = c['id']
    if id is None: return np.zeros((H, W, 3), F)
    k = n - c['f']
    if id == 'volta':
        p = max(0, int(round(254 - k * 6.4))); return fita(imagem(CORTE[p], p, True), n, .45 + .4 * abs(math.sin(k * .9)))
    if id == 'fone': return np.asarray(pega('fone', k)).astype(F) / 255
    if id == 'menu':
        a, b = moldura('mv1-criar'), moldura('mag-criar'); u = sai((k - 7) / 7); X = int(W * u)
        o = np.asarray(zoom(a, 1.0 + .003 * k, .5, .56)).copy(); o[:, :X] = np.asarray(zoom(b, 1.0 + .003 * k, .5, .56))[:, :X]; o = o.astype(F) / 255
        if 0 < u < 1: linha(o, X)
        return o
    im = pega(id, origem(c, n)); z, cx, cy, dx, dy = 1.0, .5, .5, 0, 0
    if not limpo:
        if c.get('soco'): z *= 1 + c['soco'] * (1 - sai(k / 7))
        if c.get('lento'): z *= 1 + c['lento'] * k / c['n']
        for f0, A0, d in TREME:
            if f0 <= n < f0 + d: r = np.random.default_rng(n); A = A0 * (1 - (n - f0) / d) ** 1.3; z *= 1 + A / 420; dx += r.normal(0, A); dy += r.normal(0, A * .7)
        if 'para' in c and n > c['para']: z *= 1 + c.get('fecha', .0) * sua((n - c['para']) / 20)
        cx, cy = c.get('foco', (.5, .5))
    a = grade(zoom(im, z, cx, cy, dx, dy), id)
    if c.get('vhs') and not limpo: a = fita(a, n, .32 + .5 * max(0, 1 - k / 3))
    return a
def linha(o, X):
    'Régua da varredura, com o botão no meio'
    l, r = max(0, X - 4), min(W, X + 4); o[:, l:r] = 1
    im = BOTAO; h, w = im.shape[:2]; t, e = H // 2 - h // 2, X - w // 2; a, b = max(0, e), min(W, e + w)
    if b > a: p = o[t:t + h, a:b]; q = im[:, a - e:b - e]; p *= 1 - q[..., 3:]; p += q[..., :3]
def botao():
    s = 4; im = Image.new('RGBA', (100 * s, 100 * s)); d = ImageDraw.Draw(im); d.ellipse([6 * s, 6 * s, 94 * s, 94 * s], fill=(255, 255, 255, 255))
    d.polygon([(22 * s, 50 * s), (42 * s, 35 * s), (42 * s, 65 * s)], fill=(22, 23, 26, 255)); d.polygon([(78 * s, 50 * s), (58 * s, 35 * s), (58 * s, 65 * s)], fill=(22, 23, 26, 255))
    a = np.asarray(im.resize((100, 100), Image.LANCZOS)).astype(F) / 255; a = a.copy(); a[..., :3] *= a[..., 3:]; return a
BOTAO = botao()
def chicote(a, k, lado):
    'Virada rápida de câmera: borrão horizontal com deslocamento. k: 0 parado, 1 no meio da virada'
    if k <= 0.02: return a
    s = int(420 * k * k) * lado; a = np.roll(a, -s, 1)
    if s > 0: a[:, W - s:] = a[:, W - s - 1:W - s][:, ::-1] if s < 2 else np.flip(a[:, W - 2 * s:W - s], 1)
    elif s < 0: a[:, :-s] = np.flip(a[:, -s:-2 * s], 1)
    return uniform_filter1d(uniform_filter1d(a, max(3, int(190 * k)), axis=1), max(3, int(90 * k)), axis=1)
# ---------- letreiros ----------
CX = json.load(open(AQ + '/letras/caixas.json')); PL = json.load(open(AQ + '/letras/plano.json')); ART = {}
def arte(id):
    if id not in ART: a = np.asarray(Image.open(f'{AQ}/letras/{id}.png').convert('RGBA')).astype(F) / 255; a = a.copy(); a[..., :3] *= a[..., 3:]; ART[id] = a
    return ART[id]
def poe(q, id, k=1.0, dx=0, dy=0, corte=None, x=None, y=None):
    'Escreve um letreiro. corte: até que x do quadro ele aparece'
    a = arte(id); l, t = CX[id][:2]
    if x is not None: dx = x - CX[id][4]
    if y is not None: dy = y - CX[id][5]
    l, t = l + int(round(dx)), t + int(round(dy)); h, w = a.shape[:2]; x0, y0, x1, y1 = max(0, l), max(0, t), min(W if corte is None else min(W, int(corte)), l + w), min(H, t + h)
    if x1 <= x0 or y1 <= y0 or k <= 0: return
    p = q[y0:y1, x0:x1]; s = a[y0 - t:y1 - t, x0 - l:x1 - l]; p *= 1 - s[..., 3:] * k; p += s[..., :3] * k
def rabisco(q, pts, u, w=9, cor=(255, 255, 255)):
    'Traço à mão, desenhado até a fração u'
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]; L = d[-1] * min(1, max(0, u))
    if L <= 0: return
    k = int(np.searchsorted(d, L)); e = np.array([np.interp(L, d, pts[:, 0]), np.interp(L, d, pts[:, 1])]); P = np.vstack([pts[:k], e])
    m = 40; x0, y0 = np.floor(P.min(0) - m).astype(int); x1, y1 = np.ceil(P.max(0) + m).astype(int); x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x1 <= x0 or y1 <= y0: return
    s = 2; im = Image.new('L', ((x1 - x0) * s, (y1 - y0) * s)); dr = ImageDraw.Draw(im); Q = [((a - x0) * s, (b - y0) * s) for a, b in P]; r = w * s / 2
    if len(Q) > 1: dr.line(Q, fill=255, width=int(w * s), joint='curve')
    for a, b in (Q[0], Q[-1]): dr.ellipse([a - r, b - r, a + r, b + r], fill=255)
    a = np.asarray(im.resize((x1 - x0, y1 - y0), Image.LANCZOS)).astype(F)[..., None] / 255
    sb = uniform_filter1d(uniform_filter1d(a, 13, axis=0), 13, axis=1); p = q[y0:y1, x0:x1]; p *= 1 - sb * .55; p *= 1 - a; p += a * np.array(cor, F) / 255
def volta(cx, cy, rx, ry, s=0, voltas=1.12):
    'Círculo de caneta, meio torto'
    t = np.linspace(-2.2, -2.2 + 2 * math.pi * voltas, 90); e = 1 + .035 * np.sin(t * 2 + s) + .02 * np.sin(t * 3.1 + s * 2) + np.linspace(-.02, .05, 90)
    return np.stack([cx + rx * e * np.cos(t), cy + ry * e * np.sin(t)], 1)
def seta(x0, y0, x1, y1, curva=.18):
    t = np.linspace(0, 1, 30); dx, dy = x1 - x0, y1 - y0; k = curva * 4 * t * (1 - t); P = np.stack([x0 + dx * t - dy * k, y0 + dy * t + dx * k], 1); a = math.atan2(P[-1, 1] - P[-4, 1], P[-1, 0] - P[-4, 0]); c = 34
    return P, np.array([[x1 - c * math.cos(a - .55), y1 - c * math.sin(a - .55)], [x1, y1], [x1 - c * math.cos(a + .55), y1 - c * math.sin(a + .55)]])
def apont(q, n, a, x0, y0, x1, y1, curva=.18):
    P, B = seta(x0, y0, x1, y1, curva); rabisco(q, P, (n - a + 1) / 5); rabisco(q, B, (n - a - 4) / 3)
def numero(q, txt, xd, y, k=1.0, am=False):
    'Número alinhado à direita em xd'
    ids = [{',': 'dv', 's': 'ds', ' ': None}.get(c, 'd' + c) for c in txt]; larg = [30 if i is None else CX[i][6] - CX[i][4] + 2 for i in ids]; X = xd - sum(larg)
    for i, w in zip(ids, larg):
        if i: poe(q, i, k, x=X, y=y)
        X += w
SG = json.load(open(AQ + '/segue.json')) if os.path.exists(AQ + '/segue.json') else {}
def marca(q, quad, u, cor=(1.0, .80, .20)):
    'Marca-texto da esquerda para a direita, colado na tela do relógio'
    a, b, c, d = [np.array(p, float) for p in quad]; b, c = a + (b - a) * u, d + (c - d) * u; P = np.array([a, b, c, d]); x0, y0 = np.floor(P.min(0) - 6).astype(int); x1, y1 = np.ceil(P.max(0) + 6).astype(int); x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x1 - x0 < 4 or y1 - y0 < 4: return
    im = Image.new('L', ((x1 - x0) * 2, (y1 - y0) * 2)); ImageDraw.Draw(im).polygon([((X - x0) * 2, (Y - y0) * 2) for X, Y in P], fill=255); m = np.asarray(im.resize((x1 - x0, y1 - y0), Image.LANCZOS)).astype(F)[..., None] / 255
    p = q[y0:y1, x0:x1]; p *= 1 - m * (1 - np.array(cor, F))
VI = json.load(open(AQ + '/rabiscos.json')) if os.path.exists(AQ + '/rabiscos.json') else {}
def rotulo(q, i, n, corte=None):
    c = CUT[i]; r = c.get('rot'); 
    if r:
        ant = CUT[i - 1].get('rot') if i else None; k = 1 if ant == r or c.get('var') else sai((n - c['f'] + 1) / 4); poe(q, 'ANTES' if r == 'A' else 'DEPOIS', k, dx=-70 * (1 - k), corte=corte)
    if c['id'] == 'menu':
        k = n - c['f']; X = W * sai((k - 7) / 7); poe(q, 'ANTES'); 
        if X > 0: poe_sobre(q, 'DEPOIS', X)
def poe_sobre(q, id, X):
    # O rótulo novo cobre o antigo conforme a varredura passa
    poe(q, id, 1.0, corte=X)
def por_cima(q, n):
    'Tudo o que é escrito por cima da imagem pronta'
    if 413 <= n < 446: k = sai((n - 412) / 4) * sua((446 - n) / 6); poe(q, 'TIT', k, dy=26 * (1 - sai((n - 412) / 5)))
    if 2053 <= n < 2089: k = sai((n - 2052) / 5) * sua((2089 - n) / 4); poe(q, 'PROX', k, dx=-60 * (1 - sai((n - 2052) / 6)))
    if 2091 <= n < 2563: poe(q, 'EMDEV', sai((n - 2090) / 5))
    if 263 <= n < 302 and (n // 6) % 2 == 0: poe(q, 'VOLTA')
    if 302 <= n < 350: poe(q, 'PAUSA')
    vez = max([e.get('n0', e['a']) for e in PL if e['tp'] != 'gig' and e['a'] <= n < e['b']], default=0)
    for e in PL:
        if not e['a'] <= n < e['b'] or e['tp'] != 'gig' and e.get('n0', e['a']) != vez: continue
        if e['tp'] == 'fala' and (1382 <= e['n0'] < 1430 or 2053 <= e['n0'] < 2088 or n >= 2560): continue
        if e['tp'] == 'fala': u = sai((n - e['n0'] + 1) / 3); poe(q, e['id'], u, dy=16 * (1 - u) - (590 if 960 <= e['n0'] < 1004 else 0))
        elif e['tp'] == 'cine': poe(q, e['id'], sua((n - e['a'] + 1) / 3) * sua((e['b'] - n) / 3))
        else: u = sai((n - e['a'] + 1) / 3); poe(q, e['id'], u * (1 if e['b'] - n > 1 else .8), dx=-46 * (1 - u))
    riscos(q, n)
def interp3(n, P):
    ks = sorted(P); return [float(np.interp(n, ks, [P[k][j] for k in ks])) for j in range(len(P[ks[0]]))]
def riscos(q, n):
    # O avião antigo
    if 472 <= n < 499: poe(q, 'r_jato', sai((n - 471) / 4), x=1300, y=250); apont(q, n, 474, 1410, 372, 1235, 500, -.2)
    # Régua de 37 metros, presa ao avião
    if 520 <= n < 566:
        s = n - 499; nx, ny, tx, ty = interp3(s, {21: (527, 578, 1300, 564), 27: (512, 582, 1305, 562), 47: (443, 590, 1330, 545), 66: (351, 603, 1350, 540)}); u = sai((n - 519) / 9); d = -205; ax, ay, bx, by = nx, ny + d, nx + (tx - nx) * u, ny + (ty - ny) * u + d
        rabisco(q, [(ax, ay), (bx, by)], 1, 7, (255, 201, 56)); rabisco(q, [(ax, ay - 30), (ax, ay + 30)], 1, 7, (255, 201, 56)); rabisco(q, [(bx, by - 30), (bx, by + 30)], 1, 7, (255, 201, 56))
        if n >= 526: k = sai((n - 525) / 3); poe(q, 'n_37', k, x=(ax + tx) / 2 - 130, y=(ay + ty + d) / 2 - 138 + 14 * (1 - k))
    # Cronômetro da pedra: 1,88 s contra 0,27 s
    if 875 <= n < 962: t = min(1.875, max(0, (n - 897.5) / 24)); numero(q, f'{t:.2f} s'.replace('.', ','), 1846, 70)
    if 962 <= n < 1004: t = min(.27, max(0, (n - 981.5) / 24)); numero(q, f'{t:.2f} s'.replace('.', ','), 1846, 70)
    if 1382 <= n < 1433 and 'agora-vitais' in SG:
        s = SG['agora-vitais'].get(str(n - 1380))
        if s:
            for nome, t0 in (('vida', 1382), ('comida', 1398), ('agua', 1414)):
                if n >= t0: marca(q, s[nome], sai((n - t0 + 1) / 6))
    for r in VI.get('lista', []):
        if not r['a'] <= n < r['b']: continue
        if r['tp'] == 'volta': rabisco(q, volta(*(interp3(n, {int(k): v for k, v in r['p'].items()})), r.get('s', 0)), (n - r['a'] + 1) / 7, r.get('w', 9))
        if r['tp'] == 'seta': apont(q, n, r['a'], *r['p'], r.get('c', .18))
        if r['tp'] == 'txt': poe(q, r['id'], sai((n - r['a'] + 1) / 4), x=r['p'][0], y=r['p'][1])
# ---------- quadro final ----------
def luz(n):
    if n < 16: return sua((n + 1) / 16)
    if 1848 <= n < 1851: return .6
    if 2563 <= n < 2570: return 0
    if 2570 <= n < 2582: return sua((n - 2569) / 12)
    if 2557 <= n < 2563: return sua((2563 - n) / 7)
    return 1.0
def clarao(n):
    'Clarões: [cor, força]'
    for a, b, cor, k in ((248, 252, (1, .93, .8), .55), (1660, 1664, (1, .93, .8), .5), (1843, 1846, (1, 1, 1), .5), (1857, 1860, (1, 1, 1), .75), (2534, 2537, (1, 1, 1), .28), (2020, 2020, (1, 1, 1), 0)):
        if a <= n < b: return cor, k * (1 - (n - a) / (b - a)) ** 1.5
    if 2789 <= n < 2800: return (.93, .84, 1), sua((n - 2788) / 11) ** 1.6
    return None
def titulo(q, n):
    k = n - 2800
    # Última batida do cristal, no escuro
    b = lambda t0, a: a * math.exp(-max(0, k - t0) / 7) * min(1, max(0, (k - t0 + 1) / 3)) if k >= t0 - 1 else 0
    p = b(0, .55) + b(40, .85) + b(50, .6)
    if p > .004: q += (np.exp(-(((xx - W / 2) / 760) ** 2 + ((yy - 520) / 330) ** 2))[..., None] * np.array([.42, .16, .78], F) * p * .75)
    a = sua((k - 3) / 9) * sua((68 - k) / 5); 
    if a: poe(q, 'FIM', a, dy=-14 * 0)
    a = sua((k - 22) / 9) * sua((66 - k) / 5)
    if a: poe(q, 'PER', a)
GR = RG.normal(0, 1.5 / 255, (H + 64, W + 64)).astype(F)
def camada(i, n):
    c = CUT[i]; a = imagem(i, n); k = n - c['f']
    if c.get('chic') and k < 4: a = chicote(a, 1 - (k + 1) / 5, -c['chic'])
    p = CUT[i + 1] if i + 1 < len(CUT) else {}
    if p.get('chic') and c['f'] + c['n'] - n <= 3: a = chicote(a, 1 - (c['f'] + c['n'] - n) / 4, p['chic'])
    return a
def quadro(n, u8=True):
    i = CORTE[n]; c = CUT[i]; k = n - c['f']; q = camada(i, n)
    if c.get('var') and k < c['var']:
        X = int(W * sai((k + 1) / c['var']) * 1.02); v = imagem(i - 1, n); rotulo(v, i - 1, n); rotulo(q, i, n)
        if X < W: q[:, X:] = v[:, X:]; linha(q, X)
    else: rotulo(q, i, n)
    e = clarao(n)
    if e: q += (np.array(e[0], F) - q) * e[1]
    L = luz(n)
    if L != 1: q *= L
    if c.get('lb'):
        b = int(round(BAR * (sai((k + 1) / c['entra']) if c.get('entra') else 1))); q[:b] = 0; q[H - b:] = 0
    if n >= 2800: titulo(q, n)
    por_cima(q, n)
    a, b = (n * 37) % 64, (n * 53) % 64; g = GR[a:a + H, b:b + W, None]; q += g * (.25 + .75 * min(1, L)) if n < 2800 else g * .5
    return (np.clip(q, 0, 1) * 255 + .5).astype(np.uint8) if u8 else q
if __name__ == '__main__':
    m = sys.argv[1]
    if m == '-v':
        qs = [int(k) for k in sys.argv[2].split(',')]; col = int(sys.argv[4]) if len(sys.argv) > 4 else 3; L = 1920 // col; A = L * 9 // 16; f = Image.new('RGB', (L * col, A * ((len(qs) + col - 1) // col)))
        from multiprocessing import Pool
        with Pool(3) as P:
            for i, a in enumerate(P.imap(quadro, qs)): im = Image.fromarray(a).resize((L - 4, A - 4), Image.LANCZOS); ImageDraw.Draw(im).text((6, 4), str(qs[i]), fill=(255, 255, 0)); f.paste(im, (i % col * L, i // col * A))
        f.save(sys.argv[3], quality=87)
    if m == '-p':
        a, b = int(sys.argv[2]), int(sys.argv[3]); os.makedirs(AQ + '/hd', exist_ok=True); s = f'{AQ}/hd/{a:04d}.mkv'
        ff = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-threads', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', s + '.p.mkv'], stdin=subprocess.PIPE)
        for n in range(a, b): ff.stdin.write(quadro(n).tobytes())
        ff.stdin.close(); assert ff.wait() == 0; os.replace(s + '.p.mkv', s); print('ok', a, b, flush=True)
