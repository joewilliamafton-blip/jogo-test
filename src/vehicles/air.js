// Física do ar. Planador: a asa sustenta conforme a velocidade do ar, estola devagar demais, plana, sobe na encosta e na corrente quente; no chão, quem corre é a pessoa.
// Balão: ar quente levanta, o vento de cada altura leva. Ultraleve: a mesma asa com motor, hélice e rodas.
import { Euler, Quaternion, Vector3 } from 'three';
import { bus } from '../utils/events.js';
import { angDiff, approach, clamp, damp, lerp } from '../utils/math.js';
import { smoothstep } from '../utils/noise.js';
import { GROUP } from '../physics/physics-world.js';
import { ares, ventoAlto, GIRO } from './ares.js';
import { passoTerra } from './land.js';
import { nivel } from './water.js';

const G = 9.81, RHO = 1.2, ZERO = { x: 0, y: 0, z: 0 }, _w = new Vector3(), _q = new Quaternion(), _qd = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ'), _d = new Vector3(), _n = new Vector3(), _l = new Vector3(), _u = new Vector3(), _f = new Vector3(), _s = new Vector3(), im = { x: 0, y: 0, z: 0 }, av = { x: 0, y: 0, z: 0 };

// Caixas da asa. modo 0: sem ninguém, a armação apoia no chão; 1: nos ombros de quem corre; 2: voando, bate em tudo
export function asas(V, modo) {
  if (V.modoA === modo) return;
  V.modoA = modo;
  for (const [c, q] of V.asas) {
    if (q === 3) c.setEnabled(modo === 0);
    else c.setCollisionGroups(modo === 2 || (modo === 0 && q === 2) ? GROUP.VEIC : GROUP.ASA);
  }
}
// Alguém pegou o comando
export function embarca(V) {
  const S = V.S;
  if (V.E.comando === 'balao') {
    if (!lenhaDe(V)) V.avisa('Sem lenha não há voo. Ponha lenha na bagagem do cesto ou leve na mochila.');
    return;
  }
  S.rumo = undefined;
  S.quer = undefined;
  S.fi = S.deita = S.estol = S.semChao = S.demais = S.empina = S.ped = S.voaT = 0;
  S.carga = 1;
  S.voa = S.corpoOn = false;
  if (V.E.comando === 'planador') {
    asas(V, 1);
    V.gonzo?.setEnabled(false);
  }
  if (V.E.motor && !V.falta && !V.g.veic.sabe.has(V.k)) {
    V.g.veic.sabe.add(V.k);
    V.avisa('Segure o motor até o fim, corra em linha reta e puxe para trás para subir', 'info');
  }
}
export function passoAr(V, dt) {
  if (V.E.comando === 'balao') return balao(V, dt);
  return V.E.motor ? ultraleve(V, dt) : planador(V, dt);
}
// Chão debaixo do veículo: { y, nx, ny, nz } a até `max` metros da origem; água também conta como fundo
function chao(V, p, max) {
  const g = V.g, h = g.phys.cast(p.x, p.y + 0.7, p.z, 0, -1, 0, 0.7 + max, GROUP.Q_ALL, V.gonzo, undefined, V.rb);
  return h && h.ny > 0.3 ? h : null;
}
// Altura acima do que houver embaixo: relevo, água ou obra
const altura = (V, p, h) => p.y - (h ? h.y : Math.max(V.g.world.heightAt(p.x, p.z), nivel(V.g, p.x, p.z)));

// Vira o corpo físico para o rumo, a arfagem e a inclinação pedidos, sem passar do ponto
function aponta(rb, yaw, sobe, inclina, pressa, dt, lim = 3.4) {
  const q = rb.rotation();
  _q.set(q.x, q.y, q.z, q.w);
  _qd.setFromEuler(_e.set(-sobe, yaw, -inclina, 'YXZ')).multiply(_q.invert());
  if (_qd.w < 0) _qd.set(-_qd.x, -_qd.y, -_qd.z, -_qd.w);
  const s = Math.hypot(_qd.x, _qd.y, _qd.z), a = 2 * Math.atan2(s, _qd.w), k = s > 1e-5 ? (Math.min(a * pressa, lim, a / dt) / s) : 0, w = rb.angvel(), m = 1 - Math.exp(-16 * dt);
  av.x = lerp(w.x, _qd.x * k, m);
  av.y = lerp(w.y, _qd.y * k, m);
  av.z = lerp(w.z, _qd.z * k, m);
  rb.setAngvel(av, true);
}

