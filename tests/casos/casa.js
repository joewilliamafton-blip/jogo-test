// Casa por peças: encaixe, apoio, portas, escada, reforço, desabamento, chuva por cima, bichos e salvamento.
export default [
  ['obra completa pelos comandos do jogador', async (H, g) => {
    const C = g.build.casa;
    H.canteiro();
    g.build.start('piso', 'madeira');
    H.olha(g.player.ctrl.pos.x, g.player.ctrl.pos.y, g.player.ctrl.pos.z - 2.6);
    const m = g.build.mode, tab = g.inv.count('tabua');
    H.ok('a prévia do primeiro piso aceita o lugar', m.ok && m.livre, m.why);
    H.pop();
    H.tap('attack');
    H.run(62);
    const b = C.bases[0];
    H.ok('piso colocado: uma casa, uma peça, 5 tábuas a menos', C.bases.length === 1 && C.n === 1 && g.inv.count('tabua') === tab - 5, [C.bases.length, C.n, g.inv.count('tabua')]);
    H.ok('o jogo avisa que construiu', H.pop(['built']).length === 1);
    let r = H.peca(b, 'piso', 0, 1, 0);
    H.ok('segundo piso encaixa no primeiro', r.certo && r.novas === 1, r);
    H.at(b.x, b.z, 0, b.y + 0.05);
    H.perto('dá para ficar em pé no piso', g.player.ctrl.pos.y - b.y, 0.02, 0.05);
    const lista = [['parede', 0, 0, 0, 0], ['janela', 0, 0, 0, 1], ['parede', 1, 0, 0, 1], ['parede', 0, 1, 0, 1], ['janela', 1, 1, 0, 1], ['porta', 0, 2, 0, 0]];
    for (const [k, i, j, n, d] of lista) {
      if (j === 1 || j === 2) H.at(H.naCasa(b, 0, 0, 1.4).x, H.naCasa(b, 0, 0, 1.4).z, 0, b.y + 0.05);
      r = H.peca(b, k, i, j, n, d);
      H.ok(`${k} na borda ${i},${j},${d}`, r.certo && r.novas === 1, r);
    }
    H.at(b.x, b.z, 0, b.y + 0.05);
    r = H.peca(b, 'telhado', 0, 0, 2);
    H.ok('telhado em cima das paredes', r.certo && r.novas === 1, r);
    H.at(H.naCasa(b, 0, 0, 2.2).x, H.naCasa(b, 0, 0, 2.2).z, 0, b.y + 0.05);
    r = H.peca(b, 'telhado', 0, 1, 2);
    H.ok('telhado do outro lado', r.certo && r.novas === 1, r);
    const R = [...b.L].filter((p) => p.k === 'telhado').map((p) => p.q & 3);
    H.ok('as duas águas sobem para o meio da casa', R.includes(2) && R.includes(0), R);
    H.run(30);
    H.ok('dentro da casa o jogador está abrigado', g.surv.shelter, g.surv.shelter);
    H.ok('ninguém ficou sem apoio', [...b.L].every((p) => p.v < Infinity));
    H.tap('build');
    H.ok('sair do modo de construção', !g.build.mode);
  }],
  ['posições: em pé, de lado e deitada', async (H, g) => {
    const C = g.build.casa, P = H.canteiro();
    const b = C.base(P.x, P.y + 0.3, P.z, 0);
    for (let j = 0; j < 2; j++) C.poe(b, { k: 'piso', t: 'madeira', i: 0, j, n: 0 });
    C.muda(b, true);
    g.phys.refresh();
    H.at(b.x, b.z + 1.2, 0, b.y + 0.05);
    g.build.start('parede', 'madeira');
    const v = [];
    for (let i = 0; i < 3; i++) {
      v.push(C.pose());
      H.tap('use');
    }
    H.ok('três posições na parede', v.join() === 'Em pé,De lado,Deitada' && C.pose() === 'Em pé', v);
    C.vira();
    let r = H.peca(b, 'parede', 0, 0, 0, 0);
    H.ok('parede de lado colocada', r.novas === 1 && [...b.L].some((p) => p.k === 'parede' && p.o === 1), r);
    C.vira();
    H.ok('deitada vira piso ou laje', C.pose() === 'Deitada');
    H.olha(b.x + 2.4, b.y, b.z);
    const a = C.n;
    g.build.confirm();
    H.run(62);
    const q = [...b.L].at(-1);
    H.ok('parede deitada ocupa uma vaga de piso', C.n === a + 1 && q.o === 2 && b.S.get(`f${q.i},${q.j},${q.n}`) === q, [C.n - a, q.k, q.o]);
    H.perto('e serve de chão', C.piso(q.w.x, q.w.z, b.y + 0.3) ?? -9, b.y, 0.01);
    C.escolhe('pilar');
    H.tap('use');
    H.ok('pilar deitado é viga', C.peca === 'viga', C.peca);
  }],
  ['apoio, vão de cada material e desabamento', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(12), vao = {};
    // Fileira de pisos no andar de cima, saindo de uma parede: conta quantos cada material aguenta
    for (const [t, n] of [['palha', 1], ['bambu', 2], ['madeira', 2], ['pedra', 1], ['ferro', 4]]) {
      const b = C.base(P.x, P.y + 0.3, P.z, 0);
      C.poe(b, { k: 'piso', t, i: 0, j: 0, n: 0 });
      C.poe(b, { k: 'parede', t, i: 0, j: 0, n: 0, d: 1 });
      let k = 0;
      for (; k < 9; k++) {
        const p = { k: 'piso', t, i: k, j: 0, n: 2, d: 0, q: 0, o: 0 };
        C.firma(b);
        if (C.vao(b, p) > { palha: 1, bambu: 2, madeira: 2, pedra: 1, ferro: 4 }[t]) break;
        C.poe(b, p);
      }
      vao[t] = k;
      H.ok(`${t}: ${n + 1} pisos a partir da parede`, k === n + 1, k);
      C.apaga(b);
    }
    H.ok('apagar a casa some com tudo', C.n === 0 && C.bases.length === 0, [C.n, C.bases.length]);
    // Tirar as paredes derruba o telhado
    const b = H.pronta(P.x - 2.4, P.z - 1.2, 'madeira');
    H.run(5);
    const total = C.n;
    H.pop();
    for (const p of [...b.L].filter((q) => ['parede', 'janela', 'porta'].includes(q.k))) if (b.L.has(p)) C.tira(p, 0);
    H.ok('sem paredes, telhado e empena caem', ![...b.L].some((p) => p.k === 'telhado' || p.k === 'empena'), [total, C.n]);
    H.ok('o piso fica', [...b.L].filter((p) => p.k === 'piso').length === 6);
    H.ok('aviso de desabamento', H.pop(['collapse']).length > 0);
    H.ok('peças caindo na tela', C.caem.length > 0, C.caem.length);
    H.run(400);
    H.ok('e somem depois de cair', C.caem.length === 0, C.caem.length);
    H.ok('sobrou material no chão', g.drops.list.size > 0, g.drops.list.size);
  }],
  ['porta abre, fecha e barra a passagem', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = H.pronta(P.x - 2.4, P.z - 1.2, 'madeira'), q = [...C.portas][0];
    const fora = H.naCasa(b, 2.4, 0, 6.2), dentro = H.naCasa(b, 2.4, 0, 1.6), anda = () => {
      H.at(fora.x, fora.z, 0);
      H.key('up', 1);
      g.player.cam.yaw = 0;
      H.run(170);
      H.key('up', 0);
      return g.player.ctrl.pos.z;
    };
    H.ok('a parede com porta já vem com a folha', !!q);
    H.ok('fechada, não passa', anda() > H.naCasa(b, 0, 0, 3.7).z, +(g.player.ctrl.pos.z - b.z).toFixed(2));
    H.run(20);
    H.ok('o aviso é abrir a porta', g.inter.cur?.text === 'Abrir a porta', g.inter.cur?.text);
    H.pop();
    H.tap('interact');
    H.run(60);
    H.ok('abriu, com som', q.a !== 0 && H.pop(['porta']).length === 1, q.a);
    H.ok('aberta, passa', anda() < dentro.z + 1.2, +(g.player.ctrl.pos.z - b.z).toFixed(2));
    H.at(H.naCasa(b, 2.4, 0, 2.2).x, H.naCasa(b, 2.4, 0, 2.2).z, Math.PI, b.y + 0.05);
    g.player.cam.yaw = Math.PI;
    H.run(20);
    H.ok('de dentro o aviso é fechar', g.inter.cur?.text === 'Fechar a porta', g.inter.cur?.text);
    H.tap('interact');
    H.run(60);
    H.ok('fechou de novo', q.a === 0 && !q.mexe);
  }],
  ['escada leva ao segundo andar', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = H.pronta(P.x - 2.4, P.z - 1.2, 'madeira', 1);
    H.ok('dois andares de pé', [...b.L].every((p) => p.v < Infinity) && C.n > 30, C.n);
    // A escada da célula 0,0 sobe para o lado -x: entra-se pelo lado +x
    const pe = H.naCasa(b, 1.7, 0, 0);
    H.at(pe.x, pe.z, 0, b.y + 0.05);
    H.perto('começa no térreo', g.player.ctrl.pos.y - b.y, 0.02, 0.06);
    const esc = [...b.L].find((p) => p.k === 'escada'), q = esc.q & 3;
    H.ok('a escada sobe para dentro da casa', q === 1 || q === 3, q);
    const s = q === 1 ? -1 : 1, a = H.naCasa(b, -s * 1.75, 0, 0), z = H.naCasa(b, s * 1.02, 0, 0);
    if (s > 0) H.at(a.x, a.z, 0, b.y + 0.05);
    const r = H.walk(null, [[z.x, z.z]], { tol: 0.25, stall: 90 });
    H.ok('chega ao topo da escada', g.player.ctrl.pos.y - b.y > 2.1, [r, +(g.player.ctrl.pos.y - b.y).toFixed(2)]);
  }],
  ['reforçar, consertar e desmontar com o martelo', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = C.base(P.x, P.y + 0.3, P.z, 0);
    C.poe(b, { k: 'piso', t: 'palha', i: 0, j: 0, n: 0 });
    const w = C.poe(b, { k: 'parede', t: 'palha', i: 0, j: 0, n: 0, d: 0 });
    C.muda(b, true);
    g.phys.refresh();
    H.at(b.x, b.z + 0.6, 0, b.y + 0.05);
    g.build.start('parede', 'bambu');
    H.tap('slot5');
    const m = g.build.mode;
    H.ok('ferramenta de reforço ligada', m.tool === 'reforca', m.tool);
    H.olha(w.w.x, b.y + 1.1, w.w.z);
    H.ok('a parede acende como alvo', m.alvo === w && m.ok, m.why);
    const bam = g.inv.count('bambu');
    H.tap('attack');
    H.run(62);
    H.ok('palha virou bambu no mesmo lugar', w.t === 'bambu' && w.hp === 180 && b.L.has(w), [w.t, w.hp]);
    H.ok('gastou o bambu', g.inv.count('bambu') === bam - 5, bam - g.inv.count('bambu'));
    C.material('ferro');
    H.run(20);
    H.tap('attack');
    H.run(62);
    H.ok('bambu virou ferro', w.t === 'ferro' && w.hp === 1400, [w.t, w.hp]);
    C.material('madeira');
    H.run(20);
    H.ok('não troca por material mais fraco', !m.ok && /mais forte/.test(m.why || ''), m.why);
    C.fere(w, 700);
    H.run(20);
    H.ok('machucada, a mesma ferramenta conserta', m.ok && /Consertar/.test(m.acao.text), m.acao?.text);
    H.tap('attack');
    H.run(62);
    H.ok('consertada', w.hp === 1400, w.hp);
    const d = g.inv.s.find((s) => s?.id === 'martelo').d;
    H.ok('o martelo gasta', d < 200, d);
    H.tap('drop');
    H.run(20);
    H.ok('ferramenta de desmontar', m.tool === 'desmonta' && m.alvo === w, [m.tool, m.why]);
    g.drops.clear?.();
    const n = g.drops.list.size;
    H.tap('attack');
    H.run(62);
    H.ok('desmontada, devolve parte', !b.L.has(w) && g.drops.list.size > n, g.drops.list.size - n);
    g.inv.s[g.inv.s.findIndex((s) => s?.id === 'martelo')] = null;
    H.olha(b.x, b.y, b.z - 0.4);
    H.pop();
    H.tap('attack');
    H.run(10);
    const e = H.pop(['buildDeny'])[0]?.[1];
    H.ok('sem martelo não desmonta', /martelo/.test(e?.why || ''), [e?.why, m.alvo?.k]);
  }],
  ['chuva, sombra, fogo e móveis dentro da casa', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = H.pronta(P.x - 2.4, P.z - 1.2, 'madeira'), c = H.naCasa(b, 2.4, 0, 1.2);
    H.at(c.x, c.z, 0, b.y + 0.05);
    g.weather.load({ kind: 'tempestade', left: 5, wet: 0 });
    H.run(400);
    H.ok('abrigado da tempestade', g.surv.shelter && g.seco > 1, [g.surv.shelter, g.seco]);
    const wet = g.player.wet.y;
    H.run(300);
    H.ok('não se molha dentro', g.player.wet.y <= wet + 0.01, [wet, g.player.wet.y]);
    H.ok('a casa escurece por dentro, sem ficar preta', C.teto(c.x, b.y + 1, c.z)?.dark > 0.15 && C.teto(c.x, b.y + 1, c.z)?.dark < 0.95, C.teto(c.x, b.y + 1, c.z)?.dark);
    H.ok('fora da casa não há teto', !C.teto(c.x + 12, b.y + 1, c.z));
    // Bancada em cima do piso, fogueira recusada em piso de madeira
    H.at(H.naCasa(b, 4.4, 0, 1.2).x, c.z, 0, b.y + 0.05);
    g.build.start('bancada');
    g.player.cam.yaw = Math.PI / 2;
    g.player.cam.pitch = -0.7;
    H.run(40);
    H.ok('bancada cabe no piso', g.build.mode.ok, g.build.mode.why);
    H.perto('na altura do piso', g.build.mode.y - b.y, 0, 0.02);
    g.build.confirm();
    H.run(150);
    H.ok('bancada construída dentro', g.build.list.some((q) => q.k === 'bancada' && !q.fixed && Math.abs(q.y - b.y) < 0.03));
    g.build.start('fogueira');
    H.run(30);
    H.ok('fogueira não pode em piso de madeira', !g.build.mode.ok && /queima/.test(g.build.mode.why), g.build.mode.why);
    g.build.cancel(true);
    const q = g.build.list.find((k) => k.k === 'bancada' && !k.fixed);
    for (const p of [...b.L]) if (p.k === 'piso') C.tira(p, 0);
    H.ok('sem piso, a bancada não fica no ar', !g.build.list.includes(q));
  }],
  ['árvore, bicho e tempestade estragam a casa', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = H.pronta(P.x - 2.4, P.z - 1.2, 'palha'), soma = () => [...b.L].reduce((a, p) => a + p.hp, 0), a = soma();
    __bus.emit('treeImpact', { x: b.x + 2.4, y: b.y + 2, z: b.z + 1.2, e: 1, big: true });
    H.ok('tronco em cima machuca as peças de perto', soma() < a, [a, soma()]);
    C.apaga(b);
    const f = H.pronta(P.x - 2.4, P.z - 1.2, 'ferro'), s0 = [...f.L].reduce((v, p) => v + p.hp, 0);
    __bus.emit('treeImpact', { x: f.x + 2.4, y: f.y + 2, z: f.z + 1.2, e: 1, big: true });
    H.ok('o ferro aguenta de pé', f.L.size > 20, [f.L.size, s0]);
    C.apaga(f);
    // Tempestade forte gasta palha, não gasta pedra
    const p1 = H.pronta(P.x - 2.4, P.z - 1.2, 'palha'), p2 = H.pronta(P.x - 2.4, P.z + 9, 'pedra'), h1 = [...p1.L].reduce((v, p) => v + p.hp, 0), h2 = [...p2.L].reduce((v, p) => v + p.hp, 0);
    g.weather.load({ kind: 'tempestade', left: 9, wet: 1 });
    H.run(500);
    for (let i = 0; i < 40; i++) C.update(1 / 60, 0.1);
    const d1 = h1 - [...p1.L].reduce((v, p) => v + p.hp, 0), d2 = h2 - [...p2.L].reduce((v, p) => v + p.hp, 0);
    H.ok('a tempestade desgasta a palha', d1 > 0, d1);
    H.ok('e não a pedra', d2 === 0, d2);
  }],
  ['salvar e carregar a casa', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(), b = H.pronta(P.x - 2.4, P.z - 1.2, 'bambu', 1, 0.6), q = [...C.portas][0];
    C.abre(q);
    C.fere([...b.L].find((p) => p.k === 'janela'), 60);
    H.run(60);
    const J = JSON.parse(JSON.stringify(__save.collect(g))), a = JSON.stringify(C.save()), n = C.n;
    H.ok('o salvamento guarda as peças', J.bu.h?.[0]?.[4]?.length === n, J.bu.h?.[0]?.[4]?.length);
    H.ok('e é pequeno', JSON.stringify(J.bu.h).length < n * 40, JSON.stringify(J.bu.h).length);
    __save.restore(g, null);
    H.run(5);
    H.ok('jogo novo não tem casa', C.n === 0 && C.bases.length === 0);
    __save.restore(g, J);
    H.run(5);
    H.ok('volta igual', JSON.stringify(C.save()) === a, [C.n, n]);
    H.ok('com a porta aberta', [...C.portas][0]?.a !== 0);
    H.ok('e com colisão', !!g.phys.cast(b.x, b.y + 12, b.z, 0, -1, 0, 20, 0xffffffff)?.info);
    delete J.bu.h;
    __save.restore(g, J);
    H.run(5);
    H.ok('salvamento antigo, sem casa, carrega', C.n === 0 && !g.dead);
  }],
  ['casa grande não pesa nem vaza memória', async (H, g) => {
    const C = g.build.casa, P = H.canteiro(10), info = g.eng.renderer.info;
    H.draw(4);
    const g0 = info.memory.geometries, c0 = info.render.calls;
    const L = [];
    for (let i = 0; i < 3; i++) L.push(H.pronta(P.x - 9 + i * 9, P.z - 6, ['madeira', 'pedra', 'ferro'][i], 1));
    H.draw(6);
    const c1 = info.render.calls, n = C.n;
    H.ok('mais de cem peças em poucos desenhos', n > 100 && c1 - c0 < 60, [n, c1 - c0]);
    for (const b of L) C.apaga(b);
    H.draw(6);
    H.ok('a memória volta', info.memory.geometries <= g0 + 14, [g0, info.memory.geometries]);
  }],
];
