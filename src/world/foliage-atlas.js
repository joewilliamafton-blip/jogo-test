// Atlas de folhagem e partículas, pintado em Canvas2D: folhas com nervuras, frondes, flores, penas, fumaça e respingos.
import { DataTexture, RGBAFormat, UnsignedByteType, LinearMipmapLinearFilter, LinearFilter, ClampToEdgeWrapping } from 'three';
import { Rng } from '../utils/noise.js';

// nome: [coluna, linha, largura, altura] em blocos de 1/8
export const TILE = {
  big: [0, 0, 1, 1], small: [1, 0, 1, 1], long: [2, 0, 1, 1], umbrella: [3, 0, 1, 1], bush: [4, 0, 1, 1], acacia: [5, 0, 1, 1], gloom: [6, 0, 1, 1], ipe: [7, 0, 1, 1],
  coco: [0, 1, 1, 2], acai: [1, 1, 1, 2], banana: [2, 1, 1, 2], fern: [3, 1, 1, 2], date: [4, 1, 1, 2], pine: [5, 1, 1, 2], vine: [6, 1, 1, 2], moss: [7, 1, 1, 2],
  agave: [0, 3, 1, 1], twigs: [1, 3, 1, 1], crystal: [2, 3, 1, 1], reeds: [3, 3, 1, 1], flowers: [4, 3, 1, 1], heliconia: [5, 3, 1, 1], algae: [6, 3, 1, 1], tuft: [7, 3, 1, 1],
  corn: [0, 4, 1, 1], potato: [1, 4, 1, 1], carrot: [2, 4, 1, 1], bean: [3, 4, 1, 1], cabbage: [4, 4, 1, 1], tassel: [5, 4, 1, 1], pepper: [6, 4, 1, 1], roseta: [7, 4, 1, 1],
  wing0: [0, 5, 2, 1], wing1: [2, 5, 2, 1], tail0: [4, 5, 1, 1], tail1: [5, 5, 1, 1], fly0: [6, 5, 1, 1], fly1: [7, 5, 1, 1],
  smoke0: [0, 6, 1, 1], smoke1: [1, 6, 1, 1], spark: [2, 6, 1, 1], drop: [3, 6, 1, 1], ring: [4, 6, 1, 1], flake: [5, 6, 1, 1], glow: [6, 6, 1, 1], chip: [7, 6, 1, 1],
  leaf0: [0, 7, 1, 1], leaf1: [1, 7, 1, 1], splash: [2, 7, 1, 1], flame0: [3, 7, 1, 1], flame1: [4, 7, 1, 1], bubble: [5, 7, 1, 1], petal: [6, 7, 1, 1], feather: [7, 7, 1, 1],
};
export const uvRect = (n) => {
  const t = TILE[n], e = 0.0012;
  return [t[0] / 8 + e, 1 - (t[1] + t[3]) / 8 + e, (t[0] + t[2]) / 8 - e, 1 - t[1] / 8 - e];
};

const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;

function leaf(c, x, y, a, L, W, h, s, l, o = {}) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const b = o.bend || 0, m = o.mid || 0.4;
  const half = (k) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(L * m * 0.5, k * W * 1.25, L * (m + 0.35), k * W * 1.1 + b, L, b * 1.4);
    c.quadraticCurveTo(L * 0.5, b * 0.6, 0, 0);
    c.closePath();
  };
  const g1 = c.createLinearGradient(0, 0, L, 0);
  g1.addColorStop(0, hsl(h, s, l * 0.62));
  g1.addColorStop(0.45, hsl(h, s, l));
  g1.addColorStop(1, hsl(h + (o.tipH || 6), s, l * 1.22));
  c.fillStyle = g1;
  half(1);
  c.fill();
  const g2 = c.createLinearGradient(0, 0, L, 0);
  g2.addColorStop(0, hsl(h, s, l * 0.48));
  g2.addColorStop(1, hsl(h, s, l * 0.88));
  c.fillStyle = g2;
  half(-1);
  c.fill();
  if (o.veins !== 0) {
    c.strokeStyle = hsl(h - 6, s * 0.8, l * 1.5, 0.55);
    c.lineWidth = Math.max(W * 0.07, 0.0016);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(L * 0.5, b * 0.6, L * 0.97, b * 1.36);
    c.stroke();
    const n = o.veins || 5;
    c.lineWidth *= 0.5;
    c.strokeStyle = hsl(h - 4, s * 0.8, l * 1.35, 0.35);
    for (let i = 1; i < n; i++) {
      const t = i / n, px = L * t, w = W * Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.78;
      for (const k of [1, -1]) {
        c.beginPath();
        c.moveTo(px, b * t);
        c.lineTo(px + L * 0.13, b * t + k * w);
        c.stroke();
      }
    }
  }
  c.restore();
}

