// Base da síntese de som: ruído, filtros, corpos ressonantes, bolhas, grãos, voz por formantes, laços e medição de volume.
// Tudo é calculado em 48 kHz e em vírgula flutuante; a ferramenta tools/bake-sounds.mjs mede, codifica e empacota.
export const SR = 48000, TAU = Math.PI * 2;
export const N = (t) => Math.max(1, Math.round(t * SR));
export const buf = (t) => new Float64Array(N(t));
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const db = (d) => 10 ** (d / 20);

// Sorteio com semente: o mesmo nome gera sempre o mesmo som
export class Rng {
  constructor(s) {
    if (typeof s === 'string') {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      s = h >>> 0;
    }
    this.s = s || 1;
  }
  n() {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  r(a, b) {
    return a + (b - a) * this.n();
  }
  // Sorteio em escala logarítmica, bom para frequências e tamanhos
  l(a, b) {
    return a * (b / a) ** this.n();
  }
  g() {
    return Math.sqrt(-2 * Math.log(1 - this.n())) * Math.cos(TAU * this.n());
  }
  exp(m) {
    return -Math.log(1 - this.n()) * m;
  }
  pick(l) {
    return l[(this.n() * l.length) | 0];
  }
  s1() {
    return this.n() < 0.5 ? -1 : 1;
  }
}

// ---- Ruídos ----
export function white(n, r) {
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = r.n() * 2 - 1;
  return x;
}
export function pink(n, r) {
  const x = new Float64Array(n);
  let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0;
  for (let i = -4000; i < n; i++) {
    const w = r.n() * 2 - 1;
    a = 0.99886 * a + w * 0.0555179;
    b = 0.99332 * b + w * 0.0750759;
    c = 0.969 * c + w * 0.153852;
    d = 0.8665 * d + w * 0.3104856;
    e = 0.55 * e + w * 0.5329522;
    f = -0.7616 * f - w * 0.016898;
    if (i >= 0) x[i] = (a + b + c + d + e + f + g + w * 0.5362) * 0.13;
    g = w * 0.115926;
  }
  return x;
}
export function brown(n, r) {
  const x = new Float64Array(n);
  let a = 0;
  for (let i = -9000; i < n; i++) {
    a = a * 0.9985 + (r.n() * 2 - 1) * 0.055;
    if (i >= 0) x[i] = a;
  }
  return x;
}
// Curva aleatória suave entre 0 e 1 (hz = mudanças por segundo). loop: fecha em si mesma
export function drift(n, hz, r, loop) {
  const k = Math.max(4, Math.round((n / SR) * hz) + (loop ? 0 : 3)), v = Array.from({ length: k + 3 }, () => r.n()), x = new Float64Array(n);
  if (loop) for (let i = 0; i < 3; i++) v[k + i] = v[i];
  const s = loop ? k / n : hz / SR;
  for (let i = 0; i < n; i++) {
    const u = Math.min(i * s, k), a = Math.floor(u), t = u - a, p0 = v[a === 0 ? (loop ? k - 1 : 0) : a - 1], p1 = v[a], p2 = v[a + 1] ?? p1, p3 = v[a + 2] ?? p2;
    x[i] = clamp(p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))));
  }
  return x;
}

