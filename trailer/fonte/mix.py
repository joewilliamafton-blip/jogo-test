# Mixagem: junta as faixas, abaixa a música nos golpes, limita os picos e ajusta o volume percebido
import numpy as np, json, subprocess, sys
from scipy.signal import butter, sosfilt, sosfiltfilt
SR = 48000; E = json.load(open('edl.json')); N = int(E['total'] / 24 * SR)
def le(k): return np.fromfile(f'som/{k}.f32', dtype='<f4').reshape(-1, 2)[:N].astype(np.float64)
mus, amb, fx = le('musica'), le('ambiente'), le('efeitos')
def db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
if len(sys.argv) > 1 and sys.argv[1] == 'niveis':
    print('trecho                música  ambiente efeitos  pico-fx')
    for c in E['cortes']:
        a, b = int(c['f'] / 24 * SR), int((c['f'] + c['n']) / 24 * SR)
        print(f"{c['f']/24:6.2f}s {c['id'] or '(preto)':10s} {db(mus[a:b]):8.1f} {db(amb[a:b]):8.1f} {db(fx[a:b]):8.1f} {20*np.log10(np.abs(fx[a:b]).max()+1e-9):8.1f}")
    sys.exit()
# Volume por cena, em decibéis: [ambiente, efeitos]; a música tem um ganho só, com pequenos ajustes
BASE = 13.0
G = {
 'voo1': (0, 4), 'voo2': (0, 0), 'voo3': (0, 1), 'voo4': (0, 1), 'voo5': (2, 0), 'voo6': (0, 1), 'voo7': (6, 1), 'voo8': (0, 0),
 'olhos': (4, 8), 'levanta': (5, 11), 'ilha': (5, 6), 'queda': (0, 12), 'serra': (13, 6), 'veados': (14, 3), 'mergulho': (3, 4), 'machado': (11, 0), 'tomba': (12, 3), 'pesca': (15, 1), 'fogueira': (6, 5), 'abrigo': (8, 3),
 'poente': (6, 9), 'camp78': (13, 7), 'diario': (8, 8), 'navio': (-4, 7), 'espreita': (9, 0), 'violeta': (11, 1), 'olhosmato': (8, 2), 'castelo': (10, 6), 'gruta': (12, 5), 'rosto': (13, 1),
 'tocha': (8, 5), 'farolraio': (6, 1), 'corre': (9, 1), 'picareta': (12, 0), 'javali': (13, 2), 'nevasca': (18, 8), 'morcegos': (9, 3), 'erupcao': (2, 0), 'bote2': (6, 0), 'clarao': (8, 0), 'fim': (6, 0),
}
PRETO = {0: (0, 3), 518: (2, -2), 2324: (0, 0), 2562: (15, -1)}
MUS = {'poente': 1, 'rosto': -1, 'corre': -1.5, 'picareta': -1.5, 'javali': -1.5, 'nevasca': -1.5, 'morcegos': -1.5, 'erupcao': -1.5, 'bote2': 1, 'clarao': 0, 'voo6': 1, 'voo7': 0, 'voo8': -1, 'fim': 1.5}
def curva(f):
    g = np.zeros(N)
    for c in E['cortes']:
        a, b = int(c['f'] / 24 * SR), min(N, int((c['f'] + c['n']) / 24 * SR))
        g[a:b] = f(c)
    k = int(0.07 * SR)
    p = np.concatenate([np.full(k, g[0]), g, np.full(k, g[-1])]); w = np.hanning(k); w /= w.sum()
    return 10 ** (np.convolve(p, w, 'same')[k:-k] / 20)
