// Pares "antes e depois": o mesmo plano, com a mesma câmera, em qualquer versão do jogo
(() => {
  const { g, lerp, clamp, sst, mix, y } = E, H = window.H, sin = Math.sin, cos = Math.cos, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, hyp = Math.hypot;
  const limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; };
  const eu = (fov) => { C.first = true; C.k1 = 1; C.baseFov = fov; C.fov = fov; g.player.visible = true; };
  const olhar = (r, alt) => { C.yaw = r + PI; C.pitch = alt; };
  const mao3 = () => { const m = g.player.anim.itemM.elements; return [m[12], m[13], m[14]]; };
  const PL = window.PLANOS;
  const lugar = [-477, 229];
  // Mãos: primeira pessoa segurando a ferramenta
  for (const [n, id, h] of [['maoA', 'machado', 9.2], ['maoL', 'lanca', 9.2], ['maoP', 'picareta', 9.2], ['maoT', 'tocha', 20.4]]) PL[n] = {
    T: 2.4, pre: 30,
    monta() { H.hora(h); E.clima('limpo'); H.at(...lugar, 2.2); limpa(); H.give(id, 1); eu(62); olhar(2.2, -0.10); H.run(60); eu(62); g.focusPull = null; g.focus = null; return {}; },
    antes(t) { olhar(2.2 + 0.05 * sin(t * 1.3), -0.10 + 0.03 * sin(t * 1.9)); H.key('up', t > 0.4 && t < 1.8 ? 1 : 0); },
  };
  // Mãos de perto, câmera girando em volta do punho
  PL.punho = {
    T: 2.4, pre: 20,
    monta() { H.hora(9.2); E.clima('limpo'); H.at(...lugar, 2.2); limpa(); H.give('machado', 1); H.run(80); const m = mao3(); return { m, a: g.player.ctrl.yaw }; },
    cam(t, u, o) { const [x, Y, z] = mao3(), a = o.a + lerp(0.9, 0.2, u), d = lerp(0.95, 0.75, u); E.cam([x + sin(a) * d, Y + lerp(0.10, 0.22, u), z + cos(a) * d], [x, Y + 0.02, z], 40, { mao: 0.4, near: 0.03, foco: [0.8, d, 0.7, 0.15] }); },
  };
  // Armas flutuando e girando, como num estúdio ao ar livre
  for (const id of ['machado', 'lanca', 'picareta', 'martelo', 'machadoF', 'picaretaF', 'lancaF', 'faca', 'enxada']) PL['arma_' + id] = {
    T: 1.6, pre: 20,
    monta() {
      H.hora(16.9); E.clima('limpo'); H.at(...lugar, 2.2); limpa(); g.player.visible = false; H.run(20);
      const it = __I[id]; if (!it) return { nada: 1 };
      const m = g.addMesh(it.model || id); m.matrixAutoUpdate = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(b.min.clone()), s = b.getSize(b.max.clone()); m.frustumCulled = false;
      return { m, c, s, x: p.x, y: p.y + 1.35, z: p.z };
    },
    antes(t, dt, o) { if (!o.m) return; const e = o.m, k = 1.0 / Math.max(o.s.x, o.s.y, o.s.z), M = e.matrix, a = 0.6 + t * 1.6; const T = M.clone().makeTranslation(-o.c.x, -o.c.y, -o.c.z), R = M.clone().makeRotationY(a), Z = M.clone().makeRotationZ(-0.62), K = M.clone().makeScale(k, k, k); M.makeTranslation(o.x, o.y, o.z).multiply(Z).multiply(R).multiply(K).multiply(T); e.matrixWorldNeedsUpdate = true; },
    cam(t, u, o) { E.cam([o.x + 1.05, o.y + 0.05, o.z + 1.05], [o.x, o.y, o.z], 42, { near: 0.05, foco: [0.95, 1.5, 0.9, 0.1] }); },
  };
  // Pegar uma pedra do chão: câmera rente à areia, cronômetro montado depois
  PL.pega = {
    T: 3.0, pre: 10,
    monta() {
      const P = H.plano(-477, 229, 8); H.hora(9.4); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); H.run(30);
      g.drops.spawn('pedra', 1, P.x, P.y + 0.3, P.z + 0.95); H.run(90); H.face(P.x, P.z + 0.95); H.run(30); H.pop();
      return { P, c0: g.inv.count('pedra'), log: [] };
    },
    antes(t, dt, o) { if (t > 0.5 && !o.f) { o.f = t; H.key('interact', 1); } else if (o.f && t > o.f + 0.05) H.key('interact', 0); if (!o.i && g.inv.count('pedra') > o.c0) o.i = t; if (o.i && !o.l && !g.busy) o.l = t; },
    cam(t, u, o) { const P = o.P; E.cam([P.x + lerp(2.35, 2.15, u), P.y + 0.42, P.z + 1.35], [P.x + 0.1, P.y + lerp(0.80, 0.78, u), P.z + 0.38], 48, { mao: 0.5, near: 0.05, foco: [0.4, 2.3, 2.2, 0.2] }); },
    nota: (o) => ({ aperta: o.f, item: o.i, livre: o.l }),
  };
})();
