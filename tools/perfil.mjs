// Custo de cada parte do quadro, medido com a placa de vídeo por programa (SwiftShader). Não diz quantos quadros por segundo
// um celular faz, mas mostra o que pesa mais e quanto cada mudança economiza.
// uso: node tools/perfil.mjs [--q=2] [--linhas=450] [--cenas=mata,campo] [--celular] [--pagina=.dev/index.html] [--json=saida.json] [--contra=antes.json]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const q = +(A.q ?? 2), L = +(A.linhas || 450), root = new URL('../', import.meta.url).pathname, pag = A.pagina || root + '.dev/index.html';
const CENAS = { mata: [-20, 90, 0.6, 10], campo: [-600, 215, 0, 10], riacho: [-172, 248, 2.2, 10], praia: [-70, 352, 2.6, 9], castelo: [-590, 250, -2.2, 10], neve: [-260, -560, 2.6, 11] };
const quais = (A.cenas || 'mata,campo,riacho,praia').split(',');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: Math.round((L * 2340) / 1080), height: L }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 900)));
await p.goto('file://' + (pag.startsWith('/') ? pag : root + pag) + `?q=${q}&quente&res=1${'celular' in A ? '&celular' : ''}`);
await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
const out = await p.evaluate(async ([quais, CENAS]) => {
  const g = __game, E = g.eng, r = E.renderer, gl = r.getContext(), res = {};
  g.wild.blind = true;
  g.god = true;
  // No Chrome gl.finish() não espera: só a leitura de um ponto obriga a placa a terminar o que recebeu
  const um = gl.createFramebuffer(), tx = gl.createTexture(), px = new Uint8Array(4), antes = gl.getParameter(gl.FRAMEBUFFER_BINDING), tb = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  gl.bindTexture(gl.TEXTURE_2D, tb);
  gl.bindFramebuffer(gl.FRAMEBUFFER, um);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, antes);
  const espera = () => {
    const o = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, um);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o);
  };
  const T = {}, soma = (k, ms) => (T[k] = (T[k] || 0) + ms);
  let fase = '';
  const mede = (o, f, nome) => {
    const v = o[f];
    o[f] = function (...a) {
      const old = fase;
      fase = typeof nome === 'function' ? nome.apply(this, a) : nome;
      espera();
      const t = performance.now(), x = v.apply(this, a);
      espera();
      soma('» ' + fase, performance.now() - t);
      fase = old;
      return x;
    };
  };
  mede(E.shadows, 'draw', (c) => (c === E.shadows.near ? 'sombra perto' : 'sombra longe'));
  mede(E, 'renderReflection', 'reflexo');
  mede(E.post, 'render', 'pós');
  for (const k in E.post) if (/^p[A-Z]/.test(k) && E.post[k]?.render) mede(E.post[k], 'render', 'pós/' + k.slice(1));
  if (g.grass.bake) mede(g.grass, 'bake', 'grama/mapa');
  const f = r.renderBufferDirect;
  r.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
    if (fase) return f.call(this, cam, sc, geo, mat, obj, grp);
    espera();
    const t = performance.now();
    f.call(this, cam, sc, geo, mat, obj, grp);
    espera();
    soma('cena/' + (mat.name || mat.type), performance.now() - t);
  };
  for (const n of quais) {
    const [x, z, yaw, h] = CENAS[n];
    g.time.total = Math.floor(g.time.total / 24) * 24 + h;
    g.advance(0);
    g.weather.set?.('limpo', 5);
    g.goto(x, z, yaw);
    __run(30, 1 / 30);
    __run(3, 1 / 30);
    espera();
    for (const k in T) delete T[k];
    const N = 4, js0 = performance.now();
    for (let i = 0; i < N; i++) {
      g.player.cam.yaw += 0.01;
      __run(1, 1 / 30);
      espera();
    }
    const o = { total: (performance.now() - js0) / N, tri: Math.round(r.info.render.triangles / 1000), draws: r.info.render.calls };
    for (const k in T) o[k] = T[k] / N;
    res[n] = o;
  }
  return res;
}, [quais, CENAS]);
await b.close();
const ks = [...new Set(Object.values(out).flatMap(Object.keys))].map((k) => [k, Math.max(...Object.values(out).map((o) => o[k] || 0))]).sort((a, c) => c[1] - a[1]).map((e) => e[0]);
console.log(['parte'.padEnd(30), ...quais.map((n) => n.padStart(A.contra ? 11 : 9))].join(''));
const V = A.contra ? JSON.parse(readFileSync(A.contra, 'utf8')) : null;
for (const k of new Set([...ks, ...Object.values(V || {}).flatMap(Object.keys)])) {
  if (![out, V || {}].some((r) => Object.values(r).some((o) => (o[k] || 0) >= 0.8))) continue;
  console.log([k.padEnd(30), ...quais.map((n) => ((V ? (V[n]?.[k] || 0).toFixed(0) + '>' : '') + (out[n][k] || 0).toFixed(V ? 0 : 1)).padStart(V ? 11 : 9))].join(''));
}
if (A.json) writeFileSync(A.json, JSON.stringify(out, null, 1));
