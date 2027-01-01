// Abertura: a noite no avião, a queda, o despertar, os gestos do jogador, o botão de pular e o que sobra depois.
// Toque de verdade no botão do gesto, com a tela de um celular deitado
const gestos = async (p) => {
  const L = [], ok = (nome, v, info) => L.push({ nome, ok: !!v, info: info === undefined ? '' : JSON.stringify(info) }), E = (f, a) => p.evaluate(f, a);
  const ate = (t) => E((T) => {
    const g = __game, I = g.intro;
    while (I.on && I.t < T) g.lite = true, g.update(1 / 30);
    g.lite = false;
    __frame(2, 1 / 60);
    return I.t;
  }, t);
  const caixas = () => E(() => {
    const c = (s) => {
      const e = document.querySelector(s), r = e.getBoundingClientRect(), m = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { on: !e.hidden && r.width > 0, x: r.x, y: r.y, w: r.width, h: r.height, topo: !!m?.closest(s), t: e.textContent };
    };
    return { b: c('#gesto'), p: c('#pular'), l: c('.legenda'), W: innerWidth, H: innerHeight };
  });
  const longe = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  await E(async () => {
    const g = __game;
    __ui.enter?.();
    __save.restore(g, null);
    window.__passo = [];
    __bus.on('filmStep', (e) => window.__passo.push([e.k, g.intro.t]));
    await g.intro.start();
  });
  await ate(48.9);
  ok('antes da hora não há botão', !(await caixas()).b.on);
  await ate(50.0);
  await p.waitForTimeout(260);
  const c = await caixas();
  ok('na hora da máscara o botão aparece', c.b.on && /máscara/i.test(c.b.t), c.b);
  ok('tamanho de dedo, por cima de tudo e dentro da tela', c.b.h >= 44 && c.b.w >= 100 && c.b.topo && c.b.x > 0 && c.b.x + c.b.w <= c.W && c.b.y + c.b.h <= c.H, c.b);
  ok('não cobre o pular nem a legenda', longe(c.b, c.p) && longe(c.b, c.l), [c.b, c.p, c.l]);
  await p.locator('#gesto').tap();
  await E(() => __frame(2, 1 / 60));
  const d = await E(() => ({ s: window.__passo.slice(), t: __game.intro.t, on: !document.querySelector('#gesto').hidden, i: __game.intro.on }));
  ok('o toque faz o gesto na hora', d.s.length === 1 && d.s[0][0] === 'mascara' && d.s[0][1] < 50.9, d);
  ok('e o botão some, com a cena seguindo', !d.on && d.i);
  await ate(54.0);
  await E(() => {
    // Teclado: E responde ao pedido, e um segundo E logo depois não pula a cena
    __game.input.tap('interact');
    __frame(1, 1 / 60);
    __game.input.tap('interact');
    __frame(2, 1 / 60);
  });
  const e = await E(() => ({ s: window.__passo.map((q) => q[0]), i: __game.intro.on, pula: __ui.sh.on }));
  ok('a tecla de interagir aperta o cinto sem pular a abertura', e.s.join(' ') === 'mascara cinto' && e.i && !e.pula, e);
  await ate(58.4);
  ok('o terceiro pedido espera', (await caixas()).b.on);
  await ate(59.7);
  const f = await E(() => window.__passo.slice());
  ok('sem resposta, Ethan baixa a cabeça sozinho', f.length === 3 && f[2][0] === 'abaixa' && f[2][1] >= 59.3 && f[2][1] < 59.5, f);
  ok('e o botão não fica para trás', !(await caixas()).b.on);
  // Pular com um pedido na tela
  await E(() => __ui.skip());
  await p.waitForFunction(() => !__game.cine && !__ui.sh.on, null, { timeout: 20000 });
  ok('depois da cena não sobra botão', !(await caixas()).b.on);
  return L;
};

