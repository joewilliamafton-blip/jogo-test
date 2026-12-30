import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = new URL('.', import.meta.url).pathname, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1170, height: 540 }, deviceScaleFactor: 2, hasTouch: true })).newPage();
await p.goto(`file://${aqui}v/agora.html?q=0`, { waitUntil: 'commit' });
for (let i = 0; i < 4; i++) { await p.waitForTimeout(i ? 3500 : 5000); await p.screenshot({ path: `${aqui}tl/carga${i}.png` }).catch((e) => console.log(String(e).slice(0, 100))); }
await b.close();
