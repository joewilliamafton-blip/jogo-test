// Avião comercial de corredor único em tamanho real, nas medidas de um A320: 37,6 m de comprimento, 34 m de envergadura,
// 11,8 m de altura, casco de 3,95 × 4,14 m, cabine de 3,70 m com poltronas 3 + 3. As mesmas peças montam o avião da abertura e
// os destroços na praia. Medidas e ferramentas em airliner-base.js; tudo que se vê por dentro da cabine em airliner-cabin.js.
import { C, L, TAU, srgb, vnoise2 } from './kit.js';
import { gnoise2 } from '../../utils/noise.js';
import { dRect } from './decals.js';
import {
  D, R0, FL, SX, TOTAL, ST, ROWS, rowS, WP, WA, winS, EXITS, HZ, HV, A, NA, PRIMER, PANEL, VINYL, SEAT, BLANKET, GLASS, skinCol, clamp, smooth, casco, hp, face, extrude, rr, faixa, pad, skin, jag, silhueta,
} from './airliner-base.js';
import { forro, bin, teto, psu, filaNum, trio, mask, mascarasAbertas, piso, antepara, BINL } from './airliner-cabin.js';

export * from './airliner-base.js';
export * from './airliner-cabin.js';

// ---- Janela e porta por fora ----
// Janela com moldura arredondada na chapa. o: { limpo, vidro }
const TS = [0, 1, 2, 3].flatMap((q) => (q % 2 ? [70, 51.9, 27, 0].map((t) => 90 * (q + 1) - t) : [0, 27, 51.9, 70].map((t) => 90 * q + t))).map((t) => t * D).filter((t, i, a) => i === 0 || t - a[i - 1] > 0.01);
function janela(S, s, z, st, o = {}) {
  const g = S.g, pt = ([u, v], off) => {
    const p = hp(WA + v / R0, st - u, off);
    return [s * p[0], p[1], z + u];
  }, fora = () => [s * Math.cos(WA), Math.sin(WA), 0], viva = (t) => {
    const c = Math.cos(t), q = Math.sin(t), k = 1 / Math.max(Math.abs(c) / HZ, Math.abs(q) / HV);
    return [c * k, q * k];
  };
  // Nas laterais o contorno segue a corda do painel vizinho, que é plano: pela curva do casco sobraria uma fresta
  const borda = (t) => {
    const [u, v] = viva(t), k = (v / HV + 1) / 2, a = pt([u, -HV], 0), b = pt([u, HV], 0);
    return a.map((q, i) => q + (b[i] - q) * k);
  }, cont = (hx, hy, off) => TS.map((t) => pt(rr(t, hx, hy), off)), eixo = (i) => {
    // Paredes do vão: viradas para o meio da janela e um pouco para fora
    const n = [s * Math.cos(WA) * 0.4, -Math.sin(TS[i]) * 0.9, -Math.cos(TS[i]) * 0.9], l = Math.hypot(...n);
    return n.map((q) => q / l);
  };
  g.set(C.white, L.PAINT, 0.6, 0.12);
  faixa(g, TS.map(borda), cont(0.115, 0.165, 0), fora);
  g.set(VINYL, L.PLASTIC, 0.7);
  faixa(g, cont(0.115, 0.165, 0), cont(0.112, 0.160, 0.035), eixo);
  if (o.vidro === false) return;
  const G = S.gl, P = cont(0.116, 0.166, 0.03);
  G.set(GLASS, 0, 0.06, 0, o.limpo ? 0.05 : 0.30);
  for (const q of [1, -1]) {
    const n = fora().map((v) => v * q), c = P.map((p, i) => G.v(...p, ...n, 0.5 + Math.cos(TS[i]) * 0.5, 0.5 + Math.sin(TS[i]) * 0.5));
    for (let i = 1; i < c.length - 1; i++) face(G, c[0], c[i], c[i + 1]);
  }
}
// Porta de passageiros: a chapa pintada do casco continua, só o contorno, a vigia e a alavanca denunciam a porta
function portaFora(S, s, z, st) {
  const g = S.g, at = (a, u, off) => {
    const p = hp(a, st, off);
    return [s * p[0], p[1], z + u];
  }, nr = (a) => [s * Math.cos(a), Math.sin(a), 0], w = 24 * D, b0 = -18.6 * D, b1 = 40 * D;
  g.set(C.black, L.PLASTIC, 0.9);
  for (const u of [-0.40, 0.40]) g.sheet(1, 6, (p, v) => at(b0 + (b1 - b0) * v, u + (p - 0.5) * 0.018, -0.010), { normal: (p, n, u2, v) => nr(b0 + (b1 - b0) * v), vira: true });
  for (const a of [b0, b1]) g.sheet(1, 1, (p, v) => at(a + (v - 0.5) * 0.009, (p - 0.5) * 0.82, -0.010), { normal: () => nr(a), vira: true });
  g.set(C.black, L.PLASTIC, 0.12).sheet(1, 1, (u, v) => at(w + (v - 0.5) * 0.115, (u - 0.5) * 0.17, -0.012), { normal: () => nr(w), vira: true });
  g.set(C.metal, L.RUST, 0.4, 0.85).push(...at(2 * D, 0.24, -0.02)).box(0.03, 0.05, 0.20, { bevel: 0.01 }).pop();
  S.push(s * 1.90, 0.28, z).cb(0.07, 0.92, 0.43, { mat: 'metal' }).pop();
}

