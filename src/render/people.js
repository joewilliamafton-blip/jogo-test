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
  constructor(g, model = 'davi1') {
    this.g = g;
    const m = unpackModel(g.models, model);
    this.src = m.geo;
    this.meta = m.meta;
  }
  // o: { pele, cabelo, jaqueta, camisa, calca, couro (0xrrggbb), estilo: curto|longo|coque|sem, barba, fino (traços e ombros mais estreitos), mochila, extra(add) }
  raw(o) {
    const A = this.src.attributes, P = A.position.array, N = A.normal, UV = A.uv.array, C = A.color, M = A.aMat.array, J = A.skinIndex.array, W = A.skinWeight.array, I = this.src.index.array, n = P.length / 3;
    const id = Object.fromEntries(this.meta.bones.map((b, i) => [b[0], i])), out = { p: [], n: [], uv: [], c: [], m: [], j: [], w: [], i: [] }, drop = new Uint8Array(n), col = new Float32Array(n * 3);
    const estilo = o.estilo || 'curto', maps = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)];
    const tone = (v, ref, want) => {
      if (want === undefined) return v;
      const k = lum(...v) / lum(...ref);
      return srgb(want).map((w) => clamp(w * k));
    };
    const KEY = { [L.SKIN]: 'pele', [L.HAIR]: 'cabelo', [L.CANVAS]: 'jaqueta', [L.CLOTH]: 'camisa', [L.DENIM]: 'calca', [L.LEATHER]: 'couro' };
    for (let i = 0; i < n; i++) {
      const l = M[i * 4], v = [C.getX(i), C.getY(i), C.getZ(i)];
      let b = 0;
      for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k;
      if (!o.mochila && (J[i * 4 + b] === id.pack || (l === L.CANVAS && v[1] > v[0] * 0.97))) drop[i] = 1;
      if (l === L.HAIR && Math.abs(M[i * 4 + 1] - 1.45) < 0.03 && estilo !== 'curto') drop[i] = 1; // cachos do topo
      const k = KEY[l];
      col.set(k ? tone(v, REF[k], o[k]) : v, i * 3);
    }
    // Rosto sem barba (ou cabeça sem cabelo): o pelo recortado na malha volta a ser pele e perde o relevo
    const pelo = (i) => M[i * 4] === L.HAIR && M[i * 4 + 1] > 1.6, bare = this.shave(P, I, pelo, (y, z) => ((y < 1.648 && z > -0.02) || (y < 1.697 && z > 0.016) ? !o.barba : estilo === 'sem'));
    const skin = srgb(o.pele ?? 0xb9794f), fit = o.fino ? this.slim(id) : null;
    for (let t = 0; t < I.length; t += 3) {
      if (t === this.src.userData.body) out.body = out.i.length; // daqui em diante, só a cabeça
      if (drop[I[t]] || drop[I[t + 1]] || drop[I[t + 2]]) continue;
      const nu = bare.tri[t / 3], map = maps[nu];
      for (let e = 0; e < 3; e++) {
        const i = I[t + e], q = i * 4;
        if (map[i] < 0) {
          map[i] = out.p.length / 3;
          const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], nr = [N.getX(i), N.getY(i), N.getZ(i)], b = bare.v.get(i), tom = nu || (b && M[q] === L.SKIN);
          if (nu && b) for (let k = 0; k < 3; k++) p[k] = b.at ? b.at[k] : p[k] - nr[k] * b.up;
          if (fit) fit(p, J[q + [0, 1, 2, 3].reduce((a, c) => (W[q + c] > W[q + a] ? c : a), 0)]);
          out.p.push(...p);
          out.n.push(...nr);
          out.uv.push(UV[i * 2], UV[i * 2 + 1]);
          if (tom) out.c.push(...skin, C.getW(i));
          else out.c.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2], C.getW(i));
          if (nu) out.m.push(L.SKIN, 1.3, 0, 0);
          else out.m.push(M[q], M[q + 1], M[q + 2], M[q + 3]);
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
    // Cabelo liso puxado para trás: calota com fios da testa à nuca, que some rente à pele nas bordas
    if (estilo === 'longo' || estilo === 'coque') {
      const at = (u, v) => {
        const a = (u - 0.5) * 3.3, k = Math.abs(u - 0.5) * 2, t0 = 0.40 + 0.70 * k ** 2.2, t = t0 + (2.62 - t0) * v, th = 0.0012 + 0.0095 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.02)) ** 0.7 * (1 - k ** 5) + Math.sin(u * 70 + v * 2) * 0.0007;
        const d = [Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a), Math.cos(t)];
        return [d[0] * (0.0775 + th), 1.684 + d[1] * (0.0945 + th), -0.002 + d[2] * (0.0965 + th)];
      };
      add(new Geo().set(hair, L.HAIR, 1.3).sheet(22, 14, at, { two: true, rect: [0, 0, 2.4, 1.6], normal: (p) => {
        const q = [p[0] / 0.0775, (p[1] - 1.684) / 0.0945, (p[2] + 0.002) / 0.0965], l = Math.hypot(...q);
        return q.map((c) => c / l);
      } }), 'head');
    }
    if (estilo === 'longo') {
      add(new Geo().set(hair, L.HAIR, 0.8).sheet(18, 9, (u, v) => {
        const a = (u - 0.5) * 3.5, r = 0.093 + 0.020 * Math.sin(v * 2.5) + 0.0035 * Math.sin(u * 44 + v * 3);
        return [Math.sin(a) * r * (1 - 0.18 * v), 1.742 - v * 0.35, -0.004 - Math.cos(a) * r * 1.06 - 0.014 * v];
      }, { two: true, rect: [0, 0, 3, 2] }), 'head');
    } else if (estilo === 'coque') add(new Geo().set(hair, L.HAIR, 1.3).push(0, 1.722, -0.116, -0.5, 0, 0).ball(0.044, 0.040, 0.034, 16, 10, ([x, y, z]) => 1 + 0.06 * Math.sin(Math.atan2(y, x) * 2 + z * 5)).pop(), 'head');
    o.extra?.(add);
    return out;
  }
  // Triângulos de pelo que viram pele. Na borda, o vértice assume o lugar do vizinho de pele; no meio, desce o relevo
  shave(P, I, pelo, want) {
    const tri = new Uint8Array(I.length / 3), v = new Map(), edge = [], cell = new Map(), key = (x, y, z) => `${Math.round(x * 400)},${Math.round(y * 400)},${Math.round(z * 400)}`;
    for (let t = 0; t < I.length; t += 3) {
      const a = [I[t], I[t + 1], I[t + 2]];
      if (!a.every(pelo) || !want((P[a[0] * 3 + 1] + P[a[1] * 3 + 1] + P[a[2] * 3 + 1]) / 3, (P[a[0] * 3 + 2] + P[a[1] * 3 + 2] + P[a[2] * 3 + 2]) / 3)) continue;
      tri[t / 3] = 1;
      for (const i of a) if (!v.has(i)) {
        v.set(i, { up: 0.0031 });
        const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        if (!cell.has(k)) cell.set(k, []);
        cell.get(k).push(i);
      }
    }
    if (!v.size) return { tri, v };
    for (let i = 0; i < P.length / 3; i++) {
      const y = P[i * 3 + 1];
      if (y < 1.45 || v.has(i) || pelo(i)) continue;
      const x = P[i * 3], z = P[i * 3 + 2], near = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) near.push(...(cell.get(key(x + a / 400, y + b / 400, z + c / 400)) || []));
      for (const j of near) if ((P[j * 3] - x) ** 2 + (P[j * 3 + 1] - y) ** 2 + (P[j * 3 + 2] - z) ** 2 < 7e-7) {
        v.get(j).at = [x, y, z];
        edge.push(x, y, z);
        v.set(i, {});
      }
    }
    for (const [i, q] of v) if (q.up && !q.at) {
      let d = 1;
      for (let k = 0; k < edge.length; k += 3) d = Math.min(d, Math.hypot(P[i * 3] - edge[k], P[i * 3 + 1] - edge[k + 1], P[i * 3 + 2] - edge[k + 2]));
      const s = clamp(d / 0.010);
      q.up = 0.0004 + 0.0027 * s * s * (3 - 2 * s);
    }
    return { tri, v };
  }
  // Traços mais finos: mandíbula, pescoço, ombros e cintura
  slim(id) {
    const ss = (a, b, x) => {
      const t = clamp((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    }, head = new Set(['head', 'eyeL', 'eyeR', 'lids'].map((k) => id[k])), body = new Set(['hips', 'spine', 'chest', 'clavL', 'clavR'].map((k) => id[k])), leg = new Set(['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'].map((k) => id[k]));
    return (p, b) => {
      const y = p[1];
      if (head.has(b)) {
        const k = ss(1.650, 1.565, y);
        p[0] *= 1 - 0.13 * k;
        p[2] -= 0.007 * k * ss(0.02, 0.07, p[2]);
        p[1] += 0.004 * k;
      } else if (b === id.neck) {
        p[0] *= 0.88;
        p[2] = -0.018 + (p[2] + 0.018) * 0.9;
      } else if (body.has(b)) {
        const w = Math.exp(-(((y - 1.13) / 0.10) ** 2));
        p[0] *= 1 - 0.09 * ss(1.24, 1.42, y) - 0.10 * w;
        p[2] *= 1 - 0.08 * w;
      } else if (!leg.has(b)) p[0] -= Math.sign(p[0]) * 0.016;
    };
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
    g.userData.body = r.body ?? r.i.length;
    g.computeBoundingSphere();
    return g;
  }
  animator() {
    const rig = new Rig(this.meta), an = new Animator(rig, { heightAt: () => 0 }, { floor: () => null });
    an.mute = true;
    return { rig, an, c: body() };
  }
  // Pessoa parada: pose calculada uma vez e assada nos vértices. o.pose, o.olhar [giro, inclina], o.dorme (olhos fechados).
  // o.outras: até duas poses extras [nome, olhar], gravadas em aP2/aN2 e aP3/aN3, para o material passar de uma à outra sem esqueleto
  still(o = {}) {
    const { rig, an, c } = this.animator(), r = this.raw(o), look = { lookYaw: o.olhar?.[0] || 0, lookPitch: o.olhar?.[1] || 0, lid: o.dorme ? 1 : 0 };
    an.plant(c, true);
    an.setPose(o.pose || null);
    for (let i = 0; i < 50; i++) an.update(1 / 30, c, look);
    const a = this.bake(rig, r), extras = (o.outras || []).map(([nome, olhar = [0, 0]]) => {
      an.setPose(nome);
      for (let i = 0; i < 60; i++) an.update(1 / 30, c, { lookYaw: olhar[0], lookPitch: olhar[1], lid: 0 });
      return this.bake(rig, r);
    });
    r.p = a.p;
    r.n = a.n;
    const g = this.geometry(r);
    extras.forEach((b, i) => {
      g.setAttribute('aP' + (i + 2), new BufferAttribute(b.p, 3));
      g.setAttribute('aN' + (i + 2), new BufferAttribute(b.n, 3));
    });
    if (extras.length) g.boundingSphere.radius += 0.4;
    return g;
  }
  bake(rig, r) {
    const p = new Float32Array(r.p.length), n = new Float32Array(r.n.length);
    for (let i = 0; i < r.p.length / 3; i++) {
      _a.set(0, 0, 0);
      _b.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = r.w[i * 4 + k], j = r.j[i * 4 + k];
        if (!w) continue;
        _a.addScaledVector(_v.fromArray(r.p, i * 3).sub(rig.rest[j]).multiplyScalar(rig.gs[j]).applyQuaternion(rig.gq[j]).add(rig.gp[j]), w);
        _b.addScaledVector(_n.fromArray(r.n, i * 3).applyQuaternion(rig.gq[j]), w);
      }
      _a.toArray(p, i * 3);
      _b.normalize().toArray(n, i * 3);
    }
    return { p, n };
  }
  actor(o = {}) {
    return new Actor(this, o);
  }
}

// Pessoa viva: respira, pisca, olha para alguém e faz gestos. Pode andar presa a um barco (matriz pai)
class Actor {
  constructor(P, o) {
    Object.assign(this, P.animator());
    this.g = P.g;
    this.geo = P.geometry(P.raw(o), true);
    this.mat = charMat({ wet: new Vector4(0, 0, 0, 0), tint: new Vector4(0, 0, 0, 0), ...o.mat });
    this.mesh = this.rig.mesh(this.geo, this.mat);
    this.look = [0, 0];
    this.lid = 0;
    if (o.pose) this.an.setPose(o.pose);
    this.an.plant(this.c, true);
    for (let i = 0; i < 40; i++) this.an.update(1 / 30, this.c, { lookYaw: 0, lookPitch: 0 });
    cast(this.mesh, true, false);
    P.g.scene.add(this.mesh);
  }
  update(dt, M) {
    this.an.update(dt, this.c, { lookYaw: this.look[0], lookPitch: this.look[1], lid: this.lid });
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
    this.mesh.skeleton.dispose(); // textura dos ossos
    this.geo.dispose();
  }
}
