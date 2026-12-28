// Leitura das cavernas assadas: malha, piso, luz e visibilidade. Só dados: nada aqui depende da placa de vídeo.
import { CAVES, CAVE_IDS, toLocal, toWorld } from './defs.js';
import { SKYP } from '../../render/cave-sky.js';

const u16 = (b, o, n, chs, c, i) => (b[o + c * n + i] << 8) | b[o + n * chs + c * n + i];
// Diferenças em ziguezague, bytes altos e baixos separados
function p16(b, o, n, chs, put) {
  for (let c = 0; c < chs; c++) {
    let l = 0;
    for (let i = 0; i < n; i++) {
      const e = u16(b, o, n, chs, c, i);
      l = (l + ((e >>> 1) ^ -(e & 1))) & 0xffff;
      put(i, c, l);
    }
  }
  return o + n * chs * 2;
}
function p8(b, o, n, chs, put) {
  for (let c = 0; c < chs; c++) {
    let l = 0;
    for (let i = 0; i < n; i++) {
      l = (l + b[o + c * n + i]) & 255;
      put(i, c, l);
    }
  }
  return o + n * chs;
}
const s16 = (v) => (v << 16) >> 16;

export class CaveData {
  constructor(pack, id) {
    const d = (this.d = CAVES[id]), m = (this.m = pack.meta(id + '.mesh')), b = pack.get(id + '.mesh'), n = m.v;
    this.id = id;
    const pos = (this.pos = new Float32Array(n * 3)), nor = (this.nor = new Int8Array(n * 4)), k = (this.k = new Uint8Array(n * 4)), ix = (this.ix = new Uint16Array(m.i));
    let o = p16(b, 0, n, 3, (i, c, v) => (pos[i * 3 + c] = m.c[c] + s16(v) * m.sc));
    o = p8(b, o, n, 3, (i, c, v) => (nor[i * 4 + c] = (v << 24) >> 24));
    o = p8(b, o, n, 3, (i, c, v) => (k[i * 4 + c] = v));
    p16(b, o, m.i, 1, (i, c, v) => (ix[i] = v));
    const [fw, fh] = m.floor;
    this.fl = new Int16Array(fw * fh);
    p16(pack.get(id + '.floor'), 0, fw * fh, 1, (i, c, v) => (this.fl[i] = s16(v)));
    const N = m.vol.n[0] * m.vol.n[1] * m.vol.n[2];
    this.vol = new Uint8Array(N * 4);
    p8(pack.get(id + '.vol'), 0, N, 4, (i, c, v) => (this.vol[i * 4 + c] = v));
    this.see = pack.get(id + '.see');
    // Aberturas com o teste usado igualmente pelo desenho e pela física
    this.holes = m.holes.map((h) => {
      const f = { ...d, x: h.x, z: h.z };
      return {
        ...h,
        inside: (X, Y, Z) => {
          const [a, c] = toLocal(f, X, Z);
          return Math.hypot(a / h.r[0], (Y - h.y) / h.r[1], c / h.r[2]) < 1;
        },
      };
    });
  }
  // Altura do chão da caverna; null fora dela
  floorAt(X, Z) {
    const m = this.m, [fw, fh, s] = m.floor, u = (X - m.bb[0]) / s, v = (Z - m.bb[2]) / s, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= fw - 1 || j >= fh - 1) return null;
    const a = u - i, c = v - j, F = this.fl, q = j * fw + i;
    let t = 0, w = 0;
    for (const [o, k] of [[q, (1 - a) * (1 - c)], [q + 1, a * (1 - c)], [q + fw, (1 - a) * c], [q + fw + 1, a * c]]) if (F[o] !== -32768) {
      t += F[o] * k;
      w += k;
    }
    return w > 0.3 ? this.d.y + t / w / 100 : null;
  }
  inBox(x, y, z, p = 0) {
    const b = this.m.bb;
    return x > b[0] - p && x < b[3] + p && y > b[1] - p && y < b[4] + p && z > b[2] - p && z < b[5] + p;
  }
  voxel(x, y, z) {
    const { n, o, s } = this.m.vol, i = Math.floor((x - o[0]) / s), j = Math.floor((y - o[1]) / s), k = Math.floor((z - o[2]) / s);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return -1;
    return (k * n[1] + j) * n[0] + i;
  }
  // [r, g, b, céu] no ponto: a mesma luz que o shader lê, para a exposição do olho
  light(x, y, z, out = [0, 0, 0, 1]) {
    const v = this.voxel(x, y, z);
    if (v < 0) {
      out[0] = out[1] = out[2] = 0;
      out[3] = 1;
      return out;
    }
    for (let c = 0; c < 3; c++) out[c] = (this.vol[v * 4 + c] / 255) ** 2 * this.m.vol.m;
    out[3] = (this.vol[v * 4 + 3] / 255) ** SKYP;
    return out;
  }
  sees(x, y, z) {
    const v = this.voxel(x, y, z);
    return v < 0 || this.see[v] === 1;
  }
  local(x, z) {
    return toLocal(this.d, x, z);
  }
  world(x, z, y = 0) {
    return toWorld(this.d, x, z, y);
  }
}

export function readCaves(pack) {
  const o = {};
  for (const id of CAVE_IDS) o[id] = new CaveData(pack, id);
  return o;
}
// Área em volta das bocas onde não nascem árvores, pedras nem plantas
export function mouthZones(caves) {
  const l = [];
  for (const c of Object.values(caves)) for (const h of c.holes) {
    if (h.mouth) {
      const r = Math.max(4.5, h.r[0] * 0.9);
      l.push({ x: h.x, z: h.z, r });
      for (const z of [-3, -7]) {
        const [x, w] = c.world(0, z).filter((_, i) => i !== 1);
        l.push({ x, z: w, r: r * 0.8 });
      }
    } else l.push({ x: h.x, z: h.z, r: Math.max(h.r[0], h.r[2]) + 0.8 });
  }
  return l;
}
