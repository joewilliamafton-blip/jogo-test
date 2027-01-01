// Relógio MARÉ: parte do modelo original (assets/fonte/relogio/mare.glb), veste a pulseira na medida do pulso do Ethan,
// tira o que fica escondido, reduz sem perder o desenho e grava nos materiais do jogo.
// Eixos da peça: +x para a mão, +y para as 12 h, +z para fora do dorso do pulso.
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { LAYER as L } from '../../src/render/layers.js';
import { add, cl, cross, dot, encode, mix, mn, mul, mx, norm, ss, sub } from '../lib/sdf.mjs';
import { makeDavi } from './davi.mjs';

await MeshoptSimplifier.ready;

// Material do arquivo -> cor linear, camada de textura, aspereza e metal do jogo
const MAT = {
  Compósito: [[0.037, 0.042, 0.049], L.PLASTIC, 1.15, 0.04], Borracha: [[0.018, 0.021, 0.025], L.PLASTIC, 1.75, 0], Aro: [[0.011, 0.013, 0.015], L.PLASTIC, 1.1, 0.04],
  Aço: [[0.62, 0.64, 0.66], L.BRUSHED, 1.0, 0.8], Vedação: [[0.005, 0.006, 0.007], L.PLASTIC, 1.2, 0.04], Modo: [[1, 0.176, 0.014], L.PLASTIC, 1.15, 0.02], Traço: [[0.30, 0.32, 0.34], L.PLASTIC, 1.3, 0],
};
// Erro aceito na redução (metros), de perto e de longe, por peça. null: a peça não entra
const PECAS = {
  'Caixa • núcleo e vedação': [6e-5, 6e-4], 'Moldura • MARÉ': [2e-5, 2.5e-4], 'Parafusos de aço': [5e-5, 3.5e-4], 'Botão MODO': [6e-5, 6e-4],
  'Proteção lateral': [4e-5, 7e-4], 'Pulseira • borracha': [6e-5, 6e-4], 'Fivela • presilha': [5e-5, 5e-4],
};
const FIRME = new Set(['Pulseira • borracha', 'Fivela • presilha']);
const EIXO = -0.024; // centro da volta da pulseira no arquivo (z)
const PHI0 = (33 * Math.PI) / 180; // onde a pulseira sai de dentro das garras
const FOLGA = 0.0005;

// Lê só o que interessa do GLB: posições, normais, índices e nome do material de cada pedaço
export function lerGLB(arq) {
  const b = readFileSync(arq), dv = new DataView(b.buffer, b.byteOffset, b.length);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('não é GLB: ' + arq);
  const n = dv.getUint32(12, true), j = JSON.parse(b.subarray(20, 20 + n).toString('utf8')), o = 20 + n + 8;
  const acc = (k) => {
    const a = j.accessors[k], v = j.bufferViews[a.bufferView], c = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], f = a.componentType, sz = f === 5123 ? 2 : 4, st = v.byteStride || c * sz, q = o + (v.byteOffset || 0) + (a.byteOffset || 0), r = f === 5126 ? new Float32Array(a.count * c) : new Uint32Array(a.count * c);
    for (let i = 0; i < a.count; i++) for (let e = 0; e < c; e++) {
      const at = q + i * st + e * sz;
      r[i * c + e] = f === 5126 ? dv.getFloat32(at, true) : f === 5123 ? dv.getUint16(at, true) : dv.getUint32(at, true);
    }
    return r;
  };
  return j.nodes.map((d) => ({ nome: d.name, partes: j.meshes[d.mesh].primitives.map((p) => ({ mat: j.materials[p.material].name, p: acc(p.attributes.POSITION), n: acc(p.attributes.NORMAL), i: acc(p.indices) })) }));
}

// Une vértices repetidos (mesma posição e normal)
function solda(q) {
  const m = new Map(), p = [], n = [], re = new Uint32Array(q.p.length / 3);
  for (let v = 0; v < re.length; v++) {
    const k = [0, 1, 2].map((a) => Math.round(q.p[v * 3 + a] * 2e6) + ',' + Math.round(q.n[v * 3 + a] * 60)).join();
    let r = m.get(k);
    if (r === undefined) {
      m.set(k, (r = p.length / 3));
      p.push(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2]);
      n.push(q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2]);
    }
    re[v] = r;
  }
  const i = [];
  for (let t = 0; t < q.i.length; t += 3) {
    const a = re[q.i[t]], b = re[q.i[t + 1]], c = re[q.i[t + 2]];
    if (a !== b && b !== c && a !== c) i.push(a, b, c);
  }
  return { ...q, p: Float32Array.from(p), n: Float32Array.from(n), i: Uint32Array.from(i) };
}

