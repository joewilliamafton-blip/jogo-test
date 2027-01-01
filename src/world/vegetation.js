// Vegetação e rochas: distribuição determinística por bioma, níveis de detalhe instanciados, impostores ao longe e estado persistente.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferGeometry, BufferAttribute, DynamicDrawUsage, Mesh, Frustum, Matrix4, Vector4, Sphere, OrthographicCamera, Scene, LinearMipmapLinearFilter, LinearFilter, NearestFilter, RGBAFormat, UnsignedByteType } from 'three';
import { hash2, rand2, vnoise2, clamp } from '../utils/noise.js';
import { HALF, SIZE, MAT, BIOME } from './world-data.js';
import { SPECIES, PLANTS, ROCKS } from './tree-models.js';
import { vegMat, rockMat, impostorMat, captureMat, rockU } from './veg-material.js';
import { cast, LAYER_NEAR, LAYER_FAR, LAYER_REFL } from '../render/shadows.js';
import { makeRT, Pass } from '../render/gpu.js';
import { BUDGET } from '../render/budget.js';

const TC = 5.5, TN = Math.floor(SIZE / TC); // células de árvores
const RC = 13, RN = Math.floor(SIZE / RC); // células de rochas
const CH = 32, CN = SIZE / CH; // blocos de 32 m
const PC = 2, PPC = CH / PC; // células de plantas dentro do bloco
const BIG = 256, BN = SIZE / BIG; // blocos dos impostores
const S = Object.fromEntries(SPECIES.map((s, i) => [s.id, i]));
const P = Object.fromEntries(PLANTS.map((s, i) => [s.id, i]));
const R = Object.fromEntries(ROCKS.map((s, i) => [s.id, i]));
const RFAR = { pedra: 120, pedra2: 260, granito: 260, basalto: 230, arenito: 240, ferro: 150, cobre: 150, enxofre: 130, cristal: 280, cristalG: 1100, carvao: 90, obsidiana: 90 };
const RLAYER = { granito: 12, pedra: 12, pedra2: 12, basalto: 14, arenito: 13, ferro: 12, cobre: 13, enxofre: 14, cristal: 15, cristalG: 15, carvao: 12, obsidiana: 14 };

// Lista instanciada compacta: 8 números por item
export class Inst {
  constructor(geo, mat, max) {
    const g = new InstancedBufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    this.a = new Float32Array(max * 8);
    this.ib = new InstancedInterleavedBuffer(this.a, 8, 1);
    this.ib.setUsage(DynamicDrawUsage);
    g.setAttribute('aI0', new InterleavedBufferAttribute(this.ib, 4, 0));
    g.setAttribute('aI1', new InterleavedBufferAttribute(this.ib, 4, 4));
    g.instanceCount = 0;
    this.geo = g;
    this.max = max;
    this.n = 0;
    this.mesh = new Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  begin() {
    this.n = 0;
  }
  add(x, y, z, s, yaw, seed, ex, sw) {
    if (this.n >= this.max) return;
    const o = this.n++ * 8, a = this.a;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = s;
    a[o + 4] = yaw;
    a[o + 5] = seed;
    a[o + 6] = ex;
    a[o + 7] = sw;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.ib.clearUpdateRanges();
    this.ib.addUpdateRange(0, this.n * 8);
    this.ib.needsUpdate = true;
  }
}

const SWAY = { samauma: 0.10, jatoba: 0.16, embauba: 0.42, coqueiro: 0.85, acai: 0.95, bananeira: 1.6, pinheiro: 0.20, tamareira: 0.55, acacia: 0.45, figueira: 0.16, carbonizada: 0.12, lumina: 0.35, ipe: 0.28 };

export class Vegetation {
  constructor(world, scene, renderer, atlas, ground, matsTex, q, exclude = [], ores = []) {
    this.w = world;
    this.scene = scene;
    this.r = renderer;
    this.q = q;
    this.exclude = exclude;
    this.ores = ores; // minérios dentro das cavernas: [tipo, x, y, z, tamanho]
    this.deep = false; // caverna à vista: desenha os minérios
    this.off = false; // câmera no fundo da terra: a mata não aparece
    this.day = 1;
    this.taken = new Map(); // plantas colhidas: id -> dia
    this.time = 0;
    this.sph = new Sphere();
    this.pm = new Matrix4();
    this.fr = new Frustum();
    this.sd = new Float64Array(8); // os dois planos laterais
    rockU.uTA.value = ground.A;
    rockU.uTB.value = ground.B;
    this.matsTex = matsTex;
    this.placeTrees();
    this.placeRocks();
    this.build(atlas);
    this.capture();
    this.buildImpostors();
    this.chunks = new Map();
    this.setQuality(q);
    this.setReach(q);
  }

  // folha: quanto a planta se abre. Perto de uma construção ela sai inteira, sem folha atravessando a parede
  blocked(x, z, pad = 0, folha = 0) {
    const st = this.w.meta.sites;
    for (const k in st) {
      const s = st[k], r = s.r + pad;
      if ((x - s.x) ** 2 + (z - s.z) ** 2 < r * r) return true;
    }
    for (const e of this.exclude) {
      const q = e.dyn ? e.r + folha : e.r + pad;
      if (q > 0 && (x - e.x) ** 2 + (z - e.z) ** 2 < q * q) return true;
    }
    return false;
  }

  // Área limpa criada pelo jogador ou por estruturas: some com plantas do local
  clearZone(x, z, r, on = true) {
    if (on) this.exclude.push({ x, z, r, dyn: true });
    else this.exclude = this.exclude.filter((e) => !(e.dyn && e.x === x && e.z === z));
    const R = r + this.folhaMax;
    for (let j = -1; j <= 1; j += 2) for (let i = -1; i <= 1; i += 2) this.chunks?.delete((((z + j * R + HALF) / CH) | 0) * CN + (((x + i * R + HALF) / CH) | 0));
    this.stamp = -1;
  }

