// Física de água: pontos de empuxo no casco que seguem cada onda, arrasto maior de lado que de proa, remada, leme, zinga, vela e âncora.
import { Quaternion, Vector3 } from 'three';
import { angDiff, clamp, damp, lerp } from '../utils/math.js';
import { FX } from '../world/particles.js';
import { passoVela } from './vela.js';
import { PUXA, pontaDaPa } from './remos.js';

const G = 9.81, _q = new Quaternion(), _u = new Vector3(), _f = new Vector3(), _a = new Vector3(), _w = new Vector3(), im = { x: 0, y: 0, z: 0 }, pt = { x: 0, y: 0, z: 0 }, _fl = { x: 0, z: 0 }, _p = [0, 0, 0];
export const CORDA = 17; // comprimento da corda da âncora

// Nível da água para um barco neste ponto; sem água, bem abaixo do chão
export const nivel = (g, x, z) => {
  const w = g.waterY(x, z);
  return w > -900 ? w : -1e4;
};
export const fundura = (g, x, z) => nivel(g, x, z) - g.floorY(x, z);

export function passoAgua(V, dt) {
  const { rb, E, g, e, S } = V, H = E.casco, p = rb.translation(), q = rb.rotation(), lv = rb.linvel(), av = rb.angvel(), com = rb.worldCom(), M = V.massa, ref = E.massa + E.piloto, dono = !!V.dono, gente = dono || V.conves > 0;
  _q.set(q.x, q.y, q.z, q.w);
  _u.set(0, 1, 0).applyQuaternion(_q);
  _f.set(0, 0, 1).applyQuaternion(_q);
  const fl = Math.hypot(_f.x, _f.z) || 1, fx = _f.x / fl, fz = _f.z / fl, lx = fz, lz = -fx;
  // ---- Empuxo: cada ponto sente a onda dele ----
  const F = (V.flut ??= H.pontos.map(() => -1e9)), cheio = V.hp > 0 ? 1 : 0.5;
  let imersa = 0, solo = 0, sf = 0, sl = 0, zz = 0, xx = 0, fundo = 1e9, no = 0;
  for (let i = 0; i < F.length; i++) {
    const c = H.pontos[i];
    _a.set(c[0], c[1], c[2]).applyQuaternion(_q);
    const x = p.x + _a.x, y = p.y + _a.y, z = p.z + _a.z, w = nivel(g, x, z), chao = g.floorY(x, z), d = w - y;
    // Quanto a superfície subiu debaixo deste ponto, contando que ele também andou pela onda
    const wv = F[i] > -900 && w > -900 ? clamp((w - F[i]) / dt, -3.5, 3.5) : 0;
    F[i] = w;
    fundo = Math.min(fundo, y - chao);
    if (y - chao < 0.06) solo++;
    if (d <= 0) continue;
    const k = Math.min(d / H.calado, 2.8), rx = x - com.x, rz = z - com.z, vy = lv.y + av.z * rx - av.x * rz;
    im.x = im.z = 0;
    im.y = c[3] * (ref * G * k * cheio - M * H.amort * (vy - wv) * Math.min(1, k)) * dt;
    pt.x = x;
    pt.y = y + Math.min(d, H.calado) * 0.6;
    pt.z = z;
    rb.applyImpulseAtPoint(im, pt, true);
    imersa += c[3] * Math.min(1.3, k);
    no += c[3];
    sf += c[3] * c[2] * w;
    sl += c[3] * c[0] * w;
    zz += c[3] * c[2] * c[2];
    xx += c[3] * c[0] * c[0];
  }
  // Empurrado a pé: anda no rumo da água e vai apontando para lá
  const L = V.lanca;
  if (L) {
    L.t -= dt;
    const k = Math.min(1, dt * 40), r = Math.atan2(fx, fz), e = angDiff(r, L.a), alvo = Math.abs(e) > Math.PI / 2 ? angDiff(0, e - Math.PI) : e;
    rb.setLinvel({ x: lerp(lv.x, Math.sin(L.a) * L.v, k), y: lv.y, z: lerp(lv.z, Math.cos(L.a) * L.v, k) }, true);
    rb.setAngvel({ x: av.x, y: lerp(av.y, clamp(alvo * 1.4, -0.7, 0.7), k), z: av.z }, true);
    if (L.t <= 0) V.lanca = null;
  }
  S.solo = solo;
  S.boia = imersa;
  S.fundo = fundo;
  V.imerso = 0;
  V.tomba = _u.y < 0.3;
  if (imersa <= 0.02) {
    S.v = lv.x * fx + lv.z * fz;
    return;
  }
  const agua = Math.min(1, imersa);
  // ---- Correnteza e arrasto ----
  g.world.flowAt(p.x, p.z, _fl);
  const cor = gente ? 1 : 0.25, ux = lv.x - _fl.x * cor, uz = lv.z - _fl.z * cor, vf = ux * fx + uz * fz, vl = ux * lx + uz * lz;
  S.v = vf;
  S.corre = Math.hypot(_fl.x, _fl.z);
  // Largado, o casco vazio perde o embalo em poucos metros
  const lar = gente ? 0 : 1.7;
  let af = -(H.frente[0] * vf + H.frente[1] * vf * Math.abs(vf)) - lar * vf, al = -(H.lado[0] * vl + H.lado[1] * vl * Math.abs(vl)) - lar * vl;
  // Ladeira da onda: puxa para baixo dela, e na descida o barco pega embalo
  if (no > 0.9) {
    af -= G * 0.55 * clamp(sf / zz, -0.5, 0.5);
    al -= G * 0.40 * clamp(sl / (xx || 1), -0.5, 0.5);
  }
  // ---- Quem empurra ----
  if (E.remo) af += rema(V, dt, vf);
  if (E.comando === 'jangada') af += veleja(V, dt, vf, lv, fx, fz, lx, lz);
  // ---- Fica onde foi deixado: preso na âncora ou, sem ninguém, quase parado no lugar ----
  let hx = 0, hz = 0;
  if (S.ancora) {
    const A = S.ancora, dx = A.x - p.x, dz = A.z - p.z, D = Math.hypot(dx, dz), folga = 1.2 + 0.38 * Math.max(0, p.y - A.y);
    S.estica = clamp((D - folga * 0.7) / (folga * 0.5));
    if (D > folga) {
      const k = Math.min(7, (D - folga) * 2.2), a = (lv.x * dx + lv.z * dz) / D;
      hx = (dx / D) * (k - Math.min(0, a) * 1.6);
      hz = (dz / D) * (k - Math.min(0, a) * 1.6);
    }
    V.fica = null;
  } else if (gente) V.fica = null;
  else if (V.fica) {
    const dx = V.fica[0] - p.x, dz = V.fica[1] - p.z, D = Math.hypot(dx, dz);
    if (D > 1.1) {
      const k = Math.min(3, (D - 1.1) * 0.6);
      hx = (dx / D) * k;
      hz = (dz / D) * k;
    }
  } else if (Math.hypot(ux, uz) < 0.35) V.fica = [p.x, p.z];
  // Borda do mapa: a corrente devolve
  const far = Math.hypot(p.x, p.z);
  if (far > 985) {
    hx -= (p.x / far) * (far - 985) * 0.5;
    hz -= (p.z / far) * (far - 985) * 0.5;
  }
  // Tudo o que puxa o barco: remo, vela, corrente, corda e arrasto
  const J = ref * agua * dt * (0.55 + 0.45 * (M / ref));
  im.x = (fx * af + hx) * J;
  im.y = 0;
  im.z = (fz * af + hz) * J;
  rb.applyImpulse(im, true);
  // De lado, a água empurra embaixo: o barco inclina para fora na curva
  im.x = lx * al * J;
  im.z = lz * al * J;
  pt.x = com.x;
  pt.y = lerp(com.y, p.y + H.calado * 0.5, H.aderna ?? 0.5);
  pt.z = com.z;
  rb.applyImpulseAtPoint(im, pt, true);
  // ---- Rumo ----
  const T = E.leme, manda = dono ? clamp(e.vira, -1, 1) : 0, quer = manda * (T[0] + T[1] * clamp(Math.abs(vf) / 2.4)) * (vf < -0.4 && E.comando === 'jangada' ? -1 : 1), Iy = M * E.raio[1] ** 2, ganho = manda ? T[2] : T[2] * 0.55;
  S.giro = damp(S.giro, manda * 0.5, 8, dt);
  im.x = im.z = 0;
  im.y = Iy * clamp((quer - av.y) * ganho, -4, 4) * agua * dt;
  rb.applyTorqueImpulse(im, true);
  // Peso de quem está em pé no convés, neste passo
  if (V.peso) {
    V.peso = false;
    im.y = -68 * G * dt * 0.8;
    pt.x = V.pisa.x;
    pt.y = V.pisa.y;
    pt.z = V.pisa.z;
    rb.applyImpulseAtPoint(im, pt, true);
  }
  V.conves = Math.max(0, (V.conves || 0) - dt);
}

