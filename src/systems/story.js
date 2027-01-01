// História: anotações, objetivos, enigma do altar, conserto do farol, luneta do mirante e o caminho até o resgate.
import { NOTES, SIGN, risks } from './story-texts.js';
import { Rescue } from './rescue.js';
import { ITEMS } from './items.js';
import { beamMesh, columnMesh } from '../world/beams.js';
import { LAMP } from '../world/pois/sea.js';
import { FX } from '../world/particles.js';
import { U } from '../render/uniforms.js';
import { bus } from '../utils/events.js';
import { frameShot, ease } from '../utils/shot.js';
import { angDiff, clamp, damp, rnd, smoothstep, TAU } from '../utils/math.js';

const ORDER = ['chama', 'onda', 'lua', 'vento'];
const PIL = ['onda', 'lua', 'vento', 'chama']; // na ordem em que os pilares foram erguidos no altar
// Peças do farol: de onde vêm, onde encaixam e o que pedem na instalação
const PARTS = {
  bateria: { box: 'queda:bateria', nome: 'a bateria', put: 'Instalar a bateria', off: 'O berço está vazio. Falta uma bateria de 24 volts.' },
  circuito: { box: 'estacao:circuito', nome: 'o módulo de rádio', put: 'Encaixar o módulo de rádio', off: 'A caixa está sem o módulo de rádio.' },
  antena: { box: 'posto:antena', nome: 'a antena', put: 'Prender a antena', off: 'O suporte está vazio. Falta a antena.', need: [['fio', 2]] },
  lente: { box: 'altar:lente', nome: 'a lente', put: 'Montar a lente no aro', off: 'O aro está sem lente.' },
};
const VIOLET = [2.0, 0.95, 3.4];

// Máquinas abandonadas que dá para consertar: veículo, papel que explica e onde está cada peça (texto e lugar)
const CONSERTOS = [
  { id: 'jipe1', nota: 'jipe', t: 'Conserte o jipe da expedição', onde: { pneu: ['posto do vulcão', 'posto'], correia: ['posto do vulcão', 'posto'], batCarro: ['estação da serra', 'estacao'], vela: ['farol', 'farol'] },
    pista: ' Talvez a cabana ao lado tenha alguma pista.', leva: 'Você tem todas as peças. Leve até o capô do jipe.', pronto: 'Pronto para rodar.', seco: 'Só falta combustível. O Albatroz trouxe galões.' },
  { id: 'ultra1', nota: 'pista', t: 'Faça o ultraleve da Noemi voar', onde: { helice: ['faça na bancada', null], vela: ['estação da serra', 'estacao'], correia: ['caixa da pista', 'pista'], couro: ['caça de bicho grande', null] },
    pista: ' Talvez o caderno na mesa ao lado explique.', leva: 'Você tem todas as peças. Leve até o motor do ultraleve.', pronto: 'Pronto para voar. Motor todo e corra reto pela pista.', seco: 'Só falta combustível. Há galões ao lado dos tambores.' },
];

export class Story {
  constructor(g) {
    this.g = g;
    this.read = new Set();
    this.facts = new Set();
    this.inst = new Set();
    this.seq = [];
    this.solved = false;
    this.on = false;
    this.k = 0; // aquecimento da lâmpada
    this.a = 0; // giro da lente
    this.ring = 0;
    this.lit = [0.3, 0.3, 0.3, 0.3];
    this.mag = 0; // desvio da bússola
    this.magT = 9;
    this.pulseT = rnd(70, 150);
    this.pk = 0;
    this.q = []; // legendas na fila
    this.sig = 0;
    this.rescue = new Rescue(g, this);
    const s = g.world.meta.sites;
    this.at = { farol: s.farol, altar: s.altar };
    this.beams = [beamMesh({ len: 520, half: 0.020, r0: 0.32 }), beamMesh({ len: 300, half: 0.03, r0: 0.28 })];
    for (const b of this.beams) {
      b.position.set(s.farol.x + LAMP.x, s.farol.y + LAMP.y, s.farol.z + LAMP.z);
      g.scene.add(b);
    }
    this.col = columnMesh();
    this.col.position.set(s.altar.x, s.altar.y + 2.6, s.altar.z);
    g.scene.add(this.col);
    this.wire();
  }
  wire() {
    const g = this.g;
    bus.on('readNote', (e) => this.open(e.id));
    bus.on('drink', () => this.fact('agua'));
    bus.on('fireOn', () => this.fact('fogo'));
    bus.on('mine', () => this.fact('minerou'));
    bus.on('caveIn', (e) => {
      if (!this.fact('caverna') || g.equip.lit) return;
      this.say('Escuro demais para andar às cegas. Uma tocha resolve.', 4, 1.5);
    });
    bus.on('die', () => (this.q.length = 0));
    bus.on('cineSkip', (e) => e.k === 'luneta' && this.scopeEnd());
  }
  fact(id) {
    if (this.facts.has(id)) return false;
    this.facts.add(id);
    this.gT = 0;
    return true;
  }
  // Fala curta em legenda; espera a vez e nunca corre por trás de um menu
  say(t, T = 4, wait = 0) {
    this.q.push({ t, T, wait });
  }

