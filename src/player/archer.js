// Arqueiro: o corpo de quem atira com arco, resolvido pela geometria do tiro em vez de quadros fixos.
// Medido em vídeo de um arqueiro de verdade: corpo de lado para o alvo, braço do arco esticado, mão da corda no canto da
// boca e cotovelo atrás da flecha, na altura da orelha. Primeiro ergue o arco, depois puxa abrindo o peito.
// Cada personagem tem o seu (arco que verga, flecha na mão e aljava). A postura sai só do estado { fase, t, q, n } e de para
// onde a pessoa olha: serve igual para o jogador, para figurantes e para quem chega pela rede.
import { Mesh, Matrix4, Quaternion, Vector3, Euler, BufferGeometry } from 'three';
import { basis } from '../render/rig.js';
import { cast, uncast } from '../render/shadows.js';
import { itemGeo } from '../systems/item-models.js';
import { ArcoVivo, FLECHA, REPOUSO, PUXADA, NOCK, GANCHO, aljavaGeo, ALJAVA } from '../systems/bow-model.js';
import { clamp, lerp, smoothstep } from '../utils/math.js';

const R = Math.PI / 180;
export const ENCAIXA = 0.62, SEGURA = 0.30; // segundos até a flecha estar na corda; quanto o braço do arco fica no alvo depois do tiro
// Pés de lado, abertos na largura dos ombros, na linha do tiro: [lado, frente, giro, calcanhar]
export const LADO = { L: [0.045, 0.205, -52, 0], R: [-0.035, -0.205, -98, 0], folga: 0.09, giro: 22 };
// Onde a corda encosta no rosto (canto direito da boca, no repouso) e os olhos, para a primeira pessoa
const BOCA = new Vector3(-0.046, 1.594, 0.066), OLHOS = new Vector3(0, 1.665, 0.075);
const DESVIO = -0.030; // a flecha passa ao lado do punho: o arco vira esse tanto para ela apontar certo
// Giros em graus: [encaixando, arco erguido, corda toda puxada]
export const G = {
  quadril: [-36, -50, -60], peito: [-40, -52, -87], inclina: [8, 2, 0], cabeca: [-16, -6, -7], queixo: [16, 2, 1],
  clavD: [4, 16, -30], clavDy: [2, 7, 4], clavE: [2, -4, -10], clavEy: [3, 5, 4],
};

// Mola sem balanço: chega ao alvo com velocidade contínua em qualquer taxa de quadros
class Mola {
  constructor(x = 0) {
    this.x = x;
    this.v = 0;
  }
  vai(a, w, dt) {
    const d = this.x - a, c = (this.v + w * d) * dt, e = Math.exp(-w * dt);
    this.v = (this.v - w * c) * e;
    this.x = a + (d + c) * e;
    return this.x;
  }
}

export class Arqueiro {
  constructor(g, an) {
    this.g = g;
    this.an = an;
    an.arq = this;
    this.vivo = new ArcoVivo();
    const novo = (geo) => {
      const m = new Mesh(geo, g.itemMat);
      m.matrixAutoUpdate = m.visible = m.frustumCulled = false;
      cast(m, true, false);
      g.scene.add(m);
      return m;
    };
    this.mao = novo(itemGeo('flecha'));
    // Cada aljava mostra o seu tanto de flechas: mesmos vértices, trecho próprio
    const A = aljavaGeo(), q = new BufferGeometry();
    for (const k in A.attributes) q.setAttribute(k, A.attributes[k]);
    q.setIndex(A.index);
    this.aljava = novo(q);
    this.alj = A.userData;
    this.F = null; // fase atual
    this.t = 0;
    this.n = 0;
    this.q = 0; // corda puxada, 0..1
    this.e = new Mola(); // corpo na postura do tiro
    this.h = new Mola(); // arco na altura dos olhos
    this.a = new Mola(); // peito aberto e cotovelo atrás
    this.m = new Mola(); // mão direita ocupada com a flecha
    this.tomba = new Mola(); // o arco cai para a frente depois do tiro
    this.D = REPOUSO;
    this.s = PUXADA * 0.97; // distância da boca ao punho com o braço esticado
    this.gh = new Vector3().copy(BOCA).add(_v.set(0, -0.012, -GANCHO)); // mão da corda no referencial da cabeça
    this.fd = new Vector3(0, 0, 1);
    this.H = new Vector3();
    this.vib = 9;
    this.amp = 0;
    this.k1 = 0;
    this.treme = 0;
    this.rel = 0;
  }

