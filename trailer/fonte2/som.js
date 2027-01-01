// Trilha e desenho de som do trailer, só com instrumentos e sons do próprio jogo. Roda dentro da página do jogo.
// q(n) = instante, em segundos, do quadro n da linha do tempo
(() => {
  const FPS = 24, SR = 48000, q = (n) => n / FPS, A = __game.audio, B = A.bank, M = A.music, SC = __SOM.SCORES;
  B.open();
  B.max = 2e9;
  let semente = 417;
  const acaso = () => { semente = (semente + 0x6d2b79f5) >>> 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---- Partituras do trailer (mesma notação das músicas do jogo) ----
  const A1 = 'D4 F4 A4 | C5/2 B4 | A4/1.5 G4/.5 F4 | E4/3', A2 = 'D4 F4 A4 | D5/2 C5 | B4 A4 G4 | A4/3', B1 = 'A4 C5 D5 | E5/2 D5 | A4/3';
  const midi = (s) => { const m = /^([A-G](?:#|b)?)(\d)$/.exec(s); return { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 }[m[1]] + 12 * (+m[2] + 1); };
  const oit = (s, k) => s.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (+o + k));
  Object.assign(SC, {
// Vlog: violão, kalimba e percussão leve; as trocas do antes para o depois caem no tempo
    v_vlog: {
      bpm: 122.03, m: 4, v: 0.40, curta: 1,
      sec: [
        ['C9 G6 Am7 Fmaj7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.6], kalimba: ['-/.5 G5/.5 E5/.5 D5/.5 C5 D5 | -/.5 E5/.5 D5/.5 B4/.5 G4/2 | -/.5 C5/.5 E5/.5 G5/.5 A5 G5 | -/.5 E5/.5 C5/.5 D5/.5 C5/2', 0.5], caxixi: ['bat', 'x.x.x.x.', 0.36], udu: ['bat', 'x--x--x-', 0.5], surdo: ['bat', 'x---x---', 0.44] }],
        ['C9 G6 Am7 Fmaj7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.58], cello: ['baixo', 0.5], caxixi: ['bat', 'x.xxx.xx', 0.38], udu: ['bat', 'x--x-.x-', 0.5], surdo: ['bat', 'x---x---', 0.46], pele: ['bat', '--o---o-', 0.36], kalimba: ['C5/.5 E5/.5 G5 -/2 | B4/.5 D5/.5 G5 -/2 | C5/.5 E5/.5 A5 -/2 | A4/.5 C5/.5 F5 E5/2', 0.42] }],
        ['C9 G6 Am7 Fmaj7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.58], cello: ['baixo', 0.52], kalimba: ['-/.5 G5/.5 E5/.5 D5/.5 C5 D5 | -/.5 E5/.5 D5/.5 B4/.5 G4/2 | -/.5 C5/.5 E5/.5 G5/.5 A5 G5 | -/.5 E5/.5 C5/.5 D5/.5 C5/2', 0.46], caxixi: ['bat', 'x.xxx.xx', 0.38], udu: ['bat', 'x--x--x-', 0.5], surdo: ['bat', 'x---x---', 0.46], pele: ['bat', '--o---oo', 0.38] }],
        ['C9 G6 Am7 Fmaj7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.56], cello: ['baixo', 0.5], caxixi: ['bat', 'x.x.x.x.', 0.34], udu: ['bat', 'x--x--x-', 0.48], surdo: ['bat', 'x---x---', 0.44] }],
        ['C9 G6 Am7 Fmaj7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.58], cello: ['baixo', 0.52], kalimba: ['C5/.5 E5/.5 G5 -/2 | B4/.5 D5/.5 G5 -/2 | C5/.5 E5/.5 A5 -/2 | A4/.5 C5/.5 F5 E5/2', 0.44], caxixi: ['bat', 'x.xxx.xx', 0.38], udu: ['bat', 'x--x-.x-', 0.5], surdo: ['bat', 'x---x---', 0.46], pele: ['bat', '--o---oo', 0.38] }],
        ['C9 G6', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.56], cello: ['baixo', 0.5], kalimba: ['-/.5 G5/.5 E5/.5 D5/.5 C5 D5 | -/.5 E5/.5 D5/.5 B4/.5 G4/2', 0.46], caxixi: ['bat', 'x.xxx.xx', 0.36], udu: ['bat', 'x--x--x-', 0.48], surdo: ['bat', 'x---x---', 0.44] }],
      ],
    },
    // Montagem: 144 batidas por minuto, dez quadros por tempo
    t_monta: {
      bpm: 144, m: 4, v: 0.5, curta: 1,
      sec: [
        ['Dm Dm Eb', {
          surdo: ['bat', 'x-xx-xx-', 0.74], pele: ['bat', 'o..o..oo', 0.56], udu: ['bat', 'x--x--x-', 0.46], caxixi: ['bat', 'xxxxxxxx', 0.42],
          cello: ['D2/.5 D2/.5 F2/.5 D2/.5 D2/.5 Eb2/.5 D2/.5 C2/.5 | D2/.5 D2/.5 F2/.5 D2/.5 G2/.5 F2/.5 Eb2/.5 D2/.5 | Eb2/.5 Eb2/.5 G2/.5 Eb2/.5 Eb2/.5 F2/.5 Eb2/.5 D2/.5', 0.8],
          cordas: ['D4+A4/4 | F4+C5/4 | G4+D5+Eb5/4', 0.44], berimbau: ['bat', '..x-o-x-', 0.3],
        }],
      ],
    },
    // O que vem por aí: o motivo da ilha (ré, fá, lá, dó) em cima da mesma batida
    v_vem: {
      bpm: 144, m: 4, v: 0.46, curta: 1,
      sec: [
        ['Dm F C G', { surdo: ['bat', 'x---x-x-', 0.62], pele: ['bat', '--o---o-', 0.5], caxixi: ['bat', 'x.xxx.xx', 0.4], cello: ['D2/.5 D2/.5 D3/.5 D2/.5 D2/.5 D2/.5 D3/.5 C3/.5 | F2/.5 F2/.5 F3/.5 F2/.5 F2/.5 F2/.5 F3/.5 E3/.5 | C2/.5 C2/.5 C3/.5 C2/.5 C2/.5 C2/.5 C3/.5 B2/.5 | G2/.5 G2/.5 G3/.5 G2/.5 G2/.5 G2/.5 G3/.5 A3/.5', 0.6], cordas: ['pad', [1, 2, 3], 0.32], kalimba: ['arp', '4 6 7 5 7 6 4 6', 0.34] }],
        ['Dm F C G', { surdo: ['bat', 'x-x-x-x-', 0.66], pele: ['bat', '--o-.-oo', 0.52], caxixi: ['bat', 'xxxxxxxx', 0.42], udu: ['bat', 'x--x--x-', 0.44], cello: ['D2/.5 D2/.5 D3/.5 D2/.5 D2/.5 D2/.5 D3/.5 C3/.5 | F2/.5 F2/.5 F3/.5 F2/.5 F2/.5 F2/.5 F3/.5 E3/.5 | C2/.5 C2/.5 C3/.5 C2/.5 C2/.5 C2/.5 C3/.5 B2/.5 | G2/.5 G2/.5 G3/.5 G2/.5 G2/.5 G2/.5 G3/.5 A3/.5', 0.64], cordas: ['pad', [1, 2, 3], 0.4], flauta: ['D5/2 F5/2 | A5/3 G5 | E5/2 G5/2 | D5/4', 0.34], kalimba: ['arp', '4 6 7 5 7 6 4 6', 0.34] }],
        ['Dm F C G', { surdo: ['bat', 'x-xxx-xx', 0.72], pele: ['bat', 'o-o-.ooo', 0.56], caxixi: ['bat', 'xxxxxxxx', 0.44], udu: ['bat', 'x--x--xx', 0.48], cello: ['D2/.5 D2/.5 D3/.5 D2/.5 D2/.5 D2/.5 D3/.5 C3/.5 | F2/.5 F2/.5 F3/.5 F2/.5 F2/.5 F2/.5 F3/.5 E3/.5 | C2/.5 C2/.5 C3/.5 C2/.5 C2/.5 C2/.5 C3/.5 B2/.5 | G2/.5 G2/.5 G3/.5 G2/.5 G2/.5 G2/.5 G3/.5 A3/.5', 0.7], cordas: ['pad', [1, 2, 3], 0.48], flauta: ['D5 F5 A5 C6 | A5/3 G5 | E5 G5 C6 E6 | D6/4', 0.4], kalimba: ['arp', '4 6 7 5 7 6 4 6', 0.36] }],
      ],
    },
    // Título: o motivo inteiro, quase parado
    t_titulo: {
      bpm: 60, m: 4, v: 0.46, curta: 1,
      sec: [['Dm9 Dm9', { kalimba: ['D5 F5 A5 C6 | -/2 A5/2', 0.5], violao: ['D3+A3+D4/4 | -/4', 0.52], vidro: ['pad', [1, 2, 3], 0.26], cello: ['D3/4 | A2/4', 0.5], cordas: ['pad', [1, 2], 0.2], bordao: ['pedal', 'D2', 0.34] }]],
    },
  });

  // ---- Uma faixa: contexto próprio, eco e agendamento ----
  function faixa(T) {
    const C = new OfflineAudioContext(2, Math.ceil(SR * T), SR), G = (v, to) => { const n = C.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    const out = G(0.5, C.destination), F = C.createBiquadFilter();
    F.type = 'lowpass'; F.frequency.value = 21000; F.Q.value = 0.3; F.connect(out);
    // Eco de sala grande
    const n = Math.floor(SR * 3.4), ir = C.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0, e = 0; for (let i = 0; i < n; i++) { const u = i / n, k = 1 - Math.exp((-6.283 * (5200 * (1 - u) ** 2 + 260)) / SR); y += (acaso() * 2 - 1 - y) * k; d[i] = y * Math.exp(-6.4 * u) * Math.min(1, i / (SR * 0.02)); e += d[i] * d[i]; } const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; }
    const rev = C.createConvolver(); rev.normalize = false; rev.buffer = ir; rev.connect(G(0.9, out));
    return { C, G, out, F, rev, bus: F, espera: [], fila: [] };
  }
  const avesso = new Map();
  function toca(X, nome, n, o = {}) {
    const S = B.sons[nome];
    if (!S) throw new Error('som? ' + nome);
    const i = o.i ?? Math.floor(acaso() * S.v.length), e = B.get(nome, i, X.C);
    X.espera.push(e.wait);
    X.fila.push(() => {
      const C = X.C, t = Math.max(0, typeof n === 'number' ? q(n) : n.t), s = C.createBufferSource(), a = C.createGain(), r = o.r || 1;
      let buf = e.buf;
      if (o.rev) {
        const k = nome + i;
        if (!avesso.has(k)) { const b = C.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate); for (let c = 0; c < buf.numberOfChannels; c++) b.getChannelData(c).set(Float32Array.from(buf.getChannelData(c)).reverse()); avesso.set(k, b); }
        buf = avesso.get(k);
      }
      s.buffer = buf; s.playbackRate.value = r;
      const v = e.g * (o.v ?? 1), len = e.dur / r, ent = o.ent ?? (S.loop ? 0.25 : 0), sai = o.sai ?? (S.loop ? 0.3 : 0.06);
      let fim;
      if (S.loop) { s.loop = true; s.loopStart = e.m; s.loopEnd = e.m + e.dur; fim = q(o.ate); } else fim = o.ate ? Math.min(q(o.ate), t + len) : t + len;
      a.gain.value = 0;
      a.gain.setValueAtTime(ent ? 0 : v, t);
      if (ent) a.gain.linearRampToValueAtTime(v, t + ent);
      for (const [f, k, d] of o.vol || []) a.gain.setTargetAtTime(v * k, q(f), d || 0.12);
      if (S.loop || o.ate) { if (!o.vol) a.gain.setValueAtTime(v, Math.max(t + ent, fim - sai)); a.gain.setTargetAtTime(0, Math.max(t + ent, fim - sai), sai / 3); }
      s.connect(a);
      let u = a;
      if (o.lp || o.hp) { const f = C.createBiquadFilter(); f.type = o.lp ? 'lowpass' : 'highpass'; f.frequency.value = o.lp || o.hp; f.Q.value = 0.5; u.connect(f); u = f; }
      if (o.p) { const d = C.createStereoPanner(); d.pan.value = o.p; u.connect(d); u = d; }
      u.connect(X.bus);
      if (o.eco) u.connect(X.G(o.eco, X.rev));
      s.start(t, S.loop ? e.m + (o.de ?? acaso() * e.dur * 0.6) : o.de || 0);
      s.stop(fim + sai * 1.5 + 0.02);
    });
  }
  function musica(X, id, n, o = {}) {
    const P = __SOM.compile(id, o.s || 3), to = X.G(o.v ?? 1, X.bus);
    if (o.eco) to.connect(X.G(o.eco, X.rev));
    for (const e of P.ev) {
      const [i] = M.sample(e), b = B.get('m_' + e.inst, i, X.C);
      X.espera.push(b.wait);
      X.fila.push(() => { const t = q(n) + e.t; if (o.ate && t > q(o.ate)) return; M.note(X.C, to, o.ate ? { ...e, d: Math.min(e.d, Math.max(0.1, q(o.ate) - t)) } : e, t); });
    }
    return to;
  }
  const nota = (X, inst, n, notas, d, v, o = {}) => {
    const to = X.G(1, X.bus);
    if (o.eco) to.connect(X.G(o.eco, X.rev));
    for (const x of [].concat(notas)) {
      const e = { inst, n: !B.sons['m_' + inst].hz ? -1 : typeof x === 'string' ? midi(x) : x, d, v, p: o.p || 0, s: o.s || 0 }, [i] = M.sample(e), b = B.get('m_' + inst, i, X.C);
      X.espera.push(b.wait);
      X.fila.push(() => M.note(X.C, to, e, q(n)));
    }
  };

  // ---- Música ----
  function trilha(X) {
    const N = (...a) => nota(X, ...a);
    // A: a madrugada. Um grave que cresce e o vidro que sobe até a turbina
    N('bordao', 0, 'D2', 10.6, 0.26); N('vidro', 14, ['D4', 'A4'], 6, 0.09, { eco: 0.5 }); N('vidro', 118, ['A4', 'Bb4'], 5, 0.1, { eco: 0.4 }); N('arco', 131, 60, 4, 0.2, { eco: 0.4 });
    N('cello', 62, 'D2', 3.2, 0.2); N('cello', 134, 'Eb2', 2.2, 0.28); N('cello', 178, 'D2', 3.2, 0.36); N('cordas', 176, ['D4', 'Eb4', 'A4'], 3.3, 0.1); N('cordas', 214, ['E4', 'Bb4', 'F5'], 1.7, 0.14);
    for (let k = 0; k < 11; k++) N('surdo', 180 + k * 6.4, -1, 1, 0.16 + k * 0.03, { s: 0 });
    // Pausa: quase nada
    N('kalimba', 304, 'A4', 2, 0.14, { eco: 0.5 }); N('kalimba', 326, 'E5', 2, 0.12, { eco: 0.5 });
    [350, 360, 370, 380, 390, 400].forEach((f, k) => { N('surdo', f, -1, 1, 0.34 + k * 0.05, { s: 0 }); N('pele', f + 5, -1, 1, 0.16 + k * 0.03); }); N('prato', 413, -1, 1, 0.3); N('surdo', 413, -1, 1, 0.7, { s: 0, eco: 0.3 }); N('cordas', 413, ['C4', 'G4', 'E5'], 0.7, 0.12);
    // B: antes e depois
    musica(X, 'v_vlog', 428, { eco: 0.1, s: 4, ate: 1469 });
    for (const [f, k] of [[507, 1], [666, 1], [786, 0.9], [848, 0.9], [982, 1.1], [1138, 1.3], [1246, 1], [1277, 0.8], [1349, 1]]) { N('surdo', f, -1, 1, 0.5 * k, { s: 0, eco: 0.15 }); N('kalimba', f, ['C5', 'E5', 'G5'], 1.6, 0.17 * k, { eco: 0.3 }); N('prato', f, -1, 1, 0.12 * k); }
    // O jogo preto abafa a música até consertar
    X.fila.push(() => { const f = X.F.frequency; f.setValueAtTime(21000, q(1046)); f.exponentialRampToValueAtTime(330, q(1072)); f.setValueAtTime(330, q(1133)); f.exponentialRampToValueAtTime(21000, q(1138)); });
    N('cello', 1072, ['D2', 'Eb2'], 2.4, 0.4);
    // C: o chão some
    N('bordao', 1469, 'D2', 8, 0.3); N('vidro', 1474, ['D4', 'A4'], 5, 0.1, { eco: 0.6 }); N('cello', 1513, 'D2', 3, 0.3); N('kalimba', 1577, 'A5', 2, 0.2, { eco: 0.6 }); N('kalimba', 1592, 'E5', 2, 0.16, { eco: 0.6 });
    N('cordas', 1612, ['D4', 'Eb4'], 2.0, 0.09, { eco: 0.3 }); N('cello', 1624, 'Eb2', 1.5, 0.34);
    // Queda
    N('surdo', 1660, -1, 1, 0.8, { s: 0, eco: 0.3 }); N('cello', 1660, ['D2', 'D3'], 2.4, 0.5); N('cordas', 1660, ['D4', 'Eb4', 'A4'], 3.0, 0.16);
    for (let k = 0; k < 18; k++) { N('surdo', 1686 + k * 10 - (k > 11 ? (k - 11) * 3 : 0), -1, 1, 0.34 + k * 0.02, { s: 0 }); N('pele', 1691 + k * 10 - (k > 11 ? (k - 11) * 3 : 0), -1, 1, 0.24 + k * 0.012); }
    N('cello', 1716, 'Eb2', 1.6, 0.46); N('cello', 1752, 'D2', 1.6, 0.5); N('cordas', 1716, ['Eb4', 'Bb4', 'F5'], 2.4, 0.14); N('cordas', 1774, ['E4', 'Bb4', 'F5', 'D6'], 3.0, 0.17); N('cello', 1788, ['Eb2', 'D3'], 2.4, 0.5); N('prato', 1800, -1, 1, 0.3); N('prato', 1816, -1, 1, 0.34);
    // Mecânicas: dez quadros por tempo
    musica(X, 't_monta', 1857, { ate: 2037, s: 3 }); musica(X, 't_monta', 1977, { ate: 2037, s: 4 });
    N('prato', 1857, -1, 1, 0.42); [1857, 1877, 1897, 1937, 1957, 1987, 2007, 2017].forEach((f) => N('surdo', f, -1, 1, 0.6, { s: 0, eco: 0.2 }));
    ['D5', 'F5', 'A5', 'C6', 'D6'].forEach((x, k) => N('kalimba', 1959 + k * 4, x, 1.2, 0.22, { eco: 0.3 }));
    // D: o que vem
    musica(X, 'v_vem', 2037, { eco: 0.14, s: 6, ate: 2536 });
    N('prato', 2037, -1, 1, 0.4); [2088, 2173, 2341, 2355, 2400, 2436, 2446, 2469, 2478, 2496, 2506].forEach((f) => N('surdo', f, -1, 1, 0.5, { s: 0 })); [2224, 2232, 2251, 2267, 2280].forEach((f, k) => { N('surdo', f, -1, 1, 0.66, { s: 0, eco: 0.15 }); N('kalimba', f, ['D5', 'F5', 'A5', 'C6', 'D6'][k], 1.5, 0.3, { eco: 0.3 }); });
    N('prato', 2294, -1, 1, 0.24); N('prato', 2534, -1, 1, 0.5, { eco: 0.3 }); N('surdo', 2534, -1, 1, 0.9, { s: 0, eco: 0.4 }); N('cordas', 2534, ['D4', 'A4', 'D5', 'F5'], 1.2, 0.22, { eco: 0.5 }); N('cello', 2534, ['D2', 'D3'], 1.3, 0.55, { eco: 0.3 });
    // E: o mistério
    N('bordao', 2576, 'D2', 10, 0.3); N('vidro', 2596, ['D4', 'Eb4'], 6, 0.09, { eco: 0.7 }); N('cello', 2640, 'D2', 3.4, 0.3, { eco: 0.3 }); N('arco', 2660, 60, 4, 0.2, { eco: 0.6 }); N('kalimba', 2676, 'D5', 3, 0.18, { eco: 0.8, p: -0.2 }); N('kalimba', 2688, 'Eb5', 3, 0.14, { eco: 0.8, p: 0.2 });
    N('cello', 2702, 'Eb2', 2.6, 0.38); N('cordas', 2706, ['D4', 'Eb4', 'A4'], 2.2, 0.08, { eco: 0.4 }); N('cordas', 2754, ['Eb4', 'A4', 'D5'], 1.9, 0.12, { eco: 0.3 }); N('cello', 2754, ['D2', 'Eb2'], 1.9, 0.44); N('arco', 2762, 60, 4, 0.26, { eco: 0.5 });
    // Título
    N('surdo', 2800, -1, 1, 0.9, { s: 0, eco: 0.6 }); N('cello', 2800, 'D2', 2.7, 0.42); N('bordao', 2800, 'D2', 2.8, 0.36); N('kalimba', 2806, 'D5', 2, 0.24, { eco: 0.7 }); N('kalimba', 2816, 'F5', 2, 0.22, { eco: 0.7 }); N('kalimba', 2826, 'A5', 2, 0.22, { eco: 0.7 }); N('kalimba', 2840, 'Eb6', 2, 0.24, { eco: 0.9 }); N('vidro', 2806, ['D4', 'A4'], 2.4, 0.1, { eco: 0.5 });
  }

  // ---- Ambientes ----
  function ambiente(X) {
    const L = (nome, a, b, v, o = {}) => toca(X, nome, a, { ate: b, v, ent: 0.04, sai: 0.05, ...o });
    L('vento', 0, 63, 0.5, { ent: 0.8 }); L('cabine', 61, 175, 1.0); L('vento', 173, 249, 0.8); L('cristal', 131, 175, 0.5, { lp: 2400 }); L('cristal', 173, 249, 1.3, { vol: [[186, 1.0, 0.1], [240, 1.8, 0.1]] }); L('motorFogo', 247, 256, 1.0);
    L('radioChiado', 255, 303, 0.55); L('radioChiado', 302, 428, 0.10);
    // Antes e depois
    L('vento', 428, 604, 0.4); L('cabine', 604, 689, 0.6); L('folhas', 688, 876, 0.55); L('cigarras', 688, 876, 0.14); L('mar', 875, 1005, 0.6, { sai: 0.3 }); L('cabine', 1151, 1265, 0.35, { lp: 900 }); L('folhas', 1151, 1265, 0.3); L('cabine', 1287, 1349, 0.45); L('folhas', 1348, 1470, 0.45); L('mar', 1348, 1470, 0.25);
    // Queda
    L('vento', 1469, 1607, 0.7, { ent: 0.4 }); L('cabine', 1534, 1607, 0.2, { lp: 700 }); L('vento', 1606, 1661, 0.8); L('cristal', 1606, 1661, 0.5, { ent: 0.6 });
    L('cabine', 1660, 1687, 0.9); L('motorFogo', 1660, 1687, 1.0); L('motorFogo', 1686, 1717, 1.1); L('cabine', 1716, 1735, 1); L('panico', 1716, 1735, 1.1); L('motorFogo', 1716, 1735, 0.6); L('cockpit', 1734, 1753, 1); L('alarme', 1734, 1753, 0.8); L('terreno', 1734, 1753, 0.9, { de: 0 });
    L('motorFogo', 1752, 1789, 0.8); L('vento', 1752, 1844, 1.0); L('motorFogo', 1788, 1844, 0.7); L('panico', 1842, 1852, 1.3); L('cabine', 1842, 1852, 1.4);
    // Mecânicas
    L('folhas', 1857, 1988, 0.6); L('insetos', 1857, 1898, 0.3); L('cigarras', 1897, 1988, 0.18); L('lago', 1986, 2008, 0.9); L('fogo', 2006, 2018, 1.4); L('grilos', 2006, 2018, 0.7); L('folhas', 2016, 2036, 0.6);
    // O que vem
    L('mar', 2034, 2089, 0.5); L('folhas', 2087, 2342, 0.4); L('fogo', 2340, 2356, 0.5); L('vento', 2354, 2375, 0.9); L('chuvaForte', 2373, 2401, 0.8); L('areiaVento', 2399, 2437, 0.5); L('mar', 2435, 2447, 1.2); L('uivo', 2445, 2470, 0.9); L('folhas', 2468, 2497, 0.6); L('uivo', 2495, 2507, 1.3); L('cristal', 2505, 2534, 0.9); L('mar', 2533, 2564, 0.5, { sai: 0.5 });
    // Mistério
    L('grilos', 2570, 2703, 0.55, { ent: 0.6, sai: 0.4 }); L('mar', 2570, 2800, 0.4, { ent: 0.8, sai: 0.01 }); L('caverna', 2700, 2800, 0.6, { ent: 0.3, sai: 0.01 }); L('cristal', 2580, 2800, 0.5, { ent: 0.8, sai: 0.01, vol: [[2596, 1.7, 0.05], [2606, 0.7, 0.3], [2676, 2.0, 0.05], [2688, 0.8, 0.3], [2708, 2.0, 0.05], [2722, 0.9, 0.3], [2758, 2.4, 0.05], [2768, 1.2, 0.3], [2788, 4.0, 0.15]] });
    L('caverna', 2806, 2866, 0.35, { ent: 0.6, sai: 0.3 });
  }

  // ---- Efeitos, no quadro exato da imagem ----
  function efeitos(X) {
    const S = (nome, f, v = 1, o = {}) => toca(X, nome, f, { v, ...o });
    const varre = (f, v = 1) => { S('vento2', f - 3, 1.5 * v, { r: 1.25 }); S('vento1', f, 1.1 * v); }, estala = (f, v = 1) => S('ui_toque', f, 0.9 * v, { r: 1.5 });
    // A
    S('aviaoFora', 2, 0.8, { ate: 64, sai: 0.1, lp: 1800 }); S('roupa', 62, 0.8); S('radioBip', 66, 0.35, { i: 0, r: 1.4 }); S('chave', 65, 0.4);
    S('turbulencia', 134, 0.6, { i: 0 }); S('clarao', 131, 0.7, { i: 0, eco: 0.3 }); S('vento2', 172, 1.3); S('estilhaco', 206, 1.0); S('clarao', 178, 0.7, { rev: 1, i: 1, de: 2.0, ate: 249, sai: 0.02, ent: 0.4 }); S('aviaoFora', 208, 0.8, { ate: 250, sai: 0.02 }); S('estilhaco', 245.5, 1.4);
    S('motorExplode', 248, 1.3, { ate: 257, sai: 0.02 }); S('impactoG', 248, 1.0, { i: 0, ate: 257, sai: 0.02 }); S('chave', 256, 1.2); S('desliga', 257, 0.9, { r: 1.6, ate: 268 });
    S('chave', 301, 1.3, { i: 0 }); [350, 360, 370, 380, 390, 400].forEach((f, k) => { S('chave', f, 0.9, { i: k % 2 }); S('vento1', f - 1, 0.9); }); S('impactoP', 413, 0.9, { i: 0 }); S('impactoG', 413, 0.45, { i: 1, lp: 500 });
    // Avião
    varre(428, 0.7); S('aviaoFora', 430, 0.45, { ate: 500, sai: 0.1, r: 1.25, lp: 2600 }); [473, 476, 479].forEach((f, k) => S('risca', f, 0.35, { i: k % 2, r: 1.5, ate: f + 6 }));
    varre(502); S('aviaoFora', 502, 0.8, { ate: 568, sai: 0.1, r: 0.85 }); S('risca', 519, 0.4, { r: 1.2, ate: 527 }); S('tine', 526, 0.4, { i: 0, r: 1.4 }); S('aviaoFora', 566, 1.5, { ate: 606, sai: 0.05, r: 1.1 }); S('vento2', 570, 1.6, { eco: 0.2 });
    // Interior: papelão
    S('papel', 606, 1.2, { i: 0 }); S('caiMole', 628, 1.4, { i: 0, r: 1.3 }); S('caiMole', 636, 1.5, { i: 1, r: 1.25 }); S('papel', 642, 1.1, { i: 1 }); varre(661); S('sinal', 668, 0.8);
    // Mão
    [689, 695.5, 702].forEach((f) => S('passo_grama', f, 0.9)); S('chave', 704, 1.0, { i: 0, r: 1.2 }); S('risca', 704.5, 0.45, { r: 1.4, ate: 712 }); S('risca', 712, 0.35, { i: 1, r: 1.6, ate: 718 }); [727, 745, 763].forEach((f, k) => { S('vento1', f - 1, 1.1, { i: k }); S('pega', f + 1, 0.7, { i: k }); }); varre(783); S('pega', 788, 0.9); S('ui_ok', 789, 0.5);
    // Armas
    [809, 815, 821, 827].forEach((f, k) => S('caiMadeira', f, 0.3, { i: k % 3, r: 1.3 })); varre(844); S('tine', 849, 0.8, { i: 1, eco: 0.2 }); S('esforco', 864, 0.7); S('machado', 869, 1.3, { eco: 0.12 }); S('apara', 870, 0.7);
    // Pedra: dois segundos contra um estalo
    S('gaivota', 880, 0.3, { p: 0.5 }); S('roupa', 898, 1); for (let k = 0; k < 8; k++) S('chave', 898 + k * 6, 0.55, { i: k % 2, r: 1.35 }); S('pega', 907.5, 0.8); S('ui_nao', 943, 0.9);
    S('vento1', 980, 1.4); S('pega', 983, 1.3); S('ui_pega', 985, 1.2); S('impactoP', 982, 0.5, { i: 1, r: 1.3 }); S('ui_ok', 989, 0.8);
    // Celular
    varre(1007); S('ui_abrir', 1018, 0.7); S('ui_toque', 1030, 0.8); S('desliga', 1053, 1.2, { ate: 1092 }); S('impactoG', 1072, 1.0, { i: 1, r: 0.8, lp: 900 }); S('impactoP', 1090, 0.8, { i: 0, lp: 900 }); S('impactoP', 1112, 0.9, { i: 1, lp: 900 }); S('liga', 1132, 0.9, { ate: 1156 }); varre(1136); S('ui_ok', 1141, 1.0);
    // Banco na porta
    [1155, 1164, 1173, 1182, 1191, 1199].forEach((f) => S('passo_metal', f, 0.8)); S('tombo', 1201.5, 1.1); S('chave', 1202, 1.0, { i: 0, r: 1.2 }); S('risca', 1203, 0.45, { r: 1.4, ate: 1211 }); S('risca', 1213, 0.35, { i: 1, r: 1.6, ate: 1219 }); varre(1243, 1.3); S('arrasta', 1241, 0.5, { r: 1.6, ate: 1256 }); [1250, 1259].forEach((f) => S('passo_metal', f, 0.8));
    // Menu e relógio
    S('ui_pagina', 1265, 0.8); varre(1273); S('ui_abrir', 1276, 0.9); S('risca', 1316, 0.4, { r: 1.4, ate: 1324 }); S('risca', 1325, 0.32, { i: 1, r: 1.6, ate: 1331 }); [1382, 1398, 1414].forEach((f, k) => S('risca', f, 0.28, { i: k % 2, r: 1.8, ate: f + 6 })); S('roupa', 1349, 1); S('vento1', 1350, 0.9); S('radioBip', 1366, 0.35, { r: 1.3 });
    [1380, 1398, 1414, 1433].forEach((f, k) => S('radioBip', f, 0.4, { i: 0, r: 1.25 + k * 0.08 })); S('vento1', 1446, 0.8);
    // Queda
    S('aviaoFora', 1470, 0.9, { ate: 1540, r: 0.8, lp: 1500 }); S('risca', 1576, 0.4, { r: 1.4, ate: 1584 }); S('risca', 1585, 0.32, { i: 1, r: 1.6, ate: 1591 }); [1612, 1618, 1632, 1638, 1649, 1654].forEach((f) => S('coracao', f, 1.5)); S('cinto', 1648, 1.0); S('clarao', 1620, 0.8, { rev: 1, i: 1, de: 2.2, ate: 1661, sai: 0.01, ent: 0.8 }); S('estilhaco', 1658, 1.2);
    S('motorExplode', 1660, 1.35); S('impactoG', 1660, 0.9, { i: 0 }); S('gritos', 1668, 0.7, { i: 0, ate: 1700, sai: 0.3 }); S('capoVoa', 1677, 0.9); S('asaExplode', 1705, 1.3); S('motorExplode', 1708, 0.6, { r: 1.1 });
    S('trinca', 1718, 1.4); S('turbulencia', 1720, 1.2, { i: 0 }); S('mascaras', 1728, 0.8); S('turbulencia', 1742, 1.1, { i: 1 }); S('esforco', 1738, 0.8); S('aviaoFora', 1752, 1.2, { ate: 1790, sai: 0.1 }); S('despenca', 1753, 1.0, { ate: 1846 }); S('gritos', 1776, 0.6, { i: 1, ate: 1830, sai: 0.3 });
    S('chapa', 1776, 0.9, { eco: 0.2 }); S('rasga', 1798, 1.35, { i: 0, eco: 0.1 }); S('impactoG', 1800, 0.8, { i: 2 }); S('rasga', 1816, 0.9, { i: 1 }); S('aviaoFora', 1816, 1.3, { ate: 1846, r: 1.3 }); S('impactoG', 1849, 1.35, { i: 0 }); S('aguaInvade', 1849, 0.8, { ate: 1860, sai: 0.1 });
    // Mecânicas
    S('machado', 1858, 1.2); S('racha', 1859, 1.2, { i: 0 }); S('vento1', 1863, 1.0); S('racha', 1864, 1.0, { i: 1 }); S('copaCai', 1864, 1.2, { ate: 1880, sai: 0.2 }); S('tombaG', 1874.5, 1.1, { ate: 1896, sai: 0.3 }); S('revoada', 1866, 0.5);
    S('esforco', 1886, 0.6); S('picaretaPedra', 1893.5, 1.4); S('minerio', 1894, 0.8); S('vento1', 1901, 0.8); S('enxada', 1907.5, 1.5); S('passo_terra', 1909, 0.9); S('enxada', 1909, 0.7, { r: 0.85 }); S('vento1', 1930, 0.6);
    S('roupa', 1939, 0.9); S('planta', 1950, 1.7); S('passo_terra', 1951, 0.7); S('folhagem', 1958, 0.9, { i: 0 }); S('folhagem', 1970, 0.9, { i: 1 }); S('arranca', 1982, 1.4); S('ui_pega', 1984, 1.0);
    S('peixeBate', 1988, 1); S('recolhe', 1987, 1); S('peixeBate', 1996, 1.1); S('respingo', 2003, 1.2); S('chia', 2007, 1.4, { ate: 2018 }); S('lenha', 2008, 0.9);
    S('javaliGrita', 2017, 1.2); [2018, 2020.5, 2023, 2025.5].forEach((f) => S('casco', f, 1)); S('esforco', 2027, 1); S('carne', 2032.5, 1.4); S('javali', 2034, 0.9);
    // O que vem
    varre(2036, 1.2); S('impactoG', 2041, 0.6, { i: 1, lp: 700 }); S('gaivota', 2050, 0.35, { p: 0.5 }); S('bemtevi', 2070, 0.3, { p: -0.5 });
    [2109.6, 2134.6, 2160].forEach((f) => { S('montar', f, 1.1); S('martelo', f + 1, 1.0); S('martelo', f + 6, 0.8); }); [2180, 2195.5, 2212].forEach((f) => { S('trinco', f, 1.0); S('ui_toque', f, 1.3, { r: 1.7 }); S('montar', f, 1.1); });
    S('folhagem', 2224, 1.4); S('tora', 2232, 1.1, { r: 1.7 }); S('caiMadeira', 2251, 1.3); S('caiPedra', 2267, 1.5); S('chapa', 2280, 0.9, { eco: 0.1, ate: 2300, sai: 0.2 });
    for (let k = 0; k < 15; k++) S(k % 3 ? 'caiMadeira' : 'montar', 2295 + k * 2.9, 0.8, { r: 1.0 + k * 0.035 }); S('ui_ok', 2339, 0.9);
    S('dobradica', 2341, 1.0, { ate: 2356 }); S('trinco', 2343, 1.0); S('gelo', 2355, 1.2); S('vento2', 2354, 1.0); S('trovaoPerto', 2377, 1.3, { i: 0, ate: 2404, sai: 0.4 });
    S('bote', 2402, 1.0, { ate: 2437, sai: 0.1, r: 1.5 }); S('liga', 2400, 0.6, { ate: 2412 }); S('onda', 2436, 0.8, { ate: 2450, sai: 0.2 }); S('gaviao', 2449, 0.9, { eco: 0.3 }); S('vento2', 2446, 1.4);
    S('vento1', 2469, 1.6, { r: 1.3 }); for (let k = 0; k < 6; k++) S('casco', 2469 + k * 1.7, 0.9); S('javaliGrita', 2478, 1.2); for (let k = 0; k < 6; k++) S('casco', 2479 + k * 2.2, 1); S('impactoP', 2493, 1.2); S('tremeFrio', 2497, 1.2, { ate: 2512 }); S('passo_neve', 2498, 1.2); S('passo_neve', 2504, 1.2); S('oncaRosna', 2507, 1.2, { i: 0, eco: 0.2 });
    S('impactoG', 2534, 0.7, { i: 2, lp: 900 });
    // Mistério
    const bate = (f, v) => { S('coracao', f, 1.6 * v); S('coracao', f + 10, 1.1 * v); }; bate(2596, 1); bate(2676, 1.2); bate(2708, 1.1); bate(2758, 1.5); S('chapa', 2584, 0.25, { eco: 0.8, lp: 900, p: -0.4 }); S('dobradica', 2636, 0.3, { eco: 0.7, lp: 1500 }); S('gota', 2650, 0.8, { eco: 0.9, p: 0.5 }); S('coruja', 2612, 0.3, { eco: 0.6, p: -0.5 });
    S('pulso', 2676, 0.35, { eco: 0.4, ate: 2706, sai: 0.5 }); S('pulso', 2708, 1.0, { eco: 0.3, ate: 2752, sai: 0.5 }); S('clarao', 2711, 0.7, { i: 1, eco: 0.3, ate: 2745, sai: 0.3 }); S('explosao', 2738, 0.35, { i: 0, lp: 700, eco: 0.5, ate: 2766, sai: 0.6 });
    S('gota', 2766, 0.7, { eco: 0.9, p: -0.4 }); S('explosao', 2772, 0.8, { i: 1, rev: 1, de: 5.7, ate: 2800, sai: 0.01, ent: 0.7 }); S('estilhaco', 2790, 0.7);
    S('impactoG', 2800, 1.1, { i: 0, r: 0.6, lp: 700, eco: 0.5 }); bate(2840, 1.6);
  }

  // Grava as três faixas e devolve cada uma em 16 bits, pedaço por pedaço
  window.SOM = {
    async grava(quadros) {
      const T = q(quadros), r = {};
      const partes = { musica: trilha, ambiente, efeitos };
      for (const k in partes) {
        semente = 417 + k.length;
        const X = faixa(T);
        partes[k](X);
        await Promise.all(X.espera);
        for (const f of X.fila) f();
        const b = await X.C.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = new Float32Array(L.length * 2);
        let pico = 0;
        for (let i = 0; i < L.length; i++) { o[i * 2] = L[i]; o[i * 2 + 1] = R[i]; pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i])); }
        r[k] = new Uint8Array(o.buffer);
        r[k].pico = pico;
      }
      window.FAIXAS = r;
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [v.length, v.pico]]));
    },
    pedaco(k, i, n) { const v = window.FAIXAS[k].subarray(i, i + n); let s = ''; for (let j = 0; j < v.length; j += 8192) s += String.fromCharCode.apply(null, v.subarray(j, j + 8192)); return btoa(s); },
  };
})();
