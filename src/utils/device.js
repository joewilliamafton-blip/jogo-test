// O celular tem vontades próprias que atrapalham uma partida: apaga a tela sozinho e sai da página com o gesto de voltar.

// Tela acesa enquanto se joga. O navegador solta a trava quando a página some; na volta, pede de novo
export class Awake {
  constructor() {
    this.on = this.wait = false;
    this.lock = null;
    document.addEventListener('visibilitychange', () => this.ask());
  }
  set(on) {
    if (on === this.on) return;
    this.on = on;
    if (on) this.ask();
    else this.free();
  }
  free() {
    this.lock?.release().catch(() => {});
    this.lock = null;
  }
  async ask() {
    if (!this.on || this.lock || this.wait || document.hidden || !navigator.wakeLock || document.featurePolicy?.allowsFeature('screen-wake-lock') === false) return;
    this.wait = true;
    // A economia de bateria pode recusar: o jogo segue sem a trava
    const l = await navigator.wakeLock.request('screen').catch(() => null);
    this.wait = false;
    if (!l) return;
    this.lock = l;
    l.addEventListener('release', () => this.lock === l && (this.lock = null));
    if (!this.on) this.free();
  }
}

// Com algo aberto, voltar desfaz um passo, como Esc. Dois gestos seguidos, sem tocar na tela entre eles, saem da página
export class Back {
  constructor(deep, act) {
    this.deep = deep;
    this.armed = this.away = this.touched = false;
    for (const t of ['pointerup', 'keydown']) addEventListener(t, () => (this.touched = true), true);
    addEventListener('popstate', () => {
      const own = this.armed;
      this.armed = this.away = this.touched = false;
      if (own) act();
    });
  }
  update() {
    const deep = this.deep();
    if (deep === this.armed || this.away) return;
    if (!deep) {
      // De volta à capa: devolve a entrada, para um único gesto sair
      this.armed = false;
      this.away = true;
      history.back();
    } else if (this.touched) try {
      // O Chrome ignora entradas criadas sem um toque antes
      this.touched = false;
      history.pushState({ jogo: true }, '');
      this.armed = true;
    } catch {}
  }
}
