// Outras pessoas (passageiros, tripulação do resgate): a malha do protagonista sem mochila, com roupa, pele e cabelo próprios.
// Quem fica parado vira malha comum, já em pose. Quem aparece de perto ganha esqueleto e animação, como o jogador.
import { BufferGeometry, BufferAttribute, Matrix4, Vector3, Vector4 } from 'three';
import { Rig, unpackModel, charMat } from './rig.js';
import { Animator } from '../player/character-animation.js';
import { cast, uncast } from './shadows.js';
import { LAYER as L } from './textures.js';
import { Geo, srgb } from '../utils/geo.js';
import { clamp } from '../utils/math.js';

const lum = (r, g, b) => 0.3 * r + 0.6 * g + 0.1 * b;
// Cores da malha original: troca-se só o tom e ficam as marcas de uso
const REF = { pele: srgb(0xb9794f), cabelo: srgb(0x2a1a12), jaqueta: srgb(0xb5722c), camisa: srgb(0xd3cbb6), calca: srgb(0x2b4550), couro: srgb(0x5d3a24) };
const _v = new Vector3(), _n = new Vector3(), _a = new Vector3(), _b = new Vector3(), _m = new Matrix4();
const body = () => ({ view: new Vector3(), pos: new Vector3(), viewYaw: 0, yaw: 0, grounded: true, swim: false, under: false, speed: 0, vel: new Vector3(), low: false, climb: null, air: 0, inCave: false, normal: new Vector3(0, 1, 0) });

export class People {
  constructor(g) {
    this.g = g;
    const m = unpackModel(g.models, 'davi1');
    this.src = m.geo;
    this.meta = m.meta;
  }
  // o: { pele, cabelo, jaqueta, camisa, calca, couro (0xrrggbb), estilo: curto|longo|coque|sem, barba, mochila, extra(add) }
  raw(o) {
    const A = this.src.attributes, P = A.position.array, N = A.normal, UV = A.uv.array, C = A.color, M = A.aMat.array, J = A.skinIndex.array, W = A.skinWeight.array, I = this.src.index.array, n = P.length / 3;
    const id = Object.fromEntries(this.meta.bones.map((b, i) => [b[0], i])), out = { p: [], n: [], uv: [], c: [], m: [], j: [], w: [], i: [] }, map = new Int32Array(n).fill(-1), drop = new Uint8Array(n), col = new Float32Array(n * 3);
    const tone = (v, ref, want) => {
      if (want === undefined) return v;
      const k = lum(...v) / lum(...ref);
      return srgb(want).map((w) => clamp(w * k));
    };
    const KEY = { [L.SKIN]: 'pele', [L.HAIR]: 'cabelo', [L.CANVAS]: 'jaqueta', [L.CLOTH]: 'camisa', [L.DENIM]: 'calca', [L.LEATHER]: 'couro' };
    for (let i = 0; i < n; i++) {
      const l = M[i * 4], y = P[i * 3 + 1], z = P[i * 3 + 2], v = [C.getX(i), C.getY(i), C.getZ(i)];
      let b = 0;
      for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k;
      if (!o.mochila && (J[i * 4 + b] === id.pack || (l === L.CANVAS && v[1] > v[0] * 0.97))) drop[i] = 1;
      if (l === L.HAIR && ((o.estilo === 'sem' && y > 1.66) || (!o.barba && y < 1.645 && z > -0.02))) drop[i] = 1;
      const k = KEY[l];
      col.set(k ? tone(v, REF[k], o[k]) : v, i * 3);
    }
    for (let t = 0; t < I.length; t += 3) {
      if (drop[I[t]] || drop[I[t + 1]] || drop[I[t + 2]]) continue;
      for (let e = 0; e < 3; e++) {
        const i = I[t + e], q = i * 4;
        if (map[i] < 0) {
          map[i] = out.p.length / 3;
          out.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
          out.n.push(N.getX(i), N.getY(i), N.getZ(i));
          out.uv.push(UV[i * 2], UV[i * 2 + 1]);
          out.c.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2], C.getW(i));
          out.m.push(M[q], M[q + 1], M[q + 2], M[q + 3]);
          out.j.push(J[q], J[q + 1], J[q + 2], J[q + 3]);
          out.w.push(W[q] / 255, W[q + 1] / 255, W[q + 2] / 255, W[q + 3] / 255);
        }
        out.i.push(map[i]);
      }
    }
    // Peças rígidas presas a um osso, modeladas na pose de repouso
    const add = (G, bone) => {
      const b0 = out.p.length / 3;
      out.p.push(...G.p);
      out.n.push(...G.n);
      out.uv.push(...G.u);
      out.c.push(...G.c);
      out.m.push(...G.m);
      for (let i = 0; i < G.count; i++) {
        out.j.push(id[bone], 0, 0, 0);
        out.w.push(1, 0, 0, 0);
      }
      for (const i of G.i) out.i.push(b0 + i);
    };
    const hair = srgb(o.cabelo ?? 0x2a1a12);
    if (o.estilo === 'longo') {
      add(new Geo().set(hair, L.HAIR, 0.8).sheet(18, 9, (u, v) => {
        const a = (u - 0.5) * 3.5, r = 0.093 + 0.020 * Math.sin(v * 2.5) + 0.0035 * Math.sin(u * 44 + v * 3);
        return [Math.sin(a) * r * (1 - 0.18 * v), 1.742 - v * 0.35, -0.004 - Math.cos(a) * r * 1.06 - 0.014 * v];
      }, { two: true, rect: [0, 0, 3, 2] }), 'head');
    } else if (o.estilo === 'coque') add(new Geo().set(hair, L.HAIR, 0.8).push(0, 1.735, -0.112).ball(0.046, 0.042, 0.042, 12, 9).pop(), 'head');
    o.extra?.(add);
    return out;
  }
  geometry(r, skinned) {
    const g = new BufferGeometry(), at = (k, a, n) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
    at('position', r.p, 3);
    at('normal', r.n, 3);
    at('uv', r.uv, 2);
    at('color', r.c, 4);
    at('aMat', r.m, 4);
    if (skinned) {
      g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(r.j), 4));
      at('skinWeight', r.w, 4);
    }
    g.setIndex(r.i);
    g.computeBoundingSphere();
    return g;
  }
  animator() {
    const rig = new Rig(this.meta), an = new Animator(rig, { heightAt: () => 0 }, { floor: () => null });
    return { rig, an, c: body() };
  }
  // Pessoa parada: pose calculada uma vez e assada nos vértices. o.pose, o.olhar [giro, inclina]
  still(o = {}) {
    const { rig, an, c } = this.animator(), r = this.raw(o);
    an.plant(c, true);
    an.setPose(o.pose || null);
    for (let i = 0; i < 50; i++) an.update(1 / 30, c, { lookYaw: o.olhar?.[0] || 0, lookPitch: o.olhar?.[1] || 0 });
    for (let i = 0; i < r.p.length / 3; i++) {
      _a.set(0, 0, 0);
      _b.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = r.w[i * 4 + k], j = r.j[i * 4 + k];
        if (!w) continue;
        _a.addScaledVector(_v.fromArray(r.p, i * 3).sub(rig.rest[j]).multiplyScalar(rig.gs[j]).applyQuaternion(rig.gq[j]).add(rig.gp[j]), w);
        _b.addScaledVector(_n.fromArray(r.n, i * 3).applyQuaternion(rig.gq[j]), w);
      }
      _a.toArray(r.p, i * 3);
      _b.normalize().toArray(r.n, i * 3);
    }
    return this.geometry(r);
  }
  actor(o = {}) {
    return new Actor(this, o);
  }
}