// ---- Seção do casco ----
// o: { s0, s1 (estações), torn0 (rasgo do lado do rabo), torn1 (do lado do nariz), whole, rows: função(r, lado) -> opções ou null,
//      bins: função(k, lado) -> 'aberto' | 'solto' (sem a folha) | false | true, casca (só o lado de fora), tetos: função(k) -> bool, portas: {1: [e, d], 2: [e, d]}, broken, seed, soot, cortina: função(k, lado) }
export function* cabine(S, o) {
  const { s0, s1 } = o, c = (s0 + s1) / 2, z0 = c - s1, z1 = c - s0, g = S.g, R = S.r, zs = (s) => c - s, W = !!o.whole;
  const P = (off) => (a, z) => hp(a, c - z, off), j0 = o.torn0 ? jag(o.seed, 0.5) : null, j1 = o.torn1 ? jag(o.seed + 7, 0.5) : null, m = { mat: 'metal' };
  // Cortes no comprimento: bordas de janelas e portas
  const cut = [z0, z1], wins = [], doors = [];
  // Rombos: trechos da parede lateral que faltam de cima a baixo, por onde se passa em pé. o.rombos: [{ q: lado, s0, s1 }]
  const rombos = (o.rombos || []).map((e) => ({ q: e.q, a: zs(e.s1), b: zs(e.s0) })), noRombo = (q, za, zb) => rombos.some((e) => e.q === q && zb > e.a + 0.01 && za < e.b - 0.01), ladoDe = (i) => (i >= 4 && i <= 8 ? 1 : i >= 15 && i <= 19 ? -1 : 0);
  for (const e of rombos) cut.push(e.a, e.b);
  for (const [n, s] of [[1, ST.porta1], [2, ST.porta2]]) if (s - 0.43 >= s0 - 0.01 && s + 0.43 <= s1 + 0.01) {
    doors.push({ n, z: zs(s), st: s });
    cut.push(zs(s) - 0.43, zs(s) + 0.43);
  }
  for (let k = 0; winS(k) < ST.porta2 - 0.62; k++) {
    const s = winS(k);
    if (s < s0 + (o.torn1 ? 0.55 : 0.2) || s > s1 - (o.torn0 ? 0.55 : 0.2) || doors.some((d) => Math.abs(d.st - s) < 0.62)) continue;
    wins.push({ k, z: zs(s), st: s });
    cut.push(zs(s) - HZ, zs(s) + HZ);
  }
  const Z = cut.sort((a, b) => a - b).filter((z, i, l) => i === 0 || z - l[i - 1] > 0.005);
  // Trechos longos sem janela ganham um corte no meio, para a fuligem e o amassado terem onde aparecer
  for (let i = Z.length - 1; i > 0; i--) if (Z[i] - Z[i - 1] > 0.9) Z.splice(i, 0, (Z[i] + Z[i - 1]) / 2);
  const kind = [];
  for (let j = 0; j < Z.length - 1; j++) {
    const q = (Z[j] + Z[j + 1]) / 2;
    kind.push(wins.some((w) => Math.abs(w.z - q) < HZ) ? 1 : doors.find((d) => Math.abs(d.z - q) < 0.43) || 0);
  }
  const semPorta = (n, s) => o.portas?.[n]?.[s > 0 ? 0 : 1] === 'fora';
  // Vãos: janelas, chapas que faltam e portas. dentro: o forro também abre atrás da folha fechada
  const hole = (i, j, dentro) => (kind[j] === 1 && (i === 6 || i === 17)) || (kind[j]?.n && ladoDe(i) && (dentro || semPorta(kind[j].n, ladoDe(i)))) || (ladoDe(i) && noRombo(ladoDe(i), Z[j], Z[j + 1]));
  skin(S, { Z, P: P(0), col: skinCol, skip: (i, j) => hole(i, j, false), j0, j1, soot: W ? 0 : o.soot ?? 0.75 });
  yield;
  for (const w of wins) for (const s of [1, -1]) if (!noRombo(s, w.z - 0.1, w.z + 0.1)) janela(S, s, w.z, w.st, { limpo: W, vidro: !o.casca && (W || R.next() > (o.broken ?? 0.35)) });
  yield;
  // Portas: fechadas, ou só o vão quando a folha saiu
  for (const d of doors) for (const s of [1, -1]) if (!semPorta(d.n, s)) portaFora(S, s, d.z, d.st);
  // Contorno das saídas sobre a asa
  for (const k of EXITS) {
    const w = wins.find((q) => q.k === k);
    if (w) for (const s of [1, -1]) if (!noRombo(s, w.z - 0.1, w.z + 0.1)) {
      const at = (a, u, off) => {
        const p = hp(a, w.st, off);
        return [s * p[0], p[1], w.z + u];
      }, b0 = -12 * D, b1 = 18.5 * D, nr = (a) => [s * Math.cos(a), Math.sin(a), 0];
      g.set(C.black, L.PLASTIC, 0.9);
      for (const u of [-0.255, 0.255]) g.sheet(1, 4, (p, v) => at(b0 + (b1 - b0) * v, u + (p - 0.5) * 0.02, -0.008), { normal: (p, n, q, v) => nr(b0 + (b1 - b0) * v), vira: true });
      for (const a of [b0, b1]) g.sheet(1, 1, (p, v) => at(a + (v - 0.5) * 0.010, (p - 0.5) * 0.53, -0.008), { normal: () => nr(a), vira: true });
      const [u0, v0, u1, v1] = dRect('emerg');
      S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => at((23 - v * 3) * D, (u - 0.5) * 0.52 * -s, -0.012), { rect: [u0, v0, u1, v1], normal: () => nr(21 * D), vira: true });
    }
  }
  yield;
  if (o.casca) return { z0, z1, zs, len: z1 - z0 }; // só por fora: o resto do avião visto de longe
  // Chapa vista por dentro, com a manta isolante; onde o forro cobre, a cor dele, para quem olha de longe
  const a = o.torn0 ? 0.55 : 0, b = o.torn1 ? 0.55 : 0, za = z0 + a, zb = z1 - b, nivel = o.nivel ?? (W ? 1 : 0);
  if (!W) {
    const forrado = (i, j) => ((i >= 4 && i < 8) || (i >= 16 && i < 20)) && Z[j] > za - 0.02 && Z[j + 1] < zb + 0.02;
    skin(S, { Z, P: P(0.05), dir: -1, i0: 0, i1: NA, col: (i) => (i >= 8 && i <= 15 ? BLANKET : PRIMER), layer: L.PAINT, rough: 1.1, metal: 0.05, skip: (i, j) => hole(i, j, true) || forrado(i, j), j0, j1 });
    skin(S, { Z, P: P(0.05), dir: -1, i0: 0, i1: NA, col: () => PANEL.map((v) => v * 0.55), layer: L.PAINT, rough: 1.1, metal: 0, skip: (i, j) => hole(i, j, true) || !forrado(i, j) });
    yield;
  }
  // Forro moldado: termina antes do rasgo e deixa as cavernas à mostra
  S.camada('miolo');
  yield* forro(S, { wins, doors, za, zb, zs, nivel, sujo: !W, falta: noRombo, buracos: (l) => rombos.filter((e) => e.q === l).map((e) => [e.a, e.b]), fino: o.fino, cortina: o.cortina, semLado: (d, s) => semPorta(d.n, s), vigia: o.vigia });
  S.camada();
  yield* rasgos(S, o, z0, z1, c);
  for (const e of rombos) bordaRombo(S, e, zs);
  yield;
  // Piso: carpete, passadeira, trilhos das poltronas e vigas
  const f0 = z0 + (o.torn0 ? -0.15 : 0), f1 = z1 + (o.torn1 ? 0.15 : 0);
  piso(S, f0, f1, Math.max(f0, zs(Math.min(s1, ST.porta2 - 0.6))), Math.min(f1, zs(Math.max(s0, ST.divisa))), { nivel, aceso: !W });
  g.set(PRIMER, L.PAINT, 0.8, 0.3);
  if (!W) for (let z = f0 + 0.2; z < f1; z += WP * 2) g.push(0, FL - 0.13, z).box(3.4, 0.14, 0.05, { bevel: 0 }).pop();
  yield;
  // Vulto das poltronas: caixas escondidas dentro das almofadas, para o avião não parecer oco quando o miolo ainda não aparece
  const lugares = new Map(), fila = (r, q) => {
    // Cada trio é sorteado uma vez só: o vulto e a poltrona têm de cair no mesmo lugar
    const k = r * q;
    if (!lugares.has(k)) lugares.set(k, o.rows ? o.rows(r, q) : {});
    return lugares.get(k);
  };
  if (!W) for (let r = 1; r <= ROWS; r++) for (const q of [1, -1]) {
    const s = rowS(r), e = s < s0 + 0.25 || s > s1 - 0.25 ? null : fila(r, q);
    if (!e) continue;
    g.push(q * SX, FL + (e.dy || 0), zs(s), e.rx || 0, e.ry || 0, e.rz || 0);
    g.set(e.col || SEAT, L.TWEED, 1).push(0, 0.42, 0).box(1.30, 0.05, 0.32, { bevel: 0, us: 8 }).pop();
    for (const x of [-0.475, 0, 0.475]) g.push(x, 0.80, -0.274, -0.2, 0, 0).box(0.36, 0.62, 0.012, { bevel: 0, us: 8 }).pop();
    g.pop();
  }
  // Bagageiros de quatro quadros, teto e painéis sobre as poltronas
  S.camada('miolo');
  for (let k = 0; ; k++) {
    const sa = ST.divisa + 0.05 + k * BINL, sb = Math.min(sa + BINL, ST.porta2 - 0.62), leve = nivel === 0;
    if (sa > ST.porta2 - 1.2) break;
    const p = Math.max(zs(sb), z0 + (o.torn0 ? 0.35 : 0)), q = Math.min(zs(sa), z1 - (o.torn1 ? 0.35 : 0));
    if (q - p < 0.7) continue;
    for (const s of [1, -1]) {
      const e = !noRombo(s, p, q) && (o.bins ? o.bins(k, s) : true);
      if (!e) continue;
      bin(S, s, p, q, e === 'aberto' || e === 'solto' ? e : false, { leve, fino: o.binFino?.(k, s) });
      S.push(s * 1.22, 1.20, (p + q) / 2).cb(0.38, 0.27, (q - p) / 2, m).pop();
    }
    if (!o.tetos || o.tetos(k)) teto(S, p, q, { leve });
    yield;
  }
  if (s0 < ST.divisa - 0.1) teto(S, zs(ST.divisa + 0.05), zs(Math.max(s0, ST.bico)), { largo: true, leve: nivel === 0 });
  if (s1 > ST.porta2 + 0.1) teto(S, zs(Math.min(s1, ST.fim)), zs(ST.porta2 - 0.62), { largo: true, leve: nivel === 0 });
  // Poltronas
  for (let r = 1; r <= ROWS; r++) {
    const s = rowS(r);
    if (s < s0 + 0.25 || s > s1 - 0.25) continue;
    for (const q of [1, -1]) {
      const e = fila(r, q);
      if (e) trio(S, q * SX, zs(s), e);
      if (noRombo(q, zs(s) - 0.2, zs(s) + 0.2) || (o.bins && !o.bins(Math.floor((s - ST.divisa - 0.05) / BINL), q))) continue;
      const cai = !W && R.next() < 0.8; // as máscaras caíram na descompressão
      psu(S, q, zs(s), { nivel: o.psu ? o.psu(r, q) : nivel, semTampa: cai || o.tampaSolta });
      filaNum(S, q, r, zs(s) + 0.12);
      if (cai) mascarasAbertas(S, q, zs(s));
      if (cai) for (let n = 0; n < 3; n++) if (R.next() < 0.75) mask(S, q * (1.02 + n * 0.10), 0.925, zs(s) + 0.21, R.range(0.25, 0.6));
    }
    if (r % 3 === 0) yield;
  }
  S.camada();
  yield;
  // Colisão da casca (octógono) e do piso
  const zc = (z0 + z1) / 2, hz = (z1 - z0) / 2;
  S.push(0, FL - 0.06, zc).cb(1.80, 0.06, hz + 0.1, m).pop();
  for (const s of [1, -1]) {
    // Paredes com os vãos de portas e rombos: no rombo a curva de cima também falta, para passar em pé
    const abre = rombos.filter((e) => e.q === s).map((e) => [e.a, e.b]), trechos = (V, fn) => {
      let p = z0;
      for (const [q, r] of [...V.sort((a, b) => a[0] - b[0]), [z1, z1]]) {
        if (q - p > 0.1) fn((p + q) / 2, (q - p) / 2);
        p = r;
      }
    };
    trechos([...doors.filter((d) => semPorta(d.n, s)).map((d) => [d.z - 0.43, d.z + 0.43]), ...abre], (z, h) => S.push(s * 1.92, 0.28, z).cb(0.07, 0.92, h, m).pop());
    trechos([...abre], (z, h) => S.push(s * 1.56, 1.34, z, 0, 0, s * 0.78).cb(0.07, 0.44, h, m).pop());
    S.push(s * 1.74, -1.15, zc, 0, 0, -s * 0.55).cb(0.07, 0.66, hz, m).pop();
  }
  S.push(0, 1.92, zc).cb(1.24, 0.07, hz, m).pop();
  S.roof(0, FL, zc, 1.88, hz - 0.2, 2.6, 0, 0.8, 2.25);
  silhueta(S, [z0, z1], P(0));
  return { z0, z1, zs, len: z1 - z0 };
}
// Beiradas de um rombo na parede: cavernas à mostra e línguas de chapa viradas para fora
function bordaRombo(S, e, zs) {
  const g = S.g, R = S.r, q = e.q, st = (z) => zs(0) - z, at = (a, z, off) => {
    const p = hp(a, st(z), off);
    return [q * p[0], p[1], z];
  };
  for (const [z, d] of [[e.a, 1], [e.b, -1]]) {
    g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([-28, -14, 0, 14, 28, 42].map((a) => at(a * D, z - d * 0.03, 0.07)), 0.036, 5, { flat: 1.7 });
    for (let i = 0; i < 6; i++) {
      const a = (-20 + i * 12 + R.range(-3, 3)) * D, w = R.range(0.10, 0.17), l = R.range(0.10, 0.36), cu = R.range(0.2, 1.1);
      g.set(C.white, L.HULL, 0.8, 0.2).sheet(2, 3, (u, v) => at(a + (u - 0.5) * 2 * w * (1 - v * 0.6), z + d * v * l * (1 - cu * 0.35), -cu * v * v * l), { two: true, rect: [0, 0, 0.3, 0.5], tint: (u, v) => 0.9 - 0.4 * v });
    }
  }
  // Embaixo e em cima: longarinas partidas
  for (const a of [-24, 46]) for (const [z, d] of [[e.a, 1], [e.b, -1]]) g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([at(a * D, z - d * 0.2, 0.06), at(a * D, z + d * 0.12, 0.05), at((a + (a > 0 ? -4 : 3)) * D, z + d * R.range(0.3, 0.55), -0.08)], 0.02, 4);
}
// Pontas rasgadas: cavernas, longarinas, escoras do porão, chapas arrancadas, fiação e manta
export function* rasgos(S, o, z0, z1, c) {
  const g = S.g, R = S.r;
  for (const [e, on] of [[z0, o.torn0], [z1, o.torn1]]) if (on) {
    const d = e < 0 ? 1 : -1, st = (z) => c - z;
    for (let q = 0; q < 3; q++) {
      const z = e + d * (0.10 + q * 0.36), arc = [];
      for (let i = 0; i <= 30; i++) {
        const t = (-90 + (i / 30) * 360) * D, p = hp(t, st(z), 0.075);
        arc.push([p[0], p[1], z + Math.sin(i * 2.1 + q) * 0.012]);
      }
      g.set(PRIMER, L.PAINT, 0.8, 0.3).tube(arc, 0.032, 4, { flat: 1.9 });
      // Escoras entre o piso e a barriga, e o piso do porão
      if (q < 2) for (const x of [-1.15, 1.15]) g.push(x, (FL - 1.62) / 2 - 0.05, z).box(0.05, 1.0, 0.05, { bevel: 0 }).pop();
    }
    for (let i = 0; i < 12; i++) {
      const t = (-80 + i * 31) * D, p = (off, z) => [...hp(t, st(z), off), z];
      g.set(PRIMER, L.PAINT, 0.8, 0.3).tube([p(0.06, e + d * 0.95), p(0.06, e + d * 0.1), p(0.10 + R.next() * 0.35, e - d * R.range(0.1, 0.5))], 0.016, 4);
    }
    yield;
    for (let i = 0; i < 8; i++) {
      const t = (i * 47 + o.seed * 23) * D, w = R.range(0.12, 0.22), l = R.range(0.5, 1.3), cu = R.range(-0.5, 0.9);
      if (Math.sin(t) < -0.45) continue;
      const f = (u, v) => {
        const q = t + (u - 0.5) * 2 * w * (1 - v * 0.55), p = hp(q, st(e), -cu * v * v * l * 0.7);
        return [p[0], p[1], e - d * (v * l * (1 - Math.abs(cu) * 0.25) - 0.25)];
      };
      g.set(C.white, L.HULL, 0.8, 0.2).sheet(3, 4, f, { two: true, rect: [0, 0, 0.3, 0.9], tint: (u, v) => 0.8 - 0.4 * v });
    }
    for (let i = 0; i < 9; i++) {
      const t = R.range(20, 160) * D, [x, y] = hp(t, st(e), 0.16);
      g.set(R.pick([C.rubber, C.orange, C.navy, C.rust]), L.ROPE, 1).tube([[x, y, e + d * 0.5], [x * 0.98, y * 0.96, e + d * 0.1], [x * 0.94, y - 0.25, e - d * R.range(0, 0.15)], [x * 0.92, y - R.range(0.5, 1.1), e + d * R.range(-0.1, 0.2)]], R.range(0.006, 0.014), 4);
    }
    for (let i = 0; i < 5; i++) {
      const t = (25 + i * 33) * D, [x, y] = hp(t, st(e), 0.13);
      g.set(BLANKET, L.CLOTH, 1).push(x, y, e + d * 0.35, 0, 0, t).ball(0.05, 0.26, 0.3, 8, 5, (n) => 1 + 0.25 * gnoise2(n[1] * 4 + i, n[2] * 4, 3)).pop();
    }
    yield;
  }
}
// Pintura curva sobre a casca: a0..a1 em graus, z0..z1 locais, com a estação de z = 0
export function letreiro(S, name, a0, a1, z0, z1, c, off = -0.006) {
  const [u0, v0, u1, v1] = dRect(name);
  S.dc.set([1, 1, 1], 0).sheet(6, 8, (u, v) => {
    const z = z0 + (z1 - z0) * u;
    return [...hp((a0 + (a1 - a0) * v) * D, c - z, off), z];
  }, { rect: [u1, v0, u0, v1], vira: true, normal: (p) => {
    const l = Math.hypot(p[0], p[1]);
    return [p[0] / l, p[1] / l, 0];
  } });
}

