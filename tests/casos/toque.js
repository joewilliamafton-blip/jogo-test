// Toque de verdade (eventos do navegador, vários dedos) em tela de celular deitado.
const cel = { fora: true, touch: true, tela: { width: 851, height: 393 }, query: '?q=0&quente&res=0.35' }, emPe = { ...cel, tela: { width: 393, height: 851 } };
const kit = async (p) => {
  const cdp = await p.context().newCDPSession(p), E = (f, a) => p.evaluate(f, a), L = [];
  const K = {
    p, E, L,
    ok: (nome, ok, info) => L.push({ nome, ok: !!ok, info: info === undefined ? '' : typeof info === 'string' ? info : JSON.stringify(info) }),
    // touchEnd com pontos levanta só aqueles dedos; sem pontos, levanta todos
    async toque(type, pts) {
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id ?? 0 })) });
      if (type === 'touchMove') await p.waitForTimeout(35);
    },
    q: (n = 1, dt = 1 / 60) => E(([a, b]) => __frame(a, b), [n, dt]),
    async meio(s) {
      const r = await p.locator(s).first().boundingBox();
      return r && [r.x + r.width / 2, r.y + r.height / 2];
    },
    async tap(s) {
      const c = Array.isArray(s) ? s : await K.meio(s);
      await K.toque('touchStart', [[...c, 0]]);
      await K.toque('touchEnd', []);
      await p.waitForTimeout(30);
    },
    // Botão com o texto dado dentro de um seletor
    async bt(s, t) {
      await p.locator(s, { hasText: t }).first().tap();
      await K.q(2);
    },
    // Espera a cortina entre telas terminar
    async cortina() {
      await p.waitForTimeout(150);
      await p.waitForFunction(() => !__ui.sh.on && !__ui.busy, null, { timeout: 20000 });
    },
    // Partida nova já na praia, sem a abertura
    async jogo() {
      await E(() => {
        __ui.menus.clear();
        __save.restore(__game, null);
        __ui.enter();
        __game.wild.blind = true;
        const P = H.plano(-600, 215, 8);
        H.at(P.x, P.z, 0);
      });
      await K.q(20, 1 / 30);
    },
  };
  // Celular em pé com o giro travado: o aviso oferece deitar o jogo, e dali em diante tudo tem de funcionar igual
  const v = p.viewportSize();
  if (v.height > v.width) {
    K.ok('em pé aparece o aviso com o botão', await p.locator('#deita').isVisible());
    await p.locator('#deita').tap();
    await p.waitForFunction(() => document.documentElement.classList.contains('deitado'), null, { timeout: 8000 }).catch(() => {});
    K.ok('o botão deita o jogo e tira o aviso', (await E(() => document.documentElement.classList.contains('deitado'))) && !(await p.locator('#deita').isVisible()));
  }
  return K;
};
const caso = (f) => new Function('return async (p) => { const K = await (' + kit.toString() + ')(p); await (' + f.toString() + ')(K); return K.L; }')();

