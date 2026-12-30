// Interior do avião: parede em painéis moldados com janela funda, rodapé com grelha, bagageiros curvos com luz embutida, teto em
// abóbada, painel de serviço com luzes e saídas de ar, poltronas estofadas, divisórias, copa e sanitário.
// As mesmas peças servem à abertura (cabine inteira) e aos destroços (versão leve e gasta).
// Perfis [x, y] são desenhados para o lado esquerdo (x > 0) e espelhados por s = ±1.
import { C, L, TAU, srgb, vnoise2 } from './kit.js';
import { xf } from '../../utils/geo.js';
import { dRect, dCell } from './decals.js';
import { D, R0, LIN, FL, WP, WA, EXITS, PANEL, PANEL2, VINYL, RODAPE, CARPET, SEAT, SEAT2, COURO, clamp, smooth, curva, casco, hp, face, extrude, rr, pad } from './airliner-base.js';

const LISO = L.SATIN, UM = [1, 1, 1], GRAO = 21; // repetições por metro do grão miúdo do forro
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a, b, s = 1) => { // produto vetorial de comprimento 1
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = (Math.hypot(x, y, z) || 1) * s;
  return [x / l, y / l, z / l];
};
const giz = (c, k) => c.map((v) => v * k);

// ---- Ferramentas ----
// Malha sobre uma grade de pontos P[k][i]; a normal sai dos vizinhos. s: lado que se vê; o.fecha: a última coluna emenda na primeira
export function grade(g, P, s = 1, o = {}) {
  const m = P.length, n = P[0].length, w = o.fecha ? n + 1 : n, base = g.count, us = o.us ?? GRAO;
  for (let k = 0; k < m; k++) for (let i = 0; i < w; i++) {
    const j = i % n, p = P[k][j], a = P[k][o.fecha ? (j + n - 1) % n : Math.max(0, j - 1)], b = P[k][o.fecha ? (j + 1) % n : Math.min(n - 1, j + 1)];
    const N = o.n?.(k, j, p) || unit(sub(b, a), sub(P[Math.min(m - 1, k + 1)][j], P[Math.max(0, k - 1)][j]), s), uv = o.uv ? o.uv(p, k, i) : [p[2] * us, p[1] * us];
    g.v(p[0], p[1], p[2], N[0], N[1], N[2], uv[0], uv[1], o.ao ? o.ao(k, j, p) : 1, o.tint ? o.tint(k, j, p) : 1);
  }
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < w - 1; i++) {
    const a = base + k * w + i;
    if (s > 0) g.quad(a, a + 1, a + w + 1, a + w);
    else g.quad(a, a + w, a + w + 1, a + 1);
  }
}
// Superfície dada por uma função e amostrada só onde interessa. A normal vem da própria função: pedaços de materiais diferentes
// se encostam sem risco na luz
export function manta(g, A1, B1, f, s = 1, o = {}) {
  const e = o.e ?? 0.004, d = s * Math.sign(B1[B1.length - 1] - B1[0]) * Math.sign(A1[A1.length - 1] - A1[0]); // listas em ordem decrescente viram a face
  grade(g, B1.map((b) => A1.map((a) => f(a, b))), s, { ...o, n: (k, i) => unit(sub(f(A1[i] + e, B1[k]), f(A1[i] - e, B1[k])), sub(f(A1[i], B1[k] + e), f(A1[i], B1[k] - e)), d) });
}
// Perfil aberto puxado de z0 a z1, com a face virada para dentro da cabine quando desenhado da janela para o corredor por baixo.
// o.vivo: cantos vivos, uma face por trecho
export function perfil(g, P, z0, z1, s = 1, o = {}) {
  const us = o.us ?? GRAO, len = [0], Q = P.map(([x, y]) => [x * s, y]);
  for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const um = (a, b) => grade(g, Q.slice(a, b + 1).map(([x, y]) => [[x, y, z0], [x, y, z1]]), s, { uv: (p, k) => [p[2] * us, len[a + k] * us], ao: o.ao && ((k) => o.ao(a + k)), tint: o.tint && ((k, i) => o.tint(a + k, i)) });
  if (o.vivo) for (let i = 0; i < P.length - 1; i++) um(i, i + 1);
  else um(0, P.length - 1);
}
// Placa de cantos redondos virada para +z. prof: voltas [recuo, altura] de fora para dentro; a última é fechada por um tampo
export function placa(g, w, h, r, prof, o = {}) {
  const n = o.n ?? 2, us = o.us ?? GRAO, m = 4 * (n + 1), dir = Array.from({ length: m }, (_, i) => {
    const q = (i / (n + 1)) | 0, a = (q + (i % (n + 1)) / n) * (Math.PI / 2);
    return [Math.cos(a), Math.sin(a), q === 0 || q === 3 ? 1 : -1, q < 2 ? 1 : -1];
  });
  const at = ([e, z], [c, k, sx, sy]) => {
    const R = Math.max(r - e, 0.0004);
    return [sx * (w / 2 - e - R) + c * R, sy * (h / 2 - e - R) + k * R, z];
  };
  const seg = prof.slice(1).map((p, i) => {
    const a = p[1] - prof[i][1], b = p[0] - prof[i][0], l = Math.hypot(a, b) || 1;
    return [a / l, b / l];
  });
  grade(g, prof.map((p) => dir.map((d) => at(p, d))), 1, {
    fecha: true, uv: (p) => [p[0] * us, p[1] * us], ao: o.ao && ((k) => o.ao(k)), n: (k, i) => {
      const a = seg[Math.max(0, k - 1)], b = seg[Math.min(seg.length - 1, k)], e = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(e, z) || 1;
      return [(dir[i][0] * e) / l, (dir[i][1] * e) / l, z / l];
    },
  });
  if (o.aberta) return;
  const p = prof[prof.length - 1], c = dir.map((d) => at(p, d)), ids = c.map((q) => g.v(q[0], q[1], q[2], 0, 0, 1, q[0] * us, q[1] * us, o.aoTampo ?? 1));
  for (let i = 1; i < m - 1; i++) g.tri(ids[0], ids[i], ids[i + 1]);
}
// Emenda entre painéis: fresta escura com as duas beiradas arredondadas, poucos décimos de milímetro acima do painel.
// P: caminho [x, y]; N: normais para dentro da cabine
export function emenda(g, P, N, z, cor, s = 1, w = 0.0075) {
  for (const [a, b, q] of [[-w, -0.0028, 0.75], [-0.0028, 0.0028, 0], [0.0028, w, -0.75]]) {
    g.set(q ? cor : giz(cor, 0.30), LISO, 1);
    grade(g, P.map(([x, y], k) => [[(x + N[k][0] * 0.0007) * s, y + N[k][1] * 0.0007, z + a], [(x + N[k][0] * 0.0007) * s, y + N[k][1] * 0.0007, z + b]]), s, {
      n: (k) => {
        const l = Math.hypot(1, q);
        return [(N[k][0] * s) / l, N[k][1] / l, q / l];
      }, ao: () => (q ? 0.85 : 0.55),
    });
  }
}
const decal = (S, k, f, n, o = {}) => {
  const [u0, v0, u1, v1] = Array.isArray(k) ? k : dRect(k);
  S.dc.set(o.cor || UM, 0, 1, 0, o.brilho || 0).sheet(1, 1, f, { rect: [u0, v0, u1, v1], normal: () => n, vira: true });
};