function twig(c, pts, w, col) {
  c.strokeStyle = col;
  c.lineCap = 'round';
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

// Ramo denso visto de frente: camadas escuras atrás, folhas claras na frente
function cluster(c, r, o) {
  for (let i = 0; i < o.twigs; i++) {
    const a = (i / o.twigs) * 6.283 + r.range(-0.3, 0.3), R = 0.36;
    twig(c, [[0.5, 0.5], [0.5 + Math.cos(a) * R * 0.5 + r.range(-0.03, 0.03), 0.5 + Math.sin(a) * R * 0.5], [0.5 + Math.cos(a) * R, 0.5 + Math.sin(a) * R]], 0.010, hsl(28, 30, 20));
  }
  const L = o.layers || 3;
  for (let k = 0; k < L; k++) {
    const n = Math.round(o.n * (1 - k * 0.14)), lum = 0.62 + 0.38 * (k / (L - 1));
    for (let i = 0; i < n; i++) {
      const a = r.next() * 6.283, d = Math.sqrt(r.next()) * (0.40 - k * 0.05), x = 0.5 + Math.cos(a) * d * 0.95, y = 0.5 + Math.sin(a) * d * 0.95;
      const ln = o.len * r.range(0.72, 1.2) * (1 - k * 0.06), dir = a + r.range(-0.8, 0.8) + (o.droop || 0) * (Math.cos(a) > 0 ? 0.5 : -0.5);
      const ex = x + Math.cos(dir) * ln, ey = y + Math.sin(dir) * ln;
      if (ex < 0.015 || ex > 0.985 || ey < 0.015 || ey > 0.985) continue;
      const w = r.next() < (o.warm || 0.05);
      leaf(c, x, y, dir, ln, ln * o.wid * r.range(0.85, 1.15), w ? o.h - 40 + r.range(-8, 8) : o.h + r.range(-o.hv, o.hv), o.s + r.range(-8, 8), o.l * lum * r.range(0.8, 1.2), { bend: r.range(-0.12, 0.12) * ln, veins: o.veins });
    }
  }
}

// Fronde: nervura central no eixo vertical, folíolos dos dois lados
function frond(c, r, o) {
  const n = o.n, W = o.w;
  for (const pass of [0, 1]) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = 1.97 - t * 1.9, sh = Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.92)), o.pow || 0.6), ln = W * sh * r.range(0.86, 1.05);
      for (const k of [1, -1]) {
        if (r.next() < (o.gap || 0)) continue;
        const a = -Math.PI / 2 + k * (o.a0 + (o.a1 - o.a0) * t + r.range(-0.07, 0.07));
        leaf(c, 0.5, y, a, ln, ln * o.lw + 0.004, o.h + r.range(-7, 7), o.s, o.l * (pass ? 1.08 : 0.7) * r.range(0.86, 1.14), { bend: k * ln * (o.curl || 0.1), veins: 0, mid: 0.3 });
      }
    }
  }
  const g = c.createLinearGradient(0, 2, 0, 0);
  g.addColorStop(0, hsl(o.sh ?? 42, 34, 30));
  g.addColorStop(1, hsl(o.h, o.s, o.l * 1.2));
  c.strokeStyle = g;
  c.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const t = i / 12;
    c.lineWidth = (o.stem || 0.026) * (1 - t * 0.85);
    c.beginPath();
    c.moveTo(0.5, 1.99 - t * 1.92);
    c.lineTo(0.5, 1.99 - (t + 1 / 12) * 1.92);
    c.stroke();
  }
}

function puff(c, r, n, R, col) {
  for (let i = 0; i < n; i++) {
    const a = r.next() * 6.283, d = Math.sqrt(r.next()) * R * 0.6, x = 0.5 + Math.cos(a) * d, y = 0.5 + Math.sin(a) * d, q = R * r.range(0.3, 0.6);
    const g = c.createRadialGradient(x, y, 0, x, y, q);
    g.addColorStop(0, col(0.20));
    g.addColorStop(1, col(0));
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 1);
  }
}
const radial = (c, stops, R = 0.5) => {
  const g = c.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, R);
  for (const [t, col] of stops) g.addColorStop(t, col);
  c.fillStyle = g;
  c.fillRect(0, 0, 1, 1);
};

