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
    const V = g.veg, W = g.weather, U = O.U, P = H.plano(-600, 215, 6);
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

  ['quem mergulha não mancha a água em volta', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    g.weather.set('limpo', 60);
    g.weather.settle();
    H.hora(12);
    const cam = g.player.cam, c = g.player.ctrl, m = g.eng.post.pFin.mat;
    H.at(-82, 352, 0);
    cam.yaw = Math.PI;
    H.key('up', 1);
    H.until(() => c.swim, 900);
    H.run(500);
    H.key('up', 0);
    H.key('crouch', 1);
    H.until(() => c.under, 400);
    H.key('crouch', 0);
    H.run(3);
    // Câmera por baixo, olhando para quem nada com a superfície logo atrás
    cam.cut = (k) => {
      k.position.set(c.pos.x + 2.6, c.pos.y - 0.6, c.pos.z + 2.4);
      k.lookAt(c.pos.x, c.pos.y + 0.9, c.pos.z);
    };
    H.run(2);
    const nivel = g.world.waterLevel(c.pos.x, c.pos.z), tira = (ao, corpo) => {
      if (m.defines.AO !== ao) {
        m.defines.AO = ao;
        m.needsUpdate = true;
      }
      g.player.mesh.visible = corpo;
      return O.para();
    };
    const vazio = tira(0, false), limpo = tira(0, true), sombra = tira(1, true);
    cam.cut = null;
    // Só conta a água: onde o corpo aparece, a sombra de contato é bem-vinda
    let corpo = 0, mancha = 0, pior = 0;
    const W = limpo.w, l = (f, i) => f.b[i] + f.b[i + 1] + f.b[i + 2], noCorpo = (i) => Math.abs(l(limpo, i) - l(vazio, i)) > 14;
    O.cada(limpo, [0.02, 0.5, 0.98, 0.98], (i) => {
      if (noCorpo(i) || noCorpo(i - 4) || noCorpo(i + 4) || noCorpo(i - W * 4) || noCorpo(i + W * 4)) return void corpo++;
      const d = l(limpo, i) - l(sombra, i);
      pior = Math.max(pior, d);
      if (d > 30) mancha++;
    });
    H.ok('a cena mostra o corpo debaixo da superfície', c.under && nivel - c.pos.y < 2.4 && corpo > 60, { fundo: nivel - c.pos.y, corpo });
    H.ok('a superfície não escurece em volta do corpo', mancha < corpo * 0.05, { mancha, corpo, pior });
  }), { query: '?q=2&quente&res=0.5' }],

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

  ['céu e sombra do relevo, desenhados aos pedaços, ficam inteiros', async (H, g) => {
    const K = g.sky, r = g.eng.renderer, gl = r.getContext();
    // Média de cada um dos n × n blocos de um alvo
    const blocos = (rt, n, c = 4) => {
      const W = rt.width, a = new Float32Array(W * W * 4), m = new Float64Array(n * n), q = new Float64Array(n * n);
      r.setRenderTarget(rt);
      gl.readPixels(0, 0, W, W, gl.RGBA, gl.FLOAT, a);
      r.setRenderTarget(null);
      for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x += 2) {
        const k = Math.floor((y / W) * n) * n + Math.floor((x / W) * n);
        for (let i = 0; i < c; i++) m[k] += a[(y * W + x) * 4 + i];
        q[k]++;
      }
      return [...m].map((v, k) => v / q[k]);
    };
    const longe = (a, b, d) => a.filter((v, k) => Math.abs(v - b[k]) > d + 0.15 * Math.abs(b[k])).length;
    H.at(-600, 215);
    H.hora(10);
    K.first = true;
    H.draw(1);
    const [cheio, , novo] = K.pans, A = blocos(cheio, 10), rel = blocos(K.tsh, 8, 1);
    H.draw(110); // sem desenhar, o céu nem é refeito
    const B = blocos(novo, 10);
    H.ok('o céu da referência tem nuvem e céu limpo', Math.max(...A) - Math.min(...A) > 0.2, [Math.min(...A), Math.max(...A)].map((v) => +v.toFixed(2)));
    H.ok('os cem pedaços do céu ficam todos', longe(B, A, 0.12) < 6, longe(B, A, 0.12));
    // O sol anda um pouco: a sombra das montanhas é refeita em oito faixas
    K.shSun.set(9, 9, 9);
    H.draw(2);
    const antes = blocos(K.tsh, 8, 1);
    K.shSun.copy(K.sun).applyAxisAngle(K.sun.clone().set(0, 0, 1), 0.03);
    H.draw(12);
    H.ok('as oito faixas da sombra do relevo ficam todas', K.shRow === 0 && longe(blocos(K.tsh, 8, 1), antes, 0.08) < 3 && rel.length === 64, [K.shRow, longe(blocos(K.tsh, 8, 1), antes, 0.08)]);
  }],
  ['o céu da noite não tem emenda na Via Láctea', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    H.hora(23);
    g.weather.set('limpo', 60);
    g.weather.settle();
    g.weather.s.cloud = 0;
    H.at(-70, 366, 0);
    __run(4, 1 / 30);
    // A textura dá a volta no eixo da galáxia: com a câmera deitada nesse eixo, a emenda cairia bem no meio da foto
    const V = g.camera.position.constructor, eixo = new V(0.42, 0.55, -0.72).normalize(), m = g.sky.u.uStarM.value.clone().invert();
    const frente = eixo.clone().cross(new V(0, 1, 0)).normalize().negate().applyMatrix3(m).normalize(), cima = eixo.clone().applyMatrix3(m).normalize();
    H.ok('a parte emendada está acima do horizonte', frente.y > 0.1, frente.y);
    g.player.cam.cut = (c) => {
      c.position.set(0, 900, 0);
      c.up.copy(cima);
      c.lookAt(frente.x * 100, 900 + frente.y * 100, frente.z * 100);
      c.up.set(0, 1, 0);
      c.fov = 34;
      c.updateProjectionMatrix();
    };
    __run(3, 1 / 30);
    const f = O.para(), N = 7, l = (x, y) => {
      const i = (y * f.w + x) * 4;
      return f.b[i] + f.b[i + 1] + f.b[i + 2];
    };
    // Em cada altura compara os dois lados pelo ponto mais escuro, que ignora as estrelas
    const salto = (x) => {
      let s = 0, n = 0;
      for (let y = Math.floor(f.h * 0.35); y < f.h * 0.65; y++) {
        let a = 1e9, b = 1e9;
        for (let k = 1; k <= N; k++) {
          a = Math.min(a, l(x - k, y));
          b = Math.min(b, l(x + k, y));
        }
        s += b - a;
        n++;
      }
      return Math.abs(s / n);
    }, meio = Math.floor(f.w / 2), outros = [];
    for (let x = Math.floor(f.w * 0.2); x < f.w * 0.8; x += 5) if (Math.abs(x - meio) > N * 2) outros.push(salto(x));
    outros.sort((a, b) => a - b);
    const aqui = Math.max(salto(meio - 1), salto(meio), salto(meio + 1)), comum = outros[Math.floor(outros.length * 0.95)];
    H.ok('nenhum degrau no meio da faixa', aqui < Math.max(4, comum * 1.5), { emenda: aqui, comum });
    g.player.cam.cut = null;
  }), { query: '?q=1&quente&res=0.6' }],

  ['o relâmpago acende as nuvens, risca o céu e não deixa resto de luz', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.god = true;
    const W = g.weather, U = O.U, p = g.player.ctrl.pos;
    H.hora(22);
    W.set('tempestade', 60);
    W.settle();
    H.at(-70, 366, 0);
    W.bolt = 999;
    // Câmera sobre o mar, olhando para o sul
    g.player.cam.cut = (c) => {
      c.position.set(-70, 14, 470);
      c.lookAt(-70, 34, 570);
      c.fov = 60;
      c.updateProjectionMatrix();
    };
    __run(40, 1 / 30);
    const ceu = [0, 0.5, 1, 1], luz = () => U.uAmb.value.reduce((s, v) => s + v.x + v.y + v.z, 0), pico = (f) => {
      let m = 0;
      O.cada(f, ceu, (i) => (m = Math.max(m, Math.min(f.b[i], f.b[i + 1], f.b[i + 2]))));
      return m;
    };
    const f0 = O.para(), antes = O.cor(f0, ceu).l, a0 = luz(), cai = (a) => {
      W.strike(900, a, p);
      W.double = 0;
      __run(1, 1 / 120);
      return O.foto();
    };
    const f1 = cai(Math.PI / 2), frente = O.cor(f1, ceu).l;
    H.ok('as nuvens acendem', frente > antes * 1.5 && frente > antes + 12, { antes, frente });
    H.ok('o risco do raio aparece', pico(f1) > 225 && pico(f1) > pico(f0) + 60, { antes: pico(f0), raio: pico(f1) });
    H.ok('a terra também clareia', luz() > a0 * 2, [a0, luz()]);
    W.flash = W.ray.w = 0;
    __run(20, 1 / 30);
    const costas = O.cor(cai(-Math.PI / 2), ceu).l;
    H.ok('do lado oposto o clarão é mais fraco', costas < frente * 0.85 && costas > antes, { frente, costas });
    // O clarão se apaga em um quinto de segundo; daí em diante a luz é a de antes, sem degrau
    for (let i = 0; i < 40 && W.flash > 0.01; i++) __run(1, 1 / 60);
    __run(1, 1 / 60);
    const fim = luz();
    H.ok('quando acaba, a luz volta na hora ao que era', Math.abs(fim - a0) < a0 * 0.1, [a0, fim]);
    __run(20, 1 / 30);
    H.ok('e o céu escurece de novo', Math.abs(O.cor(O.para(), ceu).l - antes) < antes * 0.15 + 1, { antes, depois: O.cor(O.para(), ceu).l });
    g.player.cam.cut = null;
  }), { query: '?q=1&quente&res=0.35' }],

  ['fogueira e tocha iluminam a noite', caso(async (H, g, O) => {
    g.wild.blind = true;
    g.weather.set('limpo', 60);
    g.weather.settle();
    H.hora(23);
    const P = H.plano(-600, 215, 7);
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
    const V = g.veg, T = g.trees, c = g.player.ctrl, A = g.player.anim, v = c.pos.clone(), plano = (x, z) => g.world.slopeAt(x, z) < 0.3;
    // Distância entre a ponta da lâmina e o ponto de contato no quadro do golpe
    const golpe = (nome, ferr, ev, x, z, r, lim = 0.05) => {
      const a = Math.atan2(c.pos.x - x, c.pos.z - z) || 0;
      H.at(x + Math.sin(a) * (r + 0.8), z + Math.cos(a) * (r + 0.8), 0);
      H.face(x, z);
      H.give(ferr, 1);
      H.run(40);
      let e = null;
      H.on = (k, d) => {
        if (k === ev) e = d;
      };
      H.key('attack', 1);
      for (let i = 0; i < 600 && !e; i++) {
        g.surv.st = 100;
        if (g.inv.held) g.inv.held.d = 99;
        H.run(1);
      }
      H.key('attack', 0);
      H.on = null;
      const P = e && A.clip?.touch, q = P ? v.copy(g.player.tip).applyMatrix4(A.itemM).distanceTo(P) : 9;
      H.run(80);
      return H.ok(`${nome}: a ponta toca o alvo`, q < lim, q.toFixed(3));
    };
    const perto = (n, x, z, ok) => {
      let b = -1, bd = 1e9;
      for (let i = 0; i < n; i++) {
        const d = ok(i);
        if (d && (d[0] - x) ** 2 + (d[1] - z) ** 2 < bd && plano(d[0], d[1])) {
          b = i;
          bd = (d[0] - x) ** 2 + (d[1] - z) ** 2;
        }
      }
      return b;
    };
    let t = -1;
    for (const [id, f] of [['samauma', 'machado'], ['jatoba', 'machado'], ['pinheiro', 'machadoF'], ['bananeira', 'machado'], ['acai', 'machadoF']]) {
      t = perto(V.tx.length, -60, 200, (i) => __SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > 0.6 && [V.tx[i], V.tz[i]]);
      H.at(V.tx[t], V.tz[t] + 4, Math.PI);
      golpe(`${f} em ${id}`, f, 'chop', V.tx[t], V.tz[t], T.girth(t, 0));
    }
    // A mesma árvore no chão
    let q = 1;
    while (q > 0) q = T.chop(t, { x: 0, z: -1 }, { x: V.tx[t], y: V.ty[t] + 0.7, z: V.tz[t] + 0.1 }, 3);
    const L = [...T.logs].find((e) => e.t === t);
    H.until(() => L.rest, 1100);
    T.at(L, (L.y0 + L.y1) / 2, v);
    H.at(v.x + 1, v.z + 1, 0);
    golpe('machado no tronco caído', 'machado', 'chop', v.x, v.z, 0.1);
    for (const [id, f, k0, k1] of [['granito', 'picareta', 0.8, 1.4], ['ferro', 'picaretaF', 0.7, 1.4], ['pedra', 'picareta', 0.6, 1]]) {
      const r = perto(V.rx.length, -380, -420, (i) => __RK(V.rk[i]).id === id && !V.rst[i] && !V.rcv[i] && V.rs[i] > k0 && V.rs[i] < k1 && [V.rx[i], V.rz[i]]);
      const R = __RK(V.rk[r]).r * V.rs[r] * 0.9;
      H.at(V.rx[r], V.rz[r] + R + 1, Math.PI);
      golpe(`${f} em ${id}`, f, 'mine', V.rx[r], V.rz[r], R);
    }
    const P = H.plano(-600, 215, 8);
    H.at(P.x, P.z + 1, Math.PI);
    golpe('enxada na terra', 'enxada', 'till', P.x, P.z, 0, 0.12);
    // Em primeira pessoa o olhar desce sozinho até o corte, e obedece na hora a quem mexe a câmera
    t = perto(V.tx.length, -60, 200, (i) => __SP(V.tk[i]).id === 'jatoba' && !V.tst[i] && V.ts[i] > 0.8 && [V.tx[i], V.tz[i]]);
    const cam = g.player.cam;
    H.at(V.tx[t], V.tz[t] + T.girth(t, 0) + 0.8, Math.PI);
    H.face(V.tx[t], V.tz[t]);
    H.give('machado', 1);
    if (!cam.first) H.tap('view');
    H.run(60);
    cam.pitch = 0;
    H.key('attack', 1);
    for (let i = 0; i < 70; i++) {
      g.surv.st = 100;
      H.run(1);
    }
    const p1 = cam.pitch;
    H.ok('primeira pessoa: o olhar acompanha o corte', cam.first && p1 < -0.25, p1.toFixed(2));
    for (let i = 0; i < 20; i++) {
      cam.look(0, -0.05);
      g.surv.st = 100;
      H.run(1);
    }
    H.ok('e quem mexe a câmera manda nela', cam.pitch > p1 + 0.3, cam.pitch.toFixed(2));
    H.key('attack', 0);
    H.run(60);
  }, { query: '?q=1&quente&res=0.15' }],

  ['todas as árvores caem e viram toras', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const V = g.veg, T = g.trees, W = g.world, v = g.player.ctrl.pos.clone(), ruim = [], linha = [];
    const alt = (L, y) => {
      T.at(L, y, v);
      return v.y - W.heightAt(v.x, v.z);
    };
    for (let k = 0; k < 13; k++) {
      const s = __SP(k);
      let t = -1, bd = 1e9;
      for (let i = 0; i < V.tx.length; i++) {
        const d = (V.tx[i] + 60) ** 2 + (V.tz[i] - 200) ** 2;
        if (V.tk[i] === k && !V.tst[i] && V.ts[i] > 0.6 && d < bd && W.slopeAt(V.tx[i], V.tz[i]) < 0.3) {
          t = i;
          bd = d;
        }
      }
      const x = V.tx[t], z = V.tz[t], R = T.girth(t, 0), n0 = T.toras?.size || 0;
      H.at(x, z + R + 2.5, Math.PI);
      H.run(10);
      let n = 0, q = 1;
      while (q > 0 && n++ < 60) q = T.chop(t, { x: 0, z: -1 }, { x, y: V.ty[t] + 0.72, z: z + R }, 2);
      const L = [...T.logs].find((e) => e.t === t);
      if (V.tst[t] !== 1 || !L || !(L.len > 0.8) || !L.body.cols.length) {
        ruim.push(`${s.id}: não derrubou`);
        continue;
      }
      H.until(() => L.rest, 1100);
      const h = [alt(L, L.y0), alt(L, (L.y0 + L.y1) / 2)];
      if (!L.rest || !h.every((e) => Number.isFinite(e) && e > -1.5 && e < 4)) ruim.push(`${s.id}: não assentou ${h.map((e) => e.toFixed(1))}`);
      const toco = g.phys.cast(x, V.ty[t] + 2.5, z, 0, -1, 0, 3);
      if (toco?.info?.type !== 'stump') ruim.push(`${s.id}: sem toco sólido`);
      n = 0;
      while (T.logs.has(L) && n++ < 200) T.cutLog(L, L.m.position, { x: 0, z: -1 }, 3);
      const toras = (T.toras?.size || 0) - n0;
      if (toras !== s.logs) ruim.push(`${s.id}: ${toras} toras, esperava ${s.logs}`);
      linha.push(`${s.id} ${toras}`);
      H.run(30);
    }
    H.ok('as 13 espécies caem, assentam no chão, deixam toco e rendem toras', !ruim.length, ruim.length ? ruim : linha.join(' '));
    H.run(200);
    H.ok('nenhuma tora voa nem afunda', [...T.toras].every((e) => Math.abs(e.m.position.y - W.heightAt(e.m.position.x, e.m.position.z)) < 3), [...T.toras].map((e) => +(e.m.position.y - W.heightAt(e.m.position.x, e.m.position.z)).toFixed(1)));
  }, { query: '?q=0&quente&res=0.15' }],

  // Recurso não pode ser infinito: o que foi tirado volta em dias, e nunca na frente do jogador
  ['a mata se refaz em dias, não em horas', async (H, g) => {
    const v = g.veg, w = g.world, T = g.trees, dia = () => g.time.total / 24, d0 = () => dia() - D0;
    g.wild.blind = true;
    g.god = true;
    const firme = (k) => {
      g.surv.st = 100;
      if (g.inv.held) g.inv.held.d = 99;
      return H.ev.some((e) => e[0] === k);
    };
    let t = null, b = null, q = null;
    v.treesNear(-60, 200, 90, (i) => t === null && ['jatoba', 'pau'].includes(__SP(v.tk[i]).id) && v.ts[i] > 0.7 && w.slopeAt(v.tx[i], v.tz[i]) < 0.25 && (t = i));
    for (let k = 0; k < v.nr && b === null; k++) if (['pedra', 'pedra2', 'granito'].includes(__RK(v.rk[k]).id) && !v.rcv[k] && Math.hypot(v.rx[k] + 80, v.rz[k] - 250) < 700 && v.ry[k] > 1.2 && v.rs[k] > 0.7 && w.slopeAt(v.rx[k], v.rz[k]) < 0.3) b = k;
    v.treesNear(-60, 330, 300, (i) => q === null && T.canShake(i) && w.slopeAt(v.tx[i], v.tz[i]) < 0.25 && (q = i));
    if (!H.ok('achou árvore, pedra e coqueiro', t !== null && b !== null && q !== null, [t, b, q])) return;
    const D0 = dia(), s0 = v.ts[t];
    H.at(v.tx[t], v.tz[t] + v.treeRadius(t) + 1, Math.PI);
    H.give('machadoF', 1);
    H.face(v.tx[t], v.tz[t]);
    H.pop();
    H.key('attack', 1);
    H.until(() => firme('treeFall'), 2600);
    H.key('attack', 0);
    H.run(700);
    H.at(v.rx[b], v.rz[b] + __RK(v.rk[b]).r * v.rs[b] + 0.9, Math.PI);
    H.give('picaretaF', 1);
    H.face(v.rx[b], v.rz[b]);
    H.pop();
    H.key('attack', 1);
    H.until(() => firme('rockBreak'), 3600);
    H.key('attack', 0);
    H.run(60);
    H.ok('derrubou a árvore e quebrou a pedra', v.tst[t] === 1 && v.rst[b] === 1, [v.tst[t], v.rst[b]]);
    // Coqueiro: uma vez por dia
    H.at(v.tx[q], v.tz[q] + v.treeRadius(q) + 0.8, Math.PI);
    g.inv.sel = -1;
    H.run(10);
    H.face(v.tx[q], v.tz[q]);
    const f0 = g.drops.list.size, txt = H.use(/Sacudir/);
    H.run(120);
    H.ok('sacudir derruba frutos', !!txt && g.drops.list.size > f0, [txt, f0, g.drops.list.size]);
    H.hora(6);
    g.time.total += 24;
    g.advance(0);
    H.ok('no dia seguinte dá para sacudir de novo', !!T.canShake(q));
    T.shake(q);
    g.passHours(16);
    H.ok('no mesmo dia, dezesseis horas depois, ainda não', !T.canShake(q), g.time.h);
    // Longe dali, os dias passam
    g.goto(-600, 215, 0);
    const estado = () => ({ dias: +d0().toFixed(1), toco: v.tst[t] === 1, tam: +(v.ts[t] / s0).toFixed(2), pedra: v.rst[b] === 1 }), linha = [];
    for (const n of [2, 4.5, 6, 8, 10, 13]) {
      g.passHours((n - d0()) * 24);
      linha.push(estado());
      // No meio do caminho, salva e carrega: a contagem continua de onde estava
      if (n === 4.5 || n === 8) __save.restore(g, JSON.parse(JSON.stringify(__save.collect(g))));
    }
    const [d2, d4, d6, d8, d10, d13] = linha;
    H.ok('até o quinto dia só há o toco, e a pedra não volta', d2.toco && d4.toco && d2.pedra && d4.pedra && d6.pedra && d8.pedra, linha);
    H.ok('depois nasce uma muda que cresce aos poucos', !d6.toco && d6.tam < 0.6 && d8.tam > d6.tam && d8.tam < 0.95 && d10.tam > d8.tam, linha.map((l) => l.tam));
    H.ok('no fim está adulta, outra pedra aflorou e o tronco esquecido sumiu', d13.tam === 1 && !d13.pedra && ![...T.logs].some((L) => L.t === t), d13);
  }],
  ['colher plantas: dá o que promete, some e volta em quatro dias', async (H, g) => {
    const v = g.veg, w = g.world, P = {}, lista = [], RE = /Colher|Pegar|Arrancar|Vasculhar/;
    const DA = { fibra: ['fibra', 2, 4], folhas: ['folhas', 3, 5], galho: ['galho', 1, 1], pedra: ['pedra', 1, 1], concha: ['concha', 1, 1], cacto: ['cactoF', 1, 3], cogumelo: ['cogumelo', 1, 3], cogumeloV: ['cogumeloV', 1, 2], casca: ['casca', 1, 3], cenoura: ['cenoura', 1, 2], batata: ['batata', 1, 2] };
    g.wild.blind = true;
    g.god = true;
    g.inv.s.fill(null);
    // Uma de cada, na ilha inteira: chão seco, quase plano e sem outra ao lado
    for (let j = 3; j < 61; j += 2) for (let i = 3; i < 61; i += 2) {
      const L = v.genChunk(i, j).list.filter((q) => __PL(q.k).pick);
      for (const q of L) {
        const k = __PL(q.k).pick;
        if (P[k] || w.waterLevel(q.x, q.z) > q.y - 0.3 || w.slopeAt(q.x, q.z) > 0.2) continue;
        const a = (q.x + 1024) % 32, b = (q.z + 1024) % 32;
        if (a < 4 || a > 28 || b < 4 || b > 28 || L.some((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 3.2)) continue;
        let livre = true;
        v.treesNear(q.x, q.z, 4, () => (livre = false));
        v.rocksNear(q.x, q.z, 4, () => (livre = false));
        if (livre && g.pois.sites && !Object.values(w.meta.sites).some((s) => Math.hypot(s.x - q.x, s.z - q.z) < s.r + 6)) P[k] = { ...q };
      }
    }
    if (!H.ok('achou as onze plantas que dão alguma coisa', Object.keys(DA).every((k) => P[k]), Object.keys(P))) return;
    const naTela = (id) => {
      let r = null;
      v.plantsNear(P0.x, P0.z, 0.2, (q) => q.id === id && (r = q));
      return r;
    };
    let P0;
    const chega = (q) => {
      P0 = q;
      H.at(q.x, q.z + (__PL(q.k).r || 0.2) + 0.75, Math.PI);
      H.draw(3);
      H.face(q.x, q.z);
      H.run(10);
    };
    for (const k of Object.keys(DA)) {
      const [id, a, b] = DA[k];
      chega(P[k]);
      const n0 = g.inv.count(id), t = H.use(RE), n = g.inv.count(id) - n0, q = naTela(P[k].id);
      H.draw(1);
      const de = H.use(RE);
      lista.push([k, t, n, t && n >= a && n <= b && v.taken.has(P[k].id) && (!q || q.empty) && !de]);
    }
    H.ok('cada uma dá o que promete, uma vez só', lista.every((l) => l[3]), lista);
    // A mata em volta não é refeita quando uma planta volta, e nada brota diante de quem joga
    const d0 = g.time.total, A = P.folhas, casa = v.spot(A.id).k;
    H.ok('o número da planta diz onde ela está', Object.values(P).every((q) => Math.hypot(v.spot(q.id).x - q.x, v.spot(q.id).z - q.z) < 1.5));
    chega(A);
    g.passHours(90);
    H.ok('em menos de quatro dias não volta', v.taken.has(A.id), v.taken.size);
    g.passHours(24);
    H.ok('perto do jogador também não', v.taken.has(A.id) && !!naTela(A.id)?.empty, v.taken.size);
    H.draw(12);
    const antes = [...v.chunks].filter(([k]) => Math.abs((k % 64) - (casa % 64)) < 3 && Math.abs((k >> 6) - (casa >> 6)) < 3);
    H.at(A.x + 24, A.z, -Math.PI / 2);
    g.passHours(1);
    H.ok('nem diante da câmera', v.taken.has(A.id));
    H.at(A.x + 24, A.z, Math.PI / 2);
    g.passHours(1);
    H.draw(1);
    const mudou = antes.filter(([k, c]) => v.chunks.get(k) !== c).map(([k]) => k);
    H.ok('longe dos olhos ela volta', !v.taken.has(A.id) && naTela(A.id)?.empty === false, +((g.time.total - d0) / 24).toFixed(1));
    H.ok('só o pedaço de mata dela foi refeito', mudou.length === 1 && mudou[0] === casa && antes.length > 15, [antes.length, mudou.length]);
    // O pedaço de mata pode ser refeito com a mão já a caminho
    chega(A);
    H.tap('interact');
    H.run(4);
    v.chunks.delete(casa);
    v.stamp = -1;
    H.draw(1);
    H.until(() => !g.busy, 240);
    H.ok('colher vale para a planta que está na tela', v.taken.has(A.id) && !!naTela(A.id)?.empty, naTela(A.id));
  }],
  ['construir abre espaço: nenhuma folha atravessa a construção', async (H, g) => {
    const v = g.veg, w = g.world, S = Object.values(w.meta.sites);
    g.wild.blind = true;
    // Plantas largas em chão seco e plano, longe dos lugares da ilha
    const Q = [];
    for (let j = 4; j < 60 && Q.length < 3; j += 3) for (let i = 4; i < 60 && Q.length < 3; i += 3) {
      const q = v.genChunk(i, j).list.find((o) => v.folha[o.k] > 0.6 && w.waterLevel(o.x, o.z) < o.y - 0.5 && w.slopeAt(o.x, o.z) < 0.15 && !S.some((e) => Math.hypot(e.x - o.x, e.z - o.z) < e.r + 12) && Q.every((e) => e.k !== o.k));
      if (q) Q.push({ ...q });
    }
    if (!H.ok('achou três plantas largas diferentes', Q.length === 3, Q.map((q) => __PL(q.k).id))) return;
    const R = [];
    for (const q of Q) {
      const n = __PL(q.k).id, tem = () => {
        let r = false;
        v.plantsNear(q.x, q.z, 0.2, (o) => o.id === q.id && (r = true));
        return r;
      };
      H.at(q.x, q.z + 5, Math.PI);
      H.draw(2);
      const antes = tem(), x = q.x + 0.85 + v.folha[q.k] * q.s * 0.7, b = g.build.spawn('fogueira', x, w.heightAt(x, q.z), q.z, 0, {}), e = g.zones.m.get(b.id);
      H.draw(2);
      const some = !tem(), restos = [];
      v.plantsNear(x, q.z, 4, (o) => v.folha[o.k] && Math.hypot(o.x - x, o.z - q.z) < e.r + v.folha[o.k] * o.s && restos.push(__PL(o.k).id));
      g.build.remove(b);
      H.draw(2);
      R.push([n, antes, some, restos.length, tem(), Math.hypot(q.x - x, 0) > e.r + 0.25]);
    }
    H.ok('a planta com as folhas dentro do lugar sai inteira', R.every((r) => r[1] && r[2] && r[5]), R);
    H.ok('nenhuma outra folha alcança a construção', R.every((r) => !r[3]), R);
    H.ok('desfeita a construção, a planta está de volta', R.every((r) => r[4]), R);
  }],
  ['tronco e raízes são sólidos, e cada lado tem seu corte', async (H, g) => {
    g.wild.blind = true;
    g.god = true;
    const V = g.veg, T = g.trees, c = g.player.ctrl, folga = [];
    const acha = (id, n) => {
      const L = [];
      for (let i = 0; i < V.tx.length && L.length <= n; i++) if (__SP(V.tk[i]).id === id && !V.tst[i] && V.ts[i] > 0.9 && g.world.slopeAt(V.tx[i], V.tz[i]) < 0.12) L.push(i);
      return L[n];
    };
    // A samaúma tem paredes de raiz: o corpo para na casca que se vê, não dentro dela
    for (const n of [0, 2]) {
      const t = acha('samauma', n), x = V.tx[t], z = V.tz[t];
      for (const a of [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4]) {
        H.at(x + Math.sin(a) * 4.2, z + Math.cos(a) * 4.2, a + Math.PI);
        H.run(6);
        H.walk(null, [[x, z]], { tol: 0.3, stall: 40 });
        folga.push(Math.hypot(c.pos.x - x, c.pos.z - z) - T.girth(t, Math.atan2(c.pos.x - x, c.pos.z - z)));
      }
    }
    folga.sort((a, b) => a - b);
    H.ok('ninguém entra na samaúma', folga[0] > 0.22, folga[0].toFixed(2));
    H.ok('nem para longe dela', folga[folga.length >> 1] < 0.75, folga.map((q) => +q.toFixed(2)));
    // Raízes deitadas do jatobá: o pé sobe nelas e segue
    {
      const t = acha('jatoba', 1), x = V.tx[t], z = V.tz[t], P = [], h = [];
      for (let i = 0; i <= 16; i++) P.push([x + Math.sin((i / 16) * 6.28319) * 1.1, z + Math.cos((i / 16) * 6.28319) * 1.1]);
      H.at(P[0][0], P[0][1], Math.PI / 2);
      H.run(5);
      const w = H.walk(null, P.slice(1), { tol: 0.35, cada: () => h.push(c.pos.y - g.world.heightAt(c.pos.x, c.pos.z)) });
      H.ok('dá a volta no jatobá pisando nas raízes', w.ok && Math.max(...h) > 0.08 && Math.max(...h) < 0.45, [w.ok, Math.max(...h).toFixed(2)]);
    }
    // Bater do outro lado abre um segundo corte em vez de aprofundar o primeiro
    const t = acha('jatoba', 3), hp = __SP(V.tk[t]).hp * V.ts[t];
    H.at(V.tx[t], V.tz[t] + 3, Math.PI);
    H.run(5);
    const bate = (a, k) => {
      for (let i = 0; i < 4; i++) T.chop(t, { x: -Math.sin(a), z: -Math.cos(a) }, { x: V.tx[t], y: V.ty[t] + 0.7, z: V.tz[t] }, (hp * k) / 4);
    };
    bate(0, 0.3);
    const d1 = T.cutDepth(t, 0);
    H.ok('do lado intacto não há corte', T.cutDepth(t, Math.PI) === 0 && d1 > 0.1, d1.toFixed(2));
    bate(Math.PI, 0.25);
    const N = T.heroes.get(t).u.uNotch.value;
    H.ok('o segundo lado ganha o próprio corte e o primeiro não muda', T.cutDepth(t, Math.PI) > 0.08 && Math.abs(T.cutDepth(t, 0) - d1) < 0.01 && N[3] === 1 && N[7] === 1, [T.cutDepth(t, 0), T.cutDepth(t, Math.PI)].map((q) => +q.toFixed(2)));
    H.draw(3);
    bate(0, 0.6);
    H.ok('os dois somados derrubam a árvore', V.tst[t] === 1);
  }, { query: '?q=0&quente&res=0.15' }],
];
