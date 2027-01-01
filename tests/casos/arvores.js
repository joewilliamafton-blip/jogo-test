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
];
