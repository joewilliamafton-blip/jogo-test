// Entrada unificada: toque, teclado, mouse e controle. O jogo lê apenas este estado.
import { clamp } from '../utils/math.js';
import { view, px, py, mx, my } from '../utils/view.js';

const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyC: 'crouch', ControlLeft: 'crouch', KeyE: 'interact', KeyF: 'use', KeyV: 'view', KeyQ: 'dodge',
  Tab: 'inventory', KeyI: 'inventory', KeyK: 'craft', KeyM: 'map', KeyJ: 'journal', KeyB: 'build', KeyG: 'encaixe', PageUp: 'ergue', PageDown: 'baixa', Escape: 'pause', KeyR: 'rotate', KeyX: 'drop', KeyT: 'watch',
  Digit1: 'slot0', Digit2: 'slot1', Digit3: 'slot2', Digit4: 'slot3', Digit5: 'slot4', Digit6: 'slot5',
};

// Controle: função de cada botão no jogo e na construção de casas
const PAD = ['jump', 'crouch', 'interact', 'use', 'dodge', 'attack', 'block', 'attack', 'map', 'pause', 'sprint', 'view', 'inventory', 'journal', 'slotPrev', 'slotNext'];
const PAD_OBRA = ['jump', 'encaixe', 'dodge', 'rotate', 'use', 'attack', 'block', 'attack', 'map', 'pause', 'sprint', 'view', 'ergue', 'baixa', 'slotPrev', 'slotNext'];

export class Controls {
  constructor(canvas) {
    this.el = canvas;
    this.move = { x: 0, y: 0 };
    this.stick = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.held = {};
    this.press = {}; // acionados neste quadro
    this.rel = {};
    this.enabled = true;
    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.lastTouch = this.touch;
    this.zoomD = 0;
    this.keys = {};
    this.touchT = -1e4;
    this.tries = 0;
    this.bind();
  }
  down(a) {
    if (!this.held[a]) this.press[a] = true;
    this.held[a] = true;
  }
  up(a) {
    if (this.held[a]) this.rel[a] = true;
    this.held[a] = false;
  }
  tap(a) {
    this.press[a] = true;
  }
  clear() {
    this.held = {};
    this.keys = {};
    this.stick.x = this.stick.y = 0;
  }
  bind() {
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a || e.target?.tagName === 'INPUT') return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.lastTouch = false;
      this.keys[a] = true;
      this.down(a);
    });
    addEventListener('keyup', (e) => {
      const a = KEYS[e.code];
      if (!a) return;
      this.keys[a] = false;
      this.up(a);
    });
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => document.hidden && this.clear());
    const el = this.el;
    // O navegador manda um clique falso depois de cada toque: a hora do último dedo separa os dois
    for (const t of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, (e) => e.pointerType !== 'mouse' && (this.touchT = performance.now()), true);
    // Página dentro de um quadro restrito: o navegador recusa prender o mouse e a câmera passa a seguir o cursor solto
    const loose = () => {
      if (this.hadLock || this.free) return;
      this.free = true;
      el.style.cursor = 'crosshair';
      this.onFree?.();
    };
    document.addEventListener('pointerlockerror', loose);
    el.addEventListener('mousedown', (e) => {
      if (performance.now() - this.touchT < 900) return;
      this.lastTouch = false;
      if (!this.locked && this.enabled && this.wantLock && this.tries < 3) {
        if (!this.hadLock) this.tries++;
        if (el.requestPointerLock) el.requestPointerLock()?.catch?.(loose);
        else loose();
        if (e.button === 0 && !this.free) return;
      }
      if (e.button === 0) this.down('attack');
      if (e.button === 2) this.down('block');
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.up('attack');
      if (e.button === 2) this.up('block');
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.documentElement.addEventListener('mouseleave', () => (this.cur = null));
    addEventListener('mousemove', (e) => {
      if (this.free) this.cur = [px(e) / view.w, py(e) / view.h];
      if (!this.locked && !(this.free && e.target === el) && !(e.buttons & 2)) return;
      this.look.x += mx(e) * 0.0024;
      this.look.y += my(e) * 0.0024;
    });
    el.addEventListener('wheel', (e) => (this.zoomD += Math.sign(e.deltaY)), { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (this.locked) {
        this.hadLock = true;
        this.free = false;
        el.style.cursor = '';
      }
      if (!this.locked && this.enabled && this.wantLock && !this.releasing) this.press.pause = true;
      this.releasing = false;
    });
  }
  release() {
    if (this.locked) {
      this.releasing = true;
      document.exitPointerLock?.();
    }
  }
  gamepad(dt) {
    const g = navigator.getGamepads?.()?.[0];
    if (!g) return;
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v), B = this.obra ? PAD_OBRA : PAD;
    this.gp ??= [];
    this.pad = { x: dz(g.axes[0]), y: dz(g.axes[1]) };
    this.look.x += dz(g.axes[2] || 0) * 2.7 * dt;
    this.look.y += dz(g.axes[3] || 0) * 1.8 * dt;
    g.buttons.forEach((b, i) => {
      if (!B[i]) return;
      // Solta a mesma ação que apertou, mesmo que o botão tenha mudado de função no meio
      if (b.pressed && !this.gp[i]) this.down((this.gp[i] = B[i]));
      if (!b.pressed && this.gp[i]) this.up(this.gp[i]), (this.gp[i] = null);
    });
  }
  // Consolida as fontes de movimento do quadro
  poll(dt) {
    this.gamepad(dt);
    // Cursor solto encostado na borda da tela: a câmera continua girando
    if (this.free && this.cur && this.enabled && this.wantLock) {
      const f = (v) => (v < 0.05 ? v / 0.05 - 1 : v > 0.95 ? (v - 0.95) / 0.05 : 0);
      this.look.x += f(this.cur[0]) * 2.4 * dt;
      this.look.y += f(this.cur[1]) * 1.2 * dt;
    }
    const k = this.keys;
    let x = (k.right ? 1 : 0) - (k.left ? 1 : 0) + this.stick.x + (this.pad?.x || 0), y = (k.up ? 1 : 0) - (k.down ? 1 : 0) + this.stick.y - (this.pad?.y || 0);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    this.move.x = this.enabled ? clamp(x, -1, 1) : 0;
    this.move.y = this.enabled ? clamp(y, -1, 1) : 0;
  }
  end() {
    this.press = {};
    this.rel = {};
    this.look.x = this.look.y = 0;
    this.zoomD = 0;
  }
}
