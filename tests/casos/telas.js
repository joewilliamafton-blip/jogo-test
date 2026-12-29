// Todas as telas em vários tamanhos: nada fora da tela, cortado, pequeno demais para o dedo, sobreposto ou com texto quebrado.
const roteiro = async (H, g) => {
  const ui = __ui, emPe = innerHeight > innerWidth, [W, A] = emPe ? [innerHeight, innerWidth] : [innerWidth, innerHeight], toque = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  // Celular em pé com o giro travado: o botão do aviso deita o jogo, e o exame mede na orientação de quem joga
  const cx0 = (e) => {
    const r = e && e.getBoundingClientRect();
    return r && emPe ? new DOMRect(r.top, innerWidth - r.right, r.height, r.width) : r;
  }, fis = (x, y) => (emPe ? [innerWidth - y, x] : [x, y]);
  if (emPe) {
    document.getElementById('deita').click();
    for (let i = 0; i < 60 && !document.documentElement.classList.contains('deitado'); i++) await new Promise((r) => setTimeout(r, 50));
    H.ok('o botão do aviso deita o jogo', document.documentElement.classList.contains('deitado') && getComputedStyle(document.getElementById('gire')).display === 'none');
    const c = document.getElementById('tela');
    H.ok('a imagem é desenhada deitada', Math.abs(c.width / c.height - W / A) < 0.01, [c.width, c.height]);
  }
  const vis = (e) => {
    const r = cx0(e);
    if (!r.width || !r.height || e.closest('[hidden]')) return false;
    for (let p = e; p && p !== document; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.05) return false;
      if (p === e) continue;
    }
    return true;
  };
  const rola = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/auto|scroll/.test(s.overflowY + s.overflowX)) return p;
    }
    return null;
  };
  // Termina transições em andamento: elemento a meio caminho de aparecer escaparia do exame
  const assenta = () => document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime < 1e6 && a.finish());
  // Junta os defeitos da tela que está aberta agora
  const exame = () => {
    assenta();
    const o = [], nome = (e) => (e.getAttribute('aria-label') || e.textContent || e.id || e.className).trim().replace(/\s+/g, ' ').slice(0, 34), R = (r) => `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    const dlg = document.querySelector('.confirma'), camada = (e) => (dlg ? dlg.contains(e) : true), bts = [...document.querySelectorAll('button, input')].filter((e) => camada(e) && vis(e));
    const caixas = [];
    for (const b of bts) {
      const r = cx0(b), s = rola(b), n = nome(b);
      let c = r;
      if (s) {
        const q = cx0(s);
        if (r.bottom <= q.top + 1 || r.top >= q.bottom - 1 || r.right <= q.left + 1 || r.left >= q.right - 1) continue;
        c = { left: Math.max(r.left, q.left), top: Math.max(r.top, q.top), right: Math.min(r.right, q.right), bottom: Math.min(r.bottom, q.bottom) };
      } else if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > A + 1) o.push(`fora da tela: ${n} ${R(r)}`);
      if (toque && b.type !== 'range' && Math.min(r.width, r.height) < 27) o.push(`pequeno para o dedo: ${n} ${R(r)}`);
      if (b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') o.push(`texto cortado: ${n}`);
      caixas.push([b, c, n]);
    }
    for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) {
      const [a, r, n] = caixas[i], [b, q, m] = caixas[j];
      if (a.contains(b) || b.contains(a)) continue;
      const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (w > 2 && h > 2 && w * h > 0.06 * Math.min((r.right - r.left) * (r.bottom - r.top), (q.right - q.left) * (q.bottom - q.top))) o.push(`botões sobrepostos: ${n} e ${m} (${Math.round(w)}x${Math.round(h)})`);
    }
    let lidos = 0;
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = it.nextNode(); t; t = it.nextNode()) {
      const e = t.parentElement;
      if (/^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
      const s = t.data.trim();
      if (!s || !camada(e) || !vis(e)) continue;
      lidos++;
      if (/undefined|NaN|\[object|Infinity|\bnull\b/.test(s)) o.push(`texto quebrado: ${s.slice(0, 60)}`);
      if (e.closest('.fita, .bussola, .mapa')) continue;
      const g0 = document.createRange();
      g0.selectNodeContents(t);
      const r = cx0(g0), sc = /auto|scroll/.test(getComputedStyle(e).overflowY) ? e : rola(e);
      if (!sc && (r.left < -2 || r.right > W + 2 || r.top < -2 || r.bottom > A + 2)) o.push(`texto fora da tela: ${s.slice(0, 40)} ${R(r)}`);
      if (sc && !sc.classList.contains('fichas') && sc.scrollWidth > sc.clientWidth + 3) o.push(`folha rola para o lado: ${s.slice(0, 30)}`);
      const cs = getComputedStyle(e);
      if (cs.overflow === 'hidden' && cs.textOverflow !== 'ellipsis' && (r.width > e.clientWidth + 3 || r.height > e.clientHeight + 4)) o.push(`texto cortado: ${s.slice(0, 40)}`);
      if (parseFloat(cs.fontSize) < 9) o.push(`letra miúda ${cs.fontSize}: ${s.slice(0, 30)}`);
    }
    // Tela vazia aos olhos do exame quer dizer exame furado, não tela perfeita
    if (lidos < 2 || !caixas.length) o.push(`nada visível para examinar: ${lidos} textos, ${caixas.length} botões`);
    return [...new Set(o)];
  };
  const ve = (nome, f = exame()) => H.ok(nome, !f.length, f.slice(0, 7).join(' | '));
  // Só a interface importa aqui: a cena 3D não é desenhada
  const q = (n = 2) => {
    g.lite = true;
    __frame(n, 1 / 30);
  };

  // Aviso e ganho têm de ser lidos em qualquer tela: visíveis, por cima de tudo, dentro da janela e sem tampar o fechar
  const avisa = (onde) => {
    ui.hud.hush();
    __bus.emit('toast', { t: 'O navegador bloqueou o armazenamento. O progresso vale só até fechar a página.', k: 'warn' });
    __bus.emit('gain', { id: 'corda', n: 3, first: true });
    q(1);
    assenta();
    const L = [...document.querySelectorAll('.aviso, .ganho')], x = cx0(document.querySelector('.fecha')), f = [];
    for (const e of L) {
      const r = cx0(e), k = e.className.split(' ')[0];
      e.style.pointerEvents = 'auto';
      const t = document.elementFromPoint(...fis(r.left + r.width / 2, r.top + r.height / 2));
      e.style.pointerEvents = '';
      if (!vis(e)) f.push(k + ' invisível');
      else if (!e.contains(t)) f.push(`${k} coberto por ${t?.id || t?.className}`);
      if (r.left < 0 || r.top < 0 || r.right > W || r.bottom > A) f.push(k + ' fora da tela');
      if (x && r.right > x.left + 2 && r.left < x.right - 2 && r.top < x.bottom - 2 && r.bottom > x.top + 2) f.push(k + ' tampa o botão de fechar');
    }
    H.ok('avisos legíveis: ' + onde, L.length === 2 && !f.length, f.join(' | ') || L.length);
    ui.hud.hush();
  };

  // Capa sem e com salvamentos
  await ui.saves.remove('s1');
  await ui.saves.remove('auto');
  ui.title();
  q();
  ve('capa sem salvamento');
  avisa('capa');
  for (const f of ['help', 'settings']) {
    ui.menus[f](() => ui.menus.title());
    if (f === 'settings') for (const b of [...document.querySelectorAll('.fichas button')].map((x) => x.textContent)) {
      [...document.querySelectorAll('.fichas button')].find((x) => x.textContent === b).click();
      q(1);
      ve('configurações: ' + b);
    } else ve('como jogar');
  }
  // Jogo
  ui.menus.clear();
  __save.restore(g, null);
  ui.enter();
  g.wild.blind = true;
  const P = H.plano(-600, 215, 8), p = g.player.ctrl.pos;
  H.at(P.x, P.z, 0);
  g.input.lastTouch = toque;
  q(20);
  ve('jogo recém-começado');
  avisa('jogo');
  // Tamanho dos botões nos extremos, para destros e canhotos
  if (toque) {
    const V = ui.cfg.v, t0 = V.tamanho, c0 = V.canhoto;
    for (const [t, c] of [[135, false], [135, true], [75, false], [100, true]]) {
      ui.set('tamanho', t);
      ui.set('canhoto', c);
      q(2);
      ve(`botões a ${t} %${c ? ', canhoto' : ''}`);
    }
    ui.set('tamanho', t0);
    ui.set('canhoto', c0);
    q(2);
  }
  Object.assign(g.surv, { hp: 21, food: 9, water: 11, rest: 14, body: -62, sick: 40 });
  g.inv.add('machado', 1);
  g.inv.add('tocha', 2);
  H.pop();
  for (const t of ['Anotação guardada no diário: Quarto ano', 'Um graxaim levou: Carne assada. Guarde comida em caixas.', 'Mochila cheia.']) __bus.emit('toast', { t, k: 'warn' });
  __bus.emit('legend', { t: 'Se alguém encontrar isto: o farol ainda funciona. Falta a lente, e eu sei onde ela está.', T: 6 });
  __bus.emit('place', { id: 'x', name: 'Estação Boreal', sub: 'Expedição de 1978' });
  q(14);
  ve('jogo com tudo aceso: avisos, legenda, placa e medidores');
  assenta();
  const pl = cx0(document.querySelector('.faixa h2')), av = [...document.querySelectorAll('.aviso')].map((e) => cx0(e).bottom);
  H.ok('três avisos e a placa do lugar não se cobrem', av.length === 3 && Math.max(...av) <= pl.top + 1, [av.map(Math.round), Math.round(pl.top)]);
  for (const k of Object.keys(__I).slice(0, 30)) if (__I[k].cat !== 'diverso') g.inv.add(k, 3);
  for (const t of ['mochila', 'criar', 'construir', 'mapa', 'diario', 'estado']) {
    ui.open(t);
    q(3);
    ve('painel ' + t);
    avisa('painel ' + t);
    if (t === 'mochila') for (const i of [0, 3, 9]) {
      document.querySelectorAll('.grade .casa')[i]?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: 1, clientY: 1 }));
      document.querySelectorAll('.grade .casa')[i]?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, clientX: 1, clientY: 1 }));
      q(1);
      ve(`mochila com item ${i} escolhido`);
    }
    if (t === 'criar' || t === 'construir') {
      const n = document.querySelectorAll('.lista button').length;
      for (let i = 0; i < n; i += 5) {
        document.querySelectorAll('.lista button')[i]?.click();
        q(1);
        const f = exame();
        if (f.length) ve(`${t}: receita ${i}`, f);
      }
      H.ok(`${t}: há receitas na lista`, n >= 6, n);
      // Ficha escondida à direita: tem aviso na borda e dá para chegar até ela
      const F = document.querySelector('.fichas'), sobra = F ? F.scrollWidth - F.clientWidth : 0;
      if (sobra > 3) {
        await new Promise((r) => setTimeout(r, 60));
        const tinha = F.classList.contains('mais');
        F.scrollLeft = 9999;
        const u = cx0(F.lastElementChild), k = cx0(F);
        H.ok(`${t}: a última ficha fica ao alcance`, tinha && u.right <= k.right + 1 && u.left >= k.left - 1, { tinha, sobra });
        F.scrollLeft = 0;
      }
    }
    if (t === 'diario') {
      for (const k of Object.keys(__NOTES)) g.story.read.add(k);
      for (const f of [...document.querySelectorAll('.fichas button, .topo button')].map((x) => x.textContent)) {
        [...document.querySelectorAll('.fichas button, .topo button')].find((x) => x.textContent === f)?.click();
        q(1);
        const e = exame();
        if (e.length) ve(`diário: ${f}`, e);
      }
      let mau = [];
      for (const k of Object.keys(__NOTES)) {
        ui.open('diario', { note: k });
        q(1);
        const e = exame();
        if (e.length) mau.push(k + ': ' + e[0]);
      }
      H.ok('todas as anotações cabem na folha', !mau.length, mau.slice(0, 4).join(' | '));
    }
  }
  ui.close();
  const cx = g.build.spawn('caixa', p.x + 1.5, g.world.heightAt(p.x + 1.5, p.z), p.z, 0, {});
  cx.inv.add('corda', 2);
  __bus.emit('open', { menu: 'box', box: cx });
  q(3);
  ve('caixa aberta');
  ui.close();
  g.inv.add('galho', 9);
  g.inv.add('pedra', 9);
  g.inv.add('fibra', 9);
  g.build.start('fogueira');
  q(8);
  ve('modo de construção');
  g.build.cancel();
  ui.pause();
  q();
  ve('pausa');
  avisa('pausa');
  await ui.saves.write('s1', __save.collect(g), { day: 12, h: 21.5, place: 'Ruínas do Lago', when: Date.now(), foto: '' });
  ui.menus.saves('salvar', () => ui.menus.pause());
  q();
  ve('salvar jogo');
  ui.menus.saves('carregar', () => ui.menus.pause());
  q();
  ve('carregar jogo');
  ui.confirm('Sair para a capa? O jogo será salvo antes.', 'Sair', () => {});
  q();
  ve('confirmação');
  document.querySelector('.confirma').remove();
  ui.resume();
  // Desmaio e fim da história
  ui.show(false);
  for (const c of ['queda', 'frio', 'onca', 'outra coisa']) {
    ui.menus.over(c);
    q(1);
    ve('desmaio: ' + c);
  }
  ui.menus.ending();
  q(1);
  ve('fim da história');
  ui.menus.title();
  q(1);
  ve('capa com salvamento');
  await ui.saves.remove('s1');
};
const Q = '?q=0&quente&res=0.25';
export default [
  ['celular pequeno 640x360', roteiro, { touch: true, tela: { width: 640, height: 360 }, query: Q }],
  ['celular comum 851x393', roteiro, { touch: true, tela: { width: 851, height: 393 }, query: Q }],
  ['celular comprido 960x412', roteiro, { touch: true, tela: { width: 960, height: 412 }, query: Q }],
  ['navegador com barras 780x300', roteiro, { touch: true, tela: { width: 780, height: 300 }, query: Q }],
  ['dentro de outra página, sem tela cheia 720x232', roteiro, { touch: true, tela: { width: 720, height: 232 }, query: Q }],
  ['celular em pé com o giro travado 393x851', roteiro, { touch: true, tela: { width: 393, height: 851 }, query: Q }],
  ['celular pequeno em pé 360x640', roteiro, { touch: true, tela: { width: 360, height: 640 }, query: Q }],
  ['tablet 1180x820', roteiro, { touch: true, tela: { width: 1180, height: 820 }, query: Q }],
  ['computador 1366x700', roteiro, { tela: { width: 1366, height: 700 }, query: Q }],
];
