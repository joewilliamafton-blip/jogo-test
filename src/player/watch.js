// Relógio MARÉ no pulso esquerdo: modelo preso ao antebraço, tela viva com cinco páginas e o gesto de olhar as horas.
import { Mesh, Matrix4, Vector3, CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter, BufferGeometry, BufferAttribute } from 'three';
import { unpackModel } from '../render/rig.js';
import { makeMat } from '../render/materials.js';
import { bus } from '../utils/events.js';
import { clamp } from '../utils/math.js';

const W = 432, H = 308, TINTA = '#10211d', FUNDO = '#b4e2d0', APAGADO = 'rgba(16,33,29,.13)';
// Letras de 5 x 7 pontos: um número por coluna, bit 0 em cima
const F = {
  ' ': [0, 0, 0, 0, 0], '%': [35, 19, 8, 100, 98], '+': [8, 8, 62, 8, 8], ',': [0, 80, 48, 0, 0], '-': [8, 8, 8, 8, 8], '.': [0, 96, 96, 0, 0], '/': [32, 16, 8, 4, 2], ':': [0, 54, 54, 0, 0], '°': [0, 6, 9, 9, 6],
  0: [62, 81, 73, 69, 62], 1: [0, 66, 127, 64, 0], 2: [66, 97, 81, 73, 70], 3: [33, 65, 69, 75, 49], 4: [24, 20, 18, 127, 16], 5: [39, 69, 69, 69, 57], 6: [60, 74, 73, 73, 48], 7: [1, 113, 9, 5, 3], 8: [54, 73, 73, 73, 54], 9: [6, 73, 73, 41, 30],
  A: [126, 17, 17, 17, 126], B: [127, 73, 73, 73, 54], C: [62, 65, 65, 65, 34], D: [127, 65, 65, 34, 28], E: [127, 73, 73, 73, 65], F: [127, 9, 9, 9, 1], G: [62, 65, 73, 73, 122], H: [127, 8, 8, 8, 127], I: [0, 65, 127, 65, 0], J: [32, 64, 65, 63, 1], K: [127, 8, 20, 34, 65], L: [127, 64, 64, 64, 64], M: [127, 2, 12, 2, 127],
  N: [127, 4, 8, 16, 127], O: [62, 65, 65, 65, 62], P: [127, 9, 9, 9, 6], Q: [62, 65, 81, 33, 94], R: [127, 9, 25, 41, 70], S: [70, 73, 73, 73, 49], T: [1, 1, 127, 1, 1], U: [63, 64, 64, 64, 63], V: [31, 32, 64, 32, 31], W: [63, 64, 56, 64, 63], X: [99, 20, 8, 20, 99], Y: [7, 8, 112, 8, 7], Z: [97, 81, 73, 69, 67],
};
const AC = { '\u0301': [[3, -3], [2, -2]], '\u0302': [[1, -2], [2, -3], [3, -2]], '\u0303': [[0, -2], [1, -3], [2, -2], [3, -2], [4, -3]], '\u0327': [[2, 7], [1, 8]] };
const ICO = {
  vida: ['011000110', '111101111', '111111111', '111111111', '011111110', '001111100', '000111000', '000010000'],
  agua: ['0001000', '0011100', '0011100', '0111110', '1111111', '1111111', '1111111', '0111110', '0011100'],
  comida: ['1010100110', '1010101111', '1010101111', '1111101111', '0111001111', '0010000110', '0010000100', '0010000100', '0010000100'],
  energia: ['0001110', '0011100', '0111000', '1111110', '0001110', '0011100', '0011000', '0110000', '0100000'],
  sol: ['00000100000', '01000100010', '00100000100', '00001110000', '00011111000', '11011111011', '00011111000', '00001110000', '00100000100', '01000100010', '00000100000'],
  lua: ['0001110000', '0011100000', '0111000000', '1111000000', '1111000000', '1111100001', '0111110011', '0011111110', '0001111100'],
  nuvem: ['0000111000', '0001111110', '0111111111', '1111111111', '1111111111', '0111111110'],
  chuva: ['0000111000', '0001111110', '0111111111', '1111111111', '0111111110', '0000000000', '0100100100', '1001001000'],
  neve: ['0001000', '0101010', '0011100', '1111111', '0011100', '0101010', '0001000'],
  curativo: ['00000011100', '00000111110', '00001101111', '00011111011', '00111010111', '01110101110', '11101011100', '11011111000', '11110110000', '01111100000', '00111000000'],
  bem: ['00111111100', '01100000110', '11000000011', '10010001001', '10010001001', '10000000001', '10100000101', '10011111001', '11000000011', '01100000110', '00111111100'],
  termo: ['00111000', '00101011', '00101000', '00101011', '00111000', '00111011', '01111100', '11111110', '11111110', '01111100'],
};
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

