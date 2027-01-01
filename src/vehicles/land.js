// Física de terra: molas por raio em cada roda (ou ponta de patim), atrito dentro do círculo, motor com marchas e empurrão com o pé.
import { Vector3, Quaternion } from 'three';
import { clamp, lerp, damp } from '../utils/math.js';
import { smoothstep } from '../utils/noise.js';
import { GROUP } from '../physics/physics-world.js';
import { CHAO, NEVE } from './specs.js';
import { passoVela } from './vela.js';

const _r = new Vector3(), _u = new Vector3(), _f = new Vector3(), _n = new Vector3(), _d = new Vector3(), _s = new Vector3(), _a = new Vector3(), _v = new Vector3(), _j = new Vector3(), _q = new Quaternion(), _c = new Vector3();
const im = { x: 0, y: 0, z: 0 }, pt = { x: 0, y: 0, z: 0 };

// Superfície debaixo de uma roda: o relevo diz a dele; piso de casa é madeira; o resto é pedra
export function chaoDe(g, h) {
  const t = h.info?.type;
  if (t === 'build' || t === 'log') return 'wood';
  return !t || t === 'terrain' ? g.world.surfaceAt(h.x, h.z) : 'rock';
}
// Rotação e força do motor numa marcha
const curva = (rpm) => (rpm < 2000 ? lerp(0.70, 1, clamp((rpm - 600) / 1400)) : lerp(1, 0.70, clamp((rpm - 2000) / 2000)));

