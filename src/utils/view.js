// A tela como a pessoa a vê. Com o celular em pé e o giro do aparelho travado, a página inteira é deitada por CSS:
// quem precisa de medida ou posição de toque lê daqui, já na orientação em que se joga.
import { clamp } from './math.js';

const root = document.documentElement;

export const view = {
  turn: false, // imagem deitada agora
  want: false, // a pessoa pediu
  get w() {
    return this.turn ? innerHeight : innerWidth;
  },
  get h() {
    return this.turn ? innerWidth : innerHeight;
  },
  // Em pé e sem deitar: o aviso cobre o jogo
  get upright() {
    return !this.turn && matchMedia('(orientation: portrait) and (pointer: coarse)').matches;
  },
  // Se o aparelho virar de verdade, a imagem volta ao normal sozinha
  check() {
    this.turn = this.want && innerHeight > innerWidth;
    const c = root.classList;
    c.toggle('deitado', this.turn);
    c.toggle('baixa', this.h <= 380);
    c.toggle('curta', this.w / this.h <= 39 / 20);
    root.style.setProperty('--tw', `${this.w}px`);
    root.style.setProperty('--th', `${this.h}px`);
  },
  // Primeiro o giro de verdade, que a tela cheia permite travar. Se o aparelho não virar, deita a imagem
  async lay() {
    const t0 = performance.now(), up = () => innerHeight > innerWidth;
    let no = false;
    (async () => {
      if (!document.fullscreenElement) await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    })().catch(() => (no = true));
    while (up() && !no && performance.now() - t0 < 900) await new Promise((r) => setTimeout(r, 50));
    if (!up()) return;
    this.want = true;
    dispatchEvent(new Event('resize'));
  },
};

export const px = (e) => (view.turn ? e.clientY : e.clientX);
export const py = (e) => (view.turn ? innerWidth - e.clientX : e.clientY);
export const mx = (e) => (view.turn ? e.movementY : e.movementX);
export const my = (e) => (view.turn ? -e.movementX : e.movementY);
export function box(el) {
  const r = el.getBoundingClientRect();
  return view.turn ? new DOMRect(r.top, innerWidth - r.right, r.height, r.width) : r;
}

// O navegador só aceita o gesto do controle deslizante no eixo da tela física. Deitado, o valor sai da posição do dedo
export function slide(i, thumb) {
  let id = null;
  const put = (e) => {
    const r = box(i), d = thumb(), k = clamp((px(e) - r.left - d / 2) / (r.width - d)), a = +i.min, b = +i.max;
    i.value = a + (b - a) * k;
    i.dispatchEvent(new Event('input'));
  };
  i.addEventListener('touchstart', (e) => view.turn && e.cancelable && e.preventDefault(), { passive: false });
  i.addEventListener('pointerdown', (e) => {
    if (!view.turn || e.pointerType === 'mouse') return;
    id = e.pointerId;
    i.setPointerCapture(id);
    put(e);
  });
  i.addEventListener('pointermove', (e) => e.pointerId === id && put(e));
  for (const t of ['pointerup', 'pointercancel']) i.addEventListener(t, (e) => {
    if (e.pointerId !== id) return;
    id = null;
    i.dispatchEvent(new Event('change'));
  });
}

view.check();
addEventListener('resize', () => view.check());
