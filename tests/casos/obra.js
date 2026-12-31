// Fogo feito com a mão, tochas presas nas superfícies e construção rápida de casas inteiras.
const encheCaixa = (H, g, cx) => {
  cx.inv.s.fill(null);
  [['tabua', 900], ['madeira', 200], ['corda', 120], ['folhas', 900], ['galho', 500], ['fibra', 500], ['bambu', 900], ['pedra', 900], ['lingote', 400], ['sucata', 400], ['galhoG', 200], ['barro', 900], ['adobe', 900], ['tijolo', 900], ['palhaS', 900], ['vidro', 200]].forEach(([id, n], i) => __I[id] && (cx.inv.s[i] = { id, n }));
};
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
    g.weather.set('tempestade', 20);
    H.run(400);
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
      const antes = B.list.length;
      B.confirm();
      H.until(() => !g.busy, 200);
      H.run(4);
      H.ok(`${n}: a tocha ficou lá`, B.list.length === antes + 1 && Math.hypot(B.list.at(-1).x - m.x, B.list.at(-1).z - m.z) < 0.01);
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
  ...[['madeira', ['cabana', 'casa', 'sobrado', 'galpao']], ['bambu', ['palafita', 'mirante', 'forte']]].map(([t, L]) => [`construção rápida: ${L.join(', ')}`, async (H, g) => {
    const B = g.build, C = B.casa, P = H.plano(300, 200, 12) || H.plano(-600, 215, 12);
    H.low();
    g.inv.s.fill(null);
    g.inv.add('martelo', 1);
    const cx = B.spawn('caixa', P.x + 9, g.world.heightAt(P.x + 9, P.z + 9), P.z + 9, 0, {});
    for (const id of L) {
      encheCaixa(H, g, cx);
      H.at(P.x, P.z + 11, 0);
      g.player.cam.yaw = 0;
      g.player.cam.pitch = -0.12;
      cx.x = g.player.ctrl.pos.x + 2;
      cx.z = g.player.ctrl.pos.z + 1;
      const tab = cx.inv.count('tabua') + cx.inv.count('bambu');
      B.start(id, t);
      H.run(16);
      const m = B.mode;
      H.ok(`${id}: a prévia aceita o terreno`, m?.ok, m?.why);
      if (!m?.ok) {
        B.cancel();
        continue;
      }
      const n = m.L.length;
      B.confirm();
      H.until(() => C.bases.some((q) => q.obra), 200);
      const b = C.bases.find((q) => q.obra);
      H.until(() => !b.obra || !b.obra.anda, 2600);
      H.ok(`${id}: as ${n} peças subiram e nenhuma ficou solta`, !b.obra && b.L.size === n && [...b.L].every((p) => p.v < Infinity), [b.L.size, n, b.obra?.L.length]);
      H.ok(`${id}: gastou o material da caixa por perto`, cx.inv.count('tabua') + cx.inv.count('bambu') < tab);
      C.apaga(b);
      H.run(3);
    }
  }]),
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
];
