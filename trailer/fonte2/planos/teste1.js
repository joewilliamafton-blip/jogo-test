(() => {
  const { g, lerp, sst, y } = E, H = window.H, PL = (window.PLANOS ??= {});
  const base = (h, cam, o = {}) => ({ T: 1, pre: 60, monta() { H.hora(h); E.clima('limpo'); H.at(-70, 352, Math.PI); if (o.some !== 0) g.player.visible = !!o.eu; for (const a of g.wild.active) a.leave(); g.wild.active.length = 0; }, cam });
  PL.topo = base(12, () => E.cam([-82, 75, 331], [-82, 0, 330], 50, {}));
  PL.ladoL = base(16.4, () => E.cam([-40, 9, 352], [-82, 4, 330], 50, {}));
  PL.ladoO = base(16.4, () => E.cam([-128, 9, 356], [-84, 3, 326], 50, {}));
  PL.sul = base(16.4, () => E.cam([-76, 6, 380], [-80, 4, 330], 50, {}));
  PL.alto = base(8.6, () => E.cam([-52, 26, 372], [-84, 2, 324], 50, {}));
})();
