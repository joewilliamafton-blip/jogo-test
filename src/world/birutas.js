// Birutas da expedição: mangas de pano no alto de postes, ao lado dos bons lugares de decolagem.
// Obedecem ao vento de verdade: na calmaria pendem murchas, na ventania enchem, esticam e tremem.
import { DoubleSide, InstancedMesh, Matrix4 } from 'three';
import { Geo, srgb } from '../utils/geo.js';
import { LAYER as L } from '../render/layers.js';
import { propMat } from '../render/materials.js';
import { cast } from '../render/shadows.js';
import { RAPIER, GROUP } from '../physics/physics-world.js';
import { bus } from '../utils/events.js';

const TAU = Math.PI * 2, ALTO = 4.7, COMP = 1.75, R0 = 0.215, R1 = 0.115, VEJO = [170, 230, 300];
// x, z do poste e rumo da decolagem (rad, 0 = +z). Rampas conferidas em voo
export const BIRUTAS = [
  { id: 'b_pista', x: 607.5, z: -251.5, rumo: 1.571 },
  { id: 'b_serra', x: -201.8, z: -733.8, rumo: 0.10 },
  { id: 'b_mesa', x: 674.3, z: -338.7, rumo: 4.28 },
  { id: 'b_brasa', x: 477.1, z: -429.7, rumo: 1.07 },
  { id: 'b_areal', x: 657.2, z: -64.3, rumo: 1.44 },
  { id: 'b_leste', x: 821.5, z: 84.9, rumo: 0.95 },
  { id: 'b_templo', x: 567.3, z: -300.7, rumo: 5.48 },
  { id: 'b_duna', x: 797, z: 14.3, rumo: 4.38 },
  { id: 'b_margem', x: -526.1, z: 542.2, rumo: 4.84 },
];
// Nada nasce colado ao poste
export const BIRUTA_LIVRE = BIRUTAS.map((b) => ({ x: b.x, z: b.z, r: 1.4 }));