// ---- A asa ----
// Velocidade do ar na asa, sustentação e arrasto. quer: coeficiente de sustentação pedido. Deixa em S o que o painel mostra
function sustenta(V, dt, lv, quer, inclina, extra, forca = 1) {
  const { rb, E, S } = V, A = E.asa, M = V.massa;
  _d.set(lv.x - S.ar3.x, lv.y - S.ar3.y, lv.z - S.ar3.z);
  const v = _d.length();
  S.va = v;
  if (v < 0.6) return 0;
  _d.multiplyScalar(1 / v);
  // Para cima da asa: perpendicular ao ar que chega, deitado conforme a inclinação
  _n.set(0, 1, 0).addScaledVector(_d, -_d.y);
  if (_n.lengthSq() < 0.01) _n.set(Math.sin(S.rumo), 0, Math.cos(S.rumo));
  _n.normalize();
  _l.crossVectors(_n, _d);
  _n.multiplyScalar(Math.cos(inclina)).addScaledVector(_l, Math.sin(inclina));
  const inteira = V.hp > 0 ? 1 : 0.4, cl = clamp(quer, -0.15, A.cmax * inteira), qS = 0.5 * RHO * v * v * A.area * forca, L = Math.min(qS * cl, M * G * 3.2), D = qS * (A.cd0 + extra + A.k * cl * cl);
  S.cl = cl;
  S.planeio = D > 0 ? L / D : 0;
  const Dm = Math.min(D * dt, M * v * 0.5);
  im.x = _n.x * L * dt - _d.x * Dm;
  im.y = _n.y * L * dt - _d.y * Dm;
  im.z = _n.z * L * dt - _d.z * Dm;
  rb.applyImpulse(im, true);
  return L;
}
// Coeficiente que leva à velocidade pedida: mergulha se está lento, sobe se está rápido, e vira conforme a inclinação
function pilota(V, lv, alvo, inclina, dt) {
  const { E, S } = V, A = E.asa, v = Math.max(S.va, 3), c0 = (2 * V.massa * G) / (RHO * A.area * alvo * alvo), g0 = -Math.asin(clamp((A.cd0 + A.k * c0 * c0) / c0, 0, 0.9));
  const sobe = Math.asin(clamp((lv.y - S.ar3.y) / v, -1, 1)), quer = g0 + clamp((v - alvo) * 0.052, -0.6, 0.5) + (S.empina || 0), n = Math.cos(sobe) + ((clamp(quer, -0.95, 0.75) - sobe) * 1.7 * v) / G;
  S.gama = sobe;
  // Curva não aperta de repente: a carga segue com um pouco de atraso
  S.carga = damp(S.carga ?? 1, clamp(n / Math.max(0.5, Math.cos(inclina)), -0.1, 2.6), 9, dt);
  return (2 * V.massa * G * S.carga) / (RHO * A.area * v * v);
}
// Até onde o planeio chega no rumo de agora, em metros
function alcance(V, p) {
  const { g, S } = V, w = g.world, L = clamp(S.planeioM || 7, 2, 14), s = Math.sin(S.rumo), c = Math.cos(S.rumo);
  for (let d = 20; d < 1600; d += 20) {
    const x = p.x + s * d, z = p.z + c * d;
    if (Math.max(w.heightAt(x, z), nivel(g, x, z), 0) > p.y - d / L) return d;
  }
  return 1600;
}
function mede(V, dt, p, h, lv) {
  const S = V.S;
  S.alt = h;
  S.nivel = p.y;
  S.vz = damp(S.vz ?? 0, lv.y, 5, dt);
  S.chao = Math.hypot(lv.x, lv.z);
  S.planeioM = damp(S.planeioM ?? 7, S.ar3.y > -9 && lv.y < -0.25 ? clamp(S.chao / -lv.y, 1, 16) : 14, 0.8, dt);
  S.tA = (S.tA || 0) - dt;
  if (S.tA <= 0) {
    S.tA = 0.25;
    S.alcance = h > 1 ? alcance(V, p) : 0;
  }
}

