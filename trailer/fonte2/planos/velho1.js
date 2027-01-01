// Planos do trailer. Coordenadas: +x leste, +z sul, y para cima.
(() => {
  const { g, lerp, clamp, sst, ease, mix, y, agua } = E, H = window.H, S = g.world.meta.sites, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  // Trechos do filme de abertura do próprio jogo
  const filme = (a, b, o = {}) => ({
    T: b - a, pre: 0, ...o,
    async monta() {
      g.lite = true;
      await g.intro.start();
      g.lite = true;
      g.intro.t = a - (o.antes0 ?? 1.6);
      if (o.lente) {
        const f = g.player.cam.cut;
        g.player.cam.cut = (cam, dt) => { f(cam, dt); o.lente(cam, E.t); cam.updateProjectionMatrix(); };
      }
      while (g.intro.t < a - 1e-6) {
        const d = Math.min(1 / 48, a - g.intro.t);
        g.lite = a - g.intro.t > 0.3;
        g.update(d);
      }
    },
  });
  const p = g.player.ctrl.pos, V = g.veg, ver = (v) => (g.player.visible = v), limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; };
  const chao = (x, z, h) => [x, y(x, z) + h, z];
  // Anda na direção dada pelos controles de verdade
  const anda = (yaw, corre) => { g.player.cam.yaw = yaw + Math.PI; H.key('up', 1); if (corre) H.key('sprint', 1); };
  const arvore = (id, x, z, s = 0.8, r = 70, ok = () => 1) => { let b = null, bd = 1e9; V.treesNear(x, z, r, (i) => { const d = hyp(V.tx[i] - x, V.tz[i] - z); if (__SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > s && g.world.slopeAt(V.tx[i], V.tz[i]) < 0.22 && d < bd && ok(i)) { b = i; bd = d; } }); return b; };
  const fogo = (x, z, o = {}) => { const f = g.build.spawn('fogueira', x, y(x, z), z, 0, {}); f.fuel = 900; if (!o.apagada) g.build.light(f, true); return f; };
  const PL = Object.assign(window.PLANOS, {
    // ---- A queda ----
    voo1: filme(0.7, 4.6),
    voo2: filme(8.0, 10.2),
    voo3: filme(14.9, 18.6),
    voo4: filme(19.62, 21.25),
    voo5: filme(21.5, 23.2),
    voo6: filme(26.4, 28.4, { lente: (c) => { c.fov = 19; g.intro.spin += 0.16; } }),
    voo7: filme(35.0, 38.0),
    voo8: filme(43.6, 46.9),
    olhos: filme(50.0, 54.6, { antes0: 0.02 }),
    levanta: filme(56.4, 60.6),
    // ---- A ilha ----
    ilha: {
      T: 4.8, pre: 60,
      monta() { H.hora(8.5); E.clima('limpo'); H.at(-70, 352, Math.PI); },
      cam(t, u) { const e = sst(0, 1.22, u); E.cam(mix([-66.5, 4.1, 359], [-34, 46, 470], e), mix([-72, 4.4, 330], [4, 20, 40], e), lerp(46, 43, e), { mao: 0.5 }); },
    },
    queda: {
      T: 2.6, pre: 60,
      monta() { H.hora(15.4); E.clima('limpo'); g.goto(14, -150, 0); ver(false); },
      cam(t, u) { E.cam([lerp(-3, 5, u), lerp(9.9, 10.8, u), lerp(-160, -176, u)], [14, lerp(20, 24, u), -209], 54, { mao: 0.5 }); },
    },
    serra: {
      T: 2.6, pre: 30,
      monta() { const s = S.estacao; H.hora(10.6); E.clima('limpo'); H.at(s.x + 6, s.z + 23, Math.PI); H.run(20); anda(Math.PI); H.run(20); },
      cam(t, u) { E.cam([p.x + 1.7, p.y + 1.1, p.z + 3.6], [p.x - 3.5, p.y + 4.6, p.z - 14], 50, { mao: 0.8 }); },
    },
    poente: {
      T: 4.0, pre: 20,
      monta() { H.hora(17.62); E.clima('limpo'); g.goto(-470, 800, 3.9); ver(false); },
      antes(t, dt) { g.advance(lerp(0.12, 0.62, sst(0, 3.4, t)) * dt * 1.05); g.sky.first = true; },
      cam(t, u) { const a = lerp(1.13, 1.08, u), d = 95; E.cam([-502.5 + sin(a) * d, lerp(8.4, 7.4, u), 768.8 + cos(a) * d], [-512, lerp(29, 31, u), 768.8], 40, { mao: 0.2 }); },
      nota: () => g.time.h,
    },
    // ---- Sobreviver ----
    machado: {
      T: 2.0, pre: 0,
      monta() {
        H.hora(9.6); E.clima('limpo'); H.at(240, 20, 0);
        const t = arvore('jatoba', 240, 20), x = V.tx[t], z = V.tz[t], r = V.treeRadius(t);
        H.at(x + 0.3, z + r + 0.95, Math.PI); H.give('machadoF', 1); H.face(x, z); H.run(20); H.pop();
        H.key('attack', 1);
        let n = 0;
        H.until(() => { g.surv.st = 100; if (H.pop().some((e) => e[0] === 'chop')) n++; return n >= 5; }, 1200);
        E.pre(17);
        return { x, z, r, y0: y(x, z) };
      },
      antes() { g.surv.st = 100; },
      cam(t, u, o) { E.cam([o.x - 1.55 + 0.15 * u, o.y0 + 1.02, o.z + o.r + 0.55], [o.x + 0.42, o.y0 + 1.18, o.z + o.r + 0.16], 46, { mao: 1.1, near: 0.05, foco: [0.75, 1.7, 1.6, 0.2] }); },
    },
    tomba: {
      T: 3.2, pre: 0,
      monta() {
        H.hora(9.6); E.clima('limpo'); H.at(-60, 200, 0);
        // Procura uma árvore com o lado livre: ela atravessa o quadro caindo
        let m = null;
        V.treesNear(-60, 200, 110, (i) => {
          if (__SP(V.tk[i]).id !== 'jatoba' || V.tst[i] || V.ts[i] < 0.8 || g.world.slopeAt(V.tx[i], V.tz[i]) > 0.16) return;
          for (const l of [-1, 1]) {
            const x = V.tx[i], z = V.tz[i], cx = x + l * 13.5, cz = z - 4;
            let n = 0;
            V.treesNear(x + l * 6, z - 4, 17, (j) => {
              if (j === i) return;
              const X = V.tx[j], Z = V.tz[j], d = l * (X - x);
              if (d > -1 && d < 14 && Z < z + 5 && Z > z - 12) n += d > 3 ? 3 : 1;
            });
            if (Math.abs(y(cx, cz) - y(x, z)) > 1.8) n += 4;
            if (!m || n < m.n) m = { n, i, l };
          }
        });
        const t = m.i, x = V.tx[t], z = V.tz[t], r = V.treeRadius(t);
        H.at(x, z + r + 1, Math.PI); H.give('machadoF', 1); H.face(x, z); H.pop(); H.key('attack', 1);
        H.until(() => { g.surv.st = 100; if (g.inv.held) g.inv.held.d = 99; return H.ev.some((e) => e[0] === 'treeFall'); }, 4000);
        H.key('attack', 0);
        E.pre(12);
        return { x, z, l: m.l, n: m.n, y0: y(x, z) };
      },
      cam(t, u, o) { const X = o.x + o.l * lerp(13.5, 12.6, u), Z = o.z - 3.4, b = 4 * sst(1.98, 2.06, t) * (1 - sst(2.06, 2.9, t)); E.cam([X, y(X, Z) + 1.7, Z], [o.x, o.y0 + lerp(5.0, 2.4, sst(0.5, 2.1, t)), o.z - lerp(1.5, 4.5, sst(0.5, 2.1, t))], 62, { mao: 0.6 + b }); },
      nota: (o) => [o.x, o.z, o.l, o.n],
    },
    fogueira: {
      T: 2.8, pre: 0,
      monta() {
        const P = H.plano(-600, 215, 8); H.hora(19.6); E.clima('limpo'); H.at(P.x, P.z, 0);
        const f = fogo(P.x + 0.1, P.z + 1.25, { apagada: 1 }); H.give('fibra', 8, false); H.face(f.x, f.z); H.run(40);
        const t = [g.inter.cur, g.inter.alt].find((q) => q && /[Aa]cender/.test(q.text));
        E.O = { t: t?.text };
        H.tap(t === g.inter.cur ? 'interact' : 'use');
        E.pre(20);
        g.lens = (post) => { const k = sst(0.42, 0.75, E.t); post.exposure = lerp(post.exposure, 1.05, k); };
        return { f, t: t?.text };
      },
      cam(t, u, o) { const f = o.f; E.cam([f.x + lerp(1.05, 0.75, u), f.y + lerp(0.42, 0.5, u), f.z + 1.55], [f.x - 0.08, f.y + 0.75, f.z - 1.0], 44, { mao: 0.7, near: 0.05, foco: [0.7, 2.6, 1.8, 0.25] }); },
      nota: (o) => o.t + ' ' + o.f.lit,
    },
    abrigo: {
      T: 3.0, pre: 40,
      monta() {
        const P = H.plano(-600, 215, 8); H.hora(20.6); E.clima('limpo'); H.at(P.x, P.z, 0.9);
        const B = (k, x, z, a) => g.build.spawn(k, P.x + x, y(P.x + x, P.z + z), P.z + z, a, {}), f = fogo(P.x + 1.7, P.z + 1.9);
        B('abrigo', 4.6, 4.4, 0.5); B('caixa', -0.4, 4.4, 0.3); B('bancada', 5.0, 0.6, 1.9);
        H.at(P.x + 0.9, P.z + 1.0, 0); g.sit(f); H.run(90);
        return { P, f };
      },
      cam(t, u, o) { const P = o.P; E.cam([P.x - lerp(3.0, 2.2, u), P.y + 1.15, P.z - lerp(2.6, 2.1, u)], [P.x + 2.6, P.y + 1.55, P.z + 2.9], 50, { mao: 0.4 }); },
    },
    pesca: {
      T: 2.4, pre: 0,
      monta() {
        const w = g.world, L = w.meta.lakes.find((l) => l.id === 'central'); let B = null;
        for (let a = 0; a < 6.28 && !B; a += 0.05) for (let r = L.r + 14; r > L.r * 0.5; r -= 0.5) {
          const x = L.x + cos(a) * r, z = L.z + sin(a) * r;
          if (w.waterLevel(x, z) <= w.heightAt(x, z) + 0.1) continue;
          const X = L.x + cos(a) * (r + 1.4), Z = L.z + sin(a) * (r + 1.4), ix = L.x + cos(a) * (r - 9), iz = L.z + sin(a) * (r - 9);
          if (r < L.r + 13 && w.slopeAt(X, Z) < 0.5 && w.waterLevel(ix, iz) - w.heightAt(ix, iz) > 1.2) { let ok = true; V.treesNear(X, Z, 3.5, () => (ok = false)); if (ok) B = [X, Z, Math.atan2(L.x - X, L.z - Z)]; }
          break;
        }
        H.hora(16.6); E.clima('limpo'); H.at(...B); g.player.cam.yaw = B[2] + Math.PI; g.player.cam.pitch = -0.16; H.give('vara', 1); g.inv.add('isca', 6); H.run(20);
        H.tap('attack'); H.until(() => g.fish.state === 'wait', 400); H.until(() => g.fish.state === 'bite' || !g.fish.state, 5400); H.tap('attack'); H.run(12);
        return { B, st: g.fish.state };
      },
      antes() { const h = g.fish.hud; g.input.held.attack = !!h && h.ten < 0.72; },
      cam(t, u, o) { const [x, z, a] = o.B, s = sin(a), c = cos(a), Y = agua(x + s * 5, z + c * 5); E.cam([x + s * lerp(3.1, 2.7, u) + c * 1.5, Y + 0.5, z + c * lerp(3.1, 2.7, u) - s * 1.5], [x + s * 0.3, p.y + 1.25, z + c * 0.3], 48, { mao: 0.8, near: 0.05 }); },
      nota: (o) => o.st + ' ' + g.fish.state,
    },
    mergulho: {
      T: 2.6, pre: 0,
      monta() {
        H.hora(12); E.clima('limpo'); H.at(-82, 352, 0); g.player.cam.yaw = Math.PI; H.key('up', 1); H.until(() => g.player.ctrl.swim, 900); H.run(620);
        g.surv.air = 100; H.key('crouch', 1); g.player.cam.pitch = -0.5; H.until(() => g.player.ctrl.under, 300); H.run(150); E.pre(10);
        return { w: agua(p.x, p.z) };
      },
      // Mantém o corpo a uns dois metros e meio da superfície, nadando
      antes(t, dt, o) { g.surv.air = 100; const d = agua(p.x, p.z) - p.y; H.key('crouch', d < 3.1 ? 1 : 0); g.player.cam.pitch = d < 3.1 ? -0.35 : 0.02; },
      cam(t, u) { const w = agua(p.x, p.z), f = y(p.x + 2.4, p.z + 2); E.cam([p.x + lerp(2.9, 2.2, u), Math.min(w - 0.7, Math.max(f + 0.45, p.y + 0.1)), p.z + lerp(2.4, 1.2, u)], [p.x, p.y + 0.8, p.z + 0.2], 56, { mao: 1, near: 0.05 }); },
      nota: () => [p.x, p.y, p.z, agua(p.x, p.z), y(p.x, p.z)].map((v) => v.toFixed(1)).join(),
    },
  });
  void PL;
  E.k = { filme, ver, limpa, chao, anda, arvore, fogo };
})();