// ---- Parede ----
// Ponto da parede na altura y (metros acima do eixo do casco) da estação st, com recuo off
const paredeY = (y, st, off = LIN) => {
  const [c, u, b, w] = casco(st), q = clamp((y - c) / (y >= c ? u - off : b - off), -1, 1);
  return [Math.sqrt(1 - q * q) * (w - off), y];
};
const HB = WP / 2, HV2 = 0.30, CANTO = Math.atan2(HV2, HB) / D, TOPO = 30.5 * D, RODA = -0.300;
const volta = (l) => {
  const w = l.map((d) => d * D);
  return [0, 1, 2, 3].flatMap((q) => (q % 2 ? w.map((t) => (Math.PI / 2) * (q + 1) - t).reverse() : w.map((t) => (Math.PI / 2) * q + t))).filter((t, i, a) => i === 0 || Math.abs(t - a[i - 1]) > 0.01);
};
const T_LEVE = volta([0, 24, CANTO, 70]), T_MEIO = volta([0, 7, 18, 32, CANTO, 64, 78]), T_FINO = volta([0, 1.6, 4, 7.5, 12, 18, 25, 33, 41, CANTO, 56, 63, 70, 76, 81, 85, 88]);
// Voltas em torno da janela: [meia largura, meia altura, recuo, oclusão]. Vêm do painel liso, sobem num lábio e descem em funil até o vidro
const V_FINO = [[0.180, 0.241, LIN, 1], [0.174, 0.234, LIN + 0.0030, 1], [0.166, 0.225, LIN + 0.0046, 1], [0.156, 0.214, LIN + 0.0020, 1], [0.146, 0.202, LIN - 0.0090, 0.97], [0.133, 0.187, LIN - 0.0270, 0.92], [0.119, 0.171, LIN - 0.0480, 0.85], [0.109, 0.159, LIN - 0.0600, 0.78], [0.1035, 0.1530, LIN - 0.0645, 0.70]];
const V_MEIO = [0, 2, 3, 5, 6, 8].map((i) => V_FINO[i]), V_LEVE = [0, 3, 5, 8].map((i) => V_FINO[i]);
const BORRACHA = [[0.1035, 0.1530, LIN - 0.0650, 0.6], [0.0995, 0.1488, LIN - 0.0668, 0.55], [0.0985, 0.1478, LIN - 0.0690, 0.4], [0.1140, 0.1630, LIN - 0.0760, 0.2]];
// Um vão da parede, do rodapé à barriga do bagageiro. o: { janela, nivel: 0 leve, 1 médio, 2 de perto, cortina, cor }
export function vao(S, s, z, st, o = {}) {
  const g = S.g, cor = o.cor || PANEL, N = o.nivel ?? 1, h = o.meia ?? HB, pt = (u, a, off) => {
    const p = hp(a, st - u, off);
    return [s * p[0], p[1], z + u];
  }, dentro = (p) => {
    const l = Math.hypot(p[0], p[1]);
    return [-p[0] / l, -p[1] / l, 0];
  }, a0 = WA - HV2 / R0, a1 = WA + HV2 / R0, yb = Math.sin(a0) * (R0 - LIN), tint = o.tinta && ((k, i, p) => o.tinta(p));
  // Faixas acima e abaixo da janela
  g.set(cor, LISO, 1);
  const faixaA = (as) => grade(g, as.map((a) => [pt(-h, a, LIN), pt(h, a, LIN)]), s, { n: (k, i, p) => dentro(p), ao: (k) => (as[k] > 0.40 ? 0.80 : 1), tint });
  if (o.janela === false) faixaA([a0, 4 * D, 8 * D, 12 * D, 16 * D, a1]);
  faixaA([a1, 22.8 * D, 26.6 * D, TOPO]);
  grade(g, [RODA, -0.18, -0.065, yb].map((y) => [-h, h].map((u) => {
    const p = paredeY(y, st - u);
    return [s * p[0], p[1], z + u];
  })), s, { n: (k, i, p) => dentro(p), ao: (k) => (k === 0 ? 0.86 : 1), tint });
  if (o.janela === false) return;
  // A janela: painel que se dobra para dentro da parede até o vidro
  const T = [T_LEVE, T_MEIO, T_FINO][N], viva = (t) => {
    const c = Math.cos(t), q = Math.sin(t), k = 1 / Math.max(Math.abs(c) / h, Math.abs(q) / HV2);
    return [c * k, q * k];
  }, volt = ([hx, hy, off]) => T.map((t) => {
    const [u, v] = rr(t, hx, hy);
    return pt(u, WA + v / R0, off);
  }), W = [V_LEVE, V_MEIO, V_FINO][N], borda = T.map((t) => {
    const [u, v] = viva(t);
    return pt(u, WA + v / R0, LIN);
  });
  grade(g, [borda, ...W.map(volt)], s, { fecha: true, n: (k, i, p) => (k < 2 ? dentro(p) : null), ao: (k) => (k ? W[k - 1][3] : 1), tint });
  g.set(VINYL, L.PLASTIC, 1.1);
  grade(g, (N ? BORRACHA : [BORRACHA[0], BORRACHA[2], BORRACHA[3]]).map(volt), s, { fecha: true, ao: (k) => [0.6, 0.5, 0.35, 0.2][k] });
  if (N === 2) {
    // Furo de respiro da vidraça do meio e o puxador da cortina recolhida
    g.set(C.black, L.PLASTIC, 0.8);
    const f = pt(0, WA - 0.128 / R0, LIN - 0.0700), n = dentro(f), c = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * TAU, p = pt(Math.cos(a) * 0.0016 * s, WA + (-0.128 + Math.sin(a) * 0.0016) / R0, LIN - 0.0700);
      return g.v(...p, ...n, 0, 0);
    });
    for (let i = 1; i < 9; i++) face(g, c[0], c[i], c[i + 1]);
  }
  cortina(S, s, pt, N, o.cortina || 0);
}
// Cortina rígida que desce por dentro da moldura; k: quanto da janela ela tapa. Recolhida, só o puxador aparece
function cortina(S, s, pt, N, k) {
  if (!N && !k) return;
  const g = S.g, v1 = 0.152 - 0.300 * k, hx = (v) => 0.1025 * (1 - Math.max(0, (Math.abs(v) - 0.105) / 0.048) ** 3 * 0.34), off = LIN - 0.0560, cor = giz(PANEL, 0.93);
  if (k) {
    const n = Math.max(2, Math.round(k * 10)) * (N === 2 ? 2 : 1), V = Array.from({ length: n + 1 }, (_, i) => v1 + (0.153 - v1) * (i / n));
    g.set(cor, LISO, 0.9);
    grade(g, V.map((v) => [-1, 0, 1].map((u) => pt(u * hx(v), WA + v / R0, off))), s, { ao: (i) => (i === n ? 0.6 : 0.92) });
    // Frisos horizontais da folha
    if (N) for (let i = 1; i < 7 * k; i++) grade(g, [-0.0016, 0, 0.0016].map((d) => [-1, 1].map((u) => pt(u * (hx(v1 + i * 0.043) - 0.006), WA + (v1 + i * 0.043 + d) / R0, off + (d ? 0.0002 : 0.0011)))), s, { ao: () => 0.9 });
  }
  g.set(giz(PANEL2, 0.9), LISO, 0.8);
  const v = v1 + 0.004, w = hx(v) - 0.002;
  grade(g, [[-0.008, 0.0002], [-0.0075, 0.0045], [-0.003, 0.0085], [0.002, 0.0080], [0.006, 0.0040], [0.0075, 0.0002]].map(([d, e]) => [-1, -0.35, -0.22, 0.22, 0.35, 1].map((u) => pt(u * w, WA + (v + d) / R0, off + e * (Math.abs(u) < 0.3 ? 1.5 : 1)))), s);
}
// Alturas em que a beirada de um vão dobra: a emenda usa as mesmas, senão a fresta afundaria no painel
const DOBRAS = [T_LEVE, T_MEIO, T_FINO].map((T) => {
  const al = T.filter((t) => t < Math.PI / 2 && t <= CANTO * D + 1e-6).map((t) => (Math.tan(t) * HB) / R0), as = [...al.slice(1).reverse().map((v) => WA - v), ...al.map((v) => WA + v), 22.8 * D, 26.6 * D, TOPO];
  return [RODA, -0.18, -0.065, ...as.map((a) => Math.sin(a) * (R0 - LIN))];
});
// Emenda vertical de cima a baixo da parede. nivel: o do vão mais detalhado ao lado
export function emendaParede(S, s, z, st, nivel = 1) {
  const P = DOBRAS[nivel].map((y) => paredeY(y, st));
  emenda(S.g, P, P.map((p) => {
    const l = Math.hypot(...p);
    return [-p[0] / l, -p[1] / l];
  }), z, PANEL, s);
}
// Rodapé: friso, painel mais escuro, grelha de retorno do ar e barra junto ao piso. De za a zb, em trechos curtos porque a barriga
// do avião sobe perto do rabo
export function rodape(S, s, za, zb, zs, o = {}) {
  const g = S.g, n = Math.max(1, Math.round((zb - za) / (WP * 2))), at = (y, off, z) => {
    const p = paredeY(y, zs(0) - z, off);
    return [s * p[0], p[1], z];
  }, tint = o.tinta && ((k, i, p) => o.tinta(p)), tira = (Q, a, b, cor, camada, rough, k = {}) => {
    g.set(cor, camada, rough, k.metal || 0);
    grade(g, Q.map(([y, off]) => [at(y, off, a), at(y, off, b)]), s, { tint, ...k });
  };
  for (let i = 0; i < n; i++) {
    const a = za + ((zb - za) * i) / n, b = za + ((zb - za) * (i + 1)) / n;
    tira([[-0.330, LIN - 0.002], [-0.326, LIN + 0.009], [-0.314, LIN + 0.0125], [-0.302, LIN + 0.009], [-0.298, LIN - 0.001]], a, b, PANEL2, o.leve ? LISO : L.BRUSHED, 0.8, { metal: o.leve ? 0 : 0.6 });
    tira([[-0.425, LIN - 0.004], [-0.328, LIN - 0.004]], a, b, RODAPE, LISO, 1, { ao: (k) => (k ? 0.8 : 0.9) });
    // Grelha: lâminas inclinadas com a sombra por baixo
    const m = o.leve ? 3 : 5, h = 0.152 / m, a2 = a + 0.030, b2 = b - 0.030;
    tira([[-0.600, LIN - 0.018], [-0.415, LIN - 0.018]], a2, b2, C.black, L.PLASTIC, 1, { ao: () => 0.3 });
    for (let j = 0; j < m; j++) {
      const y = -0.578 + j * h;
      tira([[y + h * 0.12, LIN + 0.001], [y + h * 0.88, LIN - 0.013]], a2, b2, RODAPE, LISO, 0.9, { ao: (k) => (k ? 0.45 : 0.95) });
    }
    for (const [p, q] of [[a, a2], [b2, b]]) tira([[-0.580, LIN - 0.004], [-0.425, LIN - 0.004]], p, q, RODAPE, LISO, 1);
    tira([[FL, LIN + 0.004], [-0.590, LIN + 0.004], [-0.580, LIN - 0.004]], a, b, VINYL, L.PLASTIC, 1.2, { ao: (k) => [0.45, 0.8, 0.8][k] });
  }
}

