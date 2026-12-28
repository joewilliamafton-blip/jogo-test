// Salvamento: IndexedDB com cópia em localStorage, verificação de integridade e cópia anterior para recuperação.
import { bus } from '../utils/events.js';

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
      this.db = await Promise.race([req(o), new Promise((_, no) => setTimeout(() => no(new Error('tempo')), 2500))]);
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
    for (const s of SLOTS) {
      const r = (await this.good(s)) || (await this.good(s + '.ant'));
      if (r) this.meta[s] = r.meta;
    }
  }
  async raw(k) {
    let v = null;
    if (this.db) try {
      v = await req(this.db.transaction('saves').objectStore('saves').get(k));
    } catch {}
    if (!v && this.ls) try {
      v = JSON.parse(localStorage.getItem(LS + k) || 'null');
    } catch {}
    return v || this.mem.get(k) || null;
  }
  async good(k) {
    const r = await this.raw(k);
    if (!r || typeof r.json !== 'string' || r.sum !== sum(r.json) || !(r.v <= VERSION)) return null;
    return r;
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
  // Guarda a versão anterior antes de sobrescrever
  async write(slot, data, meta) {
    const json = JSON.stringify(data), old = await this.good(slot);
    if (old) await this.put(slot + '.ant', old);
    const ok = await this.put(slot, { v: VERSION, json, sum: sum(json), meta });
    this.meta[slot] = meta;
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
  const c = g.player.ctrl, m = g.player.cam;
  return {
    v: VERSION, p: { x: r2(c.pos.x), y: r2(c.pos.y), z: r2(c.pos.z), yaw: r2(c.yaw), cy: r2(m.yaw), cp: r2(m.pitch), first: m.first ? 1 : 0, zoom: r2(m.zoom), cave: c.inCave ? 1 : 0 },
    t: +g.time.total.toFixed(4), s: g.surv.save(), inv: g.inv.save(), w: g.weather.save(), tr: g.trees.save(), mi: g.mining.save(), dr: g.drops.save(), fa: g.farm.save(), bu: g.build.save(), ve: g.veg.saveTaken(),
    ex: g.explore.save(), st: g.story?.save(), wi: g.wild?.save?.(), po: g.pois?.save?.(), stats: g.stats, played: Math.round(g.played || 0), spawn: g.spawn, bed: g.bed || null,
  };
}
// Aplica um estado salvo; sem dados, zera tudo para um jogo novo
export function restore(g, d) {
  if (g.busy) g.stopAct();
  g.stand();
  g.sleeping = null;
  g.dead = null;
  g.fish.stop(true);
  g.build.cancel(true);
  g.player.anim.setPose(null);
  g.free();
  const T = g.time;
  T.total = d?.t ?? 8.4;
  T.day = Math.floor(T.total / 24) + 1;
  T.h = T.total % 24;
  g.veg.day = T.total / 24;
  for (const k in g.stats) g.stats[k] = Number.isFinite(d?.stats?.[k]) ? d.stats[k] : 0;
  g.played = d?.played || 0;
  g.bed = d?.bed || null;
  g.explore.load(d?.ex);
  g.story?.load(d?.st);
  g.veg.loadTaken(d?.ve);
  g.trees.load(d?.tr);
  g.mining.load(d?.mi);
  g.pois?.load?.(d?.po);
  g.build.load(d?.bu);
  g.farm.load(d?.fa);
  g.drops.load(d?.dr);
  g.inv.clear();
  if (d?.inv) g.inv.load(d.inv);
  g.surv.load(d?.s);
  g.weather.load(d?.w || { kind: 'limpo', left: 6, wet: 0 });
  g.wild?.load?.(d?.wi);
  g.player.wet.set(0, 0, 0, 0);
  const p = d?.p || { ...g.spawn, cy: (g.spawn.yaw || 0) + Math.PI, cp: -0.1 };
  g.goto(p.x, p.z, p.yaw || 0, p.y);
  if (p.cave && g.caves) g.caves.enter?.(p);
  const m = g.player.cam;
  if (Number.isFinite(p.cy)) m.yaw = p.cy;
  if (Number.isFinite(p.cp)) m.pitch = p.cp;
  m.first = !!p.first;
  if (p.zoom) m.zoom = p.zoom;
  m.snap(g.player.ctrl);
  g.equip.sel = -1;
  bus.emit('loaded', { fresh: !d });
}
