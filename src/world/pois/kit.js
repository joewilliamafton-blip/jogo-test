// Kit de construção dos lugares: cada peça gera malha detalhada, silhueta distante e colisão ao mesmo tempo.
import { Matrix4, Vector3, Quaternion } from 'three';
import { Geo, srgb, xf } from '../../utils/geo.js';
import { Rng, vnoise2 } from '../../utils/noise.js';
import { LAYER as L } from '../../render/layers.js';
import { dRect, dAspect } from './decals.js';

const V = new Vector3(), Q = new Quaternion(), S1 = new Vector3();
// Malhas de cada parte: g opaca, gl vidro, em acesa, dc decalque, gd mancha no chão, cr cristal, wa água parada, mo monte de areia ou neve
const CH = ['g', 'gl', 'em', 'dc', 'gd', 'cr', 'wa', 'mo'];
export const TAU = Math.PI * 2;

export const C = {
  stone: srgb(0x98938a), stoneD: srgb(0x6f6c68), stoneL: srgb(0xb9b3a6), stoneW: srgb(0x8c8478), sand: srgb(0xc58a5c), sandD: srgb(0x9c6240), sandL: srgb(0xdcae7c), dark: srgb(0x46414f), darkL: srgb(0x655e72),
  conc: srgb(0xa9a69c), white: srgb(0xe4e2d8), whiteD: srgb(0xc2bfb2), teal: srgb(0x1f6f72), orange: srgb(0xe07b2a), red: srgb(0xb23a2c), yellow: srgb(0xe9b62e), olive: srgb(0x6f7048), khaki: srgb(0xb3a47c), navy: srgb(0x27384e),
  metal: srgb(0xa7abad), metalD: srgb(0x6c7073), rust: srgb(0x8d5a3c), iron: srgb(0x565656), brass: srgb(0xb08a45), black: srgb(0x26262a), rubber: srgb(0x2b2b2c),
  wood: srgb(0x9a7850), woodG: srgb(0x80715a), woodD: srgb(0x5f4630), leather: srgb(0x6d4429), paper: srgb(0xe6dcc0), cloth: srgb(0x8a8271), cream: srgb(0xd9d2bd), green: srgb(0x4f7038), moss: srgb(0x51622a), bone: srgb(0xd7ceb8),
  violet: srgb(0x9a5be6), ice: srgb(0x9fd0ea), glow: srgb(0xffb25a),
};

// Geo surda: aceita todos os comandos sem guardar nada (serve para gerar só a silhueta distante)
const mute = { count: 0, p: [], n: [], col: null, mat: null };
for (const k of ['set', 'push', 'pop', 'tube', 'box', 'ball', 'lathe', 'cyl', 'rock', 'crystal', 'sheet', 'add', 'groundAO', 'capRing', 'tri', 'quad']) mute[k] = () => mute;
mute.v = () => 0;

export class Site {
  // o.lite: só a silhueta distante e a lista de estruturas fixas
  constructor(w, id, s, o = {}) {
    Object.assign(this, { w, id, x: s.x, y: s.y, z: s.z, R: s.r, lite: !!o.lite });
    this.parts = [];
    this.stk = [];
    this.f = o.lite ? new Geo() : mute;
    this.cols = [];
    this.loot = [];
    this.notes = [];
    this.fixed = [];
    this.spots = {};
    this.lamps = [];
    this.smokes = [];
    this.roofs = [];
    this.zones = [];
    this.dyns = [];
    this.pools = [];
    this.r = new Rng(o.seed ?? 11);
    this.quebras = [];
    this.cam = '';
    this.grd = {};
    this.solid = !o.lite;
    this.mat = 'stone';
    this.setM(new Matrix4());
    this.part();
    if (o.yaw) this.push(0, 0, 0, 0, o.yaw, 0);
  }
  // Uma pilha de transformações vale para todas as malhas da peça: opaca, vidro, brilho e decalque
  setM(m) {
    this.M = m;
    if (this.g && this.g !== mute) for (const k of CH) this[k].M = m;
    if (this.f !== mute) this.f.M = m;
  }
  push(...a) {
    this.stk.push(this.M);
    this.setM(this.M.clone().multiply(a[0] instanceof Matrix4 ? a[0] : xf(...a)));
    return this;
  }
  pop() {
    this.setM(this.stk.pop());
    return this;
  }
  // Fecha a malha atual e começa outra: cada parte é recortada e enviada à placa de vídeo sozinha
  part() {
    if (this.lite) {
      for (const k of CH) this[k] = mute;
      return this;
    }
    const old = this.g && this.chans();
    if (old && CH.some((k) => old[k].count)) this.parts.push(Object.assign({}, old, { miolo: this.cam === 'miolo' }));
    // A cor e o material escolhidos continuam valendo na malha seguinte
    for (const k of CH) {
      this[k] = new Geo();
      if (old) [this[k].col, this[k].mat] = [old[k].col, old[k].mat];
    }
    this.setM(this.M);
    return this;
  }
  // Duas camadas de malha ao mesmo tempo: a de fora, sempre visível, e o miolo ('miolo'), que só existe com a câmera por perto
  // e não faz sombra. Colisores, luzes e recipientes não dependem da camada
  camada(k = '') {
    if (this.lite || k === this.cam) return this;
    this.grd[this.cam] = this.chans();
    this.cam = k;
    const q = this.grd[k];
    for (const c of CH) this[c] = q ? q[c] : new Geo();
    this.setM(this.M);
    return this;
  }
  // Fecha as duas camadas: o que vem depois é outra seção, com caixa própria
  secao() {
    const k = this.cam;
    for (const c of ['miolo', '']) this.camada(c).part();
    return this.camada(k);
  }
  // Peça que se quebra a golpes. Desenhada na matriz atual por fn; col: meias medidas do colisor, com centro em o.c.
  // o: { hp, mat, nome, texto, tomba: [x, y, z, rx, ry, rz] = como fica depois de solta, some: true = desaparece }
  quebra(id, fn, col, o = {}) {
    if (this.lite) return this;
    this.dyn('q:' + id, fn);
    this.quebras.push({ id: `${this.id}:${id}`, dyn: 'q:' + id, m: this.M.clone(), col, ...o });
    return this;
  }
  // Marca os vértices abrigados somando uma fração ao número da camada
  shelter(c) {
    for (const r of this.roofs) {
      const g = c.g, cs = Math.cos(r.yaw), sn = Math.sin(r.yaw), rx = r.x - this.x, ry = r.y - this.y, rz = r.z - this.z;
      for (let i = 0; i < g.count; i++) {
        const y = g.p[i * 3 + 1] - ry;
        if (y < -0.25 || y > r.top) continue;
        const x = g.p[i * 3] - rx, z = g.p[i * 3 + 2] - rz;
        if (Math.abs(cs * x - sn * z) < r.hx + 0.04 && Math.abs(sn * x + cs * z) < r.hz + 0.04 && g.m[i * 4] % 1 < 0.1) g.m[i * 4] += 0.3;
      }
    }
  }
  chans() {
    return Object.fromEntries(CH.map((k) => [k, this[k]]));
  }
  // Peça que se move ou acende sozinha: malhas próprias com origem na matriz atual
  dyn(id, fn, o = {}) {
    if (this.lite) return this;
    const old = this.chans(), M = this.M, sk = this.stk, solid = this.solid;
    for (const k of CH) this[k] = new Geo();
    this.stk = [];
    this.solid = false;
    this.setM(new Matrix4());
    fn(this);
    this.dyns.push({ id, M: M.clone(), c: this.chans(), ...o });
    Object.assign(this, old);
    this.stk = sk;
    this.solid = solid;
    this.setM(M);
    return this;
  }
  set(col, layer, rough = 1, metal = 0, glow = 0) {
    this.g.set(col, layer, rough, metal, glow);
    this.f.set(col, layer, rough, metal, glow);
    return this;
  }
  // Ponto local -> relativo ao centro do lugar
  pt(x, y, z) {
    V.set(x, y, z).applyMatrix4(this.M);
    return [V.x, V.y, V.z];
  }
  // Altura do terreno num ponto local, medida a partir da origem da matriz atual
  h(x, z) {
    const p = this.pt(x, 0, z);
    return this.w.heightAt(this.x + p[0], this.z + p[2]) - this.y - p[1];
  }
  // Coloca algo apoiado no terreno
  on(x, z, yaw, fn, dy = 0) {
    this.push(x, this.h(x, z) + dy, z, 0, yaw, 0);
    fn(this);
    this.pop();
    return this;
  }
  // Como on(), mas inclina o objeto junto com o chão
  lie(x, z, yaw, fn, e = 0.3, dy = 0) {
    const n = new Vector3(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize();
    this.push(new Matrix4().compose(new Vector3(x, (this.h(x - e, z) + this.h(x + e, z) + this.h(x, z - e) + this.h(x, z + e)) / 4 + dy, z), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n), new Vector3(1, 1, 1)));
    this.push(0, 0, 0, 0, yaw, 0);
    fn(this);
    this.pop();
    return this.pop();
  }
  // Apoia um corpo comprido (eixo z local) seguindo o terreno nas duas pontas
  lay(x, z, yaw, len, fn, dy = 0, roll = 0) {
    this.push(x, 0, z, 0, yaw, 0);
    const a = this.h(0, -len * 0.42), b = this.h(0, len * 0.42), c = this.h(0, 0);
    this.push(0, (a + b + c) / 3 + dy, 0, -Math.atan2(b - a, len * 0.84), 0, roll);
    fn(this);
    this.pop();
    this.pop();
    return this;
  }

