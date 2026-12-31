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
];
