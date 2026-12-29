// Toque de verdade (eventos do navegador, vários dedos) em tela de celular deitado.
const cel = { fora: true, touch: true, tela: { width: 851, height: 393 }, query: '?q=0&quente&res=0.35' };
const kit = async (p) => {
  const cdp = await p.context().newCDPSession(p), E = (f, a) => p.evaluate(f, a), L = [];
  const K = {
    p, E, L,
    ok: (nome, ok, info) => L.push({ nome, ok: !!ok, info: info === undefined ? '' : typeof info === 'string' ? info : JSON.stringify(info) }),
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
  return K;
};
const caso = (f) => new Function('return async (p) => { const K = await (' + kit.toString() + ')(p); await (' + f.toString() + ')(K); return K.L; }')();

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
  ['mochila com o dedo', caso(async ({ p, E, L, ok, toque, q, meio, tap, bt, cortina, jogo }) => {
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
  }), cel],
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
    ok('de pé, pede para girar o celular', await p.locator('#gire').isVisible());
    await p.setViewportSize({ width: 851, height: 393 });
    await q(3);
    ok('deitado, volta ao jogo', !(await p.locator('#gire').isVisible()) && (await E(() => __ui.state)) === 'jogo');
  }), cel],
];
