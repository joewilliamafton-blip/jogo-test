// Planos do voo com câmera livre em volta do avião
(() => {
  const { g, lerp, clamp, sst, ease, mix, mao } = E;
  const ROLL = {};
  // o.fora: mostra o avião por fora mesmo nos trechos em que o filme está dentro dele
  const voo = (a, T, f, o = {}) => ({
    T, pre: 0, vel: o.vel, passos: o.passos,
    async monta() {
      g.lite = true;
      await g.intro.start();
      const I = g.intro, fc = g.player.cam.cut;
      I.t = Math.max(-0.4, a - (o.antes0 ?? 1.6));
      const lente = g.lens;
      g.lens = (post, dt) => {
        lente(post, dt);
        if (!o.fora) return o.lz?.(post);
        post.exposure = typeof o.ex === 'function' ? o.ex(E.t) : o.ex ?? 4.2;
        post.uFin.uNt.value = o.nt ?? 0.55;
        if (o.ao !== 0) post.uAO?.uAr?.value.set?.(...[0.55, 1.7, 1e3, 0.30].slice(0, post.uAO.uAr.value.toArray().length));
        post.uFin.uFade.value = 0;
      };
      g.player.cam.cut = (cam, dt) => {
        fc(cam, dt);
        const P = I.P;
        if (!P || !P.G) return;
        if (o.fora) { P.show('fora'); if (g.voar && !o.semvoar) g.voar(o.voar ?? 1); I.C?.mostra?.({ serras: !!o.serras, ilha: !!o.ilha, nuvens: o.nuvens ?? true }); g.eng.shadows.folga?.(false); }
        f(cam, E.t, P, (x, y, z) => P.pt(x, y, z).slice(), I);
        cam.updateProjectionMatrix();
      };
      while (I.t < a - 1e-6) { const d = Math.min(1 / 48, a - I.t); g.lite = a - I.t > 0.3; g.update(d); }
    },
    nota: () => 'filme ' + g.intro.t.toFixed(2),
  });
  // Ponto ao lado do avião com o horizonte reto: dx direita do voo, dy altura, dz à frente
  const lado = (P, x, y, z) => { const m = P.G.matrix.elements, yaw = Math.atan2(m[8], m[10]), c = Math.cos(yaw), s = Math.sin(yaw); return [P.pos.x + x * c + z * s, P.pos.y + y, P.pos.z - x * s + z * c]; };
  Object.assign(E.k, { voo, lado });
  Object.assign(window.PLANOS, {
    // Cruzeiro: o avião inteiro sobre o mar de nuvens
    cruz: voo(1.2, 3.0, (cam, t, P) => { const u = t / 3; E.cam(lado(P, lerp(34, 30, u), lerp(-1, 1.5, u), lerp(38, 26, u)), lado(P, 0, 1, lerp(3, 0, u)), 44, { mao: 0.5, foco: [0.06, 45, 60, 0] }); }, { fora: 1 }),
    cruz2: voo(1.2, 3.0, (cam, t, P) => { const u = t / 3; E.cam(lado(P, lerp(-26, -20, u), lerp(9, 7, u), lerp(-34, -26, u)), lado(P, 0, 1, 6), 48, { mao: 0.5, foco: [0.06, 45, 60, 0] }); }, { fora: 1 }),
    sobe: voo(15.5, 3.2, (cam, t, P) => { const u = t / 3.2; E.cam(lado(P, lerp(9, 8, u), lerp(3.2, 2.2, u), lerp(-6, -4.5, u)), lado(P, lerp(15, 6.5, u), lerp(-14, -3, u), lerp(26, 12, u)), 50, { mao: 0.6, foco: [0.06, 30, 60, 0] }); }, { fora: 1, vel: () => 0.42 }),
    engole: voo(16.45, 2.2, (cam, t, P) => { const u = t / 2.2; E.cam(lado(P, lerp(7.7, 6.9, u), lerp(-2.6, -2.3, u), lerp(12.2, 9.6, u)), lado(P, 5.75, -2.12, 4.2), lerp(38, 30, u), { mao: 0.7, near: 0.05, foco: [0.3, 6.5, 6, 0.2] }); }, { fora: 1, vel: () => 0.34 }),
  });
})();
