// Modelos procedurais de árvores e plantas. Madeira usa a textura de objetos; folhas usam o atlas (camada -1).
// aMat das folhas: x = -1, y = fase, z = flexibilidade, w = translucidez.  Da madeira: x = camada, y = rugosidade, z = flexibilidade, w = 0
import { Matrix4 } from 'three';
import { Geo, srgb, norm, cross, sub, rockShape } from '../utils/geo.js';
import { Rng } from '../utils/noise.js';
import { uvRect } from './foliage-atlas.js';
import { LAYER } from '../render/textures.js';
import { ORE } from './veg-material.js';

const wood = (g, col, layer, flex = 0) => {
  g.set(col, layer, 1, flex, 0);
};
const leafy = (g, tint, phase, flex, sss = 1) => {
  g.col = tint;
  g.mat = [-1, phase, flex, sss];
};

// Cartão de folhas: grade levemente curva, normais apontando para fora da copa
function card(g, r, c, dir, size, tile, ctr, rad, o = {}) {
  const R = uvRect(tile), up = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let X = norm(cross(up, dir)), Y = norm(cross(dir, X));
  const a = r.range(0, 6.283), ca = Math.cos(a), sa = Math.sin(a);
  const U = X.map((v, i) => v * ca + Y[i] * sa), W = X.map((v, i) => -v * sa + Y[i] * ca);
  const s = size / 2, n = o.seg ?? 1, bow = (o.bow ?? 0.16) * size;
  const depth = Math.min(1, Math.hypot(c[0] - ctr[0], (c[1] - ctr[1]) * 1.15, c[2] - ctr[2]) / rad);
  const a0 = o.ao0 ?? 0.34, ao = a0 + (1 - a0) * depth * depth, hv = r.range(0.84, 1.14);
  leafy(g, [hv * r.range(0.93, 1.08), hv, hv * r.range(0.9, 1.05)].map((v, i) => v * (o.tint?.[i] ?? 1)), r.next(), o.flex ?? 1, o.sss ?? 1);
  g.sheet(n, n, (u, v) => {
    const p = u * 2 - 1, q = v * 2 - 1, k = -(p * p + q * q) * bow * 0.5;
    return [0, 1, 2].map((i) => c[i] + (U[i] * p + W[i] * q) * s + dir[i] * k);
  }, { rect: R, ao: () => ao, normal: (P, nn) => {
    const d = [P[0] - ctr[0], (P[1] - ctr[1]) * 1.1 + rad * 0.12, P[2] - ctr[2]], l = Math.hypot(...d) || 1;
    return norm([d[0] / l + nn[0] * 0.18, d[1] / l + Math.abs(nn[1]) * 0.22, d[2] / l + nn[2] * 0.18]);
  } });
}

// Tira dobrada (palma, bananeira, samambaia, pinheiro): eixo com queda e dobra em V
function strip(g, r, base, yaw, pitch, L, W, tile, o = {}) {
  const R = uvRect(tile), n = o.seg ?? 5, droop = o.droop ?? 1, fold = o.fold ?? 0.28, pts = [];
  let p = [...base], a = pitch;
  const st = L / n, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let i = 0; i <= n; i++) {
    pts.push([p[0], p[1], p[2], a]);
    p = [p[0] + Math.cos(a) * st * cy, p[1] + Math.sin(a) * st, p[2] + Math.cos(a) * st * sy];
    a -= (droop / n) * (0.6 + i / n);
  }
  const hv = r.range(0.86, 1.12);
  leafy(g, [hv, hv, hv].map((v, i) => v * (o.tint?.[i] ?? 1)), r.next(), o.flex ?? 1, o.sss ?? 1);
  const w = o.flat ? 1 : 2;
  g.sheet(w, n, (u, v) => {
    const q = pts[Math.round(v * n)], s = (u * 2 - 1) * W * 0.5, up = Math.abs(u * 2 - 1) * W * fold * -1, tx = -sy, tz = cy, na = q[3] + 1.5708;
    return [q[0] + tx * s + Math.cos(na) * cy * up, q[1] + Math.sin(na) * up, q[2] + tz * s + Math.cos(na) * sy * up];
  }, { rect: R, ao: (u, v) => (o.ao0 ?? 0.45) + (1 - (o.ao0 ?? 0.45)) * v, normal: (P, nn, u, v) => {
    const s = nn[1] < 0 ? -1 : 1;
    return norm([nn[0] * s * 0.6 + cy * 0.25 * v, nn[1] * s * 0.6 + 0.6, nn[2] * s * 0.6 + sy * 0.25 * v]);
  } });
}

function bent(r, a, dir, L, n, grav, wob) {
  const pts = [a];
  let d = [...dir], p = a;
  for (let i = 0; i < n; i++) {
    d = norm([d[0] + r.range(-wob, wob), d[1] + r.range(-wob, wob) + grav, d[2] + r.range(-wob, wob)]);
    p = [p[0] + (d[0] * L) / n, p[1] + (d[1] * L) / n, p[2] + (d[2] * L) / n];
    pts.push(p);
  }
  pts.dir = d;
  return pts;
}
const at = (pts, t) => {
  const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i;
  return [0, 1, 2].map((q) => pts[i][q] + (pts[i + 1][q] - pts[i][q]) * k);
};