  species(b, x, z, h, r) {
    const w = this.w, n = vnoise2(x / 46, z / 46, 301), m = vnoise2(x / 90 + 7, z / 90, 302);
    const snow = w.matAt(MAT.SNOW, x, z);
    if (snow > 0.25 || b === BIOME.SNOW) return S.pinheiro;
    switch (b) {
      case BIOME.BEACH:
        return r < 0.86 ? S.coqueiro : S.acai;
      case BIOME.JUNGLE: {
        if (h < 5 && r < 0.42) return S.coqueiro;
        if (n > 0.66) return r < 0.55 ? S.acai : r < 0.8 ? S.bananeira : S.embauba;
        if (n < 0.26) return r < 0.5 ? S.bananeira : r < 0.75 ? S.embauba : S.jatoba;
        return r < 0.10 ? S.samauma : r < 0.46 ? S.jatoba : r < 0.60 ? S.embauba : r < 0.77 ? S.acai : r < 0.805 ? S.ipe : r < 0.91 ? S.bananeira : S.figueira;
      }
      case BIOME.MEADOW:
        return m > 0.72 ? (r < 0.34 ? S.ipe : r < 0.85 ? S.jatoba : S.samauma) : r < 0.52 ? S.jatoba : r < 0.55 ? S.ipe : r < 0.76 ? S.embauba : r < 0.88 ? S.figueira : S.samauma;
      case BIOME.DARK:
        return r < 0.62 ? S.figueira : r < 0.8 ? S.jatoba : r < 0.9 ? S.samauma : S.carbonizada;
      case BIOME.CRYSTAL:
        return r < 0.72 ? S.lumina : r < 0.88 ? S.figueira : S.carbonizada;
      case BIOME.VOLCANO:
        return S.carbonizada;
      case BIOME.DESERT:
        return Number.isFinite(w.waterLevel(x + 14, z)) || Number.isFinite(w.waterLevel(x - 14, z)) || Number.isFinite(w.waterLevel(x, z + 14)) || Number.isFinite(w.waterLevel(x, z - 14)) || h < 9 ? (r < 0.85 ? S.tamareira : S.bananeira) : r < 0.75 ? S.acacia : S.tamareira;
      case BIOME.RED:
        return r < 0.7 ? S.acacia : S.carbonizada;
    }
    return r < 0.5 ? S.jatoba : S.coqueiro;
  }

  // Clima do tronco: positivo = neve acumulada; negativo = umidade, que cria musgo e líquen
  climate(b, x, z) {
    const sn = clamp(this.w.matAt(MAT.SNOW, x, z) * 1.25);
    if (sn > 0.02) return sn;
    return -({ [BIOME.JUNGLE]: 1, [BIOME.DARK]: 1, [BIOME.MEADOW]: 0.62, [BIOME.CRYSTAL]: 0.3, [BIOME.BEACH]: 0.18, [BIOME.WATER]: 0.8 }[b] || 0) * (0.72 + 0.28 * vnoise2(x / 23, z / 23, 311));
  }
  placeTrees() {
    const w = this.w, L = [];
    for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) {
      const h = hash2(i, j, 101), x = -HALF + (i + 0.12 + ((h & 1023) / 1023) * 0.76) * TC, z = -HALF + (j + 0.12 + (((h >>> 10) & 1023) / 1023) * 0.76) * TC;
      const d = w.treeDensity(x, z);
      if ((h >>> 20) / 4096 >= d) continue;
      const y = w.heightAt(x, z);
      if (y < 0.7 || w.slopeAt(x, z, 1.5) > 0.95) continue;
      const wl = w.waterLevel(x, z);
      if (wl > y - 0.05 || w.lavaLevel(x, z) > -900 || this.blocked(x, z, 1.5)) continue;
      const b = w.biomeAt(x, z), k = this.species(b, x, z, y, rand2(i, j, 102));
      const r1 = rand2(i, j, 103), young = r1 > 0.87;
      const s = young ? 0.42 + rand2(i, j, 104) * 0.3 : 0.86 + r1 * 0.55;
      L.push([x, y - 0.04 - w.slopeAt(x, z) * SPECIES[k].r * s * 0.7, z, s, rand2(i, j, 105) * 6.283, k, rand2(i, j, 106), this.climate(b, x, z), j * TN + i]);
    }
    const key = (t) => (((t[2] + HALF) / CH) | 0) * CN + (((t[0] + HALF) / CH) | 0);
    L.sort((a, b) => key(a) - key(b) || a[8] - b[8]);
    const n = (this.nt = L.length), f = () => new Float32Array(n);
    this.tx = f();
    this.ty = f();
    this.tz = f();
    this.ts = f();
    this.ta = f();
    this.te = f();
    this.tw = f();
    this.tk = new Uint8Array(n);
    this.quieta = new Set(); // árvores que seguram uma casa: o tronco não balança
    this.tst = new Uint8Array(n); // 0 viva, 1 toco, 2 oculta (em corte ou queda), 3 toco removido
    this.tid = new Uint32Array(n);
    this.tcell = new Int32Array(TN * TN).fill(-1);
    this.tstart = new Uint32Array(CN * CN + 1);
    for (let i = 0; i < n; i++) {
      const t = L[i];
      [this.tx[i], this.ty[i], this.tz[i], this.ts[i], this.ta[i], this.tk[i], this.te[i], this.tw[i], this.tid[i]] = t;
      this.tcell[t[8]] = i;
      this.tstart[key(t) + 1]++;
    }
    for (let i = 0; i < CN * CN; i++) this.tstart[i + 1] += this.tstart[i];
    this.grown = new Map(); // árvores rebrotando: índice -> escala original
  }

