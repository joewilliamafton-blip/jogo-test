# Montagem: cortes, cor, letreiros, clarões e grão. Uso: monta.py <saida.mp4> [quadro inicial] [quadro final] [processos] | monta.py -v q1,q2,... <folha.jpg>
import json, os, subprocess, sys
import numpy as np
from PIL import Image
from edl import CUT, TOTAL
AQ = os.path.dirname(os.path.abspath(__file__)); W, H, PH, TOP = 1920, 1080, 808, 136
F = np.float32
# Cor: [ganho, gama, contraste, saturação, sombra RGB, luz RGB, vinheta]
PADRAO = dict(g=1.0, y=1.04, c=0.28, s=1.06, sb=(0, 0, 0), lz=(1, 1, 1), v=0.24)
COR = {
 'voo1': dict(y=0.82, c=0.22, g=1.12), 'voo2': dict(y=0.95, c=0.25), 'voo3': dict(y=1.05, c=0.3), 'voo4': dict(y=0.92, c=0.25, s=1.02), 'voo5': dict(y=1.06, c=0.35), 'voo6': dict(y=1.05, c=0.3), 'voo7': dict(y=1.08, c=0.45, s=1.1), 'voo8': dict(y=1.06, c=0.4),
 'olhos': dict(c=0.22), 'levanta': dict(c=0.3, lz=(1.02, 1.0, 0.96)), 'ilha': dict(c=0.34, s=1.08), 'poente': dict(c=0.35, s=1.08, lz=(1.03, 1.0, 0.97)),
 'espreita': dict(y=1.02, c=0.32, g=1.0), 'violeta': dict(y=1.0, c=0.32, g=1.05), 'olhosmato': dict(y=1.22, c=0.5, g=0.9), 'castelo': dict(y=1.18, c=0.5, g=0.92), 'gruta': dict(y=1.08, c=0.35), 'rosto': dict(y=1.06, c=0.4),
 'tocha': dict(y=1.18, c=0.45, g=0.95, s=1.04, v=0.4), 'farolraio': dict(y=1.08, c=0.4), 'erupcao': dict(y=1.12, c=0.45), 'bote2': dict(y=0.94, c=0.28), 'corre': dict(y=0.84, c=0.26, g=1.14), 'javali': dict(y=0.82, c=0.24, g=1.1), 'nevasca': dict(y=0.98, c=0.3, g=1.08), 'fogueira': dict(y=1.1, c=0.35, g=0.95), 'machado': dict(y=0.9, c=0.28, g=1.05), 'pesca': dict(y=0.97, c=0.3), 'camp78': dict(y=0.95, c=0.3), 'abrigo': dict(y=0.82, c=0.26, g=1.1), 'veados': dict(y=0.92, c=0.3), 'clarao': dict(y=1.15, c=0.45), 'fim': dict(y=1.26, c=0.5, g=0.92, s=0.98, lz=(0.95, 1.0, 1.04), v=0.4),
}
x = np.linspace(0, 1, 256, dtype=F)
def lut(p):
    y = np.clip(x * p['g'], 0, None) ** p['y']; s = np.where(y < 1, y * y * (3 - 2 * y), y); y = y + (s - y) * p['c']
    return np.stack([np.clip(p['sb'][k] + y * (p['lz'][k] - p['sb'][k]), 0, 1.05) for k in range(3)], 1).astype(F)
yy, xx = np.mgrid[0:PH, 0:W].astype(F); R2 = ((xx / W - 0.5) * 2) ** 2 * 0.62 + ((yy / PH - 0.5) * 2) ** 2 * 0.38
LUT, VIN = {}, {}
def grade(im, id):
    p = {**PADRAO, **COR.get(id, {})}
    if id not in LUT: LUT[id] = lut(p); VIN[id] = (1 - p['v'] * R2 ** 1.25)[..., None]
    L = LUT[id]; o = np.empty(im.shape, F)
    for k in range(3): o[..., k] = L[:, k][im[..., k]]
    l = (o @ np.array([0.2126, 0.7152, 0.0722], F))[..., None]
    return (l + (o - l) * p['s']) * VIN[id]

