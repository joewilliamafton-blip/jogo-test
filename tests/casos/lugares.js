// Lugares da ilha: cada caixa e anotação é alcançada a pé, com o personagem de verdade; trancas, móveis fixos, ir embora e voltar.
// As funções rodam dentro da página, por isso cada caso repete o que precisa.
const busca = async (H, g) => {
  g.wild.blind = true;
  g.god = true;
  const L = new URLSearchParams(location.search).get('lugares').split(',');
  for (const id of L) {
    // Os tesouros afundados pedem mergulho: têm teste próprio em cavernas.js
    const r = H.vasculha(id, ['c_mar:fundo', 'c_sombra:fundo']);
    H.ok(`${id}: ${r.total} caixas e anotações alcançadas a pé e usadas`, r.total > 0 && r.certo === r.total, r.falhas.length ? r.falhas : { passos: Math.round(r.passos), nos: r.nos });
  }
};
const Q = '?q=0&quente&res=0.3&lugares=';

export default [
  ['a pé: avião, cabana, posto e farol', busca, { query: Q + 'queda,cabana,posto,farol' }],
  ['a pé: castelo', busca, { query: Q + 'castelo' }],
  ['a pé: cidadela, templo, altar e santuário', busca, { query: Q + 'cidadela,templo,altar,santuario' }],
  ['a pé: navio, acampamento, estação, agulhas e mirante', busca, { query: Q + 'naufragio,acampamento,estacao,agulhas,mirante' }],
  ['a pé: as cinco cavernas', busca, { query: Q + 'c_mar,c_violeta,c_gelo,c_fogo,c_sombra' }],
  ['trancas pedem a ferramenta certa', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const P = g.pois, perto = (L) => [g.inter.cur, g.inter.alt].find((q) => q && Math.hypot(q.x - L.x, q.z - L.z) < 0.06);
    const T = [['queda:bateria', 'martelo'], ['posto:antena', 'martelo'], ['cidadela:bau', 'picaretaF'], ['c_gelo:gelo', 'picareta']];
    for (const [id, tool] of T) {
      const M = H.lugar(id.split(':')[0]), L = P.loot.find((l) => l.id === id), r = H.visita(M, { x: L.x, y: L.y + (L.T?.y || 0.05), z: L.z });
      if (!r.ok) {
        H.ok(`${id}: chega até ela`, false, r.por);
        continue;
      }
      g.inv.clear();
      H.run(8);
      let t = perto(L);
      H.ok(`${id}: explica o que falta`, /martelo|picareta/i.test(t?.off || ''), t?.off);
      H.tap(t === g.inter.cur ? 'interact' : 'use');
      H.run(60);
      H.ok(`${id}: sem ferramenta continua fechada`, !P.opened.has(id));
      H.give(tool, 1);
      H.run(8);
      t = perto(L);
      H.ok(`${id}: com ${tool} libera`, t && !t.off, t?.off || t?.text);
      H.pop();
      H.tap(t === g.inter.cur ? 'interact' : 'use');
      H.until(() => P.opened.has(id) && !g.busy, 240);
      H.ok(`${id}: abre, bate na ferramenta e entrega`, P.opened.has(id) && H.pop(['clank']).length > 0 && L.items.every(([i]) => g.inv.count(i)), g.inv.s.filter(Boolean).map((s) => s.id));
    }
  }],
  ['móveis fixos servem, guardam estado e voltam ao começo', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const B = g.build, F = B.list.filter((b) => b.fixed), conta = {};
    for (const b of F) conta[b.k] = (conta[b.k] || 0) + 1;
    H.ok('camas, fornos, bancadas, fogueiras e caixa estão na ilha', conta.cama === 4 && conta.forno === 3 && conta.bancada === 3 && conta.fogueira === 6 && conta.caixa === 1, conta);
    const txt = () => [g.inter.cur, g.inter.alt].filter(Boolean).map((t) => t.text).join(' | ');
    for (const b of F) {
      const site = [...g.pois.sites.keys()].find((k) => String(b.id).startsWith(k)) || '';
      if (b.cave) {
        g.goto(b.x, b.z + 1.2, 0, b.y);
        g.caves.sync(b.x, b.y, b.z);
      } else H.at(b.x, b.z, 0, b.y + 0.4);
      g.pois.sync(b.x, b.z);
      H.run(10);
      const f = g.phys.cast(b.x + 0.05, b.y + 0.25, b.z + 0.05, 0, -1, 0, 1.2, undefined, null, (c) => g.phys.info.get(c.handle)?.type !== 'build');
      H.ok(`${b.id}: apoiado no chão`, f && Math.abs(f.y - b.y) < 0.16, f && [f.y, b.y, f.info?.type]);
      const s = { x: b.x, y: b.y + 0.3, z: b.z };
      let t = null;
      // Forno se usa pela boca; pela janela da estação daria para vê-lo, mas não para acender
      for (const d of [1.5, 1.25, 1.75, 2]) if (!t) t = H.ir(s, [d], b.k === 'forno' ? b.yaw : 0);
      H.ok(`${b.id}: oferece uso`, t && { cama: /Dormir|Deitar/, forno: /lenha|forno/i, bancada: /bancada/, fogueira: /lenha|Acender/, caixa: /Abrir caixa/ }[b.k].test(txt()), [site, txt()]);
      if (b.k === 'fogueira' || b.k === 'forno') {
        g.inv.clear();
        H.give('madeira', 4);
        H.give('fibra', 3);
        H.run(10);
        H.use(/lenha/);
        H.give('galho', 2, false);
        H.run(10);
        H.use(/Acender/);
        H.run(20);
        H.ok(`${b.id}: acende e vira estação de trabalho`, b.lit && g.craft.stations().has(b.k === 'forno' ? 'forno' : 'fogo'), [b.lit, b.fuel, txt()]);
      }
      if (b.k === 'bancada') H.ok(`${b.id}: conta como bancada`, g.craft.stations().has('bancada'));
    }
    // A caixa da cabana guarda o que se põe nela
    const cx = F.find((b) => b.k === 'caixa'), n0 = cx.inv.count('tabua');
    H.ok('a caixa da cabana tem tábuas, anzóis e corda', n0 === 4 && cx.inv.count('anzol') === 2 && cx.inv.count('corda') === 1);
    cx.inv.take('tabua', 3);
    cx.inv.add('cristal', 2);
    const fg = F.find((b) => b.k === 'fogueira' && !b.cave), S = JSON.parse(JSON.stringify(__save.collect(g)));
    __save.restore(g, null);
    H.ok('jogo novo: tudo apagado e a caixa com o conteúdo original', F.every((b) => !b.lit) && cx.inv.count('tabua') === 4 && !cx.inv.count('cristal'), [cx.inv.count('tabua'), F.filter((b) => b.lit).map((b) => b.id)]);
    __save.restore(g, S);
    H.ok('carregar: a caixa e o fogo voltam como estavam', cx.inv.count('tabua') === 1 && cx.inv.count('cristal') === 2 && fg.lit && fg.fuel > 1, [cx.inv.count('tabua'), cx.inv.count('cristal'), fg.lit, fg.fuel]);
    // Martelo não desmonta o que é da ilha
    H.at(cx.x, cx.z, 0, cx.y + 0.4);
    H.give('martelo', 1);
    H.ir({ x: cx.x, y: cx.y + 0.25, z: cx.z }, [1.3, 1.6]);
    H.ok('não dá para desmontar os móveis da ilha', !/Desmontar/.test(txt()), txt());
  }],
  ['passear pela ilha inteira não acumula memória', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const P = g.pois, I = g.eng.renderer.info.memory, volta = () => {
      let presos = 0, montados = 0;
      for (const o of P.sites.values()) {
        g.goto(o.s.x + 4, o.s.z + 9, 0);
        H.until(() => o.st === 2 && !P.job, 400);
        montados += o.st === 2;
        if (o.st === 2) H.ok(`${o.id}: tem o que descarregar`, o.mesh.length > 0);
      }
      g.goto(-300, 60, 0);
      H.until(() => !P.job && ![...P.sites.values()].some((o) => o.st === 2 && P.dist(o, -300, 60) > 130), 900);
      H.run(60);
      H.draw(3);
      presos = window.__LOST().length;
      return { presos, montados, geo: I.geometries, tex: I.textures, papeis: P.papers.length, caixas: P.loot.length, corpos: g.phys.rw.bodies.len(), colis: g.phys.rw.colliders.len() };
    };
    const a = volta(), b = volta();
    H.ok('todos os lugares de superfície foram montados nas duas voltas', a.montados >= 14 && b.montados === a.montados, [a.montados, b.montados]);
    H.ok('nenhum lugar visitado fica preso na memória', !a.presos && !b.presos, [a.presos, b.presos]);
    H.ok('a segunda volta não custa mais que a primeira', b.geo - a.geo <= 6 && b.tex - a.tex <= 2 && b.papeis === a.papeis && b.caixas === a.caixas && b.corpos === a.corpos && Math.abs(b.colis - a.colis) <= 4, [a, b]);
  }],
  ['ir embora e voltar', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const P = g.pois, I = g.eng.renderer.info.memory, o = P.sites.get('templo'), s = o.s, D = [-300, 60];
    const conta = () => ({ geo: I.geometries, tex: I.textures, fis: g.phys.statics.size, caixas: P.loot.length, papeis: P.papers.length, luzes: g.lights.extra.length, cena: g.scene.children.length });
    const perto = () => {
      H.at(s.x + 3, s.z + 16, Math.PI);
      H.until(() => o.st === 2 && !P.job, 400);
      H.draw(3);
    }, longe = () => {
      H.at(D[0], D[1], 0);
      H.until(() => !P.job, 600);
      H.run(30);
      H.draw(3);
    };
    perto();
    const L = P.loot.find((l) => l.id === 'templo:u3'), n = P.papers.find((q) => q.o === o);
    P.take(L);
    g.story.open(n.id);
    H.run(120);
    H.ok('a tampa terminou de abrir', L.k === 1, L.k);
    longe();
    H.ok('longe, o lugar sai da memória e fica só a silhueta', o.st === 0 && !o.grp && o.far.layers.isEnabled(0) && !P.loot.some((l) => l.o === o));
    perto();
    const l2 = P.loot.find((l) => l.id === 'templo:u3');
    H.ok('de volta: a urna continua aberta', l2.open && l2.k === 1 && !H.ir({ x: l2.x, y: l2.y + l2.T.y, z: l2.z }, [1.2, 1.5, 1.8]));
    H.ok('de volta: a silhueta some e o detalhe aparece', o.st === 2 && !o.far.layers.isEnabled(0) && o.grp.visible && o.mesh.every((m) => m.geometry.drawRange.count === Infinity && m.frustumCulled));
    // Duas voltas completas: a terceira visita não pode custar mais memória que a segunda
    longe();
    const a0 = conta();
    perto();
    const b0 = conta();
    longe();
    const a1 = conta();
    perto();
    const b1 = conta();
    H.ok('longe: memória igual depois de cada visita', Math.abs(a1.geo - a0.geo) <= 4 && Math.abs(a1.tex - a0.tex) <= 2 && a1.fis === a0.fis && a1.caixas === a0.caixas && a1.luzes === a0.luzes && Math.abs(a1.cena - a0.cena) <= 2, [a0, a1]);
    H.ok('perto: memória igual em cada visita', Math.abs(b1.geo - b0.geo) <= 4 && Math.abs(b1.tex - b0.tex) <= 2 && b1.fis === b0.fis && b1.caixas === b0.caixas && b1.papeis === b0.papeis && b1.luzes === b0.luzes, [b0, b1]);
  }],
  ['chegar perto não engasga', async (H, g) => {
    const P = g.pois, W = [];
    for (const o of P.sites.values()) {
      if (o.st) P.dispose(o);
      // Menor tempo de cada passo em três montagens: descarta a coleta de lixo do navegador
      let M = null;
      for (let v = 0; v < 3; v++) {
        const it = P.make(o), L = [];
        for (let r, t; ; ) {
          t = performance.now();
          r = it.next();
          L.push(performance.now() - t);
          if (r.done) break;
        }
        P.dispose(o);
        M = M ? M.map((q, i) => Math.min(q, L[i] ?? q)) : L;
      }
      W.push([o.id, M.length, +Math.max(...M).toFixed(1), Math.round(M.reduce((a, b) => a + b))]);
    }
    W.sort((a, b) => b[2] - a[2]);
    // Em máquina de teste carregada os tempos dobram; o limite pega só regressão grande
    H.ok('nenhum passo de montagem trava um quadro', W[0][2] < 16, W.slice(0, 5));
    // Meia montagem não deixa nada quebrado: aproxima, foge e volta
    const o = P.sites.get('castelo'), s = o.s;
    g.wild.blind = true;
    H.at(s.x + o.R + 60, s.z, 0);
    H.run(30);
    H.ok('começa a montar antes de chegar', o.st === 1 || o.st === 2, o.st);
    H.at(620, -160, 0);
    H.run(30);
    H.at(s.x + o.R + 60, s.z, 0);
    H.until(() => o.st === 2, 600);
    H.draw(2);
    H.ok('retoma e termina a montagem', o.st === 2 && o.grp.visible && P.loot.filter((l) => l.o === o).length === 8, [o.st, P.loot.filter((l) => l.o === o).length]);
  }],
  ['acordar dentro do avião: machado, passagem emperrada e saída', async (H, g) => {
    g.wild.blind = true;
    __save.restore(g, null);
    H.run(60);
    const P = g.pois, p = g.player.ctrl.pos, s = P.spot('queda', 'acordar'), fora = P.spot('queda', 'saida'), Q = P.quebras.find((q) => q.id === 'queda:saida'), d = (a) => Math.hypot(p.x - a.x, p.z - a.z);
    H.ok('acorda no corredor, em pé no piso do avião', d(s) < 0.3 && Math.abs(p.y - s.y) < 0.12 && g.player.ctrl.grounded, [d(s), p.y - s.y]);
    H.ok('o piso fica acima da areia', p.y - g.world.heightAt(p.x, p.z) > 0.5, p.y - g.world.heightAt(p.x, p.z));
    H.ok('o primeiro objetivo é sair', /saída/.test(g.story.goals()[0].t), g.story.goals()[0].t);
    const anda = (a, n) => {
      H.face(a.x, a.z);
      H.key('up', 1);
      H.until(() => d(a) < 0.6, n);
      H.key('up', 0);
      H.run(4);
    };
    anda(fora, 300);
    H.ok('a ferragem segura quem tenta passar', d(fora) > 2, d(fora));
    // Sem ferramenta a chapa cede aos poucos
    H.run(10);
    const h0 = Q.hp;
    H.ok('perto da ferragem aparece a opção de arrombar', /Arrombar/.test(g.inter.cur?.text), g.inter.cur?.text);
    H.tap('interact');
    H.run(60);
    H.ok('de mãos vazias a chapa cede devagar', Q.hp < h0 && Q.hp > h0 - 0.5, Q.hp);
    const m = P.loot.find((l) => l.id === 'queda:machado');
    H.at(s.x, s.z, 0, s.y);
    anda({ x: s.x + (s.x - fora.x) * 1.42, z: s.z + (s.z - fora.z) * 1.42 }, 330);
    H.run(6);
    H.ok('anda pelo corredor até o cockpit', d(m) < 2.3, [d(m), d(s)]);
    H.faz(H.ir(m, [1.0, 1.3, 1.5]) || H.ir(m, [0.8]));
    H.ok('pega o machado de emergência e já empunha', g.inv.count('machadoE') === 1 && g.held?.id === 'machadoE', g.held?.id);
    H.at(s.x, s.z, 0, s.y);
    anda(fora, 300);
    let n = 0;
    for (; n < 6 && !Q.open; n++) {
      H.run(6);
      H.tap('interact');
      H.run(70);
    }
    H.ok('três golpes de machado abrem a passagem', Q.open && n <= 3 && P.broken.has('queda:saida'), n);
    H.run(50);
    anda(fora, 240);
    H.ok('sai andando para a areia', d(fora) < 1.6 && g.player.ctrl.grounded, d(fora));
    const v = JSON.parse(JSON.stringify(P.save()));
    P.load(v);
    H.ok('a passagem continua aberta depois de salvar e voltar', Q.open && !g.phys.statics.has(Q.cell));
    P.load(undefined);
    H.ok('jogo novo fecha a passagem de novo', !Q.open && g.phys.statics.has(Q.cell));
    P.load({ o: [] });
    H.ok('jogo salvo antes do avião novo encontra a passagem livre', Q.open);
    // Mala com cadeado: pede machado, abre em dois golpes e entrega o que tem
    const L = P.loot.find((l) => l.id === 'queda:m9');
    H.at(s.x, s.z, 0, s.y);
    g.inv.clear();
    H.ir(L, [0.9, 1.1, 1.3]);
    const t = () => [g.inter.cur, g.inter.alt].find((q) => /cadeado/.test(q?.text || ''));
    H.ok('sem machado a mala explica o cadeado', /machado/.test(t()?.off || ''), t()?.off);
    H.give('machado');
    H.run(8);
    H.ok('com qualquer machado dá para tentar', t() && !t().off, t()?.off);
    for (let k = 0; k < 3 && !L.open; k++) {
      H.tap(t() === g.inter.cur ? 'interact' : 'use');
      H.run(75);
    }
    H.ok('o cadeado parte e a mala entrega a faca', L.open && g.inv.count('faca') === 1, [L.open, L.hp]);
    H.run(60);
    H.ok('a tampa termina aberta', L.k === 1, L.k);
  }],
  ['a montagem em partes não tira nada do lugar, e a porta dos pilotos está livre', async (H, g) => {
    // Cada lugar é montado inteiro e depois partido em toda pausa: os vértices precisam cair no mesmo ponto
    const { Site } = __KIT, CH = ['g', 'gl', 'em', 'dc', 'gd', 'cr', 'wa', 'mo'], rnd = Math.random, fora = [];
    const soma = (o, parte) => {
      let s = 7;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const S = new Site(o.w, o.id, o.s, o.d.o);
      for (const _ of o.d.f(S, g)) if (parte) S.part();
      S.secao();
      Math.random = rnd;
      return CH.map((k) => {
        const r = [0, 0, 0, 0, 0];
        for (const p of S.parts) for (let P = p[k].p, i = 0; i < P.length; i += 3) r[0]++, r[1] += P[i], r[2] += P[i + 1], r[3] += P[i + 2], r[4] += P[i] ** 2 + P[i + 1] ** 2 + P[i + 2] ** 2;
        return r;
      });
    };
    for (const [id, o] of g.pois.sites) {
      const a = soma(o, 0), b = soma(o, 1);
      if (a.some((r, k) => r.some((v, i) => Math.abs(v - b[k][i]) > 1e-3 * (1 + Math.abs(v))))) fora.push(id);
    }
    H.ok('todos os lugares saem iguais', !fora.length && g.pois.sites.size > 15, fora);
    const a = g.pois.spot('queda', 'acordar'), f = [Math.sin(a.yaw || 0), Math.cos(a.yaw || 0)];
    H.at(a.x + f[0] * 4, a.z + f[1] * 4, a.yaw || 0, a.y);
    H.run(20);
    const r = H.walk(null, [[a.x + f[0] * 7.5, a.z + f[1] * 7.5]], { tol: 0.3, stall: 90 });
    H.ok('dá para entrar andando na cabine dos pilotos', r.ok, r);
    // Nada na frente dos olhos no vão da porta, em três alturas
    const vao = [0.5, 1.0, 1.5].map((y) => g.phys.cast(a.x + f[0] * 5, a.y + y, a.z + f[1] * 5, f[0], 0, f[1], 2.6)?.d ?? 9);
    H.ok('o vão da porta não tem banco nem colisor', vao.every((d) => d > 2.5), vao);
  }],
  ['do lado de fora: o começo é seguro e tem o que fazer', async (H, g) => {
    __save.restore(g, null);
    const f = g.pois.spot('queda', 'fora');
    H.at(f.x, f.z, 0);
    H.run(60);
    const p = g.player.ctrl.pos, livre = [];
    const x0 = p.x, y0 = p.y, z0 = p.z;
    for (let a = 0; a < 8; a++) {
      const q = (a / 8) * 6.283;
      H.at(x0, z0, q, y0);
      H.key('up', 1);
      H.run(75);
      H.key('up', 0);
      livre.push(+Math.hypot(p.x - x0, p.z - z0).toFixed(1));
    }
    H.ok('dá para sair andando em quase toda direção', livre.filter((d) => d > 2.5).length >= 6, livre);
    H.at(x0, z0, 0, y0);
    const caixas = g.pois.loot.filter((l) => Math.hypot(l.x - x0, l.z - z0) < 45).length;
    H.ok('há suprimentos do avião por perto', caixas >= 6, caixas);
    H.draw(12); // as plantas nascem conforme a ilha é desenhada
    const cata = {};
    g.veg.plantsNear(x0, z0, 70, (q) => {
      const i = !q.gone && __PL(q.k).pick;
      if (i) cata[i] = (cata[i] || 0) + 1;
    });
    H.ok('há galho, pedra e fibra soltos para o primeiro machado', cata.galho >= 3 && cata.pedra >= 2 && cata.fibra >= 3, cata);
    H.ok('nenhum bicho perigoso no começo', !g.wild.list.some((a) => ['onca', 'javali'].includes(a.sp) && Math.hypot(a.x - x0, a.z - z0) < 90), g.wild.list.filter((a) => Math.hypot(a.x - x0, a.z - z0) < 90).map((a) => a.sp));
    H.ok('o diário diz o primeiro passo', g.story.goals().length > 0 && /\S/.test(g.story.goals()[0].t || g.story.goals()[0].text || ''), g.story.goals()[0]);
    H.ok('todas as anotações escritas existem em algum lugar', Object.keys(__NOTES).filter((k) => ![...g.pois.sites.values()].some((o) => o.papel.includes(k))).every((k) => k === 'gravuras'), Object.keys(__NOTES).filter((k) => ![...g.pois.sites.values()].some((o) => o.papel.includes(k))));
  }],
];
