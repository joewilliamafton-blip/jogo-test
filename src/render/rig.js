// Modelos com esqueleto: leitura do pacote assado, cálculo de ossos e IK de dois segmentos.
import { BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, DetachedBindMode, Vector3, Quaternion, Matrix4 } from 'three';
import { propMat } from './materials.js';

const join16 = (b, o, n) => {
  const r = new Uint16Array(n);
  for (let i = 0; i < n; i++) r[i] = (b[o + i] << 8) | b[o + n + i];
  return r;
};
function ch16(b, o, nv, ch) {
  const r = join16(b, o, nv * ch), out = new Int16Array(nv * ch);
  for (let c = 0; c < ch; c++) {
    let l = 0;
    for (let i = 0; i < nv; i++) {
      const z = r[c * nv + i];
      l = (l + ((z >>> 1) ^ -(z & 1))) | 0;
      out[i * ch + c] = l;
    }
  }
  return out;
}
function ch8(b, o, nv, ch) {
  const out = new Uint8Array(nv * ch);
  for (let c = 0; c < ch; c++) {
    let l = 0;
    for (let i = 0; i < nv; i++) {
      l = (l + b[o + c * nv + i]) & 255;
      out[i * ch + c] = l;
    }
  }
  return out;
}

export function unpackModel(pack, key) {
  const m = pack.meta(key), b = pack.get(key), n = m.v;
  let o = 0;
  const P = ch16(b, o, n, 3);
  o += n * 6;
  const N = ch8(b, o, n, 3);
  o += n * 3;
  const T = ch16(b, o, n, 2);
  o += n * 4;
  const C = ch8(b, o, n, 4);
  o += n * 4;
  const A = ch8(b, o, n, 4);
  o += n * 4;
  const J = ch8(b, o, n, 4);
  o += n * 4;
  const W = ch8(b, o, n, 4);
  o += n * 4;
  const Z = join16(b, o, m.i);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Uint16Array(n * 4), mat = new Float32Array(n * 4), ix = new Uint16Array(m.i);
  for (let i = 0; i < n * 3; i++) pos[i] = (P[i] / 32767) * m.S;
  for (let i = 0; i < n * 2; i++) uv[i] = (T[i] / 32767) * m.US;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) col[i * 4 + c] = (C[i * 4 + c] * C[i * 4 + c] * 65535) / 65025;
    col[i * 4 + 3] = C[i * 4 + 3] * 257;
    mat[i * 4] = A[i * 4];
    mat[i * 4 + 1] = A[i * 4 + 1] / 100;
    mat[i * 4 + 2] = A[i * 4 + 2] / 255;
    mat[i * 4 + 3] = A[i * 4 + 3] / 25;
  }
  let l = 0;
  for (let i = 0; i < m.i; i++) {
    l = (l + ((Z[i] >>> 1) ^ -(Z[i] & 1))) & 0xffff;
    ix[i] = l;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(N.buffer), 3, true));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('color', new BufferAttribute(col, 4, true));
  g.setAttribute('aMat', new BufferAttribute(mat, 4));
  g.setAttribute('skinIndex', new BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new BufferAttribute(W, 4, true));
  g.setIndex(new BufferAttribute(ix, 1));
  g.userData = { body: m.body, total: m.i, tris: m.i / 3 };
  return { geo: g, meta: m };
}

