// Áreas sem grama nem plantas: canteiros, construções e pisos. Só as 16 mais próximas vão para o shader.
import { U } from '../render/uniforms.js';

export class ClearZones {
  constructor(veg) {
    this.veg = veg;
    this.m = new Map();
    this.x = 1e9;
    this.z = 0;
  }
  add(id, x, z, r, plants = true) {
    this.remove(id);
    this.m.set(id, { x, z, r, plants });
    if (plants) this.veg.clearZone(x, z, r + 0.25);
    this.x = 1e9;
  }
  remove(id) {
    const e = this.m.get(id);
    if (!e) return;
    if (e.plants) this.veg.clearZone(e.x, e.z, e.r + 0.25, false);
    this.m.delete(id);
    this.x = 1e9;
  }
  update(x, z) {
    if ((x - this.x) ** 2 + (z - this.z) ** 2 < 9) return;
    this.x = x;
    this.z = z;
    const l = [];
    for (const e of this.m.values()) {
      const d = Math.hypot(e.x - x, e.z - z) - e.r;
      if (d < 46) l.push([d, e]);
    }
    l.sort((a, b) => a[0] - b[0]);
    const n = Math.min(16, l.length);
    for (let i = 0; i < n; i++) U.uClr.value[i].set(l[i][1].x, l[i][1].z, l[i][1].r, 0);
    U.uClrN.value = n;
  }
}