function planador(V, dt) {
  const { rb, E, g, e, S } = V, A = E.asa, p = rb.translation(), lv = rb.linvel(), M = V.massa, dono = !!V.dono;
  S.ar3 ??= new Vector3();
  ares(g, p.x, p.y, p.z, S.ar3);
  const PE = dono ? E.pe : 0, H = chao(V, p, PE + 0.45), alt = altura(V, p, H) - PE, perto = !!H && alt < 0.10 && lv.y < 3;
  if (S.rumo === undefined) {
    const q = rb.rotation();
    _f.set(0, 0, 1).applyQuaternion(_q.set(q.x, q.y, q.z, q.w));
    S.rumo = Math.atan2(_f.x, _f.z);
  }
  if (!dono) {
    // Largado no ar, cai feito folha; no chão, assenta na inclinação dele
    const v = Math.hypot(lv.x, lv.y, lv.z);
    S.solo = H && p.y - H.y < 0.14 ? 4 : 0;
    S.va = S.vz = S.alt = S.v = 0;
    S.voa = false;
    if (S.solo && v < 3.4) return assenta(V, dt, p);
    const D = Math.min(0.5 * RHO * 9 * v * v * dt, M * v * 0.5) / (v || 1);
    rb.applyImpulse({ x: -lv.x * D * 0.25, y: -lv.y * D, z: -lv.z * D * 0.25 }, true);
    aponta(rb, S.rumo, -0.12, 0, 1.6, dt, 1.2);
    return;
  }
  // Desceu na água: a asa boia e a pessoa nada
  if (V.imerso > 0.12) {
    V.evento('agua', { f: 0.8 });
    g.parts.splash(p.x, p.y + V.imerso, p.z, 1);
    V.avisa('Caiu na água. A asa boia: puxe para a margem com uma corda.');
    g.veic.desce({ ja: true });
    return;
  }
  const voava = S.voa;
  S.solo = perto ? 4 : 0;
  S.semChao = perto ? 0 : (S.semChao || 0) + dt;
  if (!voava && S.semChao > 0.22 && S.va > 5.2) decola(V);
  if (voava && perto && pousa(V, lv, H)) return;
  // A asa só encosta em parede e relevo quando já ganhou altura: na corrida e no pouso a ponta passa por cima do barranco
  asas(V, S.voa && (alt > 2.4 || (V.modoA === 2 && alt > 1.5)) ? 2 : 1);
  // Presa num paredão, sem ar e sem chão: a pessoa se solta
  S.preso = S.voa && S.va < A.v[0] * 0.8 && Math.hypot(lv.x, lv.y, lv.z) < 2 ? (S.preso || 0) + dt : 0;
  if (S.preso > 1.1) {
    S.preso = 0;
    V.avisa('A asa enroscou no paredão');
    g.veic.desce({ cai: true });
    return;
  }
  let mais = Math.max(0, e.acel, e.forte ? 1 : 0);
  const menos = Math.max(0, -e.acel, e.freio);
  // Quem decola ainda está com o botão de correr apertado: só mergulha depois de soltar
  if (S.voa && !S.solta) {
    if (mais < 0.1 || S.voaT > 5) S.solta = true;
    else mais = 0;
  }
  // O corpo só esbarra no chão depois que a asa subiu para os ombros
  const firme = alt > -0.14;
  if (V.gonzo && firme !== S.corpoOn) V.gonzo.setEnabled(S.corpoOn = firme);
  if (S.voa) {
    // ---- Voando ----
    const baixo = 1 - smoothstep(2.5, 7, alt), vmin = A.v[0], calmo = A.v[1];
    S.quer = damp(S.quer ?? calmo, mais ? lerp(calmo, A.v[2], mais) : lerp(calmo, vmin, Math.max(menos, baixo * 0.75)), 3.2, dt);
    // Deitar demais quase parado derruba: a inclinação possível cresce com a velocidade
    const lim = A.vira * clamp((S.va - 5) / 4) * (1 - 0.45 * baixo);
    S.fi = damp(S.fi || 0, e.vira * lim, e.vira ? 2.6 : 3.2, dt);
    const alvo = S.quer / Math.sqrt(Math.cos(S.fi)), cl = pilota(V, lv, alvo, S.fi, dt);
    // Encostando no chão com a barra empurrada: a asa segura até a última hora
    S.estol = damp(S.estol || 0, cl > A.cmax * 1.02 && S.va < vmin * 1.02 ? 1 : 0, 5, dt);
    sustenta(V, dt, lv, S.estol > 0.5 ? A.cmax * 0.82 : cl, S.fi, (1 - (S.deita || 0)) * 0.03 + (S.estol || 0) * 0.08);
    if (S.va > 2) S.rumo = Math.atan2(_d.x, _d.z);
    S.deita = damp(S.deita || 0, alt < 5 && (menos > 0.3 || lv.y < -0.4) && S.voaT > 1.4 ? 0 : clamp((S.voaT - 0.5) / 0.8), alt < 5 ? 5 : 2.4, dt);
    S.voaT += dt;
    aponta(rb, S.rumo, S.gama + S.cl / 4.6 - A.inc - S.estol * 0.10, S.fi + (S.estol > 0.4 ? Math.sin(S.voaT * 7) * 0.05 : 0), 7, dt);
    if (S.estol > 0.6 && !S.avisou) {
      S.avisou = true;
      V.evento('estol');
    } else if (S.estol < 0.2) S.avisou = false;
    S.v = S.va;
    S.ped = damp(S.ped, 0, 4, dt);
  } else corre(V, dt, p, lv, H, alt, mais, menos);
  S.sobe = damp(S.sobe ?? 0, S.ar3.y, 4, dt);
  mede(V, dt, p, alt, lv);
}
// Sem ninguém e já no chão: deita na inclinação do terreno e fica
function assenta(V, dt, p) {
  const { rb, g, S } = V, A = g.veic.apoia(V.k, p.x, p.z, S.rumo, p.y + 0.2), k = 1 - Math.exp(-12 * dt), q = rb.rotation();
  _q.set(q.x, q.y, q.z, q.w).slerp(_qd.set(...A.q), k);
  _w.set(p.x, p.y, p.z).lerp(_l.set(...A.p), k);
  rb.setRotation(_q, true);
  rb.setTranslation(_w, true);
  rb.setLinvel(ZERO, true);
  rb.setAngvel(ZERO, true);
  if (_w.distanceTo(_l) < 0.015 && Math.abs(_q.dot(_qd)) > 0.9998) V.parado = 1;
}
function decola(V) {
  const S = V.S;
  S.voa = true;
  S.solta = false;
  S.voaT = 0;
  S.carga = 1;
  S.topo = S.nivel ?? 0;
  S.saiuX = V.pos.x;
  S.saiuZ = V.pos.z;
  S.quer = lerp(V.E.asa.v[0], V.E.asa.v[1], 0.25);
  V.evento('decola');
}
// Tocou o chão: corre para parar, ou tropeça se chegou rápido demais. Devolve true se largou o planador
function pousa(V, lv, H) {
  const S = V.S, g = V.g, cai = -(lv.x * H.nx + lv.y * H.ny + lv.z * H.nz), v = Math.hypot(lv.x, lv.z);
  // Rasante logo depois de decolar: o pé toca e continua
  S.voa = false;
  S.semChao = 0;
  S.solo = 4;
  S.fi = 0;
  S.deita = Math.min(S.deita || 0, 0.5);
  S.tempo = S.voaT;
  const D = Math.hypot(V.pos.x - (S.saiuX ?? V.pos.x), V.pos.z - (S.saiuZ ?? V.pos.z));
  const duro = Math.max(0, cai - 3.6), veloz = Math.max(0, v - 12.5);
  if (duro + veloz > 0) {
    // Pouso duro machuca um pouco; forte demais, embola e larga a asa
    const cai2 = cai > 6.2 || v > 15.5;
    V.machuca(4 + duro * 12 + veloz * 6, 'queda');
    V.evento('batida', { f: Math.max(cai, v * 0.6) });
    g.player.cam.shake(clamp(cai / 7, 0.3, 1));
    g.surv.damage(2 + duro * (cai2 ? 10 : 5) + veloz * 3, 'veiculo');
    if (cai2) {
      g.veic.desce({ cai: true });
      return true;
    }
    V.avisa('Pouso duro: puxe para trás antes de tocar o chão', 'warn');
  }
  if (S.voaT > 0.6) V.evento('pouso', { v2: Math.max(0.6, cai) });
  if (S.voaT > 4 && D > 40) {
    conta(V, D);
    if (!g.veic.sabe.has('termica')) {
      g.veic.sabe.add('termica');
      V.avisa('Urubus girando no céu mostram onde o ar quente sobe', 'info');
    }
  }
  return false;
}
// Voo que conta: guarda o mais longo
function conta(V, D) {
  const S = V.S;
  if (D > (S.recorde || 0) + 5) {
    S.recorde = D;
    V.evento('recorde', { m: D });
    V.avisa(`Voo mais longo: ${Math.round(D)} metros`, 'good');
  } else V.avisa(`Pouso feito: ${Math.round(D)} metros de voo`, 'good');
}
// Correndo com a asa nos ombros: a perna empurra só enquanto o peso está nela, e a ladeira ajuda
function corre(V, dt, p, lv, H, alt, mais, menos) {
  const { rb, E, g, e, S } = V, A = E.asa, M = V.massa, C = E.corre, sf = Math.sin(S.rumo), cf = Math.cos(S.rumo);
  _n.set(H?.nx ?? 0, H?.ny ?? 1, H?.nz ?? 0);
  _u.copy(_n);
  const forte = mais > 0.85 && !g.surv.tired && g.surv.spend(C.custo * dt, 0.5), vmax = mais ? lerp(C.v[0], forte ? C.v[2] : C.v[1], clamp((mais - 0.25) / 0.6)) : 0, vv = Math.hypot(lv.x, lv.z), vf = lv.x * sf + lv.z * cf, re = menos > 0.5 && vf < 0.6;
  S.forte = forte ? 1 : 0;
  // Vira o corpo: devagar quando corre
  S.rumo += e.vira * lerp(1.9, 0.75, clamp(vv / 6)) * dt;
  let N = 0;
  if (H && alt < 0.12) {
    const vn = lv.x * _u.x + lv.y * _u.y + lv.z * _u.z;
    N = clamp(190 * (0.052 - alt) - 21 * vn, 0, 34);
    // Parado ou freando firma o pé na ladeira; correndo, deixa ela puxar
    const solta = mais ? 1 : clamp((vv - 5) / 3) * 0.4;
    _s.set(0, 1, 0).lerp(_u, solta).normalize().multiplyScalar(N * M * dt);
    im.x = _s.x;
    im.y = _s.y;
    im.z = _s.z;
    rb.applyImpulse(im, true);
    // Passada: leva a velocidade para a pedida, sem frear quem desce mais rápido que a perna
    const alvo = re ? -1.1 : mais ? Math.max(vmax, Math.min(vf, 9.6)) : 0, pega = Math.min(1, N / G), F = pega * (mais ? C.a : menos > 0.4 ? 7.5 : 5) * dt;
    // De lado o pé firma mais do que empurra para a frente
    const vl = lv.x * cf - lv.z * sf, a = clamp(alvo - vf, -F, F), l = clamp(-vl, -9 * pega * dt, 9 * pega * dt), ax = (sf * a + cf * l) * M, az = (cf * a - sf * l) * M;
    im.x = ax;
    im.z = az;
    im.y = -(ax * _u.x + az * _u.z) / Math.max(0.4, _u.y);
    rb.applyImpulse(im, true);
  }
  // Correndo de verdade, a asa é apontada para pegar o ar; parado, fica neutra
  const v = S.va || 0, cl = mais || !H ? lerp(0.55, A.cmax * 0.95, smoothstep(A.v[0] * 0.55, A.v[0] * 0.96, v)) : 0.12;
  sustenta(V, dt, lv, cl, 0, mais ? 0.02 : 0.10 + 0.5 * clamp((v - 2) / 5));
  if (e.pula) {
    e.pula = false;
    if (H && N > 1 && g.surv.spend(7, 3)) {
      rb.applyImpulse({ x: sf * M * 0.6, y: M * 3.1, z: cf * M * 0.6 }, true);
      V.evento('salto');
    }
  }
  const lad = Math.atan2(-(_u.x * sf + _u.z * cf), _u.y);
  S.gama = damp(S.gama || 0, H ? lad * clamp(0.35 + vv / 4) : Math.asin(clamp(lv.y / Math.max(v, 3), -1, 1)), 6, dt);
  S.fi = damp(S.fi || 0, e.vira * 0.10 * clamp(vv / 4), 5, dt);
  S.deita = damp(S.deita || 0, 0, 5, dt);
  S.estol = 0;
  aponta(rb, S.rumo, S.gama + lerp(0.05, S.cl / 4.6 - A.inc, clamp(v / 6)), S.fi, 9, dt, 5);
  S.v = vf;
  // Passos: cadência cresce com a velocidade, e a perna fica no ar quando a asa já segura
  S.leve = damp(S.leve || 0, H ? clamp(1 - N / G) : 1, 6, dt);
  const f0 = S.ped;
  S.ped = (S.ped + (vf / lerp(0.62, 1.25, clamp(Math.abs(vf) / 6.5))) * Math.PI * dt) % (Math.PI * 2);
  if (H && Math.abs(vf) > 0.7 && Math.floor(f0 / Math.PI) !== Math.floor(S.ped / Math.PI)) {
    // Pisada igual à de quem anda: marca, som e poeira
    const l = S.ped < Math.PI ? 1 : -1, x = p.x + cf * 0.1 * l, z = p.z - sf * 0.1 * l, wl = nivel(g, x, z);
    bus.emit('step', { x, y: H.y, z, yaw: S.rumo, side: l, v: Math.abs(vf), surface: g.world.surfaceAt(x, z), low: false, depth: wl - H.y, idle: false });
  }
  // Correu demais e a asa não pegou, com o vento pelas costas: as pernas embolam
  S.demais = vv > 10.4 && H ? (S.demais || 0) + dt : 0;
  if (S.demais > 0.5) {
    V.machuca(12, 'queda');
    V.avisa('O vento pelas costas não deixou a asa pegar', 'warn');
    g.veic.desce({ cai: true });
  }
}

