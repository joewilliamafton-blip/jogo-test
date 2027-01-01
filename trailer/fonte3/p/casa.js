// Trailer 2: a casa, peça por peça
(() => {
  const { g, lerp, clamp, sst, ease, y } = E, { limpa, ver } = E.k, H = window.H, PL = window.PLANOS, p = g.player.ctrl.pos, C = g.player.cam, B = g.build, K = B.casa, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
  const LUG = { x: -480, z: 226 }, G = 2.4, MEIO = [2.4, 0, 1.2];
  const alto = (x, z, yaw) => { let h = -1e9; for (let i = -1; i < 4; i++) for (let j = -1; j < 3; j++) { const X = i * G, Z = j * G; h = Math.max(h, y(x + X * cos(yaw) + Z * sin(yaw), z - X * sin(yaw) + Z * cos(yaw))); } return h; };
  const base = (yaw = 0, x = LUG.x, z = LUG.z) => K.base(x, alto(x, z, yaw) + 0.09, z, yaw);
  // Peças na ordem em que param em pé: [peça, i, j, andar, lado, giro, pose]
  const lista = (alt) => {
    const L = [], q = (...a) => L.push(a);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) q('piso', i, j, 0);
    for (let a = 0; a <= (alt ? 2 : 0); a += 2) {
      if (a) { q('escada', 0, 0, 0, 0, 1); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (!(i === 0 && j === 0)) q('piso', i, j, 2, 0, 1); }
      for (let i = 0; i < 3; i++) q(i === 1 ? (a ? 'janela' : 'porta') : 'parede', i, 2, a);
      for (let j = 1; j >= 0; j--) q(j ? 'parede' : 'janela', 3, j, a, 1);
      for (let i = 2; i >= 0; i--) q(a || i !== 1 ? (i === 1 ? 'porta' : 'janela') : 'parede', i, 0, a, 0, 1);
      for (let j = 0; j < 2; j++) q(j ? 'janela' : 'parede', 0, j, a, 1);
    }
    const n = alt ? 4 : 2;
    for (const i of [0, 3]) q('empena', i, 0, n, 1, 1), q('empena', i, 1, n, 1, 0);
    for (let i = 0; i < 3; i++) q('telhado', i, 1, n), q('telhado', i, 0, n, 0, 2);
    return L;
  };
  const poe = (b, [k, i, j, n, d = 0, q = 0, o = 0], t, novo) => K.poe(b, { k, t, i, j, n, d, q, o }, novo);
  const casa = (t, yaw = 0, alt = 0, x, z) => { const b = base(yaw, x, z); for (const e of lista(alt)) poe(b, e, t); K.muda(b, true); return b; };
  const no = (b, x, Y, z) => [b.x + x * cos(b.yaw) + z * sin(b.yaw), b.y + Y, b.z - x * sin(b.yaw) + z * cos(b.yaw)];
  const bolsa = () => { g.inv.s.fill(null); ['martelo', 'bambu', 'corda', 'tabua', 'madeira', 'galho', 'galhoG', 'folhas', 'fibra', 'pedra', 'lingote', 'sucata'].forEach((id, i) => (g.inv.s[i] = { id, n: id === 'martelo' ? 1 : 400, ...(id === 'martelo' ? { d: 200 } : {}) })); g.inv.sel = 0; g.equip.sel = -1; };
  const cena = (h, yaw = PI) => { H.hora(h); E.clima('limpo'); H.at(LUG.x + 2.4, LUG.z + 9, yaw); limpa(); };
  // Olhar de quem constrói: rumo e altura até um ponto
  const mira = (P) => { const h = p.y + 1.62, dx = P[0] - p.x, dz = P[2] - p.z; return [Math.atan2(-dx, -dz), Math.atan2(P[1] - h, hyp(dx, dz))]; };
  const giro = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k;
  Object.assign(E.k, { casa, base, lista, poeP: poe, no, LUG });

  // Em primeira pessoa: a prévia procura o encaixe, gruda e a peça nasce ali
  const montando = (T, h, prontas, passos, dur, onde, fov = 74) => ({
    T, pre: 0,
    monta() {
      cena(h); const b = base(0); for (const e of prontas) poe(b, e, 'madeira'); K.muda(b, true);
      bolsa(); g.goto(...onde(b), PI, b.y + 0.05); C.first = true; C.k1 = 1; C.baseFov = C.fov = fov; g.player.visible = true; H.run(40);
      B.start(passos[0][0], 'madeira'); K.solta = false; const a = mira(no(b, ...passos[0][1])); C.yaw = a[0] - 0.75; C.pitch = a[1] + 0.05; H.run(12);
      return { b, y0: C.yaw, q0: C.pitch, i: -1, n: 0 };
    },
    antes(t, dt, o) {
      C.first = true; C.k1 = 1; g.focus = null; g.focusPull = null;
      const i = Math.min(passos.length - 1, Math.floor(t / dur)), u = t / dur - i, [k, P] = passos[i];
      if (i !== o.i) { o.i = i; o.a = C.yaw; o.p = C.pitch; o.f = 0; if (K.k !== k || B.mode?.k !== k) { K.t = 'madeira'; K.escolhe(k); } }
      const m = mira(no(o.b, ...P)), e = ease(clamp(u / 0.46));
      C.yaw = giro(o.a, m[0], e) + 0.006 * sin(t * 3); C.pitch = lerp(o.p, m[1], e) + 0.005 * sin(t * 4.1);
      if (u > 0.66 && !o.f) { o.f = 1; const q = B.mode; if (q?.p && q.ok !== false) { K.poe(q.b, { k: q.p.k, t: 'madeira', i: q.p.i, j: q.p.j, n: q.p.n, d: q.p.d, q: q.p.q, o: q.p.o }, true); o.n++; for (let s = 0; s < 5; s++) g.parts.dust(...no(o.b, P[0] + (s - 2) * 0.3, 0.1, P[2]), [0.5, 0.4, 0.28], 0.7); } else o.ruim = (o.ruim || '') + k + ':' + (q?.why || 'sem lugar') + ' '; }
    },
    nota: (o) => ({ n: o.n, ruim: o.ruim }),
  });
  const chao = lista(0).slice(0, 6);
  // "peça por peça": duas paredes e o canto, com calma
  PL.monta1 = montando(3.6, 16.4, chao, [['parede', [0, 1.2, -1.2]], ['parede', [2.4, 1.2, -1.2]], ['janela', [4.8, 1.2, -1.2]]], 1.2, (b) => { const q = no(b, 2.5, 0, 2.6); return [q[0], q[2]]; });
  // "igual ímã": rápido, girando pela casa
  PL.ima = montando(2.7, 16.4, [...chao, ['parede', 0, 0, 0, 0, 1], ['parede', 1, 0, 0, 0, 1], ['janela', 2, 0, 0, 0, 1]], [['parede', [6, 1.2, 0]], ['janela', [6, 1.2, 2.4]], ['parede', [4.8, 1.2, 3.6]], ['porta', [2.4, 1.2, 3.6]], ['parede', [0, 1.2, 3.6]]], 0.52, (b) => { const q = no(b, 2.0, 0, 1.0); return [q[0], q[2]]; }, 80);

  // Cinco materiais, a mesma volta de câmera
  const W = 0.30, MAT = ['palha', 'bambu', 'madeira', 'pedra', 'ferro'], T0 = [0, 10 / 24, 28 / 24, 45 / 24, 57 / 24];
  MAT.forEach((t, k) => {
    PL['mat_' + t] = {
      T: 1.5, pre: 14,
      monta() { cena(16.7); ver(false); const b = casa(t, 0.35, 0); H.run(8); return { b }; },
      cam(s, u, o) { const T = T0[k] + s, a = 0.35 + 1.5 * PI + 0.10 + 0.13 * T, c = no(o.b, ...MEIO); E.cam([c[0] + sin(a) * 9.4, o.b.y + 2.0 + 0.16 * T, c[2] + cos(a) * 9.4], [c[0], o.b.y + 1.75, c[2]], 44, { mao: 0.3, foco: [0.25, 9.2, 7, 0.1] }); },
    };
  });
  // Casa inteira subindo de uma vez
  PL.sobeC = {
    T: 2.8, pre: 10,
    monta() { cena(17.1); ver(false); const b = base(0.35), L = lista(1); for (const e of L.slice(0, 2)) poe(b, e, 'madeira'); K.muda(b, true); H.run(6); return { b, L, i: 2 }; },
    antes(t, dt, o) { const q = 2 + (o.L.length - 2) * clamp(t / 2.0); while (o.i < q) { const e = o.L[o.i++]; poe(o.b, e, 'madeira', true); const P = no(o.b, e[1] * G, e[3] * 1.2 + 0.2, e[2] * G); g.parts.dust(...P, [0.55, 0.45, 0.32], 1.0); } },
    cam(t, u, o) { const a = 0.35 + 1.5 * PI + 0.75 - 0.5 * u, c = no(o.b, ...MEIO), e = ease(u); E.cam([c[0] + sin(a) * lerp(10.5, 13.2, e), o.b.y + lerp(1.0, 4.4, e), c[2] + cos(a) * lerp(10.5, 13.2, e)], [c[0], o.b.y + lerp(1.2, 3.1, e), c[2]], 46, { mao: 0.6, foco: [0.1, 12, 12, 0.1] }); },
    nota: (o) => ({ i: o.i, n: o.b.L.size }),
  };
  // Dentro de casa, ao lado da caixa
  PL.dentro = {
    T: 1.4, pre: 24,
    monta() {
      cena(17.3); ver(false); const b = casa('madeira', 0.35, 0); const s = (k, x, z, r) => B.spawn(k, ...no(b, x, 0.02, z), b.yaw + r, {});
      s('caixa', 4.7, -0.45, 0); s('caixa', 3.4, -0.45, 0); s('cama', 0.0, 0.2, PI / 2); s('bancada', 5.3, 2.2, -PI / 2); const L = no(b, 3.3, 1.9, 0.9); (g.build.lights ??= []).push({ x: L[0], y: L[1], z: L[2], r: 7, c: [2.3, 1.35, 0.62] }); H.run(20); return { b };
    },
    cam(t, u, o) { E.cam(no(o.b, lerp(1.8, 2.15, u), lerp(1.15, 1.05, u), lerp(2.5, 2.15, u)), no(o.b, 4.4, 0.62, -0.3), 52, { mao: 0.5, near: 0.05, foco: [0.6, 2.4, 1.2, 0.2] }); },
  };
})();
