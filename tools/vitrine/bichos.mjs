// Esculpe os bichos pedidos em paralelo e devolve a malha crua para a vitrine (sem passar pelo pacote assado).
// `cavalo+cavaloSela` junta modelos do mesmo esqueleto numa foto só
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { ANIMALS } = await import('../models/animals.mjs');
  const L = workerData.nome.split('+').map((k) => ANIMALS[k]().build(workerData.lod)), une = (k, T) => {
    const o = new T(L.reduce((s, R) => s + R[k].length, 0));
    let at = 0, v = 0;
    for (const R of L) {
      o.set(k === 'i' && v ? R.i.map((q) => q + v) : R[k], at);
      at += R[k].length;
      v += R.p.length / 3;
    }
    return o;
  };
  parentPort.postMessage({ p: une('p', Float32Array), n: une('n', Float32Array), u: une('u', Float32Array), c: une('c', Float32Array), m: une('m', Float32Array), i: une('i', Uint32Array) });
}
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
export async function bichos(ids) {
  const nomes = [...new Set(ids)], out = {}, um = async () => {
    while (nomes.length) {
      const id = nomes.shift(), [nome, lod = '0'] = id.split('@');
      const R = await new Promise((ok, no) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { nome, lod: +lod } });
        w.on('message', ok);
        w.on('error', no);
      });
      out[id] = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, b64(v)]));
    }
  };
  await Promise.all([um(), um(), um()]);
  return out;
}