// Arrastar, dividir, segurar, vestir, largar e comer
const mochila = async ({ p, E, L, ok, toque, q, meio, tap, bt, cortina, jogo }) => {
  await jogo();
  await E(() => {
    for (const [k, n] of [['galho', 9], ['pedra', 6], ['fibra', 14], ['banana', 3], ['machado', 1], ['chapeu', 1]]) __game.inv.add(k, n);
  });
  await q(2);
  await tap('.atalhos .bt[aria-label=Mochila]');
  await q(3);
  ok('abre pelo atalho', (await E(() => __ui.panel.tab)) === 'mochila');
  const em = (id) => E((k) => __game.inv.s.findIndex((s) => s && s.id === k), id), casa = async (i) => {
    const r = await p.locator('.grade .casa').nth(i).boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  const a = await casa(await em('galho')), d = await casa(11);
  await toque('touchStart', [[...a, 1]]);
  for (let k = 1; k <= 8; k++) await toque('touchMove', [[a[0] + ((d[0] - a[0]) * k) / 8, a[1] + ((d[1] - a[1]) * k) / 8, 1]]);
  await toque('touchEnd', []);
  await q(2);
  ok('arrasta um item para outra casa', (await em('galho')) === 11, await em('galho'));
  await tap(await casa(11));
  await q(1);
  await bt('.det .btn', 'Dividir');
  ok('divide a pilha', await E(() => __game.inv.s.filter((s) => s?.id === 'galho').length === 2 && __game.inv.count('galho') === 9));
  await tap(await casa(await em('machado')));
  await q(1);
  if (await p.locator('.det .btn', { hasText: 'Guardar' }).count()) {
    await bt('.det .btn', 'Guardar');
    ok('guarda da mão', await E(() => !__game.held));
  }
  await bt('.det .btn', 'Segurar');
  ok('segura a ferramenta', (await E(() => __game.held?.id)) === 'machado');
  await tap(await casa(await em('chapeu')));
  await q(1);
  await bt('.det .btn', 'Vestir');
  ok('veste o chapéu', (await E(() => __game.inv.wear.cabeca)) === 'chapeu');
  const n0 = await E(() => __game.inv.count('pedra'));
  await tap(await casa(await em('pedra')));
  await q(1);
  await bt('.det .btn', 'Largar 1');
  ok('larga no chão de verdade', await E((n) => __game.inv.count('pedra') === n - 1 && [...__game.drops.list].some((o) => o.id === 'pedra'), n0));
  const fome = await E(() => (__game.surv.food = 40));
  await tap(await casa(await em('banana')));
  await q(1);
  await bt('.det .btn', 'Comer');
  await q(90, 1 / 30);
  ok('come e mata a fome', await E((f) => __game.surv.food > f + 3, fome), await E(() => __game.surv.food.toFixed(1)));
  if (await E(() => !!__ui.panel.tab)) await p.locator('.fecha').tap();
  await q(3);
  ok('fecha e devolve o controle', await E(() => !__ui.panel.tab && __game.input.enabled));
  // Atalhos do jogo trocam o item da mão
  await E(() => {
    const v = __game.inv;
    v.clear();
    v.add('machado', 1);
    v.add('tocha', 1);
    __frame(3);
  });
  await tap('.atalhos .casa:nth-of-type(2)');
  await q(12);
  const h1 = await E(() => __game.held?.id || '');
  await tap('.atalhos .casa:nth-of-type(1)');
  await q(12);
  const h0 = await E(() => __game.held?.id || '');
  ok('atalhos trocam o item da mão', h1 === 'tocha' && h0 === 'machado', [h0, h1]);
};

export default [
  ['da capa ao jogo, manche, câmera e três dedos', caso(async ({ p, E, L, ok, toque, q, meio, tap, bt, cortina, jogo }) => {
    await E(() => __ui.title());
    await q(3);
    await tap('#capa .btn');
    await cortina();
    await q(10, 1 / 30);
    ok('Novo jogo começa a abertura', await E(() => __ui.state === 'jogo' && __game.cine === 'abertura'), await E(() => String(__game.cine)));
    ok('o botão de pular aparece', await p.locator('#pular').isVisible());
    await tap('#pular');
    await cortina();
    await q(20, 1 / 30);
    ok('pular entrega o controle na praia', await E(() => !__game.cine && __game.input.enabled));
    await jogo();
    const s = await meio('.stick'), j = await meio('#toque .bt[aria-label=Pular]'), pose = () => E(() => {
      const c = __game.player.ctrl;
      return { x: c.pos.x, z: c.pos.z, yaw: __game.player.cam.yaw, v: Math.hypot(c.vel.x, c.vel.z), ar: !c.grounded };
    });
    const A = await pose();
    await toque('touchStart', [[s[0], s[1], 1]]);
    await toque('touchMove', [[s[0], s[1] - 45, 1]]);
    await q(40, 1 / 30);
    await toque('touchStart', [[s[0], s[1] - 45, 1], [560, 160, 2]]);
    for (let i = 1; i <= 6; i++) {
      await toque('touchMove', [[s[0], s[1] - 45, 1], [560 + i * 12, 160, 2]]);
      await q(2, 1 / 30);
    }
    const B = await pose();
    ok('o manche anda', Math.hypot(B.x - A.x, B.z - A.z) > 2, `${Math.hypot(B.x - A.x, B.z - A.z).toFixed(1)} m`);
    ok('outro dedo gira a câmera', Math.abs(B.yaw - A.yaw) > 0.1, `${(B.yaw - A.yaw).toFixed(2)} rad`);
    await toque('touchStart', [[s[0], s[1] - 45, 1], [632, 160, 2], [...j, 3]]);
    await q(5, 1 / 30);
    const C = await pose();
    ok('o terceiro dedo pula sem parar de andar', C.ar && C.v > 1, C);
    await toque('touchEnd', []);
    await q(45, 1 / 30);
    ok('soltar tudo para o personagem', (await pose()).v < 0.1);
    await toque('touchStart', [[s[0], s[1], 1]]);
    await toque('touchMove', [[s[0], s[1] - 45, 1]]);
    await toque('touchMove', [[s[0], s[1] - 110, 1]]);
    await q(20, 1 / 30);
    ok('puxar o manche até o fim corre', await E(() => __game.run));
    await toque('touchCancel', []);
    await q(20, 1 / 30);
    ok('toque cancelado (ligação, aviso do sistema) solta o manche', await E(() => __game.input.stick.x === 0 && __game.input.stick.y === 0));
    const f0 = await E(() => __game.player.cam.first);
    await tap('.cima .bt[aria-label="Trocar câmera"]');
    await q(10, 1 / 30);
    ok('o botão do olho troca a câmera', (await E(() => __game.player.cam.first)) !== f0);
    await tap('.cima .bt[aria-label="Trocar câmera"]');
    await q(10, 1 / 30);
    ok('e volta', (await E(() => __game.player.cam.first)) === f0);
    // Todos os botões do jogo respondem ao dedo
    const nomes = await E(() => [...document.querySelectorAll('#toque .bt')].filter((b) => b.offsetParent).map((b) => b.getAttribute('aria-label')));
    ok('todos os botões têm nome', nomes.every(Boolean), nomes);
    for (const [n, a] of [['Agachar', 'crouch'], ['Correr', 'sprint'], ['Pular', 'jump']]) if (nomes.includes(n)) {
      const c = await meio(`#toque .bt[aria-label="${n}"]`);
      await E(() => (window.__ac = []) && (__game.__ctl ??= __game.control, (__game.control = function (...z) { const P = __game.input.press; for (const k in P) if (P[k]) __ac.push(k); return __game.__ctl.apply(__game, z); })));
      await toque('touchStart', [[...c, 5]]);
      await q(3, 1 / 30);
      await toque('touchEnd', []);
      await q(3, 1 / 30);
      const v = await E(() => __ac);
      ok(`${n} chega ao jogo`, v.includes(a), v);
    }
    await E(() => (__game.control = __game.__ctl));
  }), cel],
  ['pinça aproxima, afasta e devolve a câmera', caso(async ({ E, ok, toque, q, jogo }) => {
    await jogo();
    const cam = () => E(() => ({ zoom: +__game.player.cam.zoom.toFixed(3), yaw: +__game.player.cam.yaw.toFixed(3) })), X = [560, 640], par = () => X.map((x, i) => [x, 170, i + 1]);
    const abre = async (d) => {
      for (let k = 0; k < 6; k++) {
        X[0] -= d;
        X[1] += d;
        await toque('touchMove', par());
        await q(1, 1 / 30);
      }
    };
    await q(4, 1 / 30);
    const A = await cam();
    await toque('touchStart', [par()[0]]);
    await toque('touchStart', par());
    await q(1, 1 / 30);
    await abre(12);
    const B = await cam();
    ok('abrir os dedos aproxima', B.zoom < A.zoom - 0.3, [A, B]);
    await abre(-11);
    const C = await cam();
    ok('fechar os dedos afasta', C.zoom > B.zoom + 0.3, [B, C]);
    ok('a pinça não gira a câmera', Math.abs(C.yaw - A.yaw) < 0.02, [A.yaw, C.yaw]);
    // O primeiro dedo sai; o segundo continua na tela e passa a girar
    await toque('touchEnd', [par()[0]]);
    await q(2, 1 / 30);
    const D = await cam();
    for (let k = 1; k <= 6; k++) {
      await toque('touchMove', [[X[1] - k * 14, 170, 2]]);
      await q(1, 1 / 30);
    }
    const F = await cam();
    ok('ao soltar um dedo a câmera não salta', Math.abs(D.yaw - C.yaw) < 0.02, [C.yaw, D.yaw]);
    ok('o dedo que sobra continua girando', Math.abs(F.yaw - D.yaw) > 0.1 && F.zoom === D.zoom, [D, F]);
    await toque('touchEnd', []);
  }), cel],
  ['mochila com o dedo', caso(mochila), cel],
  ['mochila com o dedo, celular em pé', caso(mochila), emPe],
  ['criar, construir, caixa e carregar', caso(async ({ p, E, L, ok, toque, q, meio, tap, bt, cortina, jogo }) => {
    await jogo();
    await E(() => {
      for (const [k, n] of [['galho', 12], ['pedra', 8], ['fibra', 20]]) __game.inv.add(k, n);
    });
    await q(2);
    await tap('.atalhos .bt[aria-label=Criar]');
    await q(3);
    await bt('.lista button', 'Machado de pedra');
    await p.locator('.det .btn').first().tap();
    await q(150, 1 / 30);
    ok('fabrica o machado gastando o material', await E(() => __game.inv.count('machado') === 1 && __game.inv.count('pedra') === 7));
    await bt('.trilha button', 'Construir');
    await q(2);
    await bt('.fichas button', 'Acampamento');
    await bt('.lista button', 'Fogueira');
    await p.locator('.det .btn').first().tap();
    await q(20, 1 / 30);
    ok('entra no modo de construção', await E(() => !!__game.build.mode && !__ui.panel.tab));
    await E(() => {
      const g = __game;
      for (let i = 0; i < 40 && !g.build.mode.ok; i++) {
        g.player.cam.yaw += 0.35;
        __frame(4, 1 / 30);
      }
    });
    const r0 = await E(() => __game.build.mode.rot);
    await tap('#toque .bt[aria-label="Usar item"]');
    await q(3);
    ok('gira a peça', (await E(() => __game.build.mode?.rot)) !== r0);
    await tap('#toque .bt[aria-label="Atacar ou usar o item da mão"]');
    await q(150, 1 / 30);
    ok('ergue a fogueira', await E(() => __game.build.list.some((b) => b.k === 'fogueira' && !b.fixed)));
    await E(() => {
      const g = __game, c = g.player.ctrl.pos, b = g.build.spawn('caixa', c.x + 1.5, g.world.heightAt(c.x + 1.5, c.z), c.z, 0, {});
      __frame(3);
      __bus.emit('open', { menu: 'box', box: b });
    });
    await q(3);
    await p.locator('.grade.seis .casa').nth(await E(() => __game.inv.s.findIndex((s) => s?.id === 'fibra'))).tap();
    await q(1);
    await bt('.acoes .btn', 'Guardar na caixa');
    ok('guarda na caixa', await E(() => __game.build.list.find((b) => b.k === 'caixa' && !b.fixed).inv.count('fibra') > 0 && __game.inv.count('fibra') === 0));
    await p.locator('.fecha').tap();
    await q(2);
    // Salva e carrega pelos menus, com o dedo
    await tap('.cima .bt[aria-label=Pausar]');
    await q(2);
    await bt('#pausa .btn', 'Salvar jogo');
    await p.locator('.fenda .btn', { hasText: 'Salvar aqui' }).first().tap();
    await p.waitForFunction(() => __ui.saves.meta.s1, null, { timeout: 15000 });
    const A = await E(() => ({ x: __game.player.ctrl.pos.x, inv: JSON.stringify(__game.inv.save()) }));
    await p.locator('.fecha').tap();
    await bt('#pausa .btn', 'Continuar');
    await E(() => {
      __game.goto(-300, 100, 1);
      __game.inv.clear();
    });
    await q(4);
    await tap('.cima .bt[aria-label=Pausar]');
    await q(2);
    await bt('#pausa .btn', 'Carregar');
    await p.locator('.fenda .btn', { hasText: 'Carregar' }).first().tap();
    await cortina();
    await q(5, 1 / 30);
    ok('carregar pelo menu devolve lugar e mochila', await E((a) => Math.abs(__game.player.ctrl.pos.x - a.x) < 0.3 && JSON.stringify(__game.inv.save()) === a.inv && !__ui.paused, A));
    await E(() => __ui.saves.remove('s1'));
  }), cel],
  ['depois de um arrasto rápido, o primeiro toque num botão vale', caso(async ({ p, E, ok, toque, q, tap, jogo }) => {
    await jogo();
    // Um passo grande e solta: para o Chrome é um arremesso, e o clique seguinte se perderia
    const joga = async (x, y, dx, dy) => {
      await toque('touchStart', [[x, y, 1]]);
      await toque('touchMove', [[x + dx, y + dy, 1]]);
      await toque('touchEnd', []);
      await q(2);
    }, vale = async (nome, s, f) => {
      const c = Array.isArray(s) ? s : await p.locator(s[0] === '=' ? '.btn' : s, s[0] === '=' ? { hasText: s.slice(1) } : undefined).first().boundingBox().then((r) => [r.x + r.width / 2, r.y + r.height / 2]);
      await tap(c);
      await p.waitForFunction(f, null, { timeout: 1500 }).then(() => ok(nome, true), () => ok(nome, false, 'o toque se perdeu'));
    };
    for (const [nome, x, y, dx, dy] of [['câmera', 560, 160, 60, 10], ['manche', 90, 300, 0, -60]]) {
      await joga(x, y, dx, dy);
      await E(() => __ui.pause());
      await q(2);
      await vale(`${nome}: Continuar responde de primeira`, '=Continuar', () => !__ui.paused);
      await q(2);
    }
    const b = await p.locator('#toque .bt[aria-label=Pular]').boundingBox();
    await joga(b.x + b.width / 2, b.y + b.height / 2, 5, -60);
    await E(() => __ui.pause());
    await q(2);
    await vale('botão de pular arrastado: Continuar responde de primeira', '=Continuar', () => !__ui.paused);
    await q(20, 1 / 30);
    await E(() => __ui.open('mapa'));
    await q(3);
    const m = await p.locator('.mapa').boundingBox(), k0 = await E(() => __game.explore.pins.length);
    await joga(m.x + m.width / 2, m.y + m.height / 2, 60, 12);
    await vale('mapa arrastado: a aba seguinte abre de primeira', '.trilha button:nth-of-type(1)', () => __ui.panel.tab === 'mochila');
    ok('arrastar o mapa não marca ponto', (await E(() => __game.explore.pins.length)) === k0);
    await E(() => {
      __game.inv.add('galho', 5);
      __frame(2);
    });
    const em = () => E(() => __game.inv.s.findIndex((s) => s?.id === 'galho')), i0 = await em(), de = await p.locator('.grade .casa').nth(i0).boundingBox();
    await joga(de.x + de.width / 2, de.y + de.height / 2, de.width * 2.2, 0);
    ok('arrasto rápido leva o item duas casas adiante', (await em()) === i0 + 2, [i0, await em()]);
    await vale('item arrastado: a aba seguinte abre de primeira', '.trilha button:nth-of-type(2)', () => __ui.panel.tab === 'criar');
    await p.locator('.fecha').tap();
  }), cel],
  // Até quatro dedos descendo, arrastando e subindo em qualquer ordem, com telas abrindo no meio, ligação chegando e a tela mudando de tamanho.
  // Soltou tudo: nada pode continuar apertado, e o personagem para.
  ['dedos ao acaso: soltou tudo, nada fica apertado', caso(async ({ p, E, ok, toque, q, jogo }) => {
    await jogo();
    let s = (await E(() => window.__semente || 1)) * 7919;
    const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), de = (l) => l[(r() * l.length) | 0], F = p.viewportSize();
    await E(() => {
      window.__dd = { down: 0, up: 0, cancel: 0, max: 0, sozinho: 0, vivos: new Set(), telas: new Set() };
      const D = window.__dd, abre = __ui.open;
      __ui.open = (t, ...z) => (D.telas.add(t), abre.call(__ui, t, ...z));
      addEventListener('pointerdown', (e) => (D.down++, D.vivos.add(e.pointerId), (D.max = Math.max(D.max, D.vivos.size))), true);
      for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => (D[t === 'pointerup' ? 'up' : 'cancel']++, D.vivos.delete(e.pointerId), D.vivos.size && D.sozinho++), true);
    });
    const alvos = () => E(() => {
      return [...document.querySelectorAll('button, #painel [data-i]')].filter((b) => b.getClientRects().length && !b.disabled && !b.closest('#menus')).map((b) => { const c = b.getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; }).filter(([x, y]) => x > 2 && y > 2 && x < innerWidth - 2 && y < innerHeight - 2);
    });
    const presos = [], andando = [];
    for (let n = 0; n < 18; n++) {
      const D = new Map(), pts = () => [...D].map(([id, c]) => [...c, id]);
      let T = await alvos();
      for (let k = 0; k < 15; k++) {
        if (k % 4 === 3) T = await alvos();
        const a = r();
        if (D.size < 4 && (a < 0.5 || !D.size)) {
          let id = 1;
          while (D.has(id)) id++;
          const onde = r();
          D.set(id, onde < 0.5 && T.length ? de(T) : onde < 0.75 ? [40 + r() * 160, F.height - 40 - r() * 130] : [F.width * (0.45 + r() * 0.5), F.height * (0.15 + r() * 0.7)]);
          await toque('touchStart', pts());
        } else if (a < 0.76) {
          const [id, c] = de([...D]);
          D.set(id, [Math.min(F.width - 2, Math.max(2, c[0] + (r() - 0.5) * 240)), Math.min(F.height - 2, Math.max(2, c[1] + (r() - 0.5) * 160))]);
          await toque('touchMove', pts());
        } else if (a < 0.95) {
          const id = de([...D.keys()]);
          await toque('touchEnd', [[...D.get(id), id]]);
          D.delete(id);
        } else if (a < 0.975) {
          D.clear();
          await toque('touchCancel', []);
        } else await E(() => dispatchEvent(new Event('blur')));
        await q(1 + ((r() * 5) | 0), 1 / 30);
      }
      if (n % 6 === 5) await p.setViewportSize(n % 12 === 5 ? { width: 780, height: 360 } : F);
      if (D.size) await toque('touchEnd', []);
      await p.waitForTimeout(40);
      await q(4, 1 / 30);
      const e = await E(() => {
        const I = __game.input, t = __ui.touch, l = [];
        for (const k in I.held) if (I.held[k]) l.push('apertado ' + k);
        if (I.stick.x || I.stick.y) l.push(`manche ${I.stick.x},${I.stick.y}`);
        if (t.ptr.size) l.push(`${t.ptr.size} dedos no botão`);
        for (const k of ['sid', 'lid', 'pid']) if (t[k] != null) l.push(`${k} ${t[k]}`);
        for (const b of document.querySelectorAll('#toque .ap')) l.push('marcado ' + b.getAttribute('aria-label'));
        return l;
      });
      if (e.length) presos.push([n, ...e]);
      // Volta ao jogo para a próxima rodada e confere que o personagem parou
      await E(() => {
        // Um dedo pode ter acertado "Sair" na pausa: começa outra partida
        if (__ui.state !== 'jogo') {
          __ui.menus.clear();
          __save.restore(__game, null);
          __ui.enter();
        }
        if (__ui.menus.at) __ui.menus.clear();
        if (__ui.paused) __ui.resume();
        if (__ui.panel.tab) __ui.close();
        if (__game.dead) __game.revive();
        __game.surv.hp = 100;
        if (__game.fish.state) __game.fish.stop();
        if (__game.build.mode) __game.build.cancel();
      });
      await q(45, 1 / 30);
      const v = await E(() => [__game.player.ctrl.vel.x, __game.player.ctrl.vel.z, __game.combat.blocking, __game.combat.charging, __ui.state, __ui.menus.at]);
      if (Math.hypot(v[0], v[1]) > 0.15 || v[2] || v[3]) andando.push([n, ...v]);
    }
    const d = await E(() => { const D = window.__dd; return { desceu: D.down, subiu: D.up, cancelou: D.cancel, juntos: D.max, saiuAntes: D.sozinho, telas: [...D.telas] }; });
    ok('muitos toques, vários ao mesmo tempo, com telas abertas', d.desceu > 80 && d.juntos >= 3 && d.telas.length >= 2 && d.saiuAntes > 20 && d.desceu === d.subiu + d.cancelou, d);
    ok('nada fica apertado depois de soltar', !presos.length, presos.slice(0, 6));
    ok('o personagem para e baixa a guarda', !andando.length, andando.slice(0, 6));
  }), { ...cel, query: '?q=0&quente&res=0.12' }],
  ['gesto de voltar do Android e tela que não apaga', caso(async ({ p, E, ok, q, tap, bt, cortina, jogo }) => {
    await E(() => {
      window.__luz = [];
      window.__mesma = true;
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async (k) => {
        const e = new EventTarget(), l = { k, solta: false, addEventListener: (...a) => e.addEventListener(...a), release: async () => ((l.solta = true), e.dispatchEvent(new Event('release'))) };
        window.__luz.push(l);
        return l;
      } } });
      __ui.title();
      __frame(2);
    });
    const volta = async () => {
      // Com a máquina cheia, o toque pode chegar um quadro depois: espera o jogo guardar o passo
      for (let i = 0; i < 20; i++) {
        await q(1);
        if (await E(() => !!history.state?.jogo)) break;
        await p.waitForTimeout(60);
      }
      await p.goBack({ timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(120);
      await q(3);
    }, luz = () => E(() => [window.__luz.length, window.__luz.filter((l) => !l.solta).length]), fica = () => E(() => !!window.__mesma);
    await bt('#capa .btn', 'Configurações');
    await q(2);
    await volta();
    ok('nas configurações da capa, volta para a capa', (await fica()) && (await E(() => __ui.menus.at)) === 'capa', await E(() => __ui.menus.at));
    ok('na capa a tela pode apagar', (await luz())[1] === 0, await luz());
    await jogo();
    await tap([600, 200]);
    await q(2);
    ok('jogando, pede para a tela ficar acesa', JSON.stringify(await luz()) === '[1,1]', await luz());
    await volta();
    ok('jogando, pausa em vez de sair da página', (await fica()) && (await E(() => __ui.menus.at)) === 'pausa');
    ok('na pausa a tela pode apagar', (await luz())[1] === 0, await luz());
    await bt('#pausa .btn', 'Sair para a capa');
    await volta();
    ok('numa pergunta, fecha só a pergunta', (await fica()) && (await E(() => !document.querySelector('.confirma') && __ui.menus.at === 'pausa' && __ui.paused)));
    await bt('#pausa .btn', 'Configurações');
    await volta();
    ok('nas configurações da pausa, volta para a pausa', (await E(() => __ui.menus.at)) === 'pausa' && (await E(() => __ui.paused)));
    await bt('#pausa .btn', 'Continuar');
    ok('de volta ao jogo, a tela fica acesa de novo', (await luz())[1] === 1, await luz());
    await tap('.atalhos .bt[aria-label=Mochila]');
    await q(3);
    const aberta = await E(() => __ui.panel.tab);
    await volta();
    ok('na mochila, fecha a mochila', aberta === 'mochila' && (await fica()) && !(await E(() => __ui.panel.tab)) && !(await E(() => __ui.paused)));
    // Desmaio depois de passar pelas configurações: Esc não pode trazer o menu de pausa de volta
    await E(() => {
      __game.surv.damage(500, 'queda');
      __frame(130, 1 / 30);
    });
    const caido = await E(() => __ui.menus.at);
    await tap([20, 380]);
    await volta();
    ok('desmaiado, continua na tela do desmaio', caido === 'fim' && (await E(() => __ui.menus.at)) === 'fim', [caido, await E(() => __ui.menus.at)]);
    await bt('#fim .btn', 'Acordar');
    await cortina();
    await q(3);
    await E(() => __ui.pause());
    await q(2);
    await bt('#pausa .btn', 'Sair para a capa');
    await bt('.confirma .btn', 'Sair');
    await cortina();
    await q(3);
    await p.waitForTimeout(200);
    ok('na capa não sobra passo de volta', (await E(() => __ui.state)) === 'capa' && (await E(() => !history.state)), await E(() => [__ui.state, history.state]));
    await jogo();
    await tap([600, 200]);
    await q(2);
    await volta();
    await p.goBack({ timeout: 5000 }).catch(() => {});
    ok('dois gestos seguidos, sem tocar entre eles, saem da página', !(await fica().catch(() => false)));
  }), cel],
  ['desmaio, sono, pausa e configurações', caso(async ({ p, E, L, ok, toque, q, meio, tap, bt, cortina, jogo }) => {
    await jogo();
    await E(() => {
      __game.inv.add('galho', 10);
      __game.surv.damage(200, 'fome');
    });
    await q(130, 1 / 30);
    ok('a tela de desmaio diz a causa', /fome/i.test(await p.locator('#fim p').textContent()));
    await bt('#fim .btn', 'Acordar');
    await cortina();
    await q(40, 1 / 30);
    ok('acorda depois do desmaio', await E(() => !__game.dead && __game.surv.hp > 10 && !__ui.paused && __game.input.enabled), await E(() => __game.surv.hp.toFixed(0)));
    await E(() => {
      const g = __game, c = g.player.ctrl.pos;
      g.surv.rest = 20;
      g.time.total = 44;
      g.advance(0);
      const P = H.plano(-600, 215, 8);
      H.at(P.x, P.z, 0);
      g.build.spawn('cama', c.x + 1.2, g.world.heightAt(c.x + 1.2, c.z), c.z, 0, {});
      __frame(20, 1 / 30);
    });
    ok('a cama convida a dormir', /[Dd]ormir/.test(await E(() => __game.inter.cur?.text || '')), await E(() => __game.inter.cur?.text));
    await tap('.pil button');
    await q(560, 1 / 30);
    ok('dormir passa a noite e descansa', await E(() => !__game.sleeping && __game.surv.rest > 60 && __game.time.h > 4 && __game.time.h < 11), await E(() => [__game.time.h.toFixed(1), __game.surv.rest.toFixed(0)]));
    await tap('.cima .bt[aria-label=Pausar]');
    await q(2);
    ok('pausa', await E(() => __ui.paused));
    const t0 = await E(() => __game.time.total);
    await q(30, 1 / 30);
    ok('o tempo para na pausa', (await E(() => __game.time.total)) === t0);
    await bt('#pausa .btn', 'Configurações');
    await bt('.fichas button', 'Controles');
    await p.locator('.op', { hasText: 'Trocar os lados' }).locator('button', { hasText: 'Sim' }).tap();
    await q(1);
    await p.locator('.fecha').tap();
    await bt('#pausa .btn', 'Continuar');
    ok('trocar os lados leva o manche para a direita', await E(() => document.querySelector('.stick').getBoundingClientRect().left > innerWidth / 2));
    ok('a escolha fica guardada', await E(() => JSON.parse(localStorage.getItem('ilha-config')).canhoto === true));
    await E(() => __ui.set('canhoto', false));
    // Sensibilidade do manche: o mesmo empurrão do dedo rende mais ou menos, sem perder a velocidade máxima
    const forca = async (sens, d) => {
      await E((v) => __ui.set('mancheSens', v), sens);
      await q(2);
      const s = await meio('.stick'), R = await E(() => document.querySelector('.stick').getBoundingClientRect().width / 2);
      await toque('touchStart', [[s[0], s[1], 1]]);
      await toque('touchMove', [[s[0], s[1] - R * 0.8 * d, 1]]);
      const v = await E(() => __game.input.stick.y);
      await toque('touchEnd', []);
      return +v.toFixed(3);
    };
    const F = { b: await forca(60, 0.5), n: await forca(100, 0.5), a: await forca(160, 0.5), bf: await forca(60, 1), nf: await forca(100, 1), af: await forca(160, 1) };
    ok('sensibilidade do manche muda a resposta no meio do curso', F.b < F.n * 0.8 && F.a > F.n * 1.3, F);
    ok('em qualquer sensibilidade a borda dá a velocidade máxima', F.bf > 0.99 && F.nf > 0.99 && F.af > 0.99, F);
    await E(() => __ui.set('mancheSens', 100));
    // Fome, sede e descanso: sempre à vista ou só quando fazem falta
    const med = async (modo, v) => {
      await E(([m, n]) => {
        __ui.set('medidores', m);
        Object.assign(__game.surv, { food: n, water: n, rest: n });
      }, [modo, v]);
      await q(20, 1 / 30);
      return E(() => ['fome', 'sede', 'sono'].filter((k) => document.querySelector(`[data-m=${k}]`).getBoundingClientRect().width > 0).length);
    };
    const M = { sempre: await med('sempre', 90), cheio: await med('precisar', 90), baixo: await med('precisar', 30) };
    ok('medidores de fome, sede e descanso obedecem à escolha', M.sempre === 3 && M.cheio === 0 && M.baixo === 3, M);
    await E(() => __ui.set('medidores', 'sempre'));
    // Girar o aparelho para retrato avisa, e voltar não perde nada
    await p.setViewportSize({ width: 393, height: 851 });
    await q(3);
    ok('de pé, pede para girar o celular e pausa', (await p.locator('#gire').isVisible()) && (await E(() => __ui.paused)));
    await p.setViewportSize({ width: 851, height: 393 });
    await q(3);
    ok('deitado, o aviso sai', !(await p.locator('#gire').isVisible()) && (await E(() => __ui.state)) === 'jogo');
    await bt('#pausa .btn', 'Continuar');
    // Com a máquina cheia o clique do toque chega um pouco depois do dedo levantar
    await p.waitForFunction(() => !__ui.paused, null, { timeout: 5000 }).catch(() => {});
    ok('e a partida continua', await E(() => !__ui.paused && __game.input.enabled), await E(() => [__ui.paused, __game.input.enabled, String(__ui.menus.at), __ui.state, !!__game.dead, String(__ui.panel.tab)]));
  }), cel],
  // O aparelho que aceita a trava de orientação (tela cheia no Chrome) vira de verdade, sem deitar a imagem
  ['giro travado: quando o aparelho aceita virar, a imagem não fica deitada', async (p) => {
    const L = [], ok = (nome, v, info) => L.push({ nome, ok: !!v, info: info === undefined ? '' : JSON.stringify(info) });
    await p.exposeFunction('__vira', () => p.setViewportSize({ width: 851, height: 393 }));
    await p.evaluate(() => {
      document.documentElement.requestFullscreen = async () => {};
      Object.defineProperty(screen.orientation, 'lock', { value: (k) => ((window.__trava = k), window.__vira()) });
    });
    ok('em pé, o aviso está na tela', await p.locator('#deita').isVisible());
    await p.locator('#deita').tap();
    await p.waitForFunction(() => innerWidth > innerHeight, null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => { const c = document.getElementById('tela'); return [window.__trava, document.documentElement.classList.contains('deitado'), +(c.width / c.height).toFixed(2), getComputedStyle(document.getElementById('gire')).display]; });
    ok('pede a trava deitada, vira e não deita a imagem por cima', r[0] === 'landscape' && !r[1] && r[2] > 2 && r[3] === 'none', r);
    return L;
  }, emPe],
  ['giro travado: manche, câmera, listas, controles deslizantes e mapa', caso(async ({ p, E, ok, toque, q, meio, tap, bt, jogo }) => {
    await jogo();
    // Quem segura o aparelho deitado empurra “para a frente” na direção da borda direita física, e “para a direita” é para baixo
    const s = await meio('.stick'), pose = () => E(() => {
      const c = __game.player.ctrl;
      return { x: c.pos.x, z: c.pos.z, yaw: __game.player.cam.yaw, v: Math.hypot(c.vel.x, c.vel.z), ar: !c.grounded };
    });
    const rumo = async (dx, dy) => {
      const A = await pose();
      await toque('touchStart', [[s[0], s[1], 1]]);
      await toque('touchMove', [[s[0] + dx, s[1] + dy, 1]]);
      await q(40, 1 / 30);
      const B = await pose(), x = B.x - A.x, z = B.z - A.z, m = Math.hypot(x, z) || 1, F = [-Math.sin(A.yaw), -Math.cos(A.yaw)];
      await toque('touchEnd', []);
      await q(20, 1 / 30);
      return { m: +m.toFixed(1), frente: +((x * F[0] + z * F[1]) / m).toFixed(2), lado: +((-x * F[1] + z * F[0]) / m).toFixed(2) };
    };
    const f = await rumo(45, 0), d = await rumo(0, 45);
    ok('manche para a frente anda para onde a câmera olha', f.m > 2 && f.frente > 0.96, f);
    ok('manche para a direita anda para a direita', d.m > 2 && d.lado > 0.9, d);
    const a = await pose();
    await toque('touchStart', [[210, 560, 2]]);
    for (let i = 1; i <= 6; i++) {
      await toque('touchMove', [[210, 560 + i * 12, 2]]);
      await q(2, 1 / 30);
    }
    await toque('touchEnd', []);
    const b = await pose();
    ok('arrastar para a direita vira a câmera para a direita', b.yaw - a.yaw < -0.1, (b.yaw - a.yaw).toFixed(2));
    const j = await meio('#toque .bt[aria-label=Pular]');
    await toque('touchStart', [[...j, 3]]);
    await q(5, 1 / 30);
    ok('o botão de pular pula', (await pose()).ar);
    await toque('touchEnd', []);
    await q(40, 1 / 30);
    // Mapa: 70 pontos à direita do jogador têm de marcar um lugar a leste, na mesma altura
    await tap('.cima .bt[aria-label=Mapa]');
    await q(3);
    const m = await p.locator('.mapa').boundingBox(), N = await E(() => __game.explore.pins.length);
    await tap([m.x + m.width / 2, m.y + m.height / 2 + 70]);
    const P = await E(() => [__game.explore.pins.length, __game.explore.pins.at(-1), __game.player.ctrl.pos.x, __game.player.ctrl.pos.z]);
    ok('o toque no mapa marca o ponto certo', P[0] === N + 1 && P[1].x > P[2] + 15 && Math.abs(P[1].z - P[3]) < 12, P);
    await p.locator('.fecha').tap();
    await q(2);
    await tap('.cima .bt[aria-label=Pausar]');
    await q(2);
    await bt('#pausa .btn', 'Configurações');
    await bt('.fichas button', 'Controles');
    const lista = p.locator('.opcoes'), R = await lista.boundingBox(), y0 = await lista.evaluate((e) => e.scrollTop), cx = R.x + R.width / 2, cy = R.y + R.height * 0.3;
    await toque('touchStart', [[cx - 90, cy, 1]]);
    for (let i = 1; i <= 9; i++) await toque('touchMove', [[cx - 90 + i * 20, cy, 1]]);
    await toque('touchEnd', []);
    await p.waitForTimeout(250);
    const y1 = await lista.evaluate((e) => e.scrollTop);
    ok('a lista rola com o dedo', y1 > y0 + 60, [y0, y1]);
    await lista.evaluate((e) => (e.scrollTop = 0));
    await bt('.fichas button', 'Som');
    const i = p.locator('.opcoes input[type=range]').first(), r = await i.boundingBox(), v = () => i.evaluate((e) => [+e.value, +e.min, +e.max]), x = r.x + r.width / 2;
    await toque('touchStart', [[x, r.y + r.height * 0.1, 1]]);
    for (let k = 1; k <= 8; k++) await toque('touchMove', [[x, r.y + r.height * (0.1 + k * 0.05), 1]]);
    const V = await v();
    await toque('touchEnd', []);
    ok('o controle deslizante segue o dedo', Math.abs((V[0] - V[1]) / (V[2] - V[1]) - 0.5) < 0.04, V);
    ok('e a escolha é guardada', (await E(() => JSON.parse(localStorage.getItem('ilha-config')).musica)) === V[0], await E(() => JSON.parse(localStorage.getItem('ilha-config')).musica));
    await p.locator('.fecha').tap();
    await bt('#pausa .btn', 'Continuar');
    // Se o aparelho virar de verdade, a imagem volta ao normal; em pé de novo, continua deitada
    await E(() => document.fullscreenElement && document.exitFullscreen());
    await p.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
    const T = () => E(() => { const c = document.getElementById('tela'); return [document.documentElement.classList.contains('deitado'), +(c.width / c.height).toFixed(2), __ui.paused, getComputedStyle(document.getElementById('gire')).display]; });
    // O navegador avisa da virada quando pode: espera pelo aviso, não por um número de quadros
    const vira = async (w, h, d) => {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForFunction((d) => document.documentElement.classList.contains('deitado') === d, d, { timeout: 8000 }).catch(() => 0);
      await q(3);
      return T();
    };
    const u = await vira(851, 393, false);
    ok('aparelho virado de verdade: imagem normal', !u[0] && u[1] > 2 && !u[2] && u[3] === 'none', u);
    const w = await vira(393, 851, true);
    ok('em pé outra vez: deitada, sem aviso nem pausa', w[0] && w[1] > 2 && !w[2] && w[3] === 'none', w);
  }), emPe],
];
