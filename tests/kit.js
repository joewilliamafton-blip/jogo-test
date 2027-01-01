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
    // Caixa com todo tipo de material de obra
    enche(cx) {
      cx.inv.s.fill(null);
      [['tabua', 900], ['madeira', 900], ['corda', 120], ['folhas', 900], ['galho', 500], ['fibra', 500], ['bambu', 900], ['pedra', 900], ['lingote', 400], ['sucata', 400], ['galhoG', 200], ['barro', 900], ['adobe', 900], ['tijolo', 900], ['cristal', 900]].forEach(([id, n], i) => __I[id] && (cx.inv.s[i] = { id, n }));
    },
    // Ergue casas inteiras pelo modo rápido e confere peça por peça
    casas(L, t) {
      const H = this, B = g.build, C = B.casa, P = H.plano(300, 200, 12) || H.plano(-600, 215, 12);
      H.low();
      g.inv.s.fill(null);
      g.inv.add('martelo', 1);
      const cx = B.list.find((q) => q.k === 'caixa') || B.spawn('caixa', P.x + 9, g.world.heightAt(P.x + 9, P.z + 9), P.z + 9, 0, {}), soma = () => cx.inv.s.reduce((a, s) => a + (s?.n || 0), 0);
      for (const id of L) {
        H.enche(cx);
        H.at(P.x, P.z + 11, 0);
        g.player.cam.yaw = 0;
        g.player.cam.pitch = -0.12;
        cx.x = g.player.ctrl.pos.x + 2;
        cx.z = g.player.ctrl.pos.z + 1;
        const antes = soma();
        B.start(id, t);
        H.run(16);
        const m = B.mode;
        H.ok(`${id}: a prévia aceita o terreno`, m?.ok, m?.why);
        if (!m?.ok) {
          B.cancel();
          continue;
        }
        const n = m.L.length;
        B.confirm();
        H.until(() => C.bases.some((q) => q.obra), 200);
        const b = C.bases.find((q) => q.obra);
        H.until(() => !b.obra || !b.obra.anda, 2600);
        H.ok(`${id}: as ${n} peças subiram e nenhuma ficou solta`, !b.obra && b.L.size === n && [...b.L].every((p) => p.v < Infinity), [b.L.size, n, b.obra?.L.length]);
        H.ok(`${id}: gastou o material da caixa por perto`, soma() < antes);
        C.apaga(b);
        H.run(3);
      }
    },
    // Terreno plano com a mochila cheia de material de obra, em primeira pessoa
    canteiro(r = 9) {
      const P = this.plano(-600, 215, r);
      g.inv.s.fill(null);
      ['martelo', 'bambu', 'corda', 'tabua', 'madeira', 'galho', 'galhoG', 'folhas', 'fibra', 'pedra', 'lingote', 'sucata'].forEach((id, i) => (g.inv.s[i] = { id, n: id === 'martelo' ? 1 : 400, ...(id === 'martelo' ? { d: 200 } : {}) }));
      this.at(P.x, P.z, 0);
      g.player.cam.first = true;
      g.player.cam.k1 = 1;
      this.run(30);
      return P;
    },
    // Vira os olhos para um ponto do mundo
    olha(x, y, z) {
      const e = g.player.ctrl.pos, dx = x - e.x, dz = z - e.z;
      g.player.cam.yaw = Math.atan2(-dx, -dz);
      g.player.cam.pitch = Math.atan2(y - e.y - 1.62, Math.hypot(dx, dz));
      this.run(14);
    },
    naCasa: (b, x, y, z) => g.camera.position.clone().set(x, y, z).applyMatrix4(b.M),
    // Coloca uma peça de casa como o jogador: escolhe na barra, olha para o lugar e confirma
    peca(b, k, i, j, n, d = 0, alto = 1) {
      const C = g.build.casa, m = g.build.mode, G = 2.4, w = ['parede', 'janela', 'porta', 'mureta', 'empena'].includes(k), v = this.naCasa(b, (i - (d === 1 && w ? 0.5 : 0) - (k === 'pilar' ? 0.5 : 0)) * G, n * 1.2 + (w || k === 'pilar' ? alto : k === 'telhado' ? 0.6 : 0), (j - (d === 0 && w ? 0.5 : 0) - (k === 'pilar' ? 0.5 : 0)) * G);
      if (m.k !== k || m.tool) C.escolhe(k);
      this.olha(v.x, v.y, v.z);
      const p = m.p && { k: m.p.k, i: m.p.i, j: m.p.j, n: m.p.n, d: m.p.d }, why = m.why, a = C.n;
      g.build.confirm();
      this.run(62);
      return { certo: !!p && p.k === k && p.i === i && p.j === j && p.n === n && (!w || p.d === d), p, why, novas: C.n - a };
    },
    // Plataforma ou casa na árvore t, pelo modo de construção, com quem ergue do lado ang
    naArvore(k, t, { ang = 0, dist = 3.3, alt, mat = 'madeira' } = {}) {
      const A = g.alto, v = g.veg, e = g.trepa.eixo(t, v.ty[t] + 1.4, { x: 0, z: 0, r: 0 }), x = e.x + Math.sin(ang) * dist, z = e.z + Math.cos(ang) * dist, N = {};
      g.inv.weight = () => 0;
      for (const q of ['piso', 'parede', 'porta', 'telhado']) for (const [id] of __CASA[q].need[mat]) N[id.split('|')[0]] = 1;
      const enche = () => {
        for (const id in N) if (g.inv.count(id) < 60) this.give(id, 90);
      };
      enche();
      this.at(x, z, Math.atan2(e.x - x, e.z - z));
      this.run(10);
      g.build.start(k, mat);
      if (alt) g.build.mode.alt = alt;
      this.run(14);
      const m = g.build.mode, r = { ok: m.ok, why: m.why, alt: m.alt, ag: m.O?.ag };
      g.build.confirm();
      for (let i = 0; r.ok && i < 50 && !(A.baseDe(t) && !A.baseDe(t).obra); i++) {
        enche();
        this.run(60);
        const q = A.baseDe(t);
        if (q?.obra && !q.obra.anda) g.build.rapida.segue(q);
      }
      for (let i = 0; i < 20 && g.busy; i++) this.run(10);
      return { ...r, b: A.baseDe(t) };
    },
    // Sobe segurando para a frente até estar em pé de novo
    sobe(max = 1200) {
      const T = g.trepa, c = g.player.ctrl;
      this.key('up', true);
      let n = 0;
      for (; n < max && (T.S || c.climb || n < 20); n += 10) this.run(10), (g.surv.st = 100);
      this.key('up', false);
      this.run(40);
      return n;
    },
    // Casa pronta de uma vez, para os casos que não testam a obra: 3 x 2 células
    pronta(x, z, t, alt = 0, yaw = 0) {
      const C = g.build.casa, b = C.base(x, g.world.heightAt(x, z) + 0.35, z, yaw), p = (k, i, j, n, d = 0, q = 0) => C.poe(b, { k, t, i, j, n, d, q });
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let a = 0; a <= (alt ? 2 : 0); a += 2) if (!(a && !i && !j)) p('piso', i, j, a);
      for (let a = 0; a <= (alt ? 2 : 0); a += 2) {
        for (let i = 0; i < 3; i++) p(i === 1 ? 'parede' : 'janela', i, 0, a), p(i === 1 && !a ? 'porta' : 'parede', i, 2, a);
        for (let j = 0; j < 2; j++) p('parede', 0, j, a, 1), p('parede', 3, j, a, 1);
      }
      const n = alt ? 4 : 2;
      for (let i = 0; i < 3; i++) p('telhado', i, 1, n), p('telhado', i, 0, n, 0, 2);
      for (const i of [0, 3]) p('empena', i, 0, n, 1, 1), p('empena', i, 1, n, 1, 0);
      if (alt) p('escada', 0, 0, 0, 0, 1);
      C.muda(b, true);
      g.phys.refresh();
      return b;
    },
    // Traz um animal da espécie (com o grupo) para perto do jogador e deixa só ele ativo
    // Tocha acesa na mão do jeito do jogo: com o isqueiro, sem depender de isca
    tocha() {
      this.give('isqueiro', 1, false);
      this.give('tocha', 1);
      if (!g.equip.lit) g.equip.toggle();
      return this.until(() => g.equip.lit && !g.busy, 600);
    },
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
    // ---- Arco ----
    // Espaço livre com o arco na mão e n flechas na mochila
    arco(n = 12, o = {}) {
      g.wild.blind = true;
      g.god = true;
      const P = this.plano(-600, 215, 10) || this.plano(), C = g.player.cam;
      this.at(P.x, P.z, 0);
      g.bow.limpa();
      g.inv.s.fill(null);
      if (n) this.give('flecha', n, false);
      this.give('arco', 1);
      g.surv.st = 100;
      C.first = o.first !== false;
      C.k1 = C.first ? 1 : 0;
      C.yaw = Math.PI;
      C.pitch = 0;
      this.run(40);
      this.pop();
      return P;
    },
    // Vira a câmera até o centro da tela passar pelo ponto
    mira(x, y, z) {
      const C = g.player.cam, c = g.camera.position;
      for (let i = 0; i < 4; i++) {
        C.yaw = Math.atan2(x - c.x, z - c.z) + Math.PI;
        C.pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z));
        this.run(1);
      }
    },
    // Puxa a corda por n quadros e solta; antes: o que fazer a cada quadro (seguir o alvo)
    atira(n = 115, antes) {
      this.key('attack', 1);
      for (let i = 0; i < n; i += antes ? 5 : 1) {
        antes?.();
        this.run(1);
      }
      this.key('attack', 0);
      this.run(1);
    },
    // Tronco grosso com o caminho livre a d metros: { i, x, z, a: rumo, X, y, Z: ponto do tronco }
    tronco(d) {
      const V = g.veg, W = g.world, p = g.player.ctrl.pos, L = [];
      V.treesNear(p.x, p.z, 90, (i) => {
        if (V.tst[i] || __SP(V.tk[i]).h * V.ts[i] < 7) return;
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8, at = (q) => [V.tx[i] + Math.sin(a) * q, V.tz[i] + Math.cos(a) * q], [x, z] = at(d), y0 = W.heightAt(x, z);
          let livre = Math.abs(y0 - V.ty[i]) < 0.8 && !(g.waterY(x, z) > y0);
          for (let q = 1.5; q <= d + 1 && livre; q += 1) {
            const c = at(q);
            V.treesNear(c[0], c[1], 1.6, (j) => j !== i && (livre = false));
            V.rocksNear(c[0], c[1], 2, () => (livre = false));
            if (W.heightAt(...c) > V.ty[i] + 0.7) livre = false;
          }
          if (livre) L.push({ i, x, z, y: V.ty[i] + 1.3, a: a + Math.PI, X: V.tx[i], Z: V.tz[i] });
        }
      });
      // A física só existe perto do jogador: confere indo até lá
      for (const b of L.slice(0, 12)) {
        this.at(b.x, b.z, b.a);
        const y0 = g.player.ctrl.pos.y + 1.6, dx = b.X - b.x, dy = b.y - y0, dz = b.Z - b.z, D = Math.hypot(dx, dy, dz), r = g.phys.cast(b.x, y0, b.z, dx / D, dy / D, dz / D, D + 1, 0xffffffff, g.player.ctrl.col);
        if (r?.info?.type === 'tree' && r.info.i === b.i) return b;
      }
      return null;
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
      return g.story.goals().find((q) => !q.done && !q.extra);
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
    // Mapa de tudo que se alcança a pé partindo de fora de um lugar: mesma cápsula, degraus, escaladas e quedas do personagem.
    // Os colisores só existem perto do jogador, então a busca trabalha por quadras de 24 m.
    malha(x0, z0, R, o = {}) {
      const ph = g.phys, W = g.world, P = 0.4, T = 24, nos = [], visto = new Map(), quadras = new Map(), rot = { x: 0, y: 0, z: 0, w: 1 };
      const cap = (r, a, b) => ({ s: new __RAPIER.Capsule((b - a) / 2 - r, r), y: (a + b) / 2 }), LARGO = cap(0.36, 0.44, 1.76), ALTO = cap(0.29, 0.44, 1.74), BAIXO = cap(0.29, 0.44, 1.18), Q = 0xffff0000 | (1 | 128 | 32);
      const livre = (c, x, y, z) => !ph.rw.intersectionWithShape({ x, y: y + c.y, z }, rot, c.s, undefined, Q >>> 0);
      // Trechos em que o personagem já empacou de verdade: evita na próxima tentativa
      const ruim = (x, y, z) => (o.ruim || []).some((q) => Math.hypot(q[0] - x, q[2] - z) < 0.55 && Math.abs(q[1] - y) < 0.9);
      const poe = (x, y, z, pai, custo, modo) => {
        if (Math.hypot(x - x0, z - z0) > R || ruim(x, y, z) || (o.cabe && !o.cabe(x, y, z))) return;
        const k = `${Math.round(x / P)},${Math.round(z / P)},${Math.round(y / 0.5)}`;
        if (visto.has(k)) return;
        const wl = o.agua ? o.agua(x, y, z) : W.waterLevel(x, z), nada = wl - y > 1.35, yy = nada ? wl - 1.35 : y;
        let t = 0;
        if (!livre(LARGO, x, yy, z)) {
          if (livre(ALTO, x, yy, z)) t = 1;
          else if (livre(BAIXO, x, yy, z)) t = 2;
          else return;
        }
        const n = { x, y: yy, z, pai, c: custo + t * 2, t, modo };
        visto.set(k, n);
        nos.push(n);
        const q = `${Math.floor(x / T)},${Math.floor(z / T)}`;
        (quadras.get(q) || quadras.set(q, []).get(q)).push(n);
      };
      const vai = (q) => {
        const [i, j] = q.split(',').map(Number);
        ph.refresh();
        ph.stream((i + 0.5) * T, (j + 0.5) * T);
        ph.rw.step();
      };
      // Partida: pontos secos do lado de fora, sobre o terreno
      const ini = [];
      for (let L = R - 1; L > R * 0.6 && !ini.length; L -= 2) for (let a = 0; a < 6.28; a += 0.2) {
        const x = x0 + Math.cos(a) * L, z = z0 + Math.sin(a) * L, y = W.heightAt(x, z);
        if (W.waterLevel(x, z) < y + 0.6 && W.slopeAt(x, z) < 0.6 && y > 0.1) ini.push([x, y, z]);
      }
      for (const [x, y, z] of o.ini || ini) {
        vai(`${Math.floor(x / T)},${Math.floor(z / T)}`);
        poe(x, ph.floor(x, y + 1, z, 3)?.y ?? y, z, null, 0, 'inicio');
      }
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]];
      for (let volta = 0; volta < 4000; volta++) {
        let q = null, m = 0;
        for (const [k, l] of quadras) if (l.length > m) m = l.length, q = k;
        if (!q) break;
        vai(q);
        const F = quadras.get(q);
        while (F.length) {
          F.sort((a, b) => b.c - a.c);
          const lote = F.splice(Math.max(0, F.length - 400));
          for (let i = lote.length - 1; i >= 0; i--) {
            const n = lote[i];
            for (const [dx, dz] of D) {
              const X = n.x + dx * P, Z = n.z + dz * P, f = ph.floor(X, n.y + 0.5, Z, 4.1);
              let foi = false;
              if (f && f.ny > (f.y > n.y + 0.02 ? 0.7 : 0.6) && f.y - n.y < 0.44) {
                const h = f.y - n.y, m0 = nos.length;
                // Queda ou descida: o corpo precisa caber também na altura de onde sai
                if (h > -0.5 || livre(BAIXO, X, n.y, Z)) poe(X, f.y, Z, n, n.c + 1 + (h < -0.5 ? 4 : 0), h < -0.5 ? 'cai' : 'anda');
                foi = nos.length > m0 || h > -0.5;
              }
              if (foi && !(f && ph.cast(n.x, n.y + 0.5, n.z, dx, 0, dz, P))) continue;
              // Beirada à frente: mesma regra de escalada do personagem
              let w = null;
              for (const y of [0.5, 0.95, 1.35]) {
                const h = ph.cast(n.x, n.y + y, n.z, dx, 0, dz, 0.85);
                if (h && h.ny < 0.55 && (!w || h.d < w.d)) w = h;
              }
              if (!w || w.info?.type === 'tree') continue;
              const tx = n.x + dx * (w.d + 0.34), tz = n.z + dz * (w.d + 0.34), top = ph.cast(tx, n.y + 2.15, tz, 0, -1, 0, 1.85);
              if (!top || top.ny < 0.66) continue;
              const h = top.y - n.y;
              if (h < 0.5 || h > 1.7 || ph.cast(tx, top.y + 0.1, tz, 0, 1, 0, 1.15) || ph.cast(n.x, n.y + 1.2, n.z, 0, 1, 0, h + 0.5)) continue;
              poe(tx, top.y, tz, n, n.c + 7, 'sobe');
            }
          }
          if (nos.length > (o.max || 260000)) return { nos, cheio: true };
        }
        quadras.delete(q);
      }
      ph.refresh();
      return { nos };
    },
    // Nós da malha de onde a mão alcança o alvo, do mais barato ao mais caro, espalhados ao redor dele
    alcanca(M, s, r = 1.85) {
      const L = M.nos.filter((n) => {
        const d = Math.hypot(n.x - s.x, n.z - s.z);
        return d < r && d > 0.3 && Math.abs(s.y - n.y - 1) < 2.2;
      }).sort((a, b) => a.c - b.c), o = [];
      for (const n of L) if (o.length < 6 && o.every((q) => Math.hypot(q.x - n.x, q.z - n.z) > 0.7)) o.push(n);
      return o;
    },
    // Sai de fora do lugar e caminha até o alvo de verdade. Se empacar, procura outro caminho, como faria uma pessoa.
    visita(M, s) {
      const o = { ruim: [], por: 'sem caminho' };
      for (let tenta = 0; tenta < 5; tenta++) {
        const N = this.alcanca(M.m, s);
        if (!N.length) break;
        for (const n of N) {
          const r = this.trilha(this.rota(n));
          if (!r.ok) {
            o.por = `empacou em ${r.em} indo para ${r.quer}`;
            M.ruim.push(r.em, r.quer);
            o.ruim.push(r.em);
            M.m = M.faz();
            break;
          }
          this.face(s.x, s.z);
          this.run(14);
          const t = [g.inter.cur, g.inter.alt].find((q) => q && Math.hypot(q.x - s.x, q.z - s.z) < 0.06 && Math.abs(q.y - s.y) < 0.8);
          if (t) return { ...o, ok: true, t, s: r.s, c: n.c, n };
          o.por = `chegou, mas nada foi oferecido (${[g.inter.cur, g.inter.alt].map((q) => q?.text)})`;
        }
        if (/^chegou/.test(o.por)) break;
      }
      return { ...o, ok: false };
    },
    // Malha de um lugar da ilha, refeita quando um trecho se mostra intransitável
    lugar(id) {
      const o = g.pois.sites.get(id), ruim = [], cv = o.d.cave && g.caveData[id];
      const s = cv ? { x: cv.d.x, y: cv.d.y, z: cv.d.z } : o.s, R = Math.max(o.R || 0, o.s.r || 0) + 7;
      const op = { ruim };
      // A frente do avião só abre a golpes: isso tem caso próprio
      for (const Q of g.pois.quebras) {
        g.pois.broken.add(Q.id);
        g.pois.setQ(Q);
      }
      if (cv) {
        // Caverna: parte de fora da boca e só entra na malha o que fica dentro dela ou na entrada
        const [X, , Z] = cv.world(0, -8), b = o.s.bb;
        op.ini = [[X, g.world.heightAt(X, Z), Z]];
        op.cabe = (x, y, z) => x > b[0] - 9 && x < b[3] + 9 && z > b[2] - 9 && z < b[5] + 9 && y > b[1] - 2 && y < b[4] + 6 && (g.world.heightAt(x, z) - y > 0.6 || Math.hypot(x - X, z - Z) < 13);
        op.agua = (x, y, z) => (g.caves.at(x, y + 0.9, z) ? g.caves.waterAt(x, z, true) ?? -1e9 : g.world.waterLevel(x, z));
        this.at(X, Z, 0);
        g.caves.pick(X, Z);
        g.pois.sync(X, Z);
      } else {
        this.at(s.x, s.z, 0);
        g.pois.sync(s.x, s.z);
      }
      const faz = () => this.malha(s.x, s.z, cv ? 120 : R, op);
      return { o, s, ruim, faz, m: faz() };
    },
    // Vai a pé até cada caixa e papel de um lugar e usa de verdade. Devolve o que deu certo e o que falhou.
    vasculha(id, fora = []) {
      const M = this.lugar(id), { o } = M, P = g.pois, res = { certo: 0, falhas: [], agachado: [], passos: 0, nos: M.m.nos.length };
      const A = [...P.loot.filter((l) => l.o === o).map((L) => ({ id: L.id, L, x: L.x, y: L.y + (L.T?.y || 0.05), z: L.z })), ...P.papers.filter((n) => n.o === o).map((n) => ({ id: n.id, n, x: n.x, y: n.y + 0.05, z: n.z }))].filter((a) => !fora.includes(a.id));
      for (const a of A) {
        const r = this.visita(M, a);
        if (!r.ok) {
          res.falhas.push(`${a.id}: ${r.por}`);
          continue;
        }
        res.passos += r.s;
        if (this.rota(r.n).some((q) => q.t === 2)) res.agachado.push(a.id);
        g.inv.clear();
        const cad = a.L?.lock === 'cadeado';
        if (a.L?.lock) this.give(cad ? 'machadoE' : a.L.lock, 1);
        this.run(8);
        const alvo = [g.inter.cur, g.inter.alt].find((q) => q && Math.hypot(q.x - a.x, q.z - a.z) < 0.06), t = alvo?.text;
        if (alvo) this.tap(alvo === g.inter.cur ? 'interact' : 'use');
        this.run(4);
        for (let k = 0; k < 90 && g.busy; k++) this.run(1);
        // Cadeado leva dois golpes
        for (let n = 0; cad && n < 3 && !P.opened.has(a.id); n++) {
          this.run(6);
          this.tap(/cadeado/.test(g.inter.cur?.text) ? 'interact' : 'use');
          this.run(4);
          for (let k = 0; k < 90 && g.busy; k++) this.run(1);
        }
        if (a.L ? !P.opened.has(a.id) : !g.story.read.has(a.id)) res.falhas.push(`${a.id}: chegou, mas “${t}” não teve efeito`);
        else if (a.L && a.L.items.some(([i]) => !g.inv.count(i) && ![...g.drops.list].some((d) => d.id === i))) res.falhas.push(`${a.id}: abriu sem entregar ${a.L.items.map((q) => q[0])}`);
        else res.certo++;
        if (g.ui?.scene || g.menu) g.ui.close?.();
      }
      res.total = A.length;
      return res;
    },
    rota(n) {
      const L = [];
      for (let q = n; q; q = q.pai) L.unshift(q);
      // Junta trechos retos sem mudar o que cada passo exige
      const R = [L[0]];
      for (let i = 0; i < L.length - 1; ) {
        let j = i + 1;
        const reto = (k) => {
          const A = L[i], B = L[k], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1;
          if (l > 6) return false;
          for (let m = i + 1; m <= k; m++) if (L[m].modo !== 'anda' || L[m].t || L[i].t || Math.abs((L[m].x - A.x) * dz - (L[m].z - A.z) * dx) / l > 0.07) return false;
          return true;
        };
        while (j + 1 < L.length && reto(j + 1)) j++;
        R.push(L[j]);
        i = j;
      }
      return R;
    },
    // Percorre a rota com os controles do jogador: anda, agacha, pula para escalar e se deixa cair
    trilha(L) {
      const c = g.player.ctrl, p = c.pos, r2 = (v) => +v.toFixed(2);
      this.at(L[0].x, L[0].z, 0, L[0].y);
      let n = 0;
      const fim = (ok, i, por) => {
        this.key('up', 0);
        this.low(false);
        this.run(2);
        return { ok, i, por, de: L.length, em: [r2(p.x), r2(p.y), r2(p.z)], quer: L[i] && [r2(L[i].x), r2(L[i].y), r2(L[i].z), L[i].modo, L[i].t], s: r2(n / 60) };
      };
      for (let i = 1; i < L.length; i++) {
        const q = L[i], sobe = q.modo === 'sobe';
        if ((q.t === 2) !== c.low) this.low(q.t === 2);
        let best = 1e9, par = 0, pulos = 0;
        this.key('up', 1);
        for (let k = 0; ; k++) {
          const d = Math.hypot(q.x - p.x, q.z - p.z), dy = q.y - p.y;
          if (d < (q.t || sobe ? 0.22 : 0.3) && Math.abs(dy) < 0.75 && !c.climb) break;
          g.player.cam.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z));
          g.surv.st = 100;
          this.run(1);
          n++;
          if (g.dead) return fim(false, i, 'morreu');
          if (d < best - 0.015) {
            best = d;
            par = 0;
          } else par++;
          if (sobe && dy > 0.4 && !c.climb && par > 6 && pulos < 5) {
            c.yaw = Math.atan2(q.x - p.x, q.z - p.z);
            this.tap('jump');
            this.run(6);
            pulos++;
            par = 0;
            best = 1e9;
          }
          if (par > 80 || k > 900) return fim(false, i, 'travou');
        }
      }
      return fim(true, L.length - 1);
    },
    faz(t, max = 300) {
      if (!t) return null;
      this.tap(t === g.inter.cur ? 'interact' : 'use');
      this.until(() => !g.busy, max);
      this.run(6);
      return t.text;
    },
    // Aciona a interação cujo texto combina com re; devolve o alvo ou null
    use(re, max = 900) {
      this.run(12);
      const t = [g.inter.cur, g.inter.alt].find((a) => a && re.test(a.text));
      if (!t) return null;
      this.tap(t === g.inter.cur ? 'interact' : 'use');
      // Chegar perto, fazer o gesto inteiro e só então seguir
      this.until(() => !g.busy && !g.vai && !g.fogo.v, max);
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
