// Cavernas em jogo: a mais próxima fica ativa — abre o relevo, desenha a rocha, liga a luz assada — e todas respondem por piso, água e lava.
import { BufferGeometry, BufferAttribute, Mesh, Group, Sphere, Vector3, Data3DTexture, DataTexture, RGBAFormat, RGFormat, UnsignedByteType, HalfFloatType, LinearFilter, ClampToEdgeWrapping, DataUtils } from 'three';
import { RAPIER } from '../../physics/physics-world.js';
import { LAYER_REFL } from '../../render/shadows.js';
import { U } from '../../render/uniforms.js';
import { shellMat, mouthMat, shellU } from './shell.js';
import { poolMesh, iceMesh, lavaMesh } from './fluids.js';
import { CaveLife } from './life.js';
import { HALF } from '../world-data.js';
import { bus } from '../../utils/events.js';
import { clamp, damp, lerp, smoothstep } from '../../utils/math.js';

const RANGE = 430, FLOOR = { 0: 'sand', 6: 'snow', 8: 'ash', 11: 'gravel' };
const TEMP = { c_mar: 20, c_violeta: 17, c_gelo: -3, c_fogo: 41, c_sombra: 19 }, MIST = { c_mar: 0.0055, c_violeta: 0.0065, c_gelo: 0.006, c_fogo: 0.009, c_sombra: 0.010 };