export default [
  ['filme inteiro', async (H, g) => {
    const I = g.intro, U = g.eng.post.uFin, P = g.player, S0 = g.spawn;
    const PLANOS = 'janela motor estouro panico cockpit queda cartao mascara cinto abaixa fora rasga mergulho impacto preto olhos levanta';
    const DEIXAS = 'cabine clarao estilhaco explode surto chapa surto surto chapa surto estouro explode2 surto surto panico trinca sino mascaras fecha guarda cockpit terreno queda cabine2 gritos fora rasga rasga2 mergulho dentro batida batida2 agua praia';
    __ui.enter?.();
    __save.restore(g, null);
    H.draw(3);
    H.pop();
    await I.start();
    H.ok('a abertura começa e trava o jogo', I.on && g.cine === 'abertura' && !P.visible, g.cine);
    const hp = g.surv.hp, dia = g.time.day, tiros = [], ruins = [];
    let quadros = 0, minY = 1e9, seco = [], some = 0, volta = null;
    const ilha = [];
    // Anda pela cena desenhando um quadro de cada plano
    while (I.on && quadros < 3000) {
      const antes = I.shot;
      H.run(1, 1 / 30);
      quadros++;
      const c = g.camera, n = [...c.position.toArray(), ...c.quaternion.toArray(), c.fov];
      if (n.some((v) => !Number.isFinite(v)) || c.fov < (I.shot === 'mergulho' ? 6 : 10) || c.fov > 100) ruins.push([I.t.toFixed(2), n.map((v) => +v.toFixed(2))]);
      const praia = g.pois.sites.get('queda');
      if (praia && I.t < 79.9) some += praia.grp?.visible ? 1 : 0;
      if (praia && I.on && I.t > 80.4) volta = praia.oculto;
      if (I.t > 0 && I.t < 75.3) {
        minY = Math.min(minY, I.P.pos.y);
        // O casco nunca atravessa a terra durante o voo
        if (g.world.heightAt(I.P.pos.x, I.P.pos.z) > -0.8 && I.P.pos.y < g.world.heightAt(I.P.pos.x, I.P.pos.z) + 3) seco.push(+I.t.toFixed(1));
      }
      if (I.on && I.shot !== antes) {
        tiros.push(I.shot);
        H.run(6, 1 / 30);
        H.draw(1);
        // Onde a ilha está: fora da cena, no horizonte ou de verdade à volta
        if (I.on) ilha.push([I.shot, g.terrain.mesh.parent ? 'perto' : I.C?.ilha.visible ? 'longe' : 'nada', 1]);
      }
    }
    H.ok('passa por todos os planos, na ordem', tiros.join(' ') === PLANOS, tiros);
    H.perto('dura o tempo previsto', quadros / 30, 89.6, 3);
    H.ok('a câmera nunca perde o rumo', !ruins.length, ruins.slice(0, 3));
    H.ok('o avião fica fora d’água e longe da terra até a batida', minY > 1.5 && !seco.length, [+minY.toFixed(1), seco.slice(0, 5)]);
    H.ok('em voo só há mar: a ilha só aparece depois dos pilotos', ilha.every(([s, v, t]) => v === (['rasga', 'mergulho', 'impacto', 'preto', 'olhos', 'levanta'].includes(s) ? 'perto' : ['cockpit', 'queda', 'fora'].includes(s) ? 'longe' : 'nada') || !t), ilha);
    H.ok('os destroços só existem depois da queda', !some && volta === false, [some, volta]);
    const ev = H.pop(), leg = ev.filter((e) => e[0] === 'filmLine').map((e) => e[1].i), dx = ev.filter((e) => e[0] === 'film').map((e) => e[1].k);
    H.ok('dezenove falas, em ordem', leg.length === 19 && leg.every((v, i) => v === i), leg);
    H.ok('todas as deixas de som', dx.join(' ') === DEIXAS, dx);
    const pede = ev.filter((e) => e[0] === 'filmAsk'), fez = ev.filter((e) => e[0] === 'filmStep').map((e) => e[1].k);
    H.ok('pede e cumpre máscara, cinto e cabeça baixa', fez.join(' ') === 'mascara cinto abaixa' && pede.filter((e) => e[1].k).length === 3 && !pede.at(-1)[1].k, [fez, pede.map((e) => e[1].k)]);
    H.ok('digita no notebook', ev.filter((e) => e[0] === 'filmKey').length > 30, ev.filter((e) => e[0] === 'filmKey').length);
    H.ok('ergue a cabeça, solta o cinto e levanta', ev.filter((e) => e[0] === 'filmMove').length === 3);
    // Estado depois da cena
    H.ok('devolve o controle', !g.cine && !I.on && !I.P && P.visible, g.cine);
    H.run(90);
    const p = P.ctrl.pos;
    H.ok('acorda no corredor do avião, em primeira pessoa', Math.hypot(p.x - S0.x, p.z - S0.z) < 0.4 && Math.abs(p.y - S0.y) < 0.15 && P.cam.first && P.cam.k1 === 1 && !P.ctrl.fly, [p.x, p.y, p.z].map((v) => +v.toFixed(1)));
    H.ok('de pé, sem postura presa', !P.anim.pose && P.anim.poseK < 0.01, P.anim.poseK);
    H.ok('sem luz, lente nem pálpebra da cena', !g.lights.film && !g.lens && !g.focus && !g.focusPull && U.uLid.value === 0 && U.uFade.value === 0);
    H.ok('devolve a ilha, as sombras e a resolução do jogo', !g.voo && !!g.terrain.mesh.parent && !g.eng.solta && !g.eng.shadows.off && g.eng.post.vol === 1, [g.voo, g.eng.shadows.off, g.eng.post.vol]);
    H.ok('de manhã, no primeiro dia', g.time.h > 8.3 && g.time.h < 8.8 && g.time.day === dia, [g.time.h, g.time.day]);
    H.ok('a cena não machuca', Math.abs(g.surv.hp - hp) < 2, [hp, g.surv.hp]);
    const z = p.z, x = p.x;
    H.key('up', 1);
    H.run(80);
    H.key('up', 0);
    H.ok('anda logo depois', Math.hypot(p.x - x, p.z - z) > 1, +Math.hypot(p.x - x, p.z - z).toFixed(2));
    H.ok('salva normalmente', __save.valid(__save.collect(g)), '');
    __ui.tick?.(0.1);
    H.run(120);
    H.ok('não repete as falas do despertar', !H.pop(['legend']).some((e) => /sangue na boca|corredor fechou/.test(e[1].t)));
  }],
  ['pular em qualquer momento', async (H, g) => {
    const I = g.intro, P = g.player, U = g.eng.post.uFin;
    __ui.enter?.();
    const cenas = [], solta = async () => {
      // Espera a tela clarear antes da próxima cena
      for (let i = 0; i < 80 && (g.cine || __ui.sh.on); i++) await new Promise((r) => setTimeout(r, 50));
    };
    for (const T of [1, 17.6, 20.4, 28.1, 35.5, 42, 50.4, 69.7, 76.4, 78.9, 83, 90.5]) {
      __save.restore(g, null);
      await I.start();
      I.t = Math.max(I.t, T - 0.4);
      H.until(() => I.t >= T, 60, 1 / 30);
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
      if (Math.hypot(p.x - g.spawn.x, p.z - g.spawn.z) > 0.4 || Math.abs(p.y - g.spawn.y) > 0.15 || P.ctrl.fly) no.push('fora do lugar');
      if (P.anim.pose || P.anim.poseK > 0.01) no.push('postura presa');
      if (U.uLid.value || U.uFade.value || U.uFadeC.value.r) no.push('tela tapada');
      if (g.lights.film || g.lens || g.focus || g.focusPull) no.push('sobra de luz ou lente');
      if (Math.abs(g.time.h - 8.4) > 0.2) no.push('hora ' + g.time.h);
      if (g.weather.kind !== 'limpo') no.push(g.weather.kind);
      if (g.camera.position.distanceTo(p) > 6) no.push('câmera longe');
      cenas.push(plano);
      H.ok(`pular em ${T} s (${plano})`, !no.length, no);
    }
    H.ok('testou planos diferentes', new Set(cenas).size === 12, cenas);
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
    H.ok('o avião e o cenário ocupam memória durante a cena, e a ilha sai do desenho', M.geo > L.geo + 20 && M.filhos < 30, [L, M]);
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
  ['gestos do jogador no celular', gestos, { fora: true, touch: true, tela: { width: 851, height: 393 }, query: '?q=0&quente&res=0.35' }],
];
