// Barramento de eventos: liga jogabilidade, animação, efeitos e áudio sem dependência direta entre módulos.
export class Bus {
  constructor() {
    this.m = new Map();
  }
  on(type, fn) {
    if (!this.m.has(type)) this.m.set(type, []);
    this.m.get(type).push(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    const l = this.m.get(type);
    if (l) this.m.set(type, l.filter((f) => f !== fn));
  }
  emit(type, data) {
    const l = this.m.get(type);
    if (l) for (const f of l) f(data);
  }
}
export const bus = new Bus();
