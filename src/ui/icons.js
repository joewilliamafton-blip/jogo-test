// Ícones dos itens: fotografa os modelos 3D reais do jogo em um único atlas.
import { Scene, PerspectiveCamera, ShaderMaterial, Mesh, Vector3, Vector4, Matrix4, WebGLRenderTarget, RGBAFormat, UnsignedByteType, DoubleSide } from 'three';
import { propTex } from '../render/materials.js';
import { settle } from '../render/gpu.js';
import { ITEMS, CASA, BUILDS } from '../systems/items.js';
import { itemGeo } from '../systems/item-models.js';
import { buildGeo } from '../systems/build-models.js';
import { casaGeo, junta, lugar } from '../systems/house-models.js';
import { PLANTAS, plantaGeo } from '../systems/house-plans.js';
import { retrato } from '../systems/alturas-models.js';
import { VEIC } from '../vehicles/specs.js';
import { malha } from '../vehicles/models.js';

const COLS = 11;
const VS = /* glsl */ `uniform mat4 uVP; uniform vec4 uTile; attribute vec4 color; attribute vec4 aMat; varying vec2 vUv; varying vec4 vC; varying vec4 vM; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vC = color; vM = aMat; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vec4 q = uVP * p; gl_Position = vec4(q.xy * uTile.xy + uTile.zw * q.w, q.zw); }`;
const FS = /* glsl */ `uniform highp sampler2DArray uPA; uniform highp sampler2DArray uPB; uniform vec3 uEye; varying vec2 vUv; varying vec4 vC; varying vec4 vM; varying vec3 vN; varying vec3 vP;
void main() {
  float lay = floor(vM.x + 0.5); vec4 ta = texture(uPA, vec3(vUv, lay)), tb = texture(uPB, vec3(vUv, lay));
  vec3 a = ta.rgb * ta.rgb * 2.0 * vC.rgb, n = normalize(vN), V = normalize(uEye - vP); if (!gl_FrontFacing) n = -n;
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 t = dx * uy.y - dy * ux.y, b = dy * ux.x - dx * uy.x; float q = max(length(t), length(b)); if (q > 1e-9) { vec2 m = tb.xy * 2.0 - 1.0; n = normalize(n + (t * m.x + b * m.y) / q * 0.8); }
  float r = clamp(tb.z * vM.y, 0.08, 1.0), mt = vM.z, ao = tb.w * vC.a; vec3 f0 = mix(vec3(0.04), a, mt), c = vec3(0.0);
  vec3 L[3]; L[0] = normalize(vec3(-0.5, 0.85, 0.75)); L[1] = normalize(vec3(0.9, 0.25, 0.35)); L[2] = normalize(vec3(0.2, 0.3, -1.0));
  vec3 K[3]; K[0] = vec3(3.1, 2.95, 2.7); K[1] = vec3(0.65, 0.85, 1.05); K[2] = vec3(1.1, 1.25, 1.3);
  for (int i = 0; i < 3; i++) { float d = max(dot(n, L[i]), 0.0); vec3 h = normalize(V + L[i]); float al = r * r, nh = max(dot(n, h), 0.0), dn = nh * nh * (al * al - 1.0) + 1.0, D = al * al / (3.1416 * dn * dn); vec3 F = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, V), 0.0), 5.0); c += K[i] * d * (a * (1.0 - mt) * 0.36 + min(D, 14.0) * F * 0.22); }
  vec3 am = mix(vec3(0.20, 0.23, 0.24), vec3(0.62, 0.68, 0.72), n.y * 0.5 + 0.5); c += am * ao * (a * (1.0 - mt) + f0 * (0.45 + 0.9 * mt)); c += vC.rgb * vM.w * 0.75;
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0); c += rim * vec3(0.20, 0.25, 0.25);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;
// Enquadramento: comprido na diagonal, chato visto de cima, resto em três quartos
const M = new Matrix4(), R = new Matrix4(), c = new Vector3(), s = new Vector3(), v = new Vector3();
function frame(geo, id) {
  geo.computeBoundingBox();
  geo.boundingBox.getCenter(c);
  geo.boundingBox.getSize(s);
  M.makeTranslation(-c.x, -c.y, -c.z);
  const a = [s.x, s.y, s.z], l = a.indexOf(Math.max(...a)), o = a.filter((_, i) => i !== l), long = a[l] > 2.1 * Math.max(...o);
  if (long) {
    // Varas e lanças: engrossa só na foto, para o desenho ficar legível
    const f = Math.min(2.6, Math.max(1, a[l] / Math.max(...o) / 7));
    if (f > 1) M.premultiply(R.makeScale(l === 0 ? 1 : f, l === 1 ? 1 : f, l === 2 ? 1 : f));
    if (l === 0) M.premultiply(R.makeRotationZ(Math.PI / 2));
    if (l === 2) M.premultiply(R.makeRotationX(-Math.PI / 2));
    M.premultiply(R.makeRotationY(ITEMS[id]?.fish ? 0 : 0.6));
    M.premultiply(R.makeRotationZ(-0.72));
    if (ITEMS[id]?.fish) M.premultiply(R.makeRotationZ(-0.6));
  } else {
    M.premultiply(R.makeRotationY(-0.62));
    if (s.y < 0.45 * Math.max(s.x, s.z)) M.premultiply(R.makeRotationX(0.42));
  }
  return M;
}
// Uma água só de telhado parece um piso: o ícone mostra as duas, com a cumeeira no meio. O teto aparece em cima dos pilares
const JUNTO = { telhado: [['telhado', 0, 0, 0, 0, 3], ['telhado', 1, 0, 0, 0, 1], ['cumeeira', 0, 0, 0, 0, 3], ['empena', 0, 1, 0, 0, 0], ['empena', 1, 1, 0, 0, 1]], teto: [['teto', 0, 0, 2], ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ['pilar', i, j, 0])] };
const casinha = (k) => (JUNTO[k] ? junta(JUNTO[k].map(([p, i, j, n, d, q]) => ({ k: p, t: 'madeira', M: p === 'cumeeira' ? lugar('telhado', i, j, n, 0, q).multiply(new Matrix4().makeTranslation(0, 1.2, -1.2)) : lugar(p, i, j, n, d, q) }))) : casaGeo(k, 'madeira'));
const atlas = { url: '', n: 0, rows: 1, at: {} };

export async function makeIcons(renderer, px = 128) {
  await settle(renderer);
  const ids = Object.keys(ITEMS), extra = ['fogueira', 'cama', 'abrigo', 'caixa', 'bancada', 'forno', 'coletor', 'poste', 'tochaP', 'cerca', ...Object.keys(BUILDS).filter((k) => BUILDS[k].veic || BUILDS[k].alto), ...Object.keys(CASA)].map((k) => 'b_' + k), casas = Object.keys(PLANTAS).map((k) => 'r_' + k), all = [...ids, ...extra, ...casas], rows = Math.ceil(all.length / COLS), W = COLS * px, H = rows * px;
  const rt = new WebGLRenderTarget(W, H, { format: RGBAFormat, type: UnsignedByteType, depthBuffer: true, samples: 4 });
  const scene = new Scene(), cam = new PerspectiveCamera(22, 1, 0.01, 200), used = [];
  const mat = new ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...propTex, uEye: { value: null }, uVP: { value: null }, uTile: { value: null } }, side: DoubleSide, toneMapped: false });
  // Tudo em um só desenho: cada objeto é projetado dentro do próprio quadro do atlas
  all.forEach((id, i) => {
    const b = id.startsWith('b_'), peca = b && !!CASA[id.slice(2)], P = id.startsWith('r_') && PLANTAS[id.slice(2)], geo = P ? plantaGeo(P.L, 'madeira', true, P.arvore) : peca ? casinha(id.slice(2)) : b && BUILDS[id.slice(2)]?.alto ? retrato(id.slice(2)) : b && VEIC[id.slice(2)] ? malha(id.slice(2), 'inteiro') : b ? buildGeo(id.slice(2)) : itemGeo(ITEMS[id].model), m = frame(geo, id), p = geo.attributes.position, mesh = new Mesh(geo, mat);
    mesh.matrixAutoUpdate = mesh.frustumCulled = false;
    mesh.matrix.copy(m);
    used.push(geo);
    // Mede o objeto já girado para preencher o quadro
    let nx = 1e9, ny = 1e9, ax = -1e9, ay = -1e9;
    const st = Math.max(1, Math.floor(p.count / 900)), cp = Math.cos(0.38), sp = Math.sin(0.38);
    for (let k = 0; k < p.count; k += st) {
      v.fromBufferAttribute(p, k).applyMatrix4(m);
      const y = v.y * cp - v.z * sp;
      nx = Math.min(nx, v.x);
      ax = Math.max(ax, v.x);
      ny = Math.min(ny, y);
      ay = Math.max(ay, y);
    }
    const r = Math.max(ax - nx, ay - ny) * 0.56 + 1e-4, d = r / Math.tan((11 * Math.PI) / 180), cx = (ax + nx) / 2, cy = (ay + ny) / 2, eye = new Vector3(cx, cy * cp + d * sp, -cy * sp + d * cp);
    cam.position.copy(eye);
    cam.near = d * 0.3;
    cam.far = d * 3;
    cam.rotation.set(-0.38, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const vp = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), row = Math.floor(i / COLS), tile = new Vector4(1 / COLS, 1 / rows, ((i % COLS) + 0.5) / COLS * 2 - 1, (row + 0.5) / rows * 2 - 1);
    mesh.onBeforeRender = () => {
      const u = mat.uniforms;
      u.uEye.value = eye;
      u.uVP.value = vp;
      u.uTile.value = tile;
      mat.uniformsNeedUpdate = true;
    };
    scene.add(mesh);
    atlas.at[id] = [i % COLS, rows - 1 - row];
  });
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, true, false);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  // As geometrias voltam para a placa só quando o jogo precisar delas
  for (const q of new Set(used)) q.dispose();
  // Ler antes de a placa terminar prenderia a página
  await settle(renderer);
  const buf = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  rt.dispose();
  mat.dispose();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const x2 = cv.getContext('2d'), im = x2.createImageData(W, H);
  for (let y = 0; y < H; y++) im.data.set(buf.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
  // Alfa pré-multiplicado do atlas multiamostrado: devolve a cor às bordas
  for (let i = 0; i < im.data.length; i += 4) {
    const a = im.data[i + 3];
    if (a && a < 255) for (let k = 0; k < 3; k++) im.data[i + k] = Math.min(255, (im.data[i + k] * 255) / a);
  }
  x2.putImageData(im, 0, 0);
  atlas.canvas = cv;
  atlas.px = px;
  atlas.rows = rows;
  atlas.cols = COLS;
  atlas.url = cv.toDataURL('image/webp', 0.9);
  const st = document.createElement('style');
  st.textContent = `.ico{background-image:url(${atlas.url});background-size:${COLS * 100}% ${rows * 100}%}`;
  document.head.append(st);
}
export function ico(id, cls = '') {
  const a = atlas.at[id];
  return a ? `<i class="ico ${cls}" style="background-position:${(a[0] / (COLS - 1)) * 100}% ${(a[1] / (atlas.rows - 1)) * 100}%"></i>` : `<i class="ico ${cls}"></i>`;
}
