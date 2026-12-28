// Abertura: a noite no avião, a queda, o despertar, o botão de pular e o que sobra depois.
export default [
  ['filme inteiro', async (H, g) => {
    const I = g.intro, U = g.eng.post.uFin, P = g.player, S0 = g.spawn;
    __ui.enter?.();
    __save.restore(g, null);
    H.draw(3);
    H.pop();
    await I.start();
    H.ok('a abertura começa e trava o jogo', I.on && g.cine === 'abertura' && !P.visible, g.cine);
    const hp = g.surv.hp, dia = g.time.day, tiros = [], ruins = [];
    let quadros = 0, minY = 1e9, seco = 0;
    // Anda pela cena desenhando um quadro de cada plano
    while (I.on && quadros < 2600) {
      const antes = I.shot;
      H.run(1, 1 / 30);
      quadros++;
      const c = g.camera, n = [...c.position.toArray(), ...c.quaternion.toArray(), c.fov];
      if (n.some((v) => !Number.isFinite(v)) || c.fov < 10 || c.fov > 100) ruins.push([I.t.toFixed(2), n.map((v) => +v.toFixed(2))]);
      if (I.t > 0 && I.t < 49) {
        minY = Math.min(minY, I.P.pos.y);
        // O casco nunca atravessa a terra durante o voo
        if (g.world.heightAt(I.P.pos.x, I.P.pos.z) > -0.8 && I.P.pos.y < g.world.heightAt(I.P.pos.x, I.P.pos.z) + 3) seco++;
      }
      if (I.on && I.shot !== antes) {
        tiros.push(I.shot);
        H.run(6, 1 / 30);
        H.draw(1);
      }
    }
    H.ok('passa por todos os planos, na ordem', tiros.join(' ') === 'conversa janela apaga telas bussola terra fora impacto batida preto olhos levanta', tiros);
    H.perto('dura o tempo previsto', quadros / 30, 62, 4);
    H.ok('a câmera nunca perde o rumo', !ruins.length, ruins.slice(0, 3));
    H.ok('o avião fica fora d’água e longe da terra até a batida', minY > 1.5 && !seco, [+minY.toFixed(1), seco]);
    const ev = H.pop(), leg = ev.filter((e) => e[0] === 'filmLine').map((e) => e[1].i), dx = ev.filter((e) => e[0] === 'film').map((e) => e[1].k);
    H.ok('quinze falas, em ordem', leg.length === 15 && leg.every((v, i) => v === i), leg);
    H.ok('todas as deixas de som', dx.join(' ') === 'cabine clarao clarao apaga sino mascaras cockpit fora alarme batida batida2 agua praia', dx);
    H.ok('três movimentos para ficar de pé', ev.filter((e) => e[0] === 'filmMove').length === 3);
    // Estado depois da cena
    H.ok('devolve o controle', !g.cine && !I.on && !I.P && P.visible, g.cine);
    H.run(90);
    const p = P.ctrl.pos;
    H.ok('acorda na praia, perto dos destroços', Math.hypot(p.x - S0.x, p.z - S0.z) < 1.5 && Math.abs(p.y - g.world.heightAt(p.x, p.z)) < 0.35, [p.x, p.y, p.z].map((v) => +v.toFixed(1)));
    H.ok('de pé, sem postura presa', !P.anim.pose && P.anim.poseK < 0.01, P.anim.poseK);
    H.ok('sem luz, lente nem pálpebra da cena', !g.lights.film && !g.lens && !g.focus && !g.focusPull && U.uLid.value === 0 && U.uFade.value === 0);
    H.ok('de manhã, no primeiro dia', g.time.h > 8.3 && g.time.h < 8.8 && g.time.day === dia, [g.time.h, g.time.day]);
    H.ok('a cena não machuca', Math.abs(g.surv.hp - hp) < 2, [hp, g.surv.hp]);
    H.ok('roupa ainda molhada', P.wet.y > 0.3, P.wet.y);
    const z = p.z, x = p.x;
    H.key('up', 1);
    H.run(60);
    H.key('up', 0);
    H.ok('anda logo depois', Math.hypot(p.x - x, p.z - z) > 1, +Math.hypot(p.x - x, p.z - z).toFixed(2));
    H.ok('salva normalmente', __save.valid(__save.collect(g)), '');
    __ui.tick?.(0.1);
    H.run(120);
    H.ok('a primeira fala depois da cena não repete a da areia', !H.pop(['legend']).some((e) => /Sal na boca/.test(e[1].t)));
  }],
  ['pular em qualquer momento', async (H, g) => {
    const I = g.intro, P = g.player, U = g.eng.post.uFin;
    __ui.enter?.();
    const cenas = [], solta = async () => {
      // Espera a tela clarear antes da próxima cena
      for (let i = 0; i < 80 && (g.cine || __ui.sh.on); i++) await new Promise((r) => setTimeout(r, 50));
    };
    for (const T of [1, 21, 30, 45, 48.5, 52, 58]) {
      __save.restore(g, null);
      await I.start();
      H.until(() => I.t >= T, 2400, 1 / 30);
      H.draw(1);
      const plano = I.shot;
      H.pop();
      __ui.skip();
      __ui.skip(); // toque duplo não pode encerrar duas vezes
      await solta();
      H.run(40);
      const p = P.ctrl.pos, n = H.pop(['cine']).length, no = [];
      if (g.cine || I.on || I.P) no.push('cena ainda ligada');
      if (n !== 1) no.push('fim emitido ' + n + 'x');
      if (!P.visible) no.push('jogador invisível');
      if (Math.hypot(p.x - g.spawn.x, p.z - g.spawn.z) > 1.5 || Math.abs(p.y - g.world.heightAt(p.x, p.z)) > 0.35) no.push('fora do lugar');
      if (P.anim.pose || P.anim.poseK > 0.01) no.push('postura presa');
      if (U.uLid.value || U.uFade.value || U.uFadeC.value.r) no.push('tela tapada');
      if (g.lights.film || g.lens || g.focus || g.focusPull) no.push('sobra de luz ou lente');
      if (Math.abs(g.time.h - 8.4) > 0.2) no.push('hora ' + g.time.h);
      if (g.weather.kind !== 'limpo') no.push(g.weather.kind);
      if (g.camera.position.distanceTo(p) > 6) no.push('câmera longe');
      cenas.push(plano);
      H.ok(`pular em ${T} s (${plano})`, !no.length, no);
    }
    H.ok('testou planos diferentes', new Set(cenas).size === 7, cenas);
    H.draw(2);
    const mem = () => ({ geo: g.eng.renderer.info.memory.geometries, tex: g.eng.renderer.info.memory.textures, filhos: g.scene.children.length, prog: g.eng.renderer.info.programs.length }), L = mem();
    __save.restore(g, null);
    await I.start();
    H.until(() => I.t >= 3, 200, 1 / 30);
    H.draw(1);
    const M = mem();
    __ui.skip();
    await solta();
    H.run(5);
    H.draw(2);
    const F = mem();
    H.ok('o avião ocupa memória durante a cena', M.geo > L.geo + 20 && M.filhos > L.filhos, [L, M]);
    H.ok('e a devolve toda no fim', F.geo <= L.geo + 2 && F.tex <= L.tex && F.filhos <= L.filhos && F.prog <= L.prog + 1, [L, F]);
  }],
  ['novo jogo pela tela inicial', async (H, g) => {
    __ui.title();
    H.ok('capa', __ui.state === 'capa' && g.cine === 'capa', g.cine);
    __ui.newGame();
    await new Promise((r) => setTimeout(r, 1400));
    let n = 0;
    while (__ui.cena !== 'abertura' && n++ < 100) await new Promise((r) => setTimeout(r, 100));
    H.until(() => g.intro.t > 3, 300, 1 / 30);
    __frame(2, 1 / 60);
    H.ok('a abertura roda ao começar', g.cine === 'abertura' && g.intro.on, g.cine);
    H.ok('barras de cinema e botão de pular', document.body.classList.contains('cena') && !document.querySelector('#pular').hidden);
    const r = document.querySelector('#pular').getBoundingClientRect(), b = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    H.ok('botão de pular tem tamanho de dedo e está por cima', r.height >= 40 && r.width >= 44 && !!b?.closest('#pular'), [r.width, r.height, b?.id || b?.className]);
    H.ok('não salva no meio da cena', (await __ui.save('auto')) === false);
    __ui.pause();
    H.ok('não abre a pausa durante a cena', !__ui.paused);
    for (n = 0; __ui.sh.on && n < 40; n++) await new Promise((r) => setTimeout(r, 50));
    document.querySelector('#pular').click();
    for (n = 0; (g.cine || __ui.sh.on) && n < 80; n++) await new Promise((r) => setTimeout(r, 50));
    __frame(3, 1 / 60);
    H.ok('termina jogando', __ui.state === 'jogo' && !g.cine && !document.body.classList.contains('cena'), [__ui.state, g.cine]);
  }],
];
