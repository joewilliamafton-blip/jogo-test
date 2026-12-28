// Dados do mundo: decodifica o pacote assado, refina o relevo para 1 m e responde consultas de altura, água, bioma e material.
import { Pack, decode16, decode8 } from '../utils/pack.js';
import { vnoise2, clamp, smoothstep } from '../utils/noise.js';
import { applyScars } from './scars.js';

export const SIZE = 2048, HALF = 1024;
export const N = 2048; // grade fina, 1 m por amostra
export const NC = 1024; // grade grossa, 2 m por amostra
export const Q = 512; // mapas auxiliares, 4 m por amostra
export const MAT = { SAND: 0, DUNE: 1, GRASS: 2, FOREST: 3, DIRT: 4, MUD: 5, SNOW: 6, ICE: 7, ASH: 8, RED: 9, CRYSTAL: 10, GRAVEL: 11 };
export const BIOME = { OCEAN: 0, BEACH: 1, JUNGLE: 2, MEADOW: 3, DARK: 4, CRYSTAL: 5, SNOW: 6, VOLCANO: 7, DESERT: 8, RED: 9, WATER: 10, ICE: 11 };

export class WorldData {
  async load(bytes, tick) {
    const pk = new Pack(bytes);
    this.meta = pk.meta('height');
    const { HMIN, HQ, CH } = this.meta;
    this.CH = CH;
    const h16 = decode16(pk.get('height'), NC);
    await tick(0.15);
    const w16 = decode16(pk.get('water'), NC), l16 = decode16(pk.get('lava'), NC);
    this.water = new Float32Array(NC * NC);
    this.lava = new Float32Array(NC * NC);
    for (let i = 0; i < NC * NC; i++) {
      this.water[i] = w16[i] ? w16[i] * 0.02 - 1 : -999;
      this.lava[i] = l16[i] ? l16[i] * 0.02 - 1 : -999;
    }
    this.flow = decode8(pk.get('flow'), Q, 2);
    this.mats = decode8(pk.get('mats'), Q, CH);
    this.trees = decode8(pk.get('trees'), Q);
    this.biome = pk.get('biome');
    this.ao = decode8(pk.get('ao'), Q);
    await tick(0.35);

    // Interpolação bicúbica 2 m -> 1 m (núcleos fixos 0.25/0.75)
    const k = (t) => {
      const t2 = t * t, t3 = t2 * t;
      return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2];
    };
    const K = [k(0.75), k(0.25)];
    const tmp = new Float32Array(N * NC);
    const cl = (v) => (v < 0 ? 0 : v > NC - 1 ? NC - 1 : v);
    for (let y = 0; y < NC; y++) {
      const r = y * NC;
      for (let x = 0; x < N; x++) {
        const b = ((x + 1) >> 1) - 1, w = K[x & 1];
        tmp[y * N + x] = (h16[r + cl(b - 1)] * w[0] + h16[r + cl(b)] * w[1] + h16[r + cl(b + 1)] * w[2] + h16[r + cl(b + 2)] * w[3]) * HQ + HMIN;
      }
    }
    const H = (this.h = new Float32Array(N * N));
    for (let y = 0; y < N; y++) {
      const b = ((y + 1) >> 1) - 1, w = K[y & 1];
      const a0 = cl(b - 1) * N, a1 = cl(b) * N, a2 = cl(b + 1) * N, a3 = cl(b + 2) * N, o = y * N;
      for (let x = 0; x < N; x++) H[o + x] = tmp[a0 + x] * w[0] + tmp[a1 + x] * w[1] + tmp[a2 + x] * w[2] + tmp[a3 + x] * w[3];
    }
    await tick(0.55);

