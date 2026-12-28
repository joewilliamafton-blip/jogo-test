// Ajudantes que rodam dentro da página durante os testes: andar, apertar botões, esperar e conferir.
export function kit() {
  const g = __game, bus = __bus;
  const H = (window.H = {
    g,
    U: __U,
    ev: [],
    res: [],
    // Confere uma condição e guarda o resultado com o valor medido
    ok(nome, cond, info) {
      this.res.push({ nome, ok: !!cond, info: info === undefined ? '' : typeof info === 'string' ? info : JSON.stringify(info) });
      return !!cond;
    },
    perto(nome, v, alvo, tol) {
      return this.ok(nome, Math.abs(v - alvo) <= tol, `${+(+v).toFixed(3)} (esperado ${alvo} ± ${tol})`);
    },
    // Avança a simulação sem desenhar
    run(n, dt = 1 / 60) {
      __run(n, dt, false);
    },
    draw(n = 2) {
      __run(n);
    },
    key(k, on) {
      g.input.keys[k] = on;
      if (on) g.input.down(k);
      else g.input.up(k);
    },
    tap(k) {
      g.input.tap(k);
      this.run(1);
    },
    at(x, z, yaw, y) {
      g.goto(x, z, yaw, y);
      this.run(20);
    },
    give(id, n = 1, sel = true) {
      const i = g.inv;
      i.add(id, n);
      if (sel) {
        const k = i.s.findIndex((s) => s && s.id === id);
        if (k >= 6) i.move(k, 0);
        i.sel = k >= 6 ? 0 : k;
        g.equip.sel = -1;
      }
      this.run(3);
    },
    until(f, max = 600, dt = 1 / 60) {
      let n = 0;
      while (!f() && n < max) {
        this.run(1, dt);
        n++;
      }
      return n;
    },
    // Agachar é um botão de liga e desliga em terra firme
    low(on) {
      if (g.player.ctrl.crouch !== !!on) this.tap('crouch');
      this.run(30);
    },
    face(x, z) {
      const p = g.player.ctrl.pos;
      g.player.cam.yaw = Math.atan2(-(x - p.x), -(z - p.z));
      g.player.ctrl.yaw = Math.atan2(x - p.x, z - p.z);
    },
    // Tira os eventos guardados; f = lista de nomes
    pop(f) {
      const l = this.ev.filter((e) => !f || f.includes(e[0]));
      this.ev.length = 0;
      return l;
    },
    // Anda por uma lista de pontos [x, z, altura?] usando os mesmos controles do jogador
    walk(site, pts, o = {}) {
      const s = site ? g.world.meta.sites[site] : { x: 0, z: 0, y: 0 }, p = g.player.ctrl.pos, r2 = (v) => +v.toFixed(2);
      const end = (r) => {
        this.key('up', 0);
        this.key('sprint', 0);
        this.run(2);
        return { ...r, em: [r2(p.x - s.x), r2(p.y - s.y), r2(p.z - s.z)] };
      };
      let n = 0;
      this.key('up', 1);
      if (o.sprint) this.key('sprint', 1);
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i], X = s.x + q[0], Z = s.z + q[1];
        let best = 1e9, stall = 0;
        while (Math.hypot(X - p.x, Z - p.z) > (o.tol || 0.3)) {
          g.player.cam.yaw = Math.atan2(-(X - p.x), -(Z - p.z));
          this.run(1);
          n++;
          const d = Math.hypot(X - p.x, Z - p.z);
          if (d < best - 0.02) {
            best = d;
            stall = 0;
          } else if (++stall > (o.stall || 60)) return end({ ok: false, parou: i, alvo: q, passos: n });
        }
        if (q[2] !== undefined && Math.abs(p.y - s.y - q[2]) > (o.ty || 0.6)) return end({ ok: false, altura: i, quer: q[2], passos: n });
        o.cada?.(i);
      }
      return end({ ok: true, passos: n });
    },
    // Aciona a interação cujo texto combina com re; devolve o alvo ou null
    use(re, max = 240) {
      this.run(12);
      const t = [g.inter.cur, g.inter.alt].find((a) => a && re.test(a.text));
      if (!t) return null;
      this.tap(t === g.inter.cur ? 'interact' : 'use');
      this.until(() => !g.busy, max);
      this.run(6);
      return t.text;
    },
  });
  const skip = new Set(['step', 'animalStep']);
  const emit = bus.emit.bind(bus);
  bus.emit = (k, d) => {
    if (!skip.has(k) && H.ev.length < 3000) {
      const e = {};
      if (d) for (const q in d) if (typeof d[q] !== 'object' && typeof d[q] !== 'function') e[q] = d[q];
      H.ev.push([k, e]);
    }
    H.on?.(k, d);
    return emit(k, d);
  };
  return true;
}
