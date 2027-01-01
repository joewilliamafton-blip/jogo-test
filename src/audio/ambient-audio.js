// Paisagem sonora: mede o que existe em volta (mar, rio, copa, fogo, lava, caverna) e mistura os laços de cada região.
// Bichos cantam de árvores e margens reais, cada um no seu bioma e na sua hora.
import { SPECIES } from '../world/tree-models.js';
import { BIOME as B } from '../world/world-data.js';
import { U } from '../render/uniforms.js';
import { BUILDS } from '../systems/items.js';
import { clamp, damp, lerp, rnd, smoothstep, TAU } from '../utils/math.js';

const PALM = new Set(['coqueiro', 'acai', 'tamareira', 'bananeira']);
const RINGS = [4, 9, 16, 26, 40, 60, 90, 135, 200, 290];
// peso por bioma, horas em que canta, distância, altura na copa e volume
const D = [5.2, 18.6], N = [18.9, 5.0];
const CALLS = [
  { n: 'sabia', w: { [B.JUNGLE]: 3, [B.MEADOW]: 1.4 }, h: D, dawn: 2.6 },
  { n: 'bemtevi', w: { [B.JUNGLE]: 2, [B.MEADOW]: 3, [B.BEACH]: 0.8 }, h: D, dawn: 1.8 },
  { n: 'tie', w: { [B.JUNGLE]: 3, [B.MEADOW]: 2.6, [B.CRYSTAL]: 0.4, [B.DESERT]: 0.25 }, h: D, dawn: 1.6 },
  { n: 'juriti', w: { [B.JUNGLE]: 2, [B.DARK]: 2, [B.MEADOW]: 1.4 }, h: D },
  { n: 'tucano', w: { [B.JUNGLE]: 1.5, [B.DARK]: 1 }, h: D },
  { n: 'periquitos', w: { [B.JUNGLE]: 1.3, [B.MEADOW]: 0.6 }, h: D, high: 1 },
  { n: 'araponga', w: { [B.JUNGLE]: 0.8, [B.DARK]: 1.6 }, h: [7, 17], far: 1 },
  { n: 'gaviao', w: { [B.MEADOW]: 0.7, [B.SNOW]: 0.9, [B.RED]: 1.1, [B.DESERT]: 0.8, [B.VOLCANO]: 0.25 }, h: [7.5, 17.5], sky: 1 },
  { n: 'macarico', w: { [B.BEACH]: 1.8 }, h: D, sand: 1 },
  { n: 'coruja', w: { [B.JUNGLE]: 1.6, [B.MEADOW]: 1.2, [B.DARK]: 2.2, [B.SNOW]: 0.4 }, h: N },
  { n: 'bacurau', w: { [B.JUNGLE]: 1.8, [B.MEADOW]: 2.4, [B.DARK]: 0.8, [B.BEACH]: 0.7, [B.DESERT]: 0.5 }, h: N },
  { n: 'urutau', w: { [B.JUNGLE]: 0.5, [B.DARK]: 0.9 }, h: N, far: 1 },
];
const FROG = ['sapoCururu', 'sapoMartelo', 'perereca', 'perereca', 'ra'];
// Quanto cada chão ressoa debaixo de uma roda dura
const DURO = { rock: 1, wood: 1, gravel: 0.85, dirt: 0.7, ice: 0.8, ash: 0.45, grass: 0.4, forest: 0.4, mud: 0.25, sand: 0.25, snow: 0.2 };
const inHours = (h, [a, b]) => (a < b ? h > a && h < b : h > a || h < b);

export class Ambient {
  constructor(A) {
    this.A = A;
    this.g = A.g;
    this.bed = {};
    this.w = new Float32Array(12); // presença de cada bioma, suavizada
    this.e = { sea: 999, sx: 0, sz: 0, land: 1, fresh: 999, fx: 0, fy: 0, fz: 0, fw: 0, fast: 0, lake: 999, lx: 0, ly: 0, lz: 0, hot: 999, palm: 0, leaf: 0, pine: 0, fall: null, fires: [], lava: null, up: 0 };
    this.trees = [];
    this.spots = [];
    this.sT = this.tT = this.wT = 0;
    this.call = 2;
    this.frog = 3;
    this.gull = 5;
    this.chime = 3;
    this.br = 2;
    this.lastCall = '';
    this.film = null;
    this.first = true;
  }
  // Laço de ambiente criado na primeira vez que faz falta
  set(name, v, o, make) {
    const l = (this.bed[name] ??= v > 0.001 ? this.A.loop(name, make || { wide: 0.75, k: 0.8 }) : undefined);
    return l?.to(v, o);
  }
  near(name, p, near, far, v, rate, make) {
    if (!this.bed[name]) {
      if (!(v > 0.001) || !p) return;
      this.bed[name] = this.A.loop(name, make || { k: 0.35 });
    }
    return p ? this.bed[name].at(p, near, far, v, rate) : this.bed[name].to(0);
  }
  // Onde o ouvido está: personagem no jogo, câmera na tela de título e nas cenas
  spot() {
    const g = this.g, L = this.A.L;
    return g.cine ? L : g.player.ctrl.pos;
  }

