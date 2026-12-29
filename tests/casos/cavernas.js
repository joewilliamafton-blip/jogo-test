// As cavernas: andar por todas, usar o que existe dentro e sair de volta.
// Cada caso roda dentro da página; por isso repete a pequena função que converte para o referencial da caverna.
export default [
  ['gruta da maré', async (H, g) => {
    const c = g.caveData.c_mar, W = (l) => l.map((q) => { const [X, , Z] = c.world(q[0], q[1]); return q.length > 2 ? [X, Z, c.d.y + q[2]] : [X, Z]; });
    const chao = {};
    H.on = (k, d) => { if (k === 'step') chao[d.surface] = (chao[d.surface] || 0) + 1; };
    const [a] = W([[3.2, -7]]);
    H.at(a[0], a[1], 0);
    let r = H.walk(null, W([[3.1, -3], [3.1, 5, 0.5], [2.2, 14, 0.55], [0.4, 22, 0.6], [-2.4, 30, 0.6], [-5.6, 38, 0.6]]), { tol: 0.45 });
    H.ok('entra pelo degrau seco até a praia', r.ok, r);
    H.ok('o jogo sabe que está na caverna', g.player.ctrl.inCave && g.caves.cur?.id === 'c_mar', g.caves.cur?.id);
    H.ok('o lugar entrou no mapa', H.pop(['caveIn', 'region']).some((e) => e[0] === 'caveIn'));
    r = H.walk(null, W([[-7.2, 41], [-5.2, 45.6], [-3, 49, 1.4], [3, 55, 2.0], [7.4, 61.8, 2.2], [8.6, 66, 2.2], [9.0, 67.4]]), { tol: 0.45 });
    H.ok('sobe para a câmara seca', r.ok, r);
    H.ok('passos soam em areia ou rocha', chao.sand > 10 || chao.rock > 10, chao);
    const u = H.use(/urna|Abrir|Pegar|Recolher/i);
    H.ok('algo da câmara pode ser usado', u, u || g.inter.cur?.text);
    r = H.walk(null, W([[7.4, 61.8], [3, 55], [-3, 49], [-5.2, 45.6], [-7.0, 41.2], [-7.2, 38.6]]), { tol: 0.5 });
    H.ok('volta à praia', r.ok, r);
    // Nado e mergulho até o baú afundado
    g.surv.o2 = 100;
    const [b] = W([[-15.0, 30.6]]);
    H.key('up', 1);
    let n = 0, fundo = 9;
    const p = g.player.ctrl.pos;
    while (Math.hypot(b[0] - p.x, b[1] - p.z) > 0.9 && n++ < 1500) {
      H.face(b[0], b[1]);
      H.run(1);
    }
    H.ok('nada até o meio da lagoa', g.player.ctrl.swim, { n, y: p.y, swim: g.player.ctrl.swim });
    H.key('up', 0);
    H.key('crouch', 1);
    for (n = 0; n < 240; n++) {
      H.run(1);
      fundo = Math.min(fundo, p.y);
    }
    H.ok('mergulha até perto do fundo', fundo < -2.2, fundo);
    const alvo = [g.inter.cur, g.inter.alt].filter(Boolean).map((t) => t.text);
    H.ok('o caixote afundado oferece ação', alvo.some((t) => /abrir|caixote/i.test(t)), alvo);
    H.use(/abrir|caixote/i);
    H.ok('o caixote abriu debaixo d’água', g.pois.opened.has('c_mar:fundo'), [...g.pois.opened]);
    H.key('crouch', 0);
    H.key('jump', 1);
    H.run(300);
    H.key('jump', 0);
    H.ok('volta à superfície para respirar', !g.player.ctrl.under, p.y);
  }],
  ['poço da sombra', async (H, g) => {
    const c = g.caveData.c_sombra, W = (l) => l.map((q) => { const [X, , Z] = c.world(q[0], q[1]); return q.length > 2 ? [X, Z, c.d.y + q[2]] : [X, Z]; }), k = g.player.ctrl, p = k.pos;
    g.wild.blind = true;
    H.hora(13);
    const [a] = W([[0.2, -9]]);
    H.at(a[0], a[1], 0);
    g.explore.seen.delete('c_sombra');
    for (let i = 0; i < 30; i++) H.run(20, 0.05);
    const fora = g.surv.feel;
    H.ok('lá fora o deserto do meio-dia passa do conforto', fora > 33, fora);
    let r = H.walk(null, W([[0, -4], [0, 3, 0], [0.6, 11, -0.9], [-0.4, 20, -2.8], [-4.3, 27.4, -4.4], [-11.6, 32, -5.9], [-18.4, 34.2, -7.0]]), { tol: 0.45 });
    H.ok('desce a fenda pelos degraus até o salão', r.ok, r);
    const nota = () => { g.explore.update(1); return k.inCave && g.caves.cur?.id === 'c_sombra' && g.explore.seen.has('c_sombra'); };
    H.ok('o jogo sabe onde está e registra o lugar', nota(), g.caves.cur?.id);
    for (let i = 0; i < 40; i++) H.run(20, 0.05);
    H.ok('dentro da pedra o corpo volta ao conforto', g.surv.feel < 30 && g.surv.feel > 13, { fora, dentro: g.surv.feel });
    // Água doce na escada
    r = H.walk(null, W([[-20.9, 36], [-22.3, 36]]), { tol: 0.35 });
    const [m] = W([[-28, 36]]);
    H.face(m[0], m[1]);
    H.run(5);
    g.surv.water = 20;
    g.surv.sick = 0;
    const b = H.use(/beber/i);
    H.ok('bebe na escada e a água é limpa', g.surv.water > 40 && !(g.surv.sick > 0), { texto: b, sede: g.surv.water, enjoo: g.surv.sick, r });
    H.give('cantil', 1);
    H.run(3);
    const e = H.use(/encher/i), h = g.inv.held;
    H.ok('enche o cantil com água limpa', h?.id === 'cantil' && h.w === 8 && !h.q, { texto: e, w: h?.w, q: h?.q });
    // Volta no poço, portal e sala sob o templo
    r = H.walk(null, W([[-20.9, 38.6], [-21.9, 40.6], [-23.4, 41.7], [-25.8, 42.7], [-28.6, 43.0], [-32.4, 42.3], [-34.9, 40.4], [-36.4, 39.4, -7.45], [-38.8, 40.6, -7.4], [-42.3, 42, -7.0], [-47.4, 45.3, -6.5], [-50.2, 46.6], [-51.6, 48.9], [-53.2, 51.0], [-55.9, 50.4]]), { tol: 0.45 });
    H.ok('dá a volta, passa sob o portal e chega à sala do templo', r.ok, r);
    const T = g.pois.sites.get('templo').s;
    H.ok('a sala fica mesmo debaixo do templo', Math.hypot(p.x - T.x, p.z - T.z) < 12 && T.y - p.y > 9, { longe: Math.hypot(p.x - T.x, p.z - T.z), abaixo: T.y - p.y });
    const u = H.use(/abrir|baú/i);
    H.ok('abre o baú do sol', g.pois.opened.has('c_sombra:bau'), u || [g.inter.cur?.text, g.inter.alt?.text]);
    // Queda pelo poço, ao lado do templo
    const [cx, cz] = m, H0 = g.world.heightAt(cx, cz), vazio = () => [0, 1, 2, 3, 4, 5].filter((i) => !g.phys.floor(cx + Math.cos(i * 1.05) * 1.3, H0 + 0.6, cz + Math.sin(i * 1.05) * 1.3, 8)).length;
    H.at(cx + Math.cos(0.85) * 6.2, cz + Math.sin(0.85) * 6.2, 0);
    g.caves.reset();
    H.run(60);
    g.explore.seen.delete('c_sombra');
    H.ok('em cima o poço é um buraco na areia', !k.inCave && Math.abs(p.y - g.world.heightAt(p.x, p.z)) < 0.4 && vazio() >= 4, { y: p.y, chao: g.world.heightAt(p.x, p.z), vazio: vazio(), dentro: k.inCave });
    g.surv.hp = 90;
    g.god = false;
    H.key('up', 1);
    let n = 0, top = p.y;
    while (!k.swim && n++ < 500) {
      H.face(cx, cz);
      H.run(1);
    }
    H.key('up', 0);
    H.run(40);
    H.ok('cai pelo poço e a água segura a queda', k.swim && top - p.y > 10 && g.surv.hp > 85, { queda: top - p.y, hp: g.surv.hp, swim: k.swim, n });
    H.ok('quem cai também descobre a caverna', nota(), g.caves.cur?.id);
    // Mergulho até o pote do fundo
    const L = g.pois.loot.find((q) => q.id === 'c_sombra:fundo');
    g.surv.o2 = 100;
    H.key('up', 1);
    for (n = 0; Math.hypot(L.x - p.x, L.z - p.z) > 0.7 && n < 600; n++) {
      H.face(L.x, L.z);
      H.run(1);
    }
    H.key('up', 0);
    H.key('crouch', 1);
    H.run(110);
    H.face(L.x, L.z);
    H.run(4);
    const v = H.use(/laje|abrir/i);
    H.key('crouch', 0);
    H.ok('mergulha e abre o pote do fundo', g.pois.opened.has('c_sombra:fundo'), { texto: v, y: p.y - c.d.y, alvo: [g.inter.cur?.text, g.inter.alt?.text] });
    // Sai da água pela escada
    const [s] = W([[-20.6, 36]]);
    H.key('jump', 1);
    H.run(240);
    H.key('jump', 0);
    H.key('up', 1);
    for (n = 0; Math.hypot(s[0] - p.x, s[1] - p.z) > 0.6 && n < 700; n++) {
      H.face(s[0], s[1]);
      H.run(1);
    }
    H.key('up', 0);
    H.run(20);
    H.ok('sai da água andando pela escada', !k.swim && p.y - c.d.y > -7.7, { y: p.y - c.d.y, n, swim: k.swim });
  }],
  ['gruta violeta', async (H, g) => {
    const c = g.caveData.c_violeta, W = (l) => l.map((q) => { const [X, , Z] = c.world(q[0], q[1]); return q.length > 2 ? [X, Z, c.d.y + q[2]] : [X, Z]; });
    const [a] = W([[0, -8]]), k = g.player.ctrl;
    H.at(a[0], a[1], 0);
    let r = H.walk(null, W([[0, -4], [0, 4, 0], [1.6, 12, -0.6], [-0.8, 20, -1.8], [-1.1, 28, -2.8], [-1.1, 33], [3.2, 37], [3.0, 46, -4.2], [5.4, 49.6]]), { tol: 0.45 });
    H.ok('entra até o salão, passando sob o arco', r.ok, r);
    r = H.walk(null, W([[8, 51, -4], [13, 57, -3.3], [16, 64, -2.7], [17.4, 69.4, -2.4], [17.6, 72.6]]), { tol: 0.45 });
    H.ok('chega à câmara da pedra da lua', r.ok, r);
    r = H.walk(null, W([[17.4, 69.4], [16, 64], [13, 57], [8, 51], [6.4, 48.6], [2.4, 48.8], [0.4, 53.0], [-5.6, 53.4], [-6.4, 50.2], [-9, 47.8]]), { tol: 0.5 });
    H.ok('volta e dá a volta no poço', r.ok, r);
    // Passagem baixa: em pé não entra, agachado entra
    r = H.walk(null, W([[-11.5, 48.6], [-14.5, 50], [-17.5, 52.6]]), { tol: 0.4, stall: 50 });
    H.ok('em pé a passagem baixa barra o caminho', !r.ok, r);
    H.low(1);
    r = H.walk(null, W([[-11.5, 48.6], [-14.5, 50, -3.7], [-19, 54, -3.2], [-21.6, 56.8]]), { tol: 0.4 });
    H.ok('agachado atravessa até a sala escondida', r.ok, r);
    H.low(0);
    H.ok('consegue ficar em pé lá dentro', !k.low);
    r = H.walk(null, W([[-21.6, 58.2]]), { tol: 0.5 });
    const u = H.use(/abrir|baú/i);
    H.ok('abre o baú da sala escondida', g.pois.opened.has('c_violeta:cofre'), u || [g.inter.cur?.text, g.inter.alt?.text]);
    H.low(1);
    r = H.walk(null, W([[-21.2, 56.4], [-19, 54], [-14.5, 50], [-11.5, 48.6], [-9, 47.4]]), { tol: 0.4 });
    H.low(0);
    H.ok('sai agachado de volta ao salão', r.ok, r);
    // O poço cura e aquece
    g.surv.hp = 40;
    g.surv.last = 0;
    r = H.walk(null, W([[-4.5, 43.4]]), { tol: 1.2, stall: 200 });
    H.run(60);
    const h0 = g.surv.hp;
    H.run(300);
    H.ok('o poço cicatriza', g.surv.hp - h0 > 6, { de: h0, para: g.surv.hp, banho: !!g.bath });
    H.walk(null, W([[1.0, 43.2]]), { tol: 0.5, stall: 120 });
    g.surv.water = 20;
    const b = H.use(/beber/i);
    H.ok('dá para beber a água do poço', g.surv.water > 30, { texto: b, sede: g.surv.water });
    H.ok('a água do poço não adoece', g.surv.sick <= 0, g.surv.sick);
  }],
  ['fenda do assobio', async (H, g) => {
    const c = g.caveData.c_gelo, W = (l) => l.map((q) => { const [X, , Z] = c.world(q[0], q[1]); return q.length > 2 ? [X, Z, c.d.y + q[2]] : [X, Z]; }), k = g.player.ctrl;
    const chao = {};
    H.on = (e, d) => { if (e === 'step') chao[d.surface] = (chao[d.surface] || 0) + 1; };
    const [a] = W([[0, -8]]);
    H.at(a[0], a[1], 0);
    let r = H.walk(null, W([[0, -4], [0, 3], [-1.6, 11, 0.4], [1.2, 19, 0.9], [0, 27, 1.2], [2, 33], [3, 37]]), { tol: 0.45 });
    H.ok('atravessa a fenda estreita', r.ok, r);
    // Gelo escorrega
    H.walk(null, W([[3, 41]]), { tol: 0.5 });
    const p = k.pos, x0 = p.x, z0 = p.z, sup = k.surface;
    H.run(60);
    const desl = Math.hypot(p.x - x0, p.z - z0);
    H.ok('pisa em gelo no lago congelado', sup === 'ice', { sup, chao });
    H.ok('escorrega ao parar no gelo', desl > 0.5, desl);
    r = H.walk(null, W([[4.4, 43.2]]), { tol: 0.5 });
    H.run(40);
    g.inv.s.fill(null);
    H.use(/gelo|caixote/i);
    H.ok('sem picareta o caixote não sai do gelo', !g.pois.opened.has('c_gelo:gelo'));
    H.give('picaretaF');
    H.walk(null, W([[5.0, 43.5]]), { tol: 0.35, stall: 40 });
    { const [q] = W([[6.3, 44.2]]); H.face(q[0], q[1]); H.run(60); }
    H.use(/gelo|caixote/i, 500);
    H.ok('com picareta de ferro o gelo quebra', g.pois.opened.has('c_gelo:gelo'), [g.inter.cur?.text, g.inter.alt?.text]);
    r = H.walk(null, W([[8.6, 45.2], [10, 46], [15.5, 52, 2.2], [17.5, 60, 3.6], [13, 67, 4.2], [9.4, 69.4], [7.9, 70.3]]), { tol: 0.45 });
    H.ok('sobe até o acampamento da câmara alta', r.ok, r);
    // Fogueira fixa: acender e aquecer
    g.surv.body = -40;
    H.give('galho', 8, false);
    H.give('folhas', 6, false);
    H.give('madeira', 4, false);
    const f = [...g.build.list || []].find((b) => b.k === 'fogueira' && b.cave);
    H.ok('a fogueira do acampamento existe e está no chão', f && Math.abs(f.y - (c.floorAt(f.x, f.z) ?? 99)) < 0.3, f && { y: f.y, chao: c.floorAt(f.x, f.z) });
    const vistos = [];
    for (let i = 0; i < 4 && !f?.on; i++) {
      H.face(f.x, f.z);
      H.run(6);
      vistos.push([g.inter.cur?.text, g.inter.alt?.text].join('/'));
      H.use(/acender|lenha|abastecer|alimentar|colocar/i, 400);
    }
    H.ok('dá para acender a fogueira', f && (f.on || f.fuel > 0), { vistos, on: f?.on, fuel: f?.fuel });
    const b0 = g.surv.body;
    H.run(1500);
    H.ok('perto do fogo o corpo esquenta', g.surv.body > b0, { antes: b0, depois: g.surv.body, t: g.surv.temp });
  }],
  ['garganta de fogo', async (H, g) => {
    const c = g.caveData.c_fogo, W = (l) => l.map((q) => { const [X, , Z] = c.world(q[0], q[1]); return q.length > 2 ? [X, Z, c.d.y + q[2]] : [X, Z]; }), k = g.player.ctrl;
    const [a] = W([[0.4, -8]]);
    H.at(a[0], a[1], 0);
    let r = H.walk(null, W([[0.4, -4], [0.4, 4], [0.4, 12, -1], [3, 20, -2.4], [1.6, 28, -3.6], [0, 35, -4.2], [-1.2, 40]]), { tol: 0.45 });
    H.ok('desce até a beira da lava', r.ok, r);
    H.run(120);
    g.surv.hp = 100;
    r = H.walk(null, W([[-1.2, 44.2], [-1.2, 48]]), { tol: 0.35 });
    H.ok('cruza a ponte de pedra sem se queimar', r.ok && g.surv.hp > 99, { r, hp: g.surv.hp });
    const f = [...g.build.list].filter((b) => b.cave && b.fixed).map((b) => b.k);
    H.ok('forno e bancada estão no lugar', f.includes('forno') && f.includes('bancada'), f);
    r = H.walk(null, W([[-2.4, 50.4]]), { tol: 0.4 });
    H.run(10);
    H.ok('a bancada abre a criação', [g.inter.cur, g.inter.alt].some((t) => t && /bancada|criar|usar/i.test(t.text)), [g.inter.cur?.text, g.inter.alt?.text]);
    r = H.walk(null, W([[1.4, 51.6], [5.5, 59, -3.7], [8, 66, -3.2], [6.2, 71.6], [6.2, 74]]), { tol: 0.45 });
    H.ok('chega à pedra da chama', r.ok, r);
    r = H.walk(null, W([[6.2, 71.6], [8, 66], [5.5, 59], [1.4, 51.6], [-1.2, 48]]), { tol: 0.5 });
    H.ok('volta ao salão', r.ok, r);
    // Cair na lava machuca
    g.surv.hp = 100;
    H.pop();
    H.walk(null, W([[-5.4, 43.6]]), { tol: 0.4, stall: 30 });
    H.run(60);
    const dano = H.pop(['hurt']);
    H.ok('a lava queima', g.surv.hp < 90 && dano.some((e) => e[1].cause === 'lava'), { hp: g.surv.hp, dano: dano.slice(0, 2) });
  }],
  ['construir e salvar lá dentro', async (H, g) => {
    const c = g.caveData.c_violeta, W = (x, z) => { const [X, , Z] = c.world(x, z); return [X, Z]; }, k = g.player.ctrl, S = __save;
    const [x, z] = W(2.2, 38.4);
    g.goto(x, z, 0, c.floorAt(x, z));
    g.caves.sync(x, c.floorAt(x, z), z);
    H.run(40);
    H.ok('começa dentro da caverna', k.inCave);
    H.give('galho', 12, false);
    H.give('pedra', 12, false);
    H.give('fibra', 12, false);
    g.build.start('fogueira');
    H.run(20);
    const m = g.build.mode, porque = m && { ok: m.ok, why: g.build.check(m), y: m.y };
    g.build.confirm();
    H.until(() => g.build.list.some((b) => b.k === 'fogueira' && !b.fixed), 600);
    H.run(120);
    const f = g.build.list.find((b) => b.k === 'fogueira' && !b.fixed);
    H.ok('a fogueira foi construída no piso da caverna', f && f.cave === 1 && Math.abs(f.y - c.floorAt(f.x, f.z)) < 0.25, f ? { y: f.y, chao: c.floorAt(f.x, f.z), cave: f.cave } : { porque, falta: [...(H.pop(['buildDeny', 'toast']))] });
    if (!f) return;
    const antes = [...f.M.elements], d = JSON.parse(JSON.stringify(S.collect(g)));
    // Sai para longe, carrega e confere se volta igual
    H.at(-82, 318, 0);
    H.ok('fora da caverna o jogo sabe disso', !k.inCave);
    S.restore(g, d);
    H.run(60);
    const p = k.pos, q = g.build.list.find((b) => b.k === 'fogueira' && !b.fixed);
    H.ok('carregar devolve o personagem para dentro', k.inCave && Math.hypot(p.x - x, p.z - z) < 1.5 && Math.abs(p.y - c.floorAt(p.x, p.z)) < 0.4, { x: p.x - x, z: p.z - z, y: p.y, dentro: k.inCave });
    H.ok('a fogueira volta no mesmo lugar', q && q.cave && Math.hypot(q.x - f.x, q.y - f.y, q.z - f.z) < 0.02, q && [q.x - f.x, q.y - f.y, q.z - f.z]);
    const dif = q ? Math.max(...[...q.M.elements].map((v, i) => Math.abs(v - antes[i]))) : 9;
    H.ok('com a mesma inclinação', antes.length === 16 && dif < 0.02, { maiorDiferenca: dif, eixoY: antes.slice(4, 7) });
  }],
  ['minério e goteiras', async (H, g) => {
    const c = g.caveData.c_violeta, k = g.player.ctrl, [x, , z] = c.world(7.6, 45.6);
    g.goto(x, z, 0, c.floorAt(x, z));
    g.caves.sync(x, c.floorAt(x, z), z);
    H.run(40);
    let alvo = null;
    g.veg.rocksNear(x, z, 6, (i) => { if (g.veg.rcv[i] && (!alvo || Math.hypot(g.veg.rx[i] - x, g.veg.rz[i] - z) < alvo.d)) alvo = { i, x: g.veg.rx[i], y: g.veg.ry[i], z: g.veg.rz[i], d: Math.hypot(g.veg.rx[i] - x, g.veg.rz[i] - z) }; });
    H.ok('há minério perto', alvo, alvo);
    H.give('picaretaF');
    H.pop();
    const l = Math.hypot(alvo.x - k.pos.x, alvo.z - k.pos.z), t = 1 - 1.35 / l;
    H.walk(null, [[k.pos.x + (alvo.x - k.pos.x) * t, k.pos.z + (alvo.z - k.pos.z) * t]], { tol: 0.35, stall: 50 });
    const n0 = g.inv.count('cristal');
    for (let i = 0; i < 14 && !H.ev.some((e) => e[0] === 'rockBreak'); i++) {
      H.face(alvo.x, alvo.z);
      H.key('attack', 1);
      H.run(3);
      H.key('attack', 0);
      H.until(() => !g.busy, 200);
      H.run(4);
    }
    H.run(120);
    const ev = H.pop();
    H.ok('a picareta tira lascas do cristal', ev.some((e) => e[0] === 'mine'), ev.map((e) => e[0]).slice(0, 12));
    H.ok('a pedra acaba quebrando', ev.some((e) => e[0] === 'rockBreak'));
    H.until(() => { H.use(/pegar|recolher/i, 60); return g.inv.count('cristal') > n0; }, 6);
    H.ok('sobra cristal para recolher', g.inv.count('cristal') > n0 || g.drops.list.size > 0, { mochila: g.inv.count('cristal') - n0, chao: g.drops.list.size });
    H.pop();
    for (let i = 0; i < 60; i++) __run(1, 0.08);
    const got = H.pop(['drip']);
    H.ok('as goteiras pingam', got.length > 0, got.length);
  }],
];
