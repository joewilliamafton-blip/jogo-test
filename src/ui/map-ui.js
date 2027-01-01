// Mapa: carta desenhada a partir do relevo real, revelada só onde o jogador esteve.
import { HALF, SIZE, BIOME } from '../world/world-data.js';
import { LABELS } from '../world/places.js';
import { EN } from '../systems/explore.js';
import { SINAL } from '../vehicles/specs.js';
import { clamp, lerp } from '../utils/math.js';
import { $, el, glyph, own } from './dom.js';
import { px, py, box } from '../utils/view.js';

const PX = 880, S = SIZE / PX;
const TINT = [[0, [196, 208, 160]], [14, [186, 203, 148]], [34, [214, 209, 150]], [70, [221, 189, 130]], [120, [200, 157, 109]], [190, [176, 133, 101]], [320, [160, 124, 104]]];
const BC = { [BIOME.JUNGLE]: [139, 176, 116], [BIOME.DARK]: [112, 153, 112], [BIOME.MEADOW]: [192, 208, 140], [BIOME.CRYSTAL]: [178, 158, 200], [BIOME.SNOW]: [236, 241, 242], [BIOME.ICE]: [216, 234, 240], [BIOME.VOLCANO]: [128, 116, 112], [BIOME.DESERT]: [236, 214, 158], [BIOME.RED]: [219, 162, 116], [BIOME.BEACH]: [242, 230, 188] };
const tint = (h) => {
  for (let i = 1; i < TINT.length; i++) if (h < TINT[i][0]) {
    const a = TINT[i - 1], b = TINT[i], k = (h - a[0]) / (b[0] - a[0]);
    return [0, 1, 2].map((c) => lerp(a[1][c], b[1][c], k));
  }
  return TINT[TINT.length - 1][1];
};
// Carta base em fatias, para não travar o carregamento
export async function makeChart(world, pause) {
  const cv = document.createElement('canvas'), co = document.createElement('canvas');
  cv.width = cv.height = co.width = co.height = PX;
  const x2 = cv.getContext('2d'), xo = co.getContext('2d'), im = x2.createImageData(PX, PX), io = xo.createImageData(PX, PX), H = new Float32Array(PX * PX), W = new Uint8Array(PX * PX);
  for (let j = 0; j < PX; j++) {
    for (let i = 0; i < PX; i++) {
      const x = (i + 0.5) * S - HALF, z = (j + 0.5) * S - HALF, h = world.heightAt(x, z), l = world.waterLevel(x, z);
      H[j * PX + i] = h;
      W[j * PX + i] = l > h ? (l > 0.3 ? 2 : 1) : 0;
    }
    if (j % 110 === 109) await pause?.();
  }
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    const k = j * PX + i, h = H[k], hx = H[j * PX + Math.min(PX - 1, i + 1)], hz = H[Math.min(PX - 1, j + 1) * PX + i], o = k * 4;
    let c;
    if (W[k] === 1) {
      const d = clamp(-h / 26), a = [166, 212, 214], b = [66, 128, 150];
      c = [0, 1, 2].map((q) => lerp(a[q], b[q], Math.sqrt(d)));
      for (const lv of [-3, -10, -22]) if ((h > lv) !== (hx > lv) || (h > lv) !== (hz > lv)) c = c.map((v) => v * 0.9);
    } else if (W[k] === 2) c = [92, 158, 184];
    else {
      const x = (i + 0.5) * S - HALF, z = (j + 0.5) * S - HALF, b = BC[world.biomeAt(x, z)], t = tint(h);
      c = b ? [0, 1, 2].map((q) => lerp(t[q], b[q], 0.66)) : t;
      const sh = clamp(1 + ((h - hx) * 0.55 + (h - hz) * 0.75) / S * 0.62, 0.55, 1.28);
      c = c.map((v) => v * sh);
      const st = h > 90 ? 20 : 10;
      if (Math.floor(h / st) !== Math.floor(hx / st) || Math.floor(h / st) !== Math.floor(hz / st)) c = [c[0] * 0.86, c[1] * 0.82, c[2] * 0.76];
    }
    const wr = W[j * PX + Math.min(PX - 1, i + 1)], wd = W[Math.min(PX - 1, j + 1) * PX + i], edge = (W[k] === 0) !== (wr === 0) || (W[k] === 0) !== (wd === 0);
    if (edge) c = [40, 86, 100];
    im.data[o] = c[0];
    im.data[o + 1] = c[1];
    im.data[o + 2] = c[2];
    im.data[o + 3] = 255;
    if (edge) {
      io.data[o] = 44;
      io.data[o + 1] = 92;
      io.data[o + 2] = 106;
      io.data[o + 3] = 230;
    }
  }
  x2.putImageData(im, 0, 0);
  xo.putImageData(io, 0, 0);
  // Trilhas tracejadas
  x2.strokeStyle = 'rgba(120,72,40,.75)';
  x2.lineWidth = 1.5;
  x2.setLineDash([4, 3]);
  for (const t of world.meta.trails || []) {
    x2.beginPath();
    t.forEach((p, i) => x2[i ? 'lineTo' : 'moveTo']((p[0] + HALF) / S, (p[1] + HALF) / S));
    x2.stroke();
  }
  return { base: cv, coast: co };
}