// ---- Bico e cockpit ----
// A malha acompanha as bordas dos vidros. Linhas longitudinais i, como em A; estações j que se inclinam junto com os montantes:
// c = no alto do casco, p = na coluna do para-brisa, b = no peitoril das janelas laterais, d = daí para baixo
const NJ = 13, NE = {
  c: [4.5, 4.0, 3.5, 3.05, 2.75, 2.45, 1.98, 1.50, 1.10, 0.75, 0.45, 0.22, 0.07, 0],
  p: [4.5, 4.0, 3.5, 3.05, 2.74, 2.55, 2.12, 1.72, 1.20, 0.80, 0.47, 0.22, 0.07, 0],
  b: [4.5, 4.0, 3.6, 3.28, 2.62, 2.35, 2.05, 1.78, 1.25, 0.82, 0.47, 0.22, 0.07, 0],
  d: [4.5, 4.0, 3.5, 3.05, 2.65, 2.30, 1.95, 1.60, 1.15, 0.78, 0.46, 0.22, 0.07, 0],
};
const mix = (a, b, t) => a + (b - a) * t;
// Ângulo em que o casco passa pela altura y
const angEm = (y, s) => {
  const [c, u] = casco(s);
  return Math.asin(clamp((y - c) / u, -1, 1));
};
const peitoril = (s) => (s >= 1.78 ? angEm(0.50 + 0.0444 * smooth(3.2, ST.bico, s), s) : mix(16 * D, angEm(0.50, 1.78), s / 1.78));
const coluna = (s) => {
  if (s >= 2.74) return angEm(1.13 + 0.2665 * smooth(2.95, ST.bico, s), s);
  if (s >= 2.55) return mix(58 * D, angEm(1.13, 2.74), (s - 2.55) / 0.19);
  return s >= 1.72 ? mix(50 * D, 58 * D, (s - 1.72) / 0.83) : mix(45 * D, 50 * D, s / 1.72);
};
// Nó da malha: [ângulo, estação]
function noBico(i, j) {
  if (i > 12) {
    const [a, s] = noBico(24 - i, j);
    return [Math.PI - a, s];
  }
  if (i <= 6) return [A[i], NE.d[j]];
  if (i === 12) return [Math.PI / 2, NE.c[j]];
  if (i === 7) return [peitoril(NE.b[j]), NE.b[j]];
  if (i === 8) {
    const s = mix(NE.b[j], NE.p[j], 0.483);
    return [mix(peitoril(s), coluna(s), 0.483), s];
  }
  const k = (i - 9) / 3, s = mix(NE.p[j], NE.c[j], k);
  return [mix(coluna(s), Math.PI / 2, k), s];
}
// Vidros: dois na frente, dois de correr e dois atrás. Faixa i, trecho j
const naFrente = (i, j) => i >= 9 && i <= 14 && j >= 5 && j <= 6, noLado = (i, j) => (i === 7 || i === 8 || i === 15 || i === 16) && j >= 3 && j <= 6, vidraca = (i, j) => naFrente(i, j) || noLado(i, j);

