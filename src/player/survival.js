// Corpo do sobrevivente: saúde, fôlego, fome, sede, descanso, temperatura, ar e dano ambiental.
import { ITEMS } from '../systems/items.js';
import { bus } from '../utils/events.js';
import { clamp, damp, approach, num } from '../utils/math.js';

export const COST = { sprint: 8.5, jump: 7, swimFast: 6, heavy: 20, dodge: 15, climb: 9 };
export class Survival {
  constructor(g) {
    this.g = g;
    this.reset();
  }
  reset() {
    this.hp = 82;
    this.st = 100;
    this.food = 74;
    this.water = 66;
    this.rest = 88;
    this.body = 0; // -100 congelando .. 100 superaquecido
    this.air = 100;
    this.sick = 0;
    this.warm = 0; // segundos de calor extra
    this.wetT = 0;
    this.lag = 0;
    this.tired = false;
    this.cause = '';
    this.near = 0;
    this.shelter = false;
    this.shade = 0;
    this.warned = {};
  }
  get maxSt() {
    return 100 * clamp(0.45 + Math.min(this.food, this.water, this.rest + 15) / 70, 0.45, 1);
  }
  spend(n, need = 1) {
    if (this.st < need) {
      this.lag = Math.max(this.lag, 0.7);
      bus.emit('noStamina', {});
      return false;
    }
    this.st = Math.max(0, this.st - n);
    this.lag = 0.85;
    if (this.st <= 0) this.tired = true;
    return true;
  }
  damage(n, cause = '', o = {}) {
    const g = this.g;
    if (g.dead || g.cine || g.god || n <= 0) return;
    this.hp -= n;
    this.cause = cause;
    this.last = this.now = 0;
    if (!o.quiet) bus.emit('hurt', { n, cause, ...o });
    if (this.hp <= 0) {
      this.hp = 0;
      g.die(cause);
    }
  }
  heal(n) {
    const a = this.hp;
    this.hp = Math.min(100, this.hp + n);
    if (this.hp > a + 0.5) bus.emit('heal', { n: this.hp - a });
  }
  drink(n, risk = 0) {
    this.water = clamp(this.water + n, 0, 100);
    if (Math.random() < risk) this.infect(45, 'A água sem tratar não caiu bem. Ferva no fogo antes de beber.');
  }
  // Água que cicatriza: vida aos poucos e o mal-estar passa mais depressa
  soak(dt) {
    this.hp = Math.min(100, this.hp + dt * 2.2);
    if (this.sick > 0) this.sick = Math.max(0, this.sick - dt * 4);
    if (!this.soaked && this.hp < 99) bus.emit('toast', { t: 'A água morna fecha os cortes aos poucos.' });
    this.soaked = true;
  }
  infect(t, why = 'Estômago embrulhado. Algo não caiu bem.') {
    this.sick = Math.max(this.sick, t);
    bus.emit('toast', { t: why, k: 'warn' });
  }
  // Consome um item da mochila. Devolve null ou o motivo da recusa.
  consume(i) {
    const inv = this.g.inv, s = inv.s[i], it = s && ITEMS[s.id];
    if (!it) return null;
    if (it.tool?.cap) {
      if (!(s.w > 0)) return 'Está vazia.';
      if (s.q === 'sal') {
        s.w--;
        this.water = clamp(this.water - 8, 0, 100);
        inv.changed();
        bus.emit('toast', { t: 'Água salgada! A sede piorou.', k: 'warn' });
        return null;
      }
      s.w--;
      this.drink(24, s.q === 'crua' ? 0.1 : 0);
      inv.changed();
      bus.emit('drink', {});
      return null;
    }
    if (it.food) {
      const f = it.food;
      this.food = clamp(this.food + f.h, 0, 100);
      this.water = clamp(this.water + f.w, 0, 100);
      if (f.hp) this.heal(f.hp);
      if (f.st) this.st = Math.min(this.maxSt, this.st + f.st);
      if (f.warm) this.warm = Math.max(this.warm, f.warm);
      if (f.hurt) this.damage(f.hurt, 'veneno');
      if (f.bad && Math.random() < f.bad) this.infect(60);
      inv.removeAt(i, 1);
      if (it.id === 'coco' || it.id === 'ensopado') inv.add('cuia', 1);
      bus.emit(it.food.w > it.food.h ? 'drink' : 'eat', { id: it.id });
      return null;
    }
    if (it.use) {
      if (it.use.hp && this.hp > 99 && !this.sick) return 'Você está bem.';
      if (it.use.hp) this.heal(it.use.hp);
      if (it.use.cure) this.sick = 0;
      inv.removeAt(i, 1);
      bus.emit('heal', { n: 20, item: it.id });
      return null;
    }
    return 'Não dá para usar isso assim.';
  }