// Esqueleto com rotações globais: repouso = identidade, então matriz = T(p) R(q) S(s) T(-repouso)
export class Rig {
  constructor(meta) {
    const B = meta.bones, n = (this.n = B.length);
    this.id = {};
    this.par = B.map((b) => b[1]);
    this.rest = B.map((b) => new Vector3(b[2], b[3], b[4]));
    this.off = B.map((b, i) => (b[1] < 0 ? this.rest[i].clone() : this.rest[i].clone().sub(this.rest[b[1]])));
    B.forEach((b, i) => (this.id[b[0]] = i));
    this.l = B.map(() => new Quaternion()); // rotação relativa ao pai
    this.t = B.map(() => new Vector3()); // deslocamento extra
    this.s = new Float32Array(n).fill(1);
    this.gq = B.map(() => new Quaternion());
    this.gp = B.map((_, i) => this.rest[i].clone());
    this.gs = new Float32Array(n).fill(1);
    this.pts = meta.pts || {};
    this.sk = new Skeleton(B.map(() => new Bone()));
    this.sk.update = () => {};
    this.sk.computeBoneTexture();
    this.dirty = true;
  }
  reset() {
    for (let i = 0; i < this.n; i++) {
      this.l[i].identity();
      this.t[i].set(0, 0, 0);
    }
  }
  // Propaga a hierarquia a partir do osso i0
  fk(i0 = 0) {
    for (let i = i0; i < this.n; i++) {
      const p = this.par[i];
      if (p < 0) {
        this.gq[i].copy(this.l[i]);
        this.gp[i].copy(this.off[i]).add(this.t[i]);
        this.gs[i] = this.s[i];
      } else {
        this.gq[i].multiplyQuaternions(this.gq[p], this.l[i]);
        this.gp[i].copy(this.off[i]).add(this.t[i]).multiplyScalar(this.gs[p]).applyQuaternion(this.gq[p]).add(this.gp[p]);
        this.gs[i] = this.gs[p] * this.s[i];
      }
    }
  }
  // Só os descendentes de i (assume i já resolvido)
  fkFrom(i) {
    this.mark ??= new Uint8Array(this.n);
    const m = this.mark.fill(0);
    m[i] = 1;
    for (let j = i + 1; j < this.n; j++) {
      const p = this.par[j];
      if (p < 0 || !m[p]) continue;
      m[j] = 1;
      this.gq[j].multiplyQuaternions(this.gq[p], this.l[j]);
      this.gp[j].copy(this.off[j]).add(this.t[j]).multiplyScalar(this.gs[p]).applyQuaternion(this.gq[p]).add(this.gp[p]);
      this.gs[j] = this.gs[p] * this.s[j];
    }
  }
  // Refaz o osso i, depois de mudar a rotação local dele, e tudo o que vem preso a ele
  fkOn(i) {
    const p = this.par[i];
    this.gq[i].multiplyQuaternions(this.gq[p], this.l[i]);
    this.gp[i].copy(this.off[i]).add(this.t[i]).multiplyScalar(this.gs[p]).applyQuaternion(this.gq[p]).add(this.gp[p]);
    this.fkFrom(i);
  }
  // Define rotação global e atualiza a local
  setG(i, q) {
    this.gq[i].copy(q);
    const p = this.par[i];
    if (p >= 0) this.l[i].copy(this.gq[p]).conjugate().multiply(q);
    else this.l[i].copy(q);
  }
  // IK: a (raiz), b (meio), c (ponta) até o alvo; pole = direção para onde a junta aponta. w = peso
  ik(a, b, c, target, pole, w = 1, restPole = null, scale = 1) {
    const L1 = this.off[b].length() * scale, L2 = this.off[c].length() * scale, A = this.gp[a];
    _t.copy(target);
    if (w < 1) _t.lerpVectors(this.gp[c], target, w);
    _d.subVectors(_t, A);
    let d = _d.length();
    const mx = (L1 + L2) * 0.9995, mn = Math.abs(L1 - L2) * 1.02 + 1e-4;
    d = Math.min(mx, Math.max(mn, d));
    _d.normalize();
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
    if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1).addScaledVector(_d, -_d.z);
    _p.normalize();
    const ca = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), sa = Math.sqrt(1 - ca * ca);
    _m.copy(A).addScaledVector(_d, L1 * ca).addScaledVector(_p, L1 * sa); // junta
    _e.copy(A).addScaledVector(_d, d);
    basis(_q1, _u.subVectors(_m, A), _p);
    basis(_q2, this.off[b], restPole || _z);
    this.setG(a, _q1.multiply(_q2.conjugate()));
    this.gp[b].copy(_m);
    basis(_q1, _u.subVectors(_e, _m), _p);
    basis(_q2, this.off[c], restPole || _z);
    this.setG(b, _q1.multiply(_q2.conjugate()));
    this.gp[c].copy(_e);
  }
  upload() {
    const m = this.sk.boneMatrices;
    for (let i = 0, o = 0; i < this.n; i++, o += 16) {
      const q = this.gq[i], p = this.gp[i], r = this.rest[i], s = this.gs[i];
      const x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const a = (1 - yy - zz) * s, b = (xy + wz) * s, c = (xz - wy) * s, d = (xy - wz) * s, e = (1 - xx - zz) * s, f = (yz + wx) * s, g = (xz + wy) * s, h = (yz - wx) * s, k = (1 - xx - yy) * s;
      m[o] = a;
      m[o + 1] = b;
      m[o + 2] = c;
      m[o + 4] = d;
      m[o + 5] = e;
      m[o + 6] = f;
      m[o + 8] = g;
      m[o + 9] = h;
      m[o + 10] = k;
      m[o + 12] = p.x - (a * r.x + d * r.y + g * r.z);
      m[o + 13] = p.y - (b * r.x + e * r.y + h * r.z);
      m[o + 14] = p.z - (c * r.x + f * r.y + k * r.z);
      m[o + 15] = 1;
    }
    this.sk.boneTexture.needsUpdate = true;
  }
  mesh(geo, mat) {
    const m = new SkinnedMesh(geo, mat);
    m.bindMode = DetachedBindMode;
    m.bind(this.sk, _I);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    return m;
  }
}
const _I = new Matrix4(), _t = new Vector3(), _d = new Vector3(), _p = new Vector3(), _m = new Vector3(), _e = new Vector3(), _u = new Vector3(), _z = new Vector3(0, 0, 1), _s = new Vector3(), _q1 = new Quaternion(), _q2 = new Quaternion(), _bx = new Vector3(), _by = new Vector3(), _bz = new Vector3(), _bm = new Matrix4();
// Quaternion cujo eixo y = dir e z ≈ pole
export function basis(q, dir, pole) {
  _by.copy(dir).normalize();
  _bz.copy(pole).addScaledVector(_by, -pole.dot(_by));
  if (_bz.lengthSq() < 1e-8) _bz.set(1, 0, 0).addScaledVector(_by, -_by.x);
  _bz.normalize();
  _bx.crossVectors(_by, _bz);
  return q.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _bz));
}

