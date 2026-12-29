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
    t_ilha: {
      bpm: 80, m: 3, v: 0.42, curta: 1,
      sec: [
        ['Dm7 Dm7', { violao: ['arp', '0 1 2 3 2 1', 0.46], vidro: ['pad', [2, 3], 0.2] }],
        ['Dm7 G/B F C', { violao: ['arp', '0 1 2 3 2 1', 0.62], flauta: [A1, 0.66], cello: ['baixo', 0.6], cordas: ['pad', [1, 2, 3], 0.36], surdo: ['bat', 'x-----', 0.6], prato: ['bat', 'x-----------------------', 0.34] }],
        ['Dm G Em7 Am', { violao: ['arp', '0 1 2 3 2 1', 0.6], flauta: [A2, 0.66], cello: [oit(A2, -1), 0.72], cordas: ['pad', [1, 2, 3], 0.38], kalimba: ['arp', '4 6 7 5 7 6', 0.32], caxixi: ['bat', 'x.x.x.', 0.36], surdo: ['bat', 'x---x-', 0.55] }],
        ['F C Dm9', { violao: ['arp', '0 2 1 3 2 1', 0.58], flauta: [B1, 0.64], cello: ['F3/3 | G3/2 E3 | D3/3', 0.7], cordas: ['pad', [1, 2, 3], 0.36], kalimba: ['arp', '4 6 7 5 7 6', 0.26], caxixi: ['bat', 'x.x.x.', 0.3], surdo: ['bat', 'x-----', 0.5] }],
      ],
    },
    // Mistério: violoncelo sozinho, vidro e a lembrança do motivo em notas muito espaçadas
    t_misterio: {
      bpm: 80, m: 3, v: 0.44, curta: 1,
      sec: [
        ['Dm Dm Eb Dm Gm', { bordao: ['pedal', 'D2', 0.4], cello: ['-/2 A3 | F3/2 E3 | Eb3/3 | D3/3 | G3/2 D3', 0.66], vidro: ['pad', [3], 0.24], kalimba: ['D5/3 | -/3 | F5/3 | -/3 | A5/3', 0.4], arco: ['bat', '--------x---------------------', 0.24] }],
        ['Dm Eb Dm Dm Eb Dm', { bordao: ['pedal', 'D2', 0.46], cello: ['D3/1.5 F3/.5 E3 | Eb3/3 | -/3 | A2/2 D3 | Eb3/2 G3 | D3/3', 0.62], vidro: ['pad', [2, 3], 0.26], kalimba: ['-/3 | C6/3 | -/3 | D5/3 | F5/3 | -/3', 0.36], pele: ['bat', 'x-----------', 0.34], arco: ['bat', '------x-----------------x-----------', 0.24] }],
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
    // Voo: um grave que cresce devagar e um arco que arranha a cada clarão
    N('bordao', 24, 'D2', 20.4, 0.16);
    N('vidro', 60, 'A4', 5.5, 0.05); N('vidro', 176, ['A4', 'Bb4'], 5, 0.07, { eco: 0.4 });
    N('arco', 203, 60, 4, 0.16, { eco: 0.4 }); N('cordas', 250, ['D3', 'Eb4'], 5.0, 0.07);
    N('cello', 288, 'D2', 3.2, 0.24); N('cello', 326, 'Eb2', 2.0, 0.26); N('cello', 372, 'D2', 2.9, 0.3);
    N('cordas', 372, ['D4', 'A4', 'Eb5'], 5.9, 0.1); N('cordas', 440, ['E4', 'Bb4', 'F5'], 3.0, 0.12);
    for (let k = 0; k < 8; k++) N('surdo', 372 + k * 9, -1, 1, 0.16 + k * 0.012, { s: 0 });
    for (let k = 0; k < 9; k++) N('surdo', 440 + k * 7, -1, 1, 0.24 + k * 0.012, { s: 0 });
    // Preto: duas notas e o vazio
    N('vidro', 536, ['D4', 'A4'], 6.2, 0.1, { eco: 0.6 }); N('kalimba', 545, 'D5', 3, 0.2, { eco: 0.7, p: -0.2 }); N('kalimba', 581, 'A4', 3, 0.2, { eco: 0.7, p: 0.2 });
    // A ilha
    musica(X, 't_ilha', 682, { eco: 0.16 });
    // Debaixo d'água a música fica abafada
    X.fila.push(() => { const f = X.F.frequency; f.setValueAtTime(21000, q(1058)); f.exponentialRampToValueAtTime(620, q(1062)); f.setValueAtTime(620, q(1110)); f.exponentialRampToValueAtTime(21000, q(1116)); });
    // Mistério
    musica(X, 't_misterio', 1384, { eco: 0.34, s: 5, ate: 1966 });
    N('cordas', 1618, ['D4', 'Eb4'], 3.0, 0.05); N('cordas', 1762, ['A3', 'Bb3'], 2.3, 0.07); N('prato', 1690, -1, 1, 0.1);
    // As duas ordens: uma quente, outra que não resolve
    N('violao', 1966, ['F3', 'C4', 'E4', 'A4'], 3, 0.24, { eco: 0.3 }); N('cordas', 1966, ['F3', 'C4', 'A4'], 2.95, 0.13); N('flauta', 1975, 'A4', 1.0, 0.17, { eco: 0.3 }); N('flauta', 2000, 'C5', 1.5, 0.18, { eco: 0.3 });
    N('cello', 2038, 'Eb2', 3.4, 0.36); N('cordas', 2038, ['Eb3', 'A3', 'D4'], 3.35, 0.13); N('bordao', 2038, 'D2', 3.3, 0.24); N('arco', 2057, 60, 4, 0.2, { eco: 0.3 }); N('cordas', 2080, ['Eb4', 'Bb4'], 1.7, 0.09);
    // Montagem
    musica(X, 't_monta', 2120, { ate: 2250 });
    for (const f of [2120, 2140, 2160, 2180, 2200, 2220]) N('surdo', f, -1, 1, 0.42, { s: 0, eco: 0.2 });
    N('prato', 2120, -1, 1, 0.24); N('prato', 2220, -1, 1, 0.3);
    N('cordas', 2220, ['A4', 'Eb5', 'Bb5'], 1.2, 0.13);
    // Câmera lenta: some o chão, fica o fôlego
    N('cordas', 2250, ['D5', 'Eb5'], 1.25, 0.09, { eco: 0.4 }); N('cello', 2250, 'D2', 1.25, 0.34);
    N('surdo', 2280, -1, 1, 0.6, { s: 0, eco: 0.4 }); N('prato', 2280, -1, 1, 0.4, { eco: 0.2 }); N('cello', 2280, ['D2', 'D3'], 1.8, 0.4); N('cordas', 2280, ['D4', 'A4', 'D5', 'F5'], 1.8, 0.15); N('bordao', 2280, 'D2', 1.8, 0.34);
    // Título
    musica(X, 't_titulo', 2366, { eco: 0.5, s: 7 });
    N('cordas', 2480, ['D3', 'A3', 'D4'], 3.0, 0.12); N('cordas', 2510, ['F4', 'C5'], 1.75, 0.11); N('cordas', 2530, ['Eb5', 'A4'], 0.9, 0.12); N('cello', 2480, 'D2', 2.95, 0.34);
    N('kalimba', 2480, 'D5', 2, 0.2, { eco: 0.6 }); N('kalimba', 2498, 'F5', 2, 0.2, { eco: 0.6 }); N('kalimba', 2516, 'A5', 2, 0.22, { eco: 0.6 }); N('kalimba', 2534, 'C6', 2, 0.24, { eco: 0.6 });
  }

  // ---- Ambientes ----
  function ambiente(X) {
    const L = (nome, a, b, v, o = {}) => toca(X, nome, a, { ate: b, v, ...o });
    L('cabine', 0, 518, 0.9, { ent: 1.2, sai: 0.03, vol: [[264, 0.55, 0.15], [326, 0.3, 0.05], [440, 0.9, 0.03]] });
    L('cockpit', 326, 372, 0.9, { ent: 0.04, sai: 0.05 });
    L('vento', 372, 440, 0.7, { ent: 0.05, sai: 0.05 });
    L('alarme', 288, 372, 0.18, { ent: 0.1, sai: 0.05, lp: 1800 }); L('alarme', 440, 518, 0.5, { ent: 0.05, sai: 0.03 });
    L('submerso', 516, 640, 1.0, { ent: 0.1, sai: 1.4 });
    L('mar', 590, 796, 0.85, { ent: 1.6, sai: 0.5 }); L('palmas', 640, 900, 0.45, { ent: 1, sai: 0.3 });
    // Ilha
    L('mar', 788, 900, 0.8, { ent: 0.3, sai: 0.25 }); L('cachoeira', 896, 954, 0.9, { ent: 0.1, sai: 0.15 }); L('uivo', 950, 1008, 0.55, { ent: 0.1, sai: 0.15 });
    L('folhas', 1004, 1060, 0.7, { ent: 0.1, sai: 0.1 }); L('insetos', 1004, 1060, 0.35, { ent: 0.1, sai: 0.1 });
    L('submerso', 1060, 1114, 1.0, { ent: 0.04, sai: 0.06 }); L('folhas', 1112, 1224, 0.75, { ent: 0.08, sai: 0.15 }); L('cigarras', 1112, 1224, 0.22, { ent: 0.1, sai: 0.15 });
    L('lago', 1220, 1278, 0.8, { ent: 0.1, sai: 0.12 }); L('folhas', 1274, 1332, 0.65, { ent: 0.12, sai: 0.12 }); L('cigarras', 1274, 1332, 0.3, { ent: 0.12, sai: 0.12 }); L('grilos', 1328, 1392, 0.8, { ent: 0.1, sai: 0.5 }); L('fogo', 1339, 1388, 0.95, { ent: 0.08, sai: 0.35 });
    // Mistério
    L('mar', 1382, 1478, 0.65, { ent: 0.4, sai: 0.3 }); L('vento', 1384, 1476, 0.45, { ent: 1.5, sai: 0.3 });
    L('insetos', 1472, 1566, 0.4, { ent: 0.2, sai: 0.2 }); L('folhas', 1472, 1566, 0.4, { ent: 0.2, sai: 0.2 });
    L('mar', 1562, 1620, 0.6, { ent: 0.15, sai: 0.15 }); L('navio', 1562, 1620, 1.0, { ent: 0.1, sai: 0.2 });
    // Os grilos se calam quando a onça chega
    L('grilos', 1616, 1650, 0.8, { ent: 0.1, sai: 0.35 }); L('fogo', 1616, 1692, 0.32, { ent: 0.1, sai: 0.1 });
    L('cristal', 1688, 1818, 0.95, { ent: 0.2, sai: 0.2, vol: [[1724, 1.6, 0.08], [1764, 0.8, 0.3]] }); L('vento', 1814, 1854, 0.7, { ent: 0.1, sai: 0.1 });
    L('caverna', 1850, 1908, 1.0, { ent: 0.12, sai: 0.15 }); L('cristal', 1850, 1908, 0.6, { ent: 0.12, sai: 0.15 }); L('caverna', 1904, 1968, 0.6, { ent: 0.1, sai: 0.1 }); L('areiaVento', 1904, 1968, 0.4, { ent: 0.1, sai: 0.1 });
    // Dois bilhetes
    L('tocha', 1969, 2040, 1.0, { ent: 0.04, sai: 0.06 }); L('tocha', 1850, 1908, 0.5, { ent: 0.1, sai: 0.1 }); L('tocha', 2200, 2221, 0.6, { ent: 0.02, sai: 0.03 }); L('mar', 1966, 2040, 0.35, { ent: 0.1, sai: 0.1 });
    L('chuvaForte', 2038, 2122, 0.8, { ent: 0.04, sai: 0.05 }); L('vento', 2038, 2122, 0.7, { ent: 0.05, sai: 0.05 });
    // Montagem
    L('chuvaFolha', 2120, 2141, 0.9, { ent: 0.02, sai: 0.03 }); L('cristal', 2140, 2161, 0.7, { ent: 0.02, sai: 0.03 }); L('folhas', 2160, 2181, 0.6, { ent: 0.02, sai: 0.03 }); L('uivo', 2180, 2201, 1.0, { ent: 0.02, sai: 0.03 });
    L('caverna', 2200, 2221, 0.9, { ent: 0.02, sai: 0.03 }); L('vulcao', 2220, 2251, 1.0, { ent: 0.02, sai: 0.04 }); L('cristal', 2280, 2324, 1.0, { ent: 0.05, sai: 0.01, vol: [[2288, 2.2, 0.15]] });
    // Título
    L('mar', 2346, 2562, 0.6, { ent: 1.4, sai: 0.04 }); L('farol', 2486, 2562, 0.9, { ent: 0.8, sai: 0.04 });
    L('radioChiado', 2572, 2664, 0.6, { ent: 0.02, sai: 0.02 }); L('radioChiado', 328, 372, 0.12, { ent: 0.05, sai: 0.05 });
  }

  // ---- Efeitos, no quadro exato da imagem ----
  function efeitos(X) {
    const S = (nome, f, v = 1, o = {}) => toca(X, nome, f, { v, ...o });
    // Voo
    S('sinal', 8, 0.5); [46, 60, 75, 90].forEach((f, k) => S('passo_madeira', f, 0.3 + k * 0.08, { lp: 900 }));
    S('turbulencia', 176, 0.7, { i: 0 }); S('clarao', 176, 0.4, { i: 0 }); S('turbulencia', 203, 1, { i: 1 }); S('clarao', 203, 0.7, { i: 1, eco: 0.25 });
    S('desliga', 264, 1); S('sinal', 283, 0.7); S('mascaras', 288, 1); S('turbulencia', 292, 0.9, { i: 2 }); S('folego', 300, 0.7); S('turbulencia', 316, 0.8, { i: 0 }); S('turbulencia', 344, 0.7, { i: 1 });
    S('chave', 334, 0.6); S('chave', 352, 0.6);
    S('aviaoFora', 368, 1.1, { ate: 441, sai: 0.05 }); S('turbulencia', 440, 1, { i: 2 }); S('folego', 446, 0.9); S('queda', 447, 1, { i: 0 }); S('turbulencia', 470, 1, { i: 0 }); S('esforco', 476, 0.8); S('turbulencia', 490, 1, { i: 1 }); S('folego', 494, 0.9);
    S('queda', 507, 1.15, { i: 1 }); S('impactoG', 508, 1, { i: 0, r: 0.8 }); S('aguaInvade', 512, 1.1);
    // Preto
    for (const [f, v] of [[540, 1], [546, 0.7], [566, 0.9], [572, 0.6], [594, 0.7], [600, 0.5]]) S('coracao', f, v * 1.2);
    S('risca', 531, 0.22, { i: 0 }); S('risca', 581, 0.22, { i: 1 }); S('zumbido', 596, 0.5);
    // Despertar
    S('folego', 640, 1); S('tosse', 666, 0.9); S('gaivota', 676, 0.5, { p: 0.5, eco: 0.2 });
    S('roupa', 703, 0.9); S('passo_areia', 712, 0.8); S('esforco', 716, 0.6); S('roupa', 730, 0.8); S('passo_areia', 740, 0.8); S('passo_areia', 757, 0.7); S('gaivota', 764, 0.45, { p: -0.5, eco: 0.2 });
    // Ilha
    S('vento2', 792, 0.9, { eco: 0.2 }); S('gaivota', 826, 0.5, { p: 0.4 }); S('gaivota', 868, 0.35, { p: -0.6 }); S('arara', 884, 0.35, { p: -0.4 }); S('bemtevi', 914, 0.5, { p: 0.5 }); S('sabia', 930, 0.3, { p: -0.5 });
    for (const f of [954, 966, 979, 992, 1004]) S('passo_neve', f, 0.9);
    for (let k = 0; k < 20; k++) S('casco', 1012 + k * 2.1 + (k % 3) * 0.5, 0.75 - Math.abs(k - 9) * 0.035, { p: -0.7 + k * 0.07 });
    S('folhagem', 1014, 0.6, { p: -0.4 }); S('folhagem', 1030, 0.6, { p: 0.2 }); S('tucano', 1036, 0.35, { p: 0.5 });
    S('mergulho', 1057, 0.8); S('bolhas', 1066, 0.8); S('bracadaFunda', 1076, 0.8); S('bolhas', 1092, 0.6, { p: 0.3 }); S('bracadaFunda', 1099, 0.8);
    S('esforco', 1119, 0.5); S('machado', 1122.6, 1.1, { eco: 0.12 }); S('apara', 1124, 0.6); S('machado', 1149, 1.1, { eco: 0.12 }); S('racha', 1150, 1, { eco: 0.1 }); S('racha', 1163, 0.8); S('revoada', 1166, 0.7, { p: 0.4 }); S('copaCai', 1160, 0.9); S('tombaG', 1201.6, 1.25, { eco: 0.12 }); S('impactoP', 1201.6, 0.8);
    S('juriti', 1228, 0.4, { p: 0.5 }); S('recolhe', 1230, 0.7); S('peixeBate', 1241.5, 0.9); S('peixeBate', 1245.5, 0.9, { p: -0.2 }); S('peixeBate', 1250, 1); S('respingo', 1251.5, 0.8); S('peixeBate', 1257, 0.7); S('esforco', 1249, 0.5);
    S('montar', 1291.5, 1.1); [1300.4, 1306.2, 1312].forEach((f) => S('martelo', f, 0.95, { eco: 0.1 })); S('bemtevi', 1318, 0.35, { p: -0.5 }); S('risca', 1334, 0.6); S('acende', 1339.5, 1.15); S('lenha', 1360, 0.5); S('coruja', 1366, 0.5, { p: -0.5, eco: 0.4 });
    // Mistério
    S('onda', 1392, 0.4, { p: -0.3 }); S('urutau', 1418, 0.75, { p: 0.35, eco: 0.5 });
    S('dobradica', 1484, 0.5, { eco: 0.3, p: 0.3 }); S('passo_grama', 1492, 0.6); S('passo_grama', 1507, 0.6); S('papel', 1531, 0.9); S('papel', 1550, 0.6);
    S('desaba', 1580, 0.3, { lp: 900, eco: 0.4 }); S('chapa', 1598, 0.35, { eco: 0.5, p: -0.4 });
    S('pata', 1632, 0.9); S('pata', 1646, 0.9); S('pata', 1660, 1); S('oncaRosna', 1652, 0.8, { i: 0, eco: 0.15 }); for (const f of [1656, 1662, 1674, 1680]) S('coracao', f, 1.1);
    [1692, 1704, 1716].forEach((f) => S('passo_terra', f, 0.8)); S('pulso', 1724, 1.0, { eco: 0.2, ate: 1822, sai: 1.2 }); S('clarao', 1724, 0.6, { i: 0, eco: 0.3 }); S('impactoG', 1724, 0.6, { i: 1, r: 0.7, lp: 500 });
    S('oncaLonge', 1760, 0.45, { eco: 0.3 }); [1768, 1781, 1794, 1806].forEach((f) => S('pata', f, 1)); S('oncaRosna', 1792, 1, { i: 1, eco: 0.12 });
    S('coruja', 1826, 0.45, { p: 0.5, eco: 0.5 }); S('asaGrande', 1838, 0.4, { p: -0.4 });
    S('gota', 1856, 0.9, { eco: 0.9, p: -0.5 }); S('gota', 1871, 0.8, { eco: 0.9, p: 0.5 }); S('gota', 1889, 0.9, { eco: 0.9, p: 0.1 }); [1860, 1872, 1884, 1896].forEach((f) => S('passo_pedra', f, 0.7, { eco: 0.4 })); S('morcego', 1866.5, 0.4, { p: 0.6, eco: 0.7 }); S('morcego', 1870, 0.35, { p: 0.2, eco: 0.7 }); S('morcego', 1894, 0.4, { p: -0.5, eco: 0.7 });
    S('quebraPedra', 1908, 0.18, { lp: 700, eco: 0.6 }); S('impactoG', 1936, 0.75, { i: 2, r: 0.6, lp: 420, eco: 0.4 });
    // Dois bilhetes
    S('acende', 1968.4, 0.9, { r: 1.15 }); S('trovaoPerto', 2057.5, 1.15, { i: 0 }); S('trovaoPerto', 2094.5, 1.05, { i: 1, ate: 2140, sai: 0.8 }); S('onda', 2040, 0.6);
    // Montagem
    S('trovaoMeio', 2127.5, 0.7, { ate: 2164, sai: 0.8 }); [2121, 2127, 2133, 2139].forEach((f) => S('passo_lama', f, 1)); S('folego', 2124, 0.9);
    S('esforco', 2146, 0.8); S('picaretaPedra', 2149.4, 1.1); S('quebraCristal', 2149.4, 0.9, { ate: 2175, sai: 0.4 });
    S('javaliGrita', 2161, 0.9); S('casco', 2163, 0.9); S('casco', 2166, 0.9); S('esforco', 2168, 0.9); S('carne', 2170.6, 1.1); S('javali', 2174, 0.9);
    S('passo_neve', 2182, 1); S('tremeFrio', 2181, 0.9); S('passo_neve', 2194, 1);
    S('revoada', 2199, 1); S('asaRapida', 2202, 1, { p: 0.5 }); for (let k = 0; k < 7; k++) S('morcego', 2201 + k * 2.6, 0.9, { p: ((k * 5) % 7) / 3.5 - 1, eco: 0.3 });
    S('explosao', 2219, 1.1, { i: 0, ate: 2262, sai: 0.9 });
    S('folhagem', 2248, 0.8, { p: -0.6 }); S('oncaEsturra', 2252, 1.15, { i: 0, r: 0.82, eco: 0.2 }); for (const f of [2262, 2267, 2273]) S('coracao', f, 1.5);
    S('impactoG', 2280, 1.1, { i: 0, eco: 0.3 }); S('clarao', 2288, 1, { i: 0, ate: 2324, sai: 0.01 }); S('pulso', 2288, 1.2, { ate: 2324, sai: 0.01 }); S('explosao', 2300, 0.6, { i: 1, rev: 1, de: 5.9, ate: 2324, sai: 0.01, ent: 0.5 });
    // Título
    S('impactoG', 2366, 0.95, { i: 0, r: 0.55, lp: 600, eco: 0.5 }); S('onda', 2400, 0.35, { p: -0.3 });
    S('liga', 2480, 0.85, { eco: 0.3 }); S('buzina', 2500, 0.16, { lp: 500, eco: 0.5 });
    S('clarao', 2546, 0.5, { i: 1, ate: 2563, sai: 0.03, ent: 0.15 }); S('impactoG', 2560, 1.0, { i: 1, r: 0.6, eco: 0.6 });
    S('radioBip', 2571, 0.6, { i: 0 }); S('radioVoz', 2580, 0.95, { i: 1, ate: 2627, sai: 0.05 }); S('radioVoz', 2634, 0.95, { i: 0, ate: 2657, sai: 0.05 }); S('radioBip', 2660, 0.6, { i: 1 });
    S('radioVoz', 334, 0.2, { i: 2, ate: 366, sai: 0.05 });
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
