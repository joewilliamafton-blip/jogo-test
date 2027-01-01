// Testes automáticos: abrem o jogo de verdade num Chromium sem tela e jogam por código.
// uso: npm test                 roda tudo
//      node tests/run.mjs cavernas fogo   só os casos cujo nome combina
//      --tudo mostra cada verificação, --jobs=N navegadores ao mesmo tempo, --pronto não remonta a página,
//      --pagina=/caminho/index.html testa outra página, por exemplo a versão final em dist
//      --semente=N troca a sorte do jogo: com a mesma semente os casos se repetem iguais
import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { kit } from './kit.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname, args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), JOBS = +(args.find((a) => a.startsWith('--jobs='))?.slice(7) || 3), PAG = args.find((a) => a.startsWith('--pagina='))?.slice(9);
if (!PAG && (!args.includes('--pronto') || !existsSync(root + '.dev/index.html'))) execFileSync('node', [root + 'tools/build.mjs', '--dev'], { stdio: ['ignore', 'ignore', 'inherit'] });
const casos = [];
for (const f of readdirSync(new URL('./casos/', import.meta.url)).sort()) {
  const m = (await import(`./casos/${f}`)).default;
  for (const [nome, fn, o] of m) casos.push({ nome: `${f.replace('.js', '')}: ${nome}`, fn, o: o || {} });
}
const fila = casos.filter((c) => !only.length || only.some((q) => c.nome.includes(q)));
const abre = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let total = 0, falhas = 0;
const SEM = +(args.find((a) => a.startsWith('--semente='))?.slice(10) || 417);
// Sorteio com semente: vale desde a abertura da página e recomeça no início de cada caso
const sorte = (s) => {
  let a = s;
  window.__sorte = () => (a = s);
  window.__semente = s;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const t0 = Date.now();
async function um(c, b) {
  const t = Date.now(), erros = [], touch = !!c.o.touch, ctx = await b.newContext({ viewport: c.o.tela || { width: 740, height: 360 }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage();
  // Operação inválida de WebGL chega como aviso, mas significa que algo deixou de ser desenhado
  p.on('console', (m) => (m.type() === 'error' || /INVALID_|not valid/.test(m.text())) && !c.o.tolera?.test(m.text()) && erros.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => erros.push(String(e.stack || e).slice(0, 500)));
  let res = [];
  try {
    await p.addInitScript(sorte, SEM);
    // Imita o comportamento de uma placa de vídeo de celular (tests/placas)
    if (c.o.placa) await p.addInitScript({ path: `${root}tests/placas/${c.o.placa}.js` });
    await p.goto('file://' + (PAG || root + '.dev/index.html') + (c.o.query ?? '?q=0&quente&res=0.4'));
    await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
    await p.evaluate(kit);
    await p.evaluate(() => void window.__sorte());
    if (c.o.fora) res = await c.fn(p);
    else {
      await p.evaluate(`window.__caso = (${c.fn.toString()})(H, H.g)`);
      res = await p.evaluate(async () => (await window.__caso, H.res));
    }
  } catch (e) {
    const parcial = await p.evaluate(() => window.H?.res || []).catch(() => []);
    res = [...parcial, { nome: 'o caso rodou até o fim', ok: false, info: String(e).slice(0, 500) }];
  }
  // Vale para todos: o que saiu do mundo não pode ficar preso na lista de sombras, que seguraria a memória dele
  const presos = await p.evaluate(() => window.__LOST?.() || []).catch(() => []);
  if (presos.length) res.push({ nome: 'nada que saiu do mundo ficou preso na memória', ok: false, info: `${presos.length} malhas: ${JSON.stringify(presos.slice(0, 4))}` });
  if (erros.length) res.push({ nome: 'sem erros no console', ok: false, info: erros.slice(0, 3).join(' | ') });
  await ctx.close();
  const ruins = res.filter((r) => !r.ok);
  total += res.length;
  falhas += ruins.length;
  console.log(`${ruins.length ? 'FALHOU' : 'ok    '} ${c.nome} — ${res.length - ruins.length}/${res.length} em ${((Date.now() - t) / 1000).toFixed(0)} s`);
  for (const r of args.includes('--tudo') ? res : ruins) console.log(`   ${r.ok ? '+' : 'x'} ${r.nome}${r.info ? ': ' + r.info : ''}`);
}
const pend = fila.slice();
// Um navegador por fila: no mesmo navegador todas as páginas dividem um único processo gráfico
await Promise.all(Array.from({ length: Math.min(JOBS, pend.length) }, async () => {
  const b = await abre();
  while (pend.length) await um(pend.shift(), b);
  await b.close();
}));
console.log(`\n${total - falhas} de ${total} verificações passaram em ${((Date.now() - t0) / 1000).toFixed(0)} s${falhas ? ` — ${falhas} falharam` : ''}`);
process.exit(falhas ? 1 : 0);
