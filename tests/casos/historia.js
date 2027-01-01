// História do começo ao fim: anotações, objetivos, altar, farol, rádio, navio, bote, final e salvamento em cada etapa.
export default [
  ['anotações e objetivos', async (H, g) => {
    const Y = g.story, o = g.pois, q = g.world.meta.sites.queda;
    H.ok('começa mandando sair do avião', /saída/.test(H.meta().t) && Y.target() === q, H.meta().t);
    o.broken.add('queda:saida');
    for (const Q of o.quebras) o.setQ(Q);
    H.run(40);
    H.ok('depois manda vasculhar o avião', /destroços do avião/.test(H.meta().t) && Y.target() === q, H.meta().t);
    // Toda anotação que existe no mundo tem texto, e todo texto está em algum lugar
    const postas = new Set();
    for (const s of o.sites.values()) for (const n of s.papel || []) postas.add(n);
    const semTexto = [...postas].filter((k) => !__NOTES[k]), soltas = Object.keys(__NOTES).filter((k) => k !== 'gravuras' && !postas.has(k));
    H.ok('nenhum papel sem texto', postas.size > 20 && !semTexto.length, semTexto.join(' ') || postas.size);
    H.ok('nenhum texto sem papel', !soltas.length, soltas.join(' '));
    // Lê a carta e o bilhete de Marina de verdade, dentro da cabine
    H.at(q.x, q.z, 0);
    const ler = (id) => H.faz(H.ir(g.pois.papers.find((n) => n.id === id), [0.75, 1.1]));
    H.pop();
    H.ok('dá para ler o bilhete de Marina', ler('marina') && Y.read.has('marina'), [...Y.read]);
    H.ok('abre o caderno na página lida', H.pop(['open']).some((e) => e[1].id === 'marina'));
    __ui.close?.();
    H.ok('dá para ler a carta náutica', ler('carta') && g.explore.coast, [...Y.read]);
    __ui.close?.();
    // Três bagagens de verdade
    const cx = g.pois.loot.filter((l) => l.o.id === 'queda' && !l.lock);
    let ab = 0;
    for (const l of cx) {
      if (ab >= 3) break;
      H.faz(H.ir(l, [1.0, 1.4]));
      if (l.open) ab++;
    }
    H.ok('três bagagens abertas no avião', ab >= 3, `${ab} de ${cx.length}`);
    H.ok('passa para a água doce', /água doce/i.test(H.meta().t), H.meta().t);
    __bus.emit('drink', {});
    g.inv.seen.delete('machadoE');
    H.run(40);
    H.ok('depois pede o machado', /machado/.test(H.meta().t), H.meta().t);
    H.give('machado');
    H.ok('depois pede a fogueira', /fogueira/.test(H.meta().t), H.meta().t);
    __bus.emit('fireOn', { x: 0, y: 0, z: 0, k: 1 });
    H.ok('depois manda ao acampamento, com marcador', /acampamento/.test(H.meta().t) && Y.target() === g.world.meta.sites.acampamento, H.meta().t);
    // Fila de legendas: uma por vez, na ordem
    H.pop();
    Y.q.length = 0;
    Y.say('primeira', 1);
    Y.say('segunda', 1, 0.5);
    H.run(200);
    const l = H.pop(['legend']).map((e) => e[1].t).filter((t) => t === 'primeira' || t === 'segunda');
    H.ok('legendas saem em fila', l.join() === 'primeira,segunda', l);
    H.ok('as anotações aparecem no caderno', Y.notes().length === 2 && Y.notes().every((n) => n.text.length > 40), Y.notes().map((n) => n.id));
  }],
  ['altar de cristal', async (H, g) => {
    const Y = g.story, A = g.world.meta.sites.altar, o = g.pois.sites.get('altar');
    g.god = false;
    H.at(A.x, A.z + 14, Math.PI);
    H.run(40);
    H.ok('o altar foi montado', o.st === 2 && o.spots.p0 && o.spots.lente, o.st);
    H.ir(o.spots.lente, [1.4]);
    H.ok('a lente não sai antes da hora', !H.use(/Tirar a lente/));
    const hp = g.surv.hp;
    g.surv.st = 100;
    H.pop();
    H.ir(o.spots.p1, [1.1, 1.5]);
    H.ok('toca o pilar da lua fora de ordem', H.use(/pilar da lua/i), g.inter.cur?.text);
    let ev = H.pop(['altarFail', 'hurt', 'pillar']).map((e) => e[0]);
    H.ok('descarga: dói, cansa e apaga', ev.includes('altarFail') && g.surv.hp < hp && g.surv.st < 90 && !Y.seq.length, { ev, hp: [hp, g.surv.hp], st: g.surv.st });
    for (const [i, nome] of [[3, 'da chama'], [0, 'da onda'], [1, 'da lua'], [2, 'do vento']]) {
      H.ir(o.spots['p' + i], [1.1, 1.5]);
      H.ok(`toca o pilar ${nome}`, H.use(new RegExp('pilar ' + nome, 'i')), g.inter.cur?.text);
    }
    ev = H.pop(['altarOpen', 'pillar']).map((e) => e[0]);
    H.ok('na ordem certa o altar se abre', Y.solved && ev.filter((e) => e === 'pillar').length === 4 && ev.includes('altarOpen'), ev);
    H.ir(o.spots.lente, [1.4, 1.8]);
    H.ok('tira a lente', H.use(/Tirar a lente/) && g.inv.count('lente') === 1, g.inv.count('lente'));
    H.run(200);
    H.ok('os pilares se apagam', Y.lit.every((v) => v < 0.1), Y.lit.map((v) => +v.toFixed(2)));
    Y.pulseT = 0.1;
    H.hora(22);
    H.run(60);
    H.ok('sem a lente não há mais clarões', !H.pop(['pulse']).length && Y.pk < 0.01);
    const d = JSON.parse(JSON.stringify(__save.collect(g)));
    H.ok('o salvamento é válido', __save.valid(d));
    Y.solved = false;
    g.inv.take('lente', 1);
    __save.restore(g, d);
    H.at(A.x, A.z + 14, Math.PI);
    H.ok('carregar mantém o altar aberto e a lente na mochila', Y.solved && g.inv.count('lente') === 1 && g.pois.opened.has('altar:lente'));
  }],
  ['clarão da noite', async (H, g) => {
    const Y = g.story;
    H.at(-600, 215, 0);
    H.hora(22);
    H.run(30);
    H.pop();
    Y.pulseT = 0.1;
    H.run(20);
    const p = H.pop(['pulse']);
    H.ok('um clarão por noite escura', p.length === 1 && Y.pk > 0.5, p);
    H.ok('a bússola se desvia', Math.abs(Y.mag) > 0.5, Y.mag);
    H.ok('os cristais da ilha acendem', H.U.uVio.value > 0.2, H.U.uVio.value);
    H.ok('Ethan comenta uma única vez', Y.q.some((q) => /bússola/i.test(q.t)) || H.pop(['legend']).some((e) => /bússola/i.test(e[1].t)));
    H.run(540);
    H.ok('depois tudo volta ao normal', Y.mag === 0 && Y.pk === 0 && H.U.uVio.value === 0, [Y.mag, Y.pk]);
    H.at(300, 330, 0);
    H.hora(12);
    Y.pulseT = 0.1;
    H.run(60);
    H.ok('de dia não acontece', !H.pop(['pulse']).length);
  }],
  ['consertar e acender o farol', async (H, g) => {
    const Y = g.story, F = g.world.meta.sites.farol, o = g.pois.sites.get('farol'), R = Y.rescue;
    H.hora(15);
    H.at(F.x, F.z + 14, Math.PI);
    H.run(60);
    const S = o.spots;
    let t = H.ir(S.chave);
    H.ok('sem peças a alavanca explica o que falta', t && /Faltam peças|faltam peças/i.test(t.off || ''), t?.off);
    t = H.ir(S.bateria);
    H.ok('sem a bateria o berço avisa', t && /bateria/i.test(t.off || ''), t?.off);
    for (const k of ['bateria', 'circuito', 'lente']) {
      H.give(k, 1, false);
      t = H.ir(S[k === 'lente' ? 'lampada' : k]);
      const antes = Y.inst.size;
      H.faz(t);
      H.ok(`instala: ${k}`, Y.inst.has(k) && Y.inst.size === antes + 1 && g.inv.count(k) === 0, t?.text || 'sem alvo');
    }
    H.give('antena', 1, false);
    t = H.ir(S.antena);
    H.ok('a antena pede fio', t && /fio/i.test(t.off || ''), t?.off || t?.text);
    H.give('fio', 3, false);
    t = H.ir(S.antena);
    H.faz(t);
    H.ok('instala a antena e gasta dois fios', Y.inst.size === 4 && g.inv.count('fio') === 1, [Y.inst.size, g.inv.count('fio')]);
    H.run(5);
    H.ok('as peças aparecem no lugar', ['lente', 'circuito', 'bateria', 'antena'].every((k) => o.dyn[k].q.visible));
    H.ir(S.chave);
    H.ok('liga a alavanca', H.use(/Ligar o farol/) && Y.on);
    H.run(700);
    H.ok('de dia ninguém enxerga', R.s === 0 && Y.k > 0.8 && !Y.beams[0].visible, { s: R.s, k: Y.k });
    H.hora(21);
    H.run(60);
    const a0 = Y.a;
    H.run(60);
    H.ok('à noite o facho aparece e gira', Y.beams[0].visible && Y.a !== a0, [a0, Y.a]);
    H.pop();
    const n = H.until(() => R.s === 1, 900);
    H.ok('o rádio responde em segundos', R.s === 1 && n < 700, n);
    H.until(() => R.s === 2, 3600);
    const l = H.pop(['legend']).map((e) => e[1].t).filter(Boolean);
    H.ok('a conversa inteira passa na legenda', l.length >= 6 && l.some((q) => /Ethan/.test(q)), l);
    H.run(2);
    H.ok('o navio parte', R.s === 2 && R.ship?.ready && R.ship.G.visible, R.s);
    // Acompanha a rota: sempre em água funda e sem saltos
    let raso = -99, salto = 0, x = R.ship.x, z = R.ship.z;
    H.until(() => {
      const S2 = R.ship, h = g.world.heightAt(S2.x, S2.z);
      if (Math.abs(S2.x) < 1024 && Math.abs(S2.z) < 1024) raso = Math.max(raso, h);
      salto = Math.max(salto, Math.hypot(S2.x - x, S2.z - z));
      x = S2.x;
      z = S2.z;
      return R.s === 3;
    }, 120 * 20, 1 / 20);
    H.ok('navega só em água funda', raso < -9, raso);
    H.ok('sem saltos na rota', salto < 1.2, salto);
    H.until(() => R.s === 4, 40 * 20, 1 / 20);
    H.ok('o bote chega à areia', R.s === 4 && Math.hypot(R.boat.x - R.beach.x, R.boat.z - R.beach.z - 10) < 1, [R.s, R.boat?.x, R.boat?.z]);
    H.ok('o objetivo leva à praia', /praia do farol/.test(H.meta().t) && Y.target() === R.beach, H.meta().t);
  }],
  ['do farol à praia, a pé', async (H, g) => {
    const F = g.world.meta.sites.farol;
    H.hora(9);
    g.story.rescue.load({ s: 4 });
    H.at(F.x + 3.1, F.z + 7.4, 0);
    H.run(40);
    const hp = g.surv.hp;
    let r = H.walk(null, [[-499.4, 778.8], [-498.5, 779.4], [-490.3, 784.5, 13.2], [-489.7, 785.4], [-490.5, 786.15], [-498.5, 792.4], [-499.6, 793.3], [-502, 800], [-502, 813]], { tol: 0.35, stall: 120 });
    H.ok('desce até o bote', r.ok, r);
    H.ok('sem se machucar', g.surv.hp >= hp - 0.5, [hp, g.surv.hp]);
    r = H.walk(null, [[-501.5, 800], [-499.6, 793.4], [-498.5, 792.4], [-490.5, 786.15, 13.2], [-489.7, 785.3], [-490.3, 784.5], [-498.5, 779.4, 20.6], [-499.4, 778.6], [-499.4, 775.8]], { tol: 0.35, stall: 160 });
    H.ok('e consegue subir de volta', r.ok, r);
  }],
  ['embarque, final e volta', async (H, g) => {
    const Y = g.story, R = Y.rescue, ui = __ui, clica = (re) => {
      const b = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && re.test(e.textContent)).pop();
      b?.click();
      return !!b;
    };
    if (ui.state !== 'jogo') ui.enter();
    H.at(-501, 812, 0);
    H.hora(16);
    R.load({ s: 4 });
    H.at(-500, 814.2, 0);
    H.face(-500, 818);
    H.run(30);
    const T0 = g.time.total;
    H.ok('o bote convida a embarcar', H.use(/Embarcar/), g.inter.cur?.text);
    H.ok('pergunta antes, com o jogo parado', ui.paused && clica(/^Voltar$/) && !ui.paused && R.s === 4, [ui.paused, R.s]);
    H.use(/Embarcar/);
    H.ok('aceita', clica(/^Embarcar$/));
    await new Promise((f) => setTimeout(f, 1500));
    H.ok('a cena começa', g.cine === 'final' && R.s === 5 && document.body.classList.contains('cena'), [g.cine, R.s]);
    H.pop();
    __run(60, 1 / 30);
    const cam = g.camera.position.clone();
    H.run(600, 1 / 30);
    H.ok('a câmera acompanha a travessia', cam.distanceTo(g.camera.position) > 20, cam.distanceTo(g.camera.position));
    H.until(() => R.end, 1200, 1 / 30);
    const l = H.pop(['legend']).map((e) => e[1].t).filter(Boolean);
    H.ok('as falas do final passam', l.some((t) => /Sessenta e três/.test(t)) && l.some((t) => /minha mãe/.test(t)), l);
    await new Promise((f) => setTimeout(f, 1500));
    H.ok('mostra a página final', ui.menus.at === 'final' && /Sessenta e três/.test(document.querySelector('#final')?.textContent || ''), ui.menus.at);
    H.ok('continuar na ilha', clica(/Continuar na ilha/));
    await new Promise((f) => setTimeout(f, 1500));
    const p = g.player.ctrl.pos;
    H.ok('volta para a praia, na mesma hora', !g.cine && !ui.paused && R.s === 6 && Math.hypot(p.x + 503, p.z - 809.4) < 4 && Math.abs(g.time.total - T0) < 0.2, [R.s, p.x, p.z, g.time.total - T0]);
    H.ok('o objetivo vira explorar', /Explore o que falta/.test(H.meta().t), H.meta().t);
    // De novo, agora pulando pelo botão
    H.at(-500, 814.2, 0);
    H.face(-500, 818);
    H.use(/Embarcar de novo/);
    clica(/^Embarcar$/);
    await new Promise((f) => setTimeout(f, 1500));
    H.run(30);
    const b = document.querySelector('#pular');
    H.ok('o botão de pular aparece', b && !b.hidden && b.getBoundingClientRect().height >= 44, b?.getBoundingClientRect().height);
    b.click();
    await new Promise((f) => setTimeout(f, 1500));
    H.ok('pular leva ao fim', ui.menus.at === 'final', ui.menus.at);
    H.ok('voltar à capa', clica(/Voltar à capa/));
    await new Promise((f) => setTimeout(f, 1800));
    H.ok('a capa abre limpa', ui.state === 'capa' && !document.body.classList.contains('cena') && g.cine === 'capa', [ui.state, g.cine]);
  }],
  ['salvar em cada etapa do resgate', async (H, g) => {
    const Y = g.story, R = Y.rescue;
    H.at(-501, 800, 0);
    for (const k of ['bateria', 'circuito', 'antena', 'lente']) Y.inst.add(k);
    Y.on = true;
    for (const [s, quer] of [[0, 0], [1, 4], [2, 4], [3, 4], [4, 4], [6, 6]]) {
      if (s === 6) R.load({ s: 6 });
      else {
        R.load(undefined);
        for (let k = 1; k <= s; k++) R.go(k);
        H.run(6);
      }
      const d = JSON.parse(JSON.stringify(__save.collect(g)));
      __save.restore(g, d);
      H.run(4);
      H.ok(`etapa ${s} volta como ${quer}`, R.s === quer && (quer ? R.ship?.ready && R.boat && R.pilot : !R.ship), [R.s, !!R.ship, !!R.boat]);
    }
    H.ok('peças e luz continuam', Y.inst.size === 4 && Y.on && Y.k === 1);
    R.load(undefined);
    H.run(4);
    H.ok('jogo novo não herda o navio', R.s === 0 && !R.ship && !R.boat && !g.lights.extra.some((l) => l === R.lamp && l.c[0] > 0));
  }],
  ['luneta do mirante', async (H, g) => {
    const Y = g.story, M = g.world.meta.sites.mirante, o = g.pois.sites.get('mirante');
    H.hora(11);
    H.at(M.x, M.z, 0);
    H.run(60);
    const s = o.spots.luneta;
    const t = H.faz(H.ir(s, [0.9, 1.3]));
    H.ok('alcança a luneta', t && g.cine === 'luneta', t);
    H.pop();
    const pct = g.explore.pct;
    H.until(() => !g.cine, 2400, 1 / 30);
    const l = H.pop(['legend']).map((e) => e[1].t).filter(Boolean), v = [...Y.facts].filter((f) => f.startsWith('v_'));
    H.ok('varre os marcos visíveis e termina sozinha', !g.cine && v.length >= 3 && l.length === v.length, { v, l });
    H.ok('o que foi visto entra no mapa', g.explore.pct > pct, [pct, g.explore.pct]);
    H.ok('devolve a câmera e o personagem', !g.player.cam.cut && g.player.visible);
    H.use(/luneta/i);
    H.run(20);
    __bus.emit('cineSkip', { k: 'luneta' });
    H.ok('dá para largar no meio', !g.cine && g.player.visible);
  }],
];
