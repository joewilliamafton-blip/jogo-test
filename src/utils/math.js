// Funções de movimento e interpolação usadas por câmera, animação e IA.
export { clamp, lerp, smoothstep } from './noise.js';
export const TAU = Math.PI * 2;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const turnTo = (a, b, max) => {
  const d = angDiff(a, b);
  return Math.abs(d) <= max ? b : a + Math.sign(d) * max;
};
export const approach = (a, b, s) => (a < b ? Math.min(b, a + s) : Math.max(b, a - s));
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (l) => l[(Math.random() * l.length) | 0];
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
// Tempo no formato 07:35
export const clock = (h) => {
  const m = Math.floor(h * 60 + 1e-6);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
// Leitura de dados salvos: número finito dentro dos limites (ou o padrão) e lista só com o que serve
export const num = (v, d = 0, a = -Infinity, b = Infinity) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const list = (l, ok = () => true) => (Array.isArray(l) ? l.filter((q) => q !== null && q !== undefined && ok(q)) : []);