  // ---- Anotações ----
  open(id) {
    const n = NOTES[id];
    if (!n) return;
    const first = !this.read.has(id);
    if (first) {
      this.read.add(id);
      this.gT = 0;
      if (id === 'carta') {
        this.g.explore.coast = true;
        this.g.explore.ver++;
      }
    }
    bus.emit('open', { menu: 'note', id });
    if (first) {
      bus.emit('note', { id, title: n.title });
      const r = { marina: 'Todo mundo saiu. Só falta eu.', cracha: 'Primeiro dia de trabalho. Já estou atrasado.', avo: 'Não passou em cima. Caiu em cima.', jipe: 'Um jipe inteiro, só falta montar.', pista: 'Alguém voou nesta ilha. Com isto aqui.', irene1: 'Caetano cuida do rádio… Vô?', foto: 'Esse sorriso eu conheço. É o meu avô.', caetano2: 'Quatro anos sozinho aqui, vô.', caetano: 'Primeiro a lente, depois a luz.', altar: 'Chama é um, onda é dois. Faltam duas.', manual: 'Isso eu sei consertar.' }[id];
      if (r) this.say(r, 3.6, 0.8);
    }
  }
  notes() {
    return [...this.read].filter((id) => NOTES[id]).map((id) => ({ id, ...NOTES[id], text: id === 'gravuras' ? this.engravings() : NOTES[id].text }));
  }
  engravings() {
    const l = ORDER.filter((k) => this.facts.has('s_' + k)).map((k) => `${SIGN[k].onde}: o sinal ${SIGN[k].nome}, ${risks(SIGN[k].n)}.`), f = 4 - l.length;
    return `${l.join('\n')}\n\n${f ? `${f === 1 ? 'Falta uma pedra' : `Faltam ${f} pedras`}. Há uma no fundo de cada caverna.` : 'São as quatro. No altar, cada pilar tem um desses sinais.'}`;
  }
  steleUse(o, p, add) {
    const s = o.spots?.stele, k = ORDER.find((q) => SIGN[q].cave === o.id);
    if (!s || !k) return;
    const seen = this.facts.has('s_' + k);
    add({ x: s.x, y: s.y, z: s.z, r: 2.6, pr: seen ? -0.4 : 0.2, text: seen ? 'Rever a gravura' : 'Examinar a gravura', clip: 'reach', fn: () => {
      this.read.add('gravuras');
      if (this.fact('s_' + k)) {
        bus.emit('engrave', { k, x: s.x, y: s.y, z: s.z });
        bus.emit('note', { id: 'gravuras', title: NOTES.gravuras.title });
      }
      this.say(`O sinal ${SIGN[k].nome}, com ${risks(SIGN[k].n)} embaixo.`, 4.5);
    } });
  }

