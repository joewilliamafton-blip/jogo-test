// Recipientes e papéis espalhados pela ilha: corpo, tampa articulada e conteúdo visível depois de aberto.
import { Geo, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { gnoise2 } from '../utils/noise.js';

const K = {
  metal: srgb(0xa7abad), metalD: srgb(0x6c7073), iron: srgb(0x565656), rust: srgb(0x8d5a3c), brass: srgb(0xb08a45), black: srgb(0x26262a), wood: srgb(0x9a7850), woodG: srgb(0x8d8576), woodD: srgb(0x5f4630),
  paper: srgb(0xe6dcc0), cream: srgb(0xd9d2bd), white: srgb(0xe4e2d8), green: srgb(0x3f7f52), orange: srgb(0xe07b2a), leather: srgb(0x6d4429), khaki: srgb(0xb3a47c), olive: srgb(0x6f7048), navy: srgb(0x27384e), red: srgb(0xa33a30), stone: srgb(0x98938a), stoneD: srgb(0x6f6c68), dark: srgb(0x1b1a1a),
};
const BAGS = [srgb(0x7c2f2a), srgb(0x2f5a73), srgb(0x4a4f48), srgb(0xb9823a)];

// Bandeja aberta para cima, com paredes de espessura t
function tray(g, w, h, d, t, col, inn, layer, o = {}) {
  const b = o.bevel ?? 0.012, us = o.us ?? 1.2;
  g.set(col, layer, o.rough ?? 0.8, o.metal ?? 0);
  g.push(0, t / 2, 0).box(w, t, d, { bevel: b, us }).pop();
  for (const s of [-1, 1]) {
    g.push((s * (w - t)) / 2, h / 2, 0).box(t, h, d, { bevel: b, us, ou: s }).pop();
    g.push(0, h / 2, (s * (d - t)) / 2).box(w - t * 1.9, h, t, { bevel: b, us, ov: s }).pop();
  }
  g.set(inn, o.innL ?? L.CLOTH, 1).push(0, t + 0.003, 0).box(w - t * 2, 0.004, d - t * 2, { bevel: 0, ao: () => 0.55 }).pop();
}
// Pano amassado
function rag(g, x, y, z, w, d, col, s) {
  g.set(col, L.CLOTH, 1).push(x, y, z).sheet(6, 5, (u, v) => [(u - 0.5) * w, 0.03 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.022 * gnoise2(u * 3.4 + s, v * 3.1, 7), (v - 0.5) * d], { two: true, rect: [0, 0, w * 2, d * 2] }).pop();
}
const handle = (g, w, y, z, col = K.black) => g.set(col, L.PLASTIC, 0.6).tube([[-w, y, z], [-w * 0.86, y, z + 0.035], [w * 0.86, y, z + 0.035], [w, y, z]], 0.011, 6);

// body/lid: desenham em torno da base do recipiente (cheia: fechada, o conteúdo não aparece e não é desenhado). hinge: eixo da dobradiça. col: meia-caixa de colisão
export const LOOT = {
  mala: {
    text: 'Abrir a mala', snd: 'ziper', hinge: [0, 0.135, -0.225], axis: 'x', open: -1.9, col: [0.34, 0.13, 0.23], y: 0.22, cad: [0.2, 0.108, 0.252],
    body(g, c, o, cheia) {
      tray(g, 0.68, 0.135, 0.46, 0.022, c, K.navy, L.PLASTIC);
      for (const s of [-1, 1]) g.set(K.metalD, L.RUST, 0.4, 0.8).push(s * 0.2, 0.118, 0.235).box(0.05, 0.035, 0.012, { bevel: 0.003 }).pop();
      handle(g, 0.09, 0.09, 0.23);
      if (cheia) return;
      rag(g, -0.12, 0.07, 0.02, 0.36, 0.36, K.cream, 1);
      rag(g, 0.15, 0.085, -0.04, 0.32, 0.30, K.red, 5);
      rag(g, 0.13, 0.075, 0.12, 0.30, 0.18, K.khaki, 9);
    },
    lid(g, c) {
      g.push(0, 0.135, 0.225, 0, 0, Math.PI);
      tray(g, 0.68, 0.125, 0.46, 0.022, c, K.navy, L.PLASTIC);
      g.set(c.map((v) => v * 0.6), L.PLASTIC, 0.8);
      for (let i = -2; i <= 2; i++) g.push(i * 0.122, 0.001, 0).box(0.02, 0.012, 0.45, { bevel: 0.004 }).pop();
      g.pop();
    },
  },
  maleta: {
    text: 'Abrir os primeiros socorros', snd: 'trinco', hinge: [0, 0.09, -0.13], axis: 'x', open: -1.8, col: [0.2, 0.09, 0.13], y: 0.16,
    body(g, c, o, cheia) {
      tray(g, 0.40, 0.09, 0.26, 0.014, K.orange, K.white, L.PLASTIC, { innL: L.PLASTIC });
      handle(g, 0.06, 0.07, 0.13);
      if (cheia) return;
      g.set(K.white, L.CLOTH, 1).push(-0.09, 0.052, 0.02, 0, 0, Math.PI / 2).cyl(0.035, 0.035, 0.09, 12).pop();
      g.push(-0.10, 0.055, -0.06, 0, 0.4, Math.PI / 2).cyl(0.03, 0.03, 0.07, 12).pop();
      g.set(K.green, L.PLASTIC, 0.5).push(0.09, 0.045, 0.02).box(0.11, 0.05, 0.07, { bevel: 0.008 }).pop();
      g.set(K.red, L.PLASTIC, 0.5).push(0.10, 0.045, -0.06, 0, 0.3, 0).box(0.08, 0.04, 0.05, { bevel: 0.006 }).pop();
    },
    lid(g) {
      g.push(0, 0.075, 0.13, 0, 0, Math.PI);
      tray(g, 0.40, 0.075, 0.26, 0.014, K.orange, K.white, L.PLASTIC, { innL: L.PLASTIC });
      g.set(K.white, L.PLASTIC, 0.7).push(0, -0.002, 0).box(0.20, 0.006, 0.16, { bevel: 0.002 }).pop();
      g.set(K.green, L.PLASTIC, 0.7).push(0, -0.005, 0).box(0.032, 0.006, 0.11, { bevel: 0.001 }).box(0.11, 0.006, 0.032, { bevel: 0.001 }).pop();
      g.pop();
    },
  },
  mochila: {
    text: 'Vasculhar a mochila', snd: 'ziper', hinge: [0, 0.20, -0.20], axis: 'x', open: -1.5, col: [0.2, 0.12, 0.26], y: 0.2,
    body(g, c) {
      const m = K.olive;
      g.set(m, L.CANVAS, 1).push(0, 0.115, 0.0).ball(0.20, 0.115, 0.27, 18, 12, (d) => 1 + 0.16 * (Math.abs(d[0]) ** 3 + Math.abs(d[2]) ** 3), { us: 3 }).pop();
      g.push(0, 0.16, 0.10).ball(0.13, 0.085, 0.12, 14, 8, (d) => 1 + 0.14 * Math.abs(d[0]) ** 3, { us: 2 }).pop();
      for (const s of [-1, 1]) {
        g.push(s * 0.195, 0.09, 0.03).ball(0.05, 0.07, 0.12, 10, 7).pop();
        g.set(m.map((v) => v * 0.6), L.CANVAS, 1).tube([[s * 0.10, 0.10, -0.25], [s * 0.15, 0.05, -0.34], [s * 0.20, 0.02, -0.18], [s * 0.21, 0.015, 0.06], [s * 0.16, 0.04, 0.22]], 0.026, 6, { flat: 0.35 });
        g.set(K.leather, L.LEATHER, 0.9).push(s * 0.07, 0.232, 0.03, 0.25, 0, 0).box(0.024, 0.008, 0.20, { bevel: 0.002 }).pop();
        g.set(m, L.CANVAS, 1);
      }
      g.set(K.dark, L.CLOTH, 1).push(0, 0.175, -0.13, -0.5, 0, 0).ball(0.13, 0.03, 0.07, 12, 6).pop();
    },
    lid(g) {
      g.set(K.olive.map((v) => v * 0.86), L.CANVAS, 1).sheet(8, 6, (u, v) => {
        const x = (u - 0.5) * 0.36;
        return [x * (1 - v * 0.12), 0.035 * Math.cos(x * 7) - v * v * 0.05 + 0.02, v * 0.27];
      }, { two: true, rect: [0, 0, 1, 0.8] });
    },
  },
  caixote: {
    text: 'Abrir o caixote', snd: 'tabua', hinge: [0, 0.46, -0.27], axis: 'x', open: -1.95, col: [0.40, 0.24, 0.28], y: 0.45,
    body(g, c, o) {
      const w = 0.8, d = 0.56, h = 0.46, col = o?.col || K.woodG;
      g.set(col.map((v) => v * 0.7), L.PLANK, 1).push(0, 0.02, 0).box(w - 0.04, 0.03, d - 0.04, { bevel: 0.004, us: 1.2 }).pop();
      for (let k = 0; k < 3; k++) {
        const y = 0.075 + k * 0.148;
        g.set(col.map((v) => v * (0.86 + 0.12 * ((k * 7) % 3))), L.PLANK, 1);
        for (const s of [-1, 1]) g.push(0, y, (s * (d - 0.03)) / 2).box(w, 0.138, 0.026, { bevel: 0.005, us: 1.2, ou: k * 0.4 + s }).pop().push((s * (w - 0.03)) / 2, y, 0, 0, Math.PI / 2, 0).box(d - 0.05, 0.138, 0.026, { bevel: 0.005, us: 1.2, ou: k * 0.3 }).pop();
      }
      g.set(col, L.PLANK, 1);
      for (const s of [-1, 1]) for (const z of [-1, 1]) g.push((s * (w - 0.09)) / 2, h / 2, (z * (d + 0.014)) / 2).box(0.075, h, 0.022, { bevel: 0.005, us: 1.4 }).pop();
      g.set(K.khaki, L.LEAF, 1).push(0, 0.2, 0).sheet(8, 6, (u, v) => [(u - 0.5) * 0.72, 0.05 * gnoise2(u * 5, v * 5, 2), (v - 0.5) * 0.48], { two: true }).pop();
    },
    lid(g, c, o) {
      const col = o?.col || K.woodG;
      for (let k = 0; k < 4; k++) g.set(col.map((v) => v * (0.9 + 0.1 * (k % 2))), L.PLANK, 1).push(0, 0.012, 0.07 + k * 0.14).box(0.80, 0.022, 0.132, { bevel: 0.005, us: 1.2, ou: k * 0.37 }).pop();
      for (const s of [-1, 1]) g.push(s * 0.30, 0.03, 0.27).box(0.07, 0.02, 0.54, { bevel: 0.005, us: 1.4 }).pop();
    },
  },
  bau: {
    text: 'Abrir o baú', snd: 'dobradica', hinge: [0, 0.36, -0.26], axis: 'x', open: -1.7, col: [0.42, 0.26, 0.27], y: 0.42,
    body(g) {
      tray(g, 0.84, 0.36, 0.54, 0.035, K.woodD, K.red, L.PLANK, { us: 1, bevel: 0.01 });
      g.set(K.iron, L.RUST, 0.7, 0.7);
      for (const x of [-0.36, 0, 0.36]) for (const s of [-1, 1]) g.push(x, 0.18, s * 0.272).box(0.05, 0.36, 0.012, { bevel: 0.003 }).pop();
      for (const s of [-1, 1]) g.push(s * 0.422, 0.06, 0).box(0.012, 0.05, 0.54, { bevel: 0.003 }).pop().tube([[s * 0.425, 0.24, -0.08], [s * 0.46, 0.20, -0.06], [s * 0.465, 0.185, 0], [s * 0.46, 0.20, 0.06], [s * 0.425, 0.24, 0.08]], 0.010, 6);
      g.push(0, 0.28, 0.28).box(0.11, 0.13, 0.016, { bevel: 0.004 }).pop();
      rag(g, 0.02, 0.10, 0, 0.6, 0.36, K.khaki, 3);
    },
    lid(g) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * ((i + 0.5) / n);
        g.set(K.woodD.map((v) => v * (0.9 + (i % 3) * 0.1)), L.PLANK, 1).push(0, Math.sin(a) * 0.17, 0.26 - Math.cos(a) * 0.255, Math.PI / 2 - a + (a > Math.PI / 2 ? 0 : 0), 0, 0).box(0.84, 0.028, 0.135, { bevel: 0.005, us: 1, ou: i * 0.3 }).pop();
      }
      g.set(K.woodD, L.PLANK, 1);
      for (const s of [-1, 1]) {
        const P = [];
        for (let i = 0; i <= 8; i++) P.push([Math.sin((i / 8) * Math.PI) * 0.165, 0.26 - Math.cos((i / 8) * Math.PI) * 0.25]);
        const x = s * 0.405, c = P.map(([y, z]) => g.v(x, y, z, s, 0, 0, z * 2, y * 2)), e = P.map(([y, z]) => g.v(x - s * 0.02, y, z, -s, 0, 0, z * 2, y * 2, 0.6));
        for (let i = 1; i < P.length - 1; i++) s > 0 ? (g.tri(c[0], c[i + 1], c[i]), g.tri(e[0], e[i], e[i + 1])) : (g.tri(c[0], c[i], c[i + 1]), g.tri(e[0], e[i + 1], e[i]));
      }
      g.set(K.iron, L.RUST, 0.7, 0.7);
      for (const x of [-0.36, 0, 0.36]) {
        const p = [];
        for (let i = 0; i <= 10; i++) p.push([x, Math.sin((i / 10) * Math.PI) * 0.188 + 0.002, 0.26 - Math.cos((i / 10) * Math.PI) * 0.274]);
        g.tube(p, 0.026, 5, { flat: 0.3, up: [1, 0, 0] });
      }
      g.push(0, 0.0, 0.535).box(0.05, 0.10, 0.014, { bevel: 0.004 }).pop();
    },
  },
  carrinho: {
    text: 'Abrir o carrinho de bordo', snd: 'trinco', hinge: [-0.15, 0.10, 0.39], axis: 'y', open: -2.0, col: [0.16, 0.51, 0.40], y: 0.6,
    body(g) {
      g.set(K.metal, L.PAINT, 0.45, 0.6);
      for (const s of [-1, 1]) g.push(s * 0.148, 0.55, 0).box(0.014, 0.90, 0.78, { bevel: 0.004, us: 0.6 }).pop();
      g.push(0, 0.55, -0.383).box(0.30, 0.90, 0.014, { bevel: 0.004, us: 0.6 }).pop().push(0, 1.01, 0).box(0.32, 0.035, 0.81, { bevel: 0.012, us: 0.6 }).pop().push(0, 0.10, 0).box(0.31, 0.03, 0.79, { bevel: 0.008 }).pop();
      g.set(K.dark, L.PLASTIC, 1).push(0, 0.55, -0.37).box(0.28, 0.86, 0.01, { bevel: 0 }).pop();
      g.set(K.metalD, L.RUST, 0.5, 0.7);
      for (let i = 0; i < 5; i++) g.push(0, 0.24 + i * 0.155, 0.0).box(0.28, 0.012, 0.74, { bevel: 0.002 }).pop();
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if ((i * 3 + s) % 4) g.set(i % 2 ? K.white : K.orange, L.PLASTIC, 0.6).push(s * 0.065, 0.285 + i * 0.155, 0.24).box(0.11, 0.075, 0.18, { bevel: 0.008 }).pop();
      g.set(K.black, L.PLASTIC, 0.9);
      for (const s of [-1, 1]) for (const z of [-0.32, 0.32]) g.push(s * 0.12, 0.05, z, 0, 0, Math.PI / 2).push(0, -0.015, 0).cyl(0.05, 0.05, 0.03, 12).pop().pop();
    },
    lid(g) {
      g.set(K.metal, L.PAINT, 0.45, 0.6).push(0.15, 0.45, 0).box(0.30, 0.89, 0.018, { bevel: 0.005, us: 0.6 }).pop();
      g.set(K.red, L.PLASTIC, 0.6).push(0.26, 0.62, 0.014).box(0.03, 0.09, 0.012, { bevel: 0.004 }).pop();
    },
  },
  escotilha: {
    text: 'Abrir a escotilha', snd: 'chapa', hinge: [0, 0.085, -0.30], axis: 'x', open: -1.75, col: [0.33, 0.045, 0.31], y: 0.15,
    body(g) {
      tray(g, 0.66, 0.085, 0.62, 0.03, K.metalD, K.dark, L.PAINT, { rough: 0.7, metal: 0.5, innL: L.PLASTIC });
      g.set(K.red, L.ROPE, 1).tube([[-0.18, 0.04, 0.2], [-0.05, 0.06, 0.08], [0.1, 0.04, 0.12], [0.2, 0.05, -0.1]], 0.010, 5).set(K.navy, L.ROPE, 1).tube([[-0.2, 0.04, -0.12], [0.02, 0.055, -0.04], [0.22, 0.04, 0.16]], 0.010, 5);
      for (const [x, z] of [[-0.29, 0.27], [0.29, 0.27], [-0.29, -0.27], [0.29, -0.27]]) g.set(K.iron, L.RUST, 0.5, 0.9).push(x, 0.088, z).cyl(0.011, 0.011, 0.006, 8).pop();
    },
    lid(g) {
      g.set(K.orange, L.PAINT, 0.7, 0.35).push(0, 0.01, 0.30).box(0.62, 0.02, 0.58, { bevel: 0.006, us: 0.7 }).pop();
      g.set(K.iron, L.RUST, 0.5, 0.9).push(0, 0.024, 0.52).box(0.13, 0.010, 0.05, { bevel: 0.003 }).pop();
    },
  },
  armario: {
    text: 'Abrir o armário', snd: 'chapa', hinge: [-0.30, 0.06, 0.21], axis: 'y', open: -1.9, col: [0.31, 0.92, 0.22], y: 1.0,
    body(g, c, o) {
      const m = o?.col || K.olive;
      g.set(m, L.PAINT, 0.75, 0.3);
      for (const s of [-1, 1]) g.push(s * 0.30, 0.93, 0).box(0.02, 1.82, 0.42, { bevel: 0.005, us: 0.5 }).pop();
      g.push(0, 0.93, -0.20).box(0.60, 1.82, 0.02, { bevel: 0.005, us: 0.5 }).pop().push(0, 1.83, 0).box(0.63, 0.025, 0.44, { bevel: 0.006, us: 0.5 }).pop().push(0, 0.05, 0).box(0.63, 0.06, 0.42, { bevel: 0.006, us: 0.5 }).pop();
      for (const y of [0.55, 1.0, 1.42]) g.push(0, y, 0).box(0.58, 0.018, 0.38, { bevel: 0.003, us: 0.5 }).pop();
      for (const [x, y, w, h, q] of [[-0.14, 0.64, 0.18, 0.16, K.khaki], [0.13, 0.62, 0.14, 0.12, K.rust], [-0.1, 1.09, 0.22, 0.16, K.navy], [0.16, 1.07, 0.1, 0.12, K.cream], [0.02, 1.50, 0.3, 0.13, K.cream], [0.05, 0.20, 0.36, 0.22, K.woodG]]) g.set(q, L.CANVAS, 1).push(x, y, -0.04).box(w, h, 0.2, { bevel: 0.012, us: 1 }).pop();
    },
    lid(g, c, o) {
      const m = (o?.col || K.olive).map((v) => v * 1.08);
      g.set(m, L.PAINT, 0.75, 0.3).push(0.30, 0.87, 0).box(0.59, 1.72, 0.02, { bevel: 0.005, us: 0.5 }).pop();
      g.set(K.iron, L.RUST, 0.6, 0.7).push(0.53, 0.88, 0.022).box(0.025, 0.12, 0.02, { bevel: 0.004 }).pop();
      for (let i = 0; i < 4; i++) g.set(m.map((v) => v * 0.45), L.PAINT, 0.9).push(0.30, 1.50 + i * 0.035, 0.012).box(0.24, 0.010, 0.006, { bevel: 0 }).pop();
    },
  },
  urna: {
    text: 'Empurrar a laje', snd: 'pedra', hinge: [-0.36, 0.56, -0.18], axis: 'y', open: -0.95, col: [0.46, 0.30, 0.32], y: 0.55,
    body(g, c, o) {
      const m = o?.col || K.stone;
      tray(g, 0.92, 0.56, 0.62, 0.09, m, K.dark, L.ROCK, { us: 0.6, bevel: 0.022, innL: L.LEAF });
      g.set(m, L.ROCK, 1).push(0, 0.045, 0).box(1.02, 0.09, 0.72, { bevel: 0.022, us: 0.6 }).pop();
      for (const x of [-0.26, 0, 0.26]) g.set(m.map((v) => v * 0.55), L.ROCK, 1).push(x, 0.33, 0.312).box(0.16, 0.22, 0.010, { bevel: 0.004, us: 1 }).pop();
    },
    lid(g, c, o) {
      const m = o?.col || K.stone;
      g.set(m, L.ROCK, 1).push(0.36, 0.055, 0.18).box(1.0, 0.11, 0.70, { bevel: 0.03, us: 0.6 }).push(0, 0.055, 0).box(0.72, 0.05, 0.44, { bevel: 0.02, us: 0.6 }).pop().pop();
    },
  },
};
const cache = new Map();
export function lootGeo(kind, part, ci = 0, o) {
  const k = `${kind}|${part}|${ci}|${o?.key || ''}`;
  if (!cache.has(k)) {
    const g = new Geo(), T = LOOT[kind], c = BAGS[ci % BAGS.length];
    // Fechada, a peça vai para a placa de vídeo numa malha só: metade dos desenhos
    if (part === 'fechada') {
      T.body(g, c, o, true);
      g.push(...T.hinge);
      T.lid(g, c, o);
      g.pop();
    } else T[part](g, c, o);
    cache.set(k, g.build());
  }
  return cache.get(k);
}