class Visor {
  constructor() {
    const c = (this.cv = document.createElement('canvas'));
    c.width = W;
    c.height = H;
    this.x = c.getContext('2d');
    this.tex = new CanvasTexture(c);
    this.tex.colorSpace = SRGBColorSpace;
    this.tex.minFilter = LinearMipmapLinearFilter;
    this.tex.magFilter = LinearFilter;
    this.tex.anisotropy = 4;
    this.k = '';
  }
  bit(m, x, y, s) {
    m.forEach((l, j) => [...l].forEach((b, i) => b === '1' && this.x.fillRect(x + i * s, y + j * s, s, s)));
    return m[0].length * s;
  }
  larg(t, s) {
    return [...t.normalize('NFD')].filter((c) => !AC[c]).length * 6 * s - s;
  }
  // al: 0 esquerda, 0.5 centro, 1 direita
  txt(t, x, y, s = 3, al = 0) {
    const X = this.x;
    x = Math.round(x - this.larg(t, s) * al);
    let x0 = x;
    for (const ch of t.normalize('NFD')) {
      if (AC[ch]) {
        for (const [i, j] of AC[ch]) X.fillRect(x0 + i * s, y + j * s, s + 1, s);
        continue;
      }
      x0 = x;
      (F[ch] || F[' ']).forEach((c, i) => {
        for (let j = 0; j < 7; j++) if ((c >> j) & 1) X.fillRect(x + i * s, y + j * s, s + 1, s);
      });
      x += 6 * s;
    }
  }
  dig(n, x, y, w, h, t) {
    const X = this.x, g = 2.5, hv = (cx, cy, l) => [[cx - l / 2, cy], [cx - l / 2 + t / 2, cy - t / 2], [cx + l / 2 - t / 2, cy - t / 2], [cx + l / 2, cy], [cx + l / 2 - t / 2, cy + t / 2], [cx - l / 2 + t / 2, cy + t / 2]], vv = (cx, cy, l) => hv(cy, cx, l).map(([a, b]) => [b, a]);
    const lw = w - t - g * 2, lh = (h - t) / 2 - g * 2, S = { a: hv(x + w / 2, y + t / 2, lw), g: hv(x + w / 2, y + h / 2, lw), d: hv(x + w / 2, y + h - t / 2, lw), f: vv(x + t / 2, y + t / 2 + (h - t) / 4, lh), b: vv(x + w - t / 2, y + t / 2 + (h - t) / 4, lh), e: vv(x + t / 2, y + h - t / 2 - (h - t) / 4, lh), c: vv(x + w - t / 2, y + h - t / 2 - (h - t) / 4, lh) };
    for (const k in S) {
      X.fillStyle = SEG[n].includes(k) ? TINTA : APAGADO;
      X.beginPath();
      S[k].forEach(([a, b], i) => (i ? X.lineTo(a, b) : X.moveTo(a, b)));
      X.fill();
    }
    X.fillStyle = TINTA;
  }
  barra(x, y, w, h, v, n = 10) {
    const X = this.x, l = w / n;
    X.strokeStyle = TINTA;
    X.lineWidth = 3;
    X.strokeRect(x - 4.5, y - 4.5, w + 7, h + 9);
    for (let i = 0; i < n; i++) {
      X.fillStyle = i < Math.ceil(v * n - 0.02) ? TINTA : APAGADO;
      X.fillRect(x + i * l, y, l - 3, h);
    }
    X.fillStyle = TINTA;
  }
  titulo(t) {
    this.txt(t, W / 2, 24, 4, 0.5);
    this.x.fillRect(30, 62, W - 60, 3);
  }
  // Só redesenha quando algum valor mostrado muda
  mostra(p, d) {
    const k = p + JSON.stringify(d[p]);
    if (k === this.k) return false;
    this.k = k;
    const X = this.x, q = d[p];
    X.fillStyle = FUNDO;
    X.fillRect(0, 0, W, H);
    X.fillStyle = TINTA;
    PAG[p].call(this, q);
    for (let i = 0; i < PAG.length; i++) {
      X.beginPath();
      X.arc(W / 2 + (i - 2) * 24, 290, i === p ? 7 : 4, 0, 7);
      X.fill();
    }
    this.tex.needsUpdate = true;
    return true;
  }
}
const PAG = [
  function hora([dia, ceu, grau, h, vida, agua]) {
    this.txt('DIA ' + dia, 42, 24, 4);
    const l = this.larg(grau, 4);
    this.txt(grau, W - 40, 24, 4, 1);
    this.bit(ICO[ceu], W - 40 - l - 14 - ICO[ceu][0].length * 3, 38 - ICO[ceu].length * 1.5, 3);
    this.x.fillRect(30, 62, W - 60, 3);
    [32, 124, 240, 332].forEach((x, i) => this.dig(+h[i], x, 80, 70, 128, 17));
    this.x.fillRect(210, 112, 14, 16);
    this.x.fillRect(210, 160, 14, 16);
    this.bit(ICO.vida, 34, 232, 3);
    this.barra(74, 235, 130, 18, vida, 8);
    this.bit(ICO.agua, 230, 231, 3);
    this.barra(264, 235, 130, 18, agua, 8);
  },
  function vitais(l) {
    this.titulo('VITAIS');
    l.forEach(([ic, n, v], i) => {
      const y = 86 + i * 50;
      this.bit(ICO[ic], 22, y - 4, 3);
      this.txt(n, 62, y, 3);
      this.barra(202, y + 1, 130, 19, v / 100);
      this.txt(v + '%', 416, y, 3, 1);
    });
  },
  function saude([ic, a, b, c, t]) {
    this.titulo('SAÚDE');
    this.bit(ICO[ic], 30, 88, 7);
    this.txt(a, 128, b ? 92 : 108, 4);
    if (b) this.txt(b, 128, 132, 4);
    this.txt(c, W / 2, 184, 3, 0.5);
    this.x.fillRect(30, 214, W - 60, 3);
    this.bit(ICO.termo, 112, 230, 4);
    this.txt(t, 162, 234, 5);
  },
  function ambiente([ic, g, uv, s, h]) {
    this.titulo('AMBIENTE');
    const m = ICO[ic];
    this.bit(m, 84 - m[0].length * 4, 124 - m.length * 4, 8);
    this.txt(g, 176, 88, 6);
    this.txt(uv, 178, 146, 4);
    this.x.fillRect(30, 190, W - 60, 3);
    this.txt(s, W / 2, 206, 3, 0.5);
    this.txt(h, W / 2, 236, 5, 0.5);
  },
  function estatisticas(l) {
    this.titulo('ESTATÍSTICAS');
    l.forEach(([n, v], i) => {
      this.txt(n, 24, 84 + i * 40, 3);
      this.txt(String(v), W - 24, 84 + i * 40, 3, 1);
    });
  },
];
export const PAGINAS = PAG.length;

