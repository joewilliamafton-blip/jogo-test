// Construção: prévia no terreno, validação, encaixe de cercas, fogo com combustível, armazenamento, água da chuva e abrigo.
import { ORDER } from '../render/order.js';
import { Mesh, Matrix4, Vector3, Quaternion, DoubleSide } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { makeMat, propMat } from '../render/materials.js';
import { vegMat, vegU } from '../world/veg-material.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { buildGeo } from './build-models.js';
import { BUILDS, CASA, ITEMS, RECIPES } from './items.js';
import { Casa } from './house.js';
import { PLANTAS, Rapida } from './house-plans.js';
import { Patio } from '../vehicles/patio.js';
import { encaixa, muros, tampa } from './furniture.js';
import { CRESCE } from './fire.js';
import { prende, pecaDe, assenta } from './mount.js';
import { Inventory } from './inventory.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { clamp, damp, list, num, rnd } from '../utils/math.js';

const box = (hx, hy, hz, x, y, z, rz = 0) => ({ t: 'box', hx, hy, hz, x, y, z, rz });
const cyl = (h, r, x, y, z) => ({ t: 'cyl', h, r, x, y, z });
const POSTS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => cyl(0.7, 0.05, x * 0.64, 0.7, z * 0.64));
// align: acompanha a inclinação do chão. half: caixa de teste de espaço livre. costas: a parte de trás (-z) procura a parede
const DEF = {
  fogueira: { parts: ['fogueira', 'lenha'], cols: [cyl(0.07, 0.5, 0, 0.05, 0)], thin: 1, align: 1, half: [0.5, 0.35, 0.5], fire: { max: 900, rate: 1, y: 0.26, r: 20, c: [17, 6.3, 1.6], heat: 1, s: 1 }, start: 200 },
  cama: { costas: 1, parts: ['cama'], leaf: 1, cols: [box(0.5, 0.06, 1.0, 0, 0.07, 0)], thin: 1, align: 1, half: [0.5, 0.35, 1.0] },
  abrigo: { parts: ['abrigo'], leaf: 1, cols: [box(0.05, 1.08, 1.36, -0.63, 0.90, 0, -0.60), box(0.05, 1.08, 1.36, 0.63, 0.90, 0, 0.60), box(0.62, 0.55, 0.05, 0, 0.55, -1.3)], half: [1.0, 0.7, 1.25], roof: [1.05, 1.35, 1.8] },
  caixa: { costas: 1, parts: ['caixa', 'tampa'], cols: [box(0.46, 0.25, 0.28, 0, 0.25, 0)], align: 1, half: [0.46, 0.25, 0.3], slots: 20 },
  bancada: { costas: 1, parts: ['bancada'], cols: [box(0.80, 0.44, 0.33, 0, 0.44, 0)], half: [0.8, 0.4, 0.36] },
  forno: { costas: 1, parts: ['forno'], cols: [cyl(0.5, 0.66, 0, 0.45, 0), cyl(0.25, 0.2, 0, 1.18, 0)], half: [0.62, 0.55, 0.7], fire: { max: 900, rate: 0.8, y: 0.30, z: 0.10, r: 11, c: [9.5, 3.3, 0.75], heat: 0.5, s: 0.62, vent: 1.45, inner: 1 }, start: 150 },
  coletor: { costas: 1, parts: ['coletor'], cols: [cyl(0.21, 0.28, 0, 0.21, 0), ...POSTS], half: [0.68, 0.6, 0.68], tank: 20 },
  poste: { costas: 1, parts: ['poste'], cols: [cyl(0.78, 0.07, 0, 0.78, 0)], half: [0.15, 0.6, 0.15], fire: { max: 700, rate: 0.4, y: 1.56, r: 16, c: [9.5, 3.9, 1.1], heat: 0.12, s: 0.55 }, start: 260 },
  // mural: fica preso numa superfície em pé (mount.js). item: a obra é o próprio objeto da mochila, que volta inteiro
  tochaP: { mural: 1, item: 'tocha', parts: ['tochaP'], half: [0.1, 0.35, 0.16], fire: { max: 420, rate: 0.4, y: 0.42, z: 0.255, r: 14, c: [9, 3.7, 1.05], heat: 0.1, s: 0.5 }, start: 420 },
  cerca: { parts: ['cerca'], cols: [box(1.06, 0.55, 0.07, 0, 0.5, 0)], shear: 1, half: [0.85, 0.4, 0.12] },
};
const inBox = (dx, dy, dz, yaw, hx, hz, h) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return Math.abs(c * dx - s * dz) < hx && Math.abs(s * dx + c * dz) < hz && dy > -0.6 && dy < h;
};
const FUEL = ['madeira', 'galho', 'galhoG', 'carvao', 'casca', 'tabua', 'folhas', 'resina'], ESTOPA = ['resina', 'casca', 'fibra', 'folhas'];

const FUMES = { ...FX.smoke, s0: 0.13, s1: 1.25, a: 0.13, life: 4.2, col: [0.22, 0.21, 0.21] }, STEAMY = { ...FX.smoke, s0: 0.2, s1: 1.7, a: 0.24, life: 4.2, col: [0.62, 0.62, 0.64] };
// Peça desenhada em luz: a prévia do que se vai colocar e a marca do que falta
const previa = (uniforms) => makeMat({
  name: 'previa', transparent: true, depthWrite: true, unlit: true, side: DoubleSide, uniforms,
  varyings: 'varying vec2 vUv;\nvarying vec4 vMat;\n', vpars: 'attribute vec4 aMat;', vert: 'vUv = uv; vMat = aMat; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
  fpars: 'uniform vec3 uGhost; uniform sampler2D uFA;',
  frag: 'if (vMat.x < -0.5 && texture2D(uFA, vUv).a < 0.42) discard; float rm = pow(1.0 - abs(dot(ng, V)), 2.0), ln = 0.75 + 0.25 * sin(vWP.y * 60.0 - uTime * 5.0); s.emis = uGhost * (ambient(vec3(0.0, 1.0, 0.0)) * uAmbK * 1.1 + 0.03) * (0.6 + rm * 1.6) * ln; s.alpha = 0.40 + rm * 0.35;',
});
export class Construction {
  constructor(g) {
    this.g = g;
    this.list = [];
    this.uid = 0;
    this.stamp = 0;
    this.mode = null;
    this.roofs = [];
    this.leafMat = vegMat({ name: 'construcao', hero: true });
    // Lenha em brasa
    this.emberMat = propMat({
      varyings: 'varying float vLy;\n', vert: 'vLy = pos.y; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
      frag: 'float eb = texture2D(uNoise, vWP.xz * 1.7 + vec2(0.0, vWP.y * 2.1)).r; float ek = smoothstep(0.30, 0.02, vLy + (eb - 0.5) * 0.22); s.alb *= mix(1.0, 0.18, ek); s.emis += vec3(5.5, 1.25, 0.16) * ek * smoothstep(0.42, 0.75, eb + 0.12 * sin(uTime * 2.3 + vWP.x * 19.0)) * 1.6;',
    });
    this.ghostU = { uGhost: { value: new Vector3() }, uFA: vegU.uFA };
    this.ghostMat = previa(this.ghostU);
    this.casa = new Casa(g, this);
    // Marca do que falta numa obra parada: a mesma luz da prévia, com cor própria
    this.faltaU = { uGhost: { value: new Vector3() }, uFA: vegU.uFA };
    this.faltaMat = previa(this.faltaU);
    this.rapida = new Rapida(g, this);
    this.patio = new Patio(g, this);
    bus.on('treeFall', (e) => this.despenca((b) => b.em === 'a' + e.t));
    bus.on('rockBreak', (e) => this.despenca((b) => b.em === 'r' && Math.hypot(b.x - e.x, b.z - e.z) < 2.4));
  }

