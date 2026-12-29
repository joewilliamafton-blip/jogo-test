// Voo 417 antes da queda: cabine, cockpit, asas e cauda inteiros, montados com as mesmas peças dos destroços.
// Eixo z aponta para o nariz, +x é a esquerda de quem viaja. A fileira 14 é a terceira a partir do fundo.
import { CanvasTexture, SRGBColorSpace, LinearFilter } from 'three';
import { C, L, TAU, srgb } from './kit.js';
import { dRect } from './decals.js';
import { cabin, seat, bin, nose, foil, engine, shell, extrude, face, hullDecal, skinCol, suitcase, R0, FL, PITCH, PANEL, PRIMER, VINYL } from './wreck.js';

export { FL, PITCH, R0 };
export const ROWS = 12, Z0 = (-ROWS * PITCH) / 2, Z1 = -Z0, NOSE = Z1 + 1.35, ROW = 3; // ROW: fileira 14, contada do fundo
export const seatZ = (r) => Z0 + (r + 0.42) * PITCH;
export const winZ = (r) => Z0 + r * PITCH + 0.43;
const D = Math.PI / 180, CURTAIN = srgb(0x1f6f72), BINS = [[1, 4], [-1, 6], [1, 8]], CARD = 0.652; // CARD: altura da bússola; bagageiros que se abrem na batida

// Cortina franzida que fecha o corredor
function curtain(S, z, dir) {
  S.g.set(CURTAIN, L.CLOTH, 1).sheet(34, 6, (u, v) => {
    const a = u * 34;
    return [(u - 0.5) * 0.94 * dir, 1.40 - v * 2.0, z + Math.sin(a) * 0.024 + Math.sin(a * 0.37 + 1) * 0.014 * v];
  }, { rect: [0, 0, 3, 3], two: true, ao: (u) => 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(u * 34)) });
}
function wall(S, z, dir) {
  const g = S.g;
  g.set(PANEL, L.PLASTIC, 0.9);
  for (const s of [1, -1]) extrude(g, [[0.46, FL], [1.70, FL], [1.86, 0.1], [1.78, 0.60], [1.25, 1.36], [0.46, 1.77]].map(([x, y]) => [x * s, y]), z - 0.03, z + 0.03, 0.5);
  extrude(g, [[-0.46, 1.42], [0.46, 1.42], [0.46, 1.77], [0, 1.83], [-0.46, 1.77]], z - 0.03, z + 0.03, 0.5);
  curtain(S, z, dir);
}
// Cortininha da janela: k = quanto está abaixada
function shade(S, r, s, k) {
  const y0 = Math.sin(4.5 * D), y1 = Math.sin(16 * D), zc = winZ(r);
  S.g.set(PANEL, L.PLASTIC, 0.8).sheet(1, 4, (u, v) => {
    const y = y1 - (y1 - y0) * k * v;
    return [s * Math.sqrt(1.812 ** 2 - (y * 1.812) ** 2), y * 1.812, zc + (u - 0.5) * 0.25 * -s];
  }, { rect: [0, 0, 0.25, 0.4], normal: () => [-s, 0, 0] });
}