const PAINT = {
  big: (c, r) => cluster(c, r, { twigs: 6, n: 44, len: 0.24, wid: 0.27, h: 104, hv: 9, s: 46, l: 31, veins: 7, warm: 0.03 }),
  small: (c, r) => cluster(c, r, { twigs: 9, n: 190, len: 0.10, wid: 0.30, h: 98, hv: 11, s: 44, l: 33, veins: 3, layers: 4, warm: 0.05 }),
  long: (c, r) => cluster(c, r, { twigs: 7, n: 84, len: 0.23, wid: 0.13, h: 112, hv: 8, s: 40, l: 28, veins: 5, layers: 4, warm: 0.06 }),
  umbrella: (c, r) => {
    // Folhas em guarda-chuva da embaúba: lobos largos e lisos saindo do centro, cada um com a nervura clara
    const lobo = (R, w) => {
      c.beginPath();
      c.moveTo(0.05 * R, 0);
      c.bezierCurveTo(0.3 * R, 0.03 * R, 0.4 * R, w, 0.7 * R, w);
      c.bezierCurveTo(0.9 * R, w, R, w * 0.55, R, 0);
      c.bezierCurveTo(R, -w * 0.55, 0.9 * R, -w, 0.7 * R, -w);
      c.bezierCurveTo(0.4 * R, -w, 0.3 * R, -0.03 * R, 0.05 * R, 0);
      c.closePath();
    };
    const folha = (x, y, R, l, h) => {
      const n = 9 + Math.floor(r.next() * 2), a0 = r.next() * 6.283, W = [];
      for (let i = 0; i < n; i++) W.push([a0 + (i / n) * 6.283 + r.range(-0.06, 0.06), R * r.range(0.86, 1.04), R * r.range(0.165, 0.19), l * r.range(0.9, 1.12)]);
      // Sombra só por cima do que já foi pintado: separa a folha das de baixo sem sujar o contorno
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(6,20,8,0.42)';
      for (const [a, L, w] of W) {
        c.save();
        c.translate(x + 0.006, y + 0.012);
        c.rotate(a);
        lobo(L * 1.05, w * 1.12);
        c.fill();
        c.restore();
      }
      c.globalCompositeOperation = 'source-over';
      for (const [a, L, w, q] of W) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        lobo(L, w);
        const g = c.createLinearGradient(0, 0, L, 0);
        g.addColorStop(0, hsl(h - 6, 40, q * 0.7));
        g.addColorStop(0.45, hsl(h, 46, q));
        g.addColorStop(1, hsl(h - 8, 48, q * 1.16));
        c.fillStyle = g;
        c.fill();
        c.save();
        c.clip();
        // Metade do lobo na sombra da dobra e nervuras laterais finas
        c.fillStyle = hsl(h + 10, 48, q * 0.55, 0.3);
        c.fillRect(0, 0, L, w * 1.2);
        c.strokeStyle = hsl(h - 14, 40, q * 1.35, 0.3);
        c.lineWidth = L * 0.008;
        for (let k = 0; k < 8; k++) for (const s of [1, -1]) {
          const u = L * (0.2 + k * 0.092);
          c.beginPath();
          c.moveTo(u, 0);
          c.quadraticCurveTo(u + L * 0.05, s * w * 0.6, u + L * 0.12, s * w * 1.05);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = hsl(h - 22, 40, q * 1.55, 0.85);
        c.lineWidth = L * 0.02;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(L * 0.9, 0);
        c.stroke();
        c.restore();
      }
      c.fillStyle = hsl(h - 22, 36, l * 1.5);
      c.beginPath();
      c.arc(x, y, R * 0.055, 0, 6.283);
      c.fill();
    };
    const P = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + r.range(-0.2, 0.2), d = r.range(0.235, 0.275);
      P.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, r.range(0.195, 0.215), r.range(25, 31), 100]);
    }
    P.push([0.5 + r.range(-0.12, -0.05), 0.5 + r.range(-0.1, 0.1), 0.22, 34, 96], [0.5 + r.range(0.06, 0.13), 0.5 + r.range(-0.1, 0.1), 0.2, 37, 92]);
    for (const [x, y] of P) twig(c, [[0.5, 0.5], [(x + 0.5) / 2 + r.range(-0.02, 0.02), (y + 0.5) / 2], [x, y]], 0.009, hsl(34, 28, 34));
    for (const [x, y, R, l, h] of P) folha(x, y, R, l, h + r.range(-6, 6));
  },
  bush: (c, r) => cluster(c, r, { twigs: 10, n: 120, len: 0.14, wid: 0.36, h: 94, hv: 14, s: 42, l: 32, veins: 4, layers: 4, warm: 0.08 }),
  acacia: (c, r) => {
    for (let i = 0; i < 8; i++) twig(c, [[0.5, 0.5], [0.5 + r.range(-0.2, 0.2), 0.5 + r.range(-0.2, 0.2)], [0.5 + r.range(-0.42, 0.42), 0.5 + r.range(-0.42, 0.42)]], 0.008, hsl(30, 26, 30));
    cluster(c, r, { twigs: 8, n: 110, len: 0.075, wid: 0.28, h: 72, hv: 12, s: 30, l: 40, veins: 0, warm: 0.14 });
  },
  gloom: (c, r) => cluster(c, r, { twigs: 8, n: 110, len: 0.15, wid: 0.22, h: 132, hv: 14, s: 30, l: 23, veins: 4, layers: 4, warm: 0.07 }),
  ipe: (c, r) => {
    // Cachos redondos de flores na ponta dos ramos: sombra dourada embaixo, amarelo vivo em cima, sem vãos dentro do cacho
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283 + r.range(-0.2, 0.2);
      twig(c, [[0.5, 0.5], [0.5 + Math.cos(a) * 0.2 + r.range(-0.03, 0.03), 0.5 + Math.sin(a) * 0.2], [0.5 + Math.cos(a) * 0.42, 0.5 + Math.sin(a) * 0.42]], 0.012, hsl(28, 26, 24));
    }
    for (let i = 0; i < 9; i++) {
      const a = r.next() * 6.283, d = r.range(0.2, 0.4);
      leaf(c, 0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, a + r.range(-0.6, 0.6), 0.09, 0.03, 84 + r.range(-8, 8), 38, 32, { veins: 3 });
    }
    const P = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996 + r.range(-0.2, 0.2), d = Math.sqrt((i + 0.4) / 26) * 0.375;
      P.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, r.range(0.075, 0.105)]);
    }
    P.sort(() => r.next() - 0.5);
    for (const [x, y, q] of P) {
      const g = c.createRadialGradient(x, y - q * 0.3, 0, x, y, q);
      g.addColorStop(0, hsl(43, 92, 46));
      g.addColorStop(0.75, hsl(39, 88, 35));
      g.addColorStop(1, hsl(36, 82, 27));
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, q * 0.9, 0, 6.283);
      c.fill();
      for (let k = 0; k < 24; k++) {
        const b = r.next() * 6.283, e = Math.sqrt(r.next()) * q * 0.86, u = x + Math.cos(b) * e, v = y + Math.sin(b) * e, up = (y - v) / q, z = q * r.range(0.26, 0.36), h = 45 + r.range(-3, 4), l = 48 + up * 13 + r.range(-4, 4);
        for (let p = 0; p < 5; p++) {
          const w = (p / 5) * 6.283 + b;
          c.fillStyle = hsl(h, 94, l + (p % 2 ? 3 : -2));
          c.beginPath();
          c.ellipse(u + Math.cos(w) * z * 0.5, v + Math.sin(w) * z * 0.5, z * 0.56, z * 0.42, w, 0, 6.283);
          c.fill();
        }
        c.fillStyle = hsl(32, 90, l - 14);
        c.beginPath();
        c.arc(u, v, z * 0.2, 0, 6.283);
        c.fill();
      }
    }
  },
  coco: (c, r) => frond(c, r, { n: 48, w: 0.47, a0: 1.02, a1: 0.42, lw: 0.075, h: 86, s: 48, l: 34, curl: 0.16, stem: 0.034 }),
  acai: (c, r) => frond(c, r, { n: 34, w: 0.46, a0: 1.25, a1: 0.62, lw: 0.11, h: 104, s: 44, l: 29, curl: 0.22 }),
  date: (c, r) => frond(c, r, { n: 58, w: 0.42, a0: 0.86, a1: 0.35, lw: 0.05, h: 78, s: 28, l: 38, curl: -0.04, stem: 0.03 }),
  fern: (c, r) => {
    for (let i = 0; i < 30; i++) {
      const t = i / 29, y = 1.96 - t * 1.88, L = 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.85)), 0.8);
      for (const k of [1, -1]) {
        const a = -Math.PI / 2 + k * (1.32 - 0.5 * t), n = 11;
        for (let j = 0; j < n; j++) {
          const q = (j + 0.5) / n, x = 0.5 + Math.cos(a) * L * q, yy = y + Math.sin(a) * L * q, l = 0.066 * (1 - q * 0.75) * (0.55 + 0.45 * Math.sin(Math.PI * t + 0.3));
          for (const s of [1, -1]) leaf(c, x, yy, a + s * 1.05, l, l * 0.3, 100 + r.range(-6, 6), 50, (s > 0 ? 34 : 26) * (0.82 + 0.35 * t), { veins: 0 });
        }
      }
    }
    twig(c, [[0.5, 1.98], [0.5, 0.06]], 0.016, hsl(70, 36, 26));
  },
  banana: (c, r) => {
    const g = c.createLinearGradient(0, 0, 1, 0);
    g.addColorStop(0, hsl(98, 52, 27));
    g.addColorStop(0.47, hsl(92, 56, 38));
    g.addColorStop(0.5, hsl(76, 56, 58));
    g.addColorStop(0.53, hsl(94, 56, 35));
    g.addColorStop(1, hsl(100, 52, 24));
    c.fillStyle = g;
    const edge = (k) => {
      const p = [];
      for (let i = 0; i <= 44; i++) {
        const t = i / 44, y = 1.86 - t * 1.82;
        p.push([0.5 + k * 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.95)), 0.55), y]);
      }
      return p;
    };
    const a = edge(1), b = edge(-1).reverse();
    c.beginPath();
    c.moveTo(0.5, 1.98);
    for (const q of [...a, ...b]) c.lineTo(q[0], q[1]);
    c.fill();
    c.lineWidth = 0.0045;
    for (let i = 0; i < 80; i++) {
      const t = i / 80, y = 1.86 - t * 1.8, w = 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.95)), 0.55);
      c.strokeStyle = hsl(90, 50, i % 3 ? 22 : 46, 0.4);
      for (const k of [1, -1]) {
        c.beginPath();
        c.moveTo(0.5, y);
        c.quadraticCurveTo(0.5 + k * w * 0.6, y - 0.03, 0.5 + k * w, y - 0.09);
        c.stroke();
      }
    }
    // Rasgos feitos pelo vento
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 13; i++) {
      const k = r.sign(), y = r.range(0.2, 1.7), d = r.range(0.10, 0.34);
      c.beginPath();
      c.moveTo(0.5 + k * 0.46, y - 0.10);
      c.lineTo(0.5 + k * (0.44 - d), y);
      c.lineTo(0.5 + k * 0.46, y - 0.055);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    twig(c, [[0.5, 1.99], [0.5, 0.1]], 0.026, hsl(72, 52, 54));
  },
  pine: (c, r) => {
    const needles = (x0, y0, x1, y1, n, L, l) => {
      const a = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        for (const k of [1, -1]) {
          const b = a + k * r.range(0.45, 0.95), q = L * r.range(0.75, 1.1) * (1 - t * 0.35);
          c.strokeStyle = hsl(128 + r.range(-22, 14), 20, l * r.range(0.72, 1.3));
          c.lineWidth = 0.0085;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q);
          c.stroke();
        }
      }
    };
    c.lineCap = 'round';
    twig(c, [[0.5, 1.98], [0.5, 0.1]], 0.024, hsl(24, 32, 21));
    for (const p of [0, 1]) for (let i = 0; i < 13; i++) {
      const t = i / 13, y = 1.8 - t * 1.6, L = 0.42 * (1 - t * 0.72) * (0.75 + 0.25 * Math.sin(t * 9));
      for (const k of [1, -1]) {
        const x1 = 0.5 + k * L, y1 = y - L * 0.72;
        twig(c, [[0.5, y], [x1, y1]], 0.009, hsl(24, 30, 20));
        needles(0.5, y, x1, y1, 26, 0.072, p ? 27 : 18);
      }
    }
    needles(0.5, 1.9, 0.5, 0.08, 60, 0.08, 27);
  },
  vine: (c, r) => {
    for (const x0 of [0.32, 0.55, 0.74]) {
      const p = [];
      for (let i = 0; i <= 20; i++) p.push([x0 + Math.sin(i * 0.8 + x0 * 9) * 0.05, i * 0.1]);
      twig(c, p, 0.012, hsl(40, 28, 24));
      for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) {
        const y = r.range(0, 1.95), x = x0 + r.range(-0.03, 0.03);
        leaf(c, x, y, r.range(0.3, 2.84), r.range(0.09, 0.16), 0.05, 104 + r.range(-12, 10), 46, r.range(22, 38), { veins: 4 });
      }
    }
  },
  moss: (c, r) => {
    for (let i = 0; i < 90; i++) {
      const x = r.range(0.08, 0.92), L = r.range(0.4, 1.9) * (1 - Math.abs(x - 0.5) * 0.9), p = [];
      for (let k = 0; k <= 8; k++) p.push([x + Math.sin(k * 0.9 + i) * 0.022, (L * k) / 8]);
      twig(c, p, r.range(0.006, 0.014), hsl(82 + r.range(-12, 14), 22, r.range(24, 46)));
    }
  },
  agave: (c, r) => {
    const g = c.createLinearGradient(0.2, 0, 0.8, 0);
    g.addColorStop(0, hsl(128, 18, 34));
    g.addColorStop(0.5, hsl(120, 20, 50));
    g.addColorStop(1, hsl(128, 18, 30));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0.36, 1);
    c.quadraticCurveTo(0.22, 0.6, 0.5, 0.01);
    c.quadraticCurveTo(0.78, 0.6, 0.64, 1);
    c.fill();
    c.strokeStyle = hsl(36, 40, 40);
    c.lineWidth = 0.012;
    for (let i = 0; i < 9; i++) for (const k of [1, -1]) {
      const t = 0.12 + i * 0.09, w = 0.215 * Math.sin(Math.PI * Math.min(1, t * 0.62));
      c.beginPath();
      c.moveTo(0.5 + k * w, t);
      c.lineTo(0.5 + k * (w + 0.03), t - 0.02);
      c.stroke();
    }
  },
  twigs: (c, r) => {
    const br = (x, y, a, L, w, d) => {
      const x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L;
      if (x1 < 0.02 || x1 > 0.98 || y1 < 0.02) return;
      twig(c, [[x, y], [x1, y1]], w, hsl(30 + r.range(-6, 6), 24, r.range(26, 44)));
      if (d > 0) for (let i = 0; i < 3; i++) br(x1, y1, a + r.range(-0.75, 0.75), L * r.range(0.55, 0.85), w * 0.62, d - 1);
    };
    for (let i = 0; i < 8; i++) br(0.5 + r.range(-0.08, 0.08), 0.99, -1.57 + r.range(-0.9, 0.9), r.range(0.2, 0.32), 0.016, 3);
  },
  crystal: (c, r) => {
    for (let i = 0; i < 26; i++) {
      const a = -1.57 + r.range(-1.15, 1.15), L = r.range(0.5, 0.92), tl = r.next() < 0.5;
      leaf(c, 0.5 + r.range(-0.05, 0.05), 0.99, a, L * (1 - Math.abs(a + 1.57) * 0.28), 0.055, tl ? 176 : 278 + r.range(-14, 14), 52, r.range(24, 48), { bend: r.range(-0.1, 0.1), veins: 0, tipH: 26 });
    }
  },
  reeds: (c, r) => {
    for (let i = 0; i < 34; i++) {
      const x = r.range(0.16, 0.84);
      leaf(c, x, 0.99, -1.57 + (x - 0.5) * 0.7 + r.range(-0.1, 0.1), r.range(0.55, 0.92), 0.014, 82 + r.range(-14, 12), 36, r.range(24, 44), { bend: r.range(-0.1, 0.1), veins: 0 });
    }
    for (let i = 0; i < 5; i++) {
      const x = r.range(0.3, 0.7), y = r.range(0.06, 0.2);
      twig(c, [[x, 0.98], [x + 0.01, y]], 0.008, hsl(70, 30, 34));
      twig(c, [[x + 0.01, y], [x + 0.012, y + 0.14]], 0.028, hsl(24, 46, 24));
    }
  },
  flowers: (c, r) => {
    const cols = [[0, 0, 96], [48, 95, 60], [350, 82, 56], [268, 62, 66]];
    for (let q = 0; q < 4; q++) {
      c.save();
      c.translate((q & 1) * 0.5, (q >> 1) * 0.5);
      c.scale(0.5, 0.5);
      for (let i = 0; i < 9; i++) leaf(c, 0.5, 0.99, -1.57 + r.range(-1, 1), r.range(0.3, 0.55), 0.03, 98, 42, r.range(24, 38), { veins: 0 });
      for (let i = 0; i < 5; i++) {
        const x = 0.5 + (i - 2) * 0.15 + r.range(-0.03, 0.03), y = r.range(0.16, 0.42), R = r.range(0.07, 0.10), [h, s, l] = cols[q];
        twig(c, [[0.5, 0.98], [x, y]], 0.012, hsl(96, 40, 28));
        for (let p = 0; p < 6; p++) {
          const b = (p / 6) * 6.283 + i;
          c.fillStyle = hsl(h, s, l * r.range(0.84, 1.03));
          c.beginPath();
          c.ellipse(x + Math.cos(b) * R * 0.62, y + Math.sin(b) * R * 0.62, R * 0.58, R * 0.34, b, 0, 6.283);
          c.fill();
        }
        c.fillStyle = hsl(44, 90, q === 1 ? 34 : 54);
        c.beginPath();
        c.arc(x, y, R * 0.3, 0, 6.283);
        c.fill();
      }
      c.restore();
    }
  },
  heliconia: (c, r) => {
    for (let i = 0; i < 5; i++) leaf(c, 0.5, 0.99, -1.57 + (i - 2) * 0.34, r.range(0.6, 0.8), 0.1, 104, 48, 30 + i * 2, { veins: 9 });
    twig(c, [[0.5, 0.98], [0.52, 0.1]], 0.018, hsl(100, 40, 30));
    for (let i = 0; i < 7; i++) leaf(c, 0.515, 0.52 - i * 0.062, i & 1 ? -0.5 : -2.64, 0.22 - i * 0.016, 0.034, 8, 74, 42, { veins: 3, tipH: 34 });
  },
  algae: (c, r) => {
    for (let i = 0; i < 13; i++) {
      const x = r.range(0.24, 0.76), H = r.range(0.5, 0.95), h = r.pick([70, 96, 28]), p = [];
      for (let k = 0; k <= 10; k++) p.push([x + Math.sin(k * 0.8 + i) * 0.045 * (k / 10), 1 - (H * k) / 10]);
      twig(c, p, 0.012, hsl(h, 40, 24));
      for (let k = 1; k < 10; k++) for (const s of [1, -1]) leaf(c, p[k][0], p[k][1], -1.57 + s * 0.85, 0.11, 0.026, h, 46, r.range(22, 40), { veins: 0 });
    }
  },
  tuft: (c, r) => {
    for (let i = 0; i < 60; i++) {
      const x = r.range(0.14, 0.86);
      leaf(c, x, 0.995, -1.57 + (x - 0.5) * 1.1 + r.range(-0.22, 0.22), r.range(0.4, 0.95), 0.013, 84 + r.range(-16, 14), 44, r.range(20, 44), { bend: r.range(-0.16, 0.16), veins: 0 });
    }
  },
  corn: (c, r) => {
    const g = c.createLinearGradient(0.3, 0, 0.7, 0);
    g.addColorStop(0, hsl(96, 50, 28));
    g.addColorStop(0.5, hsl(84, 56, 48));
    g.addColorStop(1, hsl(98, 50, 25));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0.42, 1);
    c.quadraticCurveTo(0.24, 0.6, 0.5, 0.01);
    c.quadraticCurveTo(0.76, 0.6, 0.58, 1);
    c.fill();
    c.lineWidth = 0.005;
    for (let i = -4; i <= 4; i++) {
      c.strokeStyle = hsl(90, 40, i ? 24 : 62, 0.55);
      c.beginPath();
      c.moveTo(0.5 + i * 0.018, 1);
      c.quadraticCurveTo(0.5 + i * 0.05, 0.55, 0.5, 0.02);
      c.stroke();
    }
  },
  potato: (c, r) => cluster(c, r, { twigs: 8, n: 60, len: 0.17, wid: 0.36, h: 104, hv: 8, s: 44, l: 34, veins: 5 }),
  carrot: (c, r) => {
    for (let i = 0; i < 16; i++) {
      const a = -1.57 + r.range(-0.85, 0.85), L = r.range(0.55, 0.9);
      for (let k = 2; k < 15; k++) for (const s of [1, -1]) {
        const t = k / 15, x = 0.5 + Math.cos(a) * L * t, y = 0.99 + Math.sin(a) * L * t;
        for (let j = 0; j < 3; j++) leaf(c, x, y, a + s * (0.6 + j * 0.35), 0.08 * Math.sin(t * 3), 0.011, 106 + r.range(-8, 8), 50, r.range(26, 42), { veins: 0 });
      }
      twig(c, [[0.5, 0.99], [0.5 + Math.cos(a) * L, 0.99 + Math.sin(a) * L]], 0.008, hsl(98, 42, 36));
    }
  },
  bean: (c, r) => {
    cluster(c, r, { twigs: 6, n: 30, len: 0.19, wid: 0.46, h: 100, hv: 7, s: 46, l: 33, veins: 5 });
    for (let i = 0; i < 9; i++) leaf(c, r.range(0.25, 0.75), r.range(0.3, 0.6), 1.57 + r.range(-0.3, 0.3), 0.2, 0.016, 84, 50, 46, { veins: 0 });
  },
  cabbage: (c, r) => {
    for (let i = 0; i < 9; i++) leaf(c, 0.5, 0.99, -1.57 + (i - 4) * 0.2, 0.86, 0.2, 128, 26, 36 + (i % 3) * 5, { veins: 9 });
  },
  tassel: (c, r) => {
    for (let i = 0; i < 26; i++) twig(c, [[0.5, 0.99], [0.5 + r.range(-0.1, 0.1), 0.6], [0.5 + r.range(-0.36, 0.36), r.range(0.05, 0.4)]], 0.014, hsl(44 + r.range(-6, 6), 58, r.range(46, 66)));
  },
  pepper: (c, r) => {
    cluster(c, r, { twigs: 7, n: 64, len: 0.15, wid: 0.32, h: 108, hv: 8, s: 46, l: 31, veins: 4 });
    for (let i = 0; i < 12; i++) leaf(c, r.range(0.2, 0.8), r.range(0.25, 0.65), 1.57 + r.range(-0.25, 0.25), 0.14, 0.022, r.pick([4, 10, 48]), 88, 46, { veins: 0 });
  },
  roseta: (c, r) => {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 11; i++) leaf(c, 0.5, 0.5, (i / 11) * 6.283 + k * 0.3, 0.47 - k * 0.12, 0.075 - k * 0.012, 110 - k * 8, 40, 26 + k * 8, { veins: 5 });
  },
};

