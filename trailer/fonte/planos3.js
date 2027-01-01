// Planos em primeira pessoa: a câmera é a do jogador, com o corpo, as mãos e as ferramentas de verdade
(() => {
  const { g, lerp, clamp, sst, y, agua, mao } = E, H = window.H, S = g.world.meta.sites, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, p = g.player.ctrl.pos, V = g.veg, C = g.player.cam, PI = Math.PI;
  const { limpa, fogo, arvore } = E.k, PL = window.PLANOS;
  const ator = (a, fn) => { a.think = (dt) => { a.t += dt; fn(a, dt); }; a.fadeTo = 0; return a; };
  const raio = (d, a) => { g.weather.bolt = 60; g.weather.strike(d, a, p); };
  // Mesmo recorte do que se vê num celular 16:9
  const eu = (fov = 48) => { C.first = true; C.k1 = 1; C.baseFov = fov; C.fov = fov + 6; g.player.visible = true; };
  // Olhar: rumo do corpo (seno, cosseno) e altura, com a cabeça viva
  const olhar = (rumo, alt, t, s = 1) => { C.free = 1; C.yaw = rumo + PI + mao(t * 0.8, 1) * 0.014 * s; C.pitch = clamp(alt + mao(t * 0.9, 5) * 0.011 * s, -1.4, 1.4); };
  const para = (x, Y, z) => { const h = C.head, dx = x - h.x, dz = z - h.z; return [Math.atan2(dx, dz), Math.atan2(Y - h.y, hyp(dx, dz))]; };
  const giro = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k;
  const anda = (r, corre) => { C.yaw = r + PI; H.key('up', 1); H.key('sprint', corre ? 1 : 0); };
  const P1 = (o) => ({ ...o, cam: undefined, async monta(...a) { eu(o.fov); const r = await o.monta(...a); eu(o.fov); g.focusPull = null; g.focus = null; return r; } });
  // Os preparos antigos continuam úteis: só a câmera muda
  E.velho = { ...PL };

  Object.assign(PL, {
    // Levanta da areia: olhos na cabeça do personagem, mãos no chão, avião destroçado à frente
    levanta: E.k.filme(56.5, 60.7, {
      lente: (c, t) => {
        const e = g.player.eye, v = g.player.ctrl, a = v.viewYaw ?? v.yaw, k = sst(0.15, 3.3, t), u = E.lv ?? (E.lv = { y: e.y });
        C.k1 = 1; g.player.visible = true; u.y += (e.y - u.y) * 0.22;
        const bal = sin(t * 2.1) * (1 - k) * 0.06, pit = lerp(-0.5, 0.03, sst(1.9, 3.3, t)) - 0.55 * sst(0.5, 1.2, t) * (1 - sst(1.9, 2.9, t)), rum = a + lerp(-0.32, -0.12, k) + bal, d = 6;
        const X = e.x + sin(a) * 0.06, Z = e.z + cos(a) * 0.06, Y = Math.max(u.y, y(X, Z) + 0.16);
        E.cam([X, Y, Z], [X + sin(rum) * cos(pit) * d, Y + sin(pit) * d, Z + cos(rum) * cos(pit) * d], 56, { mao: 0.9, near: 0.05, roll: lerp(0.34, 0, sst(0.2, 2.4, t)) + bal, alvo: null });
        g.focusPull = null;
      },
    }),
    serra: P1({
      T: 2.8, pre: 20,
      monta() { const s = S.estacao; H.hora(10.6); E.clima('limpo'); H.at(s.x + 5, s.z + 21, PI); H.run(20); anda(PI); H.run(20); return { s }; },
      antes(t, dt, o) { const [r, a] = para(o.s.x - 1, p.y + 6.5, o.s.z - 4); olhar(giro(PI, r, 0.8), lerp(0.02, clamp(a, 0, 0.24), sst(0, 1.6, t)), t, 1.4); },
    }),
    veados: P1({
      T: 2.6, pre: 10, fov: 44,
      async monta() { const o = await E.velho.veados.monta(); g.player.visible = true; H.give('lancaF', 1); H.run(30);
        const s = sin(o.A), c = cos(o.A); o.l.forEach((m, i) => { const f = 3.6 + ((i * 7) % 5) * 0.75, b = 8.0 + i * 2.7; m.x = o.P.x + s * f + c * b; m.z = o.P.z + c * f - s * b; const k = m.think; m.think = (d) => { k(d); m.want = m.D.run * 0.66; }; }); return o; },
      antes(t, dt, o) { olhar(o.A + lerp(0.2, -0.2, sst(0, 2.3, t)), -0.06, t, 1.6); },
    }),
    mergulho: P1({
      T: 2.6, pre: 0, fov: 52,
      monta() {
        H.hora(12); E.clima('limpo'); H.at(-82, 352, 0); C.yaw = PI; H.key('up', 1); H.until(() => g.player.ctrl.swim, 900); H.run(560);
        g.surv.air = 100; H.key('crouch', 1); C.pitch = -0.55; H.until(() => g.player.ctrl.under, 300); H.run(8);
        const F = g.fishes; F.list = F.list.filter((q) => hyp(q.x - p.x, q.z - p.z) > 12);
        for (let i = 0; i < 40; i++) { const k = i % 5 < 2 ? 'sardinha' : i % 5 < 4 ? 'papagaio' : 'garoupa', d = 1.6 + i * 0.17, l = ((i * 5) % 9) * 0.5 - 2.4; const q = F.spawn(k, p.x + 0.9 + l, p.z + d); q.yaw = q.ty = 1.9 + (i % 3) * 0.15; q.off = 0.45 + ((i * 3) % 7) * 0.06; q.y = y(q.x, q.z) + (agua(q.x, q.z) - y(q.x, q.z)) * q.off; q.v = 0.9; }
        return {};
      },
      antes(t) { g.surv.air = 100; const d = agua(p.x, p.z) - p.y; H.key('crouch', d < 3.6 ? 1 : 0); olhar(lerp(0.05, 0.42, sst(0.3, 2.4, t)), lerp(-0.42, -0.02, sst(0.0, 1.5, t)), t, 2.2); for (const q of g.fishes.list) if (q.mode === 'swim' && hyp(q.x - p.x, q.z - p.z) < 14) { q.ty = 1.9 + 0.3 * sin(q.ph * 0.05); q.flee = 0; q.v = Math.max(q.v, 1.1); } },
      nota: () => [p.x, p.y, p.z, agua(p.x, p.z), y(p.x, p.z)].map((v) => v.toFixed(1)).join(),
    }),
    machado: P1({
      T: 2.0, pre: 0, fov: 66,
      async monta() { const o = await E.velho.machado.monta(); eu(66); return o; },
      antes(t, dt, o) { g.surv.st = 100; const [r, a] = para(o.x, o.y0 + 0.86, o.z); olhar(r - 0.16, a + 0.06, t, 1.2); },
    }),
    tomba: P1({
      T: 3.2, pre: 0, fov: 54,
      async monta() { H.hora(9.6); const o = await E.velho.tomba.monta(); return o; },
      antes(t, dt, o) { const k = sst(0.0, 0.7, t), q = sst(0.9, 2.15, t); const [r] = para(o.x, 0, o.z); olhar(r, lerp(lerp(0.05, 0.62, k), 0.06, q), t, 1.4); if (t > 2.12 && !o.b) { o.b = 1; C.shake(0.55); } },
      nota: (o) => [o.x, o.z, o.l],
    }),
    pesca: P1({
      T: 2.6, pre: 0, fov: 50,
      async monta() {
        const o = await E.velho.pesca.monta(), F = g.fish;
        H.until(() => { const h = F.hud; g.input.held.attack = !!h && h.ten < 0.72; F.st = Math.min(F.st, 0.2); return F.state !== 'fight' || hyp(F.fish.x - p.x, F.fish.z - p.z) < 4.6; }, 4000);
        if (F.fish) { F.fish.k = 'tucunare'; F.fish.w = 3.6; F.fish.s = 0.85; } o.st = F.state; o.d = F.fish ? hyp(F.fish.x - p.x, F.fish.z - p.z) : 0;
        return o;
      },
      antes(t, dt, o) {
        const F = g.fish; g.input.held.attack = true;
        if (F.state === 'fight') { F.running = false; F.run = 9; F.ten = 0.6; F.over = 0; const [r, a] = para(F.fish.x, agua(F.fish.x, F.fish.z) + 0.1, F.fish.z); o.r = r; o.a = a * 0.75; }
        else { o.q = (o.q || 0) + dt; const k = sst(0, 0.7, o.q); o.a2 = lerp(o.a, -0.2, k); }
        olhar(o.r, o.a2 ?? o.a, t, 1.4);
      },
      nota: (o) => o.st + ' ' + (o.d || 0).toFixed(1) + ' ' + g.fish.state,
    }),
    // Montar o abrigo: a previa vira abrigo com as marteladas
    abrigo: P1({
      T: 3.0, pre: 8, fov: 50,
      monta() {
        const P = H.plano(-600, 215, 8); H.hora(16.9); E.clima('limpo'); H.at(P.x, P.z, 0); limpa();
        for (const [id, n] of [['galhoG', 8], ['folhas', 24], ['corda', 4], ['madeira', 6]]) g.inv.add(id, n);
        H.give('martelo', 1); C.yaw = PI; C.pitch = -0.34; H.run(20); g.build.start('abrigo'); H.run(20);
        return { P, r: 0 };
      },
      antes(t, dt, o) { const m = g.build.mode; if (m) o.m = [m.x, m.y, m.z, m.ok, m.why]; if (t > 0.3 && !o.c) { o.c = 1; g.build.confirm(); } olhar(0, lerp(-0.34, -0.12, sst(0.8, 2.0, t)), t, 1.2); },
      nota: (o) => JSON.stringify(o.m) + ' ' + g.build.list.length + ' ' + g.busy,
    }),
    fogueira: P1({
      T: 2.8, pre: 0, fov: 46,
      async monta() { const o = await E.velho.fogueira.monta(); g.lens = (post) => { post.exposure = lerp(post.exposure, 0.8, sst(0.42, 0.7, E.t)); }; return o; },
      antes(t, dt, o) { const [r, a] = para(o.f.x, o.f.y + lerp(0.35, 0.55, sst(0.4, 1.4, t)), o.f.z); olhar(r, a, t, 1.1); },
    }),
    camp78: P1({
      T: 3.0, pre: 30, fov: 46,
      monta() { H.hora(6.35); E.clima('nevoa'); const A = Math.atan2(-37 + 20.5, 170 - 183.6); H.at(-20.5, 183.6, A); limpa(); anda(A); H.run(10); return { A }; },
      antes(t, dt, o) { const [r, a] = para(-37, p.y + 1.45, 170); olhar(giro(o.A, r, 0.9), lerp(-0.05, a, 0.7), t, 1.5); },
      nota: () => [p.x, p.y, p.z].map((v) => v.toFixed(1)).join(),
    }),
    violeta: P1({
      T: 3.6, pre: 2, fov: 50,
      monta() { H.hora(22.6); E.clima('limpo'); H.at(-594.2, -208.4, 3.93); limpa(); H.run(60); anda(3.93); H.run(6); return {}; },
      antes(t, dt, o) { H.key('up', t < 1.25 ? 1 : 0); if (t > 1.5 && !o.f) { o.f = 1; g.story.pulse(); C.shake(0.5); } olhar(3.93, lerp(0.03, 0.12, sst(1.4, 2.4, t)), t, 1.4); },
    }),
    gruta: P1({
      T: 3.0, pre: 14, fov: 54,
      async monta() { const o = await E.velho.gruta.monta(); anda(o.a); return o; },
      antes(t, dt, o) { olhar(o.a + lerp(-0.12, 0.12, sst(0, 2.6, t)), lerp(0.0, 0.2, sst(0.2, 2.2, t)), t, 1.5); },
      nota: (o) => [o.x, o.y, o.z, p.x, p.z].map((v) => v.toFixed(1)).join(),
    }),
    // Escuro; a tocha pega. Ao longe, o farol apagado
    tocha: P1({
      T: 3.0, pre: 6, fov: 48,
      monta() {
        H.hora(22.4); E.clima('limpo');
        // Areia seca de onde a lanterna do farol aparece sem nada na frente
        let m = null; const fx = -502.5, fz = 768.8, topo = 33;
        for (let r = 42; r <= 130; r += 4) for (let a = 0; a < 6.28; a += 0.1) {
          const x = fx + sin(a) * r, z = fz + cos(a) * r, h = y(x, z); if (h < 1.3 || h > 9 || g.world.slopeAt(x, z) > 0.25) continue;
          let n = 0; for (let k = 1; k < 24; k++) { const u = k / 24, X = lerp(x, fx, u), Z = lerp(z, fz, u), Y = lerp(h + 1.6, topo, u); if (u < 0.93 && y(X, Z) > Y - 0.4) n += 3; V.treesNear(X, Z, 3.5, () => (n += Y - y(X, Z) < 14 ? 2 : 0)); }
          n += Math.abs(r - 75) * 0.02; if (!m || n < m.n) m = { n, x, z, r };
        }
        const A = Math.atan2(fx - m.x, fz - m.z); H.at(m.x, m.z, A); limpa(); H.give('tocha', 1); C.yaw = A + PI; H.run(50);
        return { A, h: [p.x, p.y, p.z, m.n, m.r] };
      },
      antes(t, dt, o) { if (t > 0.12 && !o.f) { o.f = 1; g.equip.toggle(); } olhar(o.A - 0.1, 0.17, t, 1.1); },
      nota: (o) => o.h.map((v) => v.toFixed(1)).join() + ' ' + g.equip.lit,
    }),
    corre: P1({
      T: 1.8, pre: 10, fov: 56,
      async monta() { const o = await E.velho.corre.monta(); anda(o.A, 1); return o; },
      antes(t, dt, o) { g.surv.st = 100; if (t > 0.42 && !o.f) { o.f = 1; raio(640, Math.atan2(cos(o.A), sin(o.A)) + 0.18); } olhar(o.A + 0.05 * sin(t * 5), 0.05, t, 3); },
    }),
    picareta: P1({
      T: 1.6, pre: 0,
      async monta() { return E.velho.picareta.monta(); },
      antes(t, dt, o) { g.surv.st = 100; const [r, a] = para(o.x, p.y + 0.95, o.z); olhar(r, a + 0.08, t, 1.2); },
    }),
    javali: P1({
      T: 1.6, pre: 6, fov: 50,
      async monta() { const o = await E.velho.javali.monta(); H.hora(11.8); H.run(10); return o; },
      antes(t, dt, o) { const [r, a] = para(o.a.x, o.a.yy + 0.55, o.a.z); o.k = Math.max(o.k ?? -9, a); g.player.ctrl.yaw = r; olhar(r, clamp(a + 0.08, -0.3, 0.1), t, 1.6); if (t > 0.34 && !o.g) { o.g = 1; H.key('attack', 1); } if (o.g && t > 0.9) H.key('attack', 0); },
      nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1),
    }),
    nevasca: P1({
      T: 1.8, pre: 20, fov: 54,
      monta() { const s = S.estacao, X = s.x + 13, Z = s.z + 27; H.hora(15.2); E.clima('tempestade'); g.weather.bolt = 60; const A = Math.atan2(s.x + 1 - X, s.z - Z); H.at(X, Z, A); limpa(); anda(A); H.run(120); H.at(X, Z, A); anda(A); H.run(90); E.clima('tempestade'); return { A }; },
      antes(t, dt, o) { olhar(o.A + 0.05 * sin(t * 3), 0.02, t, 3); },
    }),
    morcegos: P1({
      T: 1.6, pre: 6, fov: 44,
      async monta() { return E.velho.morcegos.monta(); },
      // O bando vem do fundo escuro na nossa direção e passa rente à cabeça
      antes(t, dt, o) {
        const dx = o.bx - p.x, dz = o.bz - p.z, d = hyp(dx, dz), fx = dx / d, fz = dz / d; o.r ??= Math.atan2(fx, fz);
        o.L.bats.forEach((b, i) => {
          if (!o.v) {
            const k = 2.6 + (i / 15) * 6.4, l = (((i * 7) % 15) / 15 - 0.5) * (1.5 + k * 0.22);
            Object.assign(b, { st: 'susto', t: 0, T: 20, fold: 0, amp: 1, x: p.x + fx * k + fz * l, z: p.z + fz * k - fx * l, y: p.y + 1.35 + ((i * 11) % 15) / 15 * (0.5 + k * 0.13) });
            b.w = [-fx * 4.6 + fz * (((i * 5) % 7) / 7 - 0.5) * 0.8, ((i * 3) % 5) / 5 * 0.25, -fz * 4.6 - fx * (((i * 5) % 7) / 7 - 0.5) * 0.8, i * 0.7];
          }
          if (t < 1.5) { b.vx = b.w[0]; b.vz = b.w[2]; b.vy = b.w[1] + 0.8 * sin(t * 9 + b.w[3]); b.yaw = Math.atan2(b.vx, b.vz); }
        });
        o.v = 1; olhar(o.r, 0.08 - 0.12 * sst(0.3, 0.9, t), t, 2.5);
      },
      nota: (o) => o.n + ' ' + o.L.bats.map((b) => b.st + hyp(b.x - p.x, b.z - p.z).toFixed(1)).join(),
    }),
    // A onça salta em cima de você, em câmera lenta
    bote2: P1({
      T: 2.0, pre: 6, fov: 46, vel: () => (E.O.perto ? 0.05 : E.O.foi ? 0.26 : 1.1),
      async monta() { const o = await E.velho.bote.monta(); E.O = o; eu(46); H.low(true); o.a.x = o.P.x + sin(o.A0 ?? C.yaw + PI) * 8.8; o.a.z = o.P.z + cos(o.A0 ?? C.yaw + PI) * 8.8; o.a.yaw = o.a.hd = C.yaw; o.a.st = 'close'; o.foi = 0; E.O.foi = 0; o.perto = 0; return o; },
      antes(t, dt, o) {
        const a = o.a, R = a.body.rig, i = R.id.head, q = o.v || (o.v = R.gp[i].clone()); q.copy(R.gp[i]).applyMatrix4(a.body.root);
        const d = hyp(q.x - C.head.x, q.z - C.head.z), [r, al] = para(q.x, q.y + 0.02, q.z);
        if (a.st === 'pounce' && d < 0.62) o.perto = 1;
        if (!o.perto) { const k = E.q === t ? 0 : 0.5; E.q = t; o.r = o.r === undefined ? r : giro(o.r, r, k * 1.3); o.k = o.k === undefined ? al : lerp(o.k, al, k * 1.5); g.player.ctrl.yaw = r; }
        if (a.st === 'pounce') Object.assign(a, { jaw: 1, back: 1 }); olhar(o.r, clamp(o.k, -0.6, 0.6), t, 1.6);
      },
      nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1) + ' perto ' + o.perto + ' ' + Object.keys(o.a.body.rig.id).slice(0, 8) + ' olho ' + (C.head.y - p.y).toFixed(2),
    }),
  });
})();