  // S: { fase: null|'encaixa'|'puxa'|'solta', t: s na fase, q: 0..1, n: flechas, treme: 0..1 }. Antes do corpo
  pose(dt, S) {
    const F = S?.fase || null, on = F === 'encaixa' || F === 'puxa';
    this.rel += dt;
    this.vib += dt;
    if (F !== this.F) {
      if (F === 'solta') {
        // Rebate da corda conforme a força do tiro
        this.vib = 0;
        this.amp = 0.010 + 0.022 * this.q;
        this.a.x = Math.max(this.a.x, this.q);
      }
      this.F = F;
      this.t = S?.t || 0;
    } else this.t = S ? S.t : this.t + dt;
    this.n = S?.n || 0;
    this.q = F === 'puxa' ? clamp(S.q) : 0;
    const seg = F === 'solta' && this.t < SEGURA;
    this.e.vai(on || seg ? 1 : 0, on ? 12 : 6.5, dt);
    this.h.vai(F === 'puxa' || seg ? 1 : 0, F === 'puxa' ? 13 : 5.5, dt);
    this.a.vai(F === 'puxa' ? this.q : seg ? 1 : 0, F === 'puxa' ? 26 : seg ? 9 : 5, dt);
    this.m.vai(on || (F === 'solta' && this.t < 0.40) ? 1 : 0, on ? 16 : 7, dt);
    this.tomba.vai(F === 'solta' ? 0.34 : 0, F === 'solta' ? 9 : 6, dt);
    this.treme = S?.treme || 0;
    // Os dedos só pegam a corda no fim do encaixe
    this.corda = F === 'puxa' ? 1 : F === 'encaixa' ? smoothstep(ENCAIXA - 0.10, ENCAIXA - 0.01, this.t) : 0;
    this.ativo = this.e.x > 0.002 || this.m.x > 0.002 || on;
    if (!this.ativo && !on) this.e.x = this.e.v = this.h.x = this.h.v = this.a.x = this.a.v = this.m.x = this.m.v = this.tomba.x = this.tomba.v = 0;
  }
  // Mistura dos três momentos do gesto
  mix(k) {
    const v = G[k];
    return lerp(lerp(v[0], v[1], this.h.x), v[2], this.a.x * this.h.x) * R;
  }
  // Giro do quadril em relação a para onde a pessoa mira; andando ele acompanha mais o passo
  quadril(anda) {
    return this.mix('quadril') * (1 - 0.40 * anda);
  }

  // Tronco, pescoço e cabeça. As rotações comuns já estão no esqueleto; ay: mira em relação ao corpo; k: 0..1 presença.
  // De dentro dos olhos (k1) o tronco gira menos, para os braços entrarem pelos lados da vista
  corpo(ay, pitch, k, k1) {
    const r = this.an.rig, B = this.an.B, h = this.h.x, E = clamp(this.e.x) * k * (1 - 0.35 * k1);
    this.ay = ay;
    this.pitch = pitch;
    this.E = clamp(this.e.x) * k;
    _qy.setFromAxisAngle(_Y, ay);
    this.qf ??= new Quaternion();
    this.qf.copy(_qy).multiply(_q.setFromAxisAngle(_X, -pitch));
    // Para mirar alto ou baixo o arqueiro dobra a cintura e mantém ombros e flecha na mesma linha
    const pc = clamp(pitch, -0.62, 0.62) * 0.80 * h, tr = this.treme * 0.004;
    r.l[B.hips].slerp(_q.copy(_qy).multiply(_q2.setFromAxisAngle(_X, -pc * 0.22)).multiply(_q2.copy(_qy).conjugate()).multiply(r.l[B.hips]), E);
    _q.copy(_qy).multiply(_q2.setFromAxisAngle(_X, -pc)).multiply(_q2.setFromEuler(_e.set(this.mix('inclina') + tr * Math.sin(this.rel * 31), this.mix('peito') + tr * Math.sin(this.rel * 23), 0, 'YXZ')));
    _q.premultiply(_q2.copy(r.l[B.hips]).conjugate());
    _q3.identity().slerp(_q, 0.46);
    _q4.copy(_q3).conjugate().multiply(_q);
    r.l[B.spine].slerp(_q3, E);
    r.l[B.chest].slerp(_q4, E);
    // A cabeça olha o alvo; encaixando, desce um instante para a corda
    const olha = this.F === 'encaixa' ? smoothstep(0.22, 0.38, this.t) : 0, ph = clamp(pitch, -1.0, 1.0) * 0.93;
    _q.copy(_qy).multiply(_q2.setFromAxisAngle(_X, -ph)).multiply(_q2.setFromEuler(_e.set(lerp(this.mix('queixo') * (0.35 + 0.65 * olha), this.mix('queixo'), h), this.mix('cabeca'), 0, 'YXZ')));
    _q2.copy(r.l[B.hips]).multiply(r.l[B.spine]).multiply(r.l[B.chest]).conjugate();
    _q.premultiply(_q2);
    _q3.identity().slerp(_q, 0.46);
    _q4.copy(_q3).conjugate().multiply(_q);
    r.l[B.neck].slerp(_q3, E);
    r.l[B.head].slerp(_q4, E);
  }

