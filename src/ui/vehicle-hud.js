// Painel de quem dirige: entra no lugar dos atalhos, e cada veículo tem o seu. Veículo com painel de verdade mostra
// os instrumentos dele; veículo primitivo mostra o que o corpo sente: inclinação, chão, vento e distância.
import { bus } from '../utils/events.js';
import { clamp, damp } from '../utils/math.js';
import { $, el, txt, cls, glyph, G as DES } from './dom.js';

const RAD = Math.PI / 180, KMH = 3.6;
// Ângulos em graus, no sentido do relógio, a partir do alto
const pol = (x, y, r, a) => [x + r * Math.sin(a * RAD), y - r * Math.cos(a * RAD)];
const n1 = (v) => (Math.round(v * 10) / 10).toString();
const par = (p) => p.map((v) => v.toFixed(2)).join(' ');
export const arco = (x, y, r, a0, a1) => `M${par(pol(x, y, r, a0))}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${par(pol(x, y, r, a1))}`;
const tiques = (x, y, r0, r1, a0, a1, n) => {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    d += `M${par(pol(x, y, r0, a))}L${par(pol(x, y, r1, a))}`;
  }
  return d;
};
const letra = (x, y, t, s = 9, c = '') => `<text x="${n1(x)}" y="${n1(y)}" font-size="${s}"${c && ` class="${c}"`}>${t}</text>`;
// Desenho pequeno da interface dentro do painel
const selo = (r, nome, x, y, s) => `<g class="selo" data-r="${r}" transform="translate(${x} ${y}) scale(${s / 24})">${DES[nome]}</g>`;
const ponteiro = (r, x, y, L, w = 2.4) => `<g data-r="${r}" transform="rotate(0 ${x} ${y})" class="pont"><path d="M${x - w / 2} ${y + 5}L${x - 0.5} ${y - L}h1L${x + w / 2} ${y + 5}z"/></g>`;

// Mostrador pequeno, em meia-lua: combustível e temperatura
const meia = (r, x, y, R, e, d, perigo) => `<path class="fino" d="${arco(x, y, R, -62, 62)}"/><path class="risco" d="${tiques(x, y, R - 5, R, -62, 62, 4)}"/><path class="perigo" d="${arco(x, y, R, ...perigo)}"/>${letra(x - R * 0.72, y - 1, e, 9)}${letra(x + R * 0.72, y - 1, d, 9)}${ponteiro(r, x, y, R - 6, 2)}<circle class="cubo" cx="${x}" cy="${y}" r="2.6"/>`;

// Marchas como na alavanca do jipe: ré e segunda para a frente, primeira e terceira para trás
const GRADE = { '-1': [20, 30], 1: [20, 62], 2: [44, 30], 3: [44, 62], 0: [32, 46] };