// Árvore de copa larga
function broad(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), H = o.h;
    const bark = o.bark, seg = [9, 5, 4][lod];
    const trunk = bent(r, [0, -0.35, 0], [r.range(-0.06, 0.06), 1, r.range(-0.06, 0.06)], H * o.fork + 0.35, [7, 4, 3][lod], 0.02, o.wob ?? 0.05);
    const R0 = o.r, but = o.buttress || 0;
    const rad = (t, a) => {
      const y = t * (H * o.fork + 0.35), fl = Math.exp(-y * (but ? 0.62 : 2.0));
      return R0 * (1 - t * 0.42) * (1 + fl * (0.55 + but * (0.6 + 0.9 * Math.pow(Math.abs(Math.sin(a * 2.5 + 0.6)), 3)))) * (1 + 0.05 * Math.sin(a * 3 + t * 6));
    };
    wood(g, bark, o.layer, 0);
    g.tube(trunk, rad, but && lod === 0 ? 20 : seg, { us: Math.max(1, Math.round(R0 * 5)), vs: 0.55, ao: (t) => 0.5 + 0.5 * Math.min(1, t * 5) });
    const top = trunk[trunk.length - 1], cr = o.crown, ctr = [top[0], H - cr * (o.squash ?? 0.75) * 0.95, top[2]], tips = [];
    const nB = o.branches;
    for (let i = 0; i < nB; i++) {
      const t = 0.72 + 0.28 * (i / nB), a = i * 2.4 + r.range(-0.3, 0.3), s = at(trunk, t);
      const el = o.up + r.range(-0.15, 0.25) + (i / nB) * 0.35, d = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)];
      const L = cr * r.range(0.72, 1.02) * (1 - (i / nB) * 0.18), b = bent(r, s, d, L, lod === 0 ? 5 : 3, o.grav ?? 0.05, 0.16), br = R0 * 0.42 * r.range(0.8, 1.1);
      wood(g, bark, o.layer, 0.25);
      if (lod === 0) {
        // Colarinho: o galho sai de dentro do tronco subindo rente a ele e engrossa na base, como madeira de verdade
        const rt = rad(t, a) * 0.92, V = [[s[0], s[1] - rt * 1.5, s[2]], [0, 1, 2].map((k) => s[k] + d[k] * rt * 0.55 - (k === 1 ? rt * 0.42 : 0)), [0, 1, 2].map((k) => s[k] + d[k] * rt * 1.35), ...b.slice(1)];
        const R = [rt * 0.8, br * 1.42, br * 1.12, ...b.slice(1).map((_, k) => br * (1 - ((k + 1) / (b.length - 1)) * 0.78))];
        g.tube(V, R, 7, { us: 1, vs: 0.6, ao: (q) => 0.55 + 0.45 * Math.min(1, q * 3.2) });
      } else g.tube(b, (q) => br * (1 - q * 0.78), 3, { us: 1, vs: 0.6 });
      tips.push([b[b.length - 1], b.dir, 1]);
      const nS = lod === 0 ? 3 : 0;
      for (let j = 0; j < 3; j++) {
        const q = 0.42 + j * 0.2, c = at(b, q), aa = a + (j % 2 ? 1 : -1) * r.range(0.6, 1.2), e = el + r.range(-0.2, 0.5), dd = [Math.cos(aa) * Math.cos(e), Math.sin(e), Math.sin(aa) * Math.cos(e)], ll = L * 0.46;
        const e1 = [0, 1, 2].map((k) => c[k] + dd[k] * ll);
        if (nS) {
          wood(g, bark, o.layer, 0.5);
          g.tube([c, [0, 1, 2].map((k) => (c[k] + e1[k]) / 2 + (k === 1 ? 0.06 : 0)), e1], [br * 0.42, br * 0.3, br * 0.12], 4, { us: 1, vs: 0.6 });
        }
        tips.push([e1, dd, 0.9]);
      }
    }
    // Copa: cartões nas pontas mais preenchimento em casca
    const N = o.cards, step = [1, 3, 5][lod], sz = o.card * [1, 1.62, 2.1][lod];
    let k = 0;
    for (const [p, d, s] of tips) for (let j = 0; j < 3; j++) {
      const q = [p[0] + r.gauss() * o.card * 0.42, p[1] + r.gauss() * o.card * 0.32, p[2] + r.gauss() * o.card * 0.42], dir = norm([d[0] + r.range(-0.7, 0.7), d[1] + r.range(-0.2, 0.9), d[2] + r.range(-0.7, 0.7)]), z = sz * s * r.range(0.82, 1.15);
      if (k++ % step === 0) card(g, r, q, dir, z, o.tile, ctr, cr, { seg: lod ? 1 : 2, tint: o.tint, sss: o.sss, ao0: o.ao0 });
    }
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N * (o.open ?? 1.25), q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + r.range(-0.2, 0.2), k2 = r.range(0.72, 1.0);
      const p = [ctr[0] + Math.cos(a) * q * cr * k2, ctr[1] + y * cr * (o.squash ?? 0.75) * k2, ctr[2] + Math.sin(a) * q * cr * k2], dir = norm([Math.cos(a) * q + r.range(-0.4, 0.4), y + r.range(-0.1, 0.6), Math.sin(a) * q + r.range(-0.4, 0.4)]);
      const z = sz * r.range(0.8, 1.15);
      if (i % step === 0) card(g, r, p, dir, z, o.tile2 && i % 3 === 0 ? o.tile2 : o.tile, ctr, cr, { seg: lod ? 1 : 2, tint: o.tint, sss: o.sss, ao0: o.ao0 });
    }
    if (o.hang && lod < 2) for (let i = 0; i < o.hang; i++) {
      const a = i * 2.4, q = cr * r.range(0.35, 0.9);
      const yy = ctr[1] - cr * 0.18, L = r.range(1.6, 3.6);
      const w = 0.7, x = ctr[0] + Math.cos(a) * q, z = ctr[2] + Math.sin(a) * q;
      leafy(g, [1, 1, 1], r.next(), 1.2, 0.7);
      g.sheet(1, 2, (u, v) => [x + Math.cos(a + 1.57) * (u - 0.5) * w, yy - (1 - v) * L, z + Math.sin(a + 1.57) * (u - 0.5) * w], { rect: uvRect(o.hangTile || 'vine'), ao: () => 0.6, normal: () => norm([Math.cos(a), 0.4, Math.sin(a)]) });
    }
    if (o.roots && lod === 0) for (let i = 0; i < o.roots; i++) {
      const a = (i / o.roots) * 6.283 + r.range(-0.3, 0.3), L = R0 * r.range(3, 5.5);
      wood(g, bark, o.layer, 0);
      g.tube([[Math.cos(a) * R0 * 0.6, 0.42 * R0 * 2, Math.sin(a) * R0 * 0.6], [Math.cos(a) * L * 0.45, R0 * 0.34, Math.sin(a) * L * 0.45], [Math.cos(a + 0.2) * L, -0.16, Math.sin(a + 0.2) * L]], [R0 * 0.36, R0 * 0.24, R0 * 0.08], 5, { us: 1, vs: 0.6, ao: () => 0.62 });
    }
    return g;
  };
}