// Reveste as duas paredes de ponta a ponta: um vão por janela, painéis lisos entre eles e as portas, rodapé e emendas.
// q: { wins, doors, za, zb, zs, nivel, sujo, falta(lado, a, b), buracos(lado) -> [[a, b]], fino(k, lado), cortina(k, lado), semLado(porta, lado), vigia }
export function* forro(S, q) {
  const { wins, doors, za, zb, zs, nivel, falta } = q, leve = nivel === 0, cor = q.sujo ? giz(PANEL, 0.90) : PANEL;
  // Nos destroços: fuligem perto do rasgo e manchas de umidade escorridas
  const tinta = q.sujo && ((p) => {
    const w = Math.min(p[2] - za, zb - p[2]);
    return (0.84 + 0.16 * vnoise2(p[2] * 1.7, p[1] * 1.1 + Math.sign(p[0]) * 9, 5)) * (1 - 0.55 * Math.exp(-Math.max(0, w) * 1.4) * (0.4 + vnoise2(p[2] * 2.1, p[1] * 2.6, 11)));
  });
  for (const s of [1, -1]) {
    const cheio = [...doors.map((d) => [d.z - 0.434, d.z + 0.434]), ...q.buracos(s)], V = wins.filter((w) => w.z - HB > za - 0.02 && w.z + HB < zb + 0.02 && !falta(s, w.z - HB, w.z + HB) && !doors.some((d) => Math.abs(d.z - w.z) < 0.434 + HB)).sort((a, b) => a.z - b.z);
    let n = 0;
    for (const w of V) {
      const f = q.fino?.(w.k, s);
      vao(S, s, w.z, w.st, { nivel: f ? 2 : nivel, cortina: q.cortina?.(w.k, s) || 0, cor, tinta });
      if (w.k % 2 === 0 && V.some((o) => o.k === w.k + 1)) emendaParede(S, s, w.z - HB, w.st + HB, f || q.fino?.(w.k + 1, s) ? 2 : nivel);
      if (EXITS.includes(w.k)) saidaAsa(S, s, w.z, w.st);
      if (++n % 5 === 0) yield;
    }
    // Trechos livres entre o que já está coberto
    const livres = (Q) => {
      const R = [];
      let p = za;
      for (const [a, b] of [...Q.sort((a, b) => a[0] - b[0]), [zb, zb]]) {
        if (a - p > 0.012) R.push([p, a]);
        p = Math.max(p, b);
      }
      return R;
    };
    for (const [a, b] of livres([...cheio, ...V.map((w) => [w.z - HB, w.z + HB])])) {
      const m = Math.max(1, Math.round((b - a) / 0.9));
      for (let i = 0; i < m; i++) {
        const z = a + ((b - a) * (i + 0.5)) / m;
        vao(S, s, z, zs(z), { janela: false, meia: (b - a) / m / 2, cor, tinta });
        if (i) emendaParede(S, s, a + ((b - a) * i) / m, zs(a + ((b - a) * i) / m), 2);
      }
    }
    for (const [a, b] of livres(cheio)) rodape(S, s, a, b, zs, { leve, tinta });
    for (const d of doors) if (!q.semLado(d, s)) portaDentro(S, s, d.z, d.st, { vigia: q.vigia });
    yield;
  }
}
// Saída de emergência sobre a asa: contorno do painel removível e a alavanca com a tampa vermelha em cima
function saidaAsa(S, s, z, st) {
  const g = S.g, at = (y, u, off) => {
    const p = paredeY(y, st - u, off);
    return [s * p[0], p[1], z + u];
  }, Y = [-0.29, -0.08, 0.15, 0.38, 0.60, 0.78, 0.90], nd = (k, i, p) => {
    const l = Math.hypot(p[0], p[1]);
    return [-p[0] / l, -p[1] / l, 0];
  };
  g.set(C.black, LISO, 1);
  for (const u of [-0.253, 0.253]) grade(g, Y.map((y) => [at(y, u - 0.0045, LIN + 0.0012), at(y, u + 0.0045, LIN + 0.0012)]), s, { n: nd, ao: () => 0.35 });
  for (const y of [-0.29, 0.90]) grade(g, [y - 0.004, y + 0.004].map((q) => [at(q, -0.253, LIN + 0.0012), at(q, 0.253, LIN + 0.0012)]), s, { n: nd, ao: () => 0.35 });
  const p = at(0.800, 0, LIN + 0.001), a = Math.asin(clamp(0.800 / (R0 - LIN), -1, 1));
  g.push(...p, a, -s * (Math.PI / 2), 0);
  g.set(giz(PANEL2, 0.95), LISO, 0.8);
  placa(g, 0.200, 0.074, 0.014, [[0, -0.002], [0.0015, 0.0050], [0.0060, 0.0060], [0.0085, 0.0020]], { n: 3, aberta: true });
  g.set(srgb(0xb03024), L.PLASTIC, 0.7);
  placa(g, 0.183, 0.057, 0.008, [[0, 0.0010], [0.001, 0.0065], [0.0035, 0.0080]], { n: 3 });
  g.pop();
  S.push(...p, a, -s * (Math.PI / 2), 0);
  decal(S, 'puxe', (u, v) => [(u - 0.5) * 0.150, (0.5 - v) * 0.042, 0.0086], [0, 0, 1]);
  S.pop();
}

// ---- Piso ----
// Carpete de f0 a f1; passadeira do corredor, canaletas da faixa luminosa e tampas dos trilhos de c0 a c1. o.aceso: faixas que
// guardam luz (nos destroços; na abertura elas são peças à parte)
export function piso(S, f0, f1, c0, c1, o = {}) {
  const g = S.g, fz = (f0 + f1) / 2, cz = (c0 + c1) / 2, cl = c1 - c0;
  g.set(CARPET, L.PILE, 1).push(0, FL - 0.03, fz).box(3.58, 0.06, f1 - f0, { bevel: 0.01, us: 2.5 }).pop();
  if (cl < 0.2) return;
  // Passadeira: mais gasta no meio, com friso nas beiradas
  const n = Math.max(2, Math.round(cl / 0.7));
  g.set(giz(CARPET, 1.45), L.PILE, 1).sheet(4, n, (u, v) => [(u - 0.5) * 0.52, FL + 0.0045, c1 - v * cl], { rect: [0, 0, 0.52 * 2.5, cl * 2.5], normal: () => [0, 1, 0], tint: (u, v) => 0.90 + 0.16 * vnoise2(u * 3, v * cl * 0.9, 7) + 0.10 * Math.sin(u * Math.PI) });
  for (const s of [-1, 1]) {
    g.set(giz(C.orange, 0.55), L.PILE, 1).push(s * 0.247, FL + 0.0035, cz).box(0.010, 0.005, cl, { bevel: 0, us: 2.5 }).pop();
    g.set(VINYL, L.PLASTIC, 1.1).push(s * 0.290, FL + 0.003, cz).box(0.044, 0.010, cl, { bevel: o.nivel ? 0.003 : 0, us: 2 }).pop();
    for (const x of [0.67, 1.51]) g.set(giz(VINYL, 1.4), L.PLASTIC, 1.1).push(s * x, FL + 0.001, cz).box(0.036, 0.008, cl, { bevel: o.nivel ? 0.003 : 0, us: 2 }).pop();
    if (o.aceso) S.em.set(srgb(0x9fe8b4), 0, 1, 0, 1).push(s * 0.290, FL + 0.0095, cz).box(0.020, 0.004, Math.max(0.1, cl - 0.6), { bevel: 0 }).pop();
  }
}

