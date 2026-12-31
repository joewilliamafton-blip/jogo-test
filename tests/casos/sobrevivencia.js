// Recursos, fabricação, fogo, comida, plantio, pesca, corpo e clima.
export default [
  ['minerar uma pedra até quebrar', async (H, g) => {
    const v = g.veg;
    let b = null;
    for (let k = 0; k < v.nr && b === null; k++) if (['pedra', 'pedra2', 'granito'].includes(__RK(v.rk[k]).id) && !v.rcv[k] && Math.hypot(v.rx[k] + 80, v.rz[k] - 250) < 700 && v.ry[k] > 1.2 && v.rs[k] > 0.7 && g.world.slopeAt(v.rx[k], v.rz[k]) < 0.2) b = k;
    if (!H.ok('achou uma pedra', b !== null)) return;
    const r = __RK(v.rk[b]), cole = () => (H.at(v.rx[b], v.rz[b] + r.r * v.rs[b] + 0.9, Math.PI), H.face(v.rx[b], v.rz[b]));
    // Com as mãos não adianta
    cole();
    H.pop();
    H.key('attack', 1);
    H.run(150);
    H.key('attack', 0);
    H.ok('soco não tira nada da rocha', v.rd[b] === 0 && !H.pop(['gain']).length);
    H.give('picareta', 1);
    cole();
    H.run(20);
    H.pop();
    H.key('attack', 1);
    const seg = () => {
      g.surv.st = 100;
      if (g.inv.held) g.inv.held.d = 99;
    }, racha = [];
    H.until(() => (seg(), racha.push(v.rd[b]), H.ev.some((e) => e[0] === 'rockBreak')), 3600);
    H.key('attack', 0);
    const ev = H.pop(['mine', 'rockBreak']);
    H.ok('golpes marcam a rocha antes de quebrar', ev.filter((e) => e[0] === 'mine').length >= 4 && racha.some((q) => q > 0.2 && q < 0.95), `${ev.filter((e) => e[0] === 'mine').length} golpes`);
    H.ok('quebra e some do lugar', ev.some((e) => e[0] === 'rockBreak') && v.rst[b] === 1);
    H.run(100);
    const n0 = g.drops.list.size;
    H.ok('solta pedaços no chão', n0 > 0, n0);
    let n = 0;
    for (; n < 14 && [...g.drops.list].length; n++) {
      const d = [...g.drops.list][0].body.rb.translation();
      const t = H.ir({ x: d.x, y: d.y, z: d.z }, [0.7, 1]);
      if (!H.faz(t)) break;
    }
    H.ok('dá para recolher os pedaços um a um', g.inv.count('pedra') + g.inv.count('concha') > 0 && g.drops.list.size < n0, `${g.inv.count('pedra')} pedras, restam ${g.drops.list.size}`);
    // Continua quebrada depois de salvar e carregar
    const d = JSON.parse(JSON.stringify(__save.collect(g)));
    __save.restore(g, d);
    H.run(20);
    H.ok('continua quebrada depois de carregar', v.rst[b] === 1);
  }],
  ['fabricar: aceita, recusa e gasta certo', async (H, g) => {
    const I = g.inv, st = (id) => g.craft.status(__RC.find((r) => r.out === id));
    H.at(-600, 215, 0);
    I.clear();
    H.ok('sem material, a receita aparece bloqueada', !st('machado').ok);
    H.pop();
    const erro = g.craft.craft(__RC.find((r) => r.out === 'machado'));
    H.run(200);
    H.ok('pedido recusado não anima nem entrega nada', !!erro && !g.busy && I.count('machado') === 0 && !H.pop(['craft', 'craftStart']).length, erro);
    for (const [k, n] of [['pedra', 2], ['galho', 5], ['fibra', 8]]) I.add(k, n);
    H.pop();
    const e2 = g.craft.craft(__RC.find((r) => r.out === 'machado'));
    H.ok('com material, começa a trabalhar com as mãos', !e2 && g.craft.busy);
    H.until(() => !g.craft.busy, 600);
    H.run(5);
    H.ok('gasta 1 pedra, 2 galhos e 3 fibras e entrega 1 machado', I.count('machado') === 1 && I.count('pedra') === 1 && I.count('galho') === 3 && I.count('fibra') === 5, [I.count('pedra'), I.count('galho'), I.count('fibra')]);
    H.ok('avisa o que foi feito', H.pop(['craft']).length === 1);
    // Bancada e forno: só perto deles
    const longe = __RC.find((r) => r.station === 'forno' || r.st === 'forno');
    const P = H.plano(-600, 215, 4);
    H.at(P.x, P.z, 0);
    I.clear();
    I.add('ferro', 4);
    I.add('carvao', 4);
    const lg = __RC.find((r) => r.out === 'lingote');
    H.ok('lingote exige forno aceso', !g.craft.status(lg).ok, longe?.out || '');
    const f = g.build.spawn('forno', P.x + 1.6, P.y, P.z, -Math.PI / 2, {});
    f.fuel = 300;
    f.lit = true;
    H.run(30);
    H.ok('perto do forno aceso a receita libera', g.craft.status(lg).ok, g.craft.status(lg));
    f.lit = false;
    H.run(30);
    H.ok('com o forno apagado ela bloqueia de novo', !g.craft.status(lg).ok);
    // Todas as receitas podem ser feitas: os ingredientes existem e o resultado é um item de verdade
    const existe = (q) => q === '@agua' || q === '@crua' || (q === '@peixe' ? Object.values(__I).some((k) => k.fish) : !!__I[q]);
    const ruins = __RC.filter((r) => !__I[r.out] || r.need.some(([ids]) => ids.split('|').some((q) => !existe(q))));
    H.ok(`as ${__RC.length} receitas só usam itens que existem`, !ruins.length, ruins.map((r) => r.out));
    // Nada de enfeite: todo item entra em receita, obra, conserto do farol, ou tem uso próprio
    const usa = new Set(['fio']), junta = (need) => need.forEach(([ids]) => (ids === '@peixe' ? Object.keys(__I).filter((k) => __I[k].fish) : ids.split('|')).forEach((k) => usa.add(k)));
    __RC.forEach((r) => junta(r.need));
    Object.values(__B).forEach((b) => junta(b.need));
    Object.values(__CASA).forEach((p) => Object.values(p.need).forEach(junta));
    // Peças e combustível: entram nos veículos (o conserto é conferido em veiculos.js, ar.js e barcos.js)
    for (const v of Object.values(__VEIC)) {
      Object.keys(v.pecas || {}).forEach((k) => usa.add(k));
      if (v.motor && v.bocal) usa.add('gasolina');
    }
    // Munição: gasta por uma arma (o disparo e a perda da flecha são conferidos em arco.js)
    if (__I.arco?.tool) usa.add('flecha');
    const parados = Object.keys(__I).filter((k) => !usa.has(k) && !['food', 'use', 'tool', 'wear', 'seed', 'bait', 'key'].some((p) => __I[k][p]));
    H.ok('todo item serve para alguma coisa', !parados.length, parados);
    H.ok('cada receita tem identidade própria', new Set(__RC.map((r) => r.id)).size === __RC.length);
  }],
  ['fogueira, comida e chuva', async (H, g) => {
    const P = H.plano(-600, 215, 6), I = g.inv, c = g.player.ctrl;
    H.at(P.x, P.z, 0);
    H.hora(20.5);
    for (const [k, n] of [['galho', 12], ['pedra', 6], ['fibra', 12], ['carne', 2]]) I.add(k, n);
    H.pop();
    g.build.start('fogueira');
    H.run(20);
    H.ok('a prévia aceita o terreno plano', g.build.mode?.ok, g.build.mode?.why);
    const gal = I.count('galho');
    g.build.confirm();
    H.until(() => g.build.list.some((b) => b.k === 'fogueira' && !b.fixed), 400);
    H.until(() => !g.busy, 300);
    const B = g.build.list.find((b) => b.k === 'fogueira' && !b.fixed);
    H.ok('construída, gastou 5 galhos', !!B && I.count('galho') === gal - 5, I.count('galho'));
    H.run(10);
    H.face(B.x, B.z);
    const t = H.use(/[Aa]cender/);
    H.ok('acende com um punhado de fibra', B.lit && !!t, t);
    H.run(60);
    H.ok('vira luz e calor de verdade', g.build.lights.length >= 1 && g.build.heatAt(c.pos) > 0.15, `calor ${g.build.heatAt(c.pos).toFixed(2)}`);
    const heatNear = g.build.heatAt(c.pos), heatFar = g.build.heatAt({ x: B.x + 9, y: B.y, z: B.z });
    H.ok('o calor diminui com a distância', heatFar < heatNear * 0.4, `${heatNear.toFixed(2)} → ${heatFar.toFixed(2)}`);
    // Cozinhar
    H.face(B.x, B.z);
    H.run(12);
    const rc = __RC.find((r) => r.out === 'carneA');
    H.ok('carne assada libera perto do fogo', g.craft.status(rc).ok);
    H.pop();
    g.craft.craft(rc);
    H.until(() => !g.craft.busy, 900);
    H.run(4);
    H.ok('a carne crua vira assada', I.count('carneA') === 1 && I.count('carne') === 1);
    g.surv.food = 30;
    g.surv.consume(I.s.findIndex((s) => s?.id === 'carneA'));
    H.ok('comer mata a fome', g.surv.food > 45, g.surv.food.toFixed(0));
    // Encostar queima
    g.surv.hp = 100;
    const p0 = c.pos.clone();
    H.at(B.x + 0.25, B.z, 0, B.y + 0.3);
    H.run(90);
    H.ok('pisar no fogo queima', g.surv.hp < 97, g.surv.hp.toFixed(0));
    H.at(p0.x, p0.z, 0);
    // Chuva forte apaga a descoberta e não apaga a que está sob telhado
    g.build.spawn('abrigo', P.x + 5, P.y, P.z + 3, 0, {});
    const C = g.build.spawn('fogueira', P.x + 5, P.y, P.z + 3, 0, {});
    B.fuel = C.fuel = 800;
    B.lit = C.lit = true;
    g.weather.load({ kind: 'tempestade', left: 9, wet: 0 });
    g.weather.settle?.();
    H.run(60 * 50, 1 / 30);
    H.ok('a tempestade apaga a fogueira descoberta', !B.lit, `chuva ${g.weather.rain.toFixed(2)}`);
    H.ok('a fogueira debaixo do abrigo continua acesa', C.lit);
    H.ok('a chuva molha o chão', g.weather.wetness > 0.5, g.weather.wetness.toFixed(2));
    // Sem lenha, apaga e deixa o jogador saber
    C.fuel = 0.5;
    H.pop();
    H.run(80);
    H.ok('sem lenha o fogo morre', !C.lit && H.pop(['fireOff', 'toast']).length > 0);
  }],
  ['água do lago faz mal, água fervida não', async (H, g) => {
    // Lago de verdade: margem com água rasa
    const L = g.world.meta.lakes.find((l) => l.id === 'castelo') || g.world.meta.lakes[0], I = g.inv, S = g.surv;
    let m = null;
    for (let a = 0; a < 6.28 && !m; a += 0.2) for (let r = L.r * 1.4; r > 2; r -= 0.5) {
      const x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r, d = g.world.waterLevel(x, z) - g.world.heightAt(x, z);
      if (d > 0.15 && d < 0.4) {
        m = { x, z };
        break;
      }
    }
    H.at(m.x, m.z, 0);
    I.add('cuia', 1);
    I.sel = I.s.findIndex((s) => s?.id === 'cuia');
    H.run(20);
    H.face(L.x, L.z);
    const e = H.use(/Encher/), cuia = I.held;
    H.ok('a cuia enche no lago com água sem tratar', cuia.w === 4 && cuia.q === 'crua', { e, w: cuia.w, q: cuia.q });
    // Com o azar forçado, a crua adoece e diz o remédio
    const R0 = Math.random;
    Math.random = () => 0;
    H.pop();
    S.sick = 0;
    S.consume(I.sel);
    Math.random = R0;
    H.ok('água crua pode adoecer e o aviso ensina a ferver', S.sick > 0 && H.pop(['toast']).some((q) => /[Ff]erva/.test(q[1].t)));
    S.sick = 0;
    const P = H.plano(-600, 215, 6);
    H.at(P.x, P.z, 0);
    const B = g.build.spawn('fogueira', P.x, P.y, P.z + 1.3, 0, {}), rf = __RC.find((r) => r.boil);
    B.fuel = 850;
    H.run(12);
    H.ok('sem fogo aceso não ferve', !g.craft.status(rf).ok);
    g.build.light(B, true);
    H.run(12);
    H.face(B.x, B.z);
    H.run(8);
    H.ok('com a cuia na mão, o fogo oferece ferver', /Ferver/.test(g.inter.alt?.text || ''), g.inter.alt?.text);
    // Andar no meio interrompe e a água continua crua
    g.inter.press('alt');
    H.run(30);
    const meio = !!g.craft.busy;
    g.input.stick.x = 1;
    H.run(12);
    g.input.stick.x = 0;
    H.run(12);
    H.ok('andar interrompe a fervura sem tratar a água', meio && !g.craft.busy && !g.busy && cuia.q === 'crua', { meio, q: cuia.q });
    H.at(P.x, P.z, 0);
    H.face(B.x, B.z);
    H.run(12);
    H.pop();
    g.inter.press('alt');
    const n = H.until(() => !g.craft.busy, 400);
    H.ok('depois de uns segundos a água fica potável, sem gastar goles', !cuia.q && cuia.w === 3 && n >= 200, { q: cuia.q, w: cuia.w, n });
    H.ok('a fervura termina com aviso', H.pop(['toast']).some((q) => /fervida/.test(q[1].t)));
    Math.random = () => 0;
    S.consume(I.sel);
    Math.random = R0;
    H.ok('água fervida nunca adoece', S.sick === 0);
    // Água do mar
    cuia.w = 4;
    cuia.q = 'sal';
    H.run(12);
    H.ok('água do mar não ferve e explica por quê', /sal/.test(g.inter.alt?.off || '') && !g.craft.status(rf).ok, g.inter.alt?.off);
    H.ok('nem serve para ensopado', I.count('@agua') === 0);
  }],
  ['plantar, regar, crescer e colher', async (H, g) => {
    const P = H.plano(-600, 215, 6), I = g.inv;
    H.at(P.x, P.z, 0);
    H.hora(9);
    I.clear();
    I.add('s_milho', 4);
    H.give('enxada', 1);
    g.player.cam.pitch = -0.35;
    H.run(10);
    H.pop();
    H.tap('attack');
    H.until(() => !g.busy, 300);
    H.ok('a enxada abre um canteiro', g.farm.plots.length === 1 && H.pop(['till']).length === 1);
    const q = g.farm.plots[0], mao = (id) => {
      const k = I.s.findIndex((s) => s?.id === id);
      if (k >= 6) I.move(k, 1);
      I.sel = k >= 6 ? 1 : k;
      H.face(q.x, q.z);
      H.run(8);
    };
    mao('s_milho');
    H.tap('attack');
    H.until(() => !g.busy, 300);
    H.ok('semeia e gasta uma semente', q.k && I.count('s_milho') === 3, q.k);
    const g0 = q.g || 0;
    q.wet = 0;
    g.farm.update(1 / 60, 6);
    const seco = (q.g || 0) - g0;
    H.give('cuia', 1);
    I.held.w = 9;
    I.held.q = 'doce';
    H.face(q.x, q.z);
    H.run(8);
    H.tap('attack');
    H.until(() => !g.busy, 300);
    H.ok('regar deixa a terra úmida', q.wet > 0.5, q.wet.toFixed(2));
    const g1 = q.g;
    g.farm.update(1 / 60, 6);
    H.ok('terra úmida cresce mais que terra seca', q.g - g1 > seco * 1.5 + 1e-4, `${(q.g - g1).toFixed(3)} contra ${seco.toFixed(3)}`);
    const fases = new Set();
    for (let i = 0; i < 260 && g.farm.stage(q) < 6; i++) {
      q.wet = 0.9;
      g.farm.update(1 / 60, 0.6);
      fases.add(g.farm.stage(q));
      if (H.ev.some((e) => e[0] === 'cropReady')) break;
    }
    H.ok('passa por várias fases até amadurecer', fases.size >= 3 && H.pop(['cropReady']).length === 1, [...fases]);
    H.face(q.x, q.z);
    H.pop();
    const t = H.use(/[Cc]olher/);
    H.ok('colhe o milho maduro', !!t && I.count('milho') > 0, `${t}: ${I.count('milho')}`);
  }],
  ['pescar no lago', async (H, g) => {
    const w = g.world, L = w.meta.lakes.find((l) => l.id === 'central');
    let B = null;
    for (let a = 0; a < 6.28 && !B; a += 0.05) for (let r = L.r + 14; r > L.r * 0.5; r -= 0.5) {
      const x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
      if (w.waterLevel(x, z) <= w.heightAt(x, z) + 0.1) continue;
      const X = L.x + Math.cos(a) * (r + 1.4), Z = L.z + Math.sin(a) * (r + 1.4), ix = L.x + Math.cos(a) * (r - 9), iz = L.z + Math.sin(a) * (r - 9);
      if (r < L.r + 13 && w.slopeAt(X, Z) < 0.5 && w.waterLevel(ix, iz) - w.heightAt(ix, iz) > 1.2) {
        let ok = true;
        g.veg.treesNear(X, Z, 3.5, () => (ok = false));
        if (ok) B = [X, Z, Math.atan2(L.x - X, L.z - Z)];
      }
      break;
    }
    if (!H.ok('achou margem livre', B)) return;
    H.at(...B);
    g.wild.blind = true;
    g.player.cam.yaw = B[2] + Math.PI;
    g.player.cam.pitch = -0.16;
    H.give('vara', 1);
    g.inv.add('isca', 6);
    H.run(20);
    let pego = null;
    for (let k = 0; k < 4 && !pego; k++) {
      H.pop();
      H.tap('attack');
      H.until(() => g.fish.state === 'wait', 400);
      if (k === 0) H.ok('lança e a boia pousa na água', g.fish.state === 'wait' && H.ev.some((e) => e[0] === 'bobber'), g.fish.state);
      const n = H.until(() => g.fish.state === 'bite' || !g.fish.state, 60 * 90);
      if (k === 0) H.ok('demora até morder, não é instantâneo', n > 90 && g.fish.state === 'bite', `${(n / 60).toFixed(0)} s`);
      H.tap('attack');
      H.run(12);
      if (k === 0) H.ok('puxar na hora certa fisga', g.fish.state === 'fight', g.fish.state);
      H.until(() => {
        const h = g.fish.hud;
        g.input.held.attack = !!h && h.ten < 0.7;
        return g.fish.state !== 'fight';
      }, 60 * 90);
      g.input.held.attack = false;
      pego = H.pop(['catch', 'lineSnap', 'fishLost']).find((e) => e[0] === 'catch');
      H.until(() => !g.busy && !g.fish.state, 500);
    }
    H.ok('controlando a tensão, tira um peixe', !!pego, pego?.[1]);
    H.ok('o peixe vai para a mochila', !!pego && g.inv.count(pego[1].id) >= 1);
    // Em terra seca não há o que pescar
    H.at(-600, 215, 0);
    H.pop();
    H.tap('attack');
    H.run(120);
    H.ok('em terra firme o arremesso é recusado', !g.fish.state && !H.pop(['cast', 'bobber']).length);
  }],
  ['fome, sede, frio, calor e sono', async (H, g) => {
    const S = g.surv;
    H.at(-600, 215, 0);
    g.weather.load({ kind: 'limpo', left: 99, wet: 0 });
    H.hora(10);
    const a = [S.food, S.water, S.rest], t0 = g.time.total;
    H.run(60 * 60, 1 / 30);
    const h = g.time.total - t0;
    H.ok('o corpo gasta comida, água e descanso com o tempo', S.food < a[0] - 1 && S.water < a[1] - 1.5 && S.rest < a[2] - 1, `${h.toFixed(1)} h: −${(a[0] - S.food).toFixed(1)} fome, −${(a[1] - S.water).toFixed(1)} sede`);
    H.perto('um dia dura cerca de 30 minutos reais', (120 / h) * 24 / 60, 30, 1.5);
    S.food = 0;
    S.hp = 60;
    H.run(60 * 20, 1 / 30);
    H.ok('sem comida perde vida', S.hp < 58, S.hp.toFixed(0));
    S.food = S.water = 90;
    // Frio na montanha, e o fogo aquece
    S.hp = 100;
    const M = H.plano(-380, -560, 4, 160) || { x: -380, z: -560, y: g.world.heightAt(-380, -560) };
    H.at(M.x, M.z, 0);
    H.hora(2);
    H.run(60 * 25, 1 / 30);
    const frio = S.body, Tn = g.weather.temp;
    H.ok('de madrugada na neve o corpo esfria', frio < -30 && Tn < 6, `${Tn.toFixed(0)} °C, corpo ${frio.toFixed(0)}`);
    const f = g.build.spawn('fogueira', M.x + 1.1, g.world.heightAt(M.x + 1.1, M.z), M.z, 0, {});
    f.fuel = 900;
    f.lit = true;
    S.hp = 100;
    H.run(60 * 30, 1 / 30);
    H.ok('ao lado da fogueira ele se recupera', S.body > frio + 20, S.body.toFixed(0));
    // Calor no deserto ao meio-dia
    H.at(600, -150, 0);
    H.hora(13);
    S.hp = 100;
    S.body = 0;
    H.run(60 * 40, 1 / 30);
    H.ok('meio-dia no deserto esquenta demais', S.body > 12 && g.weather.temp > 31, `${g.weather.temp.toFixed(0)} °C, corpo ${S.body.toFixed(0)}`);
    // Dormir na cama passa a noite
    H.at(-600, 215, 0);
    H.hora(21);
    S.rest = 20;
    S.hp = 60;
    S.food = S.water = 90;
    S.body = 0;
    const P = H.plano(-600, 215, 4);
    H.at(P.x, P.z, 0);
    const cama = g.build.spawn('cama', P.x + 1.2, P.y, P.z, 0, {});
    g.wild.blind = true;
    H.run(20);
    H.face(cama.x, cama.z);
    const t = H.use(/[Dd]ormir/, 60);
    H.ok('deita para dormir', !!t && !!g.sleeping, t);
    H.until(() => !g.sleeping, 4000, 1 / 30);
    H.ok('acorda de manhã, descansado', !g.sleeping && S.rest > 65 && g.time.h > 4 && g.time.h < 11, `${g.time.h.toFixed(1)} h, descanso ${S.rest.toFixed(0)}`);
  }],
  ['a sombra refresca de verdade', async (H, g) => {
    const S = g.surv, V = g.veg, W = g.world, sol = g.sky.sun;
    g.weather.load({ kind: 'limpo', left: 99, wet: 0 });
    H.at(600, -150, 0);
    H.hora(12.5);
    H.run(30);
    // Chega com calor e fica parado: dali em diante o corpo esquenta mais ou esfria
    const sente = (x, z) => {
      H.at(x, z, 0);
      S.body = 40;
      S.water = S.food = 90;
      H.run(60 * 9, 1 / 30);
      return { sombra: S.shade, t: S.feel, corpo: S.body, ar: g.weather.temp };
    };
    // Tamareira grande e isolada no deserto: a sombra cai do lado oposto ao sol
    let T = null;
    for (let i = 0; i < V.tx.length && !T; i++) {
      if (__SP(V.tk[i]).id !== 'tamareira' || V.tst[i] || V.ts[i] < 0.9) continue;
      const C = V.cp[V.tk[i]], s = V.ts[i], ca = Math.cos(V.ta[i]), sa = Math.sin(V.ta[i]), k = (V.ty[i] + C[1] * s - W.heightAt(V.tx[i], V.tz[i]) - 1.2) / sol.y;
      const x = V.tx[i] + s * (C[0] * ca + C[2] * sa) - sol.x * k, z = V.tz[i] + s * (C[2] * ca - C[0] * sa) - sol.z * k;
      if (Math.abs(W.heightAt(x, z) - V.ty[i]) > 0.8 || W.waterLevel(x, z) > W.heightAt(x, z) - 0.5) continue;
      // Um ponto aberto perto dali, longe de qualquer copa
      for (let a = 0; a < 6.28 && !T; a += 0.4) for (const r of [14, 20, 28]) {
        const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, y = W.heightAt(X, Z);
        let livre = Math.abs(y - V.ty[i]) < 3 && W.waterLevel(X, Z) < y - 0.5;
        V.treesNear(X, Z, 13, () => (livre = false));
        if (livre) {
          T = { i, x, z, X, Z };
          break;
        }
      }
    }
    H.ok('há uma tamareira isolada para testar', !!T);
    if (!T) return;
    sente(T.X, T.Z); // o ar da região se assenta antes de medir
    const aberto = sente(T.X, T.Z), copa = sente(T.x, T.z), txt = (q) => `sombra ${q.sombra.toFixed(2)}, sente ${q.t.toFixed(1)} °C com ar a ${q.ar.toFixed(1)}, corpo ${q.corpo.toFixed(0)}`;
    H.ok('em campo aberto o sol bate em cheio e o corpo esquenta mais', aberto.sombra < 0.05 && aberto.corpo > 48, txt(aberto));
    H.ok('debaixo da copa há sombra', copa.sombra > 0.5, txt(copa));
    H.ok('e nela o corpo esfria', copa.t < aberto.t - 4 && copa.corpo < 28, `${aberto.t.toFixed(1)} → ${copa.t.toFixed(1)} °C, corpo ${aberto.corpo.toFixed(0)} e ${copa.corpo.toFixed(0)}`);
    // Sem a árvore, a sombra some
    V.setTree(T.i, 1);
    const toco = sente(T.x, T.z);
    H.ok('derrubada a árvore, a sombra acaba', toco.sombra < 0.05 && toco.t > copa.t + 4, txt(toco));
    V.setTree(T.i, 0);
    // Parede entre o corpo e o sol
    H.at(T.X, T.Z, 0);
    H.run(10);
    const c = g.player.ctrl.pos, laje = g.phys.collider(__RAPIER.ColliderDesc.cuboid(4, 0.2, 4).setTranslation(c.x + sol.x * 6, c.y + 1.2 + sol.y * 6, c.z + sol.z * 6), { type: 'site', surface: 'rock' });
    H.run(30);
    H.ok('uma laje no caminho do sol faz sombra', S.shade === 1, S.shade.toFixed(2));
    g.phys.rw.removeCollider(laje, false);
    H.run(30);
    H.ok('sem a laje, o sol volta', S.shade < 0.05, S.shade.toFixed(2));
    // De noite não há sol, e a sombra não esfria mais ainda
    H.hora(1);
    H.run(60 * 15, 1 / 30);
    H.ok('de noite a sombra não conta', S.shade === 1 && g.weather.temp < 24 && Math.abs(S.feel - (g.weather.temp - g.weather.wind * 3.4)) < 1.5, `sente ${S.feel.toFixed(1)}, ar ${g.weather.temp.toFixed(1)}`);
  }],
  ['clima, dia e noite', async (H, g) => {
    const W = g.weather, U = H.U;
    H.at(-20, 190, 0);
    const sol = (h) => (H.hora(h), H.run(4), { y: U.uSunDir.value.y, l: U.uSunCol.value.x + U.uSunCol.value.y + U.uSunCol.value.z, n: g.sky.night });
    const m = sol(12), e = sol(18), n = sol(0);
    H.ok('meio-dia alto e claro, fim de tarde baixo, noite escura', m.y > 0.7 && m.y > e.y + 0.3 && m.l > n.l * 5 && n.n > 0.9 && m.n < 0.05, `${m.y.toFixed(2)} ${e.y.toFixed(2)}; luz ${m.l.toFixed(1)} → ${n.l.toFixed(2)}`);
    H.hora(14);
    W.load({ kind: 'limpo', left: 9, wet: 0 });
    H.run(120);
    H.ok('tempo limpo não chove', W.rain < 0.02);
    W.set('tempestade', 9);
    const r = [];
    for (let i = 0; i < 8; i++) {
      H.run(300, 1 / 30);
      r.push(+W.rain.toFixed(2));
    }
    H.ok('a tempestade chega aos poucos', r[0] < r.at(-1) && r.at(-1) > 0.6, r);
    H.pop();
    H.run(60 * 60, 1 / 30);
    const rai = H.pop(['lightning']);
    H.ok('relâmpagos com trovão atrasado pela distância', rai.length >= 1 && rai.every((q) => Math.abs(q[1].delay - q[1].d / 340) < 0.6), rai.slice(0, 3).map((q) => `${q[1].d.toFixed(0)} m → ${q[1].delay.toFixed(1)} s`));
    const media = () => {
      let q = 0;
      for (let i = 0; i < 30; i++) q += (H.run(20, 1 / 20), W.wind) / 30;
      return q;
    }, forte = media();
    W.set('limpo', 9);
    H.run(60 * 80, 1 / 30);
    const fraco = media();
    H.ok('o vento da tempestade é bem mais forte que o do tempo limpo', forte > 0.4 && forte > fraco * 2.2, `${forte.toFixed(2)} contra ${fraco.toFixed(2)}`);
    H.ok('depois a chuva passa e o chão começa a secar', W.rain < 0.05 && W.wetness < 0.98, `${W.rain.toFixed(2)} ${W.wetness.toFixed(2)}`);
    // Neve só no alto; cinza perto do vulcão
    W.load({ kind: 'chuva', left: 9, wet: 0 });
    H.at(-380, -560, 0);
    H.run(60 * 20, 1 / 30);
    H.ok('na montanha a chuva cai como neve', W.snow > 0.3 && W.rain < 0.1, `neve ${W.snow.toFixed(2)}, chuva ${W.rain.toFixed(2)}, ${W.temp.toFixed(0)} °C`);
    W.load({ kind: 'limpo', left: 9, wet: 0 });
    const c = g.crater;
    H.at(c.x, c.z + 190, 0);
    H.run(60 * 12, 1 / 30);
    H.ok('perto da cratera cai cinza', W.ash > 0.15, W.ash.toFixed(2));
  }],
  ['ferramentas gastam e quebram', async (H, g) => {
    const v = g.veg, I = g.inv;
    let t = null;
    v.treesNear(-60, 200, 70, (i) => {
      if (t === null && __SP(v.tk[i]).id === 'jatoba' && !v.tst[i] && v.ts[i] > 0.8) t = i;
    });
    H.at(v.tx[t], v.tz[t] + v.treeRadius(t) + 1, Math.PI);
    H.give('machado', 1);
    H.face(v.tx[t], v.tz[t]);
    const s = I.held, d0 = s.d ?? __I.machado.tool.dur;
    H.key('attack', 1);
    H.until(() => H.ev.filter((e) => e[0] === 'chop').length >= 3, 700);
    H.key('attack', 0);
    H.run(60);
    H.ok('cada golpe gasta o fio', I.held && I.held.d < d0 && I.held.d >= d0 - 8, `${d0} → ${I.held?.d}`);
    I.held.d = 1;
    H.pop();
    g.surv.st = 100;
    H.key('attack', 1);
    H.until(() => H.ev.some((e) => e[0] === 'broke'), 500);
    H.key('attack', 0);
    H.run(40);
    H.ok('no fim, quebra e sai da mão', H.pop(['broke']).length === 1 && I.count('machado') === 0 && !g.held?.tool);
  }],
];
