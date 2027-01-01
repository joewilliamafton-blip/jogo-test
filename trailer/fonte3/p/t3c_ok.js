// Trailer 3: caça e defesa, tudo em primeira pessoa e com os controles de verdade
(() => {
  const { g, lerp, sst } = E, { ator, limpa, ver, roca } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  const eu = (f) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; g.focus = null; g.focusPull = null; };
  const fp = (yaw, pitch, f) => { eu(f); g.surv.st = 100; C.yaw = yaw; C.pitch = pitch; };
  const rumo = (a) => Math.atan2(a.x - p.x, a.z - p.z);
  const alto = (a, k = 0.6) => { const c = g.camera.position; return Math.atan2(a.yy + a.D.h * a.scale * k - c.y, Math.max(0.6, hyp(a.x - c.x, a.z - c.z))); };
  // Parado até alguém encostar nele; daí em diante quem manda é o jogo
  const quieto = (m, o = {}) => { const h = m.hp; let v = 1; return ator(m, () => { if (!v || m.st === 'dead' || m.hp < h) { v = 0; delete m.think; return; } m.want = 0; m.st = 'idle'; Object.assign(m, o); }); };
  const lista = () => E.log.filter((e) => /hit|hurt|die|animal|blocked|evade|arrow|dodge|swing/i.test(e[1])).map((e) => e[1] + '@' + e[0]).join(' ');
  // Lugares abertos e claros, achados com o olheiro
  const LUG3 = { lago: [-413, 143, -PI / 2], ipes: [-413, 143, PI], rio: [-480, 235, PI], castelo: [-535, 215, -PI / 2] };
  const poe = (k, h, item, arr = 12) => { const [x, z, A] = LUG3[k]; H.hora(h); E.clima('limpo'); H.at(x, z, A); limpa(); H.run(4); H.draw(3); for (let i = 0; i < arr; i += 2) roca(x + sin(A) * i, z + cos(A) * i, 3.2); g.inv.s.fill(null); if (item) H.give(item, 1); g.input.lastTouch = false; C.yaw = A + PI; C.pitch = -0.08; return A; };
  void ver;

  // ---- De lança: agachado até a distância do golpe ----
  PL.cLanca = {
    T: 2.0, pre: 0,
    monta() {
      const A = poe('lago', 9.2, 'lancaF'), a = H.traz('veado', 4.9, A, { sozinho: true }); a.scale = 1.08; a.yaw = a.hd = A + 1.2; a.hp = 18; quieto(a, { graze: 1, chew: true, alert: 0 });
      H.key('crouch', 1); eu(50); C.pitch = -0.12; H.run(40); H.pop(); return { a, A };
    },
    antes(t, dt, o) {
      const a = o.a, d = hyp(a.x - p.x, a.z - p.z); H.key('up', t < 1.25 && d > 2.55 ? 1 : 0); if (t > 0.98 && a.st !== 'dead') { a.graze = 0; a.alert = 1; }
      if (t > 1.05 && !o.g) { o.g = 1; H.key('attack', 1); } if (t > 1.1) H.key('attack', 0);
      if (a.st !== 'dead') o.y = rumo(a) + PI; o.p = lerp(o.p ?? -0.10, alto(a, a.st === 'dead' ? 0.25 : 0.62), 0.10); fp(o.y + 0.010 * sin(t * 5), o.p + 0.008 * sin(t * 7), 50);
    },
    nota: (o) => [o.a.st, o.a.hp.toFixed(0), o.a.dp.toFixed(1), lista()].join(' '),
  };
  // ---- De machado: golpe carregado ----
  PL.cMachado = {
    T: 1.5, pre: 0,
    monta() {
      const A = poe('ipes', 9.0, 'machadoE'), a = H.traz('javali', 2.2, A, { sozinho: true }); a.scale = 1.15; a.yaw = a.hd = A + PI - 0.7; quieto(a, { alert: 1, back: 1, head: 0.2 });
      eu(60); C.pitch = -0.3; H.run(20); H.key('attack', 1); H.run(44); H.pop(); return { a };
    },
    antes(t, dt, o) { const a = o.a; if (t > 0.25 && !o.g) { o.g = 1; H.key('attack', 0); } if (a.st !== 'dead') o.y = rumo(a) + PI; o.p = lerp(o.p ?? alto(a, 0.8), alto(a, 0.65), 0.2); fp(o.y, o.p, 60); },
    nota: (o) => [o.a.st, o.a.hp.toFixed(0), lista()].join(' '),
  };
  // ---- Arco: a caçada inteira pelos olhos de quem atira ----
  const gesto = (t, o, t0, t1) => { if (t > t0 && !o.g1) { o.g1 = 1; H.key('attack', 1); } if (t > t1 && !o.g2) { o.g2 = 1; H.key('attack', 0); } };
  const alvo = (d, A) => { const a = H.traz('veado', d, A, { sozinho: true, macho: true }); a.scale = 1.08; a.yaw = a.hd = A + PI / 2; quieto(a, { graze: 0, alert: 0.3 }); return a; };
  PL.cArco = {
    T: 5.4, pre: 0, vel: (t) => (t > 3.72 && t < 4.5 ? 0.4 : 1),
    monta() { const A = poe('rio', 9.3, null, 14); H.give('flecha', 9, false); H.give('arco', 1); eu(60); const a = alvo(9.6, A); H.run(50); H.pop(); return { a, A }; },
    antes(t, dt, o) {
      const a = o.a, k = sst(1.3, 3.0, t), v = sst(4.0, 4.8, t); g.surv.st = 100; gesto(t, o, 0.15, 3.68); eu(lerp(lerp(60, 36, k), 44, v));
      if (a.st !== 'dead' || o.y === undefined) { o.y = rumo(a) + PI; o.p = alto(a, 0.66); }
      C.yaw = o.y + 0.07 * (1 - sst(1.6, 3.1, t)) + 0.0035 * sin(t * 4.1); C.pitch = o.p - 0.05 * (1 - sst(1.5, 2.9, t)) + 0.004 * sin(t * 5.3) - 0.02 * v; E.log.push([+t.toFixed(3), 'forca', g.bow.st === 'puxa' ? +g.bow.forca.toFixed(3) : -1]);
    },
    nota: (o) => [o.a.st, o.a.hp.toFixed(0), g.bow.presas.length, lista()].join(' '),
  };
  // Arranca a flecha do tronco e guarda
  PL.cTira = {
    T: 1.7, pre: 0,
    monta() {
      poe('rio', 9.3, null, 3); H.give('flecha', 4, false); H.give('arco', 1); H.at(-600, 215, 0); const T = H.tronco(5); H.at(T.x, T.z, T.a); limpa(); eu(60); H.run(20); H.atira(120, () => H.mira(T.X, T.y + 0.25, T.Z)); H.run(40); const e = g.bow.presas[0].m.matrix.elements, d = 1.0, X = e[12], Z = e[14];
      H.at(X - sin(T.a) * d, Z - cos(T.a) * d, T.a); limpa(); H.face(X, Z); eu(60); C.pitch = Math.atan2(e[13] - p.y - 1.6, d); H.run(30); H.pop(); return { X, Y: e[13], Z, n: g.bow.n };
    },
    antes(t, dt, o) { const c = g.camera.position; fp(Math.atan2(o.X - p.x, o.Z - p.z) + PI + 0.02 * sin(t * 2), Math.atan2(o.Y - 0.10 - c.y, hyp(o.X - p.x, o.Z - p.z)), 60); H.key('interact', t > 0.3 && t < 0.36 ? 1 : 0); },
    nota: (o) => [o.n, g.bow.n, g.bow.presas.length, lista()].join(' '),
  };

  // ---- Defesa: javali investindo ----
  const investe = (d, A) => { const a = H.traz('javali', d, A, { sozinho: true }); a.scale = 1.18; a.yaw = a.hd = A + PI; quieto(a, { back: 1, head: 0.24, alert: 1, act: { k: 'paw', t: 0 } }); return a; };
  const vem = (a) => { a.act = null; delete a.think; g.wild.blind = false; a.charge(); };
  // Ele vem, a guarda sobe na hora certa, o choque e a faísca; na mesma tomada
  PL.dApara = {
    T: 4.4, pre: 0, vel: (t) => { const b = E.O?.b; return b ? lerp(1, 0.28, sst(b + 0.02, b + 0.08, t) * (1 - sst(b + 0.75, b + 0.95, t))) : 1; },
    monta() { const A = poe('castelo', 9.2, 'machadoF', 15), a = investe(11, A); eu(44); C.pitch = -0.1; H.run(40); H.pop(); return { a, A }; },
    antes(t, dt, o) {
      const a = o.a; if (t > 0.95 && !o.c) { o.c = 1; vem(a); }
      if (o.c && !o.b && a.dp < 3.1) { o.b = t; g.combat.rest = 9; H.key('block', 1); } if (o.b && t > o.b + 1.3) H.key('block', 0);
      o.y = rumo(a) + PI; o.p = lerp(o.p ?? -0.08, alto(a, 0.55), 0.15); fp(o.y, o.p, lerp(44, 60, sst(1.3, 2.5, t)));
    },
    nota: (o) => [o.a.st, 'guarda', o.b?.toFixed(2), lista()].join(' '),
  };
  // Esquiva para o lado, vira e devolve com o machado
  PL.dEsquiva = {
    T: 3.6, pre: 0,
    monta() { const A = poe('castelo', 9.2, 'machadoF', 15), a = investe(9, A); eu(60); C.pitch = -0.1; H.run(40); H.pop(); vem(a); H.run(24); return { a, A }; },
    antes(t, dt, o) {
      const a = o.a, r = rumo(a) + PI; if (!o.e && a.dp < 2.9) { o.e = t; H.key('left', 1); H.tap('dodge'); } if (o.e && t > o.e + 0.3) H.key('left', 0);
      o.r = o.r === undefined ? C.roll : o.r; const k = o.e ? sst(o.e + 0.12, o.e + 0.75, t) : 1; o.y ??= r; let e = r - o.y; while (e > PI) e -= 2 * PI; while (e < -PI) e += 2 * PI; o.y += e * (o.e && k < 1 ? 0.10 : 0.22);
      if (o.e && !o.g && t > o.e + 0.72) { o.g = t; H.key('attack', 1); } if (o.g && t > o.g + 0.05) H.key('attack', 0);
      if (o.g && a.st === 'charge') { a.pt = 2; }
      o.p = lerp(o.p ?? -0.1, alto(a, 0.6), 0.15); fp(o.y, o.p, 60);
    },
    nota: (o) => [o.a.st, o.a.hp.toFixed(0), 'esq', o.e?.toFixed(2), 'golpe', o.g?.toFixed(2), o.a.dp.toFixed(1), lista()].join(' '),
  };
  // ---- Onça: só os olhos no escuro, depois a luz da tocha, depois o bote ----
  PL.oOnca = {
    T: 3.8, pre: 0,
    monta() {
      H.hora(23.2); E.clima('limpo'); const P = H.plano(-600, -238, 5), A = 0; H.at(P.x, P.z, A); limpa(); H.run(4); H.draw(3); for (let i = 0; i < 9; i += 2) roca(P.x, P.z + i, 2.4); g.inv.s.fill(null); H.give('tocha', 1); g.input.lastTouch = false; eu(56); C.yaw = A + PI; C.pitch = -0.06; H.run(40);
      const a = H.traz('onca', 8.6, A, { sozinho: 1 }); a.yaw = a.hd = A + PI; a.scale = 1.1;
      ator(a, () => {
        const t = E.t, d = hyp(p.x - a.x, p.z - a.z); if (a.st === 'pounce') return; a.hd = Math.atan2(p.x - a.x, p.z - a.z); if (E.O?.foi) { a.want = 0; return; }
        a.st = t > 1.9 ? 'growl' : 'stalk'; Object.assign(a, { low: 1 - 0.4 * sst(1.7, 2.2, t), back: lerp(0.35, 1, sst(1.8, 2.2, t)), tail: 0.2, jaw: sst(2.0, 2.3, t) * (0.75 + 0.25 * sin(t * 9)) }); a.want = t > 0.5 && d > 3.9 && t < 2.2 ? 3.0 : 0;
        if (t > 3.0) { E.O.foi = 1; a.jaw = 1; a.pounce(); a.hitP = true; }
      });
      H.run(30); H.pop(); return { a, A };
    },
    antes(t, dt, o) { const a = o.a, c = g.camera.position, alt = a.yy + 0.62 * a.scale + (a.air || 0); o.p = lerp(o.p ?? -0.05, Math.atan2(alt - c.y, Math.max(0.9, hyp(a.x - c.x, a.z - c.z))), t > 3 ? 0.35 : 0.12); g.surv.hp = 100; g.god = true; fp(rumo(a) + PI + 0.012 * sin(t * 3.1), o.p + 0.010 * sin(t * 4.3), lerp(56, 46, sst(0, 2.4, t))); },
    nota: (o) => [o.a.st, o.a.dp.toFixed(1), lista()].join(' '),
  };
  E.k.poe3 = poe; E.k.fp3 = fp; E.k.eu3 = eu; E.k.rumo3 = rumo; E.k.alto3 = alto; E.k.quieto3 = quieto; E.k.lista3 = lista; E.k.LUG3 = LUG3;
})();
