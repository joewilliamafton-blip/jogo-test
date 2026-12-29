// Clima: estados com transição suave, efeitos por região, vento, umidade do solo, raios e temperatura.
import { Vector4 } from 'three';
import { U } from '../render/uniforms.js';
import { BIOME } from './world-data.js';
import { MAT } from './world-data.js';
import { clamp, lerp, damp, num, rnd, smoothstep } from '../utils/math.js';
import { bus } from '../utils/events.js';

const KINDS = {
  limpo: { name: 'Céu limpo', cloud: 0.22, over: 0, haze: 0.12, wet: 0, wind: 0.28, fog: 0, bolt: 0, dur: [4, 9] },
  nublado: { name: 'Nublado', cloud: 0.66, over: 0.45, haze: 0.3, wet: 0, wind: 0.45, fog: 0.05, bolt: 0, dur: [3, 6] },
  vento: { name: 'Ventania', cloud: 0.5, over: 0.15, haze: 0.2, wet: 0, wind: 1.0, fog: 0, bolt: 0, dur: [2, 4] },
  nevoa: { name: 'Névoa', cloud: 0.5, over: 0.35, haze: 0.9, wet: 0, wind: 0.12, fog: 1, bolt: 0, dur: [2, 4] },
  garoa: { name: 'Chuva fraca', cloud: 0.8, over: 0.65, haze: 0.45, wet: 0.4, wind: 0.4, fog: 0.14, bolt: 0, dur: [2, 4.5] },
  chuva: { name: 'Chuva forte', cloud: 0.95, over: 0.85, haze: 0.6, wet: 0.85, wind: 0.65, fog: 0.22, bolt: 0, dur: [2, 4] },
  tempestade: { name: 'Tempestade', cloud: 1, over: 1, haze: 0.6, wet: 1, wind: 1.25, fog: 0.22, bolt: 1, dur: [1.6, 3] },
};
const NEXT = {
  limpo: { limpo: 2, nublado: 4, vento: 1.6, nevoa: 1.2 },
  nublado: { limpo: 3, garoa: 3, chuva: 1.4, vento: 1, nevoa: 0.6 },
  vento: { limpo: 2.5, nublado: 2.5, chuva: 0.8 },
  nevoa: { limpo: 3, nublado: 2 },
  garoa: { nublado: 3, chuva: 2.4, limpo: 1 },
  chuva: { garoa: 3, tempestade: 1.7, nublado: 1.2 },
  tempestade: { chuva: 3, garoa: 1.4 },
};
const KEYS = ['cloud', 'over', 'haze', 'wet', 'wind', 'fog', 'bolt'];

const BOLT = [2.2, 2.4, 3.0]; // luz fria do raio
export class Weather {
  constructor(world) {
    this.w = world;
    this.kind = 'limpo';
    this.left = 5; // horas de jogo até mudar
    this.s = { ...KINDS.limpo };
    this.rain = this.snow = this.ash = 0;
    this.wetness = 0;
    this.fresh = 0;
    this.bolt = 4;
    this.flash = 0;
    this.flashC = BOLT;
    this.fall = 5; // rapidez com que o clarão se apaga
    this.ray = new Vector4(1, 0, 0, 0); // lado de onde vem o clarão, sorteio do risco e brilho dele
    this.rayTop = 0.6; // altura no céu em que o risco some nas nuvens
    this.ang = 0.55;
    this.gust = 0;
    this.sky = { cloud: 0.2, over: 0, haze: 0.1 };
    this.temp = 26;
    this.cold = 0;
    this.region = null;
    this.ashStorm = 0;
    this.fog0 = U.uFog.value.clone();
    this.tint = [1, 1, 1];
    this.dens = 1;
    this.wt = 0;
  }
  // O céu acende mais do lado de onde vem o clarão
  aim(x, z) {
    const d = Math.hypot(x, z) || 1;
    this.ray.x = x / d;
    this.ray.y = z / d;
  }
  // Raio a d metros na direção a: clarão, risco no céu e, dali a pouco, a segunda descarga pelo mesmo caminho
  strike(d, a, p) {
    const x = Math.cos(a), z = Math.sin(a);
    this.flash = clamp(1.2 - d / 1800, 0.25, 1);
    this.flashC = BOLT;
    this.fall = 5;
    this.double = 0.12;
    this.aim(x, z);
    this.ray.z = rnd(0, 97);
    this.ray.w = clamp(1.25 - d / 1900, 0.4, 1);
    this.rayTop = clamp(620 / d, 0.34, 0.9);
    bus.emit('lightning', { d, x: p.x + x * d, z: p.z + z * d, delay: d / 340 });
  }
  set(kind, hours) {
    this.kind = kind;
    const d = KINDS[kind].dur;
    this.left = hours ?? rnd(d[0], d[1]);
    bus.emit('weather', { kind, name: KINDS[kind].name });
  }
  next() {
    const n = NEXT[this.kind];
    let t = 0;
    for (const k in n) t += n[k];
    t *= Math.random();
    for (const k in n) if ((t -= n[k]) <= 0) return this.set(k);
  }
  // Interpola instantaneamente (carregar jogo)
  settle() {
    for (const k of KEYS) this.s[k] = KINDS[this.kind][k];
    this.wetness = this.s.wet;
  }

