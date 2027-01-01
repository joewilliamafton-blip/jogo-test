// Trailer 3: regiões, mata viva e bichos
(() => {
  const { g, lerp, clamp, sst, ease, mix, y, agua } = E, { ator, palco, limpa, ver } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, V = g.veg, S = g.world.meta.sites, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  const eu = (f) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; };
  const fp = (yaw, pitch) => { C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null; g.surv.st = 100; if (yaw !== undefined) { C.yaw = yaw; C.pitch = pitch; } };
  // ---- Regiões: mesma velocidade de avanço em todas, para os cortes parecerem um movimento só ----
  // [hora, clima, câmera, alvo, campo, avanço]
  const R = window.REG = {
    praia: [8.4, 'limpo', [-20, 6, 395], [-140, 12, 330], 50, 7],
    mata: [7.2, 'limpo', [240, 12, 60], [200, 14, -120], 48, 7],
    campina: [17.2, 'limpo', [-480, 14, 230], [-560, 14, 60], 48, 7],
    sombria: [8.2, 'nevoa', [-310, 5, 230], [-370, 8, 260], 50, 3],
    violeta: [20.4, 'limpo', [-592, 7, -190], [-612, 7, -240], 50, 5],
    brasa: [19.2, 'limpo', [300, 62, -400], [421, 190, -673], 44, 9],
    areal: [17.2, 'limpo', [640, 24, 120], [700, 16, -80], 48, 9],
    mesas: [16.6, 'limpo', [560, 40, -200], [545, 50, -340], 48, 9],
    serra: [8.6, 'limpo', [-250, y(-250, -560) + 16, -560], [-346, y(-346, -620) + 8, -620], 50, 9],
  };
  const vai = (r) => { H.hora(r[0]); E.clima(r[1]); g.goto(r[2][0], r[2][2], 0); ver(false); limpa(); };
  const anda = (r, t, k = 1) => { const [, , a, b, f, v] = r, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = hyp(...d), q = (t * v * k) / n, P = [a[0] + d[0] * q, a[1] + d[1] * q, a[2] + d[2] * q]; P[1] = Math.max(P[1], y(P[0], P[2]) + 1.6, (agua(P[0], P[2]) ?? -9) + 1.2); E.cam(P, [b[0], b[1], b[2]], f, { mao: 0.35 }); };
  for (const k in R) PL['r_' + k] = { T: 1.4, pre: 40, monta() { vai(R[k]); }, cam(t) { anda(R[k], t); } };
  // Escolha de lugar: cada quadro é um candidato
  PL.olheiro = { T: (window.CAND?.length || 1) / 24, pre: 2, passos: 1, monta() { ver(false); }, antes(t) { const i = Math.min(CAND.length - 1, Math.floor(t * 24 - 0.5)); if (i !== this.i) { this.i = i; vai(CAND[i]); E.pre(46); } }, cam() { anda(CAND[Math.min(CAND.length - 1, Math.max(0, Math.floor(E.t * 24 - 0.5)))], 0); } };
  // ---- Mata viva ----
  const CAPIM = [-556, -8], RA = 0.6, rs = sin(RA), rc = cos(RA);
  // Tira do caminho da câmera moitas, troncos caídos e capim alto (o mesmo sumiço de quando alguém colhe)
  const roca = E.k.roca = (x, z, r) => V.plantsNear(x, z, r, (q) => { if (!__PL(q.k).id.startsWith('flor')) { q.gone = true; V.stamp = -1; } });
  const luz = E.k.luz = (x, yy, z, r, c) => { const l = { x, y: yy, z, r, c }; g.lights.extra.push(l); g.lights.t = 0; return l; };
  // Rajada atravessando o capim alto, rente ao chão
  PL.rajada = {
    T: 3.0, pre: 30,
    monta() { H.hora(11.4); E.clima("limpo"); g.goto(CAPIM[0], CAPIM[1], 0); ver(false); limpa(); },
    antes(t) { g.weather.s.wind = lerp(0.35, 1.7, sst(0.1, 1.2, t)); },
    cam(t, u) { const [x, z] = CAPIM, l = lerp(-0.8, 0.8, u), X = x + rc * l, Z = z - rs * l; E.cam([X, y(X, Z) + 0.66, Z], [x + rs * 14, y(x + rs * 14, z + rc * 14) + lerp(1.4, 1.7, u), z + rc * 14], 46, { mao: 0.5, near: 0.04, foco: [0.8, 5, 5, 0.6] }); },
  };
  // Visto de cima: o capim abre e fica a trilha de quem passou
  PL.trilha = {
    T: 3.0, pre: 0,
    monta() { H.hora(11.4); E.clima("limpo"); H.at(CAPIM[0] - rs * 3, CAPIM[1] - rc * 3, RA); limpa(); roca(CAPIM[0] + rs * 3, CAPIM[1] + rc * 3, 7); g.inv.s.fill(null); H.give('machado', 1); ver(true); C.yaw = RA + PI; H.key('up', 1); H.run(110); return { x: p.x }; },
    cam(t, u) { const b = lerp(3.4, 2.4, u); E.cam([p.x - rs * b + rc * 0.7, p.y + lerp(4.3, 5.4, u), p.z - rc * b - rs * 0.7], [p.x - rs * 0.4, p.y + 0.2, p.z - rc * 0.4], 48, { mao: 0.5 }); },
    nota: () => [p.x, p.z].map((v) => v.toFixed(1)).join(),
  };
  // Primeira pessoa atravessando o capim alto
  PL.capim = {
    T: 3.2, pre: 0,
    monta() { H.hora(11.4); E.clima("limpo"); H.at(CAPIM[0] - rs * 2, CAPIM[1] - rc * 2, RA); limpa(); roca(CAPIM[0] + rs * 5, CAPIM[1] + rc * 5, 8); g.inv.s.fill(null); H.give('machado', 1); eu(68); C.yaw = RA + PI; C.pitch = -0.32; H.key('up', 1); H.run(40); },
    antes(t) { fp(RA + PI + 0.05 * sin(t * 1.6), lerp(-0.46, -0.10, sst(1.2, 2.8, t)) + 0.012 * sin(t * 8)); },
  };
  // A árvore vem na direção de quem olha
  PL.emCima = {
    T: 4.6, pre: 0,
    monta() {
      H.hora(16.2); E.clima('limpo'); let b = null;
      for (const [X, Z, R] of [[-628, 136, 140], [-640, 300, 120], [-600, 215, 160], [240, 60, 120]]) { H.at(X, Z, 0); V.treesNear(X, Z, R, (i) => {
        const s = __SP(V.tk[i]), h = s.h * V.ts[i]; if (V.tst[i] || !/pinheiro|jatoba|ipe|embauba/.test(s.id) || h < 10 || h > 17) return; const x = V.tx[i], z = V.tz[i]; let viz = 0; V.treesNear(x, z, 4.5, (j) => { if (j !== i) viz++; });
        for (let k = 0; k < 24; k++) { const a = (k * PI) / 12; let q = viz * 2 + (/jatoba|pinheiro/.test(s.id) ? 0 : 0.8) + Math.abs(cos(a - 2.2)) * 0.6; for (let d = 2; d <= h + 2; d += 1.2) { const xx = x + sin(a) * d, zz = z + cos(a) * d; V.treesNear(xx, zz, 2.2 + d * 0.1, (j) => { if (j !== i) q += 1; }); V.rocksNear(xx, zz, 1.2, () => (q += 0.6)); q += Math.max(0, Math.abs(y(xx, zz) - y(x, z)) - 0.1 * d) * 0.6; if (agua(xx, zz) > y(xx, zz)) q += 1; } if (!b || q < b.q) b = { q, a, i, x, z, h, id: s.id }; } }); }
      const d = b.h * 0.52; H.at(b.x + sin(b.a) * d, b.z + cos(b.a) * d, b.a + PI); limpa(); roca(p.x, p.z, 5); g.inv.s.fill(null); H.give('machado', 1); eu(74); C.yaw = b.a; C.pitch = 0.30; g.trees.hero(b.i); H.run(30); H.pop(); return b;
    },
    antes(t, dt, o) { if (t > 0.2 && !o.f) { o.f = 1; g.trees.fell(o.i, { x: sin(o.a), z: cos(o.a) }); o.F = [...g.trees.falling].at(-1); } g.god = true; const F = o.F, e = F?.L.m.matrixWorld.elements, topo = F ? F.L.y1 * F.L.sc * 0.72 : 0; let k = 0.3; if (e) { const X = e[12] + (e[4] / F.L.sc) * topo, Y = e[13] + (e[5] / F.L.sc) * topo, Z = e[14] + (e[6] / F.L.sc) * topo; k = Math.atan2(Y - p.y - 1.6, Math.max(0.6, hyp(X - p.x, Z - p.z))); } o.k = lerp(o.k ?? 0.3, clamp(k, -0.1, 0.95), 0.10); fp(o.a + 0.02 * sin(t * 9) * sst(1, 2, t), o.k); },
    nota: (o) => [o.id, o.h.toFixed(1), o.q.toFixed(1), o.x.toFixed(0), o.z.toFixed(0), o.F?.hurt, E.log.filter((e) => /tree|hurt|hit/i.test(e[1])).map((e) => e[1] + '@' + e[0]).join(' ')].join(' '),
  };
  // ---- Bichos ----
  // Põe os bichos do bando nas marcas: [x, z, rumo, direção]
  const elenco = (sp, L) => { const a = H.traz(sp, 12, 0, { sozinho: L.length < 2 }), l = a.grp.l.slice(0, L.length); l.forEach((m, i) => { const [x, z, w, fn] = L[i]; m.x = x; m.z = z; m.yaw = m.hd = w; m.scale = m.young ? m.scale : 1.04; ator(m, fn || (() => { m.want = 0; m.st = 'idle'; })); }); return l; };
  const parado = (extra) => (m) => { m.want = 0; m.st = 'idle'; if (extra) extra(m); };
  PL.a_veado = {
    T: 3.2, pre: 20,
    monta() {
      H.hora(7.7); E.clima('limpo'); const x = -628, z = 136; H.at(x, z, 0); ver(false); limpa();
      const l = elenco('veado', [[x + 0.7, z - 7.2, 1.9, (m) => { m.want = 0; m.st = 'idle'; const k = sst(1.0, 1.35, E.t); m.graze = 1 - k; m.chew = true; m.alert = k; m.look = null; m.hd = lerp(1.9, 1.35, sst(1.1, 1.8, E.t)); }], [x - 2.4, z - 10.4, 4.4, parado((m) => { m.graze = 1; m.chew = true; })], [x + 3.4, z - 12.6, 2.7, parado((m) => { m.graze = 0; })], [x - 4.6, z - 13.5, 1.2, parado((m) => { m.graze = 1; })]]);
      H.run(40); return { l, x, z };
    },
    cam(t, u, o) { const a = o.l[0], X = o.x - lerp(0.6, 0.2, u), Z = o.z; E.cam([X, y(X, Z) + 1.18, Z], [a.x - 0.75, a.y + 0.98, a.z], lerp(29, 25, u), { mao: 0.6, near: 0.05, foco: [0.9, hyp(a.x - X, a.z - Z), 2.2, 0.3] }); },
    nota: (o) => o.l.map((a) => [a.x, a.y, a.z].map((v) => v.toFixed(1)).join('/')).join(' '),
  };
  // Tapiti sentado numa clareira de grama baixa
  PL.a_tapiti = {
    T: 1.4, pre: 16,
    monta() { H.hora(10.6); E.clima('limpo'); const P = { x: -628, z: 128 }; H.at(P.x, P.z, 0); ver(false); limpa(); const l = elenco('coelho', [[P.x + 0.1, P.z - 1.9, 0.9, (m) => { m.want = 0; m.st = 'idle'; m.sit = 0.75; m.alert = 1; }]]); roca(P.x, P.z - 1, 1.6); H.run(24); return { l, P }; },
    cam(t, u, o) { const a = o.l[0], P = o.P; E.cam([P.x, a.y + 0.86, P.z - 0.55], [a.x, a.y + 0.20, a.z], lerp(26, 23, u), { mao: 0.4, near: 0.03, foco: [0.9, 1.6, 0.8, 0.1] }); },
  };
  // Graxaim: o peixe ficou longe da fogueira
  PL.a_graxaim = {
    T: 4.4, pre: 10,
    monta() {
      H.hora(18.25); E.clima('limpo'); const L = palco(-628, 150, 5, 2, 11, 2.2, 2.6), { P, A } = L, s = sin(A), c = cos(A), no = (f, b) => [P.x + s * f + c * b, P.z + c * f - s * b];
      H.at(P.x, P.z, A); g.inv.s.fill(null); const [fx, fz] = no(1.35, 0.3), f = E.k.fogo(fx, fz); g.sit?.(f); limpa(); { const [rx, rz] = no(8.2, 0); roca(rx, rz, 3.4); const [lx, lz] = no(8.9, 1.9); luz(lx, y(lx, lz) + 1.7, lz, 9, [3.4, 2.7, 2.0]); } H.run(50);
      const [dx, dz] = no(6.7, 0.1), d = g.drops.spawn('peixeA', 1, dx, y(dx, dz) + 0.3, dz, [0, 0, 0]); H.run(50);
      const [ax, az] = no(8.6, -4.6), l = elenco('graxaim', [[ax, az, A, (a) => {
        const t = E.t, q = d.mesh.position, D = hyp(q.x - a.x, q.z - a.z);
        if (!a.leva && !a.foi) { a.st = 'steal'; a.low = 0.55; a.want = D > 0.60 ? (t < 0.25 ? 0 : t < 1.3 ? 2.4 : 1.5) : 0; a.hd = Math.atan2(q.x - a.x, q.z - a.z); if (D < 0.64) { a.head = -0.9; a.cheg ??= t; if (t - a.cheg > 0.32) { a.foi = t; a.abocanha(d); a.emit('steal'); a.head = 0; } } }
        else if (t - a.foi < 0.55) { a.low = 0; a.want = 0; a.alert = 1; a.st = 'idle'; } else { a.st = 'flee'; a.alert = 0; a.want = a.D.run; const [gx, gz] = no(12, 9); a.hd = Math.atan2(gx - a.x, gz - a.z); }
      }]]);
      H.run(20); return { P, A, l, d, no, n: L.n };
    },
    cam(t, u, o) { const [cx, cz] = o.no(lerp(8.9, 8.6, u), 0.75), q = o.l[0], k = sst(2.3, 3.2, t), [tx, tz] = o.no(6.3, -0.25); E.cam([cx, y(cx, cz) + 0.40, cz], [lerp(tx, q.x, 0.35 * k), y(tx, tz) + 0.34, lerp(tz, q.z, 0.35 * k)], 40, { mao: 0.6, near: 0.04, foco: [0.85, 2.3, 2.4, 0.3] }); },
    nota: (o) => [o.n, !!o.l[0].leva, o.l[0].foi, o.l[0].dp.toFixed(1)].join(' '),
  };
  // Cabras na crista nevada
  PL.a_cabra = {
    T: 2.4, pre: 24,
    monta() {
      H.hora(9.0); E.clima('limpo'); const [x, z] = [-124, -746]; let bx = x, bz = z; for (let i = -8; i <= 8; i += 0.5) for (let j = -8; j <= 8; j += 0.5) if (y(x + i, z + j) > y(bx, bz)) { bx = x + i; bz = z + j; }
      let cA = 0, cq = -1e9; for (let k = 0; k < 24; k++) { const a = (k * PI) / 12, h = y(bx + sin(a) * 6.5, bz + cos(a) * 6.5), q = -Math.abs(y(bx, bz) - h - 1.4) - (cos(a) > 0 ? 0 : 0.8); if (q > cq) { cq = q; cA = a; } }
      H.at(bx + sin(cA) * 6.5, bz + cos(cA) * 6.5, 0); ver(false); limpa(); const s = sin(cA), c = cos(cA);
      const l = elenco('cabra', [[bx, bz, cA + 1.25, (m) => { m.want = 0; m.st = 'idle'; m.alert = 1; m.hd = cA + lerp(1.25, 0.75, sst(0.9, 1.6, E.t)); }], [bx - s * 1.2 + c * 2.1, bz - c * 1.2 - s * 2.1, cA + 2.2, parado((m) => { m.graze = 0.8; })], [bx - s * 1.6 - c * 1.9, bz - c * 1.6 + s * 1.9, cA - 1.0, parado()]]);
      H.run(30); return { l, bx, bz, cA };
    },
    cam(t, u, o) { const a = o.l[0], d = lerp(6.2, 5.4, u), X = o.bx + sin(o.cA - 0.18 + 0.12 * u) * d, Z = o.bz + cos(o.cA - 0.18 + 0.12 * u) * d; E.cam([X, Math.max(y(X, Z) + 0.45, a.y - 0.9), Z], [a.x, a.y + 0.72, a.z], 34, { mao: 0.6, near: 0.05, foco: [0.8, d, 3, 0.3] }); },
    nota: (o) => [o.bx, o.bz, o.cA.toFixed(1), o.l.map((a) => [a.x, a.y, a.z].map((v) => v.toFixed(0)).join('/')).join(' ')].join(' '),
  };
  // Tartaruga voltando para o mar ao nascer do sol
  PL.a_tartaruga = {
    T: 2.6, pre: 24,
    monta() { H.hora(6.5); E.clima('limpo'); const x = -118.9; let z = 340; while (y(x, z) > 0.42) z += 0.25; H.at(x, z - 6, 0); ver(false); limpa(); const l = elenco('tartaruga', [[x, z - 1.4, 0.55, (a) => { a.st = 'walk'; a.want = 0.36; a.hd = 0.5; a.swim = 0; }]]); H.run(30); return { l, z }; },
    cam(t, u, o) { const a = o.l[0], X = a.x - lerp(1.25, 0.95, u), Z = a.z - lerp(0.62, 0.75, u); E.cam([X, y(X, Z) + 0.30, Z], [a.x + 0.10, a.y + 0.16, a.z + 0.12], 42, { mao: 0.4, near: 0.03, foco: [0.7, 1.3, 1.2, 0.1] }); },
    nota: (o) => [o.l[0].x, o.l[0].y, o.l[0].z].map((v) => v.toFixed(1)).join(),
  };
  // Par de araras por cima da copa
  PL.a_arara = {
    T: 2.4, pre: 10,
    monta() { H.hora(7.8); E.clima('limpo'); const x0 = 60, z0 = 110; g.goto(x0, z0, 0); ver(false); limpa(); H.run(60); const B = g.wild.birds, f = B.spawn('arara', x0, z0, 2); f.b.forEach((b, i) => { Object.assign(b, { x: x0 + i * 1.0, z: z0 + i * 1.1, y: y(x0, z0) + 26 + i * 0.25, st: 'fly', fold: 0 }); }); f.air = 1; f.t = 0; f.T = 60; f.x = 5; f.z = 60; H.run(70); const [a, b] = f.b; if (b) Object.assign(b, { x: a.x - sin(a.yaw) * 1.1, y: a.y + 0.4, z: a.z - cos(a.yaw) * 1.1 }); return { f }; },
    antes(t, dt, o) { o.f.t = 0; o.f.x = 5; o.f.z = 60; const [a, b] = o.f.b; if (b) { const s = sin(a.yaw), k = cos(a.yaw), W = [a.x - s * 1.1 + k * 0.75, a.y + 0.42 + 0.12 * sin(t * 2), a.z - k * 1.1 - s * 0.75]; const q = E.novo ? 1 : 0.2; b.x = lerp(b.x, W[0], q); b.y = lerp(b.y, W[1], q); b.z = lerp(b.z, W[2], q); b.vx = a.vx; b.vy = a.vy; b.vz = a.vz; b.yaw = a.yaw; } },
    cam(t, u, o) { const b = o.f.b[0], c = o.f.b[1] || b, m = [(b.x + c.x) / 2, (b.y + c.y) / 2, (b.z + c.z) / 2], v = b.yaw, s = sin(v), k = cos(v); E.cam([m[0] + s * lerp(2.2, 0.8, u) - k * 3.0, m[1] + 0.7, m[2] + k * lerp(2.2, 0.8, u) + s * 3.0], [m[0], m[1] + 0.05, m[2]], 40, { mao: 0.8, near: 0.05 }); },
    nota: (o) => o.f.b.map((b) => [b.st, b.x, b.y, b.z, b.yaw].map((v) => (typeof v === 'number' ? v.toFixed(1) : v)).join('/')).join(' ') + ' n' + g.wild.birds.m.arara.n,
  };
  // ---- Bichos pequenos: um piscar de cada ----
  PL.a_siri = {
    T: 1.0, pre: 4,
    monta() { H.hora(8.2); E.clima('limpo'); const x = -118.9; let z = 340; while (y(x, z) > 0.75) z += 0.25; H.at(x, z - 3, 0); ver(false); limpa(); H.run(80); const B = g.wild.birds; if (!B.crabs.length) B.crabs.push({ x, z, y: y(x, z), s: 1.1, yaw: 0, up: 1, v: 0, ph: 0, st: 'run', t: 0, hx: x, hz: z }); return { x, z, k: Object.keys(B.crabs[0]) }; },
    antes(t, dt, o) { const c = g.wild.birds.crabs[0]; c.x = o.x - 0.35 + t * 0.75; c.z = o.z; c.y = y(c.x, c.z); c.s = 1.25; c.up = 1; c.yaw = 0; c.v = 0.8; c.ph = t * 34; },
    cam(t, u, o) { E.cam([o.x + 0.05, y(o.x, o.z) + 0.16, o.z - 0.62], [o.x + lerp(-0.1, 0.1, u), y(o.x, o.z) + 0.05, o.z], 40, { mao: 0.3, near: 0.02, foco: [0.8, 0.62, 0.6, 0.1] }); },
    nota: (o) => o.k,
  };
  PL.a_iguana = {
    T: 1.0, pre: 10,
    monta() { H.hora(9.4); E.clima('limpo'); let b = null, bq = 1e9; for (const [X, Z] of [[640, 100], [700, 60], [600, 40]]) { H.at(X, Z, 0); V.rocksNear(X, Z, 90, (i) => { const r = __RK(V.rk[i]).r * V.rs[i], x = V.rx[i], z = V.rz[i]; let q = Math.abs(r - 0.9) + g.world.slopeAt(x, z) * 2; V.plantsNear(x + r + 0.3, z + 0.3, 1.2, () => (q += 1)); if (!V.rst[i] && g.world.biomeAt(x, z) === 8 && q < bq) { bq = q; b = [x, z, r]; } }); } H.at(b[0] - 5, b[1], 0); ver(false); limpa(); const l = elenco('iguana', [[b[0] + b[2] + 0.45, b[1] + 0.35, 1.1, parado((m) => { m.alert = 0.6; })]]); roca(b[0] + b[2] + 0.6, b[1] + 0.6, 1.5); H.run(20); return { l, b }; },
    cam(t, u, o) { const a = o.l[0]; E.cam([a.x + lerp(0.30, 0.22, u), a.y + 0.17, a.z + 0.72], [a.x + 0.02, a.y + 0.09, a.z], 42, { mao: 0.3, near: 0.02, foco: [0.8, 0.8, 0.8, 0.1] }); },
    nota: (o) => o.b.map((v) => v.toFixed(1)).join(),
  };
  PL.a_gaivota = {
    T: 1.2, pre: 6,
    monta() { H.hora(8); E.clima('limpo'); g.goto(-110, 352, 0); ver(false); limpa(); H.run(30); let f = null; for (let k = 0; k < 30 && !(f?.b.length > 2); k++) f = g.wild.birds.spawn('gaivota', -110 - 40 + k * 3, 350 + (k % 5) * 3, 5); f.b.forEach((b, i) => Object.assign(b, { x: -110 + i * 1.5, z: 366 + (i % 2) * 1.8 + i * 0.4, y: 4.4 + (i % 3) * 0.6, st: 'fly', fold: 0 })); f.air = 1; f.t = 0; f.T = 60; f.x = -110; f.z = 380; H.run(50); return { f }; },
    antes(t, dt, o) { o.f.t = 0; },
    cam(t, u, o) { const b = o.f.b[1] || o.f.b[0], s = sin(b.yaw), k = cos(b.yaw); E.cam([b.x + s * 1.9 + k * 2.1, b.y + 0.15, b.z + k * 1.9 - s * 2.1], [b.x, b.y, b.z], 46, { mao: 0.6, near: 0.05 }); },
    nota: () => 'n' + g.wild.birds.m.gaivota.n,
  };
  PL.a_borboleta = {
    T: 1.0, pre: 6,
    monta() { H.hora(10); E.clima('limpo'); let b = null, bq = 1e9; for (const [X, Z] of [[-628, 136], [-477, 229], [-560, 60]]) { H.at(X, Z, 0); H.run(10); H.draw(3); V.plantsNear(X, Z, 30, (q) => { if (/^flor[01]/.test(__PL(q.k).id) && !q.gone) { const d = hyp(q.x - X, q.z - Z) - q.s * 4; if (d < bq) { bq = d; b = { x: q.x, z: q.z, s: q.s, id: __PL(q.k).id }; } } }); } H.at(b.x - 3, b.z, 0); ver(false); limpa(); H.run(200); const F = g.wild.birds.flies; if (!F.length) F.push({ x: b.x, y: 0, z: b.z, vx: 0, vy: 0, vz: 0, yaw: 0, k: 1, s: 1, ph: 0, v: 0, t: 2, rest: 2, tx: b.x, ty: 0, tz: b.z }); return { b, n: F.length }; },
    antes(t, dt, o) { const f = g.wild.birds.flies[0]; if (!f) return; Object.assign(f, { x: o.b.x + 0.02, z: o.b.z + 0.03, y: y(o.b.x, o.b.z) + 0.44 * o.b.s, vx: 0, vy: 0, vz: 0, rest: 2, k: 1, s: 1.25, yaw: 0.5, t: 9 }); },
    cam(t, u, o) { const X = o.b.x, Z = o.b.z, h = y(X, Z) + 0.42 * o.b.s; E.cam([X + 0.18, h + 0.20, Z + lerp(0.56, 0.50, u)], [X, h, Z], 38, { mao: 0.3, near: 0.02, foco: [0.85, 0.55, 0.35, 0.05] }); },
    nota: (o) => [o.b.id, o.n],
  };
})();
