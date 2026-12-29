// Computador com mouse: na página própria e dentro de um quadro restrito, como numa página publicada.
const Q = { fora: true, query: '?q=0&quente&res=0.3' };

// Entra numa partida sem a abertura, num lugar plano e sem bichos
const entra = `(() => {
  __ui.menus.clear();
  __save.restore(__game, null);
  __ui.enter();
  __game.wild.blind = true;
  __game.goto(-600, 215, 0);
  __frame(20, 1 / 30);
})()`;
const olhar = '[__game.player.cam.yaw, __game.player.cam.pitch, !!__game.input.locked, !!__game.input.free]';

const caso = (f) => new Function('return async (p) => { const entra = ' + JSON.stringify(entra) + ', olhar = ' + JSON.stringify(olhar) + ', L = [], ok = (nome, v, info) => L.push({ nome, ok: !!v, info: info === undefined ? "" : typeof info === "string" ? info : JSON.stringify(info) }); await (' + f.toString() + ')(p, ok, entra, olhar); return L; }')();

export default [
  ['mouse preso: olhar, atacar, pausar e voltar', caso(async (p, ok, entra, olhar) => {
    const E = (f) => p.evaluate(f), q = (n = 2) => E(`__frame(${n}, 1 / 30)`);
    await E(entra);
    await E('window.__sw = 0; __bus.on("swing", () => __sw++); __game.inv.add("clava", 1); __game.select(0)');
    await q(6);
    await p.mouse.move(400, 180);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForFunction(() => __game.input.locked, null, { timeout: 5000 }).catch(() => {});
    const A = await E(olhar);
    ok('o clique prende o mouse', A[2], A);
    await p.mouse.move(470, 200, { steps: 5 });
    await q(2);
    const B = await E(olhar);
    ok('mexer o mouse gira a câmera nos dois eixos', Math.abs(B[0] - A[0]) > 0.05 && Math.abs(B[1] - A[1]) > 0.01, [A, B]);
    await p.mouse.down();
    await q(2);
    await p.mouse.up();
    await q(30);
    ok('o clique seguinte ataca', (await E('__sw')) >= 1, await E('__sw'));
    await E('document.exitPointerLock()');
    await p.waitForFunction(() => !__game.input.locked, null, { timeout: 5000 }).catch(() => {});
    await q(3);
    ok('soltar o mouse abre a pausa', (await E('__ui.menus.at')) === 'pausa', await E('String(__ui.menus.at)'));
    const cheia = await E('!!document.fullscreenEnabled'), tem = await p.locator('#pausa .btn', { hasText: 'Tela cheia' }).count();
    ok('o botão de tela cheia só existe onde ela é permitida', cheia === !!tem, { cheia, tem });
    if (tem) {
      await p.locator('#pausa .btn', { hasText: 'Tela cheia' }).click();
      // O navegador troca de tela e só depois avisa a página
      await p.locator('#pausa .btn', { hasText: 'Sair da tela cheia' }).waitFor({ timeout: 10000 }).catch(() => {});
      ok('ele liga a tela cheia e muda de nome', (await E('!!document.fullscreenElement')) && (await p.locator('#pausa .btn', { hasText: 'Sair da tela cheia' }).count()) === 1);
      await p.locator('#pausa .btn', { hasText: 'Sair da tela cheia' }).click();
      await p.locator('#pausa .btn', { hasText: /^Tela cheia/ }).waitFor({ timeout: 10000 }).catch(() => {});
      ok('e desliga', !(await E('!!document.fullscreenElement')) && (await p.locator('#pausa .btn', { hasText: /^Tela cheia/ }).count()) === 1);
    }
    await p.locator('#pausa .btn', { hasText: 'Continuar' }).click();
    await q(3);
    ok('Continuar volta ao jogo', await E('__game.input.enabled && !__ui.paused'));
  }), Q],
  ['quadro restrito: sem mouse preso, sem tela cheia e sem armazenamento', caso(async (p, ok, entra, olhar) => {
    // Mesma política de segurança de uma página publicada: só o que está dentro do próprio arquivo
    const u = new URL(p.url()), body = process.getBuiltinModule('node:fs').readFileSync(u), viol = [];
    const csp = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; worker-src blob:; connect-src 'none'";
    p.on('console', (m) => /Content Security Policy/i.test(m.text()) && viol.push(m.text().slice(0, 160)));
    await p.route('https://jogo.teste/**', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'content-security-policy': csp }, body }));
    await p.setContent(`<!DOCTYPE html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="allow-scripts" src="https://jogo.teste/${u.search}"></iframe>`);
    let f;
    for (let i = 0; i < 100 && !(f = p.frames().find((x) => x !== p.mainFrame() && x.url().startsWith('https'))); i++) await p.waitForTimeout(100);
    await f.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    const E = (s) => f.evaluate(s), q = (n = 2) => E(`__frame(${n}, 1 / 30)`);
    ok('o quadro nega armazenamento e o jogo abre mesmo assim', (await E('__ui.saves.kind')) === 'memoria', await E('__ui.saves.kind'));
    await E('__ui.title()');
    await q(2);
    ok('a capa avisa que o progresso não fica guardado', /bloqueou o armazenamento/.test(await f.locator('#capa .pe').textContent()));
    await E(entra);
    await E('window.__sw = 0; window.__av = []; __bus.on("swing", () => __sw++); __bus.on("toast", (e) => __av.push(e.t)); __game.inv.add("clava", 1); __game.select(0)');
    await q(6);
    await p.mouse.move(370, 180);
    await p.mouse.down();
    await p.mouse.up();
    await f.waitForFunction(() => __game.input.free, null, { timeout: 5000 }).catch(() => {});
    const A = await E(olhar);
    ok('a recusa vira mouse solto, com aviso', !A[2] && A[3] && (await E('__av.some((t) => /borda/.test(t))')), [A, await E('__av')]);
    await p.mouse.move(430, 200, { steps: 5 });
    await q(2);
    const B = await E(olhar);
    ok('mexer o mouse gira a câmera', Math.abs(B[0] - A[0]) > 0.05, [A, B]);
    await p.mouse.down();
    await q(2);
    await p.mouse.up();
    await q(30);
    ok('o clique ataca', (await E('__sw')) >= 1, await E('__sw'));
    await p.mouse.move(737, 180, { steps: 4 });
    await q(2);
    const C = await E(olhar);
    await q(20);
    const D = await E(olhar);
    ok('cursor na borda continua girando', Math.abs(D[0] - C[0]) > 0.5, `${(D[0] - C[0]).toFixed(2)} rad`);
    await p.mouse.move(370, 180);
    await q(2);
    const F = await E(olhar);
    await q(10);
    ok('no meio da tela a câmera para', Math.abs((await E(olhar))[0] - F[0]) < 0.01);
    ok('salvar na memória e carregar funciona até fechar a página', await E('__ui.save("s1").then((r) => r === true || !!__ui.saves.meta.s1)'));
    await p.keyboard.press('Escape');
    await q(3);
    ok('nada do jogo esbarra na política de segurança', !viol.length, viol);
    ok('Esc pausa e a tela cheia proibida não aparece', (await E('__ui.menus.at')) === 'pausa' && (await f.locator('#pausa .btn', { hasText: 'Tela cheia' }).count()) === 0);
  }), { ...Q, tolera: /pointer lock|sandbox/i }],
  // Celulares mais simples não têm EXT_color_buffer_float; sem um formato alternativo a tela ficaria preta
  ['placa que só desenha em meia precisão mostra a mesma imagem', caso(async (p, ok, entra) => {
    const erros = [], n = await p.context().newPage();
    n.on('console', (m) => /INVALID_|not valid/.test(m.text()) && erros.push(m.text().slice(0, 160)));
    n.on('pageerror', (e) => erros.push(String(e).slice(0, 160)));
    await n.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype, o = P.getExtension;
      P.getExtension = function (x) { return x === 'EXT_color_buffer_float' ? null : o.call(this, x); };
    });
    await n.goto(p.url());
    await n.waitForFunction(() => window.__ready, null, { timeout: 150000 });
    // Cores médias de 8 × 5 pedaços da mesma cena, de dia, olhando a água do lago
    const cena = () => {
      const g = __game, gl = g.eng.renderer.getContext(), M = [];
      g.time.total = 10;
      __frame(8, 1 / 30);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) {
        let s = 0, k = 0;
        for (let y = ((h * j) / 5) | 0; y < (h * (j + 1)) / 5; y += 2) for (let x = ((w * i) / 8) | 0; x < (w * (i + 1)) / 8; x += 2) {
          const q = (y * w + x) * 4;
          s += b[q] + b[q + 1] + b[q + 2];
          k += 3;
        }
        M.push(s / k);
      }
      return { M, tipo: g.eng.post.hdr.texture.type, refl: !!g.eng.refl };
    };
    const R = [];
    for (const x of [p, n]) {
      await x.evaluate(entra);
      R.push(await x.evaluate(cena));
    }
    const [A, B] = R, d = A.M.map((v, i) => Math.abs(v - B.M[i])), luz = A.M.reduce((a, v) => a + v, 0) / 40;
    ok('as duas páginas usam formatos de cor diferentes, com reflexo ligado', A.tipo !== B.tipo && A.refl && B.refl, [A.tipo, B.tipo, A.refl, B.refl]);
    ok('a imagem sai igual', luz > 30 && Math.max(...d) < 6, { luz: +luz.toFixed(0), maior: +Math.max(...d).toFixed(1) });
    ok('sem operação inválida', !erros.length, erros.slice(0, 2));
    await n.close();
  }), { ...Q, query: '?q=1&quente&res=0.3' }],
  ['sem WebGL ou WebAssembly, explica o motivo', caso(async (p, ok) => {
    for (const [nome, quebra, espera] of [
      ['sem WebGL 2', "HTMLCanvasElement.prototype.getContext = () => null", /WebGL 2/],
      ['sem cor em alta precisão', "const P = WebGL2RenderingContext.prototype, o = P.getExtension; P.getExtension = function (x) { return /color_buffer/.test(x) ? null : o.call(this, x); }", /placa de vídeo.*alta precisão/],
      ['sem WebAssembly', "WebAssembly.instantiate = WebAssembly.compile = () => Promise.reject(new WebAssembly.CompileError('WebAssembly.instantiate(): bloqueado'))", /não permite WebAssembly/],
    ]) {
      const n = await p.context().newPage();
      await n.addInitScript(quebra);
      await n.goto(p.url());
      await n.waitForFunction(() => /Este navegador|Esta página|Não consegui|placa de vídeo/.test(document.getElementById('cargaT')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
      const t = await n.evaluate(() => document.getElementById('cargaT')?.textContent);
      ok(nome + ': a tela de carregamento diz o que fazer', espera.test(t), t);
      await n.close();
    }
  }), Q],
];
