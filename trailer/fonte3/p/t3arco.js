// Arco e flecha: conferência do gesto em primeira e terceira pessoa
(() => {
  const { g, lerp, clamp, sst, y } = E, { limpa, ver, roca } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const eu = (f) => { C.first = true; C.k1 = 1; C.baseFov = f; C.fov = f; g.player.visible = true; };
  const L = [-628, 122], A = PI;
  const prepara = () => {
    H.hora(9.6); E.clima('limpo'); H.at(L[0], L[1], A); limpa(); roca(L[0], L[1], 9); g.inv.s.fill(null);
    H.give('flecha', 12, false); H.give('arco', 1); g.input.lastTouch = false; C.yaw = A + PI; C.pitch = -0.04; H.run(50); H.pop();
  };
  // Segura o ataque em t0 e solta em t1
  const gesto = (t, o, t0, t1) => { if (t > t0 && !o.g1) { o.g1 = 1; H.key('attack', 1); } if (t > t1 && !o.g2) { o.g2 = 1; H.key('attack', 0); } };
  PL.arcoP = { T: 2.6, pre: 0, monta() { prepara(); eu(72); }, antes(t, dt, o) { eu(72); C.yaw = A + PI; C.pitch = -0.04; g.surv.st = 100; gesto(t, o, 0.12, 1.7); }, nota: () => JSON.stringify({ n: g.bow.n, st: g.bow.st, pr: g.bow.presas.length, voo: g.bow.voando.length }) };
  const fora = (id, dx, dy, dz, tx, ty, tz, f) => { PL[id] = { T: 2.6, pre: 0, monta() { prepara(); ver(true); C.first = false; C.k1 = 0; }, antes(t, dt, o) { C.first = false; C.k1 = 0; g.player.visible = true; C.yaw = A + PI; C.pitch = -0.04; g.surv.st = 100; gesto(t, o, 0.12, 1.7); }, cam() { const s = sin(A), c = cos(A), at = (r, u, d) => [p.x + c * r + s * d, p.y + u, p.z - s * r + c * d]; E.cam(at(dx, dy, dz), at(tx, ty, tz), f, { near: 0.05 }); }, nota: () => JSON.stringify({ n: g.bow.n, pr: g.bow.presas.length }) }; };
  // Lado +r = esquerda do personagem
  fora('arcoF', 1.1, 1.45, 2.3, 0.1, 1.15, 0.2, 40);
  fora('arcoE', 2.7, 1.45, 0.3, 0, 1.15, 0.3, 40);
  fora('arcoC', -1.5, 1.7, -1.9, 0.1, 1.25, 0.4, 42);
  // Cravar no tronco, colher, animal
  PL.arcoB = {
    T: 3.2, pre: 0,
    monta() { prepara(); eu(60); const a = H.traz('veado', 14, 0, { sozinho: true }); H.run(10); g.wild.blind = true; return { a }; },
    antes(t, dt, o) { eu(60); const a = o.a; if (a.st !== 'dead' && t < 1.75) { a.want = 0; a.st = 'idle'; } const Y = Math.atan2(a.x - p.x, a.z - p.z), h = a.y + a.D.h * a.scale * 0.62; C.yaw = Y + PI; const cp = g.camera.position; if (t < 1.8) C.pitch = Math.atan2(h - cp.y, Math.hypot(a.x - cp.x, a.z - cp.z)); g.surv.st = 100; gesto(t, o, 0.12, 1.65); },
    nota: (o) => JSON.stringify({ hp: o.a.hp, st: o.a.st, pr: g.bow.presas.length, ev: E.log.filter((e) => /arrow|hit|die|animal/i.test(e[1])).map((e) => e[1] + '@' + e[0]) }),
  };
})();
