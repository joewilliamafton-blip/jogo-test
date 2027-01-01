// Arco e flecha: gesto, mira, voo, alvo, recolher e salvar.
export default [
  ['segurar puxa a corda, soltar atira', async (H, g) => {
    H.arco();
    const B = g.bow, I = g.inv, d0 = I.s[I.sel].d, st0 = g.surv.st;
    H.ok('o arco vai na mão esquerda e as flechas contam', g.held?.id === 'arco' && B.n === 12, [g.held?.id, B.n]);
    H.key('attack', 1);
    H.run(3);
    H.ok('primeiro encaixa a flecha', B.st === 'encaixa' && g.busy === 'charge', [B.st, g.busy]);
    H.run(50);
    const a = B.charge, D0 = B.vivo.D;
    H.run(60);
    H.ok('depois puxa, cada vez mais', B.st === 'puxa' && a > 0.1 && B.charge > a && B.charge > 0.98, [a, B.charge].map((v) => +v.toFixed(2)));
    H.draw(2);
    H.ok('a corda anda e o arco verga', B.vivo.D > 0.6 && B.vivo.D > D0, [D0, B.vivo.D].map((v) => +v.toFixed(2)));
    H.ok('segurar não gasta a flecha', B.n === 12);
    H.key('attack', 0);
    H.run(1);
    H.ok('soltar lança uma flecha', B.voando.length === 1 && B.n === 11, [B.voando.length, B.n]);
    const v = B.voando[0]?.v.length();
    H.ok('a puxada inteira dá velocidade de arco de madeira', v > 47 && v < 52, v);
    H.ok('gasta o arco e o fôlego', I.s[I.sel].d === d0 - 1 && g.surv.st < st0 + 1, [d0, I.s[I.sel].d, g.surv.st]);
    H.until(() => !g.busy, 90);
    H.ok('as mãos ficam livres logo depois', !g.busy && !B.on, g.busy);
    H.run(120);
    H.ok('a flecha para em algum lugar', !B.voando.length, B.voando.length);
    // Toque curto: o tiro sai sozinho, mais fraco
    H.pop();
    H.key('attack', 1);
    H.run(4);
    H.key('attack', 0);
    let f = null;
    H.until(() => (f = f || B.voando[0]), 90);
    H.ok('toque curto também atira, bem mais fraco', f && f.v.length() < 24, f?.v.length());
    H.run(90);
    H.ok('dois tiros, duas flechas', B.n === 10, B.n);
  }],
  ['corda, dedos e flecha andam juntos', async (H, g) => {
    for (const first of [true, false]) {
      H.arco(12, { first });
      const B = g.bow, an = g.player.anim, V3 = __U.V3 || g.player.ctrl.pos.constructor, nome = first ? '1ª pessoa' : '3ª pessoa', R = [], F = [], P = [];
      H.key('attack', 1);
      for (let i = 0; i < 130; i++) {
        H.run(1);
        if (B.st !== 'puxa' || B.t < 0.05) continue;
        // Fio na altura da flecha contra a dobra dos dedos da mão direita
        const fio = new V3(0, 0.066, -B.vivo.D).applyMatrix4(an.itemL), mao = new V3(0, 0.012, 0.052).applyMatrix4(an.itemM), e = B.mao.matrix.elements;
        R.push(fio.distanceTo(mao));
        const cabo = new V3(0, 0.066, 0).applyMatrix4(an.itemL), eixo = new V3(e[4], e[5], e[6]), d = cabo.sub(new V3(e[12], e[13], e[14]));
        F.push(d.addScaledVector(eixo, -d.dot(eixo)).length());
        P.push(new V3(e[12], e[13], e[14]).addScaledVector(eixo, -0.383).distanceTo(fio));
      }
      H.ok(`${nome}: os dedos seguem a corda`, R.length > 40 && Math.max(...R) < 0.05, `até ${(Math.max(...R) * 100).toFixed(1)} cm`);
      H.ok(`${nome}: a flecha passa rente ao punho`, Math.max(...F) < 0.035, `até ${(Math.max(...F) * 100).toFixed(1)} cm`);
      H.ok(`${nome}: o rabo da flecha fica na corda`, Math.max(...P) < 0.01, `até ${(Math.max(...P) * 100).toFixed(1)} cm`);
      const dir = new V3(...[4, 5, 6].map((k) => B.mao.matrix.elements[k])), y = g.player.cam.yaw + Math.PI, ang = Math.acos(Math.min(1, dir.x * Math.sin(y) + dir.z * Math.cos(y)));
      H.ok(`${nome}: a flecha aponta para onde se olha`, ang < 0.16, `${((ang * 180) / Math.PI).toFixed(1)}°`);
      H.key('attack', 0);
      H.run(60);
    }
  }],
  ['a flecha acerta onde a mira aponta e fica cravada', async (H, g) => {
    H.arco();
    const B = g.bow, erros = [], V3 = g.player.ctrl.pos.constructor;
    for (const d of [7, 13, 19]) {
      H.at(-600, 215, 0);
      const T = H.tronco(d);
      if (!H.ok(`achou um tronco a ${d} m`, T)) continue;
      H.at(T.x, T.z, T.a);
      B.limpa();
      const c = g.camera, alvo = new V3();
      let M;
      H.atira(115, () => {
        H.mira(T.X, T.y, T.Z);
        M = c.matrixWorld.elements.slice();
      });
      // A câmera leva um coice no tiro: a mira vale antes dele
      const e = M, f = new V3(-e[8], -e[9], -e[10]).normalize(), r = g.phys.cast(e[12], e[13], e[14], f.x, f.y, f.z, 60, 0xffffffff, g.player.ctrl.col);
      alvo.set(r.x, r.y, r.z);
      H.run(60);
      const s = B.presas[0];
      if (!s) {
        erros.push([d, 'não cravou', B.voando.length, g.drops.list.size]);
        continue;
      }
      const m = s.M.elements, ponta = new V3(m[12] + m[4] * 0.407, m[13] + m[5] * 0.407, m[14] + m[6] * 0.407), q = ponta.clone().sub(alvo);
      q.addScaledVector(f, -q.dot(f));
      if (q.length() > 0.14) erros.push([d, `${(q.length() * 100).toFixed(0)} cm`]);
    }
    H.ok('as três flechas chegaram ao centro da mira', !erros.length, erros);
  }],
  ['voo: peso, distância e obstáculos longe do jogador', async (H, g) => {
    H.arco(0);
    const B = g.bow, V3 = g.player.ctrl.pos.constructor, V = g.veg, p = g.player.ctrl.pos;
    const voa = (P, v) => {
      const f = { m: B.nova(), p: new V3(...P), v: new V3(...v), k: 1, t: 0, giro: 0, molhada: false };
      B.voando.push(f);
      return f;
    };
    // No ar livre: queda de g·t²/2 e quase nada de freio
    const f = voa([p.x, p.y + 150, p.z], [48, 0, 0]);
    for (let i = 0; i < 60; i++) B.tick(1 / 60);
    H.ok('em 1 s cai perto de 4,9 m e anda uns 47 m', Math.abs(p.y + 150 - f.p.y - 4.9) < 0.3 && f.p.x - p.x > 45 && f.p.x - p.x < 48, [p.y + 150 - f.p.y, f.p.x - p.x].map((v) => +v.toFixed(2)));
    B.limpa();
    // Além do raio da física ainda existem tronco e chão
    let t = -1;
    V.treesNear(p.x, p.z, 60, (i) => {
      if (t < 0 && !V.tst[i] && __SP(V.tk[i]).h * V.ts[i] > 8 && Math.hypot(V.tx[i] - p.x, V.tz[i] - p.z) > 38) t = i;
    });
    if (H.ok('há árvore longe', t >= 0)) {
      const x = V.tx[t], z = V.tz[t], y = V.ty[t] + 2;
      H.pop();
      voa([x - 2.5, y, z], [40, 0, 0]);
      for (let i = 0; i < 30; i++) B.tick(1 / 60);
      const s = B.presas[0], e = H.pop(['arrowHit'])[0]?.[1];
      H.ok('a flecha para no tronco distante', e?.mat === 'madeira' && !B.voando.length && Math.hypot(e.x - x, e.z - z) < V.treeRadius(t) + 0.1, [e?.mat, e && Math.hypot(e.x - x, e.z - z)]);
      for (let i = 0; i < 90; i++) B.tick(1 / 60);
      H.ok('e continua lá', !s || B.presas.includes(s));
      B.limpa();
      const hy = g.world.heightAt(x + 3, z + 3);
      voa([x + 3, hy + 3, z + 3], [0, -30, 0]);
      for (let i = 0; i < 40; i++) B.tick(1 / 60);
      H.ok('e o chão distante também segura', !B.voando.length && (B.presas.length === 1 || g.drops.list.size), [B.voando.length, B.presas.length]);
    }
  }],
  ['caça: fere, fica no corpo e volta para a mochila', async (H, g) => {
    H.arco(6);
    const B = g.bow, V3 = g.player.ctrl.pos.constructor;
    const quieto = (a) => () => {
      a.want = 0;
      a.v = 0;
      if (a.st !== 'dead') a.st = 'idle';
      H.mira(a.x, a.y + a.D.h * a.scale * 0.62, a.z);
    };
    const a = H.traz('javali', 12, 0, { sozinho: true });
    H.run(10);
    H.atira(115, () => {
      a.aw = 1; // já sabe que tem gente ali: sem o bônus de pegar desprevenido
      quieto(a)();
    });
    H.run(25);
    const dano = a.maxHp - a.hp;
    H.ok('o javali sente a flechada e não cai de primeira', dano > 25 && a.st !== 'dead', [a.maxHp, a.hp]);
    const s = B.presas.find((q) => q.a === a);
    if (H.ok('a flecha fica no corpo', s)) {
      const antes = new V3().setFromMatrixPosition(s.m.matrix), x0 = a.x, z0 = a.z;
      H.run(120);
      const agora = new V3().setFromMatrixPosition(s.m.matrix), anda = Math.hypot(a.x - x0, a.z - z0);
      // A ponta é que está no corpo: a haste sobra para fora, do lado de onde o tiro veio
      const e = s.m.matrix.elements, perto = Math.min(...[0, 0.2, 0.4, 0.6].map((k) => Math.hypot(e[12] + e[4] * k - a.x, e[14] + e[6] * k - a.z))), corpo = a.D.len * a.scale + 0.25;
      H.ok('e vai junto quando ele corre', anda > 1 && antes.distanceTo(agora) > 0.5 && perto < corpo && agora.y > a.y, [anda, perto, corpo].map((v) => +v.toFixed(2)));
    }
    // Veado: um tiro inteiro no peito basta
    const v = H.traz('veado', 14, 0, { sozinho: true });
    H.run(10);
    const n = B.n;
    H.atira(115, quieto(v));
    H.run(90);
    H.ok('um tiro inteiro derruba o veado', v.st === 'dead', v.hp);
    const q = B.presas.find((k) => k.a === v), e = q?.m.matrix.elements;
    if (!H.ok('a flecha está nele', q)) return;
    H.at(e[12] + 0.7, e[14] + 0.5, 0);
    H.face(e[12], e[14]);
    H.run(20);
    const l = [];
    B.provide(g.player.ctrl.pos, (o) => l.push(o));
    H.ok('de perto dá para arrancar', l.length === 1 && l[0].item === 'flecha', l.length);
    l[0]?.fn();
    H.ok('e ela volta para a mochila', B.n === n && !B.presas.includes(q), [n, B.n]);
  }],
  ['casco, pedra, água e ave', async (H, g) => {
    H.arco(20);
    const B = g.bow;
    const t = H.traz('tartaruga', 8, 0, { sozinho: true });
    H.run(10);
    H.atira(115, () => {
      t.want = 0;
      H.mira(t.x, t.y + t.D.h * t.scale * 0.55, t.z);
    });
    H.run(60);
    H.ok('a tartaruga não se machuca', t.hp === t.maxHp && t.st !== 'dead', [t.hp, t.maxHp]);
    // Ave pousada ou no ar: vale o trecho que a flecha percorre
    const W = g.wild.birds, f = W.flocks.find((k) => k.b.length);
    if (H.ok('há aves por perto', f)) {
      const b = f.b[0], n = f.b.length, V3 = g.player.ctrl.pos.constructor;
      H.ok('flecha longe não derruba', !W.flechada(new V3(b.x - 1, b.y + 2, b.z), new V3(1, 0, 0), 2));
      H.ok('flecha no corpo derruba', W.flechada(new V3(b.x - 1, b.y, b.z), new V3(1, 0, 0), 2) && f.b.length === n - 1, [n, f.b.length]);
    }
    // Água: a flecha entra, perde força e não some no ar
    let mar = null;
    for (let r = 20; r < 400 && !mar; r += 10) for (let k = 0; k < 24 && !mar; k++) {
      const x = -40 + Math.sin(k) * r, z = 420 + Math.cos(k) * r;
      if (g.waterY(x, z) - g.world.heightAt(x, z) > 2) mar = [x, z];
    }
    if (H.ok('achou água funda', mar)) {
      B.limpa();
      const V3 = g.player.ctrl.pos.constructor, m = B.nova(), y = g.waterY(...mar);
      H.pop();
      B.voando.push({ m, p: new V3(mar[0], y + 1.5, mar[1]), v: new V3(6, -20, 0), k: 1, t: 0, giro: 0, molhada: false });
      for (let i = 0; i < 540 && B.voando.length; i++) B.tick(1 / 60);
      H.ok('a água faz barulho e freia a flecha', H.pop().some((q) => q[0] === 'arrowHit' && q[1].mat === 'agua') && !B.voando.length, B.voando.length);
    }
  }],
  ['desistir do tiro não gasta flecha nem prende as mãos', async (H, g) => {
    const presos = [];
    for (const [nome, fn] of [
      ['pular', () => H.tap('jump')], ['esquivar', () => H.tap('dodge')], ['trocar de item', () => H.tap('slot2')], ['defender', () => H.key('block', 1)],
      ['levar um golpe', () => g.player.anim.hurt(1, 0) || g.stopAct()], ['abrir a mochila', () => __ui.open('mochila')], ['guardar o arco', () => g.select(g.inv.sel)],
    ]) for (const q of [10, 60]) {
      H.arco(5);
      if (nome === 'abrir a mochila' && __ui.state !== 'jogo') {
        // Só com o jogo aberto a mochila abre
        __ui.menus.clear();
        __save.restore(g, null);
        __ui.enter();
        H.run(30);
        H.arco(5);
      }
      const B = g.bow;
      H.key('attack', 1);
      H.run(q);
      const armado = B.on;
      fn();
      H.run(6);
      const caiu = !B.on;
      H.key('attack', 0);
      H.key('block', 0);
      if (g.menu) __ui.close();
      H.run(60);
      if (!armado || !caiu || B.on || B.voando.length || (g.busy && g.busy !== 'dodge')) presos.push([nome, q, armado, caiu, B.st, g.busy, B.voando.length]);
      if (B.n !== 5) presos.push([nome, q, `flechas ${B.n}`]);
    }
    H.ok('todas as desistências soltam a corda', !presos.length, presos);
  }],
  ['sem flecha avisa e não prende as mãos', async (H, g) => {
    H.arco(0);
    H.key('attack', 1);
    H.run(20);
    H.key('attack', 0);
    H.run(5);
    H.ok('mostra o aviso', H.pop().some((e) => e[0] === 'toast' && /flecha/i.test(e[1].t)) && !g.busy && !g.bow.on, g.busy);
  }],
  ['segurar demais cansa', async (H, g) => {
    H.arco(3);
    g.god = false;
    g.surv.st = 60;
    H.key('attack', 1);
    H.run(60 * 6.5);
    const st = g.surv.st;
    H.ok('o braço cansa com a corda puxada', g.bow.on && st < 50, st);
    H.until(() => !g.bow.on, 60 * 14);
    H.ok('sem fôlego a corda volta, com a flecha', !g.bow.on && g.bow.n === 3, [g.bow.on, g.bow.n]);
    H.key('attack', 0);
    g.god = true;
  }],
  ['defender com o arco', async (H, g) => {
    H.arco();
    H.key('block', 1);
    H.run(20);
    H.ok('a guarda sobe com o arco', g.combat.blocking && g.busy === 'block', g.busy);
    H.key('block', 0);
    H.run(30);
    H.ok('e desce', !g.combat.blocking && !g.busy, g.busy);
  }],
  ['flechas cravadas: limite, árvore que cai e jogo salvo', async (H, g) => {
    H.arco(0);
    const B = g.bow, p = g.player.ctrl.pos, V3 = p.constructor;
    // Atira muitas no chão, em leque, sem passar pelo gesto
    for (let i = 0; i < 40; i++) {
      const a = i * 0.4, m = B.nova();
      B.voando.push({ m, p: new V3(p.x + Math.sin(a) * 3, p.y + 2, p.z + Math.cos(a) * 3), v: new V3(Math.sin(a) * 4, -26, Math.cos(a) * 4), k: 1, t: 0, giro: 0, molhada: false });
    }
    for (let i = 0; i < 90; i++) B.tick(1 / 60);
    H.ok('nenhuma fica no ar e o limite vale', !B.voando.length && B.presas.length <= 24 && B.presas.length > 14, [B.voando.length, B.presas.length]);
    H.ok('cravadas no chão continuam cravadas', B.presas.every((s) => B.apoio(s)), B.presas.filter((s) => !B.apoio(s)).length);
    const S = B.save(), n = B.presas.length;
    B.load(JSON.parse(JSON.stringify(S)));
    H.ok('o jogo salvo guarda todas no lugar', B.presas.length === n && B.save().every((v, i) => v.every((q, k) => Math.abs(q - S[i][k]) < 0.003)), [n, B.presas.length]);
    B.load(undefined);
    H.ok('jogo salvo antigo, sem flechas, abre', B.presas.length === 0);
    B.load([[1, 2], 'x', [0, 0, 0, 0, 0, 0], [NaN, 0, 0, 0, 1, 0], null]);
    H.ok('dados estragados são ignorados', B.presas.length === 0, B.presas.length);
    // Tronco que cai solta a flecha
    H.at(-600, 215, 0);
    const T = H.tronco(8);
    if (!H.ok('achou tronco', T)) return;
    H.at(T.x, T.z, T.a);
    H.give('flecha', 1, false);
    H.atira(115, () => H.mira(T.X, T.y, T.Z));
    H.run(40);
    if (!H.ok('cravou no tronco', B.presas.length === 1, B.presas.length)) return;
    g.trees.hero(T.i);
    g.trees.fell(T.i, { x: Math.sin(T.a), z: Math.cos(T.a) });
    const chao = () => [...g.drops.list].filter((d) => d.id === 'flecha').length, antes = chao();
    H.run(200);
    H.ok('a árvore cai e a flecha vai para o chão', !B.presas.length && chao() === antes + 1, [B.presas.length, chao()]);
  }],
  ['fabricar arco e flechas', async (H, g) => {
    H.arco(0);
    const R = __RC, a = R.find((r) => r.out === 'arco'), f = R.find((r) => r.out === 'flecha');
    H.ok('as duas receitas existem e só pedem itens do jogo', a && f && [...a.need, ...f.need].every(([id]) => __I[id]), [!!a, !!f]);
    g.inv.s.fill(null);
    for (const [id, n] of [...a.need, ...f.need]) g.inv.add(id, n);
    H.ok('com os materiais dá para fazer', g.craft.status(a).ok !== false && g.inv.has(a.need) && g.inv.has(f.need), g.craft.status(a));
  }],
];