# Letreiros: [id, entra, sai, tipo, duração da entrada, duração da saída]
LET = [
 ['hora', 6, 78, 'f', 10, 10], ['l1', 46, 112, 'f', 4, 4], ['l2', 118, 161, 'f', 4, 4], ['l3', 190, 232, 'f', 4, 4], ['l4', 235, 258, 'f', 3, 3], ['l5', 262, 318, 'f', 4, 4], ['l6', 329, 382, 'f', 4, 4], ['l7', 392, 440, 'f', 4, 4], ['l8', 464, 516, 'f', 3, 2],
 ['m1', 529, 622, 'm', 24, 8], ['m2', 580, 622, 'm', 14, 8], ['m3', 600, 622, 'm', 8, 8],
 ['i1', 806, 892, 'm', 16, 8], ['i2', 901, 951, 'm', 17, 5], ['i3', 955, 1005, 'm', 17, 5],
 ['p1', 1401, 1468, 'm', 28, 8], ['c1', 1477, 1526, 'm', 16, 6], ['v1', 1693, 1756, 'm', 24, 8], ['r1', 1908, 1960, 'm', 13, 6], ['r2', 1935, 1960, 'm', 8, 6],
 ['t1', 1973, 2034, 'm', 11, 8], ['f1', 2042, 2114, 'm', 24, 8], ['f2', 2068, 2114, 'm', 14, 8],
 ['tit', 2366, 2562, 't', 18, 1], ['q1', 2412, 2562, 'm', 22, 1], ['j1', 2446, 2562, 'f', 16, 1], ['z1', 2580, 2660, 'f', 4, 3],
]
CX = json.load(open(AQ + '/letras/caixas.json')); ART = {}
def arte(id):
    if id not in ART:
        l, t, r, b = CX[id]; q = (max(0, l - 90), max(0, t - 70), min(W, r + 90), min(H, b + 70))
        a = np.asarray(Image.open(f'{AQ}/letras/{id}.png').convert('RGBA').crop(q)).astype(F) / 255; a = a.copy(); a[..., :3] *= a[..., 3:]
        ART[id] = (a, q)
    return ART[id]
