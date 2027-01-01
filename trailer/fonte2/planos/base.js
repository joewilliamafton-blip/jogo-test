// Estúdio do trailer: câmera livre, passo fixo e ajudantes. Roda dentro da página do jogo.
(() => {
  const g = __game, H = window.H, C = g.player.cam, cam = g.camera, M = cam.matrix.clone(), P = cam.position.clone(), T = cam.position.clone(), UP = cam.position.clone().set(0, 1, 0), Q = cam.quaternion.clone(), Z = cam.position.clone().set(0, 0, 1);
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  // Mão que segura a câmera: tremor lento e contínuo, sem repetir
  const mao = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 5.3 + s * 4.1) * 0.2;
  const CALA = new Set(['toast', 'legend', 'inv', 'weather', 'scene', 'cine', 'hud', 'zone', 'stat']);
  const E = (window.E = {
    g, lerp, clamp, sst, ease, mix, mao, S: null, t: 0,
    y: (x, z) => g.world.heightAt(x, z),
    agua: (x, z) => g.world.waterLevel(x, z),
    // Posiciona a câmera: p de onde, q para onde, f campo de visão, o: roll, near, mão (tremor), foco [k, distância, faixa, perto]
    cam(p, q, f = 40, o = {}) {
      const h = o.mao || 0, t = E.t;
      P.set(p[0] + mao(t, 1) * h * 0.05, p[1] + mao(t, 2) * h * 0.05, p[2] + mao(t, 3) * h * 0.05);
      const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      T.set(q[0] + mao(t * 0.9, 4) * h * d * 0.012, q[1] + mao(t * 0.9, 5) * h * d * 0.012, q[2] + mao(t * 0.9, 6) * h * d * 0.012);
      M.lookAt(P, T, UP);
      cam.position.copy(P);
      cam.quaternion.setFromRotationMatrix(M);
      const r = (o.roll || 0) + mao(t * 0.8, 7) * h * 0.006;
      if (r) cam.quaternion.multiply(Q.setFromAxisAngle(Z, r));
      cam.fov = f;
      cam.near = o.near ?? 0.12;
      cam.updateProjectionMatrix();
      const F = o.foco;
      if (F) {
        const f0 = (g.focusPull ??= {});
        f0.k = F[0]; f0.d = F[1] ?? d; f0.r = F[2] ?? 3; f0.near = F[3] ?? 0;
        if (E.novo) g.eng.post.dof.set(f0.k, f0.d, f0.r, f0.near);
      } else g.focusPull = null;
      if (o.alvo !== null) (g.focus ??= cam.position.clone()).set(...(o.alvo || q));
      if (o.alvo === null) g.focus = null;
    },
    // Avança sem desenhar, mas atualizando mata, bichos, céu e clima
    pre(n, dt = 1 / 24) {
      for (let i = 0; i < n; i++) {
        g.lite = i < n - 6;
        g.update(dt);
        g.input.end();
      }
      g.lite = false;
    },
    clima(kind, o = {}) {
      g.weather.set(kind, o.dura || 60);
      g.weather.settle();
    },
    // Prepara o plano e guarda a função que manda na câmera
    async abre(id) {
      const s = PLANOS[id];
      if (!s) throw new Error('plano? ' + id);
      g.god = true;
      g.wild.blind = true;
      E.S = s;
      E.t = 0;
      E.novo = true;
      const O = (E.O = (await s.monta?.(g, H, E)) || {});
      if (s.cam) C.cut = () => s.cam(E.t, clamp(E.t / s.T), O, g, H);
      E.pre(s.pre ?? 24, 1 / 24);
      E.novo = false;
      H.pop();
      E.log = [];
      return s.T;
    },
    // Um quadro do filme: dois passos de simulação por imagem
    quadro(i, fps, desenha, q) {
      const s = E.S, k = s.passos || 2, v = s.vel ? s.vel(i / fps) : 1;
      for (let j = 0; j < k; j++) {
        E.t = (i + (j + 1) / k) / fps;
        g.lite = !(desenha && j === k - 1);
        s.antes?.(E.t, 1 / fps / k, E.O, g, H);
        g.update((v / fps) / k);
        s.depois?.(E.t, 1 / fps / k, E.O, g, H);
        g.input.end();
        for (const e of H.pop()) if (!CALA.has(e[0])) E.log.push([+E.t.toFixed(3), e[0], e[0] === 'step' ? e[1].surface || e[1].s : undefined]);
      }
      if (!desenha) return null;
      g.lite = false;
      g.render(1 / fps);
      return g.eng.renderer.domElement.toDataURL('image/jpeg', q);
    },
  });
})();