const poste = () => {
  const g = new Geo(), pau = srgb(0x8a6d49), pedra = [srgb(0x98938a), srgb(0xb9a58a), srgb(0x857a6c)];
  g.set(pau, L.BARK, 1).tube([[0, -0.9, 0], [0.02, 1.6, 0.01], [-0.01, 3.3, 0], [0, ALTO + 0.06, 0]], (t) => 0.062 - 0.020 * t, 9, { cap1: true, capMat: [pau, L.RINGS, 1] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3, q = 0.20 + 0.05 * Math.sin(i * 2.3);
    g.set(pedra[i % 3], L.ROCK, 1).push(Math.cos(a) * 0.25, 0.02 + 0.03 * Math.sin(i * 1.9), Math.sin(a) * 0.25, 0, i * 1.7, 0).rock(q, q * 0.72, q * 0.86, i + 5, 7).pop();
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.9;
    g.set(pedra[(i + 1) % 3], L.ROCK, 1).push(Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12, 0, i * 2.1, 0).rock(0.15, 0.11, 0.13, i + 21, 7).pop();
  }
  // Ponteira de ferro onde o aro gira
  g.set(srgb(0x6c7073), L.RUST, 0.7, 0.7).push(0, ALTO + 0.02, 0).cyl(0.030, 0.026, 0.16, 10).pop();
  return g;
};
// Manga ao longo de +z a partir do aro; atrás do aro (z negativo) ficam os braços que o prendem ao poste
const manga = () => {
  const g = new Geo(), cor = [srgb(0xe06a22), srgb(0xe8e0cc)], ferro = srgb(0x777b7d), F = 5;
  for (let f = 0; f < F; f++) g.set(cor[f % 2], L.CANVAS, 1).sheet(14, 4, (u, v) => {
    const q = (f + v) / F, a = u * TAU, r = R0 + (R1 - R0) * q;
    return [Math.cos(a) * r, Math.sin(a) * r, q * COMP];
  }, { normal: (P, n, u) => (n[0] = Math.cos(u * TAU), n[1] = Math.sin(u * TAU), n[2] = 0.05, n), rect: [0, 0, 1.4, 0.4] });
  const n = 22, aro = [];
  for (let i = 0; i <= n; i++) aro.push([Math.cos((i / n) * TAU) * R0, Math.sin((i / n) * TAU) * R0, 0]);
  g.set(ferro, L.RUST, 0.6, 0.8).tube(aro, 0.009, 6);
  for (const a of [0, 2.094, 4.189]) g.tube([[0, 0, -0.30], [Math.cos(a) * R0, Math.sin(a) * R0, 0]], 0.007, 5);
  return g;
};
// O pano se curva no próprio vértice, seguindo a mesma rajada que dobra o capim ali perto
const pano = () => {
  const m = propMat({
    side: DoubleSide,
    vpars: /* glsl */ `
vec3 rumoPano(float t, float f, vec2 o, out float cai) {
  cai = mix(1.42, 0.07, f) * (0.18 + 0.82 * (1.0 - exp(-t * 5.0))) + sin(uTime * 8.6 - t * 7.5 + o.x) * 0.13 * t * f;
  float vira = sin(uTime * 6.1 - t * 5.2 + o.y) * 0.16 * t * f + sin(uTime * 0.9 + o.x) * 0.10;
  float c = cos(vira), s = sin(vira);
  vec2 d = vec2(uWind.x * c - uWind.y * s, uWind.x * s + uWind.y * c);
  return vec3(d.x * cos(cai), -sin(cai), d.y * cos(cai));
}`,
    vert: /* glsl */ `
      vec3 o = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float f = 1.0 - exp(-windGust(o.xz) * 5.0), q = clamp(pos.z / ${COMP.toFixed(2)}, 0.0, 1.0), cai;
      vec3 T = rumoPano(0.0, f, o.xz, cai), c = o + T * (0.30 + min(pos.z, 0.0));
      for (int i = 0; i < 6; i++) c += rumoPano(q * (float(i) + 0.5) / 6.0, f, o.xz, cai) * (q * ${(COMP / 6).toFixed(4)});
      T = rumoPano(q, f, o.xz, cai);
      vec3 S = normalize(cross(vec3(0.0, 1.0, 0.0), T)), N = cross(T, S);
      float murcha = (1.0 - f) * smoothstep(0.02, 0.35, q) * 0.78;
      wp = c + S * pos.x * (1.0 + murcha * 0.45) + N * pos.y * (1.0 - murcha);
      wn = normalize(S * nor.x * (1.0 - murcha * 0.6) + N * nor.y * (1.0 + murcha) + T * nor.z);`,
    frag: 's.sss = 0.7; s.sssCol = s.alb * s.alb * 1.3 + s.alb * 0.12; s.wrap = 0.18;',
  });
  m.name = 'biruta';
  return m;
};

export class Birutas {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.n = -1;
    this.lista = BIRUTAS.map((b) => ({ ...b, y: g.world.heightAt(b.x, b.z), d: 0 }));
    this.poste = new InstancedMesh(poste().build(), g.itemMat, BIRUTAS.length);
    this.pano = new InstancedMesh(manga().build(), pano(), BIRUTAS.length);
    for (const m of [this.poste, this.pano]) {
      m.frustumCulled = false; // a lista já só tem as próximas
      m.matrixAutoUpdate = false;
      m.count = 0;
      m.visible = false;
      cast(m, true, false);
      g.scene.add(m);
    }
    for (const b of this.lista) g.phys.addStatic(`biruta:${b.id}`, b.x, b.z, 0.7, (ph) => {
      const info = { type: 'site', site: b.id, surface: 'wood', mat: 'wood' };
      return [
        ph.collider(RAPIER.ColliderDesc.cylinder(ALTO / 2, 0.055).setTranslation(b.x, b.y + ALTO / 2, b.z), info, GROUP.THIN),
        ph.collider(RAPIER.ColliderDesc.cylinder(0.15, 0.36).setTranslation(b.x, b.y + 0.12, b.z), { ...info, surface: 'rock', mat: 'stone' }, GROUP.STATIC),
      ];
    });
  }
  vista(id) {
    return this.g.veic.sabe.has(id);
  }
  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    const g = this.g, c = g.camera.position, p = g.player.ctrl.pos, R = VEJO[g.reach ?? 1];
    let chave = 0;
    this.lista.forEach((b, i) => {
      b.d = Math.hypot(b.x - c.x, b.z - c.z);
      if (b.d < R) chave += 1 << i;
    });
    if (chave !== this.n) {
      this.n = chave;
      const perto = this.lista.filter((_, i) => chave & (1 << i)), M = new Matrix4();
      perto.forEach((b, i) => {
        this.poste.setMatrixAt(i, M.makeRotationY(b.x).setPosition(b.x, b.y, b.z));
        this.pano.setMatrixAt(i, M.makeTranslation(b.x, b.y + ALTO + 0.10, b.z));
      });
      for (const m of [this.poste, this.pano]) {
        m.count = perto.length;
        m.visible = !!perto.length;
        m.instanceMatrix.needsUpdate = true;
      }
    }
    // A primeira vez ao pé de cada uma marca o ponto de decolagem no mapa
    if (g.cine || g.dead || g.player.ctrl.inCave) return;
    for (const b of this.lista) if (Math.hypot(b.x - p.x, b.z - p.z) < 11 && Math.abs(b.y - p.y) < 6 && !this.vista(b.id)) {
      const primeira = !this.lista.some((q) => this.vista(q.id));
      g.veic.sabe.add(b.id);
      g.explore.ver++;
      bus.emit('biruta', { id: b.id, x: b.x, y: b.y, z: b.z });
      bus.emit('toast', { t: primeira ? 'Biruta: mostra para onde o vento sopra. Daqui dá para decolar' : 'Outra biruta da expedição: ponto de decolagem no mapa', k: 'info' });
    }
  }
}
