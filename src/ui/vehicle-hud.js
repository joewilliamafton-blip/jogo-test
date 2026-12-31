// Painel de quem dirige: entra no lugar dos atalhos, e cada veículo tem o seu. Veículo com painel de verdade mostra
// os instrumentos dele; veículo primitivo mostra o que o corpo sente: inclinação, chão, vento e distância.
import { bus } from '../utils/events.js';
import { clamp, damp } from '../utils/math.js';
import { rumoDaVela, MORTO } from '../vehicles/vela.js';
import { CHAO } from '../vehicles/specs.js';
import { remo, pontaDaPa, mergulhada } from '../vehicles/remos.js';
import { ventoAlto } from '../vehicles/ares.js';
import { lenhaDe } from '../vehicles/air.js';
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

// Escada de ventos do balão: altura em metros para a linha do painel
const VENTOS = [6, 22, 40, 62, 90, 130], DEGRAU = (h) => +(101 - 86 * Math.min(1, (Math.max(0, h) / 150) ** 0.72)).toFixed(1);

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
  patinete: {
    w: 262, h: 82,
    html: () => `<path class="fundo" d="M14 6H248Q256 6 256 14V68Q256 76 248 76H14Q6 76 6 68V14Q6 6 14 6z"/>
        <path class="fino" d="${arco(46, 60, 44, -34, 34)}"/><path class="risco" d="${tiques(46, 60, 41, 44, -34, 34, 8)}"/><path class="linha" d="M18 66H74"/>
        <g data-r="incl" transform="rotate(0 46 66)"><g class="cheio"><rect x="43.500" y="55" width="5" height="11" rx="2.500"/><path d="M40 52H52V55H40z"/><path d="M45.200 26H46.800V52H45.200z"/></g><path class="patim" d="M36 27.500H56"/><path class="pont" d="M44.600 21.500L46 15.500L47.400 21.500z"/></g>
        <text data-r="num" x="114" y="46" font-size="28" class="num">0</text>${letra(114, 60, 'km/h', 9.5, 'leve')}
        <text data-r="solo" x="148" y="25" font-size="12.500" class="esq">Terra</text>
        <path class="calha" d="M150 36H230"/><path data-r="rola" class="medida" d="M150 36H230" pathLength="100" stroke-dasharray="0 200"/>
        <text data-r="como" x="148" y="51" font-size="9.500" class="esq leve"></text>${selo('pe', 'impulso', 233, 10, 17)}${selo('freio', 'freio', 233, 50, 17)}<text data-r="dica" x="148" y="66" font-size="9.500" class="esq leve"></text>`,
    up(H, v, dt, P, g) {
      const S = v.S, k = Math.abs(S.v), Q = rolar(v), E = v.E.chuta;
      P.a = damp(P.a ?? 0, -(S.deita || 0) / RAD, 10, dt);
      gira(H.incl, clamp(P.a, -30, 30), 46, 66);
      txt(H.num, String(Math.round(k * KMH)));
      txt(H.solo, S.solo ? Q[0] : 'No ar');
      P.d = damp(P.d ?? 0, S.solo ? Q[1] : 1, 7, dt);
      traco(H.rola, P.d * 100);
      cls(H.rola, 'mal', Q[1] < 0.3);
      txt(H.como, Q[1] > 0.72 ? 'Rola solto' : Q[1] > 0.4 ? 'Rola bem' : Q[1] > 0.2 ? 'Rola pesado' : 'Atola: vá a pé');
      // O pé só ajuda até certa velocidade; depois é a ladeira que manda
      const fim = k > E.max * 0.92;
      cls(H.pe, 'on', S.chute > 0);
      cls(H.pe, 'mal', g.surv.tired);
      txt(H.dica, g.surv.tired ? 'Sem fôlego' : S.inc < -0.09 && k > 2 ? 'Ladeira abaixo' : fim ? 'Embalo cheio' : `${metros(S.km)} rodados`);
      cls(H.freio, 'mal', v.e.freio > 0.5);
    },
  },
  bicicleta: {
    w: 286, h: 90,
    html: () => {
      const X = 48, Y = 47, d = [];
      for (let i = 0; i < 18; i++) d.push(`M${par(pol(X, Y, 14, i * 20))}L${par(pol(X, Y, 17.5, i * 20))}`);
      return `<path class="fundo" d="M14 6H272Q280 6 280 14V76Q280 84 272 84H14Q6 84 6 76V14Q6 6 14 6z"/>
        <circle class="fino" cx="${X}" cy="${Y}" r="31"/><path data-r="gasto" class="medida" d="${arco(X, Y, 31, 0, 359.9)}" pathLength="100" stroke-dasharray="0 200"/>
        <g data-r="coroa" transform="rotate(0 ${X} ${Y})"><circle class="patim" cx="${X}" cy="${Y}" r="14"/><path class="patim" d="${d.join('')}"/></g>
        <g data-r="braco" transform="rotate(0 ${X} ${Y})"><path class="bielas" d="M${X} ${Y - 23}V${Y + 23}"/></g><g class="pont"><rect data-r="p0" x="${X - 6}" y="${Y - 25.5}" width="12" height="5" rx="1.500"/><rect data-r="p1" x="${X - 6}" y="${Y + 20.500}" width="12" height="5" rx="1.500"/></g><circle class="cubo" cx="${X}" cy="${Y}" r="3.200"/>
        <text data-r="num" x="124" y="50" font-size="30" class="num">0</text>${letra(124, 65, 'km/h', 9.5, 'leve')}
        ${letra(166, 24, 'Cadência', 9.5, 'leve esq')}<text data-r="rpm" x="268" y="24" font-size="11" class="dir">0 rpm</text>
        ${letra(166, 40, 'Fôlego', 9.5, 'leve esq')}<path class="calha" d="M206 37H266"/><path data-r="fol" class="medida" d="M206 37H266" pathLength="100" stroke-dasharray="0 200"/>
        <text data-r="solo" x="166" y="56" font-size="9.500" class="esq leve"></text><text data-r="como" x="166" y="73" font-size="11.500" class="esq"></text>${selo('freio', 'freio', 249, 60, 18)}`;
    },
    up(H, v, dt, P, g) {
      const S = v.S, k = Math.abs(S.v), a = (S.ped / RAD) % 360, Q = rolar(v), F = g.surv.st / g.surv.maxSt;
      // De lado, com a frente para a direita: o pedal que desce passa pela direita
      gira(H.coroa, a, 48, 47);
      gira(H.braco, a, 48, 47);
      for (const [n, o] of [['p0', 0], ['p1', 180]]) {
        const q = pol(48, 47, 23, a + o);
        lugar(H[n], q[0] - 6, q[1] - 2.5);
      }
      P.c = damp(P.c ?? 0, S.cad * 9.549, 6, dt);
      txt(H.rpm, `${Math.round(P.c)} rpm`);
      P.g = damp(P.g ?? 0, S.forte ? 1 : S.cad > 0.3 ? 0.5 : 0, 5, dt);
      traco(H.gasto, P.g * 100);
      cls(H.gasto, 'novo', S.forte);
      txt(H.num, String(Math.round(k * KMH)));
      P.f = damp(P.f ?? F, F, 8, dt);
      traco(H.fol, P.f * 100);
      cls(H.fol, 'mal', F < 0.22);
      txt(H.solo, `${S.solo ? Q[0] : 'No ar'}, ${Math.abs(S.inc) < 0.035 ? 'plano' : `${Math.round(Math.abs(S.inc) / RAD)}° ${S.inc < 0 ? 'descendo' : 'subindo'}`}`);
      txt(H.como, v.e.freio > 0.5 ? 'Freando' : g.surv.tired ? 'Sem fôlego' : S.forte ? 'Força total' : S.cad > 0.3 ? 'Pedalando' : k > 0.7 ? 'Na banguela' : 'Parada');
      cls(H.freio, 'mal', v.e.freio > 0.5);
    },
  },
  velejador: {
    w: 306, h: 112,
    html: () => {
      const X = 58, Y = 56, a = MORTO, p = pol(X, Y, 44, -a), q = pol(X, Y, 44, a);
      return `<path class="fundo" d="M14 6H292Q300 6 300 14V98Q300 106 292 106H14Q6 106 6 98V14Q6 6 14 6z"/>
        <circle class="fino" cx="${X}" cy="${Y}" r="44"/><path class="risco" d="${tiques(X, Y, 40, 44, 0, 330, 11)}"/><path data-r="morto" class="morto" d="M${X} ${Y}L${par(p)}A44 44 0 0 1 ${par(q)}z"/>
        <g class="casco"><path d="M${X - 1.500} ${Y - 25}H${X + 1.500}L${X + 2.500} ${Y + 20}H${X - 2.500}z"/><path d="M${X - 17} ${Y + 15.500}H${X + 17}V${Y + 18.500}H${X - 17}z"/><rect x="${X - 19.500}" y="${Y + 11}" width="3.600" height="12" rx="1.800"/><rect x="${X + 15.900}" y="${Y + 11}" width="3.600" height="12" rx="1.800"/><rect x="${X - 1.800}" y="${Y - 30}" width="3.600" height="11" rx="1.800"/></g>
        <g data-r="vela" transform="rotate(0 ${X} ${Y - 9})"><path data-r="pano" class="pano" d="M${X} ${Y - 9}V${Y + 24}"/></g>
        <g data-r="vento" transform="rotate(0 ${X} ${Y})"><path class="pont" d="M${X - 6} ${Y - 49}H${X + 6}L${X} ${Y - 33}z"/></g>
        <text data-r="num" x="146" y="48" font-size="30" class="num">0</text>${letra(146, 63, 'km/h', 9.5, 'leve')}
        ${letra(186, 25, 'Vento', 9.5, 'leve esq')}<text data-r="ven" x="288" y="25" font-size="11" class="dir">0 km/h</text>
        ${letra(186, 41, 'Força', 9.5, 'leve esq')}<path class="calha" d="M222 38H286"/><path data-r="forca" class="medida" d="M222 38H286" pathLength="100" stroke-dasharray="0 200"/>
        <text data-r="est" x="186" y="58" font-size="9.500" class="esq leve"></text><text data-r="rumo" x="116" y="91" font-size="12.500" class="esq"></text>${selo('freio', 'freio', 268, 47, 18)}${selo('icon', 'vela', 268, 77, 18)}`;
    },
    up(H, v, dt, P) {
      const S = v.S, b = S.vb ?? 0, contra = b < MORTO, alta = S.pano > 0.6;
      txt(H.num, String(Math.round(Math.abs(S.v) * KMH)));
      // Vento que se sente em movimento: de onde ele chega, com a frente do carro para cima
      const de = 180 - (S.vd ?? 0) / RAD;
      P.w = P.w === undefined ? de : P.w + (((de - P.w + 540) % 360) - 180) * (1 - Math.exp(-6 * dt));
      gira(H.vento, P.w % 360, 58, 56);
      P.b = damp(P.b ?? 0, (S.boma || 0) / RAD, 8, dt);
      gira(H.vela, P.b, 58, 47);
      cls(H.pano, 'baixo', !alta);
      cls(H.morto, 'mal', contra && alta);
      txt(H.ven, `${Math.round((S.real || 0) * KMH)} km/h`);
      P.f = damp(P.f ?? 0, alta ? clamp((S.forca || 0) / 260) : 0, 5, dt);
      traco(H.forca, P.f * 100);
      txt(H.est, !S.vela ? 'Vela arriada' : !alta ? 'Subindo a vela' : S.cheia > 0.6 ? 'Vela cheia' : 'Vela batendo');
      txt(H.rumo, rumoDaVela(b));
      cls(H.rumo, 'novo', b >= 50 && b < 118);
      cls(H.icon, 'on', S.vela);
      cls(H.freio, 'mal', v.e.freio > 0.5);
    },
  },
  canoa: {
    w: 304, h: 94,
    html: () => `<path class="fundo" d="M14 6H290Q298 6 298 14V80Q298 88 290 88H14Q6 88 6 80V14Q6 6 14 6z"/>
        <path data-r="esq" class="onda" d="M24 30Q34 25 44 30T64 30T84 30T104 30T124 30"/><path data-r="dir" class="onda" d="M24 64Q34 69 44 64T64 64T84 64T104 64T124 64"/>
        <path class="cacamba" d="M16 47C30 37.500 50 36 74 36S120 37.500 134 47C120 56.500 98 58 74 58S30 56.500 16 47z"/><path class="fino" d="M27 47C38 41 54 39.800 74 39.800S112 41 123 47C112 53 94 54.200 74 54.200S38 53 27 47z"/><path class="patim" d="M44 40.500V53.500M100 40.500V53.500"/><path data-r="carga" class="monte" d="M58 42H88V52H58z"/><circle class="cubo" cx="44" cy="47" r="4.600"/>
        <path data-r="cabo" class="punho fina" d="M50 47L70 30"/><circle data-r="pa" class="pont" cx="70" cy="30" r="4.400"/>
        <text data-r="num" x="166" y="50" font-size="30" class="num">0</text>${letra(166, 65, 'km/h', 9.5, 'leve')}
        ${letra(204, 25, 'Fôlego', 9.5, 'leve esq')}<path class="calha" d="M242 22H286"/><path data-r="fol" class="medida" d="M242 22H286" pathLength="100" stroke-dasharray="0 200"/>
        ${letra(204, 41, 'Corrente', 9.5, 'leve esq')}<g data-r="cor" transform="rotate(0 256 37.500)"><path class="pont" d="M256 31.500L260 42.500L256 40L252 42.500z"/></g><text data-r="corT" x="286" y="41" font-size="9.500" class="dir">parada</text>
        ${letra(204, 57, 'Carga', 9.5, 'leve esq')}<text data-r="kg" x="286" y="57" font-size="9.500" class="dir">0 kg</text>
        <text data-r="est" x="204" y="77" font-size="12" class="esq"></text>${selo('mal', 'alerta', 268, 63, 18)}`,
    up(H, v, dt, P, g) {
      const S = v.S, R = remo(v), t = pontaDaPa(v, _t), agua = S.remo.ativo && mergulhada(S.remo.f) && !S.remo.freia, x = (z) => 74 + z * 26.4, y = (q) => 47 - q * 24;
      aguas(H, v, dt, P, g);
      // A pá do desenho está onde está a de verdade, com a proa para a direita
      linha(H.cabo, x(R.p[2]), y(R.p[0]), x(t[2]), y(t[0]));
      pos(H.pa, x(t[2]), y(t[0]));
      cls(H.pa, 'molha', agua || S.remo.freia > 0.4);
      cls(H.esq, 'on', agua && R.x > 0);
      cls(H.dir, 'on', agua && R.x < 0);
      const w = v.inv.weight();
      txt(H.kg, `${Math.round(w)} de ${v.E.kg} kg`);
      P.c = damp(P.c ?? 0, clamp(w / v.E.kg), 6, dt);
      guarda(H.carga, 'c', Math.round(P.c * 30), (n) => H.carga.setAttribute('d', `M${73 - n / 2} 42H${73 + n / 2}V52H${73 - n / 2}z`));
    },
  },
  caiaque: {
    w: 296, h: 94,
    html: () => `<path class="fundo" d="M14 6H282Q290 6 290 14V80Q290 88 282 88H14Q6 88 6 80V14Q6 6 14 6z"/>
        <path data-r="esq" class="onda" d="M14 66Q20 62 26 66T38 66"/><path data-r="dir" class="onda" d="M90 66Q96 62 102 66T114 66"/><path class="linha" d="M14 72H114"/>
        <g data-r="casco" transform="rotate(0 64 66)"><path class="cacamba" d="M43 63L52 57H76L85 63L76 74H52z"/><path class="cheio" d="M56 57C55 47 58 42 64 42S73 47 72 57z"/><circle class="cubo" cx="64" cy="34" r="6"/></g>
        <g data-r="remo" transform="rotate(0 64 50)"><path class="punho fina" d="M30 50H98"/><path class="pont" d="M12 46.500Q22 44.500 31 48.500V51.500Q22 55.500 12 53.500z"/><path class="pont" d="M116 46.500Q106 44.500 97 48.500V51.500Q106 55.500 116 53.500z"/></g>
        <text data-r="num" x="152" y="50" font-size="30" class="num">0</text>${letra(152, 65, 'km/h', 9.5, 'leve')}
        ${letra(190, 25, 'Ritmo', 9.5, 'leve esq')}<text data-r="cad" x="280" y="25" font-size="11" class="dir">0 por min</text>
        ${letra(190, 41, 'Fôlego', 9.5, 'leve esq')}<path class="calha" d="M236 38H278"/><path data-r="fol" class="medida" d="M236 38H278" pathLength="100" stroke-dasharray="0 200"/>
        ${letra(190, 57, 'Couro', 9.5, 'leve esq')}<path class="calha" d="M236 54H278"/><path data-r="couro" class="medida" d="M236 54H278" pathLength="100" stroke-dasharray="0 200"/>
        <text data-r="est" x="190" y="77" font-size="12" class="esq"></text>${selo('mal', 'alerta', 262, 63, 18)}`,
    up(H, v, dt, P, g) {
      const S = v.S, R = remo(v), agua = S.remo.ativo && mergulhada(S.remo.f) && !S.remo.freia, q = v.G.quaternion;
      aguas(H, v, dt, P, g);
      // Visto por trás: o corpo aderna com a onda e o remo mergulha uma pá de cada vez
      const rola = Math.asin(clamp(2 * (q.x * q.y + q.w * q.z), -1, 1)) / RAD;
      P.r = damp(P.r ?? 0, rola, 12, dt);
      gira(H.casco, clamp(-P.r, -40, 40), 64, 66);
      gira(H.remo, Math.asin(clamp(R.d[1], -1, 1)) / RAD, 64, 50);
      cls(H.esq, 'on', agua && S.remo.lado > 0);
      cls(H.dir, 'on', agua && S.remo.lado < 0);
      txt(H.cad, `${Math.round(S.cad || 0)} por min`);
      const h = v.hp / v.E.hp;
      P.h = damp(P.h ?? h, h, 6, dt);
      traco(H.couro, P.h * 100);
      cls(H.couro, 'mal', h < 0.35);
    },
  },
  jangada: {
    w: 306, h: 112,
    html: () => {
      const X = 58, Y = 56, a = MORTO, p = pol(X, Y, 44, -a), q = pol(X, Y, 44, a);
      return `<path class="fundo" d="M14 6H292Q300 6 300 14V98Q300 106 292 106H14Q6 106 6 98V14Q6 6 14 6z"/>
        <circle class="fino" cx="${X}" cy="${Y}" r="44"/><path class="risco" d="${tiques(X, Y, 40, 44, 0, 330, 11)}"/><path data-r="morto" class="morto" d="M${X} ${Y}L${par(p)}A44 44 0 0 1 ${par(q)}z"/>
        <g class="casco">${[-2, -1, 0, 1, 2].map((i) => `<rect x="${X - 1.900 + i * 4.500}" y="${Y - 25 + Math.abs(i) * 2}" width="3.800" height="${50 - Math.abs(i) * 3}" rx="1.900"/>`).join('')}</g><g data-r="leme" transform="rotate(0 ${X} ${Y + 24})"><path class="punho fina" d="M${X} ${Y + 17}V${Y + 37}"/></g>
        <g data-r="vela" transform="rotate(0 ${X} ${Y - 12})"><path data-r="pano" class="pano" d="M${X} ${Y - 12}V${Y + 18}"/></g>
        <g data-r="vento" transform="rotate(0 ${X} ${Y})"><path class="pont" d="M${X - 6} ${Y - 49}H${X + 6}L${X} ${Y - 33}z"/></g>
        <text data-r="num" x="140" y="46" font-size="30" class="num">0</text>${letra(140, 60, 'nós', 9.5, 'leve')}
        ${letra(176, 25, 'Vento', 9.5, 'leve esq')}<text data-r="ven" x="246" y="25" font-size="11" class="dir">0 nós</text>
        <text data-r="est" x="176" y="41" font-size="9.500" class="esq leve"></text><text data-r="anc" x="176" y="56" font-size="9.500" class="esq leve"></text><text data-r="rumo" x="112" y="91" font-size="12.500" class="esq"></text>
        <path class="patim" d="M262 18Q266.500 14.500 271 18T280 18T289 18"/><path class="calha fina" d="M275.500 20V84"/><path data-r="fio" class="linha" d="M275.500 20V20"/><path data-r="solo" class="monte" d="M262 86Q269 81 275 85T290 84V92H262z"/><g data-r="ferro" transform="translate(275.500 26)"><path class="pont" d="M-1.100 -5H1.100V3H-1.100z"/><circle class="pont" r="3.800" cy="3"/></g><text data-r="prof" x="276" y="101.500" font-size="9.500">0 m</text>`;
    },
    up(H, v, dt, P) {
      const S = v.S, b = S.vb ?? 0, contra = b < MORTO, alta = S.pano > 0.6, solto = v.e.freio > 0.5;
      P.v = damp(P.v ?? 0, Math.abs(S.v || 0) * NOS, 5, dt);
      txt(H.num, P.v < 9.95 ? P.v.toFixed(1).replace('.', ',') : String(Math.round(P.v)));
      const de = 180 - (S.vd ?? 0) / RAD;
      P.w = P.w === undefined ? de : P.w + (((de - P.w + 540) % 360) - 180) * (1 - Math.exp(-6 * dt));
      gira(H.vento, P.w % 360, 58, 56);
      P.b = damp(P.b ?? 0, (S.boma || 0) / RAD, 8, dt);
      gira(H.vela, P.b, 58, 44);
      cls(H.pano, 'baixo', !alta);
      cls(H.morto, 'mal', contra && alta);
      gira(H.leme, clamp((S.giro || 0) * 60, -34, 34), 58, 80);
      txt(H.ven, `${Math.round((S.real || 0) * NOS)} nós`);
      txt(H.est, !S.vela ? (S.zinga > 0.3 ? 'Remo de popa' : 'Vela arriada') : !alta ? 'Subindo a vela' : solto ? 'Corda solta' : S.cheia > 0.6 ? 'Vela cheia' : 'Vela batendo');
      txt(H.anc, S.ancora ? (S.estica > 0.6 ? 'Âncora segurando' : 'Ancorada') : S.solo > 1 ? 'Tocando o fundo' : 'Navegando');
      cls(H.anc, 'novo', !!S.ancora);
      txt(H.rumo, S.vela ? rumoDaVela(b) : b < MORTO ? 'Vento de frente' : 'Vento bom: suba a vela');
      cls(H.rumo, 'novo', S.vela && b >= 50);
      // Prumo: a coluna de água debaixo da jangada, com a pedra pendurada
      const d = Math.max(0, S.prof || 0), n = v.pos.y, k = S.cai && S.ancora ? clamp((n - S.cai.y) / Math.max(0.6, d)) : S.ancora ? 1 : 0;
      P.k = damp(P.k ?? k, k, 9, dt);
      guarda(H.ferro, 'f', Math.round(22 + P.k * 58), (y) => {
        H.ferro.setAttribute('transform', `translate(275.500 ${y})`);
        H.fio.setAttribute('d', `M275.500 20V${Math.max(20, y - 5)}`);
      });
      cls(H.ferro, 'nada', !S.ancora && P.k < 0.05);
      txt(H.prof, d > 60 ? '60 m ou mais' : `${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} m`);
      cls(H.prof, 'mal', d < 0.6);
    },
  },
  // Calor dentro do pano, lenha, e a escada de ventos: em cada altura, a seta mostra para onde o ar leva
  ultraleve: {
    w: 326, h: 112,
    html: () => {
      const X = 52, Y = 53, a0 = -125, a1 = 125, L = [0, 20, 40, 60, 80, 100];
      return `<path class="fundo" d="M14 6H312Q320 6 320 14V98Q320 106 312 106H14Q6 106 6 98V14Q6 6 14 6z"/>
        <path class="perigo" d="${arco(X, Y, 40, a0, a0 + (250 * 38) / 100)}"/><path class="fino" d="${arco(X, Y, 40, a0, a1)}"/><path class="risco" d="${tiques(X, Y, 36, 40, a0, a1, 10)}"/>
        ${L.map((v) => letra(...pol(X, Y, 27.5, a0 + (250 * v) / 100).map((q, i) => q + i * 3), v, 8, 'leve')).join('')}${ponteiro('vel', X, Y, 35, 3)}<circle class="cubo" cx="${X}" cy="${Y}" r="4"/>
        <text data-r="num" x="${X}" y="87" font-size="15" class="num">0</text>${letra(X, 97, 'km/h', 7.5, 'leve')}
        <clipPath id="bolaU"><circle cx="141" cy="42" r="27"/></clipPath><g clip-path="url(#bolaU)"><g data-r="rola" transform="rotate(0 141 42)"><g data-r="hor"><rect class="casco" x="95" y="42" width="92" height="70"/><path class="risco" d="M131 32H151M131 52H151M135 37H147"/></g></g></g>
        <circle class="fino" cx="141" cy="42" r="27"/><path class="punho fina" d="M121 42H132L136.500 46.500M161 42H150L145.500 46.500"/><circle class="pont" cx="141" cy="42" r="2.200"/>
        <text data-r="est" x="141" y="85" font-size="11"></text><text data-r="dica" x="141" y="98" font-size="9" class="leve"></text>
        <text data-r="alt" x="212" y="38" font-size="24" class="num">0</text>${letra(212, 50, 'metros', 8.5, 'leve')}
        <text data-r="sobe" x="212" y="69" font-size="11">0,0 m/s</text>
        <path class="calha" d="M250 20V80"/><path data-r="gas" class="medida" d="M250 80V20" pathLength="100" stroke-dasharray="0 200"/><g data-r="mao"><path class="punho" d="M242 80H258"/></g>${letra(250, 97, 'motor', 8.5, 'leve')}
        <g>${meia('tan', 290, 48, 22, 'V', 'C', [-62, -34])}${selo('tanI', 'bomba', 283, 52, 14)}<text data-r="lit" x="290" y="78" font-size="9.500" class="leve">0 L</text></g>
        ${selo('mot', 'motor', 266, 86, 13)}<text data-r="rpm" x="315" y="96.500" font-size="9" class="dir leve">0</text>`;
    },
    up(H, v, dt, P) {
      const S = v.S, T = v.E.asa, M = v.E.motor, k = (S.voa ? S.va || 0 : Math.abs(S.v)) * KMH;
      P.va = damp(P.va ?? 0, k, 8, dt);
      gira(H.vel, -125 + 250 * clamp(P.va / 100), 52, 53);
      txt(H.num, String(Math.round(k)));
      cls(H.num, 'mal', S.voa && S.va < T.v[0]);
      // Horizonte: inclina ao contrário da asa e desce quando o nariz sobe
      gira(H.rola, (S.voa ? S.fi || 0 : S.lado * 0.8) / RAD, 141, 42);
      P.h = damp(P.h ?? 0, clamp((S.inc || 0) * 52, -22, 22), 8, dt);
      muda(H.hor, 0, P.h);
      txt(H.alt, String(Math.max(0, Math.round(S.voa ? S.alt || 0 : 0))));
      const z = S.voa ? S.vz || 0 : 0, para = !S.liga, tomba = S.voa && S.estol > 0.5;
      txt(H.sobe, `${z > 0.05 ? '+' : ''}${(Math.abs(z) < 0.05 ? 0 : z).toFixed(1).replace('.', ',')} m/s`);
      cls(H.sobe, 'novo', z > 0.25);
      cls(H.sobe, 'mal', z < -3.2 && S.alt < 30);
      P.g = damp(P.g ?? 0, S.gasA || 0, 12, dt);
      traco(H.gas, P.g * 100);
      muda(H.mao, 0, -60 * P.g);
      P.t = damp(P.t ?? 0, S.gas / M.tanque, 3, dt);
      gira(H.tan, -62 + 124 * clamp(P.t), 290, 48);
      txt(H.lit, `${Math.ceil(S.gas)} L`);
      cls(H.tanI, 'mal', S.gas < 2.5);
      const h = v.hp / v.E.hp;
      cls(H.mot, 'on', S.liga && h >= 0.3);
      cls(H.mot, 'mal', para || h < 0.3);
      txt(H.rpm, `${Math.round(S.rpm / 50) * 50} rpm`);
      const vm = T.v[0];
      txt(H.est, tomba ? 'Abaixe o nariz' : S.voa ? (para ? 'Sem motor: plane' : S.alt < 9 && z < -0.4 ? 'Prepare o pouso' : z > 0.6 ? 'Subindo' : z < -0.6 ? 'Descendo' : 'Voo nivelado') : para ? 'Motor parado' : (S.v > vm * 0.9 ? 'Puxe para trás' : S.gasA > 0.6 ? 'Correndo a pista' : 'Dê motor'));
      cls(H.est, 'mal', tomba || (S.voa && para));
      cls(H.est, 'novo', !S.voa && !para && S.v > vm * 0.9);
      txt(H.dica, tomba ? 'Asa sem ar' : S.voa ? (para || S.gasA < 0.2 ? `chega a ${metros(S.alcance || 0)}` : S.gas < 2.5 ? 'Combustível no fim' : '') : para ? (S.gas > 0 ? '' : 'Tanque vazio') : S.v > 1 ? `decola a ${Math.round(vm * 1.12 * KMH)}` : S.recorde ? `melhor ${metros(S.recorde)}` : '');
    },
  },
  balao: {
    w: 318, h: 118,
    html: () => {
      const B = 'M50 12C69 12 82 25.500 82 42C82 58 66 69 60 81H40C34 69 18 58 18 42C18 25.500 31 12 50 12z';
      return `<path class="fundo" d="M14 6H304Q312 6 312 14V104Q312 112 304 112H14Q6 112 6 104V14Q6 6 14 6z"/>
        <clipPath id="panoB"><path d="${B}"/></clipPath><g clip-path="url(#panoB)"><rect data-r="calor" class="calor" x="16" y="81" width="68" height="72"/></g>
        <path class="risco forte" data-r="marca" d="M20 41.500H80" stroke-dasharray="4 3"/><path class="cacamba oco" d="${B}"/><path class="fino" d="M41 81L44 91M59 81L56 91"/><rect class="casco" x="43" y="91" width="14" height="10" rx="2"/>
        <g data-r="fogo" class="nada"><path class="pont" d="M50 74Q55.500 80 53.500 85.500Q52.500 88.500 50 88.500Q47.500 88.500 46.500 85.500Q44.500 80 50 74z"/></g>
        <text data-r="est" x="96" y="27" font-size="12" class="esq"></text><text data-r="dica" x="96" y="41" font-size="9.500" class="esq leve"></text>
        <text data-r="vz" x="96" y="68" font-size="18" class="esq num">0,0</text><text x="96" y="80" font-size="8.500" class="esq leve">m/s para cima</text>
        ${selo('lenI', 'fogueira', 95, 87, 15)}<text data-r="len" x="114" y="98.500" font-size="11" class="esq"></text>
        <text data-r="alt" x="190" y="68" font-size="24" class="num">0</text>${letra(190, 80, 'metros', 8.5, 'leve')}
        <path class="calha" d="M240 ${DEGRAU(0)}V${DEGRAU(150)}"/>${VENTOS.map((h, i) => `<g data-r="v${i}" transform="rotate(0 268 ${DEGRAU(h)})"><path data-r="s${i}" class="seta" d="M268 ${DEGRAU(h) - 7}L273 ${DEGRAU(h) + 5}L268 ${DEGRAU(h) + 2}L263 ${DEGRAU(h) + 5}z"/></g>${letra(297, DEGRAU(h) + 3, h, 8.5, 'leve')}`).join('')}
        <path data-r="corda" class="linha nada" d="M240 ${DEGRAU(0)}V${DEGRAU(26)}"/><g data-r="aqui"><path class="pont" d="M243 ${DEGRAU(0)}L232 ${DEGRAU(0) - 5.500}V${DEGRAU(0) + 5.500}z"/></g>`;
    },
    up(H, v, dt, P, g) {
      const S = v.S, B = v.E.balao, w = lenhaDe(v), voa = S.voa && S.empe > 0.9, z = voa ? S.vz || 0 : 0;
      P.q = damp(P.q ?? 0, S.quente, 6, dt);
      lugar(H.calor, 16, 81 - 69 * clamp(P.q));
      cls(H.calor, 'novo', S.quente >= B.empata);
      lugar2(H.marca, 81 - 69 * B.empata - 41.5);
      cls(H.fogo, 'nada', S.fogo < 0.15);
      const n = v.S.cheio;
      txt(H.est, S.semLenha ? 'Sem lenha' : !voa ? (S.fogo > 0.2 ? (n < 0.99 ? `Enchendo ${Math.round(n * 100)}%` : S.empe < 0.9 ? 'Levantando o pano' : 'Quase no ar') : S.quente > 0.08 ? 'Esfriando' : 'Pano no chão') : z > 0.35 ? 'Subindo' : z < -0.35 ? 'Descendo' : 'Flutuando');
      cls(H.est, 'mal', S.semLenha || z < -3);
      cls(H.est, 'novo', voa && z > 0.35);
      txt(H.dica, S.ancora ? 'Corda no chão' : !voa ? (S.quente < 0.08 ? 'Segure o fogo' : '') : S.alt < 9 && z < -2.4 ? 'Mais fogo: chão perto' : S.quente < B.empata ? 'Perdendo altura' : '');
      txt(H.vz, `${z > 0.05 ? '+' : ''}${(Math.abs(z) < 0.05 ? 0 : z).toFixed(1).replace('.', ',')}`);
      txt(H.alt, String(Math.max(0, Math.round(S.alt || 0))));
      txt(H.len, w > 9.5 ? String(Math.round(w)) : w.toFixed(1).replace('.', ','));
      cls(H.lenI, 'mal', w < 2);
      cls(H.lenI, 'on', w >= 2);
      P.a = damp(P.a ?? 0, voa ? S.alt : 0, 6, dt);
      muda(H.aqui, 0, DEGRAU(P.a) - DEGRAU(0));
      cls(H.corda, 'nada', !S.ancora);
      // Ventos: recalculados aos poucos, girando com a vista
      P.t = (P.t || 0) - dt;
      if (P.t <= 0 || !P.V) {
        P.t = 0.25;
        P.V = VENTOS.map((h) => {
          const o = ventoAlto(g, v.pos.x, v.pos.z, h, { x: 0, y: 0, z: 0, set(x, y, k) { this.x = x; this.y = y; this.z = k; return this; } });
          return [Math.atan2(o.x, o.z), Math.hypot(o.x, o.z)];
        });
      }
      const olha = g.player.cam.yaw + Math.PI;
      let perto = 0;
      VENTOS.forEach((h, i) => {
        if (Math.abs(h - (S.alt || 0)) < Math.abs(VENTOS[perto] - (S.alt || 0))) perto = i;
      });
      P.V.forEach(([a, f], i) => {
        gira(H['v' + i], ((olha - a) / RAD) % 360, 268, DEGRAU(VENTOS[i]));
        cls(H['s' + i], 'on', voa && i === perto);
        guarda(H['s' + i], 'o', Math.round((0.45 + 0.55 * clamp(f / 7)) * 20) / 20, (k) => H['s' + i].setAttribute('opacity', k));
      });
    },
  },
  planador: {
    w: 306, h: 106,
    html: () => {
      const X = 54, Y = 55, a0 = -125, a1 = 125, L = [0, 20, 40, 60];
      return `<path class="fundo" d="M14 6H292Q300 6 300 14V92Q300 100 292 100H14Q6 100 6 92V14Q6 6 14 6z"/>
        <path class="perigo" d="${arco(X, Y, 41, a0, a0 + (250 * 27) / 70)}"/><path class="fino" d="${arco(X, Y, 41, a0, a1)}"/><path class="risco" d="${tiques(X, Y, 37, 41, a0, a1, 14)}"/>
        ${L.map((v) => letra(...pol(X, Y, 28, a0 + (250 * v) / 70).map((q, i) => q + i * 3), v, 8.5, 'leve')).join('')}${ponteiro('vel', X, Y, 36, 3)}<circle class="cubo" cx="${X}" cy="${Y}" r="4"/>
        <text data-r="num" x="${X}" y="87" font-size="15" class="num">0</text>${letra(X, 96, 'km/h', 7.5, 'leve')}
        <path class="linha" data-r="hor" d="M106 42H204"/>
        <g data-r="asa" transform="rotate(0 155 42)"><path class="cheio" d="M155 30L197 39.500L194 42L155 35.500L116 42L113 39.500z"/><path class="fino forte" d="M155 35L147 52.500H163z"/><circle class="cheio" cx="155" cy="47" r="3.400"/></g>
        <text data-r="est" x="155" y="76" font-size="11"></text>
        <g data-r="vento" transform="rotate(0 124 89)"><path class="pont" d="M124 81L129 94L124 90.500L119 94z"/></g><text data-r="ven" x="136" y="93" font-size="9.500" class="esq leve">0 km/h</text>
        <path class="calha" d="M221 18V88"/><path class="risco forte" d="M215 53H227"/><g data-r="vz"><path class="pont" d="M221 53L213 48V58z"/></g>
        <text data-r="alt" x="263" y="42" font-size="25" class="num">0</text>${letra(263, 54, 'metros', 8.5, 'leve')}
        <text data-r="sobe" x="263" y="72" font-size="11">0,0 m/s</text><text data-r="vai" x="263" y="89" font-size="9" class="leve"></text>`;
    },
    up(H, v, dt, P) {
      const S = v.S, T = v.E.asa, W = S.ar3 || CALMO, k = (S.va || 0) * KMH, sf = Math.sin(S.rumo || 0), cf = Math.cos(S.rumo || 0), costas = W.x * sf + W.z * cf;
      P.va = damp(P.va ?? 0, k, 7, dt);
      gira(H.vel, -125 + 250 * clamp(P.va / 70), 54, 55);
      txt(H.num, String(Math.round(k)));
      cls(H.num, 'mal', S.voa && S.va < T.v[0] * 0.99);
      gira(H.asa, -(S.fi || 0) / RAD, 155, 42);
      P.h = damp(P.h ?? 0, clamp((S.inc || 0) * 40, -14, 14), 7, dt);
      muda(H.hor, 0, P.h);
      // Seta do vento: para onde ele sopra, com a frente da asa para cima
      const de = -Math.atan2(W.x * cf - W.z * sf, costas) / RAD;
      P.w = P.w === undefined ? de : P.w + (((de - P.w + 540) % 360) - 180) * (1 - Math.exp(-6 * dt));
      gira(H.vento, P.w % 360, 124, 89);
      txt(H.ven, `vento ${Math.round(Math.hypot(W.x, W.z) * KMH)}`);
      P.z = damp(P.z ?? 0, S.voa ? clamp(S.vz / 5, -1, 1) : 0, 7, dt);
      muda(H.vz, 0, -P.z * 34);
      txt(H.alt, String(Math.max(0, Math.round(S.alt || 0))));
      const z = S.voa ? S.vz || 0 : 0;
      txt(H.sobe, `${z > 0.05 ? '+' : ''}${(Math.abs(z) < 0.05 ? 0 : z).toFixed(1).replace('.', ',')} m/s`);
      cls(H.sobe, 'novo', z > 0.25);
      txt(H.vai, S.voa ? `chega a ${metros(S.alcance || 0)}` : S.recorde ? `melhor ${metros(S.recorde)}` : '');
      txt(H.est, S.voa ? (S.estol > 0.5 ? 'Estol: mergulhe' : S.alt < 7 && S.vz < 0 ? 'Prepare o pouso' : S.sobe > 0.6 ? 'Ar subindo' : S.sobe < -0.8 ? 'Ar descendo' : 'Planando')
        : costas > 2.4 ? 'Vento pelas costas' : S.va > 5.4 ? 'Não pare de correr' : (S.gama || 0) > -0.09 ? 'Procure uma ladeira' : 'Corra ladeira abaixo');
      cls(H.est, 'mal', S.estol > 0.5 || (!S.voa && costas > 2.4));
      cls(H.est, 'novo', S.voa && S.sobe > 0.6 && S.estol < 0.5);
    },
  },

  carrinho: {
    w: 292, h: 90,
    html: () => {
      let q = '';
      for (let i = 0; i < 12; i++) q += `<rect data-r="q${i}" class="vaga" x="${194 + (i % 6) * 14.500}" y="${15 + (i > 5 ? 14.500 : 0)}" width="11" height="11" rx="2.200"/>`;
      return `<path class="fundo" d="M14 6H278Q286 6 286 14V76Q286 84 278 84H14Q6 84 6 76V14Q6 6 14 6z"/><path class="linha" d="M16 74H122"/>
        <g data-r="carro" transform="rotate(0 100 64)"><path data-r="monte" class="monte" d="M41 34.500Q48 25 57 27Q64 17 73 22Q84 21 92 34.500z" transform="translate(0 34.500) scale(1 0) translate(0 -34.500)"/><path class="cacamba" d="M38 34H95L87 55H49z"/><path data-r="fundo" class="monte" d="M38 34H95L87 55H49z" transform="translate(0 55) scale(1 0) translate(0 -55)"/>
        <path class="patim" d="M100 64L20 43M55 52L50 74M55 60L64 56"/><circle class="patim" cx="100" cy="64" r="9.500"/><circle class="cubo" cx="100" cy="64" r="2.400"/><path class="punho" d="M20 43L31 46"/></g>
        <text data-r="kg" x="156" y="46" font-size="28" class="num">0</text><text x="156" y="61" font-size="9.500" class="leve">de 160 kg</text>${q}
        <text data-r="est" x="194" y="58" font-size="11.500" class="esq"></text><text data-r="dica" x="194" y="73" font-size="9.500" class="esq leve"></text>`;
    },
    up(H, v, dt, P, g) {
      const L = g.veic.leva, w = v.inv.weight(), f = clamp(w / v.E.kg), n = v.inv.s.filter(Boolean).length;
      // De lado, com a roda para a direita: a caçamba inclina junto com a de verdade
      P.a = damp(P.a ?? 0, v.S.inc / RAD, 14, dt);
      gira(H.carro, clamp(-P.a - 6, -40, 60), 100, 64);
      P.f = damp(P.f ?? f, f, 7, dt);
      escala(H.fundo, clamp(P.f / 0.5), 55);
      escala(H.monte, clamp((P.f - 0.45) / 0.5), 34.5);
      txt(H.kg, String(Math.round(w)));
      cls(H.kg, 'novo', f > 0.92);
      for (let i = 0; i < 12; i++) cls(H['q' + i], 'on', i < n);
      txt(H.est, L.tip ? 'Despejando' : !n ? 'Caçamba vazia' : f < 0.25 ? 'Leve' : f < 0.6 ? 'Carregado' : f < 0.95 ? 'Pesado' : 'No limite');
      txt(H.dica, L.nao || (f < 0.45 ? 'Dá para correr' : f < 0.6 ? 'Só andando' : 'Anda e vira devagar'));
      cls(H.dica, 'novo', !!L.nao);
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
// O que canoa e caiaque têm em comum: velocidade, fôlego, corrente e o que o barco está fazendo
const NOS = 1.944, _t = [0, 0, 0], _c = { x: 0, z: 0 };
function aguas(H, v, dt, P, g) {
  const S = v.S, F = g.surv.st / g.surv.maxSt, k = Math.abs(S.v || 0);
  P.v = damp(P.v ?? 0, k * KMH, 6, dt);
  txt(H.num, String(Math.round(P.v)));
  P.f = damp(P.f ?? F, F, 8, dt);
  traco(H.fol, P.f * 100);
  cls(H.fol, 'mal', F < 0.22);
  if (H.cor) {
    // Para onde a corrente leva, com a proa do barco para cima
    g.world.flowAt(v.pos.x, v.pos.z, _c);
    const c = Math.hypot(_c.x, _c.z), a = c > 0.12 ? -(Math.atan2(_c.x, _c.z) - g.veic.giro(v)) / RAD : 0;
    gira(H.cor, a, 256, 37.5);
    cls(H.cor, 'nada', c <= 0.12);
    txt(H.corT, c > 0.12 ? `${Math.round(c * KMH)} km/h` : 'parada');
  }
  const h = v.hp / v.E.hp, mal = h < 0.35 || S.solo > 1;
  cls(H.mal, 'mal', mal);
  cls(H.mal, 'nada', !mal);
  txt(H.est, S.solo > 1 ? 'Encostou no fundo' : h < 0.35 ? 'Fazendo água' : v.e.freio > 0.5 ? 'Segurando' : g.surv.tired ? 'Sem fôlego' : S.forte ? 'Força total' : v.e.re ? 'Remando de ré' : S.remo?.ativo ? 'Remando' : k > 0.5 ? 'Deslizando' : 'Parado na água');
}
// Chão do trenó: nome e quanto desliza, de 0 a 1
const SOLO = { snow: ['Neve', 0.86], ice: ['Gelo', 1], grass: ['Capim', 0.34], forest: ['Mata', 0.24], sand: ['Areia', 0.24], mud: ['Lama', 0.30], ash: ['Cinza', 0.48], dirt: ['Terra', 0.16], gravel: ['Cascalho', 0.08], rock: ['Pedra', 0.10], wood: ['Madeira', 0.18] };
// Chão das rodas: nome e quanto elas rolam livres, de 0 a 1, tirado da mesma conta que freia o veículo
const NOME = { snow: 'Neve', ice: 'Gelo', grass: 'Capim', forest: 'Mata', sand: 'Areia', mud: 'Lama', ash: 'Cinza', dirt: 'Terra', gravel: 'Cascalho', rock: 'Pedra', wood: 'Madeira' };
const rolar = (v) => {
  const s = v.rodas[2].toca ? v.rodas[2].solo : v.rodas[0].solo, E = v.E, n = NOME[s] ? s : 'dirt', r = CHAO[n][1] * E.resist * (E.chao?.[n] ?? 1) + E.extra;
  return [NOME[n], clamp(1 - Math.log(r / 0.010) / Math.log(0.16 / 0.010))];
};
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
const lugar = (e, x, y) => guarda(e, 'l', `${x.toFixed(1)} ${y.toFixed(1)}`, () => {
  e.setAttribute('x', x.toFixed(1));
  e.setAttribute('y', y.toFixed(1));
});
const linha = (e, x0, y0, x1, y1) => guarda(e, 'n', `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`, (v) => e.setAttribute('d', v));
const escala = (e, k, y) => guarda(e, 's', Math.round(k * 50) / 50, (v) => e.setAttribute('transform', `translate(0 ${y}) scale(1 ${v}) translate(0 ${-y})`));
const lugar2 = (e, y) => guarda(e, 'm', `translate(0 ${y.toFixed(1)})`, (v) => e.setAttribute('transform', v));
const muda = (e, x, y) => guarda(e, 'm', `translate(${x.toFixed(1)} ${y.toFixed(1)})`, (v) => e.setAttribute('transform', v)), CALMO = { x: 0, y: 0, z: 0 };
export const traco = (e, k) => guarda(e, 't', Math.round(k), (v) => e.setAttribute('stroke-dasharray', `${v} 200`));

// Teclas de cada tipo, mostradas nas primeiras vezes que se dirige
const TECLAS = {
  motor: 'W acelera, S freia e dá ré, A e D viram, Espaço puxa o freio de mão, F acende o farol, Q buzina, E desce',
  pe: 'W dá impulso com o pé, A e D viram, S freia, E desce',
  patinete: 'W dá impulso com o pé, A e D viram, Espaço pula, S freia e recua, E desce',
  pedal: 'W pedala, Shift força, A e D viram, Espaço pula, S freia e recua, Q toca a campainha, E desce',
  mao: 'W, A, S e D empurram, puxam e viram, Shift corre, clique direito abre a caçamba, F despeja, E solta',
  vela: 'Clique sobe e baixa a vela, A e D viram, Espaço freia, W empurra com os pés, E desce',
  remo: 'W rema, Shift força, A e D viram, S segura o barco e rema de ré, E sai',
  balao: 'Clique sopra o fogo e sobe, clique direito abre a tampa e desce, W, A, S e D remam para onde se olha, F amarra a corda no chão, E sai do cesto',
  ultraleve: 'Shift ou clique dá motor, clique direito reduz e freia, A e D inclinam, S levanta o nariz, W abaixa, E desce',
  planador: 'W corre, Shift corre mais, Espaço salta, E solta. No ar: A e D inclinam, W mergulha, S vai devagar e pousa macio',
  jangada: 'Clique sobe e baixa a vela, A e D viram, W e S balançam o remo de popa, clique direito solta a corda da vela, F joga a âncora, E larga o leme',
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
    return this.g.veic.usa;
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
