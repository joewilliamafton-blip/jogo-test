// Ímã dos móveis e objetos: costas na parede, no canto, lado a lado com outro móvel e sempre no esquadro da casa.
const RETO = Math.PI / 2, FOLGA = 0.03, PASSO = 0.3; // quarto de volta, vão mínimo, malha no meio do piso

// Giro mais perto de a que fica no esquadro de ref
export const esquadro = (a, ref) => ref + Math.round((a - ref) / RETO) * RETO;
// Metade do tamanho de uma caixa girada, medida numa direção do chão
export const meia = (h, yaw, x, z) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return h[0] * Math.abs(c * x - s * z) + h[2] * Math.abs(s * x + c * z);
};
// O ímã mais perto de v, entre os que não caem em cima de outro móvel; sem nenhum no alcance, anda de dez em dez centímetros
function gruda(v, L, livre) {
  let o = null;
  for (const q of L) if (Math.abs(q.v - v) < q.a && (!livre || livre(q.v)) && (!o || Math.abs(q.v - v) - (q.f || 0) < Math.abs(o.v - v) - (o.f || 0))) o = q;
  return o || { v: Math.round(v * 10) / 10 };
}

// Paredes em pé perto do ponto, na altura de quem está no chão y: centro, direção, frente, meia largura e meia grossura
export function muros(bases, x, y, z, r = 3.4) {
  const L = [];
  for (const b of bases) {
    if (Math.hypot(b.x - x, b.z - z) > b.r + r) continue;
    for (const p of b.L) {
      if (p.o === 2 || !['parede', 'janela', 'porta', 'mureta'].includes(p.k)) continue;
      const { c, u, h, y0, y1 } = p.cx[0], e = p.o === 1 ? 1 : 0;
      if (y0 > y + 0.35 || y1 < y + 0.4 || Math.hypot(c[0] - x, c[2] - z) > r) continue;
      L.push({ p, b, x: c[0], z: c[2], tx: u[e][0], tz: u[e][2], nx: u[2][0], nz: u[2][2], l: h[e], e: h[2] + 0.02, porta: p.k === 'porta' && !p.o });
    }
  }
  return L;
}

