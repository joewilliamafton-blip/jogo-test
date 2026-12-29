// O mundo reage: grama, pegadas, vento, água, céu, fogo, chuva, e a mesma física em qualquer taxa de quadros.
// Boa parte compara fotos da própria tela, porque é ali que o efeito precisa aparecer.

// Ferramentas de imagem levadas junto com cada caso para dentro da página
const olho = (H, g) => {
  const R = g.eng.renderer, gl = R.getContext(), U = H.U;
  const O = {
    foto() {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4);
      R.setRenderTarget(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
      return { w, h, b };
    },
    // Desenha o estado atual sem avançar o jogo e fotografa
    para() {
      g.render(0);
      return O.foto();
    },
    // Recorte em frações da tela, origem embaixo à esquerda
    cada(f, r, fn) {
      const [x0, y0, x1, y1] = r || [0, 0, 1, 1];
      for (let y = Math.floor(y0 * f.h); y < Math.floor(y1 * f.h); y++) for (let x = Math.floor(x0 * f.w); x < Math.floor(x1 * f.w); x++) fn((y * f.w + x) * 4);
    },
    dif(a, c, r) {
      let s = 0, n = 0;
      O.cada(a, r, (i) => {
        s += Math.abs(a.b[i] - c.b[i]) + Math.abs(a.b[i + 1] - c.b[i + 1]) + Math.abs(a.b[i + 2] - c.b[i + 2]);
        n += 3;
      });
      return s / n;
    },
    cor(a, r) {
      const s = [0, 0, 0];
      let n = 0, max = 0;
      O.cada(a, r, (i) => {
        for (let k = 0; k < 3; k++) s[k] += a.b[i + k];
        max = Math.max(max, a.b[i + 1]);
        n++;
      });
      const [R1, G, B] = s.map((v) => v / n);
      return { r: +R1.toFixed(1), g: +G.toFixed(1), b: +B.toFixed(1), l: +(R1 * 0.3 + G * 0.59 + B * 0.11).toFixed(1), max };
    },
    // Lê um ponto do mapa de marcas do chão que acompanha o jogador
    mapa(m) {
      const t = m.rt[0], n = t.width, b = new Uint8Array(n * n * 4);
      R.setRenderTarget(t);
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, b);
      R.setRenderTarget(null);
      const k = (v, c) => Math.floor(((v - c) / m.size + 0.5) * n);
      return {
        em: (x, z, c = 0) => b[(k(z, m.c.y) * n + k(x, m.c.x)) * 4 + c],
        conta: (x0, z0, x1, z1, lim = 40) => {
          let q = 0;
          for (let j = k(z0, m.c.y); j <= k(z1, m.c.y); j++) for (let i = k(x0, m.c.x); i <= k(x1, m.c.x); i++) if (b[(j * n + i) * 4] > lim) q++;
          return q;
        },
      };
    },
    primeira(alt) {
      g.player.cam.first = true;
      g.player.cam.pitch = alt;
    },
    U,
  };
  return O;
};
const caso = (f) => new Function(`return async (H, g) => { const O = (${olho})(H, g); await (${f})(H, g, O); }`)();

