// Trailer 2: o que veio lá de baixo
(() => {
  const { g, lerp, clamp, sst, ease, mix, y, mao } = E, { limpa, ver, camL } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, K = window.__KIT, V3 = g.camera.position.constructor;
  const noite = (h, x, z) => { H.hora(h); E.clima('limpo'); g.goto(x, z, 0); ver(false); limpa(); };
  // Lugar do caco no motor queimado e a frente da turbina
  const motor = () => { const o = g.pois.sites.get('queda'), D = o.dyn.caco, M = D.q.matrixWorld.elements, d = o.S, v = new V3(0.42, 0.34, 0.56), L = (x, Y, z) => new V3(x, Y, z).applyMatrix4(D.q.matrixWorld).toArray(); void d; void v; void M; return { D, L }; };
  const F = [M => M];
  void F;
  Object.assign(PL, {
    turbL: { // de longe: o motor queimado na areia, mar atrás
      T: 4.4, pre: 40,
      monta() { noite(22.4, -96, 322); H.run(40); const m = motor(), c = m.L(0, 0, 0), f = m.L(0, 0, 1); return { c, f: [f[0] - c[0], f[1] - c[1], f[2] - c[2]], r: [f[2] - c[2], 0, -(f[0] - c[0])] }; },
      cam(t, u, o) { const k = lerp(7.4, 5.2, ease(u)), s = lerp(2.6, 1.7, u), c = o.c; E.cam([c[0] + o.f[0] * k + o.r[0] * s, Math.max(y(c[0] + o.f[0] * k, c[2] + o.f[2] * k) + 0.5, c[1] + 0.15), c[2] + o.f[2] * k + o.r[2] * s], [c[0], c[1] + 0.15, c[2]], 38, { mao: 0.5, foco: [0.4, k, 3, 0.2] }); },
      nota: (o) => o,
    },
    turbP: { // de perto: ainda bate
      T: 4.6, pre: 40,
      monta() { noite(22.4, -96, 322); H.run(40); const m = motor(), a = m.L(0.42, 0.34, 0.56), c = m.L(0, 0, 0), f = m.L(0, 0, 1); return { a, c, f: [f[0] - c[0], f[1] - c[1], f[2] - c[2]], r: [f[2] - c[2], 0, -(f[0] - c[0])] }; },
      antes(t, dt, o) { if (t > 3.5) g.story.pk = Math.max(g.story.pk, sst(3.5, 4.3, t)); },
      cam(t, u, o) { const k = lerp(2.5, 1.25, ease(u)), a = o.a; E.cam([a[0] + o.f[0] * k + o.r[0] * 0.5, a[1] + 0.12 + 0.06 * k, a[2] + o.f[2] * k + o.r[2] * 0.5], [a[0] - o.f[0] * 0.05, a[1] - 0.05, a[2]], 34, { mao: 0.6, near: 0.03, foco: [0.8, k, 0.5, 0.1] }); },
      nota: (o) => o.a,
    },
    // Visto do chão: a luz sai do bosque e sobe até o avião
    doChao: {
      T: 4.2, pre: 10,
      monta() {
        noite(22.9, -594.2, -208.4); g.weather.s.cloud = -0.35; g.sky.first = true; H.run(30);
        const mk = (f) => { const G = new K.Geo(); f(G); const m = new K.Mesh(G.build(), g.itemMat); m.frustumCulled = false; m.matrixAutoUpdate = false; g.scene.add(m); return m; };
        const luz = (c, s) => mk((G) => G.set(c, K.LAYER.SMOOTH, 1, 0, 40).ball(s, s, s, 10, 8));
        return { v: luz([1, 0.05, 0.03], 0.55), b: luz([1, 1, 1], 0.8), f: luz([0.05, 0.9, 0.2], 0.45), caco: luz([0.55, 0.16, 1], 0.9), rastro: mk((G) => G.set([0.45, 0.14, 1], K.LAYER.SMOOTH, 1, 0, 16).tube([[0, 0, 0], [0, 0, 1]], [0.05, 0.32], 6, {})), x: -594.2, z: -208.4 };
      },
      antes(t, dt, o) {
        const A = [o.x - 62, y(o.x, o.z) + 172, o.z - 118], X = [A[0] + (t - 2.35) * 21, A[1], A[2] + (t - 2.35) * 5], poe = (m, P, s = 1) => { m.matrix.makeScale(s, s, s).setPosition(...P); m.matrixWorld.copy(m.matrix); m.visible = s > 0; };
        poe(o.v, [X[0] - 4, X[1], X[2]], 0.8); poe(o.f, [X[0] + 4, X[1], X[2] + 2], 0.8); poe(o.b, [X[0], X[1] + 0.5, X[2]], (t * 1.15) % 1 < 0.10 ? 1.4 : 0);
        const u = clamp((t - 0.85) / 1.5), e = u ** 1.7, S0 = [o.x - 22, y(o.x - 22, o.z - 34) - 1, o.z - 34], P = mix(S0, X, e), on = u > 0 && u < 1;
        poe(o.caco, P, on ? lerp(0.35, 1.2, e) : 0);
        const q = mix(S0, X, Math.max(0, e - 0.16)), d = new V3(P[0] - q[0], P[1] - q[1], P[2] - q[2]), l = d.length() || 0.001;
        o.rastro.visible = on; if (on) { const M = o.rastro.matrix.lookAt(new V3(...P), new V3(...q), new V3(0, 1, 0.01)); M.scale(new V3(1, 1, l)).setPosition(...q); o.rastro.matrixWorld.copy(M); }
        if (u > 0 && !o.a) { o.a = 1; g.story.flare(0.8); }
        if (u >= 1) { if (!o.bum) o.bum = t; const k = t - o.bum; poe(o.b, X, 7 * Math.exp(-k * 5) + 0.8); }
      },
      cam(t, u, o) { const Y = y(o.x + 3, o.z + 4); E.cam([o.x + 3, Y + 1.0, o.z + 4], mix([o.x - 18, Y + 16, o.z - 30], [o.x - 30, Y + 44, o.z - 50], ease(clamp((t - 0.6) / 1.9))), 58, { mao: 0.7 }); },
    },
    bosque: {
      T: 3.6, pre: 10,
      monta() { noite(22.6, -594.2, -208.4); H.run(40); return {}; },
      antes(t, dt, o) { if (t > 1.6 && !o.f) { o.f = 1; g.story.pulse(); } },
      cam(t, u) { E.cam([lerp(-590, -593, u), y(-592, -206) + 0.65, lerp(-203, -207, u)], [-611, y(-610, -224) + 2.0, -224], 42, { mao: 0.6, foco: [0.3, 14, 10, 0.4] }); },
    },
  });
})();
