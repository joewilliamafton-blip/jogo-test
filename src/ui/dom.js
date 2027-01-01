// Ajudas mínimas para montar e atualizar a interface sem retrabalho do navegador.
import { glyph, G } from './glyphs.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function el(tag, cls = '', html = '', at) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  at?.append(e);
  return e;
}
// Depois de um arrasto rápido o Chrome engole o próximo clique, como se o dedo só parasse uma rolagem.
// Onde o jogo trata o dedo sozinho (câmera, manche, botões e mapa), o navegador fica fora do gesto
export const own = (e) => e.addEventListener('touchstart', (v) => v.cancelable && !(e.classList.contains('mapa') && v.target.closest('button')) && v.preventDefault(), { passive: false });
// Fichas em fileira ou em coluna (classe 'col'): a borda esmaecida avisa que há mais, e na fileira a roda do mouse também move
export function chips(f) {
  const col = f.classList.contains('col'), see = () => {
    const [p, m] = col ? [f.scrollTop, f.scrollHeight - f.clientHeight] : [f.scrollLeft, f.scrollWidth - f.clientWidth];
    f.classList.toggle('antes', p > 3);
    f.classList.toggle('mais', p < m - 3);
  };
  f.addEventListener('scroll', see, { passive: true });
  if (!col) f.addEventListener('wheel', (e) => Math.abs(e.deltaY) > Math.abs(e.deltaX) && (f.scrollLeft += e.deltaY), { passive: true });
  f.addEventListener('click', (e) => e.target.closest('button')?.scrollIntoView({ block: col ? 'center' : 'nearest', inline: col ? 'nearest' : 'center', behavior: 'smooth' }));
  new ResizeObserver(see).observe(f);
  new MutationObserver(see).observe(f, { childList: true });
  return f;
}
// Só escreve no DOM quando o valor muda
const mem = new WeakMap();
const slot = (e) => mem.get(e) || (mem.set(e, {}), mem.get(e));
export function txt(e, v) {
  const m = slot(e);
  if (m.t !== v) e.textContent = m.t = v;
}
export function sty(e, k, v) {
  const m = slot(e);
  if (m[k] !== v) {
    m[k] = v;
    if (k.startsWith('--')) e.style.setProperty(k, v);
    else e.style[k] = v;
  }
}
export function cls(e, c, on) {
  const m = slot(e), k = '.' + c;
  if (m[k] !== !!on) {
    m[k] = !!on;
    e.classList.toggle(c, !!on);
  }
}
export function gly(e, n) {
  const m = slot(e);
  if (m.g !== n) {
    m.g = n;
    e.innerHTML = glyph(n);
  }
}
export { glyph, G };