export function* plane(S) {
  const g = S.g;
  // ---- Cabine ----
  const open = (r, s) => BINS.some(([a, b]) => a === s && b === r);
  yield* cabin(S, { n: ROWS, seed: 21, whole: true, seats: [], noBin: open });
  yield;
  for (const [s, r] of BINS) {
    const z0 = Z0 + r * PITCH, z1 = z0 + PITCH * 2, t = 0.02, P = [[0.90, 0.98], [1.58, 0.90], [1.52, 1.06], [1.28, 1.34], [0.86, 1.40]].map(([x, y]) => [x * s, y]);
    g.set(PANEL, L.PLASTIC, 0.8);
    extrude(g, [P[0], P[1], [P[1][0], P[1][1] + t], [P[0][0], P[0][1] + t]], z0 + 0.01, z1 - 0.01, 0.4);
    extrude(g, [P[3], P[4], [P[4][0], P[4][1] - t], [P[3][0], P[3][1] - t]], z0 + 0.01, z1 - 0.01, 0.4);
    for (const z of [z0 + 0.01, z1 - 0.03]) extrude(g, P, z, z + 0.02, 0.4);
    S.push(s * 0.86, 1.40, (z0 + z1) / 2);
    S.dyn('tampa' + r, () => S.g.set(PANEL, L.PLASTIC, 0.8).push(s * 0.018, -0.21, 0, 0, 0, s * 0.095).box(0.022, 0.42, z1 - z0 - 0.03, { bevel: 0.008, us: 0.4 }).pop()
      .set(C.metalD, L.RUST, 0.4, 0.9).push(s * -0.004, -0.33, 0).box(0.02, 0.035, 0.14, { bevel: 0.006 }).pop());
    S.pop();
  }
  wall(S, Z1 - 0.12, 1);
  wall(S, Z0 + 0.10, -1);
  shade(S, 5, -1, 1);
  shade(S, 7, 1, 1);
  shade(S, 9, -1, 0.55);
  shade(S, 4, 1, 0.4);
  shade(S, 1, -1, 1);
  // Letreiro de saída sobre a cortina da frente
  const [u0, v0, u1, v1] = dRect('saida');
  S.push(0, 1.555, Z1 - 0.16);
  S.dyn('saida', () => {
    S.g.set(VINYL, L.PLASTIC, 0.8).box(0.36, 0.17, 0.03, { bevel: 0.008 });
    S.em.set(srgb(0xff5a3a), 0, 1, 0, 1).push(0, 0, -0.017).box(0.32, 0.135, 0.004, { bevel: 0 }).pop();
    S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => [(0.5 - u) * 0.31, (0.5 - v) * 0.13, -0.0212], { rect: [u0, v0, u1, v1], normal: () => [0, 0, -1] });
  });
  S.pop();
  // Sancas de luz indireta, faixas do piso, luz de leitura e avisos
  S.dyn('sanca', () => {
    for (const s of [1, -1]) S.em.set(srgb(0xffd2a0), 0, 1, 0, 1).push(s * 0.83, 1.425, 0).box(0.05, 0.012, Z1 - Z0 - 0.5, { bevel: 0 }).pop();
  });
  S.dyn('piso', () => {
    for (const s of [-0.56, 0.56]) for (let z = Z0 + 0.4; z < Z1 - 0.3; z += 0.34) S.em.set(srgb(0x9fe8b4), 0, 1, 0, 1).push(s, FL + 0.013, z).box(0.03, 0.01, 0.20, { bevel: 0 }).pop();
  });
  S.dyn('leitura', () => {
    for (const [r, x] of [[ROW, -0.98], [7, 1.0], [9, -1.02]]) S.em.set(srgb(0xffe2b8), 0, 1, 0, 1).push(x, 0.936, seatZ(r) + 0.05, Math.PI, 0, x > 0 ? -0.115 : 0.115).cyl(0.026, 0.026, 0.012, 12, { cap1: true }).pop();
  });
  S.dyn('aviso', () => {
    for (let r = 0; r < ROWS; r++) for (const s of [1, -1]) S.em.set(srgb(0xffb13a), 0, 1, 0, 1).push(s * 1.18, 0.944, seatZ(r) + 0.20, 0, 0, s * -0.117).box(0.075, 0.006, 0.034, { bevel: 0 }).pop();
  });
  S.dyn('poltrona', () => seat(S, 0, 0));
  // Máscara pendurada pela origem
  S.dyn('mascara', () => {
    S.g.set(C.cream, L.PLASTIC, 0.6).tube([[0, 0, 0], [0.012, -0.24, 0.01], [0, -0.48, 0]], 0.005, 4);
    S.g.set(C.yellow, L.PLASTIC, 0.6).push(0, -0.57, 0).lathe([[0.012, 0.09], [0.034, 0.075], [0.046, 0.0], [0.042, 0.0], [0.028, 0.068]], 10).pop();
    S.g.set(srgb(0xe8efe9), L.PLASTIC, 0.4).push(0, -0.66, 0).ball(0.028, 0.06, 0.028, 8, 6).pop();
  });
  // Bagagem solta
  [[0.46, 0.27, 0.22, 0xa8432f], [0.40, 0.24, 0.20, 0x2f5a62], [0.36, 0.26, 0.20, 0xc09a4a], [0.44, 0.24, 0.24, 0x3d4a35], [0.32, 0.20, 0.16, 0x7a4a68]].forEach(([w, h, d, c], i) => S.dyn('mala' + i, () => S.g.push(0, -h / 2, 0) && (suitcase(S.g, w, h, d, srgb(c), { soft: i % 2 === 1, layer: i % 2 ? L.CANVAS : L.PLASTIC }), S.g.pop())));
  S.part();
  yield;

  // ---- Cockpit ----
  S.push(0, 0, NOSE);
  nose(S, { whole: true });
  // Pala do painel, bússola magnética e microtelefone
  const yb = CARD;
  S.g.set(C.black, L.PLASTIC, 0.8).push(0, yb - 0.055, 2.52).box(0.125, 0.018, 0.10, { bevel: 0.006 }).pop().push(0, yb + 0.055, 2.525).box(0.125, 0.02, 0.09, { bevel: 0.006 }).pop();
  for (const s of [-1, 1]) S.g.push(s * 0.056, yb, 2.525).box(0.012, 0.11, 0.09, { bevel: 0.004 }).pop();
  S.g.push(0, yb, 2.562).box(0.11, 0.10, 0.012, { bevel: 0.004 }).pop();
  S.push(0, yb, 2.518);
  S.dyn('bussola', () => {});
  S.pop();
  S.push(0, FL + 0.88, 2.527, -0.24, 0, 0);
  S.dyn('telas', () => {});
  S.pop();
  // Luz de emergência do cockpit
  S.push(0, 1.40, 0.62);
  S.dyn('alarme', () => {
    S.g.set(C.black, L.PLASTIC, 0.7).push(0, 0.018, 0).box(0.20, 0.02, 0.08, { bevel: 0.006 }).pop();
    S.em.set(srgb(0xff3a24), 0, 1, 0, 1).box(0.15, 0.022, 0.05, { bevel: 0 });
  });
  S.pop();
  S.pop();
  S.part();
  yield;

  // ---- Fora: cauda, asas, motores ----
  const LT = 6.2, Z = Array.from({ length: 9 }, (_, i) => -LT + (LT * i) / 8), rad = (z) => {
    const t = -z / LT;
    return [R0 * (1 - t ** 1.5 * 0.86), 0.75 * t ** 1.4];
  };
  S.push(0, 0, Z0);
  shell(S, { Z, rad, col: skinCol, soot: 0 });
  foil(S, [[0, 1.2, -2.2, 3.9, 0.42], [0, 3.4, -3.4, 3.0, 0.32], [0, 5.9, -4.8, 2.0, 0.2]], { up: true });
  for (const q of [1, -1]) foil(S, [[q * 0.6, 0.75, -4.0, 2.4, 0.3], [q * 2.2, 0.85, -4.7, 1.9, 0.24], [q * 4.4, 0.97, -5.6, 1.3, 0.18]], {});
  for (const q of [1, -1]) {
    const [a, b, c, d] = dRect('logo');
    S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => {
      const y = 5.35 - v * 2.7, z = -3.1 - (y - 1.2) * 0.56 + (u - 0.5) * 2.0;
      return [q * 0.155 * (1.25 - (y - 1.2) * 0.14), y, z];
    }, { rect: q > 0 ? [a, b, c, d] : [c, b, a, d], normal: () => [q, 0, 0] });
  }
  S.pop();
  // Anel que liga a cabine ao bico
  shell(S, { Z: [Z1, NOSE], rad: () => [R0, 0], col: skinCol, soot: 0 });
  hullDecal(S, 'rotasul', 58, 24, Z0 + 1.4, Z1 - 2.2);
  hullDecal(S, 'rotasul', 122, 156, Z1 - 2.2, Z0 + 1.4);
  hullDecal(S, 'voo', 62, 34, Z1 - 0.9, Z1 + 0.8);
  for (const q of [1, -1]) {
    S.push(0, -0.95, 1.6);
    foil(S, [[q * 1.55, 0, 0, 4.6, 0.95], [q * 4.4, 0.18, -0.9, 3.5, 0.66], [q * 9.0, 0.55, -2.5, 2.2, 0.40], [q * 13.4, 1.0, -4.1, 1.25, 0.2]], { soot: 0 });
    // Pilone e motor
    S.g.set(C.white, L.PAINT, 0.6, 0.15).push(q * 4.5, -0.42, 0.55).box(0.16, 0.7, 2.0, { bevel: 0.05, us: 0.5 }).pop();
    S.push(q * 4.5, -1.28, 1.35);
    engine(S);
    S.pop();
    S.pop();
  }
  S.part();
}

