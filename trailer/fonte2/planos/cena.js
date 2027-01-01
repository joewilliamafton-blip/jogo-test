// Trailer 2: voo, queda e mistério
(() => {
  const { g, lerp, clamp, sst, ease, mix, y } = E, { voo, lado, filme } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, V = g.veg, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, cam = g.camera;
  const V3 = cam.position.constructor, M4 = cam.matrix.constructor, _m = new M4();
  const limpa = () => { for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; }, ver = (v) => (g.player.visible = v);
  // Câmera com o "em cima" livre: presa ao avião ou alinhada com o visor do relógio
  const camL = (P, q, up, f, o) => { E.cam(P, q, f, o); _m.lookAt(new V3(...P), new V3(...q), new V3(...up)); cam.quaternion.setFromRotationMatrix(_m); };
  // Eixos do visor do relógio no mundo
  const visor = (W) => { const e = W.m[1].matrixWorld.elements, k = hyp(e[0], e[1], e[2]) || 1, z = W.m[1].geometry.attributes.position.getZ(0); return { c: [e[12] + e[8] * z, e[13] + e[9] * z, e[14] + e[10] * z], x: [e[0] / k, e[1] / k, e[2] / k], y: [e[4] / k, e[5] / k, e[6] / k], n: [e[8] / k, e[9] / k, e[10] / k] }; };
  const soma = (a, ...r) => { const o = [...a]; for (const [v, k] of r) for (let i = 0; i < 3; i++) o[i] += v[i] * k; return o; };
  Object.assign(E.k, { camL, visor, soma, limpa, ver });

  Object.assign(PL, {
    // ---- Abertura ----
    relo: voo(1.0, 2.2, (c, t, P) => { const v = visor(P.relogio), u = t / 2.2; camL(soma(v.c, [v.n, lerp(0.105, 0.085, u)], [v.y, lerp(-0.045, -0.03, u)], [v.x, lerp(0.03, 0.018, u)]), soma(v.c, [v.y, 0.001]), soma(v.y, [v.x, -0.10]), 40, { near: 0.01, foco: [1, lerp(0.115, 0.092, u), 0.02, 0.02] }); }),
    janela: filme(11.0, 14.6),
    sobe: voo(15.55, 3.0, (c, t, P) => { const u = t / 3; E.cam(lado(P, lerp(8.6, 7.8, u), lerp(3.0, 2.2, u), lerp(-5.5, -4.2, u)), lado(P, lerp(15, 6.8, u), lerp(-13, -3, u), lerp(26, 12, u)), 50, { mao: 0.6, foco: [0.06, 30, 60, 0] }); }, { fora: 1, vel: () => 0.42, nuvens: false }),
    engole: voo(16.84, 1.8, (c, t, P) => { const u = t / 1.8; E.cam(lado(P, lerp(8.9, 8.2, u), lerp(-1.1, -1.4, u), lerp(12.0, 10.6, u)), lado(P, 5.85, -2.1, 4.6), lerp(42, 36, u), { mao: 0.7, near: 0.05, foco: [0.35, 7.4, 6, 0.2] }); }, { fora: 1, vel: () => 0.196, nuvens: false }),
    // Passa por cima da câmera: a única forma de sentir 37 metros
    passa: voo(1.6, 2.4, (c, t, P) => { const k = lerp(46, -38, t / 2.4); E.cam(lado(P, 4.2, -7.4, k), lado(P, 1.6, -0.6, k - 15), 74, { mao: 1.2, roll: 0.05, foco: [0.04, 30, 60, 0] }); }, { fora: 1 }),
    // ---- Queda, de fora, com a câmera presa no avião ----
    asa2: voo(63.1, 2.6, (c, t, P, pt) => { const u = t / 2.6, a = pt(15.4, 2.2, -6.5), b = pt(5.4, -1.2, 3.0), n = soma(pt(0, 1, 0), [pt(0, 0, 0), -1]); camL(a, b, n, lerp(52, 46, u), { mao: 1.6, near: 0.1, foco: [0.05, 12, 30, 0] }); }),
    rabo2: voo(64.6, 2.6, (c, t, P, pt) => { const u = t / 2.6, a = pt(lerp(-7, -5, u), lerp(9.5, 8.2, u), lerp(-33, -29, u)), b = pt(2, 0, 8), n = soma(pt(0, 1, 0), [pt(0, 0, 0), -1]); camL(a, b, n, 50, { mao: 1.8, near: 0.1, foco: [0.05, 30, 60, 0] }); }),
    nariz2: voo(65.6, 2.2, (c, t, P, pt) => { const u = t / 2.2, a = pt(lerp(-6.5, -5.2, u), lerp(1.6, 2.4, u), lerp(30, 24, u)), b = pt(1.6, -0.4, 4), n = soma(pt(0, 1, 0), [pt(0, 0, 0), -1]); camL(a, b, n, 46, { mao: 1.8, near: 0.1, foco: [0.05, 25, 60, 0] }); }),
    motor: filme(16.7, 19.6), estouro: filme(19.95, 22.65), panico: filme(22.8, 26.4), mascara: filme(24.2, 27.0), cockpit: filme(37.4, 40.4), queda: filme(40.5, 44.6), fora: filme(63.0, 67.4), rasga: filme(67.5, 72.4), mergulha: filme(72.8, 75.3), bate: filme(75.2, 77.9), acorda: filme(80.2, 86.0),
  });
})();
