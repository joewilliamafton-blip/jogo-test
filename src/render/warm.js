// Aquecimento: compila em paralelo todos os materiais ainda na tela de carregamento e desenha cada um uma vez, sem aparecer.
// Sem isto, a primeira árvore cortada, o primeiro bicho e a primeira caverna travariam o jogo enquanto a placa de vídeo compila.
import { BufferGeometry, BufferAttribute, Mesh, SkinnedMesh, InstancedMesh, DetachedBindMode, Scene, Matrix4, Sphere } from 'three';
import { materials } from './materials.js';
import { Pass, passMesh, makeRT, settle } from './gpu.js';

const LIMIT = 25000; // se o navegador nunca avisar que terminou, segue assim mesmo
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const _I = new Matrix4();

export class Warm {
  // later: materiais que só nascem durante o jogo. Um exemplar guardado mantém o programa pronto na memória
  constructor(g, later) {
    this.g = g;
    this.later = later;
    // O programa muda se a malha tem normais: um triângulo de cada tipo
    this.geo = [0, 1].map((n) => {
      const q = new BufferGeometry();
      for (const a of ['position', 'normal'].slice(0, n + 1)) q.setAttribute(a, new BufferAttribute(new Float32Array(9), 3));
      return q;
    });
    this.scene = new Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.dummy = new Map();
  }
  // Triângulo degenerado com o material: exercita o programa sem pintar nada
  mesh(m, kind, nor) {
    const k = m.uuid + kind, geo = this.geo[+nor];
    if (this.dummy.has(k)) return this.dummy.get(k);
    let o;
    if (kind === 1) {
      o = new SkinnedMesh(geo, m);
      o.bindMode = DetachedBindMode;
      o.bind(this.g.player.rig.sk, _I);
    } else if (kind === 2) o = new InstancedMesh(geo, m, 1);
    else o = new Mesh(geo, m);
    o.frustumCulled = o.matrixAutoUpdate = false;
    o.boundingSphere = new Sphere();
    this.dummy.set(k, o);
    return o;
  }
  collect(root) {
    const main = [], deep = [], seen = new Set();
    const add = (m, kind, nor, d = m.userData.depth) => {
      const k = m.uuid + kind;
      if (seen.has(k)) return;
      seen.add(k);
      main.push([m, kind, nor]);
      if (d) deep.push([d, kind, nor]);
    };
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) add(m, o.isSkinnedMesh ? 1 : o.isInstancedMesh ? 2 : 0, !!o.geometry.attributes.normal, o.userData.depth || m.userData.depth);
    });
    if (root === this.g.scene) for (const m of [...this.later, ...materials()]) if (![0, 1, 2].some((k) => seen.has(m.uuid + k))) add(m, m.userData.skin ? 1 : 0, m.vertexShader.includes('vec3 nor = normal;'));
    return [main, deep];
  }
  passes() {
    const g = this.g, L = [];
    for (const o of [g.eng.post, g.sky, g.trample, g.prints]) for (const v of Object.values(o)) if (v instanceof Pass) L.push(v);
    return L;
  }
  async run(k = () => {}, root = this.g.scene) {
    const g = this.g, E = g.eng, r = E.renderer, P = r.properties, all = root === g.scene, [main, deep] = this.collect(root), passes = all ? this.passes() : [], S = this.scene, wait = new Set();
    const sets = [[main, E.post.hdr], [deep, E.shadows.near.rt]];
    // 1. Pede tudo de uma vez: o navegador compila em várias linhas de execução
    for (const [L, rt] of sets) {
      r.setRenderTarget(rt);
      for (let i = 0; i < L.length; i += 6) {
        S.children.length = 0;
        for (const q of L.slice(i, i + 6)) S.children.push(this.mesh(...q));
        r.compile(S, E.camera);
        for (const [m] of L.slice(i, i + 6)) wait.add(P.get(m).currentProgram);
        r.setRenderTarget(null);
        await nap(0);
        r.setRenderTarget(rt);
      }
    }
    const mini = passes.length ? makeRT(4, 4) : null, prints = g.prints.scene;
    r.setRenderTarget(mini);
    for (const p of passes) {
      r.compile(passMesh(p), E.camera);
      wait.add(P.get(p.mat).currentProgram);
    }
    if (mini) {
      r.compile(prints, g.prints.cam);
      wait.add(P.get(prints.children[0].material).currentProgram);
    }
    r.setRenderTarget(null);
    // 2. Espera, contando o que já ficou pronto
    wait.delete(undefined);
    const n = wait.size, t0 = performance.now();
    while (wait.size && performance.now() - t0 < LIMIT) {
      for (const p of wait) if (p.isReady()) wait.delete(p);
      k((1 - wait.size / n) * 0.8);
      await nap(16);
    }
    // 3. Primeiro uso de verdade: liga variáveis e envia texturas
    let done = 0;
    for (const [L, rt] of sets) for (let i = 0; i < L.length; i += 4) {
      S.children.length = 0;
      for (const q of L.slice(i, i + 4)) S.children.push(this.mesh(...q));
      r.setRenderTarget(rt);
      r.render(S, E.camera);
      r.setRenderTarget(null);
      done += 4;
      // A placa trabalha atrasada: de tempos em tempos espera por ela, senão a conta chega toda de uma vez no fim
      await (done % 16 ? nap(0) : settle(r));
      k(0.8 + 0.2 * Math.min(1, done / (main.length + deep.length)));
    }
    for (const p of passes) p.render(r, mini);
    r.setRenderTarget(mini);
    if (mini) r.render(prints, g.prints.cam);
    r.setRenderTarget(null);
    mini?.dispose();
    S.children.length = 0;
    await settle(r);
    // Exemplares de cenas passageiras vão embora com elas
    if (!all) for (const [m, kind] of [...main, ...deep]) this.dummy.delete(m.uuid + kind);
    r.info.reset();
    return n;
  }
}