export function passoTerra(V, dt) {
  const { rb, E, g, e } = V, ph = g.phys, p = rb.translation(), q = rb.rotation(), lv = rb.linvel(), av = rb.angvel(), W = V.rodas, R = E.r, com = rb.worldCom(), S = V.S;
  _q.set(q.x, q.y, q.z, q.w);
  _r.set(1, 0, 0).applyQuaternion(_q);
  _u.set(0, 1, 0).applyQuaternion(_q);
  _f.set(0, 0, 1).applyQuaternion(_q);
  const vf = lv.x * _f.x + lv.y * _f.y + lv.z * _f.z, M = V.massa, molhado = g.weather.wetness || 0;
  S.v = vf;
  S.solo = 0;
  S.desliza = 0;
  // Volante: quanto mais rápido, menos vira
  const lim = lerp(E.giro[0], E.giro[1], smoothstep(0, E.giro[2], Math.abs(vf))), alvo = clamp(e.vira, -1, 1) * lim, dg = alvo - S.giro, mx = E.vgiro * dt * (Math.sign(dg) !== Math.sign(S.giro) ? 1.7 : 1);
  S.giro += clamp(dg, -mx, mx);
  // Primeiro as molas: a carga de cada roda decide o atrito
  let soma = 0;
  // Parado, a mola cede 'sag' e a origem do veículo fica exatamente no chão
  const topo = R + (E.repouso ?? 0) + E.curso * 0.5, sag = (M * 9.81) / (W.length * E.mola), L = topo + sag;
  S.sag = sag;
  for (const w of W) {
    _a.set(w.x, 0, w.z).applyQuaternion(_q);
    const ox = p.x + _a.x + _u.x * topo, oy = p.y + _a.y + _u.y * topo, oz = p.z + _a.z + _u.z * topo;
    const h = ph.cast(ox, oy, oz, -_u.x, -_u.y, -_u.z, L, GROUP.Q_ALL, V.gonzo, undefined, rb);
    w.N = 0;
    w.toca = false;
    if (!h || h.nx * _u.x + h.ny * _u.y + h.nz * _u.z < 0.25) {
      w.comp = damp(w.comp, 0, 14, dt);
      continue;
    }
    const comp = L - h.d;
    w.toca = true;
    w.px = h.x;
    w.py = h.y;
    w.pz = h.z;
    w.nx = h.nx;
    w.ny = h.ny;
    w.nz = h.nz;
    w.solo = chaoDe(g, h);
    // Velocidade do ponto de contato
    const rx = h.x - com.x, ry = h.y - com.y, rz = h.z - com.z;
    w.vx = lv.x + av.y * rz - av.z * ry;
    w.vy = lv.y + av.z * rx - av.x * rz;
    w.vz = lv.z + av.x * ry - av.y * rx;
    const vn = w.vx * h.nx + w.vy * h.ny + w.vz * h.nz;
    // Fim de curso: batente bem mais duro
    const fim = Math.max(0, comp - E.curso * 0.85);
    w.N = clamp(E.mola * comp + E.mola * 3 * fim - E.amort * vn, 0, M * 9.81 * 2.2);
    w.comp = comp;
    soma += w.N;
    S.solo++;
  }
  S.N = soma;
  const mot = E.motor?.marchas ? motor(V, dt, vf) : null;
  // Freio de mão puxado sozinho quando não há ninguém
  const mao = e.mao || !V.dono, tr = mot ? mot.F : E.pedal ? pedala(V, dt, vf) : 0;
  let desl = 0;
  for (let i = 0; i < W.length; i++) {
    const w = W[i];
    if (!w.toca) {
      w.vel = damp(w.vel, mot && e.acel ? (mot.F > 0 ? 26 : -8) : 0, 1.4, dt);
      continue;
    }
    const mu0 = CHAO[w.solo] || CHAO.dirt, mu = mu0[0] * (w.solo === 'ice' || w.solo === 'snow' ? 1 : 1 - 0.22 * molhado), tras = !w.guia, share = w.N / 9.81;
    _n.set(w.nx, w.ny, w.nz);
    _d.copy(_f);
    if (w.guia) _d.multiplyScalar(Math.cos(S.giro)).addScaledVector(_r, Math.sin(S.giro));
    _d.addScaledVector(_n, -_d.dot(_n)).normalize();
    _s.crossVectors(_n, _d);
    const vl = w.vx * _d.x + w.vy * _d.y + w.vz * _d.z, vs = w.vx * _s.x + w.vy * _s.y + w.vz * _s.z;
    // Ao longo: motor, freio e resistência do chão
    let jl = (tr / W.length) * dt, segura = 0;
    if (E.patim) segura += (NEVE[w.solo] ?? 0.35) * w.N;
    else segura += (mu0[1] * E.resist * (E.chao?.[w.solo] ?? 1) + E.extra) * w.N;
    if (e.freio) segura += E.freio * e.freio * share * (w.guia ? 1.15 : 0.85);
    if (mao) segura += tras ? mu * w.N : V.dono ? 0 : mu * w.N;
    if (mot && !e.acel && S.liga) segura += 0.05 * w.N;
    jl -= clamp(vl * share * 0.9, -segura * dt, segura * dt);
    // De lado: o bastante para não escorregar, até onde o atrito deixa
    const freada = mao && tras && V.dono ? 0.42 : 1;
    let js = -vs * share * E.kap;
    const cap = mu * (E.patim ? 0.62 / Math.max(mu, 0.3) : 1) * freada * w.N * dt, tot = Math.hypot(jl, js);
    let esc = 0;
    if (tot > cap && tot > 1e-6) {
      esc = clamp((tot - cap) / cap);
      const k = cap / tot;
      jl *= k;
      js *= k;
    }
    w.desliza = esc * clamp((Math.abs(vs) + Math.abs(vl) * 0.25) / 2.5);
    desl = Math.max(desl, w.desliza);
    // Mola pela normal do chão; atrito aplicado perto da altura do centro de massa, para não capotar à toa
    im.x = _n.x * w.N * dt;
    im.y = _n.y * w.N * dt;
    im.z = _n.z * w.N * dt;
    pt.x = w.px;
    pt.y = w.py;
    pt.z = w.pz;
    rb.applyImpulseAtPoint(im, pt, true);
    const sobe = E.cm[1] * (V.tomba ? 0.2 : 0.72);
    im.x = _d.x * jl + _s.x * js;
    im.y = _d.y * jl + _s.y * js;
    im.z = _d.z * jl + _s.z * js;
    pt.x += _u.x * sobe;
    pt.y += _u.y * sobe;
    pt.z += _u.z * sobe;
    rb.applyImpulseAtPoint(im, pt, true);
    w.vel = mao && tras ? 0 : e.freio > 0.9 && Math.abs(vl) < 0.4 ? 0 : vl;
    if (mot && w.desliza > 0.3 && e.acel && Math.abs(vl) < 8) w.vel += Math.sign(mot.F || 1) * 9 * w.desliza;
  }
  S.desliza = damp(S.desliza0 ?? 0, desl, 12, dt);
  S.desliza0 = S.desliza;
  // Ar
  const v2 = Math.hypot(lv.x, lv.y, lv.z), ar = (E.arrasto * v2 * dt) / M;
  if (v2 > 0.5) {
    im.x = -lv.x * ar * M;
    im.y = -lv.y * ar * M * 0.3;
    im.z = -lv.z * ar * M;
    rb.applyImpulse(im, true);
  }
  // Vento na vela: empurra para a frente; de lado, as rodas seguram
  if (E.vela) {
    const F = passoVela(V, dt, lv, _f, _r);
    S.forca = F;
    if (S.pano > 0.02 && V.dono) rb.applyImpulse({ x: _f.x * F * dt, y: _f.y * F * dt, z: _f.z * F * dt }, true);
  }
  // Pulinho com o corpo, para passar por raiz e degrau
  S.pulo = Math.max(0, S.pulo - dt);
  if (e.pula) {
    e.pula = false;
    if (V.dono && S.solo >= 2 && !S.pulo && g.surv.spend(5, 3)) {
      S.pulo = 0.55;
      const J = M * E.pula;
      rb.applyImpulse({ x: _u.x * J * 0.4, y: J, z: _u.z * J * 0.4 }, true);
      V.evento('salto');
    }
  }
  // Parado, dá para recuar empurrando o chão com os pés
  if (e.re && V.dono && S.solo >= 2 && vf > -(E.re || 0)) rb.applyImpulse({ x: -_f.x * M * 1.7 * dt, y: 0, z: -_f.z * M * 1.7 * dt }, true);
  // Empurrão: pé ou mão no chão
  if (E.chuta && V.dono) {
    const C = E.chuta;
    S.chute = Math.max(0, S.chute - dt);
    if (e.chuta && S.chute <= 0 && S.solo >= 2) {
      S.chute = C.T;
      S.chutes++;
      V.evento('chute');
    }
    // A força entra no meio do gesto
    const u = 1 - S.chute / C.T;
    if (S.chute > 0 && u > 0.28 && u < 0.62) {
      const falta = clamp((C.max - vf) / C.max), J = (C.v * M * falta * dt) / (0.34 * C.T) * (g.surv?.tired ? 0.55 : 1);
      rb.applyImpulse({ x: _f.x * J, y: _f.y * J, z: _f.z * J }, true);
    }
  }
  // No ar, um pouco de controle para cair de pé
  if (!S.solo && V.dono) {
    const w = rb.angvel(), k = 1 - Math.exp(-1.6 * dt);
    _c.crossVectors(_u, _v.set(0, 1, 0)).multiplyScalar(1.4);
    rb.setAngvel({ x: lerp(w.x, _c.x, k), y: w.y, z: lerp(w.z, _c.z, k) }, true);
    S.ar += dt;
  } else {
    if (S.ar > 0.28) V.evento('pouso', { v2: Math.max(0, -S.vy) });
    S.ar = 0;
  }
  S.vy = lv.y;
  // Tombado: quase parado com o teto para baixo
  V.tomba = _u.y < 0.35;
  _j.set(0, 0, 0);
}

