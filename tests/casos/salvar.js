// Salvamento: ida e volta de tudo, jogo novo limpo, corrupção, dados estragados e salvamento automático.
export default [
  ['ida e volta de tudo o que muda na ilha', async (H, g) => {
    const v = g.veg, p = g.player.ctrl.pos, S = g.surv;
    // Compara dois estados e devolve os caminhos que diferem
    const dif = (a, b, k = '', o = []) => {
      if (o.length > 12) return o;
      if (typeof a === 'number' && typeof b === 'number') {
        if (Math.abs(a - b) > 0.06 + Math.abs(a) * 0.002) o.push(`${k}: ${a} → ${b}`);
      } else if (a && b && typeof a === 'object' && typeof b === 'object') {
        for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) dif(a[q], b[q], k ? k + '.' + q : q, o);
      } else if ((a ?? null) !== (b ?? null)) o.push(`${k}: ${JSON.stringify(a)?.slice(0, 60)} → ${JSON.stringify(b)?.slice(0, 60)}`);
      return o;
    };
    __save.restore(g, null);
    H.run(5);
    const novo = JSON.parse(JSON.stringify(__save.collect(g)));
    // Mexe em tudo
    const P = H.plano(-600, 215, 9);
    H.at(P.x, P.z, 0.7);
    H.hora(14.5);
    g.time.total += 48;
    g.advance(0);
    g.weather.load({ kind: 'nublado', left: 3, wet: 0.6 });
    for (const [id, n] of [['machado', 1], ['picareta', 1], ['enxada', 1], ['galho', 14], ['pedra', 9], ['s_milho', 5], ['chapeu', 1], ['mochilaG', 1], ['banana', 3], ['cuia', 1]]) g.inv.add(id, n);
    for (const id of ['chapeu', 'mochilaG']) g.inv.putOn(g.inv.s.findIndex((s) => s?.id === id));
    g.inv.s.find((s) => s?.id === 'machado').d = 21;
    S.hp = 57;
    S.food = 41;
    S.water = 33;
    S.rest = 62;
    S.body = -18;
    // Árvore derrubada, pedra quebrada e outra trincada, planta colhida
    let t = -1, r1 = -1, r2 = -1;
    v.treesNear(P.x, P.z, 160, (i) => {
      if (t < 0 && !v.tst[i]) t = i;
    });
    v.rocksNear(P.x, P.z, 200, (i) => {
      if (v.rst[i]) return;
      if (r1 < 0) r1 = i;
      else if (r2 < 0) r2 = i;
    });
    v.tst[t] = 1;
    v.touch?.(t);
    g.trees.cut?.add?.(t);
    // Outra árvore cortada pela metade, dos dois lados
    let t2 = -1;
    v.treesNear(P.x, P.z, 160, (i) => {
      if (t2 < 0 && !v.tst[i] && i !== t && __SP(v.tk[i]).hp > 7) t2 = i;
    });
    for (const [x, z] of [[0, -1], [0, 1], [0, 1]]) g.trees.chop(t2, { x, z }, { x: v.tx[t2], y: v.ty[t2] + 0.7, z: v.tz[t2] }, 1);
    // Usa os caminhos normais do jogo para o que interessa: construir, plantar, largar
    const b1 = g.build.spawn('caixa', P.x + 3, H.alt?.() ?? p.y, P.z, 0.4, {}), b2 = g.build.spawn('fogueira', P.x - 3, p.y, P.z, 0, {});
    b1.inv.add('corda', 2);
    b1.inv.add('cristal', 1);
    b2.fuel = 200;
    b2.lit = true;
    H.give('enxada', 1);
    H.tap('attack');
    H.until(() => !g.busy, 300);
    const q = g.farm.plots[0];
    if (q) Object.assign(q, { k: 'milho', g: 30, wet: 0.7 });
    g.drops.spawn('coco', 2, P.x + 1, p.y + 1, P.z + 4);
    H.run(90);
    // História, mapa e caixas do cenário
    const nota = Object.keys(__NOTES)[3];
    g.story.read.add(nota);
    g.story.facts.add('fogo');
    g.story.facts.add('falou');
    g.explore.reveal(-200, 100, 160);
    g.explore.find('cidadela');
    g.explore.pin(-200, 100);
    g.stats.trees = 7;
    g.stats.walked = 1234;
    const an = g.wild.list.find((a) => a.sp === 'veado');
    an.deadAt = g.time.total;
    g.bed = { x: P.x, z: P.z, yaw: 1 };
    H.run(30);
    const A = JSON.parse(JSON.stringify(__save.collect(g)));
    H.ok('o estado é válido e leve', __save.valid(A) && JSON.stringify(A).length < 400000, `${(JSON.stringify(A).length / 1024).toFixed(0)} KB`);
    H.ok('mexer muda o que é salvo', dif(novo, A).length > 10);
    // Outra partida no meio
    __save.restore(g, null);
    H.run(5);
    const limpo = JSON.parse(JSON.stringify(__save.collect(g)));
    H.ok('jogo novo não herda nada da partida anterior', !dif(novo, limpo).length, dif(novo, limpo));
    // Volta ao salvamento
    __save.restore(g, A);
    const B = JSON.parse(JSON.stringify(__save.collect(g)));
    H.ok('carregar devolve exatamente o que foi salvo', !dif(A, B).length, dif(A, B));
    H.ok('posição e hora', Math.hypot(p.x - A.p.x, p.z - A.p.z) < 0.1 && Math.abs(g.time.total - A.t) < 0.01);
    H.ok('árvore continua derrubada', v.tst[t] === 1, v.tst[t]);
    H.ok('e a outra continua com os dois cortes', g.trees.cutDepth(t2, 0) > 0.02 && g.trees.cutDepth(t2, Math.PI) > 0.02, g.trees.hp.get(t2));
    H.ok('caixa guarda o conteúdo', g.build.list.some((b) => b.k === 'caixa' && !b.fixed && b.inv.count('corda') === 2 && b.inv.count('cristal') === 1));
    H.ok('fogueira continua acesa', g.build.list.some((b) => b.k === 'fogueira' && !b.fixed && b.lit && b.fuel > 150));
    H.ok('plantação no mesmo ponto', g.farm.plots.some((s) => s.k === 'milho' && s.g >= 30));
    H.ok('comida largada continua no chão', [...g.drops.list].some((d) => d.id === 'coco'));
    H.ok('roupa vestida e desgaste da ferramenta', !!g.inv.wear.cabeca && g.inv.s.some((s) => s?.id === 'machado' && s.d === 21), JSON.stringify(g.inv.wear));
    H.ok('animal abatido continua abatido', g.wild.list.some((a) => a.sp === 'veado' && a.deadAt !== null));
    H.ok('mapa, marcador e anotação', g.explore.seen.has('cidadela') && g.explore.pins.length === 1 && g.story.read.has(nota));
    H.run(240);
    H.ok('o jogo segue normal depois de carregar', !g.dead && Math.abs(p.y - g.world.heightAt(p.x, p.z)) < 0.4, p.y.toFixed(2));
  }],
  ['salvamento estragado', async (H, g) => {
    const V = __ui.saves, ui = __ui;
    __save.restore(g, null);
    ui.enter();
    H.at(-600, 215, 0);
    g.surv.food = 44;
    H.ok('salva pelo menu', await ui.save('s1'), V.kind);
    g.surv.food = 22;
    await ui.save('s1');
    let r = await V.read('s1');
    H.ok('lê o último', Math.abs(r.data.s.food - 22) < 1 && !r.rec, r.data.s.food);
    // Trunca o principal: usa a cópia anterior
    const [c] = await V.raw('s1');
    await V.put('s1', { ...c, json: c.json.slice(0, 300) });
    r = await V.read('s1');
    H.ok('principal truncado: recupera a cópia anterior', r?.rec === true && Math.abs(r.data.s.food - 44) < 1, r?.data.s.food);
    await V.put('s1', { ...c, json: c.json.replace('"food":', '"food" :') });
    H.ok('um caractere trocado já é percebido', (await V.read('s1'))?.rec === true);
    await V.put('s1', { ...c, v: 99 });
    H.ok('versão futura não é aberta às cegas', (await V.read('s1'))?.rec === true);
    // Soma certa, conteúdo sem sentido
    await V.write('s2', { oi: 1 }, { day: 1, h: 1, when: 1 });
    H.ok('conteúdo que não é um jogo é recusado', (await V.read('s2')) === null);
    // As duas cópias ruins: avisa e não trava
    await V.put('s1', { ...c, json: '{' });
    await V.put('s1.ant', { ...c, json: '{' });
    H.ok('sem cópia boa, devolve vazio', (await V.read('s1')) === null);
    ui.title();
    await ui.load('s1');
    H.ok('avisa em português e continua na capa', /danificado/.test(document.querySelector('.confirma')?.textContent || '') && ui.state === 'capa');
    document.querySelector('.confirma .btn.forte')?.click();
    H.ok('o aviso fecha', !document.querySelector('.confirma') && !ui.busy);
    await V.remove('s1');
    await V.remove('s2');
    H.ok('apagar limpa as duas cópias', !(await V.raw('s1')).length && !(await V.raw('s1.ant')).length && !V.meta.s1);
  }],
  ['salvar agachado num vão baixo', async (H, g) => {
    const P = H.plano(-600, 215, 9), c = g.player.ctrl, m = (v) => +v.toFixed(2);
    // Laje com 1,4 m de vão: cabe agachado, não cabe em pé
    H.bloco('laje', P.x, P.y + 1.4, P.z, 1.6, 0.3, 1.6);
    H.at(P.x, P.z + 3.2, Math.PI);
    H.low(true);
    H.key('up', 1);
    H.until(() => c.pos.z < P.z + 0.1, 400);
    H.key('up', 0);
    H.run(30);
    H.ok('entrou agachado embaixo da laje', c.low && Math.hypot(c.pos.x - P.x, c.pos.z - P.z) < 0.6, [c.low, m(c.pos.x - P.x), m(c.pos.z - P.z)]);
    const S = JSON.parse(JSON.stringify(__save.collect(g))), a = c.pos.clone();
    // Partida nova começa em pé, mesmo que a pessoa estivesse agachada
    __save.restore(g, null);
    H.run(20);
    H.ok('partida nova começa em pé', !c.crouch && !c.low && c.h > 1.7 && !g.run, [c.crouch, c.low, c.h]);
    __save.restore(g, S);
    H.run(60);
    H.ok('carregar volta agachado, no mesmo lugar', c.low && c.pos.distanceTo(a) < 0.12, [c.low, m(c.pos.distanceTo(a))]);
    H.tap('crouch');
    H.run(20);
    H.ok('sem espaço, continua abaixado', c.low);
    H.key('up', 1);
    H.until(() => c.pos.z < P.z - 2.6, 500);
    H.key('up', 0);
    H.run(20);
    H.ok('sai andando e levanta sozinho do outro lado', !c.low && c.pos.z < P.z - 2.4, [c.low, m(c.pos.z - P.z)]);
  }],
  ['partes faltando ou trocadas não travam o carregamento', async (H, g) => {
    __save.restore(g, null);
    H.at(-600, 215, 0);
    g.build.spawn('caixa', -597, g.world.heightAt(-597, 215), 215, 0, {});
    g.inv.add('machado', 1);
    H.run(20);
    const A = JSON.stringify(__save.collect(g)), ruins = [], lixo = [undefined, null, [], {}, 'x', 7, [null], [[]], [{}], { a: null }, [[1, 2]], ['x']];
    for (const k of Object.keys(JSON.parse(A))) {
      if (['v', 'p', 't'].includes(k)) continue;
      for (const l of lixo) {
        const d = JSON.parse(A);
        if (l === undefined) delete d[k];
        else d[k] = l;
        if (!__save.valid(d)) continue;
        try {
          __save.restore(g, d);
          H.run(2);
          const e = __save.collect(g);
          if (!__save.valid(JSON.parse(JSON.stringify(e)))) ruins.push(`${k}=${JSON.stringify(l)}: estado inválido`);
        } catch (e) {
          ruins.push(`${k}=${JSON.stringify(l)}: ${String(e).slice(0, 80)}`);
        }
      }
    }
    H.ok('todo pedaço estragado é ignorado', !ruins.length, `${ruins.length}: ${ruins.slice(0, 14).join(' | ')}`);
    // Números impossíveis dentro das partes
    const R2 = [];
    const troca = (o, f, k = '') => {
      for (const q of Object.keys(o)) {
        if (o[q] && typeof o[q] === 'object') troca(o[q], f, k + '.' + q);
        else if (typeof o[q] === 'number') f(o, q, k + '.' + q);
      }
    };
    for (const val of [null, 1e9, -1e9, 'z']) {
      const d = JSON.parse(A);
      for (const k of ['s', 'inv', 'w', 'tr', 'mi', 'dr', 'fa', 'bu', 've', 'ex', 'st', 'wi', 'po', 'stats']) if (d[k] && typeof d[k] === 'object') troca(d[k], (o, q) => (o[q] = val));
      if (!__save.valid(d)) continue;
      try {
        __save.restore(g, d);
        H.run(30);
        const p = g.player.ctrl.pos, s = g.surv;
        if (![p.x, p.y, p.z, s.hp, s.food, s.water, s.rest, s.body, g.weather.wetness, g.inv.weight()].every(Number.isFinite)) R2.push(`${val}: ${[p.x, p.y, s.hp, s.food, s.water, s.rest]}`);
      } catch (e) {
        R2.push(`${val}: ${String(e.stack || e).slice(0, 220)}`);
      }
    }
    H.ok('números impossíveis não quebram a partida', !R2.length, R2.join(' | '));
    __save.restore(g, JSON.parse(A));
    H.run(60);
    H.ok('depois disso um salvamento bom ainda carrega', g.inv.count('machado') === 1 && !g.dead);
  }],
  // O navegador some com a página sem esperar o banco de dados: só uma saída de verdade mostra o que sobra
  ['recarregar ou sair de repente não perde nada', async (p) => {
    const L = [], ok = (nome, v, info) => L.push({ nome, ok: !!v, info: info === undefined ? '' : JSON.stringify(info) }), E = (f, a) => p.evaluate(f, a);
    const pronto = () => p.waitForFunction(() => window.__ready, null, { timeout: 120000 }), url = p.url();
    // Salva, anda e ganha bananas; a saída vem antes de qualquer outro salvamento
    const joga = (x, n) => E(async ([a, b]) => {
      __ui.menus.clear();
      __save.restore(__game, null);
      __ui.enter();
      __game.wild.blind = true;
      __game.goto(-600, 215, 0);
      __frame(6, 1 / 30);
      await __ui.save('auto');
      __game.goto(a, 225, 0);
      __game.inv.add('banana', b);
      __frame(6, 1 / 30);
    }, [x, n]);
    const le = () => E(async () => {
      const V = __ui.saves, r = await V.read('auto'), a = await V.good('auto.ant');
      return { x: r.data.p.x, bananas: r.data.inv.s.reduce((n, s) => n + (s?.id === 'banana' ? s.n : 0), 0), antes: a && JSON.parse(a.json).p.x, sobra: localStorage.getItem('ilha-save-saida') !== null };
    });
    await joga(-590, 7);
    await p.reload();
    await pronto();
    const A = await le();
    ok('recarregar volta ao último instante', A.x === -590 && A.bananas === 7, A);
    ok('o salvamento de antes vira a cópia anterior e a cópia da saída é recolhida', A.antes === -600 && !A.sobra, A);
    await joga(-585, 4);
    await p.goto('about:blank');
    await p.goto(url);
    await pronto();
    const B = await le();
    ok('ir para outra página também', B.x === -585 && B.bananas === 4, B);
    // Cópia estragada ou mais velha que o salvamento não vale
    const C = await E(async () => {
      const V = __ui.saves, k = 'ilha-save-saida', R = [], r = await V.good('auto');
      for (const v of ['{', JSON.stringify({ ...r, sum: 'x', meta: { when: 9e15 } }), JSON.stringify({ ...r, json: r.json.replace('-585', '-1'), meta: { when: 1 } })]) {
        localStorage.setItem(k, v);
        await V.settle();
        R.push((await V.read('auto')).data.p.x);
      }
      return R;
    });
    ok('cópia estragada ou velha é ignorada', C.every((x) => x === -585), C);
    // O banco recusou uma gravação e a versão nova ficou no localStorage: vale a mais nova, a menos que esteja estragada
    const G = await E(async () => {
      const V = __ui.saves, k = 'ilha-save-auto', r = await V.good('auto'), novo = { ...r, meta: { ...r.meta, when: r.meta.when + 1000 } }, R = [];
      const soma = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
      novo.json = r.json.replace('-585', '-577');
      novo.sum = soma(novo.json);
      for (const v of [novo, { ...novo, sum: 'x' }]) {
        localStorage.setItem(k, JSON.stringify(v));
        R.push((await V.read('auto')).data.p.x);
      }
      localStorage.removeItem(k);
      return R;
    });
    ok('entre duas cópias boas vale a mais nova', G[0] === -577 && G[1] === -585, G);
    // Só trocou de aplicativo: a página continua viva, o salvamento completo termina e recolhe a cópia
    await joga(-580, 2);
    const D = await E(async () => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      const rapida = localStorage.getItem('ilha-save-saida') !== null;
      for (let i = 0; i < 100 && localStorage.getItem('ilha-save-saida') !== null; i++) await new Promise((r) => setTimeout(r, 50));
      delete document.hidden;
      return rapida;
    }), F = await le();
    ok('trocar de aplicativo grava a cópia na hora e depois o salvamento completo', D && F.x === -580 && !F.sobra, [D, F]);
    return L;
  }, { fora: true, query: '?q=0&quente&res=0.3' }],
  ['salvamento automático', async (H, g) => {
    const ui = __ui, V = ui.saves;
    __save.restore(g, null);
    ui.enter();
    H.at(-600, 215, 0);
    await V.remove('auto');
    g.wild.blind = true;
    const espera = async (f, ms = 6000) => {
      for (const t = performance.now(); !f() && performance.now() - t < ms; ) await new Promise((r) => setTimeout(r, 50));
    };
    ui.auto = 179.9;
    __frame(12, 1 / 30);
    await espera(() => V.meta.auto);
    H.ok('a cada três minutos', !!V.meta.auto && (await V.read('auto'))?.data.p.x < -590, V.meta.auto?.place);
    // Durante uma cena ou desmaio não salva
    const w = V.meta.auto.when;
    g.cine = 'teste';
    H.ok('não salva no meio de uma cena', (await ui.save('auto')) === false);
    g.cine = null;
    // Trocar de aplicativo pausa e salva
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    await espera(() => V.meta.auto.when > w);
    H.ok('sair do navegador pausa e salva', ui.paused && V.meta.auto.when > w);
    delete document.hidden;
    ui.resume();
    // Desligado nas configurações
    ui.set('autosalvar', false);
    const w2 = V.meta.auto.when;
    ui.auto = 500;
    __frame(6, 1 / 30);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    await new Promise((r) => setTimeout(r, 2500));
    H.ok('respeita a opção desligada, no tempo e ao sair, mas ainda pausa', V.meta.auto.when === w2 && ui.paused);
    ui.resume();
    // “Deitar e salvar” é um pedido: a cama salva mesmo com a opção desligada
    const c = g.player.ctrl.pos;
    H.pop();
    g.wild.blind = true;
    H.hora(12);
    g.sleep({ x: c.x, y: c.y, z: c.z, yaw: 0 });
    for (let i = 0; i < 90 && g.sleeping; i++) __frame(10, 1 / 20);
    H.ok('dormiu e acordou', !g.sleeping);
    const w3 = V.meta.auto.when;
    __frame(6, 1 / 30);
    await espera(() => V.meta.auto.when > w3);
    H.ok('dormir salva mesmo com o automático desligado', V.meta.auto.when > w3);
    const w4 = V.meta.auto.when;
    ui.auto = 500;
    __frame(6, 1 / 30);
    await new Promise((r) => setTimeout(r, 1500));
    H.ok('e só daquela vez', V.meta.auto.when === w4);
    ui.set('autosalvar', true);
    H.ok('a foto do salvamento existe', (V.meta.auto.foto || '').startsWith('data:image/jpeg') && V.meta.auto.foto.length > 1500, V.meta.auto.foto?.length);
    // Sem armazenamento nenhum ainda dá para jogar
    const db = V.db, ls = V.ls;
    V.db = null;
    V.ls = false;
    const ok = await ui.save('s3');
    H.ok('sem armazenamento: avisa que não gravou, mas guarda na memória', ok === false && !!(await V.read('s3')));
    V.db = db;
    V.ls = ls;
    await V.remove('s3');
    await V.remove('auto');
  }],
];