// ---- Filtros ----
// Biquad clássico; aplica no próprio vetor
export function bq(x, type, f, q = 0.707, g = 0) {
  const w = (TAU * Math.min(f, SR * 0.49)) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (g / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') [b0, b1, b2, a0, a1, a2] = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === 'hp') [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  else if (type === 'bp') [b0, b1, b2, a0, a1, a2] = [al, 0, -al, 1 + al, -2 * c, 1 - al];
  else if (type === 'pk') [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
  else {
    const k = 2 * Math.sqrt(A) * al, m = type === 'ls' ? 1 : -1;
    b0 = A * (A + 1 - m * (A - 1) * c + k);
    b1 = 2 * m * A * (A - 1 - m * (A + 1) * c);
    b2 = A * (A + 1 - m * (A - 1) * c - k);
    a0 = A + 1 + m * (A - 1) * c + k;
    a1 = -2 * m * (A - 1 + m * (A + 1) * c);
    a2 = A + 1 + m * (A - 1) * c - k;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
  return x;
}
export const lp = (x, f, q) => bq(x, 'lp', f, q);
export const hp = (x, f, q) => bq(x, 'hp', f, q);
export const bp = (x, f, q) => bq(x, 'bp', f, q);
// Faixa de verdade: corta dos dois lados
export const band = (x, a, b, o = 1) => {
  for (let i = 0; i < o; i++) lp(hp(x, a), b);
  return x;
};
// Filtro de estado variável: frequência (e ressonância) mudam no tempo. f e q podem ser números, vetores ou funções do tempo
export function svf(x, f, q = 1, mode = 'bp') {
  const F = typeof f === 'function' ? f : ArrayBuffer.isView(f) ? (t, i) => f[i] : () => f, Q = typeof q === 'function' ? q : () => q;
  let a = 0, b = 0, g = 0, k = 1, h = 1;
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) {
    if (!(i & 7)) {
      const t = i / SR;
      g = Math.tan((Math.PI * clamp(F(t, i), 8, SR * 0.46)) / SR);
      k = 1 / Q(t, i);
      h = 1 / (1 + g * (g + k));
    }
    const v3 = x[i] - b, v1 = h * (a + g * v3), v2 = b + g * v1;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    out[i] = mode === 'bp' ? v1 * k : mode === 'lp' ? v2 : x[i] - k * v1 - v2;
  }
  return out;
}

// ---- Envelopes e mistura ----
// Pontos [tempo, valor, curva]: curva 0 = reta, >0 arranca devagar, <0 arranca depressa
export function env(pts) {
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) {
      const [t0, v0] = pts[i - 1], [t1, v1, c = 0] = pts[i], u = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (c ? (Math.exp(c * u) - 1) / (Math.exp(c) - 1) : u);
    }
    return pts.at(-1)[1];
  };
}
export function shape(x, e) {
  const f = Array.isArray(e) ? env(e) : e;
  for (let i = 0; i < x.length; i++) x[i] *= f(i / SR, i);
  return x;
}
export const gain = (x, k) => {
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
};
export function mix(out, x, t = 0, k = 1) {
  const o = Math.round(t * SR), n = Math.min(x.length, out.length - o);
  for (let i = Math.max(0, -o); i < n; i++) out[i + o] += x[i] * k;
  return out;
}
// Mistura em volta: o que passa do fim continua no começo (laços)
export function wrap(out, x, t = 0, k = 1) {
  const L = out.length, o = ((Math.round(t * SR) % L) + L) % L;
  for (let i = 0; i < x.length; i++) out[(i + o) % L] += x[i] * k;
  return out;
}
export const mul = (x, y, a = 0, b = 1) => {
  for (let i = 0; i < x.length; i++) x[i] *= a + b * y[i];
  return x;
};
export const sat = (x, k = 1) => {
  const m = Math.tanh(k);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / m;
  return x;
};
export function peak(x) {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}
export function rms(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}
// Deixa o vetor com valor eficaz (ou pico) unitário para somar camadas em proporção conhecida
export const unit = (x, k = 1) => gain(x, k / (rms(x) || 1));
export const top = (x, k = 1) => gain(x, k / (peak(x) || 1));

