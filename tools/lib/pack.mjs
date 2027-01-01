// Contêiner binário simples: [u32 tamanho do cabeçalho][JSON][blocos deflate].
import { deflateRawSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

export function writePack(path, entries) {
  const head = [], blobs = [];
  let off = 0;
  for (const e of entries) {
    const raw = Buffer.from(e.data.buffer, e.data.byteOffset, e.data.byteLength);
    // `cru`: dado que já chega comprimido (áudio) entra como está
    const z = e.cru ? raw : deflateRawSync(raw, { level: 9, memLevel: 9 });
    head.push({ name: e.name, type: e.data.constructor.name, off, size: z.length, raw: raw.length, meta: e.meta || null, ...(e.cru && { cru: 1 }) });
    blobs.push(z);
    off += z.length;
  }
  const h = Buffer.from(JSON.stringify(head));
  const len = Buffer.alloc(4);
  len.writeUInt32LE(h.length, 0);
  writeFileSync(path, Buffer.concat([len, h, ...blobs]));
  return head.map((e) => `${e.name}: ${(e.raw / 1024).toFixed(0)}KB -> ${(e.size / 1024).toFixed(0)}KB`);
}

// Prediz por gradiente (esq + cima - diagonal), zigzag, e separa bytes altos/baixos.
export function encode16(v, N) {
  const out = new Uint8Array(N * N * 2);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const l = x ? v[i - 1] : 0, u = y ? v[i - N] : 0, d = x && y ? v[i - N - 1] : 0;
      const p = x && y ? l + u - d : x ? l : u;
      let r = (v[i] - p) | 0;
      r = ((r << 1) ^ (r >> 31)) & 0xffff;
      out[i] = r >> 8;
      out[N * N + i] = r & 255;
    }
  }
  return out;
}

export function encode8(v, N, ch = 1) {
  const out = new Uint8Array(v.length);
  for (let c = 0; c < ch; c++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = c * N * N + y * N + x;
        const p = x ? v[i - 1] : y ? v[i - N] : 0;
        out[i] = (v[i] - p) & 255;
      }
    }
  }
  return out;
}
