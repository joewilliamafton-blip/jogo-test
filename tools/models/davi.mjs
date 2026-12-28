// Davi Moreno, técnico de telecomunicações: protagonista original esculpido por campos de distância.
import { Geo } from '../../src/utils/geo.js';
import { LAYER as L } from '../../src/render/layers.js';
import { gnoise3 } from '../../src/utils/noise.js';
import { Model, sq, abs, mn, mx, cl, ss, mix, smin, smax, sph, ell, cap, chain, rbox, segT, sub, add, dot, cross, norm, lp, srgb, mc, mul, crease, fb } from '../lib/sdf.mjs';

const mir = (p) => [-p[0], p[1], p[2]];
// ---------- Esqueleto (pose de repouso em A, metros, frente = +z) ----------
const SH = [0.176, 1.415, -0.014], uaD = norm([0.69, -0.724, 0.0]), EL = add(SH, uaD, 0.282), faD = norm([0.64, -0.755, 0.145]), WR = add(EL, faD, 0.252);
const hD = norm([0.61, -0.785, 0.10]), hT = norm(sub([0, 0, 1], mul(hD, hD[2]))), hN = norm(cross(hT, hD)); // dedos, lado do polegar, palma
const H = (a, b, c) => [WR[0] + hD[0] * a + hT[0] * b + hN[0] * c, WR[1] + hD[1] * a + hT[1] * b + hN[1] * c, WR[2] + hD[2] * a + hT[2] * b + hN[2] * c];
const finger = (a, b, l, r, s = 0) => {
  const pts = [H(a, b, 0.002)];
  let an = 0.16, x = a, c = 0.002, y = b;
  for (const [k, da] of [[0.46, 0], [0.31, 0.3], [0.25, 0.26]]) {
    an += da;
    x += Math.cos(an) * l * k;
    c += Math.sin(an) * l * k;
    y += s * l * k;
    pts.push(H(x, y, c));
  }
  return { pts, rs: [r * 1.04, r, r * 0.92, r * 0.8] };
};
const FG = [finger(0.086, 0.029, 0.075, 0.0094, 0.07), finger(0.091, 0.0095, 0.083, 0.0096, 0.02), finger(0.087, -0.010, 0.077, 0.0092, -0.03), finger(0.079, -0.0275, 0.061, 0.0082, -0.09)];
const TH = { pts: [H(0.016, 0.026, 0.008), H(0.047, 0.052, 0.018), H(0.075, 0.063, 0.026), H(0.096, 0.067, 0.031)], rs: [0.0135, 0.0118, 0.0105, 0.0085] };
const mid = (i) => lp(FG[1].pts[i], FG[2].pts[i], 0.5);

const LG = { hip: [0.092, 0.925, -0.002], knee: [0.098, 0.505, 0.012], ank: [0.102, 0.098, -0.014], ball: [0.112, 0.034, 0.108], tip: [0.116, 0.03, 0.185] };
const side = (n, p, at, to, r) => [{ n: n + 'L', p: p.replace('*', 'L'), at, to, r }, { n: n + 'R', p: p.replace('*', 'R'), at: mir(at), to: mir(to), r }];
const HC = [0, 1.652, 0.012]; // centro da cabeça
const EY = [0.0325, 1.659, 0.0785], ER = 0.0142;
export const BONES = [
  { n: 'hips', p: '', at: [0, 0.955, -0.004], to: [0, 1.05, -0.006], r: 0.13 },
  { n: 'spine', p: 'hips', at: [0, 1.07, -0.006], to: [0, 1.19, -0.01], r: 0.125 },
  { n: 'chest', p: 'spine', at: [0, 1.215, -0.012], to: [0, 1.40, -0.016], r: 0.14 },
  { n: 'neck', p: 'chest', at: [0, 1.462, -0.022], to: [0, 1.545, -0.008], r: 0.06 },
  { n: 'head', p: 'neck', at: [0, 1.558, -0.006], to: [0, 1.72, 0.012], r: 0.075 },
  { n: 'eyeL', p: 'head', at: EY, to: add(EY, [0, 0, 1], 0.02), r: 0.01 },
  { n: 'eyeR', p: 'head', at: mir(EY), to: add(mir(EY), [0, 0, 1], 0.02), r: 0.01 },
  { n: 'lids', p: 'head', at: [0, EY[1], EY[2]], to: [0, EY[1], EY[2] + 0.02], r: 0.01 },
  ...side('clav', 'chest', [0.028, 1.425, 0.006], [0.15, 1.425, -0.01], 0.062),
  ...side('uarm', 'clav*', SH, EL, 0.052),
  ...side('farm', 'uarm*', EL, WR, 0.044),
  ...side('hand', 'farm*', WR, H(0.075, 0, 0), 0.034),
  ...side('tha', 'hand*', TH.pts[0], TH.pts[1], 0.013),
  ...side('thb', 'tha*', TH.pts[1], TH.pts[3], 0.0115),
  ...side('ixa', 'hand*', FG[0].pts[0], FG[0].pts[1], 0.011),
  ...side('ixb', 'ixa*', FG[0].pts[1], FG[0].pts[3], 0.0105),
  ...side('mda', 'hand*', mid(0), mid(1), 0.024),
  ...side('mdb', 'mda*', mid(1), mid(3), 0.024),
  ...side('thigh', 'hips', LG.hip, LG.knee, 0.082),
  ...side('shin', 'thigh*', LG.knee, LG.ank, 0.056),
  ...side('foot', 'shin*', LG.ank, LG.ball, 0.045),
  ...side('toe', 'foot*', LG.ball, LG.tip, 0.04),
  { n: 'pack', p: 'chest', at: [0, 1.30, -0.12], to: [0, 1.10, -0.20], r: 0.15 },
];

