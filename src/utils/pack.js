import { inflateSync } from 'fflate';

function b64ToBytes(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const bin = atob(s), n = bin.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function embedded(id) {
  const el = document.getElementById('pk-' + id);
  if (!el) throw new Error('Dados ausentes: ' + id);
  const bytes = b64ToBytes(el.textContent);
  el.remove();
  return bytes;
}

export const inflateRaw = (bytes, size) => inflateSync(bytes, size ? { out: new Uint8Array(size) } : undefined);

const TYPES = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Float32Array };

export class Pack {
  constructor(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const hl = dv.getUint32(0, true);
    this.head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + hl)));
    this.base = 4 + hl;
    this.bytes = bytes;
  }
  entry(name) {
    const e = this.head.find((h) => h.name === name);
    if (!e) throw new Error('Entrada ausente no pacote: ' + name);
    return e;
  }
  meta(name) {
    return this.entry(name).meta;
  }
  get(name) {
    const e = this.entry(name);
    const src = this.bytes.subarray(this.base + e.off, this.base + e.off + e.size);
    if (e.cru) return src;
    const raw = inflateRaw(src, e.raw);
    const T = TYPES[e.type] || Uint8Array;
    return new T(raw.buffer, raw.byteOffset, e.raw / T.BYTES_PER_ELEMENT);
  }
}

export function decode16(src, N) {
  const out = new Uint16Array(N * N), NN = N * N;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const z = (src[i] << 8) | src[NN + i];
      const r = (z >>> 1) ^ -(z & 1);
      const l = x ? out[i - 1] : 0, u = y ? out[i - N] : 0, d = x && y ? out[i - N - 1] : 0;
      out[i] = (x && y ? l + u - d : x ? l : u) + r;
    }
  }
  return out;
}

export function decode8(src, N, ch = 1) {
  for (let c = 0; c < ch; c++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = c * N * N + y * N + x;
        src[i] = (src[i] + (x ? src[i - 1] : y ? src[i - N] : 0)) & 255;
      }
    }
  }
  return src;
}