// ---- Corpos ressonantes ----
// Modos [frequência, duração (s até 1/e), força, fase?] batidos no instante t
export function modes(out, t, list, k = 1, o = {}) {
  const i0 = Math.round(t * SR), at = o.at ?? 0.0004;
  for (const [f, T, a, ph = 0] of list) {
    if (f > SR * 0.45) continue;
    const n = Math.min(out.length - i0, Math.ceil(T * 7 * SR)), d = Math.exp(-1 / (T * SR)), w = (TAU * f) / SR, bend = o.bend || 0;
    let e = a * k, p = ph;
    for (let i = 0; i < n; i++) {
      const u = i / SR;
      if (i + i0 >= 0) out[i + i0] += e * Math.sin(p) * (u < at ? u / at : 1);
      p += w * (1 + bend * Math.exp(-u / 0.012));
      e *= d;
    }
  }
  return out;
}
// Conjunto de modos inarmônicos sorteado em torno de razões dadas
export function body(r, f0, ratios, T, o = {}) {
  return ratios.map((m, i) => {
    const f = f0 * m * (1 + r.g() * (o.spread ?? 0.03));
    return [f, (T / (1 + (o.damp ?? 0.35) * i)) * r.r(0.8, 1.2), (o.tilt ? m ** -o.tilt : 1) * r.r(0.55, 1), r.n() * TAU];
  });
}
// Muitos modos espalhados entre f0 e f1: corpo de verdade, sem nota definida. damp: agudos morrem antes; tilt: agudos mais fracos
export function dense(r, f0, f1, n, T, o = {}) {
  return Array.from({ length: n }, (_, i) => {
    const q = (f1 / f0) ** ((i + r.n()) / n);
    return [f0 * q, T * q ** -(o.damp ?? 0.7) * r.r(0.7, 1.35), q ** -(o.tilt ?? 0.4) * r.r(0.35, 1) * r.s1()];
  });
}
// Corpo excitado por um estouro de ruído: cada modo é um ressonador de dois polos. exc: duração do contato; tap: estalo inicial
export function strike(out, t, list, k, r, o = {}) {
  const m = N(o.exc ?? 0.003), x = new Float64Array(m), i0 = Math.round(t * SR);
  let e = 0;
  for (let i = 0; i < m; i++) {
    x[i] = (r.n() * 2 - 1) * Math.exp((-3.4 * i) / m) + (i === 0 ? o.tap ?? 1.2 : 0);
    e += x[i] * x[i];
  }
  e = 1 / Math.sqrt(e);
  for (const [f, T, a] of list) {
    if (f > SR * 0.45) continue;
    const R = Math.exp(-1 / (T * SR)), w = (TAU * f) / SR, c = 2 * R * Math.cos(w), d = R * R, g = a * k * e * Math.sin(w), n = Math.min(out.length - i0, m + Math.ceil(T * 7 * SR));
    let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      const y = c * y1 - d * y2 + (i < m ? x[i] : 0);
      y2 = y1;
      y1 = y;
      if (i + i0 >= 0) out[i + i0] += y * g;
    }
  }
  return out;
}
// Chão e troncos em volta devolvem um pouco do som logo depois
export function air(x, r, k = 0.16, T = 0.16, f = 2600) {
  const n = x.length + N(T), out = new Float64Array(n), a = lp(hp(x.slice(), 180), f), b = lp(a.slice(), f * 0.45);
  mix(out, x);
  mix(out, a, r.r(0.0024, 0.0046), k * 1.5);
  for (let i = 0; i < 26; i++) {
    const u = ((i + r.n()) / 26) ** 1.3;
    mix(out, i % 3 ? b : a, 0.007 + u * T * 0.93, r.s1() * k * Math.exp(-u * 3.6) * r.r(0.4, 1));
  }
  return out;
}
// Batida: estouro curtíssimo de ruído filtrado
export function hit(out, t, dur, f, q, k, r, o = {}) {
  const n = N(dur * 6), x = white(n, r);
  bp(x, f, q);
  if (o.hp) hp(x, o.hp);
  const at = o.at ?? 0.0005, m = 1 / Math.sqrt(f / 24000 / q + 0.002) / 6;
  for (let i = 0; i < n; i++) {
    const u = i / SR;
    x[i] *= (u < at ? u / at : Math.exp(-(u - at) / dur)) * m;
  }
  return mix(out, x, t, k);
}
// Sopro: ruído em faixa com subida e queda em curva
export function puff(out, t, dur, a, b, k, r, o = {}) {
  const n = N(dur), x = white(n, r), rise = o.rise ?? 0.3;
  band(x, a, b, o.order || 1);
  unit(x);
  for (let i = 0; i < n; i++) {
    const u = i / n, e = u < rise ? Math.sin((u / rise) * Math.PI * 0.5) ** (o.pow || 2) : Math.cos(((u - rise) / (1 - rise)) * Math.PI * 0.5) ** (o.fall || 2);
    x[i] *= e;
  }
  return mix(out, x, t, k);
}
// Grão: seno curto amortecido
export function ping(out, t, f, T, k, o = {}) {
  const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.ceil(T * 6 * SR));
  let p = o.ph || 0;
  for (let i = Math.max(0, -i0); i < n; i++) {
    const u = i / SR;
    out[i + i0] += k * Math.sin(p) * Math.exp(-u / T) * Math.min(1, u / (o.at || 0.0003));
    p += (TAU * f * (1 + (o.up || 0) * u)) / SR;
  }
}
// Bolha na água (Minnaert): raio em mm, tom sobe quando ela chega à superfície
export function bubble(out, t, mm, k, rise = 0.1, loop) {
  const R = mm / 1000, f0 = 3.26 / R, d = 0.13 / R + 0.0072 * R ** -1.5, n0 = Math.ceil((5.5 / d) * SR), i0 = Math.round(t * SR), L = out.length;
  if (f0 > SR * 0.4) return;
  let p = 0;
  for (let i = 0; i < n0; i++) {
    const j = loop ? (((i + i0) % L) + L) % L : i + i0;
    if (j >= L) break;
    const u = i / SR;
    if (j >= 0) out[j] += k * Math.sin(p) * Math.exp(-d * u) * Math.min(1, u * f0 * 0.6);
    p += (TAU * Math.min(f0 * (1 + rise * d * u), SR * 0.45)) / SR;
  }
}
// Chuva de eventos ao acaso: rate por segundo (número ou função do tempo)
export function poisson(T, rate, r, f) {
  const R = typeof rate === 'function' ? rate : () => rate;
  let t = 0;
  while (t < T) {
    const k = Math.max(0.5, R(t));
    t += r.exp(1 / k);
    if (t < T && R(t) > 0) f(t);
  }
}
// Atrito que agarra e solta (rangidos): pulsos em ritmo variável excitam o corpo
export function creak(out, t, dur, rate, list, k, r, o = {}) {
  const e = new Float64Array(N(dur)), R = typeof rate === 'function' ? rate : () => rate, E = o.env || ((u) => Math.sin(u * Math.PI) ** 0.7);
  let p = 0;
  while (p < dur) {
    const u = p / dur, j = Math.round(p * SR), a = E(u) * r.r(0.5, 1);
    for (let i = 0; i < 26 && j + i < e.length; i++) e[j + i] += a * (r.n() * 2 - 1) * (1 - i / 26) + (i < 3 ? a : 0);
    p += (1 / Math.max(6, R(u))) * Math.max(0.08, 1 + r.g() * (o.jit ?? 0.12)); // nunca volta no tempo
  }
  const y = new Float64Array(e.length);
  // As ressonâncias passeiam um pouco: a peça se deforma enquanto range
  for (const [f0, T, a] of list) for (const m of [1, r.r(1.18, 1.36)]) {
    const f = f0 * m, d = drift(e.length, 7, r), z = svf(e, (t, i) => f * (0.93 + 0.14 * d[i]), Math.max(1, f * T * Math.PI * 0.8));
    for (let i = 0; i < y.length; i++) y[i] += z[i] * a * (m === 1 ? 1 : 0.6);
  }
  return mix(out, top(y), t, k);
}

