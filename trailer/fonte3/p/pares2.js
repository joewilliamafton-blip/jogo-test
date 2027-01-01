(() => {
  const { g, lerp, sst, y } = E, H = window.H, sin = Math.sin, cos = Math.cos, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, V = g.veg, PL = window.PLANOS, hyp = Math.hypot;
  const limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; };
  const eu = (fov) => { C.first = true; C.k1 = 1; C.baseFov = fov; C.fov = fov; g.player.visible = true; };
  const arvore = (id, x, z) => { let b = null, bd = 1e9; V.treesNear(x, z, 90, (i) => { const d = hyp(V.tx[i] - x, V.tz[i] - z); if (__SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > 0.8 && g.world.slopeAt(V.tx[i], V.tz[i]) < 0.22 && d < bd) { b = i; bd = d; } }); return b; };
  // Corte na árvore, em primeira pessoa
  PL.corta = {
    T: 2.4, pre: 0,
    monta() {
      H.hora(9.6); E.clima('limpo'); H.at(240, 20, 0);
      const t = arvore('jatoba', 240, 20), x = V.tx[t], z = V.tz[t], r = V.treeRadius(t);
      H.at(x + 0.3, z + r + 0.95, PI); H.give('machado', 1); H.face(x, z); H.run(20); H.pop(); H.key('attack', 1);
      let n = 0; H.until(() => { g.surv.st = 100; if (H.pop().some((e) => e[0] === 'chop')) n++; return n >= 2; }, 1200); E.pre(10); eu(62);
      return { x, z, r, y0: y(x, z) };
    },
    antes(t, dt, o) { g.surv.st = 100; C.yaw = Math.atan2(o.x - p.x, o.z - p.z) + PI - 0.1; C.pitch = -0.22; },
  };
  // A outra mão, parada ao lado do corpo, e a que segura: câmera na altura do cinto
  PL.maos3 = {
    T: 2.4, pre: 20,
    monta() { H.hora(9.2); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); H.give('machado', 1); H.run(80); return { a: g.player.ctrl.yaw }; },
    cam(t, u, o) { const a = o.a + lerp(-0.55, 0.5, u), d = 1.05; E.cam([p.x + sin(a) * d, p.y + 1.02, p.z + cos(a) * d], [p.x, p.y + 0.92, p.z], 40, { mao: 0.3, near: 0.03, foco: [0.5, 0.9, 0.9, 0.15] }); },
  };
  // Quatro armas lado a lado
  PL.armas4 = {
    T: 2.2, pre: 20,
    monta() {
      H.hora(16.9); E.clima('limpo'); H.at(-477, 229, 2.2); limpa(); g.player.visible = false; H.run(20);
      const l = ['machado', 'picareta', 'lanca', 'martelo'].map((id, i) => {
        const m = g.addMesh(__I[id].model || id); m.matrixAutoUpdate = false; m.frustumCulled = false; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return { m, i, id, c: b.getCenter(b.min.clone()), s: b.getSize(b.max.clone()), top: b.max.y };
      });
      return { l, x: p.x, y: p.y + 1.35, z: p.z };
    },
    antes(t, dt, o) { for (const e of o.l) { const M = e.m.matrix, h = e.s.y, k = Math.min(1.05 / h, 1.35), dx = (e.i - 1.5) * 0.40, vis = 0.52; const cy = h * k > 1.1 ? e.top - vis / k : e.c.y; const T = M.clone().makeTranslation(-e.c.x, -cy, -e.c.z), R = M.clone().makeRotationY(-0.7 + e.i * 0.35 + t * 1.5), Z = M.clone().makeRotationZ(-0.16), K = M.clone().makeScale(k, k, k), W = M.clone().makeRotationY(PI / 4); M.makeTranslation(o.x, o.y, o.z).multiply(W).multiply(M.clone().makeTranslation(dx, 0.02 * sin(t * 2 + e.i), 0)).multiply(Z).multiply(R).multiply(K).multiply(T); e.m.matrixWorldNeedsUpdate = true; } },
    cam(t, u, o) { const d = lerp(1.22, 1.14, u); E.cam([o.x + d, o.y + 0.06, o.z + d], [o.x, o.y, o.z], 40, { near: 0.05, foco: [1, d * 1.414, 0.9, 0.1] }); },
  };
  PL.pegaS = {
    T: 3.0, pre: 10,
    monta() {
      const P = H.plano(-38, 352, 5); H.hora(9.4); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); H.run(30);
      g.drops.spawn('pedra', 1, P.x, P.y + 0.3, P.z + 0.95); H.run(90); H.face(P.x, P.z + 0.95); H.run(30); H.pop();
      return { P, c0: g.inv.count('pedra'), tx: g.inter.cur?.text };
    },
    antes(t, dt, o) { if (t > 0.5 && !o.f) { o.f = t; H.key('interact', 1); } else if (o.f && t > o.f + 0.05) H.key('interact', 0); if (!o.i && g.inv.count('pedra') > o.c0) o.i = t; if (o.i && !o.l && !g.busy) o.l = t; },
    cam(t, u, o) { const P = o.P; E.cam([P.x + lerp(2.05, 1.9, u), P.y + 0.38, P.z + 1.55], [P.x + 0.05, P.y + 0.78, P.z + 0.38], 46, { mao: 0.5, near: 0.05, foco: [0.35, 2.1, 2.2, 0.2] }); },
    nota: (o) => ({ aperta: o.f, item: o.i, livre: o.l, tx: o.tx, x: o.P.x, z: o.P.z }),
  };
})();