// ---- Bagageiros ----
export const BINL = WP * 4; // cada módulo cobre quatro janelas
// Frente curva, de baixo para cima, e a barriga, da parede para o corredor, com o rebaixo que esconde a fita de luz
const FRENTE = [[0.852, 0.9660], [0.818, 0.9980], [0.789, 1.0520], [0.770, 1.1250], [0.764, 1.2050], [0.774, 1.2900], [0.801, 1.3750], [0.846, 1.4500], [0.903, 1.5050]];
const BARRIGA = [[1.640, 0.9000], [1.516, 0.9000], [1.507, 0.8760], [1.498, 0.8650], [1.487, 0.8650], [1.474, 0.8850], [1.285, 0.9075], [0.945, 0.9450], [0.872, 0.9545]];
const COSTAS_BIN = [[0.903, 1.505], [1.03, 1.52], [1.26, 1.33], [1.54, 1.02], [1.64, 0.90]];
export const DOBRA = [0.920, 1.510]; // eixo da dobradiça da folha
// Fitas de luz: a sanca entre o bagageiro e o teto e a que lava a parede, escondida no rebaixo da barriga
const SANCA = [[0.9015, 1.5060], [0.8935, 1.5120], [0.8905, 1.5205], [0.8960, 1.5300], [0.9120, 1.5400]], FITA = [[1.586, 0.8980], [1.526, 0.8980]];
export function fitas(g, z0, z1) {
  for (const s of [1, -1]) {
    g.set(srgb(0xf3f2ea), 0, 1, 0, 1);
    perfil(g, SANCA, z0, z1, s);
    g.set(srgb(0xffe4c0), 0, 1, 0, 0.8);
    perfil(g, FITA, z0, z1, s);
  }
}
const leve = (P) => P.filter((_, i) => i % 2 === 0);
export function bin(S, s, z0, z1, open, o = {}) {
  const g = S.g, F = o.leve ? leve(FRENTE) : FRENTE, a = z0 + 0.010, b = z1 - 0.010, z = (z0 + z1) / 2;
  // Barriga: vai de um módulo a outro sem fresta
  g.set(PANEL, LISO, 1);
  perfil(g, BARRIGA.slice(5), z0, z1, s, { ao: (k) => [0.72, 0.9, 1, 1][k] });
  g.set(PANEL2, LISO, 0.9);
  perfil(g, BARRIGA.slice(0, 6), z0, z1, s, { vivo: true, ao: (k) => [0.55, 0.5, 0.6, 0.95, 0.95, 0.72][k] });
  // Friso de alumínio que serve de corrimão, na quina de baixo
  g.set(srgb(0xc6cacb), o.leve ? LISO : L.BRUSHED, 0.75, o.leve ? 0.2 : 0.85);
  perfil(g, [[0.880, 0.9525], [0.872, 0.9465], [0.862, 0.9480], [0.854, 0.9560], [0.853, 0.9660]], z0, z1, s, { us: o.leve ? GRAO : 3 });
  if (open) {
    // Aberto: caixa forrada, sem a frente. A folha levantada é peça à parte quando se abre em cena
    g.set(giz(PANEL2, 0.8), LISO, 1.2);
    perfil(g, [[0.872, 0.972], [1.560, 0.925], [1.500, 1.030], [1.240, 1.315], [1.030, 1.500], [0.915, 1.505]], a, b, s, { vivo: true, ao: (k) => [0.85, 0.42, 0.45, 0.50, 0.55, 0.8][k] });
    g.set(PANEL, LISO, 1);
    for (const [zz, d] of [[a, 1], [b, -1]]) {
      extrude(g, [[0.852, 0.966], ...FRENTE.slice(1), [1.03, 1.52], [1.26, 1.33], [1.54, 1.02], [1.60, 0.915]].map(([x, y]) => [x * s, y]), zz - (d < 0 ? 0.014 : 0), zz + (d > 0 ? 0.014 : 0), GRAO);
    }
    if (open === 'solto') return;
    g.push(s * DOBRA[0], DOBRA[1], z, 0, 0, s * 1.35);
    porta(g, s, b - a, o);
    g.pop();
    return;
  }
  // Fechado: a folha com as pontas viradas para dentro, a fresta escura entre módulos e o puxador
  g.set(PANEL, LISO, 0.85);
  perfil(g, F, a + 0.004, b - 0.004, s, { ao: (k) => (k === 0 ? 0.85 : k === F.length - 1 ? 0.8 : 1) });
  if (!o.leve) for (const [p, q] of [[a - 0.002, a + 0.004], [b - 0.004, b + 0.002]]) {
    const d = p < z ? -1 : 1;
    grade(g, F.map(([x, y]) => (d < 0 ? [[(x + 0.006) * s, y, p], [x * s, y, q]] : [[x * s, y, p], [(x + 0.006) * s, y, q]])), s, { n: () => [-0.6 * s, -0.1, 0.8 * d], ao: (k, i) => ((d < 0) === (i === 0) ? 0.45 : 0.95) });
  }
  g.set(C.black, LISO, 1.2);
  for (const zz of [z0, z1]) perfil(g, leve(FRENTE).map(([x, y]) => [x + 0.013, y]), zz - 0.012, zz + 0.012, s, { ao: () => 0.35 });
  g.set(PANEL, LISO, 1);
  if (o.pontas !== false) for (const [zz, d] of [[a, -1], [b, 1]]) if (o.pontas?.[d < 0 ? 0 : 1] !== false) {
    const Q = [...leve(FRENTE), ...COSTAS_BIN.slice(1)].map(([x, y]) => [x * s, y]), c = Q.map(([x, y]) => g.v(x, y, zz, 0, 0, d, x * 4, y * 4));
    for (let i = 1; i < c.length - 1; i++) face(g, c[0], c[i], c[i + 1]);
  }
  if (o.leve) {
    g.set(giz(PANEL2, 0.8), LISO, 0.6).push(s * 0.788, 1.045, z, 0, 0, s * 0.45).box(0.014, 0.040, 0.15, { bevel: 0.005, us: GRAO }).pop();
    return;
  }
  puxador(g, s, z, o.fino);
}
// Puxador embutido: rebaixo escuro com aro e a paleta de alumínio
function puxador(g, s, z, fino) {
  g.push(s * 0.7955, 1.0430, z, 0.50, -s * (Math.PI / 2), 0);
  g.set(giz(PANEL, 0.85), LISO, 0.8);
  placa(g, 0.190, 0.056, 0.020, [[0, -0.002], [0.002, 0.0030], [0.006, 0.0030], [0.010, 0.0012]], { n: fino ? 5 : 2, aberta: true });
  g.set(C.black, L.PLASTIC, 0.9);
  placa(g, 0.172, 0.038, 0.012, [[0, 0.0014], [0.001, 0.0012]], { n: 1, aoTampo: 0.5 });
  g.set(srgb(0xc9cdcf), L.BRUSHED, 0.75, 0.9).push(0, 0.006, 0.0050, -0.22, 0, 0);
  placa(g, 0.150, 0.024, 0.008, [[0, -0.004], [0.0006, 0.0010], [0.0022, 0.0022]], { n: fino ? 4 : 1, us: 3 });
  g.pop().pop();
}
// Folha do bagageiro, pendurada pela dobradiça de cima
export function porta(g, s, l, o = {}) {
  const Q = (o.leve ? leve(FRENTE) : FRENTE).map(([x, y]) => [x - DOBRA[0], y - DOBRA[1]]), a = -l / 2 + 0.004, b = l / 2 - 0.004, m = Q.length - 1;
  g.set(PANEL, LISO, 0.85);
  perfil(g, Q, a, b, s);
  g.set(giz(PANEL2, 0.85), LISO, 1.1);
  perfil(g, Q.map(([x, y]) => [x + 0.017, y + (y < -0.5 ? 0.010 : 0)]).reverse(), a, b, s, { ao: () => 0.75 });
  g.set(PANEL, LISO, 1);
  for (const [z, d] of [[a, -1], [b, 1]]) for (let i = 0; i < m; i++) face(g, ...[[Q[i][0], Q[i][1]], [Q[i + 1][0], Q[i + 1][1]], [Q[i + 1][0] + 0.017, Q[i + 1][1]], [Q[i][0] + 0.017, Q[i][1]]].map(([x, y]) => g.v(x * s, y, z, 0, 0, d, x * 4, y * 4)));
  g.push(-s * DOBRA[0], -DOBRA[1], 0);
  puxador(g, s, 0, !o.leve);
  g.pop();
}

