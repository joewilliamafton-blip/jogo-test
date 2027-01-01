// Marcas no relevo fino feitas pela história: o avião cavou a praia antes de parar.
import { N, HALF } from './world-data.js';
import { gnoise2, smoothstep, clamp } from '../utils/noise.js';

// pts: caminho [x, z]; w: meia-largura; d: profundidade; b: altura do monte lateral; end: monte empurrado no fim
const SCARS = [
  { pts: [[-66, 392], [-73, 376], [-79, 360], [-81.2, 350], [-80.4, 340.4], [-78.6, 329.6]], w: 1.55, d: 0.50, b: 0.45, end: [0.25, 2.6] },
  { pts: [[-79.5, 331], [-83, 328], [-86.4, 326], [-87.06, 322.35], [-87.9, 314]], w: 1.5, d: 0.45, b: 0.42, end: [0.6, 2.6] },
  { pts: [[-80, 392], [-85, 378], [-90.4, 365.2], [-94.5, 356], [-96.5, 351.5]], w: 1.5, d: 0.50, b: 0.45, end: [0.3, 2.6] },
  { pts: [[-60, 352], [-66, 338], [-69.5, 325]], w: 1.1, d: 0.34, b: 0.30, end: [0.5, 1.9] }, // motor que rolou sozinho
];
export function applyScars(world) {
  const H = world.h;
  for (const s of SCARS) {
    const p = s.pts, L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const T = L[L.length - 1], pad = 8, xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    const x0 = Math.floor(Math.min(...xs) - pad + HALF), x1 = Math.ceil(Math.max(...xs) + pad + HALF), z0 = Math.floor(Math.min(...zs) - pad + HALF), z1 = Math.ceil(Math.max(...zs) + pad + HALF);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const x = i + 0.5 - HALF, z = j + 0.5 - HALF;
      let d = 1e9, t = 0, side = 1;
      for (let q = 0; q < p.length - 1; q++) {
        const [ax, az] = p[q], ex = p[q + 1][0] - ax, ez = p[q + 1][1] - az, u = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)), D = Math.hypot(x - ax - ex * u, z - az - ez * u);
        if (D < d) {
          d = D;
          t = L[q] + u * (L[q + 1] - L[q]);
          side = (x - ax) * ez - (z - az) * ex > 0 ? 1 : -1;
        }
      }
      const n = gnoise2(x * 0.22, z * 0.22, 61), m = gnoise2(x * 0.7, z * 0.7, 62), k = smoothstep(0, T * 0.35, t), w = s.w * (1 + 0.16 * n);
      let h = 0;
      if (d < w) h = -s.d * k * (1 - (d / w) ** 2) ** 0.8;
      h += s.b * k * (0.75 + 0.55 * m + 0.25 * side * n) * Math.exp(-(((d - w - 0.75) / 0.85) ** 2));
      const e = p[p.length - 1], b = p[p.length - 2], fl = Math.hypot(e[0] - b[0], e[1] - b[1]), fx = (e[0] - b[0]) / fl, fz = (e[1] - b[1]) / fl;
      const r = Math.hypot(x - e[0] - fx * 1.6, z - e[1] - fz * 1.6);
      h += s.end[0] * (0.8 + 0.4 * m) * Math.exp(-((r / s.end[1]) ** 2) * 1.6) * smoothstep(-1.5, 1.2, (x - e[0]) * fx + (z - e[1]) * fz);
      H[j * N + i] += h;
    }
  }
}