function palm(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), n = [9, 5, 3][lod], pts = [], lean = o.lean ?? 0.2;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([lean * o.h * (t * t * 0.9 - t * 0.1), -0.3 + (o.h + 0.3) * t, 0.05 * o.h * Math.sin(t * 2.2) * lean * 2]);
    }
    wood(g, o.bark, LAYER.PALM, 0);
    g.tube(pts, (t) => o.r * (1 - t * 0.32) * (1 + 0.75 * Math.exp(-t * o.h * 2.2)) * (o.shag && t > 0.8 ? 1.5 : 1), [9, 6, 4][lod], { us: 2, vs: 0.5, ao: (t) => 0.55 + 0.45 * Math.min(1, t * 6) });
    const top = pts[n], N = [o.fronds, Math.round(o.fronds * 0.62), Math.round(o.fronds * 0.5)][lod];
    for (let i = 0; i < N; i++) {
      const t = i / N, a = i * 2.39996 + r.range(-0.15, 0.15);
      strip(g, r, [top[0] + Math.cos(a) * o.r * 0.5, top[1] - 0.05 + t * 0.12, top[2] + Math.sin(a) * o.r * 0.5], a, o.p0 + (o.p1 - o.p0) * t + r.range(-0.1, 0.1), o.L * r.range(0.86, 1.08), o.W * (lod ? 1.2 : 1), o.tile, { seg: [6, 3, 2][lod], droop: o.droop * r.range(0.85, 1.2), fold: o.fold ?? 0.22, ao0: 0.4, tint: o.tint, sss: 1 });
    }
    if (o.dead && lod < 2) for (let i = 0; i < o.dead; i++) strip(g, r, [top[0], top[1] - 0.15, top[2]], i * 1.9, -1.1, o.L * 0.7, o.W * 0.7, o.tile, { seg: 2, droop: 0.4, tint: [2.0, 1.15, 0.5], sss: 0.3 });
    if (o.shaft) {
      wood(g, srgb(0x5f7a34), LAYER.PLASTIC, 0);
      g.tube([[top[0], top[1] - o.shaft, top[2]], top], [o.r * 0.95, o.r * 0.7], 6, {});
    }
    if (o.fruit && lod < 2) for (let i = 0; i < o.fruit; i++) {
      const a = i * 2.2;
      wood(g, i % 3 ? srgb(0x6c7a2c) : srgb(0x7c5a30), LAYER.PLASTIC, 0);
      g.push(top[0] + Math.cos(a) * 0.24, top[1] - 0.24 - (i % 2) * 0.12, top[2] + Math.sin(a) * 0.24).ball(0.13, 0.16, 0.13, 7, 5).pop();
    }
    return g;
  };
}

function pine(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), H = o.h;
    wood(g, o.bark, LAYER.PINE, 0);
    g.tube([[0, -0.3, 0], [0.03, H * 0.35, 0.02], [0, H * 0.7, 0.03], [0, H * 0.99, 0]], (t) => o.r * (1 - t * 0.93) * (1 + 0.5 * Math.exp(-t * H * 2)), [8, 5, 4][lod], { us: 2, vs: 0.6, ao: (t) => 0.45 + 0.4 * t });
    const W = [o.whorls, Math.round(o.whorls * 0.6), Math.round(o.whorls * 0.45)][lod];
    for (let i = 0; i < W; i++) {
      // Andares mais juntos no alto, onde os galhos são curtos: a ponta fica cheia em vez de mostrar o tronco nu
      const t = 1 - Math.pow(1 - i / (W - 1), 1.45), y = H * (o.base + (0.97 - o.base) * t), L = o.R * Math.pow(1 - t * 0.93, 0.82) * r.range(0.88, 1.1), n = [Math.max(5, Math.round(7 - t * 2)), 5, 4][lod], a0 = r.range(0, 6.283);
      for (let j = 0; j < n; j++) strip(g, r, [0, y, 0], a0 + (j / n) * 6.283 + r.range(-0.15, 0.15), 0.06 - 0.42 * (1 - t) + 0.45 * t * t + r.range(-0.1, 0.08), L * r.range(0.86, 1.1), Math.max(0.55, L * (lod ? 0.96 : 0.8) * (0.7 + 0.3 * t)), 'pine', { seg: lod ? 1 : 2, droop: 0.62 * (1 - t), fold: 0.2, ao0: 0.35 + 0.3 * t, flex: 0.55, sss: 0.45, flat: lod === 2 });
    }
    // Ramos caídos junto ao tronco: fecham o vão entre um andar e outro
    const S = [22, 12, 9][lod], q = [4, 3, 2][lod];
    for (let i = 0; i < S; i++) {
      const t = 1 - Math.pow(1 - (i + 0.5) / S, 1.45), y = H * (o.base + (0.97 - o.base) * t), L = o.R * Math.pow(1 - t * 0.93, 0.82) * 0.62, a0 = i * 2.4;
      for (let j = 0; j < q; j++) strip(g, r, [0, y + 0.12, 0], a0 + (j / q) * 6.283 + r.range(-0.2, 0.2), -0.72 + r.range(-0.12, 0.12), L, Math.max(0.6, L * [1.05, 1.25, 1.7][lod]), 'pine', { seg: 1, droop: 0, fold: 0.18, ao0: 0.22 + 0.3 * t, flex: 0.35, sss: 0.4, flat: true });
    }
    // Broto da ponta
    for (let j = 0; j < (lod ? 2 : 3); j++) strip(g, r, [0, H * 0.93, 0], (j / (lod ? 2 : 3)) * 3.1416 * (lod ? 1 : 2), 1.35, H * 0.1, 0.5, 'pine', { seg: 1, droop: 0, fold: 0.2, ao0: 0.75, flex: 0.4, sss: 0.45, flat: true });
    return g;
  };
}

function bananaPlant(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), H = o.h;
    wood(g, srgb(0x7c8a4c), LAYER.PALM, 0.1);
    g.tube([[0, -0.2, 0], [0.04, H * 0.5, 0], [0.02, H, 0.03]], [o.r * 1.2, o.r, o.r * 0.6], lod ? 5 : 8, { us: 1, vs: 0.4, ao: (t) => 0.55 + 0.4 * t });
    const n = lod === 2 ? 5 : o.leaves;
    for (let i = 0; i < n; i++) strip(g, r, [0.02, H * (0.9 + 0.1 * (i / n)), 0.02], i * 2.39996 + r.range(-0.2, 0.2), 1.12 - (i % 3) * 0.24 + r.range(-0.1, 0.1), H * r.range(0.72, 0.95), H * 0.27, 'banana', { seg: [6, 3, 2][lod], droop: 1.55 * r.range(0.8, 1.2), fold: 0.16, ao0: 0.55, sss: 1.25 });
    if (lod < 2) {
      wood(g, srgb(0x6d8a3a), LAYER.PLASTIC, 0.2);
      g.tube([[0.05, H, 0], [0.35, H * 0.98, 0.05], [0.42, H * 0.7, 0.06]], [0.04, 0.035, 0.02], 5, {});
      wood(g, srgb(0xc9a52a), LAYER.PLASTIC, 0.2);
      for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + k * 0.4, y = H * 0.93 - k * 0.12;
        g.tube([[0.40, y, 0.055], [0.40 + Math.cos(a) * 0.09, y - 0.01, 0.055 + Math.sin(a) * 0.09], [0.40 + Math.cos(a) * 0.13, y + 0.10, 0.055 + Math.sin(a) * 0.13]], [0.018, 0.026, 0.01], 4, {});
      }
      wood(g, srgb(0x6a2440), LAYER.PLASTIC, 0.2);
      g.push(0.42, H * 0.62, 0.06).ball(0.07, 0.13, 0.07, 7, 5).pop();
    }
    return g;
  };
}