const PAINEIS = {
  jipe: {
    w: 312, h: 104,
    html: () => {
      const X = 156, Y = 56, a0 = -124, a1 = 124, L = [0, 20, 40, 60, 80];
      return `<path class="fundo" d="M22 14H98C108 14 112 6 122 3Q156 -4 190 3C200 6 204 14 214 14H290Q306 14 306 30V84Q306 100 290 100H22Q6 100 6 84V30Q6 14 22 14z"/>
        <path class="fino" d="${arco(X, Y, 46, a0, a1)}"/><path class="risco" d="${tiques(X, Y, 41, 46, a0, a1, 16)}"/><path class="risco forte" d="${tiques(X, Y, 38, 46, a0, a1, 8)}"/>
        ${L.map((v, i) => letra(pol(X, Y, 29, a0 + ((a1 - a0) * i) / 4)[0], pol(X, Y, 29, a0 + ((a1 - a0) * i) / 4)[1] + 3.2, v, 9)).join('')}
        ${ponteiro('vel', X, Y, 40, 3.4)}<circle class="cubo" cx="${X}" cy="${Y}" r="4.6"/>
        <text data-r="num" x="${X}" y="88" font-size="17" class="num">0</text>${letra(X, 97.5, 'km/h', 8.5, 'leve')}
        <g transform="translate(14 8)"><path class="grade" d="M20 30V62M44 30V62M20 46H44"/>${letra(20, 23, 'R', 10)}${letra(20, 77, '1', 10)}${letra(44, 23, '2', 10)}${letra(44, 77, '3', 10)}<circle data-r="alav" class="alav" cx="32" cy="46" r="5.4"/></g>
        ${selo('farol', 'farolete', 80, 24, 19)}${selo('mao', 'freio', 80, 47, 19)}${selo('mot', 'motor', 80, 70, 19)}
        <g>${meia('gas', 245, 52, 25, 'V', 'C', [-62, -40])}${selo('gasI', 'bomba', 238, 56, 14)}<text data-r="lit" x="245" y="82" font-size="9.5" class="leve">0 L</text></g>
        <g transform="translate(43 0)">${meia('temp', 238, 52, 15, '', '', [36, 62])}${selo('tempI', 'calor', 231, 56, 14)}<text data-r="cal" x="238" y="82" font-size="9.5" class="leve">0°</text></g>`;
    },
    up(H, v, dt, P) {
      const S = v.S, M = v.E.motor, k = Math.abs(S.v) * KMH;
      P.vel = damp(P.vel ?? 0, k, 9, dt);
      gira(H.vel, -124 + 248 * clamp(P.vel / 80), 156, 56);
      txt(H.num, String(Math.round(k)));
      const g = GRADE[S.liga ? (S.troca > 0.14 ? 0 : S.marcha) : 0];
      P.ax = damp(P.ax ?? 32, g[0], 22, dt);
      P.ay = damp(P.ay ?? 46, g[1], 22, dt);
      pos(H.alav, P.ax, P.ay);
      P.gas = damp(P.gas ?? 0, S.liga || S.farol ? S.gas / M.tanque : 0, 3, dt);
      gira(H.gas, -62 + 124 * P.gas, 245, 52);
      txt(H.lit, `${Math.ceil(S.gas)} L`);
      cls(H.gasI, 'mal', S.gas < 4);
      P.tp = damp(P.tp ?? 0, S.liga ? S.calor : 0.1, 3, dt);
      gira(H.temp, -62 + 124 * clamp(P.tp), 238, 52);
      txt(H.cal, `${Math.round(28 + S.calor * 82)}°`);
      cls(H.tempI, 'mal', S.calor > 0.86);
      cls(H.farol, 'on', S.farol);
      cls(H.mao, 'mal', v.e.mao);
      const h = v.hp / v.E.hp;
      cls(H.mot, 'mal', h < 0.3);
      cls(H.mot, 'on', S.liga && h >= 0.3);
    },
  },
  rolima: {
    w: 262, h: 82,
    html: () => `<path class="fundo" d="M14 6H248Q256 6 256 14V68Q256 76 248 76H14Q6 76 6 68V14Q6 6 14 6z"/>
        <path class="fino" d="${arco(58, 48, 36, -62, 62)}"/><path class="risco" d="${tiques(58, 48, 32.5, 36, -62, 62, 12)}"/><path class="risco forte" d="${tiques(58, 48, 30, 36, -62, 62, 4)}"/>
        <g data-r="incl" transform="rotate(0 58 48)"><path class="linha" d="M32 52.500H84"/><g class="cheio"><path d="M39 45.800H77V48.600H39z"/><path d="M41.500 38.500L46 45.800H42z"/><circle cx="44" cy="50" r="2.500"/><circle cx="72" cy="50" r="2.500"/></g><path class="pont" d="M56.700 24L58 15.500L59.300 24z"/></g>
        <text data-r="graus" x="58" y="73" font-size="9.500" class="leve">plano</text>
        <text data-r="num" x="138" y="46" font-size="28" class="num">0</text>${letra(138, 60, 'km/h', 9.5, 'leve')}
        ${letra(174, 24, 'Descida', 9.5, 'leve esq')}<text data-r="desc" x="246" y="24" font-size="11" class="dir">0 m</text>
        ${letra(174, 41, 'Recorde', 9.5, 'leve esq')}<text data-r="rec" x="246" y="41" font-size="11" class="dir">0 m</text>
        ${selo('freio', 'alavanca', 172, 49, 19)}<text data-r="fr" x="196" y="63" font-size="9.500" class="esq leve">Solto</text>`,
    up(H, v, dt, P) {
      const S = v.S, k = Math.abs(S.v) * KMH, a = clamp(-S.inc / RAD, -60, 60);
      P.a = damp(P.a ?? 0, a, 8, dt);
      gira(H.incl, P.a, 58, 48);
      txt(H.graus, Math.abs(a) < 1.5 ? 'plano' : `${Math.round(Math.abs(a))}° ${a > 0 ? 'descendo' : 'subindo'}`);
      txt(H.num, String(Math.round(k)));
      txt(H.desc, metros(v.S.descida || 0));
      txt(H.rec, metros(Math.max(v.S.recorde || 0, v.S.descida || 0)));
      cls(H.rec, 'novo', (v.S.descida || 0) > 5 && (v.S.descida || 0) >= (v.S.recorde || 0));
      const f = v.e.freio > 0.5;
      cls(H.freio, 'mal', f);
      txt(H.fr, f ? 'Freando' : 'Freio solto');
    },
  },
  treno: {
    w: 262, h: 82,
    html: () => `<path class="fundo" d="M14 6H248Q256 6 256 14V68Q256 76 248 76H14Q6 76 6 68V14Q6 6 14 6z"/>
        <g data-r="incl" transform="rotate(0 52 44)"><path class="linha" d="M18 58H86"/><g class="cheio"><path d="M24 46.500H76V49.500H24z"/><path d="M27 34H30V49H27z"/></g><path class="patim" d="M24 56.500H72C80 56.500 84 51 82 43M32 49.500V56M50 49.500V56M66 49.500V56"/></g>
        <text data-r="graus" x="52" y="72" font-size="9.500" class="leve">plano</text>
        <text data-r="num" x="128" y="46" font-size="28" class="num">0</text>${letra(128, 60, 'km/h', 9.5, 'leve')}
        <text data-r="solo" x="162" y="25" font-size="12.500" class="esq">Neve</text>
        <path class="calha" d="M164 37H244"/><path data-r="desl" class="medida" d="M164 37H244" pathLength="100" stroke-dasharray="0 200"/>
        <text data-r="como" x="162" y="53" font-size="9.500" class="esq leve"></text>${selo('freio', 'freio', 229, 11, 19)}<text data-r="km" x="162" y="67" font-size="9.500" class="esq leve"></text>`,
    up(H, v, dt, P) {
      const S = v.S, a = clamp(-S.inc / RAD, -60, 60), s = v.rodas[2].toca ? v.rodas[2].solo : v.rodas[0].solo, N = SOLO[s] || SOLO.dirt;
      P.a = damp(P.a ?? 0, a, 8, dt);
      gira(H.incl, P.a, 52, 44);
      txt(H.graus, Math.abs(a) < 1.5 ? 'plano' : `${Math.round(Math.abs(a))}° ${a > 0 ? 'descendo' : 'subindo'}`);
      txt(H.num, String(Math.round(Math.abs(S.v) * KMH)));
      txt(H.solo, S.solo ? N[0] : 'No ar');
      P.d = damp(P.d ?? 0, S.solo ? N[1] : 1, 7, dt);
      traco(H.desl, P.d * 100);
      cls(H.desl, 'mal', N[1] < 0.35);
      txt(H.como, !S.solo ? 'Voando' : N[1] > 0.7 ? 'Desliza muito' : N[1] > 0.35 ? 'Arrasta um pouco' : 'Prende o patim');
      txt(H.km, `${metros(S.km)} rodados`);
      cls(H.freio, 'mal', v.e.freio > 0.5);
    },
  },
};
// Chão do trenó: nome e quanto desliza, de 0 a 1
const SOLO = { snow: ['Neve', 0.86], ice: ['Gelo', 1], grass: ['Capim', 0.34], forest: ['Mata', 0.24], sand: ['Areia', 0.24], mud: ['Lama', 0.30], ash: ['Cinza', 0.48], dirt: ['Terra', 0.16], gravel: ['Cascalho', 0.08], rock: ['Pedra', 0.10], wood: ['Madeira', 0.18] };
const metros = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 1e4 ? 2 : 1).replace('.', ',')} km`);

// Só mexe no desenho quando a diferença aparece na tela
const guarda = (e, k, v, f) => {
  const m = (e.__v ??= {});
  if (m[k] !== v) {
    m[k] = v;
    f(v);
  }
};
export const gira = (e, a, x, y) => guarda(e, 'g', Math.round(a * 2) / 2, (v) => e.setAttribute('transform', `rotate(${v} ${x} ${y})`));
export const pos = (e, x, y) => guarda(e, 'p', `${x.toFixed(1)} ${y.toFixed(1)}`, () => {
  e.setAttribute('cx', x.toFixed(1));
  e.setAttribute('cy', y.toFixed(1));
});
export const traco = (e, k) => guarda(e, 't', Math.round(k), (v) => e.setAttribute('stroke-dasharray', `${v} 200`));

// Teclas de cada tipo, mostradas nas primeiras vezes que se dirige
const TECLAS = {
  motor: 'W acelera, S freia e dá ré, A e D viram, Espaço puxa o freio de mão, F acende o farol, Q buzina, E desce',
  pe: 'W dá impulso com o pé, A e D viram, S freia, E desce',
};

export class PainelVeiculo {
  constructor(g, ui) {
    this.g = g;
    this.ui = ui;
    this.root = el('div', 'painelV', '', $('#hud'));
    this.root.hidden = true;
    this.p = {};
    this.vistos = {};
    bus.on('monta', ({ v }) => {
      const t = TECLAS[v.E.comando] || TECLAS[v.E.motor ? 'motor' : 'pe'];
      this.vistos[v.k] = (this.vistos[v.k] || 0) + 1;
      if (this.vistos[v.k] < 3 && !g.input.lastTouch) ui.hud.legend(t, 7);
    });
  }
  get v() {
    return this.g.veic.dono;
  }
  update(dt) {
    const v = this.v, r = this.root;
    if (r.hidden === !!v) {
      r.hidden = !v;
      cls(document.body, 'dirigindo', !!v);
    }
    if (!v) return;
    const k = v.E.hud;
    if (this.k !== k) {
      if (this.k) this.p[this.k].e.hidden = true;
      this.k = k;
      if (!this.p[k]) {
        const D = PAINEIS[k], e = el('div', `inst ${k}`, `<svg viewBox="0 0 ${D.w} ${D.h}" style="width:calc(var(--u) * ${D.w})" aria-hidden="true">${D.html()}</svg>`, r), H = {};
        for (const q of e.querySelectorAll('[data-r]')) H[q.dataset.r] = q;
        this.p[k] = { e, H, m: {} };
      }
      this.p[k].e.hidden = false;
    }
    const P = this.p[k];
    PAINEIS[k].up(P.H, v, dt, P.m, this.g);
  }
}
export const DESENHOS = { glyph, PAINEIS, letra, selo, ponteiro, tiques };
