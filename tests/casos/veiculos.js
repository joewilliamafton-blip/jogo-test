// Veículos: fabricar, montar no chão, dirigir, consertar, molhar, tombar, levar nas costas e salvar.
export default [
  ['rolimã: do material ao chão, sentar, dar impulso, guardar e pôr de novo', async (H, g) => {
    H.low();
    H.at(-600, 215, 0.4);
    g.inv.s.fill(null);
    H.give('tabua', 5, false);
    H.give('galhoG', 3, false);
    H.give('corda', 3, false);
    H.give('rolamento', 4, false);
    H.run(20);
    H.pop();
    g.build.start('rolima');
    H.run(30);
    H.ok('o molde aparece à frente', g.build.mode?.ok, g.build.mode?.why);
    g.build.confirm();
    H.run(90);
    const v = g.veic.list.find((q) => q.k === 'rolima');
    H.ok('nasce no chão com a vida cheia', v && v.hp === v.E.hp && Math.abs(v.pos.y - g.world.heightAt(v.pos.x, v.pos.z)) < 0.12, v && [v.hp, v.pos.y]);
    H.ok('gasta o material', g.inv.count('tabua') === 1 && g.inv.count('rolamento') === 0, [g.inv.count('tabua'), g.inv.count('rolamento')]);
    H.at(v.pos.x + 1.1, v.pos.z, 0);
    H.face(v.pos.x, v.pos.z);
    H.run(20);
    H.ok('oferece sentar e guardar', /Sentar/.test(g.inter.cur?.text || '') && /Guardar/.test(g.inter.alt?.text || ''), [g.inter.cur?.text, g.inter.alt?.text]);
    H.tap('interact');
    H.run(60);
    H.ok('senta', g.veic.dono === v);
    H.key('attack', 1);
    H.run(150);
    H.key('attack', 0);
    H.ok('o impulso com o pé faz andar', v.S.v > 0.8, v.S.v);
    H.key('block', 1);
    H.run(120);
    H.key('block', 0);
    H.ok('a alavanca freia', Math.abs(v.S.v) < 0.25, v.S.v);
    H.tap('interact');
    H.run(40);
    H.ok('desce em pé do lado', !g.veic.dono && g.player.ctrl.grounded && Math.hypot(v.pos.x - g.player.ctrl.pos.x, v.pos.z - g.player.ctrl.pos.z) > 0.4);
    const E = H.pop(['monta', 'desmonta', 'veic', 'built']);
    H.ok('cada momento avisa o som', E.some((e) => e[0] === 'monta') && E.some((e) => e[0] === 'desmonta') && E.some((e) => e[0] === 'veic' && e[1].nome === 'chute'), E.map((e) => e[0] + (e[1].nome || '')).join());
    v.hp = 80;
    g.veic.pega(v);
    H.until(() => !g.busy, 400);
    H.ok('vai para a mochila com o desgaste', !g.veic.list.includes(v) && g.inv.s.find((q) => q?.id === 'rolima')?.d === 50, g.inv.s.find((q) => q?.id === 'rolima'));
    const i = g.inv.s.findIndex((q) => q?.id === 'rolima');
    [g.inv.s[0], g.inv.s[i]] = [g.inv.s[i], g.inv.s[0]];
    g.inv.changed();
    if (g.inv.sel !== 0 || !g.held) g.select(0);
    H.run(20);
    g.equip.use();
    H.run(20);
    H.ok('tirar das costas abre o molde', g.build.mode?.ok, g.build.mode?.why);
    g.build.confirm();
    H.run(90);
    const w = g.veic.list.find((q) => q.k === 'rolima');
    H.ok('volta ao chão com o mesmo desgaste', w && Math.abs(w.hp - 80) < 3 && !g.inv.count('rolima'), w?.hp);
  }],
  ['jipe abandonado: oito peças, combustível, dirigir e salvar ao volante', async (H, g) => {
    H.low();
    g.veic.load(null);
    const j = g.veic.list.find((q) => q.id === 'jipe1');
    H.ok('está na ilha sem oito peças', j && j.falta === 8, j?.falta);
    H.at(j.pos.x - 6, j.pos.z + 6, 2.3);
    H.run(60);
    H.ok('fica conhecido ao chegar perto', j.visto === 1);
    H.ok('o diário ganha a tarefa sem tomar o objetivo', g.story.goals().some((q) => q.extra && !q.done) && !g.story.goals().find((q) => !q.done && !q.extra)?.extra);
    H.ok('não liga sem as peças', g.veic.monta(j, true) && !j.S.liga);
    g.veic.desce({ ja: true });
    const w = j.pt(0.2, 0, 2.45);
    g.player.ctrl.teleport(w.x, g.world.heightAt(w.x, w.z) + 0.05, w.z, 0);
    H.face(j.pos.x, j.pos.z);
    for (const [id, n] of [['pneu', 2], ['batCarro', 1], ['vela', 4], ['correia', 1]]) g.inv.add(id, n);
    H.run(20);
    for (let i = 0; i < 9 && /Instalar/.test(g.inter.cur?.text || ''); i++) {
      H.tap('interact');
      H.run(20);
      H.until(() => !g.busy, 400);
      H.run(14);
    }
    H.ok('as oito peças entram pelo capô', !j.falta && !j.velho && j.hp === j.E.hp, [j.falta, j.velho, j.hp]);
    g.inv.add('gasolina', 1);
    g.veic.abastece(j);
    H.run(20);
    H.until(() => !g.busy, 400);
    H.ok('um galão são cinco litros', Math.abs(j.S.gas - 5) < 0.01 && !g.inv.count('gasolina'), j.S.gas);
    g.veic.monta(j);
    H.run(60);
    H.ok('o motor pega', j.S.liga && j.S.rpm > 500, j.S.rpm);
    H.key('up', 1);
    H.run(270);
    H.ok('anda e passa a marcha', j.S.v > 6 && j.S.marcha >= 2, [j.S.v, j.S.marcha]);
    const s = JSON.parse(JSON.stringify(window.__save.collect(g)));
    H.key('up', 0);
    window.__save.restore(g, s);
    H.run(3);
    const k = g.veic.dono;
    H.ok('voltar do salvamento mantém o jogador ao volante e o embalo', k?.id === 'jipe1' && k.S.v > 5 && g.veic.list.length === 1, [k?.id, k?.S.v, g.veic.list.length]);
    H.key('down', 1);
    H.run(200);
    H.key('down', 0);
    H.ok('freia e dá ré', k.S.v < 0.5, k.S.v);
    k.S.gas = 0.0001;
    H.key('up', 1);
    H.run(60);
    H.key('up', 0);
    H.ok('sem combustível o motor morre', !k.S.liga);
  }],
  ['jipe: água, reboque, tombo e farol à noite', async (H, g) => {
    H.low();
    const v = g.veic.poe('jipe', -600, 215, 0, { gas: 20, pe: { pneu: 2, batCarro: 1, vela: 4, correia: 1 } });
    H.at(-598, 215, 0);
    H.hora(23);
    g.veic.monta(v, true);
    H.run(40);
    H.ok('farol apagado não põe luz no chão', !g.veic.luzes.length);
    H.tap('use');
    H.run(4);
    H.draw(2);
    H.ok('farol aceso põe duas luzes à frente', g.veic.luzes.length === 2 && v.brilho.visible, g.veic.luzes.length);
    const f = g.veic.luzes[0], d = Math.hypot(f.x - v.pos.x, f.z - v.pos.z);
    H.ok('a luz cai à frente do capô', d > 3 && d < 7, d);
    g.veic.desce({ ja: true });
    // Tombado
    v.fixa(false);
    v.b.place([v.pos.x, v.pos.y + 1.5, v.pos.z], [0, 0, 1, 0]);
    H.run(200);
    H.ok('de rodas para cima fica tombado', v.tomba && !g.veic.monta(v));
    H.at(v.pos.x + 1.9, v.pos.z, 0);
    H.face(v.pos.x, v.pos.z);
    H.run(20);
    H.ok('oferece desvirar', /Desvirar/.test(g.inter.cur?.text || ''), g.inter.cur?.text);
    H.tap('interact');
    H.until(() => !v.tomba, 400);
    H.run(150);
    H.ok('volta para cima das rodas', !v.tomba && v.S.solo === 4, [v.tomba, v.S.solo]);
    // Fundo do lago
    let P = null;
    for (let x = -120; x < 40 && !P; x += 4) for (let z = -190; z < -30 && !P; z += 4) if (g.world.waterLevel(x, z) - g.world.heightAt(x, z) > 1.8) P = [x, z];
    H.at(P[0], P[1] + 4, 0);
    v.fixa(false);
    v.b.place([P[0], g.world.heightAt(...P) + 0.4, P[1]], [0, 0, 0, 1]);
    v.S.liga = true;
    v.S.gas = 9;
    v.seco = null;
    H.run(30);
    H.ok('a água afoga o motor', !v.S.liga && v.imerso > 0.72, [v.S.liga, v.imerso]);
    g.inv.add('corda', 1);
    g.veic.reboca(v);
    H.run(60);
    H.ok('uma corda leva até a margem', !v.imerso && !g.inv.count('corda') && g.world.waterLevel(v.pos.x, v.pos.z) < v.pos.y + 0.05, [v.imerso, v.pos.y]);
  }],
  ['bicho na frente leva a pancada e o rolimã derruba quem bate forte', async (H, g) => {
    H.low();
    const v = g.veic.poe('jipe', -640, 170, 0.5, { gas: 20, pe: { pneu: 2, batCarro: 1, vela: 4, correia: 1 } }), vx = Math.sin(0.5) * 11, vz = Math.cos(0.5) * 11;
    H.at(-636, 170, 0);
    g.veic.monta(v, true);
    H.run(20);
    const a = H.traz('javali', 14, 0.5, { sozinho: true });
    const p = v.pt(0, 0, 14);
    a.x = p.x;
    a.z = p.z;
    const hp = a.hp;
    v.rb.setLinvel({ x: vx, y: 0, z: vz }, true);
    v.lv.set(vx, 0, vz);
    H.pop();
    let bateu = false;
    H.until(() => {
      a.x = p.x;
      a.z = p.z;
      return (bateu = a.hp < hp || a.st === 'dead');
    }, 200);
    H.ok('o bicho sente a batida', bateu, [hp, a.hp, a.st]);
    H.ok('a batida tem som', H.pop(['veic']).some((e) => e[1].nome === 'batida' && e[1].mole));
    H.ok('o jipe perde embalo e se amassa um pouco', v.S.v < 11 && v.hp < v.E.hp, [v.S.v, v.hp]);
    g.veic.desce({ ja: true });
    H.run(30);
    const r = g.veic.poe('rolima', -600, 215, 0);
    g.veic.monta(r, true);
    H.run(20);
    const vida = g.surv.health ?? g.surv.hp;
    r.b.age = 2;
    r.batida(8);
    H.run(5);
    H.ok('batida forte derruba e machuca', !g.veic.dono && (g.surv.health ?? g.surv.hp) < vida, [vida, g.surv.health ?? g.surv.hp]);
  }],
  ['peças do jipe estão nos lugares que o recado diz', async (H, g) => {
    H.low();
    const S = g.world.meta.sites, tem = { posto: ['pneu', 'pneu', 'correia'], farol: ['vela', 'gasolina'], estacao: ['batCarro'], naufragio: ['gasolina', 'gasolina'], acampamento: ['gasolina'] };
    for (const k in tem) {
      const s = S[k];
      H.at(s.x + 3, s.z + 4, 0);
      g.pois.sync(s.x, s.z);
      const L = g.pois.loot.filter((q) => q.o.id === k && q.kind === 'solto').map((q) => q.items[0][0]).filter((q) => tem[k].includes(q));
      H.ok(k, L.sort().join() === tem[k].slice().sort().join(), L);
    }
    const t = window.__NOTES.jipe.text;
    H.ok('o recado cita cada lugar', ['posto 3', 'estação', 'farol', 'Albatroz', 'acampamento'].every((q) => t.includes(q)));
  }],
];
