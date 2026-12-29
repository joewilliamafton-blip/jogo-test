// Imita, no navegador de teste, a placa de vídeo do Galaxy A36 (Adreno 710): descartar uma camada de uma textura em pilha
// joga fora a pilha inteira. Foi o que deixou areia, madeira, pedra e tecido pretos no aparelho.
(() => {
  const P = WebGL2RenderingContext.prototype, inv = P.invalidateFramebuffer, dim = new WeakMap();
  window.__descartes = { total: 0, pilhas: 0 };
  for (const k of ['texStorage3D', 'texImage3D']) {
    const f = P[k];
    P[k] = function (alvo, ...r) {
      const t = this.getParameter(alvo === this.TEXTURE_3D ? this.TEXTURE_BINDING_3D : this.TEXTURE_BINDING_2D_ARRAY);
      if (t) dim.set(t, k === 'texStorage3D' ? r[4] : r[4]); // número de camadas nas duas chamadas
      return f.call(this, alvo, ...r);
    };
  }
  P.invalidateFramebuffer = function (alvo, quais) {
    window.__descartes.total++;
    for (const a of quais) {
      const q = (k) => this.getFramebufferAttachmentParameter(alvo, a, k);
      if (q(this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== this.TEXTURE) continue;
      const t = q(this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME), n = dim.get(t);
      if (!n) continue;
      window.__descartes.pilhas++;
      const velho = this.getParameter(this.DRAW_FRAMEBUFFER_BINDING), corte = this.isEnabled(this.SCISSOR_TEST), fb = this.createFramebuffer();
      if (corte) this.disable(this.SCISSOR_TEST);
      this.bindFramebuffer(this.DRAW_FRAMEBUFFER, fb);
      for (let i = 0; i < n; i++) {
        this.framebufferTextureLayer(this.DRAW_FRAMEBUFFER, this.COLOR_ATTACHMENT0, t, 0, i);
        this.clearBufferfv(this.COLOR, 0, [0, 0, 0, 0]);
      }
      this.bindFramebuffer(this.DRAW_FRAMEBUFFER, velho);
      this.deleteFramebuffer(fb);
      if (corte) this.enable(this.SCISSOR_TEST);
    }
    return inv.call(this, alvo, quais);
  };
})();
