// Mesa de som: canais com volume próprio, abafador (água, pausa), eco das cavernas e limitador de saída.
// Aceita qualquer contexto de áudio, inclusive o de prova que grava em memória nos testes.
const REF = { musica: 60, ambiente: 85, efeitosSom: 90, interface: 60 }; // ajustes de fábrica: volume planejado
export const CANAL = { mus: 'musica', amb: 'ambiente', fx: 'efeitosSom', ui: 'interface' };
export const level = (k, v) => (v > 0 ? Math.pow(v / REF[k], 1.7) : 0);

// Resposta de cada gruta: primeiras batidas na rocha e cauda que perde os agudos
const ROOM = { c_mar: [1.5, 3400, 0.016], c_violeta: [2.7, 5200, 0.026], c_gelo: [2.1, 6500, 0.02], c_fogo: [1.8, 2400, 0.018], c_sombra: [2.5, 4300, 0.022], sala: [0.9, 3000, 0.009] };
export function impulse(ctx, id) {
  const [T, bright, pre] = ROOM[id] || ROOM.sala, R = ctx.sampleRate, n = Math.floor(T * R), b = ctx.createBuffer(2, n, R);
  let s = 7919;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), p0 = Math.floor(pre * R);
    let y = 0, e = 0;
    for (let i = p0; i < n; i++) {
      const t = (i - p0) / R, u = t / T, k = 1 - Math.exp((-6.283 * bright * Math.pow(1 - u, 2.2) - 250) / R);
      y += (rnd() - y) * k;
      d[i] = y * Math.exp(-6.2 * u) * Math.min(1, t / 0.03);
      e += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < n; i++) d[i] *= g;
    // Batidas isoladas nas paredes
    for (let i = 0; i < 7; i++) d[p0 + Math.floor(Math.abs(rnd()) * 0.055 * R)] += rnd() * 0.22 * (1 - i / 9);
  }
  return b;
}

export function graph(ctx) {
  const N = { ctx }, G = (v, to) => {
    const n = ctx.createGain();
    n.gain.value = v;
    if (to) n.connect(to);
    return n;
  };
  // Saída: ganho geral, limitador e arredondamento dos picos que escaparem. O teto é 0,95: sobra folga até com trovão em cima de trovão
  const clip = ctx.createWaveShaper(), curve = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) {
    const x = (i / 1024 - 1) * 2, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.76 ? a : 0.76 + 0.19 * Math.tanh((a - 0.76) / 0.19));
  }
  clip.curve = curve;
  clip.connect(ctx.destination);
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -10;
  lim.knee.value = 8;
  lim.ratio.value = 14;
  lim.attack.value = 0.002;
  lim.release.value = 0.16;
  // O compressor do navegador soma cerca de 10 dB sozinho. Medido com estes valores:
  // som fraco sobe 10,5 dB e o mais forte para em −1,2 dBFS
  lim.connect(G(0.536, clip));
  N.lim = lim;
  N.out = G(1.98, lim);
  N.fade = G(1, N.out);
  N.muf = ctx.createBiquadFilter();
  N.muf.type = 'lowpass';
  N.muf.frequency.value = 21000;
  N.muf.Q.value = 0.3;
  N.muf.connect(N.fade);
  N.world = G(1, N.muf);
  N.fx = G(1, N.world);
  N.amb = G(1, N.world);
  N.musF = ctx.createBiquadFilter();
  N.musF.type = 'lowpass';
  N.musF.frequency.value = 21000;
  N.musF.Q.value = 0.3;
  N.musF.connect(N.fade);
  N.mus = G(1, N.musF);
  // Largura da música: duas reflexões curtas, uma de cada lado
  for (const [T, p, v] of [[0.029, -0.9, 0.34], [0.043, 0.9, 0.34]]) {
    const d = ctx.createDelay(0.1), q = ctx.createStereoPanner(), f = ctx.createBiquadFilter();
    d.delayTime.value = T;
    q.pan.value = p;
    f.type = 'highpass';
    f.frequency.value = 180;
    N.mus.connect(d);
    d.connect(f);
    f.connect(q);
    q.connect(G(v, N.musF));
  }
  N.ui = G(1, N.out);
  // Eco: só gasta processamento quando ligado
  N.rev = ctx.createConvolver();
  N.rev.normalize = false;
  N.revOut = G(1, N.muf);
  N.rev.connect(N.revOut);
  N.send = G(0);
  N.fx.connect(N.send);
  N.G = G;
  return N;
}
