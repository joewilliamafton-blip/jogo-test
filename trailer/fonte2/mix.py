# Mixagem do trailer 2: voz na frente, música e ambiente abrem espaço, fita voltando, picos limitados e volume percebido ajustado
import numpy as np, subprocess, sys, wave
from scipy.signal import butter, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from edl import CUT, TOTAL, VOZ
SR = 48000; N = int(TOTAL / 24 * SR); q = lambda f: int(round(f / 24 * SR))
le = lambda k: np.fromfile(f'som/{k}.f32', dtype='<f4').reshape(-1, 2)[:N].astype(np.float64)
mus, amb, fx = le('musica'), le('ambiente'), le('efeitos')
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
hp = lambda x, f, o=2: sosfilt(butter(o, f, 'hp', fs=SR, output='sos'), x, axis=0)
lp = lambda x, f, o=2: sosfilt(butter(o, f, 'lp', fs=SR, output='sos'), x, axis=0)
# ---- Voz ----
with wave.open('voz/tudo.wav') as w: v0 = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float64) / 32768; assert w.getframerate() == SR and w.getnchannels() == 1
voz = np.zeros(N)
for a, b, d in VOZ:
    s = v0[int(a * SR):int(b * SR)].copy(); k = int(0.010 * SR); s[:k] *= np.linspace(0, 1, k); s[-k:] *= np.linspace(1, 0, k); i = int((a + d) * SR); voz[i:i + len(s)] += s[:max(0, N - i)]
voz = hp(voz, 85); voz += 0.22 * sosfilt(butter(1, [2600, 7000], 'bp', fs=SR, output='sos'), voz)
p = np.sqrt(uniform_filter1d(voz ** 2, int(0.030 * SR)) + 1e-12); r = np.clip(20 * np.log10(p) + 22, 0, None) * (1 - 1 / 2.4); voz *= 10 ** (-uniform_filter1d(r, int(0.02 * SR)) / 20)
voz *= 10 ** (-15.0 / 20) / np.sqrt(np.mean(voz[p > 0.02] ** 2))
# Cada frase na mesma altura: o sussurro sobe, o grito desce um pouco
at = p > 0.012; at = maximum_filter1d(at.astype(float), int(0.26 * SR)) > 0.5; d = np.diff(np.r_[0, at.astype(int), 0]); gf = np.ones(N); pf = np.sqrt(uniform_filter1d(voz ** 2, int(0.030 * SR)) + 1e-12)
for i, j in zip(np.where(d == 1)[0], np.where(d == -1)[0]):
    o = pf[i:j] > 0.35 * np.percentile(pf[i:j], 95); L = 20 * np.log10(np.sqrt(np.mean(voz[i:j][o] ** 2)) + 1e-9); gf[i:j] = 10 ** (np.clip((-14.5 - L) * 0.8, -2.5, 9) / 20)
voz *= uniform_filter1d(gf, int(0.05 * SR))
# ---- Volume por trecho, em decibéis: início, música, ambiente, efeitos ----
G = [
 (0, 10, 9, 4), (62, 9, 8, 6), (114, 9, 8, 3), (174, 9, 8, 2), (212, 9, 8, 1), (248, 6, 6, 2), (263, 10, 8, 3), (302, 10, 6, 5), (350, 10, 6, 4), (413, 10, 6, 2),
 (428, 11, 7, 3), (604, 11, 8, 3), (688, 11, 8, 4), (863.2, 11, 8, -60), (875, 10.5, 9, 6), (1004, 11, 6, 3), (1152, 11, 8, 3), (1264, 11.5, 7, 3), (1287, 11, 8, 4),
 (1469, 10, 9, 2), (1534, 10, 8, 2), (1606, 9, 8, -1), (1660, 8, 5, 1.5), (1686, 8, 5, 1), (1716, 8, 5, 1), (1752, 8, 5, 1), (1788, 8, 5, 1), (1843, 8, 5, 2),
 (1857, 12.5, 7, 3), (1957, 12.5, 7, 5), (1977, 10.5, 7, 6), (2017, 11.5, 7, 5), (2035, 10, 8, 3), (2088, 9.5, 7, 2), (2294, 9.5, 7, 1), (2341, 9, 8, 2), (2374, 9, 8, -2), (2400, 9, 8, 2), (2469, 9, 8, 1), (2533, 11, 8, 3),
 (2570, 10, 9, 4), (2658, 10, 9, 2), (2702, 10, 8, 0), (2754, 10, 8, 1), (2800, 11, 10, 3),
]
def curva(i):
    g = np.zeros(N)
    for j, c in enumerate(G): g[q(c[0]):] = c[i]
    k = int(0.05 * SR); w = np.hanning(k); w /= w.sum(); p = np.concatenate([np.full(k, g[0]), g, np.full(k, g[-1])]); return 10 ** (np.convolve(p, w, 'same')[k:-k] / 20)
