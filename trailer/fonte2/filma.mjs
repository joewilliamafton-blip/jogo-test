// node filma.mjs <versao> <planos,...> <largura> <altura> <pasta> [amostras|0=todos|a-b] [qualidade] [arquivos de planos]
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , ver, lista, w = 640, h = 360, dir = 'q', am0 = '0', ql = 2, arqs = 'planos.js', FPS = 24] = process.argv, aqui = new URL('.', import.meta.url).pathname;
const { kit } = await import(`${aqui}k/${ver}.mjs`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let ruim = 0;
for (const it of lista.split(',')) {
  const [id, fxa] = it.split(':'), am = fxa || am0; // plano:a-b escolhe os quadros de um plano só
  const t0 = Date.now(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on('pageerror', (e) => { ruim++; console.log(id, 'ERRO', String(e.stack || e).slice(0, 700)); });
  p.on('console', (m) => m.type() === 'error' && console.log(id, 'console:', m.text().slice(0, 300)));
  await p.addInitScript((s) => { let a = s >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, 417);
  await p.goto(`file://${aqui}v/${ver}.html?q=${ql}&quente`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
  await p.evaluate(kit);
  await p.evaluate(() => { __ui.menus.clear(); __save.restore(__game, null); __ui.enter(); __game.input.lastTouch = true; __game.eng.setResolution(1, false, 2000); });
  await p.evaluate((v) => (window.VER = v), ver);
  await p.addScriptTag({ path: aqui + 'p/base.js' });
  for (const a of arqs.split(',')) await p.addScriptTag({ path: aqui + 'p/' + a });
  try {
    const T = await p.evaluate((i) => E.abre(i), id), n = Math.round(T * FPS), pasta = `${dir}/${ver}-${id}`;
    if (am !== 'e' && !process.env.SOMA) fs.rmSync(pasta, { recursive: true, force: true });
    fs.mkdirSync(pasta, { recursive: true });
    const fxs = am.split('+').map((q) => /^(\d+)-(\d+)$/.exec(q)), fx = fxs.every(Boolean), tem = (i) => fs.existsSync(`${pasta}/${String(i).padStart(4, '0')}.jpg`), quer = new Set((fx ? fxs.flatMap((m) => [...Array(+m[2] - +m[1] + 1).keys()].map((k) => k + +m[1])) : am === 'e' ? [...Array(n).keys()].filter((i) => !tem(i)) : +am ? [...Array(+am)].map((_, k) => Math.round((k * (n - 1)) / Math.max(1, am - 1))) : [...Array(n).keys()]));
    if (process.env.SOMA) for (const i of [...quer]) if (tem(i)) quer.delete(i);
    if (!quer.size) { console.log(ver, id, 'já gravado'); await c.close(); continue; }
    const pri = Math.min(...quer), ult = Math.max(...quer);
    for (let i = 0; i < n && i <= ult; i++) {
      const u = await p.evaluate(([i, f, d, q]) => E.quadro(i, f, d, q), [i, +FPS, quer.has(i) || (i >= pri - 6 && i < pri && (fx || am === 'e')), +w > 900 ? 0.95 : 0.88]);
      if (u && quer.has(i)) fs.writeFileSync(`${pasta}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    }
    const nota = await p.evaluate(() => E.S.nota?.(E.O, __game, H) ?? ''), log = await p.evaluate(() => E.log);
    fs.writeFileSync(`${pasta}/eventos.json`, JSON.stringify(log));
    console.log(ver, id, n + ' quadros', quer.size + ' desenhados', ((Date.now() - t0) / 1000).toFixed(0) + ' s', typeof nota === 'string' ? nota : JSON.stringify(nota), log.filter((e) => e[1] !== 'step').slice(0, 10).map((e) => e[1] + '@' + e[0]).join(' '));
  } catch (e) { ruim++; console.log(ver, id, 'FALHOU', String(e.stack || e).slice(0, 900)); }
  await c.close();
}
await b.close();
process.exit(ruim ? 1 : 0);