par = lambda c: G[c['id']] if c['id'] else PRETO[c['f']]
gm, ga, gf = curva(lambda c: BASE + MUS.get(c['id'], 0)), curva(lambda c: par(c)[0]), curva(lambda c: par(c)[1])
mus, amb, fx = mus * gm[:, None], amb * ga[:, None], fx * gf[:, None]
# Grave sem função some da música e do ambiente; o golpe fica com o subgrave
hp = lambda x, f: sosfilt(butter(2, f, 'hp', fs=SR, output='sos'), x, axis=0)
mus, amb, fx = hp(mus, 32), hp(amb, 70), hp(fx, 26)
# Um pouco de brilho na música
b = sosfilt(butter(1, 5200, 'hp', fs=SR, output='sos'), mus, axis=0); mus = mus + 0.35 * b
# A música abre espaço para os golpes
env = np.abs(fx).max(axis=1); at, re = np.exp(-1 / (0.004 * SR)), np.exp(-1 / (0.24 * SR))
from scipy.ndimage import maximum_filter1d, uniform_filter1d
e2 = maximum_filter1d(env, int(0.03 * SR)); e2 = uniform_filter1d(e2, int(0.05 * SR))
duck = 1 / (1 + 1.1 * np.clip(e2 - 0.10, 0, 1)); mus *= duck[:, None]; amb *= (duck ** 1.4)[:, None]
x = mus + amb + fx
# Silêncio de verdade depois do clarão e no fim
for c in E['cortes']:
    if c['f'] == 2324: a = int(2324 / 24 * SR); z = int(2346 / 24 * SR); r = np.ones(z - a) * 0; r[:int(0.02 * SR)] = np.linspace(1, 0, int(0.02 * SR)); x[a:z] *= r[:, None]
t = int(0.12 * SR); x[-t:] *= np.linspace(1, 0, t)[:, None]
# Compressor lento e limitador com antecipação
def limita(x, teto=10 ** (-1.4 / 20)):
    p = maximum_filter1d(np.abs(x).max(axis=1), int(0.006 * SR)); g = np.minimum(1, teto / np.maximum(p, 1e-9))
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, int(0.012 * SR)); g = uniform_filter1d(g, int(0.010 * SR))
    # soltura suave
    o = np.empty_like(g); v = 1.0; k = np.exp(-1 / (0.09 * SR)); B = 64
    gb = g[:len(g) // B * B].reshape(-1, B).min(axis=1); kb = k ** B; ob = np.empty_like(gb)
    for i, q in enumerate(gb): v = q if q < v else 1 - (1 - v) * kb if 1 - (1 - v) * kb < q else q; ob[i] = v
    o = np.interp(np.arange(len(g)), np.arange(len(gb)) * B + B / 2, ob); return x * np.minimum(o, g)[:, None]
def comp(x, lim=-20.0, raz=2.2):
    p = uniform_filter1d((x ** 2).mean(axis=1), int(0.25 * SR)); d = 10 * np.log10(p + 1e-12); r = np.clip(d - lim, 0, None) * (1 - 1 / raz)
    return x * 10 ** (-uniform_filter1d(r, int(0.12 * SR)) / 20)[:, None]
import wave
def grava(x, f):
    y = (np.clip(x, -1, 1) * 32767 + (np.random.default_rng(1).random(x.shape) - 0.5)).round().astype('<i2')
    with wave.open(f, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def lufs(f):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = lambda k: float([l for l in r.splitlines() if l.strip().startswith(k)][-1].split(':')[1].split()[0]); return g('I'), g('LRA'), g('Peak')
x = comp(x); grava(limita(x), 'som/prova.wav'); I, *_ = lufs('som/prova.wav')
for _ in range(4):
    x *= 10 ** ((-14.5 - I) / 20); y = limita(x); grava(y, 'som/final.wav'); I, L, P = lufs('som/final.wav')
print('volume', I, 'LUFS  variação', L, 'LU  pico', P, 'dBTP')
if '-v' in sys.argv:
    for c in E['cortes']:
        a, b = int(c['f'] / 24 * SR), min(N, int((c['f'] + c['n']) / 24 * SR)); print(f"{c['f']/24:6.2f}s {c['id'] or '(preto)':10s} mús {db(mus[a:b]):6.1f} amb {db(amb[a:b]):6.1f} fx {db(fx[a:b]):6.1f}  final {db(y[a:b]):6.1f}")
