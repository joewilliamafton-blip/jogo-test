// Fogo feito com a mão, tochas presas nas superfícies e construção rápida de casas inteiras.
export default [
  ['fogueira acesa com a mão: graveto, brasa, sopro e chama que cresce', async (H, g) => {
    const P = H.plano(), b = g.build.spawn('fogueira', P.x, P.y, P.z, 0, { fuel: 200 });
    H.low();
    g.inv.s.fill(null);
    H.at(P.x + 2.6, P.z, 0);
    H.give('galho', 2, false);
    H.give('fibra', 3, false);
    H.face(P.x, P.z);
    H.run(20);
    H.pop();
    g.fogo.acende(b);
    H.ok('não acende na hora', !b.lit);
    H.until(() => g.fogo.v, 400);
    H.ok('anda até a fogueira antes de começar', Math.hypot(g.player.ctrl.pos.x - b.x, g.player.ctrl.pos.z - b.z) < 1.5, Math.hypot(g.player.ctrl.pos.x - b.x, g.player.ctrl.pos.z - b.z));
    H.run(90);
    H.ok('gira o graveto e mostra o progresso', g.anim?.clip?.c === 'broca' || g.fogo.k > 0, g.fogo.k);
    const n = H.until(() => b.lit, 1200);
    H.ok('a chama pega depois do trabalho', b.lit && n > 120, n);
    H.ok('gasta um galho e uma isca', g.inv.count('galho') === 1 && g.inv.count('fibra') === 2, [g.inv.count('galho'), g.inv.count('fibra')]);
    const E = H.pop(['broca', 'sopra', 'acendeu', 'fireOn']).map((e) => e[0]);
    H.ok('cada etapa tem o próprio som', ['broca', 'sopra', 'acendeu', 'fireOn'].every((k) => E.includes(k)), E);
    H.ok('a chama nasce pequena', b.fg < 0.6, b.fg);
    H.run(500);
    H.ok('e cresce sozinha', b.fg > 0.98, b.fg);
    // Andar no meio do trabalho larga tudo
    g.build.light(b, false);
    H.at(P.x + 1.2, P.z, 0);
    H.face(P.x, P.z);
    H.run(20);
    g.fogo.acende(b);
    H.until(() => g.fogo.k > 0.1, 400);
    H.key('down', 1);
    H.run(30);
    H.key('down', 0);
    H.run(60);
    H.ok('sair andando interrompe', !b.lit && !g.fogo.v, [b.lit, !!g.fogo.v]);
    // Fogo aceso empresta a chama: bem mais rápido
    g.build.light(b, true);
    H.give('tocha', 1);
    H.at(P.x + 1.2, P.z, 0);
    H.face(P.x, P.z);
    H.run(20);
    g.fogo.acende(null);
    const r = H.until(() => g.equip.lit === 'torch', 400);
    H.ok('tocha acende encostada no fogo', g.equip.lit === 'torch' && r < 240, r);
    // Debaixo de chuva forte e sem cobertura não adianta
    g.build.light(b, false);
    g.equip.lit = false;
    g.inv.s.fill(null);
    H.give('galho', 1, false);
    H.give('fibra', 1, false);
    g.weather.set('tempestade', 60);
    H.until(() => g.weather.rain > 0.5, 3000);
    H.pop();
    g.fogo.acende(b);
    H.run(30);
    H.ok('na chuva ele explica por que não dá', !g.fogo.v && H.pop(['toast']).length > 0);
  }],
  ['tocha prende na parede, no pilar, na escada e no tronco', async (H, g) => {
    const B = g.build, C = B.casa, I = g.inv, P = H.plano(-600, 215, 9) || H.plano();
    H.low();
    H.at(P.x, P.z + 6, 0);
    I.s.fill(null);
    const b = H.pronta(P.x - 2, P.z - 2, 'madeira', 1);
    for (const j of [0, 1]) C.poe(b, { k: 'pilar', t: 'madeira', i: 4, j, n: 0, d: 0, q: 0 });
    C.muda(b, true);
    g.phys.refresh();
    H.run(5);
    I.add('tocha', 5);
    I.add('tocha', 5);
    g.player.cam.first = true;
    g.player.cam.k1 = 1;
    B.start('tochaP');
    H.run(10);
    for (const [n, p, de, k] of [['parede por fora', [2.4, 1.5, 3.72], [2.4, 0.1, 5.4], 'porta|parede'], ['parede com janela', [-0.9, 1.5, -1.3], [-0.9, 0.1, -3], 'janela'], ['parede por dentro', [2.4, 1.5, -1.1], [2.4, 0.1, 1], 'parede'], ['pilar', [8.4, 1.5, -1.1], [8.4, 0.1, 0.8], 'pilar'], ['escada', [0.3, 1.2, -0.4], [1.6, 0.1, 0.4], 'escada']]) {
      const v = H.naCasa(b, ...p), d = H.naCasa(b, ...de);
      H.at(d.x, d.z, 0, d.y);
      H.olha(v.x, v.y, v.z);
      H.run(12);
      const m = B.mode, q = m?.preso;
      H.ok(`${n}: aceita e encosta na peça certa`, m?.ok && q?.em === 'p' && k.split('|').includes(q.p.k), [m?.why, q?.p?.k]);
      const antes = B.list.length, x = m?.x, z = m?.z;
      B.confirm();
      H.until(() => !g.busy, 200);
      H.run(4);
      H.ok(`${n}: a tocha ficou lá`, B.list.length === antes + 1 && Math.hypot(B.list.at(-1).x - x, B.list.at(-1).z - z) < 0.01);
    }
    B.cancel();
    const T = B.list.filter((q) => q.k === 'tochaP');
    H.ok('cinco tochas saíram da mochila', T.length === 5 && I.count('tocha') === 5, [T.length, I.count('tocha')]);
    for (const q of T) B.light(q, true);
    H.run(30);
    H.ok('cada uma ilumina', B.lights.length >= 5, B.lights.length);
    // Salvar, carregar e reconhecer a peça que segura
    const S = JSON.parse(JSON.stringify(B.save()));
    B.load(S);
    const L = B.list.filter((q) => q.k === 'tochaP');
    H.ok('voltam presas e acesas', L.length === 5 && L.every((q) => q.peca && q.lit), L.map((q) => [!!q.peca, q.lit]));
    // Reforçar troca o material e a tocha continua encostada
    const w = L[0], x = w.x, z = w.z;
    C.reforca(w.peca, 'pedra');
    H.ok('na parede mais grossa ela continua por fora', B.list.includes(w) && Math.hypot(w.x - x, w.z - z) < 0.2 && Math.hypot(w.x - x, w.z - z) > 0.005, Math.hypot(w.x - x, w.z - z));
    H.pop();
    C.tira(w.peca, 0);
    H.ok('sem a parede, a tocha cai no chão', !B.list.includes(w) && [...g.drops.list].some((d) => d.id === 'tocha'));
    // Tronco de árvore, com a mão
    const V = g.veg;
    let t = -1, bd = 60;
    V.treesNear(P.x, P.z, 60, (i) => {
      const d = Math.hypot(V.tx[i] - P.x, V.tz[i] - P.z);
      if (d < bd && d > 6 && V.tst[i] < 1) bd = d, t = i;
    });
    H.at(V.tx[t] + 1.6, V.tz[t] + 0.6);
    H.run(30);
    H.olha(V.tx[t], V.ty[t] + 1.6, V.tz[t]);
    I.sel = I.s.findIndex((s) => s?.id === 'tocha');
    g.equip.sel = -1;
    H.run(30);
    H.use(/Prender a tocha no tronco/);
    const q = B.list.at(-1);
    H.ok('presa no tronco', q.k === 'tochaP' && q.em === 'a' + t, [q.k, q.em]);
    B.light(q, true);
    const n = I.count('tocha');
    I.sel = 5;
    g.equip.sel = -1;
    H.run(20);
    H.use(/Pegar a tocha/);
    H.run(20);
    H.ok('volta para a mão ainda acesa', !B.list.includes(q) && I.count('tocha') === n + 1 && g.held?.id === 'tocha' && g.equip.lit === 'torch', [I.count('tocha'), n, g.held?.id, g.equip.lit]);
  }],
  ['construção rápida: cabana, casa, sobrado e galpão', async (H, g) => H.casas(['cabana', 'casa', 'sobrado', 'galpao'], 'madeira')],
  ['construção rápida: palafita, mirante e forte', async (H, g) => H.casas(['palafita', 'mirante', 'forte'], 'bambu')],
  ['construção rápida: para sem material, salva, continua, desiste', async (H, g) => {
    const B = g.build, C = B.casa, I = g.inv, P = H.plano(-600, 215, 12) || H.plano();
    H.low();
    I.s.fill(null);
    [['martelo', 1], ['tabua', 62], ['madeira', 12], ['corda', 4]].forEach(([id, n], i) => (I.s[i] = { id, n }));
    H.at(P.x, P.z + 11, 0);
    g.player.cam.yaw = 0;
    g.player.cam.pitch = -0.12;
    H.run(6);
    B.start('casa', 'madeira');
    H.run(16);
    H.ok('dá para começar sem ter tudo', B.mode?.ok, B.mode?.why);
    B.confirm();
    H.until(() => C.bases.some((q) => q.obra), 200);
    let b = C.bases[0];
    H.until(() => !b.obra?.anda, 1500);
    const feitas = b.L.size, resto = b.obra?.L.length;
    H.ok('parou quando o material acabou e marcou o que falta', feitas > 8 && feitas + resto === 50 && !!b.fan, [feitas, resto]);
    H.ok('disse o que falta', H.pop(['toast']).some((e) => /obra parada.*Falta/i.test(e[1].t)));
    const S = JSON.parse(JSON.stringify(B.save()));
    B.load(S);
    b = C.bases[0];
    H.ok('a obra volta do salvamento como estava', b.L.size === feitas && b.obra?.L.length === resto && !!b.fan && !b.obra.anda);
    const v = H.naCasa(b, 2.4, 0, 7.6), w = H.naCasa(b, 2.4, 0, 2);
    H.at(v.x, v.z, 0);
    H.face(w.x, w.z);
    H.run(20);
    H.ok('de perto oferece continuar ou desistir', /Continuar a obra/.test(g.inter.cur?.text) && /Desistir/.test(g.inter.alt?.text), [g.inter.cur?.text, g.inter.alt?.text]);
    [['tabua', 60], ['madeira', 12], ['corda', 4]].forEach(([id, n], i) => (I.s[i + 6] = { id, n }));
    H.run(8);
    H.tap('interact');
    H.until(() => b.obra?.anda, 60);
    H.until(() => !b.obra?.anda, 1500);
    H.ok('com mais material ela avança', b.L.size > feitas + 8, b.L.size);
    B.rapida.desiste(b);
    H.run(5);
    H.ok('desistir apaga a marca e deixa o que foi feito', !b.obra && !b.fan && b.L.size > feitas);
    H.ok('a entrada da varanda tem degraus', (b.D || []).length > 0 || b.y - g.world.heightAt(v.x, v.z) < 0.3, [b.D?.length, b.y - g.world.heightAt(v.x, v.z)]);
  }],
  ['construção rápida nos materiais novos: barro, adobe e tijolo', async (H, g) => {
    H.casas(['cabana'], 'barro');
    H.casas(['cabana'], 'adobe');
    H.casas(['sobrado'], 'tijolo');
  }],
  ['construção rápida nos materiais novos: tora e cristal', async (H, g) => {
    H.casas(['mirante'], 'tora');
    H.casas(['cabana'], 'cristal');
  }],
  ['cavar: barro com as mãos e com a pá, areia na praia, buraco que esgota, salva e se fecha', async (H, g) => {
    const w = g.world, V = g.cava, I = g.inv;
    H.low();
    I.s.fill(null);
    // Beira de água doce com barro, e um ponto de praia longe dela
    let P = null, A = null;
    for (let r = 0; r < 300 && !P; r += 6) for (let a = 0; a < 6.28 && !P; a += 0.26) {
      const x = -38 + Math.sin(a) * r, z = -108 + Math.cos(a) * r;
      if (w.waterLevel(x, z) > w.heightAt(x, z) - 0.1 || w.slopeAt(x, z) > 0.2) continue;
      H.at(x, z, 0);
      const o = V.lugar();
      if (o.k === 'barro') P = { x, z };
    }
    H.ok('há barro na beira do lago', !!P, P);
    H.run(20);
    H.ok('sem pá, oferece tirar com as mãos', /barro com as mãos/.test(g.inter.cur?.text), g.inter.cur?.text);
    H.tap('interact');
    H.until(() => I.count('barro') > 0, 200);
    const mao = I.count('barro');
    H.ok('com as mãos sai pouco', mao >= 1 && mao <= 2, mao);
    H.until(() => !g.busy, 120);
    // Pá: a ponta da folha chega à terra, e segurar o botão repete até o buraco esgotar
    H.give('pa', 1);
    H.run(20);
    H.ok('o botão principal mostra a pá', g.equip.label() === 'cavar', g.equip.label());
    H.pop();
    H.key('attack', 1);
    let perto = 9;
    for (let i = 0; i < 90; i++) {
      H.run(1);
      const q = g.player.anim.clip;
      if (q?.name !== 'cava' || q.t < 0.42 || q.t > 0.5) continue;
      H.draw(1);
      const t = g.player.tip.clone().applyMatrix4(g.player.anim.itemM);
      perto = Math.min(perto, Math.abs(t.y - w.heightAt(t.x, t.z)));
    }
    H.ok('a folha entra na terra', perto < 0.14, perto);
    H.until(() => V.L[0]?.n >= 4, 600);
    H.run(150);
    H.key('attack', 0);
    H.run(60);
    const n = I.count('barro') - mao;
    H.ok('a pá rende bem mais que a mão', n >= 8, n);
    H.ok('o buraco esgota em quatro cavadas', V.L.length === 1 && V.L[0].n === 4, V.L);
    H.ok('gasta a pá', I.held?.d < 100, I.held);
    H.ok('cada cavada tem som', H.pop(['dig']).length >= 3);
    H.tap('attack');
    H.run(10);
    H.ok('buraco esgotado avisa', H.pop(['toast']).some((e) => /já deu o que tinha/.test(e[1].t)));
    // Salva e volta; com o tempo o chão se fecha
    const S = JSON.parse(JSON.stringify(V.save()));
    V.load(S);
    H.ok('volta do salvamento', V.L.length === 1 && V.L[0].n === 4 && V.L[0].k === 'barro', V.L);
    V.update(0.1, 60);
    H.ok('dias depois o buraco sumiu', V.L.length === 0, V.L);
    // Areia
    for (let a = 0; a < 6.28 && !A; a += 0.1) for (let r = 0; r < 60 && !A; r += 8) {
      const x = -82 + Math.sin(a) * r, z = 352 + Math.cos(a) * r;
      if (w.waterLevel(x, z) > w.heightAt(x, z) - 0.1 || w.slopeAt(x, z) > 0.2) continue;
      H.at(x, z, 0);
      const o = V.lugar();
      if (o.k === 'areia') A = { x, z };
    }
    H.ok('na praia o chão é areia', !!A, A);
    H.run(20);
    H.ok('na praia ninguém oferece barro', !/barro/i.test(g.inter.cur?.text || ''), g.inter.cur?.text);
    H.tap('attack');
    H.until(() => I.count('areia') > 0, 200);
    H.ok('a pá traz areia', I.count('areia') >= 2, I.count('areia'));
    H.until(() => !g.busy, 160);
    // Terra comum não rende barro, só avisa onde procurar
    const T = H.plano(-600, 215, 6);
    H.at(T.x, T.z, 0);
    const b0 = I.count('barro');
    H.pop();
    H.tap('attack');
    H.until(() => V.L.some((q) => q.k === 'terra'), 200);
    H.ok('terra comum explica onde achar barro', I.count('barro') === b0 && H.pop(['toast']).some((e) => /beira de rio/.test(e[1].t)));
  }],
  ['chuva derrete barro sem telhado e poupa o que está coberto', async (H, g) => {
    const C = g.build.casa, P = H.plano(-600, 215, 7);
    H.low();
    H.at(P.x + 9, P.z + 9);
    const b = C.base(P.x, P.y + 0.5, P.z, 0), poe = (k, i, j, n, d = 0) => C.poe(b, { k, t: 'barro', i, j, n, d });
    poe('piso', 0, 0, 0);
    poe('piso', 3, 0, 0);
    for (const [i, j, d] of [[0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1]]) poe('parede', i, j, 0, d);
    poe('teto', 0, 0, 2);
    C.muda(b);
    H.run(5);
    const F = b.S.get('f,3,0,0') || [...b.L].find((p) => p.k === 'piso' && p.i === 3), D = [...b.L].find((p) => p.k === 'piso' && p.i === 0);
    H.ok('as peças de barro estão de pé', !!F && !!D && b.L.size >= 6, b.L.size);
    const f0 = F.hp, d0 = D.hp;
    for (let i = 0; i < 6; i++) C.desgasta({ wind: 0.3, rain: 0.9 }, 1);
    H.ok('a chuva gasta o piso descoberto', F.hp < f0 - 10, [f0, F.hp]);
    H.ok('o piso coberto fica inteiro', D.hp === d0, [d0, D.hp]);
    const m0 = D.hp;
    for (let i = 0; i < 6; i++) C.desgasta({ wind: 0.3, rain: 0.1 }, 1);
    H.ok('garoa não gasta nada', D.hp === m0);
  }],
];
