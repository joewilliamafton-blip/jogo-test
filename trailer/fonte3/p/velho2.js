// Planos do trailer, parte 2: mistério, perigo e montagem final.
(() => {
  const { g, lerp, clamp, sst, y, agua } = E, H = window.H, S = g.world.meta.sites, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, p = g.player.ctrl.pos, V = g.veg;
  const { ver, limpa, anda, fogo, arvore } = E.k;
  void limpa; void arvore; void clamp; void agua;
  // Entrega o corpo de um bicho à direção: fn decide pose, rumo e velocidade no lugar da cabeça dele
  const ator = (a, fn) => { a.think = (dt) => { a.t += dt; fn(a, dt); }; a.fadeTo = 0; return a; };
  // Raio de verdade do jogo, no rumo pedido (ângulo do plano x, z) e na distância pedida
  const raio = (d, a) => { g.weather.bolt = 60; g.weather.strike(d, a, p); };
  const rumo = (x0, z0, x1, z1) => Math.atan2(z1 - z0, x1 - x0);
  // Rumo sem moita, tronco nem pedra entre r0 e r1 metros de P: por ali a câmera enxerga
  const PESO = { arbusto: 3, arbusto2: 3, heliconia: 3, juncos: 2, samambaia: 1.5, seco: 1, agave: 1, cacto: 3, cacto2: 1, cristalina: 1, troncoCaido: 2, capim: 0.4 };
  const conta = (P, A, r0, r1, w) => {
    let n = 0;
    for (let d = r0; d <= r1; d += 0.8) {
      const x = P.x + sin(A) * d, z = P.z + cos(A) * d;
      V.plantsNear(x, z, w, (q) => { if (!q.gone) n += PESO[__PL(q.k).id] || 0; });
      V.treesNear(x, z, w + 0.4, () => (n += 4));
      V.rocksNear(x, z, w + 0.4, () => (n += 3));
      if (Math.abs(y(x, z) - P.y) > 0.05 * d + 0.2) n += 2;
    }
    return n;
  };
  const livre = (P, r0, r1, w = 1, a0 = 0) => {
    let m = null;
    for (let k = 0; k < 63; k++) {
      const A = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1, n = conta(P, A, r0, r1, w);
      if (!m || n < m.n - 1e-6) m = { n, A };
      if (!n) break;
    }
    return m;
  };
  // Procura em volta de (x0, z0) o lugar plano com o corredor mais limpo
  const palco = (x0, z0, r, r0, r1, w = 1, a0 = 0, raioBusca = 70) => {
    let m = null;
    for (let k = 0; k < 120 && !(m && k >= 60); k++) {
      const a = k * 2.4, d = raioBusca * Math.sqrt((k % 60) / 60), P = H.plano(x0 + cos(a) * d, z0 + sin(a) * d, k < 60 ? r : r * 0.45, 11);
      if (!P) continue;
      const L = livre(P, r0, r1, w, a0);
      if (!m || L.n < m.n) m = { ...L, P };
      if (!m.n) break;
    }
    return m;
  };
  const piso = () => g.pois.papers.find((q) => q.id === 'murais').y - 0.82;
  Object.assign(window.PLANOS, {
    // ---- Mistério ----
    camp78: {
      T: 3.0, pre: 60,
      monta() { H.hora(6.35); E.clima('nevoa'); g.goto(-25, 184, 0); ver(false); limpa(); },
      cam(t, u) { E.cam([lerp(-21.5, -24.2, u), lerp(13.75, 13.6, u), lerp(182.6, 179.6, u)], [-37, 13.4, 170], 48, { mao: 0.6 }); },
    },
    olhosmato: {
      T: 3.0, pre: 10,
      monta() {
        H.hora(23.2); E.clima('limpo'); const P = H.plano(-600, -238, 5); H.at(P.x, P.z, 0); ver(false);
        const a = H.traz('onca', 7.6, 0.0, { sozinho: 1 }); a.yaw = Math.PI;
        ator(a, () => { a.st = 'stalk'; Object.assign(a, { low: 1, back: 0.35, tail: 0.1, jaw: E.t > 2.0 ? 0.55 : 0 }); a.want = E.t < 1.9 ? 0.85 : 0; a.hd = Math.atan2(P.x + 0.15 - a.x, P.z - a.z); });
        H.run(60);
        return { P, a };
      },
      cam(t, u, o) { const P = o.P; E.cam([P.x + 0.15, P.y + 0.42, P.z], [o.a.x, o.a.yy + 0.52, o.a.z], lerp(23, 17, u), { mao: 0.5, near: 0.05 }); },
      nota: (o) => o.a.dp.toFixed(1),
    },
    espreita: {
      T: 3.4, pre: 10,
      monta() {
        const L = palco(-600, 215, 5, 2, 13, 1.3, 2.6), { P, A } = L; H.hora(21.6); E.clima('limpo'); H.at(P.x, P.z, 0);
        const f = fogo(P.x - sin(A) * 1.35, P.z - cos(A) * 1.35); g.sit(f); H.run(60);
        const a = H.traz('onca', 8.4, A, { sozinho: 1 });
        ator(a, () => { a.st = 'stalk'; Object.assign(a, { low: 0.9, back: 0.4, tail: 0.3, jaw: 0 }); a.want = E.t > 0.4 && E.t < 2.6 ? 0.75 : 0; a.hd = Math.atan2(p.x - a.x, p.z - a.z); });
        a.yaw = a.hd = Math.atan2(p.x - a.x, p.z - a.z);
        H.run(50);
        return { P, a, A, f, n: L.n };
      },
      cam(t, u, o) {
        const a = o.a, s = sin(o.A), c = cos(o.A), k = sst(1.2, 2.0, t), d = lerp(11.2, 10.4, u), X = o.P.x + s * d + c * 0.8, Z = o.P.z + c * d - s * 0.8;
        E.cam([X, y(X, Z) + 0.95, Z], [lerp(o.P.x, a.x, 0.25), o.P.y + 0.7, lerp(o.P.z, a.z, 0.25)], 34, { mao: 0.5, near: 0.05, foco: [0.85, lerp(10.8, hyp(a.x - X, a.z - Z), k), lerp(2.5, 1.4, k), 1] });
      },
      nota: (o) => o.a.dp.toFixed(1) + ' estorvos ' + o.n + ' ' + [o.P.x, o.P.z, o.A].map((v) => v.toFixed(1)),
    },
    violeta: {
      T: 3.6, pre: 2,
      monta() { H.hora(22.6); E.clima('limpo'); H.at(-594.2, -208.4, 3.93); limpa(); g.player.ctrl.yaw = 3.93; H.run(60); anda(3.93); H.key('up', 0); return {}; },
      antes(t, dt, O) { g.input.keys.up = t < 1.45; if (t > 1.5 && !O.f) { O.f = 1; g.story.pulse(); } },
      cam(t, u) { E.cam([lerp(-591.9, -592.8, u), y(-592, -206) + lerp(1.3, 1.5, u), lerp(-205.4, -206.5, u)], [-611, y(-610, -224) + lerp(2.4, 3.4, u), -224], 46, { mao: 0.7 }); },
    },
    rosto: {
      T: 2.6, pre: 30,
      monta() { H.hora(20.5); E.clima('limpo'); H.at(522.5, -297, 3.14, 26); ver(false); return { Y: piso() }; },
      cam(t, u, o) { E.cam([lerp(522.0, 522.35, u), o.Y + 1.35, lerp(-297.2, -300.6, u)], [522.5, o.Y + 2.75, -305], 42, { mao: 0.4 }); },
    },
    castelo: {
      T: 2.6, pre: 40,
      monta() { H.hora(22.2); E.clima('limpo'); g.goto(-570, 300, 3.6); ver(false); limpa(); },
      cam(t, u) { E.cam([-571.5, lerp(20.6, 21.4, u), 297.5], [-628.5, lerp(31, 37, u), 206], lerp(46, 30, sst(0, 1.15, u)), { mao: 0.4 }); },
    },
    navio: {
      T: 2.8, pre: 40,
      monta() { H.hora(5.0); E.clima('nevoa'); g.goto(-650, 520, 3.9); ver(false); limpa(); },
      cam(t, u) { E.cam([lerp(-634, -643, u), lerp(1.7, 2.0, u), lerp(537, 527, u)], [lerp(-684, -680, u), 9.5, lerp(492, 487, u)], 46, { mao: 0.7 }); },
    },
    gruta: {
      T: 3.0, pre: 20,
      monta() {
        H.hora(12); E.clima('limpo'); const c = g.caveData.c_violeta, [x, , z] = c.world(1.8, 35.4), [x2, , z2] = c.world(1.6, 48);
        g.goto(x, z, 0, c.floorAt(x, z)); g.caves.sync(x, c.floorAt(x, z), z); H.run(20); H.give('tocha', 1); g.equip.toggle(); H.until(() => g.equip.lit && !g.busy, 300);
        const a = Math.atan2(x2 - x, z2 - z); anda(a); H.run(10);
        return { x, z, y: c.floorAt(x, z), a };
      },
      cam(t, u, o) { const s = sin(o.a), c = cos(o.a), d = lerp(3.0, 3.6, u); E.cam([p.x - s * d + c * 0.9, p.y + lerp(1.2, 1.5, u), p.z - c * d - s * 0.9], [p.x + s * 7, p.y + lerp(2.6, 3.4, u), p.z + c * 7], 62, { mao: 0.7, near: 0.05 }); },
      nota: (o) => [o.x, o.y, o.z, p.x, p.z].map((v) => v.toFixed(1)).join(),
    },
    tocha: {
      T: 3.0, pre: 10,
      monta() {
        H.hora(22.4); E.clima('limpo'); g.weather.s.over = 0; g.weather.s.cloud = -0.35; g.sky.first = true; Object.defineProperty(g.sky.u.uStarK, 'value', { get: () => 0, set() {} }); H.at(-62, 356, 2.6); H.give('tocha', 1); limpa(); H.run(30); g.equip.toggle(); H.until(() => g.equip.lit && !g.busy, 300); H.run(50);
        return { a: g.player.ctrl.yaw, y: p.y };
      },
      antes() { g.weather.s.over = 0; g.weather.s.cloud = -0.35; },
      cam(t, u, o) { const s = sin(o.a), c = cos(o.a), d = lerp(1.98, 1.66, u); E.cam([p.x + s * d + c * 0.55, o.y + 1.12, p.z + c * d - s * 0.55], [p.x, o.y + lerp(1.74, 1.84, u), p.z], 42, { mao: 0.7, near: 0.05, foco: [0.8, d, 1.4, 0.2] }); },
      nota: () => g.equip.lit,
    },
    farolraio: {
      T: 3.4, pre: 50,
      monta() { H.hora(21); E.clima('tempestade'); g.goto(-460, 830, 3.9); ver(false); limpa(); g.weather.bolt = 60; return { a: rumo(-454, 839, -502, 768) }; },
      antes(t, dt, O) { if (t > 0.8 && !O.f) { O.f = 1; raio(760, O.a - 0.17); } if (t > 2.35 && !O.b) { O.b = 1; raio(620, O.a - 0.03); } },
      cam(t, u) { E.cam([lerp(-452, -457, u), lerp(6.6, 7.4, u), lerp(842, 836, u)], [-504, lerp(31, 33, u), 768], 43, { mao: 0.9 }); },
    },
    // ---- Montagem final ----
    corre: {
      T: 1.8, pre: 10,
      monta() {
        H.hora(18.55); E.clima('tempestade'); g.weather.bolt = 60; const L = palco(-600, 215, 4, 0.5, 17, 1.5, Math.PI), P = L.P;
        H.at(P.x, P.z, L.A); limpa(); anda(L.A, 1); H.run(20); return { A: L.A, n: L.n };
      },
      antes(t, dt, O) { g.surv.st = 100; if (t > 0.42 && !O.f) { O.f = 1; raio(640, Math.atan2(-cos(O.A), -sin(O.A)) + 0.2); } },
      cam(t, u, o) { const s = sin(o.A), c = cos(o.A), d = lerp(3.4, 2.5, u); E.cam([p.x + s * d + c * 0.6, p.y + 0.75, p.z + c * d - s * 0.6], [p.x - s * 0.5, p.y + 1.3, p.z - c * 0.5], 50, { mao: 2.2, near: 0.05 }); },
      nota: (o) => o.n,
    },
    bote: {
      // Primeira pessoa de verdade: é a câmera do jogador
      T: 1.7, pre: 6,
      monta() {
        const L = palco(-600, 215, 4, 1, 11, 1.1, 0.4), { P, A } = L; H.hora(16.2); E.clima('limpo'); H.at(P.x, P.z, A); H.give('lancaF', 1); g.player.cam.first = true; H.run(30);
        const a = H.traz('onca', 8.2, A, { sozinho: 1 });
        ator(a, () => {
          const d = hyp(p.x - a.x, p.z - a.z);
          if (a.st === 'pounce') return;
          a.hd = Math.atan2(p.x - a.x, p.z - a.z);
          if (E.O.foi) { a.want = 0; return; }
          a.st = 'close'; Object.assign(a, { back: 0.8, low: 0.2, jaw: 0.6 }); a.want = a.D.run * 0.85;
          if (d < 5.8 && E.t > 0.05) { E.O.foi = 1; a.pounce(); }
        });
        a.yaw = a.hd = A + Math.PI;
        return { P, a, n: L.n };
      },
      antes(t, dt, o) { H.face(o.a.x, o.a.z); const d = Math.max(1.2, o.a.dp), al = Math.atan2(o.a.yy + 0.95 + (o.a.air || 0) - (p.y + 1.62), d); o.k = Math.max(o.k ?? -1, al); g.player.cam.pitch = o.k * 0.9; },
      vel: (t) => lerp(1, 0.34, sst(0.35, 0.6, t)),
      nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1) + ' estorvos ' + o.n,
    },
    bote2: {
      // De lado e rente ao chão: o salto inteiro em câmera lenta
      T: 1.8, pre: 6,
      monta() {
        const L = palco(-600, 215, 5, -5, 7, 2.2, 0.4), { P, A } = L; H.hora(16.8); E.clima('limpo'); H.at(P.x, P.z, A); limpa(); H.give('lancaF', 1); H.run(30);
        const a = H.traz('onca', 8.6, A, { sozinho: 1 });
        ator(a, () => {
          const d = hyp(p.x - a.x, p.z - a.z);
          if (a.st === 'pounce') return;
          a.hd = Math.atan2(p.x - a.x, p.z - a.z);
          if (E.O.foi) { a.want = 0; return; }
          a.st = 'close'; Object.assign(a, { back: 0.8, low: 0.2, jaw: 0.6 }); a.want = a.D.run * 0.85;
          if (d < 5.8 && E.t > 0.05) { E.O.foi = 1; a.pounce(); }
        });
        a.yaw = a.hd = A + Math.PI;
        return { P, a, A, n: L.n };
      },
      antes(t, dt, o) { H.face(o.a.x, o.a.z); },
      cam(t, u, o) { const s = sin(o.A), c = cos(o.A), m = lerp(3.4, 2.0, sst(0, 1.2, t)); E.cam([o.P.x + s * (m + 0.6) + c * 3.3, o.P.y + 0.42, o.P.z + c * (m + 0.6) - s * 3.3], [o.P.x + s * m, o.P.y + 0.95, o.P.z + c * m], 52, { mao: 1.2, near: 0.05 }); },
      vel: (t) => lerp(1, 0.3, sst(0.3, 0.55, t)),
      nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1) + ' estorvos ' + o.n,
    },
    rosna: {
      T: 1.3, pre: 10,
      monta() {
        const L = palco(-600, 215, 4, 0.5, 6, 1.0, 0.4), { P, A } = L; H.hora(17.6); E.clima('limpo'); H.at(P.x, P.z, A); ver(false);
        const a = H.traz('onca', 3.4, A, { sozinho: 1 });
        ator(a, () => { a.st = 'growl'; Object.assign(a, { low: 0.6, back: 1, jaw: lerp(0.15, 1, sst(0.15, 0.5, E.t)), tail: 0.2 }); a.want = 0; a.hd = Math.atan2(p.x - a.x, p.z - a.z); });
        a.yaw = a.hd = A + Math.PI;
        H.run(50);
        return { P, a, A };
      },
      cam(t, u, o) { const a = o.a, s = sin(o.A), c = cos(o.A), d = lerp(1.65, 1.95, u); E.cam([o.P.x + s * d + c * 0.42, o.P.y + 0.52, o.P.z + c * d - s * 0.42], [a.x - s * 0.55, a.yy + 0.62, a.z - c * 0.55], 36, { mao: 1.2, near: 0.05, foco: [0.7, 1.25, 1.1, 0.2] }); },
      nota: (o) => o.a.dp.toFixed(1),
    },
    javali: {
      T: 1.6, pre: 6,
      monta() {
        const P = H.plano(-600, 215, 11); H.hora(17.2); E.clima('limpo'); H.at(P.x, P.z, Math.PI / 2); H.give('lancaF', 1); H.run(20);
        const a = H.traz('javali', 8.5, Math.PI / 2, { sozinho: 1 });
        ator(a, () => { a.hd = Math.atan2(p.x - a.x, p.z - a.z); if (a.st !== 'charge') a.charge(); a.want = a.D.run; if (a.dp < 1.7) { a.want = 0; a.v = Math.min(a.v, 1); } });
        a.yaw = a.hd = -Math.PI / 2;
        return { P, a };
      },
      antes(t, dt, o) { H.face(o.a.x, o.a.z); if (t > 0.34 && !o.g) { o.g = 1; H.key('attack', 1); } if (o.g && t > 0.9) H.key('attack', 0); },
      cam(t, u, o) { const X = lerp(p.x, o.a.x, 0.42); E.cam([X, y(X, p.z + 4.2) + 0.55, p.z + 4.2], [X, p.y + 0.85, p.z], 54, { mao: 1.5, near: 0.05 }); },
      nota: (o) => o.a.st + ' ' + o.a.dp.toFixed(1),
    },
    erupcao: {
      T: 2.0, pre: 30,
      monta() { H.hora(20.6); E.clima('limpo'); g.weather.s.cloud = -0.35; g.sky.first = true; g.goto(310, -400, 2.7); ver(false); limpa(); H.run(10); g.eruption.blast(1); H.run(18); },
      antes() { g.weather.s.cloud = -0.35; },
      cam(t, u) { const k = 1 - sst(0.0, 1.5, t); E.cam([310, 62, lerp(-400, -405, u)], [421, lerp(203, 209, u), -673], 40, { mao: 0.7 + 3.4 * k }); },
    },
    nevasca: {
      T: 1.8, pre: 20,
      monta() {
        H.hora(15.6); E.clima('tempestade'); g.weather.bolt = 60;
        // O pedaço de neve mais plano e aberto da serra, com o caminho livre pela frente
        let m = null; const w = g.world, bom = (x, z, A) => { let n = 0; for (let d = -7; d <= 7; d += 1) { const X = x + sin(A) * d, Z = z + cos(A) * d; n += Math.abs(y(X, Z) - y(x, z)) * 1.5; V.treesNear(X, Z, 2.2, () => (n += 4)); V.rocksNear(X, Z, 1.8, () => (n += 4)); } return n; };
        for (let x = -440; x <= 20; x += 12) for (let z = -720; z <= -440; z += 12) {
          if (w.waterLevel(x, z) > y(x, z) - 0.5 || y(x, z) < 21) continue;
          const e = Math.abs(y(x + 6, z) - y(x, z)) + Math.abs(y(x - 6, z) - y(x, z)) + Math.abs(y(x, z + 6) - y(x, z)) + Math.abs(y(x, z - 6) - y(x, z)); if (e > 3) continue;
          for (let k = 0; k < 8; k++) { const A = k * 0.785, n = bom(x, z, A) - Math.min(8, y(x, z) * 0.12); if (!m || n < m.n) m = { n, x, z, A }; }
        }
        H.at(m.x, m.z, m.A); limpa(); anda(m.A); H.run(170); H.at(m.x - sin(m.A) * 4, m.z - cos(m.A) * 4, m.A); anda(m.A); H.run(24); E.clima('tempestade'); return m;
      },
      cam(t, u, o) { const s = sin(o.A), c = cos(o.A), d = lerp(3.1, 2.4, u); E.cam([p.x + s * d + c * 0.7, p.y + 1.15, p.z + c * d - s * 0.7], [p.x, p.y + 1.35, p.z], 46, { mao: 1.5, near: 0.05 }); },
      nota: (o) => [g.weather.snow, g.weather.rain, o.n, o.x, o.z, o.A].map((v) => +v.toFixed(2)),
    },
    morcegos: {
      T: 1.6, pre: 6,
      monta() {
        H.hora(12); E.clima('limpo'); const c = g.caveData.c_violeta, L = g.caves.life, [x, , z] = c.world(1.2, 46.5);
        g.goto(x, z, 0, c.floorAt(x, z)); g.caves.sync(x, c.floorAt(x, z), z); H.run(20); H.give('tocha', 1); g.equip.toggle(); H.until(() => g.equip.lit && !g.busy, 300);
        const [bx, , bz] = c.world(4.6, 49.5), [X, , Z] = c.world(-2, 48); H.face(bx, bz); H.run(20);
        return { n: L.bats.length, X, Z, Y: c.floorAt(X, Z), bx, bz, L };
      },
      // O bando estava no teto; sai de trás dele e passa rente à câmera
      antes(t, dt, o) {
        const dx = o.X - p.x, dz = o.Z - p.z, d = hyp(dx, dz), fx = dx / d, fz = dz / d;
        o.L.bats.forEach((b, i) => {
          if (!o.v) {
            const k = -1.0 - (i / 15) * 5.2, l = ((i * 7) % 15) / 15 * 4.4 - 1.5;
            Object.assign(b, { st: 'susto', t: 0, T: 20, fold: 0, amp: 1, x: p.x + fx * k + fz * l, z: p.z + fz * k - fx * l, y: p.y + 1.55 + ((i * 11) % 15) / 15 * 1.3 });
            b.w = [fx * 5.4 + fz * (Math.random() - 0.5) * 1.8, 0.25 + Math.random() * 0.35, fz * 5.4 - fx * (Math.random() - 0.5) * 1.8, Math.random() * 6];
          }
          if (t < 1.35) { b.vx = b.w[0]; b.vz = b.w[2]; b.vy = b.w[1] + 0.9 * Math.sin(t * 9 + b.w[3]); b.yaw = Math.atan2(b.vx, b.vz); }
        });
        o.v = 1;
      },
      cam(t, u, o) { E.cam([o.X, o.Y + 0.95, o.Z], [lerp(p.x, o.bx, 0.12), p.y + lerp(1.75, 1.95, u), lerp(p.z, o.bz, 0.12)], 58, { mao: 1.4, near: 0.05 }); },
      nota: (o) => o.n + ' ' + o.L.bats.map((b) => b.st + (hyp(b.x - o.X, b.z - o.Z)).toFixed(1)).join(),
    },
    veados: {
      T: 2.5, pre: 10,
      monta() {
        H.hora(7.3); E.clima('limpo'); const L = palco(-560, 230, 5, 3, 14, 1.6, 0.6), { P, A } = L; H.at(P.x, P.z, A); ver(false);
        // Passam atravessados diante da câmera, a seis metros
        const a = H.traz('veado', 14, A), l = a.grp.l, s = sin(A), c = cos(A), R = A - Math.PI / 2; H.run(4);
        l.forEach((m, i) => { const f = 6 + ((i * 7) % 5) * 0.8, b = 7.5 + i * 1.7; m.x = P.x + s * f + c * b; m.z = P.z + c * f - s * b; m.yaw = m.hd = R; ator(m, () => { m.st = 'flee'; m.want = m.D.run * (0.84 + 0.05 * (i % 3)); m.hd = R + 0.08 * Math.sin(i * 2.4 + E.t * 2); }); });
        return { P, A, l, n: L.n };
      },
      cam(t, u, o) { const s = sin(o.A), c = cos(o.A), b = lerp(3.8, -4.6, sst(0.0, 2.2, t)); E.cam([o.P.x, o.P.y + 1.15, o.P.z], [o.P.x + s * 7 + c * b, o.P.y + 1.0, o.P.z + c * 7 - s * b], 40, { mao: 0.8, near: 0.05 }); },
      nota: (o) => o.l.length + ' estorvos ' + o.n,
    },
    picareta: {
      T: 1.6, pre: 0,
      monta() {
        H.hora(22.6); E.clima('limpo'); H.at(-599, -213, 0); limpa();
        let b = null, bd = 1e9; const n = {};
        V.rocksNear(-599, -213, 120, (i) => { const id = __RK(V.rk[i]).id, d = hyp(V.rx[i] + 599, V.rz[i] + 213); n[id] = (n[id] || 0) + 1; if (!V.rst[i] && /crist/.test(id) && V.rs[i] > 0.7 && d < bd && g.world.slopeAt(V.rx[i], V.rz[i]) < 0.3) { b = i; bd = d; } });
        const r = __RK(V.rk[b]), R = r.r * V.rs[b], L = livre({ x: V.rx[b], z: V.rz[b], y: y(V.rx[b], V.rz[b]) }, R + 0.5, R + 3.5, 0.6), A = L.A;
        H.at(V.rx[b] + sin(A) * (R + 0.85), V.rz[b] + cos(A) * (R + 0.85), A + Math.PI); H.give('picaretaF', 1); H.face(V.rx[b], V.rz[b]); H.run(20); H.pop(); H.key('attack', 1);
        let k = 0; H.until(() => { g.surv.st = 100; if (H.pop().some((e) => e[0] === 'mine')) k++; return k >= 2; }, 900); E.pre(14);
        return { b, n, k, A, R, x: V.rx[b], z: V.rz[b] };
      },
      antes() { g.surv.st = 100; },
      cam(t, u, o) { const s = sin(o.A), c = cos(o.A), D = o.R + 0.5; E.cam([o.x + s * D + c * lerp(2.3, 2.1, u), p.y + 0.95, o.z + c * D - s * lerp(2.3, 2.1, u)], [o.x + s * (D - 0.1), p.y + 1.0, o.z + c * (D - 0.1)], 52, { mao: 1.2, near: 0.05 }); },
      nota: (o) => ({ n: o.n, k: o.k, b: o.b }),
    },
    colheita: {
      T: 1.8, pre: 6,
      monta() {
        const P = H.plano(-600, 215, 8); H.hora(7.2); E.clima('limpo'); H.at(P.x, P.z, 0); limpa(); g.wild.active.length = 0;
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.farm.till({ x: P.x - 2.6 + i * 1.35, z: P.z + 1.5 + j * 1.35, y: y(P.x - 2.6 + i * 1.35, P.z + 1.5 + j * 1.35) }); }
        const K = ['milho', 'repolho', 'pimenta', 'roseta'];
        g.farm.plots.forEach((q, i) => { g.farm.sow?.(q, null); q.k = K[Math.floor(i / 3) % 4]; q.g = 1; q.wet = 0.9; });
        g.farm.update(1 / 60, 0.01); H.run(20);
        return { P, n: g.farm.plots.length, q: g.farm.plots[0] };
      },
      cam(t, u, o) { const P = o.P; E.cam([P.x - lerp(3.6, 2.9, u), P.y + 0.9, P.z - 0.9], [P.x + 0.6, P.y + 0.9, P.z + 2.6], 50, { mao: 0.6 }); },
      nota: (o) => o.n + ' ' + JSON.stringify(o.q).slice(0, 200),
    },
    clarao: {
      T: 3.4, pre: 40,
      monta() { H.hora(20.8); E.clima('limpo'); g.goto(-70, 352, Math.PI); ver(false); limpa(); },
      antes(t) { if (t > 0.9 && !E.O.a) { E.O.a = 1; g.story.pulse(); } },
      cam(t, u) { E.cam([lerp(-260, -230, u), lerp(330, 350, u), lerp(900, 860, u)], [-240, 40, 60], 46, { mao: 0.3 }); },
    },
    diario: {
      T: 2.2, pre: 30,
      monta() { H.hora(6.7); E.clima('nevoa'); g.goto(-30, 176, 0); ver(false); limpa(); const n = g.pois.papers.find((q) => q.id === 'irene1'); return { x: n.x, y: n.y, z: n.z }; },
      cam(t, u, o) { E.cam([o.x + lerp(0.95, 0.62, u), o.y + lerp(0.42, 0.36, u), o.z + lerp(0.72, 0.5, u)], [o.x, o.y + 0.02, o.z], 38, { mao: 0.5, near: 0.03, foco: [0.9, lerp(1.15, 0.85, u), 0.5, 0.1] }); },
      nota: (o) => [o.x, o.y, o.z],
    },
    fim: {
      // Mar parado, ilha ao longe. No último instante, alguém acende o farol e o facho vem na nossa direção
      T: 9, pre: 40,
      monta() { H.hora(22.4); E.clima('limpo'); g.weather.s.cloud = -0.35; g.sky.first = true; g.goto(-430, 800, 0); ver(false); limpa(); },
      antes(t) { g.weather.s.cloud = -0.35; const s = g.story; if (t > 5.6) { s.on = true; s.k = Math.max(s.k, sst(5.6, 6.1, t)); } s.a = Math.atan2(g.camera.position.x + 502.5, g.camera.position.z - 768.8) - 0.62 * (8.55 - t); },
      depois() { g.story.beams.forEach((b) => { b.userData.u.uK.value *= 0.3; }); },
      cam(t, u) { E.cam([lerp(-424, -418, u), lerp(2.6, 3.0, u), lerp(1092, 1078, u)], [lerp(-287, -283, u), lerp(118, 121, u), 0], 37, { mao: 0.3 }); },
      nota: () => g.story.k,
    },
  });
  Object.assign(E.k, { ator, palco, livre, raio, rumo, conta });
})();
