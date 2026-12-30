// Planos do trailer 2, válidos para qualquer versão do jogo
(() => {
  const { g } = E;
  const filme = (a, b, o = {}) => ({
    T: b - a, pre: 0, ...o,
    async monta() {
      g.lite = true;
      await g.intro.start();
      g.intro.t = a > 2 ? a - (o.antes0 ?? 1.6) : 0;
      while (g.intro.t < a - 1e-6) { const d = Math.min(1 / 48, a - g.intro.t); g.lite = a - g.intro.t > 0.3; g.update(d); }
    },
  });
  E.k = { filme };
  const PL = (window.PLANOS = {});
  // Amostra do filme inteiro
  for (let i = 0; i < 100; i += 10) PL['f' + i] = filme(i, i + 10);
})();
