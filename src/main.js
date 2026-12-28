import { boot } from './boot.js';
import { Game } from './game.js';
import { Controls } from './player/controls.js';
import { U } from './render/uniforms.js';
import { bus } from './utils/events.js';

const Q = new URLSearchParams(location.search), q = +(Q.get('q') ?? 2);
const canvas = document.getElementById('tela');
const ctx = await boot(canvas, q, (k, t) => t && console.log(`${performance.now().toFixed(0)}ms ${t}`));
if (Q.has('quente')) ctx.veg.warm = true;
const g = new Game(ctx, new Controls(canvas));
g.goto(-82, 318, 0);
window.__game = g;
window.__U = U;
window.__bus = bus;
// Avança n quadros; desenha só o último
window.__run = (n = 1, dt = 1 / 60, draw = true) => {
  for (let i = 0; i < n; i++) {
    g.update(dt);
    g.input.end();
  }
  if (draw) {
    g.render(dt);
    g.eng.renderer.getContext().finish();
  }
};
window.__ready = true;
console.log('pronto');
