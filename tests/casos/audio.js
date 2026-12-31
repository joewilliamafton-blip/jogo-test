// Áudio: banco, espaço, eventos, ambientes, estados, vozes, música e a mixagem gravada em memória.
import { readdirSync, readFileSync, statSync } from 'node:fs';
const Q = { query: '?q=1&quente&res=0.2' };
export default [
  ['todo evento tem som e todo som tem uso', async (p) => {
    // Lê o código do jogo: nenhum acontecimento novo pode ficar mudo por esquecimento
    const raiz = new URL('../../src/', import.meta.url).pathname, lista = (d) => readdirSync(d).flatMap((f) => (statSync(d + f).isDirectory() ? lista(d + f + '/') : [d + f])), arq = lista(raiz).filter((f) => f.endsWith('.js')), txt = Object.fromEntries(arq.map((f) => [f, readFileSync(f, 'utf8')])), ev = new Set(), som = Object.entries(txt).filter(([f]) => f.includes('/audio/')).map(([, t]) => t).join('\n');
    for (const [f, t] of Object.entries(txt)) {
      if (f.includes('/audio/')) continue;
      for (const m of t.matchAll(/bus\.emit\(([^{)]*?)[,)]/g)) for (const q of m[1].matchAll(/'([A-Za-z0-9]+)'/g)) ev.add(q[1]);
    }
    const r = await p.evaluate(() => ({ s: Object.keys(__SOM.SOUNDS), q: [...__SOM.SILENT], n: Object.keys(H.g.audio.bank.sons) })), res = [], ok = (nome, c, info) => res.push({ nome, ok: !!c, info: info ? JSON.stringify(info) : '' });
    const mudos = [...ev].filter((e) => !r.s.includes(e) && !r.q.includes(e)), mortos = [...r.s, ...r.q].filter((e) => !ev.has(e)), ui = new Set([...txt[raiz + 'ui/ui.js'].matchAll(/'([a-z]+)'/g), ...Object.values(txt).join('\n').matchAll(/sfx\('([a-z]+)'\)/g)].map((m) => m[1]));
    ok(`${ev.size} eventos do jogo têm som ou estão na lista de silêncio`, !mudos.length, mudos);
    ok('nenhum som espera um evento que não existe', !mortos.length, mortos);
    const orfaos = r.n.filter((n) => !(n.startsWith('m_') ? som.includes(n.slice(2)) : n.startsWith('ui_') ? ui.has(n.slice(3)) || som.includes(n) : n.startsWith('passo_') ? som.includes(n.slice(6)) : new RegExp(`['.\\s]${n}['\\s:.,]`).test(som) || Object.values(txt).some((t) => t.includes(`snd: '${n}'`) || t.includes(`pega: '${n}'`))));
    ok(`${r.n.length} sons do banco têm uso`, !orfaos.length, orfaos);
    return res;
  }, { fora: true, ...Q }],

  ['banco: todas as amostras', async (H, g) => {
    const B = g.audio.bank, C = new OfflineAudioContext(1, 1, 48000), ruins = [], emenda = [];
    let n = 0, seg = 0;
    B.max = 1e12;
    for (const nome in B.sons) {
      const S = B.sons[nome];
      for (let i = 0; i < S.v.length; i++) {
        const e = B.get(nome, i, C);
        await e.wait;
        if (!e.buf) {
          ruins.push(nome + i + ' não abriu');
          continue;
        }
        const d = e.buf.getChannelData(0), R = e.buf.sampleRate, quer = e.dur + e.m * 2;
        let pk = 0, nan = 0;
        for (let j = 0; j < d.length; j++) {
          const a = Math.abs(d[j]);
          if (!(a <= 4)) nan++;
          if (a > pk) pk = a;
        }
        if (nan || pk < 0.02 || pk * e.g > 1.6) ruins.push(`${nome}${i} pico ${pk.toFixed(2)} ganho ${e.g} nan ${nan}`);
        if (Math.abs(e.buf.duration - quer) > 0.07) ruins.push(`${nome}${i} dura ${e.buf.duration.toFixed(2)}, esperado ${quer.toFixed(2)}`);
        if (S.loop) {
          // O fim do laço continua no começo: mesmo volume dos dois lados e nenhum degrau maior que o próprio som
          const a = Math.round(e.m * R), b = Math.round((e.m + e.dur) * R), w = Math.round(0.03 * R), rms = (i0, i1, f) => {
            let q = 1e-12;
            for (let j = i0; j < i1; j++) q += f(j) ** 2;
            return Math.sqrt(q / (i1 - i0));
          };
          const ds = rms(b - w, b, (j) => d[j] - d[j - 1]), sal = Math.abs(d[a] - d[b - 1]) / ds, dif = Math.abs(20 * Math.log10(rms(a, a + w, (j) => d[j]) / rms(b, b + w, (j) => d[j])));
          if ((sal > 5 && Math.abs(d[a] - d[b - 1]) > pk * 0.004) || dif > 1.5) emenda.push(`${nome}${i} degrau ${sal.toFixed(1)} volume ${dif.toFixed(1)} dB`);
        }
        n++;
        seg += e.dur;
        B.cache.clear();
      }
    }
    H.ok('amostras íntegras, na duração certa e sem estouro', !ruins.length, ruins.slice(0, 8));
    H.ok('laços emendam sem corte', !emenda.length, emenda.slice(0, 10));
    H.ok('banco completo', n > 590 && seg > 1000, `${n} amostras, ${seg.toFixed(0)} s`);
  }, Q],

  ['espaço, estados e vozes', async (H, g) => {
    const A = g.audio;
    A.unlock();
    H.hora(12);
    H.at(-600, 215, 0);
    g.weather.load({ kind: 'limpo', left: 9, wet: 0 });
    H.run(30);
    H.draw(1);
    A.tick(0.1);
    // Direita e esquerda conforme a câmera
    const L = A.L, dir = (r, f, far = 100) => ({ ...A.space(L.x + L.rx * r + L.fx * f, L.y, L.z + L.rz * r + L.fz * f, 3, far) });
    H.ok('fonte à direita soa à direita', dir(10, 0).pan > 0.7, dir(10, 0).pan.toFixed(2));
    H.ok('fonte à esquerda soa à esquerda', dir(-10, 0).pan < -0.7, dir(-10, 0).pan.toFixed(2));
    H.ok('fonte em frente fica no centro', Math.abs(dir(0, 10).pan) < 0.05, dir(0, 10).pan.toFixed(2));
    const g1 = dir(0, 2).g, g2 = dir(0, 12).g, g3 = dir(0, 50).g, g4 = dir(0, 101).g;
    H.ok('o volume cai com a distância e zera no limite', g1 === 1 && g2 < 0.35 && g3 < g2 / 2 && g3 > 0 && g4 === 0, [g1, g2, g3, g4].map((v) => v.toFixed(3)));
    H.ok('longe perde agudos; atrás soa mais fechado', dir(0, 90).lp < dir(0, 9).lp * 0.8 && dir(0, -9).lp < dir(0, 9).lp * 0.8, [dir(0, 9).lp, dir(0, 90).lp, dir(0, -9).lp].map(Math.round));

    // Volumes dos ajustes
    const V = { ...__ui.cfg.v }, set = (k, v) => __bus.emit('settings', { v: { ...V, [k]: v }, k }), F = [];
    // Contexto de prova: os valores agendados aparecem na mixagem
    const nivel = async (bus) => H.mede(await H.fita(1.4, (t) => t === 0 && A.play('ui_ok', { bus, dr: 0, cd: 0 }), { quadros: 0 })).max;
    A.ambient.film = {};
    A.music.quiet = 1e9;
    for (const [bus, k] of [['fx', 'efeitosSom'], ['amb', 'ambiente'], ['mus', 'musica'], ['ui', 'interface']]) {
      set(k, V[k]);
      const a = await nivel(bus);
      set(k, 0);
      const z = await nivel(bus);
      set(k, 100);
      const m = await nivel(bus);
      set(k, V[k]);
      F.push([k, a, z, m]);
      H.ok(`volume "${k}": 0 cala, 100 sobe`, z < -65 && a > -40 && m > a + 0.5, [a, z, m]);
    }

    // Estados: água, pausa, desmaio
    const brilho = async (f0) => {
      const f = await H.fita(1.6, (t) => t === 0.8 && A.play('vidro', { i: 0, dr: 0, cd: 0 }), { quadros: 0 });
      // Quanto da energia está acima de 2,5 kHz: quatro filtros simples em série
      const k = 1 - Math.exp(-6.283 * 2500 / f.sr), y = [0, 0, 0, 0];
      let hi = 0, lo = 1e-12;
      for (let i = Math.floor(0.8 * f.sr); i < f.L.length; i++) {
        let x = f.L[i];
        lo += x * x;
        for (let j = 0; j < 4; j++) (y[j] += (x - y[j]) * k), (x -= y[j]);
        hi += x * x;
      }
      return 10 * Math.log10(hi / lo);
    };
    const ar = await brilho();
    A.under = true;
    const agua = await brilho();
    A.under = false;
    A.paused = true;
    const pausa = await brilho();
    A.paused = false;
    H.ok('debaixo da água os agudos somem', agua < ar - 12, [ar, agua].map((v) => v.toFixed(1)));
    H.ok('pausa abafa o mundo', pausa < ar - 9, [ar, pausa].map((v) => v.toFixed(1)));

    // Muitas fontes ao mesmo tempo respeitam o teto; as importantes ficam
    let max = 0;
    const f = await H.fita(2, (t) => {
      if (t === 0.2) for (let i = 0; i < 60; i++) A.play('passo_pedra', { x: L.x + i * 0.2, y: L.y, z: L.z + 2, cd: 0, i: i % 6 });
      if (t === 0.3) for (let i = 0; i < 40; i++) A.play('vidro', { x: L.x, y: L.y, z: L.z + 2 + i * 0.1, cd: 0, i: i % 5 });
      if (t === 0.4) A.play('trovaoPerto', { pri: 3, cd: 0 });
      max = Math.max(max, A.voices.length);
      if (t === 0.6) F.trovao = A.voices.some((q) => q.name === 'trovaoPerto');
    }, { quadros: 0 });
    A.ambient.film = null;
    H.ok('teto de vozes respeitado', max <= A.max && max > A.max * 0.6, `${max} de ${A.max}`);
    H.ok('som importante toma o lugar de um fraco', F.trovao);
    H.ok('mistura cheia não estoura', H.mede(f).pico < 0, H.mede(f).pico);
    const h0 = A.hist.length;
    for (let i = 0; i < 5; i++) A.play('machado', {});
    H.ok('repetição no mesmo instante toca uma vez só', A.hist.length === h0 + 1, A.hist.length - h0);
  }, Q],

  ['ambiente de cada região', async (H, g) => {
    const A = g.audio, B = A.ambient;
    A.unlock();
    const em = (x, z, h, o = {}) => {
      H.hora(h);
      g.weather.load({ kind: o.k || 'limpo', left: 9, wet: o.k ? 1 : 0 });
      H.at(x, z, 0, o.y);
      if (o.cave) g.caves.sync(x, o.y, z);
      H.run(o.n || 40);
      for (let i = 0; i < 30; i++) A.tick(0.1);
      return Object.fromEntries(Object.entries(B.bed).filter(([, l]) => l && l.v > 0.02).map(([k, l]) => [k, +l.v.toFixed(2)]));
    };
    const v = (o, k) => o[k] || 0;
    let a = em(-82, 352, 12);
    H.ok('praia: mar em primeiro plano, sem grilos', v(a, 'mar') > 0.5 && !a.grilos && !a.caverna, a);
    a = em(240, 20, 12);
    const n = em(240, 20, 22), t = em(240, 20, 14, { k: 'tempestade', n: 400 });
    H.ok('selva de dia: insetos, folhas e cigarras', v(a, 'insetos') > 0.5 && v(a, 'folhas') > 0.2 && v(a, 'cigarras') > 0.2 && !a.grilos, a);
    H.ok('selva à noite: grilos no lugar das cigarras', v(n, 'grilos') > 0.6 && !n.cigarras, n);
    H.ok('temporal: chuva nas folhas e vento forte, insetos calam', v(t, 'chuvaFolha') > 0.6 && v(t, 'chuvaForte') > 0.3 && v(t, 'folhas') > v(a, 'folhas') * 2 && !t.cigarras, t);
    a = em(-250, -600, 12);
    H.ok('neve: vento, nada de insetos', v(a, 'vento') > 0.25 && !a.insetos && !a.cigarras, a);
    a = em(380, -560, 12);
    H.ok('vulcão: ronco e fumarolas', v(a, 'vulcao') > 0.4 && v(a, 'fumarola') > 0.2, a);
    a = em(20, -190, 12);
    H.ok('cachoeira domina perto da queda', v(a, 'cachoeira') > 0.3, a);
    a = em(-172, 246, 12);
    H.ok('margem do rio: água corrente', v(a, 'rio') + v(a, 'riacho') > 0.5, a);
    const al = g.world.meta.sites.altar;
    a = em(al.x, al.z + 8, 21);
    H.ok('altar: os cristais cantam', v(a, 'cristal') > 0.5, a);
    // Caverna: o mundo de fora some e o eco entra
    const cv = g.caveData.c_violeta, [cx, , cz] = cv.world(-1.1, 28), cy = cv.d.y - 2.8;
    a = em(cx, cz, 12, { y: cy, cave: 1 });
    H.ok('gruta: silêncio próprio, sem insetos nem folhas', v(a, 'caverna') > 0.6 && !a.insetos && !a.folhas && g.caves.k > 0.8, { ...a, k: +g.caves.k.toFixed(2) });
    H.ok('gruta: eco ligado', A.echo > 0.5 && A.room === 'c_violeta' && A.sw > 0.2, [A.echo, A.room, A.sw]);
    // Fogueira acesa soa onde está
    g.caves.reset?.();
    em(-600, 215, 12);
    const p = g.player.ctrl.pos, fg = g.build.spawn('fogueira', p.x + 3, g.world.heightAt(p.x + 3, p.z), p.z, 0, {});
    fg.fuel = 9;
    fg.lit = true;
    H.run(30);
    for (let i = 0; i < 12; i++) A.tick(0.1);
    H.ok('fogueira acesa crepita', B.bed.fogo0?.v > 0.4, B.bed.fogo0?.v);
    fg.lit = false;
    for (let i = 0; i < 12; i++) A.tick(0.1);
    H.ok('fogueira apagada se cala', B.bed.fogo0.v === 0);
    // Volta pelo mundo: a memória não passa do teto
    await new Promise((r) => setTimeout(r, 400));
    H.ok('memória de sons dentro do limite', A.bank.bytes <= A.bank.max * 1.15, `${(A.bank.bytes / 1e6).toFixed(1)} de ${A.bank.max / 1e6} MB`);
  }, Q],

  ['ações do jogador soam', async (H, g) => {
    const A = g.audio, c = g.player.ctrl, nomes = () => A.hist.map((q) => q.n), tem = (...k) => k.every((n) => nomes().includes(n)), zera = () => (A.hist.length = 0);
    g.god = true;
    A.unlock();
    H.hora(11);
    // O teste anda mais rápido que o relógio: o ouvido acompanha cada quadro
    const up = g.update.bind(g);
    g.update = (dt) => {
      up(dt);
      A.listen();
    };
    // Passos por superfície, no lugar do pé
    const anda = (x, z, n = 150) => {
      H.at(x, z, 0);
      zera();
      H.key('up', 1);
      H.run(n);
      H.key('up', 0);
      return nomes().filter((q) => q.startsWith('passo_'));
    };
    for (const [nome, x, z, som] of [['areia', -95, 345, 'passo_areia'], ['mata', 240, 20, 'passo_mata'], ['neve', -250, -600, 'passo_neve'], ['campo', -600, 215, 'passo_grama']]) {
      const p = anda(x, z), q = p.filter((s) => s === som).length;
      H.ok(`andar em ${nome} soa como ${som.slice(6)}`, q >= 3 && q >= p.length * 0.6, p);
    }
    H.at(-600, 215, 0);
    zera();
    H.tap('jump');
    H.run(70);
    H.ok('pulo e queda no chão', tem('roupa') && nomes().filter((n) => n.startsWith('passo_')).length >= 2, nomes());
    // Machado, queda da árvore e impacto
    H.at(240, 20, 0);
    H.give('machadoF');
    let best = null, bd = 1e9;
    g.veg.treesNear(240, 20, 40, (t, d2) => {
      const s = __SP(g.veg.tk[t]);
      if (!g.veg.tst[t] && ['ipe', 'embauba', 'jatoba'].includes(s.id) && d2 < bd) (bd = d2), (best = t);
    });
    const tx = g.veg.tx[best], tz = g.veg.tz[best], r = g.veg.treeRadius(best) + 0.95;
    let ok = false;
    for (let a = 0; a < 6.2 && !ok; a += 0.5) {
      H.at(tx + Math.sin(a) * r, tz + Math.cos(a) * r, 0);
      H.face(tx, tz);
      H.run(20);
      ok = !!g.equip.tgt;
    }
    zera();
    H.ev.length = 0;
    H.key('attack', 1);
    H.until(() => H.ev.some((e) => e[0] === 'treeFall'), 3600);
    H.key('attack', 0);
    const caiu = H.ev.some((e) => e[0] === 'treeFall'), golpes = nomes().filter((n) => n === 'machado' || n === 'cortaMole').length, ch = H.ev.filter((e) => e[0] === 'chop').length;
    H.ok('cada golpe na madeira soa uma vez', caiu && golpes === ch && ch > 2, `${golpes} sons, ${ch} golpes`);
    H.until(() => H.ev.some((e) => e[0] === 'treeImpact'), 900);
    H.ok('árvore tomba e bate no chão', (tem('tombaG') || tem('tombaP')) && (tem('impactoG') || tem('impactoP')), nomes().filter((n) => /tomba|impacto|copa/.test(n)));
    const iT = nomes().findIndex((n) => n.startsWith('tomba')), iI = nomes().findIndex((n) => n.startsWith('impacto'));
    H.ok('primeiro o estalo, depois o impacto', iT >= 0 && iI > iT);
    // Fabricar e falhar
    H.at(-600, 215, 0);
    for (const [id, n] of [['galho', 6], ['pedra', 5], ['fibra', 6]]) g.inv.add(id, n);
    zera();
    const rc = __RC.find((q) => q.out === 'machado'), er = g.craft.craft(rc);
    H.until(() => !g.craft.busy, 900);
    H.ok('fabricar: trabalho e depois o aviso de pronto', !er && tem('trabalho', 'ui_criar') && nomes().indexOf('trabalho') < nomes().indexOf('ui_criar'), er || nomes());
    // Água: mergulho, braçadas e subida
    H.at(-172, 270, 0);
    const l = g.world.meta.lakes.find((q) => q.id === 'central');
    H.at(l.x, l.z, 0, l.level + 2.5);
    zera();
    H.run(60);
    H.key('up', 1);
    for (let i = 0; i < 40; i++) {
      H.run(6);
      A.tick(0.1);
    }
    H.key('up', 0);
    H.ok('cair na água espirra e nadar tem braçadas', (tem('mergulho') || tem('respingo')) && nomes().filter((n) => n === 'bracada').length >= 2, nomes());
    // Bichos
    zera();
    const e = { sp: 'onca', x: c.pos.x + 6, y: c.pos.y, z: c.pos.z, s: 1 };
    for (const k of ['growl', 'charge', 'hurt']) __bus.emit('animal', { ...e, k });
    H.ok('onça rosna e esturra', tem('oncaRosna', 'oncaEsturra'), nomes());
    zera();
    __bus.emit('lightning', { d: 300, x: c.pos.x, z: c.pos.z + 300, delay: 0.9 });
    __bus.emit('lightning', { d: 1300, x: c.pos.x, z: c.pos.z + 1300, delay: 3.8 });
    H.ok('trovão perto e longe são diferentes', tem('trovaoPerto', 'trovaoLonge'));
    H.ok('nenhum som pedido falta no banco', !A.miss?.size, [...(A.miss || [])]);
  }, Q],

  ['música adaptativa', async (H, g) => {
    const A = g.audio, M = A.music, S = __SOM.SCORES, ruins = [];
    A.unlock();
    g.god = true;
    for (const id in S) for (let s = 1; s < 5; s++) {
      const c = __SOM.compile(id, s);
      for (const e of c.ev) {
        if (e.n > 0) {
          const r = M.pick(e.inst, e.n)[1];
          if (r < 0.7 || r > 1.45) ruins.push(`${id} ${e.inst} ${e.n} ×${r.toFixed(2)}`);
        }
        if (!(e.t >= 0 && e.t < c.T + 0.1 && e.d > 0 && e.v > 0)) ruins.push(`${id} nota fora do tempo ${e.t}`);
      }
    }
    H.ok(`${Object.keys(S).length} peças dentro do alcance dos instrumentos`, !ruins.length, ruins.slice(0, 6));
    // Volume planejado, com a mesa de som real
    A.ambient.film = {};
    M.quiet = 1e9;
    for (const [id, alvo] of [['tema', -17.5], ['selva', -24], ['noite', -25], ['vulcao', -22.5], ['final', -16.5]]) {
      const f = await H.fita(Math.min(50, __SOM.compile(id, 1).T), (t) => t === 0 && M.play(id), { quadros: 0 }), m = H.mede(f);
      H.ok(`"${id}" perto de ${alvo} LUFS, sem estourar`, Math.abs(m.lufs - alvo) < 2.5 && m.pico < -0.5 && !m.nan, m);
    }
    // Estalo: uma amostra que salta sozinha e volta. Os maiores são procurados em todas as peças longas
    const salta = [];
    for (const id of ['praia', 'campina', 'escura', 'cristal', 'neve', 'deserto', 'gruta', 'acordar', 'manha', 'luz']) {
      const f = await H.fita(Math.min(48, __SOM.compile(id, 1).T), (t) => t === 0 && M.play(id), { quadros: 0 });
      let m = 0, k = 0;
      for (let j = 1; j < f.L.length - 1; j++) {
        const q = Math.min(Math.abs(f.L[j] - f.L[j - 1]), Math.abs(f.L[j] - f.L[j + 1])) * ((f.L[j] - f.L[j - 1]) * (f.L[j] - f.L[j + 1]) > 0);
        if (q > m) (m = q), (k = j);
      }
      if (m > 0.12) salta.push(`${id} ${m.toFixed(2)} em ${(k / f.sr).toFixed(2)} s`);
    }
    H.ok('nenhum estalo nas peças', !salta.length, salta);
    A.ambient.film = null;
    // Cada lugar chama a sua peça
    const quer = (x, z, h) => {
      H.hora(h);
      H.at(x, z, 0);
      for (let i = 0; i < 20; i++) A.ambient.update(0.1);
      return M.want();
    };
    const w = { selva: quer(240, 20, 12), noite: quer(240, 20, 23), neve: quer(-250, -600, 12), vulcao: quer(380, -560, 12), campina: quer(-600, 215, 12) };
    H.ok('a região e a hora escolhem a peça', w.selva === 'selva' && w.noite === 'noite' && w.neve === 'neve' && w.vulcao === 'vulcao' && w.campina === 'campina', w);
    // Silêncio, peça, silêncio de novo
    const log = [];
    await H.fita(110, (t) => {
      if (t === 0) M.quiet = 3;
      const id = M.run[0]?.id || '-';
      if (log.at(-1)?.[0] !== id) log.push([id, t]);
    }, { quadros: 0 });
    H.ok('a peça entra, termina e deixa silêncio', log.length === 3 && log[1][0] === 'campina' && log[2][0] === '-' && 110 - log[2][1] + M.quiet > 45, [log, M.quiet]);
    // Perigo: percussão sobe, a peça sai, e depois tudo se aquieta
    let k = 0, on = 0, off = 0, som = 0;
    M.level = () => k;
    const f = await H.fita(26, (t) => {
      if (t === 0) (M.quiet = 1e9), M.play('campina');
      k = t > 5 && t < 14 ? 1 : 0;
      if (M.dg && !on) on = t;
      if (on && !M.dg && !off) off = t;
      if (t > 9 && M.run.some((p) => !p.out)) som++;
    }, { quadros: 0 });
    delete M.level;
    const a = H.mede(f, 1, 5), b = H.mede(f, 8, 14);
    H.ok('perigo entra em menos de 1,5 s e a peça se retira', on > 5 && on < 6.6 && !som, [on, som]);
    H.ok('perigo fica mais forte que a peça calma', b.lufs > a.lufs + 2, [a.lufs, b.lufs]);
    H.ok('a percussão termina depois do perigo', off > 14 && off < 25, off);
    H.ok('não sobra peça presa na memória', !M.run.length && !M.dg);
  }, Q],

  ['mixagem do mundo', async (H, g) => {
    const A = g.audio;
    A.unlock();
    g.god = true;
    A.music.quiet = 1e9;
    const cena = async (x, z, h, k, T = 8) => {
      H.hora(h);
      g.weather.load({ kind: k || 'limpo', left: 9, wet: k ? 1 : 0 });
      H.at(x, z, 0);
      H.run(k ? 300 : 30);
      A.voices.length = 0;
      return H.mede(await H.fita(T));
    };
    const R = {};
    for (const [n, a, b] of [['campina', [-600, 215, 10], [-36, -24]], ['selva', [240, 20, 11], [-33, -20]], ['selva à noite', [240, 20, 22], [-32, -19]], ['praia', [-82, 352, 12], [-28, -15]], ['cachoeira', [20, -190, 12], [-22, -12]], ['neve', [-250, -600, 12], [-36, -24]], ['temporal', [240, 20, 15, 'tempestade'], [-23, -10]]]) {
      const m = (R[n] = await cena(...a));
      H.ok(`${n}: volume entre ${b[0]} e ${b[1]} LUFS, pico sob controle`, m.lufs > b[0] && m.lufs < b[1] && m.pico <= -0.4 && !m.nan, m);
    }
    H.ok('temporal bem mais alto que o campo calmo', R.temporal.lufs > R.campina.lufs + 7, [R.campina.lufs, R.temporal.lufs]);
    // Andar se ouve por cima do ambiente
    H.hora(10);
    g.weather.load({ kind: 'limpo', left: 9, wet: 0 });
    H.at(-600, 215, 0);
    H.run(30);
    const p = await H.fita(5, (t) => H.key('up', t > 0.3));
    H.key('up', 0);
    const m = H.mede(p, 1, 5);
    H.ok('passos sobressaem no campo', m.max > R.campina.lufs + 2, [R.campina.lufs, m]);
  }, Q],
];
