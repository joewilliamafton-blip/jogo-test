// Letreiros com as fontes do jogo → PNG transparentes 1920x1080 em letras/
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = new URL('.', import.meta.url).pathname, F = new URL('../../node_modules/@fontsource/', import.meta.url).pathname;
const fonte = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(F + f).toString('base64')}) format('woff2')}`;
const css = fonte('B612', 400, 'b612/files/b612-latin-400-normal.woff2') + fonte('Letra', 600, 'caveat/files/caveat-latin-600-normal.woff2') + fonte('Fuselagem', 400, 'saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2') + `
*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;background:transparent;color:#f2f4e8;overflow:hidden}
.leg{position:absolute;left:0;right:0;top:985px;text-align:center;font:400 37px/1.2 B612;letter-spacing:.01em}
.hora{position:absolute;left:150px;top:850px;font:400 38px/1 B612;text-shadow:0 1px 10px rgba(0,0,0,.8)}
.mao{position:absolute;left:0;right:0;text-align:center;font:600 98px/1 Letra;color:#f4efdf;text-shadow:0 2px 5px rgba(0,0,0,.65),0 3px 26px rgba(0,0,0,.7),0 0 60px rgba(0,0,0,.35)}
.tit{position:absolute;left:0;right:0;top:236px;text-align:center;font:400 158px/1 Fuselagem;letter-spacing:.012em;text-shadow:0 4px 34px rgba(0,0,0,.55),0 0 90px rgba(10,30,60,.6)}
.jog{position:absolute;left:0;right:0;top:838px;text-align:center;font:400 35px/1.3 B612;text-shadow:0 1px 14px rgba(0,0,0,.8)}
`;
const T = JSON.parse(fs.readFileSync(aqui + 'letras.json'));
fs.mkdirSync(aqui + 'letras', { recursive: true });
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage(), caixas = {};
for (const [id, cls, txt, top, extra] of T) {
  await p.setContent(`<style>${css}</style><div class="${cls}" style="${top !== null && top !== undefined ? `top:${top}px;` : ''}${extra || ''}"><span id="s">${txt}</span></div>`);
  await p.evaluate(() => document.fonts.ready);
  caixas[id] = await p.evaluate(() => { const r = document.getElementById('s').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
  await p.screenshot({ path: `${aqui}letras/${id}.png`, omitBackground: true });
}
fs.writeFileSync(aqui + 'letras/caixas.json', JSON.stringify(caixas));
console.log(JSON.stringify(caixas));
await b.close();