// ---- Voz e canto ----
// Fonte com pulsos de glote e filtro por formantes móveis.
// f0: função do tempo em Hz; form: [[frequência(t), largura, ganho]…]; rasp: rouquidão grave; air: sopro
export function voice(T, o) {
  const n = N(T), r = o.r, f0 = typeof o.f0 === 'function' ? o.f0 : env(o.f0), A = typeof o.amp === 'function' ? o.amp : env(o.amp), src = new Float64Array(n), nz = pink(n, r);
  const open = o.open ?? 0.6, jit = o.jit ?? 0.012, shim = o.shim ?? 0.08, rasp = o.rasp || 0;
  let ph = 0, jj = 1, ss = 1, sub = 1, last = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (f0(t) * jj) / SR;
    if (ph >= 1) {
      ph -= 1;
      jj = 1 + r.g() * jit;
      ss = 1 + r.g() * shim;
      sub = rasp && r.n() < rasp ? r.r(0.15, 0.6) : 1;
    }
    // Pulso de Rosenberg: abre devagar, fecha de repente
    const g = ph < open * 0.67 ? 0.5 * (1 - Math.cos((Math.PI * ph) / (open * 0.67))) : ph < open ? Math.cos(((ph - open * 0.67) / (open * 0.33)) * Math.PI * 0.5) : 0;
    const s = g * ss * sub, d = s - last;
    last = s;
    src[i] = d * (o.buzz ?? 14) + nz[i] * (o.air ?? 0.15) * (0.35 + 0.65 * g);
  }
  if (o.pre) o.pre(src);
  const out = new Float64Array(n);
  for (const [f, bw, a] of o.form) {
    const F = typeof f === 'function' ? f : Array.isArray(f) ? env(f) : () => f, y = svf(src, F, (t) => F(t) / bw);
    for (let i = 0; i < n; i++) out[i] += y[i] * a;
  }
  for (let i = 0; i < n; i++) out[i] *= A(i / SR);
  return out;
}
// Assobio de ave: seno com trajetória de altura, harmônicos, tremor e aspereza
export function whistle(out, t, T, f, a, o = {}) {
  const n = N(T), i0 = Math.round(t * SR), F = typeof f === 'function' ? f : env(f), A = typeof a === 'function' ? a : env(a), H = o.h || [1], r = o.r;
  let p = 0, z = 0;
  for (let i = 0; i < n && i + i0 < out.length; i++) {
    const u = i / SR, v = u / T;
    let fr = F(v);
    if (o.fm) fr *= 1 + o.fm[1] * Math.sin(TAU * o.fm[0] * u + (o.fm[2] || 0));
    if (o.rough) {
      z = z * 0.985 + (r.n() * 2 - 1) * 0.12;
      fr *= 1 + z * o.rough;
    }
    p += (TAU * fr) / SR;
    let s = 0;
    for (let h = 0; h < H.length; h++) if (fr * (h + 1) < SR * 0.45) s += H[h] * Math.sin(p * (h + 1));
    let e = A(v);
    if (o.am) e *= 1 - o.am[1] * (0.5 + 0.5 * Math.sin(TAU * o.am[0] * u));
    if (i + i0 >= 0) out[i + i0] += s * e * (o.k ?? 1);
  }
  return out;
}

