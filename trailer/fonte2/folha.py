# folha.py saida.jpg colunas largura pasta1 [pasta2...] : folha de contato com o número do quadro
import sys, glob, os
from PIL import Image, ImageDraw
sai, col, L = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = []
for d in sys.argv[4:]:
    fs += sorted(glob.glob(d + '/*.jpg')) if os.path.isdir(d) else [d]
ims = [Image.open(f).convert('RGB') for f in fs]; h = round(L * ims[0].height / ims[0].width)
F = Image.new('RGB', (L * col, (h + 16) * ((len(ims) + col - 1) // col)), '#222'); D = ImageDraw.Draw(F)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = i % col * L, i // col * (h + 16); im.thumbnail((L, 4 * h)); F.paste(im, (x, y + 16)); D.text((x + 4, y + 2), '/'.join(f.split('/')[-2:]).replace('.jpg', ''), fill='white')
F.save(sai, quality=86)