export class MapUI {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.k = 0;
    this.fog = document.createElement('canvas');
    this.fog.width = this.fog.height = EN;
    this.un = document.createElement('canvas');
    // Papel ainda sem levantamento
    const p = document.createElement('canvas');
    p.width = p.height = 14;
    const x = p.getContext('2d');
    x.fillStyle = '#d9dcc6';
    x.fillRect(0, 0, 14, 14);
    x.strokeStyle = 'rgba(60,96,104,.20)';
    x.beginPath();
    for (const d of [-14, 0, 14]) {
      x.moveTo(d, 14);
      x.lineTo(d + 14, 0);
    }
    x.stroke();
    this.paper = p;
  }
  mount(at, head) {
    $('h2', head).textContent = 'Mapa';
    const g = this.g, m = (this.box = el('div', 'mapa', '<canvas></canvas><div class="mks"></div>', at));
    this.cv = $('canvas', m);
    this.mk = $('.mks', m);
    const f = el('div', 'mapaF', '', m);
    const b = (gl, t, fn) => {
      const e = el('button', '', glyph(gl), f);
      e.setAttribute('aria-label', t);
      e.onclick = () => {
        this.ui.sfx('toque');
        fn();
      };
    };
    b('mais', 'Aproximar', () => this.zoom(1.5));
    b('menos', 'Afastar', () => this.zoom(1 / 1.5));
    b('alvo', 'Centralizar em mim', () => this.center());
    this.leg = el('div', 'mapaL', '', m);
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(m);
    this.pt = new Map();
    own(m);
    m.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      m.setPointerCapture(e.pointerId);
      this.pt.set(e.pointerId, { x: px(e), y: py(e) });
      this.mv = 0;
      this.t0 = performance.now();
    });
    m.addEventListener('pointermove', (e) => {
      const p = this.pt.get(e.pointerId);
      if (!p) return;
      const dx = px(e) - p.x, dy = py(e) - p.y;
      this.mv += Math.abs(dx) + Math.abs(dy);
      if (this.pt.size === 1) {
        this.cx -= dx / this.k;
        this.cz -= dy / this.k;
      } else {
        const o = [...this.pt].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(p.x - o.x, p.y - o.y), c = Math.hypot(px(e) - o.x, py(e) - o.y);
        if (a > 8) this.k = clamp(this.k * (c / a), this.kMin, this.kMin * 12);
        this.cx -= dx / this.k / 2;
        this.cz -= dy / this.k / 2;
        this.mv += 20;
      }
      p.x = px(e);
      p.y = py(e);
      this.draw();
    });
    const end = (e) => {
      if (!this.pt.delete(e.pointerId) || e.type !== 'pointerup' || this.mv > 9 || performance.now() - this.t0 > 500 || this.pt.size) return;
      const r = box(m), x = this.cx + (px(e) - r.left - r.width / 2) / this.k, z = this.cz + (py(e) - r.top - r.height / 2) / this.k;
      g.explore.pin(x, z);
      this.ui.sfx('ok');
      this.draw();
    };
    for (const t of ['pointerup', 'pointercancel']) m.addEventListener(t, end);
    m.addEventListener('wheel', (e) => this.zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2), { passive: true });
  }
  unmount() {
    this.ro?.disconnect();
    this.box = null;
  }
  fit() {
    if (!this.box) return;
    const r = box(this.box), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    this.w = r.width;
    this.h = r.height;
    this.d = d;
    this.cv.width = this.un.width = Math.round(r.width * d);
    this.cv.height = this.un.height = Math.round(r.height * d);
    this.kMin = r.height / SIZE;
    if (!this.k) {
      this.k = this.kMin * 2.4;
      this.center(true);
    }
    this.draw();
  }
  center(q) {
    const p = this.g.player.ctrl.pos;
    this.cx = p.x;
    this.cz = p.z;
    if (!q) this.draw();
  }
  zoom(f) {
    this.k = clamp(this.k * f, this.kMin, this.kMin * 12);
    this.draw();
  }
  draw() {
    const g = this.g, X = g.explore, c = this.cv.getContext('2d'), u = this.un.getContext('2d'), k = this.k, d = this.d, w = this.w, h = this.h, lim = HALF + 80;
    this.cx = clamp(this.cx, -lim, lim);
    this.cz = clamp(this.cz, -lim, lim);
    const ox = w / 2 - (this.cx + HALF) * k, oz = h / 2 - (this.cz + HALF) * k, sz = SIZE * k;
    if (this.fv !== X.ver) {
      this.fv = X.ver;
      const f = this.fog.getContext('2d'), im = f.createImageData(EN, EN);
      for (let i = 0; i < EN * EN; i++) im.data[i * 4 + 3] = X.mask[i];
      f.putImageData(im, 0, 0);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.imageSmoothingEnabled = true;
    c.fillStyle = '#5b9bb0';
    c.fillRect(0, 0, w, h);
    c.drawImage(this.chart.base, ox, oz, sz, sz);
    u.setTransform(d, 0, 0, d, 0, 0);
    u.globalCompositeOperation = 'source-over';
    u.fillStyle = u.createPattern(this.paper, 'repeat');
    u.save();
    u.translate(ox % 14, oz % 14);
    u.fillRect(-14, -14, w + 28, h + 28);
    u.restore();
    if (X.coast) u.drawImage(this.chart.coast, ox, oz, sz, sz);
    u.globalCompositeOperation = 'destination-out';
    u.drawImage(this.fog, ox, oz, sz, sz);
    c.drawImage(this.un, 0, 0, w, h);
    // Marcadores em DOM: nítidos em qualquer aproximação
    const P = (x, z) => [w / 2 + (x - this.cx) * k, h / 2 + (z - this.cz) * k], out = [], add = (cl, gl, t, x, z, r = 0, f) => {
      const [a, b] = P(x, z);
      if (a > -90 && b > -40 && a < w + 90 && b < h + 40) out.push(`<div class="mk ${cl}" style="transform:translate(${a.toFixed(1)}px,${b.toFixed(1)}px)${f ? `;--f:${f}` : ''}">${gl ? glyph(gl).replace('<svg', `<svg style="transform:rotate(${r.toFixed(1)}deg)"`) : ''}${t ? `<span>${t}</span>` : ''}</div>`);
    };
    const zk = k / this.kMin;
    for (const [t, x, z, s, id] of LABELS) if (!id || X.regs.has(id)) add('reg', '', t, x, z, 0, clamp(s * 0.36 * Math.sqrt(zk), 8, 25));
    for (const q of X.places) if (X.seen.has(q.id)) add('', q.g, zk > 2 ? q.name : '', q.x, q.z);
    for (const b of g.build.list) if (b.k === 'cama' && !b.fixed) add('lar', 'acampamento', zk > 3 ? 'Meu acampamento' : '', b.x, b.z);
    for (const v of g.veic.list) if (v.visto) add('veic', SINAL[v.E.tipo], zk > 2.4 ? v.E.nome : '', v.pos.x, v.pos.z);
    for (const b of g.birutas.lista) if (g.birutas.vista(b.id) && !(b.id === 'b_pista' && X.seen.has('pista'))) add('mini', 'biruta', zk > 3 ? 'Decolagem' : '', b.x, b.z);
    for (const p of X.pins) add('pino', 'bandeira', '', p.x, p.z);
    const o = g.story?.target?.();
    if (o) add('rota', 'alfinete', zk > 2 ? 'Objetivo' : '', o.x, o.z);
    const p = g.player.ctrl;
    add('eu', 'seta', '', p.pos.x, p.pos.z, 180 - (p.yaw * 180) / Math.PI);
    this.mk.innerHTML = out.join('');
    this.leg.textContent = `${Math.round(X.pct * 100)}% da ilha explorada. Toque no mapa para marcar um ponto.`;
  }
}