function snag(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), H = o.h, t0 = bent(r, [0, -0.3, 0], [r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)], H, [8, 5, 3][lod], 0.01, 0.09);
    wood(g, o.bark, o.layer, 0);
    g.tube(t0, (t, a) => o.r * (1 - t * 0.8) * (1 + 0.7 * Math.exp(-t * H * 1.6)) * (1 + 0.12 * Math.sin(a * 3)), [8, 5, 4][lod], { us: 2, vs: 0.6, cap1: true });
    const n = lod === 2 ? 4 : o.branches;
    for (let i = 0; i < n; i++) {
      const t = 0.35 + (0.6 * i) / n, s = at(t0, t), a = i * 2.4 + r.range(-0.4, 0.4), e = r.range(0.2, 0.9), d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], L = H * r.range(0.18, 0.36) * (1.2 - t * 0.6), b = bent(r, s, d, L, lod ? 2 : 4, 0.03, 0.26);
      g.tube(b, (q) => o.r * 0.34 * (1 - q * 0.85), lod ? 3 : 5, { us: 1, vs: 0.8 });
      if (lod === 0) for (let j = 0; j < 2; j++) {
        const c = at(b, 0.45 + j * 0.3), aa = a + r.range(-1.2, 1.2);
        g.tube([c, [c[0] + Math.cos(aa) * L * 0.4, c[1] + L * r.range(0.1, 0.35), c[2] + Math.sin(aa) * L * 0.4]], [o.r * 0.12, 0.006], 3, {});
      }
      if (o.tile && lod < 2) card(g, r, b[b.length - 1], norm([d[0], 0.6, d[2]]), H * 0.26, o.tile, [0, H * 0.6, 0], H * 0.5, { sss: 0.7 });
    }
    return g;
  };
}

function crystalTree(o) {
  return (lod) => {
    const g = new Geo(), r = new Rng(o.seed), H = o.h, pts = [];
    for (let i = 0; i <= [12, 6, 4][lod]; i++) {
      const t = i / [12, 6, 4][lod];
      pts.push([Math.sin(t * 5.2) * 0.34 * H * 0.16 * (0.4 + t), -0.25 + H * t, Math.cos(t * 5.2) * 0.34 * H * 0.16 * (0.4 + t)]);
    }
    wood(g, srgb(0x3c3250), LAYER.SMOOTH, 0);
    g.tube(pts, (t) => o.r * (1 - t * 0.7) * (1 + 0.6 * Math.exp(-t * 9)), [8, 5, 4][lod], { us: 2, vs: 0.6 });
    const top = pts[pts.length - 1], n = [18, 10, 7][lod];
    for (let i = 0; i < n; i++) strip(g, r, i % 3 ? top : at(pts, 0.72), i * 2.4, 0.9 - (i % 4) * 0.22, H * r.range(0.34, 0.5), H * (lod ? 0.34 : 0.22), 'crystal', { seg: [4, 2, 1][lod], droop: 1.4, fold: 0.1, ao0: 0.5, sss: 1.4 });
    if (lod < 2) for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4, p = [top[0] + Math.cos(a) * H * 0.2, top[1] - H * 0.12 - (i % 2) * 0.16, top[2] + Math.sin(a) * H * 0.2];
      g.set(srgb(0x8ce0ff), LAYER.CRYSTAL, 1, 0.3, 0);
      g.push(...p).ball(0.07, 0.1, 0.07, 6, 5).pop();
    }
    return g;
  };
}

// Espécies derrubáveis: dureza (golpes), troncos, comprimento útil e rendimento por item
export const SPECIES = [
  { id: 'samauma', name: 'Samaúma', h: 25, r: 0.78, lobes: true, hp: 26, logs: 5, crown: 8.6, wood: 5, mass: 1.0, make: broad({ seed: 11, h: 25, r: 0.78, fork: 0.66, crown: 8.8, squash: 0.44, branches: 8, up: 0.32, cards: 74, card: 3.4, tile: 'small', tile2: 'big', bark: srgb(0x8b8577), layer: LAYER.SMOOTH, buttress: 1, hang: 9, open: 1.1, tint: [0.92, 1, 0.9] }) },
  { id: 'jatoba', name: 'Jatobá', roots: true, h: 15, r: 0.42, hp: 16, logs: 4, crown: 5.0, wood: 4, mass: 1.15, make: broad({ seed: 23, h: 15, r: 0.42, fork: 0.56, crown: 5.0, squash: 0.72, branches: 7, up: 0.5, cards: 64, card: 2.5, tile: 'long', tile2: 'big', bark: srgb(0x6e5a48), layer: LAYER.BARK, hang: 4, roots: 5 }) },
  { id: 'embauba', name: 'Embaúba', h: 11, r: 0.22, hp: 8, logs: 3, crown: 3.4, wood: 2, mass: 0.6, make: broad({ seed: 37, h: 11, r: 0.22, fork: 0.74, crown: 3.4, squash: 0.42, branches: 6, up: 0.55, cards: 26, card: 2.3, tile: 'umbrella', bark: srgb(0xa39c8a), layer: LAYER.SMOOTH, open: 0.95, tint: [1.02, 1.05, 0.98] }) },
  { id: 'coqueiro', name: 'Coqueiro', h: 8.6, r: 0.17, hp: 8, logs: 3, crown: 3.6, wood: 2, mass: 0.7, make: palm({ seed: 41, h: 8.6, r: 0.17, lean: 0.24, fronds: 19, p0: -0.35, p1: 1.15, L: 3.7, W: 1.35, droop: 1.35, tile: 'coco', bark: srgb(0x9b8a74), fruit: 8, dead: 3 }) },
  { id: 'acai', name: 'Açaizeiro', h: 8, r: 0.1, hp: 5, logs: 2, crown: 2.3, wood: 1, mass: 0.6, make: palm({ seed: 53, h: 8, r: 0.1, lean: 0.07, fronds: 12, p0: 0.0, p1: 1.2, L: 2.5, W: 1.25, droop: 1.5, tile: 'acai', bark: srgb(0x85796a), shaft: 0.8 }) },
  { id: 'bananeira', name: 'Bananeira', h: 3.4, r: 0.13, hp: 3, logs: 0, crown: 2.2, wood: 0, mass: 0.3, make: bananaPlant({ seed: 61, h: 2.5, r: 0.13, leaves: 9 }) },
  { id: 'pinheiro', name: 'Pinheiro', h: 13, r: 0.27, hp: 12, logs: 4, crown: 2.9, wood: 3, mass: 0.8, make: pine({ seed: 71, h: 13, r: 0.27, R: 3.0, whorls: 20, base: 0.12, bark: srgb(0x6b5444) }) },
  { id: 'tamareira', name: 'Tamareira', h: 7, r: 0.22, hp: 9, logs: 3, crown: 3.0, wood: 2, mass: 0.75, make: palm({ seed: 83, h: 7, r: 0.22, lean: 0.06, fronds: 26, p0: -0.5, p1: 1.25, L: 2.9, W: 0.85, droop: 1.0, tile: 'date', bark: srgb(0x7c6650), shag: true, dead: 6 }) },
  { id: 'acacia', name: 'Acácia-seca', h: 5.2, r: 0.17, hp: 7, logs: 2, crown: 2.7, wood: 2, mass: 1.0, make: broad({ seed: 97, h: 5.2, r: 0.17, fork: 0.46, crown: 2.9, squash: 0.36, branches: 6, up: 0.5, cards: 22, card: 1.7, tile: 'acacia', bark: srgb(0x7e6650), layer: LAYER.BARK, wob: 0.16, open: 0.95 }) },
  { id: 'figueira', name: 'Figueira-sombria', roots: true, h: 11, r: 0.46, hp: 17, logs: 4, crown: 4.8, wood: 4, mass: 1.1, make: broad({ seed: 101, h: 11, r: 0.46, fork: 0.4, crown: 4.9, squash: 0.66, branches: 8, up: 0.42, cards: 50, card: 2.6, tile: 'gloom', bark: srgb(0x4d463c), layer: LAYER.BARK, wob: 0.14, hang: 14, hangTile: 'moss', roots: 8 }) },
  { id: 'carbonizada', name: 'Tronco queimado', h: 6, r: 0.24, hp: 6, logs: 2, crown: 1.6, wood: 1, mass: 0.6, make: snag({ seed: 113, h: 6, r: 0.24, branches: 7, bark: srgb(0x231f1e), layer: LAYER.BARK }) },
  { id: 'lumina', name: 'Lumina', h: 5, r: 0.17, hp: 7, logs: 1, crown: 2.3, wood: 1, mass: 0.7, make: crystalTree({ seed: 127, h: 5, r: 0.17 }) },
  { id: 'ipe', name: 'Ipê-amarelo', h: 9.5, r: 0.3, hp: 14, logs: 3, crown: 3.7, wood: 4, mass: 1.25, make: broad({ seed: 131, h: 9.5, r: 0.3, fork: 0.48, crown: 3.8, squash: 0.72, branches: 7, up: 0.55, cards: 50, card: 1.95, tile: 'ipe', bark: srgb(0x776655), layer: LAYER.BARK, ao0: 0.56 }) },
];

