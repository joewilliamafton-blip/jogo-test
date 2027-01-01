// Núcleo do jogo: liga todos os sistemas, traduz a entrada em ações, controla tempo, ações do personagem e o ciclo de quadro.
import { Mesh } from 'three';
import { U } from './render/uniforms.js';
import { propMat } from './render/materials.js';
import { cast, uncast, LAYER_REFL } from './render/shadows.js';
import { Lights } from './render/lights.js';
import { BUDGET } from './render/budget.js';
import { Particles, Precipitation, VolcanoSmoke, FX } from './world/particles.js';
import { Eruption } from './world/eruption.js';
import { Flames } from './world/flames.js';
import { Weather } from './world/weather.js';
import { Ambience } from './world/ambience.js';
import { ClearZones } from './world/clear-zones.js';
import { PRINT } from './world/ground-fx.js';
import { GROUP } from './physics/physics-world.js';
import { Player } from './player/player.js';
import { CLIPS } from './player/clips.js';
import { Survival, COST } from './player/survival.js';
import { Combat } from './player/combat.js';
import { Archery } from './player/archery.js';
import { Equipment } from './player/equipment.js';
import { Trepa } from './player/trepa.js';
import { Fogo } from './systems/fire.js';
import { Inventory, HOT } from './systems/inventory.js';
import { Drops } from './systems/drops.js';
import { Grab } from './systems/grab.js';
import { Trees } from './systems/trees.js';
import { Mining } from './systems/mining.js';
import { Resources } from './systems/resources.js';
import { Interaction } from './systems/interaction.js';
import { Crafting } from './systems/crafting.js';
import { FishLife } from './systems/fish-life.js';
import { Fishing } from './systems/fishing.js';
import { Farming } from './systems/farming.js';
import { Cava } from './systems/digging.js';
import { Veiculos } from './vehicles/fleet.js';
import { Construction } from './systems/construction.js';
import { Alturas } from './systems/alturas.js';
import { Explore } from './systems/explore.js';
import { Wildlife } from './systems/wildlife.js';
import { Intro } from './systems/intro.js';
import { Story } from './systems/story.js';
import { Pois } from './systems/pois.js';
import { Birutas } from './world/birutas.js';
import { Caves } from './world/caves/index.js';
import { ITEMS } from './systems/items.js';
import { itemGeo } from './systems/item-models.js';
import { bus } from './utils/events.js';
import { clamp, damp, lerp, rnd, smoothstep } from './utils/math.js';

const SOIL = { sand: [0.62, 0.50, 0.34], grass: [0.16, 0.14, 0.06], forest: [0.13, 0.095, 0.055], dirt: [0.23, 0.155, 0.095], mud: [0.12, 0.085, 0.055], snow: [0.85, 0.89, 0.96], ice: [0.8, 0.88, 0.95], ash: [0.085, 0.08, 0.08], rock: [0.32, 0.30, 0.28], gravel: [0.36, 0.33, 0.29] };
// pegada: profundidade seca, ganho com solo úmido
const MARK = { sand: [0.80, 0.1], snow: [1, 0], mud: [0.95, 0], ash: [0.65, 0.1], dirt: [0.16, 0.6], forest: [0.10, 0.45], grass: [0.05, 0.35], gravel: [0.12, 0.1] };
const NIGHT0 = 18.7, NIGHT1 = 5.4;

export class Game {
  constructor(ctx, input) {
    Object.assign(this, ctx);
    this.input = input;
    this.scene = this.eng.scene;
    this.camera = this.eng.camera;
    this.t = 0;
    this.time = { h: 8.4, day: 1, total: 8.4, night: false };
    this.dayMin = 30; // minutos reais por dia
    this.stats = { trees: 0, rocks: 0, crafted: 0, gathered: 0, planted: 0, harvested: 0, fish: 0, bigFish: 0, built: 0, hunted: 0, walked: 0, deaths: 0 };
    this.busy = null;
    this.action = null;
    this.dead = null;
    this.cine = null;
    this.god = false;
    this.sleeping = null;
    this.sitting = null;
    this.lavaHeat = 0;
    this.flashes = [];
    this.windDir = U.uWind.value;
    this.run = false;
    this.menu = false; // interface aberta sobre o jogo
    this.voo = 0; // cena do voo: 1 só céu e mar, 2 ilha à vista; nas duas a vida da ilha espera parada
    this.blur = 0;
    this.hz = 0;
    const s = this.scene, q = this.quality;
    this.reach = q;
    this.itemMat = propMat();
    this.parts = new Particles(s, q);
    this.flames = new Flames(this, s);
    this.precip = new Precipitation(s, q);
    this.weather = new Weather(this.world);
    this.zones = new ClearZones(this.veg);
    this.phys.waterAt = (x, z) => this.waterY(x, z);
    this.inv = new Inventory();
    this.player = new Player(this);
    this.player.cam.waterAt = this.phys.waterAt;
    this.phys.pre.push((dt) => this.player.fixed(dt));
    this.surv = new Survival(this);
    this.combat = new Combat(this);
    this.bow = new Archery(this);
    this.drops = new Drops(this);
    this.grab = new Grab(this);
    this.trees = new Trees(this);
    this.mining = new Mining(this);
    this.res = new Resources(this);
    this.craft = new Crafting(this);
    this.farm = new Farming(this);
    this.cava = new Cava(this);
    this.fishes = new FishLife(this);
    this.fish = new Fishing(this);
    this.build = new Construction(this);
    this.equip = new Equipment(this);
    this.fogo = new Fogo(this);
    this.vai = null; // caminhada automática até um alvo
    this.trepa = new Trepa(this);
    this.alto = new Alturas(this);
    this.inter = new Interaction(this);
    this.explore = new Explore(this);
    this.lights = new Lights(this);
    this.amb = new Ambience(this);
    this.veic = new Veiculos(this);
    this.inter.register(this.veic, this.drops, this.bow, this.trees, this.trepa, this.alto, this.res, this.farm, this.cava, this.build);
    // Cratera: ponto mais alto da lava
    let c = null;
    for (const p of this.water.lavaPts) if (!c || p.y > c.y) c = p;
    this.crater = c ? c.clone() : null;
    if (c) this.volcano = new VolcanoSmoke(s, c.x, c.y + 4, c.z, q);
    if (c) this.eruption = new Eruption(this, s, q);
    this.camUnder = false;
    const w0 = this.world.meta.sites.queda;
    this.spawn = { x: w0.x + 3, z: w0.z - 9, yaw: 0 };
    this.bed = null;
    this.caves = new Caves(this);
    this.wild = new Wildlife(this);
    this.pois = new Pois(this);
    this.birutas = new Birutas(this);
    this.inter.register(this.pois);
    this.story = new Story(this);
    this.intro = new Intro(this);
    this.wire();
  }
  get held() {
    const s = this.inv.held;
    return s ? ITEMS[s.id] : undefined;
  }