// Pessoa viva: respira, pisca, olha para alguém e faz gestos. Pode andar presa a um barco (matriz pai)
export class Actor {
  constructor(P, o) {
    Object.assign(this, P.animator());
    this.g = P.g;
    this.geo = P.geometry(P.raw(o), true);
    this.mat = charMat({ wet: new Vector4(0, 0, 0, 0), tint: new Vector4(0, 0, 0, 0) });
    this.mesh = this.rig.mesh(this.geo, this.mat);
    this.look = [0, 0];
    if (o.pose) this.an.setPose(o.pose);
    this.an.plant(this.c, true);
    for (let i = 0; i < 40; i++) this.an.update(1 / 30, this.c, { lookYaw: 0, lookPitch: 0 });
    cast(this.mesh, true, false);
    P.g.scene.add(this.mesh);
  }
  update(dt, M) {
    this.an.update(dt, this.c, { lookYaw: this.look[0], lookPitch: this.look[1] });
    const m = this.mesh;
    m.matrix.multiplyMatrices(M, this.an.rootM);
    m.matrixWorld.copy(m.matrix);
  }
  // Vira a cabeça para um ponto do mundo
  face(x, y, z) {
    _v.set(x, y, z).applyMatrix4(_m.copy(this.mesh.matrixWorld).invert());
    this.look = [clamp(Math.atan2(_v.x, _v.z), -1.25, 1.25), clamp(Math.atan2(_v.y - 1.1, Math.hypot(_v.x, _v.z)), -0.5, 0.6)];
  }
  dispose() {
    uncast(this.mesh);
    this.g.scene.remove(this.mesh);
    this.geo.dispose();
  }
}