// ---- Vegetação rasteira e objetos naturais pequenos ----
const plantStrips = (tile, n, L, W, o = {}) => (lod) => {
  const g = new Geo(), r = new Rng(o.seed || 7), N = lod ? Math.ceil(n * 0.55) : n;
  for (let i = 0; i < N; i++) strip(g, r, [r.range(-0.05, 0.05), o.y ?? 0, r.range(-0.05, 0.05)], i * 2.39996, (o.p ?? 0.95) - (i % 3) * 0.22 + r.range(-0.12, 0.12), L * r.range(0.8, 1.15), W * (lod ? 1.3 : 1), tile, { seg: lod ? 2 : o.seg ?? 4, droop: o.droop ?? 1.5, fold: o.fold ?? 0.12, ao0: 0.35, sss: o.sss ?? 1, flex: o.flex ?? 1 });
  return g;
};
const plantCards = (tile, n, S, o = {}) => (lod) => {
  const g = new Geo(), r = new Rng(o.seed || 9), N = lod ? Math.ceil(n / 2) : n, ctr = [0, S * (o.cy ?? 0.32), 0];
  if (o.stem) {
    wood(g, o.stem, LAYER.BARK, 0.2);
    for (let i = 0; i < (lod ? 2 : 5); i++) {
      const a = i * 1.3;
      g.tube([[0, -0.05, 0], [Math.cos(a) * S * 0.18, S * 0.3, Math.sin(a) * S * 0.18], [Math.cos(a) * S * 0.34, S * 0.52, Math.sin(a) * S * 0.34]], [0.028, 0.018, 0.008], 4, {});
    }
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996, y = 1 - ((i + 0.5) / N) * 0.95, q = Math.sqrt(1 - y * y), p = [Math.cos(a) * q * S * 0.42, ctr[1] + y * S * (o.sq ?? 0.34), Math.sin(a) * q * S * 0.42];
    card(g, r, p, norm([Math.cos(a) * q, y + 0.35, Math.sin(a) * q]), S * (o.k ?? 0.72) * (lod ? 1.35 : 1) * r.range(0.85, 1.15), tile, [0, ctr[1] - S * 0.2, 0], S * 0.75, { seg: 1, tint: o.tint, sss: o.sss, ao0: o.ao0 });
  }
  return g;
};
const crossed = (tile, W, H, n = 3, o = {}) => (lod) => {
  const g = new Geo(), r = new Rng(3), R = uvRect(tile), q = o.quad ? [R[0] + ((R[2] - R[0]) / 2) * (o.quad[0] + 0.02), R[1] + ((R[3] - R[1]) / 2) * (o.quad[1] + 0.02), R[0] + ((R[2] - R[0]) / 2) * (o.quad[0] + 0.98), R[1] + ((R[3] - R[1]) / 2) * (o.quad[1] + 0.98)] : R;
  for (let i = 0; i < (lod ? 2 : n); i++) {
    const a = (i / (lod ? 2 : n)) * Math.PI + 0.3, c = Math.cos(a), s = Math.sin(a);
    leafy(g, [1, 1, 1], r.next(), o.flex ?? 1, o.sss ?? 1);
    g.sheet(1, 2, (u, v) => [c * (u - 0.5) * W + s * v * v * 0.08 * H, v * H - 0.03, s * (u - 0.5) * W - c * v * v * 0.08 * H], { rect: q, ao: (u, v) => 0.4 + 0.6 * v, normal: (P) => norm([P[0] * 0.6, 1, P[2] * 0.6]) });
  }
  return g;
};
function cactus(kind) {
  return (lod) => {
    const g = new Geo(), r = new Rng(17 + kind), ribs = 9, seg = lod ? 9 : 27, col = srgb(kind ? 0x63803f : 0x557a45);
    const rib = (R, H) => (t, a) => R * (1 + (lod ? 0 : 0.13 * Math.cos(a * ribs))) * Math.pow(Math.sin(Math.PI * Math.min(0.995, 0.16 + t * 0.835)), 0.36);
    g.set(col, LAYER.PLASTIC, 1.6, 0, 0);
    if (kind === 0) {
      const H = 2.9, P = (a, b) => { const o = []; for (let i = 0; i <= 7; i++) o.push([a[0] + (b[0] - a[0]) * (i / 7), a[1] + (b[1] - a[1]) * (i / 7), a[2] + (b[2] - a[2]) * (i / 7)]); return o; };
      g.tube(P([0, -0.15, 0], [0, H, 0]), rib(0.2, H), seg, { us: 9, vs: 2 });
      for (const [a, y, h] of [[0.4, 1.15, 1.1], [3.5, 1.5, 0.85]]) {
        const c = Math.cos(a), s = Math.sin(a);
        g.tube([[c * 0.12, y, s * 0.12], [c * 0.42, y + 0.02, s * 0.42], [c * 0.56, y + 0.22, s * 0.56], [c * 0.58, y + h * 0.6, s * 0.58], [c * 0.58, y + h, s * 0.58]], (t, q) => 0.125 * (1 + (lod ? 0 : 0.12 * Math.cos(q * ribs))) * (t > 0.95 ? 0.35 : 1), lod ? 7 : 18, { us: 9, vs: 2, cap1: true });
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7, R = i ? 0.17 : 0.26;
        g.push(i ? Math.cos(a) * 0.34 : 0, R * 0.75, i ? Math.sin(a) * 0.34 : 0).ball(R, R * 1.05, R, seg, lod ? 6 : 10, lod ? undefined : (d) => 1 + 0.09 * Math.cos(Math.atan2(d[2], d[0]) * 11)).pop();
        g.set(srgb(0xd0486a), LAYER.PLASTIC, 1, 0, 0);
        g.push(i ? Math.cos(a) * 0.34 : 0, R * 1.78, i ? Math.sin(a) * 0.34 : 0).ball(0.05, 0.04, 0.05, 6, 4).pop();
        g.set(col, LAYER.PLASTIC, 1.6, 0, 0);
      }
    }
    return g;
  };
}
const mushrooms = (col, spots) => (lod) => {
  const g = new Geo(), r = new Rng(29);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = 0.05 + i * 0.035, h = r.range(0.09, 0.2), R = h * 0.55;
    g.push(Math.cos(a) * d, 0, Math.sin(a) * d, r.range(-0.15, 0.15), 0, r.range(-0.15, 0.15));
    g.set(srgb(0xd9cfb6), LAYER.PLASTIC, 1.6);
    g.tube([[0, -0.03, 0], [0, h * 0.5, 0], [0, h, 0]], [0.018, 0.013, 0.012], lod ? 4 : 7, {});
    g.set(col, LAYER.PLASTIC, 1.1);
    g.lathe([[R * 0.98, h * 0.82, 0.5], [R, h * 0.9], [R * 0.82, h * 1.12], [R * 0.45, h * 1.26], [0.001, h * 1.3]], lod ? 6 : 12);
    g.set(srgb(0xb9a988), LAYER.CLOTH, 1);
    g.lathe([[0.01, h * 0.93, 0.5], [R * 0.98, h * 0.82, 0.6]], lod ? 6 : 12);
    if (spots && !lod) {
      g.set(srgb(0xf2ead6), LAYER.PLASTIC, 1);
      for (let k = 0; k < 5; k++) {
        const b = k * 1.3;
        g.push(Math.cos(b) * R * 0.6, h * 1.18, Math.sin(b) * R * 0.6).ball(0.012, 0.007, 0.012, 5, 3).pop();
      }
    }
    g.pop();
  }
  return g;
};
const fallen = (lod) => {
  const g = new Geo(), r = new Rng(31);
  g.set(srgb(0x5b4a3a), LAYER.BARK, 1);
  g.tube([[-1.9, 0.16, 0], [-0.8, 0.2, 0.06], [0.6, 0.17, -0.04], [1.9, 0.12, 0.05]], [0.25, 0.23, 0.2, 0.16], lod ? 6 : 11, { us: 2, vs: 0.6, cap0: true, cap1: true, capMat: [srgb(0x9a7a52), LAYER.RINGS, 1], tint: (t, a) => (Math.sin(a) > 0.3 ? 0.9 : 0.7) });
  g.tube([[0.5, 0.3, 0], [0.8, 0.62, 0.22], [0.95, 0.8, 0.4]], [0.07, 0.05, 0.03], 5, { cap1: true });
  for (let i = 0; i < (lod ? 4 : 12); i++) card(g, r, [r.range(-1.7, 1.6), 0.36, r.range(-0.1, 0.1)], norm([r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)]), 0.42, 'fern', [0, 0, 0], 1, { tint: [0.8, 0.9, 0.6] });
  return g;
};
const branchItem = (lod) => {
  const g = new Geo();
  g.set(srgb(0x75604a), LAYER.BARK, 1);
  g.tube([[-0.46, 0.028, 0.02], [-0.1, 0.045, -0.03], [0.25, 0.03, 0.03], [0.52, 0.04, 0.0]], [0.026, 0.024, 0.019, 0.011], lod ? 4 : 7, { cap0: true, us: 1, vs: 1, capMat: [srgb(0xb99a6c), LAYER.RINGS, 1] });
  g.tube([[0.1, 0.038, 0], [0.24, 0.07, 0.13], [0.34, 0.085, 0.22]], [0.013, 0.01, 0.005], 4, {});
  g.tube([[-0.18, 0.04, -0.02], [-0.3, 0.05, -0.14]], [0.012, 0.005], 4, {});
  return g;
};
const stoneItem = (lod) => {
  const g = new Geo();
  g.set(srgb(0x8d8880), LAYER.ROCK, 1);
  g.push(0, 0.05, 0).rock(0.105, 0.07, 0.085, 4, lod ? 7 : 12, { cuts: 6 }).pop();
  g.push(0.15, 0.035, 0.08, 0, 1).rock(0.06, 0.042, 0.052, 9, lod ? 6 : 10, { cuts: 5 }).pop();
  return g;
};
const shellItem = (lod) => {
  const g = new Geo(), n = lod ? 6 : 14;
  g.set(srgb(0xe9d6c2), LAYER.SMOOTH, 0.6);
  g.push(0, 0.02, 0, 0.5, 0.3, 0).sheet(n, 5, (u, v) => {
    const a = (u - 0.5) * 2.5, R = 0.085 * v * (1 + 0.05 * Math.cos(u * 40));
    return [Math.sin(a) * R, 0.028 * Math.sin(v * 2.6) * Math.cos(a * 0.8) + 0.004 * Math.cos(u * 60) * v, Math.cos(a) * R];
  }, { two: true, tint: (u, v) => 0.75 + 0.35 * Math.sin(v * 12) }).pop();
  return g;
};
const rockGeo = (seed, sx, sy, sz, col, layer = LAYER.ROCK) => (lod) => {
  const g = new Geo();
  g.set(col, layer, 1);
  g.push(0, sy * 0.52, 0).rock(sx, sy, sz, seed, lod ? 10 : 22, { cuts: 9, us: Math.max(2, sx * 2.4), vs: Math.max(1.2, sy * 1.8), ao: (p) => 0.5 + 0.5 * Math.min(1, Math.max(0, (p[1] / sy + 0.7) * 1.1)) }).pop();
  return g;
};
// Minério: a pedra é cortada por dois veios planos, com caroços presos neles, meio enterrados na superfície
const oreGeo = (seed, s, type) => (lod) => {
  const sx = s, sy = s * 0.85, sz = s * 0.92, g = rockGeo(seed, sx, sy, sz, [1, 1, 1])(lod), r = new Rng(seed), f = rockShape(seed, { cuts: 9 }), a0 = r.range(0, 6.28);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const at = (d) => {
    const u = norm(d), k = f(u);
    return [u[0] * sx * k, u[1] * sy * k + sy * 0.52, u[2] * sz * k];
  };
  const veins = [[0, 0.42], [1.9, 0.62]].map(([a, y]) => {
    const n = norm([Math.cos(a0 + a), y, Math.sin(a0 + a)]);
    return { n, c: n[1] * sy * 0.52 + r.range(-0.12, 0.12) * s };
  });
  for (let i = 0; i < g.count; i++) {
    const p = [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]];
    g.u[i * 2] = dot(p, veins[0].n) - veins[0].c;
    g.u[i * 2 + 1] = dot(p, veins[1].n) - veins[1].c;
    g.m[i * 4 + 3] = 1 + type;
  }
  const N = lod ? 8 : 18, up = [0, 1, 0];
  for (let i = 0; i < N; i++) {
    const { n, c } = veins[i % 3 === 2 ? 1 : 0], A = norm(cross(n, up)), B = cross(n, A), t = i * 2.4 + r.range(-0.35, 0.35), q = r.range(0.75, 1.3) * (lod ? 1.2 : 1), fall = 0.14 + 0.8 * ((i * 7) % N + 0.5) / N;
    // Direção em que a superfície cruza o plano do veio
    let lo = -2.5, hi = 2.5, d;
    for (let k = 0; k < 22; k++) {
      const m = (lo + hi) / 2;
      d = norm([0, 1, 2].map((w) => A[w] * Math.cos(t) + B[w] * Math.sin(t) + n[w] * m));
      if (dot(at(d), n) < c) lo = m;
      else hi = m;
    }
    const p = at(d), e1 = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : up)), e2 = cross(d, e1), step = (e, k) => at([0, 1, 2].map((w) => d[w] + e[w] * k));
    let m = norm(cross(sub(step(e1, 0.12), step(e1, -0.12)), sub(step(e2, 0.12), step(e2, -0.12))));
    if (dot(m, d) < 0) m = m.map((w) => -w);
    if (p[1] < 0.04 * s || m[1] < -0.35) continue;
    const T = norm(cross(m, norm([r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]))), Z = cross(T, m), h = 0.075 * q * s, o = p.map((w, k) => w - m[k] * h * 0.42), b = g.count;
    g.set([1, 1, 1], ORE + type, 1);
    g.push(new Matrix4().set(T[0], m[0], Z[0], o[0], T[1], m[1], Z[1], o[1], T[2], m[2], Z[2], o[2], 0, 0, 0, 1)).rock(0.135 * q * s, h, 0.090 * q * s, seed + i, lod ? 5 : 7, { cuts: 12, rough: 1.2 }).pop();
    for (let k = b; k < g.count; k++) {
      g.u[k * 2] = p[0];
      g.u[k * 2 + 1] = p[2];
      g.m.splice(k * 4 + 1, 3, p[1], fall, 0);
    }
  }
  return g;
};
const crystalGeo = (seed, n, s, col) => (lod) => {
  const g = new Geo(), r = new Rng(seed);
  g.set(srgb(0x2c2636), LAYER.ROCK, 1);
  g.push(0, s * 0.1, 0).rock(s * 0.62, s * 0.26, s * 0.58, seed, lod ? 8 : 14, { cuts: 6 }).pop();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r.range(-0.3, 0.3), t = i / n, d = s * (i ? 0.16 + 0.36 * t : 0.02), h = s * (i ? r.range(0.42, 1.0) * (1.15 - t * 0.6) : 1.65), q = h * r.range(0.13, 0.18);
    g.set(col, LAYER.CRYSTAL, 1, 0, 1);
    g.push(Math.cos(a) * d, s * 0.08, Math.sin(a) * d, Math.sin(a) * (i ? 0.2 + 0.5 * t : 0.05), 0, -Math.cos(a) * (i ? 0.2 + 0.5 * t : 0.05)).crystal(q, h, lod ? 5 : 6, { phase: r.next() }).pop();
  }
  return g;
};
// Obsidiana: lascas negras e lustrosas brotando do basalto
const shardGeo = (seed, s) => (lod) => {
  const g = rockGeo(seed, s * 0.85, s * 0.5, s * 0.8, srgb(0x2b2825))(lod), r = new Rng(seed);
  for (let i = 0; i < (lod ? 6 : 11); i++) {
    const a = i * 2.4, d = s * (0.12 + 0.55 * (i / 11)), h = s * r.range(0.45, 1.05) * (1.15 - (i / 11) * 0.5);
    g.set(srgb(i % 3 ? 0x15131a : 0x241d2e), LAYER.SMOOTH, 0.12, 0.1, 0);
    g.push(Math.cos(a) * d, s * 0.28, Math.sin(a) * d, Math.sin(a) * (0.15 + i * 0.05), a, -Math.cos(a) * (0.15 + i * 0.05)).crystal(h * 0.19, h, 5, { tip: 0.55, phase: r.next(), lean: r.range(-0.5, 0.5) }).pop();
  }
  return g;
};
const coral = (col, seed) => (lod) => {
  const g = new Geo(), r = new Rng(seed);
  g.set(col, LAYER.LEATHER, 1.2);
  const br = (p, d, L, R, k) => {
    const e = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
    g.tube([p, e], [R, R * 0.8], lod ? 4 : 6, { cap1: true, us: 1, vs: 3 });
    if (k > 0) for (let i = 0; i < 3; i++) br(e, norm([d[0] + r.range(-0.8, 0.8), d[1] + r.range(-0.1, 0.6), d[2] + r.range(-0.8, 0.8)]), L * 0.72, R * 0.72, k - 1);
  };
  for (let i = 0; i < 3; i++) br([r.range(-0.1, 0.1), -0.05, r.range(-0.1, 0.1)], norm([r.range(-0.6, 0.6), 1, r.range(-0.6, 0.6)]), 0.26, 0.05, lod ? 1 : 2);
  return g;
};
const vineRope = (lod) => {
  const g = new Geo(), r = new Rng(3);
  for (let k = 0; k < 2; k++) strip(g, r, [k * 0.1, 0, 0], k * 1.6, 1.55, 1.1, 0.5, 'vine', { seg: 2, droop: 0.2 });
  return g;
};

