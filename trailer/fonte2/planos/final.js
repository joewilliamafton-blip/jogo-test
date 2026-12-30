// Trailer 2: planos corrigidos e os que faltavam (só na versão nova)
(() => {
  const { g, lerp, clamp, sst, ease, mix, y, mao } = E, { voo, lado, filme, camL, visor, soma, limpa, ver, lista, poeP, base, no, casa, LUG } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, ct = g.player.ctrl, B = g.build, K = B.casa, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, V3 = g.camera.position.constructor, M4 = g.camera.matrix.constructor, KIT = window.__KIT;
  const T0 = g.time;
  void T0;
  // ---- Voo ----
  PL.relo.nota = () => { const v = visor(g.intro.P.relogio), M = g.intro.P.G.matrix.clone().invert(), l = (a, d) => { const r = new V3(...a).applyMatrix4(M); if (d) r.sub(new V3(0, 0, 0).applyMatrix4(M)); return r.toArray().map((x) => +x.toFixed(4)); }; return { c: l(v.c), n: l(v.n, 1), x: l(v.x, 1), y: l(v.y, 1) }; };
  PL.passa = voo(1.6, 1.7, (c, t, P) => { const k = lerp(44, -16, t / 1.7); E.cam(lado(P, 4.2, -7.4, k), lado(P, 1.6, -0.6, k - 15), 74, { mao: 1.2, roll: 0.05, foco: [0.04, 30, 60, 0] }); }, { fora: 1 });
  PL.sobe = voo(15.55, 3.0, (c, t, P, pt, I) => { if (I.C?.nuv) I.C.nuv.visible = false; const u = t / 3; E.cam(lado(P, lerp(8.6, 7.8, u), lerp(3.0, 2.2, u), lerp(-5.5, -4.2, u)), lado(P, lerp(15, 6.8, u), lerp(-13, -3, u), lerp(26, 12, u)), 50, { mao: 0.6, foco: [0.06, 30, 60, 0] }); }, { fora: 1, vel: () => 0.42, nuvens: false });
  PL.quase = { ...filme(16.62, 17.19), T: 3.2, vel: () => 0.172 };
  PL.boom = filme(17.14, 19.6);
  // ---- Relógio no braço, no jogo ----
  const pulso = (page, T, cam, o = {}) => ({
    T, pre: 0,
    monta() { H.hora(o.h ?? 15.15); E.clima('limpo'); g.time.total = 24 * 2 + (o.h ?? 15.15); g.advance(0); H.at(LUG.x + 3, LUG.z, o.yaw ?? 2.2); limpa(); g.inv.s.fill(null); g.equip.sel = -1; Object.assign(g.surv, { hp: 82, water: 47, food: 64, st: 91 }); const W = g.player.watch; W.page = page; H.run(30); W.toggle(); const s = () => { Object.assign(g.surv, { hp: 82, water: 47, food: 64, st: 91 }); const a = g.player.anim.clip; if (a?.name === 'relogio') a.t = Math.min(a.t, 1.15); }; for (let i = 0; i < 80; i++) { s(); H.run(1); } W.page = page; W.chk = 0; H.run(2); return { W, s }; },
    antes(t, dt, q) { q.s(); Object.assign(g.surv, { hp: 82, water: 47, food: 64, st: 91 }); },
    cam(t, u, q) { cam(t, u, visor(q.W), q); },
  });
  const LX = 434, LY = 304, TELA = () => { const b = g.player.watch.m[1].geometry; b.computeBoundingBox(); return b.boundingBox.max; };
  const px = (v, x, Y) => { const m = TELA(); return soma(v.c, [v.x, (x / LX - 0.5) * 2 * m.x], [v.y, (0.5 - Y / LY) * 2 * m.y]); };
  PL.vitais = pulso(1, 2.3, (t, u, v) => { const L = [0, 2, 1], i = t < 0.62 ? 0 : t < 1.28 ? 1 : 2, a = i ? sst(0, 0.13, t - (i === 1 ? 0.62 : 1.28)) : 1, r = lerp(L[Math.max(0, i - 1)], L[i], a), q = px(v, 215, 98 + r * 50), d = 0.037 + 0.002 * sin(t * 2); camL(soma(q, [v.n, d], [v.x, -0.007 + 0.003 * t], [v.y, -0.012]), q, soma(v.y, [v.x, 0.05]), 40, { near: 0.008, foco: [1, d + 0.004, 0.02, 0.02] }); });
  PL.horaW = pulso(0, 1.0, (t, u, v) => { const q = px(v, 215, 146), d = lerp(0.066, 0.060, u); camL(soma(q, [v.n, d], [v.x, 0.012], [v.y, -0.016]), q, soma(v.y, [v.x, -0.05]), 40, { near: 0.008, foco: [1, d + 0.004, 0.02, 0.02] }); });
  PL.recua = pulso(1, 1.6, (t, u, v) => { const e = ease(clamp(t / 1.3)), q = soma(v.c, [v.y, 0]), d = lerp(0.10, 0.33, e); camL(soma(q, [v.n, d], [v.x, lerp(0.02, 0.16, e)], [v.y, lerp(-0.02, 0.10, e)]), q, soma(v.y, [v.x, lerp(0, -0.1, e)]), 44, { near: 0.01, foco: [0.9, d * 1.05, lerp(0.05, 0.5, e), 0.05] }); });
  // Em primeira pessoa, como no jogo: o braço sobe e a tela aparece
  PL.pulsoP = {
    T: 3.4, pre: 0,
    monta() { H.hora(15.15); E.clima('limpo'); g.time.total = 24 * 2 + 15.15; g.advance(0); H.at(LUG.x + 3, LUG.z, 2.2); limpa(); g.inv.s.fill(null); g.equip.sel = -1; const s = () => Object.assign(g.surv, { hp: 82, water: 47, food: 64, st: 91 }); s(); C.first = true; C.k1 = 1; C.yaw = 2.2 + PI; C.pitch = -0.14; g.player.visible = true; const W = g.player.watch; W.page = 0; for (let i = 0; i < 40; i++) { s(); H.run(1); } W.toggle(); for (let i = 0; i < 6; i++) { s(); H.run(1); } return { W, s }; },
    antes(t, dt, q) { q.s(); C.first = true; C.k1 = 1; g.focusPull = null; g.focus = null; const a = g.player.anim.clip; if (a?.name === 'relogio' && t < 2.35) a.t = Math.min(a.t, 1.5); if (t > 1.5) q.W.page = 1; if (t > 2.3) C.pitch = lerp(-0.14, 0.02, sst(2.3, 3.2, t)); },
    nota: () => ({ clip: g.player.anim.clip?.name, fov: g.camera.fov }),
  };
  // ---- Construção ----
  const cena = (h, x = LUG.x + 2.4, z = LUG.z + 9) => { H.hora(h); E.clima('limpo'); H.at(x, z, PI); limpa(); };
  const bolsa = () => { g.inv.s.fill(null); ['martelo', 'bambu', 'corda', 'tabua', 'madeira', 'galho', 'galhoG', 'folhas', 'fibra', 'pedra', 'lingote', 'sucata'].forEach((id, i) => (g.inv.s[i] = { id, n: id === 'martelo' ? 1 : 400, ...(id === 'martelo' ? { d: 200 } : {}) })); g.inv.sel = 0; g.equip.sel = -1; };
  const mira = (P) => { const h = p.y + 1.62, dx = P[0] - p.x, dz = P[2] - p.z; return [Math.atan2(-dx, -dz), Math.atan2(P[1] - h, hyp(dx, dz))]; };
  const giro = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k;
  // o.eu: onde fica o construtor (local da casa); passos: [peça, para onde olhar, instante]
  const obra = (T, o) => ({
    T, pre: 0,
    monta() {
      cena(o.h); const b = base(o.yaw || 0); for (const e of o.pronta) poeP(b, e, o.t || 'madeira'); K.muda(b, true);
      bolsa(); const P0 = no(b, ...o.eu); g.goto(P0[0], P0[2], b.yaw + PI + (o.vira || 0)); const lente = () => { C.first = true; C.k1 = 1; C.baseFov = C.fov = o.fov || 70; g.player.visible = true; }; lente(); H.run(40);
      B.start(o.passos[0][0], o.t || 'madeira'); K.solta = false; const a = mira(no(b, ...o.passos[0][1])); C.yaw = a[0] + (o.de ?? 0.5); C.pitch = a[1] - 0.12; ct.yaw = ct.yaw0 = C.yaw + PI; H.run(14); lente();
      return { b, i: -1, n: 0, lente, a: C.yaw, p: C.pitch, d0: hyp(p.x - P0[0], p.z - P0[2]) };
    },
    antes(t, dt, q) {
      q.lente(); g.focus = null; g.focusPull = null; g.surv.st = 100;
      let i = 0; while (i < o.passos.length - 1 && t >= o.passos[i][2] + (o.solta ?? 0.16)) i++;
      const [k, P, em] = o.passos[i], t0 = i ? o.passos[i - 1][2] + (o.solta ?? 0.16) : 0;
      if (i !== q.i) { q.i = i; q.a = C.yaw; q.p = C.pitch; q.f = 0; if (B.mode?.k !== k || K.peca !== k) K.escolhe?.(k); }
      const m = mira(no(q.b, ...P)), e = ease(clamp((t - t0) / Math.max(0.12, (em - t0) * 0.72)));
      C.yaw = giro(q.a, m[0], e) + 0.005 * sin(t * 3); C.pitch = lerp(q.p, m[1], e) + 0.004 * sin(t * 4.1); ct.yaw = ct.yaw0 = C.yaw + PI;
      if (t >= em && !q.f) { q.f = 1; const M = B.mode; if (M?.p && M.ok) { q.onde = (q.onde || '') + `${M.p.k}${M.p.i},${M.p.j},${M.p.n} `; B.confirm(); q.n++; for (let s = 0; s < 5; s++) g.parts.dust(...no(q.b, P[0] + (s - 2) * 0.4, P[1] - 1.1, P[2]), [0.5, 0.4, 0.28], 0.7); } else q.ruim = (q.ruim || '') + k + ':' + (M?.why || 'sem lugar') + ' '; } 
    },
    nota: (q) => ({ n: q.n, onde: q.onde, ruim: q.ruim, d0: +q.d0.toFixed(2), fov: g.camera.fov.toFixed(0), eu: [p.x - q.b.x, p.y - q.b.y, p.z - q.b.z].map((v) => +v.toFixed(2)), cam: [g.camera.position.x - q.b.x, g.camera.position.y - q.b.y, g.camera.position.z - q.b.z].map((v) => +v.toFixed(2)), bases: K.bases?.length ?? K.bases?.size, first: C.first, k1: C.k1, dist: C.dist }),
  });
  const L0 = lista(0), chao = L0.slice(0, 6), frente = (e) => e[2] === 2 && e[3] === 0 && !e[4], tel = (e) => e[0] === 'telhado' && e[2] === 1;
  // "peça por peça": da grama, a frente da casa nasce
  PL.monta1 = obra(3.8, { h: 9.4, pronta: L0.filter((e) => !frente(e) && e[0] !== 'telhado' && e[0] !== 'empena'), eu: [2.4, 0, 7.6], fov: 60, de: 0.16, solta: 0.40, passos: [['parede', [0, 1.15, 3.6], 0.55], ['porta', [2.4, 1.15, 3.6], 1.60], ['parede', [4.8, 1.15, 3.6], 2.65]] });
  // "igual ímã": o telhado, uma placa atrás da outra
  PL.ima = obra(2.4, { h: 9.4, pronta: L0.filter((e) => !tel(e)), eu: [2.4, 0, 6.6], fov: 70, de: 0.10, solta: 0.36, passos: [['telhado', [0, 3.45, 1.7], 0.12], ['telhado', [2.4, 3.45, 1.7], 0.78], ['telhado', [4.8, 3.45, 1.7], 1.44]] });
  // Procura da melhor luz: oito ângulos
  for (const [n, h] of [['giraM', 9.2], ['giraT', 16.6]]) PL[n] = { T: 8 / 24, pre: 14, monta() { cena(h); ver(false); return { b: casa('madeira', 0.35, 0) }; }, cam(t, u, o) { const i = Math.round(t * 24 - 0.5), a = 0.35 + i * PI / 4, c = no(o.b, 2.4, 0, 1.2); E.cam([c[0] + sin(a) * 9.6, o.b.y + 2.2, c[2] + cos(a) * 9.6], [c[0], o.b.y + 1.75, c[2]], 44, {}); } };
  // ---- Turbina ----
  const motor = () => { const D = g.pois.sites.get('queda').dyn.caco; D.q.updateWorldMatrix(true, false); const M = D.q.matrixWorld, L = (x, Y, z) => new V3(x, Y, z).applyMatrix4(M).toArray(), c = L(0, 0, 0), f = L(0, 0, 1), r = L(1, 0, 0), u = L(0, 1, 0), d = (a) => a.map((v, i) => v - c[i]); return { a: L(0.42, 0.36, 0.56), c, f: d(f), r: d(r), u: d(u) }; };
  const noite = (h, x, z) => { H.hora(h); E.clima('limpo'); g.goto(x, z, 0); ver(false); limpa(); H.run(40); };
  PL.giraN = { T: 10 / 24, pre: 30, monta() { noite(22.4, -96, 322); return motor(); }, cam(t, u, o) { const i = Math.round(t * 24 - 0.5), a = Math.atan2(o.f[0], o.f[2]) + (i - 2) * 0.35 * (i < 5 ? 1 : 0) + (i >= 5 ? (i - 7) * 0.35 : 0), d = i < 5 ? 6.5 : 2.6, X = o.c[0] + sin(a) * d, Z = o.c[2] + cos(a) * d; E.cam([X, Math.max(o.c[1] + 0.1, y(X, Z) + 0.45), Z], [o.a[0], o.a[1] - (i < 5 ? 0.1 : 0.2), o.a[2]], i < 5 ? 40 : 40, { near: 0.04 }); }, nota: (o) => ({ ...o, h: y(o.c[0], o.c[2]) }) };
  // Compasso do caco: começa o batimento no instante pedido
  const bate = (quando) => (t, dt, o) => { if (!o.ok) { o.ok = 1; g.t = Math.ceil(g.t / 3.2) * 3.2 - quando + dt; } };
  const olho = (o, k, l, h, alvo, f, op) => { const P = soma(o.a, [o.f, k], [o.r, l]); P[1] = Math.max(y(P[0], P[2]) + 0.28, o.a[1] + h); E.cam(P, alvo, f, op); };
  PL.turbL = { T: 4.6, pre: 30, monta() { noite(22.4, -96, 322); return motor(); }, antes: bate(1.1), cam(t, u, o) { olho(o, lerp(7.6, 4.6, ease(u)), lerp(1.5, 0.75, u), lerp(-0.35, -0.2, u), [o.a[0], lerp(o.a[1] + 0.25, o.a[1] + 0.0, u), o.a[2]], 36, { mao: 0.5, near: 0.05, foco: [0.35, lerp(7.6, 4.7, ease(u)), 3, 0.2] }); } };
  PL.turbP = { T: 2.6, pre: 30, monta() { noite(22.4, -96, 322); return motor(); }, antes: bate(0.75), cam(t, u, o) { olho(o, lerp(2.7, 2.1, u), lerp(-0.75, -0.55, u), -0.25, [o.a[0], o.a[1] - 0.14, o.a[2]], 36, { mao: 0.6, near: 0.04, foco: [0.6, lerp(2.8, 2.2, u), 1.0, 0.15] }); } };
  PL.turbM = { T: 3.4, pre: 30, monta() { noite(22.4, -96, 322); return motor(); }, antes(t, dt, o) { bate(0.35)(t, dt, o); if (t > 1.72) g.story.pk = Math.max(g.story.pk, sst(1.72, 2.2, t)); }, cam(t, u, o) { olho(o, lerp(1.35, 0.78, ease(u)), lerp(0.32, 0.12, u), 0.02, [o.a[0], o.a[1] + 0.075, o.a[2]], 34, { mao: 0.6, near: 0.02, foco: [0.8, lerp(1.35, 0.78, ease(u)), 0.35, 0.08] }); } };
  // Do chão, no bosque violeta: a luz sai da mata e alcança o avião
  PL.doChao = {
    T: 3.4, pre: 10,
    monta() {
      noite(22.9, -594.2, -208.4); g.weather.s.cloud = -0.35; g.sky.first = true; H.run(30);
      const mk = (c, k) => { const G = new KIT.Geo(); G.set(c, KIT.LAYER.SMOOTH, 1, 0, k).ball(1, 1, 1, 10, 8); const m = new KIT.Mesh(G.build(), g.itemMat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; g.scene.add(m); return m; };
      const x = -594.2, z = -208.4, L = { x, y: 0, z, r: 90, c: [0, 0, 0] }; (g.build.lights ??= []).push(L);
      return { x, z, L, v: mk([1, 0.04, 0.02], 60), f: mk([0.03, 1, 0.12], 40), b: mk([1, 1, 1], 60), corpo: mk([0.05, 0.06, 0.09], 0.5), caco: mk([0.60, 0.20, 1], 60), halo: mk([1, 0.42, 0.10], 60), rast: [...Array(40).keys()].map(() => mk([0.30, 0.035, 1], 9)) };
    },
    antes(t, dt, o) {
      const M0 = o.v.matrix, poe = (m, P, s, dir) => { m.visible = s[0] > 0.001; if (!m.visible) return; if (dir) { m.matrix.lookAt(new V3(0, 0, 0), new V3(...dir), new V3(0.01, 1, 0)); m.matrix.scale(new V3(...s)).setPosition(...P); } else m.matrix.makeScale(...s).setPosition(...P); m.matrixWorld.copy(m.matrix); };
      void M0;
      const T1 = 0.75, T2 = 1.85, Y0 = y(o.x, o.z), av = (q) => [o.x - 122 + (q - T2) * 26, Y0 + 178, o.z - 196 + (q - T2) * 7], X = av(t);
      poe(o.corpo, X, [9, 0.9, 1.6]); poe(o.v, [X[0], X[1], X[2] + 9], [0.7, 0.7, 0.7]); poe(o.f, [X[0] + 1, X[1], X[2] - 9], [0.6, 0.6, 0.6]); poe(o.b, [X[0] - 9, X[1] + 2, X[2]], (t * 1.05 + 0.1) % 1 < 0.10 ? [1.5, 1.5, 1.5] : [0, 0, 0]);
      const A = [o.x - 24, y(o.x - 24, o.z - 40) - 2, o.z - 40], F = av(T2), pos = (k) => { const e = clamp(k) ** 1.55; return [lerp(A[0], F[0], e) + 9 * sin(e * PI) * (1 - e), lerp(A[1], F[1], e), lerp(A[2], F[2], e)]; }, u = (t - T1) / (T2 - T1), c = g.camera.position, D = (P) => hyp(P[0] - c.x, P[1] - c.y, P[2] - c.z);
      const P = pos(u), on = u > 0 && u < 1, r = Math.max(0.5, D(P) * 0.0105); poe(o.caco, P, on ? [r, r, r] : [0, 0, 0]);
      // O rastro fica no ar e se apaga devagar
      const fim = clamp(u), ap = Math.max(0, t - T2);
      o.rast.forEach((m, i) => { const k0 = fim * (i / 40), k1 = fim * ((i + 1.6) / 40), a = pos(k0), b = pos(k1), d = b.map((v, j) => v - a[j]), l = hyp(...d) || 0.01, w = u > 0 ? D(a) * 0.0052 * (0.16 + 0.84 * (i / 40) ** 1.3) * Math.exp(-ap * (2.6 - 1.4 * i / 40)) : 0; poe(m, a.map((v, j) => v + d[j] / 2), [w, w, l * 0.95], d); });
      if (u > -0.16 && !o.a) { o.a = 1; g.story.pulse(); }
      const q = on || u < 0 ? Math.exp(-Math.max(0, u) * 2.2) * sst(-0.35, 0.05, u) : Math.exp(-2.2 - ap * 4); Object.assign(o.L, { x: lerp(A[0], P[0], 0.4), y: Math.min(P[1], A[1] + 34) + 5, z: lerp(A[2], P[2], 0.4) }); o.L.c[0] = 5 * q; o.L.c[1] = 1.4 * q; o.L.c[2] = 11 * q;
      if (ap > 0) { const s = 17 * (1 - Math.exp(-ap * 16)) * Math.exp(-ap * 2.2) + 1.4; poe(o.halo, X, [s, s, s]); }
    },
    cam(t, u, o) { const Y = y(o.x + 3, o.z + 4), e = ease(clamp((t - 0.55) / 1.45)); E.cam([o.x + 3, Y + 1.0, o.z + 4], mix([o.x - 21, Y + 13, o.z - 30], [o.x - 34, Y + 44, o.z - 56], e), lerp(62, 54, e), { mao: 0.7 + 1.6 * Math.exp(-Math.abs(t - 0.8) * 4) }); },
  };
  // Jipe: cânion vermelho, câmera rente ao chão, poeira
  PL.jipe = { T: 2.2, pre: 20, monta() { H.hora(17.0); E.clima('limpo'); g.goto(590, -232, 0); ver(false); limpa(); }, antes(t) { const a = 3 * PI / 4, s = sin(a), c = cos(a); for (let i = 0; i < 2; i++) { const d = 3 + t * 21 + 3 + Math.random() * 6, l = (Math.random() - 0.5) * 3.4, X = 582 + s * d + c * l, Z = -224 + c * d - s * l; g.parts.dust(X, y(X, Z) + 0.1, Z, [0.62, 0.34, 0.2], 1.6); } }, cam(t) { const a = 3 * PI / 4, s = sin(a), c = cos(a), d = 2 + t * 21, X = 582 + s * d, Z = -224 + c * d; let Y = 0; for (let i = -3; i <= 3; i++) Y += y(X + s * i, Z + c * i) / 7; E.cam([X, Y + 0.85 + 0.05 * sin(t * 31) * mao(t * 3, 2) + 0.05 * sin(t * 9), Z], [X + s * 20 + c * 1.4 * sin(t * 2.4), Y + 1.6 + 0.5 * mao(t * 4, 3), Z + c * 20], 64, { mao: 1.6, roll: 0.03 * sin(t * 2.4), near: 0.06, foco: [0.1, 16, 20, 0.3] }); } };
})();
