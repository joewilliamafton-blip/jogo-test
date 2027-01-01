// Assa o banco de sons: sintetiza cada efeito por código, ajusta o volume e guarda em MP3 num pacote só.
// uso: node tools/bake-sounds.mjs            (precisa do ffmpeg com libmp3lame)
//      node tools/bake-sounds.mjs --lista    (mostra duração, volume e tamanho de cada som)
//      node tools/bake-sounds.mjs --so=gente,abertura    (refaz só esses módulos; o resto vem do pacote atual)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Rng, SR, air, hp, loud, peak, trim } from './sounds/dsp.mjs';
import { writePack } from './lib/pack.mjs';

const MODULES = ['fogo', 'passos', 'golpes', 'agua', 'ar', 'bichos', 'gente', 'maquinas', 'veiculos', 'abertura', 'interface', 'instrumentos'];
const PACK = new URL('../assets/sounds.pack', import.meta.url).pathname;
const MARGIN = 0.1; // sobra em volta de cada laço: a emenda nunca cai na borda do MP3
const dB = (v) => 10 ** (v / 20);

// Segura picos sem mexer no corpo do som: olha 1,5 ms à frente e solta em 35 ms
function limit(x, top) {
  const n = x.length, w = Math.round(SR * 0.0015), rel = Math.exp(-1 / (SR * 0.035)), need = new Float64Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, top / Math.max(1e-9, Math.abs(x[i])));
  const g = new Float64Array(n), q = [];
  let h = 0, e = 1;
  for (let i = 0; i < n + w; i++) {
    if (i < n) {
      while (q.length > h && need[q[q.length - 1]] >= need[i]) q.pop();
      q.push(i);
    }
    const j = i - w;
    if (j < 0) continue;
    while (q[h] < j - w) h++;
    const m = need[q[h]];
    e = m < e ? m + (e - m) * 0.72 : 1 - (1 - e) * rel;
    g[j] = Math.min(e, 1);
  }
  const o = new Float64Array(n);
  for (let i = 0; i < n; i++) o[i] = Math.max(-top, Math.min(top, x[i] * g[i]));
  return o;
}

// Menor taxa que não perde nada audível: compara os agudos cortados com o som inteiro (com realce de agudos)
function rate(x, max) {
  const e = new Float64Array(x.length);
  for (let i = 1; i < x.length; i++) e[i] = x[i] - x[i - 1];
  const all = e.reduce((a, v) => a + v * v, 0);
  for (const r of [16000, 24000]) {
    if (r >= max) return max;
    const h = hp(hp(e.slice(), r * 0.46, 0.54), r * 0.46, 1.31);
    if (h.reduce((a, v) => a + v * v, 0) < all * 0.02) return r;
  }
  return max;
}