// Pedal de uma marcha só: força de sobra na saída e potência limitada depois. A pedivela gira presa à roda e fica parada na banguela
function pedala(V, dt, vf) {
  const { E, S, e, g } = V, D = E.pedal, ac = V.dono && e.acel > 0.05 ? clamp(e.acel) : 0, w = Math.max(vf, 0) * D.rel;
  S.forte = ac && e.forte && !g.surv.tired && g.surv.spend(D.custo * dt, 0.5) ? 1 : 0;
  S.cad = damp(S.cad, ac ? w : 0, 9, dt);
  S.ped = (S.ped + S.cad * dt) % (Math.PI * 2);
  S.solta = !ac && vf > 0.6; // banguela: só a catraca estala
  if (!ac || w > D.corta) return 0;
  // O pé empurra mais com o pedal à frente do que nos pontos mortos
  const pulso = 0.74 + 0.52 * Math.sin(S.ped) ** 2, P = (S.forte ? D.forte : D.calmo) * (g.surv.tired ? 0.55 : 1);
  return Math.min(D.F * (S.forte ? 1.35 : 1), P / Math.max(vf, 0.9)) * ac * pulso;
}

function motor(V, dt, vf) {
  const { E, S, e } = V, m = E.motor;
  if (!S.liga) {
    S.rpm = damp(S.rpm, 0, 6, dt);
    return { F: 0 };
  }
  // Ré só entra quase parado
  if (e.acel < 0 && vf < 1.2) S.marcha = -1;
  else if (e.acel >= 0 && S.marcha < 0 && vf > -1.2) S.marcha = 1;
  const rel = (S.marcha < 0 ? m.re : m.marchas[S.marcha - 1]) * m.final, roda = (Math.abs(vf) / E.r) * rel * 9.549;
  S.troca = Math.max(0, S.troca - dt);
  if (S.marcha > 0 && !S.troca) {
    if (roda > m.sobe && S.marcha < m.marchas.length && e.acel > 0) V.marcha(S.marcha + 1);
    else if (roda < m.desce && S.marcha > 1) V.marcha(S.marcha - 1);
  }
  const ac = S.marcha < 0 ? Math.max(0, -e.acel) : Math.max(0, e.acel), pat = e.mao ? 0.4 : 0;
  // Embreagem: parado, a rotação sobe com o pé; andando, segue a roda
  const alvo = Math.max(m.lenta + ac * lerp(1500, 0, clamp(roda / 1800)) + pat * ac * 1500, Math.min(roda, m.corta * 1.04));
  S.rpm = damp(S.rpm, S.troca ? alvo * 0.72 : alvo, S.troca ? 9 : 7, dt);
  if (!S.solo && ac) S.rpm = damp(S.rpm, m.corta, 4, dt);
  let T = m.torque * curva(Math.max(S.rpm, 1100)) * ac;
  if (S.rpm > m.corta || S.troca || Math.abs(vf) > m.teto || (S.marcha < 0 && vf < -5.5)) T = 0;
  // Reduzida automática em subida forte
  const sobe = clamp((_f.y * Math.sign(S.marcha) - 0.16) / 0.2), F = (T * rel * 0.85 * lerp(1, m.reducao, sobe)) / E.r;
  // Consumo: marcha lenta gasta pouco, subida e lama gastam mais
  S.gas = Math.max(0, S.gas - dt * m.gasto * (0.12 + ac * (0.45 + 0.75 * (S.rpm / m.corta))) * 10);
  S.calor = damp(S.calor, 0.42 + 0.30 * ac * (S.rpm / m.corta) + 0.22 * sobe, 0.02, dt);
  if (S.gas <= 0) V.apaga('O combustível acabou');
  return { F: F * Math.sign(S.marcha), ac };
}