// ---- Ultraleve: rodas no chão, asa no ar, hélice empurrando ----
function ultraleve(V, dt) {
  const { rb, E, g, e, S } = V, A = E.asa, m = E.motor, p = rb.translation(), M = V.massa, dono = !!V.dono;
  S.ar3 ??= new Vector3();
  ares(g, p.x, p.y, p.z, S.ar3);
  // Acelerador: fica onde foi deixado
  S.gasA = clamp((S.gasA ?? 0) + (dono ? (e.forte ? 0.75 : 0) - (e.freio ? 0.9 : 0) : -1) * dt);
  const lig = S.liga ? 1 : 0;
  S.rpm = damp(S.rpm, lig * lerp(m.lenta, m.corta, S.gasA), lig ? 3.2 : 1.6, dt);
  if (S.liga) {
    S.gas = Math.max(0, S.gas - dt * m.gasto * (0.18 + 0.82 * S.gasA ** 1.4));
    S.calor = damp(S.calor, 0.35 + 0.45 * S.gasA, 0.03, dt);
    if (S.gas <= 0) V.apaga('O combustível acabou: plane e procure onde pousar');
  }
  V.helice = ((V.helice || 0) + (S.rpm / 60) * 2 * Math.PI * dt * 0.42) % (Math.PI * 2);
  // Hélice ainda girando: espera parar antes de estacionar
  if (S.rpm > 60) V.parado = Math.min(V.parado, 0);
  const vira = e.vira;
  if (S.voa) e.vira = 0;
  const freio = e.freio;
  e.acel = 0;
  // No chão, o mesmo botão reduz a rotação e freia as rodas
  e.freio = S.voa ? 0 : freio && S.gasA < 0.05 ? 1 : 0;
  e.mao = !dono;
  passoTerra(V, dt);
  e.vira = vira;
  e.freio = freio;
  const lv = rb.linvel(), H = chao(V, p, 0.9), alt = altura(V, p, H);
  if (S.rumo === undefined || !S.voa) {
    const q = rb.rotation();
    _f.set(0, 0, 1).applyQuaternion(_q.set(q.x, q.y, q.z, q.w));
    S.rumo = Math.atan2(_f.x, _f.z);
    S.arfa = Math.asin(clamp(_f.y, -1, 1));
  }
  if (!dono && !S.voa) {
    S.va = S.vz = S.alt = 0;
    return;
  }
  // Pousou na água: respinga e afunda até o assento
  if (V.imerso > 0.1 && S.voa) {
    V.evento('agua', { f: 1 });
    g.parts.splash(p.x, p.y + V.imerso, p.z, 1.2);
    S.voa = false;
  }
  const empuxo = m.empuxo * (S.rpm / m.corta) ** 2 * clamp(1 - Math.max(0, S.va || 0) / m.passo, 0.05, 1);
  // Barra puxada (direcional para a frente) mergulha e acelera; empurrada, levanta o nariz e freia
  const mais = Math.max(0, -(e.sobe || 0)), menos = Math.max(0, e.sobe || 0);
  if (!S.voa) {
    // Corrida: puxando a barra a frente levanta quando já dá para voar
    const v = S.va || 0, pode = smoothstep(A.v[0] * 0.8, A.v[0] * 1.02, v), cl = lerp(0.42, menos ? A.cmax * 0.95 : 0.82, pode * (menos ? 1 : clamp((v - A.v[0] * 1.12) / 3)));
    const L = sustenta(V, dt, lv, cl, 0, 0.02, 1);
    _f.set(Math.sin(S.rumo) * Math.cos(S.arfa), Math.sin(S.arfa), Math.cos(S.rumo) * Math.cos(S.arfa)).multiplyScalar(empuxo * dt);
    rb.applyImpulse({ x: _f.x, y: _f.y, z: _f.z }, true);
    // Meio no ar, a asa é que segura o corpo de pé
    if (L > M * G * 0.55) aponta(rb, S.rumo, damp(S.arfa, 0.10 * pode, 3, dt), 0, 5, dt, 1.6);
    S.semChao = S.solo ? 0 : (S.semChao || 0) + dt;
    S.voaT = 0;
    S.gama = 0;
    S.fi = 0;
    if (S.semChao > 0.25 && v > A.v[0] * 0.8) decola(V);
  } else {
    const baixo = 1 - smoothstep(3, 9, alt), vmin = A.v[0], calmo = A.v[1];
    S.quer = damp(S.quer ?? calmo, mais ? lerp(calmo, A.v[2], mais) : lerp(calmo, vmin, Math.max(menos, baixo * 0.7 * (1 - S.gasA))), 2.6, dt);
    S.fi = damp(S.fi || 0, vira * A.vira * clamp((S.va - 6) / 5) * (1 - 0.6 * baixo), vira ? 2.1 : 2.6, dt);
    // Potência vira subida: o empuxo que sobra do arrasto levanta o nariz
    S.empina = damp(S.empina || 0, clamp(empuxo / (M * G), 0, 0.55), 2.2, dt);
    const cl = pilota(V, lv, S.quer / Math.sqrt(Math.cos(S.fi)), S.fi, dt);
    S.estol = damp(S.estol || 0, cl > A.cmax * 1.02 && S.va < vmin ? 1 : 0, 5, dt);
    sustenta(V, dt, lv, S.estol > 0.5 ? A.cmax * 0.82 : cl, S.fi, (S.estol || 0) * 0.08);
    // Com vento de lado, o nariz procura o ar aos poucos depois de sair do chão
    if (S.va > 2) S.rumo += angDiff(S.rumo, Math.atan2(_d.x, _d.z)) * (1 - Math.exp(-(S.voaT < 2 ? 1.8 : 14) * dt));
    _f.copy(_d).multiplyScalar(empuxo * dt);
    rb.applyImpulse({ x: _f.x, y: _f.y, z: _f.z }, true);
    S.voaT += dt;
    S.arfa = S.gama + S.cl / 4.6 - A.inc - S.estol * 0.1;
    aponta(rb, S.rumo, alt < 1.6 ? Math.max(S.arfa, 0.02) : S.arfa, S.fi, 6, dt);
    if (S.estol > 0.6 && !S.avisou) {
      S.avisou = true;
      V.evento('estol');
    } else if (S.estol < 0.2) S.avisou = false;
    if (S.solo >= 2 && S.voaT > 0.5 && lv.y < 0.5) {
      const cai = Math.max(0, -S.vy0), D = Math.hypot(p.x - (S.saiuX ?? p.x), p.z - (S.saiuZ ?? p.z));
      S.voa = false;
      S.semChao = 0;
      S.empina = 0;
      V.evento('pouso', { v2: Math.max(0.6, cai) });
      if (cai > 3.4) {
        V.machuca((cai - 3) * 60, 'queda');
        if (dono) {
          g.surv.damage((cai - 3) * 9, 'veiculo');
          g.player.cam.shake(clamp(cai / 7, 0.3, 1));
          V.avisa('Pouso duro: levante o nariz antes de tocar o chão');
        }
      } else if (dono && S.voaT > 6 && D > 40) conta(V, D);
    }
  }
  S.vy0 = lv.y;
  if (S.voa) S.v = S.va || 0;
  S.sobe = damp(S.sobe ?? 0, S.ar3.y, 4, dt);
  mede(V, dt, p, alt, lv);
}

