// Tudo o que se lê no trailer, com as fontes do jogo → PNG recortados em letras/ + caixas.json
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = new URL('.', import.meta.url).pathname, F = '/home/user/jogo-test/node_modules/@fontsource/';
const fonte = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(F + f).toString('base64')}) format('woff2')}`;
const css = fonte('B612', 400, 'b612/files/b612-latin-400-normal.woff2') + fonte('B612', 700, 'b612/files/b612-latin-700-normal.woff2') + fonte('Letra', 600, 'caveat/files/caveat-latin-600-normal.woff2') + fonte('Fuselagem', 400, 'saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2') + `
*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;background:transparent;color:#f7f6f1;overflow:hidden}
#s{display:inline-block;white-space:nowrap}
.fala{position:absolute;left:0;right:0;top:884px;text-align:center;font:700 74px/1.1 B612;letter-spacing:-.012em;-webkit-text-stroke:13px rgba(12,13,15,.92);paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,.45)}
.fala i{font-style:normal}.fala i.on{color:#ffc938}
.cine{position:absolute;left:0;right:0;top:987px;text-align:center;font:400 40px/1.15 B612;letter-spacing:.01em}
.gig{position:absolute;left:92px;top:800px;font:400 190px/1 Fuselagem;letter-spacing:.006em;text-shadow:0 6px 40px rgba(0,0,0,.6),0 2px 8px rgba(0,0,0,.5)}
.tagA,.tagD,.tagE{position:absolute;left:72px;top:64px;font:400 60px/1 Fuselagem;letter-spacing:.02em}
.tagA #s{padding:16px 26px 14px;background:rgba(18,19,22,.86);color:#f7f6f1}
.tagD #s{padding:16px 26px 14px;background:#ffc938;color:#16171a}
.tagE{font:700 30px/1 B612;letter-spacing:0}.tagE #s{padding:15px 20px;background:rgba(18,19,22,.8);color:#f7f6f1}
.tit{position:absolute;left:0;right:0;top:420px;text-align:center;font:400 196px/1 Fuselagem;letter-spacing:.006em;text-shadow:0 6px 44px rgba(0,0,0,.6)}
.tit b{font-weight:400;color:#ffc938}
.prox{position:absolute;left:92px;top:640px;font:400 172px/.96 Fuselagem;text-shadow:0 6px 44px rgba(0,0,0,.65),0 2px 8px rgba(0,0,0,.4)}
.fim{position:absolute;left:0;right:0;top:404px;text-align:center;font:400 152px/1 Fuselagem;letter-spacing:.012em}
.mao{position:absolute;left:300px;top:300px;font:600 104px/1 Letra;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.75),0 3px 22px rgba(0,0,0,.6)}
.per{position:absolute;left:0;right:0;top:640px;text-align:center;font:600 92px/1 Letra;color:#f4efdf}
.num{position:absolute;left:300px;top:300px;font:700 128px/1 B612;-webkit-text-stroke:12px rgba(12,13,15,.9);paint-order:stroke fill}
.play{position:absolute;left:72px;top:176px;font:700 58px/1 B612;text-shadow:0 0 16px rgba(0,0,0,.7)}
`;
const L = JSON.parse(fs.readFileSync(aqui + 'legendas.json')), T = [];
const cine = (n) => n < 263 || (n >= 1606 && n < 1857) || n >= 2563;
// As palavras da lista do que vem por aí viram letreiros grandes, sem legenda embaixo
const GIG = { 'Palha,': 'PALHA', 'bambu,': 'BAMBU', 'madeira,': 'MADEIRA', 'pedra,': 'PEDRA', 'ferro.': 'FERRO', 'Baú,': 'BAÚ', 'geladeira,': 'GELADEIRA', 'eletricidade...': 'ELETRICIDADE', 'barco,': 'BARCO', 'planador...': 'PLANADOR', 'arco,': 'ARCO', 'escudo,': 'ESCUDO', 'roupa,': 'ROUPA', 'bicho novo...': 'BICHO NOVO' };
const plano = [];
L.forEach((g, k) => {
  const f = g.p.join(' '), n = g.t[0];
  if (n > 2200 && GIG[f]) { T.push([`g${k}`, 'gig', GIG[f]]); plano.push({ id: `g${k}`, a: n - 1, b: g.fim, tp: 'gig' }); return; }
  if (f === 'um jipe') { T.push([`g${k}`, 'gig', 'JIPE']); plano.push({ id: `g${k}`, a: n - 1, b: L[k + 1].fim, tp: 'gig' }); return; }
  if (f === 'pra consertar,') return;
  if (cine(n)) { T.push([`c${k}`, 'cine', f]); plano.push({ id: `c${k}`, a: n - 1, b: g.fim + 3, tp: 'cine' }); return; }
  g.p.forEach((_, i) => { T.push([`f${k}_${i}`, 'fala', g.p.map((w, j) => `<i class="${j === i ? 'on' : ''}">${w}</i>`).join(' ')]); plano.push({ id: `f${k}_${i}`, a: i ? g.t[i] : n - 1, b: g.t[i + 1] ?? g.fim, tp: 'fala', n0: n - 1 }); });
});
for (const [w, a, b] of [['DERRUBAR', 1857, 1877], ['MINERAR', 1877, 1897], ['CARPIR', 1897, 1937], ['PLANTAR', 1937, 1957], ['COLHER', 1957, 1987], ['PESCAR', 1987, 2007], ['COZINHAR', 2007, 2017], ['LUTAR', 2017, 2035]]) { T.push(['m_' + w, 'gig', w]); plano.push({ id: 'm_' + w, a, b, tp: 'gig' }); }
T.push(['ANTES', 'tagA', 'ANTES'], ['DEPOIS', 'tagD', 'DEPOIS'], ['EMDEV', 'tagE', 'Em desenvolvimento'], ['TIT', 'tit', 'ANTES E <b>DEPOIS</b>'], ['PROX', 'prox', 'PRÓXIMA<br>ATUALIZAÇÃO'], ['FIM', 'fim', 'ISLAND SURVIVAL 3D'], ['PER', 'per', 'O que tem lá embaixo?'],
  ['r_jato', 'mao', 'jatinho?'], ['r_mao', 'mao', 'do avesso'], ['r_ponto', 'mao', 'é o avião!'], ['r_banco', 'mao', 'um banco?!'], ['r_bola', 'mao', 'relógio?'], ['n_37', 'num', '37 m'], ['VOLTA', 'play', '◀◀'], ['PAUSA', 'play', '❚❚']);
for (const d of '0123456789') T.push(['d' + d, 'num', d]);
T.push(['dv', 'num', ','], ['ds', 'num', 's']);
fs.mkdirSync(aqui + 'letras', { recursive: true });
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage(), cx = {}, so = process.argv[2];
await p.setContent(`<style>${css}</style><div id="d"><span id="s"></span></div>`);
await p.evaluate(() => document.fonts.ready);
await p.evaluate(() => Promise.all(['700 74px B612', '400 40px B612', '400 190px Fuselagem', '600 92px Letra'].map((f) => document.fonts.load(f, 'Aãç1'))));
for (const [id, cls, txt] of T) {
  if (so && !id.startsWith(so)) continue;
  const r = await p.evaluate(([c, t]) => { d.className = c; s.innerHTML = t; const r = s.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, [cls, txt]);
  const m = 60, l = Math.max(0, Math.floor(r[0] - m)), t = Math.max(0, Math.floor(r[1] - m)), w = Math.min(1920, Math.ceil(r[2] + m)) - l, h = Math.min(1080, Math.ceil(r[3] + m)) - t;
  await p.screenshot({ path: `${aqui}letras/${id}.png`, omitBackground: true, clip: { x: l, y: t, width: w, height: h } });
  cx[id] = [l, t, w, h, ...r.map(Math.round)];
}
fs.writeFileSync(aqui + 'letras/caixas.json', JSON.stringify({ ...(so ? JSON.parse(fs.readFileSync(aqui + 'letras/caixas.json')) : {}), ...cx }));
fs.writeFileSync(aqui + 'letras/plano.json', JSON.stringify(plano));
console.log(T.length, 'letreiros', plano.length, 'entradas');
await b.close();