    // Microrrelevo por material e inclinação
    const mats = this.mats, QQ = Q * Q;
    for (let y = 1; y < N - 1; y++) {
      if ((y & 127) === 0) await tick(0.55 + (0.45 * y) / N);
      const o = y * N, qy = (y >> 2) * Q;
      for (let x = 1; x < N - 1; x++) {
        const i = o + x, h = H[i];
        if (h < -2.5) continue;
        const q = qy + (x >> 2);
        const wat = this.water[(y >> 1) * NC + (x >> 1)];
        if (wat > -900) continue;
        const gx = H[i + 1] - H[i - 1], gz = H[i + N] - H[i - N];
        const s2 = gx * gx + gz * gz;
        const rock = s2 > 1.4 ? clamp((s2 - 1.4) / 2.5) : 0;
        const soft = mats[MAT.FOREST * QQ + q] * 0.0011 + mats[MAT.GRASS * QQ + q] * 0.0005 + mats[MAT.ASH * QQ + q] * 0.0016 + mats[MAT.RED * QQ + q] * 0.0012 + mats[MAT.GRAVEL * QQ + q] * 0.0006;
        const amp = soft + rock * 0.85;
        if (amp < 0.02) continue;
        H[i] = h + (vnoise2(x * 0.23, y * 0.23, 7) - 0.5) * amp + (vnoise2(x * 0.61, y * 0.61, 8) - 0.5) * amp * 0.5;
      }
    }
    applyScars(this);
    await tick(1);
    return this;
  }

  heightAt(x, z) {
    let u = x + HALF - 0.5, v = z + HALF - 0.5;
    if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return -45;
    const i = u | 0, j = v | 0, k = j * N + i;
    u -= i;
    v -= j;
    const h = this.h;
    // Mesma triangulação da malha renderizada (diagonal de (1,0) a (0,1))
    if (u + v <= 1) return h[k] + (h[k + 1] - h[k]) * u + (h[k + N] - h[k]) * v;
    return h[k + N + 1] + (h[k + N] - h[k + N + 1]) * (1 - u) + (h[k + 1] - h[k + N + 1]) * (1 - v);
  }

  normalAt(x, z, out, e = 0.8) {
    const a = this.heightAt(x - e, z), b = this.heightAt(x + e, z), c = this.heightAt(x, z - e), d = this.heightAt(x, z + e);
    const nx = a - b, nz = c - d, ny = 2 * e, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    out.x = nx / l;
    out.y = ny / l;
    out.z = nz / l;
    return out;
  }

  slopeAt(x, z, e = 1.2) {
    const a = this.heightAt(x - e, z), b = this.heightAt(x + e, z), c = this.heightAt(x, z - e), d = this.heightAt(x, z + e);
    return Math.hypot(b - a, d - c) / (2 * e);
  }

  // Nível d'água parada no ponto (sem ondas). -Infinity se seco.
  waterLevel(x, z) {
    const i = ((x + HALF) / 2) | 0, j = ((z + HALF) / 2) | 0;
    if (i < 0 || j < 0 || i >= NC || j >= NC) return 0;
    const w = this.water[j * NC + i];
    if (w > -900) {
      // Interpola entre células com água para rios inclinados
      const u = (x + HALF) / 2 - 0.5, v = (z + HALF) / 2 - 0.5, iu = Math.max(0, Math.min(NC - 2, Math.floor(u))), iv = Math.max(0, Math.min(NC - 2, Math.floor(v)));
      const fu = clamp(u - iu), fv = clamp(v - iv), k = iv * NC + iu;
      let s = 0, n = 0;
      const add = (val, wt) => {
        if (val > -900) {
          s += val * wt;
          n += wt;
        }
      };
      add(this.water[k], (1 - fu) * (1 - fv));
      add(this.water[k + 1], fu * (1 - fv));
      add(this.water[k + NC], (1 - fu) * fv);
      add(this.water[k + NC + 1], fu * fv);
      return n > 0 ? s / n : w;
    }
    return this.heightAt(x, z) < 0.35 ? 0 : -Infinity;
  }

  // Nível bruto da célula de água, sem interpolar
  waterCell(x, z) {
    const i = ((x + HALF) / 2) | 0, j = ((z + HALF) / 2) | 0;
    return i < 0 || j < 0 || i >= NC || j >= NC ? -999 : this.water[j * NC + i];
  }

  isSea(x, z) {
    const i = ((x + HALF) / 2) | 0, j = ((z + HALF) / 2) | 0;
    if (i < 0 || j < 0 || i >= NC || j >= NC) return true;
    return this.water[j * NC + i] < -900 && this.heightAt(x, z) < 0.3;
  }

  lavaLevel(x, z) {
    const i = ((x + HALF) / 2) | 0, j = ((z + HALF) / 2) | 0;
    if (i < 0 || j < 0 || i >= NC || j >= NC) return -Infinity;
    const w = this.lava[j * NC + i];
    return w > -900 ? w : -Infinity;
  }

  flowAt(x, z, out) {
    const q = this.qi(x, z);
    out.x = (this.flow[q] / 255 - 0.5) * 5;
    out.z = (this.flow[Q * Q + q] / 255 - 0.5) * 5;
    if (Math.abs(out.x) < 0.02) out.x = 0;
    if (Math.abs(out.z) < 0.02) out.z = 0;
    return out;
  }

  qi(x, z) {
    let i = ((x + HALF) / 4) | 0, j = ((z + HALF) / 4) | 0;
    i = i < 0 ? 0 : i > Q - 1 ? Q - 1 : i;
    j = j < 0 ? 0 : j > Q - 1 ? Q - 1 : j;
    return j * Q + i;
  }

  matAt(c, x, z) {
    return this.mats[c * Q * Q + this.qi(x, z)] / 248;
  }

  treeDensity(x, z) {
    return this.trees[this.qi(x, z)] / 248;
  }

  skyVis(x, z) {
    return this.ao[this.qi(x, z)] / 255;
  }

  biomeAt(x, z) {
    if (x < -HALF || z < -HALF || x > HALF || z > HALF) return 0;
    return this.biome[this.qi(x, z)];
  }

  // Material dominante sob os pés: usado por passos, pegadas, plantio e áudio.
  surfaceAt(x, z) {
    if (this.slopeAt(x, z) > 0.95) return 'rock';
    const q = this.qi(x, z), QQ = Q * Q, m = this.mats;
    let best = 0, bi = 0;
    for (let c = 0; c < this.CH; c++) {
      if (m[c * QQ + q] > best) {
        best = m[c * QQ + q];
        bi = c;
      }
    }
    return SURF[bi];
  }

  // Ilumina "sombra de copa" à distância e densidade local de mata (0..1), suavizada.
  forestAt(x, z) {
    let s = 0;
    for (let a = 0; a < 5; a++) s += this.treeDensity(x + OFF[a][0], z + OFF[a][1]);
    return smoothstep(0.1, 0.8, s / 5);
  }
}

const OFF = [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]];
const SURF = ['sand', 'sand', 'grass', 'forest', 'dirt', 'mud', 'snow', 'ice', 'ash', 'dirt', 'rock', 'gravel'];
