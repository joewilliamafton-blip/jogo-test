// Asa delta de bambu e pano: o planador inteiro, aberto e dobrado, e a asa que o ultraleve também usa.
import { Geo } from '../utils/geo.js';
import { L, COR, FIBRA, CLARA, TAU, HALF, srgb, mix, cl, ss, cx, barra, tubo, eixo, amarra, corda, vara, junta, rolo } from './kit.js';

const PANO = [srgb(0xd2c096), srgb(0xbd9e68), srgb(0xdcd0ae), srgb(0xab8a58), srgb(0xc7b283)], RUBRO = srgb(0x9c3a2a), ANIL = srgb(0x3d5f73);

// ---- Asa delta ----
// B: meia envergadura; nariz, raiz e ponta: frente e cordas da asa; flecha: quanto a borda recua por metro; inc: quanto a asa aponta para cima
export const PLAN = { H: 1.70, inc: 0.16, B: 4.8, nariz: 1.40, raiz: 3.05, ponta: 0.85, flecha: 0.52, bojo: 0.27, trava: 2.75, rabo: -1.95, mastro: 0.92, barra: [0.70, 0.022, 0.22], pega: 0.30, apoio: -1.62 };
// Ponto da asa (no plano dela) levado para o referencial do veículo
export const naAsa = (A, p) => {
  const c = Math.cos(A.inc), s = Math.sin(A.inc);
  return [p[0], A.H + p[1] * c + p[2] * s, p[2] * c - p[1] * s];
};
const borda = (A, x) => A.nariz - Math.abs(x) * A.flecha;
// Pano: u do meio à ponta, w da borda da frente à de trás
export function pontoDoPano(A, u, w, s) {
  const x = u * A.B, c = mix(A.raiz, A.ponta, u ** 0.9), z = borda(A, x) - w * c * (1 - 0.035 * Math.abs(Math.sin(u * TAU * 3)) * ss(0.7, 1, w));
  return [s * x, A.bojo * Math.sin(Math.PI * u ** 0.86) * (0.22 + 0.78 * w ** 0.8) + 0.045 * c * Math.sin(Math.PI * w ** 0.65) + 0.10 * u * u * w + 0.012, z];
}
export function asaDelta(A, o = {}) {
  const g = new Geo(), n = 6, alum = o.alum, viga = (a, b, r, k = {}) => (alum ? barra(g.set(alum, L.BRUSHED, 0.45, 0.85), a, b, r, { seg: 10 }) : vara(g, a, b, r, { no: 0.42, seg: 8, ...k }));
  g.push(0, A.H, 0, -A.inc, 0, 0);
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      for (let j = 0; j < 2; j++) {
        const w0 = j ? 0.46 + 0.1 * ((i * 7) % 3) * 0.33 : 0, w1 = j ? 1 : 0.46 + 0.1 * ((i * 7) % 3) * 0.33, c = o.cor ? o.cor(i, j) : i === 4 ? RUBRO : PANO[(i * 2 + j * 3 + (s > 0 ? 1 : 0)) % PANO.length], rota = o.rasga?.(i, j, s);
        g.set(c, o.layer ?? L.CANVAS, o.rug ?? 1).sheet(rota ? 9 : 4, 5, (a, b) => {
          // Pano rasgado: sobra só a parte presa na costura, com a beira em farrapos
          const u = mix(u0, u1, s > 0 ? a : 1 - a), w = mix(w0, rota ? mix(w0, w1, 0.10 + 0.42 * Math.abs(Math.sin(a * 23 + i * 3.1)) + 0.45 * (2 * a - 1) ** 6) : w1, b), p = pontoDoPano(A, u, w, s);
          if (rota) p[1] -= 0.10 * b * b * (0.4 + 0.6 * Math.sin(Math.PI * a));
          // Entre as talas o pano infla um pouco mais
          p[1] += 0.022 * Math.sin(Math.PI * a) * (0.3 + 0.7 * w);
          return p;
        }, { two: true, rect: [u0 * A.B * 3.2, w0 * A.raiz * 3.2, u1 * A.B * 3.2, w1 * A.raiz * 3.2], ao: (a) => 0.80 + 0.20 * Math.sin(Math.PI * a) ** 0.5 });
      }
      // Tala que dá forma ao pano, por baixo dele
      if (i) {
        const P = Array.from({ length: 9 }, (_, k) => {
          const p = pontoDoPano(A, u0, 0.01 + (k / 8) * 0.985, s);
          p[1] -= 0.011;
          return p;
        });
        alum ? g.set(alum, L.BRUSHED, 0.5, 0.8).tube(P, 0.006, 5, { cap0: true, cap1: true }) : g.set(COR.bambu, L.BAMBOO, 0.75).tube(P, (t) => 0.0115 * (1 - 0.3 * t), 5, { cap0: true, cap1: true, us: 0.4, vs: 1.6 });
      }
    }
    // Borda da frente, com o pano enrolado nela
    viga([s * 0.03, -0.012, A.nariz + 0.01], [s * (A.B + 0.04), 0.012, borda(A, A.B) - 0.01], alum ? 0.026 : 0.030, { fina: 0.72, cor: COR.bambu.map((v) => v * 0.94) });
    g.set(o.cor ? o.cor(0, 0) : PANO[2], o.layer ?? L.CANVAS, 1).tube(Array.from({ length: 13 }, (_, i) => {
      const x = mix(0.16, A.B - 0.05, i / 12);
      return [s * x, 0.006, borda(A, x) - 0.012];
    }), (t) => (alum ? 0.036 : 0.042) * (1 - 0.22 * t), 8, { us: 0.8, vs: 3.2, cap0: true, cap1: true });
    // Bainha de corda na borda de trás
    if (!alum) g.set(COR.corda, L.ROPE, 1);
    else g.set(srgb(0x33363a), L.CLOTH, 1);
    g.tube(Array.from({ length: 25 }, (_, i) => pontoDoPano(A, i / 24, 1, s)), 0.0065, 5, { us: 0.5, vs: 7 });
    // Remendo costurado
    if (!alum) g.set(s > 0 ? ANIL : srgb(0x7d7a58), L.CLOTH, 1).sheet(4, 4, (a, b) => {
      const u = (s > 0 ? 0.36 : 0.20) + (s > 0 ? a : 1 - a) * 0.085, w = 0.56 + b * 0.16, p = pontoDoPano(A, u, w, s);
      p[1] += 0.026;
      return p;
    }, { two: true, rect: [0, 0, 1, 1] });
  }
  // Quilha e travessa
  viga([0, -0.018, A.nariz + 0.05], [0, -0.018, A.rabo], alum ? 0.028 : 0.034, { cor: COR.bambu.map((v) => v * 0.9) });
  const tz = borda(A, A.trava);
  for (const s of [1, -1]) viga([0, -0.055, tz + 0.02], [s * (A.trava + 0.05), -0.045, tz + 0.01], alum ? 0.026 : 0.029);
  if (!alum) {
    for (const s of [1, -1]) {
      amarra(g, s * A.trava, -0.022, tz, 0.052, { n: 4, rx: HALF, rz: s * 0.48 });
      amarra(g, s * A.trava, -0.022, tz, 0.052, { n: 4, rz: HALF });
      amarra(g, s * 0.055, -0.008, A.nariz - 0.03, 0.046, { n: 4, rx: HALF, rz: s * 1.0 });
      amarra(g, s * (A.B - 0.04), 0.012, borda(A, A.B) + 0.01, 0.036, { n: 3, rx: HALF, rz: s * 1.05 });
    }
    amarra(g, 0, -0.036, tz + 0.02, 0.066, { n: 5, rx: HALF });
    amarra(g, 0, -0.018, A.nariz - 0.02, 0.060, { n: 5, rx: HALF });
  }
  // Mastro de cima, de onde descem as cordas que seguram a asa pousada
  const M = [0, A.mastro, tz + 0.03];
  if (A.mastro) {
    viga([0, 0, tz + 0.03], M, alum ? 0.016 : 0.018);
    if (!alum) amarra(g, 0, A.mastro - 0.03, tz + 0.03, 0.026, { n: 3 });
    for (const q of [[A.trava, 0.02, tz], [-A.trava, 0.02, tz], [0, 0.02, A.nariz], [0, 0.0, A.rabo + 0.06]]) corda(g, [M[0], M[1] - 0.03, M[2]], q, alum ? 0.0022 : 0.0048, 0, { n: 2, seg: 4, cor: alum });
  }
  return g.pop();
}
// Triângulo de comando com as cordas de baixo
export function triangulo(g, A, o = {}) {
  const [bx, by, bz] = A.barra, topo = [0, A.H - 0.045, 0.03], alum = o.alum, viga = (a, b, r) => (alum ? barra(g.set(alum, L.BRUSHED, 0.45, 0.85), a, b, r, { seg: 10 }) : vara(g, a, b, r, { no: 0.36, seg: 8 }));
  for (const s of [1, -1]) {
    viga([s * 0.03, topo[1], topo[2]], [s * bx, by, bz], alum ? 0.017 : 0.0215);
    // Cordas que seguram a asa em voo: travessa, nariz e rabo
    const tz = borda(A, A.trava);
    for (const q of [[s * A.trava, -0.06, tz], [s * 0.03, -0.04, A.nariz - 0.02], [s * 0.02, -0.03, A.rabo + 0.08]]) corda(g, [s * bx, by + 0.012, bz], naAsa(A, q), alum ? 0.0024 : 0.0052, 0, { n: 2, seg: 4, cor: alum });
    if (!alum) {
      amarra(g, s * bx, by + 0.012, bz, 0.034, { n: 4, rz: s * 0.4 });
      // Sapata de madeira que assenta no chão
      g.set(COR.escura, L.GRAIN, 1);
      cx(g, s * (bx + 0.004), by - 0.006, bz + 0.02, 0.050, 0.032, 0.20, { bevel: 0.010, us: 2 });
    }
  }
  viga([-bx - 0.03, by + 0.004, bz], [bx + 0.03, by + 0.004, bz], alum ? 0.016 : 0.0195);
  if (!alum) amarra(g, 0, topo[1] + 0.02, topo[2], 0.056, { n: 6, rx: 0.2 });
  // Empunhaduras de couro
  for (const s of [1, -1]) {
    g.set(o.punho || COR.couro, L.LEATHER, 1);
    eixo(g, s * A.pega, by + 0.004, bz, alum ? 0.019 : 0.0235, 0.17, 10, { us: 1.6, vs: 5 });
    if (!alum) {
      g.set(FIBRA, L.ROPE, 1);
      for (const k of [-1, 1]) eixo(g, s * A.pega + k * 0.086, by + 0.004, bz, 0.0255, 0.012, 10);
    }
  }
  return g;
}
export function planadorCorpo() {
  const g = asaDelta(PLAN);
  triangulo(g, PLAN);
  // Tira de pano no nariz, que mostra o vento
  g.set(RUBRO, L.CLOTH, 1).sheet(6, 1, (u, v) => naAsa(PLAN, [Math.sin(u * 7) * 0.02 * u, -0.05 - u * 0.12, PLAN.nariz + 0.02 - u * 0.36 + (v - 0.5) * 0.045]), { two: true, rect: [0, 0, 2, 0.3] });
  // Alça de corda por onde a pessoa se pendura
  g.set(COR.couro, L.LEATHER, 1);
  tubo(g, [[-0.045, PLAN.H - 0.10, -0.02], [-0.05, PLAN.H + 0.01, -0.02], [0, PLAN.H + 0.035, -0.02], [0.05, PLAN.H + 0.01, -0.02], [0.045, PLAN.H - 0.10, -0.02]], 0.010, { n: 12, seg: 6, flat: 0.45 });
  return g;
}
// Forquilha que segura o rabo da asa quando ela está no chão. Origem na quilha, pé para baixo
export function planadorPe() {
  const g = new Geo(), y = -(naAsa(PLAN, [0, -0.04, PLAN.apoio])[1] - 0.02);
  vara(g, [0, 0.02, 0], [0, y, 0], 0.017, { no: 0.3, seg: 7 });
  for (const s of [1, -1]) barra(g.set(COR.bambu, L.BAMBOO, 0.8), [0, -0.06, 0], [s * 0.05, 0.035, 0], 0.010, { seg: 6 });
  amarra(g, 0, -0.05, 0, 0.024, { n: 3 });
  g.set(COR.escura, L.GRAIN, 1);
  cx(g, 0, y + 0.012, 0, 0.12, 0.024, 0.07, { bevel: 0.008, us: 2 });
  return g;
}
// Desmontado: varas e pano enrolados num fardo só, amarrado com corda. Em pé, com o meio na origem
export function planadorDobrado() {
  const g = new Geo(), H = 1.18;
  for (const [x, z, r, k] of [[0.052, 0.02, 0.030, 1], [-0.050, 0.03, 0.030, 0.97], [0.0, -0.055, 0.034, 0.93], [0.02, 0.070, 0.026, 0.9], [-0.03, -0.01, 0.024, 1.03]]) vara(g, [x, -H * k, z], [x * 0.9, H * k, z * 0.9], r, { no: 0.36, seg: 7 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    g.set([PANO[0], RUBRO, PANO[3]][i], L.CANVAS, 1).tube(Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      return [Math.cos(a) * 0.062 + Math.sin(k * 1.9 + i) * 0.010, mix(-H * 0.86, H * 0.86, t), Math.sin(a) * 0.062 + Math.cos(k * 1.3 + i) * 0.010];
    }), (t, b) => (0.064 + 0.010 * Math.sin(b * 3 + t * 9 + i)) * (0.55 + 0.45 * Math.sin(Math.PI * cl(t * 1.04 - 0.02)) ** 0.4), 9, { cap0: true, cap1: true, us: 1.4, vs: 3.2 });
  }
  for (const y of [-0.84, -0.42, 0, 0.42, 0.84]) amarra(g, 0, y * H, 0, y ? 0.128 : 0.136, { n: 3, e: 0.008 });
  return g;
}
export { PANO, RUBRO, ANIL, CLARA, rolo, junta };
