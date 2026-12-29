// Uso ao acaso, sempre com a mesma semente: viagens por toda a ilha e centenas de botões apertados sem lógica nenhuma.
// Qualquer erro no console derruba o caso; aqui também se confere se nada virou número inválido.
const sorte = () => {
  let s = (window.__semente || 1) * 7919;
  const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  return { r, de: (l) => l[(r() * l.length) | 0], ate: (a, b) => a + (b - a) * r() };
};
const sadio = (g) => {
  const c = g.player.ctrl, s = g.surv, e = g.camera.matrixWorld.elements, W = g.weather;
  return [c.pos.x, c.pos.y, c.pos.z, c.vel.x, c.vel.y, c.vel.z, c.yaw, s.hp, s.st, s.food, s.water, s.rest, s.body, W.temp, W.wind, W.wetness, g.time.h, g.eng.post.exposure, e[12], e[13], e[14]].every(Number.isFinite);
};
const caso = (f) => new Function(`return async (H, g) => { const S = (${sorte})(), sadio = ${sadio}; await (${f})(H, g, S, sadio); }`)();

export default [
  ['viagem ao acaso pela ilha inteira', caso(async (H, g, S, sadio) => {
    g.god = true;
    const climas = ['limpo', 'nublado', 'vento', 'nevoa', 'garoa', 'chuva', 'tempestade'], w = g.world, ruim = [];
    let terra = 0, mar = 0;
    for (let i = 0; i < 90; i++) {
      const x = S.ate(-960, 960), z = S.ate(-960, 960), h = S.ate(0, 24);
      w.heightAt(x, z) > 0.5 ? terra++ : mar++;
      H.hora(h);
      if (S.r() < 0.5) {
        g.weather.set(S.de(climas), 4);
        if (S.r() < 0.5) g.weather.settle();
      }
      g.goto(x, z, S.ate(0, 6.28));
      for (const k of ['up', 'sprint']) H.key(k, S.r() < 0.7);
      H.run(14, S.de([1 / 60, 1 / 30, 1 / 15]));
      if (S.r() < 0.4) H.tap('jump');
      if (i % 15 === 0) H.draw(1);
      if (!sadio(g)) ruim.push([x | 0, z | 0, +h.toFixed(1)]);
    }
    for (const k of ['up', 'sprint']) H.key(k, 0);
    H.ok('passou por terra e mar', terra > 30 && mar > 10, { terra, mar });
    H.ok('nenhum lugar, hora ou tempo gera números inválidos', !ruim.length, ruim);
  }), { query: '?q=0&quente&res=0.15' }],

  ['centenas de botões ao acaso, com telas e menus', caso(async (H, g, S, sadio) => {
    const ui = __ui, espera = (ms) => new Promise((r) => setTimeout(r, ms));
    ui.menus.clear();
    __save.restore(g, null);
    ui.enter();
    const P = H.plano(-600, 215, 8), teclas = ['up', 'down', 'left', 'right', 'sprint', 'attack', 'block'], toques = ['jump', 'crouch', 'interact', 'use', 'view', 'dodge', 'inventory', 'craft', 'map', 'journal', 'build', 'pause', 'rotate', 'drop', 'slot0', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5'];
    H.at(P.x, P.z, 0);
    for (const id of ['machado', 'picareta', 'enxada', 'vara', 'tocha', 'lanca', 'cantil', 'galho', 'pedra', 'fibra', 'madeira', 'tabua', 'banana', 's_milho', 'iscaB', 'bandagem', 'chapeu', 'mochilaG']) g.inv.add(id, /galho|pedra|fibra|madeira|tabua/.test(id) ? 40 : 3);
    const cont = { passos: 0, botoes: 0, telas: new Set(), mortes: 0, invalido: 0 };
    let morto = false;
    for (let i = 0; i < 520; i++) {
      for (const k of teclas) if (S.r() < 0.16) H.key(k, S.r() < 0.5);
      if (S.r() < 0.5) g.input.tap(S.de(toques));
      g.input.look && (g.input.look.x += S.ate(-60, 60), g.input.look.y += S.ate(-25, 25));
      // Aperta algum botão visível das telas abertas
      if (S.r() < 0.45) {
        const l = [...document.querySelectorAll('#menus button, #painel button, #painel [data-i], #toque button, #pular')].filter((b) => b.getClientRects().length && !b.disabled);
        const b = l.length && S.de(l);
        // Fora: tela cheia só vale com toque de verdade
        if (b && !/tela cheia/i.test(b.textContent)) {
          cont.botoes++;
          b.click();
        }
      }
      __frame(3, S.de([1 / 60, 1 / 30, 1 / 20]));
      cont.passos++;
      if (ui.panel.tab) cont.telas.add(ui.panel.tab);
      if (ui.menus.at) cont.telas.add(ui.menus.at);
      if (g.dead && !morto) cont.mortes++;
      morto = !!g.dead;
      if (!sadio(g)) cont.invalido++;
      if (i % 12 === 0 || ui.sh.on) await espera(ui.sh.on ? 120 : 0);
      // Na capa, começa outra partida e pula o filme, como faria quem tem pressa
      if (ui.state === 'capa' && !ui.sh.on && i % 6 === 0) document.querySelector('#capa .btn')?.click();
    }
    for (const k of teclas) H.key(k, 0);
    H.ok('apertou centenas de botões em várias telas', cont.botoes > 60 && cont.telas.size >= 6, { ...cont, telas: [...cont.telas] });
    H.ok('nada virou número inválido', !cont.invalido, cont.invalido);
    // Depois da bagunça o jogo ainda obedece
    for (let k = 0; k < 40 && (ui.sh.on || ui.busy); k++) {
      __frame(2, 1 / 30);
      await espera(120);
    }
    ui.menus.clear();
    if (ui.panel.tab) ui.close();
    __save.restore(g, null);
    ui.enter();
    H.at(P.x, P.z, 0);
    const z0 = g.player.ctrl.pos.z;
    H.face(P.x, P.z + 20);
    H.key('up', 1);
    __frame(60, 1 / 30);
    H.key('up', 0);
    H.ok('no fim, uma partida nova ainda funciona', g.player.ctrl.pos.z - z0 > 3 && g.surv.hp > 0 && !g.dead, { andou: g.player.ctrl.pos.z - z0, estado: ui.state, tela: ui.panel.tab, menu: ui.menus.at });
  }), { query: '?q=0&quente&res=0.15', touch: true }],

  // Dedos rápidos: golpes, guarda, atalhos, esquiva, pulo, pesca e pancadas em qualquer ordem.
  // Quem solta tudo e espera precisa ficar com as mãos livres, sempre.
  ['mãos ao acaso: soltou tudo, ficam livres', caso(async (H, g, S, sadio) => {
    const C = g.combat, c = g.player.ctrl, I = g.inv, segura = ['attack', 'attack', 'block', 'up', 'left', 'sprint'], toca = ['slot0', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'use', 'drop', 'dodge', 'jump', 'crouch', 'interact', 'view'];
    const itens = Object.keys(__I).filter((k) => __I[k].tool || __I[k].food || __I[k].use || __I[k].seed), presos = [], conta = {}, estados = new Set();
    for (const e of ['swing', 'chop', 'mine', 'dodge', 'blocked', 'hurt', 'eat', 'drink', 'cast', 'till', 'sow']) __bus.on(e, (d) => ((conta[e] = (conta[e] || 0) + 1), d?.heavy && (conta.forte = (conta.forte || 0) + 1)));
    const P = [[-600, 215], [-60, 372], [240, 20], [-250, -600], [600, -150]];
    let invalido = 0;
    for (let n = 0; n < 60; n++) {
      const [x, z] = P[n % P.length];
      if (g.dead) g.revive();
      g.goto(x + S.ate(-14, 14), z + S.ate(-14, 14), S.ate(0, 6.28));
      I.s.fill(null);
      for (let k = 0; k < 6; k++) I.add(S.de(itens), 1);
      I.sel = S.r() < 0.8 ? (S.r() * 6) | 0 : -1;
      I.changed();
      for (let k = 0; k < 26; k++) {
        g.surv.hp = 100;
        g.surv.st = Math.max(g.surv.st, 45);
        for (const t of segura) if (S.r() < 0.3) H.key(t, S.r() < 0.55);
        if (S.r() < 0.45) g.input.tap(S.de(toca));
        if (S.r() < 0.06) C.hurt(8, c.pos.x + S.ate(-1, 1), c.pos.z + S.ate(-1, 1), {});
        H.run(1 + ((S.r() * 24) | 0), S.de([1 / 60, 1 / 30, 1 / 20]));
        if (g.busy) estados.add(g.busy);
      }
      for (const t of segura) H.key(t, 0);
      if (g.fish.state) g.fish.stop();
      g.surv.hp = 100;
      H.run(150, 1 / 30);
      if (!sadio(g)) invalido++;
      if (g.busy || g.action || C.blocking || C.charging || C.holding !== null || c.lock !== 1) presos.push([n, g.busy, C.blocking, C.charging, c.lock]);
    }
    H.ok('passou por todos os tipos de ação', ['light', 'charge', 'block', 'act'].every((k) => estados.has(k)) && conta.swing > 40 && conta.forte > 2 && conta.hurt > 10 && conta.dodge > 5, { ...conta, estados: [...estados] });
    H.ok('soltou tudo, as mãos ficam livres', !presos.length, presos);
    H.ok('nada virou número inválido', !invalido, invalido);
  }), { query: '?q=0&quente&res=0.15' }],
];
