// Configurações do jogador: guarda, valida e aplica nos sistemas em tempo real.
import { setQualityDefines } from './render/materials.js';
import { BUDGET } from './render/budget.js';
import { bus } from './utils/events.js';
import { clamp } from './utils/math.js';

const KEY = 'ilha-config';
const DEFAULTS = {
  preset: 'auto', sombras: 1, vegetacao: 1, distancia: 1, relevo: 1, efeitos: 1, agua: 1, resolucao: 100, fps: 60, dinamica: true, mostrarFps: false,
  musica: 60, ambiente: 85, efeitosSom: 90, interface: 60,
  sens: 100, sensMira: 80, inverterY: false, tamanho: 100, opacidade: 90, canhoto: false, vibrar: true, manche: 'fixo', mancheSens: 100,
  autosalvar: true, dia: 30, ritmo: 'normal', medidores: 'sempre', legendas: true,
  roda: 0, // já usou a roda rápida: não precisa mais da dica
  medido: 9, // nível mais alto que este aparelho sustentou na qualidade automática
};
const ENUM = { preset: ['auto', '0', '1', '2', 'meu'], fps: [30, 60], manche: ['fixo', 'livre'], medidores: ['sempre', 'precisar'], dia: [20, 30, 45, 60], ritmo: ['calmo', 'normal', 'duro'] };
const PARTS = ['sombras', 'vegetacao', 'distancia', 'relevo', 'efeitos', 'agua'];

export class Settings {
  constructor(auto) {
    this.auto = auto;
    this.v = { ...DEFAULTS };
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const k in DEFAULTS) if (typeof d[k] === typeof DEFAULTS[k] && (!ENUM[k] || ENUM[k].includes(d[k]))) this.v[k] = d[k];
    } catch {}
    if (this.v.preset !== 'meu') for (const p of PARTS) this.v[p] = this.base;
  }
  // Nível de qualidade que orienta texturas e malhas no carregamento
  get base() {
    const p = this.v.preset;
    return p === 'auto' ? Math.min(this.auto, this.v.medido) : p === 'meu' ? clamp(Math.max(this.v.vegetacao, this.v.relevo), 0, 2) : +p;
  }
  store() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.v));
    } catch {}
  }
  set(k, val) {
    this.v[k] = val;
    if (k === 'preset' && val !== 'meu') for (const p of PARTS) this.v[p] = this.base;
    if (PARTS.includes(k)) this.v.preset = 'meu';
    this.store();
    this.apply(k);
  }
  bind(g) {
    this.g = g;
    this.apply();
  }
  apply(k) {
    const g = this.g, v = this.v, all = !k || k === 'preset';
    if (!g) return;
    const E = g.eng, was = this.was || {};
    const ch = (n) => all ? was[n] !== v[n] : k === n;
    if (ch('sombras')) {
      setQualityDefines({ SHADOW_Q: BUDGET.shadowTaps[v.sombras], FAR_SHADOW: v.sombras >= 1 ? 1 : 0 });
      E.shadows.setQuality(v.sombras);
    }
    if (ch('efeitos')) {
      E.post.setQuality(v.efeitos);
      E.resize(true);
    }
    if (ch('vegetacao')) {
      setQualityDefines({ QUALITY: v.vegetacao });
      g.veg.setQuality(v.vegetacao);
      g.grass.setQuality(v.vegetacao);
      g.sky.setQuality(v.vegetacao);
    }
    if (ch('distancia')) g.setReach(v.distancia);
    if (ch('relevo')) g.terrain.setQuality(v.relevo);
    if (ch('agua')) E.setReflection(v.agua);
    g.quality = clamp(this.base, 0, 2);
    if (all || k === 'resolucao' || k === 'dinamica') E.setResolution(v.resolucao / 100, v.dinamica, BUDGET.lines[g.quality], BUDGET.canvas[g.quality]);
    this.was = { ...v };
    const c = g.player.cam;
    c.sens = v.sens / 100;
    c.sensAim = v.sensMira / 100;
    c.invY = v.inverterY;
    g.dayMin = v.dia;
    g.surv.pace = { calmo: 0.55, normal: 1, duro: 1.45 }[v.ritmo];
    bus.emit('settings', { v, k });
  }
}