  // ---- Objetivos ----
  has(k) {
    return this.inst.has(k) || this.g.pois.opened.has(PARTS[k].box) || this.g.inv.count(k) > 0;
  }
  goals() {
    if (this.gl && this.g.t < this.gT) return this.gl;
    this.gT = this.g.t + 0.5;
    const g = this.g, R = this.read, F = this.facts, X = g.explore.seen, S = g.world.meta.sites, out = [], N = Object.keys(PARTS), R0 = this.rescue.s;
    const add = (t, done, sub, to) => out.push({ t, done: !!done, sub, to });
    const n = [...g.pois.opened].filter((k) => k.startsWith('queda:')).length, why = R.has('caetano') || R.has('manual'), any = N.some((k) => this.has(k)), all = this.inst.size === 4;
    const base = R.has('marina') || X.has('acampamento'), way = base || R.has('carta') || R.has('rota') || X.has('farol');
    if (!g.pois.broken.has('queda:saida')) add('Encontre uma saída', false, g.inv.seen.has('machadoE') ? 'O teto fechou o corredor atrás das poltronas. Quebre a chapa com o machado.' : 'O teto fechou o corredor atrás das poltronas. Há um machado de emergência no cockpit, na parede da esquerda.', S.queda);
    add('Vasculhe os destroços do avião', n >= 3, `${Math.min(n, 3)} de 3 bagagens abertas. Mala com cadeado abre com o machado.`, S.queda);
    add('Procure notícias dos outros passageiros', R.has('marina'), 'Alguém deixou um recado preso numa mala, do lado de fora da passagem que você abriu.', S.queda);
    add('Beba água doce', F.has('agua'), 'Um riacho desce até a praia, a noroeste dos destroços. Fervida, a água não faz mal. Coco também mata a sede.');
    add('Consiga um machado', ['machado', 'machadoF', 'machadoE'].some((k) => g.inv.seen.has(k)), 'O do cockpit serve. De pedra, leva uma pedra, dois galhos e três fibras, em Criar.');
    add('Acenda uma fogueira', F.has('fogo'), 'Monte em Construir e guarde fibra ou folhas para a faísca.');
    if (base) add('Suba a trilha até o acampamento antigo', X.has('acampamento'), 'Marina viu barracas ao norte dos destroços.', S.acampamento);
    if (X.has('acampamento')) add('Descubra quem montou o acampamento', R.has('irene1') && R.has('rota'), 'Há um diário na mesa e um quadro com os postos da expedição.', S.acampamento);
    if (way) add('Chegue ao farol do cabo', X.has('farol'), 'Fica no cabo a sudoeste. A trilha passa pela cabana da margem.', S.farol);
    if (X.has('farol')) add('Descubra por que o farol está apagado', why, 'A casa do faroleiro ainda está de pé.', S.farol);
    if (why || any) {
      const kn = (id, r) => (X.has(id) || F.has('v_' + id) || r.some((k) => R.has(k)) ? S[id] : null);
      add('Tire a bateria do avião', this.has('bateria'), 'Está sob a escotilha do piso, na cabine de comando. Um martelo solta a trava.', S.queda);
      add('Busque o módulo de rádio na estação da serra', this.has('circuito'), 'Norte da ilha, na neve. Vá agasalhado ou leve fogo.', kn('estacao', ['rota', 'caetano']));
      add('Solte a antena no posto do vulcão', this.has('antena'), 'Nordeste, na beira da cinza. Leve água e um martelo.', kn('posto', ['rota', 'caetano']));
      const s = ORDER.filter((k) => F.has('s_' + k)).map((k) => `${k} ${SIGN[k].n}`);
      add('Tire a lente do Altar de Cristal', this.has('lente'), this.solved ? 'O altar se abriu. A lente está solta no centro.' : `Toque os quatro pilares na ordem certa. ${s.length ? `Pedras riscadas: ${s.join(', ')}.` : 'A ordem está gravada no fundo das cavernas.'}`, kn('altar', ['rota', 'altar', 'caetano']));
      const f = N.filter((k) => !this.inst.has(k)).map((k) => PARTS[k].nome);
      add('Monte as peças no farol', all, f.length ? `Falta instalar ${f.length > 1 ? `${f.slice(0, -1).join(', ')} e ${f[f.length - 1]}` : f[0]}. A antena pede dois pedaços de fio.` : 'Tudo no lugar.', S.farol);
    }
    if (all) add('Acenda o farol à noite', R0 >= 1, this.on ? 'O farol está aceso. De dia ninguém enxerga: espere anoitecer.' : 'A alavanca vermelha fica ao lado da lanterna.', S.farol);
    // Com o navio a caminho, o que ficou para trás não atrapalha mais
    if (R0 >= 1) for (let i = out.length; i--; ) if (!out[i].done) out.splice(i, 1);
    if (R0 >= 1) add('Vá até a praia do farol', R0 >= 6, R0 >= 4 ? 'O bote está na areia, ao pé do cabo.' : 'O navio está a caminho.', this.rescue.beach);
    if (R0 >= 6) add('Explore o que falta da ilha', false, `${Math.round(g.explore.pct * 100)}% do mapa revelado. O bote continua à sua espera.`);
    this.extras(out);
    return (this.gl = out);
  }
  // Tarefas à parte: aparecem no diário sem tomar o lugar do objetivo principal
  extras(out) {
    const g = this.g, S = g.world.meta.sites;
    for (const c of CONSERTOS) {
      const j = g.veic?.list.find((v) => v.id === c.id), li = this.read.has(c.nota), F = [];
      if (!j || !(j.visto || li)) continue;
      let to = null;
      for (const k in j.E.pecas) {
        const n = j.E.pecas[k].n - (j.pe[k] || 0) - g.inv.count(k);
        if (n <= 0) continue;
        const [lugar, s] = c.onde[k];
        F.push(`${n > 1 ? `${n} × ` : ''}${j.E.pecas[k].nome.toLowerCase()}${li ? ` (${lugar})` : ''}`);
        if (li && s) to ??= S[s];
      }
      const m = j.falta, sub = m ? (F.length ? `Falta achar: ${F.join(', ')}.${li ? '' : c.pista}` : c.leva) : j.S.gas > 0 || g.inv.count('gasolina') ? c.pronto : c.seco;
      out.push({ t: c.t, done: !m && j.S.gas > 0, sub, to: m && to ? to : { x: j.pos.x, z: j.pos.z }, extra: 1 });
    }
  }
  target() {
    const o = this.goals().find((q) => !q.done && !q.extra);
    return o?.to || null;
  }
  // told: a abertura já mostrou o despertar
  begin(told) {
    if (told) return;
    this.say('Fumaça. Gosto de sangue na boca. Estou vivo.', 4, 1.2);
    this.say('O corredor fechou. Preciso sair daqui.', 3.4, 0.6);
  }

