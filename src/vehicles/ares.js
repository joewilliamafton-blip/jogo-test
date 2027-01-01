// O ar em volta da ilha: vento que cresce com a altura, sobe na encosta que ele encontra e desce atrás do morro, e as correntes quentes do dia.
import { U } from '../render/uniforms.js';
import { clamp, lerp } from '../utils/math.js';
import { smoothstep } from '../utils/noise.js';
import { BIOME as B } from '../world/world-data.js';
import { vento } from './vela.js';

const MALHA = 250, FORCA = { [B.DESERT]: 2.7, [B.VOLCANO]: 3.1, [B.RED]: 2.7, [B.MEADOW]: 2.0, [B.BEACH]: 1.5, [B.CRYSTAL]: 1.5, [B.JUNGLE]: 1.0, [B.DARK]: 0.9, [B.SNOW]: 0.6 };
const sorte = (i, j, k) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const guardadas = new Map();
// Coluna de ar quente de cada quadrado do mapa: sempre no mesmo lugar, para dar para aprender onde ficam
function coluna(g, i, j) {
  const id = i * 1000 + j;
  let c = guardadas.get(id);
  if (!c) {
    const x = (i + 0.2 + 0.6 * sorte(i, j, 1)) * MALHA, z = (j + 0.2 + 0.6 * sorte(i, j, 2)) * MALHA, w = g.world, y = w.heightAt(x, z);
    c = { x, z, y, r: 26 + 16 * sorte(i, j, 3), f: Math.hypot(x, z) > 940 || y < 0.6 || w.waterLevel(x, z) > y ? 0 : (FORCA[w.biomeAt(x, z)] || 0) * (0.8 + 0.4 * sorte(i, j, 4)) };
    guardadas.set(id, c);
  }
  return c;
}
// Quanto o sol esquenta o chão agora, de 0 a 1
export function sol(g) {
  const h = g.time.h, W = g.weather;
  return smoothstep(7.5, 11, h) * (1 - smoothstep(16, 18.6, h)) * (1 - clamp((W.rain || 0) * 2.2)) * (1 - 0.7 * clamp(W.sky.over || 0)) * (1 - 0.5 * clamp(W.wetness || 0));
}
// Coluna mais perto, dentro de r metros: { x, z, y, r, f } ou null
export function termica(g, x, z, r = 1e9) {
  const i = Math.floor(x / MALHA), j = Math.floor(z / MALHA);
  let b = null, d = r;
  for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) {
    const t = coluna(g, a, c), e = t.f ? Math.hypot(t.x - x, t.z - z) : 1e9;
    if (e < d) {
      d = e;
      b = t;
    }
  }
  return b;
}
// Velocidade do ar num ponto, em m/s: x e z do vento, y do ar que sobe ou desce
export function ares(g, x, y, z, out) {
  const w = g.world, chao = Math.max(w.heightAt(x, z), 0), h = Math.max(0, y - chao);
  vento(g, x, z, out);
  const k = lerp(0.45, 0.74, smoothstep(0, 60, h)), ux = out.x * k, uz = out.z * k;
  // Encosta: o ar acompanha o relevo que está debaixo e um pouco adiante
  const s = Math.hypot(ux, uz) || 1, X = x + (ux / s) * 14, Z = z + (uz / s) * 14, D = 14, sobe = (ux * (w.heightAt(X + D, Z) - w.heightAt(X - D, Z)) + uz * (w.heightAt(X, Z + D) - w.heightAt(X, Z - D))) / (2 * D);
  let v = clamp(sobe > 0 ? sobe * 0.95 : sobe * 0.42, -1.3, 4.2) * Math.exp(-h / 75) * smoothstep(0, 5, h);
  const T = termica(g, x, z, 130), q = T ? T.f * sol(g) : 0;
  if (q > 0.05) {
    // Miolo que sobe e, em volta, um anel que desce; some perto do chão e lá no alto
    const d = Math.hypot(x - T.x, z - T.z) / T.r, a = y - T.y;
    v += q * (Math.exp(-d * d) - 0.16 * Math.exp(-((d - 1.9) ** 2) * 2.2)) * smoothstep(4, 38, a) * (1 - smoothstep(190, 300, a));
  }
  // Fora da ilha o vento vira e traz de volta
  const R = Math.hypot(x, z), f = clamp((R - 955) / 40) * 15;
  out.x = ux - (x / (R || 1)) * f;
  out.z = uz - (z / (R || 1)) * f;
  out.y = v;
  return out;
}
// O vento do balão: muda de rumo conforme a altura, para dar para escolher para onde ir. h: altura do chão
export function ventoAlto(g, x, z, h, out) {
  const w = U.uWind.value, s0 = 1.5 + 5.6 * clamp((g.weather.wind || 0) / 0.62, 0, 1.6), a = Math.atan2(w.x, w.y) + GIRO(h), s = s0 * lerp(0.35, 1.15, smoothstep(0, 90, h)), R = Math.hypot(x, z), f = clamp((R - 955) / 40) * 15;
  return out.set(Math.sin(a) * s - (x / (R || 1)) * f, 0, Math.cos(a) * s - (z / (R || 1)) * f);
}
// Quanto o vento de cada altura gira em relação ao do chão, em radianos
export const GIRO = (h) => -1.35 * smoothstep(6, 34, h) + 4.1 * smoothstep(34, 150, h);