// Curva fechada percorrida por comprimento: ponto, tangente e normal para fora, no plano (y, z)
class Volta {
  constructor(pts) {
    this.q = pts;
    this.s = [0];
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.L = this.s.at(-1);
  }
  at(u) {
    const d = cl(u) * this.L, S = this.s, Q = this.q;
    let a = 0, b = S.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (S[m] <= d) a = m;
      else b = m;
    }
    const k = (d - S[a]) / (S[b] - S[a] || 1), P = [mix(Q[a][0], Q[b][0], k), mix(Q[a][1], Q[b][1], k)];
    // Tangente suavizada: olha 1,5 mm para cada lado
    const w = 0.0015, f = (e) => {
      const D = cl(e, 0, this.L);
      let i = 0, l = S.length - 1;
      while (l - i > 1) {
        const m = (i + l) >> 1;
        if (S[m] <= D) i = m;
        else l = m;
      }
      const c = (D - S[i]) / (S[l] - S[i] || 1);
      return [mix(Q[i][0], Q[l][0], c), mix(Q[i][1], Q[l][1], c)];
    }, A = f(d - w), B = f(d + w), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, T = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
    return { P, T, N: [-T[1], T[0]] };
  }
}
const casco = (pts) => {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => {
    const h = [];
    for (const p of l) {
      while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(P), ...half(P.reverse())]; // sentido anti-horário em (y, z)
};

export function makeRelogio() {
  const D = makeDavi().pulso, X0 = D.mao, Z0 = D.dorso, Y = norm(cross(Z0, X0));
  const pele = (o, X, Z) => (x, y, z) => D.pele(...add(add(add(o, X, x), Y, y), Z, z));
  // Altura do dorso do pulso nas duas pontas da caixa: ela assenta com a mesma inclinação
  const alto = (f, x, y = 0) => {
    let r = 0.07;
    for (let i = 0; i < 40; i++) r -= mx(0.00003, f(x, y, r) * 0.95);
    return r;
  };
  const f0 = pele(D.c, X0, Z0), decl = (alto(f0, 0.017) - alto(f0, -0.017)) / 0.034, X = norm(add(X0, Z0, decl)), Z = norm(add(Z0, X0, -decl)), f1 = pele(D.c, X, Z);
  let topo = 0;
  for (const x of [-0.018, -0.009, 0, 0.009, 0.018]) for (const y of [-0.012, -0.006, 0, 0.006, 0.012]) topo = mx(topo, alto(f1, x, y));
  const O = add(D.c, Z, topo - 0.0006 + 0.0053), f = pele(O, X, Z); // o fundo da caixa encosta e afunda um nada na pele
  const zw = -(topo - 0.0006 + 0.0053); // eixo do pulso, visto da caixa

  const nos = lerGLB(new URL('../../assets/fonte/relogio/mare.glb', import.meta.url).pathname);
  // Perfil de dentro da pulseira original
  const PU = nos.find((q) => q.nome.startsWith('Pulseira')).partes[0], N = 72, min = new Float32Array(N + 1).fill(1);
  for (let v = 0; v < PU.p.length; v += 3) {
    const a = Math.abs(Math.atan2(PU.p[v + 1], PU.p[v + 2] - EIXO)), k = Math.round((a / Math.PI) * N);
    min[k] = mn(min[k], Math.hypot(PU.p[v + 1], PU.p[v + 2] - EIXO));
  }
  const k0 = Math.ceil((42 / 180) * N);
  for (let k = 0; k < k0; k++) min[k] = mix(0.0262, min[k0], k / k0);
  for (let k = k0; k <= N; k++) if (min[k] > 0.04) min[k] = min[k - 1];
  for (let r = 0; r < 6; r++) for (let k = 1; k < N; k++) min[k] = (min[k - 1] + min[k] * 2 + min[k + 1]) / 4;
  const ri = (a) => {
    const t = (Math.abs(a) / Math.PI) * N, i = mn(N - 1, Math.floor(t));
    return mix(min[i], min[i + 1], t - i);
  };
  const og = [], M = 400, ang = [];
  for (let i = 0; i <= M; i++) {
    const a = PHI0 + (i / M) * (2 * Math.PI - 2 * PHI0);
    ang.push(a);
    og.push([ri(a > Math.PI ? a - 2 * Math.PI : a) * Math.sin(a), EIXO + ri(a > Math.PI ? a - 2 * Math.PI : a) * Math.cos(a)]);
  }
  const VG = new Volta(og);
  // Volta nova: elástico esticado entre as garras e o contorno do pulso, em cinco fatias ao longo do braço
  const FX = [-0.0138, -0.0069, 0, 0.0069, 0.0138], novas = FX.map((x) => {
    const pts = [og[0], og.at(-1)];
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      let r = 0.06;
      for (let e = 0; e < 40; e++) r -= mx(0.00003, f(x, s * r, zw + c * r) * 0.95);
      pts.push([s * (r + FOLGA), zw + c * (r + FOLGA)]);
    }
    const h = casco(pts), a = h.findIndex((p) => p === pts[0]), b = h.findIndex((p) => p === pts[1]);
    if (a < 0 || b < 0) throw new Error('a pulseira não alcança as garras');
    // Das garras de cima, por baixo do pulso, até as de baixo (sentido horário em (y, z))
    const seq = [];
    for (let i = a; ; i = (i + h.length - 1) % h.length) {
      seq.push(h[i]);
      if (i === b) break;
    }
    return new Volta(seq);
  });
  const veste = (p, n) => {
    const a0 = Math.atan2(p[1], p[2] - EIXO), a = a0 < 0 ? a0 + 2 * Math.PI : a0;
    if (a < PHI0 || a > 2 * Math.PI - PHI0) return [p, n];
    const t = ((a - PHI0) / (2 * Math.PI - 2 * PHI0)) * M, i = mn(M - 1, Math.floor(t)), u = mix(VG.s[i], VG.s[i + 1], t - i) / VG.L, g = VG.at(u);
    const dt = (p[1] - g.P[0]) * g.T[0] + (p[2] - g.P[1]) * g.T[1], dn = (p[1] - g.P[0]) * g.N[0] + (p[2] - g.P[1]) * g.N[1];
    const q = cl((p[0] - FX[0]) / (FX[4] - FX[0])) * 4, k = mn(3, Math.floor(q)), A = novas[k].at(u), B = novas[k + 1].at(u), m = (s, e) => mix(A[s][e], B[s][e], q - k);
    const P = [m('P', 0), m('P', 1)], T = [m('T', 0), m('T', 1)], NN = [m('N', 0), m('N', 1)], w = ss(0, 0.024, mn(u, 1 - u) * VG.L);
    const nt = n[1] * g.T[0] + n[2] * g.T[1], nn = n[1] * g.N[0] + n[2] * g.N[1];
    return [[p[0], mix(p[1], P[0] + T[0] * dt + NN[0] * dn, w), mix(p[2], P[1] + T[1] * dt + NN[1] * dn, w)], norm([n[0], mix(n[1], T[0] * nt + NN[0] * nn, w), mix(n[2], T[1] * nt + NN[1] * nn, w)])];
  };

  const partes = [];
  for (const no of nos) {
    if (!PECAS[no.nome]) continue;
    for (const q0 of no.partes) {
      if (!MAT[q0.mat]) continue;
      const q = solda(q0);
      if (FIRME.has(no.nome)) for (let v = 0; v < q.p.length; v += 3) {
        const [p, n] = veste([q.p[v], q.p[v + 1], q.p[v + 2]], [q.n[v], q.n[v + 1], q.n[v + 2]]);
        q.p.set(p, v);
        q.n.set(n, v);
      }
      partes.push({ ...q, nome: no.nome, erro: PECAS[no.nome] });
    }
  }
  partes.push({ ...gravacao(), nome: 'gravação', mat: 'Traço', erro: null });

  // Grade de ocupação de 0,4 mm: o relógio inteiro e o pulso por baixo. Dela saem a sombra dos cantos e o que ninguém vê
  const H = 0.0004, lo = [-0.030, -0.045, -0.085], G = [150, 225, 245], occ = new Uint8Array(G[0] * G[1] * G[2]), cel = (x, y, z) => {
    const i = Math.floor((x - lo[0]) / H), j = Math.floor((y - lo[1]) / H), k = Math.floor((z - lo[2]) / H);
    return i < 0 || j < 0 || k < 0 || i >= G[0] || j >= G[1] || k >= G[2] ? -1 : i + G[0] * (j + G[1] * k);
  };
  for (const q of partes) if (q.erro) for (let t = 0; t < q.i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((e) => q.p.subarray(q.i[t + e] * 3, q.i[t + e] * 3 + 3)), l = mx(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b))), s = Math.ceil(l / (H * 0.55)) || 1;
    for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
      const u = i / s, v = j / s, w = 1 - u - v, k = cel(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v);
      if (k >= 0) occ[k] = 1;
    }
  }
  for (let k = 0; k < G[2]; k += 4) for (let j = 0; j < G[1]; j += 4) for (let i = 0; i < G[0]; i += 4) {
    if (f(lo[0] + (i + 2) * H, lo[1] + (j + 2) * H, lo[2] + (k + 2) * H) > -0.0006) continue;
    for (let c = 0; c < 4 && k + c < G[2]; c++) for (let b = 0; b < 4 && j + b < G[1]; b++) for (let a = 0; a < 4 && i + a < G[0]; a++) occ[i + a + G[0] * (j + b + G[1] * (k + c))] = 1;
  }
  const RAIOS = [];
  for (let i = 0; i < 72; i++) {
    const u = (i + 0.5) / 72, r = Math.sqrt(u), a = i * 2.399963;
    RAIOS.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]);
  }
  // Fração do céu que o ponto enxerga até 14 mm
  const aberto = (p, n) => {
    const t = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, t);
    let s = 0;
    for (const r of RAIOS) {
      const d = [0, 1, 2].map((a) => t[a] * r[0] + b[a] * r[1] + n[a] * r[2]);
      let livre = 1;
      for (let e = 0; e < 34; e++) {
        const l = 0.00042 + e * H, k = cel(p[0] + n[0] * 0.00045 + d[0] * l, p[1] + n[1] * 0.00045 + d[1] * l, p[2] + n[2] * 0.00045 + d[2] * l);
        if (k < 0) break;
        if (occ[k]) {
          livre = smooth(e / 34);
          break;
        }
      }
      s += livre;
    }
    return s / RAIOS.length;
  }, smooth = (x) => x * x * 0.8;
  for (const q of partes) if (q.erro) {
    const keep = [];
    for (let t = 0; t < q.i.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((e) => q.p.subarray(q.i[t + e] * 3, q.i[t + e] * 3 + 3)), nn = cross(sub(b, a), sub(c, a));
      if (Math.hypot(...nn) < 1e-13) continue;
      if (aberto([0, 1, 2].map((e) => (a[e] + b[e] + c[e]) / 3), norm(nn)) > 0.012) keep.push(q.i[t], q.i[t + 1], q.i[t + 2]);
    }
    q.cortados = q.i.length / 3 - keep.length / 3;
    q.i = Uint32Array.from(keep);
  }

  const build = (lod) => {
    const p = [], n = [], u = [], c = [], m = [], ix = [], conta = {};
    for (const q of partes) {
      let I = q.i;
      if (!q.erro) {
        if (lod) continue;
      } else if (I.length) {
        if (lod && q.nome.startsWith('Parafusos') && q.mat !== 'Aço') continue;
        [I] = MeshoptSimplifier.simplifyWithAttributes(q.i, q.p, 3, q.n, 3, lod ? [0.0004, 0.0004, 0.0004].map((w) => w / 0.0004 * 0.12) : [0.25, 0.25, 0.25], null, 0, q.erro[lod], ['Prune', 'Permissive', 'ErrorAbsolute']);
      }
      const [cor, cam, ro, me] = MAT[q.mat], re = new Map();
      conta[q.nome] = (conta[q.nome] || 0) + I.length / 3;
      for (let t = 0; t < I.length; t += 3) {
        const nf = norm(cross(sub(at(q.p, I[t + 1]), at(q.p, I[t])), sub(at(q.p, I[t + 2]), at(q.p, I[t])))), ax = Math.abs(nf[0]), ay = Math.abs(nf[1]), az = Math.abs(nf[2]), pj = az >= ax && az >= ay ? 2 : ax > ay ? 0 : 1;
        for (let e = 0; e < 3; e++) {
          const v = I[t + e], k = v * 3 + pj;
          let r = re.get(k);
          if (r === undefined) {
            re.set(k, (r = p.length / 3));
            const P = at(q.p, v), NN = norm(at(q.n, v));
            p.push(...P);
            n.push(...NN);
            u.push((pj === 0 ? P[1] : P[0]) * 22, (pj === 2 ? P[1] : P[2]) * 22);
            c.push(...cor, q.erro ? mx(0.12, mn(1, aberto(P, NN) * 1.2)) : 1);
            m.push(cam, ro, me, 0);
          }
          ix.push(r);
        }
      }
    }
    const V = p.length / 3, J = new Uint8Array(V * 4), W = new Uint8Array(V * 4);
    for (let v = 0; v < V; v++) W[v * 4] = 255;
    if (process.env.STATS) console.log('relógio', lod, conta);
    return { p: Float32Array.from(p), n: Float32Array.from(n), u: Float32Array.from(u), c: Float32Array.from(c), m: Float32Array.from(m), J, W, i: Uint32Array.from(ix), body: ix.length };
  };
  const r5 = (v) => +v.toFixed(6), pts = { m0: [...X, 0, ...Y, 0, ...Z, 0, ...O, 1].map(r5), tela: [0.0172, 0.0123, 0.0031, 0.00443] };
  return { build, bones: [{ n: 'farmL', p: '', at: [0, 0, 0] }], id: {}, pts, info: `declive ${(decl * 57.3).toFixed(1)}°, volta ${(VG.L * 1000).toFixed(0)} -> ${novas.map((q) => (q.L * 1000).toFixed(0))} mm, escondidos ${partes.reduce((s, q) => s + (q.cortados || 0), 0)}` };
}
const at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]];