const dois = (n) => String(n).padStart(2, '0'), hm = (h) => dois(Math.floor(h) % 24) + dois(Math.floor((h % 1) * 60 + 1e-6));
// O que cada página mostra, sempre tirado do estado do jogo
export function dados(g) {
  const s = g.surv, w = g.weather, t = g.time, e = g.stats, pct = (v) => Math.round(clamp(v / 100) * 100), noite = t.night, grau = Math.round(w.temp) + '°C';
  const ceu = w.snow > 0.2 ? 'neve' : w.rain > 0.15 ? 'chuva' : w.kind !== 'limpo' ? 'nuvem' : noite ? 'lua' : 'sol';
  const st = s.maxSt ? (s.st / 100) * 100 : s.st;
  let q;
  if (s.hp < 35) q = ['curativo', 'FERIMENTO', 'GRAVE', 'USE UMA BANDAGEM'];
  else if (s.sick > 0) q = ['curativo', 'DOENTE', '', 'TOME UM REMÉDIO'];
  else if (s.water < 22) q = ['agua', 'COM SEDE', '', 'BEBA ÁGUA LIMPA'];
  else if (s.food < 22) q = ['comida', 'COM FOME', '', 'COMA ALGUMA COISA'];
  else if (s.body < -45) q = ['neve', 'COM FRIO', '', 'FIQUE PERTO DO FOGO'];
  else if (s.body > 45) q = ['sol', 'COM CALOR', '', 'PROCURE UMA SOMBRA'];
  else if (s.hp < 75) q = ['curativo', 'FERIMENTO', 'LEVE', 'COMA, BEBA E DESCANSE'];
  else if (s.rest < 22) q = ['lua', 'COM SONO', '', 'DURMA UM POUCO'];
  else q = ['bem', 'TUDO BEM', '', 'CORPO EM BOM ESTADO'];
  const sol = noite ? 0 : clamp(1 - Math.abs(t.h - 12) / 6.4) * (w.kind === 'limpo' ? 1 : 0.55), cai = t.h > 5.4 && t.h < 18.7;
  return [
    [dois(t.day), ceu, grau, hm(t.h), pct(s.hp) / 100, pct(s.water) / 100],
    [['vida', 'VIDA', pct(s.hp)], ['agua', 'ÁGUA', pct(s.water)], ['comida', 'COMIDA', pct(s.food)], ['energia', 'ENERGIA', pct(st)]],
    [...q, (36.7 + s.body * (s.body < 0 ? 0.026 : 0.022)).toFixed(1).replace('.', ',') + '°C'],
    [ceu, grau, 'UV ' + (noite ? 'NENHUM' : sol > 0.62 ? 'ALTO' : sol > 0.3 ? 'MÉDIO' : 'BAIXO'), cai ? 'PÔR DO SOL' : 'NASCER DO SOL', cai ? '18:42' : '05:24'],
    [['DIAS VIVOS', t.day], ['DISTÂNCIA', (e.walked / 1000).toFixed(1).replace('.', ',') + ' KM'], ['LUGARES VISTOS', g.explore?.seen?.size ?? 0], ['PEIXES PESCADOS', e.fish || 0], ['ITENS CRIADOS', e.crafted || 0]],
  ];
}