// ---- Teto ----
const ABOBADA = [[0.950, 1.5300], [0.890, 1.5560], [0.790, 1.5790], [0.640, 1.5985], [0.440, 1.6130], [0.220, 1.6215], [0, 1.6240]];
const LARGO = [[1.640, 0.8900], [1.585, 0.9850], [1.505, 1.0950], [1.365, 1.2650], [1.200, 1.4050], [1.030, 1.4950]]; // sem bagageiro, a curva desce até a parede
export function teto(S, z0, z1, o = {}) {
  const g = S.g, meio = o.leve ? leve(ABOBADA) : ABOBADA, H = o.largo ? [...LARGO, ...meio] : meio, P = [...H, ...H.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  g.set(srgb(0xe9e8e4), LISO, 1);
  perfil(g, P, z0, z1, 1, { ao: (k) => (k === 0 || k === P.length - 1 ? 0.8 : 1) });
  if (o.leve) {
    g.set(PANEL2, LISO, 1);
    for (const z of [z0 + 0.012, z1 - 0.012]) g.push(0, 1.619, z).box(1.5, 0.012, 0.012, { bevel: 0, us: GRAO }).pop();
    return;
  }
  const N = P.map((_, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const m = Math.max(1, Math.round((z1 - z0) / (WP * 2)));
  for (let i = 1; i <= m; i++) emenda(g, P, N, z0 + ((z1 - z0) * i) / m, srgb(0xe9e8e4));
  if (o.largo) return;
  // Luz de emergência do teto: moldura e lente leitosa
  g.push(0, 1.6215, z0 + (z1 - z0) * 0.25, Math.PI / 2, 0, 0);
  g.set(PANEL2, LISO, 0.8);
  placa(g, 0.215, 0.090, 0.018, [[0, -0.002], [0.002, 0.0055], [0.008, 0.0070], [0.013, 0.0035]], { aberta: true, n: 3 });
  g.set(srgb(0xf1efe6), L.PLASTIC, 0.35);
  placa(g, 0.191, 0.066, 0.008, [[0, 0.0030], [0.010, 0.0062]], { n: 2 });
  g.pop();
}

// ---- Painel de serviço ----
// Um por trio, no meio da barriga do bagageiro. Origem na poltrona: z cresce para a frente. Medidas em plano: a barriga desce 6,3°
// da janela para o corredor
const PSU = { x0: 0.955, x1: 1.280, z: 0.120, l: 0.64, luz: 1.205, zLuz: -0.020, passo: 0.078, aviso: [1.035, 0.375] };
export const psuY = (x) => 0.9450 - (x - 0.945) * 0.1103; // altura da barriga em cada x
export { PSU };
const PXM = (PSU.x0 + PSU.x1) / 2, XT = 1.118, ZT = 0.215; // meio do painel; meio da tampa das máscaras
const planoPainel = (s, z) => xf(s * PXM, psuY(PXM) - 0.0005, z + PSU.z, Math.PI / 2, 0, 0).multiply(xf(0, 0, 0, 0, s * -0.110, 0));
// Desenha no referencial do painel: x para a janela, y para a frente, +z para baixo (para quem está sentado). f recebe as
// conversões do x e do z da cabine
export function noPainel(S, s, z, f) {
  S.push(planoPainel(s, z));
  f((x) => s * (x - PXM), (zz) => zz - PSU.z);
  S.pop();
}
// Dobradiça da tampa das máscaras: ela abre girando em torno do x daqui
export const eixoTampa = (s, z) => planoPainel(s, z).multiply(xf(s * (XT - PXM), ZT - PSU.z + 0.0885, 0.0082));
export function psu(S, s, z, o = {}) {
  const g = S.g, xm = PXM, w = PSU.x1 - PSU.x0;
  S.push(planoPainel(s, z));
  g.set(giz(PANEL, 0.97), LISO, 0.95);
  placa(g, w, PSU.l, 0.012, [[0, -0.003], [0.0012, 0.0048], [0.0040, 0.0062]], { n: o.nivel ? 3 : 1 });
  const X = (x) => s * (x - xm), Y = (zz) => zz - PSU.z;
  if (o.nivel) {
    // Luzes de leitura e saídas de ar orientáveis, uma por passageiro
    for (let i = 0; i < 3; i++) {
      const y = Y(PSU.zLuz + (i - 1) * PSU.passo);
      g.push(X(PSU.luz), y, 0.006, Math.PI / 2, 0, 0);
      g.set(giz(PANEL2, 0.8), L.PLASTIC, 0.7).lathe([[0.0265, -0.001], [0.0260, 0.0035], [0.0225, 0.0050], [0.0195, 0.0030], [0.0180, -0.0010]].map(([r, h]) => [r, h]), o.nivel > 1 ? 24 : 12);
      g.set(srgb(0xf4ead0), L.PLASTIC, 0.25).push(0, 0.0004, 0).lathe([[0.0185, 0], [0.012, 0.0016], [0, 0.0022]], o.nivel > 1 ? 24 : 12).pop();
      g.pop();
      g.push(X(1.105), y, 0.006, Math.PI / 2 + 0.10 * (i - 1), 0, s * 0.12);
      g.set(giz(PANEL2, 0.9), LISO, 0.7).lathe([[0.0230, -0.002], [0.0225, 0.0035], [0.0190, 0.0050], [0.0165, 0.0030]], o.nivel > 1 ? 24 : 12);
      g.set(giz(VINYL, 1.3), L.PLASTIC, 0.7).lathe([[0.0168, 0.0022], [0.0150, 0.0100], [0.0105, 0.0150], [0.0068, 0.0155], [0.0058, 0.0110], [0, 0.0100]], o.nivel > 1 ? 20 : 10);
      g.pop();
      // Botões de luz e de chamada
      g.set(srgb(0xe8e6df), L.PLASTIC, 0.6).push(X(1.020), y, 0.0062);
      placa(g, 0.022, 0.022, 0.005, [[0, 0], [0.0008, 0.0026], [0.0030, 0.0034]], { n: 1 });
      g.pop();
    }
  }
  // Tampa das máscaras: fresta em volta, dobradiça e a unha de abrir
  const ym = Y(ZT);
  g.push(X(XT), ym, 0.0062);
  g.set(C.black, L.PLASTIC, 1);
  placa(g, 0.286, 0.182, 0.008, [[0, 0], [0.001, 0.0003]], { n: 1, aoTampo: 0.35 });
  g.pop();
  if (!o.semTampa) {
    g.push(X(XT), ym, 0.0062);
    tampaMascara(g, o.nivel);
    g.pop();
  }
  // Mostrador dos avisos: vidro escuro
  g.set(srgb(0x0d0f11), L.PLASTIC, 0.16).push(X(PSU.aviso[0]), Y(PSU.aviso[1]), 0.0064);
  placa(g, 0.112, 0.056, 0.006, [[0, 0], [0.0010, 0.0016]], { n: 1 });
  g.pop();
  decal(S, o.nivel ? 'servico' : 'psu', (u, v) => [s * (0.5 - v) * -w, (u - 0.5) * PSU.l, 0.0086], [0, 0, 1]);
  S.pop();
}
export function tampaMascara(g, nivel = 1) {
  g.set(PANEL, LISO, 0.9);
  placa(g, 0.281, 0.177, 0.007, [[0, 0.0002], [0.0010, 0.0026], [0.0030, 0.0036]], { n: nivel ? 3 : 1 });
}
// A mesma tampa solta, com frente e verso. Origem na dobradiça, fechada
export function folhaMascara(g) {
  g.push(0, -0.0885, 0);
  tampaMascara(g);
  g.set(giz(PANEL2, 0.8), LISO, 1).push(0, 0, 0.0002, 0, Math.PI, 0);
  placa(g, 0.281, 0.177, 0.007, [[0, 0], [0.001, 0.0006]], { n: 1 });
  g.pop().pop();
}
// Tampa aberta de vez, como fica depois da descompressão
export function mascarasAbertas(S, s, z) {
  S.push(eixoTampa(s, z)).push(0, 0, 0, -1.45, 0, 0);
  folhaMascara(S.g);
  S.pop().pop();
}
// Número da fileira na testeira do bagageiro
export function filaNum(S, s, r, z) {
  const [u0, v0, u1, v1] = dCell('filas', r - 1, 7, 4);
  decal(S, [u0, v1, u1, v0], (u, v) => [s * (0.889 + v * 0.052), 0.9510 - v * 0.0056, z + (u - 0.5) * 0.092 * s], [0, -1, 0]);
}

// ---- Poltronas ----
// Encosto: altura -> profundidade, meia largura e meia espessura da espuma
const LINHA = [[0.40, -0.205], [0.60, -0.232], [0.84, -0.282], [1.00, -0.322], [1.15, -0.352], [1.216, -0.364]];
const ZC = curva(LINHA, 1), LC = curva([[0.40, 0.213], [0.60, 0.219], [0.86, 0.215], [1.00, 0.205], [1.10, 0.189], [1.17, 0.168], [1.216, 0.130]], 1);
const EF = curva([[0.40, 0.030], [0.50, 0.047], [0.62, 0.057], [0.80, 0.047], [0.95, 0.042], [1.06, 0.050], [1.15, 0.046], [1.20, 0.028], [1.216, 0.004]], 1), GOMOS = [0.560, 0.680, 0.800, 0.920];
const NY = 0.199, NZ = 0.980, SEG = 0.63; // normal do encosto e onde a faixa de tecido encontra o couro
const lado = (q) => Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 7));
const espuma = (q, y, e = 0) => {
  const a = Math.abs(q), l = lado(q), b = 0.015 * smooth(0.58, 0.82, a) * (1 - smooth(0.97, 1.05, y)) + 0.021 * smooth(0.45, 0.92, a) * smooth(1.00, 1.08, y) * (1 - smooth(1.15, 1.205, y));
  let c = 0;
  if (a < 0.7) for (const k of GOMOS) c += Math.exp(-(((y - k) / 0.0085) ** 2));
  c = c * 0.0065 * (1 - smooth(0.55, 0.66, a)) + 0.0045 * Math.exp(-(((a - SEG) / 0.022) ** 2)) * (1 - smooth(0.99, 1.02, y)) + 0.004 * Math.exp(-(((y - 1.004) / 0.008) ** 2));
  const h = (EF(clamp(y, 0.40, 1.216)) + b - c + e) * l;
  return [q * LC(clamp(y, 0.40, 1.216)), y + NY * h, ZC(clamp(y, 0.40, 1.216)) + NZ * h];
};
// Casca de trás do encosto
const casca = (q, y, e = 0) => {
  const h = (0.026 + 0.012 * smooth(0.36, 0.56, y) - 0.030 * smooth(1.13, 1.21, y) + e) * lado(q * 0.985);
  return [q * LC(clamp(y, 0.40, 1.216)) * 0.985, y - NY * h, ZC(clamp(y, 0.40, 1.216)) - NZ * h];
};
// Assento: da junta com o encosto até dobrar por cima da borda da frente
const ASS = [[-0.185, 0.462], [-0.10, 0.474], [0.02, 0.482], [0.13, 0.488], [0.205, 0.485], [0.243, 0.466], [0.256, 0.430], [0.250, 0.392], [0.236, 0.366]];
const comp = [0];
for (let i = 1; i < ASS.length; i++) comp.push(comp[i - 1] + Math.hypot(ASS[i][0] - ASS[i - 1][0], ASS[i][1] - ASS[i - 1][1]));
const AZ = curva(ASS.map((p, i) => [comp[i], p[0]]), 1), AY = curva(ASS.map((p, i) => [comp[i], p[1]]), 1), AL = comp[comp.length - 1];
const almofada = (q, t) => {
  const a = Math.abs(q), T = clamp(t, 0, AL), frente = smooth(comp[4], comp[6], T), b = 0.010 * smooth(0.60, 0.85, a) - 0.040 * smooth(0.86, 1.0, a) ** 2 - 0.0045 * Math.exp(-(((a - SEG) / 0.022) ** 2)) - (a < 0.7 ? 0.0055 * (Math.exp(-(((T - 0.115) / 0.009) ** 2)) + Math.exp(-(((T - 0.235) / 0.009) ** 2))) * (1 - smooth(0.55, 0.66, a)) : 0);
  return [q * 0.2225, AY(T) + b * (1 - frente), AZ(T) + b * frente];
};
const passo = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const MIOLO = { 0: [-SEG, 0, SEG], 1: [-SEG, -0.32, 0.32, SEG], 2: [-SEG, -0.4, -0.13, 0.13, 0.4, SEG] }, ABA = { 0: [SEG, 0.86, 1], 1: [SEG, 0.78, 0.92, 1], 2: [SEG, 0.70, 0.78, 0.87, 0.95, 0.985, 1] };
const COST = { 0: [0.43, 0.62, 0.82, 1.0], 1: [0.42, 0.50, 0.62, 0.75, 0.88, 1.0], 2: [0.42, 0.47, 0.52, 0.546, 0.560, 0.574, 0.60, 0.64, 0.666, 0.680, 0.694, 0.72, 0.76, 0.786, 0.800, 0.814, 0.84, 0.88, 0.906, 0.920, 0.934, 0.96, 0.99, 1.004] };
const CABEC = { 0: [1.0, 1.10, 1.19, 1.215], 1: [1.0, 1.05, 1.12, 1.18, 1.205, 1.215], 2: [1.004, 1.015, 1.04, 1.07, 1.105, 1.14, 1.17, 1.19, 1.205, 1.2145] };
const PAN = { 0: [0, comp[3], comp[5], AL], 1: [0, 0.12, comp[3], comp[4], comp[5], comp[6], AL], 2: [0, 0.05, 0.100, 0.115, 0.130, 0.18, 0.220, 0.235, 0.250, comp[3], comp[4], comp[5], (comp[5] + comp[6]) / 2, comp[6], comp[7], AL] };
// Um lugar. nivel: 0 leve, 1 médio, 2 de perto; o.semAssento: só o encosto; o.semMesa: sem mesinha nem bolsa, que vêm à parte
function lugar(S, cx, nivel, o = {}) {
  const g = S.g, col = o.col || SEAT, uvC = (p) => [(p[0] + cx) * 8, p[1] * 8], uvA = (p) => [(p[0] + cx) * 8, (p[2] - p[1]) * 8], cu = { uv: (p) => [(p[0] + cx) * 15, (p[1] + p[2]) * 15] }, neg = (l) => l.map((v) => -v).reverse();
  S.push(cx, 0, 0);
  // Encosto: tecido no meio, couro nas abas, capa clara na cabeça
  g.set(col, L.TWEED, 1);
  manta(g, MIOLO[nivel], COST[nivel], espuma, 1, { uv: uvC, ao: (k) => (k === 0 ? 0.55 : 1) });
  if (!o.semAssento) manta(g, MIOLO[nivel], PAN[nivel], almofada, -1, { uv: uvA, ao: (k) => (k === 0 ? 0.5 : k > PAN[nivel].length - 3 ? 0.75 : 1) });
  g.set(COURO, L.LEATHER, 0.95);
  for (const q of [ABA[nivel], neg(ABA[nivel])]) {
    manta(g, q, COST[nivel === 2 ? 1 : nivel], espuma, 1, { ...cu, ao: (k) => (k === 0 ? 0.55 : 1) });
    manta(g, q, CABEC[nivel], espuma, 1, cu);
    if (!o.semAssento) manta(g, q, PAN[nivel === 2 ? 1 : nivel], almofada, -1, { ...cu, ao: (k, i) => (k === 0 ? 0.5 : i === (q[0] > 0 ? q.length - 1 : 0) ? 0.7 : 1) });
  }
  g.set(srgb(0xd8d3c4), L.CLOTH, 0.9);
  manta(g, MIOLO[nivel], CABEC[nivel], (q, y) => espuma(q, y, 0.0025), 1, { uv: (p) => [p[0] * 13, p[1] * 13], ao: (k) => (k === 0 ? 0.7 : 1) });
  // A capa dobra por cima e desce um palmo atrás
  manta(g, nivel === 2 ? MIOLO[1] : MIOLO[0], nivel ? [1.2145, 1.19, 1.15, 1.115] : [1.2145, 1.115], (q, y) => casca(q, y, 0.0035), 1, { uv: (p) => [p[0] * 13, p[1] * 13], e: 0.003 });
  if (nivel === 2) {
    // Vivo laranja na costura entre tecido e couro
    g.set(giz(C.orange, 0.8), L.CLOTH, 0.9);
    for (const s of [-1, 1]) {
      const vivo = (f, T, sg) => grade(g, T.map((t) => [-0.013, 0, 0.013].map((d) => f(s * SEG + d, t, d ? 0.001 : 0.0052))), sg, { us: 8 });
      vivo(espuma, COST[1], 1);
      if (!o.semAssento) vivo((q, t, e) => {
        const p = almofada(q, t), k = smooth(comp[4], comp[6], t);
        return [p[0], p[1] + (e + 0.001) * (1 - k), p[2] + (e + 0.001) * k];
      }, PAN[1], -1);
    }
    decal(S, 'capa', (u, v) => {
      const p = espuma((0.5 - u) * -0.62, 1.150 - v * 0.085, 0.004);
      return p;
    }, [0, 0.2, 0.98]);
  }
  // Laterais e fundo do assento
  if (!o.semAssento) {
    g.set(giz(COURO, 0.8), L.LEATHER, 1);
    for (const s of [-1, 1]) grade(g, [0.440, 0.362].map((y) => [[s * 0.2165, y, -0.185], [s * 0.2165, y, 0.225]]), s, { n: () => [s, 0, 0], ao: (k) => (k ? 0.35 : 0.6) });
    g.set(VINYL, L.PLASTIC, 1).push(0, 0.352, 0.025).box(0.425, 0.034, 0.40, { bevel: nivel ? 0.010 : 0, ao: 0.6 }).pop();
    // Bolsa do colete salva-vidas, presa embaixo
    if (nivel) {
      g.set(srgb(0x8d6a24), L.CANVAS, 1).push(0, 0.315, 0.10).box(0.26, 0.050, 0.17, { bevel: 0.012, ao: 0.6 }).pop();
      decal(S, 'colete', (u, v) => [(0.5 - u) * -0.15, 0.338 - v * 0.046, 0.1865], [0, 0, 1]);
    }
  }
  // Casca de trás, mesinha recolhida, trava, bolsa com a revista e o cartão de segurança
  g.set(srgb(0x3b4246), LISO, 0.95);
  manta(g, [[-1, 0, 1], [-1, -0.9, 0, 0.9, 1], [-1, -0.97, -0.85, -0.4, 0.4, 0.85, 0.97, 1]][nivel], [[1.215, 0.90, 0.40], [1.215, 1.18, 1.05, 0.75, 0.40], [1.2155, 1.205, 1.18, 1.12, 1.0, 0.85, 0.7, 0.55, 0.40, 0.37]][nivel], casca, 1, { uv: (p) => [p[0] * GRAO, p[1] * GRAO], ao: (k) => (k > 2 ? 0.8 : 1) });
  if (!o.semMesa) {
    const T = (y, d) => [0, y - NY * d, ZC(y) - NZ * d];
    g.set(srgb(0xa3a8a9), LISO, 0.85).push(...T(0.845, 0.037), 0.2 + 0.006, Math.PI, 0);
    if (nivel) placa(g, 0.392, 0.262, 0.024, nivel > 1 ? [[0, -0.004], [0.0010, 0.0090], [0.0040, 0.0125], [0.0120, 0.0135], [0.0150, 0.0105]] : [[0, -0.004], [0.004, 0.0125]], { n: nivel > 1 ? 5 : 2 });
    else placa(g, 0.392, 0.262, 0.02, [[0, -0.004], [0.004, 0.0125]], { n: 1 });
    g.pop();
    if (nivel) {
      g.set(C.metal, L.BRUSHED, 0.8, 0.8).push(...T(0.990, 0.048), 0.2, Math.PI, 0);
      placa(g, 0.050, 0.016, 0.006, [[0, -0.008], [0.001, 0.003], [0.003, 0.0045]], { n: 2 });
      g.pop();
      decal(S, 'cinto', (u, v) => {
        const p = casca((0.5 - u) * 0.62, 1.085 - v * 0.042, 0.0006);
        return p;
      }, [0, -0.2, -0.98]);
    }
    const bolsa = (u, v) => {
      const p = casca((0.5 - u) * 1.72, 0.475 + v * 0.205, 0.010 + 0.024 * Math.sin(u * Math.PI) * (0.35 + 0.65 * v));
      return p;
    };
    if (nivel) {
      g.set(srgb(0xa8432c), L.PAPER, 0.6).push(...T(0.640, 0.052), 0.2, Math.PI, 0.04).box(0.200, 0.200, 0.006, { bevel: nivel > 1 ? 0.001 : 0 }).pop();
      const c = T(0.655, 0.058);
      S.dc.set(UM, 0).push(c[0] + 0.05, c[1], c[2], 0.2, Math.PI, -0.05).sheet(1, 1, (u, v) => [(u - 0.5) * 0.140, (0.5 - v) * 0.20, 0], { rect: dRect('cartao'), normal: () => [0, 0, 1], vira: true }).pop();
    }
    g.set(giz(SEAT2, 0.55), nivel ? L.TWEED : L.CLOTH, 1);
    g.sheet(nivel > 1 ? 8 : nivel ? 4 : 2, nivel > 1 ? 3 : 1, bolsa, { rect: [0, 0, 3, 1.6], ao: (u, v) => 0.6 + 0.4 * v });
    if (nivel > 1) g.set(COURO, L.LEATHER, 0.9).tube(passo(0, 1, 8).map((u) => bolsa(u, 1)), 0.0058, 6);
  }
  // Cinto largado sobre o assento
  if (!o.semAssento) {
    g.set(srgb(0x24282c), L.CLOTH, 1);
    for (const s of [-1, 1]) grade(g, passo(0, 1, nivel ? 5 : 2).map((t) => [-0.024, 0.024].map((d) => {
      const p = almofada(s * (0.94 - t * 0.86), 0.075 + t * 0.075 * (s > 0 ? 1 : 0.7) + d);
      return [p[0], p[1] + 0.004 + 0.006 * Math.sin(t * 3.1), p[2]];
    })), -s, { us: 8, n: () => [0, 1, 0] });
    if (nivel) {
      const p = almofada(0.06, 0.150);
      g.set(C.metal, L.STEEL, 0.5, 0.85).push(p[0], p[1] + 0.008, p[2], -Math.PI / 2, 0, 0.1);
      placa(g, 0.056, 0.050, 0.006, [[0, 0], [0.001, 0.008], [0.003, 0.010]], { n: nivel > 1 ? 3 : 1 });
      g.pop();
    }
  }
  S.pop();
}
// Braço: espuma em cima, plástico embaixo, botão de reclinar na ponta e a haste que some no encosto
function braco(g, nivel) {
  const n = [6, 8, 12][nivel];
  g.set(giz(COURO, 1.05), L.LEATHER, 0.95);
  pad(g, nivel ? [[0.622, -0.215, 0.034, 0.024, 0], [0.632, -0.190, 0.048, 0.034, 0], [0.636, -0.02, 0.050, 0.036, 0], [0.634, 0.165, 0.050, 0.036, 0], [0.628, 0.192, 0.045, 0.030, 0.3], [0.618, 0.204, 0.030, 0.014, 0.6]] : [[0.630, -0.205, 0.050, 0.044, 0], [0.630, 0.195, 0.048, 0.040, 0]], n, 9);
  g.set(VINYL, L.PLASTIC, 0.9);
  if (nivel) {
    pad(g, [[0.606, -0.200, 0.036, 0.030, 0], [0.608, 0.10, 0.036, 0.028, 0], [0.614, 0.176, 0.030, 0.012, 0.3]], n, 2);
    g.push(0, 0.505, -0.190, 0.10, 0, 0).box(0.030, 0.250, 0.066, { bevel: 0.010 }).pop();
    for (const s of [-1, 1]) g.set(C.metal, L.BRUSHED, 0.8, 0.8).push(s * 0.0175, 0.609, 0.075, 0, s * (Math.PI / 2), 0).push(0, 0, 0.0035, Math.PI / 2, 0, 0).lathe([[0.0095, 0], [0.0090, 0.0015], [0, 0.0020]], nivel > 1 ? 18 : 8).pop().pop();
  } else g.push(0, 0.495, -0.19).box(0.030, 0.24, 0.07, { bevel: 0 }).pop();
}
// Trio de poltronas. Origem no piso, no meio do trio, voltado para +z.
// o: { nivel, dy, rx, ry, rz, col, sem: lugar sem assento, det: lugar cujas costas são a peça de perto (encosto), semMesa: lugar,
// mesa: giro da mesinha dessas costas de perto (na abertura ela é uma peça à parte) }
export function trio(S, x, z, o = {}) {
  const nivel = o.nivel ?? 0;
  S.push(x, FL + (o.dy || 0), z, o.rx || 0, o.ry || 0, o.rz || 0);
  const g = S.g;
  for (let i = 0; i < 3; i++) lugar(S, (i - 1) * 0.475, nivel, { col: o.col, semAssento: o.sem === i, semMesa: o.semMesa === i || o.det === i });
  if (o.det !== undefined) {
    S.push((o.det - 1) * 0.475, 0.46, -0.262, -0.2257, 0, 0);
    encosto(S);
    S.pop();
    if (o.mesa !== undefined) {
      g.set(srgb(0xa3a8a9), LISO, 0.85).push((o.det - 1) * 0.475, 0.685, -0.335, o.mesa, 0, 0).push(0, -0.0030, -0.20, -Math.PI / 2, 0, 0);
      tampo(g, 0.384, 0.40);
      g.pop().pop();
    }
  }
  for (const q of [-1.5, -0.5, 0.5, 1.5]) {
    g.push(q * 0.475, 0, 0);
    braco(g, nivel);
    g.pop();
  }
  // Travessas, pés em A e a sapata que corre no trilho
  g.set(srgb(0x9da2a4), nivel ? L.BRUSHED : L.STEEL, 0.9, 0.75);
  const pe = (a, b, r) => (nivel ? g.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.008], b], r, 6, { flat: 0.62, up: [0, 0, 1], us: 0.3, vs: 1 }) : g.tube([a, b], r, 4, { flat: 0.7, up: [0, 0, 1] }));
  for (const zz of [-0.125, 0.135]) g.push(0, 0.322, zz, 0, 0, Math.PI / 2).push(0, -0.69, 0).tube([[0, 0, 0], [0, 1.38, 0]], 0.021, nivel ? 8 : 4, { us: 0.4, vs: 1, cap0: true, cap1: true }).pop().pop();
  for (const q of [-0.42, 0.42]) {
    pe([q, 0.030, 0.205], [q, 0.318, 0.130], 0.025);
    pe([q, 0.030, -0.215], [q, 0.318, -0.120], 0.025);
    if (nivel) pe([q, 0.052, -0.18], [q, 0.285, 0.112], 0.016);
    g.push(q, 0.016, -0.005).box(0.046, 0.032, 0.50, { bevel: nivel ? 0.008 : 0, us: 1 }).pop();
  }
  // Colisor mais estreito que a poltrona: sobram 90 cm de corredor para andar sem enroscar
  S.push(0, 0.24, 0.02).cb(0.64, 0.24, 0.24, { mat: 'cloth' }).pop();
  S.push(0, 0.80, -0.29, -0.2, 0, 0).cb(0.64, 0.42, 0.06, { mat: 'cloth', thin: true }).pop();
  S.pop();
}
// Costas de uma poltrona vistas de perto: moldura, vão da mesinha com nervuras, trava, bolsa com revista e costuras.
// Origem na base da casca: +y sobe por ela, −z olha para quem está atrás
export function encosto(S) {
  const g = S.g, cx = srgb(0x3b4246), vira = (x, y, z, f) => {
    g.push(x, y, z, 0, Math.PI, 0);
    f();
    g.pop();
  };
  g.set(cx, LISO, 0.95);
  vira(0, 0.330, -0.008, () => placa(g, 0.424, 0.690, 0.040, [[0, -0.010], [0.0010, 0.0030], [0.0045, 0.0062], [0.0110, 0.0070]], { n: 8 }));
  // Vão da mesinha: fundo recuado com nervuras e o aro saliente em volta
  g.set(giz(cx, 0.72), L.PLASTIC, 1);
  vira(0, 0.425, -0.0152, () => placa(g, 0.392, 0.408, 0.026, [[0, 0], [0.0005, 0.0002]], { n: 6, aoTampo: 0.8 }));
  g.set(giz(cx, 0.95), LISO, 1);
  for (const y of [0.30, 0.425, 0.55]) g.push(0, y, -0.0160).box(0.34, 0.007, 0.005, { bevel: 0.002 }).pop();
  for (const x of [-0.11, 0.11]) g.push(x, 0.425, -0.0155).box(0.007, 0.34, 0.004, { bevel: 0.0015 }).pop();
  g.set(giz(cx, 1.35), LISO, 0.85);
  vira(0, 0.425, -0.0150, () => placa(g, 0.420, 0.434, 0.036, [[0, 0], [0.0010, 0.0085], [0.0040, 0.0110], [0.0110, 0.0110], [0.0142, 0.0085], [0.0155, 0.0010]], { n: 8, aberta: true }));
  // Trava giratória, gancho de casaco e a plaqueta do cinto
  g.set(C.metal, L.BRUSHED, 0.8, 0.85).push(0, 0.645, -0.026, -Math.PI / 2, 0, 0).lathe([[0.013, 0], [0.013, 0.006], [0.0115, 0.0085], [0, 0.0090]], 24).pop();
  vira(0.013, 0.645, -0.0352, () => placa(g, 0.052, 0.014, 0.0055, [[0, -0.003], [0.0008, 0.0024], [0.0025, 0.0034]], { n: 4, us: 3 }));
  g.push(-0.168, 0.600, -0.027).tube([[0, 0.012, 0.006], [0, 0.010, -0.010], [0, -0.012, -0.016], [0, -0.022, -0.006]], 0.0032, 8).pop();
  decal(S, 'cinto', (u, v) => [(0.5 - u) * 0.128 + 0.105, 0.668 - v * 0.047, -0.0158], [0, 0, -1]);
  decal(S, 'trave', (u, v) => [(0.5 - u) * 0.118 - 0.090, 0.664 - v * 0.043, -0.0158], [0, 0, -1]);
  // Bolsa: bainha grossa, revista e cartão saindo por cima
  g.set(giz(SEAT2, 0.55), L.TWEED, 1).sheet(12, 5, (u, v) => [(0.5 - u) * 0.390, 0.004 + v * 0.198, -0.026 - Math.sin(u * Math.PI) * 0.016 * (0.4 + 0.6 * v)], { rect: [0, 0, 3.1, 1.6], normal: (p, n, u) => [(0.5 - u) * 0.25, 0.08, -0.97], ao: (u, v) => 0.68 + 0.32 * v });
  g.set(COURO, L.LEATHER, 0.9).tube(passo(0, 1, 12).map((u) => [(0.5 - u) * 0.390, 0.204, -0.026 - Math.sin(u * Math.PI) * 0.016]), 0.0060, 8);
  g.set(srgb(0xb7472f), L.PAPER, 0.7).push(0.050, 0.135, -0.022, 0.03, 0, 0.05).box(0.200, 0.215, 0.006, { bevel: 0.001 }).pop();
  g.set(srgb(0xe9e4d4), L.PAPER, 0.7).push(-0.075, 0.120, -0.018, 0.02, 0, -0.04).box(0.150, 0.225, 0.003, { bevel: 0.0006 }).pop();
  S.dc.set(UM, 0).push(-0.075, 0.120, -0.018, 0.02, 0, -0.04).sheet(1, 1, (u, v) => [(0.5 - u) * 0.150, (0.5 - v) * 0.225, -0.0019], { rect: dRect('cartao'), normal: () => [0, 0, -1], vira: true }).pop();
  // Costuras do forro em volta da casca
  g.set(giz(C.orange, 0.85), L.CLOTH, 1);
  for (const q of [-1, 1]) for (let i = 0; i < 26; i++) g.push(q * 0.2165, 0.02 + i * 0.0245, 0.004).box(0.0022, 0.011, 0.003, { bevel: 0 }).pop();
}
// Tampo de mesinha: borda arredondada e meio rebaixado. Origem no meio, virado para +z
export function tampo(g, w, h, o = {}) {
  placa(g, w, h, o.r ?? 0.026, [[0.0030, -0.0090], [0.0006, -0.0060], [0, 0], [0.0012, 0.0044], [0.0045, 0.0062], [0.0100, 0.0064], [0.0135, 0.0050], [0.0160, 0.0030]], { n: 8, us: 15 });
  g.push(0, 0, -0.0090, 0, Math.PI, 0);
  placa(g, w - 0.006, h - 0.006, (o.r ?? 0.026) - 0.003, [[0, 0], [0.004, 0.0010]], { n: 8, us: 15 });
  g.pop();
}

