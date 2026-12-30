// O celular com o jogo preto e depois consertado: quadros em f/fone
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = new URL('.', import.meta.url).pathname, U = '/root/.claude/uploads/9c1814c8-2da7-59ed-9c5f-648bdb18e795/', d = (f) => `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
const im = { carga: d(aqui + 'tl/carga3.png'), p1: d(U + '5531d27c-image.jpg'), p2: d(U + 'd1a82473-image.jpg'), p3: d(U + '01dbbcb4-image.jpg'), bom: d(aqui + 'tl/cel0.png') };
const camadas = [...Array(13)].map((_, i) => `<div class="lado" style="transform:translateZ(${-i * 2.2}px);background:${i > 1 && i < 11 ? 'linear-gradient(100deg,#8d9197,#3b3e44 30%,#6d7177 55%,#2a2c31 80%,#9b9fa5)' : '#1b1c20'}"></div>`).join('');
const html = `<style>*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:#0d0e11}
#fundo{position:absolute;inset:0;background:radial-gradient(1200px 720px at 50% 46%,var(--l),transparent 72%)}
#palco{position:absolute;inset:0;perspective:2100px;perspective-origin:50% 44%}
#f{position:absolute;left:330px;top:212px;width:1260px;height:598px;transform-style:preserve-3d}
.lado{position:absolute;inset:0;border-radius:74px}
#corpo{position:absolute;inset:0;border-radius:74px;background:#08090a;box-shadow:inset 0 0 0 3px #7d8187,inset 0 0 0 5px #26282c;padding:16px}
#t{position:relative;width:100%;height:100%;border-radius:58px;overflow:hidden;background:#000}
#t img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#furo{position:absolute;left:22px;top:50%;width:24px;height:24px;margin-top:-12px;border-radius:50%;background:#060708;box-shadow:0 0 0 2px #15171a,inset 0 0 6px 2px #1d2a44}
#brilho{position:absolute;inset:16px;border-radius:58px;background:linear-gradient(112deg,rgba(255,255,255,.13),rgba(255,255,255,.02) 26%,transparent 42%)}
#sombra{position:absolute;left:420px;top:868px;width:1080px;height:64px;border-radius:50%;background:rgba(0,0,0,.62);filter:blur(34px)}
#barra{position:absolute;top:0;bottom:0;width:5px;background:#fff;box-shadow:0 0 34px 10px rgba(255,255,255,.55)}</style>
<div id="fundo"></div><div id="sombra"></div><div id="palco"><div id="f">${camadas}<div id="corpo"><div id="t"><img id="carga" src="${im.carga}"><img id="p1" src="${im.p1}"><img id="p2" src="${im.p2}"><img id="p3" src="${im.p3}"><img id="bom" src="${im.bom}"><div id="barra"></div><div id="furo"></div></div></div><div id="brilho"></div></div></div>`;
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
await p.setContent(html); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
fs.mkdirSync(aqui + 'f/fone', { recursive: true });
const so = process.argv[2] ? process.argv[2].split(',').map(Number) : [...Array(148).keys()];
for (const k of so) {
  await p.evaluate((k) => {
    const q = (i) => document.getElementById(i), sst = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, out = (a, b, x) => 1 - (1 - Math.min(1, Math.max(0, (x - a) / (b - a)))) ** 3;
    const en = out(0, 13, k), pr = k >= 68 ? Math.exp(-(k - 68) / 5) : 0, tr = k >= 68 && k < 82 ? Math.sin(k * 2.7) * 9 * Math.exp(-(k - 68) / 5) : 0, bom = out(130, 141, k), t2 = k >= 86 ? Math.exp(-(k - 86) / 4) : 0, t3 = k >= 108 ? Math.exp(-(k - 108) / 4) : 0;
    const ry = -34 + 22 * en + k * 0.05 + 10 * bom, rx = 16 - 9 * en + 1.4 * Math.sin(k * 0.05) - 5 * bom, rz = -7 + 5.4 * en + 1.6 * bom, s = (0.80 + 0.20 * en) * (1 + 0.0011 * k) * (1 + 0.07 * pr + 0.035 * t2 + 0.035 * t3 + 0.05 * bom);
    q('f').style.transform = `translate3d(${(1 - en) * 700 + tr}px,${(1 - en) * 420 + tr * 0.6}px,0) scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
    q('sombra').style.opacity = en; q('fundo').style.setProperty('--l', `rgba(${Math.round(58 + 62 * bom)},${Math.round(61 + 60 * bom)},${Math.round(68 + 50 * bom)},${0.75 + 0.25 * bom})`);
    q('carga').style.opacity = 1 - sst(44, 50, k); q('p1').style.display = k >= 50 && k < 86 ? '' : 'none'; q('p1').style.opacity = sst(50, 54, k); q('p2').style.display = k >= 86 && k < 108 ? '' : 'none'; q('p3').style.display = k >= 108 ? '' : 'none';
    q('bom').style.clipPath = `inset(0 ${(1 - bom) * 100}% 0 0)`; q('barra').style.left = `calc(${bom * 100}% - 3px)`; q('barra').style.opacity = bom > 0 && bom < 0.995 ? 1 : 0;
  }, k);
  await p.screenshot({ path: `${aqui}f/fone/${String(k).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
}
await b.close(); console.log('fone ok', so.length);
