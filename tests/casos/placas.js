// Placas de vídeo de celular que tratam texturas em pilha de um jeito próprio (imitadas em tests/placas).
// Nenhuma textura pode sumir: no Galaxy A36 a areia, a madeira, a pedra e o tecido já saíram pretos.
const texturas = (H, g) => {
  const R = g.eng.renderer, gl = R.getContext(), vistas = new Map();
  g.scene.traverse((o) => {
    for (const m of [o.material].flat()) for (const [k, u] of Object.entries(m?.uniforms || {})) {
      const t = u?.value;
      if (t?.isRenderTargetTexture && (t.isDataArrayTexture || t.isData3DTexture || t.isArrayTexture || t.image?.depth > 1)) vistas.set(t, k);
    }
  });
  vistas.set(H.U.uN3.value, 'uN3');
  const nomes = [...vistas.values()].sort();
  H.ok('as texturas de chão, objetos, nuvens e cavernas foram achadas', ['uN3', 'uPA', 'uPB', 'uTA', 'uTB'].every((k) => nomes.includes(k)), nomes);
  const fb = gl.createFramebuffer(), vazias = [];
  let camadas = 0;
  R.setRenderTarget(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  for (const [t, nome] of vistas) {
    const { width: s, depth: n } = t.image, real = t.type === 1016, w = t.minFilter === 1008 ? [0, Math.log2(s)] : [0];
    for (let i = 0; i < n; i++) for (const l of w) {
      const z = t.isData3DTexture && l ? 0 : i, d = Math.max(1, s >> l), a = real ? new Float32Array(d * d * 4) : new Uint8Array(d * d * 4);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, R.properties.get(t).__webglTexture, l, z);
      gl.readPixels(0, 0, d, d, gl.RGBA, real ? gl.FLOAT : gl.UNSIGNED_BYTE, a);
      let m = 0;
      for (let k = 0; k < a.length; k += 4) m += Math.abs(a[k]) + Math.abs(a[k + 1]) + Math.abs(a[k + 2]);
      m = m / (a.length / 4) / (real ? 1 : 255);
      camadas++;
      if (!(m > 0.03)) vazias.push([nome, i, l, +m.toFixed(3)]);
    }
  }
  gl.deleteFramebuffer(fb);
  R.state.reset();
  R.setRenderTarget(null);
  H.ok('nenhuma camada vazia, de perto e de longe', camadas > 200 && !vazias.length, { camadas, vazias: vazias.length, quais: vazias.slice(0, 6) });
};

const tela = (H, g) => {
  const gl = g.eng.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4);
  g.wild.blind = true;
  H.hora(10);
  H.at(-70, 352, 2.6);
  g.player.cam.first = false;
  H.draw(30);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
  let claro = 0, n = 0;
  for (let y = 0; y < h * 0.3; y++) for (let x = 0; x < w; x++, n++) if (b[(y * w + x) * 4 + 1] > 90) claro++;
  H.ok('a areia da praia aparece clara na tela', claro / n > 0.6, `${Math.round((claro / n) * 100)}% claro`);
};

// Todo material, inclusive o que só aparece mais tarde, tem de compilar com os atalhos do modo celular.
// Um que falhe deixa de ser desenhado sem aviso: foi assim que as bocas das cavernas sumiram no nível médio
const compila = (H, g) => {
  const R = g.eng.renderer, gl = R.getContext(), P = R.info.programs, ruins = P.filter((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS));
  H.ok('muitos materiais conferidos', !!g.warm && P.length > 60, P.length);
  H.ok('todos compilaram no modo celular', !ruins.length, ruins.slice(0, 3).map((p) => [p.name, gl.getProgramInfoLog(p.program).slice(0, 200)]));
};

export default [
  ...[0, 1, 2].map((q) => [`materiais no modo celular, nível ${['baixo', 'médio', 'alto'][q]}`, compila, { query: `?q=${q}&quente&celular&aquece&res=0.3` }]),
  ['celular que apaga a pilha inteira ao descartar uma camada', async (H, g) => {
    H.ok('o jogo não descarta camada de textura em pilha', window.__descartes.pilhas === 0, window.__descartes);
    H.ok('não precisou do caminho reserva', g.eng.stacksRedone === 0, g.eng.stacksRedone);
    texturas(H, g);
    tela(H, g);
  }, { placa: 'adreno', query: '?q=0&quente&res=0.3' }],
  ['celular que não guarda o desenho feito numa camada', async (H, g) => {
    H.ok('a imitação apagou mesmo as camadas', window.__apagadas > 100, window.__apagadas);
    H.ok('o jogo percebeu e refez todas as pilhas', g.eng.stacksRedone === 6, g.eng.stacksRedone);
    texturas(H, g);
    tela(H, g);
  }, { placa: 'sem-camadas', query: '?q=0&quente&res=0.3' }],
].map(([n, f, o]) => (o.placa ? [n, new Function('return ' + `(H, g) => { const texturas = ${texturas}; const tela = ${tela}; return (${f})(H, g); }`)(), o] : [n, f, o]));
