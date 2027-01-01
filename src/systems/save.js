// Salvamento: IndexedDB com cópia em localStorage, verificação de integridade e cópia anterior para recuperação.
import { bus } from '../utils/events.js';
import { clamp, num } from '../utils/math.js';

export const VERSION = 1, SLOTS = ['auto', 's1', 's2', 's3'];
const DB = 'ilha-sobrevivencia', LS = 'ilha-save-';
// Soma de verificação FNV-1a
const sum = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};
const req = (r) => new Promise((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

export class Saves {
  constructor() {
    this.meta = {};
    this.mem = new Map();
    this.kind = 'memoria';
  }
  async init() {
    try {
      const o = indexedDB.open(DB, 1);
      o.onupgradeneeded = () => o.result.createObjectStore('saves');
      // Há navegador que nunca responde. O prazo é longo porque um celular lento, ainda carregando o jogo, também demora
      this.db = await Promise.race([req(o), new Promise((_, no) => setTimeout(() => no(new Error('tempo')), 9000))]);
      this.kind = 'indexeddb';
    } catch {
      this.db = null;
    }
    try {
      localStorage.setItem(LS + 'teste', '1');
      localStorage.removeItem(LS + 'teste');
      this.ls = true;
      if (!this.db) this.kind = 'localstorage';
    } catch {
      this.ls = false;
    }
    await this.settle();
    for (const s of SLOTS) {
      const r = (await this.good(s)) || (await this.good(s + '.ant'));
      if (r) this.meta[s] = r.meta;
    }
  }
  // Tudo o que existe com esse nome, do mais novo para o mais velho. Se um dia o banco recusou a gravação, a cópia nova está no localStorage
  async raw(k) {
    const L = [];
    if (this.db) try {
      L.push(await req(this.db.transaction('saves').objectStore('saves').get(k)));
    } catch {}
    if (this.ls) try {
      L.push(JSON.parse(localStorage.getItem(LS + k) || 'null'));
    } catch {}
    if (!L.some(Boolean)) L.push(this.mem.get(k));
    return L.filter(Boolean).sort((a, b) => (b.meta?.when || 0) - (a.meta?.when || 0));
  }
  async good(k) {
    return (await this.raw(k)).find((r) => typeof r.json === 'string' && r.sum === sum(r.json) && r.v <= VERSION) || null;
  }
  async put(k, r) {
    let ok = false;
    this.mem.set(k, r);
    if (this.db) try {
      const t = this.db.transaction('saves', 'readwrite');
      t.objectStore('saves').put(r, k);
      await new Promise((y, n) => {
        t.oncomplete = y;
        t.onerror = t.onabort = () => n(t.error);
      });
      ok = true;
    } catch {}
    if (!ok && this.ls) try {
      localStorage.setItem(LS + k, JSON.stringify(r));
      ok = true;
    } catch {}
    return ok;
  }
  // O navegador destrói a página sem esperar o IndexedDB. Ao sair, uma cópia síncrona guarda o último instante
  rush(data, meta) {
    const json = JSON.stringify(data);
    if (this.ls) try {
      localStorage.setItem(LS + 'saida', JSON.stringify({ v: VERSION, json, sum: sum(json), meta }));
    } catch {}
  }
  // Na abertura seguinte ela vira o salvamento automático, se for mais nova do que ele
  async settle() {
    if (this.ls) try {
      const r = JSON.parse(localStorage.getItem(LS + 'saida') || 'null');
      if (!r) return;
      const old = await this.good('auto'), good = typeof r.json === 'string' && r.sum === sum(r.json) && r.v <= VERSION;
      if (good && !(old?.meta.when >= r.meta.when)) {
        if (old) await this.put('auto.ant', old);
        if (!(await this.put('auto', r))) return;
      }
      localStorage.removeItem(LS + 'saida');
    } catch {}
  }
  // Guarda a versão anterior antes de sobrescrever
  async write(slot, data, meta) {
    const json = JSON.stringify(data), old = await this.good(slot);
    if (old) await this.put(slot + '.ant', old);
    const ok = await this.put(slot, { v: VERSION, json, sum: sum(json), meta });
    this.meta[slot] = meta;
    if (ok && slot === 'auto' && this.ls) try {
      localStorage.removeItem(LS + 'saida');
    } catch {}
    return ok;
  }
  // Devolve { data, meta, rec } usando a cópia anterior se a principal estiver corrompida
  async read(slot) {
    for (const [k, rec] of [[slot, false], [slot + '.ant', true]]) {
      const r = await this.good(k);
      if (!r) continue;
      try {
        const data = JSON.parse(r.json);
        if (valid(data)) return { data, meta: r.meta, rec };
      } catch {}
    }
    return null;
  }
  async remove(slot) {
    delete this.meta[slot];
    for (const k of [slot, slot + '.ant']) {
      this.mem.delete(k);
      if (this.db) try {
        const t = this.db.transaction('saves', 'readwrite');
        t.objectStore('saves').delete(k);
        await new Promise((y) => (t.oncomplete = t.onerror = y));
      } catch {}
      if (this.ls) try {
        localStorage.removeItem(LS + k);
      } catch {}
    }
  }
  get last() {
    return Object.entries(this.meta).sort((a, b) => b[1].when - a[1].when)[0]?.[0] || null;
  }
}
export function valid(d) {
  return !!d && d.v === VERSION && !!d.p && ['x', 'y', 'z'].every((k) => Number.isFinite(d.p[k]) && Math.abs(d.p[k]) < 3000) && Number.isFinite(d.t) && Array.isArray(d.inv?.s);
}

const r2 = (v) => +(+v).toFixed(2);
export function collect(g) {
  // Quem está agarrado num tronco ou numa escada volta de onde começou a subir
  const c = g.player.ctrl, m = g.player.cam, o = g.trepa.salvo || c.pos;
  return {
    v: VERSION, p: { x: r2(o.x), y: r2(o.y), z: r2(o.z), yaw: r2(c.yaw), cy: r2(m.yaw), cp: r2(m.pitch), first: m.first ? 1 : 0, zoom: r2(m.zoom), cave: c.inCave ? 1 : 0, low: c.low ? 1 : 0 },
    t: +g.time.total.toFixed(4), s: g.surv.save(), inv: g.inv.save(), w: g.weather.save(), tr: g.trees.save(), mi: g.mining.save(), dr: g.drops.save(), fl: g.bow.save(), fa: g.farm.save(), cv: g.cava.save(), bu: g.build.save(), ve: g.veg.saveTaken(),
    ex: g.explore.save(), vc: g.veic.save(), st: g.story?.save(), wi: g.wild?.save?.(), po: g.pois?.save?.(), stats: g.stats, played: Math.round(g.played || 0), spawn: g.spawn, bed: g.bed || null,
  };
}
// Aplica um estado salvo; sem dados, zera tudo para um jogo novo. Devolve o nome das partes que não puderam ser lidas.
export function restore(g, d) {
  if (g.busy) g.stopAct();
  g.stand();
  g.sleeping = null;
  g.dead = null;
  g.fish.stop(true);
  g.build.cancel(true);
  g.veic.larga();
  g.trepa.larga();
  g.player.anim.setPose(null);
  g.free();
  const T = g.time, lost = [];
  // Cada parte carrega por si: uma estragada volta ao começo sem derrubar as outras
  const part = (nome, sys, v) => {
    if (!sys?.load) return;
    try {
      sys.load(v);
    } catch {
      lost.push(nome);
      sys.load(undefined);
    }
  };
  T.total = num(d?.t, 8.4, 0, 1e6);
  T.day = Math.floor(T.total / 24) + 1;
  T.h = T.total % 24;
  g.veg.day = T.total / 24;
  for (const k in g.stats) g.stats[k] = num(d?.stats?.[k], 0, 0);
  g.played = num(d?.played, 0, 0);
  g.bed = ['x', 'z'].every((k) => Number.isFinite(d?.bed?.[k])) ? d.bed : null;
  part('mapa', g.explore, d?.ex);
  part('história', g.story, d?.st);
  part('plantas colhidas', { load: (v) => g.veg.loadTaken(v) }, d?.ve);
  part('árvores', g.trees, d?.tr);
  part('pedras', g.mining, d?.mi);
  part('caixas da ilha', g.pois, d?.po);
  part('construções', g.build, d?.bu);
  part('veículos', g.veic, d?.vc);
  part('plantação', g.farm, d?.fa);
  part('buracos', g.cava, d?.cv);
  part('itens no chão', g.drops, d?.dr);
  part('flechas', g.bow, d?.fl);
  g.inv.clear();
  if (d?.inv) part('mochila', g.inv, d.inv);
  part('saúde', g.surv, d?.s);
  part('tempo', g.weather, d?.w || { kind: 'limpo', left: 6, wet: 0 });
  part('animais', g.wild, d?.wi);
  g.player.wet.set(0, 0, 0, 0);
  let p = d?.p || { ...g.spawn, cy: (g.spawn.yaw || 0) + Math.PI, cp: -0.1 };
  // Jogo de antes do avião em tamanho real: quem dormiu perto dos destroços acorda fora do casco, na areia
  const q = g.world.meta.sites.queda;
  if (d?.p && !Array.isArray(d.po?.q) && Math.hypot(p.x - q.x, p.z - q.z) < 50) {
    const f = g.pois.spot('queda', 'fora');
    if (f) p = { ...p, x: f.x, y: f.y, z: f.z, cave: 0, low: 0 };
  }
  // Quem salvou agachado num vão baixo volta agachado: em pé, ficaria preso na pedra
  g.player.ctrl.posture(!!p.low);
  g.run = false;
  g.goto(p.x, p.z, num(p.yaw), p.y);
  if (p.cave && g.caves) g.caves.enter?.(p);
  const m = g.player.cam;
  if (Number.isFinite(p.cy)) m.yaw = p.cy;
  if (Number.isFinite(p.cp)) m.pitch = clamp(p.cp, -1.4, 1.4);
  m.first = !!p.first;
  if (p.zoom > 0) m.zoom = clamp(p.zoom, 1.5, 8);
  m.snap(g.player.ctrl);
  g.equip.sel = -1;
  g.veic.continua();
  bus.emit('loaded', { fresh: !d });
  return lost;
}
