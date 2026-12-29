// Qualidade gráfica: orçamento de desenho por região, troca de nível no meio do jogo e memória estável.
const orcamento = async (H, g) => {
  g.wild.blind = true;
  g.god = true;
  const q = g.veg.q, [maxC, maxT] = [[210, 420], [275, 990], [290, 1350]][q], I = g.eng.renderer.info, pior = { c: [0], t: [0] }, tudo = {};
  const P = { praia: [-70, 352, Math.PI], mata: [-20, 90, 0.6], riacho: [-172, 248, 2.2], castelo: [-590, 250, -2.2], cristais: [-560, -190, -1.8], neve: [-260, -560, 2.6], vulcao: [380, -480, 3.0], deserto: [600, -150, 1.0], cachoeira: [30, -196, -2.4], cabo: [-480, 745, 0.8] };
  H.hora(10);
  for (const [n, [x, z, y]] of Object.entries(P)) {
    H.at(x, z, y);
    H.draw(10);
    const c = I.render.calls, t = Math.round(I.render.triangles / 1000);
    tudo[n] = [c, t];
    if (c > pior.c[0]) pior.c = [c, n];
    if (t > pior.t[0]) pior.t = [t, n];
  }
  H.ok(`até ${maxC} chamadas de desenho por quadro em toda a ilha`, pior.c[0] <= maxC, pior.c);
  H.ok(`até ${maxT} mil triângulos por quadro em toda a ilha`, pior.t[0] <= maxT, pior.t);
  H.ok('cada região foi mesmo desenhada', Object.values(tudo).every(([c, t]) => c > 20 && t > 60), tudo);
};

