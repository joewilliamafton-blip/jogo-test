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
// Leitura de dados salvos: número finito dentro dos limites (ou o padrão) e lista só com o que serve
export const num = (v, d = 0, a = -Infinity, b = Infinity) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const list = (l, ok = () => true) => (Array.isArray(l) ? l.filter((q) => q !== null && q !== undefined && ok(q)) : []);
// Plural simples do primeiro nome e do adjetivo que o segue: "galho grosso" vira "galhos grossos", "lingote de ferro" vira "lingotes de ferro"
const uns = (p) => (/ão$/.test(p) ? p.slice(0, -2) + 'ões' : /[aeiouáéíóúê]$/.test(p) ? p + 's' : /al$/.test(p) ? p.slice(0, -1) + 'is' : /el$/.test(p) ? p.slice(0, -2) + 'éis' : /m$/.test(p) ? p.slice(0, -1) + 'ns' : /[rz]$/.test(p) ? p + 'es' : p);
export const plural = (nome, n) => {
  if (n < 2) return nome;
  const w = nome.split(' '), k = w.findIndex((p) => /^(de|do|da|com|em|para)$/.test(p));
  return w.map((p, i) => (k < 0 || i < k ? uns(p) : p)).join(' ');
};