// tipo: { nome, geometria, alcance, colisão (raio), coleta }
export const PLANTS = [
  { id: 'samambaia', make: plantStrips('fern', 11, 1.05, 0.5, { seed: 5, p: 0.95, droop: 1.7 }), far: 52, r: 0, pick: 'fibra' },
  { id: 'arbusto', make: plantCards('bush', 13, 1.5, { seed: 6, stem: srgb(0x5d4b38) }), far: 80, r: 0, pick: 'folhas' },
  { id: 'arbusto2', make: plantCards('big', 9, 1.25, { seed: 7, k: 0.85, stem: srgb(0x5d4b38) }), far: 70, r: 0, pick: 'folhas' },
  { id: 'heliconia', make: crossed('heliconia', 1.5, 1.7, 3), far: 60, r: 0, pick: 'folhas' },
  { id: 'capim', make: crossed('tuft', 0.95, 0.8, 3), far: 42, r: 0, pick: 'fibra' },
  { id: 'juncos', make: crossed('reeds', 1.1, 1.75, 3), far: 60, r: 0, pick: 'fibra' },
  { id: 'flor0', make: crossed('flowers', 0.5, 0.5, 2, { quad: [0, 1] }), far: 34, r: 0 },
  { id: 'flor1', make: crossed('flowers', 0.5, 0.5, 2, { quad: [1, 1] }), far: 34, r: 0 },
  { id: 'flor2', make: crossed('flowers', 0.5, 0.5, 2, { quad: [0, 0] }), far: 34, r: 0 },
  { id: 'flor3', make: crossed('flowers', 0.5, 0.5, 2, { quad: [1, 0] }), far: 34, r: 0 },
  { id: 'seco', make: plantCards('twigs', 5, 1.1, { seed: 12, k: 1.0, cy: 0.42, sss: 0.2 }), far: 60, r: 0, pick: 'galho' },
  { id: 'agave', make: plantStrips('agave', 15, 0.72, 0.17, { seed: 13, p: 1.25, droop: 0.45, seg: 2, fold: -0.2, flex: 0.1, sss: 0.5 }), far: 60, r: 0, pick: 'fibra' },
  { id: 'cacto', make: cactus(0), far: 130, r: 0.24, h: 2.8, pick: 'cacto' },
  { id: 'cacto2', make: cactus(1), far: 60, r: 0.3, h: 0.6, pick: 'cacto' },
  { id: 'cristalina', make: crossed('crystal', 1.3, 1.1, 3, { sss: 1.3 }), far: 60, r: 0, pick: 'fibra' },
  { id: 'cogumelo', make: mushrooms(srgb(0x8c5a34), false), far: 26, r: 0, pick: 'cogumelo' },
  { id: 'cogumeloV', make: mushrooms(srgb(0xb3261c), true), far: 26, r: 0, pick: 'cogumeloV' },
  { id: 'troncoCaido', make: fallen, far: 80, r: 0.25, h: 0.4, pick: 'casca', log: 1.9 },
  { id: 'galho', make: branchItem, far: 34, r: 0, pick: 'galho', item: true },
  { id: 'pedrinha', make: stoneItem, far: 34, r: 0, pick: 'pedra', item: true },
  { id: 'concha', make: shellItem, far: 24, r: 0, pick: 'concha', item: true },
  { id: 'algas', make: crossed('algae', 0.9, 1.5, 3, { flex: 2 }), far: 36, r: 0, pick: 'fibra', sea: true },
  { id: 'coral1', make: coral(srgb(0xd8607a), 5), far: 42, r: 0, sea: true },
  { id: 'coral2', make: coral(srgb(0xe0a040), 8), far: 42, r: 0, sea: true },
  { id: 'cenoura', make: crossed('carrot', 0.42, 0.42, 3), far: 28, r: 0, pick: 'cenoura' },
  { id: 'batata', make: plantCards('potato', 6, 0.62, { seed: 19, k: 0.8 }), far: 28, r: 0, pick: 'batata' },
  { id: 'cipo', make: vineRope, far: 30, r: 0, pick: 'fibra' },
];
export const ROCKS = [
  { id: 'pedra', name: 'Rocha', make: rockGeo(3, 0.85, 0.62, 0.75, srgb(0x857f76)), r: 0.78, hp: 7, need: 1, drop: [['pedra', 4]], tint: [0.45, 0.42, 0.38] },
  { id: 'pedra2', name: 'Rocha', make: rockGeo(8, 1.5, 1.25, 1.3, srgb(0x7b766e)), r: 1.35, hp: 12, need: 1, drop: [['pedra', 7]], tint: [0.4, 0.38, 0.35] },
  { id: 'granito', name: 'Granito', make: rockGeo(14, 1.25, 1.35, 1.15, srgb(0x8f959c)), r: 1.15, hp: 15, need: 1, drop: [['pedra', 8]], tint: [0.5, 0.52, 0.56] },
  { id: 'basalto', name: 'Basalto', make: rockGeo(21, 1.15, 0.95, 1.05, srgb(0x37332f)), r: 1.05, hp: 14, need: 1, drop: [['pedra', 5], ['obsidiana', 1]], tint: [0.12, 0.1, 0.1] },
  { id: 'arenito', name: 'Arenito', make: rockGeo(27, 1.3, 0.85, 1.05, srgb(0xb27a4a)), r: 1.1, hp: 9, need: 1, drop: [['pedra', 5]], tint: [0.6, 0.36, 0.2] },
  { id: 'ferro', name: 'Veio de ferro', make: oreGeo(33, 0.85, 0), r: 0.8, hp: 14, need: 1, drop: [['pedra', 2], ['ferro', 4]], tint: [0.55, 0.3, 0.18], metal: true },
  { id: 'cobre', name: 'Veio de cobre', make: oreGeo(39, 0.8, 1), r: 0.76, hp: 13, need: 1, drop: [['pedra', 2], ['cobre', 4]], tint: [0.25, 0.55, 0.45], metal: true },
  { id: 'enxofre', name: 'Depósito de enxofre', make: oreGeo(45, 0.7, 2), r: 0.66, hp: 10, need: 1, drop: [['enxofre', 3], ['pedra', 2]], tint: [0.7, 0.62, 0.12] },
  { id: 'cristal', name: 'Cristal violeta', make: crystalGeo(51, 9, 1.0, srgb(0x9a52e8)), r: 0.6, hp: 9, need: 1, drop: [['cristal', 3]], tint: [0.55, 0.25, 0.9], glow: [0.62, 0.26, 1.0], crystal: true },
  { id: 'cristalG', name: 'Cristal gigante', make: crystalGeo(57, 13, 2.6, srgb(0x8a44e0)), r: 1.5, hp: 26, need: 2, drop: [['cristal', 9]], tint: [0.55, 0.25, 0.9], glow: [0.55, 0.22, 1.0], crystal: true },
  { id: 'carvao', name: 'Veio de carvão', make: oreGeo(63, 0.85, 3), r: 0.8, hp: 9, need: 1, drop: [['carvao', 5], ['pedra', 1]], tint: [0.12, 0.12, 0.13] },
  { id: 'obsidiana', name: 'Obsidiana', make: shardGeo(69, 0.95), r: 0.72, hp: 12, need: 1, drop: [['obsidiana', 3], ['pedra', 1]], tint: [0.08, 0.07, 0.10], glass: true },
];
export { strip, card, crossed, leafy, wood };
