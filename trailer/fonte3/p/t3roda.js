// Cenas com a interface na tela: relógio próprio para animações de estilo, temporizadores e dedo
(() => {
  const { g, lerp, clamp, sst, y } = E, { limpa } = E.k, H = window.H, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, U = (window.R3 = { P: {}, log: [] }), F = [];
  let agora = 0; const T0 = window.setTimeout.bind(window), ani = new Map();
  window.setTimeout = (f, ms = 0, ...a) => (ms > 0 && ms < 4000 ? F.push({ t: agora + ms, f: () => f(...a) }) : T0(f, ms, ...a));
  const css = document.createElement('style');
  css.textContent = `.faixa,.avisos{display:none!important}
#dedo{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;z-index:99999;pointer-events:none;background:rgba(255,255,255,.16);box-shadow:0 0 0 2px rgba(255,255,255,.9),0 3px 12px rgba(0,0,0,.4);opacity:0}
#onda{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;z-index:99998;pointer-events:none;box-shadow:0 0 0 2px #ffc938;opacity:0}
#seta{position:fixed;left:0;top:0;z-index:99999;pointer-events:none;opacity:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}`;
  document.head.append(css);
  const faz = (id, h = '') => { const d = document.createElement('div'); d.id = id; d.innerHTML = h; document.body.append(d); return d; }, dedo = faz('dedo'), onda = faz('onda'), seta = faz('seta', '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11.2-6.6 1L9.200 20.600z" fill="#fff" stroke="#16171a" stroke-width="1.500" stroke-linejoin="round"/></svg>');
  U.D = { x: 400, y: 460, a: 0, baixo: 0, alvo: null };
  const pev = (el, k, x, yy, o = {}) => el.dispatchEvent(new PointerEvent(k, { pointerId: 7, pointerType: o.mouse ? 'mouse' : 'touch', clientX: x, clientY: yy, bubbles: true, cancelable: true, pressure: k === 'pointerup' ? 0 : 0.5, isPrimary: true, button: 0, buttons: k === 'pointerup' ? 0 : 1 }));
  // Dedo: caminho por pontos [t, x, y]; toca e solta nos tempos dados
  U.dedo = (t, K, liga, solta) => {
    const D = U.D; let i = K.findIndex((q) => q[0] > t); i = i < 0 ? K.length - 1 : Math.max(1, i);
    const a = K[i - 1] || K[0], b = K[i], k = sst(a[0], b[0], t); D.x = lerp(a[1], b[1], k); D.y = lerp(a[2], b[2], k);
    D.a = Math.min(sst(K[0][0], K[0][0] + 0.25, t), 1 - sst(K.at(-1)[0] - 0.28, K.at(-1)[0], t));
    if (!D.baixo && t >= liga && t < solta) { D.baixo = 1; D.t0 = t; D.el = document.elementFromPoint(D.x, D.y)?.closest('button') || document.elementFromPoint(D.x, D.y); pev(D.el, 'pointerdown', D.x, D.y); }
    else if (D.baixo && t < solta) pev(D.el, 'pointermove', D.x, D.y);
    else if (D.baixo) { D.baixo = 0; D.t1 = t; pev(D.el, 'pointerup', D.x, D.y); }
  };
  U.meio = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // Fatia da roda pelo nome do item: centro do desenho na tela
  U.fatia = (nome) => { const W = __ui.wheel, i = W.list.findIndex((o) => o.name === nome); if (i < 0) return null; const a = (i * 2 * PI) / W.n; return [W.x + Math.sin(a) * W.w * 0.375, W.y - Math.cos(a) * W.w * 0.375]; };
  U.abre = async (id) => { const s = (U.S = U.P[id]); g.god = true; g.wild.blind = true; U.O = (await s.monta?.()) || {}; __frame(3, 1 / 60); H.pop(); return s.T; };
  U.quadro = (i, d) => {
    const t = (agora = (i / 24) * 1000) / 1000, D = U.D; U.t = t; U.S.antes?.(t, U.O);
    for (let k = F.length - 1; k >= 0; k--) if (F[k].t <= agora) F.splice(k, 1)[0].f();
    const R = g.render; if (!d) g.render = () => {}; __frame(1, 1 / 24); g.render = R;
    for (const e of H.pop()) if (!['inv', 'hud', 'weather', 'stat'].includes(e[0])) U.log.push([+t.toFixed(3), e[0], e[0] === 'legend' || e[0] === 'toast' ? e[1].t : undefined]);
    for (const a of document.getAnimations()) { const c = ani.has(a) ? ani.get(a) + 1000 / 24 : 0, f = a.effect.getComputedTiming().endTime; ani.set(a, c); a.pause(); if (c >= f && Number.isFinite(f)) a.finish(); else a.currentTime = c; }
    const s = D.baixo ? 0.84 : 1, q = D.t0 !== undefined ? t - D.t0 : 9;
    (U.S.mouse ? seta : dedo).style.cssText = U.S.mouse ? `transform:translate(${D.x - 5}px,${D.y - 3}px);opacity:${D.a}` : `transform:translate(${D.x}px,${D.y}px) scale(${s});opacity:${D.a}`;
    onda.style.cssText = `transform:translate(${D.x}px,${D.y}px) scale(${1 + 1.1 * sst(0, 0.5, q)});opacity:${q < 0.5 && !U.S.mouse ? 0.9 * (1 - q / 0.5) : 0}`;
  };
  U.fim = () => ({ nota: U.S.nota?.(U.O), log: U.log.slice(0, 60) });
  // ---- Cenas ----
  const eu = (f = 62) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; }, fp = (yaw, pitch) => { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; g.surv.st = 100; C.yaw = yaw; C.pitch = pitch; };
  const poe = (L) => { const v = g.inv; v.s.fill(null); const m = v.main; v.main = false; for (const [id, n] of L) v.add(id, n); v.main = m; };
  const lugar = [-413, 143, -PI / 2];
  const cena = (h) => { H.hora(h); E.clima('limpo'); H.at(...lugar); limpa(); g.story.q.length = 0; Object.assign(g.surv, { hp: 92, food: 74, water: 81, st: 100 }); eu(); C.yaw = lugar[2] + PI; C.pitch = -0.06; };
  const passeia = (t) => fp(lugar[2] + PI + 0.05 * Math.sin(t * 0.8), -0.06 + 0.012 * Math.sin(t * 1.3));
  const tira = () => document.querySelectorAll('#notas .aviso,.toast').forEach((e) => e.remove());
  U.P.rItens = {
    T: 7.8,
    monta() { cena(9.2); poe([['machado', 1], ['picareta', 1], ['lanca', 1], ['faca', 1], ['enxada', 1], ['vara', 1], ['tocha', 1], ['martelo', 1], ['cantil', 1], ['banana', 5], ['bandagem', 2], ['carneA', 2]]); g.inv.sel = 5; g.equip.sel = -1; H.run(60); tira(); return {}; },
    antes(t, o) {
      o.b = U.meio('.atalhos .bt[aria-label=Mochila]'); passeia(t); const W = __ui.wheel; if (W.on && !o.k) { const f = U.fatia('Picareta de pedra') || [500, 200], c = U.fatia('Tocha') || f, e = U.fatia('Lança de pedra') || f; o.k = [[0.7, 470, 470], [1.7, ...o.b], [4.3, ...o.b], [4.85, ...f], [5.05, ...f], [5.45, ...e], [6.6, ...e]]; o.nomes = W.list.map((q) => q.name); }
      U.dedo(t, o.k || [[0.7, 470, 470], [1.7, ...o.b], [9, ...o.b]], 2.35, 5.7);
    },
    nota: (o) => [o.nomes, g.inv.held?.id, o.b],
  };
  U.P.rCriar = {
    T: 7.2,
    monta() { cena(9.5); poe([['galho', 6], ['pedra', 5], ['fibra', 9], ['corda', 1], ['casca', 2], ['resina', 1], ['folhas', 6], ['madeira', 2], ['banana', 3]]); g.inv.sel = 0; g.equip.sel = -1; H.run(60); tira(); return {}; },
    antes(t, o) {
      o.b = U.meio('.atalhos .bt[aria-label=Criar]'); passeia(t); const W = __ui.wheel; if (W.on && !o.k) { o.nomes = W.list.map((q) => q.name + (q.ok ? '' : '*')); const N = W.list.filter((q) => q.ok).map((q) => q.name), f = U.fatia('Picareta de pedra') || U.fatia(N[1]), c = U.fatia('Lança de pedra') || U.fatia(N[2]), e = U.fatia('Machado de pedra') || U.fatia(N[0]); o.k = [[0.3, 470, 470], [1.1, ...o.b], [3.6, ...o.b], [4.15, ...f], [4.45, ...f], [5.05, ...e], [6.6, ...e]]; }
      U.dedo(t, o.k || [[0.3, 470, 470], [1.1, ...o.b], [9, ...o.b]], 1.3, 5.75);
    },
    nota: (o) => [o.nomes, g.inv.held?.id, g.inv.s.filter(Boolean).map((q) => q.id + q.n).join(' ')],
  };
})();
