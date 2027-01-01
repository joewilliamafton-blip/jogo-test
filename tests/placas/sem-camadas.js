// Imita uma placa de vídeo que aceita desenhar dentro de uma camada de textura em pilha mas não guarda o resultado.
// Serve para provar que o jogo percebe as camadas vazias e as preenche pelo caminho reserva.
(() => {
  const P = WebGL2RenderingContext.prototype;
  window.__apagadas = 0;
  for (const k of ['drawArrays', 'drawElements']) {
    const f = P[k];
    P[k] = function (...r) {
      f.apply(this, r);
      const D = this.DRAW_FRAMEBUFFER, A = this.COLOR_ATTACHMENT0;
      if (!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING) || this.getFramebufferAttachmentParameter(D, A, this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== this.TEXTURE) return;
      const c = this.getFramebufferAttachmentParameter(D, A, this.FRAMEBUFFER_ATTACHMENT_TEXTURE_LAYER), t = this.getFramebufferAttachmentParameter(D, A, this.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
      if (!t || !(c > 0 || t.__pilha)) return;
      t.__pilha = true;
      window.__apagadas++;
      this.clearBufferfv(this.COLOR, 0, [0, 0, 0, 0]);
    };
  }
  // A camada zero só se distingue de uma textura comum pelo tipo com que foi criada
  for (const k of ['texStorage3D', 'texImage3D']) {
    const f = P[k];
    P[k] = function (alvo, ...r) {
      const t = this.getParameter(alvo === this.TEXTURE_3D ? this.TEXTURE_BINDING_3D : this.TEXTURE_BINDING_2D_ARRAY);
      if (t) t.__pilha = true;
      return f.call(this, alvo, ...r);
    };
  }
})();
