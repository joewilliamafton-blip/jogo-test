// Candidatos de lugar: capim alto e serra nevada
(() => { const y = E.y, A = (h, c, x, z, dh, X, Z, dH, f = 50) => [h, c, [x, y(x, z) + dh, z], [X, y(X, Z) + dH, Z], f, 7];
  const cap = [], ser = [];
  for (const [x, z] of [[-628, 108], [-700, 280], [-628, 285], [-652, 165], [-556, -8], [176, -296], [296, 232], [-244, -32]]) for (const a of [0.6, 3.7]) cap.push(A(9.2, 'limpo', x, z, 1.65, x + Math.sin(a) * 14, z + Math.cos(a) * 14, 0.7, 62));
  ser.push(A(8.6, 'limpo', -60, -690, 14, -172, -794, 6), A(8.6, 'limpo', -250, -560, 16, -346, -620, 8), A(9, 'limpo', -180, -640, 18, -124, -746, 4), A(9, 'limpo', -400, -540, 22, -340, -650, 10), A(8.6, 'limpo', -210, -760, 12, -150, -800, 8), A(16.8, 'limpo', -100, -800, 16, -260, -740, 10), A(16.8, 'limpo', -300, -700, 20, -124, -746, 14), A(8.2, 'limpo', -330, -580, 8, -340, -640, 6));
  window.CAND = ser; window.CANDS = { cap, ser };
})();
