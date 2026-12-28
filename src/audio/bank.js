// Banco de sons: abre o pacote, decodifica sob demanda fora do quadro e guarda só o que cabe na memória.
import { Pack, embedded } from '../utils/pack.js';

export class Bank {
  constructor() {
    this.sons = null;
    this.cache = new Map(); // ordem de uso: o primeiro é o mais antigo
    this.bytes = 0;
    this.max = 44e6;
    this.off = {};
    this.live = 0; // decodificações em andamento
  }
  open() {
    if (this.sons) return;
    const p = new Pack(embedded('sounds')), m = p.meta('mp3');
    this.data = p.get('mp3');
    this.margin = m.margem;
    this.sons = m.sons;
  }
  // Decodificador na taxa em que o som foi guardado: ocupa metade da memória
  decoder(r, ctx) {
    if (!this.off[r]) {
      try {
        this.off[r] = new OfflineAudioContext(1, 1, r);
      } catch {
        this.off[r] = ctx;
      }
    }
    return this.off[r];
  }
  get(name, i, ctx) {
    const k = name + '/' + i;
    let e = this.cache.get(k);
    if (e) {
      this.cache.delete(k);
      this.cache.set(k, e);
      return e;
    }
    const S = this.sons[name], [off, len, dur, g] = S.v[i];
    e = { name, i, dur, g, buf: null, use: 0, m: S.loop ? this.margin : 0 };
    this.live++;
    e.wait = this.decoder(S.r, ctx).decodeAudioData(this.data.slice(off, off + len).buffer).then(
      (b) => {
        e.buf = b;
        this.bytes += b.length * 4;
        this.live--;
        this.trim();
        return e;
      },
      (x) => {
        this.live--;
        this.cache.delete(k);
        console.warn('Som não decodificado:', k, x?.message || x);
        return e;
      }
    );
    this.cache.set(k, e);
    return e;
  }
  // Solta os menos usados que não estão tocando
  trim() {
    if (this.bytes <= this.max) return;
    for (const [k, e] of this.cache) {
      if (!e.buf || e.use) continue;
      this.cache.delete(k);
      this.bytes -= e.buf.length * 4;
      if (this.bytes <= this.max) return;
    }
  }
}
