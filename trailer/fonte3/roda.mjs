// Filma o jogo COM a interface, quadro a quadro. node roda.mjs <plano[:a-b]> <pasta> [amostras|0] [largura css] [altura css] [dpr] [linhas do 3D]
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , it, dir = 'f', am = '0', w = 800, h = 450, dpr = 2.7, lin = 810] = process.argv, aqui = new URL('.', import.meta.url).pathname, [id, fx] = it.split(':'), pc = id.startsWith('pc');
const { kit } = await import(`${aqui}k/agora.mjs`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: !pc })).newPage(), t0 = Date.now();
let ruim = 0;
p.on('pageerror', (e) => { ruim++; console.log(id, 'ERRO', String(e.stack || e).slice(0, 600)); });
await p.addInitScript((s) => { let a = s >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, 417);
await p.goto(`file://${aqui}v/agora.html?q=1&quente&${pc ? 'computador' : 'celular'}`);
await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
await p.evaluate(kit);
await p.evaluate(([pc, lin]) => { __ui.menus.clear(); __save.restore(__game, null); __ui.enter(); __game.input.lastTouch = !pc; __game.eng.setResolution(1, false, lin); window.VER = 'agora'; }, [pc, +lin]);
for (const a of ['base', 'planos', 'velho1', 'velho2', 't3roda']) await p.addScriptTag({ path: `${aqui}p/${a}.js` });
const T = await p.evaluate((i) => R3.abre(i), id), n = Math.round(T * 24), pasta = `${dir}/agora-${id}`;
if (!process.env.SOMA) fs.rmSync(pasta, { recursive: true, force: true });
fs.mkdirSync(pasta, { recursive: true });
const m = fx && /^(\d+)-(\d+)$/.exec(fx), quer = new Set(m ? [...Array(+m[2] - +m[1] + 1).keys()].map((k) => k + +m[1]) : +am ? [...Array(+am)].map((_, k) => Math.round((k * (n - 1)) / Math.max(1, am - 1))) : [...Array(n).keys()]), ult = Math.max(...quer);
for (let i = 0; i < n && i <= ult; i++) {
  await p.evaluate(([i, d]) => R3.quadro(i, d), [i, quer.has(i)]);
  if (quer.has(i)) await p.screenshot({ path: `${pasta}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 94 });
}
const nota = await p.evaluate(() => R3.fim());
fs.writeFileSync(`${pasta}/eventos.json`, JSON.stringify(nota.log));
console.log(id, n + ' quadros', quer.size + ' desenhados', ((Date.now() - t0) / 1000).toFixed(0) + ' s', JSON.stringify(nota).slice(0, 900));
await b.close(); process.exit(ruim ? 1 : 0);