// Onde fica o móvel para quem olha o ponto (x, z) do chão y.
// half: metades da caixa; costas: vai para a parede; olhar: giro que deixa a frente para o jogador; rot: quartos de volta pedidos;
// alvo: peça que o olhar acertou; P: jogador; chao: casa dona do piso; W: paredes; O: outros móveis { x, z, yaw, half, id }
export function encaixa({ half, costas, x, z, olhar, rot, alvo, P, chao, W, O }) {
  let w = costas ? W.find((q) => q.p === alvo && !q.porta) : null, lado = 0;
  if (w) lado = Math.sign((P.x - w.x) * w.nx + (P.z - w.z) * w.nz) || 1;
  else if (costas) {
    // A parede mais próxima puxa o móvel quando as costas dele chegam perto
    let d = 0.6;
    for (const q of W) {
      if (q.porta) continue;
      const n = (x - q.x) * q.nx + (z - q.z) * q.nz, t = Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz), v = Math.max(0, Math.abs(n) - q.e - (rot & 1 ? half[0] : half[2])) + Math.max(0, t - q.l) * 2;
      if (v < d) d = v, w = q, lado = Math.sign(n) || 1;
    }
  }
  if (w) {
    const nx = w.nx * lado, nz = w.nz * lado, yaw = Math.atan2(nx, nz) + rot * RETO, fundo = meia(half, yaw, nx, nz), larg = meia(half, yaw, w.tx, w.tz), n = w.e + fundo + FOLGA, s = (x - w.x) * w.tx + (z - w.z) * w.tz;
    const L = [{ v: 0, a: 0.12 }, { v: w.l - larg, a: 0.12 }, { v: larg - w.l, a: 0.12 }], cheio = [];
    // toca: distância entre centros em que os dois se encostam. Por cima dele o móvel é empurrado; ao lado, puxado de perto
    const ima = (a, toca, perto, f, k) => {
      const m = Math.sign(s - a) || 1, d = Math.abs(s - a);
      for (const q of d < toca ? [m, -m] : [m]) L.push({ v: a + q * (toca + FOLGA), a: d < toca ? toca * 2 + 0.1 : perto, f, k });
    };
    // Canto: a outra parede que cruza esta
    for (const q of W) {
      if (q.porta || Math.abs(q.nx * w.tx + q.nz * w.tz) < 0.9) continue;
      if (Math.abs((q.x - w.x) * nx + (q.z - w.z) * nz - n) < q.l + 0.1) ima((q.x - w.x) * w.tx + (q.z - w.z) * w.tz, q.e + larg, 0.5, 0.2, 'canto');
    }
    // Lado a lado com o vizinho encostado na mesma parede
    for (const o of O) {
      const a = (o.x - w.x) * w.tx + (o.z - w.z) * w.tz, ow = meia(o.half, o.yaw, w.tx, w.tz) + larg;
      if (Math.abs((o.x - w.x) * nx + (o.z - w.z) * nz - n) > fundo + meia(o.half, o.yaw, nx, nz) - 0.05) continue;
      cheio.push([a, ow]);
      ima(a, ow, 0.35, 0.1, 'lado' + o.id);
    }
    const q = gruda(Math.max(-w.l, Math.min(w.l, s)), L, (v) => cheio.every(([a, d]) => Math.abs(v - a) > d - 0.02));
    return { x: w.x + w.tx * q.v + nx * n, z: w.z + w.tz * q.v + nz * n, yaw, onde: `parede ${w.p.id} ${q.k || ''}` };
  }
  // Longe das paredes: no esquadro do piso, da casa ao lado ou do objeto vizinho
  const ref = chao ? chao.yaw : W.length ? W[0].b.yaw : O.length ? O[0].yaw : null;
  if (ref === null) return null;
  const yaw = esquadro(olhar, ref) + rot * RETO, c = Math.cos(ref), s = Math.sin(ref), o0 = chao || { x: 0, z: 0 }, dx = x - o0.x, dz = z - o0.z;
  let a = dx * c - dz * s, e = dx * s + dz * c, onde = '';
  const ha = meia(half, yaw, c, -s), he = meia(half, yaw, s, c);
  for (const o of O) {
    const X = o.x - o0.x, Z = o.z - o0.z, oa = X * c - Z * s, oe = X * s + Z * c, ka = meia(o.half, o.yaw, c, -s) + ha, ke = meia(o.half, o.yaw, s, c) + he, va = Math.abs(a - oa) - ka, ve = Math.abs(e - oe) - ke;
    if (Math.max(va, ve) > 0.4) continue;
    // Encosta pelo lado mais livre e alinha pelo meio ou pela beirada
    if (va > ve) a = oa + Math.sign(a - oa || 1) * (ka + FOLGA), e = gruda(e, [{ v: oe, a: 0.3 }, { v: oe + ke - 2 * he, a: 0.3 }, { v: oe - ke + 2 * he, a: 0.3 }]).v;
    else e = oe + Math.sign(e - oe || 1) * (ke + FOLGA), a = gruda(a, [{ v: oa, a: 0.3 }, { v: oa + ka - 2 * ha, a: 0.3 }, { v: oa - ka + 2 * ha, a: 0.3 }]).v;
    onde = `lado ${o.id}`;
    break;
  }
  if (!onde && chao) a = Math.round(a / PASSO) * PASSO, e = Math.round(e / PASSO) * PASSO, onde = 'casa';
  return { x: o0.x + a * c + e * s, z: o0.z - a * s + e * c, yaw, onde };
}

// O móvel ficaria no caminho de uma porta?
export const tampa = (W, half, x, z, yaw) => W.some((q) => q.porta && Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz) < 0.42 + meia(half, yaw, q.tx, q.tz) && Math.abs((x - q.x) * q.nx + (z - q.z) * q.nz) < 0.6 + meia(half, yaw, q.nx, q.nz));