  sense(p) {
    const g = this.g, W = g.world, e = this.e;
    // Mar: anéis até encontrar água; a direção média orienta o som
    e.sea = 999;
    let sx = 0, sz = 0, open = 0;
    for (const r of RINGS) {
      let n = 0;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (Math.abs(x) > 1010 || Math.abs(z) > 1010 || (W.isSea(x, z) && W.heightAt(x, z) < 0)) {
          n++;
          const k = 1 / r;
          sx += Math.cos(a) * k;
          sz += Math.sin(a) * k;
          open += k;
        }
      }
      if (n && e.sea > 900) e.sea = r;
    }
    const m = Math.hypot(sx, sz) || 1;
    e.sx = sx / m;
    e.sz = sz / m;
    e.dir = open ? m / open : 0; // 1: mar de um lado só; 0: cercado de água
    // Rio mais próximo e o quanto ele desce ali
    let b = 1e9;
    for (const R of W.meta.rivers) {
      const q = R.pts;
      for (let i = 1; i < q.length; i++) {
        const A = q[i - 1], C = q[i], dx = C[0] - A[0], dz = C[1] - A[1], l = dx * dx + dz * dz || 1, t = clamp(((p.x - A[0]) * dx + (p.z - A[1]) * dz) / l), x = A[0] + dx * t, z = A[1] + dz * t, d = Math.hypot(p.x - x, p.z - z);
        if (d < b) {
          b = d;
          e.fx = x;
          e.fz = z;
          e.fy = lerp(A[2], C[2], t);
          e.fw = lerp(A[3], C[3], t);
          e.fast = clamp((Math.abs(A[2] - C[2]) / Math.sqrt(l)) * 9);
        }
      }
    }
    e.fresh = Math.max(0, b - e.fw * 0.5);
    e.lake = e.hot = 999;
    for (const l of W.meta.lakes) {
      const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz) || 1, q = Math.max(0, d - l.r);
      if (l.hot && q < e.hot) e.hot = q;
      if (l.frozen || q >= e.lake) continue;
      e.lake = q;
      const k = Math.min(d, l.r) / d;
      e.lx = l.x + dx * k;
      e.lz = l.z + dz * k;
      e.ly = l.level;
    }
    e.fall = g.water.nearestFall(p);
    // Fogos acesos e lava por perto
    e.fires = g.build.list.filter((f) => f.lit && Math.hypot(f.x - p.x, f.z - p.z) < 34).sort((q, r) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z)).slice(0, 2);
    e.lava = null;
    let ld = 70;
    const lava = (x, y, z) => {
      const d = Math.hypot(x - p.x, y - p.y, z - p.z);
      if (d < ld) (ld = d), (e.lava = { x, y, z });
    };
    if (g.caves.cur?.lava && g.caves.k > 0.3) for (const [x, z] of g.caves.cur.lava.pts) lava(x, g.caves.cur.lava.y, z);
    else for (const q of g.water.lavaPts) lava(q.x, q.y, q.z);
  }
  // Árvores em volta: tipo de folha e poleiros para o canto das aves
  scan(p) {
    const V = this.g.veg, e = this.e, L = [];
    let palm = 0, leaf = 0, pine = 0;
    V.treesNear(p.x, p.z, 62, (t, d2) => {
      if (V.tst[t]) return;
      const s = SPECIES[V.tk[t]], d = Math.sqrt(d2 ?? (V.tx[t] - p.x) ** 2 + (V.tz[t] - p.z) ** 2), k = 1 / (1 + d / 9);
      if (d < 34) PALM.has(s.id) ? (palm += k) : s.id === 'pinheiro' ? (pine += k) : s.id === 'carbonizada' ? 0 : (leaf += k);
      if (d > 9 && s.id !== 'carbonizada' && s.id !== 'bananeira') L.push(t);
    });
    e.palm = clamp(palm / 2.4);
    e.leaf = clamp(leaf / 3.2);
    e.pine = clamp(pine / 2.6);
    this.trees = L;
  }
  biomes(p, dt) {
    const W = this.g.world, w = this.w, now = new Float32Array(12);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * TAU, r = i < 8 ? 24 : 0, b = W.biomeAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
      if (b >= 0 && b < 12) now[b] += i < 8 ? 0.09 : 0.28;
    }
    for (let i = 0; i < 12; i++) w[i] = this.first ? now[i] : damp(w[i], now[i], 0.7, dt);
  }

  update(dt) {
    const g = this.g, A = this.A, e = this.e, W = g.weather, w = this.w, p = this.spot(), c = g.player.ctrl;
    A.steps.swim(dt);
    if (this.film) return this.cinema(dt);
    this.sT -= dt;
    this.tT -= dt;
    // Teletransporte ou carregamento: mede tudo de novo na hora
    if (Math.hypot(p.x - (this.px ?? 1e9), p.z - (this.pz ?? 1e9)) > 40) this.first = true;
    this.px = p.x;
    this.pz = p.z;
    if (this.sT <= 0 || this.first) {
      this.sT = 0.3;
      this.sense(p);
    }
    if (this.tT <= 0 || this.first) {
      this.tT = 1.4;
      this.scan(p);
    }
    this.biomes(p, dt);
    this.first = false;

    const cave = g.caves.k, out = 1 - smoothstep(0.02, 0.85, cave), ind = g.indoor || 0, roof = g.surv.shelter && !c.inCave ? 1 : 0, wet = A.under ? 1 : 0;
    const air = out * (1 - ind * 0.72) * (1 - wet), T = g.time.h, night = g.sky.night || 0, rain = W.rain, wind = W.wind, up = Math.max(0, p.y);
    const can = Math.max(e.leaf, e.palm * 0.6, e.pine * 0.7), hush = lerp(1, 0.45, ind);
    const muf = ind > 0.2 ? { lp: lerp(21000, 1500, ind) } : undefined;

    // ---- Vento e folhas ----
    const strong = smoothstep(0.1, 0.85, wind), high = smoothstep(40, 190, up), snow = w[B.SNOW] + w[B.ICE], des = w[B.DESERT] + w[B.RED];
    this.set('vento', air * clamp(0.34 + strong * 1.4 + high * 0.5 + snow * 0.2) * (1 - can * 0.45), muf);
    this.set('uivo', air * clamp(strong * 1.1 * Math.max(high, snow, des * 0.5, ind) + high * snow * 0.35) + (cave > 0.4 && g.caves.cur?.id === 'c_gelo' ? 0.5 * cave : 0), muf);
    this.set('folhas', air * Math.max(e.leaf, e.pine * 0.75) * clamp(0.34 + strong * 1.3), { ...muf, rate: e.pine > e.leaf ? 0.86 : 1 });
    this.set('palmas', air * e.palm * clamp(0.34 + strong * 1.3), muf);
    this.set('capim', air * (w[B.MEADOW] + w[B.DARK] * 0.3) * (1 - can * 0.5) * clamp(0.5 + strong * 1.1), muf);
    this.set('areiaVento', air * (des + w[B.VOLCANO] * 0.4) * smoothstep(0.24, 0.7, wind) * (1 - W.wetness), muf);

    // ---- Água ----
    // O mar é grave de longe; perto da areia as ondas soltas assumem
    const sd = e.sea, sk = sd > 400 ? 0 : Math.pow(1 - clamp(sd / 330), 2.2) * lerp(1, 0.6, can) * (1 + strong * 0.5), L = A.L, side = clamp((e.sx * L.rx + e.sz * L.rz) * 0.8 * e.dir * smoothstep(3, 30, sd), -0.8, 0.8);
    this.set('mar', air * sk, { pan: side, lp: lerp(16000, 900, clamp(sd / 200)) * (muf ? 0.4 : 1) });
    const still = e.lake < 900 && e.lake < 24 ? 1 - e.lake / 24 : 0;
    const rx = { x: e.fx, y: e.fy, z: e.fz }, rv = clamp(0.3 + e.fw / 24, 0, 0.8);
    this.near('riacho', e.fresh < 60 ? rx : null, 2 + e.fw * 0.5, 52, out * (1 - wet) * hush * lerp(0.9, 0.45, clamp(e.fw / 13 - e.fast)) * clamp(0.5 + e.fast));
    this.near('rio', e.fresh < 95 ? rx : null, 3 + e.fw * 0.6, 88, out * (1 - wet) * hush * rv * smoothstep(3, 11, e.fw));
    this.near('lago', still ? { x: e.lx, y: e.ly, z: e.lz } : null, 4, 28, out * (1 - wet) * (0.55 + strong * 0.6));
    const F = e.fall?.fall;
    this.near('cachoeira', F && e.fall.d < 250 ? { x: F.x, y: clamp(p.y, F.bot, F.top), z: F.z } : null, 6 + F?.hw * 1.2, 240, out * (1 - wet) * hush * clamp(0.36 + (F?.top - F?.bot) / 90));
    this.set('submerso', wet, null, { wide: 0.6, k: 0.18 });
    this.waves(dt, p, air, can);

    // ---- Chuva: chão, folhas, temporal e telhado são sons diferentes ----
    const rk = rain * out * (1 - wet), rl = smoothstep(0.02, 0.6, rain);
    this.set('chuvaChao', rk * rl * lerp(1, 0.45, can) * (roof ? 0.45 : 1), muf);
    this.set('chuvaFolha', rk * rl * Math.max(can, e.pine * 0.5) * (roof ? 0.5 : 1), muf);
    this.set('chuvaForte', rk * smoothstep(0.45, 1, rain) * (roof ? 0.32 : 0.7), muf);
    this.set('chuvaTeto', rk * rl * roof);

    // ---- Insetos ----
    const green = w[B.JUNGLE] + w[B.MEADOW] + w[B.DARK] * 0.8 + w[B.BEACH] * 0.35 + w[B.CRYSTAL] * 0.3, dry = 1 - smoothstep(0.08, 0.4, rain), warm = smoothstep(14, 23, W.temp);
    const dusk = smoothstep(17.4, 18.3, T) * (1 - smoothstep(19, 19.8, T)), day = smoothstep(8.8, 11, T) * (1 - smoothstep(16.4, 17.8, T));
    this.set('grilos', air * clamp(green + des * 0.35) * smoothstep(0.35, 0.95, night) * dry * lerp(0.4, 1, warm), muf);
    this.set('cigarras', air * (w[B.JUNGLE] + w[B.MEADOW] * 0.55) * Math.max(day * 0.55, dusk) * dry * warm * lerp(0.35, 1, Math.max(e.leaf, e.palm)), muf);
    this.set('insetos', air * (w[B.JUNGLE] + w[B.DARK] * 0.9 + w[B.MEADOW] * 0.7) * lerp(1, 0.45, rain) * 1.15, muf);

    // ---- Vulcão, lava, cristais e cavernas ----
    const cr = g.crater, cd = cr ? Math.hypot(cr.x - p.x, cr.y - p.y, cr.z - p.z) : 1e4;
    this.set('vulcao', out * (1 - wet) * Math.pow(1 - clamp(cd / 620), 1.6), { lp: lerp(12000, 420, clamp(cd / 480)), pan: cr ? clamp(((cr.x - L.x) * L.rx + (cr.z - L.z) * L.rz) / Math.max(40, cd)) * 0.7 : 0 });
    this.near('lava', e.lava, 5, 66, 1);
    this.set('fumarola', out * (1 - wet) * Math.max(w[B.VOLCANO] * 0.5, 0.8 * (1 - clamp(e.hot / 26))), null);
    const altar = g.pois?.spot?.('altar', 'lente'), al = altar ? 1 - clamp(Math.hypot(altar.x - p.x, altar.z - p.z) / 34) : 0, vio = g.caves.cur?.id === 'c_violeta' ? cave : 0;
    this.set('cristal', Math.max(air * w[B.CRYSTAL] * lerp(0.7, 1, night), vio, al * 0.8 * out));
    this.set('caverna', cave * (1 - wet) + ind * 0.25 * out);

    // ---- Fogo ----
    for (let i = 0; i < 2; i++) {
      const f = e.fires[i], b = (this.bed['fogo' + i] ??= f ? A.loop('fogo', { k: 0.3 }) : undefined);
      if (b) f ? b.at({ x: f.x, y: f.y + 0.4, z: f.z }, 2.2, 32, BUILDS[f.k]?.tocha ? 0.35 : 1, f.k === 'forno' ? 0.82 : i ? 1.07 : 1) : b.to(0);
    }
    const tk = g.equip.lit;
    this.set('tocha', tk && !wet ? (tk === 'flare' ? 0 : 0.6 + Math.min(0.5, c.speed * 0.09)) : 0, null, { k: 0.15 });
    this.set('chia', tk === 'flare' && !wet ? 0.7 : 0, null, { k: 0.15 });

    // ---- Pesca: a carretilha canta conforme o peixe puxa ----
    const fi = g.fish, run = fi?.state === 'fight' && (fi.running || fi.reeling);
    this.set('linha', run ? clamp(0.35 + fi.ten * 0.75) : 0, { rate: fi?.running ? 1.18 + (fi.ten || 0) * 0.4 : 0.8 }, { k: 0.06 });

    this.veiculo();

    // ---- Farol, rádio e resgate ----
    const S = g.story, lp = g.pois?.spot?.('farol', 'lampada'), R = S?.rescue;
    this.near('farol', S?.k > 0.05 ? lp : null, 2.4, 60, S?.k || 0);
    if (R) {
      const ship = R.s >= 2 && R.s < 6 && R.ship?.G ? R.ship : null, boat = (R.s === 3 || R.s === 5) && R.boat?.G ? R.boat : null;
      this.near('navio', ship && { x: ship.x, y: 4, z: ship.z }, 26, 900, ship ? 1 : 0, 0.92 + Math.abs(ship?.v || 0) * 0.012, { k: 0.6 });
      this.near('bote', boat && { x: boat.x, y: 1, z: boat.z }, 7, 420, boat ? 1 : 0, 0.55 + clamp(Math.abs(boat?.v || 0) / 7) * 0.62, { k: 0.3 });
    }
    this.near('radioChiado', this.radio > 0 ? this.rp : null, 2.2, 34, 1, 1, { k: 0.05 });
    if (this.radio > 0) this.radio -= dt;

    if (A.under || g.dead) return;
    this.life(dt, p, air, night, T);
  }

  // Veículo que se ouve: o de quem dirige ou, sem ninguém ao volante, o que ainda rola por perto
  veiculo() {
    const g = this.g, V = g.veic, c = g.player.ctrl.pos;
    if (!V) return;
    let v = V.dono;
    if (!v) for (const q of V.list) if (!q.firme && Math.hypot(q.pos.x - c.x, q.pos.z - c.z) < 60) v = q;
    const on = (this.vs ??= new Set()), S = v?.S, sp = v ? Math.hypot(v.lv.x, v.lv.z) : 0, chao = v && S.solo > 0, w = v?.rodas?.find((q) => q.toca), duro = w ? (DURO[w.solo] ?? 0.6) : 0, p = v && { x: v.pos.x, y: v.pos.y + 0.5, z: v.pos.z }, agora = new Set();
    const toca = (n, k, rate = 1, near = 3, far = 90, K = 0.12) => {
      if (k <= 0.004) return;
      agora.add(n);
      on.add(n);
      this.near(n, p, near, far, k, rate, { k: K });
    };
    if (v) {
      const som = v.E.som, e = v.e;
      if (som === 'jipe' && S.liga) {
        const r = S.rpm, x = clamp((r - 1050) / 700), ac = Math.max(0, Math.abs(e.acel || 0));
        toca('jipeLento', (1 - x) * (0.8 + 0.2 * ac), clamp(r / 800, 0.5, 2), 5, 190, 0.08);
        toca('jipeForte', x * (0.62 + 0.45 * ac), clamp(r / 2400, 0.4, 1.8), 6, 260, 0.08);
      }
      if (som === 'jipe' && chao) {
        toca('rolagem', clamp((sp - 0.6) / 11) * 0.95, 0.75 + sp * 0.032, 4, 70);
        toca('derrapa', clamp(S.desliza * 1.5) * clamp(sp / 5 + (e.acel ? 0.35 : 0)), 0.9 + sp * 0.012, 4, 90, 0.06);
      }
      if (som === 'rolima' && chao) {
        toca('rolamentos', clamp(sp / 7) ** 0.8 * (0.35 + 0.65 * duro), 0.5 + sp * 0.085, 3, 80);
        toca('freioMadeira', e.freio > 0.5 ? clamp((sp - 0.4) / 3) * 0.8 : 0, 0.8 + sp * 0.04, 3, 60, 0.05);
      }
      if (som === 'treno' && chao) {
        const neve = w && (w.solo === 'snow' || w.solo === 'ice');
        toca('desliza', clamp(sp / 8) ** 0.8 * (neve ? 1 : 0.55), 0.7 + sp * 0.05, 3, 70);
        toca('derrapa', neve ? (e.freio > 0.5 ? clamp(sp / 4) * 0.5 : 0) : clamp(sp / 4) * 0.5, 0.8, 3, 60);
      }
      if (som === 'madeira' && chao) {
        toca('rodaMadeira', clamp(sp / 4) ** 0.7 * (0.55 + 0.45 * duro), 0.35 + sp * 0.16, 3, 60);
        toca('freioMadeira', e.freio > 0.5 ? clamp((sp - 0.4) / 3) * 0.7 : 0, 0.8 + sp * 0.04, 3, 60, 0.05);
      }
      if (som === 'bicicleta' && chao) {
        toca('rolagem', clamp(sp / 9) ** 0.8 * 0.55, 0.95 + sp * 0.03, 2.4, 46);
        toca('catraca', S.solta ? clamp(sp / 5) * 0.75 : 0, clamp(sp / 4.6, 0.35, 2.6), 2, 40, 0.05);
        toca('freioMadeira', e.freio > 0.5 ? clamp((sp - 0.4) / 3) * 0.45 : 0, 1.25 + sp * 0.03, 2.6, 50, 0.05);
      }
      if (som === 'velejador') {
        if (chao) toca('rodaMadeira', clamp(sp / 6) ** 0.8 * (0.5 + 0.4 * duro), 0.32 + sp * 0.075, 3.4, 80);
        toca('freioMadeira', chao && e.freio > 0.5 ? clamp((sp - 0.4) / 3) * 0.7 : 0, 0.75 + sp * 0.03, 3, 70, 0.05);
        // Pano batendo quando o vento não enche a vela
        toca('velaPano', (S.pano || 0) * clamp((S.bate || 0) * 1.1) * clamp((S.va || 0) / 7, 0.2, 1), 0.85 + (S.va || 0) * 0.02, 4, 110);
      }
      if (v.barco) {
        // Água correndo no casco e, parado, o marulho de quem bate nele
        const boia = clamp(S.boia || 0);
        toca('cascoAgua', boia * (0.10 + 0.75 * clamp(sp / 3.6)), 0.72 + sp * (som === 'jangada' ? 0.10 : 0.07), 2.6, 46, 0.15);
        if (som === 'jangada') toca('velaPano', (S.pano || 0) * clamp(Math.max(S.bate || 0, S.folga || 0) * 1.1) * clamp((S.va || 0) / 7, 0.2, 1), 0.78 + (S.va || 0) * 0.02, 4, 120);
      }
      if (som === 'balao') {
        // Fogareiro soprado pelo fole, e o pano estalando enquanto enche ou murcha
        toca('chamaBalao', (S.fogo || 0) * (0.72 + 0.28 * (S.sopro || 0)), 0.9 + 0.14 * (S.sopro || 0), 4, 170, 0.06);
        toca('velaPano', S.cheio > 0.02 && S.cheio < 0.98 ? 0.35 : (S.empe || 0) * clamp((S.sacode || 0) * 0.5), 0.62, 4, 80, 0.4);
      }
      // Pano da asa: treme ao correr com ela, bate forte no estol e quase cala no planeio
      if (som === 'planador') toca('velaPano', (S.voa ? 0.10 + 0.8 * (S.estol || 0) : 0.4) * clamp((S.va || 0) / 7), 0.95 + (S.va || 0) * 0.02, 3.4, 90);
      if (som === 'ultraleve') {
        const r = S.rpm, ac = S.gasA || 0;
        toca('doisTempos', (S.liga ? 0.42 + 0.58 * ac : 0.3 * clamp(r / 900)) * clamp(r / 500), clamp(r / 4300, 0.24, 1.45), 6, 300, 0.07);
        if (chao) toca('rolagem', clamp((sp - 0.6) / 11) * 0.55, 1.05 + sp * 0.03, 3, 60);
        // Sem motor, ouve-se o pano
        if (S.voa) toca('velaPano', (0.06 + 0.8 * (S.estol || 0) + (S.liga ? 0 : 0.10)) * clamp((S.va || 0) / 9), 0.8 + (S.va || 0) * 0.015, 3.4, 90);
      }
      // Vento no rosto de quem vai depressa
      toca('asaVento', v === V.dono ? (som === 'balao' ? 0 : v.E.tipo === 'ar' ? clamp(((S.va || 0) - 4) / 13) * 0.85 : clamp((sp - 6) / 16) * 0.7) : 0, 0.7 + (v.E.tipo === 'ar' ? S.va || 0 : sp) * 0.02, 6, 60, 0.3);
    }
    for (const n of on) if (!agora.has(n)) {
      this.bed[n]?.to(0);
      on.delete(n);
    }
  }
  // Ondas quebrando na areia, no mesmo compasso da espuma desenhada
  waves(dt, p, air, can) {
    const g = this.g, A = this.A, e = this.e, W = g.world, R = U.uNoise.value?.userData?.r;
    this.wT -= dt;
    if (this.wT <= 0) {
      this.wT = 0.9;
      this.spots.length = 0;
      if (e.sea <= 60 && air > 0.02) for (let i = 0; i < 9; i++) {
        // Do ouvido para fora até trocar de areia para mar
        const a = (i / 9) * TAU + 0.2;
        let was = W.heightAt(p.x, p.z) < 0;
        for (let r = 3; r < 62; r += 3) {
          const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, s = W.heightAt(x, z) < 0 && W.isSea(x, z);
          if (s !== was) {
            this.spots.push({ x, z, r });
            break;
          }
        }
      }
      this.spots.sort((a, b) => a.r - b.r);
      this.spots.length = Math.min(this.spots.length, 4);
    }
    if (!R || !this.spots.length || air < 0.02) return;
    const t = U.uTime.value;
    this.crest ??= new Map();
    for (const s of this.spots) {
      const u = ((s.x * 0.0021) % 1 + 1) % 1, v = ((s.z * 0.0021) % 1 + 1) % 1, n = R[(Math.floor(v * 512) % 512) * 512 + (Math.floor(u * 512) % 512)] / 255, ph = (t * 0.62 + n * 14) / TAU, k = Math.floor(ph + 0.24), id = Math.round(s.x / 14) + ',' + Math.round(s.z / 14), old = this.crest.get(id);
      this.crest.set(id, k);
      if (old === undefined || old === k) continue;
      const st = clamp(0.44 + g.weather.wind * 0.85, 0.4, 1.15);
      A.play('onda', { x: s.x, y: 0.2, z: s.z, near: 9, far: 95, v: air * st * lerp(1, 0.7, can), bus: 'amb', rate: rnd(0.9, 1.1), cd: 1.1, wait: 1, pri: 1 });
    }
    if (this.crest.size > 60) this.crest.clear();
  }

  // Quem canta, de onde e quando
  life(dt, p, air, night, T) {
    const g = this.g, A = this.A, w = this.w, e = this.e, rain = g.weather.rain, storm = clamp(1 - rain * 1.1) * (1 - smoothstep(0.6, 0.95, g.weather.wind) * 0.7);
    if (air < 0.05) return;
    this.call -= dt;
    if (this.call <= 0) {
      const dawn = smoothstep(4.8, 5.6, T) * (1 - smoothstep(7.6, 9, T)), noon = smoothstep(10.5, 12, T) * (1 - smoothstep(14, 15.5, T));
      let tot = 0;
      const L = [];
      for (const s of CALLS) {
        if (!inHours(T, s.h) || s.n === this.lastCall) continue;
        let q = 0;
        for (const b in s.w) q += s.w[b] * w[b];
        q *= 1 + dawn * ((s.dawn || 1) - 1);
        if (q > 0.05) (tot += q), L.push([s, q]);
      }
      this.call = rnd(2.2, 6.5) * lerp(1, 0.45, dawn) * lerp(1, 1.7, noon) * lerp(1, 1.9, night) * lerp(2.4, 1, clamp(tot / 5)) / Math.max(0.2, storm);
      if (L.length && Math.random() < clamp(tot / 1.5) * storm) {
        let r = Math.random() * tot;
        const s = (L.find(([, q]) => (r -= q) <= 0) || L[0])[0];
        const at = this.perch(s, p);
        if (at) {
          this.lastCall = s.n;
          const o = { ...at, near: s.far ? 30 : 15, far: s.far ? 260 : 150, bus: 'amb', v: air, dr: 0.035, wait: 1.5, cd: 0.4 };
          A.play(s.n, o);
          // Às vezes outro responde de mais longe
          if (Math.random() < 0.32) {
            const b = this.perch(s, p, 1.5);
            if (b) A.play(s.n, { ...o, ...b, v: air * 0.8, delay: rnd(1.6, 3.4), wait: 5, cd: 0 });
          }
        }
      }
    }
    // Sapos nas margens de água doce, à noite ou depois da chuva
    this.frog -= dt;
    if (this.frog <= 0) {
      this.frog = rnd(0.5, 2.6);
      const wet = Math.max(night, smoothstep(0.25, 0.6, g.weather.wetness) * 0.6) * (w[B.JUNGLE] + w[B.MEADOW] + w[B.DARK]) * clamp(1 - rain * 0.7), river = e.fresh < e.lake, d = Math.min(e.fresh, e.lake);
      if (d < 48 && Math.random() < wet * 0.9) {
        const x = (river ? e.fx : e.lx) + rnd(-16, 16), z = (river ? e.fz : e.lz) + rnd(-16, 16);
        A.play(FROG[(Math.random() * FROG.length) | 0], { x, y: (river ? e.fy : e.ly) + 0.1, z, near: 9, far: 85, bus: 'amb', v: air, dr: 0.06, wait: 1.5, cd: 0.2 });
      }
    }
    // Cristais respondem ao vento com notas soltas da mesma escala da trilha
    this.chime -= dt * (0.6 + g.weather.wind * 1.6);
    if (this.chime <= 0) {
      this.chime = rnd(2.2, 7);
      const k = Math.max(w[B.CRYSTAL], g.caves.cur?.id === 'c_violeta' ? g.caves.k : 0);
      if (Math.random() < k) {
        const a = rnd(TAU), r = rnd(5, 26);
        A.play('sino', { x: p.x + Math.cos(a) * r, y: p.y + rnd(0.5, 4), z: p.z + Math.sin(a) * r, near: 9, far: 70, bus: 'amb', dr: 0, wait: 1.5 });
      }
    }
    // Uivo e esturro de muito longe, raros
    this.gull -= dt;
    if (this.gull <= 0) {
      this.gull = rnd(38, 95);
      // Na serra e na Mata Sombria são os lobos que se chamam
      const wild = w[B.JUNGLE] + w[B.DARK] + w[B.MEADOW] * 0.6 + w[B.SNOW], a = rnd(TAU), r = rnd(120, 200), lobo = w[B.SNOW] + w[B.DARK] * 0.5;
      if (night > 0.5 && Math.random() < wild * 0.75 * storm) A.play(Math.random() * wild < lobo ? 'loboUiva' : Math.random() < 0.62 ? 'graxaimUiva' : 'oncaLonge', { x: p.x + Math.cos(a) * r, y: p.y + 4, z: p.z + Math.sin(a) * r, near: 70, far: 420, bus: 'amb', v: air, wait: 3 });
    }
  }
  perch(s, p, k = 1) {
    const g = this.g, V = g.veg, W = g.world, T = this.trees;
    if (s.sky) {
      const a = rnd(TAU), r = rnd(30, 80);
      return { x: p.x + Math.cos(a) * r, y: p.y + rnd(25, 50), z: p.z + Math.sin(a) * r };
    }
    if (s.sand) {
      for (let i = 0; i < 10; i++) {
        const a = rnd(TAU), r = rnd(14, 46), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = W.heightAt(x, z);
        if (h > 0.1 && h < 2) return { x, y: h + 0.2, z };
      }
      return null;
    }
    for (let i = 0; i < 6; i++) {
      const t = T[(Math.random() * T.length) | 0];
      if (t === undefined) break;
      const d = Math.hypot(V.tx[t] - p.x, V.tz[t] - p.z);
      if (d < 12 * k) continue;
      return { x: V.tx[t], y: V.ty[t] + SPECIES[V.tk[t]].h * V.ts[t] * (s.high ? 1.1 : rnd(0.55, 0.9)), z: V.tz[t] };
    }
    return null;
  }

  // ---- Abertura: só o que existe dentro do avião ----
  cinema(dt) {
    const F = this.film;
    for (const k in this.bed) if (this.bed[k] && !(k in F)) this.bed[k].to(0);
    for (const k in F) {
      const l = (this.bed[k] ??= this.A.loop(k, { wide: 0.7, k: 0.25 }));
      l.k = 0.25;
      l.to(F[k]);
    }
  }
}
