// Trailer 3: gente, foto de 1978, chefe, quatro jogadores, farol e a animação nova do arco vista de fora
(() => {
  const { g, lerp, clamp, sst, ease, y } = E, { limpa, ver, roca, voo } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, K = window.__KIT;
  const I4 = g.camera.matrix.clone().identity(), V3 = g.camera.position.constructor, quem = 'davi' + (g.quality ? 0 : 1);
  const pessoa = (o, x, z, yaw, pose) => { const a = new __PP.People(g, quem).actor(o), c = a.c; a.an.w = g.world; c.pos.set(x, y(x, z), z); c.view.copy(c.pos); c.yaw = c.viewYaw = yaw; c.grounded = true; a.an.plant(c, true); if (pose) a.an.setPose(pose); a.p0 = [x, z]; return a; };
  const cena = (h, x, z, clima = 'limpo') => { H.hora(h); E.clima(clima); g.goto(x, z, 0); ver(false); limpa(); };
  const tela = (v) => { const q = new V3(...v).project(g.camera); return [Math.round((q.x * 0.5 + 0.5) * 1920), Math.round((0.5 - q.y * 0.5) * 1080)]; };
  // Roupas de 1978 e dos outros jogadores
  const IRENE = { pele: 0x9a6440, cabelo: 0x2a1c14, jaqueta: 0x8a7a55, camisa: 0xd8cfb4, calca: 0x5a4a34, couro: 0x3a281a, estilo: 'coque', fino: true };
  const NOEMI = { pele: 0xd6a27c, cabelo: 0x6e3f22, jaqueta: 0x4d6550, camisa: 0xc9b48a, calca: 0x6b5a40, couro: 0x4a3222, estilo: 'longo', fino: true };
  const CAETANO = { pele: 0xb9794f, cabelo: 0x2b211a, jaqueta: 0x6e4b32, camisa: 0xb7ae96, calca: 0x4a4438, couro: 0x32241a, estilo: 'curto', barba: true, mochila: true };
  const REPOUSO = { hip: [0.955, 0, 0], sp: [1, 0, 0], legs: { L: [0.11, 0.02, 9, 0], R: [-0.11, 0, -9, 0] }, knee: [0, 0.1, 1], hands: { R: [-0.13, -0.50, 0.06, 0.1, -1, 0.1, -1, 0, 0.1], L: [0.13, -0.50, 0.06, -0.1, -1, 0.1, 1, 0, 0.1] } };
  void REPOUSO;

  // ---- A foto dos três, no acampamento-base. Quadro 0: os três. Quadro 1: só as duas ----
  PL.foto78 = {
    T: 2 / 24, pre: 40,
    monta() {
      cena(9.0, -24, 181); const c = [-20.4, 183.6], d = [-0.776, -0.631], r = [d[1], -d[0]], P = (f, l) => [c[0] + d[0] * f + r[0] * l, c[1] + d[1] * f + r[1] * l], Y = Math.atan2(-d[0], -d[1]);
      roca(...P(2, 0), 2.6); roca(...P(4.4, 0), 2.8);
      const a = [pessoa(IRENE, ...P(3.9, -0.66), Y + 0.10), pessoa(NOEMI, ...P(4.05, 0.02), Y), pessoa(CAETANO, ...P(3.85, 0.72), Y - 0.12)];
      return { a, c, d, P, Y };
    },
    antes(t, dt, o) { o.a.forEach((a, i) => { a.look = [[0.05, 0.02], [0, 0.0], [-0.04, 0.03]][i]; a.update(dt, I4); a.mesh.visible = i < 2 || t <= 1.01 / 24; }); },
    cam(t, u, o) { const Y = y(...o.c); E.cam([o.c[0], Y + 1.50, o.c[1]], [o.c[0] + o.d[0] * 4, Y + 1.12, o.c[1] + o.d[1] * 4], 38, { mao: 0, foco: [0.55, 3.9, 1.6, 0.3] }); },
    nota: (o) => o.a.map((a) => a.c.pos.y.toFixed(2) + '/' + tela([a.c.pos.x, a.c.pos.y + 1.6, a.c.pos.z])),
  };
  // ---- O retrato do Ethan: na poltrona, luz da janela ----
  PL.retrato = voo(3.2, 3.2, (c, t, P, pt) => {
    const u = t / 3.2, m = P.davi.mesh.matrix.elements, h = P.davi.an.head, w = [m[0] * h.x + m[4] * h.y + m[8] * h.z + m[12], m[1] * h.x + m[5] * h.y + m[9] * h.z + m[13], m[2] * h.x + m[6] * h.y + m[10] * h.z + m[14]]; const M = P.G.matrix.elements;
    // eixos do avião no mundo: direita, cima, frente
    const X = [M[0], M[1], M[2]], Yy = [M[4], M[5], M[6]], Z = [M[8], M[9], M[10]], L = (a, b, k) => w.map((v, i) => v + X[i] * a + Yy[i] * b + Z[i] * k), s = -1;
    E.cam(L(s * lerp(0.50, 0.40, u), lerp(0.05, 0.03, u), lerp(0.70, 0.62, u)), L(0, -0.015, 0.03), 30, { mao: 0.35, near: 0.04, foco: [0.9, lerp(0.84, 0.72, u), 0.22, 0.05] });
  });
  // A carta para a mãe, no notebook
  PL.carta = E.k.filme(3.4, 6.2);

  // ---- Arco visto de fora: a animação refeita ----
  const L = [-628, 122], A = PI, S = sin(A), Q = cos(A);
  const fora = () => { C.first = false; C.k1 = 0; g.player.visible = true; };
  const arma = (h, n = 9) => { H.hora(h); E.clima('limpo'); H.at(L[0], L[1], A); limpa(); H.run(4); H.draw(3); roca(L[0], L[1], 7); g.inv.s.fill(null); H.give('flecha', n, false); H.give('arco', 1); g.input.lastTouch = false; C.yaw = A + PI; C.pitch = -0.02; H.run(50); H.pop(); };
  const at = (r, u, f) => [p.x + Q * r + S * f, p.y + u, p.z - S * r + Q * f];
  const gesto = (t, o, t0, t1) => { if (t > t0 && !o.g1) { o.g1 = 1; H.key('attack', 1); } if (t > t1 && !o.g2) { o.g2 = 1; H.key('attack', 0); } };
  const cine = (id, T, t0, t1, cam, o = {}) => { PL[id] = { T, pre: 0, vel: o.vel, monta() { arma(o.h ?? 17.1); fora(); if (o.pux) { H.key('attack', 1); H.run(o.pux); } H.pop(); }, antes(t, dt, q) { fora(); C.yaw = A + PI; C.pitch = 0; g.surv.st = 100; gesto(t, q, t0, t1); }, cam }; };
  cine('cNocka', 1.7, 0.05, 9, (t, u) => E.cam(at(lerp(0.95, 0.75, u), lerp(1.42, 1.50, u), lerp(2.0, 1.75, u)), at(0.02, 1.36, 0.12), 38, { mao: 0.7, near: 0.05, foco: [0.8, 1.9, 0.9, 0.2] }));
  cine('cPuxa', 1.7, 9, 9, (t, u) => { const k = sst(0, 1, u); E.cam(at(lerp(0.52, 0.40, k), 1.60, lerp(1.12, 0.92, k)), at(lerp(0.0, -0.06, k), 1.585, lerp(0.24, 0.12, k)), 34, { mao: 0.5, near: 0.03, foco: [0.9, lerp(0.98, 0.86, k), 0.28, 0.1] }); }, { pux: 34 });
  cine('cSolta', 1.6, 9, 0.35, (t, u) => E.cam(at(lerp(-1.75, -1.60, u), 1.50, lerp(0.75, 0.62, u)), at(0, 1.47, 0.30), 44, { mao: 0.5, near: 0.05, foco: [0.75, 1.7, 0.8, 0.2] }), { pux: 118, vel: (t) => lerp(1, 0.22, sst(0.26, 0.36, t)) });

  // ---- Quatro jogadores em volta do fogo, no fim da tarde ----
  PL.quatro = {
    T: 2.6, pre: 30,
    monta() {
      cena(18.05, -413, 146); const P = H.plano(-413, 140, 4) || { x: -413, z: 140 }; roca(P.x, P.z, 4.2); const f = E.k.fogo(P.x, P.z);
      const R = [[2.45, 1.45, {}], [0.95, 1.75, { pele: 0x8a5a3a, cabelo: 0x1c1512, jaqueta: 0x2f6f8f, camisa: 0xd9d3c0, calca: 0x3a3f4a, estilo: 'longo', fino: true, mochila: true }], [-0.75, 1.7, { pele: 0xd9a884, cabelo: 0xa86a32, jaqueta: 0x4f7d3b, camisa: 0x2a2c30, calca: 0x5b4a36, estilo: 'curto', barba: true, mochila: true }], [-2.2, 1.5, { pele: 0xc58a62, cabelo: 0x3a2418, jaqueta: 0x9b3b3b, camisa: 0xe2dccb, calca: 0x2f3440, estilo: 'coque', fino: true, mochila: true }]];
      const a = R.map(([an, d, o], i) => { const x = P.x + sin(an) * d, z = P.z + cos(an) * d; return pessoa(i ? o : { barba: true, mochila: true }, x, z, Math.atan2(P.x - x, P.z - z), i === 1 || i === 3 ? 'sit' : null); });
      return { P, a, f, Y: y(P.x, P.z) };
    },
    antes(t, dt, o) { o.a.forEach((a, i) => { a.look = [0.12 * sin(t * 1.1 + i * 2), 0.05 + 0.05 * sin(t * 1.7 + i)]; a.update(dt, I4); }); },
    cam(t, u, o) { const P = o.P, an = lerp(2.95, 3.25, u), d = lerp(5.6, 5.0, u); E.cam([P.x + sin(an) * d, o.Y + lerp(1.75, 1.55, u), P.z + cos(an) * d], [P.x, o.Y + 0.95, P.z], 46, { mao: 0.6, foco: [0.4, d, 4, 0.3] }); E.O.k = o.a.map((a) => tela([a.c.pos.x, a.an.head ? a.c.pos.y + (a.an.pose === undefined ? 1.95 : 1.95) : 0, a.c.pos.z])); },
    depois(t, dt, o) { E.log.push([+t.toFixed(3), 'nomes', o.a.map((a) => { const e = a.mesh.matrixWorld.elements, h = a.an.head; return tela([e[0] * h.x + e[4] * h.y + e[8] * h.z + e[12], e[1] * h.x + e[5] * h.y + e[9] * h.z + e[13] + 0.36, e[2] * h.x + e[6] * h.y + e[10] * h.z + e[14]]); })]); },
    nota: (o) => [o.P.x, o.P.z, JSON.stringify(E.log.filter((e) => e[1] === 'nomes').at(-1))].join(' '),
  };

  // ---- O que vem: algo enorme na neblina, revelado pelo raio ----
  const brilho = (c, s, n) => [...Array(n)].map(() => { const G = new K.Geo(); G.set(c, K.LAYER.SMOOTH, 1, 0, 30).ball(s, s, s, 10, 8); const m = new K.Mesh(G.build(), g.itemMat); m.frustumCulled = false; m.matrixAutoUpdate = false; g.scene.add(m); return m; });
  const poeB = (m, P, s = 1) => { m.matrix.makeScale(s, s, s).setPosition(...P); m.matrixWorld.copy(m.matrix); m.visible = s > 0.01; };
  PL.chefe = {
    T: 2.4, pre: 30,
    monta() {
      const o = PL.nevasca.monta(); H.hora(17.6); const an = o.A, D = 27, X = p.x + sin(an) * D, Z = p.z + cos(an) * D, a = H.traz('veado', D, an, { sozinho: true, macho: true }); ver(false);
      a.scale = 8; (a.body || a.b || a.beast)?.reset({ scale: 8, tint: [0.035, 0.03, 0.05], horn: 1 }); a.x = X; a.z = Z; a.yaw = a.hd = an + PI - 0.95; E.k.ator(a, () => { a.st = 'idle'; a.want = 0; Object.assign(a, { graze: 0, alert: 1 }); a.look = [0.4, 0]; }); H.run(10); g.weather.bolt = 60;
      return { a, an, keys: Object.keys(a).filter((k) => typeof a[k] === 'object' && a[k]).join() };
    },
    antes(t, dt, o) { if (t > 0.9 && !o.r) { o.r = 1; g.weather.strike(300, Math.atan2(o.a.z - p.z, o.a.x - p.x), p); } },
    cam(t, u, o) { E.cam([p.x, y(p.x, p.z) + 1.4, p.z], [o.a.x, o.a.yy + 5.6, o.a.z], lerp(44, 39, u), { mao: 0.9 }); },
    nota: (o) => o.keys,
  };
  // Olhos no escuro: acendem um par de cada vez, na altura de gente
  PL.olhos3 = {
    T: 1.9, pre: 30,
    monta() { cena(23.4, -594.2, -208.4, 'nevoa'); const A = 3.93, R = [[0.02, 9, 1.78], [-0.24, 13, 1.9], [0.22, 12, 1.62], [-0.10, 18, 2.1], [0.34, 17, 1.85], [-0.38, 16, 1.7]]; return { A, R, m: R.map(() => brilho([0.62, 0.20, 1], 0.032, 2)) }; },
    antes(t, dt, o) { o.R.forEach(([a, d, h], i) => { const k = sst(0.15 + i * 0.16, 0.22 + i * 0.16, t) * (Math.abs(t - 1.32 - i * 0.05) < 0.05 ? 0.05 : 1), an = o.A + a, X = p.x + sin(an) * d, Z = p.z + cos(an) * d, Y = y(X, Z) + h; o.m[i].forEach((m, j) => { const s = (j ? 1 : -1) * 0.062; poeB(m, [X + cos(an) * s, Y + 0.01 * sin(t * 3 + i), Z - sin(an) * s], k); }); }); },
    cam(t, u, o) { const Y = y(p.x, p.z); E.cam([p.x, Y + 1.6, p.z], [p.x + sin(o.A) * 10, Y + 1.9, p.z + cos(o.A) * 10], lerp(40, 35, u), { mao: 0.8 }); },
  };

  // ---- Ethan diante do farol apagado ----
  PL.costa = {
    T: 3.4, pre: 40,
    monta() { cena(20.6, -510.5, 806); g.weather.s.cloud = -0.2; const Yw = Math.atan2(-502.5 + 510.5, 768.8 - 806), a = pessoa({ barba: true, mochila: true }, -510.5, 806, Yw); return { a, Yw }; },
    antes(t, dt, o) { o.a.look = [0, 0.32]; o.a.update(dt, I4); },
    cam(t, u, o) { const s = sin(o.Yw), c = cos(o.Yw), d = lerp(3.4, 2.9, u), P = o.a.c.pos; E.cam([P.x - s * d + c * 0.75, P.y + lerp(1.15, 1.35, u), P.z - c * d - s * 0.75], [P.x + s * 20, P.y + lerp(8.2, 9.0, u), P.z + c * 20], 56, { mao: 0.6, near: 0.05, foco: [0.25, d, 4, 0.2] }); },
    nota: (o) => o.a.c.pos.toArray().map((v) => v.toFixed(1)).join(),
  };
})();
