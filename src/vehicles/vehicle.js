// Um veículo no mundo: malhas, corpo físico, peças, combustível, carga, dano e o que se vê mexer.
import { Group, Mesh, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, Sphere, DynamicDrawUsage, BufferGeometry, BufferAttribute, MeshBasicMaterial, DoubleSide } from 'three';
import { RAPIER, GROUP, FREEZE } from '../physics/physics-world.js';
import { cast, uncast, LAYER_REFL } from '../render/shadows.js';
import { ORDER } from '../render/order.js';
import { glassMat, glowMat } from '../world/pois/site-mats.js';
import { bus } from '../utils/events.js';
import { clamp, damp } from '../utils/math.js';
import { simplify } from '../utils/simplify.js';
import { Inventory } from '../systems/inventory.js';
import { VEIC } from './specs.js';
import { PECAS, malha } from './models.js';
import { passoTerra } from './land.js';
import { passoAgua, nivel } from './water.js';
import { passoAr, asas, calor, cheioDe } from './air.js';
import { ANIMA } from './anima.js';
import { FX } from '../world/particles.js';
import { Wake } from '../world/beams.js';

const _m = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _qd = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3(1, 1, 1), _v = new Vector3(), _u = new Vector3(), _Z = new Vector3(0, 0, 1);
// Como anda cada tipo de veículo
const PASSO = { terra: passoTerra, agua: passoAgua, ar: passoAr };
// Comandos em repouso
export const parado = (mao = false) => ({ acel: 0, freio: 0, vira: 0, sobe: 0, mao, chuta: false, forte: false, pula: false, re: false });
// Quanto cada chão guarda a marca
const MACIO = { sand: 0.8, mud: 1, snow: 1, ash: 0.7, dirt: 0.45, grass: 0.32, forest: 0.4, gravel: 0.18 }, POEIRA_NEVE = { ...FX.dust, col: [0.86, 0.90, 0.96], life: 0.7 };
let vidro = null, fundo = null;
const leves = new Map(), bocas = new Map();
const leve = (geo) => {
  if (!leves.has(geo)) leves.set(geo, simplify(geo, 0.045));
  return leves.get(geo);
};

