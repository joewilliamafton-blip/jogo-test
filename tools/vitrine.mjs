// Vitrine: fotografa modelos do jogo lado a lado, sem abrir o jogo inteiro. Serve para conferir a forma de cada peça.
// uso: node tools/vitrine.mjs saida.png id[:vista],id[:vista]... [--px=420] [--cols=4] [--fonte=item|obra|leve|aviao|casa|veiculo|bicho]
// Na fonte `aviao`, `peça@nome` usa uma câmera pronta de tools/vitrine/aviao.js
// vistas: inteiro (padrão), cabeca (30 cm do alto), lado, frente, topo, baixo, perto
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { bichos } from './vitrine/bichos.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname;
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [out, list] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const px = +arg('px', 420), cols = +arg('cols', 4), giro = +arg('giro', 0.62), sobe = +arg('sobe', 0.22);

const entry = `
import { WebGLRenderer, Scene, PerspectiveCamera, ShaderMaterial, Mesh, Vector3, DoubleSide, SRGBColorSpace, LinearSRGBColorSpace } from 'three';
import { genPropTextures } from '${root}src/render/textures.js';
import * as fontes from '${root}tools/vitrine/fontes.js';
const VS = \`attribute vec4 color; attribute vec4 aMat; varying vec2 vUv; varying vec4 vC; varying vec4 vM; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vC = color; vM = aMat; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }\`;
const FS = \`precision highp float; uniform highp sampler2DArray uPA; uniform highp sampler2DArray uPB; uniform float uClay; varying vec2 vUv; varying vec4 vC; varying vec4 vM; varying vec3 vN; varying vec3 vP;
uniform vec3 uL0; uniform vec3 uL1; uniform vec3 uL2;
vec3 env(vec3 d) { float h = d.y * 0.5 + 0.5; return mix(vec3(0.10, 0.085, 0.06), vec3(0.42, 0.55, 0.74), smoothstep(0.30, 0.80, h)) + vec3(0.16, 0.15, 0.13) * smoothstep(0.40, 0.52, h) * smoothstep(0.70, 0.52, h); }
void main() {
  float lay = floor(vM.x + 0.5); vec4 ta = texture(uPA, vec3(vUv, lay)), tb = texture(uPB, vec3(vUv, lay));
  vec3 a = ta.rgb * ta.rgb * 2.0 * vC.rgb, n = normalize(vN), V = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = -n;
  if (uClay > 0.5) a = vec3(0.45);
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  vec3 A = cross(dy, n), B0 = cross(n, dx), T = A * ux.x + B0 * uy.x, B = A * ux.y + B0 * uy.y; float im = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-14); vec2 m = tb.xy * 2.0 - 1.0;
  if (uClay < 0.5) n = normalize(n + (T * m.x + B * m.y) * im);
  float r = clamp(tb.z * vM.y, 0.05, 1.0), mt = vM.z, ao = tb.w * vC.a; vec3 f0 = mix(vec3(0.04), a, mt), c = vec3(0.0);
  vec3 L[3]; L[0] = uL0; L[1] = uL1; L[2] = uL2;
  vec3 K[3]; K[0] = vec3(3.6, 3.35, 2.95); K[1] = vec3(0.35, 0.45, 0.6); K[2] = vec3(0.6, 0.7, 0.75);
  for (int i = 0; i < 3; i++) { float d = max(dot(n, L[i]), 0.0); vec3 h = normalize(V + L[i]); float al = r * r, nh = max(dot(n, h), 0.0), dn = nh * nh * (al * al - 1.0) + 1.0, D = al * al / (3.1416 * dn * dn); vec3 F = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, V), 0.0), 5.0); c += K[i] * d * (a * (1.0 - mt) * 0.3183 + min(D, 20.0) * F * 0.25); }
  vec3 am = env(n) * 0.75; c += am * ao * a * (1.0 - mt); vec3 R = reflect(-V, n); float fr = pow(1.0 - max(dot(n, V), 0.0), 5.0); c += mix(env(R), env(n), r) * (f0 + (max(vec3(1.0 - r), f0) - f0) * fr) * ao; c += vC.rgb * vM.w * ta.rgb * 2.0;
  c *= 0.92; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}\`;
window.foto = (ids, px, cols, fonte, giro, sobe, clay) => {
  const rows = Math.ceil(ids.length / cols), cv = document.createElement('canvas');
  const R = new WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  R.outputColorSpace = LinearSRGBColorSpace;
  R.setSize(cols * px, rows * px, false);
  const t = genPropTextures(R, 256, 4), u = { uPA: { value: t.A }, uPB: { value: t.B }, uClay: { value: clay ? 1 : 0 }, uL0: { value: new Vector3() }, uL1: { value: new Vector3() }, uL2: { value: new Vector3() } };
  const mat = new ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, side: DoubleSide });
  R.setScissorTest(true);
  R.setClearColor(0x6d7274, 1);
  const info = [], v = new Vector3();
  ids.forEach((q, i) => {
    const [id, vista = 'inteiro'] = q.split(':'), geo = fontes[fonte](id), sc = new Scene(), m = new Mesh(geo, mat), cam = new PerspectiveCamera(20, 1, 0.01, 400);
    sc.add(m);
    geo.computeBoundingBox();
    const b = geo.boundingBox.clone();
    if (vista === 'cabeca') b.min.y = Math.max(b.min.y, b.max.y - 0.30);
    if (vista === 'pe') b.max.y = Math.min(b.max.y, b.min.y + 0.30);
    const c = b.getCenter(new Vector3()), yaw = vista === 'lado' ? -Math.PI / 2 : vista === 'frente' ? 0 : vista === 'tras' ? Math.PI : vista === 'atras' ? Math.PI + giro : -Math.PI / 2 + giro, up = vista === 'topo' ? 1.35 : vista === 'baixo' ? -0.6 : vista === 'lado' || vista === 'frente' ? 0.02 : sobe;
    const d = new Vector3(Math.sin(yaw) * -1 * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)), rt = new Vector3().crossVectors(new Vector3(0, 1, 0), d).normalize(), u2 = new Vector3().crossVectors(d, rt);
    u.uL0.value.copy(d).multiplyScalar(0.55).addScaledVector(rt, -0.75).addScaledVector(u2, 0.8).normalize();
    u.uL1.value.copy(d).multiplyScalar(0.3).addScaledVector(rt, 1).addScaledVector(u2, 0.1).normalize();
    u.uL2.value.copy(d).multiplyScalar(-1).addScaledVector(rt, 0.4).addScaledVector(u2, 0.5).normalize();
    let ax = 0, ay = 0;
    for (let k = 0; k < 8; k++) {
      v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).sub(c);
      ax = Math.max(ax, Math.abs(v.dot(rt)));
      ay = Math.max(ay, Math.abs(v.dot(u2)));
    }
    const r = Math.max(ax, ay) * (vista === 'perto' ? 0.55 : 1.06), D = r / Math.tan((10 * Math.PI) / 180);
    cam.position.copy(c).addScaledVector(d, D + b.getSize(v).length() * 0.3);
    cam.near = D * 0.05;
    cam.far = D * 4;
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    const V = fontes.vistas?.[id];
    if (V) {
      cam.fov = V.fov;
      cam.position.set(...V.p);
      cam.near = 0.05;
      cam.far = 300;
      cam.lookAt(...V.t);
    }
    cam.updateProjectionMatrix();
    const x = (i % cols) * px, y = (rows - 1 - Math.floor(i / cols)) * px;
    R.setViewport(x, y, px, px);
    R.setScissor(x, y, px, px);
    R.clear();
    R.render(sc, cam);
    let m1 = -9, n1 = 0, tip = [0, 0, 0];
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) m1 = Math.max(m1, p.getZ(k));
    for (let k = 0; k < p.count; k++) if (p.getZ(k) > m1 - 0.012) { tip[0] += p.getX(k); tip[1] += p.getY(k); tip[2] += p.getZ(k); n1++; }
    const S = b.getSize(new Vector3());
    info.push(id + ' tri ' + geo.index.count / 3 + ' vert ' + p.count + ' caixa ' + S.toArray().map((q) => q.toFixed(3)).join('x') + ' fio ' + tip.map((q) => (q / n1).toFixed(3)).join(','));
  });
  const d = cv.toDataURL('image/png');
  R.dispose();
  R.forceContextLoss();
  return { d, info };
};
window.pronto = true;`;

const r = await build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife', target: ['es2022'], define: { __DEV__: 'true' }, logLevel: 'warning' });
const dir = mkdtempSync(join(tmpdir(), 'vitrine-'));
writeFileSync(join(dir, 'v.html'), `<!doctype html><meta charset="utf-8"><body><script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
p.on('console', (m) => m.type() !== 'log' && console.log('[' + m.type() + ']', m.text().slice(0, 600)));
p.on('pageerror', (e) => console.log('[erro]', String(e.stack || e).slice(0, 900)));
await p.goto('file://' + join(dir, 'v.html'));
const ids = list === '-' ? JSON.parse(readFileSync(0, 'utf8')) : list.split(',');
if (arg('fonte') === 'bicho') await p.evaluate((d) => void (window.BICHOS = d), await bichos(ids.map((q) => q.split(':')[0])));
const o = await p.evaluate(([a, q, c, f, g, s, k]) => window.foto(a, q, c, f, g, s, k), [ids, px, cols, arg('fonte', 'item'), giro, sobe, process.argv.includes('--barro')]);
writeFileSync(out, Buffer.from(o.d.split(',')[1], 'base64'));
console.log(o.info.join('\n'));
await b.close();