  // ---- Modo de posicionamento ----
  // leva: objeto que já existe e está mudando de lugar
  start(k, t, leva = null) {
    if (CASA[k]) return this.casa.start(k, t);
    if (PLANTAS[k]?.arvore || BUILDS[k]?.alto) return this.g.alto.start(k, t);
    if (PLANTAS[k]) return this.rapida.start(k, t);
    if (BUILDS[k].veic) return this.patio.start(k, t);
    this.cancel(true);
    const d = DEF[k];
    this.mode = { k, rot: 0, quarto: 0, ok: false, why: null, x: 0, y: 0, z: 0, yaw: 0, onde: null, V: null, M: new Matrix4(), T: new Matrix4(), m: [], leva };
    if (leva) this.solta(leva);
    for (const p of d.parts) {
      const m = new Mesh(buildGeo(p), this.ghostMat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = ORDER.PREVIA;
      this.g.scene.add(m);
      this.mode.m.push(m);
    }
    this.mt = 0;
    bus.emit('buildMode', { k });
  }
  // Encaixado na casa gira de lado em lado; solto no terreno, de 15 em 15 graus
  rotate(s = 1) {
    const m = this.mode;
    if (m?.casa) return this.casa.gira(s);
    if (m?.alto) return this.g.alto.gira(s);
    if (m?.planta) return void (m.rot = (m.rot + s) & 3);
    if (m?.veic) return void ((m.rot += s * 0.2618), (m.t = 0));
    if (m && !DEF[m.k].mural) m.onde ? (m.quarto = (m.quarto + s) & 3) : (m.rot += s * 0.2618), m.t = 0;
  }
  cancel(quiet) {
    const m = this.mode;
    if (!m) return;
    for (const q of m.m) this.g.scene.remove(q);
    if (m.alto) for (const q of m.m) q.geometry.dispose();
    this.mode = null;
    if (m.leva) this.firma(m.leva);
    if (!quiet) bus.emit('buildMode', { k: null });
  }
  // Mudar de lugar: o objeto sai do chão com tudo que tem dentro e volta a ficar firme onde for colocado
  solta(b) {
    b.leva = true;
    for (const m of [...b.m, b.water]) if (m) m.visible = false;
    this.g.phys.removeStatic(b.id);
    this.g.zones.remove(b.id);
  }
  firma(b) {
    b.leva = false;
    b.cov = undefined;
    this.matrix(b.k, b.x, b.y, b.z, b.yaw, b.M, b.cave);
    this.pose(b);
    this.collide(b);
    this.zona(b);
    this.stamp++;
  }
  zona(b) {
    const d = DEF[b.k];
    if (d.mural) return;
    if (!b.cave && !this.g.player.ctrl.inCave && this.casa.piso(b.x, b.z, b.y) === null) this.g.zones.add(b.id, b.x, b.z, b.k === 'cerca' ? 0.35 : b.k === 'poste' ? 0.3 : Math.max(d.half[0], d.half[2]) + 0.15);
  }
  // Extremos livres de cercas próximas
  fenceEnd(x, z) {
    let b = null, bd = 1.7;
    for (const f of this.list) if (f.k === 'cerca') for (const s of [-1, 1]) {
      const ex = f.x + Math.cos(f.yaw) * s, ez = f.z - Math.sin(f.yaw) * s, d = Math.hypot(ex - x, ez - z);
      if (d < bd) {
        bd = d;
        b = { x: ex, z: ez };
      }
    }
    // Quina de uma parede da casa também emenda a cerca
    for (const q of muros(this.casa.bases, x, this.mode.y, z, 3)) for (const s of [-1, 1]) {
      const ex = q.x + q.tx * s * (q.l + q.e), ez = q.z + q.tz * s * (q.l + q.e), d = Math.hypot(ex - x, ez - z);
      if (d < bd) {
        bd = d;
        b = { x: ex, z: ez };
      }
    }
    return b;
  }
  matrix(k, x, y, z, yaw, out, cave) {
    const d = DEF[k], g = this.g, plano = !cave && this.casa.piso(x, z, y) !== null, H = (a, b) => (plano ? y : cave ? g.caves.floorNear(x + a, z + b, y) ?? y : this.ground(x + a, z + b, y));
    if (d.shear) {
      const c = Math.cos(yaw), s = Math.sin(yaw), a = H(-c, s), b = H(c, -s), k2 = (b - a) / 2;
      return out.set(c, 0, s, x, k2, 1, 0, (a + b) / 2, -s, 0, c, z, 0, 0, 0, 1);
    }
    _q.setFromAxisAngle(_y, yaw);
    if (d.mural) return out.compose(_v.set(x, y, z), _q, _one);
    if (d.align) {
      const e = Math.max(0.35, d.half[0]);
      _n.set(H(-e, 0) - H(e, 0), 2 * e, H(0, -e) - H(0, e)).normalize();
      _q.premultiply(_q2.setFromUnitVectors(_y, _n));
    }
    return out.compose(_v.set(x, y, z), _q, _one);
  }
  // Altura do piso: casa, terreno ou chão de caverna
  ground(x, z, near) {
    const g = this.g, h = g.world.heightAt(x, z);
    if (!g.player.ctrl.inCave) return this.casa.piso(x, z, near) ?? h;
    const f = g.phys.floor(x, near + 1.2, z, 4);
    return f ? f.y : h;
  }
  check(m) {
    const g = this.g, d = DEF[m.k], b = BUILDS[m.k], w = g.world, p = g.player.ctrl;
    if (!m.leva && !g.inv.has(b.need)) return 'Faltam materiais';
    if (!m.leva && this.list.filter((q) => !q.fixed).length >= 160) return 'Limite de construções atingido';
    if (d.mural) {
      if (!m.preso) return 'Olhe de perto para uma parede, pilar, escada, pedra ou tronco';
      if (g.water && w.waterLevel(m.x, m.z) > m.y - 0.1 && !p.inCave) return 'Não dá para prender na água';
      return this.list.some((q) => q !== m.leva && Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z) < 0.28) ? 'Já existe algo aqui' : null;
    }
    const chao = p.inCave ? null : this.casa.chao(m.x, m.z, m.y);
    if (chao) {
      if (m.k === 'fogueira' && ['palha', 'bambu', 'madeira', 'tora'].includes(chao.t)) return 'Fogo em piso que queima não dá. Use piso de barro, pedra, tijolo ou ferro';
      // O móvel inteiro precisa caber no piso
      const [a, , c] = d.half, s = Math.sin(m.yaw), k = Math.cos(m.yaw);
      for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (this.casa.piso(m.x + (a * i * k + c * j * s) * 0.9, m.z + (c * j * k - a * i * s) * 0.9, m.y) !== m.y) return 'Passa da borda do piso';
    } else if (!p.inCave) {
      const l = w.waterLevel(m.x, m.z);
      if (l > m.y - 0.04 || m.y < 0.45) return 'Não dá para construir na água';
      if (w.lavaLevel(m.x, m.z) > -900) return 'Quente demais aqui';
    } else if (!['fogueira', 'cama', 'caixa', 'poste', 'bancada'].includes(m.k)) return 'Só ao ar livre';
    const r = Math.max(0.45, Math.min(b.r, 1.4)), hs = [[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, c]) => this.ground(m.x + a, m.z + c, m.y));
    if (!chao && Math.max(...hs) - Math.min(...hs) > 2 * r * b.slope) return 'Terreno inclinado demais';
    if (Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 0.5 || inBox(p.pos.x - m.x, p.pos.y - m.y, p.pos.z - m.z, m.yaw, d.half[0] + 0.24, d.half[2] + 0.24, d.half[1] * 2)) return 'Dê um passo para trás';
    if (tampa(muros(this.casa.bases, m.x, m.y, m.z), d.half, m.x, m.z, m.yaw)) return 'Vai tampar a porta';
    // Espaço livre: árvores, rochas, ruínas e outras construções
    const [hx, hy, hz] = d.half;
    m.T.decompose(_v, _q, _s);
    _v.y += hy + 0.22;
    const c = g.phys.rw.intersectionWithShape(_v, _q, new RAPIER.Cuboid(hx * 0.92, hy, hz * 0.92), undefined, GROUP.Q_SOLID, undefined, undefined, (k) => {
      const t = g.phys.info.get(k.handle);
      return t && t.type !== 'terrain' && !(m.k === 'cerca' && t.b?.k === 'cerca');
    });
    if (c) return 'Algo está no caminho';
    for (const q of this.list) if (q !== m.leva && Math.abs(q.y - m.y) < 1.2 && Math.hypot(q.x - m.x, q.z - m.z) < 0.35) return 'Já existe algo aqui';
    if (m.k !== 'cerca' && g.farm.plots.some((q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.6 + b.r * 0.6)) return 'Há um canteiro aqui';
    return null;
  }
  preview(dt) {
    if (this.mode.casa) return this.casa.preview(dt);
    if (this.mode.alto) return this.g.alto.preview(dt);
    if (this.mode.planta) return this.rapida.preview(dt);
    if (this.mode.veic) return this.patio.preview(dt);
    const m = this.mode;
    if (this.g.dead || this.g.player.ctrl.swim) return this.cancel();
    this.mira(m);
    m.t = (m.t || 0) - dt;
    if (m.t <= 0) {
      m.t = 0.1;
      m.why = this.check(m);
      m.ok = !m.why;
    }
    // A prévia corre até o lugar, puxada como um ímã
    const V = (m.V ??= [m.x, m.y, m.z, m.yaw]), f = Math.hypot(V[0] - m.x, V[2] - m.z) > 3 ? 1 : 1 - Math.exp(-24 * dt);
    [m.x, m.y, m.z].forEach((v, i) => (V[i] += (v - V[i]) * f));
    V[3] += Math.atan2(Math.sin(m.yaw - V[3]), Math.cos(m.yaw - V[3])) * f;
    this.matrix(m.k, ...V, m.M);
    m.pulso = Math.max(0, (m.pulso || 0) - dt * 4);
    this.ghostU.uGhost.value.set(...(m.ok ? [0.35, 2.2, 0.75] : [2.6, 0.35, 0.2])).multiplyScalar(1 + 1.3 * m.pulso);
    DEF[m.k].parts.forEach((p, i) => {
      m.m[i].matrix.copy(m.M);
      if (p === 'tampa') m.m[i].matrix.multiply(LID0);
      m.m[i].matrixWorld.copy(m.m[i].matrix);
    });
  }
  // Lugar exato do objeto para o olhar de agora: ponto olhado, ímã da casa e dos vizinhos, altura do piso
  mira(m) {
    const g = this.g, p = g.player.ctrl.pos, y0 = g.player.cam.yaw + Math.PI, b = BUILDS[m.k], d = DEF[m.k];
    this.casa.olho();
    const A = this.casa.alvo();
    if (d.mural) return this.miraMural(m, A);
    const dx = A.x - p.x, dz = A.z - p.z, D = Math.hypot(dx, dz), r = clamp(D, b.r + 0.55, Math.max(b.r + 0.55, d.half[0] + 1.45, d.half[2] + 1.45)), h = D > 0.05 ? [dx / D, dz / D] : [Math.sin(y0), Math.cos(y0)];
    let x = p.x + h[0] * r, z = p.z + h[1] * r, yaw = y0 + Math.PI + m.rot, onde = null;
    if (m.k === 'cerca') {
      yaw = y0 + m.rot;
      const e = this.fenceEnd(x, z);
      if (e) {
        const a = Math.round(Math.atan2(-(z - e.z), x - e.x) / 0.1309) * 0.1309 + m.rot;
        x = e.x + Math.cos(a);
        z = e.z - Math.sin(a);
        yaw = a;
      }
    } else if (!g.player.ctrl.inCave) {
      const alvo = A.hit?.info?.p, W = muros(this.casa.bases, A.x, p.y, A.z), chao = this.casa.chao(x, z, p.y), O = [];
      for (const q of this.list) if (q !== m.leva && q.k !== 'cerca' && Math.abs(q.y - p.y) < 1.2 && Math.hypot(q.x - x, q.z - z) < 3) O.push({ id: q.id, x: q.x, z: q.z, yaw: q.yaw, half: DEF[q.k].half });
      O.sort((q, s) => Math.hypot(q.x - x, q.z - z) - Math.hypot(s.x - x, s.z - z));
      const e = encaixa({ half: d.half, costas: d.costas, ...(alvo && W.some((q) => q.p === alvo) ? { x: A.x, z: A.z } : { x, z }), olhar: y0 + Math.PI, rot: m.quarto, alvo, P: p, chao: chao && chao.b, W, O });
      if (e) ({ x, z, yaw, onde } = e);
    }
    if (onde && onde !== m.onde && !/^(casa)?$/.test(onde)) {
      m.pulso = 1;
      bus.emit('encaixou', { k: m.k });
    }
    Object.assign(m, { x, z, yaw, onde, y: this.ground(x, z, p.y) });
    this.matrix(m.k, x, m.y, z, yaw, m.T);
  }
  // Objeto de parede: gruda na superfície olhada
  miraMural(m, A) {
    const g = this.g, s = prende(g, A, { solto: this.casa.solta, alt: DEF[m.k].alt }), y0 = g.player.cam.yaw;
    if (s && s.onde !== m.onde && s.onde !== 'livre') {
      m.pulso = 1;
      bus.emit('encaixou', { k: m.k });
    }
    Object.assign(m, s || { x: A.x, y: A.y, z: A.z, yaw: y0, onde: null }, { preso: s });
    this.matrix(m.k, m.x, m.y, m.z, m.yaw, m.T);
  }
  // Prende com a mão o que se está segurando, sem abrir o modo de obra
  prega(k) {
    const g = this.g, i = g.inv.sel, s = g.inv.s[i], m = { k, x: 0, y: 0, z: 0, yaw: 0, T: new Matrix4() };
    this.casa.olho();
    this.miraMural(m, this.casa.alvo());
    const e = this.check(m);
    if (e) return bus.emit('toast', { t: e, k: 'warn' });
    g.act('encostaA', { faceYaw: m.yaw + Math.PI, aimY: m.y + 0.2 - g.player.ctrl.pos.y, hit: () => {
      if (g.inv.s[i] !== s) return;
      const on = g.equip.lit === 'torch', f = g.equip.fg ?? 1, d = s.d;
      g.equip.lit = false;
      g.inv.removeAt(i, 1);
      const b = this.spawn(k, m.x, m.y, m.z, m.yaw, { preso: m.preso, fuel: d, cave: g.player.ctrl.inCave });
      if (on) this.light(b, true, f, 1);
      g.stats.built++;
      bus.emit('built', { b, x: b.x, y: b.y, z: b.z, k, prega: 1 });
    } });
  }
  // Tira da parede e leva na mão, do jeito que estava
  despega(b) {
    const g = this.g, id = DEF[b.k].item, on = b.lit, d = Math.max(1, b.fuel);
    if (g.inv.add(id, 1, { d })) return bus.emit('toast', { t: 'Mochila cheia.', k: 'warn' });
    this.remove(b);
    const i = g.inv.s.findIndex((s) => s?.id === id && s.d === d);
    if (i >= 0 && i < 6 && g.inv.sel !== i) {
      g.inv.sel = i;
      g.inv.changed();
      bus.emit('select', { i });
    }
    if (on && g.inv.held?.id === id) g.equip.passa = 'torch';
  }
  // A peça da casa, a árvore ou a pedra que segurava sumiu
  despenca(f) {
    for (const b of [...this.list]) if (b.em && !b.fixed && f(b)) this.remove(b, 0.6);
  }
  reassenta(p) {
    for (const b of this.list) if (b.peca === p) {
      assenta(p, b);
      this.matrix(b.k, b.x, b.y, b.z, b.yaw, b.M);
      this.pose(b);
    }
  }
  confirm() {
    const m = this.mode, g = this.g;
    if (m?.casa) return this.casa.confirm();
    if (m?.alto) return this.g.alto.confirm();
    if (m?.planta) return this.rapida.confirm();
    if (m?.veic) return this.patio.confirm();
    if (!m || g.busy) return;
    this.mira(m);
    m.why = this.check(m);
    if (m.why) {
      m.ok = false;
      bus.emit('buildDeny', { why: m.why });
      return;
    }
    const { k, x, y, z, yaw, leva, preso } = m, need = BUILDS[k].need;
    g.act('build', {
      faceYaw: Math.atan2(x - g.player.ctrl.pos.x, z - g.player.ctrl.pos.z),
      hit: () => {
        if (leva) {
          if (this.mode !== m || !this.list.includes(leva)) return;
          Object.assign(leva, { x, y, z, yaw, cave: g.player.ctrl.inCave ? 1 : 0 });
          if (preso) leva.em = preso.em, leva.peca = preso.p;
          for (let i = 0; i < 4; i++) g.parts.dust(x + rnd(-1, 1) * DEF[k].half[0], y, z + rnd(-1, 1) * DEF[k].half[2], g.soil(x, z), 0.8);
          bus.emit('built', { b: leva, x, y, z, k, muda: 1 });
          return this.cancel();
        }
        if (!g.inv.has(need)) return;
        for (const [id, n] of need) g.inv.take(id, n);
        const b = this.spawn(k, x, y, z, yaw, { grow: 1, cave: g.player.ctrl.inCave, preso });
        for (let i = 0; i < 4; i++) g.parts.dust(x + rnd(-1, 1) * DEF[k].half[0], y, z + rnd(-1, 1) * DEF[k].half[2], g.soil(x, z), 0.8);
        g.stats.built++;
        bus.emit('built', { b, x, y, z, k });
        // Cercas e tochas continuam no modo para colocar em sequência
        if (!(k === 'cerca' || BUILDS[k].tocha) || !g.inv.has(need)) this.cancel();
      },
    });
  }