// ---- Espaço ----
// Cauda difusa: vários ecos sorteados que escurecem com o tempo. Para sons que já nascem longe
export function tail(x, T, k, r, o = {}) {
  const n = x.length + N(T), out = new Float64Array(n), c = o.lp ?? 3000, taps = o.taps ?? 70;
  mix(out, x);
  for (let b = 0; b < 3; b++) {
    const y = lp(x.slice(), c / (1 + b * 0.9)), z = new Float64Array(n);
    for (let i = 0; i < taps / 3; i++) {
      const u = ((b + r.n()) / 3) ** 1.25;
      mix(z, y, (o.pre ?? 0.012) + u * T * 0.92, r.s1() * Math.exp(-u * 4.2));
    }
    mix(out, z, 0, k / Math.sqrt(taps / 3));
  }
  return out;
}
// Fecha um trecho longo em laço: sobrepõe o fim sobre o começo com potência constante
export function loopify(x, T, X = 0.6) {
  const L = N(T), n = Math.min(N(X), x.length - L), y = x.slice(0, L);
  for (let i = 0; i < n; i++) {
    const u = (i / n) * Math.PI * 0.5;
    y[i] = x[i] * Math.sin(u) + x[L + i] * Math.cos(u);
  }
  return y;
}
// Tira o silêncio do fim (e do começo) e arredonda as pontas
export function trim(x, o = {}) {
  const p = peak(x) * db(o.th ?? -56);
  let b = x.length - 1, a = 0;
  while (b > 0 && Math.abs(x[b]) < p) b--;
  if (o.head) while (a < b && Math.abs(x[a]) < p) a++;
  const y = x.slice(Math.max(0, a - 24), Math.min(x.length, b + N(0.004))), f = Math.min(y.length, N(o.out ?? 0.02));
  for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f;
  for (let i = 0; i < 24 && i < y.length; i++) y[i] *= i / 24;
  return y;
}

