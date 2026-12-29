// Build: empacota tudo em um único dist/index.html (JS, CSS, WASM e dados embutidos).
// --dev  : sem minificar, com sourcemap inline, em .dev/index.html
// --serve: build de desenvolvimento + servidor local em http://localhost:5173
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { createServer } from 'node:http';

const root = new URL('../', import.meta.url).pathname;
const dev = process.argv.includes('--dev') || process.argv.includes('--serve');
let wasm = null;

const rapierSlim = {
  name: 'rapier-slim',
  setup(b) {
    b.onLoad({ filter: /rapier3d-compat[\\/]dist[\\/]rapier\.mjs$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      const m = src.match(/yield EI\(\{module_or_path:oC\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer\}\)/);
      if (!m) throw new Error('Formato do Rapier mudou: ajuste tools/build.mjs');
      wasm = deflateRawSync(Buffer.from(m[1], 'base64'), { level: 9 });
      return { contents: src.replace(m[0], 'yield EI({module_or_path:yield globalThis.__rapierWasm()})'), loader: 'js' };
    });
  },
};

const glslMin = {
  name: 'glsl-min',
  setup(b) {
    b.onLoad({ filter: /src[\\/].*\.js$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8');
      if (!dev) {
        s = s.replace(/\/\* glsl \*\/ ?`([\s\S]*?)`/g, (_, g) => {
          const t = g
            .replace(/\/\/[^\n]*/g, '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .join('\n');
          // As quebras das pontas ficam: um trecho que termina em #endif não pode colar no próximo
          return '`\n' + t + '\n`';
        });
      }
      return { contents: s, loader: 'js' };
    });
  },
};

export async function make() {
  const out = await build({
    entryPoints: [root + 'src/main.js'],
    bundle: true,
    write: false,
    format: 'esm',
    target: ['es2022'],
    minify: !dev,
    legalComments: 'none',
    sourcemap: dev ? 'inline' : false,
    define: { __DEV__: dev ? 'true' : 'false' },
    plugins: [rapierSlim, glslMin],
    logLevel: 'warning',
  });
  const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  let html = readFileSync(root + 'index.html', 'utf8');
  const css = await build({ entryPoints: [root + 'styles.css'], bundle: true, write: false, minify: !dev, loader: { '.woff2': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' } });
  const pack = (id, buf) => `<script type="application/octet-stream" id="pk-${id}">${buf.toString('base64')}</script>`;
  const packs = wasm ? [pack('rapier', wasm)] : [];
  for (const id of ['world', 'models', 'caves', 'sounds']) if (existsSync(`${root}assets/${id}.pack`)) packs.push(pack(id, readFileSync(`${root}assets/${id}.pack`)));
  const sub = (tag, text) => {
    const i = html.indexOf(tag);
    if (i < 0) throw new Error('marcador ausente: ' + tag);
    html = html.slice(0, i) + text + html.slice(i + tag.length);
  };
  sub('<link rel="stylesheet" href="styles.css">', `<style>${css.outputFiles[0].text}</style>`);
  sub('<script type="module" src="src/main.js"></script>', `${packs.join('\n')}\n<script type="module">${js}</script>`);
  const dir = root + (dev ? '.dev/' : 'dist/');
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + 'index.html', html);
  return { path: dir + 'index.html', kb: Math.round(html.length / 1024), js: Math.round(js.length / 1024) };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const t = Date.now();
  const r = await make();
  console.log(`${r.path} — ${r.kb} KB (JS ${r.js} KB) em ${Date.now() - t} ms`);
  if (process.argv.includes('--serve')) {
    createServer(async (req, res) => {
      if (req.url === '/' || req.url.startsWith('/?') || req.url.startsWith('/index')) {
        try {
          await make();
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          res.end(readFileSync(root + '.dev/index.html'));
        } catch (e) {
          res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
          res.end(String(e.message || e));
        }
      } else {
        res.writeHead(404);
        res.end();
      }
    }).listen(5173, () => console.log('http://localhost:5173'));
  }
}
