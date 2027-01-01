// Mundo físico (Rapier): passo fixo com interpolação, relevo em blocos, colisores sob demanda, corpos dinâmicos e flutuação.
import RAPIER from '@dimforge/rapier3d-compat';
import { inflateRaw, embedded } from '../utils/pack.js';
import { N, HALF } from '../world/world-data.js';
import { SPECIES, PLANTS, ROCKS } from '../world/tree-models.js';
import { trunkLobes, rootHulls } from '../utils/clip-geo.js';

const G = { STATIC: 1, PLAYER: 2, DYN: 4, ANIMAL: 8, DEBRIS: 16, NOCAM: 32, WATER: 64, TREE: 128 };
const grp = (m, f) => ((m << 16) | f) >>> 0;
export const GROUP = {
  STATIC: grp(G.STATIC, 0xffff),
  TREE: grp(G.TREE, 0xffff),
  THIN: grp(G.NOCAM, 0xffff),
  PLAYER: grp(G.PLAYER, G.STATIC | G.TREE | G.DYN | G.ANIMAL | G.NOCAM),
  DYN: grp(G.DYN, G.STATIC | G.TREE | G.DYN | G.PLAYER | G.ANIMAL | G.NOCAM),
  VEIC: grp(G.DYN, G.STATIC | G.TREE | G.DYN | G.PLAYER | G.NOCAM), // bicho não é parede: a pancada é por conta da frota
  // Quem faz força em quem: o corpo do jogador esbarra num barco, mas não o arremessa
  CORPO: grp(G.PLAYER, 0xffff),
  CASCO: grp(0xffff, 0xffff & ~G.PLAYER),
  ASA: grp(G.DYN, G.TREE | G.NOCAM), // asa carregada nos ombros: só árvore atrapalha
  BOLHA: grp(G.DYN, G.STATIC | G.TREE | G.NOCAM), // pano do balão: encosta em paredão e em árvore
  FALL: grp(G.DYN, G.STATIC | G.DYN | G.PLAYER | G.ANIMAL), // tronco que escorrega entre as árvores vizinhas
  DEBRIS: grp(G.DEBRIS, G.STATIC),
  ANIMAL: grp(G.ANIMAL, G.STATIC | G.TREE | G.DYN | G.PLAYER),
  Q_SOLID: grp(0xffff, G.STATIC | G.TREE | G.NOCAM),
  Q_CAM: grp(0xffff, G.STATIC | G.TREE),
  Q_SUN: grp(0xffff, G.STATIC),
  Q_ALL: grp(0xffff, G.STATIC | G.TREE | G.NOCAM | G.DYN | G.ANIMAL),
  Q_FLECHA: grp(0xffff, G.STATIC | G.TREE | G.NOCAM | G.DYN), // bichos têm conta própria, pelo contorno do corpo
  Q_HIT: grp(0xffff, G.STATIC | G.TREE | G.NOCAM | G.DYN | G.ANIMAL),
};
const TILE = 64, STEP = 1 / 60;
export { RAPIER };

export async function initPhysics() {
  globalThis.__rapierWasm = () => inflateRaw(embedded('rapier'), 3082103);
  await RAPIER.init();
}

// Além desta distância do jogador os corpos param; colisores fixos só somem depois dela
export const FREEZE = 26;

class PhysBody {
  constructor(rb, o) {
    this.rb = rb;
    this.o = o;
    const p = rb.translation(), q = rb.rotation();
    this.p0 = [p.x, p.y, p.z];
    this.p1 = [p.x, p.y, p.z];
    this.q0 = [q.x, q.y, q.z, q.w];
    this.q1 = [q.x, q.y, q.z, q.w];
    this.age = 0;
    this.wet = 0;
    this.off = false;
  }
  // Longe do jogador não há terreno nem paredes carregados: o corpo fica parado onde está
  freeze(on) {
    if (this.gone || on === this.off) return;
    this.off = on;
    this.rb.setEnabled(!on);
  }
  // Muda de lugar sem deixar rastro na interpolação
  place(p, q) {
    this.rb.setTranslation({ x: p[0], y: p[1], z: p[2] }, true);
    this.rb.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true);
    this.rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.store();
    this.store();
    this.sync(1);
  }
  store() {
    const p = this.rb.translation(), q = this.rb.rotation(), a = this.p0, b = this.p1, c = this.q0, d = this.q1;
    a[0] = b[0];
    a[1] = b[1];
    a[2] = b[2];
    c[0] = d[0];
    c[1] = d[1];
    c[2] = d[2];
    c[3] = d[3];
    b[0] = p.x;
    b[1] = p.y;
    b[2] = p.z;
    d[0] = q.x;
    d[1] = q.y;
    d[2] = q.z;
    d[3] = q.w;
  }
  sync(a) {
    const m = this.o.mesh;
    if (!m) return;
    const p = this.p0, q = this.p1;
    m.position.set(p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a, p[2] + (q[2] - p[2]) * a);
    const c = this.q0, d = this.q1, s = c[0] * d[0] + c[1] * d[1] + c[2] * d[2] + c[3] * d[3] < 0 ? -1 : 1;
    m.quaternion.set(c[0] + (d[0] * s - c[0]) * a, c[1] + (d[1] * s - c[1]) * a, c[2] + (d[2] * s - c[2]) * a, c[3] + (d[3] * s - c[3]) * a).normalize();
  }
}