  // ---- Ações do personagem: uma de cada vez, sempre sincronizadas com a animação ----
  act(name, o = {}) {
    if (this.busy && !o.force) return false;
    // Lido antes de tudo: nome errado falha aqui, sem deixar as mãos ocupadas para sempre
    const c = this.player.ctrl, lock = CLIPS[name].lock ?? 0, old = this.action;
    this.action = null;
    old?.cancel?.();
    const a = (this.action = { name, ...o });
    this.busy = o.tag || 'act';
    c.lock = 1 - lock;
    const f = o.face ? Math.atan2(o.face.x - c.pos.x, o.face.z - c.pos.z) : o.faceYaw;
    c.face = f ?? null;
    let aim = o.aimY ?? (o.touch ? o.touch.y - c.pos.y : undefined);
    if (aim === undefined && o.face?.y !== undefined) aim = o.face.y - c.pos.y;
    this.player.anim.play(name, {
      speed: o.speed, loop: o.loop, aimY: aim, item: o.item, touch: o.touch, tip: this.player.tip,
      hit: () => (this.action === a ? a.hit?.() : 0),
      end: () => {
        if (this.action !== a) return;
        this.free();
        a.end?.();
      },
    });
    return true;
  }
  free() {
    this.action = null;
    this.busy = null;
    const c = this.player.ctrl;
    c.lock = this.sitting || this.sleeping || this.dead ? 0 : 1;
    c.face = null;
  }
  stopAct() {
    const a = this.action, f = this.combat;
    // Golpe em preparo some junto: soltar o botão depois não pode bater com o que veio parar na mão
    if (this.busy === 'charge') {
      f.holding = null;
      f.charging = false;
    }
    // A guarda também: defender sem a pose seria invisível. Com o botão ainda apertado ela volta sozinha
    if (this.busy === 'block') f.lower();
    this.player.anim.stop();
    this.free();
    a?.cancel?.();
  }

  // Vai andando até ficar a r metros do ponto e então chama fn; qualquer comando do jogador desiste
  achega(x, z, r, fn) {
    const p = this.player.ctrl.pos;
    if (Math.hypot(x - p.x, z - p.z) <= r + 0.06) return fn();
    this.vai = { x, z, r, fn, t: 0, d: 1e9, p: 0 };
  }
  anda(dt, desiste) {
    if (this.vai.faz) return this.vai.faz(dt, desiste); // gesto que anda junto com alguma coisa
    const v = this.vai, c = this.player.ctrl, dx = v.x - c.pos.x, dz = v.z - c.pos.z, d = Math.hypot(dx, dz);
    v.t += dt;
    if (desiste || this.busy || c.swim || v.t > 5) return void (this.vai = null);
    // Parado por algo no caminho: faz dali, se der
    v.p = d < v.d - 0.004 ? 0 : v.p + dt;
    v.d = Math.min(v.d, d);
    if (d <= v.r || v.p > 0.5) {
      this.vai = null;
      if (d <= v.r + 0.8) v.fn();
      else bus.emit('toast', { t: 'Não dá para chegar daqui. Tente por outro lado.', k: 'warn' });
      return;
    }
    c.wish.x = dx / d;
    c.wish.z = dz / d;
    c.wish.m = clamp((d - v.r) * 2.2, 0.3, 0.75);
  }