  // Igual a lay(), para corpos pesados: fn é um gerador que devolve o controle entre as partes
  *layBy(x, z, yaw, len, fn, dy = 0, roll = 0) {
    let M;
    this.lay(x, z, yaw, len, () => (M = this.M), dy, roll);
    this.stk.push(this.M);
    this.setM(M);
    yield* fn(this);
    this.pop();
  }

  // Mancha colada ao relevo: queimado, óleo, terra pisada, lajes gastas. k: opacidade; bump: altura no centro
  ground(x, z, rx, rz, yaw, col, o = {}) {
    if (this.lite) return this;
    const n = o.n ?? 12, cs = Math.cos(yaw), sn = Math.sin(yaw), G = this.gd, b = G.count, e = 0.4;
    G.set(col, o.kind ?? 0, o.rough ?? 0.95, 0, o.k ?? 0.85);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, X = x + (u * rx * cs + v * rz * sn), Z = z + (-u * rx * sn + v * rz * cs), r = o.rect ? Math.max(Math.abs(u), Math.abs(v)) : Math.hypot(u, v);
      const h = this.h(X, Z), nx = this.h(X - e, Z) - this.h(X + e, Z), nz = this.h(X, Z - e) - this.h(X, Z + e), l = Math.hypot(nx, 2 * e, nz);
      G.v(X, h + 0.018 + (o.bump || 0) * Math.max(0, 1 - r * r) ** 1.5, Z, nx / l, (2 * e) / l, nz / l, X, Z, Math.max(0, Math.min(1, (1 - r) * (o.edge ?? 1.6))));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = b + j * (n + 1) + i;
      G.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
    return this;
  }
  // Letreiro plano do atlas de decalques: largura w, centro (x, y, z), voltado para +z local
  sign(name, x, y, z, w, o = {}) {
    if (this.lite) return this;
    const [u0, v0, u1, v1] = dRect(name), h = o.h ?? w / dAspect(name);
    this.dc.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
    this.dc.set(o.col || [1, 1, 1], 0, 1, 0, o.glow || 0);
    const q = [[-w / 2, -h / 2, u0, v1], [w / 2, -h / 2, u1, v1], [w / 2, h / 2, u1, v0], [-w / 2, h / 2, u0, v0]].map(([a, b, u, v]) => this.dc.v(a, b, 0, 0, 0, 1, u, v));
    this.dc.quad(...q);
    this.dc.pop();
    return this;
  }

  // ---- Colisores (guardados com a matriz atual) ----
  cb(hx, hy, hz, o = {}) {
    if (this.solid) this.cols.push({ t: 'b', hx, hy, hz, m: this.M.clone(), mat: o.mat || this.mat, thin: o.thin });
    return this;
  }
  cc(r, h, o = {}) {
    if (!this.solid) return this;
    this.push(0, h / 2, 0);
    this.cols.push({ t: 'c', r, h: h / 2, m: this.M.clone(), mat: o.mat || this.mat, thin: o.thin });
    return this.pop();
  }
  hull(pts, o = {}) {
    if (!this.solid) return this;
    const p = new Float32Array(pts.length * 3), c = [0, 0, 0];
    pts.forEach((q, i) => {
      const w = this.pt(...q);
      p.set(w, i * 3);
      for (let k = 0; k < 3; k++) c[k] += w[k] / pts.length;
    });
    this.cols.push({ t: 'h', p, c, mat: o.mat || this.mat, thin: o.thin });
    return this;
  }
  mesh(verts, idx, o = {}) {
    if (!this.solid) return this;
    const p = new Float32Array(verts.length * 3), c = [0, 0, 0];
    verts.forEach((q, i) => {
      const w = this.pt(...q);
      p.set(w, i * 3);
      for (let k = 0; k < 3; k++) c[k] += w[k] / verts.length;
    });
    this.cols.push({ t: 'm', p, i: new Uint32Array(idx), c, mat: o.mat || this.mat });
    return this;
  }
  noSolid(fn) {
    const s = this.solid;
    this.solid = false;
    fn(this);
    this.solid = s;
    return this;
  }