// ---- Medição ----
// Volume percebido (curva K da ITU-R BS.1770): maior janela de 400 ms, em LUFS
// small: como sai do alto-falante de um celular, que quase não reproduz abaixo de 300 Hz
export function loud(x, small, W = 0.4) {
  const y = Float64Array.from(x);
  if (small) hp(hp(y, 300, 0.54), 300, 1.31);
  bq(y, 'hs', 1500, 0.707, 4);
  bq(y, 'hp', 38, 0.5);
  const w = N(W), h = N(0.05);
  let best = 0, s = 0;
  if (y.length <= w) {
    for (const v of y) s += v * v;
    best = s / w;
  } else {
    const c = new Float64Array(y.length + 1);
    for (let i = 0; i < y.length; i++) c[i + 1] = c[i] + y[i] * y[i];
    for (let i = 0; i + w <= y.length; i += h) best = Math.max(best, (c[i + w] - c[i]) / w);
  }
  return -0.691 + 10 * Math.log10(best || 1e-12);
}

// ---- Convolução ----
export function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let L = 2; L <= n; L <<= 1) {
    const a = ((inv ? 1 : -1) * TAU) / L, wr = Math.cos(a), wi = Math.sin(a), h = L >> 1;
    for (let i = 0; i < n; i += L) {
      let cr = 1, ci = 0;
      for (let j = i; j < i + h; j++) {
        const xr = re[j + h] * cr - im[j + h] * ci, xi = re[j + h] * ci + im[j + h] * cr;
        re[j + h] = re[j] - xr;
        im[j + h] = im[j] - xi;
        re[j] += xr;
        im[j] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) (re[i] /= n), (im[i] /= n);
}
export function conv(x, h) {
  let n = 1;
  while (n < x.length + h.length) n <<= 1;
  const a = new Float64Array(n), b = new Float64Array(n);
  a.set(x);
  b.set(h); // duas entradas reais numa transformada só
  fft(a, b);
  const c = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const j = (n - i) & (n - 1), xr = (a[i] + a[j]) / 2, xi = (b[i] - b[j]) / 2, hr = (b[i] + b[j]) / 2, hi = (a[j] - a[i]) / 2;
    c[i] = xr * hr - xi * hi;
    d[i] = xr * hi + xi * hr;
  }
  fft(c, d, true);
  return c.slice(0, x.length + h.length - 1);
}
// Resposta de uma sala: primeiras reflexões e cauda densa, com os agudos morrendo antes
export function room(T, r, o = {}) {
  const n = N(T * 1.05), h = new Float64Array(n), pre = N(o.pre ?? 0.018);
  for (const [a, b, t, k] of [[90, 500, T, 1], [500, 2200, T * 0.82, 0.9], [2200, 7500, T * 0.45, 0.55]]) {
    const x = band(white(n, r), a, b), d = -6.9 / (t * SR);
    for (let i = pre; i < n; i++) h[i] += x[i] * k * Math.exp(d * (i - pre)) * Math.min(1, (i - pre) / N(0.02));
  }
  unit(h, 1 / Math.sqrt(n));
  for (let i = 0; i < 9; i++) h[pre + N(r.r(0.0, 0.05))] += r.s1() * r.r(0.05, 0.16) * (1 - i / 12);
  return h;
}