  // ---- Altar ----
  altar(o, dt) {
    const g = this.g, off = g.pois.opened.has(PARTS.lente.box), n = this.seq.length;
    for (let i = 0; i < 4; i++) {
      // Em repouso acendem fraco, um de cada vez
      const idle = 0.22 + 0.55 * smoothstep(0.55, 1, Math.cos(g.t * 0.8 - (i * TAU) / 4)), w = off ? 0.04 : this.solved ? 1.5 : this.seq.includes(i) ? 1.7 + 0.25 * Math.sin(g.t * 7) : n ? 0.16 : idle;
      this.lit[i] = damp(this.lit[i], w + (off ? 0 : this.pk * 2), this.fl > 0 ? 30 : 5, dt);
      const d = o.dyn?.['p' + i];
      if (d) d.crys.uPow.value = 0.25 + this.lit[i] * 1.5;
    }
    o.lit = this.lit;
    this.fl = Math.max(0, (this.fl || 0) - dt);
    const D = o.dyn;
    if (!D?.anel) return;
    // Solto, o anel desce e assenta no pedestal
    this.drop = damp(this.drop ?? (off ? 1 : 0), off ? 1 : 0, 1.6, dt);
    this.ring += dt * (off ? 0 : this.solved ? 2.6 : 0.5 + this.pk * 6) * (1 - this.drop);
    g.pois.turn(o, 'anel', 0.35 * (1 - this.drop), this.ring, 0, 0, -0.62 * this.drop, 0);
    D.anel.glow.uPow.value = off ? 0.03 : 0.8 + this.pk * 4 + (this.solved ? 1 : 0);
    D.lente.q.visible = !off;
    g.pois.turn(o, 'lente', 0, this.ring * 0.6 + (this.solved ? 0 : 0.4 * Math.sin(g.t * 0.7)), 0, 0, 0.05 * Math.sin(g.t * 1.1) - (this.solved ? 0.22 : 0), 0);
    D.lente.glow.uPow.value = 0.6 + this.pk * 5 + (this.solved ? 1.2 : 0);
    if (!g.lite && !off && (this.solved || n)) g.amb.every('altar', 10 * g.parts.k, dt, () => {
      const i = this.solved ? (Math.random() * 4) | 0 : this.seq[(Math.random() * n) | 0], s = o.spots['p' + i], c = o.spots.lente, k = Math.random();
      g.parts.spawn(s.x + (c.x - s.x) * k, s.y + 1.2 + (c.y - s.y - 1.2) * k + rnd(-0.15, 0.15), s.z + (c.z - s.z) * k, (c.x - s.x) * 0.25, 0.1, (c.z - s.z) * 0.25, { ...FX.mote, wind: 0, s0: 0.05, life: 1.2, col: [0.8, 0.45, 1.5] });
    });
  }
  altarUse(o, p, add) {
    const g = this.g, off = g.pois.opened.has(PARTS.lente.box);
    if (off || !o.spots) return;
    if (this.solved) {
      const c = o.spots.lente;
      add({ x: c.x, y: c.y - 0.5, z: c.z, r: 2.2, pr: 0.5, text: 'Tirar a lente', item: 'lente', clip: 'reach', fn: () => this.takeLens(o) });
      return;
    }
    PIL.forEach((k, i) => {
      const s = o.spots['p' + i];
      if (this.seq.includes(i)) return;
      add({ x: s.x, y: s.y, z: s.z, r: 1.9, pr: 0.2, text: `Tocar o pilar ${SIGN[k].nome}`, clip: 'reach', fn: () => this.touch(o, i) });
    });
  }
  touch(o, i) {
    const g = this.g, s = o.spots['p' + i], c = o.spots.lente, k = PIL[i];
    if (this.solved || this.seq.includes(i)) return;
    this.fact('tocou');
    if (k !== ORDER[this.seq.length]) {
      // Descarga: apaga tudo, empurra e molha a tocha de violeta
      const p = g.player.ctrl.pos, a = Math.atan2(p.x - s.x, p.z - s.z);
      this.seq = [];
      this.fl = 0.6;
      g.flash(s.x, s.y + 0.6, s.z, 14, [9, 4, 16], 0.5);
      g.parts.burst(34, s.x, s.y + 0.6, s.z, 0.3, 2.2, 3.4, { ...FX.spark, col: [0.8, 0.45, 1.6] });
      g.player.cam.shake(0.7);
      g.surv.st = Math.max(0, g.surv.st - 28);
      if (g.surv.hp > 16) g.surv.damage(7, 'descarga', a);
      bus.emit('altarFail', { x: s.x, y: s.y, z: s.z });
      if (this.fact('errou')) this.say('Os pilares se apagaram juntos. A ordem importa.', 4.5, 0.6);
      return;
    }
    this.seq.push(i);
    g.flash(s.x, s.y + 1, s.z, 12, [5, 2.4, 9], 0.7);
    g.parts.burst(16, s.x, s.y + 1.2, s.z, 0.3, 0.5, 1.2, { ...FX.mote, wind: 0, s0: 0.06, col: [0.8, 0.45, 1.5] });
    bus.emit('pillar', { k, i, n: this.seq.length, x: s.x, y: s.y, z: s.z });
    if (this.seq.length === 4) {
      this.solved = true;
      this.gT = 0;
      this.pk = 1;
      g.flash(c.x, c.y, c.z, 26, [12, 6, 22], 1.2);
      g.player.cam.shake(0.5);
      bus.emit('altarOpen', { x: c.x, y: c.y, z: c.z });
      this.say('O zumbido mudou. A lente desceu.', 4, 1);
    }
  }
  takeLens(o) {
    const g = this.g, c = o.spots.lente;
    if (g.pois.opened.has(PARTS.lente.box)) return;
    g.pois.opened.add(PARTS.lente.box);
    g.res.give('lente', 1, c.x, c.y, c.z);
    g.flash(c.x, c.y, c.z, 30, [10, 5, 18], 1.4);
    g.parts.burst(40, c.x, c.y, c.z, 0.4, 0.8, 2.6, { ...FX.mote, wind: 0, s0: 0.07, life: 2.4, col: [0.8, 0.45, 1.5] });
    this.pk = 1;
    this.gT = 0;
    bus.emit('altarOff', { x: c.x, y: c.y, z: c.z });
    this.say('Silêncio. Pela primeira vez, a ilha está quieta.', 5, 1.6);
  }
  // Clarão que derruba instrumentos: coluna de luz, cristais acesos e bússola girando
  // Só a luz: coluna acesa, cristais e bússola. A abertura usa enquanto o avião passa
  flare(k) {
    if (k <= this.pk) return;
    this.pk = k;
    this.magT = 0;
  }
  pulse() {
    const g = this.g, A = this.at.altar, p = g.player.ctrl.pos, d = Math.hypot(A.x - p.x, A.z - p.z);
    this.pk = 1;
    this.magT = 0;
    if (!g.player.ctrl.inCave) {
      g.weather.flash = Math.max(g.weather.flash, 0.65 * clamp(1.15 - d / 1700, 0.2, 1));
      g.weather.flashC = VIOLET;
      g.weather.fall = 1.1; // incha e some devagar, diferente do estalo de um raio
      g.weather.aim(A.x - p.x, A.z - p.z);
    }
    if (d < 260) g.player.cam.shake(0.45 * (1 - d / 260));
    bus.emit('pulse', { x: A.x, y: A.y, z: A.z, d });
    if (this.fact('clarao')) this.say(this.read.has('irene1') ? 'O clarão do diário. A bússola enlouqueceu.' : 'Que luz foi essa? A bússola está girando sozinha.', 5, 1);
  }

