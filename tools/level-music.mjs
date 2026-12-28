// Mede o volume percebido de cada peça passando pela mesa de som do jogo e corrige o ganho "v" em src/audio/scores.js.
// uso: npm run build -- --dev && node tools/level-music.mjs [grava]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { kit } from '../tests/kit.js';
// Volume planejado (LUFS): as peças de cada região ficam pouco acima do ambiente; tema e final ocupam o primeiro plano
const ALVO = { tema: -17.5, praia: -23, selva: -24, campina: -24.5, escura: -24.5, noite: -25, cristal: -24.5, neve: -24.5, deserto: -24, vulcao: -22.5, gruta: -25.5, acordar: -20.5, final: -16.5, achado: -20.5, achado2: -20.5, segredo: -21, manha: -21.5, morte: -19.5, luz: -17.5 };
const raiz = new URL('..', import.meta.url).pathname, arq = raiz + 'src/audio/scores.js', ids = Object.keys(ALVO), R = {};
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all([0, 1, 2].map(async (j) => {
  const p = await (await b.newContext({ viewport: { width: 640, height: 320 } })).newPage();
  p.on('console', (m) => m.type() === 'error' && console.log('[erro]', m.text().slice(0, 400)));
  await p.goto(`file://${raiz}.dev/index.html?q=2&quente&res=0.2`);
  await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
  await p.evaluate(kit);
  await p.evaluate(() => (H.g.audio.unlock(), (H.g.audio.ambient.film = {}), (H.g.audio.music.quiet = 1e9)));
  for (const id of ids.filter((_, i) => i % 3 === j)) R[id] = await p.evaluate(async (id) => {
    const T = __SOM.compile(id, 1).T;
    H.g.audio.music.n = 1;
    return { ...H.mede(await H.fita(T + 1.5, (t, A) => t === 0 && A.music.play(id), { quadros: 0 })), T };
  }, id);
}));
await b.close();
let s = readFileSync(arq, 'utf8'), pior = 0;
for (const id of ids) {
  const r = R[id], k = 10 ** ((ALVO[id] - r.lufs) / 20), re = new RegExp(`(\\n  ${id}: \\{\\s*bpm: \\d+, m: \\d, v: )([\\d.]+)`);
  if (!re.test(s)) throw new Error('Peça sem ganho "v": ' + id);
  let nv;
  s = s.replace(re, (_, a, v) => a + (nv = (+v * k).toFixed(3).replace(/0+$/, '')));
  pior = Math.max(pior, Math.abs(ALVO[id] - r.lufs));
  console.log(id.padEnd(9), `${r.T.toFixed(0)} s`.padStart(6), ` medido ${r.lufs}  planejado ${ALVO[id]}  pico ${r.pico}  v → ${nv}`);
}
console.log('maior diferença', pior.toFixed(1), 'dB');
if (process.argv[2] === 'grava') writeFileSync(arq, s);