  update(dt, gameHours) {
    const g = this.g, c = g.player.ctrl, w = g.weather, v = c.speed;
    if (g.dead || g.cine) return; // durante as cenas, o corpo também espera
    const sprint = c.sprint && v > 4.4 && !c.swim, busy = !!g.busy, sleeping = g.sleeping;
    // Fome, sede e cansaço acompanham o relógio do jogo
    const h = gameHours * (this.pace || 1), work = 1 + (sprint ? 0.9 : 0) + (busy ? 0.35 : 0) + (c.swim ? 0.5 : 0), slow = sleeping ? 0.45 : 1;
    this.food = clamp(this.food - h * 2.1 * work * slow, 0, 100);
    this.water = clamp(this.water - h * 3.1 * work * slow * (1 + clamp((w.temp - 29) / 14) * 0.9), 0, 100);
    if (sleeping) this.rest = clamp(this.rest + h * 14, 0, 100);
    else this.rest = clamp(this.rest - h * 2.6 * (0.8 + work * 0.2) + (g.sitting ? h * 9 : 0), 0, 100);

    // Fôlego
    this.lag = Math.max(0, this.lag - dt);
    if (sprint) {
      this.st -= COST.sprint * dt * (1 + clamp(g.inv.weight() / g.inv.cap - 0.6) * 0.8);
      this.lag = 0.6;
    } else if (c.swim && v > 0.4) {
      this.st -= (c.sprint ? COST.swimFast : 1.1) * dt;
      this.lag = Math.max(this.lag, 0.2);
    } else if (this.lag <= 0) this.st += 17 * dt * (0.45 + 0.55 * clamp(Math.min(this.food, this.water) / 40)) * (this.sick > 0 ? 0.6 : 1) * (g.combat?.blocking ? 0.35 : 1);
    this.st = clamp(this.st, 0, this.maxSt);
    if (this.st <= 0) this.tired = true;
    if (this.tired && this.st > 22) this.tired = false;

    // Ar debaixo d'água
    if (c.under) {
      this.air -= dt * (3.1 + (c.sprint ? 1.6 : 0));
      if (this.air <= 0) {
        this.air = 0;
        this.drown = (this.drown || 0) + dt;
        if (this.drown > 1) {
          this.drown = 0;
          this.damage(11, 'afogamento');
        }
      }
    } else {
      if (this.air < 30 && !this.gasped) bus.emit('gasp', {});
      this.gasped = true;
      this.air = Math.min(100, this.air + dt * 45);
    }
    if (c.under) this.gasped = false;

    // Exposição: ar, vento, roupa molhada, fogo, abrigo e equipamento
    const wear = g.inv.wear, fire = g.build.heatAt(c.pos), wet = g.player.wet.y;
    let t = w.temp - (this.shelter ? 0 : w.wind * 3.4) - wet * (c.swim ? 5 : 7) + fire * 24 + (this.warm > 0 ? 5 : 0) + (sprint ? 3 : 0) + (g.held?.tool?.kind === 'torch' && g.equip?.lit ? 3 : 0);
    if (this.shelter) t = Math.max(t, Math.min(17, t + 9));
    if (!c.inCave) t -= this.shade * 9 * clamp((w.temp - 27) / 7); // no calor, a sombra alivia
    if (wear.pescoco) t += t < 17 ? ITEMS[wear.pescoco].cold : 1;
    if (wear.cabeca && t > 28) t = Math.max(28, t - ITEMS[wear.cabeca].heat);
    t += (g.lavaHeat || 0) + (g.bath?.warm || 0) * 24;
    this.feel = damp(this.feel ?? t, t, 0.7, dt);
    this.warm = Math.max(0, this.warm - dt);
    // Conforto entre 13 e 33 graus
    const goal = this.feel < 13 ? clamp((this.feel - 13) * 6.5, -100, 0) : this.feel > 33 ? clamp((this.feel - 33) * 7, 0, 100) : 0;
    this.body = approach(this.body, goal, dt * (goal === 0 || Math.abs(goal) < Math.abs(this.body) ? 5 : 0.55 + Math.abs(goal) * 0.016));
    if (this.body < -70) this.tick('cold', dt, 2, () => this.damage(2.2, 'frio', { quiet: this.hp > 30 }));
    if (this.body > 75) {
      this.tick('hot', dt, 2, () => this.damage(1.6, 'calor', { quiet: this.hp > 30 }));
      this.water = clamp(this.water - dt * 0.12, 0, 100);
    }
    if (this.food <= 0) this.tick('food', dt, 4, () => this.damage(1.8, 'fome', { quiet: true }));
    if (this.water <= 0) this.tick('water', dt, 3, () => this.damage(2.2, 'sede', { quiet: true }));
    if (this.sick > 0) {
      this.sick -= dt;
      this.water = clamp(this.water - dt * 0.09, 0, 100);
    }
    // Recuperação natural
    this.last = (this.last ?? 99) + dt;
    if (this.last > 6 && this.food > 35 && this.water > 35 && Math.abs(this.body) < 60 && this.sick <= 0 && !c.under) this.hp = Math.min(100, this.hp + dt * (g.sitting ? 1.1 : 0.42) + h * (sleeping ? 9 : 0));
    this.hints();
  }
  tick(k, dt, T, f) {
    this.tk ??= {};
    this.tk[k] = (this.tk[k] || 0) + dt;
    if (this.tk[k] >= T) {
      this.tk[k] = 0;
      f();
    }
  }
  hints() {
    const W = this.warned, say = (k, on, t) => {
      if (on && !W[k]) {
        W[k] = true;
        bus.emit('toast', { t, k: 'warn' });
      } else if (!on && W[k] === true) W[k] = 'x';
      if (!on && W[k] === 'x') W[k] = false;
    };
    say('food', this.food < 18, 'Você está com muita fome.');
    say('water', this.water < 18, 'A sede está apertando.');
    say('rest', this.rest < 14, 'Você precisa descansar.');
    say('cold', this.body < -45, 'O frio está entrando nos ossos. Procure fogo ou abrigo.');
    say('hot', this.body > 50, 'Calor demais. Procure sombra e água.');
  }
  save() {
    const r = (v) => +v.toFixed(2);
    return { hp: r(this.hp), st: r(this.st), food: r(this.food), water: r(this.water), rest: r(this.rest), body: r(this.body), sick: r(this.sick), warm: r(this.warm) };
  }
  load(d) {
    this.reset();
    if (!d) return;
    for (const k of ['hp', 'st', 'food', 'water', 'rest']) if (Number.isFinite(d[k])) this[k] = clamp(d[k], 0, 100);
    this.hp = Math.max(8, this.hp);
    this.body = num(d.body, 0, -100, 100);
    this.sick = num(d.sick, 0, 0, 100);
    this.warm = num(d.warm, 0, 0, 1e4);
  }
}
