// Olheiro em primeira pessoa: um lugar por quadro, com um javali a 6 m
(() => {
  const { g, y } = E, H = window.H, p = g.player.ctrl.pos, C = g.player.cam, PI = Math.PI, { limpa, roca, ator } = E.k;
  const B = [[-600, 215], [-480, 235], [-413, 143], [-469, 145], [-560, 60], [240, 60], [60, 110], [150, 40], [-300, 300], [560, -200], [-40, -60], [-520, 300]], L = [];
  for (const b of B) for (const a of [PI, -PI / 2]) L.push([...b, a]);
  window.PLANOS.olho2 = {
    T: L.length / 24, pre: 0, passos: 1, i: -1, inf: [],
    monta() { g.input.lastTouch = false; },
    antes(t) {
      const i = Math.min(L.length - 1, Math.floor(t * 24 - 0.5)); if (i === this.i || i < 0) return; this.i = i; const [X, Z, A] = L[i];
      H.at(X, Z, A); const P = H.plano(X, Z, 9, 1.2) || H.plano(X, Z, 6) || { x: X, z: Z }; H.hora(9.4); E.clima('limpo'); H.at(P.x, P.z, A); limpa(); g.inv.s.fill(null); H.give('lancaF', 1);
      const a = H.traz('javali', 5.5, A, { sozinho: true }); a.yaw = a.hd = A + PI + 0.4; ator(a, () => { a.want = 0; a.st = 'idle'; }); for (let k = 0; k < 3; k++) roca(P.x + Math.sin(A) * k * 3, P.z + Math.cos(A) * k * 3, 2.5);
      C.first = true; C.k1 = 1; C.baseFov = C.fov = 58; g.player.visible = true; g.focus = null; g.focusPull = null; C.yaw = A + PI; C.pitch = -0.12; H.run(30); this.inf.push([i, P.x.toFixed(0), P.z.toFixed(0), A.toFixed(1), g.world.biomeAt(P.x, P.z)].join('/'));
    },
    nota() { return this.inf.join(' '); },
  };
  void y; void p;
})();