export function mask(S, x, y, z, len) {
  const g = S.g, k = S.r.range(-0.05, 0.05);
  g.set(C.cream, L.PLASTIC, 0.6).tube([[x, y, z], [x + k * 0.4, y - len * 0.5, z + 0.01], [x + k, y - len, z]], 0.004, 3);
  g.set(C.yellow, L.PLASTIC, 0.6).push(x + k, y - len - 0.085, z, S.r.range(-0.3, 0.3), 0, S.r.range(-0.3, 0.3)).lathe([[0.012, 0.085], [0.034, 0.072], [0.044, 0.0], [0.040, 0.004], [0.027, 0.064]], 8).pop();
}

// ---- Portas, divisórias, copa e sanitário ----
// Porta de passageiros por dentro: forro moldado, vigia, volume do escorregador, alavanca grande, alça e placa
export function portaDentro(S, s, z, st, o = {}) {
  const g = S.g, at = (y, u, off) => {
    const p = paredeY(y, st - u, off);
    return [s * p[0], p[1], z + u];
  }, tira = (Y, U, off, k = {}) => grade(g, Y.map((y) => U.map((u) => at(y, u, typeof off === 'function' ? off(y, u) : off))), s, k), nr = (y) => {
    const p = paredeY(y, st);
    return [-s * p[0], -p[1], 0].map((v) => v / Math.hypot(...p));
  };
  const Y = [FL, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9, 1.08, 1.24];
  g.set(PANEL, LISO, 0.95);
  tira(Y, [-0.43, -0.415, -0.36, 0, 0.36, 0.415, 0.43], (y, u) => LIN + 0.020 + 0.016 * (1 - smooth(0.36, 0.415, Math.abs(u))) * smooth(FL, FL + 0.05, y) * (1 - smooth(1.18, 1.24, y)));
  g.set(C.black, LISO, 1);
  for (const u of [-0.434, 0.434]) tira(Y, [u - 0.006, u + 0.006], LIN + 0.0215, { ao: () => 0.3 });
  // Vigia
  const yv = 0.760, pv = at(yv, 0, LIN + 0.038), av = Math.asin(clamp(yv / (R0 - LIN), -1, 1));
  g.push(...pv, av, -s * (Math.PI / 2), 0);
  g.set(giz(PANEL2, 0.9), LISO, 0.8);
  placa(g, 0.235, 0.180, 0.045, [[0, -0.004], [0.0015, 0.0060], [0.0080, 0.0085], [0.0230, 0.0020], [0.0300, -0.0010]], { n: 6, aberta: true });
  g.set(o.vigia || srgb(0x0d1216), L.PLASTIC, 0.12, 0, o.vigia ? 1 : 0);
  placa(g, 0.176, 0.121, 0.018, [[0, -0.0010], [0.001, -0.0008]], { n: 4 });
  g.pop();
  // Volume do escorregador
  g.set(giz(PANEL2, 0.95), LISO, 1).push(s * (R0 - LIN - 0.115), FL + 0.300, z, 0, -s * (Math.PI / 2), 0);
  placa(g, 0.700, 0.460, 0.060, [[0, -0.10], [0, 0.030], [0.010, 0.062], [0.030, 0.082], [0.060, 0.090]], { n: 5 });
  g.set(C.red, L.PLASTIC, 0.7).push(0.22, 0.10, 0.092);
  placa(g, 0.110, 0.034, 0.008, [[0, -0.003], [0.001, 0.002]], { n: 2 });
  g.pop().pop();
  // Alavanca e alça de apoio
  g.set(srgb(0xc3c8ca), L.BRUSHED, 0.7, 0.85).tube([[s * 1.80, FL + 1.06, z - 0.20], [s * 1.735, FL + 1.06, z - 0.20], [s * 1.722, FL + 1.08, z - 0.05], [s * 1.725, FL + 1.10, z + 0.10], [s * 1.79, FL + 1.10, z + 0.12]], 0.015, 10, { us: 0.3, vs: 1 });
  g.set(giz(PANEL2, 0.8), LISO, 0.8).tube([at(0.02, 0.375, LIN + 0.03), at(0.06, 0.375, LIN + 0.085), at(0.55, 0.375, LIN + 0.085), at(0.59, 0.375, LIN + 0.03)], 0.013, 10);
  const [u0, v0, u1, v1] = dRect('porta');
  S.dc.set(UM, 0).sheet(1, 1, (u, v) => at(0.560 - v * 0.17, (u - 0.5) * 0.31 * s, LIN + 0.0375), { rect: [u0, v0, u1, v1], normal: () => nr(0.47), vira: true });
  // Soleira de alumínio
  g.set(srgb(0xb9bec0), L.BRUSHED, 0.8, 0.85).push(s * 1.72, FL + 0.006, z).box(0.20, 0.012, 0.86, { bevel: 0.004, us: 2 }).pop();
}
// Divisória de borda a borda com vão no corredor. meio: meia largura do vão
export function antepara(S, z, meio = 0.42, o = {}) {
  const g = S.g, P = [[1.778, FL], [1.848, -0.30], [1.865, 0], [1.853, 0.21], [1.800, 0.49], [1.712, 0.74], [1.560, 1.02], [1.330, 1.30], [1.030, 1.55], [0.700, 1.60], [meio, 1.6145]], e = 0.022, yF = 0.115;
  for (const s of [1, -1]) {
    // Parte de baixo forrada de tecido, parte de cima em laminado, com um friso de alumínio no encontro
    const xy = P.map(([x, y]) => [x, y]), corta = (y) => {
      const i = P.findIndex((p) => p[1] >= y), a = P[i - 1], b = P[i], t = (y - a[1]) / (b[1] - a[1]);
      return [a[0] + (b[0] - a[0]) * t, y];
    }, m = corta(yF), baixo = [[meio, FL], ...xy.filter((p) => p[1] < yF), m, [meio, yF]], cima = [[meio, yF], m, ...xy.filter((p) => p[1] > yF)];
    for (const [Q, cor, cam, us] of [[baixo, giz(SEAT2, 0.62), L.TWEED, 7], [cima, PANEL, LISO, GRAO]]) for (const d of [1, -1]) {
      g.set(cor, cam, 1);
      const c = Q.map(([x, y]) => g.v(x * s, y, z + d * e, 0, 0, d, x * us, y * us, y < FL + 0.02 ? 0.6 : 1));
      for (let i = 1; i < c.length - 1; i++) face(g, c[0], c[i], c[i + 1]);
    }
    g.set(srgb(0xbfc4c6), L.BRUSHED, 0.8, 0.85);
    for (const d of [1, -1]) g.push(s * (meio + m[0]) / 2, yF, z + d * e, 0, d > 0 ? 0 : Math.PI, 0), placa(g, m[0] - meio, 0.016, 0.002, [[0, -0.001], [0.0010, 0.0030], [0.0040, 0.0040]], { n: 1, us: 2 }), g.pop();
    // Montante arredondado na beira do corredor
    g.set(giz(PANEL2, 1.05), LISO, 0.8).tube([[s * meio, FL, z], [s * meio, 0.5, z], [s * meio, 1.6145, z]], 0.028, o.leve ? 6 : 12, { flat: 1.0 });
    S.push(s * (meio + 1.72) / 2, 0.5, z).cb((1.72 - meio) / 2, 1.15, 0.05, { mat: 'metal' }).pop();
    if (o.enfeite) {
      // Marca da companhia em relevo e a bolsa de revistas
      for (const d of [1, -1]) {
        decal(S, 'logo', (u, v) => [s * 1.17 + (u - 0.5) * 0.46 * d, 0.905 - v * 0.46, z + d * (e + 0.0015)], [0, 0, d]);
        S.push(s * 1.17, -0.105, z + d * (e + 0.004), 0, d > 0 ? 0 : Math.PI, 0);
        g.set(giz(PANEL2, 0.9), LISO, 0.9);
        placa(g, 0.420, 0.250, 0.030, [[0, -0.004], [0.002, 0.030], [0.010, 0.040], [0.020, 0.042]], { n: 4 });
        g.set(srgb(0xb7472f), L.PAPER, 0.7).push(-0.06, 0.09, 0.020, -0.08, 0, 0.03).box(0.20, 0.22, 0.008, { bevel: 0.001 }).pop();
        S.dc.set(UM, 0).push(0.09, 0.10, 0.026, -0.08, 0, -0.04).sheet(1, 1, (u, v) => [(u - 0.5) * 0.150, (0.5 - v) * 0.215, 0], { rect: dRect('cartao'), normal: () => [0, 0, 1], vira: true }).pop();
        S.pop();
      }
    }
  }
  // Verga por cima do corredor
  g.set(PANEL, LISO, 1);
  extrude(g, [[-meio, 1.455], [meio, 1.455], [meio, 1.6145], [0, 1.624], [-meio, 1.6145]], z - e, z + e, GRAO);
}
// Copa: armário com fornos, compartimentos de carrinho, travas e bancada. Frente virada para +z local
export function copa(S, w, h, d, o = {}) {
  const g = S.g, n = Math.round(w / 0.33), cw = w / n, f = d / 2, ACO = srgb(0xb7bcbe);
  g.set(PANEL, LISO, 1);
  S.bx(0, 0, 0, w, h, d, { bevel: 0.025, us: GRAO, mat: 'metal' });
  g.set(ACO, L.BRUSHED, 0.9, 0.8).push(0, 1.04, f - 0.02).box(w - 0.04, 0.035, 0.12, { bevel: 0.008, us: 2 }).pop();
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * cw, falta = o.falta?.includes(i);
    // Carrinhos na parte de baixo
    if (falta) g.set(C.black, L.PLASTIC, 1).push(x, 0.52, f + 0.002).box(cw - 0.05, 0.94, 0.008, { bevel: 0 }).pop();
    else {
      g.set(ACO, L.BRUSHED, 0.95, 0.75).push(x, 0.52, f + 0.002);
      placa(g, cw - 0.045, 0.92, 0.014, [[0, 0], [0.002, 0.016], [0.010, 0.020], [0.026, 0.020], [0.032, 0.016]], { us: 2 });
      g.pop();
      g.set(C.red, L.PLASTIC, 0.6).push(x, 1.0, f + 0.022, 0, 0, i % 2 ? 0.2 : 1.57).box(0.09, 0.022, 0.016, { bevel: 0.004 }).pop();
      g.set(C.metalD, L.STEEL, 0.7, 0.8).push(x, 0.80, f + 0.032).box(cw * 0.5, 0.02, 0.02, { bevel: 0.006 }).pop();
      g.set(srgb(0x24272a), L.PLASTIC, 0.9).push(x, 0.10, f + 0.021).box(cw - 0.06, 0.05, 0.010, { bevel: 0.003 }).pop();
    }
    // Fornos e gavetas em cima
    g.set(i % 2 ? PANEL2 : ACO, i % 2 ? LISO : L.BRUSHED, 0.9, i % 2 ? 0 : 0.75).push(x, 1.40, f);
    placa(g, cw - 0.04, 0.42, 0.012, [[0, 0], [0.002, 0.012], [0.006, 0.016]], { us: 2 });
    g.pop();
    if (i % 2 === 0) g.set(C.black, L.PLASTIC, 0.15).push(x, 1.42, f + 0.018).box(cw * 0.55, 0.20, 0.008, { bevel: 0.002 }).pop();
    g.set(PANEL2, LISO, 0.95).push(x, 1.80, f);
    placa(g, cw - 0.04, 0.26, 0.012, [[0, 0], [0.002, 0.012], [0.006, 0.016]]);
    g.pop();
    g.set(C.metalD, L.STEEL, 0.6, 0.8).push(x, 1.24, f + 0.024).box(0.07, 0.02, 0.02, { bevel: 0.005 }).pop().push(x, 1.70, f + 0.024).box(0.07, 0.02, 0.02, { bevel: 0.005 }).pop();
  }
}
// Sanitário: cabine fechada com porta dobrável. Frente virada para +z local
export function sanitario(S, w, h, d) {
  const g = S.g, f = d / 2;
  g.set(PANEL, LISO, 1);
  S.bx(0, 0, 0, w, h, d, { bevel: 0.02, us: GRAO, mat: 'metal' });
  for (const s of [-1, 1]) {
    g.set(giz(PANEL2, 1.1), LISO, 0.95).push(s * 0.155, 0.98, f, 0, s * 0.05, 0);
    placa(g, 0.302, 1.88, 0.014, [[0, 0], [0.002, 0.014], [0.006, 0.018]]);
    g.pop();
  }
  g.set(C.metalD, L.BRUSHED, 0.8, 0.8).push(0.02, 1.0, f + 0.03).box(0.05, 0.12, 0.02, { bevel: 0.006 }).pop();
  g.set(srgb(0x3f7f52), L.PLASTIC, 0.6).push(0.02, 1.13, f + 0.026).box(0.07, 0.03, 0.01, { bevel: 0.002 }).pop();
}