mus, amb, fx = mus * curva(1)[:, None], amb * curva(2)[:, None], fx * curva(3)[:, None]
mus, amb, fx = hp(mus, 32), hp(amb, 75), hp(fx, 27); mus += 0.3 * sosfilt(butter(1, 5200, 'hp', fs=SR, output='sos'), mus, axis=0)
# ---- A música abre espaço para os golpes; tudo abre espaço para a voz ----
e2 = uniform_filter1d(maximum_filter1d(np.abs(fx).max(axis=1), int(0.03 * SR)), int(0.05 * SR)); duck = 1 / (1 + 0.9 * np.clip(e2 - 0.12, 0, 1)); mus *= duck[:, None]; amb *= (duck ** 1.4)[:, None]
ev = np.sqrt(uniform_filter1d(voz ** 2, int(0.05 * SR)) + 1e-12); ev = maximum_filter1d(ev, int(0.34 * SR)); ev = uniform_filter1d(np.clip(ev / 0.10, 0, 1), int(0.16 * SR))
cai = lambda d: 10 ** (-d * ev / 20)[:, None]
# A faixa da fala sai um pouco mais que o resto
m1 = sosfilt(butter(2, [450, 4200], 'bp', fs=SR, output='sos'), mus, axis=0); mus = (mus - m1 * (ev * 0.35)[:, None]) * cai(7.0); amb *= cai(6.0); fx *= cai(4.5)
cama = mus + amb + fx
# ---- A fita para e volta ----
A = cama[:q(262)].copy(); t0, T = q(254.5), q(8); n = np.arange(T); pos = t0 + n - n ** 2 / (2 * T); fita = np.stack([np.interp(pos, np.arange(len(A)), A[:, k]) for k in (0, 1)], 1) * np.linspace(1, 0.35, T)[:, None] ** 0.5
b = lp(A, 3400, 4); n = np.arange(q(39)); pos = q(254) - n * 6.4; rev = np.stack([np.interp(pos, np.arange(len(b)), b[:, k], left=0) for k in (0, 1)], 1); rev = hp(rev, 220) * 0.8
rev *= (1 - 0.35 * np.sin(n / SR * 2 * np.pi * 11) ** 2)[:, None]; k = int(0.02 * SR); rev[:k] *= np.linspace(0, 1, k)[:, None]; rev[-k:] *= np.linspace(1, 0, k)[:, None]
cama[t0:t0 + T] = fita; cama[t0 + T:q(263)] = 0; cama[q(263):q(263) + len(rev)] = cama[q(263):q(263) + len(rev)] * 0.7 + rev * cai(4.5)[q(263):q(263) + len(rev)]
# ---- Silêncios de verdade ----
def cala(a, b, d=0.012): i, j, k = q(a), q(b), int(d * SR); r = np.zeros(j - i); r[:k] = np.linspace(1, 0, k); cama[i:j] *= r[:, None]
cala(1851.5, 1857)
x = cama + np.stack([voz, voz], 1); t = int(0.15 * SR); x[-t:] *= np.linspace(1, 0, t)[:, None]
def limita(x, teto=10 ** (-1.4 / 20)):
    p = maximum_filter1d(np.abs(x).max(axis=1), int(0.006 * SR)); g = np.minimum(1, teto / np.maximum(p, 1e-9)); g = uniform_filter1d(minimum_filter1d(g, int(0.012 * SR)), int(0.010 * SR))
    v = 1.0; B = 64; kb = np.exp(-1 / (0.09 * SR)) ** B; gb = g[:len(g) // B * B].reshape(-1, B).min(axis=1); ob = np.empty_like(gb)
    for i, z in enumerate(gb): s = 1 - (1 - v) * kb; v = z if z < v else min(s, z); ob[i] = v
    return x * np.minimum(np.interp(np.arange(len(g)), np.arange(len(gb)) * B + B / 2, ob), g)[:, None]
def comp(x, lim=-18.0, raz=1.8):
    p = uniform_filter1d((x ** 2).mean(axis=1), int(0.25 * SR)); r = np.clip(10 * np.log10(p + 1e-12) - lim, 0, None) * (1 - 1 / raz); return x * 10 ** (-uniform_filter1d(r, int(0.12 * SR)) / 20)[:, None]
def grava(x, f):
    y = (np.clip(x, -1, 1) * 32767 + (np.random.default_rng(1).random(x.shape) - 0.5)).round().astype('<i2')
    with wave.open(f, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def lufs(f):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = lambda k: float([l for l in r.splitlines() if l.strip().startswith(k)][-1].split(':')[1].split()[0]); return g('I'), g('LRA'), g('Peak')
x = comp(x); grava(limita(x), 'som/prova.wav'); I, *_ = lufs('som/prova.wav'); gt = 1.0
for _ in range(4): f = 10 ** ((-14.3 - I) / 20); x *= f; gt *= f; y = limita(x); grava(y, 'som/final.wav'); I, L, P = lufs('som/final.wav')
print('volume', I, 'LUFS  variação', L, 'LU  pico', P, 'dBTP')
if '-v' in sys.argv:
    print('  t      corte               música ambie efeit  cama   voz  voz-cama')
    for c in CUT:
        a, b = q(c['f']), min(N, q(c['f'] + c['n'])); o = ev[a:b] > 0.6; vz = voz[a:b]; sb = cama[a:b]
        s = f"{db(vz[o]):6.1f} {db(vz[o]) - db(sb[o]):6.1f}" if o.mean() > 0.15 else '     -      -'
        print(f"{c['f']/24:6.2f} {str(c['id'] or '(preto)')[:18]:18s} {db(mus[a:b]):6.1f} {db(amb[a:b]):6.1f} {db(fx[a:b]):6.1f} {db(sb):6.1f} {s}")
