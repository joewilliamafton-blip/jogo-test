// Peças grandes dos lugares: torres com escada em caracol, cabanas, telhados, mastros, cristais, piscinas, estátuas e agulhas.
import { Site, C, TAU, L, srgb, Matrix4, Vector3, vnoise2 } from './kit.js';
import { gnoise2, smoothstep } from '../../utils/noise.js';

const P = Site.prototype, pol = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const def = (o) => Object.assign(P, o);

def({
  // ---- Pedra ----
  // Piso ou laje em setor circular, centrado na origem local
  disc(r0, r1, a0, a1, y, th, o = {}) {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (o.da ?? 0.42)));
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n, e = 1 / Math.cos((q - p) / 2);
      this.prism(r0 < 0.02 ? [[0, 0], pol(r1 * (o.poly ? e : 1), p), pol(r1 * (o.poly ? e : 1), q)] : [pol(r0, p), pol(r0, q), pol(r1, q), pol(r1, p)], y - th, y, { bottom: true, us: 0.4, ...o });
    }
    return this;
  },
  // Escada em caracol de y0 a y1: degraus de pedra e rampa contínua para o corpo
  spiral(r0, r1, y0, y1, a0, dir, turn, o = {}) {
    const n = Math.max(3, Math.round((y1 - y0) / (o.rise ?? 0.2))), sr = (y1 - y0) / n, da = ((sr / turn) * TAU) * dir;
    for (let i = 0; i < n; i++) {
      const a = a0 + i * da, b = a + da * 1.02, y = y0 + (i + 1) * sr, poly = dir > 0 ? [pol(r0, a), pol(r0, b), pol(r1, b), pol(r1, a)] : [pol(r0, b), pol(r0, a), pol(r1, a), pol(r1, b)];
      this.prism(poly, y - (o.th ?? 0.18), y, { bottom: true, solid: false, us: o.us ?? 0.5, ao: 0.85 });
    }
    // Corpo: helicoide contínuo, sem quinas, com inclinação certa em qualquer raio
    const cv = [], ci = [], m = 4, q = Math.max(2, Math.ceil(Math.abs(n * da) / 0.2));
    for (let i = 0; i <= q; i++) for (let j = 0; j <= m; j++) {
      const t = i / q, a = a0 + n * da * t - da * 0.5, r = r0 + ((r1 - r0) * j) / m;
      cv.push([Math.cos(a) * r, Math.min(y1, y0 + (y1 - y0) * t + 0.02), Math.sin(a) * r]);
      if (i < q && j < m) {
        const k = i * (m + 1) + j;
        ci.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
      }
    }
    this.mesh(cv, ci, o);
    return a0 + n * da;
  },
  // Torre redonda. rows: [[y0, y1, raio externo], ...]; ri: raio interno; open: [[ângulo, largura, y0, y1], ...]
  tower(rows, ri, o = {}) {
    for (const [y0, y1, R] of rows) {
      const th = R - ri, m = ri + th / 2, last = y1 === rows[rows.length - 1][1];
      this.ring(0, 0, m, o.a0 ?? 0, (o.a0 ?? 0) + TAU, last && o.top ? o.top : y1, th, { step: o.step ?? 0.95, us: o.us ?? 0.3, y0: y0 === rows[0][0] ? undefined : y0, far: o.far !== false, rag: last ? o.rag : 0, merlon: last && o.merlon, lost: o.lost, mat: o.mat,
        gaps: (o.open || []).flatMap(([a, w, b0, b1]) => [-TAU, 0, TAU].map((k) => [a + k - w / 2 / m, a + k + w / 2 / m, b0, b1])).filter((g) => g[1] > (o.a0 ?? 0) && g[0] < (o.a0 ?? 0) + TAU) });
    }
    return this;
  },
  // Cabeça colossal gasta pelo tempo, voltada para +z local
  face(x, y, z, yaw, s, o = {}) {
    this.push(x, y, z, o.rx || 0, yaw, o.rz || 0);
    const G = (v, m, w) => Math.exp(-(((v - m) / w) ** 2)), sd = o.seed ?? 3;
    const f = (d) => {
      const [X, Y, Z] = d, ax = Math.abs(X), fr = smoothstep(-0.05, 0.45, Z);
      let k = 1 / (Math.abs(X / 0.80) ** 3.2 + Math.abs(Y / 1.18) ** 3.2 + Math.abs(Z / 0.92) ** 3.2) ** (1 / 3.2);
      k += fr * (0.30 * G(X, 0, 0.075 + 0.05 * smoothstep(0.35, -0.25, Y)) * smoothstep(0.42, 0.25, Y) * smoothstep(-0.34, -0.20, Y) * (0.55 + 0.45 * smoothstep(0.3, -0.2, Y)));
      k += fr * 0.10 * G(Y, 0.36, 0.075) * smoothstep(0.75, 0.5, ax);
      k -= fr * 0.13 * G(ax, 0.32, 0.15) * G(Y, 0.17, 0.10);
      k += fr * 0.045 * G(ax, 0.32, 0.10) * G(Y, 0.155, 0.05);
      k += fr * 0.07 * G(ax, 0.40, 0.14) * G(Y, -0.10, 0.14);
      k += fr * (0.075 * G(Y, -0.42, 0.042) + 0.07 * G(Y, -0.555, 0.045) - 0.05 * G(Y, -0.487, 0.022)) * smoothstep(0.36, 0.2, ax);
      k += fr * 0.09 * G(Y, -0.80, 0.13) * G(X, 0, 0.30);
      k += 0.13 * G(Z, -0.05, 0.14) * G(Y, 0.05, 0.28) * smoothstep(0.55, 0.75, ax);
      k += (Y > 0.62 ? 0.045 * Math.sin(Math.atan2(X, Z) * 14) : 0) + 0.05 * G(Y, 0.66, 0.045);
      return k + gnoise2(X * 4 + sd, Y * 4 + Z * 3, sd) * 0.03 + gnoise2(X * 11 + sd, Y * 11 - Z * 9, sd + 1) * 0.012;
    };
    this.set(o.col || C.stone, L.ROCK, 1);
    this.g.push(0, s * 1.05, 0).ball(s, s, s, 52, 40, f, { us: 5, vs: 2.6 }).pop();
    this.f.push(0, s * 1.05, 0).ball(s * 0.8, s * 1.15, s * 0.9, 8, 6).pop();
    this.g.push(0, 0, -s * 0.05).cyl(s * 0.66, s * 0.62, s * 0.5, 14).pop();
    this.push(0, s * 1.05, -s * 0.02);
    this.hull([[-0.72, -1.05, -0.7], [0.72, -1.05, -0.7], [-0.72, -1.05, 0.72], [0.72, -1.05, 0.72], [-0.74, 0.9, -0.7], [0.74, 0.9, -0.7], [-0.66, 0.9, 0.72], [0.66, 0.9, 0.72], [0, 1.15, 0], [-0.12, -0.2, 1.12], [0.12, -0.2, 1.12]].map((p) => p.map((v) => v * s)));
    this.pop();
    return this.pop();
  },
  // Agulha de rocha: coluna erodida, estrias e cintura irregular
  needle(x, z, r, h, seed, o = {}) {
    const y = this.h(x, z) - 0.8, lx = (o.lean ?? 0.04) * Math.cos(seed * 2.1), lz = (o.lean ?? 0.04) * Math.sin(seed * 2.1);
    const prof = (t) => (1 - t) ** 0.55 * (1 - 0.18 * t) * (1 + 0.14 * Math.sin(t * 9 + seed) + 0.10 * Math.sin(t * 21 + seed * 2)) * (1 + 0.55 * smoothstep(0.12, 0, t)) + 0.02;
    const pts = [], n = o.n ?? 16;
    for (let i = 0; i <= n; i++) pts.push([lx * h * (i / n) ** 1.4, (h + 0.8) * (i / n), lz * h * (i / n) ** 1.4]);
    this.push(x, y, z);
    this.set(o.col || C.stoneD, L.ROCK, 1);
    this.g.tube(pts, (t, a) => r * prof(t) * (1 + 0.20 * gnoise2(a * 1.6 + seed * 3, t * 3.2, seed) + 0.09 * Math.abs(Math.sin(a * 3.5 + seed + t * 2)) + 0.06 * gnoise2(a * 5, t * 16, seed + 3)), 18, { us: Math.max(1, r * 1.5), vs: 0.25, cap1: true });
    this.f.tube([pts[0], pts[n >> 1], pts[n]], (t) => r * prof(t), 6);
    for (const [a, b] of [[0, 0.3], [0.3, 0.62], [0.62, 0.95]]) {
      const c = [];
      for (const t of [a, b]) for (let j = 0; j < 8; j++) {
        const q = (j / 8) * TAU, k = r * prof(t) * 1.02, i = Math.round(t * n);
        c.push([pts[i][0] + Math.cos(q) * k, pts[i][1], pts[i][2] + Math.sin(q) * k]);
      }
      this.hull(c);
    }
    return this.pop();
  },
  // Monte de areia, terra ou neve acumulado num canto
  // Usa o material do próprio terreno, então a beirada some no chão; o.lie acompanha o relevo, o.col pinta como objeto comum
  drift(x, y, z, rx, ry, rz, o = {}) {
    this.push(x, y, z, 0, o.yaw || 0, 0);
    const base = (a, b) => (o.lie ? this.h(a, b) : 0);
    const H = (a, b) => {
      const X = a / rx, Z = b / rz, k = Math.max(0, 1 - X * X - Z * Z) ** 1.6;
      return base(a, b) + ry * k * (1 + 0.35 * gnoise2(X * 1.7 + x, Z * 1.7, 5)) - 0.03;
    }, at = (t, r) => {
      const a = Math.cos(t) * r * rx, b = Math.sin(t) * r * rz;
      return [a, H(a, b), b];
    };
    (o.col ? this.g.set(o.col, L.CONCRETE, 1) : this.mo.set([1, 1, 1], 0, 1)).sheet(26, 8, (u, v) => at(u * TAU, v), {
      rect: [0, 0, rx, rz],
      normal: ([a, , b]) => {
        const e = 0.05, n = [H(a - e, b) - H(a + e, b), 2 * e, H(a, b - e) - H(a, b + e)], l = Math.hypot(...n);
        return n.map((q) => q / l);
      },
    });
    if (ry > 0.35 && o.solid !== false) this.hull([...Array.from({ length: 8 }, (_, i) => at((i / 8) * TAU, 0.78)), ...Array.from({ length: 6 }, (_, i) => at((i / 6) * TAU, 0.4)), at(0, 0)], { mat: 'sand', ...o });
    return this.pop();
  },

  // ---- Madeira ----
  // Parede de tábuas verticais. h: número ou função(t 0..1); gaps: [[de, até, y0, y1]]
  boards(x0, z0, x1, z1, y, h, o = {}) {
    const W = Math.hypot(x1 - x0, z1 - z0), hf = typeof h === 'function' ? h : () => h, bw = o.bw ?? 0.2, th = o.th ?? 0.05, col = o.col || C.woodG, ly = o.layer ?? L.PLANK, cut = new Set([0, W]), n = Math.max(1, Math.round(W / bw)), run = [];
    for (let i = 1; i < n; i++) cut.add((i / n) * W);
    for (const q of o.gaps || []) {
      for (const c of [...cut]) if (c > 0 && c < W && (Math.abs(c - q[0]) < 0.07 || Math.abs(c - q[1]) < 0.07)) cut.delete(c);
      cut.add(q[0]).add(q[1]);
    }
    const c = [...cut].sort((a, b) => a - b);
    this.push(x0, y, z0, 0, Math.atan2(-(z1 - z0), x1 - x0), 0);
    for (let i = 0; i < c.length - 1; i++) {
      const a = c[i], b = c[i + 1], m = (a + b) / 2, top = hf(m / W);
      let parts = [[-(o.foot ?? 0), top]];
      for (const q of o.gaps || []) if (m > q[0] && m < q[1]) parts = parts.flatMap(([p, r]) => [[p, Math.min(r, q[2])], [Math.max(p, q[3]), r]]);
      for (const [p, r] of parts) {
        if (r - p < 0.05) continue;
        const k = this.r.range(0.8, 1.14), gone = o.lost && this.r.next() < o.lost;
        if (!gone) this.g.set(col.map((v) => v * k), ly, o.rough ?? 1, o.metal ?? 0).push(m, (p + r) / 2, 0, 0, 0, this.r.range(-0.004, 0.004)).box((b - a) * (ly === L.PLANK ? 0.965 : 1), r - p, th, { bevel: 0.005, us: o.us ?? 0.9, ou: i * 0.61, ov: i * 0.17 }).pop();
        const q = run.find((e) => Math.abs(e.b - a) < 0.01 && Math.abs(e.p - p) < 0.02 && Math.abs(e.r - r) < 0.35);
        if (q) {
          q.b = b;
          q.r = Math.max(q.r, r);
        } else run.push({ a, b, p, r });
      }
    }
    for (const q of run) {
      this.push((q.a + q.b) / 2, (q.p + q.r) / 2, 0);
      this.cb((q.b - q.a) / 2, (q.r - q.p) / 2, Math.max(0.05, th / 2), { mat: o.mat || 'wood' });
      if (o.far !== false && q.b - q.a > 0.5) this.f.set(col, ly, 1).box(q.b - q.a, q.r - q.p, th, { bevel: 0 });
      this.pop();
    }
    // Travessas por dentro
    for (const t of o.rails || []) {
      let s = 0;
      const seg = (a, b) => b - a > 0.15 && this.beam([a, t, (o.side ?? -1) * (th / 2 + 0.03)], [b, t, (o.side ?? -1) * (th / 2 + 0.03)], 0.05, 0.09, { col: o.railCol || col.map((v) => v * 0.8) });
      for (const q of [...(o.gaps || [])].sort((a, b) => a[0] - b[0])) if (t > q[2] - 0.05 && t < q[3] + 0.05) {
        seg(s, q[0]);
        s = q[1];
      }
      seg(s, W);
    }
    return this.pop();
  },
  // Parede de toras deitadas
  logs(x0, z0, x1, z1, y, h, o = {}) {
    const W = Math.hypot(x1 - x0, z1 - z0), r = o.r ?? 0.125, n = Math.round(h / (r * 1.86)), dy = h / n, e = o.ext ?? 0.22, col = o.col || C.wood;
    this.push(x0, y, z0, 0, Math.atan2(-(z1 - z0), x1 - x0), 0);
    for (let i = 0; i < n; i++) {
      const cy = (i + 0.5 + (o.off || 0)) * dy;
      let segs = [[-e, W + e]];
      for (const q of o.gaps || []) if (cy > q[2] && cy < q[3]) segs = segs.flatMap(([a, b]) => [[a, Math.min(b, q[0])], [Math.max(a, q[1]), b]]);
      for (const [a, b] of segs) if (b - a > 0.12) {
        const k = this.r.range(0.82, 1.12), w = this.r.range(-0.012, 0.012);
        this.g.set(col.map((v) => v * k), L.BARK, 1).tube([[a, cy, w], [(a + b) / 2, cy + w, 0], [b, cy, -w]], r * this.r.range(0.94, 1.04), 9, { us: 0.8, vs: 0.7, cap0: true, cap1: true, capMat: [C.wood, L.RINGS, 1] });
      }
    }
    let xs = [0, W, ...(o.gaps || []).flatMap((q) => [q[0], q[1]])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
      if (b - a < 0.05) continue;
      let parts = [[0, h]];
      for (const q of o.gaps || []) if (m > q[0] && m < q[1]) parts = parts.flatMap(([p, t]) => [[p, Math.min(t, q[2])], [Math.max(p, q[3]), t]]);
      for (const [p, t] of parts) if (t - p > 0.05) {
        this.push(m, (p + t) / 2, 0);
        this.cb((b - a) / 2, (t - p) / 2, r, { mat: 'wood' });
        this.f.set(col, L.PLANK, 1).box(b - a, t - p, r * 2, { bevel: 0 });
        this.pop();
      }
    }
    return this.pop();
  },
  // Telhado de duas águas, cumeeira ao longo de z. kind: 'tabua', 'zinco' ou 'palha'
  gable(x, y, z, w, d, rise, o = {}) {
    const ov = o.over ?? 0.35, hw = w / 2, sl = Math.hypot(hw + ov, (rise * (hw + ov)) / hw), an = Math.atan2(rise, hw), kind = o.kind || 'tabua', D = d + ov * 1.6, R = this.r;
    this.push(x, y, z, 0, o.yaw || 0, 0);
    for (const s of [-1, 1]) {
      if (o.only && o.only !== s) continue;
      this.push(0, rise + (o.lift ?? 0.04), 0, 0, s > 0 ? 0 : Math.PI, 0);
      this.push(0, 0, 0, 0, 0, -an);
      if (kind === 'zinco') {
        const nw = Math.round(D / 0.19), sheets = Math.round(D / 1.1);
        for (let q = 0; q < sheets; q++) {
          if (o.lost && R.next() < o.lost) continue;
          const z0 = -D / 2 + (q / sheets) * D, dz = D / sheets, k = R.range(0.78, 1.1), m = Math.max(4, Math.round(nw / sheets) * 2), lift = R.next() < 0.2 ? R.range(0.02, 0.10) : 0;
          this.g.set((o.col || C.metal).map((v) => v * k), o.layer ?? L.RUST, 0.7, 0.5).sheet(2, m, (u, v) => [u * sl, 0.022 * Math.cos(v * m * Math.PI) + lift * u * u + (q % 2) * 0.012, z0 + (1 - v) * dz * 1.04], { two: true, rect: [0, 0, sl * 0.6, dz * 0.6] });
        }
      } else if (kind === 'palha') {
        for (let q = 0; q < 5; q++) {
          const a = (q / 5) * sl - 0.05, b = a + sl / 5 + 0.28;
          this.g.set((o.col || C.khaki).map((v) => v * R.range(0.75, 1.0)), L.ROPE, 1).sheet(3, 22, (u, v) => [a + (b - a) * u + (u > 0.9 ? 0.16 * vnoise2(v * 31 + q * 5, q, 9) : 0), 0.13 - 0.10 * u + (4 - q) * 0.012 + 0.03 * Math.sin(v * 40 + q), (0.5 - v) * D], { two: true, rect: [0, 0, 0.5, D * 0.9], tint: (u, v) => 0.7 + 0.5 * vnoise2(v * 60, u * 3 + q, 3), ao: (u) => 1 - 0.35 * u });
        }
      } else {
        const rows = Math.max(3, Math.round(sl / 0.34));
        for (let q = 0; q < rows; q++) {
          let zc = -D / 2;
          while (zc < D / 2 - 0.05) {
            const l = Math.min(R.range(0.9, 2.1), D / 2 - zc), k = R.range(0.72, 1.14);
            if (!(o.lost && R.next() < o.lost)) this.g.set((o.col || C.woodG).map((v) => v * k), L.PLANK, 1).push(((q + 0.5) / rows) * sl, 0.035 + (q % 2) * 0.004, zc + l / 2, 0, R.range(-0.012, 0.012), 0.085).box(sl / rows + 0.09, 0.024, l - 0.012, { bevel: 0.004, us: 0.9, ou: q * 0.7, ov: zc }).pop();
            zc += l;
          }
        }
      }
      this.push(sl / 2, 0, 0);
      this.cb(sl / 2, 0.05, D / 2, { mat: kind === 'zinco' ? 'metal' : 'wood' });
      this.f.set(o.col || (kind === 'zinco' ? C.metal : kind === 'palha' ? C.khaki : C.woodG), kind === 'zinco' ? L.RUST : L.PLANK, 1).box(sl, 0.08, D, { bevel: 0 });
      this.pop();
      // Caibros
      if (o.rafters !== false) for (let q = 0; q <= Math.round(d / 1.1); q++) {
        const zz = -d / 2 + (q * d) / Math.round(d / 1.1);
        this.g.set(C.wood, L.PLANK, 1).push(sl / 2, -0.07, zz).box(sl, 0.09, 0.06, { bevel: 0.006, us: 0.9 }).pop();
      }
      this.pop();
      this.pop();
    }
    if (o.ridge !== false && !o.only) this.beam([0, rise + 0.05, -D / 2], [0, rise + 0.05, D / 2], 0.16, 0.07, { col: kind === 'zinco' ? C.metalD : C.woodG, layer: kind === 'zinco' ? L.RUST : L.PLANK });
    return this.pop();
  },
  // Janela: caixilho, cruzeta e vidro sujo. broken: sem vidro
  pane(x, y, z, yaw, w, h, o = {}) {
    this.push(x, y, z, 0, yaw, 0);
    const c = o.col || C.wood, t = o.t ?? 0.07, d = o.d ?? 0.12;
    for (const s of [-1, 1]) {
      this.beam([(s * w) / 2, -h / 2, 0], [(s * w) / 2, h / 2, 0], t, d, { col: c });
      this.beam([-w / 2 - t / 2, (s * h) / 2, 0], [w / 2 + t / 2, (s * h) / 2, 0], d, t, { col: c });
    }
    if (o.cross !== false) this.beam([0, -h / 2, 0], [0, h / 2, 0], 0.03, 0.04, { col: c }).beam([-w / 2, 0, 0], [w / 2, 0, 0], 0.04, 0.03, { col: c });
    if (!o.broken) this.gl.set(C.ice, 0, 1, 0, o.op ?? 0.24).box(w - t, h - t, 0.008, { bevel: 0 });
    this.push(0, 0, 0);
    this.cb(w / 2, h / 2, 0.03, { mat: 'wood', thin: true });
    this.pop();
    return this.pop();
  },
  // Porta de tábuas na dobradiça; ang: quanto está aberta
  door(x, y, z, yaw, w, h, ang, o = {}) {
    this.push(x, y, z, 0, yaw, 0);
    this.push(0, 0, 0, o.fall || 0, -ang, 0);
    this.push(w / 2, 0, 0);
    if (o.metal) {
      this.g.set(o.col || C.metalD, L.PAINT, 0.8, 0.4).push(0, h / 2, 0).box(w, h, 0.05, { bevel: 0.012, us: 0.7 }).pop();
      this.g.set(C.metalD, L.RUST, 0.5, 0.8).push(w / 2 - 0.1, h * 0.48, 0).box(0.12, 0.03, 0.14, { bevel: 0.01 }).pop();
    } else {
      this.noSolid(() => this.boards(-w / 2, 0, w / 2, 0, 0, h, { bw: 0.16, th: 0.035, col: o.col || C.wood, far: false }));
      for (const t of [0.22, 0.78]) this.beam([-w / 2 + 0.03, h * t, 0.035], [w / 2 - 0.03, h * t, 0.035], 0.04, 0.12, { col: (o.col || C.wood).map((v) => v * 0.8) });
      this.g.set(C.iron, L.RUST, 0.6, 0.8).push(w / 2 - 0.09, h * 0.48, 0.05).box(0.03, 0.16, 0.04, { bevel: 0.01 }).pop();
    }
    this.push(0, h / 2, 0);
    this.cb(w / 2, h / 2, 0.03, { mat: o.metal ? 'metal' : 'wood', thin: true });
    this.pop();
    this.pop();
    this.pop();
    return this.pop();
  },
  // Cerca simples entre pontos
  fence(pts, o = {}) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.7));
      for (let q = 0; q <= n; q++) {
        if (q === n && i < pts.length - 2) continue;
        const X = ax + ((bx - ax) * q) / n, Z = az + ((bz - az) * q) / n, y = this.h(X, Z);
        this.beam([X, y - 0.3, Z], [X + this.r.range(-0.06, 0.06), y + (o.h ?? 1.05), Z + this.r.range(-0.06, 0.06)], 0.09, 0.09, { col: o.col || C.woodG, solid: true, thin: true });
        if (q < n && !(o.lost && this.r.next() < o.lost)) {
          const X2 = ax + ((bx - ax) * (q + 1)) / n, Z2 = az + ((bz - az) * (q + 1)) / n, y2 = this.h(X2, Z2);
          for (const t of [0.42, 0.86]) this.beam([X, y + t * (o.h ?? 1.05), Z], [X2, y2 + t * (o.h ?? 1.05) + this.r.range(-0.05, 0.05), Z2], 0.035, 0.1, { col: (o.col || C.woodG).map((v) => v * this.r.range(0.8, 1.1)), solid: t > 0.5, thin: true });
        }
      }
    }
    return this;
  },

  // ---- Metal ----
  // Mastro treliçado triangular com estais
  mast(x, z, h, o = {}) {
    const w = o.w ?? 0.34, y = o.y ?? this.h(x, z) - 0.2, n = Math.round(h / 0.75), col = o.col || C.metalD, V3 = [0, 1, 2].map((i) => pol(w / 1.73, (i / 3) * TAU + 0.5));
    this.push(x, y, z, o.rx || 0, o.yaw || 0, o.rz || 0);
    for (const [px, pz] of V3) this.rod([px, 0, pz], [px * 0.85, h, pz * 0.85], 0.022, { col, seg: 5 });
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = V3[k], b = V3[(k + 1) % 3], y0 = (i / n) * h, y1 = ((i + 1) / n) * h;
      this.rod([a[0], y0, a[1]], [b[0], y1, b[1]], 0.010, { col, seg: 4 });
      this.rod([a[0], y1, a[1]], [b[0], y1, b[1]], 0.010, { col, seg: 4 });
    }
    this.f.set(col, L.RUST, 0.7, 0.6).tube([[0, 0, 0], [0, h, 0]], w * 0.42, 4);
    this.cc(w * 0.62, h, { mat: 'metal' });
    if (o.guys !== false) for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + (o.ga ?? 0.3), [gx, gz] = pol(h * 0.42, a), gy = this.h(gx, gz);
      for (const t of [0.6, 0.97]) this.wire([0, h * t, 0], [gx, gy + 0.1, gz], h * 0.006, 0.008, C.iron);
      this.bx(gx, gy - 0.15, gz, 0.35, 0.35, 0.35, { bevel: 0.03 });
    }
    return this.pop();
  },
  // Tambores, latas e galões agrupados
  drums(x, z, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 0.36 * Math.sqrt(i) * 1.25, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, dn = o.fallen?.includes(i);
      this.barrel(X, this.h(X, Z) + (dn ? 0.28 : 0) + (o.y || 0), Z, { col: this.r.pick(o.cols || [C.rust, C.teal, C.orange, C.metalD]), yaw: a, rx: dn ? Math.PI / 2 : 0 });
    }
    return this;
  },

  // ---- Cristal e água ----
  gem(x, y, z, r, h, o = {}) {
    this.push(x, y, z, o.rx || 0, o.yaw ?? this.r.range(0, 6), o.rz || 0);
    const c = o.col || C.violet, seg = o.seg ?? (5 + (this.r.int(3)));
    for (const G of [this.cr, this.f]) G.set(c, L.CRYSTAL, 0.1, 0, o.glow ?? 1).push(0, -h * 0.06, 0).crystal(r, h * 1.06, seg, { tip: o.tip ?? 0.26, phase: this.r.next(), lean: this.r.range(-0.3, 0.4) }).pop();
    if (h > 0.7 && o.solid !== false) this.cc(r * 0.84, h * 0.78, { mat: 'stone' });
    return this.pop();
  },
  // Drusa: cristais inclinados para fora em torno de um maior
  cluster(x, z, n, r, h, o = {}) {
    this.on(x, z, this.r.range(0, 6), () => {
      this.gem(0, -0.1, 0, r, h, { ...o, rx: this.r.range(-0.08, 0.08), rz: this.r.range(-0.08, 0.08) });
      for (let i = 1; i < n; i++) {
        const a = i * 2.4 + this.r.range(-0.3, 0.3), k = this.r.range(0.28, 0.72), d = r * (0.8 + 0.55 * Math.sqrt(i)), t = this.r.range(0.16, 0.55);
        this.push(Math.cos(a) * d, this.h(Math.cos(a) * d, Math.sin(a) * d) - 0.12, Math.sin(a) * d, 0, -a, 0);
        this.gem(0, 0, 0, r * k * 0.85, h * k, { ...o, rz: -t, solid: h * k > 1.4 });
        this.pop();
      }
      if (o.lamp !== 0) this.lamp(0, h * 0.4 + 0.4, 0, Math.max(7, h * 2.4), [0.62, 0.30, 1.0], (o.lamp ?? 1) * 0.9, { on: (g) => 0.25 + 0.75 * (g.sky.night || 0), fl: 0.05 });
    }, o.dy || 0);
    return this;
  },
  // Lâmina d'água parada (raio r) na altura y; warm aquece, heal cura aos poucos
  pool(x, y, z, r, o = {}) {
    this.push(x, y, z);
    this.wa.set(o.col || [0.05, 0.22, 0.22], 0, 1, 0, o.op ?? 0.55);
    const n = 28, b = this.wa.count, G = this.wa;
    G.v(0, 0, 0, 0, 1, 0, 0, 0, 1);
    for (const k of [0.55, 0.88, 1]) for (let i = 0; i < n; i++) {
      const [X, Z] = pol(r * k, (i / n) * TAU);
      G.v(X, 0, Z, 0, 1, 0, k, 0, 1);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      G.tri(b, b + 1 + j, b + 1 + i);
      for (const q of [0, 1]) {
        const a = b + 1 + q * n;
        G.tri(a + i, a + j, a + n + i);
        G.tri(a + j, a + n + j, a + n + i);
      }
    }
    const p = this.pt(0, 0, 0);
    this.pools.push({ x: this.x + p[0], y: this.y + p[1], z: this.z + p[2], r, warm: o.warm || 0, heal: o.heal || 0, drink: o.drink !== false });
    return this.pop();
  },
});
export { Site, C, TAU, L, srgb, Matrix4, Vector3, vnoise2, gnoise2, smoothstep, pol };
