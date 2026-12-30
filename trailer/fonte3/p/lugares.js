// Trailer 2: lugares do que ainda vem
(() => {
  const { g, lerp, clamp, sst, ease, mix, y, mao } = E, { limpa, ver, camL } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, S = g.world.meta.sites, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  const velho = { ...PL };
  const cena = (h, x, z, c = 'limpo') => { H.hora(h); E.clima(c); g.goto(x, z, 0); ver(false); limpa(); };
  const raio = (d, a) => { g.weather.bolt = 60; g.weather.strike(d, a, p); };
  // Voo rasante por uma rota, sempre acima do chão
  const rasa = (A, a, v, h, t, o = {}) => { const s = sin(a), c = cos(a), X = A[0] + s * v * t, Z = A[1] + c * v * t; let Y = 0; for (let d = -6; d <= 6; d += 2) Y += y(X + s * d, Z + c * d) / 7; const D = o.d || 16; return { P: [X, Y + h, Z], q: [X + s * D, Y + h + (o.dy || 0), Z + c * D] }; };
  Object.assign(PL, {
    amanha: { T: 2.6, pre: 20, monta() { cena(5.75, -70, 352); }, antes(t, dt) { g.advance(0.62 * dt); g.sky.first = true; }, cam(t, u) { const e = sst(0, 1.1, u); E.cam(mix([-30, 3.0, 420], [-10, 34, 470], e), mix([-60, 12, 200], [-20, 26, 0], e), 50, { mao: 0.4 }); }, nota: () => g.time.h },
    gelo: { T: 1.2, pre: 24, monta() { cena(9.4, S.estacao.x + 10, S.estacao.z + 40); }, cam(t, u) { const s = S.estacao; E.cam([s.x + lerp(26, 22, u), y(s.x + 24, s.z + 40) + 2.2, s.z + lerp(44, 38, u)], [s.x - 6, s.y + 16, s.z - 60], 48, { mao: 0.5 }); } },
    raio2: { T: 1.5, pre: 30, monta() { cena(20.9, -560, 250, 'tempestade'); g.weather.bolt = 60; return { a: Math.atan2(206 - 262, -629 + 548) }; }, antes(t, dt, o) { if (t > 0.18 && !o.f) { o.f = 1; raio(420, o.a + 0.05); } if (t > 0.95 && !o.b) { o.b = 1; raio(360, o.a - 0.14); } }, cam(t, u) { E.cam([lerp(-548, -551, u), y(-548, 262) + 2.4, lerp(262, 260, u)], [-629, 34, 206], 46, { mao: 1.0 }); } },
    jipe: { T: 1.9, pre: 20, monta() { cena(16.6, -692, 240); }, cam(t) { const k = rasa([-692, 214], 0, 17, 0.82, t, { d: 20, dy: 0.5 }), b = 0.045; k.P[1] += b * sin(t * 31) * mao(t * 3, 2) + 0.05 * sin(t * 9); k.q[1] += 0.5 * mao(t * 4, 3); k.q[0] += 1.3 * sin(t * 2.2); E.cam(k.P, k.q, 66, { mao: 1.6, roll: 0.03 * sin(t * 2.2), near: 0.06, foco: [0.1, 16, 20, 0.3] }); } },
    barco: { T: 1.4, pre: 24, monta() { cena(17.75, -470, 800); g.sky.first = true; }, cam(t) { const X = -330 - t * 9, Z = 905 - t * 5; E.cam([X, 1.25 + 0.28 * sin(t * 2.1), Z], [X - 40, 4.5 + 1.2 * sin(t * 2.1 + 0.8), Z - 30], 52, { mao: 0.8, roll: 0.055 * sin(t * 1.9) }); } },
    plana: { T: 2.2, pre: 30, monta() { cena(16.9, -100, -640); }, cam(t, u) { const A = [-110, -770], a = 0.10, d = t * 34, X = A[0] + sin(a) * d, Z = A[1] + cos(a) * d, Y = lerp(196, 150, u); E.cam([X, Math.max(Y, y(X, Z) + 7), Z], [X + sin(a) * 60 + 6, Y - 22, Z + cos(a) * 60], 62, { mao: 0.9, roll: lerp(0.16, -0.10, ease(u)) }); } },
    cervo: { ...velho.veados, T: 1.5, cam(t, u, o) { const a = o.l[2] || o.l[0]; E.cam([o.P.x, o.P.y + 0.95, o.P.z], [a.x, a.y + 0.95, a.z], 24, { mao: 0.7, near: 0.05, foco: [0.9, hyp(a.x - o.P.x, a.z - o.P.z), 2.2, 0.3] }); } },
    carga: { ...velho.javali, T: 1.3, cam(t, u, o) { const a = o.a, d = hyp(a.x - p.x, a.z - p.z) || 1, X = p.x + (p.x - a.x) / d * 0.6, Z = p.z + (p.z - a.z) / d * 0.6; g.player.visible = false; E.cam([X, p.y + 0.62, Z + 0.35], [a.x, a.y + 0.55, a.z], 44, { mao: 2.2, near: 0.05, foco: [0.5, d, 2, 0.2] }); } },
    frio: { ...velho.nevasca, T: 1.4, cam(t, u, o) { const s = sin(o.A), c = cos(o.A), d = lerp(4.6, 3.6, u); E.cam([p.x + s * d + c * 0.9, p.y + 0.75, p.z + c * d - s * 0.9], [p.x, p.y + 1.25, p.z], 40, { mao: 1.6, near: 0.05, foco: [0.4, d, 2.2, 0.2] }); } },
    olhos2: { ...velho.olhosmato, T: 2.0, cam(t, u, o) { const P = o.P; E.cam([P.x + 0.15, P.y + 0.46, P.z], [o.a.x, o.a.yy + 0.52, o.a.z], lerp(20, 15, u), { mao: 0.5, near: 0.05 }); } },
    geral: { T: 2.2, pre: 30, monta() { cena(17.2, -60, 380); }, cam(t, u) { const e = ease(u); E.cam(mix([-250, 60, 640], [-330, 210, 800], e), mix([-90, 30, 250], [-10, 10, -60], e), 52, { mao: 0.4 }); } },
    vulcao: { ...velho.erupcao, T: 1.6 },
  });
})();