// ---- Balão ----
// O que queima no fogareiro e quanto rende, em paus de lenha. Primeiro o que está no cesto, depois o da mochila
const QUEIMA = [['madeira', 1], ['galhoG', 0.45], ['galho', 0.27]];
export function lenhaDe(V) {
  let n = V.S.gas;
  for (const [id, k] of QUEIMA) n += (V.inv.count(id) + (V.dono ? V.g.inv.count(id) : 0)) * k;
  return n;
}
function lenha(V) {
  const S = V.S;
  if (S.gas > 0) return true;
  for (const [id, k] of QUEIMA) for (const I of [V.inv, V.g.inv]) if (I.take(id, 1)) {
    S.gas = k;
    return true;
  }
  return false;
}
// Quanto de ar cabe com este calor
export const cheioDe = (q) => clamp((q - 0.05) / 0.30);
// Ar quente: o fogo enche; o frio, a chuva, o rasgo e a tampa aberta esvaziam. Vale também estacionado
export function calor(V, dt) {
  const { S, e, g, E } = V, B = E.balao, dono = !!V.dono, quer = dono && e.forte, tem = quer && lenha(V);
  if (quer && !tem && !S.semLenha) V.avisa('Acabou a lenha');
  S.semLenha = quer && !tem;
  S.fogo = damp(S.fogo, tem ? 1 : 0, tem ? 4 : 2.4, dt);
  if (tem) S.gas = Math.max(0, S.gas - B.gasto * dt);
  // Vazio e solto, o balão abre a tampa: desce e murcha onde está. Amarrado, só esfria devagar
  S.abre = damp(S.abre, dono ? (e.freio ? 1 : 0) : S.ancora ? 0 : 1, 5, dt);
  const perde = (0.35 + 0.65 * S.quente) * B.esfria * (1 + 0.8 * (g.weather.rain || 0)) * (1 + 1.6 * (1 - V.hp / E.hp));
  S.quente = clamp(S.quente + (S.fogo * B.esquenta - perde - S.abre * B.solta) * dt);
  // O pano leva um tempo para encher e para murchar. No ar ele nunca deita: na descida, o vento de baixo segura a forma
  // como num paraquedas, e a queda de um balão frio machuca, mas não mata
  const noAr = S.voa && S.empe > 0.5;
  S.cheio = approach(S.cheio, Math.max(cheioDe(S.quente), noAr ? 0.80 : 0), 0.16 * dt);
  S.empe = damp(S.empe, noAr ? 1 : smoothstep(0.62, 1, S.cheio), 1.3, dt);
}
function balao(V, dt) {
  const { rb, E, g, e, S } = V, B = E.balao, p = rb.translation(), lv = rb.linvel(), M = V.massa, dono = !!V.dono;
  S.ar3 ??= new Vector3();
  if (S.rumo === undefined) {
    const q = rb.rotation();
    _f.set(0, 0, 1).applyQuaternion(_q.set(q.x, q.y, q.z, q.w));
    S.rumo = Math.atan2(_f.x, _f.z);
  }
  const H = chao(V, p, 0.6), alt = altura(V, p, H);
  calor(V, dt);
  V.bolha.setEnabled(S.empe > 0.9 && alt > 0.8);
  const acima = M * G * (S.quente / B.empata) * S.empe;
  ventoAlto(g, p.x, p.z, alt, S.ar3);
  const solto = !S.ancora, pega = smoothstep(0.1, 1.6, alt) * S.empe, m2 = M * B.inercia;
  // Empuxo menos o peso; o ar em volta do balão também precisa ser empurrado, por isso ele responde devagar
  const cd = 0.5 * RHO * B.area, ry = lv.y, fy = acima - Math.sign(ry) * Math.min(cd * ry * ry * 0.55 + Math.abs(ry) * 26, Math.abs(ry) * M / dt * 0.4);
  im.x = im.z = 0;
  im.y = (fy * dt * M) / m2 + M * G * dt * (1 - M / m2) * S.empe;
  // Remos de pano: um empurrão pequeno para onde se olha
  const rumo = S.rumo, quer = dono ? clamp(Math.hypot(e.vira, e.acel)) : 0, cansa = quer > 0.2 && S.empe > 0.9 && alt > 0.5 && !g.surv.tired && g.surv.spend(B.custo * dt, 0.4);
  S.rema = damp(S.rema || 0, cansa ? quer : 0, 5, dt);
  const dir = dono ? S.mira ?? rumo : rumo, wx = S.ar3.x + Math.sin(dir) * B.rema * S.rema, wz = S.ar3.z + Math.cos(dir) * B.rema * S.rema, k = 1 - Math.exp(-0.42 * pega * dt);
  im.x += (wx - lv.x) * k * M;
  im.z += (wz - lv.z) * k * M;
  if (S.ancora) {
    const A = S.ancora, dx = A.x - p.x, dy = A.y - p.y, dz = A.z - p.z, D = Math.hypot(dx, dy, dz) || 1, f = clamp((D - B.corda) * 6, 0, 30), vr = (lv.x * dx + lv.y * dy + lv.z * dz) / D;
    if (D > B.corda) {
      const J = (f - Math.min(0, vr) * 5) * M * dt / D;
      im.x += dx * J;
      im.y += dy * J;
      im.z += dz * J;
    }
    S.estica = clamp((D - B.corda + 1.5) / 2);
  }
  rb.applyImpulse(im, true);
  S.sacode = damp(S.sacode || 0, Math.hypot(wx - lv.x, wz - lv.z) * pega, 2, dt);
  // Balança para trás quando o vento puxa e volta ao prumo; gira devagar sozinho
  const ax = (wx - lv.x) * pega * 0.035, az = (wz - lv.z) * pega * 0.035, sr = Math.sin(rumo), cr = Math.cos(rumo);
  S.giraB = damp(S.giraB || 0, solto && alt > 1 ? Math.sin((V.tb = (V.tb || 0) + dt) * 0.11) * 0.07 : 0, 0.6, dt);
  S.rumo = rumo + S.giraB * dt;
  if (alt > 0.12 || S.empe > 0.6) aponta(rb, S.rumo, clamp(ax * sr + az * cr, -0.16, 0.16), clamp(-(ax * cr - az * sr), -0.16, 0.16), 2.2, dt, 0.9);
  // Pancada na descida
  const toca = !!H && alt < 0.12;
  if (toca && !S.tocava && S.vyA < -3.2) {
    V.machuca((-S.vyA - 2.8) * 26, 'queda');
    if (dono) {
      g.player.cam.shake(clamp(-S.vyA / 7, 0.2, 0.9));
      if (S.vyA < -5.5) g.surv.damage((-S.vyA - 5) * 10, 'veiculo');
    }
  }
  if (toca && !S.tocava && S.vyA < -0.7 && dono) V.evento('pouso', { v2: -S.vyA });
  if (!toca && S.tocava && dono) V.evento('decola');
  S.tocava = toca;
  S.vyA = lv.y;
  S.solo = toca ? 4 : 0;
  S.voa = !toca;
  S.va = Math.hypot(lv.x, lv.z);
  S.v = S.va;
  S.vz = damp(S.vz ?? 0, lv.y, 4, dt);
  S.alt = alt;
  S.nivel = p.y;
  S.chao = S.va;
  // Borda e teto
  if (alt > B.teto) rb.applyImpulse({ x: 0, y: -(alt - B.teto) * M * 0.4 * dt, z: 0 }, true);
}
export { GIRO };
// Corda do balão: amarra no chão logo abaixo ou solta
export function amarraBalao(V) {
  const { S, E, g } = V, p = V.b.rb.translation();
  if (S.ancora) {
    S.ancora = null;
    V.evento('ancora', { on: false });
    return true;
  }
  // A estaca entra no chão um passo atrás do cesto
  const q = V.pt(0, 0, -1.25, _w), y = g.world.heightAt(q.x, q.z), a = p.y - y;
  if (nivel(g, q.x, q.z) > y + 0.1) return V.avisa('Não dá para amarrar em cima da água');
  if (a > E.balao.corda - 1) return V.avisa(`Alto demais: a corda só alcança ${E.balao.corda} metros`);
  S.ancora = { x: q.x, y, z: q.z };
  V.evento('ancora', { on: true });
  return true;
}