// ---- Remada: devolve a aceleração para a frente ----
function rema(V, dt, vf) {
  const { E, S, e, g } = V, C = E.remo, R = (S.remo ??= { f: 0, lado: 1, x: 1, k: 0, n: 0, dir: 1, freia: 0, ativo: false }), dono = !!V.dono;
  const gira = Math.abs(e.vira) > 0.3, quer = dono && !e.freio && (e.acel > 0.12 || e.re || (gira && Math.abs(vf) < 1.4));
  // Forçar cansa; sem fôlego, volta ao ritmo calmo
  S.forte = quer && e.forte && !e.re && !g.surv.tired && g.surv.spend(C.custo * dt, 0.5) ? 1 : 0;
  R.freia = damp(R.freia, dono && e.freio ? 1 : 0, 9, dt);
  const T = lerp(C.T[0], C.T[1], (S.ritmo = damp(S.ritmo ?? 0, S.forte, 4, dt)));
  S.T = T;
  if (quer && !R.ativo) {
    R.ativo = true;
    R.f = 0;
    R.n = 0;
    if (gira) R.lado = e.vira > 0 ? -1 : 1;
  }
  R.k = damp(R.k, quer || R.freia > 0.3 || (R.ativo && R.f < 0.7) ? 1 : 0, quer ? 10 : 5, dt);
  // Trocando de lado, a remada espera o remo atravessar
  const troca = !C.duplo && Math.abs(R.x - R.lado) > 0.25;
  if (!C.duplo) R.x += clamp(R.lado - R.x, -dt * 5.2, dt * 5.2);
  else R.x = R.lado;
  let a = 0;
  if (R.ativo && !troca && !e.freio) {
    const f0 = R.f;
    R.f += dt / T;
    if (f0 < PUXA[0] && R.f >= PUXA[0]) entra(V, R);
    if (f0 < PUXA[1] && R.f >= PUXA[1]) pinga(V);
    if (R.f > PUXA[0] && R.f < PUXA[1] && quer) {
      const u = (R.f - PUXA[0]) / (PUXA[1] - PUXA[0]), H = E.casco.frente, alvo = e.re ? C.re : lerp(C.v[0], C.v[1], S.ritmo) * (e.acel > 0.12 ? lerp(0.45, 1, e.acel) : 0.28) * (g.surv.tired ? 0.7 : 1);
      // Força que, na média da remada, iguala o arrasto na velocidade pedida
      a = ((H[0] * alvo + H[1] * alvo * alvo) / ((PUXA[1] - PUXA[0]) * 0.72)) * Math.sin(u * Math.PI) ** 0.7 * (e.re ? -1 : 1);
    }
    if (R.f >= 1) {
      R.f -= 1;
      R.n++;
      if (!quer) {
        R.ativo = false;
        R.f = 0;
      }
      R.dir = e.re ? -1 : 1;
      // Duas pás: um lado de cada vez. Uma pá: três remadas de cada lado, ou só do lado de fora da curva
      if (C.duplo) R.lado = -R.lado;
      else if (gira) R.lado = (e.vira > 0 ? -1 : 1) * (e.re ? -1 : 1);
      else if (R.n >= 3) {
        R.lado = -R.lado;
        R.n = 0;
      }
    }
  } else if (!R.ativo) R.dir = e.re ? -1 : 1;
  // Remo parado na água segura o barco
  if (R.freia > 0.3) a -= vf * 1.15 * R.freia;
  S.cad = damp(S.cad, R.ativo ? 60 / T : 0, 3, dt);
  S.solta = Math.max(0, S.solta - dt);
  return a;
}
// A pá entra: som, respingo e um balanço leve do casco
function entra(V, R) {
  const { g, S } = V, o = pontaDaPa(V, _p), w = V.pt(o[0], o[1], o[2], _w), y = nivel(g, w.x, w.z), k = S.forte ? 1 : 0.6;
  V.evento('remada', { f: k, lado: R.lado });
  S.rem = (S.rem || 0) + 1;
  if (y < -900) return;
  g.parts.splash(w.x, y, w.z, 0.09 + 0.13 * k);
  V.rb.applyTorqueImpulse({ x: _f.x * -R.lado * V.massa * 0.035 * k, y: 0, z: _f.z * -R.lado * V.massa * 0.035 * k }, true);
}
// A pá sai pingando
function pinga(V) {
  const { g } = V, o = pontaDaPa(V, _p), w = V.pt(o[0], o[1], o[2], _w), y = nivel(g, w.x, w.z);
  if (y < -900) return;
  for (let i = 0; i < 5; i++) g.parts.spawn(w.x + (Math.random() - 0.5) * 0.2, y + 0.08 + Math.random() * 0.16, w.z + (Math.random() - 0.5) * 0.2, V.lv.x * 0.6, 0.5 + Math.random() * 0.7, V.lv.z * 0.6, FX.drop);
}

