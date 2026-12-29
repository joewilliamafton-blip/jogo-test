# Versão final: cada corte vira um trecho quase sem perda (python3 final.py 4); depois, uma codificação só (python3 final.py junta trailer.mp4 22)
import subprocess, sys, os, time
from multiprocessing import Pool
import monta as M
os.makedirs('hd', exist_ok=True); AQ = M.AQ
def pronto(c): return not c['id'] or all(os.path.exists(f"{AQ}/final/{c['id']}/{c['a'] + i:04d}.jpg") for i in range(c['n']))
def nome(c): return f"hd/{c['f']:04d}-{c['id'] or 'preto'}-{c['a']}-{c['n']}.h264"
def faz(i):
    c = M.CUT[i]; f = nome(c)
    ff = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', '24', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p', '-c:v', 'libx264', '-threads', '1', '-preset', 'superfast', '-crf', '9', '-bf', '0', '-g', '24', '-f', 'h264', f + '.t'], stdin=subprocess.PIPE)
    for n in range(c['f'], c['f'] + c['n']): ff.stdin.write(M.bruto(n))
    ff.stdin.close()
    if ff.wait(): raise SystemExit('ffmpeg falhou ' + f)
    os.replace(f + '.t', f); return i
def junta(sai, crf):
    with open('hd/tudo.h264', 'wb') as o:
        for c in M.CUT: o.write(open(nome(c), 'rb').read())
    return subprocess.call(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-r', '24', '-i', 'hd/tudo.h264', '-i', 'som/final.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-level', '4.1', '-g', '48', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', '-metadata', 'title=ISLAND SURVIVAL 3D, trailer', sai])
if __name__ == '__main__':
    if sys.argv[1] == 'junta': sys.exit(junta(sys.argv[2] if len(sys.argv) > 2 else 'trailer.mp4', sys.argv[3] if len(sys.argv) > 3 else '22'))
    os.nice(12); fila = [i for i, c in enumerate(M.CUT) if not os.path.exists(nome(c))]; rod = []; N = int(sys.argv[1])
    with Pool(N) as P:
        while fila or rod:
            for i in list(fila):
                if len(rod) >= N: break
                if pronto(M.CUT[i]): fila.remove(i); rod.append((i, P.apply_async(faz, (i,))))
            for r in list(rod):
                if r[1].ready(): r[1].get(); rod.remove(r); print(time.strftime('%T'), 'pronto', nome(M.CUT[r[0]]), 'faltam', len(fila) + len(rod), flush=True)
            time.sleep(0.3)
    print('TUDO', flush=True)
