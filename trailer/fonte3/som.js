// Trilha e desenho de som do trailer, só com instrumentos e sons do próprio jogo. Roda dentro da página do jogo.
// q(n) = instante, em segundos, do quadro n da linha do tempo
const TW = [28.8,37.9,57.2,59.2,70.7,72.6,107.9,114.4,127.5,135.2,140.1,148.1,152.8,156.9,159.2,163.2,173.3,220.1,225.7,236.7,278.1,281.5,286.3,288.6,290.5,306.2,313.6,313.6,319.8,333.1,349.3,359.3,363.2,368.9,372.0,387.7,390.6,396.3,400.2,405.2,420.7,425.1,434.4,444.5,455.5,458.9,473.6,474.8,478.4,484.5,493.4,513.7,521.8,526.7,531.4,537.6,577.2,583.7,591.2,624.6,626.5,634.6,644.4,648.6,653.4,672.2,679.1,698.7,701.1,712.1,723.2,725.5,742.1,743.8,751.2,759.3,765.8,771.3,786.5,788.3,791.2,795.8,799.5,807.6,816.7,823.4,828.5,855.9,862.2,866.9,872.8,875.2,892.1,894.4,899.4,908.6,921.9,931.6,933.2,939.0,954.4,962.8,966.3,985.6,1001.9,1016.8,1038.0,1039.6,1041.5,1059.7,1064.0,1073.4,1073.8,1079.3,1103.3,1105.0,1108.1,1111.6,1138.6,1143.6,1166.4,1168.7,1197.1,1197.8,1200.5,1207.0,1209.3,1230.7,1235.7,1236.8,1262.4,1286.4,1287.6,1342.7,1354.9,1359.5,1363.4,1378.6,1387.8,1389.3,1397.8,1400.8,1406.4,1420.5,1422.1,1465.3,1468.3,1485.4,1487.6,1519.9,1524.9,1528.1,1536.4,1539.9,1569.4,1571.6,1610.3,1617.3,1622.4,1626.1,1642.9,1651.4,1653.7,1676.3,1678.7,1683.7,1686.4,1693.1,1695.0,1715.7,1725.3,1726.5,1744.8,1766.9,1769.1,1771.4,1777.0,1779.6,1800.2,1801.9,1802.5,1811.3,1812.5,1828.4,1851.1,1853.5,1857.2,1861.2,1867.9,1870.8,1886.3,1889.8,1898.7,1901.9,1908.3,1910.1,1912.9,1915.5,1918.7,1934.0,1949.7,1952.8,1970.6,1974.9,1984.8,1988.0,1993.1,2004.8,2009.4,2018.3,2113.1,2120.7,2135.7,2143.0,2156.4,2164.1,2165.9,2182.2,2198.1,2208.1,2212.0,2228.4,2244.7,2260.6,2268.7,2270.1,2278.6,2289.8,2293.9,2309.6,2310.8,2312.2,2324.9,2333.7,2349.9,2358.6,2363.3,2400.2,2404.2,2411.3,2413.7,2420.5,2422.4,2434.3,2449.6,2458.7,2461.0,2481.1,2499.4,2506.7,2508.1,2515.6,2521.0,2527.0,2529.6,2546.8,2568.9,2570.6,2577.3,2580.0,2588.3,2591.9,2601.1,2603.8,2630.9,2658.6,2660.1,2661.8,2665.1,2668.4,2669.9,2676.9,2696.9,2714.2,2739.3,2746.2,2748.8,2764.4,2771.7,2774.4,2786.6,2789.0,2807.4,2810.4,2828.4,2836.1,2850.2,2858.8,2872.2,2874.4,2886.3,2889.1,2900.7,2926.9,2928.7,2952.7,2957.4,2969.2,3000.0,3001.4,3009.6,3013.1,3037.7,3042.8,3046.2,3050.4,3077.1,3077.1,3080.1,3085.1,3111.3,3126.9,3130.5,3133.6,3139.2,3158.1,3161.5,3166.8,3190.6,3193.4,3214.7,3216.0,3218.3,3221.8,3250.3,3254.4,3258.1,3262.3,3265.2,3274.1,3306.6,3310.2,3341.0,3347.5,3373.1,3373.8,3378.6,3382.9,3406.5,3413.2,3425.3,3431.7,3460.3,3461.8,3472.2,3473.1,3487.9,3498.4,3500.2,3522.8,3524.4,3529.1,3559.4,3561.4,3568.0,3577.4,3593.7,3595.6,3597.7,3605.4,3618.5,3623.0,3629.5,3634.6,3660.2,3660.8,3664.8,3667.0,3677.7,3693.6,3697.1,3706.3,3708.6,3715.6,3718.5,3761.1,3766.6,3771.9,3777.3,3780.1,3799.0,3807.0,3816.6,3821.1,3822.9,3828.1,3830.3,3851.0,3871.1,3899.2,3900.0,3906.3,3907.7,3919.5,3922.9,3945.4,3971.1,3974.2,3978.1,3987.2,3993.8,3998.2,4001.2,4043.7,4046.1,4053.3,4060.8,4062.6,4087.7,4094.3,4106.6,4108.5];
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
    if (!S) { console.warn('som? ' + nome); return; }
    const i = (o.i ?? Math.floor(acaso() * S.v.length)) % S.v.length, e = B.get(nome, i, X.C);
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
    const N = (...a) => nota(X, ...a), Z = (f, k = 0.6, e = 0.2) => N('surdo', f, -1, 1, k, { s: 0, eco: e });
    N('bordao', 0, 'D2', 11, 0.3); N('vidro', 20, ['D4', 'A4'], 6, 0.1, { eco: 0.5 }); N('cello', 62, 'D2', 4, 0.24); N('vidro', 120, ['A4', 'Bb4'], 5, 0.1, { eco: 0.4 }); N('cello', 150, 'Eb2', 2.8, 0.3); N('cordas', 168, ['D4', 'Eb4', 'A4'], 2.1, 0.12); Z(218, 1, 0.5); N('cordas', 219, ['E4', 'Bb4', 'F5'], 2, 0.14, { eco: 0.5 }); N('arco', 226, 60, 3, 0.2, { eco: 0.5 });
    const H = [['A2', 'E3', 'A3', 'C4', 'E4'], ['F2', 'C3', 'A3', 'C4', 'F4'], ['C3', 'G3', 'C4', 'E4', 'G4'], ['G2', 'D3', 'G3', 'B3', 'D4']];
    Z(270, 0.7, 0.3); for (let b = 0; b < 6; b++) { const f = 272 + b * 48, h = H[b % 4]; for (let k = 0; k < 8; k++) N('violao', f + k * 6, h[[0, 2, 3, 4, 3, 2, 4, 3][k]], 1.7, 0.34, { eco: 0.22 }); N('cello', f, h[0], 2, 0.24); if (b % 2) N('kalimba', f + 12, h[4].replace('4', '5'), 1.8, 0.18, { eco: 0.4 }); }
    N('violao', 560, ['A2', 'E3', 'A3', 'C4'], 3, 0.32, { eco: 0.4 }); N('kalimba', 578, 'E5', 2, 0.16, { eco: 0.6 }); N('kalimba', 592, 'C5', 2, 0.14, { eco: 0.6 }); N('bordao', 575, 'D2', 1.6, 0.3);
    Z(612, 1, 0.4); N('prato', 612, -1, 1, 0.4); N('cello', 612, ['D2', 'D3'], 2.4, 0.5); N('cordas', 632, ['D4', 'Eb4', 'A4'], 1.6, 0.18); [632, 642, 650, 657, 664].forEach((f, k) => { Z(f, 0.6 + k * 0.05); N('pele', f + 4, -1, 1, 0.3); });
    musica(X, 'v_vlog', 672, { eco: 0.1, s: 6, ate: 1100 }); [672, 742, 798, 856, 892].forEach((f) => { Z(f, 0.6); N('prato', f, -1, 1, 0.14); });
    musica(X, 'v_vem', 1103, { eco: 0.1, s: 6, ate: 1506, v: 0.95 }); [1103, 1155, 1182, 1197, 1285, 1334, 1422, 1498].forEach((f) => Z(f, 0.7)); N('prato', 1422, -1, 1, 0.4); N('cordas', 1422, ['D4', 'A4', 'D5'], 0.9, 0.2, { eco: 0.3 });
    N('bordao', 1512, 'D2', 3.8, 0.34); N('cordas', 1530, ['D4', 'Eb4'], 2.8, 0.12, { eco: 0.3 }); N('cello', 1545, 'Eb2', 2.3, 0.4); for (let k = 0; k < 7; k++) Z(1540 + k * 7, 0.26 + k * 0.05, 0.1); Z(1588, 1, 0.3);
    musica(X, 'v_vlog', 1605, { eco: 0.12, s: 4, ate: 1966, v: 0.7 }); musica(X, 'v_vlog', 1968, { eco: 0.1, s: 6, ate: 2392 }); [1968, 2046, 2068, 2090, 2112, 2260].forEach((f) => { Z(f, 0.6); N('kalimba', f, ['C5', 'E5', 'G5'], 1.4, 0.18, { eco: 0.3 }); });
    musica(X, 'v_vlog', 2396, { eco: 0.1, s: 4, ate: 2654, v: 0.8 }); [2481, 2547, 2631].forEach((f) => Z(f, 1, 0.3));
    musica(X, 'v_vem', 2658, { eco: 0.14, s: 8, ate: 3060 }); [2658, 2697, 2705, 2713, 2722, 2730, 2739, 2764, 2787, 2828, 2850, 2872, 2918, 2996, 3018].forEach((f) => Z(f, 0.62, 0.15)); N('prato', 2658, -1, 1, 0.45);
    Z(3064, 1, 0.5); N('cello', 3064, ['D2', 'D3', 'Eb2'], 1.8, 0.6, { eco: 0.3 }); N('cordas', 3064, ['D4', 'Eb4', 'A4', 'D5'], 1.8, 0.22, { eco: 0.4 }); Z(3086, 0.9, 0.4);
    musica(X, 'v_vem', 3108, { eco: 0.14, s: 4, ate: 3232, v: 0.75 }); Z(3108, 0.8); Z(3190, 0.6); Z(3236, 1, 0.5); N('prato', 3236, -1, 1, 0.4, { eco: 0.3 });
    N('bordao', 3242, 'D2', 20, 0.32); N('vidro', 3250, ['D4', 'Eb4'], 6, 0.1, { eco: 0.7 }); N('cello', 3300, 'D2', 3, 0.32, { eco: 0.3 }); N('arco', 3335, 60, 3, 0.24, { eco: 0.6 }); N('kalimba', 3368, 'D5', 3, 0.2, { eco: 0.8 }); N('kalimba', 3380, 'Eb5', 3, 0.16, { eco: 0.8 }); N('cordas', 3400, ['D4', 'Eb4', 'A4'], 2.2, 0.12, { eco: 0.4 }); N('cello', 3400, 'Eb2', 2.2, 0.38);
    N('cordas', 3452, ['D4', 'A4'], 2.4, 0.14, { eco: 0.3 }); N('cello', 3452, 'D2', 2.4, 0.4); for (let k = 0; k < 6; k++) Z(3462 + k * 8, 0.24 + k * 0.08, 0.2);
    Z(3511, 1, 0.6); N('cello', 3511, ['D2', 'Eb2', 'D3'], 3.6, 0.55, { eco: 0.3 }); N('cordas', 3511, ['Eb4', 'A4', 'D5', 'F5'], 3.4, 0.2, { eco: 0.4 }); N('prato', 3511, -1, 1, 0.5, { eco: 0.3 }); N('cello', 3594, 'Eb2', 2.6, 0.42); N('cordas', 3655, ['E4', 'Bb4', 'F5'], 3.2, 0.16, { eco: 0.3 }); N('arco', 3694, 60, 2, 0.3, { eco: 0.4 }); for (let k = 0; k < 8; k++) Z(3694 + k * 5, 0.3 + k * 0.07, 0.1);
    N('cello', 3754, 'D2', 4, 0.3, { eco: 0.3 }); N('kalimba', 3760, 'D5', 2.4, 0.2, { eco: 0.7 }); N('kalimba', 3778, 'F5', 2.4, 0.18, { eco: 0.7 }); N('kalimba', 3796, 'A5', 2.4, 0.18, { eco: 0.7 }); N('cello', 3850, 'Eb2', 3, 0.36); N('vidro', 3850, ['D4', 'A4'], 4, 0.1, { eco: 0.6 });
    N('cordas', TW[389], ['D4', 'Eb4'], 1.6, 0.1, { eco: 0.3 }); Z(TW[395], 1, 0.6); N('cello', TW[395], ['D2', 'D3'], 3.4, 0.55, { eco: 0.4 }); N('cordas', TW[395], ['D4', 'A4', 'D5', 'F5'], 3, 0.18, { eco: 0.5 });
    N('bordao', 4030, 'D2', 8, 0.28); N('vidro', 4094, ['D4', 'Eb4'], 5, 0.1, { eco: 0.7 }); N('cello', 4123, 'D2', 3.6, 0.36, { eco: 0.3 }); N('kalimba', 4150, 'D5', 2, 0.18, { eco: 0.8 }); N('kalimba', 4164, 'Eb5', 2, 0.16, { eco: 0.8 });
    Z(4215, 1, 0.6); N('cello', 4215, 'D2', 3.2, 0.44); N('bordao', 4215, 'D2', 3.2, 0.36); ['D5', 'F5', 'A5', 'Eb6'].forEach((x, k) => N('kalimba', 4222 + k * 10, x, 2, 0.24, { eco: 0.8 }));
  }
  // ---- Ambientes ----
  function ambiente(X) {
    const L = (nome, a, b, v, o = {}) => toca(X, nome, a, { ate: b, v, ent: 0.05, sai: 0.06, ...o });
    L('vento', 0, 270, 0.5, { ent: 0.8 }); L('insetos', 0, 218, 0.35); L('cristal', 205, 270, 0.9, { ent: 0.3 }); L('folhas', 270, 388, 0.45); L('mar', 388, 474, 0.3); L('cabine', 474, 612, 0.6); L('motorFogo', 612, 672, 1.1); L('vento', 612, 672, 0.9); L('panico', 650, 672, 0.7);
    L('mar', 672, 681, 0.7); L('folhas', 680, 892, 0.55); L('cigarras', 742, 892, 0.16); L('mar', 892, 985, 0.5); L('folhas', 985, 1358, 0.5); L('mar', 1017, 1038, 0.6); L('fogo', 1038, 1103, 0.9); L('grilos', 1038, 1103, 0.5); L('folhas', 1358, 1514, 0.45); L('cristal', 1514, 1603, 0.5); L('uivo', 1514, 1603, 0.45);
    L('folhas', 1605, 1968, 0.4); L('folhas', 2112, 2394, 0.5); L('lago', 2228, 2246, 0.8); L('fogo', 2245, 2261, 1.2); L('vento', 2394, 2448, 0.6); L('mar', 2448, 2497, 0.6); L('folhas', 2497, 2569, 0.4); L('vento', 2658, 2697, 0.7); L('folhas', 2697, 2739, 0.5); L('areiaVento', 2739, 2764, 0.6); L('mar', 2764, 2787, 1.1); L('vento', 2787, 2828, 1.0); L('uivo', 2828, 2850, 0.6); L('fogo', 2850, 2872, 1.2); L('folhas', 2872, 2918, 0.4); L('fogo', 2918, 2996, 1.2); L('grilos', 2918, 3064, 0.6); L('chuvaForte', 2996, 3018, 0.6); L('uivo', 3064, 3108, 0.9);
    L('grilos', 3240, 3400, 0.5, { ent: 0.5 }); L('caverna', 3300, 3336, 0.8); L('cristal', 3240, 3738, 0.5, { ent: 0.6, sai: 0.02, vol: [[3335, 1.6, 0.1], [3368, 2.0, 0.1], [3400, 1.2, 0.2], [3511, 2.2, 0.05], [3594, 0.8, 0.3], [3694, 1.8, 0.4]] }); L('vento', 3452, 3738, 0.6, { sai: 0.02 }); L('mar', 3452, 3511, 0.7); L('mar', 3594, 3655, 0.9);
    L('folhas', 3752, 3850, 0.4); L('mar', 3965, 4030, 0.8); L('vento', 3965, 4030, 0.5); L('radioChiado', 4030, 4123, 0.8, { vol: [[4088, 0.22, 0.05]] }); L('mar', 4123, 4213, 0.7, { ent: 0.4, sai: 0.4 }); L('vento', 4123, 4213, 0.5); L('caverna', 4213, 4290, 0.35, { ent: 0.4 });
  }
  // ---- Efeitos ----
  function efeitos(X) {
    const S = (nome, f, v = 1, o = {}) => toca(X, nome, f, { v, ...o }), varre = (f, v = 1) => { S('vento2', f - 3, 1.5 * v, { r: 1.25 }); S('vento1', f, 1.1 * v); }, bate = (f, v) => { S('coracao', f, 1.6 * v); S('coracao', f + 10, 1.1 * v); };
    S('chave', 2, 0.6); for (let k = 0; k < 16; k++) S('ui_toque', 24 + k * 2, 0.35, { r: 1.7 }); S('chave', 107, 1); S('papel', 107, 0.6, { i: 0 }); S('clarao', 214, 1.1, { i: 0, eco: 0.4 }); S('vento2', 214, 1.2); S('estilhaco', 218, 0.6);
    varre(270); S('impactoP', TW[24], 0.8, { i: 1 }); [25, 29, 30].forEach((w) => S('ui_toque', TW[w], 1)); S('papel', 388, 1, { i: 1 }); S('risca', 394, 0.45, { r: 0.9, ate: 446 }); S('clarao', 446, 0.6, { i: 1, eco: 0.4, ate: 476, sai: 0.3 }); for (let k = 0; k < 14; k++) S('ui_toque', 477 + k * 5.4, 0.4, { r: 1.1 + (k % 3) * 0.15 });
    S('radioBip', 562, 0.6, { i: 0, r: 0.8 }); S('radioBip', 577, 0.6, { i: 0, r: 0.8 }); S('desliga', 588, 0.9, { ate: 612 }); S('motorExplode', 612, 1.35); S('impactoG', 612, 0.9, { i: 0 }); S('asaExplode', 632, 1.2); S('aviaoFora', 648, 1.3, { ate: 674, r: 1.2 }); S('despenca', 640, 0.9, { ate: 674 });
    [672, 680, 688, 695, 703, 711, 718, 725, 732].forEach((f, k) => { S('vento1', f - 1, 1.1, { i: k % 3 }); S('impactoP', f, 0.4, { i: k % 2, r: 1.2 }); }); varre(742); S('folhagem', 748, 1.1, { i: 0 }); S('folhagem', 764, 1.1, { i: 1 }); [752, 762, 772, 782].forEach((f) => S('passo_grama', f, 0.9));
    S('machado', 791, 1.3); S('racha', 792, 1.1, { i: 0 }); S('copaCai', 804, 1.2, { ate: 860, sai: 0.3 }); S('tombaG', 838, 1.2, { ate: 872 }); varre(856, 0.8); S('copaCai', 858, 1.2, { ate: 890 }); S('esforco', 866, 0.8); S('impactoG', 886, 1.2, { i: 0 });
    varre(892); S('gaivota', 896, 0.9, { p: -0.3 }); S('gaivota', 912, 0.7, { p: 0.4 }); S('vento1', 921, 0.8); S('vento1', 938, 0.8); S('respingo', 954, 1.2); varre(985, 0.6); S('arara', 1004, 0.9); S('respingo', 1019, 0.9); varre(1038, 0.6); S('lenha', 1056, 0.9);
    varre(1103); [1108, 1113, 1118].forEach((f) => S('casco', f, 0.7)); for (const f of [1155, 1182]) { S('esforco', f - 7, 0.8); S('vento1', f - 3, 1.3); S('carne', f, 1.5); S('impactoP', f, 0.6, { i: 1 }); } S('arcoPuxa', 1236, 1.4); S('arcoSolta', 1285, 1.7); S('flechaCrava', 1292, 1.5); S('javaliGrita', 1294, 0.8); S('arranca', 1318, 1.2); S('ui_pega', 1322, 1);
    S('javaliGrita', 1335, 1.3); for (let k = 0; k < 24; k++) S('casco', 1342 + k * 3.3, 0.7 + k * 0.02); S('apara', 1422, 1.7); S('tine', 1422, 1.1, { i: 1, eco: 0.2 }); S('impactoP', 1422, 1, { i: 0 }); S('javali', 1438, 0.9); for (let k = 0; k < 4; k++) S('casco', 1460 + k * 3.3, 1); S('vento2', 1469, 1.5); S('passo_grama', 1475, 1.1); S('esforco', 1490, 0.9); S('machado', 1498, 1); S('carne', 1498, 1.5);
    S('oncaRosna', 1520, 1.1, { eco: 0.2 }); S('oncaRosna', 1556, 1.1); [1530, 1546, 1562, 1578].forEach((f) => S('coracao', f, 1.4)); S('oncaEsturra', 1583, 1.4); S('impactoG', 1590, 1.2, { i: 0 });
    S('ui_abrir', 1661, 1.2); S('ui_toque', 1721, 1); S('ui_toque', 1736, 1); S('ui_ok', 1742, 1.2); S('pega', 1747, 1.1); S('ui_abrir', 1826, 1.2); S('ui_toque', 1895, 1); S('ui_toque', 1916, 1); S('ui_ok', 1933, 1.2); S('martelo', 1936, 0.9); S('ui_pega', 1942, 1);
    varre(1968); [2046, 2068, 2090].forEach((f, k) => { S('vento1', f - 1, 1.1, { i: k }); S('tine', f, 0.6, { i: k % 2, eco: 0.2 }); S('impactoP', f, 0.5, { i: 1 }); }); S('machado', 2118, 1.3); S('racha', 2119, 0.9, { i: 1 }); S('picaretaPedra', 2144, 1.4); S('minerio', 2146, 0.8); S('enxada', 2163, 1.5); S('passo_terra', 2165, 0.9); S('planta', 2187, 1.7); S('folhagem', 2202, 0.9, { i: 0 }); S('folhagem', 2216, 0.9, { i: 1 }); S('recolhe', 2229, 1); S('peixeBate', 2232, 1.1); S('respingo', 2240, 1.1); S('chia', 2246, 1.4, { ate: 2261 });
    S('montar', 2266, 1.1); S('martelo', 2271, 1); S('martelo', 2277, 0.9); S('trinco', 2284, 1); S('montar', 2296, 1.1); S('roupa', 2309, 1); [2329, 2345, 2361, 2381].forEach((f, k) => S('radioBip', f, 0.4, { i: 0, r: 1.25 + k * 0.08 }));
    S('desliga', 2393, 0.9, { r: 1.6, ate: 2404 }); varre(2448, 0.8); varre(2497, 0.8); [2521, 2545].forEach((f) => S('caiMole', f, 1, { i: 0, r: 1.4 })); for (let k = 0; k < 7; k++) S('ui_pagina', 2569 + k * 12.7, 1.1); [2481, 2547, 2631].forEach((f) => { S('impactoG', f, 1.1, { i: 0, r: 1.1 }); S('chapa', f, 0.6, { ate: f + 14, sai: 0.2 }); S('ui_nao', f + 2, 0.9); });
    varre(2658, 1.3); S('impactoG', 2658, 1.1, { i: 0 }); S('folhagem', 2697, 1.4); S('tora', 2705, 1.1, { r: 1.7 }); S('caiMadeira', 2713, 1.3); S('caiPedra', 2722, 1.5); S('chapa', 2730, 0.9, { ate: 2744, sai: 0.2 }); S('bote', 2739, 1.2, { ate: 2766, sai: 0.1, r: 1.5 }); S('onda', 2763, 1, { ate: 2790, sai: 0.2 }); S('vento2', 2785, 1.6); S('gaviao', 2798, 0.9, { eco: 0.3 }); S('cabra', 2834, 1); S('chia', 2851, 1.3, { ate: 2873 }); S('arcoPuxa', 2884, 1.1); S('arcoSolta', 2906, 1.4);
    varre(2918, 0.8); S('lenha', 2924, 1); S('trovaoPerto', 2998, 1.3, { i: 0, ate: 3040, sai: 0.4 }); [3024, 3032, 3038, 3046, 3052].forEach((f) => S('ui_toque', f, 0.7, { r: 0.5 })); S('oncaRosna', 3030, 0.8, { r: 0.7, eco: 0.4 }); S('impactoG', 3064, 1.3, { i: 0, r: 0.6, eco: 0.4 }); S('oncaEsturra', 3074, 1, { r: 0.5, eco: 0.5 }); S('trovaoPerto', 3086, 1.2, { i: 1, ate: 3112, sai: 0.4 });
    S('papel', 3108, 1.3, { i: 0 }); S('chave', 3126, 0.9); S('ui_ok', 3140, 0.8); S('vento1', 3190, 1.1); S('liga', 3207, 0.7, { ate: 3236 }); S('impactoG', 3238, 0.9, { i: 1, lp: 600, eco: 0.5 });
    bate(3262, 1); bate(3308, 1.1); S('pulso', 3335, 0.9, { eco: 0.4, ate: 3370, sai: 0.4 }); S('clarao', 3368, 0.8, { i: 1, eco: 0.3, ate: 3402, sai: 0.3 }); S('pulso', 3368, 1, { eco: 0.4, ate: 3402, sai: 0.4 }); for (let k = 0; k < 17; k++) S('ui_toque', 3400 + k * 3, 0.45, { r: 1.9 }); S('chave', 3456, 1.2); S('liga', 3457, 1, { ate: 3494, sai: 0.4, eco: 0.3 });
    S('clarao', 3508, 1.4, { i: 0, eco: 0.5 }); S('explosao', 3514, 0.8, { i: 0, lp: 900, eco: 0.5, ate: 3594, sai: 0.6 }); S('dobradica', 3600, 0.5, { eco: 0.7, lp: 1500 }); S('chapa', 3622, 0.5, { eco: 0.7 }); S('onda', 3632, 0.9); S('pulso', 3655, 1, { eco: 0.3, ate: 3696 }); S('clarao', 3664, 0.8, { i: 1, eco: 0.4, ate: 3700, sai: 0.3 }); S('explosao', 3702, 0.9, { i: 1, rev: 1, de: 5.7, ate: 3737, sai: 0.01, ent: 0.7 }); S('impactoG', 3737, 1, { i: 0, r: 0.6, lp: 800, eco: 0.5 });
    S('papel', 3752, 1, { i: 0 }); S('papel', 3850, 1.2, { i: 1 }); S('risca', 3858, 0.6, { ate: 3874 }); S('chave', 3893, 0.8); S('impactoG', TW[395], 1.1, { i: 0, r: 0.7, lp: 900, eco: 0.5 }); bate(3990, 1.1); bate(4012, 1.2);
    S('chave', 4030, 0.9); for (let k = 0; k < 14; k++) S('ui_toque', 4033 + k * (3 + k * 0.1), 0.45, { r: 1.4 }); S('radioBip', 4091, 0.7, { i: 0 }); S('impactoG', 4215, 1.1, { i: 0, r: 0.6, lp: 700, eco: 0.5 }); bate(4246, 1.6); S('pulso', 4246, 0.7, { eco: 0.4 });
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