// Asas e caudas: penas sobrepostas, eixo do corpo à esquerda
const wing = (cols) => (c, r) => {
  const n = 26;
  for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = 0.05 + t * 1.55, L = [0.78, 0.5, 0.3][row] * (0.62 + 0.5 * Math.sin(1 + t * 1.6)) * (1 - 0.15 * t), a = 1.62 - t * (row === 0 ? 1.15 : 0.9);
    const [h, s, l] = cols[row === 0 ? (t > 0.42 ? 0 : 1) : row + 1];
    leaf(c, x, 0.13 + t * t * 0.05, a, Math.min(L, 0.84), 0.045, h, s, l * r.range(0.86, 1.1), { veins: 3, mid: 0.6 });
  }
  c.strokeStyle = hsl(...cols[3]);
  c.lineWidth = 0.09;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0.04, 0.13);
  c.quadraticCurveTo(0.9, 0.05, 1.72, 0.20);
  c.stroke();
};
PAINT.wing0 = wing([[215, 8, 24], [210, 6, 74], [210, 5, 88], [210, 5, 95]]);
PAINT.wing1 = wing([[222, 74, 40], [206, 78, 46], [48, 92, 54], [4, 84, 46]]);
const tail = (cols) => (c, r) => {
  for (let i = 0; i < 9; i++) leaf(c, 0.5, 0.02, 1.57 + (i - 4) * 0.13, 0.94 - Math.abs(i - 4) * 0.05, 0.055, ...cols[i % cols.length], { veins: 4, mid: 0.62 });
};
PAINT.tail0 = tail([[210, 5, 92], [210, 6, 84]]);
PAINT.tail1 = tail([[4, 82, 44], [220, 72, 42], [206, 78, 48]]);
const fly = (h, s, l) => (c) => {
  for (const [y, a, L, W] of [[0.45, -0.55, 0.92, 0.3], [0.52, 0.55, 0.72, 0.26]]) leaf(c, 0.03, y, a, L, W, h, s, l, { veins: 7 });
  c.fillStyle = 'rgba(20,14,10,.8)';
  for (const [x, y] of [[0.78, 0.1], [0.62, 0.84], [0.66, 0.2]]) {
    c.beginPath();
    c.arc(x, y, 0.045, 0, 6.283);
    c.fill();
  }
};
PAINT.fly0 = fly(212, 88, 52);
PAINT.fly1 = fly(32, 94, 54);
PAINT.smoke0 = (c, r) => puff(c, r, 34, 0.46, (a) => `rgba(255,255,255,${a})`);
PAINT.smoke1 = (c, r) => puff(c, r, 22, 0.44, (a) => `rgba(255,255,255,${a * 1.2})`);
PAINT.spark = (c) => radial(c, [[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,240,200,.95)'], [0.4, 'rgba(255,190,90,.25)'], [1, 'rgba(255,160,60,0)']]);
PAINT.drop = (c) => {
  radial(c, [[0, 'rgba(255,255,255,.95)'], [0.3, 'rgba(235,245,250,.75)'], [0.55, 'rgba(220,235,245,.25)'], [1, 'rgba(255,255,255,0)']], 0.42);
};
// Onda de respingo: crista fraca e contínua com bolhas miúdas por cima, falhada em alguns trechos
PAINT.ring = (c, r) => {
  for (const [R, a, n, W] of [[0.41, 0.17, 520, 0.011], [0.30, 0.09, 240, 0.014], [0.20, 0.05, 90, 0.016]]) {
    for (const [w, k] of [[0.055, 0.35], [0.030, 0.6], [0.013, 1]]) {
      c.strokeStyle = `rgba(255,255,255,${a * k})`;
      c.lineWidth = w;
      c.beginPath();
      c.arc(0.5, 0.5, R, 0, 6.283);
      c.stroke();
    }
    const p = r.range(0, 6), q = r.range(0, 6);
    for (let i = 0; i < n; i++) {
      const t = r.range(0, 6.283), g = 0.5 + 0.32 * Math.sin(t * 3 + p) + 0.26 * Math.sin(t * 7 + q), d = R + (r.next() + r.next() - 1) * W * 1.7;
      if (r.next() > g) continue;
      c.fillStyle = `rgba(255,255,255,${r.range(0.18, 0.62)})`;
      c.beginPath();
      c.arc(0.5 + Math.cos(t) * d, 0.5 + Math.sin(t) * d, r.range(0.0025, 0.0085), 0, 6.283);
      c.fill();
    }
  }
};
PAINT.flake = (c) => {
  c.strokeStyle = '#fff';
  c.lineWidth = 0.05;
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    twig(c, [[0.5, 0.5], [0.5 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.4]], 0.06, '#fff');
    for (const s of [0.6, -0.6]) twig(c, [[0.5 + Math.cos(a) * 0.22, 0.5 + Math.sin(a) * 0.22], [0.5 + Math.cos(a) * 0.22 + Math.cos(a + s) * 0.13, 0.5 + Math.sin(a) * 0.22 + Math.sin(a + s) * 0.13]], 0.04, '#fff');
  }
};
PAINT.glow = (c) => radial(c, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.5)'], [0.5, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']]);
PAINT.chip = (c, r) => {
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(0.12, 0.42);
  c.lineTo(0.62, 0.2);
  c.lineTo(0.9, 0.5);
  c.lineTo(0.55, 0.78);
  c.lineTo(0.2, 0.66);
  c.fill();
  c.strokeStyle = 'rgba(120,120,120,.6)';
  c.lineWidth = 0.02;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(0.2, 0.45 + i * 0.05);
    c.lineTo(0.82, 0.36 + i * 0.06);
    c.stroke();
  }
};
PAINT.leaf0 = (c) => leaf(c, 0.05, 0.5, 0, 0.9, 0.26, 96, 48, 36, { veins: 8 });
PAINT.leaf1 = (c) => leaf(c, 0.05, 0.5, 0, 0.9, 0.24, 34, 62, 40, { veins: 8 });
PAINT.splash = (c, r) => {
  for (let i = 0; i < 46; i++) {
    const a = -1.57 + r.range(-0.85, 0.85), L = r.range(0.25, 0.9);
    c.strokeStyle = `rgba(255,255,255,${r.range(0.25, 0.8)})`;
    c.lineWidth = r.range(0.006, 0.02);
    c.beginPath();
    c.moveTo(0.5 + r.range(-0.1, 0.1), 0.97);
    c.quadraticCurveTo(0.5 + Math.cos(a) * L * 0.4, 0.97 + Math.sin(a) * L * 0.8, 0.5 + Math.cos(a) * L * 0.55, 0.97 + Math.sin(a) * L);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath();
    c.arc(0.5 + Math.cos(a) * L * 0.55, 0.97 + Math.sin(a) * L, r.range(0.006, 0.02), 0, 6.283);
    c.fill();
  }
};
const flame = (sd) => (c) => {
  const r = new Rng(sd);
  for (let k = 0; k < 4; k++) {
    const w = 0.34 - k * 0.075, h = 0.94 - k * 0.2, g = c.createLinearGradient(0, 1, 0, 1 - h), a = 0.45 + k * 0.16;
    g.addColorStop(0, `rgba(255,${120 + k * 40},${30 + k * 45},${a})`);
    g.addColorStop(1, `rgba(255,${80 + k * 40},20,0)`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0.5 - w, 0.99);
    c.bezierCurveTo(0.5 - w * 1.3, 0.99 - h * 0.45, 0.5 + r.range(-0.18, 0.05), 0.99 - h * 0.5, 0.5 + r.range(-0.08, 0.08), 0.99 - h);
    c.bezierCurveTo(0.5 + r.range(0.0, 0.2), 0.99 - h * 0.5, 0.5 + w * 1.3, 0.99 - h * 0.4, 0.5 + w, 0.99);
    c.fill();
  }
};
PAINT.flame0 = flame(5);
PAINT.flame1 = flame(9);
PAINT.bubble = (c) => {
  radial(c, [[0, 'rgba(255,255,255,.08)'], [0.72, 'rgba(255,255,255,.16)'], [0.9, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']], 0.45);
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.beginPath();
  c.ellipse(0.36, 0.34, 0.07, 0.045, -0.7, 0, 6.283);
  c.fill();
};
PAINT.petal = (c) => leaf(c, 0.05, 0.5, 0, 0.9, 0.3, 46, 95, 58, { veins: 4 });
PAINT.feather = (c) => leaf(c, 0.05, 0.5, 0, 0.9, 0.13, 210, 6, 82, { veins: 14, mid: 0.6 });
const FX = new Set(['smoke0', 'smoke1', 'spark', 'drop', 'ring', 'flake', 'glow', 'splash', 'flame0', 'flame1', 'bubble']);

export function makeFoliageAtlas(size, aniso) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const A = mk(), B = mk(), a = A.getContext('2d', { willReadFrequently: true }), b = B.getContext('2d', { willReadFrequently: true }), S = size / 8;
  for (const [n, t] of Object.entries(TILE)) {
    const r = new Rng(n.length * 977 + n.charCodeAt(0) * 131 + n.charCodeAt(n.length - 1) * 17);
    a.save();
    a.beginPath();
    a.rect(t[0] * S, t[1] * S, t[2] * S, t[3] * S);
    a.clip();
    a.translate(t[0] * S, t[1] * S);
    a.scale(S, S);
    PAINT[n](a, r);
    a.restore();
  }
  // Espalha a cor para fora da silhueta: evita bordas pretas nos níveis reduzidos
  for (const [n, t] of Object.entries(TILE)) {
    const x = t[0] * S, y = t[1] * S, w = t[2] * S, h = t[3] * S;
    if (FX.has(n)) {
      b.fillStyle = '#fff';
      b.fillRect(x, y, w, h);
      continue;
    }
    b.save();
    b.beginPath();
    b.rect(x, y, w, h);
    b.clip();
    b.globalAlpha = 1;
    // Cor média do bloco como base
    const m = document.createElement('canvas');
    m.width = m.height = 1;
    const mc = m.getContext('2d', { willReadFrequently: true });
    mc.drawImage(A, x, y, w, h, 0, 0, 1, 1);
    const d = mc.getImageData(0, 0, 1, 1).data;
    b.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`;
    b.fillRect(x, y, w, h);
    for (const R of [12, 6, 3, 1.5]) for (let i = 0; i < 8; i++) {
      const q = (i / 8) * 6.283, k = (R * size) / 2048;
      b.drawImage(A, x, y, w, h, x + Math.cos(q) * k, y + Math.sin(q) * k, w, h);
    }
    b.drawImage(A, x, y, w, h, x, y, w, h);
    b.restore();
  }
  const pa = a.getImageData(0, 0, size, size).data, pb = b.getImageData(0, 0, size, size).data;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    let s = y * size * 4, o = (size - 1 - y) * size * 4;
    for (let x = 0; x < size; x++, s += 4, o += 4) {
      out[o] = pb[s];
      out[o + 1] = pb[s + 1];
      out[o + 2] = pb[s + 2];
      out[o + 3] = pa[s + 3];
    }
  }
  for (const n of FX) {
    // Efeitos guardam a cor própria, já que são desenhados sem recorte
    const t = TILE[n];
    for (let y = t[1] * S; y < (t[1] + t[3]) * S; y++) for (let x = t[0] * S; x < (t[0] + t[2]) * S; x++) {
      const s = (y * size + x) * 4, o = ((size - 1 - y) * size + x) * 4;
      if (pa[s + 3] > 0) {
        out[o] = pa[s];
        out[o + 1] = pa[s + 1];
        out[o + 2] = pa[s + 2];
      }
    }
  }
  const tex = new DataTexture(out, size, size, RGBAFormat, UnsignedByteType);
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  tex.userData = { canvas: A };
  return tex;
}