  // ---- Farol ----
  lampK() {
    return this.k * (0.55 + 0.45 * (this.g.sky.night || 0));
  }
  beacon(o, dt) {
    const D = o.dyn, g = this.g;
    if (!D?.lampada) return;
    for (const k of ['lente', 'circuito', 'bateria', 'antena']) D[k].q.visible = this.inst.has(k);
    for (const k of ['lampada', 'lente']) {
      g.pois.turn(o, k, 0, this.a, 0);
      D[k].glow.uPow.value = this.k * 14;
    }
    this.lev = damp(this.lev ?? (this.on ? 1 : 0), this.on ? 1 : 0, 7, dt);
    g.pois.turn(o, 'chave', this.lev * 2.2, 0, 0);
  }
  beaconUse(o, p, add) {
    const g = this.g, S = o.spots;
    if (!S?.chave) return;
    for (const k in PARTS) {
      const s = S[k === 'lente' ? 'lampada' : k], P = PARTS[k];
      if (this.inst.has(k)) continue;
      const have = g.inv.count(k), t = { x: s.x, y: k === 'lente' ? s.y - 0.5 : s.y, z: s.z, r: 2.1, pr: have ? 0.35 : -0.1, text: P.put, item: k, clip: 'build', fn: () => this.install(k, s) };
      if (!have) t.off = P.off;
      else if (P.need && !g.inv.has(P.need)) t.off = `Faltam ${P.need.map(([id, n]) => `${n} × ${ITEMS[id].name.toLowerCase()}`).join(', ')} para ligar o cabo.`;
      add(t);
    }
    const c = S.chave, t = { x: c.x, y: c.y, z: c.z, r: 1.7, pr: 0.3, text: this.on ? 'Desligar o farol' : 'Ligar o farol', clip: 'reach', fn: () => this.toggle(c) };
    if (this.inst.size < 4) t.off = 'A alavanca se mexe, mas nada acontece. Ainda faltam peças.';
    add(t);
  }
  install(k, s) {
    const g = this.g, P = PARTS[k];
    if (this.inst.has(k) || !g.inv.count(k) || (P.need && !g.inv.has(P.need))) return;
    g.inv.take(k, 1);
    for (const [id, n] of P.need || []) g.inv.take(id, n);
    this.inst.add(k);
    this.gT = 0;
    g.parts.sparks(s.x, s.y, s.z, 0, 1, 0);
    bus.emit('install', { k, x: s.x, y: s.y, z: s.z, n: this.inst.size });
    if (this.inst.size === 4) this.say('Quatro de quatro. Só falta a alavanca.', 4, 0.6);
  }
  toggle(c) {
    this.on = !this.on;
    this.gT = 0;
    bus.emit(this.on ? 'beaconOn' : 'beaconOff', { x: c.x, y: c.y, z: c.z });
    if (this.on) {
      if (this.g.sky.night > 0.45) this.say('A lâmpada engasga, treme… e gira.', 4, 1.2);
      else this.say('De dia a luz some no céu claro. De noite vão me ver.', 4.5, 1.2);
    }
  }