  // ---- Mundo ----
  waterY(x, z) {
    return this.caves?.waterAt(x, z, this.player.ctrl.inCave) ?? this.pois?.poolOver(x, z)?.y ?? this.water.surface(x, z);
  }
  // Chão sob o jogador e arredores: dentro da caverna é o piso dela, não o relevo lá em cima
  floorY(x, z) {
    return (this.player.ctrl.inCave ? this.caves.floorAt(x, z) : null) ?? this.world.heightAt(x, z);
  }
  soil(x, z) {
    const c = SOIL[(this.player.ctrl.inCave && this.caves.surface) || this.world.surfaceAt(x, z)] || SOIL.dirt, k = 1 - (this.player.ctrl.inCave ? 0.3 : this.weather.wetness * 0.45);
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  addMesh(id) {
    const m = new Mesh(itemGeo(id), this.itemMat);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    cast(m, true, false);
    m.layers.enable(LAYER_REFL);
    this.scene.add(m);
    return m;
  }
  dropMesh(m) {
    uncast(m);
    this.scene.remove(m);
  }
  flash(x, y, z, r, c, T) {
    this.flashes.push({ x, y, z, r, c, T, t: T });
  }

  // ---- Descanso ----
  sit(b) {
    if (this.busy || this.sitting) return;
    const c = this.player.ctrl, a = Math.atan2(c.pos.x - b.x, c.pos.z - b.z), r = 1.25, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r;
    c.teleport(x, this.phys.floor(x, c.pos.y + 1, z, 3)?.y ?? c.pos.y, z, a + Math.PI);
    this.sitting = b;
    c.lock = 0;
    c.face = a + Math.PI;
    this.player.anim.setPose('sit');
    bus.emit('sit', { b });
  }
  stand() {
    if (!this.sitting) return;
    this.sitting = null;
    this.player.anim.setPose(null);
    if (!this.busy) this.free();
    bus.emit('stand', {});
  }
  sleep(b) {
    if (this.busy || this.sleeping || this.dead) return;
    if (this.wild?.threat()) return bus.emit('toast', { t: 'Perigoso demais para dormir agora.', k: 'warn' });
    const c = this.player.ctrl, h = this.time.h, need = clamp((100 - this.surv.rest) / 14, 1, 9), dawn = this.time.night ? (h > 12 ? 24 - h : -h) + 6.2 : 0;
    this.stand();
    this.build.cancel();
    this.bed = { x: b.x, y: b.y, z: b.z, yaw: b.yaw };
    c.teleport(b.x, b.y + 0.14, b.z, b.yaw);
    this.player.anim.setPose('lie');
    c.lock = 0;
    this.sleeping = { left: Math.max(need, dawn), T: 0, tot: Math.max(need, dawn) };
    bus.emit('sleep', {});
  }
  wake(why) {
    if (!this.sleeping) return;
    this.sleeping = null;
    this.player.anim.setPose(null);
    const c = this.player.ctrl, b = this.bed, x = b.x + Math.cos(b.yaw) * 0.95, z = b.z - Math.sin(b.yaw) * 0.95;
    c.teleport(x, (this.phys.floor(x, b.y + 1.2, z, 3)?.y ?? b.y) + 0.02, z, b.yaw);
    this.free();
    bus.emit('wake', { why });
  }

  // ---- Morte ----
  die(cause) {
    if (this.dead) return;
    this.dead = { cause, t: 0 };
    this.stats.deaths++;
    this.stand();
    if (this.sleeping) this.wake('morte');
    this.fish.stop(true);
    this.build.cancel(true);
    this.combat.unblock();
    this.combat.holding = null;
    this.combat.charging = false;
    if (this.busy) this.stopAct();
    this.player.anim.setPose('prone');
    const c = this.player.ctrl;
    c.lock = 0;
    c.dash = null;
    bus.emit('die', { cause });
  }
  // Volta ao último lugar seguro algumas horas depois
  revive() {
    const s = this.bed || this.spawn;
    this.dead = null;
    this.player.anim.setPose(null);
    this.free();
    this.surv.reset();
    Object.assign(this.surv, { hp: 45, food: 42, water: 42, rest: 60 });
    this.player.wet.set(0, 0, 0, 0);
    // Ao lado da cama; sem cama, de volta ao corredor do avião
    if (this.bed) this.goto(s.x + 1, s.z + 0.6, s.yaw || 0);
    else this.goto(s.x, s.z, s.yaw || 0, s.y);
    this.passHours(5);
    // Parte dos recursos soltos se perde
    this.inv.s.forEach((q, i) => {
      if (q && i >= HOT && ['recurso', 'material', 'comida'].includes(ITEMS[q.id].cat) && !ITEMS[q.id].key) {
        q.n = Math.ceil(q.n * 0.6);
      }
    });
    this.inv.changed();
    bus.emit('revive', {});
  }
  goto(x, z, yaw = 0, y) {
    const c = this.player.ctrl;
    this.vai = null;
    c.inCave = false;
    this.caves?.reset?.();
    c.teleport(x, (y ?? Math.max(this.world.heightAt(x, z), this.world.waterLevel(x, z) - 1.3)) + 0.03, z, yaw);
    c.swim = c.under = false;
    this.player.cam.yaw = yaw + Math.PI;
    this.player.cam.pitch = -0.12;
    this.player.cam.snap(c);
    this.player.anim.plant(c, true);
    this.sky.first = true;
    this.weather.region = null;
    this.pois?.sync(x, z);
  }
  passHours(n) {
    for (let i = 0; i < n * 4; i++) this.advance(0.25);
  }
  advance(h) {
    const t = this.time, d0 = t.day;
    t.total += h;
    t.day = Math.floor(t.total / 24) + 1;
    t.h = t.total % 24;
    t.night = t.h > NIGHT0 || t.h < NIGHT1;
    this.hz += h;
    if (this.hz > 0.5) {
      this.hz = 0;
      // A natureza conta em dias, não em horas
      const day = t.total / 24;
      this.trees.daily(day);
      this.mining.daily(day);
      this.veg.regrow(day, this.player.ctrl.pos, this.player.cam.yaw);
    }
    if (t.day !== d0) bus.emit('day', { day: t.day });
  }

  // ---- Eventos físicos que viram efeito ----
  wire() {
    this.on = (e, f) => bus.on(e, f);
    this.on('step', (s) => this.onStep(s));
    this.on('land', (e) => {
      const p = this.player.ctrl.pos;
      this.player.anim.land(e.v);
      if (e.surface !== 'water') for (let i = 0; i < Math.min(8, e.v); i++) if (e.v > 3.5) this.parts.dust(p.x + rnd(-0.35, 0.35), p.y + 0.05, p.z + rnd(-0.35, 0.35), this.soil(p.x, p.z), 0.7);
      if (e.v > 6) this.player.cam.shake(clamp((e.v - 5) / 12, 0.1, 1));
      if (e.v > 8.5 && !this.player.ctrl.swim) {
        const n = Math.pow(e.v - 8.5, 1.6) * 3 * e.factor;
        this.player.anim.hurt(clamp(n / 20, 0.5, 1.5), 0);
        this.surv.damage(n, 'queda');
      }
    });
    this.on('jump', () => {
      const s = this.surv;
      this.player.ctrl.jumpMul = 1;
      s.st = Math.max(0, s.st - COST.jump);
      s.lag = Math.max(s.lag, 0.8);
    });
    this.on('climb', (e) => {
      this.surv.spend(e.leve ? 2 : COST.climb, 0);
      if (this.busy) this.stopAct();
    });
    this.on('splash', (e) => this.parts.splash(e.x, e.y, e.z, clamp(e.v / 7, 0.3, 1.6)));
    this.on('swimStart', () => {
      if (this.busy && this.busy !== 'fish') this.stopAct();
      if (this.fish.state) this.fish.stop();
      this.combat.unblock();
      this.build.cancel();
    });
    this.on('hurt', () => {
      this.stand();
      if (this.sleeping) this.wake('dor');
      this.craft.cancel();
      this.hurtFx = 1;
    });
    this.phys.onSplash = (x, y, z, k, b) => {
      if (k < 0.004) return;
      this.parts.splash(x, y, z, clamp(k * 2, 0.15, 2));
      bus.emit('objSplash', { x, y, z, k });
    };
    this.phys.onImpact = (a, b, F) => {
      const d = a?.body ? a : b, o = d === a ? b : a;
      if (!d?.body || d.body.imp > this.t - 0.12) return;
      d.body.imp = this.t;
      const p = d.body.rb.translation();
      bus.emit('impact', { x: p.x, y: p.y, z: p.z, F, a: d.mat || d.type, b: o?.mat || o?.type || 'terrain', kind: d.type });
    };
    this.on('lightning', (e) => {
      this.weather.boltLight = null;
      if (e.d < 420) this.flash(e.x, this.world.heightAt(e.x, e.z) + 30, e.z, 90, [30, 34, 46], 0.25);
    });
  }
  onStep(s) {
    const su = s.surface, W = this.weather, pr = this.prints, w = this.world, wl = this.waterY(s.x, s.z);
    if (s.depth > 0.05 && wl > s.y) {
      this.parts.splash(s.x, wl, s.z, clamp(0.08 + s.v * 0.05, 0.08, 0.42));
      return;
    }
    const m = MARK[su], cave = this.player.ctrl.inCave;
    if (m && !cave) {
      const lv = w.waterLevel(s.x, s.z), near = su === 'sand' && lv > -1e5 && s.y - Math.max(lv, 0) < 0.9, shore = su === 'sand' && s.y < 1.1, wet = su === 'mud' ? 1 : Math.max(W.wetness, near || shore ? 0.8 : 0), d = m[0] + m[1] * wet;
      if (d > 0.07) pr.stamp(s.x, s.z, s.yaw, PRINT.BOOT, 0.155, Math.min(1, d * (s.low ? 0.8 : 1)), wet, s.side > 0 ? 1 : -1);
    }
    if (s.v > 3 && W.wetness < 0.4 && ['sand', 'dirt', 'ash', 'snow', 'gravel'].includes(su)) {
      const c = this.soil(s.x, s.z);
      for (let i = 0; i < (s.v > 5 ? 3 : 1); i++) this.parts.dust(s.x, s.y + 0.04, s.z, c, 0.5 + s.v * 0.06);
    }
    if (W.wetness > 0.55 && !cave && s.v > 2 && su !== 'snow' && su !== 'ice') this.parts.splash(s.x, s.y + 0.02, s.z, 0.05);
    if (s.v > 0.3) this.stats.walked += s.v > 3 ? 1.2 : 0.75;
  }

  // ---- Entrada → intenção ----
  control(dt) {
    const I = this.input, c = this.player.ctrl, cam = this.player.cam, P = I.press, H = I.held;
    I.poll(dt);
    const free = !this.cine && !this.dead && !this.menu && !this.sleeping;
    c.wish.m = 0;
    c.wish.y = 0;
    c.sprint = false;
    c.jumpHeld = false;
    if (!free) {
      this.run = false;
      this.veic.solta();
      if (this.combat.holding !== null || this.combat.charging) {
        this.combat.holding = null;
        this.combat.charging = false;
        if (this.busy === 'charge') this.stopAct();
      }
      if (this.combat.blocking) this.combat.unblock();
      this.bow.desiste();
      this.equip.holdAtk = false;
      if (!this.cine && !this.menu) cam.look(I.look.x, I.look.y);
      return;
    }
    cam.look(I.look.x, I.look.y);
    // Trabalho iniciado fora da tela de criação: andar interrompe
    if (this.craft.busy && Math.hypot(I.move.x, I.move.y) > 0.4) this.craft.cancel();
    I.obra = !!this.build.mode?.casa;
    // Na obra, a roda do mouse sobe e desce a peça solta
    if (I.zoomD && !(!I.lastTouch && (I.obra ? this.build.casa.ergue(-Math.sign(I.zoomD)) : this.build.mode?.alto && this.alto.altura(-Math.sign(I.zoomD) * 0.3)))) cam.zoom = clamp(cam.zoom + I.zoomD * 0.35, 1.7, 6);
    if (P.view) {
      cam.first = !cam.first;
      cam.pitch = clamp(cam.pitch, -1.2, 1.1);
      bus.emit('view', { first: cam.first });
    }
    // Relógio: levanta o braço; com ele à frente, o botão de golpe troca a página
    const rel = this.player.watch;
    if (P.watch) rel.toggle();
    else if (rel.on && (P.watchPage || P.attack)) {
      rel.modo();
      P.attack = false;
    } else if (rel.on && (P.jump || P.dodge || P.interact || P.use || P.block || P.view || c.swim)) rel.baixa();
    if (this.veic.dono) return this.veic.controla(I, dt);
    if (this.veic.mao) return this.veic.leva.controla(I, dt);
    if (c.trepa) return this.trepa.controla(I);
    const mx = I.move.x, my = I.move.y, m = Math.hypot(mx, my);
    if (this.sitting && (m > 0.4 || P.jump || P.interact)) {
      this.stand();
      return;
    }
    if (m > 0.02 && !this.sitting) {
      const s = Math.sin(cam.yaw), k = Math.cos(cam.yaw), x = -s * my + k * mx, z = -k * my - s * mx, l = Math.hypot(x, z) || 1;
      c.wish.x = x / l;
      c.wish.z = z / l;
      c.wish.m = Math.min(1, m);
      c.wish.y = Math.sin(cam.pitch) * (my > 0 ? 1 : -1);
    }
    if (this.vai) this.anda(dt, m > 0.3 || P.jump || P.attack || P.dodge || P.block || P.use || P.interact);
    // Corrida: segura no teclado, alterna no toque
    if (I.lastTouch) {
      if (P.sprint) this.run = !this.run;
      if (m < 0.35 || this.surv.tired) this.run = false;
    } else this.run = !!H.sprint;
    c.sprint = this.run && m > 0.45 && my > -0.35 && !this.surv.tired && !c.low && this.busy !== 'block' && this.busy !== 'charge' && this.player.wadeOk !== false;
    // Agachar em terra alterna; na água mergulha enquanto pressionado
    if (c.swim) c.crouch = !!H.crouch;
    else {
      if (this.wasSwim) c.crouch = false;
      if (P.crouch) c.crouch = !c.crouch;
      if (c.sprint) c.crouch = false;
    }
    this.wasSwim = c.swim;
    c.jumpHeld = !!H.jump;
    if (P.jump && (!this.build.mode || this.build.mode.casa)) {
      if (this.busy === 'block' || this.busy === 'charge') this.stopAct();
      if (this.surv.st < COST.jump * 0.6 && !c.swim) {
        c.jumpMul = 0.72;
        bus.emit('noStamina', {});
      }
      c.jumpBuf = 0.16;
    }
    if (this.build.mode?.casa) return this.build.casa.controla(P, H, dt);
    for (let i = 0; i < HOT; i++) if (P['slot' + i]) this.select(i);
    if (P.slotNext || P.slotPrev) this.select((Math.max(0, this.inv.sel) + (P.slotNext ? 1 : HOT - 1)) % HOT);
    if (P.dodge) this.combat.dodge();

    // Modo construção troca o sentido dos botões
    if (this.build.mode) {
      const alto = this.build.mode.alto;
      if (alto) this.alto.ajusta(P, H, dt);
      if (P.rotate) this.build.rotate(1);
      if (P.attack || P.interact) this.build.confirm();
      if ((P.block || P.build) && !(alto && this.alto.volta())) this.build.cancel();
      return;
    }
    if (P.interact) {
      if (this.fish.state) this.fish.primary();
      else if (!this.inter.press('cur')) this.combo = 0;
    } else if (H.interact) this.inter.keep();
    else this.inter.seq = false;
    if (P.use) this.inter.alt ? this.inter.press('alt') : this.equip.use();
    if (P.drop) this.dropHeld();
    if (P.attack && !this.sitting) this.equip.attack();
    else if (H.attack && !this.sitting) this.equip.keep();
    this.equip.holdAtk = !!H.attack;
    if (P.block && this.fish.state) this.fish.stop();
    else if (!!H.block !== this.combat.blocking) this.combat.block(!!H.block);
    this.combat.update(dt, !!H.attack);
    this.bow.update(dt, !!H.attack);
    if (this.vai?.faz) return; // o gesto decide para onde o corpo olha
    if (cam.first && !this.busy && !c.climb && !c.trepa && !this.sitting) c.face = c.swim && m < 0.1 ? null : cam.yaw + Math.PI;
    else if (!cam.first && !this.busy && !this.sitting && c.face !== null) c.face = null;
  }
  select(i) {
    const v = this.inv;
    if (this.fish.state) this.fish.stop();
    if (this.busy && this.busy !== 'block' && this.busy !== 'charge') return;
    if (this.busy) this.stopAct();
    v.sel = v.sel === i ? -1 : i;
    v.changed();
    bus.emit('select', { i: v.sel });
  }
  // Leva à mão um item de qualquer lugar da mochila; o que está fora dos atalhos troca de lugar com um deles
  wield(i) {
    const v = this.inv;
    let j = i;
    if (i >= HOT) {
      j = v.s.findIndex((s, k) => !s && k < HOT);
      if (j < 0) j = Math.max(0, v.sel);
      v.move(i, j);
    }
    if (v.sel !== j) this.select(j);
    return j;
  }
  dropHeld() {
    const s = this.inv.held;
    if (!s || this.busy) return;
    const i = this.inv.sel, { n, ...x } = s;
    this.act('throw', { hit: () => {
      if (this.inv.s[i] !== s) return;
      const o = this.inv.removeAt(i, 1);
      if (o) this.drops.toss(o.id, 1, x);
    } });
  }

  // ---- Perigos do terreno ----
  hotLake(p) {
    for (const l of this.world.meta.lakes) if (l.hot && Math.hypot(l.x - p.x, l.z - p.z) < l.r) return (l.pool ??= { x: l.x, z: l.z, y: l.level, r: l.r, warm: 1, heal: 0 });
    return null;
  }
  hazards(dt) {
    const c = this.player.ctrl, p = c.pos;
    this.hzT = (this.hzT || 0) - dt;
    if (this.hzT <= 0) {
      this.hzT = 0.3;
      let d = 1e9;
      if (!c.inCave) for (const q of this.water.lavaPts) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) - 6);
      for (const l of this.lights.extra) if (l.lava) d = Math.min(d, Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) - 1.5);
      const L = c.inCave && this.caves.lavaAt(p.x, p.z);
      if (L) d = Math.min(d, Math.hypot(Math.max(0, L.d - L.r), p.y - L.y) + 2);
      this.lavaHeat = 34 * clamp(1 - Math.max(0, d) / 16) ** 1.5;
      this.surv.shelter = c.inCave || this.build.covered(p.x, p.y + 0.8, p.z);
      this.seco = c.inCave ? 0 : this.build.casa.seco(p);
      this.surv.shade = this.shadeAt(p);
      this.build.refreshCover();
      this.indoorT = c.inCave ? 0 : this.build.roofAt(p.x, p.y + 0.8, p.z)?.dark || 0;
    }
    // Poço violeta, águas do santuário e lagos termais: corpo dentro d'água aquece ou cicatriza
    const q = c.inCave ? this.caves.cur?.pool : this.pois?.poolOver(p.x, p.z) || this.hotLake(p);
    this.bath = q && !q.ice && Math.hypot(q.x - p.x, q.z - p.z) < q.r && p.y < q.y - 0.15 && p.y > q.y - 3 ? q : null;
    if (this.bath?.heal && !this.dead) this.surv.soak(dt);
    const La = c.inCave ? this.caves.lavaAt(p.x, p.z) : null, lv = c.inCave ? (La && La.d < La.r + 0.4 ? La.y : -Infinity) : this.world.lavaLevel(p.x, p.z);
    if (lv > -900 && p.y < lv + 0.35 && !this.dead) {
      this.surv.tick('lava', dt, 0.35, () => {
        this.surv.damage(16, 'lava');
        this.parts.burst(10, p.x, p.y + 0.2, p.z, 0.4, 1, 2.4, FX.ember);
      });
    }
  }

  // Até onde a ilha aparece inteira: árvores, plantas, construções e bichos
  setReach(k) {
    this.reach = k;
    this.veg.setReach(k);
  }

  // Meio subaquático, reflexo planar e exposição
  optics(dt) {
    const e = this.camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], c = this.player.ctrl, l = this.waterY(x, z), un = y < l - 0.005, V = U.uUnder.value;
    const sea = !c.inCave && this.world.isSea(x, z), A = U.uAmb.value[2], S = U.uSunCol.value, k = 0.75 + S.x * U.uSunDir.value.y * 0.10;
    V.x = un ? 1 : 0;
    if (un) {
      V.y = sea ? 1 : 2.1;
      V.z = l;
      const e4 = this.caves.eye, a = (A.x + A.y + A.z) / 3 * e4[3] + (e4[0] + e4[1] + e4[2]) / 3;
      U.uUnderCol.value.set(...(sea ? [0.020, 0.235, 0.290] : [0.045, 0.185, 0.125])).multiplyScalar(k * a * 1.25);
    }
    if (un !== this.camUnder) {
      this.camUnder = un;
      bus.emit('camUnder', { on: un });
    }
    if (this.voo) this.eng.reflOn = 0;
    else if (this.eng.rq >= 1) this.reflect(dt, x, y, z);
    // Cavernas: a luz assada já escurece a cena; a pupila abre conforme o que sobra dela
    const ck = this.caves.k, lum = this.caves.lum;
    // Sob a copa fechada chega luz rebatida pelas folhas
    const cf = (this.canopy = damp(this.canopy || 0, c.inCave ? 0 : clamp(this.world.forestAt(c.pos.x, c.pos.z) * 1.25), 0.8, dt));
    // Dentro de construções a luz do céu quase não entra
    const ind = (this.indoor = damp(this.indoor || 0, this.indoorT || 0, 2.6, dt));
    U.uAmbK.value = lerp(1, 1.7, cf) * lerp(1, 0.42, ind);
    const P = this.eng.post, want = lerp(this.sky.exposure, clamp(0.98 * (lum + 0.012) ** -0.36, 1, 3.8), ck) * lerp(1, 1.2, cf) * lerp(1, 1.35, ind) * (un ? 1.15 : 1);
    P.tint.set(1 + 0.03 * cf, 1 + 0.015 * cf, 1 - 0.10 * cf);
    // Perto do fogo a pupila fecha: a chama ilumina em volta e o resto da noite escurece
    const le = this.lights.at(x, y, z), lc = Math.max(le, this.lights.at(c.pos.x, c.pos.y + 0.15, c.pos.z) * 1.4);
    const see = want / (1 + Math.min(10, lerp(lc, le, ck)) * 0.024 * want);
    P.exposure = damp(P.exposure || see, see, 1.6, dt);
    P.uFin.uNt.value = lerp(this.sky.night, 0.75 * smoothstep(0.16, 0.01, lum), ck);
    const s = this.surv, fx = P.fx;
    this.hurtFx = Math.max(0, (this.hurtFx || 0) - dt * 1.8);
    const low = clamp(1 - s.hp / 30) * (0.55 + 0.25 * Math.sin(this.t * 5));
    fx.x = damp(fx.x, this.cine ? 0 : this.dead ? 0.9 : Math.max(this.hurtFx * 0.75, low), 9, dt);
    fx.y = damp(fx.y, this.cine ? 0 : clamp((-s.body - 25) / 70), 2, dt);
    fx.z = damp(fx.z, this.cine ? 0 : Math.max(clamp((s.body - 35) / 70), clamp(this.lavaHeat / 40) * 0.6), 2, dt);
    // Profundidade de campo: menus, cenas, pesca e mira
    const D = P.dof, F = this.focusPull;
    if (F) D.set(damp(D.x, F.k, 5, dt), damp(D.y, F.d, 6, dt), F.r, F.near || 0);
    else {
      const t = this.menu ? 1 : this.sitting ? 0.55 : this.combat.charging || this.bow.on || this.fish.state ? 0.35 : BUDGET.dof;
      D.x = damp(D.x, P.q ? t : this.menu ? 1 : 0, 5, dt);
      if (D.x < 0.004 && !t) D.x = 0;
      D.y = damp(D.y, this.menu ? 1.6 : Math.max(2.5, this.player.cam.dist + 1.5), 5, dt);
      D.z = damp(D.z, this.menu ? 3 : 70, 5, dt);
      D.w = 0;
    }
    this.lens?.(P, dt); // cena com lente própria
  }
  reflect(dt, x, y, z) {
    this.rfT = (this.rfT || 0) - dt;
    if (this.rfT <= 0) {
      this.rfT = 0.12;
      const e = this.camera.matrixWorld.elements, fx = -e[8], fz = -e[10], n = Math.hypot(fx, fz) || 1;
      let g = null;
      if (!this.player.ctrl.inCave) {
        for (const d of [1, 4, 9, 18, 34, 60, 110]) {
          for (const s of [0, -0.45, 0.45]) {
            const X = x + (fx / n) * d - (fz / n) * d * s, Z = z + (fz / n) * d + (fx / n) * d * s, l = this.world.waterLevel(X, Z);
            if (l > -900 && l > this.world.heightAt(X, Z) && y > l + 0.06 && y < l + 90) {
              g = { y: l, k: 1 };
              break;
            }
          }
          if (g) break;
        }
        // Chão encharcado espelha perto do jogador
        const w = this.weather.wetness;
        if (!g && w > 0.4) g = { y: this.world.heightAt(x + (fx / n) * 3.5, z + (fz / n) * 3.5) + 0.01, k: smoothstep(0.4, 0.8, w), soft: 1 };
      } else for (const d of [1, 4, 8, 14, 22]) {
        // Poço violeta, lago congelado e o mar da gruta também espelham a rocha
        const l = this.caves.mirrorAt(x + (fx / n) * d, z + (fz / n) * d);
        if (l !== null && y > l + 0.06) {
          g = { y: l, k: 1 };
          break;
        }
      }
      this.rf = g;
    }
    const E = this.eng, g = this.rf;
    if (!g) E.reflOn = Math.max(0, E.reflOn - dt * 3);
    else if (Math.abs(g.y - E.reflY) < (g.soft ? 0.12 : 0.03) || E.reflOn < 0.04) {
      E.reflY = g.y;
      E.reflOn = damp(E.reflOn, g.k, 4, dt);
    } else E.reflOn = Math.max(0, E.reflOn - dt * 5);
  }

  // Quanto do sol não chega ao corpo: relevo, parede, rocha ou copa no caminho (0 em pleno sol, 1 na sombra)
  shadeAt(p) {
    const d = this.sky.sun, x = p.x, y = p.y + 1.2, z = p.z;
    if (this.surv.shelter || d.y < 0.04) return 1;
    for (let k = 12; k < 420; k *= 1.35) if (this.world.heightAt(x + d.x * k, z + d.z * k) > y + d.y * k) return 1;
    if (this.phys.cast(x, y, z, d.x, d.y, d.z, 45, GROUP.Q_SUN)) return 1;
    return this.veg.canopy(x, y, z, d, (t) => this.trees.heroes.has(t));
  }

  // Cena do voo. A ilha inteira sai de cena enquanto a câmera só vê céu e mar: nada dela é desenhado nem calculado
  voar(k) {
    if (this.voo === k) return;
    const s = this.scene, w = this.water;
    this.voo = k;
    if (k === 1) {
      const fica = new Set([this.sky.mesh, w.group, this.parts.mesh]);
      this.guardada = s.children.filter((o) => !fica.has(o) && !o.userData.cena);
      s.remove(...this.guardada);
    } else if (this.guardada) {
      s.add(...this.guardada);
      this.guardada = null;
      this.veg.stamp = -1;
    }
    w.sozinho(k === 1);
  }

  // ---- Quadro ----
  update(dt) {
    this.t += dt;
    U.uTime.value += dt;
    this.control(dt);
    if (this.voo) {
      const p = this.player.ctrl.pos;
      this.advance(0);
      this.weather.update(dt, 0, p, { h: this.time.h, night: this.sky.night || 0 }, { cave: undefined });
      this.player.camera(dt);
      return this.ambient(dt);
    }
    // Relógio: noites um pouco mais curtas; sentado o tempo corre
    let hours = (dt * 24) / (this.dayMin * 60) * (this.time.night ? 1.4 : 1);
    if (this.cine) hours = 0;
    let secs = dt;
    if (this.sitting) {
      hours *= 7;
      secs *= 4;
    }
    const S = this.sleeping;
    if (S) {
      S.T += dt;
      hours = 0;
      if (S.T > 1.3) {
        hours = Math.min(S.left, dt * 2.6);
        S.left -= hours;
        secs = hours * 75;
        if (S.left <= 0) {
          this.wake('manhã');
          bus.emit('slept', { h: S.tot });
        }
      }
    }
    this.advance(hours);
    const T = this.time, P = this.player, c = P.ctrl, W = this.weather;
    W.update(S && hours ? Math.max(dt, 0.4) : dt, hours, c.pos, { h: T.h, night: this.sky.night || 0 }, { cave: c.inCave ? this.caves.temp : undefined });

    // Física e personagem
    if (this.surv.tired && c.sprint) c.sprint = false;
    const over = this.inv.weight() / this.inv.cap;
    c.mul = (over > 0.85 ? lerp(1, 0.82, clamp((over - 0.85) / 0.15)) : 1) * (this.surv.sick > 0 ? 0.9 : 1) * (this.surv.body < -60 ? 0.88 : 1) * (this.surv.tired ? 0.86 : 1) * this.veic.leva.passo;
    this.caves.update(dt);
    this.phys.stream(c.pos.x, c.pos.z);
    this.phys.step(dt);
    this.veic.frame(dt);
    const s = this.surv;
    P.effort = damp(P.effort, clamp((c.speed - 3) / 3.2) * 0.8 + (this.busy === 'work' ? 0.5 : 0) + clamp(1 - s.st / 45) * 0.55, 0.9, dt);
    P.frame(dt, this.phys.alpha, { rain: s.shelter ? 0 : W.rain, dry: 0.008 + this.build.heatAt(c.pos) * 0.05 + (this.sky.day || 0) * 0.006 * clamp((W.temp - 12) / 18) });
    if (this.dead) this.dead.t += dt;
    P.camera(dt, { aim: this.combat.charging || this.combat.blocking || this.bow.on, build: !!this.build.mode, veic: this.veic.camera });

    // Sistemas
    this.equip.update(dt);
    this.fogo.update(dt);
    this.fish.update(dt);
    this.fishes.update(dt);
    this.farm.update(dt, hours);
    this.cava.update(dt, hours);
    this.trees.update(dt);
    this.mining.update(dt);
    this.drops.update(dt);
    this.bow.tick(dt);
    this.grab.update(dt);
    this.craft.update(dt);
    this.build.update(dt, hours, secs);
    this.alto.update(dt);
    this.wild?.update(dt, hours);
    this.pois?.update(dt, hours);
    this.birutas.update(dt);
    this.story?.update(dt);
    this.hazards(dt);
    this.surv.update(dt, hours);
    this.inter.update(dt);

    this.ambient(dt);
  }
  // Tudo que é visual e independe da simulação do jogador
  ambient(dt) {
    const c = this.player.ctrl, W = this.weather, T = this.time, cam = this.camera, e = cam.matrixWorld.elements;
    if (!this.lite) {
      // O clarão soma na luz ambiente: ela é refeita a cada quadro dele e mais uma vez quando ele acaba
      if (W.flash > 0.01 || this.lit) this.sky.ambT = 0;
      this.lit = W.flash > 0.01;
      this.sky.update(dt, T.h, T.day, W.sky);
      W.applyFlash(this.sky.exposure);
      this.sky.glow(W);
    }
    if (!this.lite && this.voo !== 1) {
      this.zones.update(c.pos.x, c.pos.z);
      this.veg.update(cam, dt);
      this.grass.update(cam);
      if (c.grounded && !c.inCave) this.trample.press(c.view.x, c.view.z, 0.46, 1, c.vel.x, c.vel.z);
      this.trample.update(dt, c.view.x, c.view.z);
      // Vento, chuva e neve apagam pegadas em ritmos diferentes
      this.prints.update(dt, c.view.x, c.view.z, 150 / (0.6 + W.wind * 1.5 + W.rain * 3 + W.snow * 3));
    } else if (this.lite) this.sky.setTime(T.h, T.day, W.sky);
    for (let i = this.flashes.length - 1; i >= 0; i--) if ((this.flashes[i].t -= dt) <= 0) this.flashes.splice(i, 1);
    if (!this.voo) this.amb.update(dt);
    const dry = c.inCave ? (this.caves.sees ? 0 : 60) : this.surv.shelter ? Math.max(2, this.seco || 2.6) : 0;
    if (!this.voo) this.precip.update(dt, W, dry, this.parts, c.pos, this.world);
    if (!this.voo) this.eruption?.update(dt);
    this.parts.update(this.eng.post.exposure);
    this.flames.flush();
    this.lights.update(dt, { x: e[12], y: e[13], z: e[14] });
    this.optics(dt);
  }
  render(dt) {
    this.eng.render(dt, this.focus || this.player.ctrl.view);
  }
}