  // ---- Peças básicas ----
  // Caixa com base em y. o: { far, solid, rx, ry, rz, bevel, us, thin }
  bx(x, y, z, w, h, d, o = {}) {
    this.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
    this.push(0, h / 2, 0);
    this.g.box(w, h, d, { bevel: o.bevel ?? 0.02, us: o.us ?? 1, ou: o.ou ?? x * 0.7 + z * 0.3, ov: o.ov ?? y });
    if (o.far) this.f.box(w, h, d, { bevel: 0, us: o.us ?? 1 });
    if (o.solid !== false) this.cb(w / 2, h / 2, d / 2, o);
    this.pop();
    this.pop();
    return this;
  }
  // Prisma de base poligonal (x,z) entre duas alturas: muros curvos, pisos e lajes
  prism(poly, y0, y1, o = {}) {
    const n = poly.length, us = o.us ?? 0.3, put = (g, ao) => {
      let ar = 0, len = o.u0 || 0;
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        ar += a[0] * b[1] - b[0] * a[1];
      }
      const sg = ar > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (dz / l) * sg, nz = (-dx / l) * sg;
        if (!o.skip || !o.skip.includes(i)) {
          const q = [g.v(a[0], y0, a[1], nx, 0, nz, len * us, y0 * us, ao), g.v(b[0], y0, b[1], nx, 0, nz, (len + l) * us, y0 * us, ao), g.v(b[0], y1, b[1], nx, 0, nz, (len + l) * us, y1 * us), g.v(a[0], y1, a[1], nx, 0, nz, len * us, y1 * us)];
          sg > 0 ? g.quad(q[0], q[3], q[2], q[1]) : g.quad(q[0], q[1], q[2], q[3]);
        }
        len += l;
      }
      for (const s of o.bottom ? [1, -1] : [1]) {
        const c = poly.map((p) => g.v(p[0], s > 0 ? y1 : y0, p[1], 0, s, 0, p[0] * us, p[1] * us, s > 0 ? 1 : 0.6));
        for (let i = 1; i < n - 1; i++) s * sg > 0 ? g.tri(c[0], c[i + 1], c[i]) : g.tri(c[0], c[i], c[i + 1]);
      }
    };
    if (o.near !== false) put(this.g, o.ao ?? 0.7);
    if (o.far) put(this.f, 1);
    if (o.solid !== false) this.hull(poly.flatMap((p) => [[p[0], y0, p[1]], [p[0], y1, p[1]]]), o);
    return this;
  }
  // Muro de cantaria com topo quebrado. h: número ou função(t); gaps: [[de, até, y0, y1]] em metros ao longo do muro
  wall(x0, z0, x1, z1, h, th, o = {}) {
    const W = Math.hypot(x1 - x0, z1 - z0), hf = typeof h === 'function' ? h : () => h, ch = o.course ?? 0.42, us = o.us ?? 0.3, foot = o.foot ?? 0.7;
    this.push(x0, o.y ?? 0, z0, 0, Math.atan2(-(z1 - z0), x1 - x0), 0);
    const cut = new Set([0, W]), n = Math.max(1, Math.round(W / (o.step ?? 1.15)));
    for (let i = 1; i < n; i++) cut.add((i / n) * W);
    for (const q of o.gaps || []) {
      for (const c of [...cut]) if (c > 0 && c < W && (Math.abs(c - q[0]) < 0.3 || Math.abs(c - q[1]) < 0.3)) cut.delete(c);
      cut.add(q[0]);
      cut.add(q[1]);
    }
    const c = [...cut].sort((a, b) => a - b), run = [];
    const flush = (r) => r && this.solid && (this.push((r.a + r.b) / 2, (r.lo + r.hi) / 2, 0), this.cb((r.b - r.a) / 2, (r.hi - r.lo) / 2, th / 2, o), this.pop());
    for (let i = 0; i < c.length - 1; i++) {
      const a = c[i], b = c[i + 1], m = (a + b) / 2, w = b - a;
      let top = hf(m / W);
      if (o.rag) top = Math.round((top + (vnoise2(m * 0.7 + x0, z0 * 1.3, 77) - 0.5) * 2 * o.rag) / ch) * ch;
      const lo = o.flat ? -foot : Math.min(this.h(a, 0), this.h(b, 0), 0) - foot;
      let parts = [[lo, top]];
      for (const q of o.gaps || []) if (m > q[0] && m < q[1]) parts = parts.flatMap(([p, r]) => [[p, Math.min(r, q[2])], [Math.max(p, q[3]), r]]).filter(([p, r]) => r - p > 0.12);
      parts = parts.filter(([p, r]) => r - p > 0.12);
      for (const [p, r] of parts) {
        this.push(m, (p + r) / 2, 0);
        this.g.box(w, r - p, th, { bevel: 0, us, ou: m, ov: (p + r) / 2 });
        if (o.far) this.f.box(w, r - p, th, { bevel: 0, us, ou: m, ov: (p + r) / 2 });
        this.pop();
        const k = run.find((q) => q && Math.abs(q.b - a) < 0.01 && Math.abs(q.hi - r) < 0.02 && Math.abs(q.lo - p) < 0.5);
        if (k) {
          k.b = b;
          k.lo = Math.max(k.lo, p);
        } else run.push({ a, b, lo: p, hi: r });
      }
      const last = parts[parts.length - 1];
      if (o.merlon && last && i % 2 === 0 && this.r.next() > (o.lost ?? 0.25) && last[1] >= hf(m / W) - ch * 1.5) this.bx(m, last[1], 0, w * 0.86, 0.62, th * 0.72, { bevel: 0.05, us, far: o.far });
      else if (o.rag && last && this.r.next() < 0.45) {
        const s = this.r.range(0.3, 0.52);
        this.noSolid(() => this.bx(m + this.r.range(-0.2, 0.2), last[1] - 0.03, this.r.range(-0.08, 0.08), s * 1.5, s * 0.8, Math.min(th * 0.9, s * 1.5), { bevel: 0.045, us, ry: this.r.range(-0.3, 0.3), rz: this.r.range(-0.08, 0.08) }));
      }
    }
    for (const r of run) flush(r);
    this.pop();
    return this;
  }
  // Muro em arco. h: número ou função(ângulo); gap: [[a0, a1, y0, y1]]
  ring(cx, cz, R, a0, a1, h, th, o = {}) {
    const n = Math.max(3, Math.round((Math.abs(a1 - a0) * R) / (o.step ?? 1.25))), hf = typeof h === 'function' ? h : () => h, ch = 0.42, cut = new Set([a0, a1]), e = 0.3 / R;
    for (let i = 1; i < n; i++) cut.add(a0 + ((a1 - a0) * i) / n);
    for (const g of o.gaps || []) {
      for (const c of [...cut]) if (c > a0 && c < a1 && (Math.abs(c - g[0]) < e || Math.abs(c - g[1]) < e)) cut.delete(c);
      for (const q of [g[0], g[1]]) if (q > a0 && q < a1) cut.add(q);
    }
    const A = [...cut].sort((p, q) => p - q);
    for (let i = 0; i < A.length - 1; i++) {
      const p = A[i], q = A[i + 1], m = (p + q) / 2;
      let top = hf(m);
      if (o.rag) top = Math.round((top + (vnoise2(m * R * 0.6 + cx, cz + 3, 78) - 0.5) * 2 * o.rag) / ch) * ch;
      const poly = [[cx + Math.cos(p) * (R - th / 2), cz + Math.sin(p) * (R - th / 2)], [cx + Math.cos(q) * (R - th / 2), cz + Math.sin(q) * (R - th / 2)], [cx + Math.cos(q) * (R + th / 2), cz + Math.sin(q) * (R + th / 2)], [cx + Math.cos(p) * (R + th / 2), cz + Math.sin(p) * (R + th / 2)]];
      const lo = (o.y0 ?? Math.min(this.h(...poly[2]), this.h(...poly[3]), 0) - 0.7);
      let parts = [[lo, top]];
      for (const g of o.gaps || []) if (m > g[0] && m < g[1]) parts = parts.flatMap(([a, b]) => [[a, Math.min(b, g[2])], [Math.max(a, g[3]), b]]);
      for (const [a, b] of parts) if (b - a > 0.12) this.prism(poly, a, b, { us: o.us ?? 0.3, u0: m * R, far: o.far, bottom: a > lo, thin: o.thin, mat: o.mat });
      if (o.merlon && i % 2 === 0 && this.r.next() > (o.lost ?? 0.2) && top > hf(m) - ch * 1.5) {
        const k = (t, r) => [cx + Math.cos(t) * r, cz + Math.sin(t) * r];
        this.prism([k(p, R - th * 0.1), k(q, R - th * 0.1), k(q, R + th / 2), k(p, R + th / 2)], top, top + 0.62, { us: o.us ?? 0.3, far: o.far });
      }
    }
    return this;
  }
  // Coluna canelada; broken corta o fuste numa altura menor
  column(x, z, r, h, o = {}) {
    const y = o.y ?? this.h(x, z) - 0.05, fl = o.fl ?? 12, H = o.broken ? h * o.broken : h, tl = o.broken ? this.r.range(-0.25, 0.25) : 0;
    this.push(x, y, z, o.rx || 0, this.r.range(0, 6), o.rz || 0);
    this.bx(0, -0.4, 0, r * 2.7, 0.4 + r * 0.45, r * 2.7, { bevel: 0.05, us: 0.5 });
    const y0 = r * 0.45, f = (t, a) => r * (1 - 0.12 * t * (H / h)) * (1 - 0.055 * Math.abs(Math.sin((a * fl) / 2)) ** 0.6);
    this.g.tube([[0, y0, 0], [0, y0 + 0.02, 0], ...[0.25, 0.5, 0.75].map((t) => [0, y0 + (H - y0) * t, 0]), [tl * r * 0.4, H - r * 0.1, 0], [tl * r, H, 0]], (t, a) => f(t, a), o.seg ?? fl * 2, { us: 3, vs: 0.5, cap1: true, capMat: [C.stoneL, L.ROCK, 1] });
    if (o.far !== false) this.f.cyl(r, r * 0.9, H, 7);
    if (!o.broken) {
      this.push(0, H, 0);
      this.g.lathe([[r * 0.88, 0], [r * 1.0, 0.05], [r * 1.25, r * 0.4], [r * 1.25, r * 0.46]], 16, { us: 3 });
      this.pop();
      this.bx(0, H + r * 0.42, 0, r * 2.8, r * 0.42, r * 2.8, { bevel: 0.04, us: 0.5 });
    }
    this.cc(r * 1.02, H, o);
    this.pop();
    return this;
  }
  // Arco de aduelas no plano xy, entre dois pilares
  arch(x, z, yaw, w, h, th, o = {}) {
    const n = o.n ?? 9, t = o.t ?? 0.6, r = w / 2, y = o.y ?? this.h(x, z);
    this.push(x, y, z, 0, yaw, 0);
    for (const s of [-1, 1]) this.bx(s * (r + t / 2), -0.6, 0, t, h + 0.6, th, { bevel: 0.05, us: 0.4, far: o.far });
    for (let i = 0; i < n; i++) {
      if (o.lost?.includes(i)) continue;
      const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, k = i === (n - 1) / 2 ? 1.12 : 1, P = [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * (r + t) * k, Math.sin(a) * (r + t) * k], [Math.cos(b) * (r + t) * k, Math.sin(b) * (r + t) * k], [Math.cos(b) * r, Math.sin(b) * r]];
      this.push(0, h, 0, Math.PI / 2, 0, 0);
      const e = (i % 2) * 0.03;
      this.prism(P.map(([X, Y]) => [X, -Y]), -th / 2 - e, th / 2 + e, { us: 0.4, far: o.far, bottom: true, ao: 1 });
      this.pop();
    }
    this.pop();
    return this;
  }
  // Escada maciça: degraus visíveis e rampa invisível para o corpo. Sobe na direção -z local
  stairs(x, y, z, yaw, w, n, rise, run, o = {}) {
    this.push(x, y, z, 0, yaw, 0);
    this.noSolid(() => {
      for (let i = 0; i < n; i++) this.bx(o.wear ? this.r.range(-0.03, 0.03) : 0, o.solidTo !== undefined ? o.solidTo : i * rise - (o.th ?? 0.5), -(i + 0.5) * run, w, o.solidTo !== undefined ? (i + 1) * rise - o.solidTo : rise + (o.th ?? 0.5), run + 0.01, { bevel: 0.025, us: 0.4, far: o.far });
    });
    const H = n * rise, D = n * run;
    this.hull([[-w / 2, -0.6, 0.12], [w / 2, -0.6, 0.12], [-w / 2, 0.02, 0.12], [w / 2, 0.02, 0.12], [-w / 2, H, -D + run], [w / 2, H, -D + run], [-w / 2, H, -D], [w / 2, H, -D], [-w / 2, H - 0.6, -D], [w / 2, H - 0.6, -D]], o);
    this.pop();
    return this;
  }
  // Blocos caídos e cascalho ao redor de um ponto
  rubble(x, z, r, n, o = {}) {
    const R = this.r;
    for (let i = 0; i < n; i++) {
      const a = R.range(0, TAU), d = Math.sqrt(R.next()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = (o.s ?? 0.42) * R.range(0.45, 1.25), big = s > 0.34;
      this.push(px, this.h(px, pz) + s * 0.22, pz, R.range(-0.35, 0.35), R.range(0, 6), R.range(-0.35, 0.35));
      if (o.rock || R.next() < 0.3) {
        this.g.rock(s * 0.75, s * 0.5, s * 0.6, (i * 7 + (x | 0)) & 63, 9);
        if (big) this.cb(s * 0.6, s * 0.4, s * 0.48);
      } else {
        this.g.box(s * 1.5, s * 0.85, s, { bevel: s * 0.09, us: 0.6, ou: i * 0.37 });
        if (big) this.cb(s * 0.75, s * 0.42, s * 0.5);
      }
      this.pop();
    }
    return this;
  }
  // Tábuas lado a lado (piso, parede ou telhado). Plano xz local; along: 'x' ou 'z'
  planks(x, y, z, w, d, o = {}) {
    const along = o.along || 'z', bw = o.bw ?? 0.2, W = along === 'z' ? w : d, D = along === 'z' ? d : w, n = Math.max(1, Math.round(W / bw)), b = W / n, th = o.th ?? 0.035, col = o.col || C.woodG;
    this.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
    if (along === 'x') this.push(0, 0, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < n; i++) {
      if (o.lost && this.r.next() < o.lost) continue;
      const k = this.r.range(0.78, 1.16), cut = o.rag ? this.r.range(0, o.rag) : 0;
      this.g.set(col.map((v) => v * k), L.PLANK, 1).push(-W / 2 + (i + 0.5) * b, 0, cut * (i % 2 ? 0.5 : -0.5), 0, this.r.range(-0.006, 0.006), this.r.range(-0.02, 0.02)).box(b * 0.95, th, D - cut, { bevel: 0.005, us: 0.9, ou: i * 0.61, ov: i * 0.17 }).pop();
    }
    if (o.far) this.f.set(col, L.PLANK, 1).box(W, th, D, { bevel: 0 });
    if (along === 'x') this.pop();
    if (o.solid !== false) this.cb(w / 2, th / 2, d / 2, { mat: 'wood', ...o });
    this.pop();
    return this;
  }
  // Viga entre dois pontos
  beam(a, b, w, h, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    this.push(new Matrix4().compose(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(new Vector3(0, 0, 1), V.set(d[0] / l, d[1] / l, d[2] / l)), S1.set(1, 1, 1)));
    this.set(o.col || C.wood, o.layer ?? L.PLANK, o.rough ?? 1, o.metal ?? 0);
    this.g.box(w, h, l, { bevel: o.bevel ?? 0.01, us: 0.9, ou: a[0] });
    if (o.far) this.f.box(w, h, l, { bevel: 0 });
    if (o.solid) this.cb(w / 2, h / 2, l / 2, { mat: 'wood', ...o });
    this.pop();
    return this;
  }
  // Tubo ou poste redondo entre dois pontos
  rod(a, b, r, o = {}) {
    this.set(o.col || C.metalD, o.layer ?? L.RUST, o.rough ?? 0.7, o.metal ?? 0.7);
    this.g.tube([a, b], o.taper ? [r, r * o.taper] : r, o.seg ?? 8, { cap0: true, cap1: true, us: o.us ?? 1, vs: o.vs ?? 1, capMat: o.capMat });
    if (o.far) this.f.tube([a, b], r * 1.1, 4);
    if (o.solid) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      this.push(new Matrix4().compose(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(new Vector3(0, 1, 0), V.set((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l)), S1.set(1, 1, 1)));
      this.cols.push({ t: 'c', r, h: l / 2, m: this.M.clone(), mat: o.mat || 'metal', thin: o.thin });
      this.pop();
    }
    return this;
  }
  // Fio ou corda com barriga
  wire(a, b, sag, r = 0.012, col = C.rubber) {
    const n = 9, p = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    }
    this.g.set(col, L.ROPE, 1).tube(p, r, 5);
    return this;
  }
  // Heras e musgo caindo de uma parede (plano xy local, face para +z)
  ivy(x, y, z, yaw, w, h, n = 40, col = C.green) {
    const R = this.r;
    this.push(x, y, z, 0, yaw, 0);
    const st = Math.max(2, Math.round(w / 0.45));
    for (let s = 0; s < st; s++) {
      const x0 = (s / (st - 1 || 1) - 0.5) * w + R.range(-0.1, 0.1), len = h * R.range(0.4, 1), p = [];
      for (let i = 0; i <= 6; i++) p.push([x0 + Math.sin(i * 1.3 + s) * 0.07, -(i / 6) * len, 0.025]);
      this.g.set(C.woodD, L.BARK, 1).tube(p, 0.012, 4);
      const m = Math.round(n / st);
      for (let i = 0; i < m; i++) {
        const t = R.next(), a = R.range(-0.9, 0.9), q = R.range(0.07, 0.15), k = R.range(0.6, 1.25), lx = x0 + Math.sin(t * 7.8 + s) * 0.07 + R.range(-0.16, 0.16), ly = -t * len;
        this.g.set(col.map((v) => v * k), L.LEAF, 0.9).push(lx, ly, R.range(0.03, 0.10), R.range(-0.5, 0.3), a, R.range(-0.6, 0.6));
        const b = this.g.count;
        for (const [px, py, pz] of [[0, 0.02, 0], [-q * 0.62, -q * 0.45, 0.02], [0, -q * 1.25, 0.015], [q * 0.62, -q * 0.45, 0.02], [0, -q * 0.5, 0.045]]) this.g.v(px, py, pz, px * 2.2, 0.35, 1, px * 3 + 0.5, py * 3, 1);
        for (const [i0, i1] of [[0, 1], [1, 2], [2, 3], [3, 0]]) this.g.tri(b + 4, b + i0, b + i1);
        this.g.pop();
      }
    }
    this.pop();
    return this;
  }

  // ---- Objetos de cena ----
  crate(x, y, z, s = 0.7, o = {}) {
    this.push(x, y, z, 0, o.yaw ?? this.r.range(-0.3, 0.3), 0);
    const col = o.col || C.woodG, e = 0.05;
    this.set(col.map((v) => v * 0.8), L.PLANK, 1);
    this.g.push(0, s * 0.45, 0).box(s - 0.03, s * 0.9 - 0.03, s - 0.03, { bevel: 0.01, us: 1.3, ou: x }).pop();
    this.g.set(col, L.PLANK, 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.g.push((sx * (s - e)) / 2, s * 0.45, (sz * (s - e)) / 2).box(e * 1.5, s * 0.92, e * 1.5, { bevel: 0.008, us: 1.4 }).pop();
    for (const sy of [0.04, 0.86]) for (const k of [0, 1]) for (const sd of [-1, 1]) this.g.push(k ? (sd * (s - e * 0.4)) / 2 : 0, s * sy, k ? 0 : (sd * (s - e * 0.4)) / 2, 0, k ? Math.PI / 2 : 0, 0).box(s, 0.09, e * 0.8, { bevel: 0.008, us: 1.4 }).pop();
    this.push(0, s * 0.45, 0);
    this.cb(s / 2, s * 0.45, s / 2, { mat: 'wood' });
    this.pop();
    this.pop();
    return this;
  }
  barrel(x, y, z, o = {}) {
    const r = o.r ?? 0.29, h = o.h ?? 0.86;
    this.push(x, y, z, o.rx || 0, o.yaw || 0, o.rz || 0);
    if (o.wood) {
      this.g.set(C.wood, L.PLANK, 1).lathe([[0.001, 0.02], [r * 0.84, 0.02], [r * 0.86, 0], [r, h * 0.35], [r, h * 0.65], [r * 0.86, h], [r * 0.82, h], [r * 0.82, h - 0.03], [0.001, h - 0.03]], 14, { us: 6, vs: 1 });
      this.g.set(C.iron, L.RUST, 0.7, 0.8);
      for (const t of [0.12, 0.34, 0.66, 0.88]) this.g.lathe([[r * (t < 0.2 || t > 0.8 ? 0.925 : 1.012), h * t - 0.022], [r * (t < 0.2 || t > 0.8 ? 0.945 : 1.012), h * t + 0.022]], 14, { us: 4 });
    } else {
      this.g.set(o.col || C.rust, L.RUST, 0.75, 0.5).lathe([[0.001, 0.01], [r * 0.97, 0.01], [r, 0], [r, h * 0.32], [r * 1.03, h * 0.335], [r, h * 0.35], [r, h * 0.65], [r * 1.03, h * 0.665], [r, h * 0.68], [r, h], [r * 0.96, h], [r * 0.95, h - 0.025], [0.001, h - 0.025]], 16, { us: 3, vs: 1 });
    }
    this.cc(r, h, { mat: o.wood ? 'wood' : 'metal' });
    this.pop();
    return this;
  }
  table(x, y, z, w, d, h = 0.76, o = {}) {
    this.push(x, y, z, o.rx || 0, o.yaw || 0, o.rz || 0);
    this.planks(0, h, 0, w, d, { along: 'x', bw: 0.16, th: 0.04, col: o.col || C.wood, solid: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.beam([sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)], [sx * (w / 2 - 0.08), h, sz * (d / 2 - 0.08)], 0.07, 0.07, { col: o.col || C.wood });
    this.beam([-w / 2 + 0.08, h - 0.08, d / 2 - 0.08], [w / 2 - 0.08, h - 0.08, d / 2 - 0.08], 0.03, 0.09, { col: o.col || C.wood }).beam([-w / 2 + 0.08, h - 0.08, -d / 2 + 0.08], [w / 2 - 0.08, h - 0.08, -d / 2 + 0.08], 0.03, 0.09, { col: o.col || C.wood });
    this.push(0, h / 2, 0);
    this.cb(w / 2, h / 2 + 0.02, d / 2, { mat: 'wood' });
    this.pop();
    this.pop();
    return this;
  }
  chair(x, y, z, yaw, o = {}) {
    this.push(x, y, z, o.rx || 0, yaw, o.rz || 0);
    const c = o.col || C.wood;
    for (const sx of [-1, 1]) {
      this.beam([sx * 0.19, 0, 0.18], [sx * 0.18, 0.44, 0.17], 0.04, 0.04, { col: c });
      this.beam([sx * 0.19, 0, -0.18], [sx * 0.17, 0.92, -0.22], 0.04, 0.04, { col: c });
    }
    this.planks(0, 0.45, 0, 0.42, 0.4, { along: 'x', bw: 0.1, th: 0.025, col: c, solid: false });
    for (const q of [0.62, 0.76, 0.88]) this.beam([-0.18, q, -0.2 - q * 0.025], [0.18, q, -0.2 - q * 0.025], 0.02, 0.07, { col: c });
    this.pop();
    return this;
  }
  // Estante com objetos variados
  shelf(x, y, z, yaw, w, h, o = {}) {
    const d = o.d ?? 0.34, n = o.n ?? 4, c = o.col || C.woodG, R = this.r;
    this.push(x, y, z, 0, yaw, 0);
    for (const s of [-1, 1]) this.beam([(s * w) / 2, 0, 0], [(s * w) / 2, h, 0], 0.04, d, { col: c });
    for (let i = 0; i < n; i++) {
      const sy = 0.12 + (i / (n - 1)) * (h - 0.2);
      this.planks(0, sy, 0, w, d, { along: 'x', bw: d / 2, th: 0.025, col: c, solid: false });
      if (o.empty) continue;
      for (let px = -w / 2 + 0.12; px < w / 2 - 0.1; px += R.range(0.1, 0.24)) {
        const k = R.next();
        if (k < 0.3) this.books(px, sy + 0.0125, 0, 1 + R.int(3));
        else if (k < 0.55) this.jar(px, sy + 0.0125, R.range(-0.05, 0.05), R.pick([C.brass, C.green, C.cream, C.rust]));
        else if (k < 0.72) this.g.set(R.pick([C.khaki, C.red, C.metal, C.navy]), L.PAINT, 0.8, 0.2).push(px, sy + 0.07, 0, 0, R.range(-0.4, 0.4), 0).box(0.13, 0.12, 0.18, { bevel: 0.01, us: 0.5 }).pop();
      }
    }
    this.push(0, h / 2, 0);
    this.cb(w / 2, h / 2, d / 2, { mat: 'wood' });
    this.pop();
    this.pop();
    return this;
  }
  books(x, y, z, n) {
    const R = this.r;
    for (let i = 0; i < n; i++) this.g.set(R.pick([C.red, C.navy, C.olive, C.leather, C.teal]), L.LEATHER, 0.9).push(x + i * 0.045, y + 0.115, z, 0, 0, i === n - 1 && n > 1 ? -0.18 : 0).box(0.038, 0.23, 0.16, { bevel: 0.006, us: 2 }).set(C.paper, L.PAPER, 1).push(0.001, 0.002, 0.004).box(0.03, 0.222, 0.156, { bevel: 0 }).pop().pop();
    return this;
  }
  jar(x, y, z, col = C.cream) {
    this.g.set(col, L.PLASTIC, 0.35, 0).push(x, y, z).lathe([[0.001, 0.002], [0.042, 0], [0.047, 0.02], [0.047, 0.10], [0.032, 0.125], [0.032, 0.14]], 10).set(C.iron, L.RUST, 0.5, 0.8).lathe([[0.035, 0.137], [0.035, 0.155], [0.001, 0.156]], 10).pop();
    return this;
  }
  // Lampião; se aceso, vira ponto de luz
  lantern(x, y, z, o = {}) {
    const g = this.g;
    g.push(x, y, z).set(o.col || C.brass, L.RUST, 0.5, 0.8).lathe([[0.001, 0], [0.075, 0], [0.08, 0.02], [0.07, 0.05], [0.045, 0.06]], 12).push(0, 0.2, 0).lathe([[0.045, 0], [0.06, 0.015], [0.05, 0.05], [0.02, 0.07], [0.001, 0.072]], 12).pop();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      g.tube([[Math.cos(a) * 0.062, 0.05, Math.sin(a) * 0.062], [Math.cos(a) * 0.066, 0.13, Math.sin(a) * 0.066], [Math.cos(a) * 0.055, 0.21, Math.sin(a) * 0.055]], 0.004, 4);
    }
    g.tube([[-0.07, 0.2, 0], [-0.055, 0.31, 0], [0, 0.345, 0], [0.055, 0.31, 0], [0.07, 0.2, 0]], 0.004, 4);
    g.set(o.lit ? C.glow : C.cream, L.SMOOTH, 0.3, 0, o.lit ? 6 : 0).push(0, 0.06, 0).lathe([[0.03, 0], [0.046, 0.04], [0.046, 0.09], [0.032, 0.14]], 10).pop().pop();
    if (o.lit) this.lamps.push({ p: this.pt(x, y + 0.14, z), r: o.r ?? 7, c: [1, 0.62, 0.28], k: o.k ?? 1 });
    return this;
  }
  // Barraca de lona sobre estrutura; ruin rasga e derruba parte
  tent(x, z, yaw, o = {}) {
    const w = o.w ?? 2.6, l = o.l ?? 3.4, h = o.h ?? 1.95, col = o.col || C.olive, ruin = o.ruin || 0, R = this.r, s0 = R.next() * 9;
    this.on(x, z, yaw, () => {
      for (const s of [-1, 1]) {
        const y = s < 0 && ruin > 0.5 ? h * 0.45 : h;
        this.beam([0, -0.1, (s * l) / 2], [0, y, (s * l) / 2], 0.055, 0.055, { col: C.wood, solid: true, thin: true });
      }
      this.beam([0, ruin > 0.5 ? h * 0.45 : h, -l / 2 - 0.1], [0, h, l / 2 + 0.1], 0.05, 0.05, { col: C.wood });
      for (const s of [-1, 1]) {
        const fy = (u, v) => {
          const rz = (v - 0.5) * (l + 0.16), top = (ruin > 0.5 ? h * 0.45 + (h * 0.55) * v : h) + 0.03, sag = Math.sin(v * Math.PI) * 0.09 * (0.5 + u) + Math.sin(v * 9 + s0) * 0.02 * u;
          return [s * (0.02 + u * (w / 2)), top * (1 - u) + 0.05 * u - sag * (1 - u * 0.6), rz];
        };
        this.g.set(col, L.CANVAS, 1).sheet(6, 8, fy, { two: true, rect: [0, 0, w * 0.6, l * 0.6], ao: (u) => 1 - 0.3 * u, tint: (u, v) => 0.86 + 0.2 * vnoise2(u * 4 + s0, v * 6, 5) });
        this.hull([fy(0, 0), fy(0, 1), fy(1, 0), fy(1, 1), ...[fy(0, 0), fy(0, 1), fy(1, 0), fy(1, 1)].map((p) => [p[0] - s * 0.05, p[1] - 0.05, p[2]])], { mat: 'cloth', thin: true });
        for (const v of [0, 0.5, 1]) {
          const p = fy(1, v);
          this.wire([p[0], p[1], p[2]], [p[0] + s * 0.45, this.h(p[0] + s * 0.45, p[2]) + 0.02, p[2]], 0.01, 0.007, C.khaki);
          this.g.set(C.iron, L.RUST, 0.7, 0.7).tube([[p[0] + s * 0.45, -0.08, p[2]], [p[0] + s * 0.5, 0.1, p[2]]], 0.012, 5);
        }
      }
      // Fundo fechado
      const b = ruin > 0.5 ? h * 0.45 : h;
      this.g.set(col.map((v) => v * 0.9), L.CANVAS, 1).sheet(6, 4, (u, v) => [(u - 0.5) * w * (1 - v), v * b, -l / 2 + Math.sin(u * 9) * 0.02], { two: true, rect: [0, 0, 1.4, 1] });
      this.f.set(col, L.CANVAS, 1).sheet(1, 1, (u, v) => [u * (w / 2), h * (1 - u), (v - 0.5) * l], { two: true }).sheet(1, 1, (u, v) => [-u * (w / 2), h * (1 - u), (v - 0.5) * l], { two: true });
      o.in?.(this);
    });
    return this;
  }
  cot(x, y, z, yaw, col = C.olive) {
    this.push(x, y, z, 0, yaw, 0);
    for (const s of [-1, 1]) this.beam([s * 0.34, 0.36, -0.95], [s * 0.34, 0.36, 0.95], 0.04, 0.04, { col: C.wood });
    for (const q of [-0.8, 0, 0.8]) {
      this.beam([-0.36, 0, q], [0.34, 0.36, q], 0.03, 0.03, { col: C.wood });
      this.beam([0.36, 0, q], [-0.34, 0.36, q], 0.03, 0.03, { col: C.wood });
    }
    this.g.set(col, L.CANVAS, 1).sheet(5, 8, (u, v) => [(u - 0.5) * 0.7, 0.385 - Math.sin(u * Math.PI) * 0.05, (v - 0.5) * 1.9], { two: true, rect: [0, 0, 0.8, 2] });
    this.g.set(C.cream, L.CLOTH, 1).push(0, 0.42, -0.72).ball(0.24, 0.07, 0.15, 12, 7).pop();
    this.g.set(col.map((v) => v * 0.7), L.CLOTH, 1).sheet(6, 6, (u, v) => [(u - 0.5) * 0.78, 0.40 + Math.sin(u * 5 + v * 3) * 0.015 - Math.max(0, Math.abs(u - 0.5) - 0.42) * 2.4, 0.05 + v * 0.85], { two: true, rect: [0, 0, 1.4, 1.4] });
    this.push(0, 0.2, 0);
    this.cb(0.36, 0.2, 0.95, { mat: 'cloth' });
    this.pop();
    this.pop();
    return this;
  }
  papers(x, y, z, n = 4, s = 0.5) {
    const R = this.r;
    for (let i = 0; i < n; i++) this.g.set(R.pick([C.paper, C.cream, C.white]), L.PAPER, 1).push(x + R.range(-s, s) * 0.5, y + 0.004 + i * 0.002, z + R.range(-s, s) * 0.5, 0, R.range(0, 6), 0).box(0.21, 0.002, 0.29, { bevel: 0, us: 1 }).pop();
    return this;
  }
  // Pilha de sacos
  sacks(x, y, z, yaw, rows = 3, cols = 4, col = C.khaki) {
    this.push(x, y, z, 0, yaw, 0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols - (j % 2); i++) {
      this.g.set(col.map((v) => v * this.r.range(0.82, 1.1)), L.CANVAS, 1).push((i - (cols - 1 - (j % 2)) / 2) * 0.55, 0.11 + j * 0.2, 0, 0, this.r.range(-0.08, 0.08), 0).ball(0.3, 0.12, 0.19, 12, 7, (d) => 1 + 0.12 * Math.abs(d[0]) ** 4, { us: 2 }).pop();
    }
    this.push(0, rows * 0.1, 0);
    this.cb((cols * 0.55) / 2, rows * 0.1, 0.19, { mat: 'sand' });
    this.pop();
    this.pop();
    return this;
  }
  // Marco de pedra empilhada
  cairn(x, z, n = 5, s = 0.42) {
    this.on(x, z, this.r.range(0, 6), () => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const k = s * (1 - i / (n + 1));
        this.g.set(this.r.pick([C.stone, C.stoneD, C.stoneL]), L.ROCK, 1).push(this.r.range(-0.03, 0.03), y + k * 0.3, this.r.range(-0.03, 0.03), 0, i * 1.9, 0).rock(k, k * 0.36, k * 0.86, i + n, 10).pop();
        y += k * 0.6;
      }
      this.cc(s * 0.7, y, { mat: 'stone' });
    });
    return this;
  }

  // ---- Conteúdo jogável ----
  // Recipiente: kind = modelo, items = [[id, n]], lock = ferramenta exigida
  box(kind, x, y, z, yaw, items, o = {}) {
    this.loot.push({ ...o, kind, id: `${this.id}:${o.id ?? this.loot.length}`, p: this.pt(x, y, z), yaw: this.yawAt(yaw), q: this.rotAt(yaw), items });
    return this;
  }
  // Objeto de leitura
  // Estrutura do jogador já montada no lugar (fogueira, bancada, baú…): kind, posição e opções de Construction.spawn
  fix(id, kind, x, y, z, yaw, o = {}) {
    const p = this.pt(x, y, z);
    this.fixed.push({ id: `${this.id}:${id}`, k: kind, x: this.x + p[0], y: this.y + p[1], z: this.z + p[2], yaw: this.yawAt(yaw), ...o });
    return this;
  }
  // Área coberta: protege da chuva e acalma o som. dark: quanto o interior escurece (0 a 1)
  // top: altura até onde o interior fica livre de musgo, neve e chuva
  roof(x, y, z, hx, hz, h, yaw = 0, dark = 0, top = h * 0.86) {
    const p = this.pt(x, y, z);
    this.roofs.push({ x: this.x + p[0], y: this.y + p[1], z: this.z + p[2], hx, hz, h, yaw: this.yawAt(yaw), dark, top });
    return this;
  }
  // Piso sem grama nem plantas
  zone(x, z, r) {
    const p = this.pt(x, 0, z);
    this.zones.push([this.x + p[0], this.z + p[2], r]);
    return this;
  }
  note(id, x, y, z, yaw, model = 'folha', o = {}) {
    this.notes.push({ id, p: this.pt(x, y, z), yaw: this.yawAt(yaw), q: this.rotAt(yaw), model, ...o });
    return this;
  }
  spot(id, x, y, z, yaw = 0) {
    const p = this.pt(x, y, z);
    this.spots[id] = { x: this.x + p[0], y: this.y + p[1], z: this.z + p[2], yaw: this.yawAt(yaw) };
    return this;
  }
  // Giro completo de um objeto virado para yaw, com a inclinação do piso em que ele está
  rotAt(yaw) {
    const q = new Quaternion();
    this.M.decompose(new Vector3(), q, new Vector3());
    return q.multiply(new Quaternion(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)));
  }
  yawAt(yaw) {
    const e = this.M.elements;
    return Math.atan2(e[8], e[10]) + yaw;
  }
  lamp(x, y, z, r, c, k = 1, o = {}) {
    this.lamps.push({ p: this.pt(x, y, z), r, c, k, ...o });
    return this;
  }
  smoke(x, y, z, o = {}) {
    this.smokes.push({ p: this.pt(x, y, z), ...o });
    return this;
  }
}
export { L, srgb, Matrix4, Vector3, vnoise2 };
