// Resgate: o rebocador Estrela do Sul responde ao farol, fundeia diante do cabo, manda o bote à praia e leva Ethan para casa.
import { ORDER } from '../render/order.js';
import { Group, Mesh, Matrix4, Quaternion, Vector3, Euler, BufferGeometry, BufferAttribute, MeshBasicMaterial, DoubleSide } from 'three';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { People } from '../render/people.js';
import { Site } from '../world/pois/parts.js';
import { siteMat, glowMat } from '../world/pois/site-mats.js';
import { decalMat } from '../world/pois/decals.js';
import { tug, dinghy, vest, lid } from '../world/pois/rescue-models.js';
import { beamMesh, flareMesh, Wake } from '../world/beams.js';
import { FX } from '../world/particles.js';
import { bus } from '../utils/events.js';
import { frameShot, ease, mix3 } from '../utils/shot.js';
import { clamp, rnd, smoothstep } from '../utils/math.js';

const ROUTE = [[40, 1500], [-420, 1300], [-640, 960], [-470, 948]], SAIL = 104; // segundos da linha do horizonte ao fundeio
const LAND = { x: -500, z: 818.4 }; // onde o bote encosta
const ASHORE = [[-474, 941], [-505, 900], [-500, 860], [LAND.x, LAND.z]], CROSS = 24;
const HOME = [[LAND.x, LAND.z], [-506, 850], [-452, 868], [-448, 934]], LEAVE = 33;
// O rádio fica na torre; quem fala é o operador do rebocador e, no fim, Marina
const CALL = [
  ['— Cabo Só, Cabo Só, aqui é o rebocador Estrela do Sul. Esse farol não acende desde 1979. Quem está aí? Câmbio.', 6.4],
  ['— Ethan Brandt. Passageiro do voo 417, poltrona 6A.', 4.2, 1],
  ['— Seis A? Tem uma comissária que liga para nós toda noite. Ela garantiu que você ia fazer luz.', 6],
  ['— E os outros? Chegaram?', 2.8, 1],
  ['— Os sessenta e dois. Achamos as balsas no segundo dia.', 4.2],
  ['— Brandt… O radiotelegrafista do Albatroz também era Brandt.', 4.2],
  ['— Era meu avô. A luz é dele.', 3.4, 1],
  ['— Desça para a praia ao pé do farol. Estamos a caminho.', 4.4],
];
const END = [
  [2.6, '— Ethan? Aqui é Marina.', 3.2], [7.0, '— Contei três vezes. Agora a conta fecha.', 4.6], [13.4, '— Sessenta e três.', 3.4], [21, '— Vocês têm telefone a bordo? Preciso ligar para a minha mãe.', 5.4],
];
const bez = (P, t) => {
  const a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), d = t ** 3;
  return [P[0][0] * a + P[1][0] * b + P[2][0] * c + P[3][0] * d, P[0][1] * a + P[1][1] * b + P[2][1] * c + P[3][1] * d];
};
const _p = new Vector3(), _q = new Quaternion(), _e = new Euler(), _one = new Vector3(1, 1, 1), _d = new Vector3(), _z = new Vector3(0, 0, 1), _w = new Vector3();