// o.whole: inteiro, com todos os vidros. z = 0 na antepara, crescendo para o nariz. o.luz: painel ligado
export function* bico(S, o = {}) {
  const LN = ST.bico, g = S.g, R = S.r, W = o.whole;
  const P = (i, j, off = 0) => {
    const [a, s] = noBico(i, j), p = hp(a, s, off), z = LN - s;
    if (W) return [p[0], p[1], z];
    // Amassado de quem bateu de frente na areia
    const t = clamp(z / LN), cr = Math.max(0, t * t * 0.20 * (1 + gnoise2(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + t * 5, 5) * 1.3)) * (vidraca(i, j) || vidraca(i - 1, j) ? 0.35 : 1), y = casco(s)[0];
    return [p[0] * (1 - cr), y + (p[1] - y) * (1 - cr), z];
  };
  const nr = (i, j, dir) => {
    const [a, s] = noBico(i, j), e = 0.03, f = 0.05, q0 = hp(a - e, s), q1 = hp(a + e, s), r0 = hp(a, s + f), r1 = hp(a, Math.max(0, s - f)), tx = q1[0] - q0[0], ty = q1[1] - q0[1], ux = r1[0] - r0[0], uy = r1[1] - r0[1], h = f + Math.min(f, s), n = [ty * h, -tx * h, tx * uy - ty * ux], l = (Math.hypot(...n) || 1) * dir;
    return n.map((v) => v / l);
  };
  const malha = (off, dir, q) => {
    const us = q.us ?? 0.938;
    for (let i = q.i0 ?? 0; i < (q.i1 ?? NA); i++) for (let j = 0; j < (q.j1 ?? NJ); j++) {
      if (vidraca(i, j)) continue;
      g.set(q.col(i, j), q.layer ?? L.HULL, q.rough ?? 0.75, q.metal ?? 0.12);
      face(g, ...[[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => {
        const [an, s] = noBico(a, b), z = LN - s, so = q.soot ? 1 - q.soot * Math.exp(-z * 0.9) * (0.5 + vnoise2(an * 2.4, z * 1.1, 9)) : 1;
        return g.v(...P(a, b, off), ...nr(a, b, dir), z * us, an * R0 * us, dir < 0 ? 0.6 : 1, Math.max(0.15, so) * (0.93 + 0.14 * vnoise2(an * 5, z * 0.8, 31)));
      }));
    }
  };
  // Moldura preta em volta dos vidros, como nos jatos novos: segura o olhar e esconde a emenda das chapas
  const preto = (i, j) => i >= 7 && i <= 16 && j >= 3 && j <= 6;
  malha(0, 1, { col: (i, j) => (preto(i, j) ? C.black : skinCol(i)), soot: W ? 0 : 0.35 });
  yield;
  malha(0.09, -1, { col: () => srgb(0x5d675f), layer: L.PLASTIC, rough: 1, metal: 0, us: 0.5, i0: 4, i1: 20, j1: 11 });
  g.set(C.black, L.PAINT, 0.55, 0.3);
  const fio = (l, r = 0.042) => g.tube(l.map(([i, j]) => P(i, j, 0.012)), r, 6, { cap0: true, cap1: true }), J = (i, a, b) => Array.from({ length: b - a + 1 }, (_, k) => [i, a + k]), I = (j, a, b) => Array.from({ length: b - a + 1 }, (_, k) => [a + k, j]);
  fio(J(12, 5, 7), 0.05);
  fio(I(5, 9, 15));
  fio(I(7, 9, 15));
  for (const m of [(i) => i, (i) => 24 - i]) {
    const q = (l) => l.map(([i, j]) => [m(i), j]);
    fio(q(J(9, 3, 7)), 0.05);
    fio(q(J(7, 3, 7)));
    fio(q(I(3, 7, 9)));
    fio(q(I(4, 7, 9)), 0.05);
    fio(q(I(7, 7, 9)));
  }
  for (let i = 7; i <= 16; i++) for (let j = 3; j <= 6; j++) {
    if (!vidraca(i, j) || (!W && R.next() < 0.45)) continue;
    const m = nr(i, j, 1), c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => P(a, b, 0.03));
    S.gl.set(GLASS, 0, 0.05, 0, W ? 0.02 : 0.36);
    for (const q of [1, -1]) face(S.gl, ...c.map((p, k) => S.gl.v(...p, m[0] * q, m[1] * q, m[2] * q, k > 1 ? 1 : 0, k % 3 ? 1 : 0)));
  }
  yield;
  S.camada('miolo');
  yield* cockpit(S, o);
  S.camada();
  // Piso e antepara com vão
  S.g.set(srgb(0x35393c), L.PILE, 1).push(0, FL - 0.03, 1.4).box(3.3, 0.06, 2.8, { bevel: 0.01, us: 2.5 }).pop();
  antepara(S, 0, 0.42);
  if (!W) S.g.set(PANEL.map((v) => v * 0.85), L.SATIN, 0.9).push(-0.41, FL, 0.05, 0, -1.9, 0).push(0.41, 0.98, 0).box(0.80, 1.94, 0.04, { bevel: 0.01, us: 16 }).pop().pop();
  S.push(0, FL - 0.06, 1.7).cb(1.8, 0.06, 1.8, { mat: 'metal' }).pop();
  for (const s of [1, -1]) {
    S.push(s * 1.80, 0.1, 0.85, 0, s * 0.06, 0).cb(0.08, 1.1, 0.9, { mat: 'metal' }).pop();
    S.push(s * 1.50, 0.1, 2.45, 0, s * 0.36, 0).cb(0.08, 1.1, 0.85, { mat: 'metal' }).pop();
  }
  S.push(0, 0.0, 2.78).cb(1.3, 0.62, 0.20, { mat: 'metal' }).pop();
  S.push(0, 1.70, 0.9, 0.10, 0, 0).cb(1.2, 0.07, 1.0, { mat: 'metal' }).pop();
  S.push(0, 1.15, 2.42, 0.72, 0, 0).cb(1.15, 0.05, 0.72, { mat: 'metal', thin: true }).pop();
  const pts = [];
  for (const j of [7, 9, 11, 12]) for (let i = 0; i < NA; i += 3) pts.push(P(i, j));
  S.hull(pts, { mat: 'metal' });
  S.roof(0, FL, 1.3, 1.7, 1.3, 2.4, 0, 0.72, 2.0);
  silhueta(S, [0, 1.8, 2.9, 3.6, 4.3], (a, z) => hp(a, LN - z));
}
// Tudo que os pilotos alcançam: painel, pala, manetes, painel do teto, poltronas, manches e pedais
function* cockpit(S, o) {
  const g = S.g, W = o.whole, dp = -0.13, em = S.em, on = !!o.luz, R = S.r;
  const luz = (hex, x, y, z, w, h, k = 1) => on && em.set(srgb(hex), 0, 1, 0, k).push(x, y, z).box(w, h, 0.003, { bevel: 0 }).pop();
  // Painel principal inclinado e a pala com o piloto automático
  S.set(VINYL, L.PLASTIC, 0.85).bx(0, FL, 2.70, 2.3, 0.76, 0.26, { bevel: 0.04, us: 0.6, solid: false });
  g.push(0, FL + 0.96 + dp, 2.60, -0.24, 0, 0).box(2.36, 0.46, 0.14, { bevel: 0.03 }).pop();
  // Pala em trapézio: acompanha o casco que se fecha para o nariz
  const PA = [[-1.19, 2.46], [1.19, 2.46], [1.04, 2.74], [0.66, 2.99], [-0.66, 2.99], [-1.04, 2.74]];
  S.push(0, FL + 1.235 + dp, 0).noSolid(() => S.prism(PA, -0.022, 0.022, { us: 0.6, bottom: true })).pop();
  g.set(srgb(0x2c2f31), L.PLASTIC, 0.8).push(0, FL + 1.20 + dp, 2.49, -0.1, 0, 0).box(0.86, 0.105, 0.10, { bevel: 0.015 });
  for (let i = 0; i < 6; i++) {
    const x = -0.345 + i * 0.138;
    g.set(C.black, L.PLASTIC, 0.2).push(x, 0.024, -0.052).box(0.088, 0.030, 0.006, { bevel: 0 }).pop();
    g.set(C.metalD, L.RUST, 0.45, 0.7).push(x, -0.022, -0.052, -Math.PI / 2, 0, 0).cyl(0.015, 0.012, 0.028, 10, { cap1: true }).pop();
  }
  g.pop();
  if (on) {
    S.push(0, FL + 1.20 + dp, 2.49, -0.1, 0, 0);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) luz(0xffb347, -0.345 + i * 0.138 + (k - 1) * 0.022, 0.024, -0.0565, 0.013, 0.018, 0.9);
    S.pop();
  }
  // Botões de alerta geral, dos dois lados
  for (const s of [-1, 1]) {
    g.set(C.black, L.PLASTIC, 0.6).push(s * 0.56, FL + 1.195 + dp, 2.455, -0.1, 0, 0).box(0.12, 0.06, 0.05, { bevel: 0.008 }).pop();
  }
  yield;
  g.push(0, FL + 0.95 + dp, 2.527, -0.24, 0, 0);
  for (const x of [-0.92, -0.62, -0.18, 0.18, 0.62, 0.92]) {
    g.set(srgb(0x24282a), L.PLASTIC, 0.6).push(x, 0.02, 0.004).box(0.27, 0.29, 0.02, { bevel: 0.008 }).pop();
    g.set(C.black, L.PLASTIC, 0.16).push(x, 0.02, -0.004).box(0.235, 0.255, 0.014, { bevel: 0 }).pop();
  }
  // Instrumentos de reserva, alavanca do trem e teclas entre as telas
  for (const y of [0.09, -0.03]) g.set(C.cream, L.PLASTIC, 0.5).push(-0.40, y, 0, -Math.PI / 2, 0, 0).cyl(0.046, 0.046, 0.016, 14).pop().set(C.black, L.PLASTIC, 0.2).push(-0.40, y, -0.0115, -Math.PI / 2, 0, 0).cyl(0.036, 0.036, 0.006, 14, { cap1: true }).pop();
  g.set(C.metalD, L.RUST, 0.5, 0.7).push(0.40, 0.05, -0.03).box(0.018, 0.13, 0.05, { bevel: 0.004 }).pop().set(C.cream, L.PLASTIC, 0.5).push(0.40, 0.12, -0.055, 0, 0, Math.PI / 2).push(0, -0.02, 0).cyl(0.03, 0.03, 0.04, 12).pop().pop();
  for (let i = 0; i < 14; i++) g.set(i % 4 ? C.metalD : C.cream, L.PLASTIC, 0.5).push(-1.09 + i * 0.168, -0.165, -0.002).box(0.05, 0.028, 0.016, { bevel: 0 }).pop();
  g.pop();
  yield;
  // Pedestal: manetes, flape, rádios
  S.set(VINYL, L.PLASTIC, 0.8).bx(0, FL, 2.00, 0.44, 0.60, 1.04, { bevel: 0.03 });
  for (const s of [-0.052, 0.052]) g.set(C.metal, L.STEEL, 0.4, 0.8).tube([[s, FL + 0.58, 2.22], [s, FL + 0.76, 2.16]], 0.013, 6).set(srgb(0x1b1d1f), L.PLASTIC, 0.5).push(s, FL + 0.79, 2.15).box(0.055, 0.05, 0.075, { bevel: 0.016 }).pop();
  g.set(C.metal, L.STEEL, 0.4, 0.8).tube([[0.15, FL + 0.58, 2.05], [0.15, FL + 0.69, 2.07]], 0.009, 5).set(C.cream, L.PLASTIC, 0.5).push(0.15, FL + 0.70, 2.07).box(0.05, 0.025, 0.05, { bevel: 0.008 }).pop();
  g.tube([[-0.15, FL + 0.58, 2.05], [-0.15, FL + 0.68, 2.03]], 0.009, 5).push(-0.15, FL + 0.69, 2.03).ball(0.022, 0.018, 0.022, 8, 6).pop();
  for (let i = 0; i < 18; i++) g.set(i % 3 ? C.metalD : C.cream, L.PLASTIC, 0.6).push(-0.165 + (i % 6) * 0.066, FL + 0.606, 1.56 + ((i / 6) | 0) * 0.10).box(0.036, 0.016, 0.042, { bevel: 0 }).pop();
  for (const x of [-0.11, 0.11]) g.set(C.black, L.PLASTIC, 0.2).push(x, FL + 0.604, 1.87).box(0.15, 0.012, 0.045, { bevel: 0 }).pop();
  if (on) for (const x of [-0.11, 0.11]) for (let k = 0; k < 4; k++) em.set(srgb(0xffb347), 0, 1, 0, 0.8).push(x - 0.045 + k * 0.03, FL + 0.6115, 1.87).box(0.014, 0.002, 0.024, { bevel: 0 }).pop();
  // Consoles laterais
  for (const s of [-1, 1]) {
    g.set(VINYL, L.PLASTIC, 0.85).push(s * 1.36, FL + 0.28, 1.35).box(0.34, 0.56, 1.5, { bevel: 0.04, us: 0.7 }).pop();
    g.set(srgb(0x24282a), L.PLASTIC, 0.7).push(s * 1.36, FL + 0.565, 1.60).box(0.24, 0.02, 0.5, { bevel: 0.005 }).pop();
    S.push(s * 1.38, FL + 0.28, 1.35).cb(0.18, 0.28, 0.75, { mat: 'metal' }).pop();
  }
  yield;
  for (const s of [-1, 1]) {
    S.push(s * 0.72, FL, 1.62, 0, s > 0 && !W ? 0.25 : 0, 0);
    g.set(C.metalD, L.RUST, 0.6, 0.6).push(0, 0.18, 0).box(0.42, 0.36, 0.4, { bevel: 0.03 }).pop();
    g.set(srgb(0x3c3a36), L.LEATHER, 1);
    pad(g, [[0.40, -0.22, 0.48, 0.10, 0], [0.42, 0.02, 0.50, 0.14, 0], [0.42, 0.20, 0.49, 0.13, 0.1], [0.38, 0.28, 0.46, 0.07, 0.5]], 10, 3);
    pad(g, [[0.46, -0.24, 0.48, 0.11, 1.45], [0.78, -0.275, 0.50, 0.12, 1.45], [1.08, -0.315, 0.46, 0.10, 1.45], [1.20, -0.33, 0.34, 0.08, 1.45]], 10, 3);
    pad(g, [[1.24, -0.335, 0.28, 0.09, 1.45], [1.42, -0.355, 0.26, 0.09, 1.45]], 8, 3);
    // Cintos de quatro pontas, soltos sobre o encosto
    g.set(C.orange, L.CLOTH, 1);
    for (const q of [-0.09, 0.09]) g.sheet(1, 5, (u, v) => [q + (u - 0.5) * 0.045, 1.16 - v * 0.62, -0.245 + v * 0.055 + Math.sin(v * 5) * 0.006], { vira: true, normal: () => [0, 0.1, 1], rect: [0, 0, 0.2, 1.4] });
    for (const q of [-1, 1]) g.set(VINYL, L.PLASTIC, 0.8).push(q * 0.28, 0.66, -0.02).box(0.05, 0.05, 0.34, { bevel: 0.015 }).pop();
    S.push(0, 0.45, -0.05).cb(0.26, 0.45, 0.3, { mat: 'cloth' }).pop();
    const zy = W ? -0.20 : 0; // manche ao alcance de quem pilota
    if (!o.semManche) manche(g, 0, 0, 0, zy);
    // Pedais
    for (const q of [-0.13, 0.13]) g.set(C.metalD, L.STEEL, 0.6, 0.7).push(q, 0.14, 0.98, -0.6, 0, 0).box(0.10, 0.16, 0.02, { bevel: 0.006 }).pop();
    S.pop();
  }
  yield;
  // Painel do teto: fileiras de teclas, algumas acesas, e os três punhos de incêndio
  S.push(0, 1.30, 1.72, 0.42, 0, 0);
  g.set(srgb(0x2c2f31), L.PLASTIC, 0.8).push(0, 0.03, 0).box(0.66, 0.05, 0.92, { bevel: 0.02 }).pop();
  for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) {
    const x = -0.272 + i * 0.068, z = -0.36 + r * 0.115, k = R.next();
    if (r === 5 && i > 2 && i < 6) continue;
    g.set(k < 0.12 ? C.yellow : k < 0.3 ? C.cream : C.metalD, L.PLASTIC, 0.6).push(x, 0, z).box(k < 0.3 ? 0.030 : 0.020, 0.018, k < 0.3 ? 0.030 : 0.036, { bevel: 0 }).pop();
    if (on && k > 0.62) em.set(srgb(k > 0.9 ? 0x7dffa0 : 0xffc27a), 0, 1, 0, 0.7).push(x, -0.0105, z).box(0.014, 0.003, 0.010, { bevel: 0 }).pop();
  }
  for (const [i, c] of [[-1, C.red], [0, C.red], [1, C.red]]) g.set(c, L.PLASTIC, 0.5).push(i * 0.068, -0.012, 0.215).box(0.052, 0.042, 0.036, { bevel: 0.006 }).pop();
  S.pop();
}
// Coluna e volante de comando, na origem da poltrona. giro: volante; zy: recuo da coluna
export function manche(g, x, y, z, zy = 0, giro = 0) {
  g.push(x, y, z);
  colunaManche(g, zy);
  g.push(0, 0.74, 0.605 + zy, -0.18, 0, giro);
  volante(g);
  g.pop();
  g.pop();
}
export const colunaManche = (g, zy = 0) => g.set(C.black, L.PLASTIC, 0.7).tube([[0, 0.02, 0.80 + zy * 0.4], [0, 0.40, 0.72 + zy * 0.75], [0, 0.72, 0.62 + zy]], 0.026, 8);
// Aro do volante: os punhos ficam em (±0,178, 0,07, 0)
export function volante(g) {
  g.set(C.black, L.PLASTIC, 0.7);
  g.tube([[-0.170, 0.115, -0.01], [-0.182, 0.05, 0], [-0.150, -0.030, 0.005], [-0.06, -0.035, 0.01], [0.06, -0.035, 0.01], [0.150, -0.030, 0.005], [0.182, 0.05, 0], [0.170, 0.115, -0.01]], 0.0175, 8, { cap0: true, cap1: true });
  g.push(0, -0.03, 0.005).box(0.12, 0.07, 0.03, { bevel: 0.01 }).pop();
  g.set(C.red, L.PLASTIC, 0.5).push(-0.176, 0.112, -0.024).ball(0.010, 0.010, 0.008, 8, 5).pop();
}
// ---- Aerofólios ----
// Em lâminas: secções [x, y, z, corda, espessura, giro]; z é o ponto a 30% da corda
export function foil(S, secs, o = {}) {
  const N = o.n ?? 9, prof = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = 1 - Math.cos((t * Math.PI) / 2);
    prof.push([x, 0.62 * Math.sqrt(x) * (1 - x) + 0.2 * (1 - x) * x]);
  }
  const ring = [...prof.map(([x, y]) => [x, y]), ...prof.slice(1, -1).reverse().map(([x, y]) => [x, -y * 0.55])], g = S.g, m = ring.length;
  const pt = (s, q) => {
    const [x, y, z, c, h, tw = 0] = s, X = (q[0] - 0.3) * c, Y = q[1] * h * 2.6, cs = Math.cos(tw), sn = Math.sin(tw);
    return o.up ? [x + Y, y, z - X] : [x, y + Y * cs - X * sn, z - X * cs - Y * sn];
  };
  for (let i = 0; i < m; i++) {
    const a = ring[i], b = ring[(i + 1) % m], flap = i === N - 2 || i === N - 1 || i === N || i === N + 1, bordo = i <= 1 || i >= m - 2;
    // Bordo de ataque em metal nu e superfícies móveis num tom mais escuro
    g.set(bordo ? C.metal : flap ? C.whiteD : o.col || C.white, bordo ? L.STEEL : L.HULL, bordo ? 0.6 : 0.75, bordo ? 0.7 : 0.12);
    const ids = secs.flatMap((s, k) => [a, b].map((q) => {
      const p = pt(s, q), nx0 = -(b[1] - a[1]) * 2.6, ny0 = b[0] - a[0], cx = (a[0] + b[0]) / 2 - 0.35, cy = (a[1] + b[1]) / 2 - 0.05, l = Math.hypot(nx0 * s[4], ny0 * s[3]) || 1;
      let n = [(nx0 * s[4]) / l, (ny0 * s[3]) / l];
      if (n[0] * cx * s[3] + n[1] * cy * s[4] < 0) n = [-n[0], -n[1]];
      const w = o.up ? [n[1], 0, -n[0]] : [0, n[1], -n[0]], e = o.up ? s[1] : s[0];
      return g.v(...p, ...w, e * 0.938, (q[0] + (q[1] < 0 ? 1 : 0)) * s[3] * 0.938, 1, 1 - (o.soot || 0) * Math.exp(-k * 1.2));
    }));
    for (let k = 0; k < secs.length - 1; k++) face(g, ids[k * 2], ids[k * 2 + 1], ids[k * 2 + 3], ids[k * 2 + 2]);
  }
  for (const [s, k] of [[secs[0], -1], [secs[secs.length - 1], 1]]) {
    g.set(k < 0 ? PRIMER.map((v) => v * 0.45) : C.whiteD, L.PAINT, 0.8);
    const e = [secs[1][0] - secs[0][0], secs[1][1] - secs[0][1], secs[1][2] - secs[0][2]], l = Math.hypot(...e), n = e.map((v) => (v / l) * k), c = ring.map((q) => g.v(...pt(s, q), ...n, q[0] * 2, q[1] * 2));
    for (let i = 1; i < m - 1; i++) face(g, c[0], c[i], c[i + 1]);
  }
  for (let k = 0; k < secs.length - 1; k++) S.hull([secs[k], secs[k + 1]].flatMap((s) => [0, 2, 4, N, m - 2, m - 4].map((i) => pt(s, ring[i]))), { mat: 'metal' });
  const F = secs.map((s) => [pt(s, ring[0]), pt(s, ring[4]), pt(s, ring[N])]);
  S.f.set(C.white, L.PAINT, 0.7);
  for (let k = 0; k < F.length - 1; k++) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) for (const q of [1, -1]) {
    const n = o.up ? [q, 0, 0] : [0, q, 0];
    face(S.f, S.f.v(...F[k][i], ...n, 0, 0), S.f.v(...F[k][j], ...n, 0, 0), S.f.v(...F[k + 1][j], ...n, 0, 0), S.f.v(...F[k + 1][i], ...n, 0, 0));
  }
  return { pt, ring };
}
// Asa: e = distância ao eixo do avião. Bordo de ataque, corda, espessura e altura em cada ponto da envergadura
export const ASA = { raiz: 13.2, ponta: 17.05, quebra: 6.4 };
export function asaEm(e) {
  const le = ASA.raiz + (e - R0) * 0.5206, k = (e - ASA.quebra) / (ASA.ponta - ASA.quebra), corda = e <= ASA.quebra ? 19.3 - le : 3.8 - 2.25 * k;
  const esp = e <= ASA.quebra ? 0.145 - 0.025 * ((e - R0) / (ASA.quebra - R0)) : 0.12 - 0.012 * k;
  return { le, corda, h: corda * esp, y: -1.30 + (e - R0) * 0.0892 };
}
// q: lado; de..ate: trecho da envergadura; c: estação de z = 0; o: { winglet, soot, trilhos }
export function asa(S, q, de, ate, c, o = {}) {
  const cortes = [1.4, 2.6, 4.2, 5.75, ASA.quebra, 8.6, 11, 13.4, 15.6, ASA.ponta].filter((e) => e > de + 0.3 && e < ate - 0.3), g = S.g;
  const secs = [de, ...cortes, ate].map((e) => {
    const w = asaEm(e);
    return [q * e, w.y, c - (w.le + w.corda * 0.3), w.corda, w.h, -0.02 + 0.045 * (e / ASA.ponta)];
  });
  foil(S, secs, { soot: o.soot, n: 10 });
  // Trilhos dos flapes
  if (o.trilhos !== false) for (const e of [4.6, 7.6, 10.6]) if (e > de + 0.4 && e < ate - 0.4) {
    const w = asaEm(e);
    g.set(C.white, L.PAINT, 0.6, 0.12).push(q * e, w.y - w.h * 0.28, c - (w.le + w.corda * 0.92)).ball(0.13, 0.17, 0.95, 8, 8).pop();
  }
  if (o.winglet && ate >= ASA.ponta - 0.01) {
    const w = asaEm(ASA.ponta), x = q * ASA.ponta, z = c - (w.le + w.corda * 0.3);
    foil(S, [[x - q * 0.02, w.y - 0.02, z, w.corda, 0.16], [x + q * 0.30, w.y + 0.35, z - 0.28, 1.25, 0.12], [x + q * 0.50, w.y + 1.15, z - 0.85, 0.92, 0.09], [x + q * 0.66, w.y + 2.3, z - 1.65, 0.48, 0.05]], { up: true, n: 6, col: C.orange });
  }
  if (o.aviso !== false && de < 4 && ate > 5) {
    const [u0, v0, u1, v1] = dRect('pise'), w = asaEm(3.6);
    S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => [q * (2.6 + u * 2.4), w.y + w.h * 0.46 + 0.02, c - (w.le + w.corda * 0.62) + (0.5 - v) * 0.36], { rect: q > 0 ? [u0, v0, u1, v1] : [u1, v0, u0, v1], vira: true, normal: () => [0, 1, 0] });
  }
}
// Motor de grande diâmetro: nacele de 2,4 m com lábio polido, ventoinha de pás largas, cone com espiral e escape.
// Eixo z, entrada em +z. o: { fan: false (pás à parte), perdidas: chance de pá quebrada, casca: false (sem o capô) }
export const MOTOR = { e: 5.75, y: -2.12, s: 13.85, r: 1.19 };
export function motor(S, o = {}) {
  const g = S.g;
  g.push(0, 0, 0, Math.PI / 2, 0, 0);
  if (o.casca !== false) {
    g.set(C.white, L.HULL, 0.65, 0.12).lathe([[0.86, -1.72, 0.7], [0.98, -1.30, 0.95], [1.12, -0.70], [1.19, 0.10], [1.185, 0.70], [1.10, 1.45], [0.99, 1.78]], 32, { us: 7, vs: 0.94 });
    g.set(C.metal, L.STEEL, 0.42, 0.95).lathe([[0.99, 1.78], [0.965, 1.84], [0.925, 1.86], [0.885, 1.81], [0.86, 1.60]], 32, { us: 6 });
    g.set(srgb(0x8b9092), L.PLASTIC, 0.8, 0.15).lathe([[0.86, 1.60, 0.9], [0.875, 1.10, 0.6], [0.90, 0.70, 0.45], [0.90, 0.36, 0.3]], 32, { us: 6 });
    // Faixa laranja da companhia e emendas do capô
    g.set(C.orange, L.PAINT, 0.6, 0.1).lathe([[1.1925, 0.02], [1.1945, 0.14], [1.1925, 0.26]], 32, { us: 7 });
    g.set(C.black, L.PLASTIC, 0.9);
    for (const y of [0.62, -0.62]) g.lathe([[y > 0 ? 1.189 : 1.133, y - 0.006], [y > 0 ? 1.191 : 1.135, y], [y > 0 ? 1.189 : 1.133, y + 0.006]], 32);
  }
  g.set(C.black, L.PLASTIC, 1).lathe([[0.90, 0.36, 0.3], [0.24, 0.32, 0.3]], 24);
  if (o.casca === false) nucleo(g, S.r);
  if (o.fan !== false) ventoinha(g, S.r, o.perdidas ?? 0);
  // Escape: bocal do ar frio, núcleo quente e cone
  g.set(C.iron, L.RUST, 0.8, 0.7).lathe([[0.86, -1.72, 0.5], [0.82, -1.50, 0.25], [0.60, -1.30, 0.2]], 28);
  g.set(C.metalD, L.STEEL, 0.75, 0.8).lathe([[0.40, -2.42, 0.5], [0.47, -2.36], [0.55, -2.05], [0.62, -1.30, 0.4]], 26, { us: 4 });
  g.set(C.iron, L.RUST, 0.7, 0.8).lathe([[0.012, -2.98], [0.10, -2.74], [0.22, -2.36], [0.30, -2.0, 0.4]], 18);
  g.pop();
  S.f.set(C.white, L.PAINT, 0.6).tube([[0, 0, -2.3], [0, 0, -1.7], [0, 0, 0.2], [0, 0, 1.8]], [0.5, 0.88, 1.19, 0.98], 9, { cap0: true, cap1: true, capMat: [C.black, L.PLASTIC] });
  if (o.casca !== false) {
    const pts = [];
    for (const [z, r] of [[-1.72, 0.86], [-0.5, 1.13], [0.7, 1.18], [1.82, 0.96]]) for (let i = 0; i < 9; i++) pts.push([Math.cos((i / 9) * TAU) * r, Math.sin((i / 9) * TAU) * r, z]);
    S.hull(pts, { mat: 'metal' });
  }
  S.push(0, 0, -2.2).cb(0.38, 0.38, 0.6, { mat: 'metal' }).pop();
}
// O que o capô esconde: anel de contenção da ventoinha, carcaça em degraus, dutos, chicotes e a caixa de engrenagens
function nucleo(g, R) {
  g.set(srgb(0x6b6f70), L.STEEL, 0.75, 0.6).lathe([[0.93, 0.28, 0.6], [0.95, 0.30], [0.95, 0.62], [0.97, 0.64], [0.97, 0.94], [0.93, 0.96], [0.895, 0.94, 0.5], [0.895, 0.30, 0.3]], 30, { us: 6 });
  g.set(srgb(0x4a443e), L.RUST, 0.85, 0.6).lathe([[0.62, -1.30, 0.6], [0.60, -0.95], [0.66, -0.92], [0.66, -0.84], [0.52, -0.78], [0.47, -0.30], [0.55, -0.26], [0.55, -0.14], [0.44, -0.08], [0.50, 0.30, 0.5]], 26, { us: 5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a);
    g.set(srgb(0x59605f), L.STEEL, 0.7, 0.6).tube([[c * 0.50, 0.24, s * 0.50], [c * 0.90, 0.34, s * 0.90]], 0.035, 5);
  }
  const T = [C.metalD, srgb(0x7a4a2c), srgb(0x3b3632), C.metal];
  for (let i = 0; i < 13; i++) {
    const a0 = R.range(0, TAU), a1 = a0 + R.range(-1.1, 1.1), y0 = R.range(-0.2, 0.25), y1 = R.range(-1.25, -0.7), r = 0.60 + R.range(0, 0.07);
    g.set(T[i % 4], i % 4 === 1 ? L.RUST : L.STEEL, 0.7, 0.6).tube(Array.from({ length: 7 }, (_, k) => {
      const t = k / 6, a = a0 + (a1 - a0) * t * t * (3 - 2 * t), q = r + (k === 0 || k === 6 ? -0.08 : 0.02 * Math.sin(k * 2 + i));
      return [Math.cos(a) * q, y0 + (y1 - y0) * t, Math.sin(a) * q];
    }), i < 4 ? 0.036 : 0.016, 5);
  }
  g.set(srgb(0x55524c), L.RUST, 0.8, 0.5).push(0, -0.38, 0.64).box(0.62, 0.52, 0.22, { bevel: 0.04 }).pop().push(0.34, -0.22, 0.56, 0, 0.5, 0).box(0.24, 0.30, 0.20, { bevel: 0.03 }).pop();
}
// Pás e cone da ventoinha, no eixo y (o motor já foi deitado). Separadas para poderem girar
export function ventoinha(g, R, perdidas = 0) {
  g.set(C.iron, L.STEEL, 0.6, 0.6).lathe([[0.28, 0.40, 0.5], [0.285, 0.62], [0.24, 0.86], [0.15, 1.10], [0.05, 1.25], [0.004, 1.28]], 18, { us: 2 });
  // Espiral branca: mostra de longe que a ventoinha está girando
  const P = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, r = 0.02 + 0.24 * t, a = t * TAU * 1.25;
    P.push([Math.cos(a) * r, 1.285 - (r / 0.285) ** 1.6 * 0.60 + 0.006, Math.sin(a) * r]);
  }
  g.set(C.white, L.PAINT, 0.6).tube(P, (t) => 0.006 + 0.022 * t, 4, { flat: 0.5 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, br = R && R.next() < perdidas ? R.range(0.3, 0.7) : 1;
    g.set(C.metal, L.STEEL, 0.55, 0.85).push(0, 0.60, 0, 0, a, 0).sheet(3, 5, (u, v) => {
      // Torção da raiz para a ponta e leve curvatura para trás
      const r = 0.27 + (0.885 - 0.27) * v * br, th = 0.55 + 0.62 * v, ch = 0.25 + 0.13 * Math.sin(v * 2.4), q = (u - 0.5) * ch, sw = 0.09 * v * v - 0.05 * v;
      return [r, q * Math.cos(th) + 0.03 * Math.sin(u * 3.14) * 0.4, q * Math.sin(th) + sw];
    }, { two: true, rect: [0, 0, 0.3, 0.7] }).pop();
  }
}
// Pilone que prende o motor à asa. Origem na estação c, lado q
export function pilone(S, q, c) {
  const w = asaEm(MOTOR.e), g = S.g, x = q * MOTOR.e, P = [[1.45, MOTOR.y + 1.13], [-0.4, MOTOR.y + 1.14], [-1.9, MOTOR.y + 0.72], [-3.2, w.y - 0.16], [-1.0, w.y - 0.02], [0.2, w.y - 0.10]].map(([z, y]) => [c - MOTOR.s + z, y]);
  g.set(C.white, L.HULL, 0.7, 0.12).push(x, 0, 0, 0, -Math.PI / 2, 0);
  extrude(g, P, -0.13, 0.13, 0.9);
  g.pop();
}
// ---- Cauda ----
// Cone, deriva e estabilizadores. z = 0 na antepara de trás (estação ST.fim), crescendo para o nariz
export function cauda(S, o = {}) {
  const c = ST.fim, LT = TOTAL - ST.fim, g = S.g, Z = Array.from({ length: 11 }, (_, i) => -LT + (LT * i) / 10), P = (a, z) => hp(a, c - z);
  skin(S, { Z, P, col: skinCol, soot: 0 });
  g.set(C.metalD, L.RUST, 0.6, 0.6).push(0, 1.15, -LT + 0.02).ball(0.25, 0.27, 0.12, 12, 6).pop();
  silhueta(S, [-LT, -LT * 0.5, 0], P);
  S.hull([-LT, -LT * 0.5, 0].flatMap((z) => Array.from({ length: 8 }, (_, i) => [...P((i / 8) * TAU, z), z])), { mat: 'metal' });
  // Deriva de quase 6 m e o filete na base
  const alt = o.deriva ?? 1, D0 = (y) => {
    const t = (y - 1.55) / 6.15;
    return [0, y, 1.55 - 0.3 * 5.9 - t * 6.15 * 0.80 - t * 0.3 * -3.9 - 0.0, 5.9 - 3.9 * t, 0.62 - 0.38 * t];
  }, ys = [1.45, 3.0, 4.9, 6.6, 7.7].filter((y) => y <= 1.45 + 6.25 * alt + 0.01);
  foil(S, ys.map(D0), { up: true, n: 9, col: C.teal });
  for (const q of [1, -1]) {
    const f = o.estab?.[q > 0 ? 0 : 1] ?? 1, E = (e) => {
      const t = (e - 0.7) / 5.5, cd = 3.5 - 2.2 * t;
      return [q * e, 0.98 + (e - 0.7) * 0.105, -2.0 - (e - 0.7) * 0.62 - cd * 0.3, cd, cd * 0.105];
    };
    if (f > 0) foil(S, [0.45, 1.8, 3.6, 5.2, 6.2].filter((e) => e <= 6.2 * f + 0.01).map(E), { n: 7 });
  }
  // Logotipo na deriva
  const [u0, v0, u1, v1] = dRect('logo');
  if (alt > 0.8) for (const q of [1, -1]) S.dc.set([1, 1, 1], 0).sheet(1, 1, (u, v) => {
    const y = 6.6 - v * 3.0, s = D0(y);
    return [q * (s[4] * 0.5 + 0.03), y, s[2] - s[3] * 0.16 + (u - 0.5) * 2.7];
  }, { rect: q > 0 ? [u1, v0, u0, v1] : [u0, v0, u1, v1], vira: true, normal: () => [q, 0, 0] });
  letreiro(S, 'matricula', 52, 32, -3.0, -1.0, c);
  letreiro(S, 'matricula', 128, 148, -1.0, -3.0, c);
}
// Trem de pouso: par de rodas com amortecedor. grande: principal (pneu de 1,17 m); senão, o do nariz (0,76 m)
export function trem(S, grande = true) {
  const g = S.g, r = grande ? 0.585 : 0.38, w = grande ? 0.42 : 0.22, h = grande ? 2.6 : 1.7, t = grande ? 0.13 : 0.075;
  g.set(C.metal, L.STEEL, 0.5, 0.75).tube([[0, r, 0], [0, h * 0.62, 0]], t * 0.68, 12, { cap0: true });
  g.set(C.white, L.PAINT, 0.6, 0.2).tube([[0, h * 0.42, 0], [0, h, 0]], t, 14, { cap0: true, cap1: true });
  g.set(C.metalD, L.RUST, 0.6, 0.7).tube([[0, h * 0.42, t], [0, h * 0.30, t + 0.24], [0, r + 0.05, t * 0.6]], t * 0.32, 6).tube([[0, h * 0.9, 0], [0, h * 0.55, -0.9]], t * 0.42, 8, { cap0: true, cap1: true });
  g.tube([[-w * 1.05, r, 0], [w * 1.05, r, 0]], t * 0.6, 10, { cap0: true, cap1: true });
  for (const q of [-1, 1]) {
    g.push(q * w * 0.95, r, 0, 0, 0, Math.PI / 2).push(0, -w / 2, 0);
    g.set(C.rubber, L.PLASTIC, 1).lathe([[r * 0.55, 0.02], [r * 0.86, 0.0], [r * 0.97, 0.05], [r, w * 0.3], [r, w * 0.7], [r * 0.97, w - 0.05], [r * 0.86, w], [r * 0.55, w - 0.02]], 24, { us: 6 });
    g.set(C.black, L.PLASTIC, 1);
    for (const y of [0.32, 0.5, 0.68]) g.lathe([[r * 0.992, w * y - 0.008], [r * 1.003, w * y], [r * 0.992, w * y + 0.008]].reverse(), 24);
    g.set(C.metal, L.STEEL, 0.6, 0.7).lathe([[0.02, 0.07], [r * 0.25, 0.05], [r * 0.42, 0.10], [r * 0.55, 0.02]].reverse(), 18).lathe([[r * 0.55, w - 0.02], [r * 0.42, w - 0.10], [r * 0.25, w - 0.05], [0.02, w - 0.07]], 18);
    g.pop().pop();
    S.push(q * w * 0.95, r, 0, 0, 0, Math.PI / 2).push(0, -w / 2, 0).cc(r, w, { mat: 'rubber' }).pop().pop();
  }
  S.push(0, h * 0.6, 0).cb(t, h * 0.4, t, { mat: 'metal' }).pop();
}

// Mala modelada; também usada como bagagem solta
export function suitcase(g, w, h, d, col, o = {}) {
  g.set(col, o.layer ?? L.PLASTIC, 0.7).push(0, h / 2, 0).box(w, h, d, { bevel: 0.035, us: 1 });
  g.set(col.map((v) => v * 0.6), L.PLASTIC, 0.8);
  for (let i = -2; i <= 2; i++) if (!o.soft) g.push((i * w) / 5.6, 0, 0).box(0.02, h + 0.012, d + 0.012, { bevel: 0.006 }).pop();
  g.set(C.metalD, L.RUST, 0.4, 0.9);
  g.pop();
  g.set(C.black, L.PLASTIC, 0.6).tube([[-0.09, h * 0.5, d / 2], [-0.08, h * 0.5, d / 2 + 0.04], [0.08, h * 0.5, d / 2 + 0.04], [0.09, h * 0.5, d / 2]], 0.011, 6);
}
