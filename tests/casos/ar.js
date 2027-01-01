// Veículos do ar: planador de bambu e balão de ar quente. Voo, vento, pouso, corda, lenha, dobrar e salvar no meio do ar.
export default [
  ['planador: no plano não sai do chão, da rampa decola, vira para os dois lados e não deixa sair no alto', async (H, g) => {
    H.low();
    H.hora(11);
    const V = g.veic, W = g.weather, U = __U.uWind.value, avisos = [], up = W.update;
    __bus.on('toast', (e) => avisos.push(e.t));
    W.set('limpo', 9);
    W.settle();
    // Vento fraco de frente, para a conta não depender do sorteio
    let de = 0;
    W.update = function (...a) {
      up.apply(this, a);
      U.x = Math.sin(de);
      U.y = Math.cos(de);
      this.wind = 0.28;
    };
    const corre = (x, z, yaw, s) => {
      de = yaw + Math.PI;
      g.surv.st = 100;
      H.at(x, z, yaw);
      H.run(20);
      const v = V.poe('planador', x, z, yaw, { meu: 1 });
      H.run(10);
      V.monta(v, true);
      H.run(30);
      H.key('up', 1);
      H.key('sprint', 1);
      let t = 0, no = 0;
      while (t < s && V.dono && no < 1.6) {
        H.run(6);
        t += 0.1;
        no = v.S.voa ? no + 0.1 : 0;
      }
      H.key('up', 0);
      H.key('sprint', 0);
      return [v, no];
    };
    let [v, no] = corre(-640, 170, 0.5, 5);
    H.ok('correndo no plano a asa não levanta ninguém', no < 0.5 && v.S.alt < 0.5, [no, v.S.alt]);
    H.tap('interact');
    H.run(40);
    H.ok('no chão dá para soltar a asa', !V.dono && V.list.includes(v));
    V.remove(v);
    [v, no] = corre(-210, -735, 0.1, 14);
    H.ok('ladeira abaixo ela decola', no >= 1.6 && V.dono === v, [no, v.S.alt]);
    H.run(120);
    const gira = (lado) => {
      const a = v.S.rumo;
      H.key(lado, 1);
      H.run(100);
      H.key(lado, 0);
      H.run(40);
      return Math.atan2(Math.sin(v.S.rumo - a), Math.cos(v.S.rumo - a));
    }, e = gira('left'), d = gira('right');
    H.ok('inclina e vira para os dois lados', e > 0.35 && d < -0.35, [e, d]);
    H.run(60);
    const va = v.S.va;
    H.key('up', 1);
    H.run(75);
    H.key('up', 0);
    H.ok('mergulhar ganha velocidade', v.S.va > va + 0.9, [va, v.S.va]);
    H.ok('ainda está no alto', v.S.voa && v.S.alt > 3, v.S.alt);
    avisos.length = 0;
    H.tap('interact');
    H.run(5);
    H.ok('no ar não deixa sair, e explica', V.dono === v && avisos.some((t) => /Pouse primeiro/.test(t)), avisos);
    W.update = up;
  }],
  ['planador: pousa macio sem estrago, no mar solta quem voa, e dobra na mochila', async (H, g) => {
    H.low();
    H.hora(11);
    g.weather.set('limpo', 9);
    g.weather.settle();
    const V = g.veic, solta = (x, z, yaw, alto) => {
      H.at(x, z, yaw);
      H.run(20);
      const y = Math.max(g.world.heightAt(x, z), g.waterY(x, z)), v = V.cria('planador', x, y + alto, z, yaw, { meu: 1 });
      V.monta(v, true);
      v.rb.setLinvel({ x: Math.sin(yaw) * 10, y: 0, z: Math.cos(yaw) * 10 }, true);
      v.lv.set(Math.sin(yaw) * 10, 0, Math.cos(yaw) * 10);
      v.S.va = 10;
      return v;
    };
    g.surv.hp = 100;
    let v = solta(600, -260, 1.571, 12);
    H.run(20);
    H.ok('largada no ar, ela plana', v.S.voa && V.dono === v, v.S.alt);
    H.pop();
    for (let i = 0; i < 90 && v.S.voa; i++) {
      H.key('down', v.S.alt < 5);
      H.run(10);
    }
    H.run(60);
    H.key('down', 0);
    H.ok('pousa em pé, inteira e sem machucar', V.dono === v && !v.S.voa && v.hp > v.E.hp - 1 && g.surv.hp > 99, [!!V.dono, v.S.voa, v.hp, g.surv.hp]);
    H.ok('o pouso tem som', H.pop(['veic']).some((q) => q[1].nome === 'pouso'));
    H.tap('interact');
    H.run(60);
    g.inv.weight = () => 0;
    V.pega(v);
    H.until(() => !g.busy, 400);
    H.run(5);
    H.ok('dobrada, vai para a mochila e aparece nas costas', g.inv.count('planador') === 1 && g.equip.cargaM?.id === 'planador' && !V.list.includes(v), [g.inv.count('planador'), g.equip.cargaM?.id]);
    v = solta(158, 743, 0, 7);
    for (let i = 0; i < 90 && V.dono; i++) H.run(10);
    H.run(120);
    H.ok('na água, quem voa sai nadando', !V.dono && g.player.ctrl.swim && !g.dead, [!!V.dono, g.player.ctrl.swim]);
    H.ok('e a asa boia ali perto', V.list.includes(v) && Math.abs(v.pos.y - g.waterY(v.pos.x, v.pos.z)) < 1.5, v.pos.y);
  }],
  ['planador: sobe girando no ar quente que os urubus marcam e continua voando depois de carregar', async (H, g) => {
    H.low();
    H.hora(13);
    g.weather.set('limpo', 9);
    g.weather.settle();
    const V = g.veic, T = __AR.termica(g, 565, -86, 100);
    H.ok('há uma corrente de ar quente no deserto', T && __AR.sol(g) > 0.7, [T, __AR.sol(g)]);
    H.at(T.x + 12, T.z, 0);
    H.run(20);
    let v = V.cria('planador', T.x + 12, T.y + 55, T.z, 0, { meu: 1 });
    V.monta(v, true);
    v.rb.setLinvel({ x: 0, y: 0, z: 10 }, true);
    v.lv.set(0, 0, 10);
    v.S.va = 10;
    H.run(40);
    const y0 = v.pos.y;
    for (let i = 0; i < 150 && v.S.voa; i++) {
      const p = v.pos, dx = T.x - p.x, dz = T.z - p.z, longe = Math.hypot(dx, dz) > 9, lado = Math.sin(Math.atan2(dx, dz) - v.S.rumo);
      H.key('left', longe && lado > 0);
      H.key('right', longe && lado < 0);
      H.run(12);
    }
    H.key('left', 0);
    H.key('right', 0);
    H.ok('em meio minuto ganhou mais de 25 metros', v.S.voa && v.pos.y > y0 + 25, v.pos.y - y0);
    const d = JSON.parse(JSON.stringify(__save.collect(g))), y1 = v.pos.y;
    __save.restore(g, d);
    H.run(30);
    v = V.list.find((q) => q.k === 'planador');
    H.ok('carregar no meio do voo continua o voo', v && V.dono === v && v.S.voa && Math.abs(v.pos.y - y1) < 4 && v.S.va > 6, [v?.S.voa, v?.pos.y - y1, v?.S.va]);
  }],
  ['balão: enche com lenha, sobe, vai com o vento, desce pela tampa e pousa inteiro', async (H, g) => {
    H.low();
    H.hora(11);
    g.weather.set('limpo', 9);
    g.weather.settle();
    g.inv.weight = () => 0;
    const V = g.veic, x = -632, z = 184, avisos = [], v = V.poe('balao', x, z, 0.9, { meu: 1 }), S = v.S;
    __bus.on('toast', (e) => avisos.push(e.t));
    H.at(x, z - 2.1, 0);
    H.face(x, z);
    H.run(60);
    H.ok('vazio, o pano fica deitado e o cesto parado', S.cheio === 0 && S.empe < 0.01 && v.firme, [S.cheio, S.empe, v.firme]);
    g.inter.scan();
    H.ok('oferece entrar no cesto e abrir a bagagem', g.inter.cur?.text === 'Entrar no cesto' && g.inter.alt?.text === 'Abrir a bagagem', [g.inter.cur?.text, g.inter.alt?.text]);
    H.tap('interact');
    H.run(70);
    H.ok('entra, e avisa que sem lenha não voa', V.dono === v && avisos.some((t) => /lenha/.test(t)), avisos);
    H.key('attack', 1);
    H.run(60);
    H.ok('sem lenha o fogo não acende', S.fogo < 0.01 && S.quente === 0 && S.semLenha, [S.fogo, S.quente]);
    g.inv.add('madeira', 3);
    v.inv.add('madeira', 6);
    H.run(330);
    H.ok('com fogo o pano começa a encher, ainda deitado', S.cheio > 0.3 && S.cheio < 1 && S.empe < 0.5 && !S.voa, [S.cheio, S.empe]);
    H.run(420);
    H.ok('cheio, fica em pé', S.empe > 0.97 && !!v.pano, S.empe);
    H.run(900);
    H.key('attack', 0);
    H.ok('e sobe', S.voa && S.alt > 12 && S.vz > 1, [S.alt, S.vz]);
    H.ok('gasta primeiro a lenha do cesto', v.inv.count('madeira') < 5 && g.inv.count('madeira') === 3, [v.inv.count('madeira'), g.inv.count('madeira')]);
    avisos.length = 0;
    H.tap('interact');
    H.run(5);
    H.ok('no alto não deixa sair, e explica', V.dono === v && avisos.some((t) => /pouse primeiro/i.test(t)), avisos);
    const A = v.pos.clone();
    H.run(600);
    const B = v.pos.clone(), w = S.ar3;
    H.ok('o vento leva embora', Math.hypot(B.x - A.x, B.z - A.z) > 6 && S.va > 0.5, [Math.hypot(B.x - A.x, B.z - A.z), S.va]);
    H.ok('na velocidade do ar daquela altura', Math.hypot(v.lv.x - w.x, v.lv.z - w.z) < 2.2, [v.lv.x - w.x, v.lv.z - w.z]);
    H.ok('continua no prumo', 1 - 2 * (v.G.quaternion.x ** 2 + v.G.quaternion.z ** 2) > 0.98);
    // Desce aos toques: tampa quando sobe, fogo quando cai depressa
    H.pop();
    for (let i = 0; i < 900 && S.voa; i++) {
      const a = S.alt, quer = a > 25 ? -3.4 : a > 8 ? -1.9 : -0.9;
      H.key('block', S.vz > quer + 0.4);
      H.key('attack', S.vz < quer - 0.3);
      H.run(6);
    }
    H.key('block', 0);
    H.key('attack', 0);
    H.ok('pousa inteiro e sem machucar', !S.voa && V.dono === v && v.hp > v.E.hp - 1 && g.surv.hp > 95, [S.voa, v.hp, g.surv.hp]);
    const E = H.pop(['veic']).map((q) => q[1].nome);
    H.ok('fole e pouso fazem som', E.includes('fole') && E.includes('pouso'), E);
    H.run(20);
    if (!S.voa) H.tap('interact');
    H.run(700);
    H.ok('fora do cesto, o balão murcha sozinho', !V.dono && S.cheio < 0.4 && S.empe < 0.3 && !S.voa, [!!V.dono, S.cheio, S.empe]);
  }],
  ['balão: corda no chão segura, remo empurra, salva no ar e a tampa aberta não mata', async (H, g) => {
    H.low();
    H.hora(11);
    g.weather.set('limpo', 9);
    g.weather.settle();
    const V = g.veic, x = -632, z = 184;
    let v = V.poe('balao', x, z, 0.9, { meu: 1 }), S = v.S;
    H.at(x, z - 2.1, 0);
    H.run(30);
    v.inv.add('madeira', 20);
    V.monta(v, true);
    H.run(30);
    H.tap('use');
    H.run(10);
    H.ok('a corda prende no chão', !!S.ancora);
    H.key('attack', 1);
    H.run(1900);
    H.key('attack', 0);
    H.run(120);
    H.ok('amarrado, sobe só até o fim da corda', S.voa && S.alt > 15 && S.alt < v.E.balao.corda + 1.5 && Math.abs(S.vz) < 0.8, [S.alt, S.vz]);
    H.tap('use');
    H.run(240);
    H.ok('solto, volta a subir', !S.ancora && S.alt > v.E.balao.corda + 0.5, S.alt);
    // Remo: anda contra o que o vento faria sozinho
    const antes = { x: v.lv.x - S.ar3.x, z: v.lv.z - S.ar3.z };
    g.player.cam.yaw = 0;
    H.key('up', 1);
    H.run(300);
    H.key('up', 0);
    H.ok('remando, o cesto vai para onde se olha', S.mira !== undefined && (v.lv.x - S.ar3.x - antes.x) * Math.sin(S.mira) + (v.lv.z - S.ar3.z - antes.z) * Math.cos(S.mira) > 0.4, [v.lv.x - S.ar3.x, v.lv.z - S.ar3.z, S.mira]);
    const d = JSON.parse(JSON.stringify(__save.collect(g))), y = v.pos.y, q = S.quente;
    __save.restore(g, d);
    H.run(20);
    v = V.list.find((o) => o.k === 'balao');
    S = v.S;
    H.ok('carregar no ar mantém o calor, a altura e quem está dentro', V.dono === v && S.voa && S.empe > 0.95 && Math.abs(v.pos.y - y) < 2 && Math.abs(S.quente - q) < 0.05, [v.pos.y - y, S.quente - q, S.empe]);
    g.surv.hp = 100;
    H.key('block', 1);
    H.until(() => !S.voa, 6000);
    H.key('block', 0);
    H.run(30);
    H.ok('esfriar tudo de uma vez dá uma pancada, mas não mata', V.dono === v && !g.dead && g.surv.hp > 50 && v.hp > 60 && v.hp < v.E.hp, [g.surv.hp, v.hp]);
    H.tap('interact');
    H.run(60);
    g.inv.weight = () => 0;
    g.inv.add('tecido', 3);
    const hp = v.hp;
    g.drops.list.clear?.();
    V.repara(v);
    H.until(() => !g.busy, 600);
    H.ok('com tecido se remenda o rasgo', v.hp > hp, [hp, v.hp]);
  }],
  ['ultraleve: abandonado na pista da Noemi, conserta peça por peça, abastece e decola', async (H, g) => {
    H.low();
    H.hora(10);
    g.weather.set('limpo', 9);
    g.weather.settle();
    g.inv.weight = () => 0;
    const V = g.veic, avisos = [], lado = () => g.story.goals().find((q) => /ultraleve/.test(q.t));
    __bus.on('toast', (e) => avisos.push(e.t));
    V.load(null);
    const u = V.list.find((v) => v.id === 'ultra1'), S = u.S, sitio = g.world.meta.sites.pista;
    H.ok('está na ilha, abandonado, e só aparece no diário depois de visto', u && u.velho && u.falta === 7 && !lado(), [u?.falta, !!lado()]);
    H.at(622, -255, 2.2);
    H.run(60);
    g.explore.update(1); // no jogo quem chama é a interface
    g.pois.sync(sitio.x, sitio.z);
    H.ok('chegar perto descobre o lugar e abre o objetivo', g.explore.seen.has('pista') && /hélice/.test(lado()?.sub), lado());
    // As peças estão onde o caderno diz
    const acha = (site, id) => g.pois.loot.filter((l) => l.o.id === site).reduce((n, l) => n + l.items.filter((q) => q[0] === id).reduce((a, q) => a + q[1], 0), 0);
    H.ok('correia e galões na pista, com bancada de verdade ao lado', acha('pista', 'correia') === 1 && acha('pista', 'gasolina') >= 2 && g.build.list.some((b) => b.k === 'bancada' && b.fixed && Math.hypot(b.x - sitio.x, b.z - sitio.z) < 8), [acha('pista', 'correia'), acha('pista', 'gasolina')]);
    const e = g.world.meta.sites.estacao;
    g.pois.sync(e.x, e.z);
    H.ok('velas na estação da serra', acha('estacao', 'vela') === 2, acha('estacao', 'vela'));
    g.pois.sync(sitio.x, sitio.z);
    H.ok('a hélice sai da bancada', __RC.some((r) => r.out === 'helice' && r.st === 'bancada'));
    const perto = (dx, dz) => {
      const p = u.pt(dx, 0, dz, new g.camera.position.constructor()), q = u.pt(0, 0.8, dz * 0.4, new g.camera.position.constructor());
      H.at(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z));
      H.run(20);
      g.inter.scan();
      return g.inter.cur?.text || '';
    };
    H.ok('sem peças, diz quantas faltam', /faltam 7/.test(perto(0.9, -1.9)), g.inter.cur?.text);
    H.ok('e não deixa pilotar', !/Pilotar/.test(perto(1.4, 0.3)) && !/Pilotar/.test(g.inter.alt?.text || ''), [g.inter.cur?.text, g.inter.alt?.text]);
    for (const [k, n] of [['helice', 1], ['vela', 2], ['correia', 1], ['couro', 3], ['gasolina', 2]]) g.inv.add(k, n);
    H.ok('com tudo na mochila, o diário manda levar até o motor', /Leve até o motor/.test(lado().sub), lado().sub);
    const antes = JSON.stringify(u.pe);
    perto(0.9, -1.9);
    for (let i = 0; i < 9 && u.falta; i++) {
      H.tap('interact');
      H.until(() => !g.busy, 500);
      H.run(8);
    }
    H.ok('as sete peças entram uma a uma', !u.falta && !u.velho && u.hp === u.E.hp && antes !== JSON.stringify(u.pe) && avisos.some((t) => /pronto para voar/.test(t)), [u.falta, u.velho, u.hp]);
    H.ok('e somem da mochila', !g.inv.count('helice') && !g.inv.count('vela') && !g.inv.count('couro'));
    for (let i = 0; i < 2; i++) {
      g.inter.scan();
      if (/Abastecer/.test(g.inter.cur?.text)) H.tap('interact');
      H.until(() => !g.busy, 400);
      H.run(8);
    }
    H.ok('dois galões enchem dez litros', Math.abs(S.gas - 10) < 0.01, S.gas);
    H.ok('pronto, oferece pilotar', perto(1.4, 0.3) === 'Pilotar o ultraleve', g.inter.cur?.text);
    H.tap('interact');
    H.run(90);
    H.ok('sobe e o motor pega na corda', V.dono === u && S.liga && S.rpm > 700, [!!V.dono, S.rpm]);
    H.ok('parado e sem acelerar, não sai do lugar', Math.abs(S.v) < 0.25, S.v);
    H.key('attack', 1);
    let t = 0;
    while (t < 14 && !S.voa) {
      H.run(6);
      t += 0.1;
      H.key('down', S.v > 11.4);
    }
    const x = u.pos.x;
    H.ok('com motor todo decola dentro da faixa', S.voa && x < 700 && t < 9, [t, x]);
    H.run(60);
    H.key('down', 0);
    H.run(420);
    H.ok('e sobe', S.voa && S.alt > 14 && u.hp > u.E.hp - 1, [S.alt, u.hp]);
    H.ok('o objetivo fica cumprido', lado()?.done, lado());
    V.larga();
  }],
  ['ultraleve: vira para os dois lados, plana sem motor, pousa contra o vento e continua voando depois de carregar', async (H, g) => {
    H.low();
    H.hora(9);
    const V = g.veic, W = g.weather, U = __U.uWind.value, up = W.update, avisos = [];
    __bus.on('toast', (e) => avisos.push(e.t));
    W.set('limpo', 9);
    W.settle();
    let de = 1.571 + Math.PI;
    W.update = function (...a) {
      up.apply(this, a);
      U.x = Math.sin(de);
      U.y = Math.cos(de);
      this.wind = 0.22;
    };
    const solta = (x, z, yaw, alto, gas = 8) => {
      H.at(x, z, yaw);
      H.run(20);
      const y = Math.max(g.world.heightAt(x, z), g.waterY(x, z)), v = V.cria('ultraleve', x, y + alto, z, yaw, { meu: 1, gas, pe: { helice: 1, vela: 2, correia: 1, couro: 3 } });
      V.monta(v, true);
      v.rb.setLinvel({ x: Math.sin(yaw) * 15, y: 0, z: Math.cos(yaw) * 15 }, true);
      v.lv.set(Math.sin(yaw) * 15, 0, Math.cos(yaw) * 15);
      Object.assign(v.S, { va: 15, voa: true, liga: true, rpm: 4000, gasA: 0.6 });
      return v;
    };
    let v = solta(-600, 80, 0, 60), S = v.S;
    H.run(60);
    H.ok('largado no ar, voa', S.voa && V.dono === v, S.alt);
    const gira = (lado) => {
      const a = S.rumo;
      H.key(lado, 1);
      H.run(110);
      H.key(lado, 0);
      H.run(40);
      return Math.atan2(Math.sin(S.rumo - a), Math.cos(S.rumo - a));
    }, e = gira('left'), d = gira('right');
    H.ok('vira para os dois lados', e > 0.35 && d < -0.35, [e, d]);
    const y0 = v.pos.y;
    H.key('attack', 1);
    H.run(420);
    H.key('attack', 0);
    H.ok('mais motor faz subir', S.gasA > 0.97 && v.pos.y > y0 + 6, [S.gasA, v.pos.y - y0]);
    H.key('down', 1);
    H.run(240);
    H.ok('nariz alto demais não derruba com motor cheio', S.voa && S.va > v.E.asa.v[0] * 0.8, [S.va, S.alt]);
    H.key('down', 0);
    H.run(120);
    const q = { g: S.gasA, y: v.pos.y, va: S.va, gas: S.gas }, d1 = JSON.parse(JSON.stringify(__save.collect(g)));
    __save.restore(g, d1);
    H.run(20);
    v = V.list.find((o) => o.k === 'ultraleve' && o.id !== 'ultra1');
    S = v.S;
    H.ok('carregar no ar mantém voo, altura, motor e combustível', V.dono === v && S.voa && S.liga && Math.abs(v.pos.y - q.y) < 4 && Math.abs(S.gasA - q.g) < 0.1 && S.va > 9 && Math.abs(S.gas - q.gas) < 0.1, [S.voa, S.liga, v.pos.y - q.y, S.gasA, S.va, S.gas]);
    // Sem combustível: o motor morre e a asa continua planando
    S.gas = 0.001;
    H.run(90);
    H.ok('sem gasolina o motor apaga', !S.liga, S.rpm);
    const a = { x: v.pos.x, y: v.pos.y, z: v.pos.z };
    for (let i = 0; i < 40 && S.voa && S.alt > 6; i++) H.run(15);
    const anda = Math.hypot(v.pos.x - a.x, v.pos.z - a.z), cai = a.y - v.pos.y;
    H.ok('e plana: anda bem mais do que cai', cai > 2 && anda / cai > 3.2, [anda, cai, anda / cai]);
    V.larga();
    V.remove(v);
    // Pouso na faixa, contra o vento
    g.surv.hp = 100;
    v = solta(596, -260, 1.571, 9);
    S = v.S;
    S.gasA = 0;
    H.pop();
    for (let i = 0; i < 160 && (S.voa || Math.abs(S.v) > 0.4); i++) {
      H.key('down', S.voa && S.alt < 3.2);
      H.key('block', !S.voa);
      H.run(8);
    }
    H.key('down', 0);
    H.key('block', 0);
    H.ok('pousa inteiro, sem machucar, e freia dentro da faixa', V.dono === v && !S.voa && Math.abs(S.v) < 0.6 && v.hp > v.E.hp - 1 && g.surv.hp > 99 && v.pos.x < 708, [S.voa, S.v, v.hp, g.surv.hp, v.pos.x]);
    H.ok('o pouso tem som', H.pop(['veic']).some((o) => o[1].nome === 'pouso'));
    H.tap('interact');
    H.run(60);
    H.ok('no chão dá para descer, e o motor apaga', !V.dono && !S.liga, [!!V.dono, S.liga]);
    V.remove(v);
    // Mar: afoga o motor, boia e quem pilota sai nadando
    v = solta(158, 743, 0, 5);
    S = v.S;
    S.gasA = 0;
    for (let i = 0; i < 120 && (V.dono || S.voa); i++) H.run(10);
    H.run(120);
    H.ok('no mar o motor afoga e dá para sair nadando', !S.liga && (!V.dono || (H.tap('interact'), H.run(60), !V.dono)) && g.player.ctrl.swim && !g.dead, [S.liga, !!V.dono, g.player.ctrl.swim]);
    H.ok('e o aparelho boia', Math.abs(v.pos.y - g.waterY(v.pos.x, v.pos.z)) < 1.6, v.pos.y);
    W.update = up;
  }],
  ['cada aparelho de voo mostra o painel dele e só os botões que usa', async (H, g) => {
    H.low();
    H.hora(11);
    __ui.enter();
    g.input.lastTouch = true;
    const V = g.veic, vistos = () => [...document.querySelectorAll('.painelV > *')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 10);
    for (const [k, diz, o] of [['planador', /km\/h/, {}], ['balao', /para cima/, {}], ['ultraleve', /rpm/, { gas: 5, pe: { helice: 1, vela: 2, correia: 1, couro: 3 } }]]) {
      H.at(-632, 184, 0.9);
      const v = V.poe(k, -632, 184, 0.9, { meu: 1, ...o });
      H.run(10);
      V.monta(v, true);
      __frame(20);
      const p = vistos(), r = p[0]?.getBoundingClientRect();
      H.ok(`${k}: um painel só, o dele`, p.length === 1 && diz.test(p[0].textContent), p.map((e) => e.textContent.replace(/\s+/g, ' ')));
      H.ok(`${k}: cabe na tela`, r && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1, r && [r.left, r.right, r.bottom, innerWidth, innerHeight]);
      // Nenhum texto do painel por cima de outro texto ou selo
      const T = [...p[0].querySelectorAll('text')].filter((e) => e.textContent.trim()).map((e) => [e, e.getBoundingClientRect()]), toca = [];
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const [, a] = T[i], [, b] = T[j], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1.5 && h > Math.min(a.height, b.height) * 0.4) toca.push([T[i][0].textContent, T[j][0].textContent, w, h]);
      }
      H.ok(`${k}: nenhum número por cima do outro`, !toca.length, toca);
      V.larga();
      V.remove(v);
      __frame(6);
    }
    H.ok('a pé, nenhum painel', !vistos().length, vistos().length);
  }],
  ['birutas: pano que obedece ao vento, de pé ao lado de cada decolagem, e vão para o mapa', async (H, g) => {
    H.low();
    H.hora(11);
    g.weather.set('limpo', 9);
    g.weather.settle();
    const B = g.birutas, avisos = [];
    __bus.on('toast', (e) => avisos.push(e.t));
    H.ok('são nove, em terra firme e fora de árvore', B.lista.length === 9 && B.lista.every((b) => {
      let perto = 0;
      g.veg.treesNear(b.x, b.z, 1.2, () => perto++);
      g.veg.rocksNear(b.x, b.z, 0.9, () => perto++);
      return b.y > 1 && !perto && !(g.world.waterLevel(b.x, b.z) > b.y);
    }), B.lista.map((b) => [b.id, b.y]));
    for (const b of [B.lista[0], B.lista[8]]) {
      H.at(b.x + 40, b.z, -1.57);
      H.run(40);
      H.ok(`${b.id}: de longe já está desenhada, mas ainda não no mapa`, B.pano.visible && B.pano.count >= 1 && !B.vista(b.id), [B.pano.count, B.vista(b.id)]);
      H.at(b.x + 3, b.z + 2, -1.57);
      H.run(60);
      H.ok(`${b.id}: ao pé dela, marca a decolagem`, B.vista(b.id) && avisos.some((t) => /decola/.test(t)), avisos);
      const q = g.phys.cast(b.x + 3, b.y + 1.4, b.z, -1, 0, 0, 4);
      H.ok(`${b.id}: o poste é sólido`, q && Math.abs(q.d - 2.94) < 0.15, q?.d);
    }
    const d = JSON.parse(JSON.stringify(__save.collect(g)));
    g.veic.sabe.clear();
    __save.restore(g, d);
    H.run(5);
    H.ok('o que foi visto fica no salvamento', B.vista('b_pista') && B.vista('b_margem') && !B.vista('b_serra'));
    H.at(-600, 215, 0);
    H.run(60);
    H.ok('longe de todas, nada é desenhado', !B.pano.visible && !B.pano.count, B.pano.count);
    // A faixa da pista está livre para as rodas e as asas
    let n = 0;
    for (let x = 610; x <= 700; x += 6) {
      g.veg.treesNear(x, -260, 5.2, () => n++);
      g.veg.rocksNear(x, -260, 3, () => n++);
    }
    H.ok('nenhuma árvore ou rocha na faixa de decolagem', !n, n);
  }],
];