// Embarcação: malhas do kit de construção num grupo que segue as ondas
class Craft {
  constructor(g, id, o) {
    this.g = g;
    this.id = id;
    this.o = o; // { f, len, wid, heavy, flares, lift }
    this.x = this.z = this.y = this.yaw = this.pit = this.rol = this.v = 0;
    this.G = new Group();
    this.G.matrixAutoUpdate = false;
    this.G.visible = false;
    this.meshes = [];
    this.it = this.build();
  }
  *build() {
    const g = this.g, S = new Site({ heightAt: () => -60 }, this.id, { x: 0, y: 0, z: 0, r: 30 }, { seed: 41 });
    for (const _ of this.o.f(S)) yield;
    S.part();
    this.mat = siteMat('limpo', { age: this.o.age ?? 0.25, stain: [0.5, 0.36, 0.28] });
    this.glow = glowMat();
    const all = (c, par) => {
      for (const [k, m, order] of [['g', this.mat, 0], ['em', this.glow, 0], ['dc', (this.dec ??= decalMat()), 1]]) if (c[k].count) {
        const q = new Mesh(c[k].build(), m);
        q.matrixAutoUpdate = false;
        q.renderOrder = order;
        if (k !== 'dc') {
          cast(q, true, false);
          q.layers.enable(LAYER_REFL);
        }
        par.add(q);
        this.meshes.push(q);
      }
    };
    for (const p of S.parts) {
      all(p, this.G);
      yield;
    }
    this.dyn = {};
    for (const d of S.dyns) {
      const q = new Group();
      q.matrixAutoUpdate = false;
      q.matrix.copy(d.M);
      this.G.add(q);
      all(d.c, q);
      this.dyn[d.id] = { q, M0: d.M.clone() };
    }
    if (this.o.lid) {
      const l = this.o.lid(), t = new BufferGeometry();
      t.setAttribute('position', new BufferAttribute(new Float32Array(l.p), 3));
      t.setIndex(l.i);
      const q = new Mesh(t, new MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true, side: DoubleSide }));
      q.matrixAutoUpdate = false;
      q.renderOrder = ORDER.TAMPA;
      this.G.add(q);
      this.meshes.push(q);
    }
    this.fl = flareMesh(this.o.flares);
    this.fl.matrixAutoUpdate = false;
    this.G.add(this.fl);
    g.scene.add(this.G);
    this.ready = true;
  }
  finish() {
    if (!this.ready) for (const _ of this.it);
  }
  // Inclinação tirada da própria superfície: proa, popa e bordos leem a onda em lugares diferentes
  ride(dt, x, z, yaw, v, ground) {
    const w = this.g.water, o = this.o, s = Math.sin(yaw), c = Math.cos(yaw), L = o.len * 0.42, B = o.wid * 0.45, at = (a, b) => {
      const X = x + s * a + c * b, Z = z + c * a - s * b, y = w.surface(X, Z);
      return ground ? Math.max(Number.isFinite(y) ? y : -9, this.g.world.heightAt(X, Z) + o.keel) : y;
    };
    const f = at(L, 0), b = at(-L, 0), l = at(0, B), r = at(0, -B), k = dt ? 1 - Math.exp(-dt * o.soft) : 1;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.v = v;
    this.y += ((f + b + l + r) / 4 + (o.lift || 0) - this.y) * k;
    this.pit += (-Math.atan2(f - b, L * 2) * o.pitch - v * (o.trim || 0) - this.pit) * k;
    this.rol += (Math.atan2(l - r, B * 2) * o.roll - this.rol) * k;
    // Rolar para bombordo sobe o lado esquerdo (+x)
    this.G.matrix.compose(_p.set(x, this.y, z), _q.setFromEuler(_e.set(this.pit, yaw, this.rol, 'YXZ')), _one);
    this.G.matrixWorldNeedsUpdate = true;
  }
  turn(id, ry) {
    const d = this.dyn?.[id];
    if (!d) return;
    d.q.matrix.copy(d.M0).multiply(_m.makeRotationY(ry));
    d.q.matrixWorldNeedsUpdate = true;
  }
  pt(x, y, z, out = _w) {
    return out.set(x, y, z).applyMatrix4(this.G.matrix);
  }
  dispose() {
    for (const m of this.meshes) {
      uncast(m);
      m.geometry.dispose();
    }
    this.fl?.geometry.dispose();
    this.g.scene.remove(this.G);
  }
}
const _m = new Matrix4(), SEAT = new Matrix4().makeTranslation(-0.05, 0.155, -1.36), BENCH = new Matrix4().makeTranslation(0.02, 0.155, 0.36);

const DAWN = 6.06; // o sol rompe o horizonte durante a travessia

