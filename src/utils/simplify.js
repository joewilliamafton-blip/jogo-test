// Versão leve de um modelo para quando ele está longe: junta os pontos que caem na mesma célula de uma grade e descarta os
// triângulos que somem com isso. Guarda cor, material e textura do ponto que ficou, então de longe parece o mesmo objeto.
import { BufferGeometry, BufferAttribute } from 'three';

export function simplify(geo, cell) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, ix = geo.index.array, N = p.length / 3, map = new Map(), to = new Int32Array(N), keep = [], sum = [];
  for (let i = 0; i < N; i++) {
    const a = i * 3, x = Math.round(p[a] / cell), y = Math.round(p[a + 1] / cell), z = Math.round(p[a + 2] / cell);
    // Lados opostos de uma peça fina não se misturam: a face dominante da normal entra na chave
    const ax = Math.abs(n[a]), ay = Math.abs(n[a + 1]), az = Math.abs(n[a + 2]), f = ax >= ay && ax >= az ? (n[a] < 0 ? 0 : 1) : ay >= az ? (n[a + 1] < 0 ? 2 : 3) : n[a + 2] < 0 ? 4 : 5;
    const k = `${x},${y},${z},${f}`;
    let j = map.get(k);
    if (j === undefined) {
      map.set(k, (j = keep.length));
      keep.push(i);
      sum.push([0, 0, 0, 0, 0, 0, 0]);
    }
    to[i] = j;
    const s = sum[j];
    for (let q = 0; q < 3; q++) {
      s[q] += p[a + q];
      s[q + 3] += n[a + q];
    }
    s[6]++;
  }
  const out = [], P = (i, q) => sum[i][q] / sum[i][6], seen = new Set();
  for (let t = 0; t < ix.length; t += 3) {
    const a = to[ix[t]], b = to[ix[t + 1]], c = to[ix[t + 2]];
    if (a === b || b === c || a === c) continue;
    const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2);
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < cell * cell * 0.02) continue;
    const m = Math.min(a, b, c), k = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a, b, c);
  }
  const g = new BufferGeometry(), M = keep.length;
  for (const [name, at] of Object.entries(geo.attributes)) {
    const s = at.itemSize, r = new Float32Array(M * s);
    for (let i = 0; i < M; i++) for (let q = 0; q < s; q++) r[i * s + q] = name === 'position' ? P(i, q) : name === 'normal' ? sum[i][q + 3] : at.array[keep[i] * s + q];
    if (name === 'normal') for (let i = 0; i < M; i++) {
      const l = Math.hypot(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]) || 1;
      for (let q = 0; q < 3; q++) r[i * 3 + q] /= l;
    }
    g.setAttribute(name, new BufferAttribute(r, s));
  }
  g.setIndex(new BufferAttribute(M > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

const cache = new WeakMap();
// Mesma peça com cerca de um quarto dos triângulos; se a economia for pequena, devolve a original
export function light(geo) {
  let l = cache.get(geo);
  if (l) return l;
  geo.boundingSphere || geo.computeBoundingSphere();
  const R = geo.boundingSphere.radius;
  l = simplify(geo, Math.min(0.03, Math.max(0.012, R * 0.09)));
  if (l.index.count > geo.index.count * 0.6 || l.index.count < 24) l = geo;
  cache.set(geo, l);
  return l;
}