export function makeDavi() {
  const M = new Model(BONES);
  M.pts = { eye: EY, sh: SH, wr: WR, hD, hT, hN, grip: H(0.078, 0.004, 0.026), ball: LG.ball, ank: LG.ank, tip: LG.tip };

  // ---------- Paleta ----------
  const SK = srgb(0xb9794f), SKr = srgb(0xb25d42), SKd = srgb(0x8f5738), JK = srgb(0xb5722c), JKd = srgb(0x6e421d), JKin = srgb(0x5d3a22), TS = srgb(0xd3cbb6), JN = srgb(0x2b4550), BT = srgb(0x5d3a24), BL = srgb(0x2a1a12), HR = srgb(0x2a1c14), PK = srgb(0x55613a), PKd = srgb(0x3b4429), ST = srgb(0x6e4a2a), RL = srgb(0x9a3b2a);
  const dirt = (x, y, z, k = 1) => cl(ss(0.05, 0.55, fb(x * 7, y * 7 + 9, z * 7)) * k);

  // ---------- Cabeça ----------
  const hx = (x, y, z) => [abs(x), y - HC[1], z - HC[2]];
  const skull = (x, y, z) => {
    let d = ell(x, y, z, [0, 0.032, -0.014], [0.0765, 0.094, 0.095]);
    d = smin(d, ell(x, y, z, [0, -0.036, 0.022], [0.0585, 0.083, 0.064]), 0.045);
    return d;
  };
  const face = (X, Y, Z) => {
    const [x, y, z] = hx(X, Y, Z), sx = X;
    let d = skull(x, y, z);
    d = smin(d, chain(x, y, z, [[0.054, -0.040, -0.012], [0.050, -0.074, 0.006], [0.020, -0.104, 0.056], [0, -0.108, 0.060]], [0.015, 0.0155, 0.0135, 0.0135], 0.01), 0.032); // mandíbula
    d = smin(d, ell(x, y, z, [0, -0.106, 0.068], [0.021, 0.016, 0.0155]), 0.018); // queixo
    d = smin(d, ell(x, y, z, [0.047, -0.014, 0.056], [0.021, 0.0155, 0.0205]), 0.026); // maçã do rosto
    d = smin(d, chain(x, y, z, [[0, 0.0265, 0.0845], [0.022, 0.0335, 0.0815], [0.047, 0.0265, 0.0605]], [0.0085, 0.0098, 0.0075], 0.006), 0.018); // arcada
    d = smax(d, -ell(x, y, z, [0.0325, 0.0085, 0.0935], [0.0205, 0.0125, 0.0165]), 0.014); // órbita
    d = smin(d, sph(x, y, z, [EY[0], EY[1] - HC[1], EY[2] - HC[2]], ER + 0.0012), 0.007); // volume do olho
    d = smax(d, -ell(x, y, z, [EY[0], EY[1] - HC[1] - 0.0006, EY[2] - HC[2] + 0.0125], [0.0142, 0.0062, 0.010]), 0.003); // abertura
    // nariz
    let n = cap(x, y, z, [0, 0.020, 0.0805], [0, -0.022, 0.0985], 0.0082, 0.0098);
    n = smin(n, ell(x, y, z, [0, -0.0285, 0.0995], [0.0112, 0.0098, 0.0112]), 0.010);
    n = smin(n, ell(x, y, z, [0.0128, -0.0315, 0.0885], [0.0072, 0.0068, 0.0098]), 0.007);
    d = smin(d, n, 0.0135);
    d = smax(d, -ell(x, y, z, [0.0068, -0.0395, 0.0925], [0.0036, 0.0032, 0.0052]), 0.003);
    // boca
    const mz = 0.0855 - x * x * 14;
    d = smin(d, ell(x, y, z, [0, -0.062, 0.070], [0.030, 0.019, 0.0165]), 0.018);
    d = smin(d, chain(x, y, z, [[0, -0.0567, 0.0878], [0.0085, -0.0552, 0.0870], [0.0245, -0.0608, 0.0755]], [0.0042, 0.0046, 0.0022], 0.004), 0.005);
    d = smin(d, chain(x, y, z, [[0, -0.0682, 0.0868], [0.012, -0.0672, 0.0838], [0.0235, -0.0618, 0.0752]], [0.0058, 0.0052, 0.0022], 0.004), 0.005);
    d = smax(d, -(sq(((y + 0.0612 + x * x * 1.2) / 1) ** 2 + (z - mz - 0.0045) ** 2) - 0.0022 + mx(0, x - 0.025) * 0.6), 0.0025);
    d = smax(d, -cap(x, y, z, [0, -0.0425, 0.0945], [0, -0.0505, 0.0935], 0.0024, 0.003), 0.005);
    // orelha
    const ey = y + 0.002, ez = z + 0.012;
    let e = ell(x - ez * 0.0 - 0.0, ey, ez, [0.0805 - ez * 0.30, 0, 0], [0.0085, 0.0305, 0.0185]);
    e = smax(e, -ell(x, ey, ez, [0.0905 - ez * 0.30, 0.003, 0.003], [0.0075, 0.0215, 0.0115]), 0.004);
    d = smin(d, e, 0.007);
    // têmpora e pescoço
    d = smax(d, -ell(x, y, z, [0.093, 0.030, 0.040], [0.020, 0.028, 0.028]), 0.024);
    let k = chain(x, Y, Z, [[0, 1.42, -0.032], [0, 1.50, -0.020], [0, 1.60, -0.012]], [0.064, 0.0545, 0.054], 0.02);
    k = smin(k, cap(x, Y, Z, [0.014, 1.452, 0.030], [0.052, 1.585, -0.012], 0.0105, 0.012), 0.016);
    k = smin(k, ell(x, Y, Z, [0, 1.512, 0.0375], [0.009, 0.014, 0.008]), 0.012);
    d = smin(d, k, 0.024);
    // assimetria sutil e cicatriz
    const sc = cap(sx, y, z, [0.040, 0.046, 0.078], [0.046, 0.014, 0.072], 0.0012);
    return d + gnoise3(sx * 16, y * 16, z * 16) * 0.0009 - ss(0.0035, 0, sc) * 0.0009;
  };
  const beardMask = (x, y, z) => {
    // região da barba: mandíbula, queixo, bigode
    const line = mix(-0.030, -0.050, ss(0.060, 0.022, x)) + ss(0.055, 0.068, x) * 0.030;
    let m = smax(y - line, -(y + 0.142 - ss(0.02, 0.07, x) * 0.018 + z * 0.10), 0.006);
    m = smin(m, ell(x, y, z, [0, -0.0475, 0.088], [0.030, 0.0056, 0.030]), 0.004);
    m = smax(m, -ell(x, y, z, [0, -0.0622, 0.092], [0.0275, 0.0098, 0.030]), 0.004);
    m = smax(m, -(z + 0.022), 0.008);
    return m;
  };
  M.sdf({
    f: face, bb: [-0.10, 1.41, -0.12, 0.10, 1.80, 0.135], h: 0.0027, tris: [3800, 1300], bones: ['head', 'neck', 'chest'], head: true, uv: 11, keepColor: true, err: 0.03,
    paint: (p, n) => {
      const [x, y, z] = hx(...p);
      let c = SK;
      const r = ss(0.026, 0.0, sph(x, y, z, [0.045, -0.018, 0.072], 0.004)) * 0.5 + ss(0.016, 0.002, sph(x, y, z, [0, -0.028, 0.104], 0.004)) * 0.55 + ss(0.02, 0, sph(x, y, z, [0.085, 0.004, -0.012], 0.010)) * 0.6;
      c = mc(c, SKr, cl(r));
      c = mc(c, SKd, ss(0.012, 0.0, abs(sq((x - 0.0325) ** 2 + (y + 0.004) ** 2) - 0.013)) * ss(0.05, 0.07, z) * 0.35);
      const lip = mn(chain(x, y, z, [[0, -0.0567, 0.0878], [0.0085, -0.0552, 0.0870], [0.0245, -0.0608, 0.0755]], [0.0045, 0.005, 0.0022], 0.004), chain(x, y, z, [[0, -0.0682, 0.0868], [0.012, -0.0672, 0.0838], [0.0235, -0.0618, 0.0752]], [0.0062, 0.0056, 0.0022], 0.004));
      c = mc(c, srgb(0x9c5142), ss(0.0012, -0.0012, lip) * 0.85);
      c = mc(c, SKd, ss(0.004, 0, abs(y + 0.0612 + x * x * 1.2)) * ss(0.03, 0.02, x) * ss(0.07, 0.08, z) * 0.7);
      const sc = cap(p[0], y, z, [0.040, 0.046, 0.078], [0.046, 0.014, 0.072], 0.0012);
      c = mc(c, srgb(0xd9a184), ss(0.003, 0.0006, sc) * 0.8);
      c = mc(c, srgb(0x6a4630), dirt(p[0] * 2, p[1] * 2, p[2] * 2, 0.35) * ss(-0.02, 0.05, abs(x) - 0.01));
      return [mul(c, 1 + gnoise3(p[0] * 40, p[1] * 40, p[2] * 40) * 0.05), L.SKIN, 1.3];
    },
  });
  const beard = (X, Y, Z) => {
    const [x, y, z] = hx(X, Y, Z);
    const m = beardMask(x, y, z), th = 0.0030 * ss(0.002, -0.012, m) + 0.0008;
    const s = abs(gnoise3(X * 95, Y * 42, Z * 95)) * 0.0018;
    return smax(face(X, Y, Z) - th + s, m, 0.002);
  };
  M.sdf({ f: beard, bb: [-0.085, 1.48, -0.045, 0.085, 1.632, 0.125], h: 0.0027, tris: [1500, 420], bones: ['head'], head: true, soft: true, bury: 0.007, uv: 7, paint: (p) => [mul(mc(HR, SK, 0.10), 1.25 + gnoise3(p[0] * 60, p[1] * 60, p[2] * 60) * 0.5), L.HAIR, 1.7] });
  // Cabelo: laterais raspadas + cachos volumosos no topo
  const hairline = (x, y, z) => {
    const f = 0.062 - ss(0.0, 0.062, x) * 0.010; // testa
    const front = y - f + (z < 0.02 ? (0.02 - z) * 1.05 : 0);
    let m = -(front);
    m = smax(m, -(y + 0.055 + (z + 0.09) * 0.0), 0.004);
    m = smax(m, z - 0.082 + ss(0.045, 0.07, x) * 0.028, 0.006);
    m = smin(m, smax(ell(x, y, z, [0.0745, 0.002, 0.030], [0.02, 0.036, 0.0095]), -(y + 0.03), 0.004), 0.004); // costeleta
    m = smax(m, -ell(x, y, z, [0.082, 0, -0.010], [0.016, 0.034, 0.0205]), 0.003);
    return m;
  };
  const shave = (X, Y, Z) => {
    const [x, y, z] = hx(X, Y, Z);
    return smax(mn(face(X, Y, Z), skull(x, y, z) + 0.004) - 0.0030 + abs(gnoise3(X * 120, Y * 60, Z * 120)) * 0.0012, hairline(x, y, z), 0.002);
  };
  M.sdf({ f: shave, bb: [-0.095, 1.57, -0.115, 0.095, 1.79, 0.11], h: 0.003, tris: [1100, 340], bones: ['head'], head: true, soft: true, bury: 0.008, uv: 7, paint: (p) => [mul(mc(HR, SK, 0.13), 0.95 + gnoise3(p[0] * 50, p[1] * 50, p[2] * 50) * 0.3), L.HAIR, 1.7] });
  const curls = [];
  let seed = 7;
  const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 250; i++) {
    // espiral uniforme na calota superior
    const u = 1 - (i + 0.5) / 250 * 0.62, a = i * 2.39996, r = sq(1 - u * u), dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    const px = dx * 0.0765, py = 0.032 + u * 0.094, pz = -0.014 + dz * 0.095;
    const edge = 0.076 + (pz > 0 ? pz * 0.05 : pz * -0.10) - abs(px) * 0.05;
    if (py < edge || pz > 0.074) continue;
    const top = ss(edge, edge + 0.035, py), n = norm([dx / 0.0765, u / 0.094, dz / 0.095]);
    const lift = 0.004 + top * 0.012 + R() * 0.007, fwd = pz > 0.03 ? 0.006 : 0;
    const ax = norm([n[0] * 0.4 + R() - 0.5, n[1] * 0.4 + R() - 0.5, n[2] * 0.4 + R() - 0.5]);
    curls.push({ c: [px + n[0] * lift + (R() - 0.5) * 0.006, py + n[1] * lift - fwd * 0.5, pz + n[2] * lift + fwd], ax, R: 0.0085 + R() * 0.004, r: 0.0048 + R() * 0.0016, e1: norm(cross(ax, [0.3, 0.9, 0.2])) });
  }
  const cg = new Map(), CS = 0.02, ck = (a, b, c) => (a + 50) * 10000 + (b + 50) * 100 + c + 50;
  for (const c of curls) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const q = ck(Math.floor(c.c[0] / CS) + i, Math.floor(c.c[1] / CS) + j, Math.floor(c.c[2] / CS) + k);
    if (!cg.has(q)) cg.set(q, []);
    cg.get(q).push(c);
  }
  const mop = (X, Y, Z) => {
    const x = X, y = Y - HC[1], z = Z - HC[2];
    const base = smax(skull(abs(x), y, z) - 0.0125, -(y - 0.078 - (z > 0 ? z * 0.05 : z * -0.10) + abs(x) * 0.05), 0.012);
    const zc = smax(base, z - 0.072, 0.01);
    let d = zc;
    const l = cg.get(ck(Math.floor(x / CS), Math.floor(y / CS), Math.floor(z / CS)));
    if (l) for (const c of l) {
      const q = [x - c.c[0], y - c.c[1], z - c.c[2]], h = dot(q, c.ax), rr = sq(mx(0, dot(q, q) - h * h));
      const a = Math.atan2(dot(q, cross(c.ax, c.e1)), dot(q, c.e1));
      d = smin(d, sq((rr - c.R) ** 2 + (h - a * 0.0013) ** 2) - c.r, 0.0035);
    } else d = mx(d, mn(0.012, zc + 0.02));
    return d;
  };
  M.sdf({ f: mop, bb: [-0.115, 1.70, -0.135, 0.115, 1.825, 0.12], h: 0.0029, tris: [3600, 800], bones: ['head'], head: true, soft: true, bury: 0.01, slack: 0.02, uv: 6, err: 0.2, paint: (p, n) => [mul(mc(HR, srgb(0x4a2f1e), cl(n[1] * 0.35 + gnoise3(p[0] * 30, p[1] * 30, p[2] * 30) * 0.3 + 0.08)), 1.15), L.HAIR, 1.45] });

  // Olhos, pálpebras e sobrancelhas
  for (const s of [1, -1]) {
    const g = new Geo(), rings = [[0, 0.0], [0.0021, 0.16], [0.0024, 0.17], [0.0058, 0.42], [0.0062, 0.45], [0.0085, 0.64], [0.0115, 0.95], [ER, 1.5708], [0.0115, 2.2]];
    const cols = [srgb(0x050403), srgb(0x050403), srgb(0x6b4420), srgb(0x3a2410), srgb(0x1a100a), srgb(0xe6ddd2), srgb(0xe2d2c6), srgb(0xc9a896), srgb(0xb98f80)];
    const seg = 18;
    rings.forEach(([, a], i) => {
      g.set(cols[i], L.PLASTIC, 0.16);
      const rr = ER * (a < 0.45 ? 1.0 + (0.45 - a) * 0.035 : 1);
      for (let j = 0; j <= seg; j++) {
        const t = (j / seg) * Math.PI * 2, nx = Math.sin(a) * Math.cos(t), ny = Math.sin(a) * Math.sin(t), nz = Math.cos(a);
        g.v(s * EY[0] + nx * rr, EY[1] + ny * rr, EY[2] + nz * rr, nx, ny, nz, j / seg, i * 0.1, 0.85);
      }
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      g.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
    M.geo(g, { bones: [s > 0 ? 'eyeL' : 'eyeR'], head: true });
    for (const up of [1, 0]) {
      const l = new Geo().set(mc(SK, SKd, up ? 0.25 : 0.12), L.SKIN, 0.9), nu = 14, nv = 5, r0 = ER + 0.0011;
      for (let k = 0; k <= nv + 1; k++) for (let j = 0; j <= nu; j++) {
        const u = (j / nu) * 2 - 1, az = u * 1.18, op = up ? 0.36 * sq(mx(0, 1 - u * u * 0.96)) + 0.015 : -0.27 * sq(mx(0, 1 - u * u * 0.96)) + 0.0;
        const el = up ? mix(op, 1.18, mn(1, k / nv)) : mix(op, -1.05, mn(1, k / nv)), kk = k > nv ? 0 : k;
        const r = k > nv ? ER - 0.0002 : r0 + (up ? 0.0005 : 0.0002) * (kk === 0 ? 1 : 0);
        const e2 = k > nv ? op : el, nx = Math.sin(az) * Math.cos(e2), ny = Math.sin(e2), nz = Math.cos(az) * Math.cos(e2);
        if (k === 0 || k > nv) l.set(srgb(up ? 0x2a1710 : 0x9a5a45), L.SKIN, 0.8);
        else l.set(mc(SK, SKd, up ? 0.3 : 0.14), L.SKIN, 0.9);
        l.v(s * EY[0] + nx * r, EY[1] + ny * r, EY[2] + nz * r, nx, ny, nz, j * 0.05, k * 0.05, 0.8);
      }
      const w = nu + 1, q = (a, b, c, d) => (up ? l.i.push(a, b, c, b, d, c) : l.i.push(a, c, b, b, c, d));
      for (let k = 0; k < nv; k++) for (let j = 0; j < nu; j++) q(k * w + j, k * w + j + 1, (k + 1) * w + j, (k + 1) * w + j + 1);
      for (let j = 0; j < nu; j++) q((nv + 1) * w + j, (nv + 1) * w + j + 1, j, j + 1);
      M.geo(l, { bones: [up ? 'lids' : 'head'], head: true });
    }
    const b = new Geo().set(HR, L.HAIR, 1), pts = [], rs = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9, x = mix(0.0105, 0.0545, t), y = 0.0285 + Math.sin(t * 2.2) * 0.0075 - t * t * 0.004;
      let z = 0.12;
      for (let k = 0; k < 60 && face(s * x, HC[1] + y, HC[2] + z) > 0.0002; k++) z -= mx(0.0002, face(s * x, HC[1] + y, HC[2] + z) * 0.8);
      const n = norm([face(s * x + 0.002, HC[1] + y, HC[2] + z) - face(s * x - 0.002, HC[1] + y, HC[2] + z), 0, face(s * x, HC[1] + y, HC[2] + z + 0.002) - face(s * x, HC[1] + y, HC[2] + z - 0.002)]);
      pts.push(add([s * x, HC[1] + y, HC[2] + z], n, 0.0016));
      rs.push(0.0062 * Math.sin(mn(1, t * 3 + 0.35) * 1.57) * (1 - t * 0.62) * (s > 0 && abs(t - 0.72) < 0.07 ? 0.2 : 1));
    }
    b.tube(pts, rs, 6, { up: [0, 1, 0], flat: 0.5, us: 0.3, vs: 6, cap0: true, cap1: true });
    M.geo(b, { bones: ['head'], head: true });
  }

  // ---------- Tronco ----------
  const torso = (x, y, z) => {
    const a = abs(x);
    let d = ell(a, y, z, [0.0, 1.295, -0.006], [0.156, 0.175, 0.106]);
    d = smin(d, ell(a, y, z, [0.055, 1.325, 0.036], [0.075, 0.066, 0.062]), 0.05);
    d = smin(d, ell(a, y, z, [0, 1.09, 0.004], [0.132, 0.17, 0.094]), 0.07);
    d = smin(d, ell(a, y, z, [0, 0.945, -0.004], [0.148, 0.105, 0.104]), 0.06);
    d = smin(d, cap(a, y, z, [0.02, 1.418, -0.018], [0.165, 1.412, -0.016], 0.054, 0.052), 0.045);
    d = smin(d, cap(a, y, z, [0.02, 1.485, -0.03], [0.13, 1.44, -0.022], 0.042, 0.034), 0.03);
    return d;
  };
  const foldT = (x, y, z) => (crease(x * 7, y * 13 + abs(x) * 9, z * 7, 1) * 0.6 + crease(x * 13 + y * 5, y * 9, z * 12, 2) * 0.5);
  const shirt = (x, y, z) => {
    let d = torso(x, y, z) - 0.006 + foldT(x * 1.2, y * 1.2, z * 1.2) * 0.0035;
    d = smax(d, y - 1.47, 0.01);
    d = smax(d, 0.955 - y, 0.004);
    d = smax(d, -ell(x, y, z, [0, 1.505, 0.022], [0.080, 0.062, 0.088]), 0.005);
    return d;
  };
  M.sdf({ f: shirt, bb: [-0.24, 0.94, -0.14, 0.24, 1.49, 0.15], h: 0.0055, tris: [1300, 420], bones: ['chest', 'spine', 'hips', 'clavL', 'clavR'], bury: 0.013, uv: 11, err: 0.08, paint: (p) => [mc(mul(TS, 0.95 + fb(p[0] * 9, p[1] * 9, p[2] * 9) * 0.1), srgb(0x6b5236), dirt(...p, 0.7)), L.CLOTH, 1] });

  // Jaqueta: sólido mais folgado com abertura frontal, manga direita inteira e esquerda dobrada
  const hem = (x, z) => 0.905 + z * 0.10 + abs(x) * 0.02;
  const open = (x, y, z) => {
    const w = 0.040 + ss(1.42, 0.95, y) * 0.036 + ss(1.36, 1.46, y) * 0.012 + Math.sin(y * 21) * 0.003 * Math.sign(x);
    return smax(abs(x + 0.004) - w, -(z - 0.02), 0.01);
  };
  const armW = (t, x) => (x > 0 ? 0 : 0);
  const sleeve = (X, y, z, s) => {
    const x = X * s; // s=1 esquerda, -1 direita
    const tu = segT(x, y, z, SH, EL), du = cap(x, y, z, SH, EL, 0.060, 0.0485);
    const el = EL, tf = segT(x, y, z, EL, WR);
    let d;
    if (s > 0) {
      // esquerda: enrolada abaixo do cotovelo
      const cf = lp(EL, WR, 0.20), ce = lp(EL, WR, 0.36);
      d = smin(du, cap(x, y, z, EL, cf, 0.0475, 0.0475), 0.012);
      const roll = cap(x, y, z, cf, ce, 0.0475, 0.0455), c1 = abs(dot(sub([x, y, z], cf), faD) - 0.018) - 0.016;
      d = smin(d, smax(roll - 0.0055 + gnoise3(x * 26, y * 26, z * 26) * 0.003, c1, 0.008), 0.004);
      const c2 = dot(sub([x, y, z], ce), faD) + 0.0035;
      d = smax(d, c2 + gnoise3(x * 60, y * 60, z * 60) * 0.004, 0.005);
    } else {
      const cu = lp(EL, WR, 0.90);
      d = smin(du, cap(x, y, z, EL, cu, 0.0475, 0.041), 0.012);
      const e = lp(EL, WR, 0.93), g = dot(sub([x, y, z], e), faD);
      d = smin(d, smax(cap(x, y, z, lp(EL, WR, 0.80), lp(EL, WR, 0.96), 0.0375, 0.036), g, 0.004), 0.004); // punho
      d = smax(d, g, 0.005);
    }
    // vincos junto ao cotovelo e ombro
    const ax = tu < 1 ? dot(sub([x, y, z], SH), uaD) : 0.282 + dot(sub([x, y, z], EL), faD), r1 = dot([x, y, z], hT), r2 = dot([x, y, z], cross(uaD, hT));
    const m = 0.45 + ss(0.10, 0.0, abs(ax - 0.275)) * 1.0 + ss(0.07, 0, abs(ax - 0.49)) * 0.7 + ss(0.08, 0.0, abs(ax - 0.05)) * 0.3;
    return d + (crease(ax * 26 + r1 * 10, r1 * 9 + s, r2 * 9, 3) * 0.0052 + crease(ax * 13 - r1 * 14, r1 * 7, r2 * 7 + s, 5) * 0.0045) * m - 0.0015;
  };
  const jacket = (x, y, z) => {
    let b = torso(x, y, z) - 0.0225 - ss(1.12, 1.0, y) * 0.006 * ss(0.94, 1.0, y) + foldT(x, y, z) * 0.0068 * (0.7 + ss(1.2, 1.0, y) * 0.6);
    b += ss(0.965, 0.945, y) * ss(0.90, 0.92, y) * 0.0045 + (y < 0.958 ? Math.sin(Math.atan2(x, z) * 74) * 0.0012 : 0);
    // costuras: ombro, lateral e bolsos
    b = smax(b, hem(x, z) - y, 0.010);
    b = smax(b, y - 1.482 - abs(x) * 0.0, 0.012);
    b = smax(b, -ell(x, y, z, [0, 1.515, 0.004], [0.077, 0.066, 0.076]), 0.008);
    b = smax(b, -open(x, y, z), 0.007);
    const pk = rbox(abs(x), y, z, [0.118, 1.315, 0.10], [0.036, 0.044, 0.05], 0.008);
    b = mn(b, smax(b - 0.0042, pk, 0.003));
    b = mn(b, smax(b - 0.0068, rbox(abs(x), y, z, [0.118, 1.351, 0.10], [0.038, 0.013, 0.05], 0.006), 0.003));
    b = mn(b, smax(b - 0.0036, rbox(abs(x), y, z, [0.135, 1.04, 0.09], [0.034, 0.05, 0.05], 0.008), 0.003));
    const L1 = sleeve(x, y, z, 1), R1 = sleeve(x, y, z, -1);
    let d = smin(b, L1, 0.022);
    d = smin(d, R1, 0.022);
    // rasgos
    d = smax(d, -cap(x, y, z, [0.268, 1.345, 0.045], [0.315, 1.29, 0.050], 0.0075, 0.0095), 0.004);
    d = smax(d, -cap(x, y, z, [-0.10, 1.12, 0.135], [-0.128, 1.165, 0.118], 0.005, 0.007), 0.004);
    return d;
  };
  const seam = (x, y, z) => {
    let s = 0;
    s = mx(s, ss(0.0035, 0.001, abs(y - 1.375 - z * 0.1)) * (z > 0 ? 1 : 0) * ss(0.17, 0.15, abs(x)));
    s = mx(s, ss(0.004, 0.001, abs(z + 0.004)) * ss(1.36, 1.3, y) * ss(0.96, 0.98, y));
    return s;
  };
  M.sdf({
    f: jacket, bb: [-0.60, 0.88, -0.16, 0.56, 1.53, 0.17], h: 0.0052, tris: [5200, 1700], bones: (p) => (p[0] > 0.02 ? ['chest', 'spine', 'hips', 'clavL', 'uarmL', 'farmL'] : p[0] < -0.02 ? ['chest', 'spine', 'hips', 'clavR', 'uarmR', 'farmR'] : ['chest', 'spine', 'hips']), uv: 9, slack: 0.02, keepColor: true, err: 0.06,
    paint: (p, n) => {
      const [x, y, z] = p, tb = torso(x, y, z);
      let c = mul(JK, 0.94 + fb(x * 6, y * 6, z * 6) * 0.2);
      c = mc(c, JKd, cl(crease(x * 7, y * 13 + abs(x) * 9, z * 7, 1) * 0.35 + ss(0.965, 0.945, y) * 0.55));
      if (tb < 0.017 && abs(x) < 0.12 && z > 0.02 && y > 0.9) c = JKin;
      if (x > 0.2 && dot(sub(p, lp(EL, WR, 0.20)), faD) > -0.002) c = mc(JKin, JK, 0.25);
      c = mc(c, JKd, seam(x, y, z) * 0.5);
      c = mc(c, srgb(0x3b2a1a), dirt(x, y, z, 0.75) * (0.55 + ss(1.2, 0.95, y) * 0.5));
      c = mc(c, srgb(0xd9a45c), cl(ss(0.55, 1, n[1]) * 0.25));
      return [c, L.CANVAS, 1];
    },
  });
  // Pele sob o rasgo do ombro e antebraço esquerdo
  // Gola: faixa curva aberta na frente
  const collar = (x, y, z) => {
    const cy = 1.468 - (z + 0.02) * 0.28, a = Math.atan2(x, z + 0.018), rr = sq((x / 1.0) ** 2 + ((z + 0.018) / 0.98) ** 2), h = y - cy;
    const R0 = 0.078 + mx(0, h) * 0.38 + ss(0.9, 0.35, abs(a)) * 0.012;
    let d = sq(mx(abs(rr - R0) - 0.0055, 0) ** 2 + mx(abs(h - 0.014) - 0.031 + ss(0.9, 0.4, abs(a)) * 0.006, 0) ** 2) - 0.0045;
    d = smax(d, 0.40 - abs(a), 0.02) * 0.9;
    return d + crease(x * 12, y * 10, z * 12, 7) * 0.002;
  };
  M.sdf({ f: collar, bb: [-0.13, 1.40, -0.13, 0.13, 1.56, 0.12], h: 0.0042, tris: [900, 280], bones: ['chest', 'neck', 'clavL', 'clavR'], uv: 9, err: 0.08, soft: true, bury: 0.012, paint: (p, n) => [mc(n[0] * p[0] + n[2] * (p[2] + 0.018) < 0 ? JKin : JK, srgb(0x3b2a1a), dirt(...p, 0.5)), L.CANVAS, 1] });
  // Zíper e botões
  for (const s of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const y = mix(1.445, 0.925, i / 22), w = 0.040 + ss(1.42, 0.95, y) * 0.036 + ss(1.36, 1.46, y) * 0.012 + Math.sin(y * 21) * 0.003 * s, x = s * w - 0.004;
      let z = 0.2;
      for (let k = 0; k < 40; k++) z -= mx(0.0002, (torso(x, y, z) - 0.021) * 0.9);
      pts.push([x, y, z]);
    }
    M.geo(new Geo().set(srgb(0x8d8778), L.RUST, 0.5, 0.85).tube(pts, 0.0032, 4, { us: 0.2, vs: 8 }), { bones: ['chest', 'spine', 'hips'], skip: true });
    const bt = new Geo().set(srgb(0x4a3a28), L.PLASTIC, 0.6);
    let z = 0.2;
    for (let k = 0; k < 40; k++) z -= mx(0.0002, jacket(s * 0.118, 1.345, z) * 0.9);
    bt.push(s * 0.118, 1.345, z - 0.001, Math.PI / 2, 0, 0).cyl(0.0065, 0.0055, 0.004, 8, {}).pop();
    M.geo(bt, { bones: ['chest'], skip: true });
  }

  // ---------- Braços e mãos ----------
  const bump = (x, y, z) => gnoise3(x * 30, y * 30, z * 30) * 0.0008;
  const arm = (x, y, z) => {
    let d = cap(x, y, z, SH, EL, 0.047, 0.037);
    d = smin(d, cap(x, y, z, EL, lp(EL, WR, 0.35), 0.0365, 0.0385), 0.02);
    d = smin(d, cap(x, y, z, lp(EL, WR, 0.3), WR, 0.038, 0.0262), 0.02);
    return d;
  };
  const hand = (x, y, z) => {
    const p = [x - WR[0], y - WR[1], z - WR[2]], a = dot(p, hD), b = dot(p, hT), c = dot(p, hN);
    let d = rbox(a, b, c, [0.050, 0.000, 0.0015], [0.043, 0.0385 - ss(0.05, 0.0, a) * 0.0105, 0.0125], 0.0118);
    d = smin(d, ell(a, b, c, [0.034, 0.022, 0.0085], [0.030, 0.0165, 0.012]), 0.012);
    d = smin(d, ell(a, b, c, [0.040, -0.024, 0.0075], [0.034, 0.0135, 0.0105]), 0.012);
    d = smax(d, -ell(a, b, c, [0.055, 0.0, 0.0225], [0.028, 0.017, 0.0085]), 0.010);
    d = smin(d, cap(a, b, c, [-0.02, 0, 0], [0.02, 0, 0], 0.0245, 0.022), 0.02);
    let f = 1e9;
    for (const g of FG) f = mn(f, chain(x, y, z, g.pts, g.rs, 0.004));
    d = smin(d, f, 0.0065);
    d = smin(d, chain(x, y, z, TH.pts, TH.rs, 0.005), 0.012);
    // nós dos dedos
    for (const g of FG) d = smin(d, sph(x, y, z, add(g.pts[0], hN, -0.004), 0.0078), 0.008);
    return d;
  };
  const cutL = lp(EL, WR, 0.24), cutR = lp(EL, WR, 0.84);
  const limb = (x, y, z, c = cutL) => smax(smin(arm(x, y, z), hand(x, y, z), 0.014) + bump(x, y, z), -dot(sub([x, y, z], c), faD), 0.004);
  const handBones = (s) => (p) => {
    const x = p[0] * (s === 'L' ? 1 : -1), a = dot(sub([x, p[1], p[2]], WR), hD);
    if (a < 0.005) return ['hand' + s, 'farm' + s, 'uarm' + s];
    const ds = [...FG.map((g) => chain(x, p[1], p[2], g.pts, g.rs, 0.001)), chain(x, p[1], p[2], TH.pts, TH.rs, 0.001)], k = ds.indexOf(mn(...ds));
    return ['hand' + s, ...(k === 4 ? ['tha' + s, 'thb' + s] : k === 0 ? ['ixa' + s, 'ixb' + s] : ['mda' + s, 'mdb' + s])];
  };
  const skinP = (p, n) => {
    const x = abs(p[0]), q = sub([x, p[1], p[2]], WR), a = dot(q, hD), palm = dot(n, p[0] > 0 ? hN : mir(hN));
    let c = mc(SK, SKr, cl(ss(0.02, 0.1, a) * 0.25 + ss(0.2, 0.9, palm) * 0.35 * ss(-0.01, 0.03, a)));
    for (const g of FG) for (const k of [0, 1, 2]) c = mc(c, SKr, ss(0.014, 0.006, sph(x, p[1], p[2], g.pts[k], 0)) * 0.35);
    c = mc(c, srgb(0x5e4029), dirt(p[0] * 1.8, p[1] * 1.8, p[2] * 1.8, 0.55));
    return [mul(c, 1 + gnoise3(p[0] * 40, p[1] * 40, p[2] * 40) * 0.06), L.SKIN, 1.35];
  };
  const bbA = [0.17, 0.80, -0.08, 0.68, 1.47, 0.16];
  M.sdf({ f: (x, y, z) => limb(x, y, z), bb: bbA, h: 0.003, tris: [1900, 560], bones: handBones('L'), uv: 11, bury: 0.009, paint: skinP, err: 0.02, pw: 5 });
  M.sdf({ f: (x, y, z) => limb(-x, y, z, cutR), bb: [-0.68, 0.80, -0.08, -0.17, 1.47, 0.16], h: 0.003, tris: [1500, 460], bones: handBones('R'), uv: 11, bury: 0.009, paint: skinP, err: 0.02, pw: 5 });
  // Relógio
  const wq = lp(EL, WR, 0.915), wg = new Geo();
  {
    const y = faD, zc = mul(hN, -1), x = norm(cross(y, zc));
    const at = (a, r, h) => add(add(add(wq, x, Math.sin(a) * r), zc, Math.cos(a) * r), y, h), nn = (a) => add(mul(x, Math.sin(a)), zc, Math.cos(a));
    wg.set(srgb(0x2b2a28), L.LEATHER, 0.9);
    const n = 20;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, r = 0.0305 + Math.sin(a) ** 2 * 0.0015;
      for (const [h, e, k] of [[-0.009, 0, 0], [-0.009, 0.0025, 1], [0.009, 0.0025, 1], [0.009, 0, 0]]) wg.v(...at(a, r + e, h), ...(k ? nn(a) : mul(y, Math.sign(h))), i * 0.2, h * 10);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = i * 4 + k, b = a + 4;
      wg.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const disc = (r, h0, h1, col, ly, ro, me, gl = 0) => {
      wg.set(col, ly, ro, me, gl);
      const c = wg.count, c0 = add(wq, zc, h1), m = 16;
      wg.v(...c0, ...zc, 0.5, 0.5);
      for (let i = 0; i <= m; i++) {
        const a = (i / m) * Math.PI * 2, d = add(mul(x, Math.cos(a)), y, Math.sin(a));
        wg.v(...add(c0, d, r), ...zc, 0.5 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.4);
        wg.v(...add(c0, d, r), ...d, i * 0.1, 0);
        wg.v(...add(add(wq, zc, h0), d, r), ...d, i * 0.1, 0.1);
      }
      for (let i = 0; i < m; i++) {
        const q = c + 1 + i * 3;
        wg.i.push(c, q + 3, q, q + 1, q + 4, q + 2, q + 2, q + 4, q + 5);
      }
    };
    disc(0.0165, 0.026, 0.0385, srgb(0x9b9a96), L.RUST, 0.45, 0.9);
    disc(0.0135, 0.037, 0.0388, srgb(0x10151a), L.PLASTIC, 0.15, 0);
  }
  M.geo(wg, { bones: ['farmL'] });

  // ---------- Calça, cinto ----------
  const jeans = (X, y, z) => {
    const x = abs(X), s = Math.sign(X) || 1;
    let d = ell(x, y, z, [0, 0.945, -0.006], [0.151, 0.088, 0.106]);
    d = smin(d, ell(x, y, z, [0.066, 0.90, -0.045], [0.082, 0.085, 0.074]), 0.04);
    let l = cap(x, y, z, [0.088, 0.90, -0.004], LG.knee, 0.091, 0.0625);
    l = smin(l, cap(x, y, z, LG.knee, lp(LG.knee, LG.ank, 0.42), 0.0605, 0.064), 0.03);
    l = smin(l, cap(x, y, z, lp(LG.knee, LG.ank, 0.4), [0.102, 0.17, -0.012], 0.063, 0.0555), 0.03);
    d = smin(d, l, 0.035);
    const kn = ss(0.10, 0, abs(y - 0.50)), cu = ss(0.16, 0.0, y - 0.16);
    d += (crease(X * 9 + y * 6, y * 24, z * 9, 9) * 0.0062 * (0.35 + kn + cu * 1.25) + crease(X * 6, y * 9 + z * 12, z * 6 + s, 11) * 0.005);
    d += ss(0.012, 0, abs(x - 0.012 - (0.93 - y) * 0.02)) * 0.0; // braguilha
    d = smax(d, y - 0.995, 0.006);
    d = smax(d, 0.158 - y + gnoise3(X * 40, y * 10, z * 40) * 0.004, 0.006);
    d = smax(d, -ell(X, y, z, [0.099, 0.512, 0.082], [0.027, 0.021, 0.030]), 0.006); // joelho rasgado
    const pk = rbox(x, y, z, [0.078, 0.885, -0.12], [0.046, 0.05, 0.05], 0.01);
    d = mn(d, smax(d - 0.0035, pk, 0.003));
    return d;
  };
  const legSide = (p) => (p[1] > 0.99 ? ['hips'] : p[0] > 0.012 ? ['hips', 'thighL', 'shinL'] : p[0] < -0.012 ? ['hips', 'thighR', 'shinR'] : ['hips', 'thighL', 'thighR']);
  M.sdf({
    f: jeans, bb: [-0.21, 0.14, -0.17, 0.21, 1.01, 0.14], h: 0.0055, tris: [2900, 900], bones: legSide, uv: 9, pw: 5, keepColor: true, err: 0.06,
    paint: (p) => {
      const [x, y, z] = p, a = abs(x);
      let c = mul(JN, 0.92 + fb(x * 5, y * 5, z * 5) * 0.25);
      c = mc(c, srgb(0x5b7f8c), cl(ss(0.10, 0.02, abs(y - 0.53)) * ss(0.02, 0.07, z) * 0.45 + ss(0.72, 0.85, y) * ss(0.02, 0.08, z) * 0.3));
      c = mc(c, srgb(0x9fb7bd), ss(0.010, 0.003, abs(sq(((x - 0.099) / 1.2) ** 2 + ((y - 0.512) / 0.95) ** 2) - 0.0245)) * ss(0.05, 0.07, z) * 0.7);
      c = mc(c, srgb(0x16262c), ss(0.0045, 0.0015, abs(z + 0.004 - (y - 0.5) * 0.01)) * (a > 0.1 ? 1 : 0) * 0.5);
      c = mc(c, srgb(0x4a3826), cl(dirt(x, y, z, 0.8) * (0.4 + ss(0.45, 0.17, y) * 0.8)));
      return [c, L.DENIM, 1];
    },
  });
  const legSkin = (x, y, z) => cap(x, y, z, [0.093, 0.62, 0.004], [0.099, 0.40, 0.0], 0.060, 0.050);
  M.sdf({ f: legSkin, bb: [0.02, 0.44, 0.0, 0.18, 0.58, 0.09], h: 0.005, tris: [90, 40], bones: ['thighL', 'shinL'], uv: 5, pw: 5, bury: 0.02, paint: (p) => [mc(SK, srgb(0x8a3a2c), ss(0.02, 0.004, sq((p[0] - 0.103) ** 2 + (p[1] - 0.516) ** 2)) * 0.7), L.SKIN, 1] });
  const belt = (x, y, z) => {
    const d = mn(ell(abs(x), y, z, [0, 0.945, -0.006], [0.151, 0.088, 0.106]), 1);
    const k = smin(d, ell(abs(x), y, z, [0.066, 0.90, -0.045], [0.082, 0.085, 0.074]), 0.04);
    return smax(k - 0.0055, abs(y - 0.968) - 0.0165, 0.004);
  };
  M.sdf({ f: belt, bb: [-0.18, 0.93, -0.14, 0.18, 1.0, 0.13], h: 0.0045, tris: [420, 160], bones: ['hips'], soft: true, uv: 5, paint: (p) => [mul(ST, 0.8 + fb(p[0] * 20, p[1] * 20, p[2] * 20) * 0.3), L.LEATHER, 0.9] });
  M.geo(new Geo().set(srgb(0xa99a74), L.RUST, 0.45, 0.95).push(0, 0.968, 0.1075, 0, 0, 0).box(0.046, 0.036, 0.007, { bevel: 0.003, us: 4 }).pop().set(srgb(0x2a1c12), L.LEATHER, 1).push(0, 0.968, 0.111).box(0.028, 0.02, 0.004, { bevel: 0.001 }).pop(), { bones: ['hips'], skip: true });

  // ---------- Botas ----------
  const footW = (z) => mix(0.036, 0.0485, ss(-0.05, 0.10, z)) * sq(mx(0.0, 1 - mx(0, (z - 0.105) / 0.094) ** 2.4)) * sq(mx(0, 1 - mx(0, (-0.045 - z) / 0.044) ** 2.4));
  const bootIn = (X, y, z) => {
    const x = abs(X) - 0.106 - (z - 0.02) * 0.05;
    return [x, y, z];
  };
  const boot = (X, Y, Z) => {
    const [x, y, z] = bootIn(X, Y, Z);
    let d = cap(x, y, z, [0, 0.055, -0.040], [0.002, 0.056, 0.055], 0.040, 0.0405);
    d = smin(d, ell(x, y, z, [0.002, 0.052, 0.122], [0.045, 0.0395, 0.062]), 0.03);
    d = smin(d, cap(x, y, z, [-0.002, 0.075, -0.022], [-0.004, 0.205, -0.026], 0.0445, 0.0535), 0.035);
    d = smin(d, cap(x, y, z, [0, 0.115, 0.010], [0.002, 0.068, 0.085], 0.036, 0.034), 0.03);
    d = smax(d, y - 0.212 + z * 0.12, 0.006);
    d = smax(d, 0.022 - y, 0.004);
    // biqueira e gáspea em relevo
    const tc = z - 0.108 + abs(x) * 0.25;
    d -= ss(0.0025, -0.0025, -tc) * 0.0028;
    d = mn(d, smax(d - 0.004, smax(abs(y - 0.196 + z * 0.12) - 0.0115, 0, 0.001), 0.003));
    d += crease(X * 12, y * 22 + z * 14, z * 13, 13) * 0.0032 * ss(0.12, 0.05, abs(z - 0.055) + abs(y - 0.09));
    return d;
  };
  const sole = (X, Y, Z) => {
    const [x, y, z] = bootIn(X, Y, Z), w = footW(z);
    const q = abs(x) - w, tread = Y < 0.010 ? ss(0.35, 0.6, Math.sin(z * 210) * 0.5 + 0.5) * 0.006 : 0;
    let d = smax(smax(q * 0.8, z - 0.196, 0.01), -0.088 - z, 0.01);
    const h0 = 0.0 + tread + ss(0.14, 0.2, z) * 0.012 + (z > -0.022 && z < 0.03 ? 0.007 : 0), h1 = 0.0275 + ss(0.10, 0.19, z) * 0.006;
    d = smax(d, mx(h0 - y, y - h1), 0.004);
    return d;
  };
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1, bb = k > 0 ? [0.03, -0.005, -0.11, 0.19, 0.235, 0.22] : [-0.19, -0.005, -0.11, -0.03, 0.235, 0.22];
    const half = (f) => (x, y, z) => (x * k < 0.012 ? mx(f(x, y, z), 0.012 - x * k) : f(x, y, z));
    M.sdf({ f: half(boot), bb, h: 0.0042, tris: [1350, 420], bones: ['foot' + s, 'toe' + s, 'shin' + s], uv: 4, bury: 0.012, keepColor: true, paint: (p) => {
      const [x, y, z] = bootIn(...p);
      let c = mul(BT, 0.9 + fb(p[0] * 12, p[1] * 12, p[2] * 12) * 0.3);
      if (z - 0.108 + abs(x) * 0.25 > 0) c = mul(c, 0.72);
      if (abs(x) < 0.017 && z > 0.02 && z < 0.098 && y > 0.06) c = mul(BL, 1.2);
      c = mc(c, srgb(0x7b5c3a), cl(ss(0.10, 0.02, y) * 0.55 + dirt(...p, 0.4)));
      return [c, L.LEATHER, 0.95];
    } });
    M.sdf({ f: half(sole), bb: [bb[0], -0.01, -0.12, bb[3], 0.05, 0.225], h: 0.0038, tris: [620, 160], bones: ['foot' + s, 'toe' + s], uv: 5, paint: (p) => [mc(srgb(0x231d18), srgb(0x6b5238), dirt(...p, 0.7)), L.PLASTIC, 1.6] });
    const lg = new Geo().set(srgb(0xb59a63), L.ROPE, 1);
    const surf = (x, y, z, dir) => {
      let p = [x, y, z];
      for (let i = 0; i < 40; i++) p = add(p, dir, mx(0.0002, boot(...p) * 0.9));
      return p;
    };
    for (let i = 0; i < 6; i++) {
      const t = i / 5, c = [k * (0.106 + 0.002), mix(0.10, 0.185, t), mix(0.10, 0.034, t)], d = norm([0, -mix(0.82, 0.12, t), -mix(0.57, 0.99, t)]);
      const pts = [-1, -0.5, 0, 0.5, 1].map((u) => add(surf(c[0] + u * 0.019, c[1] + 0.03 + abs(u) * -0.002, c[2] + 0.04 + (i % 2 ? u : -u) * 0.004, d), d, -0.0012));
      lg.tube(pts, 0.0027, 4, { us: 0.3, vs: 12 });
    }
    M.geo(lg, { bones: ['foot' + s, 'shin' + s], skip: true });
  }

  // ---------- Mochila ----------
  const PC = [0, 1.215, -0.205];
  const pack = (x, y, z) => {
    const w = 0.132 + ss(1.40, 1.05, y) * 0.012;
    let d = rbox(x, y, z, PC, [w, 0.185, 0.066], 0.045);
    d = smin(d, rbox(x, y, z, [0, 1.165, -0.277], [0.094, 0.082, 0.026], 0.02), 0.008);
    d = smin(d, rbox(abs(x), y, z, [0.15, 1.12, -0.205], [0.025, 0.075, 0.045], 0.018), 0.01);
    // tampa superior
    const lid = rbox(x, y, z, [0, 1.378, -0.212], [w + 0.009, 0.042, 0.080], 0.032);
    d = mn(d, lid);
    d += (crease(x * 8, y * 13, z * 9, 15) * 0.007 + crease(x * 15 + y * 5, y * 9, z * 14, 16) * 0.004) * 0.9;
    d -= ss(0.004, 0.001, abs(abs(x) - w + 0.006)) * 0.0015;
    return d;
  };
  M.sdf({ f: pack, bb: [-0.20, 0.99, -0.33, 0.20, 1.44, -0.115], h: 0.0056, tris: [1700, 520], bones: ['pack'], uv: 8, keepColor: true, err: 0.08, paint: (p, n) => {
    const [x, y, z] = p;
    let c = mul(PK, 0.92 + fb(x * 7, y * 7, z * 7) * 0.25);
    if (y > 1.338) c = mul(PKd, 1.05);
    if (y < 1.045) c = mc(c, BT, 0.75);
    c = mc(c, srgb(0x4b3a24), dirt(x, y, z, 0.7));
    return [mc(c, srgb(0x8b9462), cl(n[1]) * 0.2), L.CANVAS, 1];
  } });
  const roll = new Geo().set(RL, L.CLOTH, 1);
  {
    const n = 11, pts = [], rs = [];
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      pts.push([u * 0.185, 1.452 - abs(u) ** 3 * 0.006, -0.212]);
      rs.push(0.047 * (abs(u) > 0.98 ? 0.9 : 1) * (abs(abs(u) - 0.5) < 0.06 ? 0.86 : 1));
    }
    roll.tube(pts, rs, 14, { up: [0, 1, 0], us: 2, vs: 5, cap0: true, cap1: true, capMat: [srgb(0x7d3023), L.RINGS, 1], tint: (t, a) => (Math.floor(t * 9) % 3 === 1 ? 1.5 : 1) });
    roll.set(ST, L.LEATHER, 1);
    for (const u of [-0.0925, 0.0925]) {
      const r = [];
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        r.push([u, 1.4515 + Math.cos(a) * 0.0445, -0.212 + Math.sin(a) * 0.0445]);
      }
      roll.tube(r, 0.0075, 4, { up: [1, 0, 0], us: 0.3, vs: 4 });
      // correia frontal da tampa
      roll.tube([[u * 0.8, 1.40, -0.296], [u * 0.8, 1.345, -0.300], [u * 0.8, 1.27, -0.291], [u * 0.8, 1.235, -0.302]], 0.009, 4, { up: [1, 0, 0], flat: 0.3, us: 0.3, vs: 4 });
      roll.set(srgb(0xa99a74), L.RUST, 0.5, 0.9).push(u * 0.8, 1.292, -0.2985).box(0.024, 0.018, 0.007, { bevel: 0.002 }).pop().set(ST, L.LEATHER, 1);
    }
  }
  M.geo(roll, { bones: ['pack'] });
  // Alças sobre os ombros
  for (const s of [1, -1]) {
    const g = new Geo().set(mul(PKd, 1.1), L.CANVAS, 1), pts = [];
    const path = [[0.082, 1.395, -0.150], [0.090, 1.452, -0.098], [0.096, 1.48, -0.045], [0.099, 1.478, 0.010], [0.102, 1.44, 0.065], [0.106, 1.375, 0.10], [0.115, 1.295, 0.112], [0.130, 1.215, 0.100], [0.152, 1.155, 0.055], [0.165, 1.12, 0.0], [0.160, 1.095, -0.075], [0.145, 1.085, -0.15]];
    for (const q of path) {
      let p = [q[0] * s, q[1], q[2]];
      const c = [q[0] * 0.55 * s, q[1] - (q[1] > 1.42 ? 0.10 : 0.01), q[2] > 0.03 || q[2] < -0.05 ? 0 : q[2]], d = norm(sub(c, p));
      if (q[2] > -0.12) {
        p = add(p, d, -0.05);
        for (let k = 0; k < 40; k++) p = add(p, d, mx(0.0002, (mn(jacket(...p), torso(...p) - 0.02)) * 0.85));
        p = add(p, d, -0.003);
      }
      pts.push(p);
    }
    const dense = [];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 2; k++) {
      const a = pts[mx(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[mn(pts.length - 1, i + 2)], t = k / 2;
      dense.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    dense.push(pts[pts.length - 1]);
    // fita: largura acompanha a superfície
    const n = dense.length;
    let base = g.count;
    for (let i = 0; i < n; i++) {
      const p = dense[i], T = norm(sub(dense[mn(n - 1, i + 1)], dense[mx(0, i - 1)]));
      let N = norm([p[0] * 0.6, p[1] > 1.43 ? 0.12 : 0.0, p[2] - 0.0]);
      if (p[1] > 1.45) N = norm([p[0] * 0.3, 0.6, p[2] * 0.6]);
      const W = norm(cross(T, N)), N2 = norm(cross(W, T)), w = mix(0.024, 0.011, ss(0.55, 0.72, i / n));
      for (const [a, h] of [[-1, 0], [-0.8, 0.0065], [0.8, 0.0065], [1, 0]]) g.v(...add(add(p, W, a * w), N2, h), ...norm(add(mul(N2, 1), W, a * 0.5 * (h ? 0.4 : 2))), a * 0.1, i * 0.12);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) {
      const a = base + i * 4 + k, b = a + 4;
      g.i.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1);
    }
    M.geo(g, { bones: s > 0 ? ['chest', 'spine', 'clavL', 'pack'] : ['chest', 'spine', 'clavR', 'pack'] });
  }
  // Cordão com pingente
  const cd = new Geo().set(srgb(0x2a2018), L.ROPE, 1), cp = [];
  for (let i = 0; i <= 14; i++) {
    const u = (i / 14) * 2 - 1, x = u * 0.058, y = 1.478 - (1 - u * u) * 0.088;
    let z = 0.2;
    for (let k = 0; k < 50; k++) z -= mx(0.0002, mn(shirt(x, y, z), face(x, y, z)) * 0.85);
    cp.push([x, y, z + 0.002]);
  }
  cd.tube(cp, 0.0018, 4, { us: 0.2, vs: 10 });
  cd.set(srgb(0x4fb3a5), L.CRYSTAL, 0.5, 0, 0.12).push(0, 1.378, cp[7][2] + 0.003, 0, 0, 0).crystal(0.0065, 0.026, 5, { tip: 0.5 }).pop();
  M.geo(cd, { bones: ['chest'], skip: true });
  return M;
}
