// Ferramenta de inspeção: abre o build de desenvolvimento, executa passos e salva imagens.
// uso: node tools/shot.mjs passos.json [largura altura escala]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const steps = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const W = +(process.argv[3] || 960), H = +(process.argv[4] || 440), S = +(process.argv[5] || 1);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: S, hasTouch: !!steps.touch });
let errs = 0, pronto = false, caiu;
const queda = new Promise((r) => (caiu = r));
p.on('console', (m) => {
  const t = m.text();
  if (m.type() === 'error' || m.type() === 'warning') {
    if (errs++ < 12) console.log('[' + m.type() + ']', t.slice(0, 1400));
    // Erro durante a carga: o jogo não vai abrir, então não adianta esperar
    if (!pronto && m.type() === 'error') caiu();
  } else if (!steps.quiet) console.log(t.slice(0, 300));
});
p.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 1200)));
const root = new URL('../', import.meta.url).pathname;
if (steps.init) await p.addInitScript({ path: root + steps.init }); // por exemplo tests/placas/adreno.js
const pag = steps.page || '.dev/index.html';
await p.goto('file://' + (pag.startsWith('/') ? '' : root) + pag + (steps.query || ''));
await Promise.race([p.waitForFunction(() => window.__ready, null, { timeout: 240000 }).then(() => (pronto = true)).catch(() => {}), queda.then(() => p.waitForTimeout(1500))]);
if (!pronto && !(await p.evaluate(() => !!window.__ready))) {
  console.log('o jogo não abriu');
  await b.close();
  process.exit(1);
}
pronto = true;
if (steps.out) mkdirSync(steps.out, { recursive: true });
for (const s of steps.steps) {
  const t = Date.now();
  if (s.eval) {
    const r = await p.evaluate(`(async()=>{${s.eval}})()`).catch((e) => 'ERRO ' + String(e).slice(0, 600));
    if (r !== undefined) console.log(JSON.stringify(r));
  }
  if (s.wait) await p.waitForTimeout(s.wait);
  if (s.shot) {
    await p.screenshot({ path: `${steps.out}/${s.shot}.${s.png ? 'png' : 'jpg'}`, type: s.png ? 'png' : 'jpeg', ...(s.png ? {} : { quality: 88 }), timeout: 120000 });
    console.log(`${s.shot} ${Date.now() - t}ms`);
  }
}
await b.close();