  // ---- Objetos prontos ----
  spawn(k, x, y, z, yaw, o = {}) {
    const d = DEF[k], g = this.g, b = { id: o.id || 'b' + ++this.uid, k, x, y, z, yaw, hp: BUILDS[k].hp, fuel: o.fuel ?? d.start ?? 0, lit: false, w: 0, m: [], M: new Matrix4(), t: 0, sm: 0, grow: o.grow ? 0 : 1, fixed: !!o.fixed, cave: o.cave ? 1 : 0, em: o.preso?.em, peca: o.preso?.p, open: 0, seed: rnd(9), wetT: 0, fg: 1 };
    this.matrix(k, x, y, z, yaw, b.M, o.cave);
    b.inv = d.slots ? new Inventory(d.slots, false) : null;
    for (const p of d.parts) {
      const m = new Mesh(buildGeo(p), d.leaf ? this.leafMat : g.itemMat);
      m.matrixAutoUpdate = false;
      cast(m, true, k === 'abrigo');
      m.layers.enable(LAYER_REFL);
      g.scene.add(m);
      b.m.push(m);
    }
    if (d.tank) {
      const m = (b.water = new Mesh(buildGeo('aguaC'), g.itemMat));
      m.matrixAutoUpdate = false;
      m.visible = false;
      g.scene.add(m);
    }
    this.pose(b);
    this.collide(b);
    this.zona(b);
    for (const [id, n] of (b.inv && o.items) || []) b.inv.add(id, n);
    if (b.fixed) b.s0 = this.state(b);
    this.list.push(b);
    this.stamp++;
    return b;
  }
  state(b) {
    const r = (v) => +v.toFixed(3);
    return { h: r(b.hp), f: r(b.fuel), l: b.lit ? 1 : 0, w: r(b.w), i: b.inv ? b.inv.save().s : undefined };
  }
  pose(b) {
    const s = b.grow < 1 ? 0.6 + 0.4 * b.grow + Math.sin(b.grow * Math.PI) * 0.08 : 1;
    DEF[b.k].parts.forEach((p, i) => {
      const M = b.m[i].matrix.copy(b.M);
      if (p === 'tampa') M.multiply(LID0).multiply(_m.makeRotationX(-b.open * 1.75));
      if (s !== 1) M.scale(_v.set(1, s, 1));
      b.m[i].matrixWorld.copy(M);
    });
  }
  collide(b) {
    const d = DEF[b.k];
    b.M.decompose(_v, _q, _s);
    if (d.shear) {
      _q.setFromAxisAngle(_y, b.yaw).multiply(_q2.setFromAxisAngle(_zx, Math.atan(b.M.elements[1])));
      _v.set(b.M.elements[12], b.M.elements[13], b.M.elements[14]);
    }
    const P = _v.clone(), Q = _q.clone();
    if (d.cols) this.g.phys.addStatic(b.id, b.x, b.z, 2, (ph, info) => d.cols.map((c) => {
      const o = new Vector3(c.x, c.y, c.z).applyQuaternion(Q).add(P), r = Q.clone();
      if (c.rz) r.multiply(new Quaternion().setFromAxisAngle(_zx, c.rz));
      const D = c.t === 'box' ? RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz) : RAPIER.ColliderDesc.cylinder(c.h, c.r);
      return ph.collider(D.setTranslation(o.x, o.y, o.z).setRotation(r).setFriction(0.85), info, d.thin ? GROUP.THIN : GROUP.STATIC);
    }), { type: 'build', b, mat: b.k === 'forno' ? 'stone' : 'wood' });
  }
  remove(b, back = 0) {
    const g = this.g, i = this.list.indexOf(b), d = DEF[b.k];
    if (i < 0) return;
    this.list.splice(i, 1);
    for (const m of [...b.m, b.water]) if (m) {
      uncast(m);
      g.scene.remove(m);
    }
    g.phys.removeStatic(b.id);
    g.zones.remove(b.id);
    this.stamp++;
    if (back && d.item) g.drops.spawn(d.item, 1, b.x, b.y, b.z, [rnd(-1, 1), 1, rnd(-1, 1)], { d: Math.max(1, b.fuel) });
    else if (back) {
      const l = BUILDS[b.k].need.map(([id, n]) => [id.split('|')[0], Math.floor(n * back)]).filter(([, n]) => n > 0);
      if (b.inv) for (const s of b.inv.s) if (s) g.drops.spawn(s.id, s.n, b.x, b.y + 0.4, b.z, [rnd(-1, 1), 2, rnd(-1, 1)], s);
      g.drops.scatter(l, b.x, b.y + 0.4, b.z, 0.4, 1.8);
      for (let q = 0; q < 5; q++) g.parts.dust(b.x + rnd(-0.6, 0.6), b.y, b.z + rnd(-0.6, 0.6), [0.4, 0.33, 0.25], 1);
    }
  }
  blocks(x, z, r) {
    return this.list.some((b) => {
      const d = DEF[b.k].half;
      return Math.hypot(b.x - x, b.z - z) < Math.max(d[0], d[2]) + r * 0.7;
    }) || this.casa.ocupa(x, z, r * 0.7);
  }

  // ---- Fogo ----
  hasFuel(b) {
    return (b && BUILDS[b.k].tocha ? ESTOPA : FUEL).find((id) => this.g.inv.count(id) > 0);
  }
  addFuel(b) {
    const g = this.g, f = DEF[b.k].fire, held = g.inv.held;
    const L = BUILDS[b.k].tocha ? ESTOPA : FUEL, id = held && L.includes(held.id) ? held.id : this.hasFuel(b);
    if (!id) return bus.emit('toast', { t: L === FUEL ? 'Você não tem nada para queimar.' : 'Precisa de resina, casca ou fibra.', k: 'warn' });
    let n = 0;
    while (b.fuel < f.max - ITEMS[id].fuel * 0.5 && g.inv.count(id) && n < (L === FUEL ? 3 : 8)) {
      g.inv.take(id, 1);
      b.fuel = Math.min(f.max, b.fuel + ITEMS[id].fuel);
      n++;
    }
    if (n && b.lit) g.parts.burst(8, b.x + Math.sin(b.yaw) * (f.z || 0), b.y + f.y, b.z + Math.cos(b.yaw) * (f.z || 0), 0.2, 0.5, 1.6, FX.ember);
    bus.emit('fuel', { x: b.x, y: b.y, z: b.z, lit: b.lit, n });
  }
  // forca: tamanho da chama no começo. Fogo aceso pela mão nasce pequeno e cresce
  light(b, on, forca = 1, quieto) {
    if (b.lit === on) return;
    b.lit = on;
    b.fg = forca;
    b.wetT = 0;
    const f = DEF[b.k].fire, fz = b.k === 'forno' ? 0 : f.z || 0, X = b.x + Math.sin(b.yaw) * fz, Z = b.z + Math.cos(b.yaw) * fz;
    if (quieto) return;
    if (b.k === 'fogueira') b.m[1].material = on ? this.emberMat : this.g.itemMat;
    if (on) this.g.parts.burst(10, X, b.y + f.y, Z, 0.12, 0.4, 1.5, FX.ember);
    else for (let i = 0; i < 5; i++) this.g.parts.smoke(X, b.y + f.y, Z, 0.8, [0.6, 0.6, 0.62]);
    bus.emit(on ? 'fireOn' : 'fireOff', { x: b.x, y: b.y, z: b.z, k: b.k });
  }
  // Calor recebido em um ponto (0..1)
  heatAt(p) {
    let h = 0;
    for (const b of this.list) {
      if (!b.lit) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z);
      if (d < 6) h += DEF[b.k].fire.heat * clamp(1.25 - d / 5) ** 1.5 * (0.2 + 0.8 * b.fg);
    }
    return Math.min(1, h);
  }
  nearFire(x, z, r) {
    return this.list.some((b) => b.lit && (b.x - x) ** 2 + (b.z - z) ** 2 < r * r);
  }
  // O que cada obra oferece agora: bancada sempre, fogo e forno só acesos
  offers(b, st) {
    return st === 'bancada' ? b.k === st : b.lit && (b.k === 'forno' || (st === 'fogo' && b.k === 'fogueira'));
  }
  // Estação mais próxima de um tipo
  station(st, p, r) {
    let o = null;
    for (const b of this.list) if (this.offers(b, st) && Math.abs(b.y - p.y) < 2.5) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d <= r) r = d, o = b;
    }
    return o;
  }
  stationsNear(p, r) {
    return new Set(['bancada', 'fogo', 'forno'].filter((st) => this.station(st, p, r)));
  }
  // Ponto protegido da chuva por abrigo ou telhado de estrutura
  covered(x, y, z) {
    const t = (cx, cy, cz, yaw, hx, hz, h) => inBox(x - cx, y - cy, z - cz, yaw, hx, hz, h);
    for (const b of this.list) {
      const r = DEF[b.k].roof;
      if (r && t(b.x, b.y, b.z, b.yaw, r[0], r[1], r[2])) return true;
    }
    return !!this.roofAt(x, y, z);
  }
  // Interior de uma casa ou de um lugar da ilha que contém o ponto
  roofAt(x, y, z) {
    return this.casa.teto(x, y, z) || this.roofs.find((r) => inBox(x - r.x, y - r.y, z - r.z, r.yaw, r.hx, r.hz, r.h));
  }

  // ---- Interação ----
  // Uma parede de casa ou de um lugar da ilha separa o jogador do móvel
  atras(b, p, dx, dz) {
    // livre: do centro até a beira do móvel, na direção de quem olha
    const D = Math.hypot(dx, dz), s = Math.sin(b.yaw), k = Math.cos(b.yaw), H = DEF[b.k].half, livre = Math.min(H[0] / Math.max(1e-3, Math.abs((dx * k - dz * s) / D)), H[2] / Math.max(1e-3, Math.abs((dx * s + dz * k) / D))) + 0.05;
    if (D < livre + 0.1) return false;
    const h = this.g.phys.cast(p.x, p.y + 1.3, p.z, dx / D, (b.y + 0.9 - p.y - 1.3) / D, dz / D, D, GROUP.Q_SOLID, null, (c) => {
      const i = this.g.phys.info.get(c.handle);
      return i?.type === 'site' || (i?.type === 'build' && !!i.p);
    });
    return !!h && h.d < D - livre;
  }
  provide(p, add) {
    const g = this.g, h = g.held, ham = h?.tool?.kind === 'hammer', s = g.inv.held;
    this.casa.provide(p, add);
    this.rapida.provide(p, add);
    this.ofereceMural(p, add);
    for (const b of this.list) {
      const dx = b.x - p.x, dz = b.z - p.z;
      if (dx * dx + dz * dz > 14 || Math.abs(b.y - p.y - (b.em ? 1.1 : 0)) > 1.9) continue;
      if (!b.em && this.atras(b, p, dx, dz)) continue;
      const d = DEF[b.k], N = BUILDS[b.k].name, base = { x: b.x, y: b.y + (b.em ? 0.1 : Math.min(0.7, d.half[1])), z: b.z, r: Math.max(d.half[0], d.half[2]) + 1.55 };
      if (ham && !b.fixed) {
        if (b.hp < BUILDS[b.k].hp * 0.9) add({ ...base, text: `Consertar ${N.toLowerCase()}`, item: 'martelo', clip: 'build', pr: 0.3, fn: () => this.repair(b) });
        else add({ ...base, text: 'Mudar de lugar', item: 'martelo', pr: 0.2, fn: () => this.start(b.k, null, b), off: b.lit ? 'Apague o fogo primeiro.' : null });
        add({ ...base, key: 'use', text: `Desmontar ${N.toLowerCase()}`, clip: 'build', pr: 0.5, fn: () => {
          bus.emit('dismantle', { x: b.x, y: b.y, z: b.z });
          this.remove(b, 0.6);
        } });
        continue;
      }
      if (d.fire) {
        const f = d.fire, low = b.fuel < f.max * 0.6;
        if (d.item && b.fuel > 1) add({ ...base, key: b.lit ? undefined : 'use', text: `Pegar a ${ITEMS[d.item].name.toLowerCase()}`, item: d.item, clip: 'reach', fn: () => this.despega(b) });
        if (b.fuel <= 1) add({ ...base, text: BUILDS[b.k].tocha ? 'Trocar a estopa' : 'Colocar lenha', item: BUILDS[b.k].tocha ? 'resina' : 'madeira', clip: 'pick', fn: () => this.addFuel(b), off: this.hasFuel(b) ? null : BUILDS[b.k].tocha ? 'Precisa de resina, casca ou fibra.' : 'Você não tem nada para queimar.' });
        else if (!b.lit) add({ ...base, text: `Acender ${N.toLowerCase()}`, item: 'tocha', pr: 0.1, fn: () => g.fogo.acende(b) });
        else if (b.k === 'tochaP') add({ ...base, key: 'use', text: low && this.hasFuel(b) ? 'Alimentar tocha' : 'Apagar tocha', clip: low && this.hasFuel(b) ? 'pick' : null, fn: () => (low && this.hasFuel(b) ? this.addFuel(b) : this.light(b, false)) });
        else if (b.k !== 'poste') {
          add({ ...base, text: b.k === 'forno' ? 'Usar o forno' : 'Cozinhar', item: b.k === 'forno' ? 'lingote' : 'peixeA', fn: () => bus.emit('open', { menu: 'craft', st: b.k === 'forno' ? 'forno' : 'fogo' }) });
          if (h?.tool?.cap && s.w > 0 && s.q) add({ ...base, key: 'use', text: 'Ferver a água', item: h.id, off: s.q === 'sal' ? 'Ferver não tira o sal da água do mar.' : null, fn: () => this.boil() });
          else if (low && this.hasFuel()) add({ ...base, key: 'use', text: 'Colocar lenha', clip: 'pick', fn: () => this.addFuel(b) });
          else if (b.k === 'fogueira') add({ ...base, key: 'use', text: 'Sentar', fn: () => g.sit(b) });
        } else add({ ...base, text: low && this.hasFuel(b) ? 'Alimentar tocha' : 'Apagar tocha', clip: 'pick', fn: () => (low && this.hasFuel(b) ? this.addFuel(b) : this.light(b, false)) });
      } else if (b.k === 'cama') {
        add({ ...base, text: g.time.night || g.surv.rest < 55 ? 'Dormir' : 'Deitar e salvar', fn: () => g.sleep(b) });
      } else if (b.k === 'caixa') add({ ...base, text: 'Abrir caixa', item: 'caixaI', fn: () => this.openBox(b) });
      else if (b.k === 'bancada') add({ ...base, text: 'Usar bancada', item: 'martelo', fn: () => bus.emit('open', { menu: 'craft', st: 'bancada' }) });
      else if (d.tank) {
        const cap = h?.tool?.cap;
        if (b.w < 1) add({ ...base, text: 'Coletor vazio', off: 'Junta água quando chove. Orvalho rende um pouco por noite.', pr: -0.4 });
        else if (cap && (s.w || 0) < cap) add({ ...base, text: `Encher (${Math.floor(b.w)} de água limpa)`, item: h.id, clip: 'fill', fn: () => {
          const n = Math.min(cap - (s.q ? 0 : s.w || 0), Math.floor(b.w));
          s.w = (s.q ? 0 : s.w || 0) + n;
          s.q = undefined;
          b.w -= n;
          g.inv.changed();
          bus.emit('fill', { x: b.x, y: b.y, z: b.z });
        } });
        else add({ ...base, text: `Beber (${Math.floor(b.w)} de água limpa)`, clip: 'drinkHands', fn: () => {
          b.w -= 1;
          g.surv.drink(24);
          bus.emit('drink', {});
        } });
      }
    }
  }
  // Tocha na mão e uma superfície em pé bem na frente: dá para prender ali
  ofereceMural(p, add) {
    const g = this.g, h = g.held;
    if (h?.tool?.kind !== 'torch' || this.mode) return;
    this.casa.olho();
    const A = this.casa.alvo(), s = prende(g, A);
    if (!s || Math.hypot(s.x - p.x, s.z - p.z) > 2.3) return;
    const onde = s.em === 'p' ? { pilar: 'no pilar', escada: 'na escada' }[s.p.k] || 'na parede' : s.em[0] === 'a' ? 'no tronco' : s.em === 'r' ? 'na pedra' : 'na parede';
    add({ x: s.x, y: Math.min(s.y, p.y + 1.6), z: s.z, r: 2.5, pr: -0.2, any: true, text: `Prender a tocha ${onde}`, item: 'tocha', fn: () => this.prega('tochaP') });
  }
  // Com o recipiente na mão, ferve direto no fogo, sem abrir a tela de criação
  boil() {
    const e = this.g.craft.craft(RECIPES.find((r) => r.boil));
    if (e) bus.emit('toast', { t: e, k: 'warn' });
  }
  openBox(b) {
    b.opened = true;
    bus.emit('boxOpen', { x: b.x, y: b.y, z: b.z });
    bus.emit('open', { menu: 'box', box: b });
  }
  repair(b) {
    const g = this.g, id = b.k === 'forno' ? 'pedra' : g.inv.count('galho') ? 'galho' : g.inv.count('madeira') ? 'madeira' : 'fibra';
    if (!g.inv.count(id)) return bus.emit('toast', { t: `Precisa de ${ITEMS[id].name.toLowerCase()} para consertar.`, k: 'warn' });
    g.inv.take(id, 1);
    g.inv.use(g.inv.sel, 1);
    b.hp = Math.min(BUILDS[b.k].hp, b.hp + 45);
    bus.emit('repair', { x: b.x, y: b.y, z: b.z });
  }
  hurt(b, n) {
    if (b.fixed) return;
    b.hp -= n;
    this.g.parts.chips(b.x, b.y + 0.5, b.z, 0, 0, [0.5, 0.36, 0.2], 5, b.y);
    if (b.hp <= 0) {
      bus.emit('collapse', { x: b.x, y: b.y, z: b.z, k: b.k });
      bus.emit('toast', { t: `${BUILDS[b.k].name}: desabou.`, k: 'warn' });
      this.remove(b, 0.4);
    }
  }

  // secs: tempo de fogo decorrido; hours: horas do jogo
  update(dt, hours, secs = dt) {
    const g = this.g, W = g.weather, p = g.player.ctrl.pos, parts = g.parts;
    if (this.mode) this.preview(dt);
    this.lights = [];
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], d = DEF[b.k], D = Math.hypot(b.x - p.x, b.z - p.z), vis = D < 220;
      for (const m of b.m) m.visible = vis && !b.leva;
      if (b.grow < 1) {
        b.grow = Math.min(1, b.grow + dt * 3.2);
        this.pose(b);
      }
      if (b.inv) {
        const o = damp(b.open, b.opened ? 1 : 0, 7, dt);
        if (Math.abs(o - b.open) > 1e-4) {
          b.open = o;
          this.pose(b);
        }
      }
      if (d.tank) {
        b.w = clamp(b.w + hours * (W.rain > 0.08 ? W.rain * 9 : g.time.h > 3 && g.time.h < 7 ? 0.5 : 0) - (W.temp > 33 ? hours * 0.15 : 0), 0, d.tank);
        b.water.visible = vis && !b.leva && b.w > 0.3;
        if (b.water.visible) {
          b.water.matrix.copy(b.M).multiply(_m.makeTranslation(0, 0.09 + (b.w / d.tank) * 0.30, 0));
          b.water.matrixWorld.copy(b.water.matrix);
        }
      }
      if (W.wind > 1.15 && !b.fixed && (b.k === 'abrigo' || b.k === 'coletor' || b.k === 'cerca') && b.hp > BUILDS[b.k].hp * 0.25) b.hp -= hours * 6;
      const f = d.fire;
      if (!f || !b.lit) continue;
      b.fuel -= secs * f.rate;
      if (b.fg < 1) b.fg = Math.min(1, b.fg + secs / (CRESCE[b.k] || 5));
      const cg = b.fg * b.fg * (3 - 2 * b.fg);
      if (W.rain > 0.3 && !f.inner && !(b.cov ??= this.covered(b.x, b.y, b.z) || !!b.cave)) b.wetT += secs * W.rain;
      else b.wetT = Math.max(0, b.wetT - secs);
      if (b.fuel <= 0 || b.wetT > (BUILDS[b.k].tocha ? 70 : 32)) {
        const wet = b.fuel > 0;
        b.fuel = Math.max(0, b.fuel);
        this.light(b, false);
        // Sobra carvão no fundo da fogueira
        if (!wet && b.k === 'fogueira' && Math.random() < 0.7) g.drops.spawn('carvao', 1 + (Math.random() < 0.5 ? 1 : 0), b.x + 0.3, b.y + 0.25, b.z, [0.3, 0.6, 0]);
        if (D < 40) bus.emit('toast', { t: wet ? 'A chuva apagou o fogo.' : 'O fogo se apagou.', k: 'info' });
        continue;
      }
      const k = clamp(b.fuel / 90, 0.35, 1) * (1 - clamp(b.wetT / 40) * 0.6), n = 0.82 + 0.10 * Math.sin(g.t * 11 + b.seed * 9) + 0.08 * Math.sin(g.t * 23.3 + b.seed * 5), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), fz = f.z || 0;
      const lz = f.inner ? 0.75 : fz, fx = b.x + sy * lz, fzz = b.z + cy * lz;
      if (D < 90) this.lights.push({ x: fx + Math.sin(g.t * 9 + b.seed) * 0.03, y: b.y + f.y + (f.inner ? 0.15 : 0.8 * f.s), z: fzz + Math.cos(g.t * 7.3) * 0.03, r: f.r, c: f.c.map((q) => q * k * n * (0.08 + 0.92 * cg)), d: D });
      if (D > 75) continue;
      // Chama: na fogueira nasce no meio da lenha; no forno, dentro da boca
      g.flames.fire(b.x + sy * fz, b.y + f.y - (f.inner ? 0.05 : 0.2 * f.s), b.z + cy * fz, f.s * (f.inner ? 0.8 : 1) * (0.24 + 0.76 * cg), k * (0.5 + 0.5 * cg), D, { seed: b.seed, wind: f.inner ? 0 : 1 });
      b.t -= dt;
      if (b.t <= 0) {
        b.t = (D < 25 ? 0.05 : 0.11) / parts.k;
        if (Math.random() < 0.14 && D < 40) parts.spawn(b.x + sy * fz, b.y + f.y + 0.15, b.z + cy * fz, rnd(-0.3, 0.3), rnd(1, 2), rnd(-0.3, 0.3), FX.ember);
        // Coluna de fumaça: muitos fiapos finos que se abrem ao subir, mais grossa com lenha molhada
        if (Math.random() < 0.34) parts.spawn(b.x + sy * (f.vent ? 0 : fz) + rnd(-0.08, 0.08), b.y + (f.vent || f.y + 0.95 * f.s), b.z + cy * (f.vent ? 0 : fz) + rnd(-0.08, 0.08), rnd(-0.12, 0.12), rnd(0.8, 1.3), rnd(-0.12, 0.12), W.rain > 0.2 || b.wetT > 4 ? STEAMY : FUMES);
      }
      // Encostar no fogo queima
      if (!f.inner && b.k === 'fogueira' && D < 0.42 && Math.abs(p.y - b.y) < 0.6 && !g.dead) g.surv.tick('burn', dt, 0.6, () => g.surv.damage(4, 'fogo'));
    }
    this.rapida.update(dt);
    this.casa.update(dt, hours);
  }
  refreshCover() {
    for (const b of this.list) b.cov = undefined;
  }

  // ---- Persistência ----
  save() {
    const r = (v) => +v.toFixed(3), fx = {};
    for (const b of this.list) if (b.fixed) fx[b.id] = this.state(b);
    return { l: this.list.filter((b) => !b.fixed).map((b) => ({ k: b.k, p: [r(b.x), r(b.y), r(b.z), r(b.yaw)], c: b.cave ? 1 : 0, ...(b.em ? { e: b.em } : 0), ...this.state(b) })), fx, h: this.casa.save(), a: this.g.alto?.save() };
  }
  load(d) {
    for (const b of [...this.list]) if (!b.fixed) this.remove(b);
    // A casa vem antes: os móveis se apoiam no piso dela
    this.casa.load(d?.h);
    this.g.alto?.load(d?.a);
    const put = (b, s) => {
      if (Number.isFinite(s.h)) b.hp = clamp(s.h, 1, BUILDS[b.k]?.hp || 999);
      b.fuel = num(s.f, 0, 0, 999);
      b.w = num(s.w, 0, 0, 999);
      if (b.inv) b.inv.load({ s: Array.isArray(s.i) ? s.i : [] });
      if (b.lit) this.light(b, false);
      if (s.l && DEF[b.k].fire) this.light(b, true);
    };
    for (const s of list(d?.l)) if (DEF[s.k] && Array.isArray(s.p) && s.p.length > 3 && s.p.every((v) => Number.isFinite(v) && Math.abs(v) < 3000)) {
      // O que estava preso precisa achar de novo a parede, a árvore ou a pedra
      const mural = DEF[s.k].mural, preso = mural && { em: typeof s.e === 'string' ? s.e : 'm', p: s.e === 'p' ? pecaDe(this.casa, s.p[0], s.p[1], s.p[2], s.p[3]) : null };
      if (mural && s.e === 'p' && !preso.p) continue;
      const b = this.spawn(s.k, ...s.p, { cave: s.c, preso });
      put(b, s);
    }
    // As estruturas da ilha voltam ao estado original quando não há registro delas
    for (const b of this.list) if (b.fixed) put(b, d?.fx?.[b.id] || b.s0 || {});
  }
}
const LID0 = new Matrix4().makeTranslation(0, 0.485, -0.30);
const _v = new Vector3(), _s = new Vector3(), _n = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _y = new Vector3(0, 1, 0), _zx = new Vector3(0, 0, 1), _one = new Vector3(1, 1, 1), _m = new Matrix4();