// ---- Jangada: vela, remo de governo e zinga ----
function veleja(V, dt, vf, lv, fx, fz, lx, lz) {
  const { E, S, e, g, rb } = V, dono = !!V.dono, N = passoVela(V, dt, lv, { x: fx, z: fz }, { x: lx, z: lz }), ref = E.massa + E.piloto;
  // Corda frouxa: o pano bate e quase não puxa
  S.folga = damp(S.folga ?? 0, dono && e.freio ? 1 : 0, 6, dt);
  const F = N * (1 - 0.9 * S.folga) * (V.hp > 0 ? 1 : 0);
  S.puxa = F;
  // O vento de lado inclina a jangada para o lado protegido
  const h = Math.abs(F) * 1.5 * Math.sin(clamp((S.vb ?? 0) / 57.3, 0, Math.PI)) * (S.vl || 1);
  im.x = -fx * h * dt;
  im.y = 0;
  im.z = -fz * h * dt;
  rb.applyTorqueImpulse(im, true);
  let a = F / ref;
  // Zinga: o remo de popa vai e volta e empurra devagar, com ou sem vento
  const z = dono && Math.abs(e.acel) > 0.3 ? Math.sign(e.acel) : 0;
  S.zinga = damp(S.zinga ?? 0, Math.abs(z), 6, dt);
  if (S.zinga > 0.02) {
    const f0 = S.ped, H = E.casco.frente, v = E.zinga;
    S.ped = (S.ped + (dt / 0.95) * Math.PI * 2) % (Math.PI * 2);
    a += z * (H[0] * v + H[1] * v * v) * 1.5 * Math.abs(Math.cos(S.ped));
    if (z && Math.floor(f0 / Math.PI) !== Math.floor(S.ped / Math.PI)) {
      V.evento('remada', { f: 0.45, lado: S.ped < Math.PI ? 1 : -1 });
      S.rem = (S.rem || 0) + 1;
    }
  }
  const n = nivel(g, V.G.position.x, V.G.position.z);
  S.prof = n > -900 ? n - g.floorY(V.G.position.x, V.G.position.z) : 0;
  return a;
}