  clavicula(A) {
    const s = A.s, r = this.an.rig, d = s < 0;
    // Buscando a flecha o ombro sobe junto com o braço
    const b = d && this.F === 'encaixa' ? smoothstep(0, 0.16, this.t) * (1 - smoothstep(0.34, 0.54, this.t)) : 0, y = this.mix(d ? 'clavD' : 'clavE'), z = this.mix(d ? 'clavDy' : 'clavEy') + b * 0.34;
    r.l[A.cl].slerp(_q.setFromEuler(_e.set(0, y - b * 0.18, s * z, 'YXZ')), this.E * (d ? clamp(this.m.x) : 1));
    r.fkOn(A.cl);
  }

  // Quanto este braço está entregue ao gesto do arco
  peso(A) {
    return A.s > 0 ? this.E : clamp(this.m.x) * (this.E > 0 ? 1 : 0);
  }
  // Alvo de um braço, misturado ao que já estava em A. hw: peso da mão imposta. Esquerda primeiro: a direita vai até a corda dela
  braco(A, hw, k1, o, qc) {
    this.k1 = k1;
    return A.s > 0 ? this.doArco(A, hw, k1, o, qc) : this.daCorda(A, hw, k1, o, qc);
  }
  doArco(A, hw, k1, o, qc) {
    const an = this.an, r = an.rig, B = an.B, E = this.E, h = this.h.x;
    if (E < 0.002) return hw;
    this.clavicula(A);
    const p = this.pitch;
    // Encaixando, o arco fica baixo e deitado; erguido, aponta para o alvo quase em pé
    _qb.setFromAxisAngle(_Y, this.ay + lerp(0.12, 0, h)).multiply(_q.setFromAxisAngle(_X, -lerp(-0.20 + p * 0.35, p, h))).multiply(_q.setFromAxisAngle(_Y, DESVIO)).multiply(_q.setFromAxisAngle(_Z, lerp(0.66, lerp(0.21, 0.32, k1), h)));
    _u.set(0, 1, 0).applyQuaternion(_qb);
    _f.set(0, 0, 1).applyQuaternion(_qb);
    basis(_q2, _u, _f).multiply(A.rq);
    // Boca: no rosto, ou presa ao olhar em primeira pessoa
    _n.copy(BOCA).sub(r.rest[B.head]).applyQuaternion(r.gq[B.head]).add(r.gp[B.head]);
    if (k1 > 0.001) _n.lerp(_v.copy(BOCA).sub(OLHOS).applyQuaternion(this.qf).add(an.head), k1);
    this.boca ??= new Vector3();
    this.boca.copy(_n);
    // Até onde o braço alcança na linha da flecha: dobrado ao erguer, quase reto na puxada
    const alc = lerp(0.94, 0.9975, smoothstep(0, 0.75, this.a.x)) * (an.L1 + an.L2);
    _c.copy(_n).addScaledVector(_u, -NOCK).sub(_v.copy(A.go).applyQuaternion(_q2)).sub(r.gp[A.u]);
    const b = _c.dot(_f), q = b * b - _c.lengthSq() + alc * alc;
    this.s = clamp(-b + Math.sqrt(Math.max(0, q)), 0.36, PUXADA);
    _p.copy(_n).addScaledVector(_u, -NOCK).addScaledVector(_f, this.s);
    // Posição de encaixe: na frente do peito, ou à vista em primeira pessoa
    if (h < 0.999) {
      _v.set(-0.05, -0.14, 0.45).applyQuaternion(_q.setFromAxisAngle(_Y, this.ay)).add(o);
      if (k1 > 0.001) _v.lerp(_w.set(0.035, -0.185, 0.50).applyQuaternion(this.qf).add(an.head), k1);
      _p.lerpVectors(_v, _p, smoothstep(0, 1, h));
    }
    if (this.tomba.x > 0.001) {
      _q2.copy(_qb).multiply(_q.setFromAxisAngle(_X, this.tomba.x * h));
      _u.set(0, 1, 0).applyQuaternion(_q2);
      _f.set(0, 0, 1).applyQuaternion(_q2);
      basis(_q2, _u, _f).multiply(A.rq);
    }
    _p.sub(_v.copy(A.go).applyQuaternion(_q2));
    A.W.lerp(_p, E);
    if (hw < 0.01) A.Q.copy(_q2);
    else A.Q.slerp(_q2, E);
    // Cotovelo do arco para fora, sem travar para baixo
    _v.set(0.55, -0.80, -0.15).applyQuaternion(qc).lerp(_w.set(0.80, -0.60, 0).applyQuaternion(this.qf), h);
    A.pole.lerp(_v.normalize(), E);
    return Math.max(hw, E);
  }
  daCorda(A, hw, k1, o, qc) {
    const an = this.an, r = an.rig, B = an.B, m = clamp(this.m.x), t = this.t, h = this.h.x, a = this.a.x;
    if (m < 0.002) return hw;
    this.clavicula(A);
    const M = an.arcoM, enc = this.F === 'encaixa', solta = this.F === 'solta' || !this.F;
    // Mão na corda: a posição sai do arco que a outra mão está segurando
    this.D = lerp(REPOUSO, this.s, this.q);
    _u.setFromMatrixColumn(M, 1);
    _f.setFromMatrixColumn(M, 2);
    basis(_q2, _u, _f).multiply(A.rq);
    _p.set(0, NOCK - 0.012, -(this.D + GANCHO)).applyMatrix4(M);
    // Cotovelo: ao lado das costelas no encaixe, na frente do ombro ao erguer e atrás da flecha na puxada
    _c.set(-0.80, -0.50, -0.20).applyQuaternion(qc).lerp(_w.set(-1, -0.25, -0.35).applyQuaternion(this.qf), h);
    _c.lerp(_w.set(0, 0.03, -1).applyQuaternion(this.qf), smoothstep(0.02, 0.85, a) * h).normalize();
    if (enc && t < ENCAIXA) {
      // Costas → por cima do ombro → arco. Cada trecho começa antes de o outro acabar
      const k0 = smoothstep(0.25, 0.42, t), k1b = smoothstep(0.36, 0.56, t), k2 = smoothstep(ENCAIXA - 0.17, ENCAIXA - 0.03, t);
      const ip = B.pack;
      _v.copy(ALJAVA.rabo).sub(r.rest[ip]).applyQuaternion(r.gq[ip]).add(r.gp[ip]);
      _d.copy(ALJAVA.eixo).applyQuaternion(r.gq[ip]); // flecha na aljava, de ponta para baixo
      _v.addScaledVector(_d, 0.02);
      _x.set(-0.30, 0.34, 0.06).applyQuaternion(qc).add(o);
      _v.lerp(_x, k0);
      _x.set(-0.16, -0.06, 0.27).applyQuaternion(qc).add(o);
      _v.lerp(_x, k1b);
      _p.lerpVectors(_v, _p, k2);
      // A flecha gira por fora do ombro, longe do corpo, até apontar para a frente
      _x.set(-0.80, -0.35, 0.45).applyQuaternion(qc);
      _d.lerp(_x.normalize(), k0).normalize().lerp(_f, k1b).normalize();
      this.fd.copy(_d);
      // Mão: dedos para trás e para baixo na aljava, depois ao longo da flecha
      _x.set(0.10, -0.62, -0.78).applyQuaternion(qc).lerp(_d, smoothstep(0.24, 0.46, t)).normalize();
      _y.set(0.90, 0.20, 0.10).applyQuaternion(qc).lerp(_u, smoothstep(0.30, 0.55, t));
      basis(_q3, _y, _x).multiply(A.rq);
      _q2.copy(_q3.slerp(_q2, k2));
      _x.set(-0.55, 0.70, 0.45).applyQuaternion(qc);
      _c.lerp(_x.normalize(), 1 - smoothstep(0.26, 0.52, t)).normalize();
    } else if (solta) {
      // Solta: a mão segue para trás, rente ao rosto, e abre. O braço do arco continua no alvo
      const s1 = 1 - Math.exp(-t * 17), s2 = smoothstep(0.12, 0.42, t);
      _v.copy(this.gh).add(_w.set(-0.012 * s1 - 0.045 * s2, 0.004 * s1 - 0.075 * s2, -0.105 * s1 - 0.02 * s2)).sub(r.rest[B.head]).applyQuaternion(r.gq[B.head]).add(r.gp[B.head]);
      _p.copy(_v);
      _u.set(0.10, 1, 0.15).applyQuaternion(this.qf);
      _f.set(0.12, 0.10, 1).applyQuaternion(this.qf);
      basis(_q2, _u, _f).multiply(A.rq);
    } else {
      _v.copy(_p).sub(r.gp[B.head]).applyQuaternion(_q.copy(r.gq[B.head]).conjugate()).add(r.rest[B.head]);
      this.gh.copy(_v);
    }
    _p.sub(_v.copy(A.go).applyQuaternion(_q2));
    A.W.lerp(_p, m);
    if (hw < 0.01) A.Q.copy(_q2);
    else A.Q.slerp(_q2, m);
    A.pole.lerp(_c, m);
    return Math.max(hw, m);
  }
  // Dobra dos dedos da direita: pinça a flecha, faz gancho na corda, abre no tiro. null = sem opinião
  dedos() {
    if (this.m.x < 0.05) return null;
    const t = this.t;
    if (this.F === 'encaixa') return t < 0.20 ? 0.22 : 0.62;
    if (this.F === 'puxa') return 0.62;
    return t < 0.16 ? 0.10 : 0.26;
  }