function encode(dir, x, r) {
  const a = join(dir, 'a.f64');
  writeFileSync(a, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
  // Taxa variável para sons com silêncio e tons; taxa média para ruído. Fica o arquivo menor
  const run = (f, q) => {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f64le', '-ar', String(SR), '-ac', '1', '-i', a, '-ar', String(r), '-c:a', 'libmp3lame', ...q, '-map_metadata', '-1', '-id3v2_version', '0', '-fflags', '+bitexact', join(dir, f)]);
    return readFileSync(join(dir, f));
  };
  const v = run('v.mp3', ['-q:a', '7']), m = run('m.mp3', ['-abr', '1', '-b:a', { 16000: '20k', 24000: '32k', 32000: '40k' }[r]]);
  return v.length < m.length ? v : m;
}

function make(name, s, AR, dir) {
  const out = [], done = [];
  for (let i = 0; i < (s.n || 1); i++) {
    let x = s.f(new Rng(name + i), i);
    const ar = s.ar ?? AR ?? 0;
    if (!s.loop) x = trim(ar ? air(x, new Rng('ar' + name + i), ar) : x);
    for (const v of x) if (!Number.isFinite(v)) throw new Error(`Som com valor inválido: ${name} ${i}`);
    // Volume: meio-termo entre fone de ouvido e alto-falante de celular (que não toca graves)
    const level = (y) => {
      const a = loud(y), b = loud(y, true);
      return a + Math.max(-5, (b - a) / 2);
    };
    let g = dB(s.lu - level(x));
    const top = dB(s.pico ?? -3);
    if (peak(x) * g > top) {
      x = limit(x, top / g);
      g = dB(s.lu - level(x));
    }
    const k = dB(-1.5) / peak(x), y = x.map((v) => v * k), dur = x.length / SR;
    let z = y;
    if (s.loop) {
      const m = Math.round(MARGIN * SR);
      z = new Float64Array(y.length + 2 * m);
      z.set(y.subarray(y.length - m), 0);
      z.set(y, m);
      z.set(y.subarray(0, m), m + y.length);
    }
    done.push({ z, dur, g: g / k });
  }
  const r = Math.max(...done.map((d) => rate(d.z, s.fino ? 32000 : 24000)));
  for (const d of done) out.push({ mp3: encode(dir, d.z, r), dur: +d.dur.toFixed(4), g: +d.g.toPrecision(4) });
  return { name, r, loop: s.loop ? 1 : 0, lu: s.lu, hz: s.hz, out };
}

if (!isMainThread) {
  const dir = mkdtempSync(join(tmpdir(), 'sons-'));
  try {
    for (const m of workerData) {
      const M = (await import(`./sounds/${m}.mjs`)).default;
      for (const k in M) if (typeof M[k] === 'object') parentPort.postMessage({ m, ...make(k, M[k], M.AR, dir) });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
} else {
  const t0 = Date.now(), got = [];
  // Módulos mais pesados separados entre os núcleos
  const so = process.argv.find((a) => a.startsWith('--so='))?.slice(5).split(',');
  let jobs = [['golpes', 'interface', 'passos'], ['instrumentos', 'ar'], ['bichos', 'gente', 'abertura'], ['agua', 'maquinas', 'fogo'], ['veiculos']];
  if (so) {
    jobs = jobs.map((j) => j.filter((m) => so.includes(m))).filter((j) => j.length);
    const b = readFileSync(PACK), h = 4 + b.readUInt32LE(0), { meta, off } = JSON.parse(b.subarray(4, h))[0], dono = {};
    for (const m of MODULES) for (const k in (await import(`./sounds/${m}.mjs`)).default) {
      if (dono[k] && k !== 'AR') throw new Error(`Nome repetido: ${k} (${dono[k]} e ${m})`);
      dono[k] = m;
    }
    for (const name in meta.sons) if (dono[name] && !so.includes(dono[name])) {
      const e = meta.sons[name];
      got.push({ m: dono[name], name, r: e.r, loop: e.loop || 0, hz: e.hz, velho: true, out: e.v.map(([o, n, dur, g]) => ({ mp3: b.subarray(h + off + o, h + off + o + n), dur, g })) });
    }
  }
  await Promise.all(jobs.map((j) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: j });
    w.on('message', (r) => got.push(r));
    w.on('error', no);
    w.on('exit', (c) => (c ? no(new Error('Falha ao assar ' + j)) : ok()));
  })));
  got.sort((a, b) => MODULES.indexOf(a.m) - MODULES.indexOf(b.m) || (a.name < b.name ? -1 : 1));
  const meta = { margem: MARGIN, sons: {} }, parts = [];
  let off = 0, secs = 0;
  for (const s of got) {
    if (meta.sons[s.name]) throw new Error('Nome repetido: ' + s.name);
    const v = [];
    for (const o of s.out) {
      v.push([off, o.mp3.length, o.dur, o.g]);
      parts.push(o.mp3);
      off += o.mp3.length;
      secs += o.dur;
    }
    meta.sons[s.name] = { r: s.r, v, ...(s.loop && { loop: 1 }), ...(s.hz && { hz: s.hz.map((h) => +h.toFixed(3)) }) };
    if (process.argv.includes('--lista') && !s.velho) console.log(s.m.padEnd(13), s.name.padEnd(16), String(s.out.length).padStart(2), s.out.reduce((a, o) => a + o.dur, 0).toFixed(1).padStart(6) + ' s', (s.out.reduce((a, o) => a + o.mp3.length, 0) / 1024).toFixed(1).padStart(7) + ' KB', String(s.lu).padStart(5) + ' LUFS', s.r);
  }
  const per = {};
  for (const s of got) per[s.m] = (per[s.m] || 0) + s.out.reduce((a, o) => a + o.mp3.length, 0);
  writePack(PACK, [{ name: 'mp3', data: new Uint8Array(Buffer.concat(parts)), meta, cru: true }]);
  console.log(Object.entries(per).map(([k, v]) => `${k} ${(v / 1024).toFixed(0)}`).join(' · '), 'KB');
  console.log(`assets/sounds.pack — ${got.length} sons, ${got.reduce((a, s) => a + s.out.length, 0)} amostras, ${secs.toFixed(0)} s, ${(off / 1024).toFixed(0)} KB em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
