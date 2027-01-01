// node som.mjs <quadros> : grava as faixas em som/<faixa>.f32 (48 kHz, estéreo, float)
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = new URL('.', import.meta.url).pathname, t0 = Date.now();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 320, height: 160 } })).newPage();
p.on('pageerror', (e) => console.log('ERRO', String(e.stack || e).slice(0, 600)));
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console:', m.text().slice(0, 300)));
await p.goto(`file://${new URL('../../dist/index.html', import.meta.url).pathname}?q=0&quente`);
await p.waitForFunction(() => window.__ready, null, { timeout: 200000 });
await p.evaluate(() => { __game.update = () => {}; __game.render = () => {}; });
await p.addScriptTag({ path: aqui + 'som.js' });
const r = await p.evaluate((n) => SOM.grava(n), +process.argv[2]);
console.log(JSON.stringify(r), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
fs.mkdirSync(aqui + 'som', { recursive: true });
for (const k in r) {
  const f = fs.openSync(`${aqui}som/${k}.f32`, 'w'), P = 6e6;
  for (let i = 0; i < r[k][0]; i += P) fs.writeSync(f, Buffer.from(await p.evaluate(([k, i, n]) => SOM.pedaco(k, i, n), [k, i, P]), 'base64'));
  fs.closeSync(f);
}
console.log('pronto', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
await b.close();