export default [
  ['grama cede ao peso e se levanta', caso(async (H, g, O) => {
    g.wild.blind = true;
    H.hora(11);
    const P = H.plano(-600, 215, 7), p = g.player.ctrl.pos, T = g.trample;
    H.at(P.x, P.z, 0);
    __run(12, 1 / 30);
    const a = { x: p.x, z: p.z }, sob = O.mapa(T).em(a.x, a.z, 2);
    H.ok('a grama sob o corpo está pisada', sob > 150, sob);
    H.key('up', 1);
    __run(36, 1 / 30);
    H.key('up', 0);
    const m = O.mapa(T), rastro = m.em(a.x, a.z, 2), agora = m.em(p.x, p.z, 2);
    H.ok('o rastro fica para trás e a grama nova cede', rastro > 20 && rastro < sob && agora > 150, { sob, rastro, agora });
    __run(120, 1 / 30);
    H.ok('segundos depois a grama se levanta', O.mapa(T).em(a.x, a.z, 2) === 0);
    // Na tela: com o tempo parado, só muda onde o peso encosta
    O.primeira(-0.55);
    __run(20, 1 / 30);
    const y = g.player.cam.yaw, A = O.para(), B = O.para();
    T.press(p.x - Math.sin(y) * 2.4, p.z - Math.cos(y) * 2.4, 0.9, 1);
    T.update(0.1, p.x, p.z);
    const C = O.para(), r = [0.25, 0, 0.75, 0.6], nada = O.dif(A, B, r), peso = O.dif(A, C, r);
    H.ok('a grama amassada aparece na imagem', peso > 0.4 && peso > nada * 3, { nada, peso });
  }), { query: '?q=1&quente&res=0.35' }],

  ['pegadas: areia, neve e lama marcam; pedra não', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    H.hora(10);
    const p = g.player.ctrl.pos, w = g.world, Q = g.prints, r = {};
    // Um trecho reto de quatro metros de um só tipo de chão, sem nada no caminho
    const trecho = (x0, z0, tipo, lon = 6, max = 340) => {
      for (let d = 0; d < max; d += lon) for (let a = 0; a < 6.28; a += d ? lon / d : 7) {
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
        let ok = true;
        for (let k = 0; k < lon && ok; k++) ok = w.surfaceAt(x, z + k) === tipo && w.slopeAt(x, z + k) < 0.3 && w.waterLevel(x, z + k) < w.heightAt(x, z + k) - 0.3 && w.heightAt(x, z + k) > 0.6;
        if (!ok) continue;
        g.veg.treesNear(x, z + 2, lon * 0.8, () => (ok = false));
        g.veg.rocksNear(x, z + 2, lon * 0.8, () => (ok = false));
        if (ok) return { x, z };
      }
      return null;
    };
    const anda = (q, lon = 6) => {
      H.at(q.x, q.z, 0);
      H.face(q.x, q.z + 10);
      H.key('up', 1);
      __run(lon * 7, 1 / 30);
      H.key('up', 0);
      __run(6, 1 / 30);
      return O.mapa(Q).conta(q.x - 0.7, q.z - 0.3, q.x + 0.7, p.z + 0.3);
    };
    const L = { sand: [-70, 352], snow: [-250, -600], mud: [-356, 246, 'mud', 3] };
    for (const t in L) {
      const q = trecho(L[t][0], L[t][1], t, L[t][3]);
      if (!H.ok(`achou um trecho de chão: ${t}`, q)) continue;
      r[t] = anda(q, L[t][3]);
      H.ok(`${t}: os passos deixam marca`, r[t] > 40, { pontos: r[t], andou: p.z - q.z });
      if (t === 'sand') {
        // Só o relógio das marcas corre, com o mesmo ritmo que o vento do momento dá a elas
        const passa = (s) => {
          for (let i = 0; i < s; i++) Q.update(1, p.x, p.z, 150 / (0.6 + g.weather.wind * 1.5));
        };
        const b = O.mapa(Q).conta(q.x - 0.7, q.z - 0.3, q.x + 0.7, p.z + 0.3);
        passa(20);
        const c = O.mapa(Q).conta(q.x - 0.7, q.z - 0.3, q.x + 0.7, p.z + 0.3, 1);
        passa(280);
        const f = O.mapa(Q).conta(q.x - 0.7, q.z - 0.3, q.x + 0.7, p.z + 0.3, 1);
        H.ok('a marca dura, e com o tempo o vento apaga', c > b * 0.5 && f === 0, { logo: b, vinteSegundos: c, cincoMinutos: f });
      }
    }
    // Laje de pedra sobre a areia: anda por cima e não marca
    const q = trecho(-70, 352, 'sand');
    H.bloco('laje', q.x, w.heightAt(q.x, q.z + 2) - 0.1, q.z + 2, 1.6, 0.2, 3.4);
    g.goto(q.x, q.z, 0, w.heightAt(q.x, q.z + 2) + 0.32);
    r.pedra = 0;
    H.run(20);
    const antes = O.mapa(Q).conta(q.x - 0.7, q.z + 0.3, q.x + 0.7, q.z + 3.6);
    H.face(q.x, q.z + 10);
    H.key('up', 1);
    __run(26, 1 / 30);
    H.key('up', 0);
    __run(4, 1 / 30);
    H.ok('sobre a pedra não fica marca', O.mapa(Q).conta(q.x - 0.7, q.z + 0.3, q.x + 0.7, q.z + 3.6) <= antes && p.z > q.z + 1.5, { antes, andou: p.z - q.z });
  }), { query: '?q=1&quente&res=0.25' }],

  ['vento mexe árvores e grama', caso(async (H, g, O) => {
    g.wild.blind = true;
    H.hora(12);
    const V = g.veg, W = g.weather, U = O.U, P = H.plano(-600, 215, 6), p = g.player.ctrl.pos;
    let t = null, bd = 1e9;
    V.treesNear(P.x, P.z, 90, (i, d) => {
      if (!V.tst[i] && V.ts[i] > 0.8 && d < bd) {
        bd = d;
        t = i;
      }
    });
    if (!H.ok('achou uma árvore', t !== null)) return;
    const x = V.tx[t], z = V.tz[t], a = Math.atan2(P.x - x, P.z - z);
    H.at(x + Math.sin(a) * 9, z + Math.cos(a) * 9, 0);
    H.face(x, z);
    O.primeira(0.38);
    const forca = (k) => {
      W.set(k, 6);
      W.settle();
      __run(90, 1 / 30);
      return U.uWind.value.z;
    };
    const calmo = forca('limpo'), vento = forca('vento'), temp = forca('tempestade');
    H.ok('o tempo muda a força do vento', vento > calmo * 1.5 && temp > calmo * 2, { calmo, vento, temp });
    W.set('limpo', 6);
    W.settle();
    __run(60, 1 / 30);
    // Mesmo instante, só a força e a fase do vento mudam entre duas fotos
    const mexe = (s) => {
      const w = U.uWind.value, z0 = w.z, w0 = w.w;
      w.z = s;
      const A = O.para(), A2 = O.para();
      w.w += 0.9;
      const B = O.para();
      w.z = z0;
      w.w = w0;
      return { parado: O.dif(A, A2), copa: O.dif(A, B, [0.2, 0.45, 0.8, 1]), chao: O.dif(A, B, [0, 0, 1, 0.3]) };
    };
    O.primeira(0.12);
    __run(10, 1 / 30);
    const f = mexe(0.05), F = mexe(0.7);
    H.ok('com vento forte a copa se mexe mais que na calmaria', F.copa > f.copa * 1.6 && F.copa > 0.6, { fraco: f, forte: F });
    H.ok('a grama também', F.chao > f.chao && F.chao > 0.2, { fraco: f.chao, forte: F.chao });
    H.ok('sem o tempo passar, nada treme', f.parado < 0.5, f.parado);
  }), { query: '?q=1&quente&res=0.4' }],

  ['água viva: mar, lago e cachoeira', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    H.hora(12);
    const U = O.U, w = g.world;
    const cenas = {
      mar: [-70, 372, -70, 470, -0.12],
      lago: [-38, -168, -38, -108, -0.12],
    };
    // Margem do lago central: anda da água para fora até achar chão seco
    for (let d = 20; d < 140; d += 2) if (w.waterLevel(-38, -108 - d) < w.heightAt(-38, -108 - d)) {
      cenas.lago = [-38, -108 - d - 1.5, -38, -108, -0.12];
      break;
    }
    const f = g.water.nearestFall({ x: 13.9, y: 0, z: -208.7 })?.fall;
    if (f) cenas.cachoeira = [f.x + 9, f.z + 9, f.x, f.z, 0.08];
    for (const [nome, [x, z, ax, az, alt]] of Object.entries(cenas)) {
      H.at(x, z, 0);
      H.face(ax, az);
      O.primeira(alt);
      __run(24, 1 / 30);
      const A = O.para(), A2 = O.para(), t0 = U.uTime.value;
      __run(8, 1 / 30);
      const B = O.foto();
      H.ok(`${nome}: a superfície se move`, O.dif(A, B, [0.1, 0.05, 0.9, 0.5]) > Math.max(0.5, O.dif(A, A2) * 3), { parado: O.dif(A, A2), movendo: O.dif(A, B, [0.1, 0.05, 0.9, 0.5]), tempo: U.uTime.value - t0 });
    }
  }), { query: '?q=1&quente&res=0.35' }],

  ['um dia inteiro no céu', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    g.weather.set('limpo', 60);
    g.weather.settle();
    H.at(-70, 366, 0);
    const S = [], v = (h) => {
      H.hora(h);
      __run(8, 1 / 30);
      const s = g.sky.sun;
      // Metade de cima olhando para o oeste, um pouco acima do horizonte
      g.player.cam.yaw = Math.PI / 2;
      O.primeira(0.3);
      __run(6, 1 / 30);
      return { h, alto: +s.y.toFixed(3), leste: +s.x.toFixed(3), ceu: O.cor(O.foto(), [0, 0.45, 1, 1]) };
    };
    for (const h of [0, 9, 12, 15, 17.6, 18.2, 21]) S.push(v(h));
    const em = (h) => S.find((q) => q.h === h);
    H.ok('o sol nasce a leste, sobe ao meio-dia e se põe a oeste', em(9).leste > 0.2 && em(12).alto > em(9).alto && em(12).alto > em(15).alto && em(15).leste < -0.2 && em(0).alto < 0 && em(21).alto < 0, S.map((q) => [q.h, q.alto, q.leste]));
    H.ok('o céu do meio-dia é muito mais claro que o da noite', em(12).ceu.l > em(0).ceu.l * 2.5, { dia: em(12).ceu, noite: em(0).ceu });
    H.ok('no fim da tarde o céu do poente esquenta', Math.max(em(17.6).ceu.r / em(17.6).ceu.b, em(18.2).ceu.r / em(18.2).ceu.b) > (em(12).ceu.r / em(12).ceu.b) * 1.35, { meioDia: em(12).ceu, tarde: em(17.6).ceu, poente: em(18.2).ceu });
    H.ok('à noite há estrelas: pontos claros sobre o céu escuro', em(0).ceu.max > em(0).ceu.l * 2.5, em(0).ceu);
  }), { query: '?q=1&quente&res=0.35' }],

  ['fogueira e tocha iluminam a noite', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.weather.set('limpo', 60);
    g.weather.settle();
    H.hora(23);
    const P = H.plano(-600, 215, 7), p = g.player.ctrl.pos;
    H.at(P.x, P.z + 4.2, 0);
    H.face(P.x, P.z);
    const b = g.build.spawn('fogueira', P.x, P.y, P.z, 0, {});
    O.primeira(-0.3);
    const luz = () => {
      // A pupila demora a se acostumar: espera assentar antes de medir
      __run(70, 1 / 15);
      return O.cor(O.foto(), [0.25, 0.1, 0.75, 0.6]);
    };
    const apagada = luz();
    b.fuel = 400;
    g.build.light(b, true);
    const acesa = luz();
    H.ok('a fogueira clareia o chão em volta', acesa.l > apagada.l * 1.8 && acesa.r > acesa.b * 1.4, { apagada, acesa });
    g.build.light(b, false);
    H.give('tocha', 1);
    const semTocha = luz();
    g.equip.toggle();
    const comTocha = luz();
    H.ok('a tocha na mão também', g.equip.lit && comTocha.l > semTocha.l * 1.3, { semTocha, comTocha });
    // Chuva forte apaga o fogo ao relento
    b.fuel = 400;
    g.build.light(b, true);
    g.weather.set('tempestade', 6);
    g.weather.settle();
    H.run(1500, 1 / 10);
    H.ok('a tempestade apaga a fogueira descoberta', !b.lit, { acesa: b.lit, chuva: g.weather.rain });
  }), { query: '?q=1&quente&res=0.3' }],

  ['chuva molha, relâmpago clareia, montanha tem neve', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    H.hora(13);
    const W = g.weather, P = H.plano(-600, 215, 6);
    H.at(P.x, P.z, 0);
    W.set('limpo', 3);
    W.settle();
    __run(30, 1 / 30);
    const seco = { molhado: W.wetness, chuva: W.rain, gotas: g.precip.mesh?.visible ?? null };
    W.set('tempestade', 5);
    W.settle();
    H.pop();
    __run(300, 1 / 15);
    const mol = { molhado: W.wetness, chuva: W.rain };
    H.ok('a tempestade traz chuva e molha o chão', seco.chuva < 0.05 && mol.chuva > 0.5 && mol.molhado > seco.molhado + 0.4, { seco, mol });
    let clarao = 0;
    H.pop();
    for (let i = 0; i < 1800 && !H.ev.some((e) => e[0] === 'lightning'); i++) H.run(1, 1 / 15);
    clarao = W.flash;
    for (let i = 0; i < 10; i++) {
      H.run(1, 1 / 30);
      clarao = Math.max(clarao, W.flash || 0);
    }
    H.ok('cai relâmpago e o céu acende', H.ev.some((e) => e[0] === 'lightning') && clarao > 0.05, { eventos: H.ev.filter((e) => e[0] === 'lightning').length, clarao });
    W.set('limpo', 8);
    H.run(300, 0.1);
    const m0 = W.wetness;
    H.run(300, 0.1);
    H.ok('depois da chuva o chão seca aos poucos', W.wetness < m0 && m0 > 0.3, [m0, W.wetness]);
    // Na montanha a mesma frente fria vira neve
    H.at(-380, -560, 0);
    W.set('chuva', 5);
    W.settle();
    H.run(220, 0.1);
    H.ok('na montanha nevada cai neve em vez de chuva', W.snow > 0.2 && W.rain < 0.1 && W.temp < 8, { neve: W.snow, chuva: W.rain, graus: W.temp });
  }), { query: '?q=1&quente&res=0.25' }],

  ['a mesma física de 20 a 144 quadros por segundo', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const P = H.plano(-600, 215, 9), c = g.player.ctrl, p = c.pos, R = {};
    const ritmos = { 20: () => 1 / 20, 30: () => 1 / 30, 60: () => 1 / 60, 144: () => 1 / 144, irregular: (i) => [1 / 60, 1 / 25, 1 / 90, 1 / 14, 1 / 60, 1 / 40][i % 6] };
    // Avança um tempo dado no ritmo escolhido e chama f a cada quadro
    const passa = (s, dt, f) => {
      let t = 0;
      for (let i = 0; t < s - 1e-6; i++) {
        const d = Math.min(dt(i), s - t);
        __run(1, d, false);
        t += d;
        f?.(t);
      }
    };
    for (const [nome, dt] of Object.entries(ritmos)) {
      const r = (R[nome] = {});
      // Pulo parado
      H.at(P.x, P.z, 0);
      const y0 = p.y;
      let alto = 0, ar = 0;
      g.input.tap('jump');
      passa(1.6, dt, (t) => {
        alto = Math.max(alto, p.y - y0);
        if (p.y - y0 > 0.05) ar = t;
      });
      r.pulo = +alto.toFixed(3);
      r.noAr = +ar.toFixed(2);
      // Dois segundos andando
      H.at(P.x, P.z - 4, 0);
      H.face(P.x, P.z + 20);
      const z0 = p.z;
      H.key('up', 1);
      passa(2, dt);
      H.key('up', 0);
      r.andou = +(p.z - z0).toFixed(2);
      passa(0.6, dt);
      // Corpo solto de três metros
      const b = g.drops.spawn('pedra', 1, P.x + 2, P.y + 3, P.z + 2, [0, 0, 0]);
      const B = b?.body || [...g.drops.list].at(-1).body, q = () => B.rb.translation();
      let toque = 0;
      const ya = q().y;
      passa(2.5, dt, (t) => {
        if (!toque && q().y < P.y + 0.35) toque = t;
      });
      r.queda = +toque.toFixed(2);
      r.repouso = +(q().y - g.world.heightAt(q().x, q().z)).toFixed(2);
      r.de = +(ya - P.y).toFixed(1);
    }
    const faixa = (k) => {
      const l = Object.values(R).map((r) => r[k]);
      return Math.max(...l) - Math.min(...l);
    };
    H.ok('o pulo tem a mesma altura', faixa('pulo') < 0.06 && R[60].pulo > 0.9, Object.entries(R).map(([k, r]) => [k, r.pulo, r.noAr]));
    H.ok('a caminhada rende a mesma distância', faixa('andou') < 0.25 && R[60].andou > 5, Object.entries(R).map(([k, r]) => [k, r.andou]));
    H.ok('uma pedra cai no mesmo tempo e repousa no chão', faixa('queda') < 0.1 && Object.values(R).every((r) => r.queda > 0.5 && r.repouso > -0.05 && r.repouso < 0.3), Object.entries(R).map(([k, r]) => [k, r.queda, r.repouso]));
    // Quadro muito longo não atravessa parede
    H.at(P.x, P.z - 3, 0);
    H.bloco('parede', P.x, P.y - 0.3, P.z + 1, 4, 1.6, 0.08);
    H.face(P.x, P.z + 20);
    H.key('sprint', 1);
    H.key('up', 1);
    for (let i = 0; i < 60; i++) __run(1, i % 5 ? 1 / 12 : 0.25, false);
    H.key('up', 0);
    H.key('sprint', 0);
    H.ok('correndo com o aparelho engasgando, a parede fina ainda segura', p.z < P.z + 1, { parou: p.z - P.z });
  }, { query: '?q=0&quente&res=0.2' }],

  ['a ferramenta encosta onde bate', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const V = g.veg, out = {};
    const V3 = g.player.ctrl.pos.constructor, v = new V3();
    // Menor distância entre a malha da ferramenta e o ponto do golpe, no quadro do impacto
    const perto = (d) => {
      const m = g.player.itemMesh, a = m.geometry.attributes.position, M = g.player.anim.itemM;
      let b = 9;
      for (let i = 0; i < a.count; i++) b = Math.min(b, v.fromBufferAttribute(a, i).applyMatrix4(M).distanceTo(d));
      return b;
    };
    const mede = (nome, ferr, ev, x, z, r, n = 5) => {
      const p = g.player.ctrl.pos, L = [], a = Math.atan2(p.x - x, p.z - z) || 0;
      H.at(x + Math.sin(a) * (r + 0.95), z + Math.cos(a) * (r + 0.95), 0);
      H.face(x, z);
      H.give(ferr, 1);
      H.on = (k, d) => {
        if (k === ev && !d.log) L.push(perto(new V3(d.x, d.y, d.z)));
      };
      H.key('attack', 1);
      for (let i = 0; i < 1500 && L.length < n; i++) {
        g.surv.st = 100;
        if (g.inv.held) g.inv.held.d = 99;
        H.run(1);
      }
      H.key('attack', 0);
      H.on = null;
      H.run(60);
      out[nome] = L.map((q) => +q.toFixed(2));
      H.ok(`${nome}: a cabeça da ferramenta está a menos de 25 cm do ponto do golpe`, L.length >= n && L.every((q) => q < 0.25), out[nome]);
    };
    const arv = (id, x0, z0) => {
      let b = null, bd = 1e9;
      V.treesNear(x0, z0, 90, (t, d) => {
        if (__SP(V.tk[t]).id === id && !V.tst[t] && V.ts[t] > 0.7 && d < bd && g.world.slopeAt(V.tx[t], V.tz[t]) < 0.3) {
          bd = d;
          b = t;
        }
      });
      return b;
    };
    const roc = (x0, z0) => {
      let b = null, bd = 1e9;
      V.rocksNear(x0, z0, 160, (t, d) => {
        if (!V.rst[t] && __RK(V.rk[t]).ore !== undefined && d < bd && g.world.slopeAt(V.rx[t], V.rz[t]) < 0.3 && V.rs[t] > 0.6 && V.rs[t] < 1.6) {
          bd = d;
          b = t;
        }
      });
      return b;
    };
    const t = arv('jatoba', -60, 200);
    if (H.ok('achou um jatobá', t !== null)) {
      H.at(V.tx[t], V.tz[t] + V.treeRadius(t) + 1, Math.PI);
      mede('machado no tronco', 'machado', 'chop', V.tx[t], V.tz[t], V.treeRadius(t));
      mede('machado de ferro no tronco', 'machadoF', 'chop', V.tx[t], V.tz[t], V.treeRadius(t), 3);
    }
    const r = roc(-380, -420) ?? roc(300, -500) ?? roc(-200, -300);
    if (H.ok('achou uma rocha', r !== null)) {
      H.at(V.rx[r], V.rz[r] + 2.2, Math.PI);
      mede('picareta na rocha', 'picareta', 'mine', V.rx[r], V.rz[r], V.rcv?.[r] || 0.9, 3);
    }
  }, { query: '?q=1&quente&res=0.15' }],
];