  // ---- Luneta do mirante: varredura pelos marcos da ilha ----
  scopeUse(o, p, add) {
    const s = o.spots?.luneta;
    if (s) add({ x: s.x, y: s.y, z: s.z, r: 1.9, pr: 0.25, text: 'Olhar pela luneta', fn: () => this.scope(s) });
  }
  scope(s) {
    const g = this.g, W = g.world, S = W.meta.sites, eye = [s.x, s.y + 0.42, s.z], P = g.explore.places, name = (id) => P.find((q) => q.id === id)?.name;
    if (g.cine) return;
    const L = [
      ['farol', S.farol.x, S.farol.y + 14, S.farol.z, 6, 'O farol do cabo. Apagado, mas inteiro.'], ['naufragio', S.naufragio.x, S.naufragio.y + 3, S.naufragio.z, 6.5, 'Um navio partido nas pedras do oeste.'],
      ['castelo', S.castelo.x, S.castelo.y + 12, S.castelo.z, 11, 'Torres de pedra no meio do violeta.'], ['altar', S.altar.x, S.altar.y + 8, S.altar.z, 7, 'Cristais em círculo. Alguma coisa pisca no centro.'],
      ['estacao', S.estacao.x, S.estacao.y + 5, S.estacao.z, 6, 'Uma casa na neve, com um mastro.'], ['posto', S.posto.x, S.posto.y + 5, S.posto.z, 6.5, 'O vulcão. Tem uma cabana na beira da cinza.'],
    ].map(([id, x, y, z, fov, t]) => {
      const d = Math.hypot(x - eye[0], z - eye[2]), a = Math.atan2(x - eye[0], z - eye[2]);
      // Só mostra o que o relevo deixa ver
      let open = true;
      for (let k = 0.04; k < 0.96 && open; k += 0.02) if (W.heightAt(eye[0] + (x - eye[0]) * k, eye[2] + (z - eye[2]) * k) > eye[1] + (y - eye[1]) * k) open = false;
      return { id, x, y, z, d, a, t, open, fov };
    }).filter((q) => q.open);
    if (!L.length) return this.say('Só mato e névoa daqui.', 3);
    L.sort((a, b) => a.a - b.a);
    this.sc = { eye, L, i: 0, t: 0, a: L[0].a, p: Math.atan2(L[0].y - eye[1], L[0].d), f: 30, name };
    g.cine = 'luneta';
    g.player.visible = false;
    bus.emit('cine', { on: true, k: 'luneta', skip: 'Largar a luneta' });
    g.player.cam.cut = (cam, dt) => this.scopeCam(cam, dt);
  }
  scopeCam(cam, dt) {
    const c = this.sc, q = c.L[c.i], g = this.g;
    c.t += dt;
    const go = 1 - Math.exp(-dt * 2.6);
    c.a += angDiff(c.a, q.a) * go;
    c.p += (Math.atan2(q.y - c.eye[1], q.d) - c.p) * go;
    c.f = damp(c.f, q.fov, 1.6, dt);
    const s = 0.0016 * c.f * 0.12, a = c.a + s * Math.sin(g.t * 1.3), p = c.p + s * Math.sin(g.t * 1.9 + 1), D = 100;
    frameShot(cam, c.eye, [c.eye[0] + Math.sin(a) * Math.cos(p) * D, c.eye[1] + Math.sin(p) * D, c.eye[2] + Math.cos(a) * Math.cos(p) * D], c.f);
    if (c.t > 1.1 && !q.done) {
      q.done = true;
      this.fact('v_' + q.id);
      g.explore.reveal(q.x, q.z, 120);
      bus.emit('legend', { t: q.t, T: 3.2 });
    }
    if (c.t > 4.6) {
      c.t = 0;
      if (++c.i >= c.L.length) this.scopeEnd();
    }
  }
  scopeEnd() {
    const g = this.g;
    if (g.cine !== 'luneta') return;
    g.cine = null;
    g.player.cam.cut = null;
    g.player.visible = true;
    // Quem larga antes da hora também leva para o mapa o que já viu
    bus.emit('legend', { t: '', T: 0 });
    bus.emit('cine', { on: false, k: 'luneta' });
    this.sc = null;
  }