// Material de seres vivos e roupas: pele e cera com subsuperfície, cabelo, tecido molhado
export function charMat(o = {}) {
  const m = propMat({
    varyings: 'varying vec3 vBp;\n' + (o.varyings || ''),
    vert: `wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor); vBp = position; ${o.vert || ''}`,
    vpars: o.vpars,
    fpars: 'uniform vec4 uWetC;\nuniform vec4 uTintC;\n' + (o.fpars || ''),
    frag: /* glsl */ `
      if (lay > 15.5 && lay < 16.5) { s.sssCol = vec3(0.80, 0.20, 0.09); s.sss = 0.5; s.wrap = 0.35; s.rim = 0.45; s.rough = clamp(s.rough * 0.92, 0.3, 1.0); }
      else if (lay > 19.5 && lay < 20.5) { s.rim = 0.6; s.wrap = 0.25; s.sssCol = s.alb; s.sss = 0.35; }
      else if (lay > 17.5 && lay < 18.5) { s.rim = 0.75; s.wrap = 0.3; s.sssCol = s.alb; s.sss = 0.3; }
      else if (lay > 7.5 && lay < 10.5) { s.rim = 0.4; s.wrap = 0.12; }
      ${o.frag || ''}
      float wk = max(uWetC.y * smoothstep(uWetC.x + 0.08, uWetC.x - 0.08, vBp.y + (texture(uNoise, vBp.xz * 3.0).r - 0.5) * 0.12), 0.0);
      float cl = step(4.0, lay) * step(0.12, vMat.y);
      s.alb *= mix(1.0, 0.55, wk * cl * (1.0 - s.metal)); s.rough = mix(s.rough, 0.28, wk * 0.8);
      s.alb = mix(s.alb, uTintC.rgb, uTintC.a);
      // Parte mergulhada vista de fora: sem brilho próprio, senão reflexos vazam pela superfície
      float sb = uWetC.z * step(vWP.y, uWetC.w) * step(uUnder.x, 0.5);
      s.rim *= 1.0 - sb; s.spec *= 1.0 - sb; s.rough = mix(s.rough, 1.0, sb);
    `,
    post: 'if (sb > 0.5) { col *= 0.75; if (vWP.y >= 0.0) col = seaAbsorb(col, (uWetC.w - vWP.y) * 1.5, V); }',
    uniforms: { uWetC: { value: o.wet }, uTintC: { value: o.tint }, ...(o.uniforms || {}) },
    defines: o.defines,
    shadowSide: o.shadowSide,
  });
  m.userData.skin = true;
  return m;
}