export class Rescue {
  constructor(g, story) {
    this.g = g;
    this.story = story;
    this.s = 0; // 0 nada, 1 chamada no rádio, 2 navio a caminho, 3 bote vindo, 4 bote na praia, 5 final, 6 depois do final
    this.t = 0;
    this.beach = { x: LAND.x, z: LAND.z - 10 };
    this.lamp = { x: 0, y: -999, z: 0, r: 20, c: [0, 0, 0] };
    g.inter.register(this);
    bus.on('cineSkip', (e) => e.k === 'final' && this.credits());
  }
  go(s) {
    this.s = s;
    this.t = 0;
    this.story.gT = 0;
    if (s === 1) {
      this.li = 0;
      this.lt = 1.4;
    }
    if (s === 2) {
      this.launch();
      const [x, z] = ROUTE[0];
      Object.assign(this.ship, { x, z, v: 0, yaw: Math.atan2(ROUTE[1][0] - x, ROUTE[1][1] - z) });
      bus.emit('horn', { x, y: 8, z, far: 1 });
    }
    if (s === 3) {
      this.boatOut();
      bus.emit('horn', { x: this.ship.x, y: 12, z: this.ship.z });
      this.solid();
    }
    if (s === 4) {
      this.boatOut();
      if (this.near(LAND, 260)) this.story.say('— O bote está na areia. Quando quiser, é só subir.', 4.6, 0.4);
    }
  }
  near(p, r) {
    const c = this.g.player.ctrl.pos;
    return Math.hypot(c.x - p.x, c.z - p.z) < r;
  }
  // Cria navio, esteiras e holofote; o casco é montado aos poucos enquanto o rádio fala
  launch() {
    const g = this.g;
    if (!this.ship) {
      this.ship = new Craft(g, 'navio', {
        f: tug, len: 38, wid: 9.8, soft: 0.9, pitch: 0.55, roll: 0.35, keel: 0, age: 0.3,
        flares: [
          { p: [0, 16.1, 3.9], c: [6, 5.6, 5], s: 0.5 }, { p: [3.6, 9.7, 5.6], c: [7, 0.6, 0.4], s: 0.34 }, { p: [-3.6, 9.7, 5.6], c: [0.4, 7, 1.6], s: 0.34 },
          { p: [2.2, 8.7, -1.0], c: [4, 3.6, 3], s: 0.5 }, { p: [-2.2, 8.7, -1.0], c: [4, 3.6, 3], s: 0.5 }, { p: [0, 10, 7.8], c: [3.4, 2.5, 1.5], s: 1.1 }, { p: [0, 18.4, 3.8], c: [6, 0.5, 0.3], s: 0.24, w: 1 },
        ],
      });
      this.wake = new Wake(g, { w0: 3.6, open: 0.42, life: 22, step: 5, v: 7 });
    }
    if (!this.beam) {
      this.beam = beamMesh({ len: 240, half: 0.045, r0: 0.24, col: [1, 0.95, 0.85], fade: 1.3 });
      g.scene.add(this.beam);
    }
    if (!g.lights.extra.includes(this.lamp)) g.lights.extra.push(this.lamp);
  }
  boatOut() {
    const g = this.g;
    if (this.boat) return;
    this.people ??= new People(g);
    this.boat = new Craft(g, 'bote', { f: dinghy, lid, len: 5.4, wid: 2.1, soft: 5, pitch: 0.85, roll: 0.7, trim: 0.011, keel: 0.02, lift: -0.02, age: 0.05, flares: [{ p: [0, 0.66, 2.46], c: [5, 4.7, 4.2], s: 0.16 }] });
    this.boat.finish();
    this.boat.G.visible = true;
    this.foam = new Wake(g, { w0: 0.7, open: 0.34, life: 9, step: 1.3, v: 5 });
    this.pilot = this.people.actor({ jaqueta: 0xd4561c, camisa: 0xd4561c, calca: 0xc24c18, couro: 0x23282a, pele: 0x7a4a30, cabelo: 0x15100d, estilo: 'sem', barba: true, extra: vest, pose: 'leme' });
    this.pilot.mesh.layers.enable(LAYER_REFL);
  }
  // Casco e bote ocupam lugar de verdade: dá para nadar até eles e esbarrar
  solid() {
    const g = this.g, box = (hx, hy, hz, x, y, z, yaw) => RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    g.phys.removeStatic('navio');
    const X = ROUTE[3], yaw = Math.atan2(X[0] - ROUTE[2][0], X[1] - ROUTE[2][1]);
    g.phys.addStatic('navio', X[0], X[1], 22, (ph) => [
      ph.collider(box(4.4, 2.6, 14, X[0] - Math.sin(yaw) * 5, 0.1, X[1] - Math.cos(yaw) * 5, yaw), { type: 'site', surface: 'metal', mat: 'metal' }, GROUP.STATIC),
      ph.collider(box(2.6, 3.6, 5, X[0] + Math.sin(yaw) * 13, 1.1, X[1] + Math.cos(yaw) * 13, yaw), { type: 'site', surface: 'metal', mat: 'metal' }, GROUP.STATIC),
    ]);
  }
  moor() {
    const g = this.g, b = this.boat;
    if (this.moored) return;
    this.moored = true;
    g.phys.addStatic('bote', b.x, b.z, 3, (ph) => [ph.collider(RAPIER.ColliderDesc.cuboid(1.0, 0.36, 2.4).setTranslation(b.x, b.y + 0.3, b.z).setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) }), { type: 'site', surface: 'leaves', mat: 'rubber' }, GROUP.THIN)]);
    g.phys.refresh();
  }
  unmoor() {
    this.moored = false;
    this.g.phys.removeStatic('bote');
  }

  provide(p, add) {
    const b = this.boat;
    if (!b || (this.s !== 4 && this.s !== 6)) return;
    add({ x: b.x, y: b.y + 0.7, z: b.z - 0.8, r: 3.4, pr: 0.5, text: this.s === 6 ? 'Embarcar de novo' : 'Embarcar', fn: () => this.ask() });
  }
  ask() {
    this.g.ui?.ask(this.s === 6 ? 'Rever a partida?' : 'Subir no bote e deixar a ilha? Depois do final você pode continuar explorando.', 'Embarcar', () => this.depart());
  }

  // ---- Movimento ----
  update(dt, night) {
    const g = this.g;
    if (!this.s) return;
    this.t += dt;
    if (this.s === 1) {
      // O casco vai sendo montado enquanto se conversa
      this.launch();
      this.ship.it.next();
      this.talk(dt);
      return;
    }
    const S = this.ship;
    if (!S.ready) S.finish();
    S.G.visible = true;
    if (this.s === 2) {
      const u = clamp(this.t / SAIL), e = u < 0.75 ? u * 1.12 : 0.84 + 0.16 * (1 - (1 - (u - 0.75) / 0.25) ** 2.1), a = bez(ROUTE, Math.min(1, e)), b = bez(ROUTE, Math.min(1, e + 0.004)), v = dt ? Math.hypot(a[0] - S.x, a[1] - S.z) / dt : 0;
      const yaw = e < 0.994 ? Math.atan2(b[0] - a[0], b[1] - a[1]) : S.yaw;
      S.ride(dt, a[0], a[1], yaw, Math.min(v, 12), false);
      if (u >= 1) this.go(3);
    } else S.ride(dt, S.fx ??= ROUTE[3][0], ROUTE[3][1], (S.fy ??= Math.atan2(ROUTE[3][0] - ROUTE[2][0], ROUTE[3][1] - ROUTE[2][1])) + 0.05 * Math.sin(g.t * 0.09), 0, false);
    S.turn('radar', g.t * 1.4);
    const st = S.pt(0, 0, -18);
    this.wake.update(dt, st.x, st.z, S.v);
    S.glow.userData.u.uPow.value = 0.25 + 0.75 * night;
    S.fl.userData.u.uK.value = 0.22 + 0.78 * night;
    this.spray(dt, S, 17.5, 1.5);
    // Bote
    const B = this.boat;
    if (B) {
      if (this.s === 3) {
        const u = clamp((this.t - 2.5) / CROSS), e = u < 0.86 ? ease(u / 0.86) * 0.955 : 0.955 + 0.045 * (1 - (1 - (u - 0.86) / 0.14) ** 2);
        this.sail(B, ASHORE, e, dt);
        if (u >= 1) this.go(4);
      } else if (this.s === 4 || this.s === 6) {
        B.ride(dt, LAND.x, LAND.z, Math.PI, 0, true);
        this.moor();
      }
      B.glow.userData.u.uPow.value = 0.3 + 0.7 * night;
      B.fl.userData.u.uK.value = 0.15 + 0.85 * night;
      const q = B.pt(0, 0, -2.5);
      this.foam.update(dt, q.x, q.z, B.v);
      this.spray(dt, B, 2.4, 0.5);
      this.crew(dt);
    }
    this.search(dt, night);
  }
  sail(B, P, e, dt) {
    const a = bez(P, e), b = bez(P, Math.min(1, e + 0.01)), c = bez(P, Math.max(0, e - 0.01)), v = dt ? Math.hypot(a[0] - B.x, a[1] - B.z) / dt : 0;
    B.ride(dt, a[0], a[1], Math.atan2(b[0] - c[0], b[1] - c[1]), Math.min(v, 11), true);
  }
  spray(dt, C, bow, k) {
    const g = this.g;
    if (g.lite || C.v < 1.6 || Math.hypot(C.x - g.camera.position.x, C.z - g.camera.position.z) > 220) return;
    g.amb.every('espirro' + C.id, C.v * 3.2 * g.parts.k, dt, () => {
      const e = Math.random() < 0.5 ? -1 : 1, p = C.pt(e * rnd(0.3, 0.8) * k, 0.1, bow - rnd(1.4) * k), c = Math.cos(C.yaw) * e, s = -Math.sin(C.yaw) * e;
      g.parts.spawn(p.x, Math.max(p.y, g.water.surface(p.x, p.z) + 0.05), p.z, c * C.v * 0.34, rnd(0.6, 1.5) * k + 0.4, s * C.v * 0.34, { ...FX.foam, s0: 0.10 * k + 0.05, s1: 0.5 * k + 0.12, life: 1.1, g: 4.5, a: 0.55 });
    });
  }
  // O piloto acompanha quem chega e acena de longe
  crew(dt) {
    const g = this.g, A = this.pilot, p = g.player.ctrl.pos, d = Math.hypot(p.x - this.boat.x, p.z - this.boat.z);
    if (this.s === 5) A.face(...(this.gaze || [this.ship.x, 6, this.ship.z]));
    else if (d < 90) {
      A.face(p.x, p.y + 1.5, p.z);
      this.wv = (this.wv ?? 1) - dt;
      if (this.s === 4 && d > 7 && this.wv <= 0) {
        this.wv = rnd(5, 9);
        A.an.play('wave', {});
      }
    } else A.look = [0, 0];
    // Cada um no seu lugar: piloto na caixa do motor, Ethan no banco do meio
    A.update(dt, _m.copy(this.boat.G.matrix).multiply(SEAT));
    this.davi?.update(dt, _m.copy(this.boat.G.matrix).multiply(BENCH));
  }
  // Holofote: varre o litoral na chegada, depois acompanha o bote e quem estiver na praia
  search(dt, night) {
    const g = this.g, S = this.ship, p = g.player.ctrl.pos, on = night * (this.s === 5 ? 0 : smoothstep(700, 420, Math.hypot(S.x - LAND.x, S.z - LAND.z))), L = this.lamp;
    this.beam.visible = on > 0.02;
    const T = (this.aim ??= new Vector3(LAND.x, 1, LAND.z));
    if (this.s === 2) _d.set(LAND.x + 46 * Math.sin(g.t * 0.5), 3 + 4 * Math.sin(g.t * 0.33), LAND.z - 8);
    else if (this.near(LAND, 46)) _d.set(p.x, p.y + 1, p.z);
    else _d.set(this.boat?.x ?? LAND.x, 1, this.boat?.z ?? LAND.z);
    T.lerp(_d, 1 - Math.exp(-dt * 1.6));
    S.pt(0, 11.35, 6.9, _p);
    _d.copy(T).sub(_p).normalize();
    this.beam.position.copy(_p);
    this.beam.quaternion.setFromUnitVectors(_z, _d);
    this.beam.updateMatrix();
    this.beam.userData.u.uK.value = 0.11 * on;
    L.x = T.x - _d.x * 5;
    L.y = T.y + 4.5;
    L.z = T.z - _d.z * 5;
    const k = 5.5 * on;
    L.c[0] = 1.0 * k;
    L.c[1] = 0.94 * k;
    L.c[2] = 0.84 * k;
  }
  // Conversa pelo rádio: só toca perto da torre; quem se afastar recebe o navio do mesmo jeito
  talk(dt) {
    const F = this.story.at.farol;
    if (!this.near(F, 60)) {
      if (this.t > 30) this.go(2);
      return;
    }
    if ((this.lt -= dt) > 0) return;
    const l = CALL[this.li++];
    if (!l) return this.go(2);
    bus.emit('legend', { t: l[0], T: l[1] });
    bus.emit('radio', { x: F.x, y: F.y + 1.4, z: F.z, T: l[1], me: l[2] || 0 });
    this.lt = l[1] + 0.5;
    this.t = 0;
  }

  // ---- Final ----
  depart() {
    const g = this.g, ui = g.ui;
    if (this.s !== 4 && this.s !== 6) return;
    if (g.busy) g.stopAct();
    const go = () => {
      const c = g.player.ctrl, T = g.time;
      this.back = { total: T.total, x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: c.yaw, w: g.weather.save(), s: this.s };
      g.cine = 'final';
      g.player.visible = false;
      this.unmoor();
      this.go(5);
      this.li = 0;
      // Amanhece durante a travessia
      const d = Math.floor(T.total / 24);
      T.total = (T.h > 5.9 ? d + 1 : d) * 24 + DAWN;
      T.h = DAWN;
      T.night = false;
      g.weather.load({ kind: 'limpo', left: 5, wet: 0 });
      g.sky.first = true;
      this.davi ??= this.people.actor({ mochila: true, barba: true, pose: 'seat' });
      this.davi.mesh.visible = true;
      this.foam.clear();
      this.boat.pit = this.boat.rol = 0;
      g.focus = this.fc = new Vector3(LAND.x, 1, LAND.z);
      g.player.cam.cut = (cam, dt) => this.film(cam, dt);
      bus.emit('cine', { on: true, k: 'final', skip: 'Pular' });
      bus.emit('scene', { k: 'final' });
    };
    ui?.fade ? ui.fade(async () => go()) : go();
  }
  film(cam, dt) {
    const g = this.g, t = this.t, B = this.boat, u = clamp(t / LEAVE), e = u * u * (1.5 - 0.5 * u), T = g.time;
    if (this.s !== 5) return;
    this.sail(B, HOME, clamp(e), dt);
    B.G.updateMatrixWorld(true);
    this.fc.set(B.x, 1, B.z);
    T.h = DAWN + t * 0.013;
    T.total = Math.floor(T.total / 24) * 24 + T.h;
    const L = END[this.li];
    if (L && t > L[0]) {
      this.li++;
      bus.emit('legend', { t: L[1], T: L[2] });
      bus.emit('radio', { x: B.x, y: 1, z: B.z, T: L[2], me: this.li > 2 ? 1 : 0, marina: this.li < 3 ? 1 : 0 });
    }
    const F = this.story.at.farol, D = this.davi;
    if (t < 11.5) {
      // Rosto de Ethan, com a praia e o farol ficando para trás
      const k = ease(clamp(t / 11.5)), p = B.pt(1.25 - 0.5 * k, 1.42 + 0.1 * k, 2.9 + 0.5 * k, _p).toArray(), q = B.pt(0.08, 0.95 + 0.25 * k, -0.3, _w).toArray();
      frameShot(cam, p, q, 46 - 4 * k, 0.012 * Math.sin(t * 0.9), 0.08);
      D.face(...(t < 6 ? [this.ship.x, 8, this.ship.z] : [F.x, F.y + 12, F.z]));
      this.gaze = [this.ship.x, 6, this.ship.z];
      this.pull(0.7, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 3.2, 0);
    } else if (t < 19.5) {
      // Do nível da água, o bote cruza diante do cabo
      const k = ease(clamp((t - 11.5) / 8)), p = [-466 + 5 * k, 1.5 + 0.35 * Math.sin(t * 0.8), 893], q = [B.x - 1, 2.6 + 3.2 * k, B.z - 3];
      frameShot(cam, p, q, 44 - 6 * k);
      D.face(F.x, F.y + 14, F.z);
      this.pull(0.35, 30, 30, 0);
    } else {
      // Sobe por trás do navio até a ilha inteira caber na luz da manhã
      const k = ease(clamp((t - 19.5) / 15)), p = mix3([-452, 15, 982], [-400, 88, 1118], k), q = mix3([-468, 9, 920], [-330, 40, 400], k);
      frameShot(cam, p, q, 48 + 8 * k);
      D.look = [0, 0.1];
      this.pull(0.12, 120, 160, 0);
    }
    if (t > LEAVE + 2.4 && !this.end) this.credits();
  }
  pull(k, d, r, near) {
    const f = (this.g.focusPull ??= {});
    f.k = k;
    f.d = d;
    f.r = r;
    f.near = near;
  }
  credits() {
    const g = this.g, ui = g.ui;
    if (this.s !== 5 || this.end) return;
    this.end = true;
    const go = () => {
      this.end = false;
      g.player.cam.cut = null;
      g.focusPull = g.focus = null;
      g.player.visible = true;
      this.davi.mesh.visible = false;
      this.foam.clear();
      this.story.fact('final');
      // Volta ao instante do embarque: quem quiser segue explorando a partir dali
      const b = this.back;
      g.time.total = b.total;
      g.advance(0);
      g.weather.load(b.w);
      g.goto(LAND.x - 3, LAND.z - 9, 0, undefined);
      this.go(6);
      this.boat.ride(0, LAND.x, LAND.z, Math.PI, 0, true);
      bus.emit('cine', { on: false, k: 'final' });
      bus.emit('scene', { k: 'creditos' });
      ui ? ui.finale() : (g.cine = null);
    };
    ui?.fade ? ui.fade(async () => go()) : go();
  }

  save() {
    return this.s ? { s: this.s === 5 ? this.back?.s || 4 : this.s } : undefined;
  }
  load(d) {
    const s = clamp(Math.round(+d?.s || 0), 0, 6), g = this.g;
    this.unmoor();
    g.phys.removeStatic('navio');
    for (const k of ['ship', 'boat', 'wake', 'foam', 'pilot', 'davi']) {
      this[k]?.dispose();
      this[k] = null;
    }
    this.end = false;
    if (this.beam) this.beam.visible = false;
    this.lamp.c.fill(0);
    this.s = 0;
    this.t = 0;
    if (!s) return;
    // Quem salvou durante a chegada encontra o navio já fundeado
    this.launch();
    this.ship.finish();
    this.ship.ride(0, ROUTE[3][0], ROUTE[3][1], Math.atan2(ROUTE[3][0] - ROUTE[2][0], ROUTE[3][1] - ROUTE[2][1]), 0, false);
    this.boatOut();
    this.boat.ride(0, LAND.x, LAND.z, Math.PI, 0, true);
    this.solid();
    this.s = s === 6 ? 6 : 4;
  }
}
