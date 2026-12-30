// Mecânicas do jogo, todas em primeira pessoa
(() => {
  const { g, lerp, sst, y } = E, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, V = g.veg, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  const limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; };
  const eu = (f) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; };
  const fp = (yaw, pitch) => { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; g.surv.st = 100; if (yaw !== undefined) { C.yaw = yaw; C.pitch = pitch; } };
  const arvore = (id, x, z) => { let b = null, bd = 1e9; V.treesNear(x, z, 90, (i) => { const d = hyp(V.tx[i] - x, V.tz[i] - z); if (__SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > 0.7 && g.world.slopeAt(V.tx[i], V.tz[i]) < 0.25 && d < bd) { b = i; bd = d; } }); return b; };
  const mao = (id) => { const I = g.inv, k = I.s.findIndex((s) => s?.id === id); if (k >= 6) I.move(k, 1); I.sel = k >= 6 ? 1 : k; };
  // A árvore cai na frente de quem cortou
  PL.mCai = {
    T: 2.6, pre: 0,
    monta() {
      H.hora(16.2); E.clima('limpo'); H.at(-600, 215, 0); limpa(); const t = arvore('pinheiro', -600, 215) ?? arvore('jatoba', 240, 20), x = V.tx[t], z = V.tz[t], r = V.treeRadius(t), a = 2.4;
      H.at(x + sin(a) * (r + 0.95), z + cos(a) * (r + 0.95), a + PI); limpa(); H.give('machado', 1); H.face(x, z); H.run(20); H.pop(); H.key('attack', 1); eu(64);
      const n = H.until(() => { g.surv.st = 100; return H.pop().some((e) => e[0] === 'treeFall'); }, 4200); H.key('attack', 0); return { t, id: __SP(V.tk[t]).id, x, z, n, a: Math.atan2(x - p.x, z - p.z) + PI };
    },
    antes(t, dt, o) { fp(o.a, lerp(-0.05, 0.42, sst(0, 0.9, t)) - 0.55 * sst(1.1, 2.1, t)); },
    nota: (o) => o,
  };
  // Picareta no minério: faísca a cada golpe
  PL.mMina = {
    T: 2.0, pre: 0,
    monta() {
      H.hora(10.4); E.clima('limpo'); let b = null, bd = 1e9; const n = {};
      for (const [X, Z] of [[340, -405], [-222, -289], [298, 233], [180, -292], [523, -292]]) V.rocksNear(X, Z, 160, (i) => { const id = __RK(V.rk[i]).id; n[id] = (n[id] || 0) + 1; const s = g.world.slopeAt(V.rx[i], V.rz[i]), d = s * 200 + Math.abs(V.rs[i] - 1.25) * 60; if (!V.rst[i] && /ferro|cobre/.test(id) && V.rs[i] > 0.7 && d < bd && g.world.waterLevel(V.rx[i], V.rz[i]) < y(V.rx[i], V.rz[i])) { b = i; bd = d; } });
      const r = __RK(V.rk[b]), R = r.r * V.rs[b], x = V.rx[b], z = V.rz[b]; let A = 0, m = 1e9;
      for (let k = 0; k < 16; k++) { const a = k * PI / 8, X = x + sin(a) * (R + 0.8), Z = z + cos(a) * (R + 0.8); let q = Math.abs(y(X, Z) - y(x, z)) * 4 + (cos(a - 2.2) < 0 ? 1.5 : 0); V.treesNear(X, Z, 1.6, () => (q += 5)); V.rocksNear(X, Z, 1.2, (i) => { if (i !== b) q += 5; }); if (q < m) { m = q; A = a; } }
      H.at(x + sin(A) * (R + 0.85), z + cos(A) * (R + 0.85), A + PI); limpa(); H.give('picareta', 1); H.face(x, z); H.run(20); H.pop(); H.key('attack', 1); eu(62);
      let k = 0; H.until(() => { g.surv.st = 100; if (H.pop().some((e) => e[0] === 'mine')) k++; return k >= 1; }, 900);
      return { n, id: r.id, x, z, R, m };
    },
    antes(t, dt, o) { fp(Math.atan2(o.x - p.x, o.z - p.z) + PI, -0.34 + 0.02 * sin(t * 3)); },
    nota: (o) => o,
  };
  // Horta: três canteiros já crescidos à esquerda, e a enxada abrindo o próximo
  const horta = (l) => { const o = E.O0; void o; g.farm.load(l); g.farm.update(1 / 60, 0.001); };
  window.__CROP = { batata: 26, cenoura: 20, milho: 36, feijao: 24, repolho: 30, pimenta: 28, roseta: 42 };
  const P0 = () => H.plano(-600, 215, 7);
  PL.mCarpir = {
    T: 3.0, pre: 6,
    monta() {
      const P = P0(); H.hora(11.6); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.farm.load([]); H.give('enxada', 1); eu(64); C.yaw = PI; C.pitch = -0.62; H.run(30);
      const s = g.farm.spot(), G = 1.35, l = []; for (const [i, k, q] of [[1, 'repolho', 30], [2, 'milho', 36], [3, 'milho', 36]]) for (const j of [0, 1]) l.push([s.x + i * G, s.z + j * G, s.a, 0.9, k, q, 0, 0, 0, 1]); l.push([s.x, s.z + G, s.a, 0.9, 'cenoura', 20, 0, 0, 0, 1], [s.x - G, s.z + G, s.a, 0.9, 'pimenta', 28, 0, 0, 0, 1]);
      horta(l); H.run(20); H.pop(); return { s, x: P.x, z: P.z };
    },
    antes(t) { if (t > 0.08 && t < 0.14) H.key('attack', 1); else if (t > 0.2 && t < 0.3) H.key('attack', 0); if (t > 1.45 && t < 1.5) { H.key('attack', 1); } else if (t > 1.6) H.key('attack', 0); fp(PI + 0.03 * sin(t * 2), -0.62 + 0.015 * sin(t * 3.1)); },
    nota: (o) => ({ ...o, n: g.farm.plots.length }),
  };
  // Semente na terra e o tempo correndo até a colheita
  PL.mPlanta = {
    T: 1.8, pre: 6,
    monta() {
      const P = P0(); H.hora(11.8); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.farm.load([]); g.inv.s.fill(null); g.inv.add('s_milho', 6); mao('s_milho'); eu(58); C.yaw = PI; C.pitch = -0.86; H.run(30);
      const s = g.farm.spot(), G = 1.35, l = []; for (let i = -1; i < 3; i++) for (let j = 0; j < 3; j++) l.push([s.x + i * G, s.z + j * G, s.a, 0.8, j || i ? 'milho' : null, j || i ? 1 : 0, 0, 0, 0, 1]);
      horta(l); H.run(20); H.pop(); return { s };
    },
    antes(t) { H.key('attack', t > 0.1 && t < 0.2 ? 1 : 0); fp(PI, -0.86); },
    nota: () => H.pop().map((e) => e[0]).join(),
  };
  PL.mCresce = {
    T: 2.0, pre: 6,
    monta() {
      const P = P0(); H.hora(9.4); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.farm.load([]); g.inv.s.fill(null); g.equip.sel = -1; eu(64); C.yaw = PI; C.pitch = -0.50; H.run(30);
      const s = { x: P.x, z: P.z + 1.15, a: 0 }, G = 1.35, l = [], K = ['repolho', 'milho', 'milho', 'pimenta']; for (let i = -1; i < 3; i++) for (let j = 0; j < 3; j++) l.push([s.x + i * G, s.z + j * G, 0, 0.9, K[i + 1], 0.4, 0, 0, 0, 1]);
      horta(l); H.run(20); H.pop(); return { s };
    },
    antes(t, dt) { for (const q of g.farm.plots) q.wet = 0.9; if (t < 1.25) { g.time.total += dt * 2.4; g.advance?.(0); for (const q of g.farm.plots) q.g = Math.min(__CROP[q.k], q.g + dt * 34); for (const q of g.farm.plots) g.farm.dirty = true; } fp(PI, lerp(-0.62, -0.20, sst(0.1, 1.2, t))); if (t > 1.25 && t < 1.32) { H.key('interact', 1); } else H.key('interact', 0); },
    nota: () => g.farm.plots.map((q) => g.farm.stage(q)).join() + ' ' + H.pop().map((e) => e[0]).join(),
  };
  // Peixe na linha
  PL.mPesca = {
    ...PL.pesca, T: 2.2, cam: undefined,
    monta() { const o = PL.pesca.monta(); eu(66); limpa(); return o; },
    antes(t, dt, o) { const h = g.fish.hud; g.input.held.attack = !!h && h.ten < 0.72; fp(o.B[2] + PI + 0.04 * sin(t * 2), -0.20 + 0.02 * sin(t * 3)); },
    nota: (o) => o.st + ' ' + g.fish.state,
  };
  // Carne na fogueira
  PL.mCozinha = {
    T: 1.8, pre: 0,
    monta() {
      const P = P0(); H.hora(18.9); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.farm.load([]); g.inv.s.fill(null); g.inv.add('carne', 1); g.inv.add('carneA', 1); g.inv.sel = 0; g.equip.sel = -1;
      const B = g.build.spawn('fogueira', P.x, y(P.x, P.z + 1.55), P.z + 1.55, 0, {}); H.run(20); B.lit = true; B.fuel = 5; eu(58); C.yaw = PI; C.pitch = -0.50; H.run(110); return { x: P.x, z: P.z, id: g.inv.s.slice(0, 3).map((q) => q?.id) };
    },
    antes(t, dt, o) { if (t > 0.72 && !o.v) { o.v = 1; g.inv.sel = 1; g.equip.sel = -1; } if (t > 0.6 && t < 1.2) g.parts.smoke?.(o.x + 0.1, y(o.x, o.z + 1) + 1.0, o.z + 0.9, 0.25); fp(PI + 0.03 * sin(t * 1.7), -0.48 + 0.02 * sin(t * 2.3)); },
    nota: (o) => o,
  };
  // Javali vindo para cima, lança na mão
  PL.mLuta = {
    T: 1.8, pre: 6,
    monta() {
      const P = H.plano(-600, 215, 11); H.hora(11.2); E.clima('limpo'); H.at(P.x, P.z, PI / 2); limpa(); H.give('lancaF', 1); H.run(20); const a = H.traz('javali', 8.0, PI / 2, { sozinho: 1 }); eu(56);
      const f = a.think?.bind(a); void f; a.yaw = a.hd = -PI / 2; C.yaw = PI / 2 + PI; C.pitch = -0.16; a.charge(); return { P, a };
    },
    antes(t, dt, o) { const a = o.a; if (a.st !== 'charge' && !o.g && a.dp > 1.5) a.charge?.(); H.face(a.x, a.z); if (a.dp < 3.1 && !o.g) { o.g = t; H.key('attack', 1); } if (o.g && t > o.g + 0.12) H.key('attack', 0); fp(Math.atan2(a.x - p.x, a.z - p.z) + PI, -0.17); g.surv.hp = 90; },
    nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1) + ' golpe ' + o.g,
  };
  // Nadando no mar claro
  PL.mNada = {
    ...PL.mergulho, T: 1.8, cam: undefined,
    monta() { const o = PL.mergulho.monta(); eu(70); return o; },
    antes(t, dt, o) { g.surv.air = 100; const d = E.agua(p.x, p.z) - p.y; H.key('crouch', d < 3.1 ? 1 : 0); H.key('up', 1); fp(PI + 0.1 * sin(t), d < 3.1 ? -0.35 : 0.0); void o; },
  };
})();
