// Avião antigo visto de perto, com a mesma câmera do novo
(() => {
  const { g, lerp } = E, { voo, lado } = E.k;
  Object.assign(window.PLANOS, {
    fora1: voo(34.6, 3.0, (cam, t, P) => { const u = t / 3; E.cam(lado(P, lerp(34, 30, u), lerp(-1, 1.5, u), lerp(38, 26, u)), lado(P, 0, 1, lerp(3, 0, u)), 44, { mao: 0.5, foco: [0.06, 45, 60, 0] }); }, { fora: 1, antes0: 0.4 }),
  });
})();