export class PhysicsWorld {
  constructor(world, veg) {
    this.w = world;
    this.veg = veg;
    this.rw = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.rw.timestep = STEP;
    this.ev = new RAPIER.EventQueue(true);
    this.info = new Map(); // colisor -> dados do objeto
    this.tiles = new Map();
    this.live = new Map(); // colisores transmitidos por id
    this.statics = new Map();
    this.bodies = new Set();
    this.byBody = new Map();
    this.acc = 0;
    this.alpha = 0;
    this.pre = []; // chamadas a cada passo fixo
    this.sx = 1e9;
    this.sz = 1e9;
    this.waterAt = () => -Infinity;
    this.flow = { x: 0, z: 0 };
    this.onImpact = null;
    this.holeAt = null; // função (x, y, z) -> dentro de abertura de caverna
    this.holeTiles = new Set();
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this.lobes = [];
    this.roots = [];
    this.hulls = ROCKS.map((_, i) => hullOf(veg.rgeo[i][1].attributes.position.array));
  }

  tile(i, j) {
    const k = j * 64 + i;
    if (this.tiles.has(k)) return;
    const n = TILE + 1, x0 = i * TILE, z0 = j * TILE, H = this.w.h, cl = (v) => Math.min(N - 1, v);
    let d;
    if (this.holeTiles.has(k)) {
      // Bloco com boca de caverna: malha com os triângulos da abertura removidos
      const v = new Float32Array(n * n * 3), ix = [];
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) v.set([x0 + x - HALF + 0.5, H[cl(z0 + z) * N + cl(x0 + x)], z0 + z - HALF + 0.5], (z * n + x) * 3);
      const open = (a, b, c) => {
        const X = (v[a * 3] + v[b * 3] + v[c * 3]) / 3, Y = (v[a * 3 + 1] + v[b * 3 + 1] + v[c * 3 + 1]) / 3, Z = (v[a * 3 + 2] + v[b * 3 + 2] + v[c * 3 + 2]) / 3;
        return this.holeAt(X, Y, Z);
      };
      for (let z = 0; z < TILE; z++) for (let x = 0; x < TILE; x++) {
        const a = z * n + x, b = a + 1, c = a + n, e = c + 1;
        if (!open(a, c, b)) ix.push(a, c, b);
        if (!open(b, c, e)) ix.push(b, c, e);
      }
      d = RAPIER.ColliderDesc.trimesh(v, new Uint32Array(ix), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
    } else {
      const h = new Float32Array(n * n);
      for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) h[x * n + z] = H[cl(z0 + z) * N + cl(x0 + x)];
      // Sem esta opção, o que desliza no chão tropeça na emenda entre dois triângulos
      d = RAPIER.ColliderDesc.heightfield(TILE, TILE, h, { x: TILE, y: 1, z: TILE }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES);
      d.setTranslation(x0 + TILE / 2 - HALF + 0.5, 0, z0 + TILE / 2 - HALF + 0.5);
    }
    d.setFriction(0.9).setRestitution(0.05).setCollisionGroups(GROUP.STATIC);
    const c = this.rw.createCollider(d);
    this.info.set(c.handle, { type: 'terrain' });
    this.tiles.set(k, c);
  }
  dropTile(k) {
    const c = this.tiles.get(k);
    if (!c) return;
    this.info.delete(c.handle);
    this.rw.removeCollider(c, false);
    this.tiles.delete(k);
  }

  // Objeto fixo registrado; vira colisor apenas perto do jogador
  addStatic(id, x, z, r, make, info) {
    this.statics.set(id, { x, z, r, make, info });
    this.sx = 1e9;
  }
  removeStatic(id) {
    this.statics.delete(id);
    this.unlive('S' + id);
  }
  unlive(id) {
    const l = this.live.get(id);
    if (!l) return;
    for (const c of l) {
      this.info.delete(c.handle);
      this.rw.removeCollider(c, true);
    }
    this.live.delete(id);
  }
  refresh() {
    this.sx = 1e9;
  }
  collider(desc, info, group = GROUP.STATIC) {
    const c = this.rw.createCollider(desc.setCollisionGroups(group));
    this.info.set(c.handle, info);
    return c;
  }

  // Colisores de um tronco em pé, ou do toco até a altura H. As raízes em parede da samaúma são sólidas
  trunk(t, info, H) {
    const v = this.veg, k = v.tk[t], s = SPECIES[k], sc = v.ts[t], h = H ?? Math.min(7, s.h * sc * 0.6), x = v.tx[t], y = v.ty[t], z = v.tz[t], a = v.ta[t] / 2, D = [];
    // Árvore que segura uma casa: o tronco tem a grossura certa em cada altura, para caber gente em volta dele lá em cima
    const justo = H === undefined && this.fino?.(t);
    if (justo) D.push(...justo);
    else D.push(RAPIER.ColliderDesc.cylinder(h / 2 + 0.3, v.treeRadius(t) * (s.lobes ? 1.3 : 1.08) + 0.02).setTranslation(x, y + h / 2 - 0.3, z));
    if (s.lobes) for (const L of (this.lobes[k] ??= trunkLobes(v.geo[k][0], [-0.3, 0.6, 1.6, 3]))) {
      const top = Math.min(L.y1, h / sc), f = (top - L.y0) / (L.y1 - L.y0), P = [];
      if (f <= 0.02) continue;
      L.A.forEach((p, i) => P.push(p[0] * sc, L.y0 * sc, p[1] * sc, (p[0] + (L.B[i][0] - p[0]) * f) * sc, top * sc, (p[1] + (L.B[i][1] - p[1]) * f) * sc));
      D.push(RAPIER.ColliderDesc.convexHull(new Float32Array(P)).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }));
    }
    return D.map((d) => this.collider(d.setFriction(0.7), info, GROUP.TREE));
  }

  stream(x, z) {
    if ((x - this.sx) ** 2 + (z - this.sz) ** 2 < 9) return;
    this.sx = x;
    this.sz = z;
    const ti = Math.floor((x + HALF - 0.5) / TILE), tj = Math.floor((z + HALF - 0.5) / TILE), fx = (x + HALF - 0.5) / TILE - ti, fz = (z + HALF - 0.5) / TILE - tj;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if ((i < 0 && fx > 0.7) || (i > 0 && fx < 0.3) || (j < 0 && fz > 0.7) || (j > 0 && fz < 0.3)) continue;
      const a = ti + i, b = tj + j;
      if (a >= 0 && b >= 0 && a < N / TILE && b < N / TILE) this.tile(a, b);
    }
    for (const k of [...this.tiles.keys()]) if (Math.abs((k % 64) - ti) > 1 || Math.abs(((k / 64) | 0) - tj) > 1) this.dropTile(k);

    const keep = new Set(), R = 30, v = this.veg;
    const add = (id, fn) => {
      keep.add(id);
      if (!this.live.has(id)) this.live.set(id, [].concat(fn()));
    };
    v.treesNear(x, z, R, (t) => {
      if (v.tst[t] >= 2) return;
      add('T' + t + (v.tst[t] ? 's' : ''), () => this.trunk(t, { type: v.tst[t] ? 'stump' : 'tree', i: t }, v.tst[t] ? 0.72 : undefined));
    });
    // Raízes deitadas só importam embaixo dos pés
    v.treesNear(x, z, 9, (t) => {
      const k = v.tk[t];
      if (!SPECIES[k].roots || v.tst[t] === 3) return;
      add('Z' + t, () => (this.roots[k] ??= rootHulls(v.geo[k][0])).map((P) => {
        const a = v.ta[t] / 2;
        return this.collider(RAPIER.ColliderDesc.convexHull(new Float32Array(P.map((c) => c * v.ts[t]))).setTranslation(v.tx[t], v.ty[t], v.tz[t]).setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }).setFriction(0.8), { type: 'root', i: t, surface: 'wood' }, GROUP.THIN);
      }));
    });
    v.rocksNear(x, z, R + 6, (k) => {
      if (v.rst[k]) return;
      add('R' + k, () => {
        const s = v.rs[k] * (1 - v.rd[k] * 0.12), a = v.ra[k] / 2, pts = this.hulls[v.rk[k]].map((c) => c * s);
        return this.collider(RAPIER.ColliderDesc.convexHull(pts).setTranslation(v.rx[k], v.ry[k], v.rz[k]).setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }).setFriction(0.8), { type: 'rock', i: k });
      });
    });
    v.plantsNear(x, z, R, (p) => {
      const t = PLANTS[p.k];
      if (!t.r || p.gone) return;
      add('P' + p.id, () => {
        const a = p.a / 2;
        const d = t.log ? RAPIER.ColliderDesc.capsule(t.log * p.s * 0.9, t.r * p.s * 0.85).setRotation(mulQ([0, Math.sin(a), 0, Math.cos(a)], [0, 0, 0.7071, 0.7071])).setTranslation(p.x, p.y + 0.16 * p.s, p.z) : RAPIER.ColliderDesc.cylinder((t.h * p.s) / 2, t.r * p.s).setTranslation(p.x, p.y + (t.h * p.s) / 2, p.z);
        return this.collider(d, { type: 'plant', p }, t.log ? GROUP.THIN : GROUP.STATIC);
      });
    });
    for (const [id, s] of this.statics) if ((s.x - x) ** 2 + (s.z - z) ** 2 < (s.r + R) ** 2) add('S' + id, () => [].concat(s.make(this, s.info)));
    for (const id of [...this.live.keys()]) if (!keep.has(id)) this.unlive(id);
  }

  // Corpo dinâmico com malha interpolada. o: { mesh, desc: [ColliderDesc], pos, rot, vel, ang, kind, float, life, group, ccd }
  addBody(o) {
    const d = (o.fixed ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(...o.pos).setLinearDamping(o.damp ?? 0.05).setAngularDamping(o.adamp ?? 0.25);
    if (o.rot) d.setRotation({ x: o.rot[0], y: o.rot[1], z: o.rot[2], w: o.rot[3] });
    if (o.ccd) d.setCcdEnabled(true);
    const rb = this.rw.createRigidBody(d);
    if (o.vel) rb.setLinvel({ x: o.vel[0], y: o.vel[1], z: o.vel[2] }, true);
    if (o.ang) rb.setAngvel({ x: o.ang[0], y: o.ang[1], z: o.ang[2] }, true);
    const b = new PhysBody(rb, o);
    b.cols = o.desc.map((c) => {
      c.setCollisionGroups(o.group ?? GROUP.DYN);
      if (o.impact) c.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(o.impact);
      const k = this.rw.createCollider(c, rb);
      this.info.set(k.handle, { type: o.kind || 'body', body: b, ...(o.info || {}) });
      return k;
    });
    this.bodies.add(b);
    this.byBody.set(rb.handle, b);
    b.sync(1);
    return b;
  }
  removeBody(b) {
    if (!this.bodies.has(b)) return;
    for (const c of b.cols) this.info.delete(c.handle);
    this.byBody.delete(b.rb.handle);
    this.rw.removeRigidBody(b.rb);
    this.bodies.delete(b);
    b.gone = true;
  }

  buoyancy(b, dt) {
    const f = b.o.float, rb = b.rb;
    if (rb.isSleeping()) return;
    const p = rb.translation(), lvl = this.waterAt(p.x, p.z);
    if (lvl < p.y - f.reach) {
      if (b.wet) {
        b.wet = 0;
        rb.setLinearDamping(b.o.damp ?? 0.05);
        rb.setAngularDamping(b.o.adamp ?? 0.25);
      }
      return;
    }
    const m = rb.mass(), q = rb.rotation(), n = f.pts.length;
    let sub = 0;
    for (const pt of f.pts) {
      const w = rotV(q, pt), x = p.x + w[0], y = p.y + w[1], z = p.z + w[2], L = this.waterAt(x, z), k = Math.max(0, Math.min(1, (L - y + f.r) / (2 * f.r)));
      if (k <= 0) continue;
      sub += k / n;
      // Empuxo de Arquimedes: peso do volume deslocado, proporcional à densidade relativa
      rb.applyImpulseAtPoint({ x: 0, y: (k * m * 9.81 * dt) / (n * f.dens), z: 0 }, { x, y, z }, true);
    }
    if (sub > 0 && !b.wet) this.onSplash?.(p.x, lvl, p.z, Math.min(1, m / 60) * Math.min(1, Math.abs(rb.linvel().y) / 4), b);
    b.wet = sub;
    rb.setLinearDamping((b.o.damp ?? 0.05) + sub * 1.8);
    rb.setAngularDamping((b.o.adamp ?? 0.25) + sub * 2.2);
    if (sub > 0.05) {
      const v = this.w.flowAt(p.x, p.z, this.flow);
      if (v.x || v.z) {
        const l = rb.linvel();
        rb.applyImpulse({ x: (v.x - l.x) * m * sub * dt * 1.2, y: 0, z: (v.z - l.z) * m * sub * dt * 1.2 }, true);
      }
    }
  }

  step(dt) {
    this.acc = Math.min(this.acc + dt, STEP * 5);
    let n = 0;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      for (const f of this.pre) f(STEP);
      for (const b of this.bodies) if (b.o.float) this.buoyancy(b, STEP);
      this.rw.step(this.ev);
      this.ev.drainContactForceEvents((e) => {
        if (!this.onImpact) return;
        const a = this.info.get(e.collider1()), b = this.info.get(e.collider2()), F = e.totalForceMagnitude();
        this.onImpact(a, b, F);
      });
      for (const b of this.bodies) {
        b.store();
        b.age += STEP;
        if ((b.o.life && b.age > b.o.life) || b.p1[1] < -60) {
          b.o.onEnd?.(b);
          this.removeBody(b);
        }
      }
      n++;
    }
    this.alpha = this.acc / STEP;
    for (const b of this.bodies) b.sync(this.alpha);
    return n;
  }

  // Raio: devolve { d, x, y, z, nx, ny, nz, info } ou null
  // corpo: corpo rígido ignorado (as rodas não batem no próprio veículo)
  cast(ox, oy, oz, dx, dy, dz, max, groups = GROUP.Q_SOLID, exclude, pred, corpo) {
    const r = this.ray;
    r.origin.x = ox;
    r.origin.y = oy;
    r.origin.z = oz;
    r.dir.x = dx;
    r.dir.y = dy;
    r.dir.z = dz;
    const h = this.rw.castRayAndGetNormal(r, max, true, undefined, groups, exclude, corpo, pred);
    if (!h) return null;
    const t = h.timeOfImpact;
    return { d: t, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, nx: h.normal.x, ny: h.normal.y, nz: h.normal.z, col: h.collider, info: this.info.get(h.collider.handle) };
  }
  sphere(ox, oy, oz, dx, dy, dz, rad, max, groups = GROUP.Q_CAM) {
    this.ball ??= new Map();
    if (!this.ball.has(rad)) this.ball.set(rad, new RAPIER.Ball(rad));
    const h = this.rw.castShape({ x: ox, y: oy, z: oz }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx, y: dy, z: dz }, this.ball.get(rad), 0, max, true, undefined, groups, undefined, undefined, this.vaza);
    return h ? h.time_of_impact ?? h.timeOfImpact : null;
  }
  // Piso sob um ponto, incluindo estruturas e cavernas
  floor(x, y, z, max = 6) {
    const h = this.cast(x, y, z, 0, -1, 0, max);
    return h ? h : null;
  }
}

function rotV(q, v) {
  const { x, y, z, w } = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}
function mulQ(a, b) {
  return { x: a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y: a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z: a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w: a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2] };
}
// Pontos extremos em 38 direções: casco convexo leve
export function hullOf(p, n = 38) {
  const o = [], seen = new Set();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r];
    let b = -1e9, k = 0;
    for (let j = 0; j < p.length; j += 3) {
      const q = p[j] * d[0] + p[j + 1] * d[1] + p[j + 2] * d[2];
      if (q > b) {
        b = q;
        k = j;
      }
    }
    if (!seen.has(k)) {
      seen.add(k);
      o.push(p[k], p[k + 1], p[k + 2]);
    }
  }
  return new Float32Array(o);
}
export { STEP };
