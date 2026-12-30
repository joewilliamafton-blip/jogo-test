// Esculpe e assa personagem e animais em assets/models.pack
//   node tools/bake-models.mjs [nomes...]   (sem nomes = todos; os demais são reaproveitados do cache)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writePack } from './lib/pack.mjs';

const root = new URL('../', import.meta.url).pathname, cache = root + 'node_modules/.cache/ilha/';

async function bake(name) {
  const t = Date.now(), { encode } = await import('./lib/sdf.mjs');
  let M;
  if (name === 'davi') M = (await import('./models/davi.mjs')).makeDavi();
  else if (name === 'relogio') M = (await import('./models/mare.mjs')).makeRelogio();
  else M = (await import('./models/animals.mjs')).ANIMALS[name]();
  const out = [], inf = [];
  for (const lod of [0, 1]) {
    const R = M.build(lod);
    out.push(encode(`${name}${lod}`, R, M));
    inf.push(`${R.i.length / 3} tri / ${R.p.length / 3} vert`);
  }
  return { out, info: `${name}: ${inf.join(' | ')} — ${((Date.now() - t) / 1000).toFixed(1)}s${M.info ? ' — ' + M.info : ''}` };
}

if (!isMainThread) {
  const r = await bake(workerData);
  parentPort.postMessage(r);
} else {
  mkdirSync(cache, { recursive: true });
  let names = ['davi', 'relogio'];
  try {
    names = names.concat(Object.keys((await import('./models/animals.mjs')).ANIMALS));
  } catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  }
  const ask = process.argv.slice(2), todo = names.filter((n) => !ask.length || ask.includes(n) || !existsSync(cache + n + '.json'));
  let k = 0;
  const run = async () => {
    while (k < todo.length) {
      const n = todo[k++];
      await new Promise((ok, no) => {
        const w = new Worker(new URL(import.meta.url), { workerData: n });
        w.on('message', (r) => {
          writeFileSync(cache + n + '.json', JSON.stringify(r.out.map((e) => ({ ...e, data: Buffer.from(e.data).toString('base64') }))));
          console.log(r.info);
          ok();
        });
        w.on('error', no);
      });
    }
  };
  await Promise.all([run(), run(), run()]);
  const all = names.flatMap((n) => JSON.parse(readFileSync(cache + n + '.json', 'utf8')).map((e) => ({ ...e, data: new Uint8Array(Buffer.from(e.data, 'base64')) })));
  writePack(root + 'assets/models.pack', all);
  console.log(`models.pack: ${(readFileSync(root + 'assets/models.pack').length / 1024).toFixed(0)} KB`);
}