def sua(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
def escreve(q, n):
    for id, a, b, tp, e, s in LET:
        if not a <= n < b: continue
        im, (l, t, r, bb) = arte(id); k = sua((b - n) / s) if s > 1 else 1.0
        if tp == 'f': k *= sua((n - a + 1) / e)
        if tp == 'm':
            X0, _, X1, _ = CX[id]; borda = X0 - 20 + (X1 - X0 + 110) * min(1, (n - a + 1) / e); m = np.clip((borda - np.arange(l, r, dtype=F)) / 70, 0, 1); im = im * m[None, :, None]
        if tp == 't':
            u = sua((n - a + 1) / e); k *= u; z = 1 + 0.03 * (n - a) / (b - a); h, w = im.shape[:2]
            im = np.stack([np.asarray(Image.fromarray(im[..., c]).transform((w, h), Image.AFFINE, (1 / z, 0, w / 2 * (1 - 1 / z), 0, 1 / z, h / 2 * (1 - 1 / z)), Image.BICUBIC)) for c in range(4)], -1)
        p = q[t:bb, l:r]; p *= 1 - im[..., 3:] * k; p += im[..., :3] * k

# Luz do quadro: escurece (0) … normal (1); clarão: 0 … 1
def ramp(n, a, b): return min(1, max(0, (n - a) / (b - a)))
def luz(n):
    k = 1.0
    k *= sua(ramp(n, 29, 44)) if n < 44 else 1
    if 626 <= n < 636: k *= sua(ramp(n, 625, 636))
    if 1374 <= n < 1384: k *= 1 - sua(ramp(n, 1373, 1384))
    if 1384 <= n < 1398: k *= sua(ramp(n, 1383, 1398))
    if 1956 <= n < 1966: k *= 1 - sua(ramp(n, 1955, 1966))
    if 1966 <= n < 1972: k *= sua(ramp(n, 1965, 1972))
    if 2346 <= n < 2374: k *= sua(ramp(n, 2345, 2374))
    return k
def clarao(n):
    if 508 <= n < 518: return ramp(n, 507, 516) ** 2
    if 2306 <= n < 2324: return ramp(n, 2306, 2320) ** 1.8
    if 2546 <= n < 2562: return ramp(n, 2546, 2558) ** 2.2
    return 0.0
rg = np.random.default_rng(7); GR = rg.normal(0, 1.15 / 255, (PH + 64, W + 64)).astype(F)
CORTE = {n: c for c in CUT for n in range(c['f'], c['f'] + c['n'])}
def acha(id, k):
    # Quadro que faltar repete o anterior, para um defeito de gravação nunca virar tela preta
    for q in range(k, max(-1, k - 90), -1):
        f = f'{AQ}/final/{id}/{q:04d}.jpg'
        if os.path.exists(f): return Image.open(f).convert('RGB')
    return None
def quadro(n):
    c = CORTE[n]; q = np.zeros((H, W, 3), F)
    if c['id']:
        im = acha(c['id'], c['a'] + n - c['f'])
        if im is not None:
            if im.size[0] != W: im = im.resize((W, PH), Image.BICUBIC)
            p = grade(np.asarray(im), c['id'])
        else: p = np.full((PH, W, 3), 0.12, F); p[:, :, 0] += 0.06
        p *= luz(n); w = clarao(n)
        if w: p += (np.array([1.0, 0.985, 1.0], F) - p) * w
        q[TOP:TOP + PH] = p
    escreve(q, n)
    if c['id'] and clarao(n) > 0 and n > 600: q[TOP:TOP + PH] += (1 - q[TOP:TOP + PH]) * clarao(n) ** 1.5
    if c['id']:
        a, b = (n * 37) % 64, (n * 53) % 64; q[TOP:TOP + PH] += GR[a:a + PH, b:b + W, None] * (0.35 + 0.65 * luz(n))
    return (np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8)
def bruto(n): return quadro(n).tobytes()
if __name__ == '__main__':
    if sys.argv[1] == '-v':
        qs = [int(k) for k in sys.argv[2].split(',')]; L = 960 if len(qs) <= 8 else 640; A = L * 1080 // 1920; col = 2 if len(qs) <= 8 else 3
        f = Image.new('RGB', (L * col, A * ((len(qs) + col - 1) // col)))
        for i, n in enumerate(qs): f.paste(Image.fromarray(quadro(n)).resize((L, A), Image.LANCZOS), (i % col * L, i // col * A))
        f.save(sys.argv[3], quality=88); sys.exit()
    sai = sys.argv[1]; a = int(sys.argv[2]) if len(sys.argv) > 2 else 0; b = int(sys.argv[3]) if len(sys.argv) > 3 else TOTAL; np_ = int(sys.argv[4]) if len(sys.argv) > 4 else 3; crf = sys.argv[5] if len(sys.argv) > 5 else '19'
    from multiprocessing import Pool
    ff = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-', '-ss', str(a / 24), '-t', str((b - a) / 24), '-i', AQ + '/som/final.wav', '-map', '0:v', '-map', '1:a',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', os.environ.get('PRE', 'slow'), '-crf', crf, '-profile:v', 'high', '-level', '4.1', '-g', '48', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-metadata', 'title=ISLAND SURVIVAL 3D, trailer', sai], stdin=subprocess.PIPE)
    with Pool(np_) as P:
        for i, d in enumerate(P.imap(bruto, range(a, b), 4)):
            ff.stdin.write(d)
            if i % 240 == 0: print(a + i, flush=True)
    ff.stdin.close(); print('ffmpeg', ff.wait())
