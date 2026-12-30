// Trailer 2: pares que valem em qualquer versão do jogo
(() => {
  const { g, lerp, clamp, sst, ease, mix, y } = E, { voo, filme } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, V3 = g.camera.position.constructor, M4 = g.camera.matrix.constructor, _m = new M4();
  const limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; };
  const eu = (f) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; };
  const camL = (P, q, up, f, o) => { E.cam(P, q, f, o); _m.lookAt(new V3(...P), new V3(...q), new V3(...up)); g.camera.quaternion.setFromRotationMatrix(_m); };
  // Dos destroços para a porta da cabine de comando, andando
  const A = { x: -87.255, y: 2.607, z: 320.223 }, f = [-0.0998, -0.995], R = PI + 0.1;
  PL.porta = {
    T: 4.0, pre: 0, vel: () => (window.VER === 'relogio' ? 0.55 : 0.85),
    monta() { H.hora(9.6); E.clima('limpo'); g.goto(A.x + f[0] * 0.9, A.z + f[1] * 0.9, -R, A.y + 0.12); limpa(); eu(68); C.yaw = -R + PI; C.pitch = -0.10; H.run(60); eu(68); H.pop(); return { a: C.yaw, z0: p.z, x0: p.x }; },
    antes(t, dt, o) { H.key('up', t > 0.15 ? 1 : 0); const b = sst(1.9, 2.3, t) * (window.VER === 'relogio' ? 1 : 0); C.yaw = o.a + 0.10 * b * sin(t * 5.5); C.pitch = -0.10 - 0.16 * b + 0.01 * sin(t * 4); g.focus = null; },
    nota: (o) => ({ andou: +hyp(p.x - o.x0, p.z - o.z0).toFixed(2), x: +p.x.toFixed(2), z: +p.z.toFixed(2) }),
  };
  // O avião antigo caindo: um pontinho no céu
  PL.ponto = { ...filme(36.25, 38.3), T: 2.9, vel: () => 0.70 };
  // O relógio antigo com o mesmo enquadramento do novo (medido no avião)
  const q = window.RELO || { c: [1.6893, 0.1915, 6.6887], n: [0.5462, 0.8199, 0.1714], x: [-0.7446, 0.3815, 0.5478], y: [0.3838, -0.4268, 0.8189] };
  if (q) PL.bola = voo(1.0, 2.9, (c, t, P, pt) => { const u = t / 2.9, w = (a, o) => { const r = pt(...a), z = pt(0, 0, 0); return o ? r.map((v, i) => v - z[i]) : r; }, c0 = w(q.c), n = w(q.n, 1), Y = w(q.y, 1), X = w(q.x, 1), s = (a, ...r) => { const o = [...a]; for (const [v, k] of r) for (let i = 0; i < 3; i++) o[i] += v[i] * k; return o; }; camL(s(c0, [n, lerp(0.125, 0.105, u)], [Y, lerp(-0.045, -0.03, u)], [X, lerp(0.03, 0.018, u)]), s(c0, [Y, 0.001]), s(Y, [X, -0.10]), 44, { near: 0.01, foco: [1, lerp(0.13, 0.11, u), 0.03, 0.03] }); });
  // Pegar uma pedra, em chão limpo
  PL.pegaL = {
    T: 3.2, pre: 10,
    monta() {
      const P = (H.plano(-38, 352, 5) || H.plano(-60, 356, 4) || H.plano(-20, 350, 4)); H.hora(9.2); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.zones.add('tr2', P.x, P.z, 7); H.run(30);
      g.drops.spawn('pedra', 1, P.x, P.y + 0.3, P.z + 0.95); H.run(90); H.face(P.x, P.z + 0.95); H.run(30); H.pop();
      return { P, c0: g.inv.count('pedra'), tx: g.inter.cur?.text };
    },
    antes(t, dt, o) { if (t > 0.5 && !o.f) { o.f = t; H.key('interact', 1); } else if (o.f && t > o.f + 0.05) H.key('interact', 0); if (!o.i && g.inv.count('pedra') > o.c0) o.i = t; if (o.i && !o.l && !g.busy) o.l = t; },
    cam(t, u, o) { const P = o.P; E.cam([P.x + lerp(2.05, 1.9, u), P.y + 0.62, P.z + 1.75], [P.x + 0.05, P.y + 0.62, P.z + 0.46], 48, { mao: 0.5, near: 0.05, foco: [0.35, 2.1, 2.2, 0.2] }); },
    nota: (o) => ({ aperta: o.f, item: o.i, livre: o.l, tx: o.tx, x: o.P.x, z: o.P.z }),
  };
  // As mesmas quatro armas, de perto: as cabeças alinhadas
  PL.armasP = {
    T: 2.8, pre: 20,
    monta() {
      H.hora(16.9); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); g.player.visible = false; H.run(20);
      const l = ['machado', 'picareta', 'lanca', 'martelo'].map((id, i) => { const m = g.addMesh(__I[id].model || id); m.matrixAutoUpdate = false; m.frustumCulled = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return { m, i, id, c: b.getCenter(b.min.clone()), s: b.getSize(b.max.clone()), top: b.max.y }; });
      return { l, x: p.x, y: p.y + 1.35, z: p.z };
    },
    antes(t, dt, o) { for (const e of o.l) { const M = e.m.matrix, k = [0.92, 0.92, 0.8, 1.05][e.i], dx = (e.i - 1.5) * 0.335, T = M.clone().makeTranslation(-e.c.x, -e.top, -e.c.z), R = M.clone().makeRotationY(0.5 + e.i * 0.4 + t * 1.25), K = M.clone().makeScale(k, k, k), Q = M.clone().makeRotationZ(-0.10 + 0.04 * e.i); M.makeTranslation(o.x + dx * 0.7071, o.y + 0.27 + 0.015 * sin(t * 2 + e.i), o.z - dx * 0.7071).multiply(Q).multiply(R).multiply(K).multiply(T); e.m.matrixWorldNeedsUpdate = true; } },
    cam(t, u, o) { const d = lerp(0.98, 0.92, u) * 0.7071; E.cam([o.x + d, o.y + 0.10, o.z + d], [o.x, o.y + 0.03, o.z], 40, { near: 0.05, foco: [1, d * 1.414, 0.9, 0.1] }); },
  };
  // Tudo que é jogo, em primeira pessoa: a pedra some da areia, a mão no canto da tela
  const areia = () => { let m = null; const w = g.world, V = g.veg; for (let x = -40; x <= 130; x += 4) for (let z = 318; z <= 392; z += 4) { if (w.surfaceAt(x, z) !== 'sand' || w.slopeAt(x, z) > 0.12) continue; const h = y(x, z) - Math.max(0, w.waterLevel(x, z)); if (h < 0.7) continue; let n = Math.abs(h - 1.6); V.treesNear(x, z, 5, () => (n += 3)); V.rocksNear(x, z, 4, () => (n += 3)); if (!m || n < m.n) m = { n, x, z, y: y(x, z) }; } return m; };
  PL.pegaP = {
    T: 4.4, pre: 6,
    monta() {
      const P = areia(); H.hora(9.2); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.zones.add('tr2', P.x, P.z, 6); eu(42); H.run(30);
      g.drops.spawn('pedra', 1, P.x, P.y + 0.3, P.z + 0.98); H.run(90); H.face(P.x, P.z + 0.98); C.yaw = PI; C.pitch = -0.97; H.run(30); eu(42); H.pop();
      return { P, c0: g.inv.count('pedra'), tx: g.inter.cur?.text };
    },
    antes(t, dt, o) { const P0 = o.P; C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; if (!o.m) { const c = g.camera.position, dx = P0.x - c.x, dz = P0.z + 0.98 - c.z; o.m = [Math.atan2(dx, dz) + PI, Math.atan2(P0.y + 0.05 - c.y, hyp(dx, dz))]; } if (!o.l) { C.yaw = o.m[0] + 0.010 * sin(t * 2); C.pitch = o.m[1] + 0.03 + 0.01 * sin(t * 3); } if (t > 1.3 && !o.f) { o.f = t; H.key('interact', 1); } else if (o.f && t > o.f + 0.05) H.key('interact', 0); if (!o.i && g.inv.count('pedra') > o.c0) o.i = t; if (o.i && !o.l && !g.busy) o.l = t; if (o.l) C.pitch = lerp(C.pitch, -0.10, 1 - Math.exp(-dt * 6)); },
    nota: (o) => ({ aperta: o.f, item: o.i, livre: o.l, tx: o.tx, P: o.P }),
  };
  // Dos olhos do personagem para a própria mão
  for (const id of ['machado', 'picareta', 'lanca', 'vazia']) PL['mp_' + id] = {
    T: 1.8, pre: 6,
    monta() { H.hora(9.2); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); if (id === 'vazia') { g.inv.s.fill(null); g.equip.sel = -1; } else H.give(id, 1); eu(62); C.yaw = 2.2 + PI; C.pitch = -0.30; H.run(70); eu(62); const m = g.player.anim.itemM.elements, c = g.camera.position; return { h: [m[12], m[13], m[14]], c: [c.x, c.y, c.z] }; },
    antes() { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; },
    cam(t, u, o) { const m = g.player.anim.itemM.elements, h = [m[12], m[13], m[14]], c = g.player.anim.head || null; void c; const e = [o.c[0], o.c[1], o.c[2]]; E.cam(e, [lerp(e[0], h[0], 1), h[1] + 0.06, h[2]], lerp(46, 40, u), { mao: 0.8, near: 0.03, foco: [0.3, hyp(h[0] - e[0], h[1] - e[1], h[2] - e[2]), 0.8, 0.1] }); },
    nota: (o) => ({ mao: o.h.map((v, i) => +(v - o.c[i]).toFixed(2)) }),
  };
  // Primeira pessoa segurando cada arma, com um golpe no ar
  for (const [id, h] of [['machado', 9.2], ['picareta', 9.2], ['lanca', 9.2], ['martelo', 9.2], ['tocha', 9.2]]) PL['fp_' + id] = {
    T: 1.4, pre: 6,
    monta() { H.hora(h); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); H.give(id, 1); eu(62); C.yaw = 2.2 + PI; C.pitch = -0.10; H.run(60); eu(62); return {}; },
    antes(t) { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; C.yaw = 2.2 + PI + 0.05 * sin(t * 1.6 + 0.4); C.pitch = -0.10 + 0.02 * sin(t * 2.3); },
  };
  // A mão aberta, em primeira pessoa, sem nada nela: dá para ver a palma
  PL.fp_vazia = {
    T: 2.2, pre: 6,
    monta() { H.hora(9.2); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); g.inv.s.fill(null); g.equip.sel = -1; eu(66); C.yaw = 2.2 + PI; C.pitch = -0.55; H.run(60); eu(66); return {}; },
    antes(t) { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; C.yaw = 2.2 + PI; C.pitch = -0.52 + 0.03 * sin(t * 2.3); H.key('up', 1); H.key('sprint', t > 0.7 ? 1 : 0); },
  };
  // Machado novo em primeira pessoa: cada golpe tira lasca
  const arvore = (id, x, z) => { let b = null, bd = 1e9; const V = g.veg; V.treesNear(x, z, 90, (i) => { const d = hyp(V.tx[i] - x, V.tz[i] - z); if (__SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > 0.8 && g.world.slopeAt(V.tx[i], V.tz[i]) < 0.22 && d < bd) { b = i; bd = d; } }); return b; };
  PL.golpeP = {
    T: 2.0, pre: 0,
    monta() {
      H.hora(9.6); E.clima('limpo'); H.at(240, 20, 0); const V = g.veg, t = arvore('jatoba', 240, 20), x = V.tx[t], z = V.tz[t], r = V.treeRadius(t);
      H.at(x + 0.3, z + r + 0.95, PI); H.give('machado', 1); H.face(x, z); H.run(20); H.pop(); H.key('attack', 1);
      let n = 0; H.until(() => { g.surv.st = 100; if (H.pop().some((e) => e[0] === 'chop')) n++; return n >= 1; }, 1200); eu(62); return { x, z, r };
    },
    antes(t, dt, o) { g.surv.st = 100; C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; C.yaw = Math.atan2(o.x - p.x, o.z - p.z) + PI - 0.1; C.pitch = -0.20; },
  };
  // Nevasca pelos olhos de quem anda nela
  PL.frioP = {
    T: 1.6, pre: 20,
    monta() { H.hora(15.6); E.clima('tempestade'); g.weather.bolt = 60; H.at(-20, -720, 0); limpa(); g.inv.s.fill(null); g.equip.sel = -1; eu(66); H.key('up', 1); H.key('sprint', 1); C.yaw = PI; C.pitch = -0.30; H.run(150); H.at(-20, -724, 0); C.yaw = PI; H.run(40); E.clima('tempestade'); eu(66); return {}; },
    antes(t) { g.surv.st = 100; C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; C.yaw = PI + 0.05 * sin(t * 3); C.pitch = -0.30 + 0.02 * sin(t * 5); H.key('up', 1); H.key('sprint', 1); },
    nota: () => [g.weather.snow, g.weather.wind, p.x, p.z].map((v) => +v.toFixed(2)),
  };
  // Serra nevada no vento, câmera de cinema
  PL.frioL = {
    T: 1.4, pre: 30,
    monta() { H.hora(15.0); E.clima('tempestade'); g.weather.bolt = 60; g.goto(-20, -716, 0); g.player.visible = false; limpa(); H.run(60); E.clima('tempestade'); return {}; },
    antes() { for (let i = 0; i < 5; i++) { const x = -20 + (Math.random() - 0.5) * 9, z = -716 + 2 + Math.random() * 12; g.parts.dust(x, y(x, z) + 0.2 + Math.random() * 1.6, z, [0.85, 0.88, 0.95], 1.4); } },
    cam(t, u) { E.cam([-20 + lerp(-0.5, 0.5, u), y(-20, -716) + 0.7, -716], [-20 + lerp(1, 2, u), y(-20, -716) + 2.6, -696], 58, { mao: 2.0, near: 0.05 }); },
  };
})();
