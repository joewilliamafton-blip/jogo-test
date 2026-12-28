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
    // Muda a hora do dia sem pular os sistemas que dependem dela
    hora(h) {
      g.time.total = Math.floor(g.time.total / 24) * 24 + h;
      g.advance(0);
      g.sky.first = true;
    },
    // Acha perto de (x0, z0) um terreno seco, plano e sem nada em volta num raio r
    plano(x0 = -600, z0 = 215, r = 7, max = 260) {
      const w = g.world, v = g.veg, h = (x, z) => w.heightAt(x, z), sites = Object.values(w.meta.sites);
      for (let d = 0; d < max; d += 5) for (let a = 0; a < 6.28; a += d ? 5 / d : 7) {
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d, y = h(x, z);
        if (y < 2 || w.waterLevel(x, z) > y - 1 || sites.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 4)) continue;
        let ok = true;
        for (let b = 0; b < 6.28 && ok; b += 0.5) for (const q of [0.35, 0.7, 1]) if (Math.abs(h(x + Math.cos(b) * r * q, z + Math.sin(b) * r * q) - y) > 0.075 * r * q + 0.05) ok = false;
        if (!ok) continue;
        v.treesNear(x, z, r + 2, () => (ok = false));
        v.rocksNear(x, z, r + 2, () => (ok = false));
        v.plantsNear(x, z, r, (p) => __PL(p.k).r && !p.gone && (ok = false));
        if (ok) return { x, z, y };
      }
      return null;
    },
    // Caixa sólida de teste: centro da base, meias medidas e inclinação em torno do eixo x
    bloco(id, x, y, z, hx, hy, hz, rx = 0) {
      g.phys.addStatic(id, x, z, Math.hypot(hx, hz) + 1, (ph) => ph.collider(__RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y + hy, z).setRotation({ x: Math.sin(rx / 2), y: 0, z: 0, w: Math.cos(rx / 2) }), { type: 'teste', surface: 'rock' }));
      g.phys.refresh();
      this.run(2);
    },
    // Traz um animal da espécie (com o grupo) para perto do jogador e deixa só ele ativo
    traz(sp, d, ang, o = {}) {
      const W = g.wild, p = g.player.ctrl.pos;
      for (const a of W.active) a.leave();
      W.active.length = 0;
      const todos = (this.todos ??= W.list), a = todos.find((q) => q.sp === sp && q.lead && q.deadAt === null && (!o.macho || q.male)), G = a.grp, x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
      G.x = x;
      G.z = z;
      G.l.forEach((m, i) => {
        m.x = x + (i ? Math.cos(i * 2.1) * 4 : 0);
        m.z = z + (i ? Math.sin(i * 2.1) * 4 : 0);
        m.hp = m.maxHp;
        m.deadAt = null;
        m.aw = 0;
      });
      W.list = o.sozinho ? [a] : G.l;
      W.scan = 0;
      this.run(1);
      return a;
    },
    // Roda n quadros anotando as mudanças de estado de um animal
    estados(a, n, fim) {
      const L = [];
      for (let i = 0; i < n && !fim?.(a); i++) {
        this.run(1);
        if (L.at(-1) !== a.st) L.push(a.st);
      }
      return L;
    },
    alt() {
      const p = g.player.ctrl.pos;
      return p.y - g.world.heightAt(p.x, p.z);
    },
    // Primeiro objetivo em aberto, recalculado na hora
    meta() {
      g.story.gT = 0;
      return g.story.goals().find((q) => !q.done);
    },
    // Procura um lugar firme ao redor de um ponto, vai até lá e devolve a ação oferecida naquele ponto
    ir(s, d = [0.9, 1.3], a0 = 0) {
      const c = g.player.ctrl.pos;
      for (const r of d) for (let a = a0; a < a0 + 6.28; a += 0.4) {
        const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, f = g.phys.floor(x, s.y + 0.9, z, 3.5);
        if (!f || s.y - f.y > 2.4 || f.y - s.y > 0.6) continue;
        this.at(x, z, 0, f.y);
        if (Math.hypot(c.x - x, c.z - z) > 0.4 || Math.abs(c.y - f.y) > 0.5) continue;
        this.face(s.x, s.z);
        this.run(12);
        const t = [g.inter.cur, g.inter.alt].find((b) => b && Math.hypot(b.x - s.x, b.z - s.z) < 0.06 && Math.abs(b.y - s.y) < 1);
        if (t) return t;
      }
      return null;
    },
    faz(t, max = 300) {
      if (!t) return null;
      this.tap(t === g.inter.cur ? 'interact' : 'use');
      this.until(() => !g.busy, max);
      this.run(6);
      return t.text;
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
    // Grava em memória T segundos do som do jogo, exatamente como sairia no aparelho
    async fita(T, cada, o = {}) {
      const A = g.audio, sr = 48000, C = new OfflineAudioContext(2, Math.round(T * sr), sr), was = [A.ctx, A.N], N = 10, seen = [];
      for (const l of A.loops) if (l.src) l.end();
      const limpa = () => {
        for (const p of A.music.run) for (const b of p.S || []) b.use--;
        Object.assign(A, { voices: [], cw: undefined, lw: undefined, mc: undefined, sw: 0, wired: false, room: null, imp: null, dry: 0 });
        Object.assign(A.music, { run: [], dg: null, k: 0 });
        for (const l of A.loops) (l.src = null), (l.w = {});
      };
      limpa();
      A.ctx = C;
      A.N = __SOM.graph(C);
      A.tape = true;
      A.volumes(true);
      for (const b of o.mudo || []) A.N[b].disconnect();
      const pronto = async () => {
        for (let i = 0; i < 400 && A.bank.live; i++) await new Promise((r) => setTimeout(r, 2));
        await new Promise((r) => setTimeout(r, 0));
      };
      const passo = async (k) => {
        const n = o.quadros ?? 6;
        if (n) H.run(n, 1 / (N * n));
        cada?.(k / N, A);
        A.tick(1 / N);
        await pronto();
        if (k === 0) A.tick(0), await pronto();
        seen.push(A.voices.length);
      };
      for (let k = 1; k < T * N - 1; k++) C.suspend(k / N).then(async () => {
        try {
          await passo(k);
        } catch (e) {
          console.error('fita: ' + (e.stack || e));
        }
        C.resume();
      });
      await passo(0);
      const B = await C.startRendering();
      for (const e of A.bank.cache.values()) e.use = 0;
      limpa();
      A.tape = false;
      [A.ctx, A.N] = was;
      return { L: B.getChannelData(0), R: B.getChannelData(1), sr, vozes: Math.max(...seen) };
    },
    // Volume percebido (LUFS com janelas de 0,4 s), pico e correlação entre os lados
    mede({ L, R, sr }, a = 0, b = 1e9) {
      const i0 = Math.floor(a * sr), i1 = Math.min(L.length, Math.floor(b * sr)), n = i1 - i0, P = new Float64Array(n);
      let pk = 0, lr = 0, ll = 1e-12, rr = 1e-12, nan = 0;
      for (const X of [L, R]) {
        const F = [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]], z = [[0, 0, 0, 0], [0, 0, 0, 0]];
        for (let i = 0; i < n; i++) {
          let x = X[i0 + i];
          if (!Number.isFinite(x)) nan++, (x = 0);
          pk = Math.max(pk, Math.abs(x));
          F.forEach(([b0, b1, b2, a1, a2], k) => {
            const q = z[k], y = b0 * x + b1 * q[0] + b2 * q[1] - a1 * q[2] - a2 * q[3];
            q[1] = q[0];
            q[0] = x;
            q[3] = q[2];
            q[2] = y;
            x = y;
          });
          P[i] += x * x;
        }
      }
      for (let i = i0; i < i1; i++) (lr += L[i] * R[i]), (ll += L[i] ** 2), (rr += R[i] ** 2);
      const W = Math.floor(sr * 0.4), S = Math.floor(sr * 0.1), Z = [];
      for (let i = 0; i + W <= n; i += S) {
        let e = 0;
        for (let j = i; j < i + W; j++) e += P[j];
        Z.push(e / W);
      }
      const db = (e) => -0.691 + 10 * Math.log10(e + 1e-15), g1 = Z.filter((e) => db(e) > -70), m1 = g1.reduce((q, e) => q + e, 0) / (g1.length || 1), g2 = g1.filter((e) => db(e) > db(m1) - 10), m2 = g2.reduce((q, e) => q + e, 0) / (g2.length || 1), r1 = (v) => Math.round(v * 10) / 10;
      return { lufs: r1(db(m2)), max: r1(db(Math.max(1e-15, ...Z))), min: r1(db(Math.min(1, ...Z))), pico: r1(20 * Math.log10(pk + 1e-9)), corr: r1(lr / Math.sqrt(ll * rr)), lado: r1(10 * Math.log10(rr / ll)), nan };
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