// Cristal líquido atrás do vidro: reflete como vidro e acende de leve no escuro
export const lcdMat = (tex, film) => makeMat({
  name: 'visor', unlit: !!film, noSea: true, noFog: true, shadow: false, varyings: 'varying vec2 vUv;', uniforms: { uLcd: { value: tex }, uLuz: { value: film ? 0.02 : 0.06 } },
  vert: 'vUv = uv; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
  fpars: 'uniform sampler2D uLcd; uniform float uLuz;\n',
  frag: film ? 's.emis = texture(uLcd, vUv).rgb * uLuz;' : 'vec3 lc = texture(uLcd, vUv).rgb; s.alb = lc * 0.62; s.rough = 0.22; s.emis = lc * uLuz;',
});

const _m = new Matrix4(), _s = new Vector3();
const vidro = ([x, y, c, z]) => {
  const P = [[x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y]], g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P.flatMap(([a, b]) => [a, b, z])), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(P.flatMap(() => [0, 0, 1])), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(P.flatMap(([a, b]) => [a / x / 2 + 0.5, b / y / 2 + 0.5])), 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
  return g;
};
const peca = (g, k) => {
  const m = unpackModel(g.models, k);
  m.geo.deleteAttribute('skinIndex');
  m.geo.deleteAttribute('skinWeight');
  return m;
};