  placeRocks() {
    const w = this.w, L = [], pick = (x, z, b, y, r, r2, sl) => {
      const n = vnoise2(x / 70, z / 70, 401);
      if (y < 0.4) return y > -7 && y < -0.4 && r < 0.30 ? (r2 < 0.5 ? R.pedra2 : R.granito) : -1;
      switch (b) {
        case BIOME.SNOW:
          return r < 0.30 ? (r2 < 0.68 ? R.granito : r2 < 0.90 ? R.ferro : R.carvao) : -1;
        case BIOME.VOLCANO:
          return r < 0.46 ? (r2 < 0.70 ? R.basalto : r2 < 0.84 ? R.enxofre : r2 < 0.93 ? R.ferro : R.obsidiana) : -1;
        case BIOME.DESERT:
          return r < 0.20 ? (r2 < 0.72 ? R.arenito : R.cobre) : -1;
        case BIOME.RED:
          return r < 0.38 ? (r2 < 0.66 ? R.arenito : r2 < 0.86 ? R.cobre : R.ferro) : -1;
        case BIOME.CRYSTAL:
          return r < 0.72 ? (r2 < 0.56 ? R.cristal : r2 < 0.72 ? R.cristalG : r2 < 0.9 ? R.pedra : R.basalto) : -1;
        case BIOME.DARK:
          return r < 0.24 ? (r2 < 0.2 ? R.cristal : r2 < 0.72 ? R.pedra : r2 < 0.94 ? R.pedra2 : R.carvao) : -1;
        case BIOME.JUNGLE:
          return r < 0.13 + sl * 0.3 + (n > 0.66 ? 0.12 : 0) ? (r2 < 0.55 ? R.pedra : r2 < 0.9 ? R.pedra2 : R.ferro) : -1;
        case BIOME.MEADOW:
          return r < 0.15 + sl * 0.35 ? (r2 < 0.5 ? R.pedra : r2 < 0.78 ? R.pedra2 : r2 < 0.88 ? R.granito : r2 < 0.95 ? R.ferro : R.carvao) : -1;
        case BIOME.BEACH:
          return r < 0.10 ? (r2 < 0.6 ? R.pedra : R.pedra2) : -1;
      }
      return -1;
    };
    for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) {
      const h = hash2(i, j, 201), x = -HALF + (i + 0.1 + ((h & 1023) / 1023) * 0.8) * RC, z = -HALF + (j + 0.1 + (((h >>> 10) & 1023) / 1023) * 0.8) * RC;
      const y = w.heightAt(x, z);
      if (y < -8) continue;
      const sl = w.slopeAt(x, z, 1.5);
      if (sl > 1.1) continue;
      const k = pick(x, z, w.biomeAt(x, z), y, rand2(i, j, 202), rand2(i, j, 203), sl);
      if (k < 0 || w.lavaLevel(x, z) > -900 || this.blocked(x, z, 2.5)) continue;
      if (y > 0.4 && w.waterLevel(x, z) > y + 1.2) continue;
      // Trilhas ficam livres de rochas grandes
      if (w.matAt(MAT.DIRT, x, z) > 0.55 && k !== R.pedra) continue;
      const t = ROCKS[k], s = t.crystal ? 0.75 + rand2(i, j, 204) * 0.8 : 0.62 + Math.pow(rand2(i, j, 204), 1.6) * 1.25;
      L.push([x, y - 0.10 * t.r * s - sl * t.r * s * 0.35, z, s, rand2(i, j, 205) * 6.283, k, rand2(i, j, 206), j * RN + i]);
    }
    // Depois das rochas da superfície, com números próprios que o salvamento guarda
    this.ores.forEach(([k, x, y, z, s], i) => L.push([x, y - 0.06, z, s, rand2(i, 7, 205) * 6.283, R[k], rand2(i, 7, 206), RN * RN + i]));
    const key = (t) => (((t[2] + HALF) / CH) | 0) * CN + (((t[0] + HALF) / CH) | 0);
    L.sort((a, b) => key(a) - key(b) || a[7] - b[7]);
    const n = (this.nr = L.length), f = () => new Float32Array(n);
    this.rx = f();
    this.ry = f();
    this.rz = f();
    this.rs = f();
    this.ra = f();
    this.re = f();
    this.rd = f(); // dano 0..1
    this.rk = new Uint8Array(n);
    this.rst = new Uint8Array(n); // 0 inteira, 1 esgotada
    this.rid = new Uint32Array(n);
    this.rcv = new Uint8Array(n); // 1 = dentro de caverna
    this.rcell = new Map();
    this.rstart = new Uint32Array(CN * CN + 1);
    this.giants = [];
    for (let i = 0; i < n; i++) {
      const t = L[i];
      [this.rx[i], this.ry[i], this.rz[i], this.rs[i], this.ra[i], this.rk[i], this.re[i], this.rid[i]] = t;
      this.rcell.set(t[7], i);
      this.rcv[i] = t[7] >= RN * RN ? 1 : 0;
      this.rstart[key(t) + 1]++;
      if (t[5] === R.cristalG) this.giants.push(i);
    }
    for (let i = 0; i < CN * CN; i++) this.rstart[i + 1] += this.rstart[i];
  }

  build(atlas) {
    const lod = (a, b, c, d) => ({ uLod: { value: new Vector4(a, b, c, d) } });
    this.L0 = lod(-2, -1, 30, 36);
    this.L1 = lod(30, 36, 100, 112);
    this.LS = lod(-2, -1, 1e5, 2e5);
    const m0 = vegMat({ name: 'arvores-perto', uniforms: this.L0 }), m1 = vegMat({ name: 'arvores-longe', uniforms: this.L1 }), ms = vegMat({ name: 'arvores-sombra', uniforms: this.LS });
    this.treeMats = [m0, m1, ms];
    this.geo = SPECIES.map((s) => [0, 1, 2].map((l) => s.make(l).build()));
    this.tris = this.geo.map((g) => g.map((x) => x.index.count / 3));
    const add = (inst, near, far, only, refl) => {
      if (near || far) cast(inst.mesh, near, far, only);
      if (refl) inst.mesh.layers.enable(LAYER_REFL);
      this.scene.add(inst.mesh);
      return inst;
    };
    this.t0 = this.geo.map((g) => add(new Inst(g[0], m0, 160), 0, 0, 0, 1));
    this.t1 = this.geo.map((g) => add(new Inst(g[1], m1, 700), 0, 0, 0, 1));
    this.tn = this.geo.map((g) => add(new Inst(g[1], ms, 220), 1, 0, 1));
    this.tf = this.geo.map((g) => add(new Inst(g[2], ms, 900), 0, 1, 1));
    // Tocos: um tronco curto com anéis, compartilhado
    this.pl0 = lod(-2, -1, 13, 16);
    this.pl1 = PLANTS.map((p) => lod(13, 16, p.far * 0.8, p.far));
    const p0 = vegMat({ name: 'plantas-perto', plant: true, uniforms: this.pl0 });
    const pf = new Map();
    this.pgeo = PLANTS.map((p) => [p.make(0).build(), p.make(1).build()]);
    this.p0 = this.pgeo.map((g, i) => add(new Inst(g[0], p0, 260), PLANTS[i].item || PLANTS[i].sea ? 0 : 1, 0, 0, 0));
    // Raio da folhagem macia de cada planta (o que tem colisão ou é item fica de fora)
    this.folha = this.pgeo.map(([g], i) => {
      if (PLANTS[i].r || PLANTS[i].item || PLANTS[i].sea) return 0;
      g.computeBoundingBox();
      const b = g.boundingBox;
      return Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 0.75;
    });
    this.folhaMax = Math.max(...this.folha) * 1.35;
    this.p1 = this.pgeo.map((g, i) => {
      const f = PLANTS[i].far;
      if (!pf.has(f)) pf.set(f, vegMat({ name: 'plantas-longe', plant: true, uniforms: this.pl1[i] }));
      return add(new Inst(g[1], pf.get(f), 900), 0, 0, 0, 0);
    });
    const mats = { uMats: { value: this.matsTex } };
    this.rl0 = lod(-2, -1, 26, 30);
    this.rgeo = ROCKS.map((r) => [r.make(0).build(), r.make(1).build()]);
    const rm0 = rockMat({ ...mats, ...this.rl0 }), rms = rockMat({ ...mats, ...this.LS });
    this.r0 = this.rgeo.map((g) => add(new Inst(g[0], rm0, 90), 0, 0, 0, 1));
    this.r1 = this.rgeo.map((g, i) => {
      const f = RFAR[ROCKS[i].id];
      return add(new Inst(g[1], rockMat({ ...mats, ...lod(26, 30, f * 0.86, f) }), 420), 0, 0, 0, 1);
    });
    this.rn = this.rgeo.map((g) => add(new Inst(g[1], rms, 80), 1, 0, 1));
    this.rf = this.rgeo.map((g) => add(new Inst(g[1], rms, 260), 0, 1, 1));
    this.sp = SPECIES.map((s, i) => {
      const p = this.geo[i][0].attributes.position.array;
      let r = 0, hi = 0, lo = 0;
      for (let k = 0; k < p.length; k += 3) {
        r = Math.max(r, Math.hypot(p[k], p[k + 2]));
        hi = Math.max(hi, p[k + 1]);
        lo = Math.min(lo, p[k + 1]);
      }
      return new Vector4(r * 1.02, hi * 1.01, Math.max(lo, -0.3), 0);
    });
    while (this.sp.length < 16) this.sp.push(new Vector4(1, 1, 0, 0));
    // Copa de cada espécie como um elipsoide medido nas próprias folhas: centro, raio e meia altura
    this.cp = this.geo.map(([g]) => {
      const p = g.attributes.position.array, m = g.attributes.aMat.array, c = [0, 0, 0], v = [0, 0, 0], L = [];
      for (let i = 0; i < m.length; i += 4) if (m[i] < 0) L.push((i / 4) * 3);
      if (L.length < 60) return null;
      for (const i of L) for (let k = 0; k < 3; k++) c[k] += p[i + k] / L.length;
      for (const i of L) for (let k = 0; k < 3; k++) v[k] += (p[i + k] - c[k]) ** 2 / L.length;
      return [...c, Math.sqrt(1.8 * (v[0] + v[2])), Math.sqrt(3.6 * v[1])];
    });
  }

  // Renderiza 8 vistas de cada espécie para o atlas de impostores
  capture() {
    const r = this.r, size = this.q === 0 ? 1024 : 2048, cw = size / 16, ch = size / 8;
    this.IS = size;
    const tmp = makeRT(size, size, { type: UnsignedByteType, format: RGBAFormat, depthBuffer: true, minFilter: NearestFilter, magFilter: NearestFilter });
    const mk = () => makeRT(size, size, { type: UnsignedByteType, format: RGBAFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    this.ia = mk();
    this.in = mk();
    const mat = captureMat(), sc = new Scene(), mesh = new Mesh(this.geo[0][0], mat), cam = new OrthographicCamera();
    mesh.frustumCulled = false;
    sc.add(mesh);
    // Preenche o fundo com a cor da borda mais próxima, sem contorno escuro nos níveis reduzidos
    const fill = new Pass(`uniform sampler2D uT; uniform float uS; uniform float uM;
      void main() { vec4 c = texture2D(uT, vUv); if (c.a < 0.02) { vec4 s = vec4(0.0); vec2 cell = floor(vUv * vec2(16.0, 8.0));
        for (int k = 1; k <= 5; k++) { if (s.a > 0.0) break; float R = float(k * k) * 1.3; for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236 + float(k); vec2 u = vUv + vec2(cos(a), sin(a)) * R / uS; if (floor(u * vec2(16.0, 8.0)) != cell) continue; vec4 t = texture2D(uT, u); if (t.a > 0.02) s += vec4(t.rgb, 1.0); } }
        c = s.a > 0.0 ? vec4(s.rgb / s.a, 0.0) : vec4(uM > 0.5 ? vec3(0.5, 0.9, 0.5) : vec3(0.30, 0.36, 0.20), 0.0); } if (uM > 0.5) c.a = c.a > 0.0 ? c.a : 0.7; gl_FragColor = c; }`, { uT: { value: tmp.texture }, uS: { value: size }, uM: { value: 0 } });
    for (const [mode, out] of [[0, this.ia], [1, this.in]]) {
      const rt = tmp;
      mat.uniforms.uMode.value = mode;
      r.setRenderTarget(rt);
      r.setClearColor(0, 0);
      rt.viewport.set(0, 0, size, size);
      r.setRenderTarget(rt);
      r.clear(true, true, false);
      SPECIES.forEach((s, k) => {
        const b = this.sp[k];
        mesh.geometry = this.geo[k][0];
        cam.left = -b.x;
        cam.right = b.x;
        cam.top = (b.y - b.z) / 2;
        cam.bottom = -cam.top;
        cam.near = 0.1;
        cam.far = 100;
        cam.updateProjectionMatrix();
        for (let v = 0; v < 8; v++) {
          const a = (v / 8) * Math.PI * 2, c = k * 8 + v;
          cam.position.set(Math.sin(a) * 50, (b.y + b.z) / 2, Math.cos(a) * 50);
          cam.lookAt(0, (b.y + b.z) / 2, 0);
          cam.updateMatrixWorld();
          rt.viewport.set((c % 16) * cw, Math.floor(c / 16) * ch, cw, ch);
          r.setRenderTarget(rt);
          r.render(sc, cam);
        }
      });
      rt.viewport.set(0, 0, size, size);
      fill.u.uM.value = mode;
      fill.render(r, out);
    }
    tmp.dispose();
    fill.dispose();
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 1);
    mat.dispose();
  }

  buildImpostors() {
    this.LI = { value: new Vector4(100, 112, 0, 0) };
    const mat = impostorMat({ uIA: { value: this.ia.texture }, uIN: { value: this.in.texture }, uIS: { value: this.IS }, uSp: { value: this.sp }, uLod: this.LI });
    this.imat = mat;
    const by = Array.from({ length: BN * BN }, () => []);
    for (let i = 0; i < this.nt; i++) by[(((this.tz[i] + HALF) / BIG) | 0) * BN + (((this.tx[i] + HALF) / BIG) | 0)].push(i);
    this.imp = [];
    this.iref = new Int32Array(this.nt * 2);
    by.forEach((L, b) => {
      if (!L.length) return;
      const n = L.length, p = new Float32Array(n * 12), c = new Uint8Array(n * 16), q = new Uint8Array(n * 16), ix = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
      L.forEach((t, k) => {
        for (let v = 0; v < 4; v++) {
          const o = (k * 4 + v) * 3, u = (k * 4 + v) * 4;
          p[o] = this.tx[t];
          p[o + 1] = this.ty[t];
          p[o + 2] = this.tz[t];
          c[u] = v & 1;
          c[u + 1] = v >> 1;
          c[u + 2] = this.tk[t];
          q[u] = Math.round((this.ts[t] / 4) * 255);
          q[u + 1] = Math.round((this.ta[t] / 6.2831853) * 255) & 255;
          q[u + 2] = this.te[t] * 255;
          q[u + 3] = Math.max(0, this.tw[t]) * 255;
        }
        const a = k * 4;
        ix.set([a, a + 1, a + 3, a, a + 3, a + 2], k * 6);
        this.iref[t * 2] = this.imp.length;
        this.iref[t * 2 + 1] = k;
      });
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(p, 3));
      g.setAttribute('aC', new BufferAttribute(c, 4));
      g.setAttribute('aP', new BufferAttribute(q, 4, true));
      g.setIndex(new BufferAttribute(ix, 1));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 26;
      const m = new Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.layers.enable(LAYER_REFL);
      this.scene.add(m);
      this.imp.push(m);
    });
  }

  // Até onde árvores e plantas aparecem com volume; mais longe as árvores viram painéis e as plantas somem
  setReach(q) {
    this.D0 = BUDGET.tree0[q];
    this.D1 = BUDGET.tree1[q];
    this.L0.uLod.value.set(-2, -1, this.D0 - 5, this.D0);
    this.L1.uLod.value.set(this.D0 - 5, this.D0, this.D1 - 12, this.D1);
    this.LI.value.set(this.D1 - 12, this.D1, 0, 0);
    this.PK = BUDGET.plantK[q];
    this.pl0.uLod.value.set(-2, -1, [6, 12, 17][q], [8, 15, 21][q]);
    PLANTS.forEach((p, i) => this.pl1[i].uLod.value.set(this.pl0.uLod.value.z, this.pl0.uLod.value.w, p.far * this.PK * 0.78, p.far * this.PK));
    this.stamp = -1;
  }
  // Quantidade de plantas e quais delas fazem sombra
  setQuality(q) {
    this.q = q;
    this.PD = [0.6, 0.85, 1][q];
    this.p0.forEach((m, i) => {
      if (q > 0 && !PLANTS[i].item && !PLANTS[i].sea) m.mesh.layers.enable(LAYER_NEAR);
      else m.mesh.layers.disable(LAYER_NEAR);
    });
    this.stamp = -1;
  }

  // ---- Consultas ----
  treesNear(x, z, r, cb) {
    const a = Math.max(0, Math.floor((x - r + HALF) / TC) - 1), b = Math.min(TN - 1, Math.floor((x + r + HALF) / TC) + 1), c = Math.max(0, Math.floor((z - r + HALF) / TC) - 1), d = Math.min(TN - 1, Math.floor((z + r + HALF) / TC) + 1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const t = this.tcell[j * TN + i];
      if (t < 0) continue;
      const q = (this.tx[t] - x) ** 2 + (this.tz[t] - z) ** 2;
      if (q <= r * r) cb(t, q);
    }
  }
  // Parte da luz que as copas seguram entre um ponto e a direção d (0..1)
  canopy(x, y, z, d, standing) {
    let T = 0;
    this.treesNear(x, z, Math.min(34, 24 / Math.max(d.y, 0.2)), (t) => {
      const C = this.tst[t] === 0 || (this.tst[t] === 2 && standing?.(t)) ? this.cp[this.tk[t]] : null;
      if (!C) return;
      const s = this.ts[t], ca = Math.cos(this.ta[t]), sa = Math.sin(this.ta[t]), R = C[3] * s, H = C[4] * s;
      const ox = (x - this.tx[t] - s * (C[0] * ca + C[2] * sa)) / R, oy = (y - this.ty[t] - s * C[1]) / H, oz = (z - this.tz[t] - s * (C[2] * ca - C[0] * sa)) / R;
      const dx = d.x / R, dy = d.y / H, dz = d.z / R, a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, q = b * b - a * (ox * ox + oy * oy + oz * oz - 1);
      if (q <= 0) return;
      const r = Math.sqrt(q), t1 = (r - b) / a, t0 = Math.max(0, (-b - r) / a);
      if (t1 > t0) T += (t1 - t0) * Math.sqrt(a) * 0.8;
    });
    return 1 - Math.exp(-T);
  }
  treeRadius(t) {
    return SPECIES[this.tk[t]].r * this.ts[t];
  }
  rocksNear(x, z, r, cb) {
    const a = Math.max(0, Math.floor((x - r + HALF) / CH)), b = Math.min(CN - 1, Math.floor((x + r + HALF) / CH)), c = Math.max(0, Math.floor((z - r + HALF) / CH)), d = Math.min(CN - 1, Math.floor((z + r + HALF) / CH));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (let k = this.rstart[j * CN + i], e = this.rstart[j * CN + i + 1]; k < e; k++) {
      const q = (this.rx[k] - x) ** 2 + (this.rz[k] - z) ** 2;
      if (q <= r * r) cb(k, q);
    }
  }
  plantsNear(x, z, r, cb) {
    const a = Math.floor((x - r + HALF) / CH), b = Math.floor((x + r + HALF) / CH), c = Math.floor((z - r + HALF) / CH), d = Math.floor((z + r + HALF) / CH);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const k = this.chunks.get(j * CN + i);
      if (!k) continue;
      for (const p of k.list) {
        const q = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (q <= r * r) cb(p, q);
      }
    }
  }

  // ---- Estado ----
  setTree(t, st) {
    this.tst[t] = st;
    const m = this.imp[this.iref[t * 2]], k = this.iref[t * 2 + 1], a = m.geometry.attributes.aP;
    const v = st === 0 ? Math.round((this.ts[t] / 4) * 255) : 0;
    for (let i = 0; i < 4; i++) a.array[(k * 4 + i) * 4] = v;
    a.clearUpdateRanges();
    a.addUpdateRange(k * 16, 16);
    a.needsUpdate = true;
    this.stamp = -1;
  }
  setTreeScale(t, s) {
    if (!this.grown.has(t)) this.grown.set(t, this.ts[t]);
    this.ts[t] = s;
    if (s >= this.grown.get(t)) {
      this.ts[t] = this.grown.get(t);
      this.grown.delete(t);
    }
    this.setTree(t, 0);
  }
  // Muda o que é desenhado conforme a câmera desce para uma caverna
  setDeep(deep, off) {
    if (this.deep === deep && this.off === off) return;
    this.deep = deep;
    this.off = off;
    for (const m of this.imp) m.visible = !off;
    this.stamp = -1;
  }
  setRock(k, damage, gone) {
    this.rd[k] = damage;
    this.rst[k] = gone ? 1 : 0;
    this.stamp = -1;
  }
  // Posição e bloco de uma planta, pelo seu número
  spot(id) {
    const n = SIZE / PC, i = id % n, j = (id - i) / n;
    return { x: -HALF + (i + 0.5) * PC, z: -HALF + (j + 0.5) * PC, k: ((j / PPC) | 0) * CN + ((i / PPC) | 0) };
  }
  takePlant(p) {
    this.taken.set(p.id, this.day);
    // O bloco pode ter sido refeito enquanto a mão descia: vale também a planta que está na tela
    const now = this.chunks.get(this.spot(p.id).k)?.list.find((q) => q.id === p.id);
    for (const q of [p, now]) if (q) {
      q.empty = true;
      if (PLANTS[p.k].item || SMALL.has(PLANTS[p.k].id)) q.gone = true;
    }
    this.stamp = -1;
  }
  // Rebrota em quatro dias, nunca diante da câmera (yaw). Só o bloco da planta é refeito: a mata em volta não pisca
  regrow(day, at, yaw) {
    this.day = day;
    for (const [id, d] of this.taken) {
      if (!(d <= day)) this.taken.set(id, day);
      else if (day - d > 4) {
        const s = this.spot(id), dx = s.x - at.x, dz = s.z - at.z, far = Math.hypot(dx, dz);
        if (far < 16 || (far < 50 && -dx * Math.sin(yaw) - dz * Math.cos(yaw) > far * 0.3)) continue;
        this.taken.delete(id);
        this.chunks.delete(s.k);
        this.stamp = -1;
      }
    }
  }
  saveTaken() {
    return [...this.taken].map(([k, d]) => [k, +d.toFixed(2)]);
  }
  loadTaken(l) {
    this.taken = new Map((l || []).filter((e) => Array.isArray(e) && Number.isFinite(e[0])));
    this.chunks.clear();
    this.stamp = -1;
  }

  // ---- Plantas por bloco ----
  genChunk(ci, cj) {
    const w = this.w, list = [], x0 = -HALF + ci * CH, z0 = -HALF + cj * CH;
    for (let j = 0; j < PPC; j++) for (let i = 0; i < PPC; i++) {
      const gi = ci * PPC + i, gj = cj * PPC + j, r0 = rand2(gi, gj, 501);
      if (r0 > 0.62) continue;
      const x = x0 + (i + rand2(gi, gj, 502)) * PC, z = z0 + (j + rand2(gi, gj, 503)) * PC, y = w.heightAt(x, z);
      if (y < -9) continue;
      const wl = w.waterLevel(x, z), dep = wl - y, b = w.biomeAt(x, z), r = rand2(gi, gj, 504), r2 = rand2(gi, gj, 505);
      let k = -1, s = 0.75 + rand2(gi, gj, 506) * 0.6;
      const near = (d) => Number.isFinite(w.waterLevel(x + d, z)) || Number.isFinite(w.waterLevel(x - d, z)) || Number.isFinite(w.waterLevel(x, z + d)) || Number.isFinite(w.waterLevel(x, z - d));
      if (dep > 0.25) {
        if (w.isSea(x, z)) {
          if (dep > 1.4 && dep < 8.5 && r < 0.30 * vnoise2(x / 18, z / 18, 520) + 0.03) k = r2 < 0.42 ? P.algas : r2 < 0.72 ? P.coral1 : P.coral2;
        } else if (dep < 0.75 && r < 0.35 && b !== BIOME.SNOW && b !== BIOME.VOLCANO) k = P.juncos;
      } else {
        const sl = w.slopeAt(x, z);
        if (sl > 0.85 || w.lavaLevel(x, z) > -900) continue;
        const gr = w.matAt(MAT.GRASS, x, z), fo = w.matAt(MAT.FOREST, x, z), di = w.matAt(MAT.DIRT, x, z), sn = w.matAt(MAT.SNOW, x, z), sa = w.matAt(MAT.SAND, x, z) + w.matAt(MAT.DUNE, x, z), td = w.treeDensity(x, z), n = vnoise2(x / 13, z / 13, 521);
        const path = di > 0.5;
        if (sn > 0.45) k = r < 0.018 ? P.pedrinha : r < 0.026 ? P.seco : r < 0.04 && td > 0.15 ? P.galho : -1;
        else if (b === BIOME.BEACH || (sa > 0.55 && y < 6 && b !== BIOME.DESERT)) k = r < 0.020 ? P.concha : r < 0.040 ? P.galho : r < 0.062 ? P.pedrinha : r < 0.075 && y > 2 ? P.agave : r < 0.10 && y > 2.2 ? P.capim : -1;
        else if (b === BIOME.DESERT) k = near(9) && r < 0.4 ? (r2 < 0.5 ? P.juncos : P.capim) : r < 0.010 ? P.cacto : r < 0.022 ? P.cacto2 : r < 0.034 ? P.agave : r < 0.052 ? P.seco : r < 0.070 ? P.pedrinha : r < 0.078 ? P.galho : -1;
        else if (b === BIOME.RED) k = r < 0.03 ? P.seco : r < 0.06 ? P.pedrinha : r < 0.072 ? P.agave : r < 0.08 ? P.galho : -1;
        else if (b === BIOME.VOLCANO) k = r < 0.05 ? P.pedrinha : r < 0.066 ? P.seco : r < 0.074 ? P.galho : -1;
        else if (b === BIOME.CRYSTAL) k = r < 0.20 * n + 0.04 ? P.cristalina : r < 0.30 && n > 0.6 ? P.cogumeloV : r > 0.93 ? P.pedrinha : r > 0.9 ? P.galho : -1;
        else if (path) k = r < 0.03 ? P.pedrinha : r < 0.05 ? P.galho : -1;
        else if (near(3) && r < 0.42) k = r2 < 0.6 ? P.juncos : P.samambaia;
        else {
          const dense = td * 0.6 + fo * 0.5, dark = b === BIOME.DARK;
          if (r > 0.955) k = td > 0.12 ? P.galho : P.pedrinha;
          else if (r > 0.925) k = P.pedrinha;
          else if (r > 0.905) k = dark ? (r2 < 0.5 ? P.cogumeloV : P.cogumelo) : td > 0.3 ? P.cogumelo : gr > 0.3 ? (r2 < 0.5 ? P.cenoura : P.batata) : -1;
          else if (r > 0.896) k = td > 0.35 ? P.troncoCaido : -1;
          else if (r > 0.885) k = gr > 0.35 || td > 0.2 ? (r2 < 0.5 ? P.cenoura : P.batata) : -1;
          else if (r < 0.62 * dense) k = n > 0.68 ? (r2 < 0.72 ? P.samambaia : P.arbusto2) : n > 0.44 ? (dark ? (r2 < 0.6 ? P.samambaia : P.seco) : r2 < 0.42 ? P.arbusto : r2 < 0.72 ? P.samambaia : P.heliconia) : n > 0.25 ? (r2 < 0.5 ? P.arbusto2 : P.arbusto) : r2 < 0.6 ? P.capim : P.samambaia;
          else if (r < 0.62 * dense + 0.32 * gr) k = n > 0.62 ? P.flor0 + ((vnoise2(x / 30, z / 30, 522) * 3.99) | 0) : r2 < 0.5 ? P.capim : r2 < 0.62 ? P.arbusto : -1;
        }
      }
      if (k < 0) continue;
      const pl = PLANTS[k];
      if (r0 / 0.62 > this.PD && !pl.pick) continue;
      if (this.blocked(x, z, pl.item ? -6 : 0.5, this.folha[k] * s)) continue;
      const id = gj * SIZE / PC + gi;
      const got = this.taken.has(id);
      if (got && (pl.item || SMALL.has(pl.id))) continue;
      if (pl.item) s = 0.85 + s * 0.2;
      list.push({ id, k, x, y: y - (pl.item ? 0 : 0.03), z, s, a: rand2(gi, gj, 507) * 6.283, e: rand2(gi, gj, 508), w: sn1(w, x, z), empty: got, gone: false });
    }
    return { list, t: this.time };
  }

  // Dentro das laterais do campo de visão, com folga: um metro e meio e uns três graus, que é quanto a câmera
  // pode andar ou girar antes de a lista ser refeita
  sphere(x, y, z, r) {
    const p = this.sd, dx = x - this.lx, dz = z - this.lz, R = r + 1.5 + Math.sqrt(dx * dx + dz * dz) * 0.055;
    return p[0] * x + p[1] * y + p[2] * z + p[3] >= -R && p[4] * x + p[5] * y + p[6] * z + p[7] >= -R;
  }

  // Monta as listas visíveis. As laterais do campo de visão servem também para o reflexo na água.
  update(cam, dt) {
    this.time += dt;
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
    // Refaz só quando a câmera andou ou girou o bastante
    const key = Math.abs(cx - this.lx) + Math.abs(cy - this.ly) + Math.abs(cz - this.lz) + (Math.abs(e[8] - this.l8) + Math.abs(e[9] - this.l9) + Math.abs(e[10] - this.l10)) * 24;
    if (this.stamp === 1 && key < 1.2) return;
    this.stamp = 1;
    this.lx = cx;
    this.ly = cy;
    this.lz = cz;
    this.l8 = e[8];
    this.l9 = e[9];
    this.l10 = e[10];
    this.pm.multiplyMatrices(cam.projectionMatrix, _inv.copy(cam.matrixWorld).invert());
    this.fr.setFromProjectionMatrix(this.pm);
    this.fr.planes.slice(0, 2).forEach((q, i) => {
      this.sd.set([q.normal.x, q.normal.y, q.normal.z, q.constant], i * 4);
    });
    const D0 = this.D0, D1 = this.D1, tk = this.tk;
    for (const l of this.t0) l.begin();
    for (const l of this.t1) l.begin();
    for (const l of this.r0) l.begin();
    for (const l of this.r1) l.begin();
    const ring = Math.ceil(Math.max(D1, 260) / CH), ci = Math.floor((cx + HALF) / CH), cj = Math.floor((cz + HALF) / CH);
    const m = 1.8;
    for (const [dx, dz, dm] of order(ring)) {
      const i = ci + dx, j = cj + dz;
      if (i < 0 || j < 0 || i >= CN || j >= CN) continue;
      const bx = -HALF + (i + 0.5) * CH, bz = -HALF + (j + 0.5) * CH;
      const k = j * CN + i;
      if (!this.sphere(bx, cy, bz, 60)) continue;
      if (dm < D1 + 24 && !this.off) for (let t = this.tstart[k], q = this.tstart[k + 1]; t < q; t++) {
        if (this.tst[t]) continue;
        const x = this.tx[t], y = this.ty[t], z = this.tz[t], d = Math.hypot(x - cx, y - cy, z - cz);
        if (d > D1 + m) continue;
        const sp = this.sp[tk[t]], s = this.ts[t];
        if (!this.sphere(x, y + sp.y * s * 0.5, z, Math.max(sp.x, sp.y * 0.5) * s)) continue;
        const sw = this.quieta.has(t) ? 0 : SWAYK[tk[t]] / Math.max(0.5, s);
        if (d < D0 + m) this.t0[tk[t]].add(x, y, z, s, this.ta[t], this.te[t], this.tw[t], sw);
        if (d > D0 - 5 - m) this.t1[tk[t]].add(x, y, z, s, this.ta[t], this.te[t], this.tw[t], sw);
      }
      for (let t = this.rstart[k], q = this.rstart[k + 1]; t < q; t++) {
        if (this.rst[t] || (this.rcv[t] ? !this.deep : this.off)) continue;
        const kk = this.rk[t];
        if (kk === R.cristalG) continue;
        const x = this.rx[t], y = this.ry[t], z = this.rz[t], d = Math.hypot(x - cx, y - cy, z - cz), s = this.rs[t];
        if (d > RFARK[kk] + 1 || !this.sphere(x, y, z, 2.4 * s)) continue;
        if (d < 32) this.r0[kk].add(x, y, z, s, this.ra[t], this.re[t], this.rd[t], RLAYK[kk]);
        if (d > 24) this.r1[kk].add(x, y, z, s, this.ra[t], this.re[t], this.rd[t], RLAYK[kk]);
      }
    }
    for (const t of this.giants) {
      if (this.rst[t] || this.off) continue;
      const x = this.rx[t], y = this.ry[t], z = this.rz[t], d = Math.hypot(x - cx, y - cy, z - cz), s = this.rs[t];
      if (d > 1100 || !this.sphere(x, y, z, 6 * s)) continue;
      if (d < 32) this.r0[R.cristalG].add(x, y, z, s, this.ra[t], this.re[t], this.rd[t], 15);
      if (d > 24) this.r1[R.cristalG].add(x, y, z, s, this.ra[t], this.re[t], this.rd[t], 15);
    }
    for (const l of this.t0) l.end();
    for (const l of this.t1) l.end();
    for (const l of this.r0) l.end();
    for (const l of this.r1) l.end();
    this.updatePlants(cx, cy, cz, ci, cj);
  }

  updatePlants(cx, cy, cz, ci, cj) {
    for (const l of this.p0) l.begin();
    for (const l of this.p1) l.begin();
    const far = 130 * this.PK, ring = Math.ceil(far / CH), z0 = this.pl0.uLod.value.z, z1 = this.pl0.uLod.value.w;
    let made = 0;
    if (!this.off) for (const [dx, dz, dm] of order(ring)) {
      const i = ci + dx, j = cj + dz;
      if (i < 0 || j < 0 || i >= CN || j >= CN || dm > far + 24) continue;
      const k = j * CN + i;
      let c = this.chunks.get(k);
      if (!c) {
        // Poucos blocos por quadro para não travar
        if (made >= (this.warm ? 99 : 2)) {
          this.stamp = -1;
          continue;
        }
        made++;
        c = this.genChunk(i, j);
        this.chunks.set(k, c);
      }
      c.t = this.time;
      if (!this.sphere(-HALF + (i + 0.5) * CH, cy, -HALF + (j + 0.5) * CH, 34)) continue;
      for (const p of c.list) {
        if (p.gone) continue;
        const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz), f = PLANTS[p.k].far * this.PK;
        if (d > f + 1.5 || !this.sphere(p.x, p.y + 0.6, p.z, 1.9)) continue;
        const s = p.empty ? p.s * 0.45 : p.s;
        if (d < z1 + 1.5) this.p0[p.k].add(p.x, p.y, p.z, s, p.a, p.e, p.w, 1);
        if (d > z0 - 1.5) this.p1[p.k].add(p.x, p.y, p.z, s, p.a, p.e, p.w, 1);
      }
    }
    for (const l of this.p0) l.end();
    for (const l of this.p1) l.end();
    if (this.chunks.size > 180) for (const [k, c] of this.chunks) if (this.time - c.t > 12) this.chunks.delete(k);
  }

  // Listas próprias para as cascatas de sombra
  shadow(cam, layer) {
    const far = layer === LAYER_FAR, T = far ? this.tf : this.tn, K = far ? this.rf : this.rn;
    for (const l of T) l.begin();
    for (const l of K) l.begin();
    const M = cam.matrixWorldInverse.elements, hw = cam.right;
    // Centro da cascata sobre o terreno
    const cx = this.lx ?? 0, cz = this.lz ?? 0, reach = hw * 1.5 + 40, ci = Math.floor((cx + HALF) / CH), cj = Math.floor((cz + HALF) / CH);
    const inside = (x, y, z, r) => Math.abs(M[0] * x + M[4] * y + M[8] * z + M[12]) < hw + r && Math.abs(M[1] * x + M[5] * y + M[9] * z + M[13]) < hw + r;
    for (const [dx, dz, dm] of order(Math.ceil(reach / CH))) {
      const i = ci + dx, j = cj + dz;
      if (i < 0 || j < 0 || i >= CN || j >= CN || dm > reach + 24) continue;
      const k = j * CN + i;
      for (let t = this.tstart[k], q = this.tstart[k + 1]; t < q; t++) {
        if (this.tst[t]) continue;
        const s = this.ts[t], sp = this.sp[tk(this, t)], x = this.tx[t], y = this.ty[t], z = this.tz[t];
        if (!inside(x, y + sp.y * s * 0.5, z, Math.max(sp.x, sp.y * 0.5) * s)) continue;
        T[this.tk[t]].add(x, y, z, s, this.ta[t], this.te[t], 0, this.quieta.has(t) ? 0 : SWAYK[this.tk[t]] / Math.max(0.5, s));
      }
      for (let t = this.rstart[k], q = this.rstart[k + 1]; t < q; t++) {
        if (this.rst[t] || (this.rcv[t] && !this.deep)) continue;
        const s = this.rs[t], x = this.rx[t], y = this.ry[t], z = this.rz[t];
        if (inside(x, y, z, 2.5 * s)) K[this.rk[t]].add(x, y, z, s, this.ra[t], this.re[t], this.rd[t], 12);
      }
    }
    for (const l of T) l.end();
    for (const l of K) l.end();
  }
}
const _inv = new Matrix4();
const tk = (v, t) => v.tk[t];
const sn1 = (w, x, z) => clamp(w.matAt(MAT.SNOW, x, z) * 1.2);
const SMALL = new Set(['cogumelo', 'cogumeloV', 'cenoura', 'batata', 'samambaia', 'capim', 'juncos', 'cristalina', 'algas']);
const SWAYK = SPECIES.map((s) => SWAY[s.id]), RFARK = ROCKS.map((r) => RFAR[r.id]), RLAYK = ROCKS.map((r) => RLAYER[r.id]);
// Blocos em ordem de distância, em memória
const ORD = new Map();
function order(n) {
  let o = ORD.get(n);
  if (!o) {
    o = [];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const d = Math.hypot(Math.max(0, Math.abs(i) - 0.5), Math.max(0, Math.abs(j) - 0.5)) * CH;
      if (d <= n * CH + 16) o.push([i, j, d]);
    }
    o.sort((a, b) => a[2] - b[2]);
    ORD.set(n, o);
  }
  return o;
}