// ---- Papéis, gravador, caderno, placa e foto ----
const sheet = (g, w, d, col, cu = 0.012, s = 0) => g.set(col, L.PAPER, 1).sheet(5, 6, (u, v) => [(u - 0.5) * w, 0.004 + cu * ((2 * u - 1) ** 2 * 0.7 + gnoise2(u * 2 + s, v * 2, 5) * 0.6 + 0.3), (v - 0.5) * d], { two: true, rect: [0, 0, 1, 1] });
const NOTE = {
  folha(g) {
    sheet(g, 0.21, 0.29, K.paper);
    for (let i = 0; i < 9; i++) g.set(srgb(0x4a4438), L.PLASTIC, 1).push(-0.012 + (i % 3) * 0.004, 0.012, -0.10 + i * 0.024).box(0.14 - ((i * 5) % 4) * 0.012, 0.001, 0.0035, { bevel: 0 }).pop();
  },
  bilhete(g) {
    g.push(0, 0, 0, 0, 0.2, 0);
    sheet(g, 0.15, 0.10, K.cream, 0.02, 3);
    for (let i = 0; i < 4; i++) g.set(srgb(0x2c3f66), L.PLASTIC, 1).push(0, 0.017, -0.03 + i * 0.02).box(0.10 - (i % 2) * 0.02, 0.001, 0.003, { bevel: 0 }).pop();
    g.pop();
  },
  carta(g) {
    g.set(K.cream, L.PAPER, 1).sheet(12, 8, (u, v) => [(u - 0.5) * 0.56, 0.006 + 0.012 * Math.abs(Math.sin(u * Math.PI * 4)) * (0.5 + v * 0.5), (v - 0.5) * 0.40], { two: true, rect: [0, 0, 1, 1] });
  },
  gravador(g) {
    g.set(K.orange, L.PAINT, 0.7, 0.2).push(0, 0.065, 0).box(0.32, 0.13, 0.18, { bevel: 0.014, us: 0.8 }).pop();
    g.push(0.11, 0.15, 0, 0, 0, Math.PI / 2).push(0, -0.09, 0).cyl(0.055, 0.055, 0.18, 16).pop().pop();
    g.set(K.white, L.PLASTIC, 0.7).push(-0.05, 0.132, 0.02).box(0.16, 0.003, 0.05, { bevel: 0 }).pop();
    g.set(K.metal, L.RUST, 0.4, 0.8).push(-0.165, 0.06, 0).box(0.012, 0.07, 0.10, { bevel: 0.003 }).pop();
  },
  diario(g) {
    g.set(K.leather, L.LEATHER, 0.9).push(0, 0.006, 0).box(0.32, 0.010, 0.22, { bevel: 0.004, us: 1.5 }).pop();
    for (const s of [-1, 1]) g.set(K.paper, L.PAPER, 1).push(s * 0.078, 0.016, 0, 0, 0, s * 0.05).box(0.148, 0.018, 0.205, { bevel: 0.004, us: 1 }).pop();
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.set(srgb(0x4a4438), L.PLASTIC, 1).push(s * 0.078, 0.0265, -0.078 + i * 0.024, 0, 0, s * 0.05).box(0.11 - ((i * 3 + s) % 3) * 0.012, 0.001, 0.003, { bevel: 0 }).pop();
  },
  placa(g) {
    g.set(K.stone, L.ROCK, 1).push(0, 0.42, 0, -0.10, 0, 0).box(0.66, 0.9, 0.12, { bevel: 0.03, us: 0.8 }).pop();
    for (let i = 0; i < 6; i++) g.set(K.stoneD.map((v) => v * 0.4), L.ROCK, 1).push(0, 0.70 - i * 0.075, 0.093 - i * 0.0075, -0.10, 0, 0).box(0.44 - ((i * 5) % 3) * 0.05, 0.018, 0.01, { bevel: 0 }).pop();
  },
  // Crachá de plástico com cordão: faixa da empresa, retrato e duas linhas de texto
  cracha(g) {
    g.set(K.white, L.PLASTIC, 0.35).push(0, 0.0035, 0).box(0.060, 0.0022, 0.092, { bevel: 0.0008 }).pop();
    g.set(srgb(0x1f4b63), L.PLASTIC, 0.35).push(0, 0.0048, -0.034).box(0.059, 0.0006, 0.020, { bevel: 0 }).pop();
    g.set(srgb(0xa9bcc6), L.PLASTIC, 0.35).push(-0.013, 0.0048, -0.004).box(0.026, 0.0006, 0.032, { bevel: 0 }).pop();
    g.set(srgb(0x6b4a36), L.PLASTIC, 0.6).push(-0.013, 0.0052, -0.007).cyl(0.0062, 0.0062, 0.0006, 14).pop();
    g.set(srgb(0x2f3f35), L.PLASTIC, 0.6).push(-0.013, 0.0052, 0.007).box(0.020, 0.0006, 0.010, { bevel: 0 }).pop();
    for (const [z, w, h] of [[0.022, 0.044, 0.0050], [0.032, 0.050, 0.0024], [0.038, 0.036, 0.0024]]) g.set(srgb(0x22282c), L.PLASTIC, 0.6).push(0, 0.0048, z).box(w, 0.0006, h, { bevel: 0 }).pop();
    g.set(K.metal, L.STEEL, 0.35, 1).push(0, 0.005, -0.050).box(0.010, 0.004, 0.012, { bevel: 0.001 }).pop();
    g.set(srgb(0xc9702a), L.CLOTH, 0.9).tube([[0, 0.005, -0.056], [0.030, 0.004, -0.085], [0.085, 0.004, -0.080], [0.120, 0.004, -0.030], [0.098, 0.004, 0.030], [0.060, 0.007, 0.040], [0.028, 0.009, 0.018], [-0.030, 0.009, 0.052], [-0.075, 0.004, 0.028], [-0.070, 0.004, -0.050], [-0.028, 0.004, -0.084], [0, 0.005, -0.056]], 0.0026, 5);
  },
  foto(g) {
    sheet(g, 0.13, 0.10, K.white, 0.012, 7);
    g.set(srgb(0x7a6a52), L.PLASTIC, 0.4).push(0, 0.0165, -0.004).box(0.11, 0.001, 0.072, { bevel: 0 }).pop();
    g.set(srgb(0x3a3228), L.PLASTIC, 0.5).push(-0.02, 0.018, 0.006).box(0.018, 0.001, 0.036, { bevel: 0 }).pop().push(0.012, 0.018, 0.008).box(0.016, 0.001, 0.032, { bevel: 0 }).pop();
  },
};
const nc = new Map();
export function noteGeo(k) {
  if (!nc.has(k)) {
    const g = new Geo();
    NOTE[k](g);
    nc.set(k, g.build());
  }
  return nc.get(k);
}

// Cadeado de latão: 'arco' é o aro de aço, 'corpo' o bloco com a fechadura. Origem no meio do bloco
export function cadeadoGeo(part) {
  const k = 'cadeado|' + part;
  if (!cache.has(k)) {
    const g = new Geo();
    if (part === 'arco') g.set(K.metal, L.STEEL, 0.35, 1).tube([[-0.015, 0.006, 0], [-0.015, 0.032, 0], [-0.010, 0.045, 0], [0, 0.050, 0], [0.010, 0.045, 0], [0.015, 0.032, 0], [0.015, 0.006, 0]], 0.0042, 7);
    else {
      g.set(K.brass, L.STEEL, 0.55, 0.9).push(0, -0.010, 0).box(0.050, 0.042, 0.020, { bevel: 0.005, us: 3 }).pop();
      g.set(K.black, L.PLASTIC, 0.9).push(0, -0.018, 0.0102, Math.PI / 2, 0, 0).cyl(0.0052, 0.0052, 0.0012, 10).pop();
    }
    cache.set(k, g.build());
  }
  return cache.get(k);
}
