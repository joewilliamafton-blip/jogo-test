// Subir em árvores: agarrar, trepar, dar a volta, cansar, colher no alto e voltar ao chão.
export default [
  ['subir pelo tronco: agarra, sobe, dá a volta, desce e solta', async (H, g) => {
    const T = g.trepa, c = g.player.ctrl, v = g.veg, t = 12711, e = {};
    H.low();
    g.wild.blind = true;
    T.eixo(t, v.ty[t] + 1, e);
    H.at(e.x, e.z + e.r + 0.62, Math.PI);
    H.run(15);
    H.pop();
    H.key('up', 1);
    H.run(8);
    H.tap('jump');
    H.run(50);
    H.ok('pular contra o tronco agarra nele', !!T.S && c.trepa === T.S, T.S?.kind);
    H.run(110);
    const y1 = c.pos.y - v.ty[t];
    H.ok('e sobe para a frente', y1 > 1.3, y1.toFixed(2));
    H.ok('cada pegada tem som', H.pop(['agarra']).length >= 3);
    // A mão que apoia fica na casca: nem dentro da madeira, nem longe dela
    const R = g.player.anim.rig, M = g.player.anim.rootM, p = new c.pos.constructor();
    let perto = 9, dentro = 9;
    for (let i = 0; i < 24; i++) {
      H.run(4);
      const l = ['mdaL', 'mdaR'].map((n) => {
        p.copy(R.gp[R.id[n]]).applyMatrix4(M);
        T.eixo(t, p.y, e);
        return Math.hypot(p.x - e.x, p.z - e.z) - T.pele(t, Math.atan2(p.x - e.x, p.z - e.z), p.y);
      });
      dentro = Math.min(dentro, ...l);
      perto = Math.min(perto, Math.max(0, Math.min(...l)));
    }
    H.ok('a mão encosta na casca sem entrar nela', dentro > -0.002 && perto < 0.045, [dentro, perto].map((q) => q.toFixed(3)));
    H.ok('salvar lá em cima guarda o lugar do chão', Math.abs(__save.collect(g).p.y - v.ty[t]) < 0.6, __save.collect(g).p.y);
    H.key('up', 0);
    H.key('down', 1);
    H.run(45);
    H.key('down', 0);
    const a0 = T.S.a;
    H.key('right', 1);
    H.run(60);
    H.key('right', 0);
    H.ok('para o lado, dá a volta no tronco', Math.abs(T.S.a - a0) > 0.25, T.S.a - a0);
    const y2 = c.pos.y;
    g.surv.st = 0.2;
    H.key('up', 1);
    H.run(40);
    H.key('up', 0);
    H.ok('sem fôlego, escorrega', !T.S || c.pos.y < y2 - 0.15, [y2, c.pos.y]);
    H.tap('interact');
    H.run(90);
    H.ok('soltar devolve ao chão, de pé', !T.S && !c.trepa && c.grounded && Math.abs(c.pos.y - v.ty[t]) < 1, c.pos.y - v.ty[t]);
  }],
  ['coqueiro: fruta no alto e predador que não alcança', async (H, g) => {
    const T = g.trepa, v = g.veg, t = 17830, e = {};
    T.eixo(t, v.ty[t] + 1, e);
    H.at(e.x, e.z + e.r + 0.5, Math.PI);
    H.run(10);
    g.inv.s.fill(null);
    T.sobe(t);
    H.key('up', 1);
    H.until(() => ((g.surv.st = 100), T.S && T.S.y > T.S.top - 0.1), 1200);
    H.key('up', 0);
    H.ok('chega à copa', T.S?.y > T.S?.top - 0.2, T.S && T.S.top - T.S.y);
    H.ok('a copa oferece o coco', T.extra?.item === 'coco', T.extra?.text);
    H.tap('use');
    H.run(20);
    H.ok('e ele vai para a mochila', g.inv.count('coco') >= 2 && !T.extra, g.inv.count('coco'));
    const hp = g.surv.hp;
    H.traz('onca', 4, 0, { sozinho: true });
    for (let i = 0; i < 12; i++) H.run(40), g.surv.st = 100;
    H.ok('a onça embaixo não machuca quem está no alto', g.surv.hp >= hp - 1 && !!T.S, [hp, g.surv.hp]);
  }],
  ['árvore que não dá para subir explica por quê', async (H, g) => {
    const T = g.trepa, v = g.veg, acha = (id, s = 0.9) => {
      for (let i = 0; i < v.tk.length; i++) if (!v.tst[i] && g.trees.sp(i).id === id && v.ts[i] > s && v.ts[i] < s + 0.15) return i;
    };
    const diz = (id, s) => T.recusa(acha(id, s), v.ty[acha(id, s)]);
    H.ok('samaúma é grossa demais', /grosso/.test(diz('samauma')), diz('samauma'));
    H.ok('bananeira é mole', /mole/.test(diz('bananeira', 0.7)), diz('bananeira', 0.7));
    H.ok('queimada está oca', /oco/.test(diz('carbonizada', 0.7)), diz('carbonizada', 0.7));
    for (const id of ['ipe', 'jatoba', 'coqueiro', 'pinheiro', 'figueira']) H.ok(`${id} aceita`, diz(id) === null, diz(id));
  }],
  ['casa na árvore: plataforma no tronco, alçapão, dois andares, salvar e cair', async (H, g) => {
    const A = g.alto, v = g.veg, c = g.player.ctrl, t = 12714, C = g.build.casa;
    H.low();
    g.wild.blind = true;
    H.hora(10);
    H.ok('árvore fraca explica o que procurar', (() => {
      const e = g.trepa.eixo(12712, v.ty[12712] + 1, { x: 0, z: 0, r: 0 });
      H.at(e.x, e.z + 2, Math.PI);
      H.run(5);
      g.build.start('plataforma', 'madeira');
      H.run(10);
      const w = g.build.mode.why;
      g.build.cancel();
      return /Procure|Chegue/.test(w);
    })());
    const r = H.naArvore('plataforma', t, { ang: 0.4, alt: 2.4 }), b = r.b;
    H.ok('a plataforma sobe no tronco', r.ok && b?.L.size === 4 && b.arv === t + 1, r.why);
    const Y = b.y + b.an * 1.2, al = A.alcapoes(t)[0], e = g.trepa.eixo(t, v.ty[t] + 1.2, { x: 0, z: 0, r: 0 });
    H.ok('a árvore da casa fica firme, com tronco exato', v.quieta.has(t) && !!g.phys.fino(t)?.length);
    H.ok('tem alçapão e mãos francesas', !!al && A.escoras(b).some((q) => q.k === 'escora'));
    // Do lado errado: a pessoa dá a volta sozinha até o alçapão
    H.at(e.x + Math.sin(al.a + 2.4) * (e.r + 0.6), e.z + Math.cos(al.a + 2.4) * (e.r + 0.6), al.a + 2.4 + Math.PI);
    H.run(15);
    g.trepa.sobe(t);
    H.sobe();
    H.ok('sobe pelo tronco e sai em pé pelo alçapão', c.grounded && Math.abs(c.pos.y - Y) < 0.08 && !g.trepa.S, [c.pos.y, Y]);
    H.until(() => !al.q.a, 200);
    H.run(40);
    H.ok('a tampa se fecha e segura a pessoa', !al.q.a && C.piso(al.q.pw.x, al.q.pw.z, Y + 0.3) !== null, al.q.a);
    // Outro andar na mesma árvore
    const r2 = H.naArvore('plataforma', t, { ang: 0.4, alt: 4.8 }), N = new Set([...b.L].map((p) => p.n));
    H.ok('segundo andar entra na malha do primeiro', r2.ok && b.L.size === 8 && N.size === 2 && C.bases.filter((q) => q.arv === t + 1).length === 1, r2.why);
    const a2 = A.alcapoes(t).sort((p, q) => q.Y - p.Y)[0], e2 = g.trepa.eixo(t, Y + 1, { x: 0, z: 0, r: 0 });
    H.at(e2.x + Math.sin(a2.a + 2) * 1, e2.z + Math.cos(a2.a + 2) * 1, a2.a + 2 + Math.PI, Y);
    H.run(20);
    g.inter.scan();
    H.run(6);
    H.ok('do primeiro andar se sobe ao segundo', g.inter.cur?.text === 'Subir para o outro andar', g.inter.cur?.text);
    g.inter.press('cur');
    H.run(5);
    H.sobe();
    H.ok('e se chega nele', Math.abs(c.pos.y - a2.Y) < 0.08, [c.pos.y, a2.Y]);
    g.inter.scan();
    H.run(8);
    g.inter.press('cur');
    H.run(60);
    H.ok('descer pelo alçapão agarra no tronco', !!g.trepa.S && c.pos.y < a2.Y - 0.5, [g.inter.cur?.text, c.pos.y]);
    g.trepa.larga();
    // Salvar e voltar
    const d = JSON.parse(JSON.stringify(__save.collect(g)));
    __save.restore(g, d);
    H.run(60);
    const q = A.baseDe(t);
    H.ok('salvar guarda a casa presa na árvore', q?.L.size === 8 && q.an === b.an && v.quieta.has(t) && JSON.stringify(__save.collect(g).bu) === JSON.stringify(d.bu), q?.L.size);
    H.run(300);
    H.ok('e ela não desaba sozinha', q.L.size === 8);
    H.pop();
    g.trees.fell(t, { x: 1, z: 0 });
    H.run(200);
    H.ok('derrubar a árvore derruba a casa', !A.baseDe(t) && !v.quieta.has(t) && g.drops.list.size > 4, [C.bases.length, g.drops.list.size]);
  }],
  ['casa na árvore pronta: telhado, porta, varanda e mata fora dela', async (H, g) => {
    const A = g.alto, t = 12714, C = g.build.casa, r = H.naArvore('arvore', t, { ang: 0.3, alt: 3 }), b = r.b, k = {};
    for (const p of b.L) k[p.k] = (k[p.k] || 0) + 1;
    H.ok('todas as peças subiram', r.ok && !b.obra && k.telhado === 4 && k.porta === 1 && k.alcapao === 1 && k.janela === 4, k);
    const q = H.naCasa(b, -2.0, b.an * 1.2 + 1, -2.0);
    H.at(q.x, q.z, 0, b.y + b.an * 1.2);
    H.run(40);
    H.ok('dentro dela se está abrigado', g.surv.shelter === true, g.surv.shelter);
    const c = A.poda();
    H.ok('folhas e galhos não entram no quarto', c?.x > 2.3 && c.y > 1.8 && c.z > 2.3 && C.bases.includes(b), c);
  }],
  ['escadas e ponte de corda: prender, subir, descer, atravessar, desmontar', async (H, g) => {
    const A = g.alto, v = g.veg, c = g.player.ctrl, B = g.build, V = c.pos.constructor;
    H.low();
    g.wild.blind = true;
    H.hora(10);
    const ax = (t) => g.trepa.eixo(t, v.ty[t] + 1.4, { x: 0, z: 0, r: 0 }), e1 = ax(12714), e2 = ax(12711), yaw = Math.atan2(e2.x - e1.x, e2.z - e1.z), ux = Math.sin(yaw), uz = Math.cos(yaw);
    const b1 = H.naArvore('plataforma', 12714, { ang: yaw, alt: 3.4 }).b, b2 = H.naArvore('plataforma', 12711, { ang: yaw + Math.PI, alt: 3.6 }).b, Y1 = b1.y + b1.an * 1.2, Y2 = b2.y + b2.an * 1.2;
    for (const id of ['galhoG', 'corda', 'tabua']) H.give(id, 90);
    const w = (i, j) => new V(i * 2.4, 0, j * 2.4).applyMatrix4(b1.M), lado = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, e]) => ({ a: w(a * 0.5 - 0.5 + 0.5 * (a === 0), e * 0.5 - 0.5 + 0.5 * (e === 0)), n: w(a, e).sub(w(0, 0)).normalize() }));
    // A beirada mais longe da ponte
    lado.sort((p, q) => p.n.x * ux + p.n.z * uz - (q.n.x * ux + q.n.z * uz));
    const L = lado[0], bx = w(-0.5, -0.5).addScaledVector(L.n, 2.4);
    for (const k of ['escadaMao', 'escadaCorda']) {
      H.at(bx.x + L.n.x * 2.6, bx.z + L.n.z * 2.6, Math.atan2(-L.n.x, -L.n.z));
      H.run(5);
      H.olha(bx.x, Y1 - 0.05, bx.z);
      B.start(k);
      H.run(20);
      const corda = g.inv.count('corda');
      H.ok(`${k}: prende na beirada`, B.mode.ok, B.mode.why);
      B.confirm();
      H.run(90);
      const o = A.list.at(-1);
      H.ok(`${k}: fica pronta e gasta material`, o?.k === k && g.inv.count('corda') < corda);
      const q = o.E.lugar(o.E.y0 + 0.3, {});
      H.at(q.x + o.nx * 0.5, q.z + o.nz * 0.5, o.yaw + Math.PI);
      H.run(10);
      g.inter.scan();
      H.run(8);
      H.ok(`${k}: oferece subir`, g.inter.cur?.text === 'Subir a escada', g.inter.cur?.text);
      g.inter.press('cur');
      H.run(5);
      H.sobe();
      H.ok(`${k}: chega em cima`, c.grounded && Math.abs(c.pos.y - Y1) < 0.08, [c.pos.y, Y1]);
      H.at(o.x - o.nx * 0.6, o.z - o.nz * 0.6, o.yaw, Y1);
      H.run(10);
      g.inter.scan();
      H.run(8);
      g.inter.press('cur');
      H.run(80);
      H.ok(`${k}: desce por ela`, !!g.trepa.S && c.pos.y < Y1 - 0.8, c.pos.y);
      H.key('down', true);
      H.until(() => !g.trepa.S, 900);
      H.key('down', false);
      H.run(20);
      H.ok(`${k}: e pisa no chão`, c.grounded && c.pos.y < Y1 - 1.5, c.pos.y);
      A.desmonta(o);
    }
    // Ponte entre as duas árvores
    H.at(e1.x + ux * 1.3, e1.z + uz * 1.3, yaw, Y1);
    H.run(20);
    H.olha(e1.x + ux * 2.4, Y1, e1.z + uz * 2.4);
    B.start('ponte');
    H.run(20);
    B.confirm();
    H.run(5);
    H.ok('a primeira ponta fica presa', !!B.mode?.a, B.mode?.why);
    H.olha(e2.x - ux * 2.4, Y2 + 0.02, e2.z - uz * 2.4);
    H.run(20);
    H.ok('a segunda ponta alcança a outra árvore', B.mode.ok, B.mode.why);
    B.confirm();
    H.run(90);
    const o = A.list.at(-1);
    H.ok('a ponte liga os dois pisos', o?.k === 'ponte' && !!o.p && !!o.q && o.D > 10, o?.D);
    H.at(o.x - o.ux * 0.6, o.z - o.uz * 0.6, o.yaw, o.y);
    H.run(15);
    g.player.cam.yaw = o.yaw + Math.PI;
    H.key('up', true);
    let baixo = 99;
    H.until(() => ((baixo = Math.min(baixo, c.pos.y)), (c.pos.x - o.x) * o.ux + (c.pos.z - o.z) * o.uz > o.D + 0.4), 900);
    H.key('up', false);
    H.run(20);
    H.ok('dá para atravessar andando', Math.abs(c.pos.y - Y2) < 0.1 && c.grounded && baixo > Math.min(Y1, Y2) - 1.6, [c.pos.y, Y2, baixo]);
    const d = JSON.parse(JSON.stringify(__save.collect(g)));
    d.bu.a.push(['ponte', 1], ['escadaMao', 'x', 0, 0, 0, 0], ['degraus', 1e9, 0, 0, 5], null, 7);
    __save.restore(g, d);
    H.run(30);
    H.ok('salvar guarda a ponte e ignora lixo', A.list.length === 1 && A.list[0].k === 'ponte' && !!A.list[0].p, A.list.length);
    g.trees.fell(12711, { x: 1, z: 0 });
    H.run(120);
    H.ok('sem uma das árvores a ponte cai', A.list.length === 0);
  }],
  ['samaúma: degraus no tronco grosso até a plataforma', async (H, g) => {
    const A = g.alto, v = g.veg, c = g.player.ctrl, t = 12706, r = H.naArvore('plataforma', t, { ang: 2, dist: 4.4 }), b = r.b;
    H.ok('a plataforma passa em volta do tronco largo', r.ok && r.ag === 1 && b?.L.size === 9, r.why);
    const al = A.alcapoes(t)[0], e = g.trepa.eixo(t, v.ty[t] + 1.4, { x: 0, z: 0, r: 0 });
    H.ok('sem degraus, abraçar não dá', !!g.trepa.recusa(t, v.ty[t]), g.trepa.recusa(t, v.ty[t]));
    for (const id of ['tabua', 'galho']) H.give(id, 60);
    H.at(e.x + Math.sin(al.a) * 3.4, e.z + Math.cos(al.a) * 3.4, al.a + Math.PI);
    H.run(10);
    g.build.start('degraus');
    H.run(20);
    H.ok('os degraus vão para o lado do alçapão', g.build.mode.ok && Math.abs(g.build.mode.G.a - al.a) < 0.01, g.build.mode.why);
    g.build.confirm();
    H.run(90);
    const o = A.list[0], q = o.E.lugar(o.E.y0 + 0.4, {});
    H.at(q.x + Math.sin(o.a) * 0.3, q.z + Math.cos(o.a) * 0.3, o.a + Math.PI);
    H.run(10);
    g.inter.scan();
    H.run(8);
    H.ok('oferece subir pelos degraus', g.inter.cur?.text === 'Subir pelos degraus', g.inter.cur?.text);
    g.inter.press('cur');
    H.run(5);
    H.sobe();
    H.ok('e eles levam para dentro da plataforma', c.grounded && Math.abs(c.pos.y - al.Y) < 0.08, [c.pos.y, al.Y]);
  }],
];