export default [
  ['orçamento no nível baixo', orcamento, { query: '?q=0&quente&res=0.2' }],
  ['orçamento no nível médio', orcamento, { query: '?q=1&quente&res=0.2' }],
  ['orçamento no nível alto', orcamento, { query: '?q=2&quente&res=0.2' }],
  ['trocar os gráficos no meio do jogo', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const E = g.eng, gl = E.renderer.getContext();
    // Cor média do que aparece na tela
    const media = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4), s = [0, 0, 0];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
      for (let i = 0; i < b.length; i += 28) for (let k = 0; k < 3; k++) s[k] += b[i + k];
      return s.map((v) => v / (b.length / 28));
    };
    const cor = (a) => a.map((v) => Math.round(v)), lum = (a) => a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11;
    const cenas = {
      'manhã na praia': () => {
        H.hora(9);
        H.at(-70, 352, 2.6);
      },
      crepúsculo: () => {
        H.hora(18.3);
        H.at(-60, 365, 1.8);
      },
      'noite com fogueira': () => {
        H.hora(22.5);
        const b = g.build.list.find((q) => q.k === 'fogueira' && !q.fixed) || g.build.spawn('fogueira', -64, g.world.heightAt(-64, 351), 351, 0, {});
        b.fuel = 200;
        g.build.light(b, true);
        H.at(-66.5, 353, 2.2);
      },
      'gruta violeta': () => {
        H.hora(12);
        const c = g.caveData.c_violeta, [X, Y, Z] = c.world(1, 38);
        g.goto(X, Z, 1, Y);
        g.caves.sync(X, Y, Z);
        H.run(20);
      },
    };
    for (const [nome, vai] of Object.entries(cenas)) {
      const M = {};
      for (const q of ['1', '0', '2']) {
        __ui.set('preset', q);
        vai();
        H.draw(14);
        M[q] = media();
      }
      const base = lum(M['1']), r = ['0', '2'].map((q) => lum(M[q]) / base);
      H.ok(`${nome}: a imagem não escurece nem estoura ao trocar de nível`, base > 2 && r.every((v) => v > 0.72 && v < 1.4), { baixo: cor(M['0']), medio: cor(M['1']), alto: cor(M['2']) });
    }
    // O que cada nível muda de verdade
    const est = {};
    for (const q of [0, 1, 2]) {
      __ui.set('preset', String(q));
      H.draw(2);
      est[q] = { sombra: E.shadows.near.size, longe: E.shadows.useFar, arvore: g.veg.D1, grama: g.grass.R, relevo: g.terrain.base, reflexo: E.refl?.width || 0, ao: !!E.post.ao, nuvem: g.sky.pans[0].width, parts: g.parts.k };
    }
    H.ok('subir de nível aumenta sombra, vegetação, relevo, reflexo e nuvens', est[0].sombra < est[1].sombra && est[1].sombra < est[2].sombra && est[0].arvore < est[2].arvore && est[0].grama < est[2].grama && est[0].relevo < est[2].relevo && est[0].reflexo < est[1].reflexo && est[1].reflexo < est[2].reflexo && est[0].nuvem < est[2].nuvem, est);
    H.ok('baixo dispensa sombra distante e oclusão extra; alto liga tudo', !est[0].longe && !est[0].ao && est[2].longe && est[2].ao);
    // Distância e quantidade são escolhas separadas
    __ui.set('preset', '1');
    const alc = () => ({ arvore: g.veg.D1, planta: g.veg.PK, lugar: g.reach, denso: g.veg.PD, grama: g.grass.R });
    const d0 = alc();
    __ui.set('distancia', 2);
    const d1 = alc();
    __ui.set('distancia', 1);
    __ui.set('vegetacao', 2);
    const d2 = alc();
    H.ok('distância de visão alonga árvores, plantas, lugares e bichos sem mexer na quantidade', d1.arvore > d0.arvore && d1.planta > d0.planta && d1.lugar > d0.lugar && d1.denso === d0.denso && d1.grama === d0.grama, [d0, d1]);
    H.ok('vegetação muda a quantidade sem mexer na distância', d2.denso > d0.denso && d2.grama > d0.grama && d2.arvore === d0.arvore && d2.planta === d0.planta, [d0, d2]);
    // Uma opção por vez, com o jogo andando
    H.at(-70, 352, 1);
    for (const [k, l] of Object.entries({ sombras: [0, 2, 1], vegetacao: [2, 0, 1], distancia: [2, 0, 1], relevo: [0, 2, 1], efeitos: [0, 2, 1], agua: [2, 0, 1], resolucao: [60, 100], dinamica: [false, true] })) for (const v of l) {
      __ui.set(k, v);
      H.key('up', 1);
      __run(4, 1 / 30);
      H.key('up', 0);
    }
    const m = media();
    H.ok('mexer em cada opção com o jogo andando mantém a imagem', lum(m) > 40, cor(m));
    H.ok('mexer numa opção marca o nível como personalizado', __ui.cfg.v.preset === 'meu', __ui.cfg.v.preset);
    __ui.set('preset', 'auto');
  }, { query: '?q=1&quente&res=0.2' }],
  // Todo material é compilado na tela de carregamento: depois dela, nenhum programa novo pode nascer
  ['nada compila ao explorar', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const R = g.eng.renderer, P = R.info.programs, n0 = P.length, novos = [], f = R.renderBufferDirect;
    let cena = '';
    R.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      const n = P.length;
      f.call(this, cam, sc, geo, mat, obj, grp);
      if (P.length > n) novos.push(`${cena}: ${mat.name || mat.type}${obj.isSkinnedMesh ? ' (esqueleto)' : ''}${geo.attributes.normal ? '' : ' sem normal'}`);
    };
    const vai = (nome, x, z, y, n = 2) => {
      cena = nome;
      H.at(x, z, y);
      H.until(() => !g.pois.job, 300);
      H.draw(n);
    };
    H.ok('o carregamento compila dezenas de programas', n0 > 50, n0);
    for (const o of g.pois.sites.values()) if (!o.d.cave) vai(o.id, o.s.x + o.R * 0.7, o.s.z + o.R * 0.7, -2.4);
    for (const c of Object.values(g.caveData)) {
      cena = c.d.id;
      const [X, Y, Z] = c.world(0, 14);
      g.goto(X, Z, 1, Y);
      g.caves.sync(X, Y, Z);
      H.draw(3);
    }
    vai('riacho', -172, 248, 2.2, 3);
    vai('neve', -260, -560, 2.6);
    vai('vulcão', 380, -480, 3);
    g.eruption.blast(1);
    H.draw(3);
    for (const w of ['chuva', 'tempestade', 'nevoa', 'limpo']) {
      cena = w;
      H.at(-60, 215, 0);
      g.weather.set(w, 5);
      g.weather.settle();
      H.draw(2);
    }
    H.ok('conhecer a ilha inteira não compila nada', !novos.length && P.length === n0, [n0, P.length, ...novos.slice(0, 12)]);
    R.renderBufferDirect = f;
  }, { query: '?q=1&aquece&quente&res=0.15' }],
  ['nada compila ao agir', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const R = g.eng.renderer, P = R.info.programs, n0 = P.length, novos = [], f = R.renderBufferDirect;
    let cena = 'árvore';
    R.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      const n = P.length;
      f.call(this, cam, sc, geo, mat, obj, grp);
      if (P.length > n) novos.push(`${cena}: ${mat.name || mat.type}${obj.isSkinnedMesh ? ' (esqueleto)' : ''}${geo.attributes.normal ? '' : ' sem normal'}`);
    };
    // Derrubar uma árvore e quebrar uma pedra
    const V = g.veg, golpeia = (x, z, raio, item, fim) => {
      H.give(item, 1);
      for (let a = 0; a < 6.2; a += 0.5) {
        H.at(x + Math.sin(a) * raio, z + Math.cos(a) * raio, 0);
        H.face(x, z);
        H.run(20);
        if (g.equip.tgt) break;
      }
      H.key('attack', 1);
      H.run(50);
      H.draw(1);
      H.until(fim, 2400);
      H.key('attack', 0);
      H.draw(2);
      H.run(120);
      H.draw(1);
    };
    H.at(240, 20, 0);
    let t = -1, d = 1e9;
    V.treesNear(240, 20, 40, (i, q) => q < d && !V.tst[i] && ['ipe', 'embauba', 'jatoba'].includes(__SP(V.tk[i]).id) && ((d = q), (t = i)));
    golpeia(V.tx[t], V.tz[t], V.treeRadius(t) + 0.95, 'machadoF', () => H.ev.some((e) => e[0] === 'treeFall'));
    H.ok('a árvore do teste caiu', H.ev.some((e) => e[0] === 'treeFall'), [t, V.tst[t]]);
    cena = 'pedra';
    let r = -1;
    d = 1e9;
    V.rocksNear(240, 20, 160, (i, q) => q < d && !V.rst[i] && __RK(V.rk[i]).id === 'pedra' && ((d = q), (r = i)));
    golpeia(V.rx[r], V.rz[r], 1.7, 'picaretaF', () => V.rst[r]);
    H.ok('a pedra do teste quebrou', !!V.rst[r], [r, V.rst[r]]);
    // Fogo, tocha, construção, plantação e pesca
    cena = 'fogo e tocha';
    H.at(-60, 215, 0);
    const b = g.build.spawn('fogueira', -58, g.world.heightAt(-58, 218), 218, 0, {});
    b.fuel = 200;
    g.build.light(b, true);
    H.give('tocha', 1);
    H.tap('use');
    H.run(60);
    H.hora(22);
    H.draw(3);
    H.hora(10);
    for (const k of ['abrigo', 'forno']) {
      cena = 'construir ' + k;
      g.build.start(k);
      H.draw(1);
      g.build.cancel();
      g.build.spawn(k, -66, g.world.heightAt(-66, 222), 222, 0, {});
      H.draw(1);
    }
    cena = 'plantação';
    H.draw(1);
    g.farm.load(['milho', 'cenoura', 'batata', 'roseta', null].map((k, i) => [-62, 208 + i * 1.5, 0, 0.9, k, k ? 0.6 : 0, 0, 0, 0, 1]));
    H.draw(2);
    g.farm.load([]);
    cena = 'pesca';
    H.at(-70, 366, 0);
    H.give('varaF', 1);
    H.tap('use');
    H.run(80);
    H.draw(2);
    // Bichos, de perto
    g.wild.blind = false;
    for (const sp of Object.keys(__FA)) {
      cena = sp;
      if (sp === 'tartaruga') H.at(-60, 372, 0);
      else H.at(-60, 215, 0);
      H.traz(sp, 7, 0);
      H.draw(1);
    }
    g.wild.blind = true;
    cena = 'facho do farol e altar';
    H.at(-480, 745, 0.8);
    H.hora(23);
    for (const m of [...g.story.beams, g.story.col]) m.visible = true;
    H.draw(2);
    for (const m of [...g.story.beams, g.story.col]) m.visible = false;
    H.ok('derrubar, minerar, construir, plantar, pescar e encontrar bichos não compila nada', !novos.length && P.length === n0, [n0, P.length, ...novos.slice(0, 12)]);
    R.renderBufferDirect = f;
  }, { query: '?q=1&aquece&quente&res=0.15' }],
  ['trocar de nível recompila de uma vez, com a imagem parada', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const R = g.eng.renderer, P = R.info.programs, novos = [], f = R.renderBufferDirect;
    let cena = '';
    R.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
      const n = P.length;
      f.call(this, cam, sc, geo, mat, obj, grp);
      if (P.length > n) novos.push(`${cena}: ${mat.name || mat.type}`);
    };
    H.at(-70, 352, 2.6);
    H.draw(2);
    for (const q of ['0', '2']) {
      __ui.set('preset', q);
      H.ok(`nível ${q}: espera a placa de vídeo com aviso na tela`, __ui.tuning && document.body.classList.contains('afina'));
      const quadros = R.info.render.frame;
      __ui.frame(1 / 60);
      for (let i = 0; i < 1200 && __ui.tuning; i++) await new Promise((r) => setTimeout(r, 50));
      H.ok(`nível ${q}: libera sozinho quando termina`, !__ui.tuning && !document.body.classList.contains('afina'), R.info.render.frame - quadros);
      const n1 = P.length;
      novos.length = 0;
      for (const [n, x, z, y] of [['praia', -70, 352, 2.6], ['riacho', -172, 248, 2.2], ['altar', -527, -190, Math.PI]]) {
        cena = n;
        H.at(x, z, y);
        H.draw(2);
      }
      H.ok(`nível ${q}: depois disso nada mais compila`, !novos.length && P.length === n1, [n1, P.length, ...novos.slice(0, 8)]);
    }
    R.renderBufferDirect = f;
  }, { query: '?q=1&aquece&quente&res=0.15' }],
  ['aparelho lento desce um nível sozinho e lembra', async (H, g) => {
    const ui = __ui, E = g.eng, cfg = ui.cfg, ini = { auto: cfg.auto, dyn: E.dynamic };
    ui.menus.clear();
    ui.enter();
    H.at(-600, 215, 0);
    cfg.auto = 1;
    cfg.v.medido = 9;
    ui.set('preset', 'auto');
    const msg = [];
    __bus.on('toast', (e) => msg.push(e.t));
    H.ok('começa no nível do aparelho', cfg.base === 1 && cfg.v.efeitos === 1, [cfg.base, cfg.v.efeitos]);
    // Quadros de 60 ms, primeiro com a resolução ainda alta: só a resolução cai
    E.scale = 1;
    for (let i = 0; i < 40; i++) {
      E.adapt(60);
      ui.watch(60);
    }
    H.ok('antes de tudo cai só a resolução', E.scale < 1 && cfg.base === 1, +E.scale.toFixed(2));
    let n = 0;
    while (cfg.base === 1 && n++ < 1200) {
      E.adapt(60);
      ui.watch(60);
    }
    H.ok('depois de dez segundos ruins na menor resolução, o nível baixa', cfg.base === 0 && cfg.v.vegetacao === 0 && E.scale <= 0.61, [(n * 0.06).toFixed(0) + ' s', E.scale]);
    H.ok('o jogador é avisado', msg.some((t) => /Gráficos reduzidos/.test(t)), msg);
    H.ok('a escolha fica guardada', JSON.parse(localStorage.getItem('ilha-config')).medido === 0);
    const e0 = cfg.base;
    for (let i = 0; i < 600; i++) ui.watch(60);
    H.ok('no nível mais baixo não insiste', cfg.base === e0);
    ui.set('preset', 'auto');
    H.ok('escolher Automática de novo volta a medir', cfg.base === 1 && cfg.v.medido === 9, [cfg.base, cfg.v.medido]);
    // Sobe devagar: só depois de alguns segundos seguidos de folga, para não ficar indo e voltando
    let k = 0;
    for (; k < 2200 && E.scale <= 0.6; k++) {
      E.adapt(14);
      ui.watch(14);
    }
    H.ok('com folga a resolução sobe de volta', E.scale > 0.6 && cfg.base === 1, [+E.scale.toFixed(2), `${(k * 0.014).toFixed(0)} s`]);
    localStorage.removeItem('ilha-config');
    cfg.auto = ini.auto;
  }, { query: '?q=1&quente&res=0.25' }],
  // Aparelhos inteiros simulados: batida da tela, custo de cada quadro e a mesma lógica que roda no jogo
  ['ritmo constante em telas de 60, 90 e 120 Hz', async (H, g) => {
    const Pace = g.eng.pace.constructor;
    const roda = (hz, custo, T, o = {}) => {
      const p = new Pace(), R = 1000 / hz, q = [];
      if (o.fps) p.fps = o.fps;
      let s = 1, livre = 0, ult = 0, troca = 0;
      for (let t = R; t < T * 1000; t += R) {
        if (t < livre || !p.due(t)) continue; // o navegador só avisa de novo depois que o quadro anterior sai
        const ms = t - ult;
        ult = t;
        livre = t + custo(s, t / 1000);
        const e = p.feed(ms, s, 0.6, 1);
        if (e !== null) {
          s = e;
          troca++;
        }
        q.push({ t: t / 1000, ms, s });
      }
      const fim = q.filter((k) => k.t > T - 6).map((k) => k.ms), m = fim.reduce((a, b) => a + b, 0) / fim.length;
      return { s, slow: p.slow, troca, fps: Math.round(1000 / m), treme: +(Math.max(...fim) - Math.min(...fim)).toFixed(1), q };
    }, v = (r) => `${r.fps} qps, treme ${r.treme} ms, linhas ${r.s}, trocas ${r.troca}`;
    const a = roda(60, () => 9, 20), b = roda(120, () => 9, 20), c = roda(90, () => 7, 20);
    H.ok('tela de 60 Hz com folga: 60 quadros iguais', a.fps === 60 && a.treme < 0.5 && a.s === 1, v(a));
    H.ok('tela de 120 Hz (Galaxy A36): 60 quadros, todos com o mesmo intervalo', b.fps === 60 && b.treme < 0.5 && b.s === 1, v(b));
    H.ok('tela de 90 Hz: um quadro por batida', c.fps === 90 && c.treme < 0.5, v(c));
    // Metade do custo não depende das linhas; a outra metade, da área desenhada
    const peso = (x) => (s) => x * (0.45 + 0.55 * s * s), d = roda(120, peso(21), 60), e = roda(120, peso(40), 60);
    H.ok('um pouco pesado: baixam só as linhas e os 60 voltam', d.fps >= 57 && d.s < 1 && d.s >= 0.6 && !d.slow, v(d));
    H.ok('pesado demais: um ritmo menor, mas sem tremer', e.fps >= 30 && e.fps <= 41 && e.treme < 9 && e.s < 0.85, v(e));
    H.ok('e não fica trocando de resolução sem parar', d.troca < 14 && e.troca < 14, [d.troca, e.troca]);
    const f = roda(120, (s, t) => (t < 20 ? peso(30)(s) : 6), 90);
    H.ok('quando o lugar pesado acaba, a imagem volta a ficar nítida', f.s > 0.9 && f.fps === 60, v(f));
    H.ok('limite de 30 escolhido nas configurações', roda(120, () => 9, 12, { fps: 30 }).fps === 30);
  }, { query: '?q=0&quente&res=0.15' }],
  ['cabe nos limites mínimos do WebGL 2', async (H, g) => {
    // O navegador de teste tem limites folgados; celulares podem ter só o mínimo garantido pelo padrão
    const gl = g.eng.renderer.getContext(), V = { [gl.FLOAT_MAT3]: 3, [gl.FLOAT_MAT4]: 4 }, S = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW]), T = { float: 1, vec2: 2, vec3: 3, vec4: 4, mat3: 9 };
    const mais = { uniformes: [0], amostradores: [0], atributos: [0], varyings: [0], componentes: [0] }, vê = (k, v, n) => v > mais[k][0] && (mais[k] = [v, n]), L = g.eng.renderer.info.programs, semPrec = [];
    for (const p of L) {
      const q = p.program, nome = p.name || p.type;
      let u = 0, s = 0;
      for (let i = 0; i < gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i++) {
        const a = gl.getActiveUniform(q, i);
        if (S.has(a.type)) s += a.size;
        else u += (V[a.type] || 1) * a.size;
      }
      const fs = gl.getAttachedShaders(q).map((x) => gl.getShaderSource(x)).find((x) => !/gl_Position/.test(x));
      let n = 0, c = 0;
      for (const m of fs.matchAll(/^\s*(?:flat\s+|centroid\s+)*(?:varying|in)\s+(?:highp\s+|mediump\s+)?(float|vec2|vec3|vec4|mat3)\s+([^;]+);/gm)) {
        const k = m[2].split(',').length;
        c += T[m[1]] * k;
        n += k * (m[1] === 'mat3' ? 3 : 1);
      }
      if (!/precision highp sampler2D;/.test(fs) || !/precision highp float;/.test(fs)) semPrec.push(nome);
      vê('uniformes', u, nome);
      vê('amostradores', s, nome);
      vê('atributos', gl.getProgramParameter(q, gl.ACTIVE_ATTRIBUTES), nome);
      vê('varyings', n, nome);
      vê('componentes', c, nome);
    }
    H.ok('todos os materiais foram examinados', L.length >= 60, L.length);
    H.ok('uniformes até 224 vetores', mais.uniformes[0] <= 224, mais.uniformes);
    H.ok('até 16 texturas por material', mais.amostradores[0] <= 16, mais.amostradores);
    H.ok('até 16 atributos de vértice', mais.atributos[0] <= 16, mais.atributos);
    H.ok('até 15 varyings e 60 componentes', mais.varyings[0] <= 15 && mais.componentes[0] <= 60, [mais.varyings, mais.componentes]);
    H.ok('precisão alta declarada em todos', !semPrec.length, semPrec);
  }, { query: '?q=2&quente&aquece&res=0.15' }],
  ['Android descarrega os gráficos: salva, avisa e volta', async (p) => {
    const L = [], ok = (nome, c, info) => L.push({ nome, ok: !!c, info: info === undefined ? '' : JSON.stringify(info) });
    await p.evaluate(async () => {
      const ui = __ui, g = __game;
      ui.menus.clear();
      __save.restore(g, null);
      ui.enter();
      __run(5, 1 / 60, false);
      g.goto(-600, 215, 0);
      g.inv.add('galho', 7);
      await ui.saves.remove('auto');
      __run(30, 1 / 60, false);
      g.eng.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    });
    await p.waitForFunction(() => document.querySelector('.confirma'), null, { timeout: 20000 });
    const d = await p.evaluate(async () => ({ t: document.querySelector('.confirma p').textContent, b: [...document.querySelectorAll('.confirma button')].map((b) => b.textContent), s: (await __ui.saves.read('auto'))?.data?.inv, parado: __ui.paused }));
    ok('avisa e diz que a partida foi salva', /partida foi salva/.test(d.t), d.t);
    ok('só há um caminho: recarregar', d.b.length === 1 && d.b[0] === 'Recarregar', d.b);
    ok('o jogo espera parado', d.parado);
    ok('o salvamento tem o que a pessoa carregava', JSON.stringify(d.s || '').includes('galho'));
    await Promise.all([p.waitForNavigation({ timeout: 60000 }), p.click('.confirma button')]);
    await p.waitForFunction(() => window.__ready, null, { timeout: 240000 });
    const v = await p.evaluate(async () => {
      await __ui.load('auto');
      for (let i = 0; i < 200 && __ui.state !== 'jogo'; i++) {
        __game.lite = true;
        __frame(1, 1 / 30);
        await new Promise((r) => setTimeout(r, 20));
      }
      const q = __game.player.ctrl.pos;
      return [__ui.state, Math.hypot(q.x + 600, q.z - 215), __game.inv.count('galho')];
    });
    ok('depois de recarregar a partida continua do mesmo ponto', v[0] === 'jogo' && v[1] < 3 && v[2] === 7, v);
    return L;
  }, { fora: true, query: '?q=0&quente&res=0.2' }],
  ['memória estável depois de muitas voltas pela ilha', async (p) => {
    const L = [], ok = (nome, c, info) => L.push({ nome, ok: !!c, info: info === undefined ? '' : JSON.stringify(info) });
    const c = await p.context().newCDPSession(p);
    await c.send('HeapProfiler.enable');
    const mede = async () => {
      await c.send('HeapProfiler.collectGarbage');
      const { usedSize } = await c.send('Runtime.getHeapUsage');
      const I = await p.evaluate(() => { const I = __game.eng.renderer.info, g = __game; return { geo: I.memory.geometries, tex: I.memory.textures, prog: I.programs.length, fis: g.phys.statics.size, corpos: g.phys.bodies.size, cena: g.scene.children.length, dom: document.querySelectorAll('*').length, blocos: g.veg.chunks.size }; });
      return { ...I, js: Math.round(usedSize / 1e5) / 10 };
    };
    const volta = () => p.evaluate(() => {
      const g = H.g;
      g.god = true;
      for (const [x, z] of [[-70, 352], [-590, 250], [-560, -190], [-190, -560], [350, -430], [560, -270], [-20, 90]]) {
        H.at(x, z, 1);
        H.until(() => !g.pois.job, 300);
        H.draw(3);
        H.run(40, 1 / 20);
        H.draw(1);
      }
    });
    const R = [];
    for (let i = 0; i < 4; i++) {
      await volta();
      R.push(await mede());
    }
    const [, , a, b] = R;
    ok('mesma quantidade de malhas, texturas e programas na 3ª e na 4ª volta', Math.abs(b.geo - a.geo) <= 6 && Math.abs(b.tex - a.tex) <= 2 && b.prog - a.prog <= 1, R.map((r) => [r.geo, r.tex, r.prog]));
    ok('física e cena não acumulam sobras', Math.abs(b.fis - a.fis) <= 3 && b.corpos - a.corpos <= 6 && Math.abs(b.cena - a.cena) <= 6 && Math.abs(b.dom - a.dom) <= 20, R.map((r) => [r.fis, r.corpos, r.cena, r.dom]));
    ok('memória do JavaScript para de crescer', b.js - a.js < 6 && b.js - R[1].js < 12, R.map((r) => r.js));
    return L;
  }, { fora: true, query: '?q=1&quente&res=0.2' }],
];