  update(dt, hours, p, day, o = {}) {
    this.left -= hours;
    if (this.left <= 0) this.next();
    const K = KINDS[this.kind], s = this.s, k = 1 - Math.exp(-dt / 14);
    for (const n of KEYS) s[n] += (K[n] - s[n]) * k;

    // Região do jogador define o tipo de precipitação e a névoa própria
    const w = this.w, b = w.biomeAt(p.x, p.z), cold = clamp(w.matAt(MAT.SNOW, p.x, p.z) * 1.3), kk = 1 - Math.exp(-dt / 5);
    this.region = b;
    this.cold += (Math.max(cold, b === BIOME.SNOW ? smoothstep(24, 60, p.y) : 0) - this.cold) * kk;
    const desert = b === BIOME.DESERT || b === BIOME.RED ? 1 : 0, vol = b === BIOME.VOLCANO ? 1 : 0, cry = b === BIOME.CRYSTAL ? 1 : 0, dark = b === BIOME.DARK ? 1 : 0;
    this.des = lerp(this.des ?? desert, desert, kk);
    this.vol = lerp(this.vol ?? vol, vol, kk);
    this.cry = lerp(this.cry ?? cry, cry, kk);
    this.dark = lerp(this.dark ?? dark, dark, kk);
    const wet = smoothstep(0.12, 0.9, s.wet) * (1 - this.des * 0.92);
    this.rain = wet * (1 - this.cold) * (1 - this.vol * 0.7);
    // Montanha: neve leve quase sempre, nevasca com tempo ruim
    this.snow = this.cold * clamp(0.16 + wet * 1.1 + s.wind * 0.1);
    // Depois de uma explosão a cinza cai mais grossa por alguns minutos
    this.ashStorm = Math.max(0, this.ashStorm - dt / 110);
    this.ash = this.vol * clamp(0.28 + s.wind * 0.25 + this.ashStorm * 0.5);
    // Solo molha com chuva e seca com sol
    const dry = (0.012 + 0.03 * clamp(U.uSunDir.value.y) * (1 - s.over)) * dt;
    this.wetness = clamp(this.wetness + this.rain * dt * 0.09 - (this.rain < 0.05 ? dry : 0));
    this.fresh = clamp(this.fresh + (this.snow > 0.4 ? dt * 0.03 : -dt * 0.004), 0, 0.8);
    const W = U.uWeather.value;
    W.set(this.wetness, this.rain, this.fresh, this.vol * 0.6);

    // Vento com rajadas e direção que gira devagar
    this.wt += dt;
    this.ang = 0.55 + Math.sin(this.wt * 0.011) * 0.7 + Math.sin(this.wt * 0.0047 + 2) * 0.9;
    this.gust = 0.75 + 0.25 * Math.sin(this.wt * 0.31) + 0.2 * Math.sin(this.wt * 0.83 + 1);
    const wi = U.uWind.value, str = Math.max(0.08, (s.wind + this.cold * 0.35 * s.wind) * this.gust * 0.62);
    wi.x = Math.cos(this.ang);
    wi.y = Math.sin(this.ang);
    wi.z = damp(wi.z, str * (o.cave ? 0.05 : 1), 1.5, dt);
    wi.w += dt * (0.6 + str * 5);
    this.wind = str;

    // Céu e névoa
    this.sky.cloud = s.cloud;
    this.sky.over = clamp(s.over * (1 - this.des * 0.5));
    this.sky.haze = clamp(s.haze + this.des * 0.25);
    const f = U.uFog.value, morning = smoothstep(3.5, 5.5, day.h) * (1 - smoothstep(7, 9.5, day.h)), night = day.night || 0;
    const dens = 0.00055 + s.fog * 0.0075 + s.over * 0.0007 + this.rain * 0.0035 + this.snow * 0.0085 * (0.3 + s.wind) + this.vol * 0.0030 + this.cry * (0.0050 + night * 0.004) + this.dark * 0.0035 + morning * 0.0022 * (1 - this.des) + this.des * s.wind * s.wind * 0.004;
    this.dens = dens;
    f.x = damp(f.x, dens, 0.9, dt);
    f.y = damp(f.y, lerp(0.016, 0.004, clamp(this.snow + this.rain + s.fog * 0.5)), 0.9, dt);
    f.z = damp(f.z, lerp(60, 10, clamp(s.fog + this.snow + this.cry * 0.5)), 0.9, dt);
    const T = U.uFogTint.value, tk = clamp(this.vol * 0.55 + this.cry * 0.55 + this.des * s.wind * 0.6);
    const c = this.cry > this.vol && this.cry > this.des ? [0.78, 0.66, 1.15] : this.vol > this.des ? [1.0, 0.78, 0.66] : [1.12, 0.92, 0.66];
    T.x = damp(T.x, c[0], 1, dt);
    T.y = damp(T.y, c[1], 1, dt);
    T.z = damp(T.z, c[2], 1, dt);
    T.w = damp(T.w, tk, 1, dt);

    // Raios
    this.flash = Math.max(0, this.flash - dt * this.fall);
    this.ray.w = Math.max(0, this.ray.w - dt * 4);
    if (s.bolt > 0.5 && o.cave === undefined) {
      this.bolt -= dt;
      if (this.bolt <= 0) {
        this.bolt = rnd(5, 17);
        this.strike(rnd(180, 1500), rnd(6.28), p);
      }
    }
    if (this.double > 0 && (this.double -= dt) <= 0) {
      this.flash = Math.max(this.flash, 0.7);
      this.ray.w = Math.max(this.ray.w, 0.75);
    }

    // Temperatura do ar
    const sun = Math.sin(((day.h - 8) / 24) * 6.283) * 5.5;
    let t = 25 + sun - p.y * 0.095 - s.wet * 4 - s.wind * 1.5;
    t += this.des * (6 + sun * 1.5) - this.cold * 11 - this.snow * 8 + this.vol * 7 - this.dark * 2;
    if (o.cave !== undefined) t = lerp(t, o.cave, 0.9);
    this.temp = damp(this.temp, t, 0.25, dt);
  }
  // Clarão somado à luz ambiente. À noite a pupila está aberta: sem descontar, ele lavaria todas as cores
  applyFlash(exposure = 1) {
    const v = this.flash / Math.pow(Math.max(1, exposure), 0.6), c = this.flashC;
    if (this.flash <= 0.01) {
      this.flashC = BOLT;
      return;
    }
    for (const a of U.uAmb.value) {
      a.x += v * c[0];
      a.y += v * c[1];
      a.z += v * c[2];
    }
  }
  save() {
    return { kind: this.kind, left: +this.left.toFixed(2), wet: +this.wetness.toFixed(2), wt: Math.round(this.wt) };
  }
  load(d) {
    if (!d || !KINDS[d.kind]) return;
    this.kind = d.kind;
    this.left = num(d.left, 3, 0, 48);
    this.wt = num(d.wt);
    this.settle();
    this.wetness = num(d.wet, 0, 0, 1);
  }
}
