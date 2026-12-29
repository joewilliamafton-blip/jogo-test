// Tempo de JavaScript por quadro (sem esperar a placa de vídeo), andando e girando a câmera como quem joga.
// uso: node tools/perfil-js.mjs [--q=2] [--cenas=mata,campo] [--celular] [--pagina=.dev/index.html] [--perfil]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const q = +(A.q ?? 2), root = new URL('../', import.meta.url).pathname, pag = A.pagina || root + '.dev/index.html';
const CENAS = { mata: [-20, 90, 0.6, 10], campo: [-600, 215, 0, 10], riacho: [-172, 248, 2.2, 10], praia: [-70, 352, 2.6, 9] };
const quais = (A.cenas || 'mata,campo,riacho').split(',');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 520, height: 240 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 900)));
await p.goto('file://' + (pag.startsWith('/') ? pag : root + pag) + `?q=${q}&quente&res=0.4${'celular' in A ? '&celular' : ''}`);
await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
const cdp = 'perfil' in A ? await p.context().newCDPSession(p) : null;
if (cdp) await cdp.send('Profiler.enable'), await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
for (const n of quais) {
  const [x, z, yaw, h] = CENAS[n];
  await p.evaluate(async ([x, z, yaw, h]) => {
    const g = __game;
    g.god = true;
    g.time.total = Math.floor(g.time.total / 24) * 24 + h;
    g.advance(0);
    g.goto(x, z, yaw);
    __run(40, 1 / 30);
    g.eng.renderer.getContext().finish();
  }, [x, z, yaw, h]);
  if (cdp) await cdp.send('Profiler.start');
  const r = await p.evaluate(async () => {
    const g = __game, E = g.eng, gl = E.renderer.getContext(), px = new Uint8Array(4), up = [], re = [];
    for (let i = 0; i < 90; i++) {
      g.player.cam.yaw += 0.012;
      g.input.move.set?.(0, -1);
      let t = performance.now();
      g.update(1 / 60);
      g.input.end();
      up.push(performance.now() - t);
      t = performance.now();
      g.render(1 / 60);
      re.push(performance.now() - t);
      // a fila da placa não pode encher, senão o desenho espera por ela
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    const s = (a) => { const b = [...a].sort((x, y) => x - y); return [b[b.length >> 1], b[Math.floor(b.length * 0.95)], b[b.length - 1]].map((v) => +v.toFixed(2)); };
    return { mundo: s(up), desenho: s(re), draws: E.renderer.info.render.calls };
  });
  console.log(n.padEnd(8), 'mundo (mediana, 95%, pior)', r.mundo.join(' '), ' desenho', r.desenho.join(' '), ' chamadas', r.draws);
  if (cdp) {
    const { profile: P } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(P.nodes.map((n) => [n.id, n]));
    const dt = P.timeDeltas;
    P.samples.forEach((id, i) => {
      const f = by.get(id).callFrame, k = `${f.functionName || '(anônima)'}:${f.lineNumber}`;
      self.set(k, (self.get(k) || 0) + dt[i] / 1000);
    });
    const T = [...self].sort((a, b) => b[1] - a[1]).slice(0, 32);
    console.log(T.map(([k, v]) => `   ${(v / 90).toFixed(3)} ms  ${k}`).join('\n'));
  }
}
await b.close();