export class Watch {
  // rig: esqueleto que veste o relógio. o.film: abertura (material com a luz da cabine e tela própria)
  constructor(g, rig, o = {}) {
    const A = (g.mare ??= [peca(g, 'relogio0'), peca(g, 'relogio1')]), P = A[0].meta.pts;
    this.g = g;
    this.rig = rig;
    this.i = rig.id.farmL;
    const r = rig.rest[this.i];
    this.T = new Matrix4().makeTranslation(-r.x, -r.y, -r.z).multiply(_m.fromArray(P.m0));
    this.geo = A.map((a) => a.geo);
    this.visor = new Visor();
    this.lcd = lcdMat(this.visor.tex, o.film);
    this.vidro = vidro(P.tela);
    this.m = [new Mesh(this.geo[0], o.mat || g.itemMat), new Mesh(this.vidro, this.lcd)];
    for (const m of this.m) {
      m.matrixAutoUpdate = false;
      m.name = 'relogio';
      if (o.film) {
        m.renderOrder = -20;
        m.userData.cena = true;
      }
      g.scene.add(m);
    }
    this.page = 0;
    this.on = false;
    this.k = 0;
    this.chk = 0;
  }
  // Acompanha o antebraço. raiz: matriz do corpo no mundo
  prende(raiz, ver = true, perto = true) {
    const R = this.rig, i = this.i;
    _m.compose(R.gp[i], R.gq[i], _s.setScalar(R.gs[i])).multiply(this.T).premultiply(raiz);
    for (const m of this.m) {
      m.visible = ver;
      m.matrix.copy(_m);
      m.matrixWorld.copy(_m);
    }
    this.m[0].geometry = this.geo[perto ? 0 : 1];
  }
  frame(dt, raiz, ver, perto) {
    const g = this.g, a = g.player.anim.clip;
    if (this.on && a?.name === 'relogio' && a.t > 1.2) a.t = 1.2; // braço parado na frente dos olhos
    this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 7);
    this.prende(raiz, ver, perto);
    if (!ver || (this.chk -= dt) > 0) return;
    this.chk = this.on ? 0.2 : 1;
    this.visor.mostra(this.page, dados(g));
    // De noite a vista já está aberta para o escuro: a luz do visor cai junto, para não ofuscar
    const e = clamp((1 - Math.abs(g.time.h - 12) / 7.2) * 5);
    this.lcd.uniforms.uLuz.value = (this.on ? 0.16 : 0.05) * (0.22 + 0.78 * (g.player.ctrl.inCave ? 0 : e));
  }
  // Levanta ou abaixa o braço
  toggle() {
    if (this.on) return this.baixa();
    const g = this.g;
    if (g.busy || g.sitting || g.player.ctrl.swim || g.player.ctrl.climb || g.player.ctrl.trepa) return false;
    if (!g.act('relogio', { tag: 'watch', cancel: () => this.fim(), end: () => this.fim() })) return false;
    this.on = true;
    this.chk = 0;
    this.terceira = !g.player.cam.first;
    g.player.cam.first = true;
    bus.emit('watch', { on: true });
    return true;
  }
  baixa() {
    const a = this.g.player.anim.clip;
    if (!this.on) return;
    if (a?.name === 'relogio') a.t = Math.max(a.t, 1.9);
    this.fim();
  }
  fim() {
    if (!this.on) return;
    this.on = false;
    if (this.terceira) this.g.player.cam.first = false;
    bus.emit('watch', { on: false });
  }
  modo() {
    this.page = (this.page + 1) % PAG.length;
    this.chk = 0;
    bus.emit('watchPage', { page: this.page });
  }
  dispose() {
    for (const m of this.m) this.g.scene.remove(m);
    this.vidro.dispose();
    this.lcd.dispose();
    this.visor.tex.dispose();
  }
}