export class Veiculo {
  constructor(g, k, o = {}) {
    const E = VEIC[k];
    this.g = g;
    this.k = k;
    this.E = E;
    this.id = o.id;
    this.hp = Math.min(E.hp, o.hp ?? E.hp);
    this.pe = E.pecas ? { ...o.pe } : null;
    this.velho = !!o.velho;
    this.inv = E.carga ? new Inventory(E.carga, false) : null;
    if (E.kg) this.inv.kg = E.kg;
    if (this.inv && o.c) this.inv.load(o.c);
    this.dono = null;
    this.mao = 0; // empurrado a pé
    this.meu = o.meu ? 1 : 0; // feito ou já usado pelo jogador
    this.visto = o.visto || o.meu ? 1 : 0;
    this.vel0 = o.vel || null;
    this.cresce = 1;
    this.imerso = 0; // quanto de água há acima do piso dele
    this.tomba = false;
    this.S = { v: 0, giro: 0, volante: 0, solo: 0, N: 0, chute: 0, chutes: 0, ar: 0, vy: 0, rpm: 0, gasA: o.gasA ?? 0, marcha: 1, troca: 0, gas: o.gas ?? 0, calor: 0.15, liga: false, farol: !!o.farol, freio: 0, inc: 0, lado: 0, desliza: 0, km: o.km ?? 0, recorde: o.rec ?? 0, solta: 0, ped: 0, cad: 0, pulo: 0, vela: !!o.vela, pano: o.vela ? 1 : 0, ancora: o.ancora ? { x: o.ancora[0], y: o.ancora[1], z: o.ancora[2] } : null, boia: 0, quente: o.quente ?? 0, fogo: 0, abre: 0, cheio: cheioDe(o.quente ?? 0), empe: cheioDe(o.quente ?? 0) >= 1 ? 1 : 0 };
    this.conves = 0; // tempo que resta com alguém em pé em cima
    this.pisa = new Vector3();
    this.e = parado();
    this.qb = new Quaternion(); // giro do corpo físico, sem a inclinação do desenho
    this.qv = new Quaternion(2, 0, 0, 0);
    this.rodas = E.contatos.map((c) => ({ ...c, comp: 0, N: 0, vel: 0, ang: 0, toca: false, desliza: 0, solo: 'grass', px: 0, py: 0, pz: 0, nx: 0, ny: 1, nz: 0, vx: 0, vy: 0, vz: 0 }));
    this.massa = E.massa;
    this.parado = 0;
    this.dv = 0;
    this.lv = new Vector3();
    this.G = new Group();
    this.monta3d();
    this.nasce(o);
    g.scene.add(this.G);
  }
  get falta() {
    if (!this.E.pecas) return 0;
    let n = 0;
    for (const k in this.E.pecas) n += this.E.pecas[k].n - (this.pe[k] || 0);
    return n;
  }
  // Voando alto demais para sair
  get noAlto() {
    return this.E.tipo === 'ar' && this.S.voa && this.S.alt > 1.4;
  }
  // Luz ligada e com bateria
  get aceso() {
    if (this.E.balao) return !!this.brilho && (this.S.fogo > 0.02 || this.S.quente > 0.1);
    return !!this.brilho && this.S.farol && (this.S.liga || this.S.gas > 0) && !this.falta;
  }
  get pos() {
    return this.G.position;
  }
  get barco() {
    return this.E.tipo === 'agua';
  }
  // Palavra do botão de sair, quando não é "Descer"
  get descer() {
    return this.E.sai;
  }
  // O que muda no desenho conforme as peças instaladas
  estado() {
    const p = this.pe, n = p?.pneu || 0;
    if (this.k === 'ultraleve') return { velho: this.velho ? 1 : 0, vela: p.vela >= 2 ? 1 : 0, correia: p.correia ? 1 : 0, pano: p.couro >= 3 ? 1 : 0 };
    if (this.k !== 'jipe') return {};
    return { velho: this.velho ? 1 : 0, bateria: p.batCarro ? 1 : 0, vela: p.vela >= 4 ? 1 : 0, correia: p.correia ? 1 : 0, semRoda: n >= 2 ? undefined : n === 1 ? [2] : [1, 2] };
  }
  monta3d() {
    const g = this.g, P = PECAS[this.k], st = this.estado(), novo = (geo, sombra = true) => {
      const m = new Mesh(geo, g.itemMat);
      if (sombra) cast(m, true, false);
      m.layers.enable(LAYER_REFL);
      this.G.add(m);
      return m;
    };
    this.desmonta3d();
    this.partes = {};
    this.corpo3d = novo(malha(this.k, 'fixo', st));
    for (const n in P.soltas) {
      const S = P.soltas[n], sr = S.st ? S.st(st) : st.velho ? { velho: 1 } : {};
      if (S.em) {
        const geo = malha(this.k, n, sr), m = new InstancedMesh(geo, g.itemMat, S.em.length);
        m.instanceMatrix.setUsage(DynamicDrawUsage);
        m.boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 2.4);
        m.layers.enable(LAYER_REFL);
        if (S.sombra ?? true) cast(m, true, false);
        S.em.forEach((c, i) => m.setMatrixAt(i, _m.makeTranslation(...c)));
        this.G.add(m);
        this.partes[n] = m;
      } else {
        const m = novo(malha(this.k, n, sr), S.sombra ?? true);
        m.position.set(...S.p);
        m.rotation.set(...S.r);
        if (S.s) m.scale.set(...S.s);
        if (S.alto) cast(m, true, true);
        m.userData.q0 = m.quaternion.clone();
        m.userData.longe = S.longe;
        this.partes[n] = m;
      }
    }
    if (P.luz) {
      this.brilho = new Mesh(malha(this.k, 'luz'), glowMat());
      this.brilho.visible = false;
      this.G.add(this.brilho);
    }
    if (P.vidro) {
      this.vidro = new Mesh(malha(this.k, 'vidro'), (vidro ??= glassMat()));
      this.vidro.renderOrder = ORDER.VIDRO;
      this.G.add(this.vidro);
    }
    // Boca do casco: tampa que só esconde a água de dentro
    if (P.tampa) {
      if (!bocas.has(this.k)) {
        const l = P.tampa(), t = new BufferGeometry();
        t.setAttribute('position', new BufferAttribute(new Float32Array(l.p), 3));
        t.setIndex(l.i);
        bocas.set(this.k, t);
      }
      const q = new Mesh(bocas.get(this.k), (fundo ??= new MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true, side: DoubleSide })));
      q.renderOrder = ORDER.TAMPA;
      this.G.add(q);
    }
    this.semRoda = st.semRoda;
    this.gira(0);
  }
  desmonta3d() {
    this.pano?.larga();
    this.pano = null;
    for (const m of [...this.G.children]) {
      uncast(m);
      this.G.remove(m);
      if (m.isInstancedMesh) m.dispose();
    }
    this.brilho?.material.dispose();
    this.brilho = this.vidro = null;
  }
  // Depois de instalar uma peça ou reformar
  redesenha() {
    this.monta3d();
  }
  nasce(o) {
    const g = this.g, E = this.E, C = RAPIER.ColliderDesc, desc = E.caixas.map((c) => C.cuboid(c[3], c[4], c[5]).setTranslation(c[0], c[1], c[2]).setDensity(0).setFriction(E.atrito ?? 0.35).setRestitution(0.02));
    if (E.corpo) desc.push(C.capsule(E.corpo[4], E.corpo[3]).setTranslation(E.corpo[0], E.corpo[1], E.corpo[2]).setDensity(0).setFriction(0.2));
    if (E.bolha) desc.push(C.ball(E.bolha[3]).setTranslation(E.bolha[0], E.bolha[1], E.bolha[2]).setDensity(0).setFriction(0).setRestitution(0.1));
    const q = o.q || [0, Math.sin((o.yaw || 0) / 2), 0, Math.cos((o.yaw || 0) / 2)];
    this.b = g.phys.addBody({ mesh: this.G, desc, pos: o.p, rot: q, kind: 'veic', info: { type: 'veic', v: this }, group: GROUP.VEIC, damp: 0, adamp: E.adamp ?? 0.7, ccd: E.massa < 200 });
    this.rb = this.b.rb;
    if (E.corpo) {
      this.gonzo = this.b.cols[this.b.cols.length - 1];
      this.gonzo.setEnabled(false);
    }
    if (this.barco) for (const c of this.b.cols) c.setSolverGroups(GROUP.CASCO);
    if (E.bolha) {
      this.bolha = this.b.cols[this.b.cols.length - 1];
      this.bolha.setCollisionGroups(GROUP.BOLHA);
      this.bolha.setEnabled(false);
    }
    // Caixas marcadas são da asa: só batem no que estiver em volta quando ela voa
    this.asas = E.caixas.flatMap((c, i) => (c[6] ? [[this.b.cols[i], c[6]]] : []));
    asas(this, 0);
    this.pesa(false);
    this.fixa(!this.barco || !this.boiaEm(...o.p));
  }
  // Num ponto assim, este barco boiaria?
  // Quanto do casco vazio fica debaixo da água
  get calado() {
    return this.E.casco.calado * (this.E.massa / (this.E.massa + this.E.piloto));
  }
  // Alguém em pé no convés neste passo da física
  pisada(p) {
    this.conves = 0.3;
    this.pisa.copy(p);
    this.peso = true;
  }
  boiaEm(x, y, z) {
    return nivel(this.g, x, z) - this.g.floorY(x, z) > this.calado + 0.09;
  }
  // Com alguém em cima a massa sobe e o centro de massa também
  pesa(com) {
    const E = this.E, m = E.massa + (com ? E.piloto : 0), r = E.raio, y = E.cm[1] * (com || E.massa > 300 ? 1 : 0.5);
    this.massa = m;
    this.rb.setAdditionalMassProperties(m, { x: E.cm[0], y, z: E.cm[2] }, { x: m * r[0] * r[0] * 1.0, y: m * r[1] * r[1], z: m * r[2] * r[2] * 0.6 }, { x: 0, y: 0, z: 0, w: 1 }, true);
  }
  // Estacionado vira corpo fixo: não escorrega, não gasta conta e dá para subir em cima
  fixa(on) {
    if (this.firme === on) return;
    this.firme = on;
    this.rb.setBodyType(on ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.Dynamic, true);
    if (!on) this.lv.set(0, 0, 0);
    this.parado = 0;
  }
  acorda() {
    this.fixa(false);
    this.parado = -0.6;
  }
  evento(nome, o = {}) {
    const p = this.G.position;
    bus.emit('veic', { v: this, k: this.k, nome, x: p.x, y: p.y + 0.4, z: p.z, ...o });
  }
  marcha(n) {
    this.S.marcha = n;
    this.S.troca = 0.32;
    this.evento('marcha', { n });
  }
  // ---- Motor ----
  liga() {
    const S = this.S;
    if (S.liga || !this.E.motor) return true;
    if (this.falta) return this.avisa(`Ainda faltam peças: ${this.lista()}`);
    if (this.hp <= 0) return this.avisa('O motor está quebrado. Conserte antes de ligar.');
    if (S.gas <= 0) return this.avisa('Tanque vazio. Abasteça com um galão de combustível.');
    if (this.imerso > (this.E.vau ?? 0.7)) return this.avisa('O motor não pega com água até aqui');
    S.liga = true;
    S.rpm = 300;
    S.marcha = 1;
    this.evento('liga');
    return true;
  }
  apaga(t) {
    if (!this.S.liga) return;
    this.S.liga = false;
    this.evento('apaga');
    if (t) this.avisa(t);
  }
  avisa(t, k = 'warn') {
    bus.emit('toast', { t, k });
    return false;
  }
  lista() {
    const L = [];
    for (const k in this.E.pecas) {
      const n = this.E.pecas[k].n - (this.pe[k] || 0);
      if (n > 0) L.push(n > 1 ? `${n} × ${this.E.pecas[k].nome.toLowerCase()}` : this.E.pecas[k].nome.toLowerCase());
    }
    return L.join(', ');
  }
  machuca(n, causa) {
    if (n <= 0 || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - n);
    if (this.hp <= 0) {
      this.apaga();
      this.evento('quebra', { causa });
      this.avisa(this.E.motor ? `${this.E.nome}: o motor pifou. Dá para consertar.` : `${this.E.nome} quebrou. Dá para consertar.`, 'bad');
      this.velho = !!this.E.motor || this.velho;
    }
  }
  // ---- Passo fixo ----
  passo(dt) {
    const rb = this.rb, lv = rb.linvel(), S = this.S, g = this.g;
    if (this.firme) return;
    // Pancada: o que a velocidade mudou além do que a física de rodas pediu
    const dv = Math.hypot(lv.x - this.lv.x, lv.y - this.lv.y, lv.z - this.lv.z);
    if (dv > 2.4 && this.bateu <= 0 && this.b.age > 0.5) {
      this.bateu = 0.35;
      this.batida(dv);
    }
    this.bateu = Math.max(0, (this.bateu || 0) - dt);
    if (!this.barco) this.agua(dt);
    else if (this.dono && (this.tomba || this.hp <= 0)) g.veic.desce({ ja: true });
    (PASSO[this.E.tipo] || passoTerra)(this, dt);
    const l2 = rb.linvel();
    this.lv.set(l2.x, l2.y - 9.81 * dt, l2.z);
    // Sem ninguém e quieto: estaciona
    const w = rb.angvel(), quieto = Math.hypot(l2.x, l2.y, l2.z) < 0.12 && Math.hypot(w.x, w.y, w.z) < 0.12;
    this.parado = this.dono || !quieto ? Math.min(0, this.parado + dt) : this.parado + dt;
    if (this.parado > 0.6 && (this.barco ? S.solo > 1 && S.boia < 0.75 && !this.conves : S.solo || this.b.age > 3)) this.fixa(true);
  }
  // Veículo de terra dentro da água: a madeira boia, o ferro afunda e o motor afoga
  agua(dt) {
    const g = this.g, E = this.E, p = this.rb.translation(), l = this.rb.linvel(), wl = g.waterY(p.x, p.z), h = Number.isFinite(wl) ? wl - p.y : 0, m = this.massa, vau = E.vau ?? 0.7;
    this.imerso = Math.max(0, h);
    if (h <= 0.04) return;
    const k = clamp(h / 0.9), leve = E.massa < 200;
    // Arrasto da água, e empuxo: o jipe só fica mais leve
    const F = leve ? m * 9.81 * Math.min(1.25, h / 0.22) - l.y * m * 3 : m * 9.81 * 0.32 * k;
    this.rb.applyImpulse({ x: -l.x * m * k * (leve ? 1.6 : 0.95) * dt, y: F * dt, z: -l.z * m * k * (leve ? 1.6 : 0.95) * dt }, true);
    if (h > vau) {
      if (this.S.liga) this.apaga('A água afogou o motor');
      if (this.dono && h > vau + (leve ? 0.12 : 0.35)) g.veic.desce({ ja: true });
    }
  }
  batida(dv) {
    const g = this.g, f = dv * this.E.bate;
    this.machuca((f - 2.4) * (this.E.massa > 300 ? 11 : 9), 'batida');
    this.evento('batida', { f: dv });
    if (this.dono) {
      g.player.cam.shake(clamp(dv / 7, 0.2, 1));
      const d = (dv - (this.E.massa > 300 ? 6.2 : 4.6)) * (this.E.massa > 300 ? 6 : 7);
      if (d > 0) g.surv.damage(d, 'veiculo');
      if (this.E.massa < 200 && !this.E.balao && dv > 6.5) g.veic.desce({ cai: true });
    }
  }
  // ---- Desenho, depois da física ----
  frame(dt, perto) {
    const S = this.S, G = this.G, longe = perto > (this.dono ? 1e9 : 20);
    if (longe !== this.longe) {
      this.longe = longe;
      const st = this.estado();
      this.corpo3d.geometry = longe ? leve(malha(this.k, 'fixo', st)) : malha(this.k, 'fixo', st);
      for (const n in this.partes) if (!this.partes[n].isInstancedMesh && !PECAS[this.k].soltas[n].longe) this.partes[n].visible = !longe;
    }
    if (this.cresce < 1) {
      this.cresce = Math.min(1, this.cresce + dt / 0.35);
      const u = 1 - (1 - this.cresce) ** 3;
      G.scale.setScalar(0.72 + 0.28 * u);
      this.b.sync(1);
    }
    if (!this.visto && perto < 13 && this.g.player.ctrl.grounded) this.acha();
    const f = perto > FREEZE + 4;
    if (this.b.off !== f && (this.firme || !this.dono) && !this.mao) {
      if (!f && this.barco && !this.firme) this.naOnda(true);
      this.b.freeze(f);
    }
    if (f) {
      // Longe, a física dorme e o barco só acompanha a altura da onda
      if (this.barco && !this.firme && perto < 400) this.naOnda();
      return;
    }
    if (this.E.deita) this.inclina(dt);
    if (this.E.balao && this.firme) calor(this, dt);
    _v.set(0, 0, 1).applyQuaternion(G.quaternion);
    _u.set(1, 0, 0).applyQuaternion(G.quaternion);
    S.inc = Math.asin(clamp(_v.y, -1, 1));
    S.lado = damp(S.lado, clamp(-_u.y * 1.2, -1, 1), 6, dt);
    S.freio = damp(S.freio, this.e.freio || (this.e.mao && this.dono) ? 1 : 0, 12, dt);
    S.volante = damp(S.volante, S.giro * (this.E.volta ?? 3.4), 18, dt);
    S.km += Math.abs(S.v) * dt * (this.firme ? 0 : 1);
    // Descida da vez, para quem não tem motor: vale do embalo até parar
    if (this.E.chuta && this.dono) {
      if (S.v > 1.2) {
        S.descida = (S.descida || 0) + S.v * dt;
        S.quieto = 0;
      } else if ((S.quieto = (S.quieto || 0) + dt) > 1.2 && S.descida) {
        if (S.descida > (S.recorde || 0) + 1 && S.descida > 20) {
          S.recorde = S.descida;
          this.evento('recorde', { m: S.descida });
          this.avisa(`Nova descida recorde: ${Math.round(S.descida)} metros`, 'good');
        }
        S.descida = 0;
      }
    }
    this.gira(this.firme && !this.E.balao ? 0 : dt);
    // Encalhado, volta a boiar se a água alcança o casco
    if (this.barco && this.firme && (this.tR = (this.tR || 0) - dt) <= 0) {
      this.tR = 0.5;
      const p = G.position;
      if (this.boiaEm(p.x, p.y, p.z) && nivel(this.g, p.x, p.z) > p.y) this.fixa(false);
    }
    if (this.barco) this.esteira(dt, perto);
    else if (!this.firme && perto < 45) this.rastro(dt);
    if (!this.firme) {
      this.g.veic.atropela(this, dt);
      // Último lugar seco, para onde o reboque leva
      this.tS = (this.tS || 0) - dt;
      if (this.tS <= 0 && !this.barco && !this.imerso && S.solo > 2 && !this.tomba) {
        this.tS = 0.7;
        this.seco = [G.position.x, G.position.z, this.g.veic.giro(this)];
      }
    }
    if (this.brilho) {
      this.brilho.visible = this.aceso;
      this.brilho.material.userData.u.uPow.value = damp(this.brilho.material.userData.u.uPow.value, this.E.balao ? 0.16 + S.fogo : S.farol ? 1 : 0, 9, dt);
    }
  }
  // Duas rodas: fica em pé na ladeira, deita para dentro da curva e, estacionado, descansa na vareta
  inclina(dt) {
    const Q = this.G.quaternion, S = this.S, D = this.E.deita, b = this.qb;
    if (!Q.equals(this.qv)) b.copy(Q);
    _u.set(1, 0, 0).applyQuaternion(b);
    _v.set(0, 1, 0).applyQuaternion(b);
    const nivel = clamp(Math.atan2(_u.y, _v.y), -0.5, 0.5), alvo = this.dono ? clamp(Math.atan((S.v * S.v * Math.tan(S.giro)) / (D.eixos * 9.81)) * 1.05, -D.max, D.max) : D.parado;
    S.deita = dt ? damp(S.deita ?? alvo, alvo, 7, dt) : (S.deita ?? alvo);
    this.qv.copy(Q.copy(b).multiply(_q.setFromAxisAngle(_Z, -(nivel + S.deita))));
  }
  naOnda(poe) {
    const g = this.g, p = this.b.p1, q = this.b.q1, y = Math.max(g.floorY(p[0], p[2]) + 0.02, nivel(g, p[0], p[2]) - this.calado);
    if (poe) this.b.place([p[0], y, p[2]], [...q]);
    else this.G.position.y = y;
  }
  // Rasto de espuma na popa e respingo na proa
  esteira(dt, perto) {
    const S = this.S, E = this.E, g = this.g, sp = Math.abs(S.v), F = E.esteira;
    if (!this.espuma) {
      if (sp < 0.7 || this.firme) return;
      this.espuma = new Wake(g, F);
    }
    const w = this.pt(0, 0, S.v < 0 ? -F.z : F.z, _p);
    this.espuma.update(dt, w.x, w.z, this.firme || S.boia < 0.3 ? 0 : sp);
    if (g.lite || sp < F.jato || perto > 40 || S.boia < 0.3) return;
    if (Math.random() < dt * 5 * (sp / F.v)) {
      const s = Math.random() < 0.5 ? -1 : 1, q = this.pt(s * F.w0 * 0.7, E.casco.calado, (S.v < 0 ? 1 : -1) * F.z * 0.72, _p);
      g.parts.splash(q.x, nivel(g, q.x, q.z), q.z, clamp(sp * 0.045, 0.1, 0.3));
    }
  }
  // Primeira vez que se chega perto de um veículo abandonado
  acha() {
    this.visto = 1;
    this.evento('achou');
    this.avisa(`${this.E.nome}: abandonado, mas dá para consertar`, 'good');
  }
  // Capim deitado, marcas no chão, poeira, neve levantada e água espirrada
  rastro(dt) {
    const g = this.g, E = this.E, S = this.S, sp = Math.abs(S.v), p = this.G.position, vx = this.lv.x, vz = this.lv.z, F = E.rastro;
    if (!F || !S.solo) return;
    if (this.dono || sp > 0.3) for (const [z, r] of F.amassa) {
      const w = this.pt(0, 0, z, _p);
      g.trample.press(w.x, w.z, r, 1, vx, vz);
    }
    const yaw = Math.atan2(vx, vz), po = (this.po = (this.po || 0) + sp * dt * (sp > 2 ? 1 : 0));
    this.passada = (this.passada || 0) + Math.hypot(vx, vz) * dt;
    const marca = this.passada > F.passo;
    if (marca) this.passada %= F.passo;
    let agua = 0;
    for (const w of this.rodas) {
      if (!w.toca) continue;
      const wl = g.waterY(w.px, w.pz), fundo = Number.isFinite(wl) ? wl - w.py : -1;
      if (fundo > 0.02) agua = Math.max(agua, fundo);
      const macio = MACIO[w.solo] || 0;
      if (marca && !w.guia && macio && fundo < 0.02 && sp > 0.2) g.prints.stamp(w.px, w.pz, sp > 0.5 ? yaw : 0, F.marca, F.passo * 0.62, macio * F.fundo, w.solo === 'mud' ? 1 : g.weather.wetness, 1);
      // Jato de terra: mais quando patina
      const forte = (sp > 2.5 ? clamp((sp - 2.5) / 12) : 0) + w.desliza * 0.9;
      if (forte > 0.05 && fundo < 0.02 && (macio || w.solo === 'dirt') && Math.random() < forte * dt * 14 * F.po) {
        const seco = 1 - (g.weather.wetness || 0) * 0.85;
        if (w.solo === 'snow') g.parts.burst(3, w.px, w.py + 0.08, w.pz, 0.1, 1.4, 1.2, { ...POEIRA_NEVE });
        else if (seco > 0.2) g.parts.dust(w.px - vx * 0.03, w.py, w.pz - vz * 0.03, g.soil(w.px, w.pz), F.po * (0.5 + forte) * seco);
      }
      if (fundo > 0.02 && sp > 1 && Math.random() < dt * 9 * clamp(sp / 5)) g.parts.splash(w.px, wl, w.pz, clamp(0.12 * F.po + sp * 0.05, 0.1, 0.9));
    }
    if (agua > 0.02 && !this.molhado && sp > 1.5) {
      this.evento('agua', { f: clamp(sp / 10) });
      g.parts.splash(p.x, p.y + agua, p.z, clamp(sp / 9, 0.3, 1.2));
    }
    this.molhado = agua > 0.02;
    this.fundo = agua;
    if (po > 6) {
      this.po = 0;
      if (sp > 4) g.wild?.noise(p.x, p.z, E.motor ? 60 : 18, 0.5);
    }
  }
  gira(dt) {
    const E = this.E, S = this.S, P = PECAS[this.k], R = this.partes.roda, D = P.dir;
    // Eixo de direção inclinado: garfo, guidão e roda giram juntos em volta dele
    if (D) {
      _qd.setFromAxisAngle(_v.set(0, Math.cos(D.t), -Math.sin(D.t)), S.giro);
      this.partes.guidao.quaternion.copy(_qd);
    }
    if (R) {
      const { em, liga } = P.soltas.roda;
      em.forEach((c, i) => {
        // Uma roda do desenho pode seguir dois pontos de apoio
        const L = liga?.[i], w = this.rodas[L ? L[0] : i];
        let vel = 0, comp = 0;
        for (const j of L || [i]) {
          const q = this.rodas[j], n = L ? L.length : 1;
          vel += q.vel / n;
          comp += (q.toca || this.firme ? q.comp : 0) / n;
        }
        w.ang = (w.ang + (vel / E.r) * dt) % (Math.PI * 2);
        const y = E.r - (S.sag || 0) + comp;
        w.y = dt ? damp(w.y ?? E.r, clamp(y, E.r - E.curso * 0.6, E.r + E.curso * 0.6), 22, dt) : (w.y ?? E.r);
        const some = this.semRoda?.includes(i) ? 0.0001 : 1;
        _p.set(c[0], w.y, c[2]);
        if (D && w.guia) {
          _q.copy(_qd).multiply(_q2.setFromEuler(_e.set(w.ang, 0, 0)));
          _p.sub(_v.set(...D.p)).applyQuaternion(_qd).add(_v);
        } else _q.setFromEuler(_e.set(w.ang, w.guia ? S.giro : 0, 0, 'YXZ'));
        R.setMatrixAt(i, _m.compose(_p, _q, _s.set(some, some, some)));
      });
      R.instanceMatrix.needsUpdate = true;
    }
    ANIMA[this.k]?.(this, dt);
    const v = this.partes.volante;
    if (v) v.quaternion.copy(v.userData.q0).multiply(_q.setFromEuler(_e.set(0, 0, S.volante)));
    const x = this.partes.eixo;
    if (x) x.rotation.y = S.giro;
    const c = this.partes.capo;
    if (c) {
      S.capo = damp(S.capo ?? 0, this.capoAberto ? 1 : 0, 7, dt);
      c.quaternion.copy(c.userData.q0).multiply(_q.setFromEuler(_e.set(-S.capo * 0.95, 0, 0)));
    }
  }
  // Ponto do veículo no mundo, e o contrário
  pt(x, y, z, out = new Vector3()) {
    return out.set(x, y, z).applyQuaternion(this.G.quaternion).add(this.G.position);
  }
  local(p, out = new Vector3()) {
    return out.copy(p).sub(this.G.position).applyQuaternion(_q2.copy(this.G.quaternion).invert());
  }
  // Leva um ponto do mundo junto com o último passo do corpo; devolve quanto ele girou
  carrega(p) {
    const b = this.b;
    _q.set(...b.q0).invert().premultiply(_q2.set(...b.q1));
    _v.set(p.x - b.p0[0], p.y - b.p0[1], p.z - b.p0[2]).applyQuaternion(_q);
    p.set(b.p1[0] + _v.x, b.p1[1] + _v.y, b.p1[2] + _v.z);
    return 2 * Math.atan2(_q.y, _q.w);
  }
  save() {
    const A = this.mao ? this.g.veic.apoia(this.k, this.b.p1[0], this.b.p1[2], this.g.veic.giro(this), this.b.p1[1] + 0.3) : null, p = A?.p || this.b.p1, q = A?.q || this.b.q1, r = (v) => +v.toFixed(3), S = this.S;
    return { k: this.k, id: this.id, p: p.map(r), q: q.map((v) => +v.toFixed(4)), hp: Math.round(this.hp), gas: r(S.gas), qu: S.quente > 0.01 ? r(S.quente) : undefined, pe: this.pe || undefined, velho: this.velho ? 1 : undefined, farol: S.farol ? 1 : undefined, ve: S.vela ? 1 : undefined, an: S.ancora ? [S.ancora.x, S.ancora.y, S.ancora.z].map(r) : undefined, km: Math.round(S.km), rec: Math.round(S.recorde) || undefined, c: this.inv ? this.inv.save() : undefined, me: this.meu || undefined, vi: this.visto || undefined, vl: this.dono ? [this.lv.x, this.lv.y, this.lv.z].map(r) : undefined, ga: this.dono && S.gasA > 0.01 ? r(S.gasA) : undefined };
  }
  remove() {
    this.desmonta3d();
    this.g.scene.remove(this.G);
    this.g.phys.removeBody(this.b);
    this.espuma?.dispose();
    this.espuma = null;
    this.fora = true;
  }
}