export class Caves {
  constructor(g) {
    this.g = g;
    this.life = new CaveLife(g, this);
    this.all = Object.values(g.caveData);
    // Bocas e claraboias como obstáculo para os bichos
    this.mouths = this.all.flatMap((c) => c.holes.map((h) => ({ x: h.x, z: h.z, r: Math.max(h.dark.r[0], h.dark.r[2]) + 0.8, hard: 1 })));
    this.gate = false; // jogador na soleira: a câmera ignora o relevo de cima
    this.cur = null;
    this.t = 0;
    this.k = 0; // câmera debaixo da terra 0..1
    this.eye = [0, 0, 0, 1]; // luz própria e parcela do céu onde está a câmera
    this.lum = 1; // claridade média do que se vê: guia a pupila
    this.own = 1; // força da luz própria: a da gruta da maré depende do dia
    this.sees = true;
    this.shell = shellMat(g.terrain);
    this.mouth = mouthMat(g.terrain);
    const ph = g.phys;
    ph.holeAt = (x, y, z) => this.all.some((c) => (x - c.d.x) ** 2 + (z - c.d.z) ** 2 < 8100 && c.holes.some((h) => h.inside(x, y, z)));
    for (const c of this.all) {
      const tile = (v) => Math.floor((v + HALF - 0.5) / 64);
      for (const h of c.holes) {
        const r = Math.max(...h.r) + 1;
        for (let j = tile(h.z - r); j <= tile(h.z + r); j++) for (let i = tile(h.x - r); i <= tile(h.x + r); i++) ph.holeTiles.add(j * 64 + i);
      }
      c.m.ch.forEach((b, i) => ph.addStatic(`G${c.id}${i}`, b[2], b[4], b[5], (p) => p.collider(this.trimesh(c, b), { type: 'cave', id: c.id, surface: FLOOR[c.d.look.floor] || 'rock', mat: 'pedra' })));
      const w = c.d.water, l = c.d.lava;
      if (w && !w.sea) {
        const [x, z] = [0, 2].map((i) => c.world(w.x, w.z)[i]);
        c.pool = { x, z, y: c.d.y + w.y, r: w.r, ice: !!w.ice, heal: w.heal || 0, warm: w.warm || 0 };
        if (w.ice) ph.addStatic(`G${c.id}gelo`, x, z, w.r, (p) => p.collider(RAPIER.ColliderDesc.cylinder(0.15, w.r).setTranslation(x, c.pool.y - 0.15, z).setFriction(0.05), { type: 'cave', id: c.id, floor: 'ice', surface: 'ice', mat: 'gelo' }));
      }
      if (l) c.lava = { y: c.d.y + l.y, r: l.r, pts: c.d.trench.pts.map(([a, b]) => [c.world(a, b)[0], c.world(a, b)[2]]) };
      c.win = this.windows(c);
      g.explore?.addCave(c.id, c.d.x, c.d.y, c.d.z);
      g.zones.add('G' + c.id, c.d.x, c.d.z, 5.5, false);
    }
  }
  trimesh(c, b) {
    const map = new Map(), v = [], ix = new Uint32Array(b[1]);
    for (let i = 0; i < b[1]; i++) {
      const s = c.ix[b[0] + i];
      let k = map.get(s);
      if (k === undefined) {
        map.set(s, (k = v.length / 3));
        v.push(c.pos[s * 3], c.pos[s * 3 + 1], c.pos[s * 3 + 2]);
      }
      ix[i] = k;
    }
    return RAPIER.ColliderDesc.trimesh(new Float32Array(v), ix).setFriction(0.85).setRestitution(0.05);
  }
  // Molduras por onde o sol entra: elipse no plano do relevo, começo do teto do túnel e poço da claraboia
  windows(c) {
    const H = this.g.world, d = c.d, s = Math.sin(d.yaw), k = Math.cos(d.yaw), W = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
    for (const h of c.holes) {
      if (!h.mouth) {
        W[4] = [h.x, H.heightAt(h.x, h.z), h.z, 1];
        W[5] = [0, 0, d.shafts[0].r, W[4][1] - d.y - d.shafts[0].y0 - 1.16];
        continue;
      }
      // Inclinação média do relevo em volta da abertura
      const q = h.dark, e = 3, n = [H.heightAt(q.x - e, q.z) - H.heightAt(q.x + e, q.z), 2 * e, H.heightAt(q.x, q.z - e) - H.heightAt(q.x, q.z + e)], l = Math.hypot(...n), N = n.map((v) => v / l), hz = Math.hypot(N[0], N[2]);
      W[0] = [q.x, q.y, q.z, 1];
      W[1] = [N[0], N[2], q.r[0] * 1.05, 1.08 / Math.hypot(hz / q.r[1], N[1] / q.r[2])];
      for (let z = -4; z < 14; z += 0.5) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of d.paths) for (let i = 1; i < p.length; i++) {
          const a = p[i - 1], b = p[i];
          if (z < Math.min(a[1], b[1]) || z > Math.max(a[1], b[1]) || a[1] > 14) continue;
          const t = (z - a[1]) / (b[1] - a[1] || 1), v = (m) => lerp(a[m], b[m], t);
          x0 = Math.min(x0, v(0) - v(3));
          x1 = Math.max(x1, v(0) + v(3));
          y0 = Math.min(y0, v(2));
          y1 = Math.max(y1, v(2) + v(4));
        }
        const x = (x0 + x1) / 2, [X, , Z] = c.world(x, z);
        if (y1 > 0 && H.heightAt(X, Z) > d.y + y1 + 0.2) {
          W[2] = [X, d.y + (y0 + y1) / 2, Z, 1];
          W[3] = [-s, -k, ((x1 - x0) / 2) * 1.1, ((y1 - y0) / 2) * 1.15];
          break;
        }
      }
    }
    return W;
  }

  // Um exemplar de cada fluido, para compilar antes da hora
  samples() {
    const L = [];
    for (const c of this.all) {
      const m = c.lava ? lavaMesh(c, this.g.water) : c.pool ? (c.pool.ice ? iceMesh : poolMesh)(c, this.g.water) : null;
      if (!m) continue;
      m.geometry.dispose();
      L.push(m.material);
    }
    return L;
  }

  // ---- Placa de vídeo: criado na primeira aproximação e guardado ----
  gpu(c) {
    if (c.gpu) return c.gpu;
    const G = (c.gpu = { group: new Group(), mesh: [] }), P = new BufferAttribute(c.pos, 3), N = new BufferAttribute(c.nor, 4, true), K = new BufferAttribute(c.k, 4, true);
    for (const b of c.m.ch) {
      const g = new BufferGeometry();
      g.setAttribute('position', P);
      g.setAttribute('normal', N);
      g.setAttribute('aK', K);
      g.setIndex(new BufferAttribute(c.ix.subarray(b[0], b[0] + b[1]), 1));
      g.boundingSphere = new Sphere(new Vector3(b[2], b[3], b[4]), b[5]);
      const m = new Mesh(g, b[6] ? this.mouth : this.shell);
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      m.renderOrder = 4;
      m.layers.enable(LAYER_REFL);
      G.group.add(m);
      G.mesh.push(m);
    }
    const [nx, ny, nz] = c.m.vol.n, t = (G.vol = new Data3DTexture(c.vol, nx, ny, nz));
    t.format = RGBAFormat;
    t.type = UnsignedByteType;
    t.minFilter = t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    if (c.d.water?.sea) G.floor = this.floorTex(c);
    const w = this.g.water;
    if (c.pool) G.group.add(c.pool.ice ? iceMesh(c, w) : poolMesh(c, w));
    if (c.lava) G.group.add(lavaMesh(c, w));
    return G;
  }
  // Piso da gruta da maré para a cor e a espuma do mar lá dentro: altura dilatada + dentro/fora
  floorTex(c) {
    const [w, h] = c.m.floor, a = new Float32Array(w * h), on = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (c.fl[i] !== -32768) {
      a[i] = c.d.y + c.fl[i] / 100;
      on[i] = 1;
    }
    const inn = on.slice();
    for (let it = 0; it < 5; it++) {
      const o = on.slice(), s = a.slice();
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (o[i]) continue;
        let t = 0, n = 0;
        for (const j of [i - 1, i + 1, i - w, i + w]) if (o[j]) {
          t += s[j];
          n++;
        }
        if (n) {
          a[i] = t / n;
          on[i] = 1;
        }
      }
    }
    const d = new Uint16Array(w * h * 2);
    for (let i = 0; i < w * h; i++) {
      d[i * 2] = DataUtils.toHalfFloat(on[i] ? a[i] : -2);
      d[i * 2 + 1] = DataUtils.toHalfFloat(inn[i]);
    }
    const t = new DataTexture(d, w, h, RGFormat, HalfFloatType);
    t.minFilter = t.magFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  use(c) {
    if (this.cur === c) return;
    const g = this.g;
    if (this.cur) g.scene.remove(this.cur.gpu.group);
    this.cur = c;
    const O = U.uCvO.value, S = U.uCvS.value, W = U.uCvW.value;
    if (!c) {
      O.w = 0;
      g.terrain.setHoles([]);
      U.uCvG.value.w = 0;
      return;
    }
    const G = this.gpu(c), { n, o, s, m } = c.m.vol, L = c.d.look;
    g.scene.add(G.group);
    U.uCvT.value = G.vol;
    O.set(o[0], o[1], o[2], 1);
    S.set(1 / (n[0] * s), 1 / (n[1] * s), 1 / (n[2] * s), m);
    c.win.forEach((w, i) => W[i].set(...w));
    shellU.uCw.value.set(L.wall, L.floor, L.wet, L.kind);
    shellU.uCt.value.set(...L.tint);
    shellU.uCf.value.set(...L.ftint);
    shellU.uCy.value = c.d.y;
    if (c.pool) shellU.uCq.value.set(c.pool.x, c.pool.z, c.pool.r, c.pool.y);
    else shellU.uCq.value.set(0, 0, 0, -99);
    U.uCvK.value.set(0, MIST[c.id], L.kind, 0);
    const F = G.floor, b = c.m.bb, [fw, fh, fs] = c.m.floor;
    U.uCvF.value = F || U.uCvF.value;
    U.uCvG.value.set(b[0] - fs / 2, b[2] - fs / 2, 1 / (fw * fs), F ? 1 / (fh * fs) : 0);
    g.terrain.setHoles(c.holes, c.d.yaw);
  }

  // ---- Consultas ----
  // Referência para montar o conteúdo: origem na boca e um mundo cujo relevo é o piso da caverna
  site(id) {
    const c = this.g.caveData[id], b = c.m.bb, w = this.g.world;
    const floor = (x, z) => {
      let f = c.floorAt(x, z);
      // Encostado na parede vale o piso mais próximo
      for (let r = 0.5; f === null && r < 3; r += 0.5) for (let i = 0; i < 8 && f === null; i++) f = c.floorAt(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r);
      return f ?? w.heightAt(x, z);
    };
    return { x: c.d.x, y: c.d.y, z: c.d.z, r: 60, bb: b, w: { heightAt: floor } };
  }
  // Piso de qualquer caverna perto da altura pedida (mesmo sem ela estar ativa)
  floorNear(x, z, y) {
    for (const c of this.all) if (c.inBox(x, y, z, 1.5)) {
      const f = c.floorAt(x, z);
      if (f !== null && Math.abs(f - y) < 3) return f;
    }
    return null;
  }
  // Caverna que contém o ponto (debaixo do relevo e dentro da malha)
  at(x, y, z, dep = 0.5) {
    const h = this.g.world.heightAt(x, z);
    if (h - y < dep) return null;
    for (const c of this.all) if (c.inBox(x, y, z, 0.5) && c.floorAt(x, z) !== null) return c;
    return null;
  }
  floorAt(x, z) {
    return this.cur?.floorAt(x, z) ?? null;
  }
  // Nível d'água lá dentro; null quando o ponto pertence ao mundo de fora
  waterAt(x, z, inside) {
    const c = this.cur;
    if (!c || (!inside && !c.d.water?.sea)) return null;
    const f = c.floorAt(x, z);
    if (f === null) return null;
    if (!inside) {
      // Soleira da gruta: o relevo ainda é praia, mas o canal já tem mar
      const h = this.g.world.heightAt(x, z);
      if (h < 0 || h - f > 2.6) return null;
    }
    if (c.d.water?.sea) return f < 0.02 ? 0.05 + 0.05 * Math.sin(U.uTime.value * 0.62 + x * 0.05) : -Infinity;
    const p = c.pool;
    return p && !p.ice && (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r ? p.y : -Infinity;
  }
  // Superfície que espelha a caverna: mar, poço ou gelo
  mirrorAt(x, z) {
    const c = this.cur, p = c?.pool;
    if (!c) return null;
    if (p) return (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r ? p.y : null;
    const w = this.waterAt(x, z, true);
    return w !== null && w > -100 ? 0.05 : null;
  }
  get surface() {
    return this.cur ? FLOOR[this.cur.d.look.floor] || 'rock' : 'rock';
  }
  // Distância horizontal ao leito de lava e altura dele
  lavaAt(x, z) {
    const l = this.cur?.lava;
    if (!l) return null;
    let d = 1e9;
    for (let i = 1; i < l.pts.length; i++) {
      const [ax, az] = l.pts[i - 1], bx = l.pts[i][0] - ax, bz = l.pts[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz));
      d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t));
    }
    return { d, y: l.y, r: l.r };
  }
  get temp() {
    return this.cur ? TEMP[this.cur.id] : 17;
  }
  get echo() {
    return this.cur ? this.cur.d.echo * this.k : 0;
  }

  // Posição de partida salva dentro de uma caverna
  enter(p) {
    this.reset();
    this.sync(p.x, p.y, p.z);
  }
  reset() {
    this.g.player.ctrl.inCave = false;
    this.t = 0;
  }
  sync(x, y, z) {
    this.pick(x, z);
    const c = this.at(x, y + 0.9, z);
    if (c) {
      this.use(c);
      this.g.player.ctrl.inCave = true;
    }
    this.k = c ? 1 : 0;
    this.first = true;
  }
  pick(x, z) {
    let b = null, bd = RANGE;
    for (const c of this.all) {
      const q = c.m.bb, d = Math.hypot(Math.max(q[0] - x, 0, x - q[3]), Math.max(q[2] - z, 0, z - q[5])) - (c === this.cur ? 25 : 0);
      if (d < bd) {
        bd = d;
        b = c;
      }
    }
    this.use(b);
  }

  update(dt) {
    this.life.update(dt);
    const g = this.g, P = g.player.ctrl, p = P.pos;
    if ((this.t -= dt) <= 0 && !P.inCave) {
      this.t = 0.6;
      this.pick(p.x, p.z);
    }
    const c = this.cur, was = P.inCave;
    if (!c) {
      P.inCave = this.gate = false;
      this.view(null, dt);
      return;
    }
    const y = p.y + 0.9, dep = g.world.heightAt(p.x, p.z) - y;
    P.inCave = c.inBox(p.x, y, p.z, 1.5) && dep > (was ? 0.1 : 0.6);
    if (P.inCave !== was) bus.emit(P.inCave ? 'caveIn' : 'caveOut', { id: c.id });
    this.gate = P.inCave || c.holes.some((h) => (h.x - p.x) ** 2 + (h.z - p.z) ** 2 < 170);
    this.view(c, dt);
  }
  // Tudo que depende de onde está a câmera
  view(c, dt) {
    const g = this.g, e = g.camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], K = U.uCvK.value, T = g.terrain;
    let want = 0;
    if (c && c.inBox(x, y, z, 1)) want = smoothstep(0.3, 1.8, g.world.heightAt(x, z) - y);
    this.k = this.first ? want : damp(this.k, want, 5, dt);
    if (this.k < 0.002) this.k = 0;
    const L = c && want > 0 ? c.light(x, y, z, _l) : ((_l[0] = _l[1] = _l[2] = 0), (_l[3] = 1), _l);
    if (c) this.own = c.d.water?.sea || c.d.day ? lerp(0.10, 1, clamp(1 - (g.sky.night || 0))) : 1;
    for (let i = 0; i < 4; i++) this.eye[i] = this.first ? L[i] : damp(this.eye[i], L[i] * (i < 3 ? this.own : 1), 2.2, dt);
    if (want > 0) this.gaze(c, x, y, z, e, dt);
    this.first = false;
    K.x = this.k;
    if (!c) {
      this.sees = true;
      this.hide(false, false, false);
      return;
    }
    // Lava respira: a claridade assada acompanha
    U.uCvS.value.w = c.m.vol.m * (c.lava ? 0.93 + 0.05 * Math.sin(g.t * 1.1) + 0.03 * Math.sin(g.t * 2.7 + 1) : this.own);
    T.openHoles(_v.set(x, y, z));
    const under = want > 0.5, sees = !under || c.sees(x, y, z);
    this.sees = sees;
    const show = under || T.anyOpen;
    c.gpu.group.visible = show;
    this.hide(show, under && !sees, !!c.d.water?.sea);
  }
  // Média (em escala logarítmica) da claridade ao longo do olhar, até a parede: túnel escuro abre a pupila, saída iluminada fecha
  gaze(c, x, y, z, e, dt) {
    const A = U.uAmb.value[2], sky = (A.x * 0.3 + A.y * 0.5 + A.z * 0.2) * 1.4;
    let s = 0, n = 0;
    for (const [d, w] of GAZE) {
      const X = x - e[8] * d, Y = y - e[9] * d, Z = z - e[10] * d, f = c.floorAt(X, Z), out = Y > this.g.world.heightAt(X, Z);
      if (d && !out && (f === null || Y < f - 0.6)) break;
      const l = out ? null : c.light(X, Y, Z, _g);
      s += Math.log((l ? (l[0] * 0.3 + l[1] * 0.5 + l[2] * 0.2) * this.own + l[3] * sky : sky) + 0.004) * w;
      n += w;
      if (out) break;
    }
    const v = Math.exp(s / n);
    this.lum = this.first ? v : damp(this.lum, v, 2.6, dt);
  }
  // No fundo da caverna nada lá de fora aparece: relevo, céu, mata e mar saem da conta
  hide(deep, off, sea) {
    const g = this.g;
    g.veg.setDeep(deep, off);
    if (this.offed === off && this.sea0 === sea) return;
    this.offed = off;
    this.sea0 = sea;
    g.terrain.mesh.visible = !off;
    g.sky.mesh.visible = !off;
    g.grass.off = off;
    g.grass.key = null;
    for (const m of g.water.group.children) m.visible = !off || (sea && m === g.water.ocean);
    if (g.volcano?.mesh) g.volcano.mesh.visible = !off;
  }
}
const _v = new Vector3(), _l = [0, 0, 0, 1], _g = [0, 0, 0, 1];
const GAZE = [[0, 1], [3, 1], [6.5, 1], [11, 0.9], [17, 0.7], [25, 0.5]]; // distância e peso de cada amostra do olhar
