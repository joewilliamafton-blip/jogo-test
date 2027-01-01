// Protagonista: une controlador físico, animação, câmera, modelo e item na mão.
import { Quaternion, Vector3, Vector4, Mesh } from 'three';
import { Rig, unpackModel, charMat } from '../render/rig.js';
import { propMat } from '../render/materials.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { Controller } from './character-controller.js';
import { Animator } from './character-animation.js';
import { gripOf } from './hands.js';
import { Arqueiro } from './archer.js';
import { CameraRig } from './camera.js';
import { itemGeo } from '../systems/item-models.js';
import { Watch } from './watch.js';
import { U } from '../render/uniforms.js';
import { damp, clamp } from '../utils/math.js';

// Ponta de trabalho da ferramenta no espaço dela: os vértices mais avançados na direção do fio (+z), ou na ponta do cabo (+y) para a pá
function tipOf(geo, eixo = 'z') {
  return (geo.userData.tip ??= (() => {
    const p = geo.attributes.position, o = new Vector3(), v = (i) => (eixo === 'y' ? p.getY(i) : p.getZ(i));
    let m = -9, n = 0;
    for (let i = 0; i < p.count; i++) m = Math.max(m, v(i));
    for (let i = 0; i < p.count; i++) if (v(i) > m - 0.012) {
      o.x += p.getX(i);
      o.y += p.getY(i);
      o.z += p.getZ(i);
      n++;
    }
    return o.divideScalar(n);
  })());
}

export class Player {
  constructor(g) {
    this.g = g;
    const lo = g.quality === 0 ? 1 : 0, a = unpackModel(g.models, 'davi' + lo), b = lo ? a : unpackModel(g.models, 'davi1');
    this.rig = new Rig(a.meta);
    this.wet = new Vector4(0, 0, 0, 0);
    this.tint = new Vector4(0, 0, 0, 0);
    this.mat = charMat({ wet: this.wet, tint: this.tint });
    // O corpo se dissolve quando a câmera é empurrada para muito perto (a sombra continua)
    this.near = { value: 0 };
    this.close = false;
    this.mesh = this.rig.mesh(a.geo, charMat({ wet: this.wet, tint: this.tint, uniforms: { uFade: this.near }, fpars: 'uniform float uFade;', frag: 'if (uFade > 0.004 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uFade) discard;' }));
    this.mesh.name = 'jogador';
    // Malha leve só para sombra e reflexo (mantém a cabeça na 1ª pessoa)
    this.shade = this.rig.mesh(lo ? a.geo.clone() : b.geo, this.mat);
    cast(this.shade, true, false, true);
    this.shade.layers.enable(LAYER_REFL);
    g.scene.add(this.mesh, this.shade);
    this.ctrl = new Controller(g.phys, g.world);
    this.anim = new Animator(this.rig, g.world, g.phys);
    this.cam = new CameraRig(g.camera, g.phys, g.world);
    this.itemMat = g.itemMat ??= propMat();
    this.arq = new Arqueiro(g, this.anim);
    this.watch = new Watch(g, this.rig);
    this.item = null;
    this.itemMesh = null;
    this.tip = null;
    this.eye = new Vector3();
    this.visible = true;
    this.wade = 0;
    this.effort = 0;
    this.lookAt = null;
    this.dk = { v: null, p: new Vector3(), q: new Quaternion() }; // convés no quadro passado
  }

  // def: { model, carry, two } ou null
  equip(def) {
    if (this.item?.model === def?.model) {
      this.item = def;
      return;
    }
    if (this.itemMesh) {
      uncast(this.itemMesh);
      this.g.scene.remove(this.itemMesh);
      this.itemMesh = null;
    }
    this.item = def;
    this.tip = def ? tipOf(itemGeo(def.model), def.item?.tool?.kind === 'shovel' ? 'y' : 'z') : null;
    if (!def) return;
    this.anim.hold(gripOf(itemGeo(def.model)) * (def.s || 1));
    // O arco na mão tem forma própria, que verga com a corda
    const m = (this.itemMesh = new Mesh(def.carry === 'bow' ? this.arq.vivo.geo : itemGeo(def.model), def.carry === 'rod' && this.g.rodMat ? this.g.rodMat : this.itemMat));
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    cast(m, true, false);
    m.layers.enable(LAYER_REFL);
    this.g.scene.add(m);
  }

  fixed(dt) {
    this.ctrl.fixed(dt);
  }

