// Bichos do seco e da mata violeta: dromedário, feneco, tatu-bola, suçuarana e cervo-violeta.
import { Geo } from '../../../src/utils/geo.js';
import { LAYER as L } from '../../../src/render/layers.js';
import { gnoise3 } from '../../../src/utils/noise.js';
import { abs, sq, mx, cl, ss, mix, smin, smax, sph, ell, srgb, mc, norm, fb } from '../../lib/sdf.mjs';
import { crv, escala } from '../quadrupede.mjs';

export default (F) => ({
  // Dromedário: corcova, pescoço em S e joelhos calejados
  camelo: {
    S: 1.7, k: 0.155, cell: 0.0210, uv: 2.1, tris: [3100, 660], ftris: [400, 80], ao: 1.7, shag: [13, 0.0100], corCasco: srgb(0x6a5540),
    hip: [0, 1.46, -0.62], mid: [0, 1.50, -0.14], chest: [0, 1.46, 0.38], nb: [0, 1.42, 0.64], nm: [0, 1.50, 0.98], hd: [0, 1.87, 1.16], nose: [0, 1.785, 1.575], jaw: [[0, 1.80, 1.25], [0, 1.740, 1.50]], crown: [0, 1.98, 1.17],
    r: [0.29, 0.31, 0.31, 0.16, 0.105],
    body: [[[0, 1.40, -0.56], [0.250, 0.280, 0.320]], [[0, 1.36, -0.08], [0.290, 0.320, 0.520]], [[0, 1.36, 0.38], [0.250, 0.330, 0.320]], [[0, 1.74, -0.10], [0.165, 0.270, 0.285]]],
    neck: [[[0, 1.36, 0.56], 0.205], [[0, 1.375, 0.86], 0.150], [[0, 1.575, 1.06], 0.118], [[0, 1.825, 1.145], 0.095]],
    skull: [[0, 1.878, 1.215], [0.085, 0.088, 0.132]], muzzle: [[[0, 1.853, 1.300], [0, 1.795, 1.505], 0.065, 0.051, 0.5], [[0.016, 1.808, 1.270], [0.010, 1.756, 1.475], 0.045, 0.034, 0.35]],
    eye: [0.0745, 1.9050, 1.2900], er: 0.0188, iris: srgb(0x2a170c), glow: 0.5,
    mouth: [[0, 1.7500, 1.4850], [0.040, 0.0045, 0.062]], nost: [[0.0200, 1.8170, 1.5520], 0.0085],
    ear: [[0.0700, 1.942, 1.150], [0.1080, 2.008, 1.118], 0.0350, [0, 0.4, 0.9], [0.5, 0.1, 0.86]], earIn: srgb(0x9a7a5c),
    tail: [[0, 1.500, -0.875], [0, 1.320, -0.950], [0, 1.120, -0.962], [0, 0.940, -0.952]], tr: 0.045, trs: [0.036, 0.023, 0.019, 0.042],
    f: [[0.165, 1.280, 0.460], [0.181, 0.930, 0.335], [0.165, 0.500, 0.385], [0.162, 0.140, 0.375], [0.162, 0, 0.455]], fr: [0.127, 0.084, 0.055, 0.042, 0.066],
    h: [[0.160, 1.320, -0.580], [0.196, 0.960, -0.400], [0.172, 0.590, -0.685], [0.167, 0.140, -0.615], [0.167, 0, -0.535]], hr: [0.167, 0.097, 0.055, 0.042, 0.066],
    coat: ([x, y, z], n) => {
      const sand = srgb(0xbf9760), dk = srgb(0x7a5733), pale = srgb(0xdcc093);
      let c = mc(sand, pale, ss(0.1, -0.7, n[1]) * 0.55);
      c = mc(c, dk, ss(1.72, 1.92, y) * ss(0.3, 0.1, z) * 0.75); // tufo da corcova
      if (z > 0.62 && y > 1.0) c = mc(c, dk, ss(0.0, -0.6, n[1]) * ss(1.22, 1.05, z) * 0.6); // barba do pescoço
      c = mc(c, dk, ss(0.0, 0.7, fb(x * 7, y * 5, z * 7)) * 0.25);
      c = mc(c, srgb(0x6b5138), ss(0.075, 0.045, sph(abs(x), y, z, [0.165, 0.500, 0.415], 0.02)) * 0.7);
      if (z < -0.86) c = mc(c, srgb(0x3b2a1c), ss(1.05, 0.98, y) * 0.8);
      return c;
    },
  },
  feneco: escala(F.graxaim, 0.55, (o) => ({
    shag: [90, 0.0016], iris: srgb(0x1c1008), glow: 1.6, tris: [1700, 420], bb: undefined, bush: 0.004,
    ear: [[0.0170, 0.306, 0.178], [0.0560, 0.418, 0.168], 0.0290, [0.85, 0, 0.5], [0.30, 0.10, 0.94]], earIn: srgb(0xecc9b4), etris: [320, 70],
    eye: [0.0152, 0.2965, 0.2095], er: 0.0062, trs: [0.013, 0.026, 0.027, 0.010],
    coat: ([x, y, z], n) => {
      const X = abs(x), sand = srgb(0xdcb67c), pale = srgb(0xf5ead6);
      let c = mc(sand, srgb(0xb98a50), ss(0.4, 0.95, n[1]) * 0.5);
      c = mc(c, pale, ss(0.0, -0.6, n[1]) * 0.9);
      if (z > 0.17) c = mc(c, pale, ss(0.012, 0.0, sph(X, y, z, [0.014, 0.278, 0.215], 0.018)) * 0.8);
      if (z > 0.25) c = mc(c, srgb(0x1b1310), ss(0.006, 0.001, sph(X, y, z, [0, 0.2717, 0.2728], 0.0048)));
      if (z < -0.17) c = mc(c, srgb(0x3b2a1e), ss(-0.280, -0.300, z) * 0.9);
      return c;
    },
  })),
  // Suçuarana: felino liso, cabeça pequena e cauda comprida de ponta escura
  sucuarana: escala(F.onca, 0.97, (o) => ({
    iris: srgb(0xc2a24a), glow: 2.2, earIn: srgb(0xe0cbb4), bb: undefined,
    skull: [[0, 0.696, 0.574], [0.0800, 0.0760, 0.0920]],
    body: o.body.map(([c, r], i) => [c, [r[0] * 0.95, r[1] * (i === 1 ? 0.94 : 0.97), r[2]]]),
    neck: o.neck.map(([p, r]) => [p, r * 0.92]), trs: [0.031, 0.027, 0.027, 0.026],
    coat: ([x, y, z], n) => {
      const X = abs(x), tan = srgb(0xb0804f), pale = srgb(0xefe2cc), dk = srgb(0x2b1e17);
      let c = mc(tan, srgb(0x865a34), ss(0.35, 0.95, n[1]) * 0.55);
      c = mc(c, pale, ss(-0.15, -0.75, n[1]) * 0.85);
      if (z > 0.55) {
        c = mc(c, pale, ss(0.012, 0, sph(X, y, z, [0.0195, 0.636, 0.704], 0.025)) * 0.95);
        c = mc(c, dk, ss(0.010, 0.002, abs(sph(X, y, z, [0.0215, 0.640, 0.700], 0.034))) * ss(0.655, 0.640, y) * ss(0.66, 0.69, z) * 0.7);
        c = mc(c, srgb(0xc08474), ss(0.010, 0, sph(X, y, z, [0, 0.668, 0.736], 0.012)) * 0.9);
      }
      if (z < -0.95) c = mc(c, dk, ss(-0.95, -1.02, z) * 0.9);
      return c;
    },
  })),
  // Tatu-bola: cintas articuladas; enrolado, vira a esfera do osso `bola`
  tatu: {
    S: 0.35, k: 0.030, cell: 0.0046, uv: 9, tris: [1900, 440], ftris: [180, 40], etris: [140, 40], ao: 0.45, paw: true,
    hip: [0, 0.150, -0.105], mid: [0, 0.155, -0.030], chest: [0, 0.145, 0.060], nb: [0, 0.138, 0.112], nm: [0, 0.135, 0.138], hd: [0, 0.132, 0.165], nose: [0, 0.078, 0.287], jaw: [[0, 0.106, 0.198], [0, 0.070, 0.264]], crown: [0, 0.155, 0.172],
    r: [0.068, 0.070, 0.066, 0.034, 0.028],
    body: [[[0, 0.130, -0.092], [0.070, 0.070, 0.085]], [[0, 0.128, -0.005], [0.072, 0.070, 0.110]], [[0, 0.122, 0.072], [0.062, 0.062, 0.070]]],
    neck: [[[0, 0.126, 0.095], 0.044], [[0, 0.128, 0.135], 0.035], [[0, 0.130, 0.162], 0.029]],
    skull: [[0, 0.130, 0.182], [0.0260, 0.0240, 0.0360]], muzzle: [[[0, 0.116, 0.205], [0, 0.081, 0.277], 0.0190, 0.0080, 0.4]],
    eye: [0.0208, 0.1330, 0.2020], er: 0.0044, iris: srgb(0x1c1008), glow: 0.5,
    mouth: [[0, 0.0755, 0.2700], [0.006, 0.0010, 0.013]], nost: [[0.0033, 0.0810, 0.2850], 0.0018],
    ear: [[0.0140, 0.149, 0.168], [0.0290, 0.202, 0.148], 0.0145, [0.85, 0, 0.5], [0.3, 0.2, 0.93]], earIn: srgb(0xb58a78),
    tail: [[0, 0.112, -0.185], [0, 0.078, -0.222], [0, 0.050, -0.248], [0, 0.030, -0.276]], tr: 0.02, trs: [0.024, 0.019, 0.013, 0.005],
    f: [[0.046, 0.110, 0.085], [0.050, 0.070, 0.062], [0.047, 0.034, 0.074], [0.047, 0.012, 0.072], [0.047, 0, 0.095]], fr: [0.028, 0.0200, 0.0145, 0.0125, 0.0135],
    h: [[0.048, 0.112, -0.090], [0.056, 0.070, -0.055], [0.052, 0.034, -0.100], [0.051, 0.011, -0.088], [0.051, 0, -0.058]], hr: [0.034, 0.0220, 0.0145, 0.0125, 0.0140],
    garras: { f: [0.020, 0.0030, 0.7, 0.3], h: [0.011, 0.0026] }, folga: [[[0, 0.12, -0.01], [0.10, 0.11, 0.20]]],
    extra: (d, x, y, z) => {
      // Couraça: ombro, três cintas móveis e garupa, com aba solta por baixo
      let c = ell(x, y, z, [0, 0.098, -0.016], [0.093, 0.128, 0.182]);
      c = smax(c, 0.072 - y, 0.010);
      for (const q of [-0.050, -0.027, -0.004, 0.019]) c += ss(0.0055, 0.0, abs(z - q)) * 0.0050;
      c += (0.5 + 0.5 * Math.sin(z * 520) * Math.sin(sq(x * x + (y - 0.1) ** 2 * 0.4) * 300 + y * 260)) * 0.0010 * ss(0.02, 0.04, abs(z + 0.016));
      d = mx(-1e3, Math.min(d, c));
      return smin(d, ell(x, y, z, [0, 0.150, 0.178], [0.022, 0.012, 0.036]), 0.004); // escudo da testa
    },
    coat: ([x, y, z], n) => {
      const sh = srgb(0x8d7551), dk = srgb(0x3d2f20), skin = srgb(0xa98672);
      const casca = ell(abs(x), y, z, [0, 0.098, -0.016], [0.093, 0.128, 0.182]) > -0.006 && y > 0.070 && z < 0.15;
      if (!casca) return mc(skin, dk, ss(0.0, 0.6, gnoise3(x * 60, y * 60, z * 60)) * 0.5);
      let c = mc(sh, srgb(0xb79c70), ss(0.1, 0.8, gnoise3(x * 30, y * 30, z * 30) + 0.3) * 0.5);
      for (const q of [-0.050, -0.027, -0.004, 0.019]) c = mc(c, dk, ss(0.0060, 0.0012, abs(z - q)) * 0.85);
      c = mc(c, dk, ss(0.35, 0.0, 0.5 + 0.5 * Math.sin(z * 520) * Math.sin(sq(x * x + (y - 0.1) ** 2 * 0.4) * 300 + y * 260)) * 0.35);
      return mc(c, dk, ss(0.085, 0.072, y) * 0.5 + ss(0.2, -0.4, n[1]) * 0.2);
    },
    pele: () => [L.SCALE, 0.72],
    ossos: [{ n: 'bola', p: '', at: [0, 0.112, 0], to: [0, 0.16, 0], r: 0.1 }],
    pronto: (M) => {
      const R = 0.108, C = [0, 0.112, 0], cor = ([x, y, z]) => {
        const a = Math.atan2(y - C[1], z), dk = srgb(0x3d2f20), u = ((a + 6.2832) % 0.42) / 0.42;
        let c = mc(srgb(0x8d7551), srgb(0xb79c70), ss(0.1, 0.8, gnoise3(x * 30, y * 30, z * 30) + 0.3) * 0.5);
        c = mc(c, dk, ss(0.10, 0.02, Math.min(u, 1 - u)) * 0.85);
        c = mc(c, srgb(0xa98672), ss(0.010, 0.0, ell(abs(x), y, z, [0.018, 0.075, 0.100], [0.020, 0.036, 0.024])) * 0.7);
        return [c, L.SCALE, 0.72];
      };
      const f = (X, y, z) => {
        const x = abs(X), a = Math.atan2(y - C[1], z), u = ((a + 6.2832) % 0.42) / 0.42;
        let d = ell(x, y, z, C, [R * 0.96, R, R]);
        d += ss(0.12, 0.0, Math.min(u, 1 - u)) * 0.0045 * ss(0.09, 0.05, x);
        // Cabeça e cauda fecham lado a lado, como um trinco
        return smin(d, mx(ell(x, y, z, [0, 0.080, 0.082], [0.034, 0.046, 0.034]), -1), 0.006);
      };
      M.sdf({ f, bb: [-0.125, -0.005, -0.125, 0.125, 0.235, 0.135], h: 0.0052, tris: [620, 200], bones: ['bola'], uv: 9, keepColor: true, soft: true, err: 0.03, paint: cor, name: 'bola' });
    },
  },
  // Cervo-violeta: pelo de lua, galhada de cristal que acende à noite
  cervo: escala(F.veado, 1.22, (o) => ({
    shag: [40, 0.0035], iris: srgb(0xb58cff), glow: 3.0, neck: o.neck.map(([p, r], i) => [p, r * [1.18, 1.16, 1.05][i]]), bb: undefined, earIn: srgb(0xb7a2c4),
    coat: ([x, y, z], n) => {
      const X = abs(x), base = srgb(0xa9a0b8), dk = srgb(0x4a4058), pale = srgb(0xece6f4), vio = srgb(0x8a5fd0);
      let c = mc(base, dk, ss(0.35, 0.95, n[1]) * 0.45);
      c = mc(c, pale, ss(-0.15, -0.75, n[1]) * 0.85);
      c = mc(c, dk, ss(0.62, 0.20, y) * 0.75);
      // Juba clara no peito e pescoço
      if (z > 0.26 && y < 1.36) c = mc(c, pale, ss(0.25, -0.35, n[1]) * ss(0.30, 0.42, z) * 0.7);
      // Constelação de pintas violeta no lombo
      const s = Math.sin(z * 34 + X * 9) * Math.sin(y * 41 + z * 13) * Math.sin(X * 37 + 1.7);
      if (z < 0.36 && y > 0.86) c = mc(c, vio, ss(0.42, 0.62, s) * 0.95);
      if (z > 0.72) c = mc(c, srgb(0x241b30), ss(0.018, 0.004, sph(X, y, z, [0, 1.420, 0.971], 0.016)));
      return c;
    },
    pele: ([x, y, z]) => {
      const X = abs(x), s = Math.sin(z * 34 + X * 9) * Math.sin(y * 41 + z * 13) * Math.sin(X * 37 + 1.7);
      return z < 0.36 && y > 0.86 && s > 0.44 ? [L.FUR, 0.8, 0, 1.4] : [L.FUR, 1.05];
    },
    horns: () => {
      const g = new Geo(), A = srgb(0x9a6cff), B = srgb(0x5c3aa8);
      for (const s of [1, -1]) {
        const main = (t) => [s * (0.030 + Math.sin(t * 2.2) * 0.230), 1.565 + t * 0.52, 0.668 - Math.sin(t * 2.6) * 0.150 + t * t * 0.10];
        g.set(B, L.CRYSTAL, 0.25, 0, 0.55).tube(crv(9, main), (t) => mix(0.0190, 0.0070, t), 6, { us: 2, vs: 4, cap1: true });
        for (const [t, dx, dy, dz, l, w] of [[0.10, 0.20, 0.40, 0.90, 0.19, 0.013], [0.32, 0.55, 0.60, 0.50, 0.17, 0.012], [0.52, 0.30, 0.85, 0.65, 0.22, 0.013], [0.74, -0.20, 0.95, 0.35, 0.19, 0.012], [0.98, 0.25, 0.95, -0.10, 0.16, 0.012]]) {
          const b = main(t), d = norm([dx * s, dy, dz]);
          // Pontas facetadas: cristais de verdade, mais claros na ponta
          g.set(A, L.CRYSTAL, 0.15, 0, 1.5).tube(crv(4, (u) => [b[0] + d[0] * l * u, b[1] + d[1] * l * u, b[2] + d[2] * l * u]), (u) => (u < 0.6 ? mix(w, w * 1.15, u / 0.6) : mix(w * 1.15, 0.0012, (u - 0.6) / 0.4)), 5, { us: 1, vs: 1, cap1: true, flat: true });
        }
      }
      return g;
    },
  })),
});
void cl;