// Letreiros da moldura (MARÉ, ondas, MODO), traçados nas medidas da gravação original
function gravacao() {
  const p = [], n = [], i = [], ALTO = 0.00604;
  const risca = (pts, w, f) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1], l = Math.hypot(bx - ax, by - ay) || 1, dx = ((bx - ax) / l) * w, dy = ((by - ay) / l) * w, b = p.length / 3, e = 0.72;
      for (const [x, y] of [[ax - dx * e + dy, ay - dy * e - dx], [bx + dx * e + dy, by + dy * e - dx], [bx + dx * e - dy, by + dy * e + dx], [ax - dx * e - dy, ay - dy * e + dx]]) {
        p.push(...f(x, y), ALTO);
        n.push(0, 0, 1);
      }
      i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  const O = [[0.22, 0], [0.62, 0], [0.84, 0.24], [0.84, 0.76], [0.62, 1], [0.22, 1], [0, 0.76], [0, 0.24], [0.22, 0]];
  const LT = {
    M: [0.95, [[0, 0], [0, 1], [0.475, 0.38], [0.95, 1], [0.95, 0]]], A: [0.92, [[0, 0], [0.46, 1], [0.92, 0]], [[0.2, 0.3], [0.72, 0.3]]],
    R: [0.76, [[0, 0], [0, 1], [0.5, 1], [0.72, 0.86], [0.72, 0.62], [0.5, 0.48], [0, 0.48]], [[0.4, 0.46], [0.76, 0]]], É: [0.64, [[0.64, 0], [0, 0], [0, 1], [0.64, 1]], [[0, 0.52], [0.56, 0.52]], [[0.26, 1.3], [0.5, 1.5]]],
    O: [0.84, O], D: [0.80, [[0, 0], [0, 1], [0.45, 1], [0.8, 0.72], [0.8, 0.28], [0.45, 0], [0, 0]]],
  };
  const escreve = (t, h, w, f) => {
    const vao = 0.36, L0 = [...t].reduce((s, q) => s + LT[q][0] + vao, -vao);
    let x = -L0 / 2;
    for (const q of t) {
      for (const l of LT[q].slice(1)) risca(l.map(([a, b]) => [(x + a) * h, (b - 0.5) * h]), w, f);
      x += LT[q][0] + vao;
    }
  };
  escreve('MARÉ', 0.0017, 0.00017, (x, y) => [x + y * 0.2, y + 0.0151]);
  escreve('MODO', 0.00118, 0.000115, (x, y) => [0.01921 - y, x]);
  for (const s of [-1, 1]) risca([[0.0043 * s, -0.0150], [0.0114 * s, -0.0150]].sort((a, b) => a[0] - b[0]), 0.00011, (x, y) => [x, y]);
  for (const y of [-0.0142, -0.0150, -0.0158]) risca(Array.from({ length: 9 }, (_, k) => [-0.0021 + k * 0.000525, y + 0.0003 * Math.cos((k / 8) * Math.PI * 2 - Math.PI)]), 0.0001, (a, b) => [a, b]);
  return { p: Float32Array.from(p), n: Float32Array.from(n), i: Uint32Array.from(i) };
}
void dot;
void mul;
export { encode };