// ---- Pôr na água ----
// Rumo mais curto até onde o barco já boia: { a, d } ou null
export function rumoDaAgua(g, x, z, fundo, R = 18) {
  let b = null;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    for (let r = 0.6; r <= (b ? b.d - 0.1 : R); r += 0.6) if (fundura(g, x + s * r, z + c * r) >= fundo) {
      b = { a, d: r };
      break;
    }
  }
  return b;
}

// ---- Âncora ----
// Joga a pedra onde o barco está; devolve o motivo quando não dá
export function lancaAncora(V) {
  const g = V.g, E = V.E, k = V.pt(E.ancora[0] - 0.35, 0, E.ancora[2], _w), y = nivel(g, k.x, k.z), f = g.floorY(k.x, k.z);
  if (y < -900 || y - f < 0.15) return 'Aqui não há água para a âncora';
  if (y - f > CORDA * 0.8) return 'Fundo demais: a corda não alcança';
  V.S.ancora = { x: k.x, y: f + 0.16, z: k.z };
  V.S.cai = { y: y + 0.3, v: 0 };
  V.evento('ancora', { on: 1 });
  g.parts.splash(k.x, y, k.z, 0.7);
  return null;
}
export function recolheAncora(V) {
  V.S.ancora = V.S.cai = null;
  V.S.estica = 0;
  V.evento('ancora', { on: 0 });
}
