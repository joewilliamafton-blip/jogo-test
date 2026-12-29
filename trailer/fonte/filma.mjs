// node filma.mjs <planos,...> <largura> <altura> <pasta> [amostras|0=todos] [qualidade gráfica] [html]
import { createRequire } from 'module';
import fs from 'fs';
import { kit } from '../../tests/kit.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , lista, w = 640, h = 272, dir = 'q', am = 0, ql = 2, html = new URL('../../dist/index.html', import.meta.url).pathname] = process.argv, FPS = 24, aqui = new URL('.', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ruim = 0;
for (const id of lista.split(',')) {
  const t0 = Date.now(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on('pageerror', (e) => { ruim++; console.log(id, 'ERRO', String(e.stack || e).slice(0, 700)); });
  p.on('console', (m) => m.type() === 'error' && console.log(id, 'console:', m.text().slice(0, 400)));
  // Acaso com semente: o mesmo plano sai igual na prévia e na gravação
  await p.addInitScript((s) => { let a = s >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, 417);
  await p.goto(`file://${html}?q=${ql}&quente`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 200000 });
  await p.evaluate(kit);
  await p.evaluate(() => { __ui.menus.clear(); __save.restore(__game, null); __ui.enter(); __game.input.lastTouch = true; __game.eng.setResolution(1, false, 2000); });
  await p.addScriptTag({ path: aqui + 'base.js' });
  await p.addScriptTag({ path: aqui + 'planos.js' });
  await p.addScriptTag({ path: aqui + 'planos2.js' });
  await p.addScriptTag({ path: aqui + 'planos3.js' });
  try {
    const T = await p.evaluate((i) => E.abre(i), id), n = Math.round(T * FPS), pasta = `${dir}/${id}`;
    if (am !== 'e') fs.rmSync(pasta, { recursive: true, force: true });
    fs.mkdirSync(pasta, { recursive: true });
    const M = am === 'e' && JSON.parse(fs.readFileSync(aqui + 'edl.json')).cortes.find((c) => c.id === id), tem = (i) => fs.existsSync(`${pasta}/${String(i).padStart(4, '0')}.jpg`) && fs.statSync(`${pasta}/${String(i).padStart(4, '0')}.jpg`).size > 20000;
    const K = am === 'c' && JSON.parse(fs.readFileSync(aqui + 'cortes.json'))[id], quer = new Set(M ? [...Array(M.n).keys()].map((k) => k + M.a).filter((i) => !tem(i)) : K ? [...Array(K[1]).keys()].map((k) => k + K[0]) : String(am).startsWith('q:') ? am.slice(2).split('.').map(Number) : +am ? [...Array(+am)].map((_, k) => Math.round((k * (n - 1)) / Math.max(1, am - 1))) : [...Array(n).keys()]);
    const pri = Math.min(...quer), ult = Math.max(...quer);
    for (let i = 0; i < n && !(M && i > ult); i++) {
      // Na retomada, desenha alguns quadros antes para a imagem já entrar assentada
      const u = await p.evaluate(([i, f, d, q]) => E.quadro(i, f, d, q), [i, FPS, quer.has(i) || (M && i >= pri - 8 && i < pri), +w > 1000 ? 0.96 : 0.9]);
      if (u && quer.has(i)) fs.writeFileSync(`${pasta}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    }
    const nota = await p.evaluate(() => E.S.nota?.(E.O, __game, H) ?? ''), log = await p.evaluate(() => E.log);
    fs.writeFileSync(`${pasta}/eventos.json`, JSON.stringify(log));
    fs.writeFileSync(`${pasta}/ok`, `${n}`);
    console.log(id, n + ' quadros', quer.size + ' desenhados', ((Date.now() - t0) / 1000).toFixed(0) + ' s', typeof nota === 'string' ? nota : JSON.stringify(nota), log.filter((e) => e[1] !== 'step').slice(0, 14).map((e) => e[1] + '@' + e[0]).join(' '));
  } catch (e) {
    ruim++;
    console.log(id, 'FALHOU', String(e.stack || e).slice(0, 900));
  }
  await c.close();
}
await b.close();
process.exit(ruim ? 1 : 0);
