// Animais: população, sentidos, fuga, ataque, caça, sede, plantação e aves.
export default [
  ['população da ilha', async (H, g) => {
    const W = g.wild, q = g.world.meta.sites.queda, n = {}, fora = [];
    for (const a of W.list) {
      n[a.sp] = (n[a.sp] || 0) + 1;
      const b = g.world.biomeAt(a.grp.x, a.grp.z), D = __FA[a.sp];
      if (!D.shore && !D.start && !D.bio[b]) fora.push([a.sp, b]);
      if (!D.shore && g.world.waterLevel(a.x, a.z) > g.world.heightAt(a.x, a.z) + 0.6) fora.push([a.sp, 'água']);
    }
    H.ok('as 28 espécies vivem na ilha', Object.keys(__FA).length >= 28 && Object.keys(__FA).every((k) => n[k] >= 1), n);
    H.ok('cada uma no seu habitat', !fora.length, fora.slice(0, 5));
    const perigo = W.list.filter((a) => __FA[a.sp].perigo > 100).map((a) => Math.hypot(a.x - q.x, a.z - q.z));
    H.ok('nada perigoso ao lado dos destroços', Math.min(...perigo) > 110, `mais próximo a ${Math.min(...perigo).toFixed(0)} m`);
    H.ok('há margens para beber', W.water.length > 40, W.water.length);
    H.at(-600, 215, 0);
    H.run(120);
    const t = performance.now();
    for (let i = 0; i < 400; i++) W.update(1 / 60, 1 / 3000);
    const ms = (performance.now() - t) / 400;
    H.ok('a fauna inteira custa pouco por quadro', ms < 2.5, `${ms.toFixed(2)} ms com ${W.active.length} corpos`);
    H.ok('só tem corpo quem está perto', W.active.length <= W.max && W.active.every((a) => a.dp < W.range + 21));
  }],
  ['presas: percebem, fogem e somem', async (H, g) => {
    const P = H.plano(-600, 215, 9);
    H.at(P.x, P.z, 0);
    H.hora(10);
    let a = H.traz('veado', 46, 0);
    const L = H.estados(a, 500);
    H.ok('de longe pastam, andam ou observam, sem disparar', !L.includes('flee'), L);
    // Correr na direção da manada
    H.pop();
    H.key('up', 1);
    H.key('sprint', 1);
    let foge = 0;
    for (let i = 0; i < 420 && !foge; i++) {
      g.surv.st = 100;
      H.face(a.x, a.z);
      H.run(1);
      if (a.st === 'flee') foge = a.dp;
    }
    H.key('up', 0);
    H.key('sprint', 0);
    H.ok('correndo, a manada dispara antes de ser alcançada', foge > 8, `a ${foge.toFixed(0)} m`);
    let v = 0;
    for (let i = 0; i < 240; i++) {
      H.run(1);
      v = Math.max(v, a.v);
    }
    H.ok('fogem mais rápido que uma pessoa', v > 7, `${v.toFixed(1)} m/s`);
    H.ok('a manada foge junta', a.grp.l.filter((m) => m.dp > 25).length >= a.grp.l.length - 1, a.grp.l.map((m) => m.dp.toFixed(0)));
    // Agachado, chega bem mais perto
    const chega = (low) => {
      const r = [];
      for (let k = 0; k < 9; k++) {
        H.at(P.x, P.z, 0);
        H.low(low);
        const b = H.traz('veado', 26, 0, { sozinho: 1 });
        b.yaw = 0;
        H.key('up', 1);
        let i = 0;
        for (; i < 1500 && b.st !== 'flee' && b.dp > 2; i++) {
          H.face(b.x, b.z);
          H.run(1);
        }
        H.key('up', 0);
        r.push(b.dp);
      }
      H.low(false);
      return r.sort((x, y) => x - y)[4];
    };
    const pe = chega(false), agac = chega(true);
    H.ok('agachado chega bem mais perto que em pé', agac < pe * 0.75, `${agac.toFixed(1)} m contra ${pe.toFixed(1)} m`);
    H.at(P.x, P.z, 0);
    a = H.traz('coelho', 6, 0);
    const C = H.estados(a, 240);
    H.ok('coelho dispara em ziguezague', C.includes('flee'), C);
    a = H.traz('iguana', 4, 0);
    H.ok('iguana corre', H.estados(a, 240).includes('flee'));
  }],
  ['javali: ameaça, investida e defesa', async (H, g) => {
    const P = H.plano(-600, 215, 11), S = g.surv, p = g.player.ctrl.pos;
    H.at(P.x, P.z, 0);
    H.hora(9);
    S.hp = 100;
    let a = H.traz('javali', 8, 0, { sozinho: 1 });
    H.pop();
    const L = H.estados(a, 1500, (q) => q.st === 'flee' || S.hp < 95);
    const i1 = L.indexOf('threat'), i2 = L.indexOf('charge');
    H.ok('ameaça antes de investir', i1 >= 0 && (i2 < 0 || i2 > i1), L);
    H.ok('avisa o perigo', H.pop(['danger']).length >= 1);
    const luta = (modo) => {
      let r = null;
      for (let k = 0; k < 3 && !r; k++) {
        H.at(P.x, P.z, 0);
        S.hp = S.st = 100;
        g.combat.unblock();
        a = H.traz('javali', 9, 0, { sozinho: 1 });
        H.run(20);
        a.yaw = Math.atan2(p.x - a.x, p.z - a.z);
        a.menace(0.6);
        H.pop();
        let feito = 0;
        for (let i = 0; i < 420; i++) {
          H.face(a.x, a.z);
          if (modo === 'bloqueio' && !feito) feito = (H.key('block', 1), 1);
          if (modo === 'aparo' && !feito && a.st === 'charge' && a.dp < 2.4) feito = (H.key('block', 1), 1);
          if (modo === 'esquiva' && !feito && a.st === 'charge' && a.dp < 3.4) {
            H.key('right', 1);
            H.run(1);
            H.tap('dodge');
            feito = 1;
          }
          H.run(1);
          if (feito && (a.st === 'stun' || a.st === 'recover')) break;
        }
        H.key('block', 0);
        H.key('right', 0);
        const e = H.pop(['hurt', 'blocked', 'evade', 'dodge']);
        if (a.st === 'stun' || a.st === 'recover') r = { hp: S.hp, e, st: a.st };
        H.run(60);
      }
      return r || { hp: -1, e: [] };
    };
    const nada = luta(''), bl = luta('bloqueio'), ap = luta('aparo'), es = luta('esquiva');
    H.ok('parado, leva a pancada cheia', nada.hp > 0 && nada.hp < 92, `vida ${nada.hp.toFixed(0)}`);
    H.ok('bloquear reduz o dano', bl.hp > nada.hp && bl.e.some((e) => e[0] === 'blocked'), `vida ${bl.hp.toFixed(0)}`);
    H.ok('bloquear na hora exata não machuca e atordoa', ap.hp > 99 && ap.e.some((e) => e[0] === 'blocked' && e[1].parry), `vida ${ap.hp.toFixed(0)}, ${ap.st}`);
    H.ok('esquivar evita a investida', es.hp > 99 && es.e.some((e) => e[0] === 'dodge'), `vida ${es.hp.toFixed(0)}`);
    // Tronco como escudo
    const v = g.veg;
    let t = null;
    v.treesNear(-60, 200, 90, (i) => {
      if (t === null && v.ts[i] > 0.8 && v.treeRadius(i) > 0.28 && !v.tst[i] && g.world.slopeAt(v.tx[i], v.tz[i]) < 0.15) t = i;
    });
    let bateu = false, E = [];
    for (let k = 0; k < 4 && !bateu; k++) {
      H.at(v.tx[t], v.tz[t] - 1.7, 0);
      a = H.traz('javali', 7.7, 0, { sozinho: 1 });
      a.x = v.tx[t];
      a.z = v.tz[t] + 6;
      H.run(20);
      a.yaw = Math.PI;
      a.menace(0.4);
      E = H.estados(a, 260);
      bateu = E.includes('stun');
    }
    H.ok('investindo contra um tronco, fica tonto', bateu, E);
  }],
  ['caça e aproveitamento', async (H, g) => {
    const P = H.plano(-600, 215, 9), W = g.wild, p = g.player.ctrl.pos;
    H.at(P.x, P.z, 0);
    H.hora(10);
    H.give('clava', 1);
    const a = H.traz('javali', 2, 0, { sozinho: 1 }), hp0 = a.hp;
    W.blind = true;
    H.pop();
    let n = 0;
    for (; n < 24 && a.st !== 'dead'; n++) {
      g.surv.st = 100;
      a.x = p.x + Math.sin(g.player.ctrl.yaw) * 1.5;
      a.z = p.z + Math.cos(g.player.ctrl.yaw) * 1.5;
      a.v = 0;
      H.face(a.x, a.z);
      H.tap('attack');
      H.run(46);
    }
    H.ok('morre depois de vários golpes', a.st === 'dead' && n >= 3, `${hp0.toFixed(0)} de vida em ${n} golpes`);
    H.run(150);
    H.ok('o corpo fica no chão', !!a.body && Math.abs(a.yy - g.world.heightAt(a.x, a.z)) < 0.35);
    const c0 = [g.inv.count('carne'), g.inv.count('couro')];
    for (let k = 0; k < 8; k++) {
      H.face(a.x, a.z);
      H.run(10);
      const t = [g.inter.cur, g.inter.alt].find((q) => q && /[Aa]proveitar/.test(q.text));
      if (!t) break;
      H.faz(t);
    }
    H.ok('rende carne e couro', g.inv.count('carne') > c0[0] && g.inv.count('couro') > c0[1], [g.inv.count('carne'), g.inv.count('couro')]);
    H.ok('conta no diário', g.stats.hunted >= 1);
    // Salva morto e, dias depois, longe dali, outro ocupa o lugar
    W.list = H.todos;
    const d = JSON.parse(JSON.stringify(W.save()));
    W.load(d);
    H.run(40);
    H.ok('continua abatido depois de carregar', a.deadAt !== null);
    g.time.total += 80;
    H.at(300, 100, 0);
    H.run(120);
    H.ok('dias depois outro ocupa o território', a.deadAt === null && a.hp > 0);
    W.blind = false;
  }],
  ['onça à noite e o fogo', async (H, g) => {
    const P = H.plano(-600, 215, 9), S = g.surv;
    H.at(P.x, P.z, 0);
    H.hora(23);
    S.hp = S.food = S.water = 100;
    let a = H.traz('onca', 32, 0, { sozinho: 1 });
    H.pop();
    // Parado e em silêncio ela pode nem notar: anda na direção dela até ser percebido
    H.key('up', 1);
    for (let i = 0; i < 1500 && a.st !== 'stalk'; i++) {
      H.face(a.x, a.z);
      H.run(1);
    }
    H.key('up', 0);
    const L = H.estados(a, 4800, () => S.hp < 90 || g.dead);
    H.ok('espreita antes de atacar', L.includes('stalk'), L.slice(0, 10));
    const j = L.findIndex((s) => s === 'pounce' || s === 'close'), k = L.indexOf('growl');
    H.ok('rosna uma vez como aviso antes do bote', k >= 0 && (j < 0 || k < j), L.slice(0, 12));
    H.ok('o ataque machuca', S.hp < 90 || g.dead, [S.hp.toFixed(0), ...L.slice(-14)]);
    if (g.dead) g.revive?.();
    // Com tocha acesa ela mantém distância
    H.at(P.x, P.z, 0);
    H.hora(23);
    S.hp = 100;
    g.inv.clear();
    H.tocha();
    a = H.traz('onca', 26, 0, { sozinho: 1 });
    let mn = 99;
    for (let i = 0; i < 2400; i++) {
      H.run(1);
      if (g.inv.held) g.inv.held.d = Math.max(g.inv.held.d ?? 50, 50);
      mn = Math.min(mn, a.dp);
    }
    H.ok('com a tocha acesa ela não chega perto', g.equip.lit && mn > 4 && S.hp > 95, `menor distância ${mn.toFixed(1)} m, vida ${S.hp.toFixed(0)}`);
  }],
  ['costumes: sede, roça, furto, casco e chifre', async (H, g) => {
    const P = H.plano(-600, 215, 9), W = g.wild, p = g.player.ctrl.pos;
    // Beber na margem
    W.blind = true;
    const m = W.water.reduce((b, q) => (Math.hypot(q.x + 200, q.z - 240) < Math.hypot(b.x + 200, b.z - 240) ? q : b));
    H.at(m.x + Math.sin(m.yaw + Math.PI) * 14, m.z + Math.cos(m.yaw + Math.PI) * 14, 0);
    H.hora(10);
    let a = H.traz('veado', 1, 0, { sozinho: 1 });
    a.x = m.x + Math.sin(m.yaw + Math.PI) * 6;
    a.z = m.z + Math.cos(m.yaw + Math.PI) * 6;
    H.run(5);
    a.wt = m;
    a.set('thirst', 30);
    a.go(m.x, m.z, a.D.walk);
    const L = H.estados(a, 1500, (q) => q.st === 'drink' && q.t > 3);
    H.ok('vai até a margem e bebe', L.includes('drink') && Math.hypot(a.x - m.x, a.z - m.z) < 2.2, L);
    // Plantação sem cerca atrai herbívoros
    H.at(P.x, P.z, 0);
    H.give('enxada', 1);
    H.tap('attack');
    H.until(() => !g.busy, 300);
    const q = g.farm.plots[0];
    q.k = 'milho';
    q.g = 999;
    q.wet = 1;
    H.at(P.x, P.z - 26, 0);
    a = H.traz('coelho', 24, 0, { sozinho: 1 });
    a.crop = q;
    a.set('crop', 40);
    a.go(q.x, q.z, a.D.walk);
    H.pop();
    H.until(() => H.ev.some((e) => e[0] === 'nibble'), 2400);
    H.ok('coelho come a plantação madura', H.pop(['nibble']).length > 0, a.st);
    // Oito cercas em volta: os bichos perdem o interesse. Abrindo três lados, voltam a enxergar
    q.dead = 0;
    q.k = 'milho';
    q.g = 999;
    const cercas = [...Array(8)].map((_, i) => g.build.spawn('cerca', q.x + Math.sin(i * 0.7854) * 3, g.world.heightAt(q.x + Math.sin(i * 0.7854) * 3, q.z + Math.cos(i * 0.7854) * 3), q.z + Math.cos(i * 0.7854) * 3, i * 0.7854, {}));
    H.run(4);
    const fechada = g.farm.bait(q.x + 12, q.z, 34);
    cercas.slice(0, 4).forEach((b) => g.build.remove(b));
    H.run(4);
    H.ok('horta cercada não atrai; com quatro lados abertos volta a atrair', !fechada && g.farm.bait(q.x + 12, q.z, 34) === q, { fechada: !!fechada });
    cercas.slice(4).forEach((b) => g.build.remove(b));
    W.blind = false;
    // Graxaim leva comida esquecida
    H.at(P.x, P.z, 0);
    H.hora(17);
    a = H.traz('graxaim', 30, 0.4, { sozinho: 1 });
    const D = g.drops.spawn('carneA', 1, p.x + 13, g.world.heightAt(p.x + 13, p.z + 13) + 0.4, p.z + 13);
    let roubou = false;
    for (let k = 0; k < 3 && !roubou; k++) {
      if (a.st !== 'steal') a.steal();
      H.estados(a, 1500, () => !g.drops.list.has(D));
      roubou = !g.drops.list.has(D);
    }
    H.ok('graxaim furta comida largada no chão', roubou, a.st);
    H.run(20);
    const lev = a.leva, bo = lev && a.mouth(p.clone()), e = lev?.m.matrix.elements;
    H.ok('e foge com ela na boca', lev?.id === 'carneA' && g.scene.children.includes(lev.m) && Math.hypot(e[12] - bo.x, e[14] - bo.z) < 0.35 && a.want > 2, { leva: lev?.id, want: a.want });
    a.hurt(4, p.x, p.z);
    const volta = [...g.drops.list].find((d) => d.id === 'carneA');
    H.ok('acertado, larga a comida no chão', !a.leva && !!volta && !(lev && g.scene.children.includes(lev.m)), { volta: !!volta });
    if (volta) g.drops.remove(volta);
    // Tartaruga na areia se recolhe; cabra dá cabeçada
    H.at(-82, 320, 0);
    H.hora(11);
    a = H.traz('tartaruga', 8, 0, { sozinho: 1 });
    H.run(200);
    const z0 = a.dp;
    a.x = p.x;
    a.z = p.z + 1.6;
    H.ok('tartaruga se recolhe quando alguém encosta', H.estados(a, 200).includes('tuck') || a.swim, `${a.st}, estava a ${z0.toFixed(0)} m`);
    let chifre = false, C = [];
    for (let k = 0; k < 4 && !chifre; k++) {
      H.at(-380, -560, 0);
      g.surv.hp = 100;
      a = H.traz('cabra', 2.2, 0, { sozinho: 1, macho: 1 });
      a.aw = 2;
      C = H.estados(a, 400);
      chifre = C.includes('butt') || g.surv.hp < 95;
    }
    H.ok('cabra encurralada dá de chifre', chifre, C);
    // Boca de caverna: ninguém entra
    let pior = 99;
    for (const b of g.caves.mouths.slice(0, 4)) {
      W.blind = true;
      H.at(b.x + b.r + 12, b.z, 0);
      a = H.traz('javali', 1, 0, { sozinho: 1 });
      a.x = b.x + b.r + 6;
      a.z = b.z;
      for (let i = 0; i < 420; i++) {
        a.go(b.x, b.z, a.D.walk);
        if (a.st !== 'roam') a.set('roam', 30);
        H.run(1);
        pior = Math.min(pior, Math.hypot(a.x - b.x, a.z - b.z) - b.r);
      }
      W.blind = false;
    }
    H.ok('animais contornam a boca das cavernas', pior > -0.5, `chegaram a ${pior.toFixed(1)} m da borda`);
  }],
  ['aves, borboletas e siris', async (H, g) => {
    const B = g.wild.birds, p = g.player.ctrl.pos;
    H.at(-82, 340, 0);
    H.hora(10);
    g.weather.load({ kind: 'limpo', left: 9, wet: 0 });
    B.reset();
    H.run(900);
    H.ok('gaivotas na praia', B.flocks.some((f) => f.k === 'gaivota'), B.flocks.map((f) => f.k + ':' + f.b.length));
    H.until(() => B.flocks.some((f) => f.k === 'gaivota' && !f.air), 6000, 1 / 30);
    const f = B.flocks.find((q) => q.k === 'gaivota' && !q.air);
    H.ok('pousam no chão', !!f && f.b.every((b) => b.y - g.world.heightAt(b.x, b.z) < 1.2 || g.world.waterLevel(b.x, b.z) > -1), f?.b.length);
    if (f) {
      const b = f.b[0];
      H.at(b.x + 2.5, b.z + 2.5, 0);
      H.run(240);
      H.ok('levantam voo quando alguém chega', !B.flocks.includes(f) || f.b.some((q) => q.y - g.world.heightAt(q.x, q.z) > 1.5));
    }
    H.at(-600, 215, 0);
    H.run(900);
    H.ok('borboletas nas flores do campo', B.flies.length > 0, B.flies.length);
    // Siri vira isca
    H.at(-82, 342, 0);
    B.crabs.length = 0;
    const c = { x: p.x + 0.9, z: p.z + 0.6, y: g.world.heightAt(p.x + 0.9, p.z + 0.6), yaw: 0, s: 1, v: 0, ph: 0, st: 'idle', t: 5, up: 1, dir: 1 };
    B.crabs.push(c);
    g.wild.blind = true;
    H.face(c.x, c.z);
    H.run(20);
    const n = g.inv.count('isca'), t = H.use(/[Ss]iri/, 120);
    H.ok('pegar um siri rende isca', !!t && g.inv.count('isca') > n, `${t}: ${g.inv.count('isca')}`);
    g.wild.blind = false;
  }],
  ['bichos novos: água, bola, bando e mansidão de cada um', async (H, g) => {
    const W = g.wild, p = g.player.ctrl.pos, P = H.plano(-600, 215, 9);
    H.hora(10);
    // Tatu fecha quando alguém chega e quase não sente a pancada
    H.at(P.x, P.z, 0);
    let a = H.traz('tatu', 2.6, 0, { sozinho: 1 });
    a.aw = 1.2;
    H.ok('tatu vira bola', H.estados(a, 300, (q) => q.st === 'bola').includes('bola'), a.st);
    H.run(30);
    const h0 = a.hp;
    a.hurt(20, p.x, p.z);
    H.run(20);
    H.ok('a couraça segura o golpe', a.hp > h0 - 4 && a.body.rig.s[a.body.rig.id.bola] === 1, [h0, a.hp]);
    H.at(P.x, P.z - 40, 0);
    H.ok('sossegado, abre de novo', H.estados(a, 1500, (q) => q.st !== 'bola').some((s) => s !== 'bola'), a.st);
    // Tamanduá e urso ficam em pé antes de usar as garras
    for (const [sp, d] of [['tamandua', 2.6], ['urso', 7]]) {
      H.at(P.x, P.z, 0);
      g.surv.hp = 100;
      a = H.traz(sp, d, 0, { sozinho: 1 });
      a.aw = 1.4;
      const pe = [], L = H.estados(a, 700, (q) => (pe.push(q.body?.p.ergue || 0), q.st === 'swipe' || g.surv.hp < 95));
      H.ok(`${sp} avisa em pé`, L.includes('threat') && Math.max(...pe) > 0.8, [L.slice(0, 6), Math.max(...pe).toFixed(2)]);
    }
    g.surv.hp = 100;
    if (g.dead) g.revive?.();
    // Capivara foge para a água, boia e mergulha
    const m = W.water.find((q) => {
      const x = q.x + Math.sin(q.yaw) * 9, z = q.z + Math.cos(q.yaw) * 9;
      return g.world.waterLevel(x, z) > g.world.heightAt(x, z) + 1.4;
    });
    H.at(m.x - Math.sin(m.yaw) * 14, m.z - Math.cos(m.yaw) * 14, 0);
    a = H.traz('capivara', 1, 0, { sozinho: 1 });
    a.x = m.x - Math.sin(m.yaw) * 5;
    a.z = m.z - Math.cos(m.yaw) * 5;
    a.aw = 1.6;
    a.px = p.x;
    a.pz = p.z;
    let boiou = 0, topo = -9;
    for (let i = 0; i < 1200 && !boiou; i++) {
      H.run(1);
      if (a.boia && a.v < 3) boiou = 1;
    }
    for (let i = 0; i < 120; i++) H.run(1), (topo = Math.max(topo, a.yy + a.D.h * a.scale - g.world.waterLevel(a.x, a.z)));
    H.ok('capivara foge para a água e boia', boiou && topo > 0.05 && topo < 0.5, { st: a.st, topo: +topo.toFixed(2), dp: +a.dp.toFixed(1) });
    H.at(a.x - Math.sin(m.yaw) * 7, a.z - Math.cos(m.yaw) * 7, 0);
    a.aw = 1.6;
    a.fundo = 0;
    let fundo = 9;
    for (let i = 0; i < 240; i++) H.run(1), (fundo = Math.min(fundo, a.yy + a.D.h * a.scale - g.world.waterLevel(a.x, a.z)));
    H.ok('some num mergulho quando alguém chega', fundo < 0.02, fundo.toFixed(2));
    // Alcateia: todos cercam, um ataca por vez
    H.at(P.x, P.z, 0);
    H.hora(22);
    a = H.traz('lobo', 24, 0);
    const B = a.grp.l;
    for (const q of B) q.aw = 1;
    let juntos = 0, vez = 0, lados = 0;
    for (let i = 0; i < 1500 && g.surv.hp > 40; i++) {
      H.run(1);
      juntos = Math.max(juntos, B.filter((q) => q.hostile).length);
      vez = Math.max(vez, B.filter((q) => ['close', 'pounce'].includes(q.st)).length);
      const an = B.filter((q) => q.hostile && q.dp < 24).map((q) => Math.atan2(q.x - p.x, q.z - p.z)).sort((x, y) => x - y);
      if (an.length > 2) lados = Math.max(lados, an[an.length - 1] - an[0]);
    }
    H.ok('os lobos cercam juntos', juntos >= Math.min(3, B.length) && lados > 1.6, { juntos, lados: +lados.toFixed(1) });
    H.ok('e atacam um de cada vez', vez <= 1, vez);
    if (g.dead) g.revive?.();
    g.surv.hp = 100;
  }],
  ['predador caça a presa e cada morte tem seu jeito', async (H, g) => {
    const W = g.wild, P = H.plano(-600, 215, 9), p = g.player.ctrl.pos;
    H.hora(6.5);
    H.at(P.x, P.z, 0);
    W.blind = true;
    const c = H.traz('coelho', 30, 0, { sozinho: 1 }), a = H.todos.find((q) => q.sp === 'graxaim');
    a.x = c.x + 14;
    a.z = c.z + 3;
    a.hp = a.maxHp;
    a.deadAt = null;
    a.farto = 0;
    W.list = [c, a];
    W.scan = 0;
    H.run(3);
    const n0 = g.stats.hunted;
    let ok = 0;
    for (let k = 0; k < 6 && !ok; k++) {
      a.farto = 0;
      if (a.st !== 'caca' && c.st !== 'dead') a.cacar();
      H.estados(a, 1500, () => c.st === 'dead');
      ok = c.st === 'dead';
    }
    H.ok('o graxaim caça o coelho', ok && a.st === 'come', [a.st, c.st]);
    H.ok('caça de bicho não conta como sua', g.stats.hunted === n0);
    for (const [sp, v, q] of [['cavalo', 9, 'tropeca'], ['bufalo', 0, null], ['cutia', 0, null], ['camelo', 0, null]]) {
      H.at(P.x, P.z, 0);
      const b = H.traz(sp, 9, 0, { sozinho: 1 });
      H.run(20);
      b.v = v;
      b.body.fresh = true;
      b.hurt(9999, p.x, p.z);
      const ff = [];
      for (let i = 0; i < 190; i++) {
        H.run(1);
        const y = b.body.root.elements[13];
        if (!Number.isFinite(y)) ff.push(i);
      }
      const e = b.body.root.elements, up = e[5] / Math.hypot(e[4], e[5], e[6]);
      H.ok(`${sp} termina deitado no chão`, !ff.length && Math.abs(up) < 0.45 && (!q || b.queda === q), { queda: b.queda, up: +up.toFixed(2) });
    }
    W.blind = false;
  }],
];
