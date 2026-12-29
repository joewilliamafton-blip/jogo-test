// O que é apanhado voa até a mão e some na altura da mochila: confirma a coleta sem parar o jogador.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { itemGeo } from './item-models.js';
import { ITEMS } from './items.js';
import { clamp, lerp, smoothstep } from '../utils/math.js';

const VOO = 0.13, FICA = 0.30, FIM = 0.42, MAX = 4;
const _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _m = new Matrix4();

export class Grab {
  constructor(g) {
    this.g = g;
    this.list = [];
  }
  // quat: giro do objeto de onde ele sai (opcional)
  add(id, x, y, z, quat) {
    const g = this.g, it = ITEMS[id];
    if (!it) return;
    if (this.list.length >= MAX) this.end(this.list.shift());
    const geo = itemGeo(it.model);
    geo.boundingSphere || geo.computeBoundingSphere();
    const m = g.addMesh(it.model);
    m.visible = false;
    this.list.push({ m, t: 0, c: geo.boundingSphere.center, r: geo.boundingSphere.radius, from: new Vector3(x, y, z), q: quat ? quat.clone() : new Quaternion(), esq: g.player.anim.esq });
  }
  end(o) {
    this.g.dropMesh(o.m);
  }
  update(dt) {
    const an = this.g.player.anim;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      o.t += dt;
      if (o.t >= FIM) {
        this.end(o);
        this.list.splice(i, 1);
        continue;
      }
      // Preso pela palma: volumes grandes ficam um pouco à frente dela
      _m.copy(o.esq ? an.itemL : an.itemM).decompose(_p, _q, _s);
      const k = smoothstep(0, 1, clamp(o.t / VOO)), e = (1 - smoothstep(FICA, FIM, o.t)) * Math.min(1, 0.13 / o.r);
      _s.set(0, 0, 0).sub(o.c).multiplyScalar(e).applyQuaternion(_q).add(_p);
      _p.lerpVectors(o.from, _s, k);
      _p.y += Math.sin(Math.PI * k) * 0.06;
      _q.slerp(o.q, 1 - k);
      const sc = Math.max(1e-3, lerp(1, e, k));
      o.m.matrix.compose(_p, _q, _s.set(sc, sc, sc));
      o.m.matrixWorld.copy(o.m.matrix);
      o.m.visible = this.g.player.visible && !this.g.player.close;
    }
  }
}