  frame(dt, alpha, o = {}) {
    const c = this.ctrl, cam = this.cam, an = this.anim;
    c.frame(alpha);
    this.g.veic?.segue(dt); // o carrinho vai para as mãos antes de o corpo ser posado
    this.g.trepa?.frame(dt);
    const showItem = this.item && !this.hideItem && !(an.clip && (an.clip.c.tool === 'hide')) && !c.climb && !c.trepa && !(an.poseK > 0.5);
    const bow = this.g.bow, arco = this.item?.carry === 'bow';
    if (bow) this.arq.pose(dt, bow.estado(arco && showItem));
    const V = c.monta ? this.g.veic : null, D = c.conves, K = this.dk;
    // No convés de um barco, os pés plantados e o olhar viram com ele
    an.piso(!V && c.ground?.info?.type === 'veic' ? c.ground.info.v : null, c);
    if (D && K.v === D) cam.yaw += an.carrega(K.p, K.q, D.G);
    K.v = D;
    if (D) {
      K.p.copy(D.G.position);
      K.q.copy(D.G.quaternion);
    }
    an.update(dt, V ? V.corpo : c, { k1: cam.k1, lookYaw: (o.lookYaw ?? cam.yaw + Math.PI) - (V ? c.viewYaw : 0), lookPitch: cam.pitch, held: showItem ? this.item : null, effort: this.effort, lid: o.lid || 0, gripAny: !!this.item });
    if (V) V.assenta(an);
    const m = this.mesh;
    m.matrix.copy(an.rootM);
    m.matrixWorld.copy(an.rootM);
    this.shade.matrix.copy(an.rootM);
    this.shade.matrixWorld.copy(an.rootM);
    const g = m.geometry, fp = cam.k1 > 0.82;
    g.setDrawRange(0, fp ? g.userData.body : g.userData.total);
    this.near.value = cam.k1 > 0.02 || cam.cut ? 0 : clamp((1.02 - cam.dist) / 0.5);
    m.visible = this.visible && this.near.value < 0.99;
    // Câmera colada no corpo: some também o que está na mão e o que é vestido
    this.close = this.near.value > 0.45;
    this.shade.visible = this.visible;
    this.watch.frame(dt, an.rootM, m.visible && !this.close, fp || cam.dist < 1.6);
    if (this.itemMesh) {
      this.itemMesh.visible = !!showItem && this.visible && !this.close;
      this.itemMesh.matrix.copy(arco ? an.itemL : an.itemM);
      if (this.item.s) this.itemMesh.matrix.scale(_s.setScalar(this.item.s));
      this.itemMesh.matrixWorld.copy(this.itemMesh.matrix);
    }
    // Aljava nas costas de quem tem arco; de dentro dos olhos ela não aparece
    if (bow) this.arq.frame(arco && this.itemMesh?.visible, this.visible && !this.close && !fp && (arco || bow.temArco));
    an.eyes(this.eye);
    // Roupa molhada: sobe até a linha d'água e seca aos poucos
    const deep = c.depth > 0.05 ? (c.swim ? 2.2 : c.depth + 0.12) : 0, W = this.wet, rain = o.rain || 0;
    if (deep > 0) {
      W.x = Math.max(W.x, deep);
      W.y = damp(W.y, 1, 4, dt);
    } else if (rain > 0.1) {
      W.x = 2.2;
      W.y = damp(W.y, 0.85 * rain, 0.12, dt);
    } else {
      W.y = Math.max(0, W.y - dt * (o.dry || 0.011));
      if (W.y <= 0) W.x = 0;
    }
    W.z = c.depth > 0.02 && Number.isFinite(c.waterY) ? 1 : 0;
    W.w = W.z ? c.waterY : 0;
    const wp = U.uPlayerPos.value;
    wp.x = c.view.x;
    wp.y = c.view.y;
    wp.z = c.view.z;
  }

  camera(dt, o = {}) {
    const c = this.ctrl;
    this.cam.update(dt, c, { head: this.eye, speed: c.speed, low: c.low, swim: c.swim, under: c.under, cave: c.inCave, gate: this.g?.caves?.gate, focus: this.anim.clip?.touch, watch: this.watch.k, ...o });
  }
  // Direção do olhar no plano
  dir(out) {
    const y = this.cam.yaw + Math.PI;
    return out.set(Math.sin(y), 0, Math.cos(y));
  }
  hand(out) {
    return out.setFromMatrixPosition(this.anim.itemM);
  }
}
const _s = new Vector3();
