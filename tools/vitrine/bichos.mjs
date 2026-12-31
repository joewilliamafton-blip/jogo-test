// Esculpe os bichos pedidos em paralelo e devolve a malha crua para a vitrine (sem passar pelo pacote assado).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { ANIMALS } = await import('../models/animals.mjs');
  const M = ANIMALS[workerData.nome](), R = M.build(workerData.lod);
  parentPort.postMessage({ p: R.p, n: R.n, u: R.u, c: R.c, m: R.m, i: R.i });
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