  // Corda, flecha na mão e aljava. Depois do corpo. ver: o arco está à mostra; costas: mostra a aljava
  frame(ver, costas) {
    const an = this.an, B = an.itemL, mao = this.mao, v = this.vib;
    if (this.corda > 0.5) {
      // A corda passa por onde os dedos estão de fato
      _p.set(0, 0.012, GANCHO).applyMatrix4(an.itemLocal).applyMatrix4(_m.copy(an.arcoM).invert());
      this.vivo.puxa(clamp(-_p.z, REPOUSO, PUXADA), _p.x, _p.y);
    } else this.vivo.puxa(REPOUSO + (v < 0.5 ? this.amp * Math.exp(-v * 13) * Math.cos(v * 170) : 0), 0, NOCK);
    mao.visible = !!ver && (this.F === 'puxa' || (this.F === 'encaixa' && this.t > 0.21));
    if (mao.visible) {
      const k = this.F === 'puxa' ? 1 : smoothstep(ENCAIXA - 0.12, ENCAIXA - 0.02, this.t);
      _p.set(0, 0.012, GANCHO).applyMatrix4(an.itemM);
      _c.set(this.vivo.x, this.vivo.y, -this.vivo.D).applyMatrix4(B);
      _p.lerp(_c, k);
      _d.set(0.021, NOCK + 0.001, 0.004).applyMatrix4(B).sub(_p).normalize();
      if (k < 1) _d.lerp(_v.copy(this.fd).transformDirection(an.rootM), 1 - k).normalize();
      monta(mao.matrix, _p, _d, _x.setFromMatrixColumn(B, 0), -FLECHA.rabo);
      mao.matrixWorld.copy(mao.matrix);
    }
    const alj = this.aljava;
    alj.visible = !!costas;
    if (costas) {
      const n = clamp(this.n - (mao.visible ? 1 : 0), 0, this.alj.max);
      alj.geometry.setDrawRange(0, this.alj.tubo + n * this.alj.uma);
      an.attach('pack', _zero, _zero, 1, alj);
    }
  }
  some() {
    for (const m of [this.mao, this.aljava]) {
      uncast(m);
      this.g.scene.remove(m);
    }
    this.vivo.geo.dispose();
    if (this.an.arq === this) this.an.arq = null;
  }
}

// Matriz da flecha: ponto p a uma distância u do meio, haste em d, pena de cor virada para x
export function monta(M, p, d, x, u) {
  _mx.copy(x).addScaledVector(d, -x.dot(d));
  if (_mx.lengthSq() < 1e-6) _mx.set(d.z, 0, -d.x);
  _mz.crossVectors(_mx.normalize(), d);
  return M.makeBasis(_mx, d, _mz).setPosition(p.x + d.x * u, p.y + d.y * u, p.z + d.z * u);
}

const _X = new Vector3(1, 0, 0), _Y = new Vector3(0, 1, 0), _Z = new Vector3(0, 0, 1), _zero = [0, 0, 0], _e = new Euler(), _m = new Matrix4();
const _p = new Vector3(), _v = new Vector3(), _w = new Vector3(), _c = new Vector3(), _d = new Vector3(), _u = new Vector3(), _f = new Vector3(), _n = new Vector3(), _x = new Vector3(), _y = new Vector3(), _mx = new Vector3(), _mz = new Vector3();
const _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _q4 = new Quaternion(), _qy = new Quaternion(), _qb = new Quaternion();