// ---- Telas do painel e cartão da bússola, desenhados uma vez ----
const TELA = { pfd: [0, 0, 170, 184], mapa: [170, 0, 170, 184], motor: [340, 0, 170, 184], cartao: [0, 440, 512, 56] };
export function screens() {
  const cv = document.createElement('canvas'), F = "'B612', sans-serif";
  cv.width = cv.height = 512;
  const x = cv.getContext('2d'), G = '#7dffa0', M = '#ff7ad8', A = '#ffb13a', Y = '#ffe14a', Q = '#5fe0ff';
  x.fillStyle = '#000';
  x.fillRect(0, 0, 512, 512);
  const box = (k, f) => {
    const [a, b, w, h] = TELA[k];
    x.save();
    x.beginPath();
    x.rect(a, b, w, h);
    x.clip();
    x.translate(a, b);
    x.lineWidth = 2;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    f(w, h);
    x.restore();
  };
  const line = (...p) => {
    x.beginPath();
    p.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
    x.stroke();
  };
  box('pfd', (w) => {
    x.save();
    x.beginPath();
    x.rect(38, 26, 94, 116);
    x.clip();
    x.fillStyle = '#2f7fd6';
    x.fillRect(0, 0, w, 88);
    x.fillStyle = '#8a5a26';
    x.fillRect(0, 88, w, 90);
    x.strokeStyle = '#fff';
    line([30, 88], [140, 88]);
    for (let i = -3; i <= 3; i++) if (i) line([85 - (i % 2 ? 9 : 18), 88 + i * 14], [85 + (i % 2 ? 9 : 18), 88 + i * 14]);
    x.restore();
    x.strokeStyle = Y;
    x.lineWidth = 4;
    line([48, 88], [68, 88], [68, 95]);
    line([122, 88], [102, 88], [102, 95]);
    x.fillStyle = '#26323a';
    x.fillRect(4, 26, 28, 116);
    x.fillRect(138, 26, 28, 116);
    x.fillStyle = '#eef6f2';
    x.font = `12px ${F}`;
    for (let i = 0; i < 5; i++) {
      x.fillText(String(280 - i * 20), 18, 38 + i * 23);
      x.fillText(String(390 - i * 10), 152, 38 + i * 23);
    }
    x.fillStyle = G;
    x.font = `bold 12px ${F}`;
    x.fillText('PILOTO AUT', 85, 14);
    x.strokeStyle = '#cfd8d4';
    x.lineWidth = 1.5;
    for (let i = 0; i < 11; i++) line([35 + i * 10, 156], [35 + i * 10, i % 5 ? 162 : 166]);
    x.fillStyle = '#eef6f2';
    x.font = `12px ${F}`;
    x.fillText('09', 85, 175);
  });
  box('mapa', (w, h) => {
    x.translate(w / 2, h - 34);
    x.strokeStyle = '#cfd8d4';
    x.beginPath();
    x.arc(0, 0, 118, -Math.PI * 0.86, -Math.PI * 0.14);
    x.stroke();
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI * (0.86 - (i / 12) * 0.72), r = i % 3 ? 112 : 106;
      line([Math.cos(a) * 118, Math.sin(a) * 118], [Math.cos(a) * r, Math.sin(a) * r]);
    }
    x.setLineDash([3, 5]);
    x.beginPath();
    x.arc(0, 0, 62, -Math.PI * 0.9, -Math.PI * 0.1);
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = M;
    x.lineWidth = 3;
    line([0, -6], [4, -60], [18, -118]);
    // Eco de terra onde a carta não mostra nada
    for (let i = 0; i < 240; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()), px = 38 + Math.cos(a) * 26 * r + Math.sin(a * 3) * 4, py = -66 + Math.sin(a) * 17 * r;
      x.fillStyle = r > 0.72 ? '#f0c040' : '#46d060';
      x.fillRect(px, py, 2.4, 2.4);
    }
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -12);
    x.lineTo(7, 6);
    x.lineTo(-7, 6);
    x.fill();
    x.fillStyle = Q;
    x.font = `12px ${F}`;
    x.fillText('LUANDA', -46, 14);
    x.fillStyle = G;
    x.fillText('03:09', 50, 14);
  });
  box('motor', () => {
    for (const [cx, v] of [[48, 0.71], [122, 0.70]]) for (const [cy, lab] of [[48, 'N1'], [112, 'EGT']]) {
      x.strokeStyle = '#8fa39c';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(cx, cy, 24, Math.PI * 0.75, Math.PI * 2.0);
      x.stroke();
      x.strokeStyle = G;
      const a = Math.PI * (0.75 + 1.25 * v);
      line([cx, cy], [cx + Math.cos(a) * 23, cy + Math.sin(a) * 23]);
      x.fillStyle = '#eef6f2';
      x.font = `11px ${F}`;
      x.fillText(lab, cx, cy + 20);
    }
    x.fillStyle = G;
    x.font = `11px ${F}`;
    x.fillText('COMB 8420', 85, 156);
    x.fillStyle = A;
    x.fillText('CINTOS', 85, 172);
  });
  box('cartao', (w, h) => {
    x.fillStyle = '#101512';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = x.fillStyle = '#ffe9c4';
    const T = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    for (let a = 0; a < 360; a += 10) {
      const u = (a / 360) * w + 0.001;
      x.lineWidth = a % 30 ? 2 : 3.4;
      line([u, h], [u, a % 30 ? h - 12 : h - 20]);
      if (a % 30 === 0) {
        x.font = `bold ${T[a] ? 30 : 22}px ${F}`;
        for (const o of [0, w]) x.fillText(T[a] || String(a / 10), u + o, 19);
      }
    }
  });
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}
// Retângulo da tela em coordenadas de textura [u0, v0, u1, v1], v para baixo
export const screenRect = (k) => {
  const [a, b, w, h] = TELA[k];
  return [a / 512, 1 - b / 512, (a + w) / 512, 1 - (b + h) / 512];
};
export { BINS, CARD, face, bin, PRIMER };