  update(dt) {
    const g = this.g, night = g.sky.night || 0, off = g.pois.opened.has(PARTS.lente.box);
    // Legendas
    const q = this.q[0];
    if (q && !g.menu && !g.cine && !g.dead) {
      if ((q.wait -= dt) <= 0) {
        if (!q.on) {
          q.on = true;
          bus.emit('legend', { t: q.t, T: q.T });
        }
        if ((q.T -= dt) <= 0) this.q.shift();
      }
    }
    // Clarões só existem enquanto a lente está no altar
    if (!off && !g.cine && night > 0.5 && !g.sleeping && (this.pulseT -= dt) <= 0) {
      this.pulseT = rnd(110, 260);
      this.pulse();
    }
    this.pk = Math.max(0, this.pk - dt * 0.42);
    const pk = this.pk ** 2 * (0.72 + 0.28 * Math.sin(this.pk * 40));
    U.uVio.value = pk;
    this.col.visible = pk > 0.004;
    this.col.userData.u.uK.value = pk * (1.1 - 0.5 * night);
    // O caco preso na turbina bate como um coração e responde quando os cristais acendem
    const c = g.t % 3.2, bate = (a, k) => (c < a ? 0 : k * Math.min(1, (c - a) * 14) * Math.exp((a - c) * 3.4));
    this.caco = 0.1 + bate(0.1, 1) + bate(0.52, 0.7) + pk * 1.2;
    // Bússola: uma volta inteira que vai perdendo força
    this.magT += dt;
    this.mag = this.magT < 7 ? TAU * (1 - ease(clamp(this.magT / 5))) + 0.5 * Math.sin(this.magT * 4) * Math.exp(-this.magT * 0.5) : 0;

    // Farol
    this.k = damp(this.k, this.on ? (this.k < 0.35 && Math.random() < 0.2 ? 0 : 1) : 0, this.on ? 0.9 : 3, dt);
    this.a = (this.a + dt * 0.62 * smoothstep(0.1, 0.8, this.k)) % TAU;
    const v = this.k * smoothstep(0.12, 0.6, night);
    this.beams.forEach((b, i) => {
      b.visible = v > 0.01;
      b.rotation.y = this.a + i * Math.PI;
      b.userData.u.uK.value = v * (i ? 0.16 : 0.62);
      if (!b.visible) return;
      // O facho para onde encontra a montanha
      const x = Math.sin(b.rotation.y), z = Math.cos(b.rotation.y), L = b.userData.u.uL.value, P = b.position;
      let r = 4;
      while (r < L.x && g.world.heightAt(P.x + x * r, P.z + z * r) < P.y) r += 1.5 + r * 0.03;
      L.z = r < L.x ? r / L.x + 0.012 : 2;
    });
    if (this.on && night > 0.45 && this.inst.size === 4) this.sig += dt;
    if (this.sig > 7 && this.rescue.s === 0) {
      this.rescue.go(1);
      this.gT = 0;
    }
    this.rescue.update(dt, night);
  }

  save() {
    return { r: [...this.read], f: [...this.facts], i: [...this.inst], q: this.seq, k: this.solved ? 1 : 0, on: this.on ? 1 : 0, R: this.rescue.save() };
  }
  load(d) {
    const ok = (a, f) => (Array.isArray(a) ? a.filter(f) : []);
    this.read = new Set(ok(d?.r, (k) => NOTES[k]));
    this.facts = new Set(ok(d?.f, (k) => typeof k === 'string'));
    this.inst = new Set(ok(d?.i, (k) => PARTS[k]));
    this.seq = ok(d?.q, (k) => PIL[k]);
    this.solved = !!d?.k;
    this.on = !!d?.on && this.inst.size === 4;
    this.k = this.on ? 1 : 0;
    this.sig = 0;
    this.q.length = 0;
    this.pk = 0;
    this.drop = this.lev = undefined;
    this.gl = null;
    this.pulseT = rnd(70, 150);
    this.rescue.load(d?.R);
  }
}
