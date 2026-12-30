// Corpo do jogador: gravidade, chão, degraus, escalada, câmera, água e mãos.
export default [
  ['andar, correr e pular', async (H, g) => {
    const P = H.plano(), c = g.player.ctrl;
    if (!H.ok('achou terreno plano', P)) return;
    const mede = (sprint) => {
      H.at(P.x, P.z - 5, 0);
      g.player.cam.yaw = Math.PI;
      g.surv.st = 100;
      H.key('up', 1);
      if (sprint) H.key('sprint', 1);
      H.run(40);
      const a = [c.pos.x, c.pos.z], s0 = g.surv.st;
      H.run(60);
      const d = Math.hypot(c.pos.x - a[0], c.pos.z - a[1]), gasto = s0 - g.surv.st;
      H.key('up', 0);
      H.key('sprint', 0);
      H.run(30);
      return { d, gasto };
    };
    const anda = mede(false), corre = mede(true);
    H.ok('com o direcional cheio, trota de leve', anda.d > 2.6 && anda.d < 4.2, `${anda.d.toFixed(2)} m/s`);
    H.ok('correr é bem mais rápido e cansa', corre.d > anda.d * 1.5 && corre.d < 8 && corre.gasto > 4, `${corre.d.toFixed(2)} m/s, fôlego −${corre.gasto.toFixed(1)}`);
    H.ok('para sem deslizar', Math.hypot(c.vel.x, c.vel.z) < 0.08);
    // Pulo: a altura precisa bater com v² / 2g
    H.at(P.x, P.z, 0);
    const y0 = c.pos.y;
    let mx = 0, t = 0;
    g.input.tap('jump');
    for (; t < 90; t++) {
      H.run(1);
      mx = Math.max(mx, c.pos.y - y0);
      if (t > 8 && c.grounded) break;
    }
    H.perto('altura do pulo (4,75² / 2g)', mx, 1.15, 0.12);
    H.perto('tempo no ar (2v / g)', t / 60, 0.97, 0.12);
    H.ok('volta exatamente ao chão', Math.abs(H.alt()) < 0.06, H.alt().toFixed(3));
    // Agachar e levantar encolhe a cápsula sem mexer nos pés
    H.at(P.x, P.z, 0);
    const y1 = c.pos.y, ys = [];
    for (const on of [true, false]) {
      H.tap('crouch');
      for (let i = 0; i < 25; i++) {
        ys.push(Math.abs(c.pos.y - y1));
        H.run(1);
      }
      H.ok(on ? 'agacha' : 'levanta', c.low === on && c.h < 1.3 === on);
    }
    H.ok('os pés não saem do lugar ao agachar e levantar', Math.max(...ys) < 0.03, Math.max(...ys).toFixed(3));
    // Sem fôlego não há corrida
    g.surv.st = 0;
    g.surv.tired = true;
    g.surv.lag = 9;
    H.key('up', 1);
    H.key('sprint', 1);
    H.run(50);
    H.ok('exausto não corre', c.speed < 4, c.speed.toFixed(2));
    H.key('up', 0);
    H.key('sprint', 0);
  }],
  ['queda livre e dano', async (H, g) => {
    const P = H.plano(), c = g.player.ctrl;
    const cai = (h) => {
      H.at(P.x, P.z, 0);
      g.surv.hp = 100;
      H.pop();
      g.goto(P.x, P.z, 0, P.y + h);
      c.grounded = false;
      const n = H.until(() => c.grounded, 400);
      H.run(2);
      const e = H.pop(['land', 'hurt']), l = e.find((q) => q[0] === 'land');
      return { t: n / 60, v: l?.[1].v || 0, dano: 100 - g.surv.hp };
    };
    const a = cai(1.6), b = cai(5), d = cai(11);
    H.perto('5 m levam √(2h/g) segundos', b.t, Math.sqrt(10 / 9.81), 0.08);
    H.perto('velocidade ao tocar o chão, 5 m', b.v, Math.sqrt(2 * 9.81 * 5), 0.6);
    H.ok('1,6 m não machuca', a.dano < 0.5, a.dano.toFixed(1));
    H.ok('5 m machuca pouco e 11 m machuca muito', b.dano > 1 && b.dano < 25 && d.dano > b.dano * 3, `${b.dano.toFixed(1)} e ${d.dano.toFixed(1)}`);
    g.surv.hp = 100;
    const m = cai(26);
    H.ok('26 m é fatal', g.dead, m.dano.toFixed(0));
  }],
  ['degraus, escalada, rampas e paredes', async (H, g) => {
    const P = H.plano(-600, 215, 9), c = g.player.ctrl, y = P.y;
    const vai = (n, sprint) => {
      H.at(P.x, P.z - 3.2, 0);
      g.surv.st = 100;
      g.player.cam.yaw = Math.PI;
      H.pop();
      H.key('up', 1);
      if (sprint) H.key('sprint', 1);
      H.run(n);
      H.key('up', 0);
      H.key('sprint', 0);
      return c.pos.y - y;
    };
    H.bloco('t', P.x, y - 0.2, P.z, 2, 0.26, 2);
    H.ok('degrau de 32 cm sobe andando', vai(52) > 0.25 && c.pos.z > P.z - 1.8, `${(c.pos.y - y).toFixed(2)} m, z ${(c.pos.z - P.z).toFixed(2)}`);
    g.phys.removeStatic('t');
    H.bloco('t', P.x, y - 0.2, P.z, 2, 0.7, 2);
    H.ok('mureta de 1,2 m barra quem só anda', vai(110) < 0.2 && c.pos.z < P.z - 1.9, `${(c.pos.y - y).toFixed(2)} m, z ${(c.pos.z - P.z).toFixed(2)}`);
    H.key('up', 1);
    H.run(6);
    H.tap('jump');
    H.ok('pular contra a mureta começa a escalada', !!c.climb && H.pop(['climb']).length === 1);
    const an = g.player.anim, mao = [];
    for (let i = 0; i < 70 && c.climb; i++) {
      H.run(1);
      const q = an.rig.gp[an.B.handR].clone().applyMatrix4(an.rootM);
      if (c.climb && c.climb.t > 0.15 && c.climb.t < 0.45) mao.push(Math.abs(q.y - (y + 1.2)));
    }
    H.key('up', 0);
    H.run(30);
    H.ok('termina em pé em cima dela', Math.abs(c.pos.y - y - 1.2) < 0.08 && c.grounded, (c.pos.y - y).toFixed(2));
    H.ok('a mão acompanha a borda durante a subida', mao.length > 3 && Math.min(...mao) < 0.3, mao.length ? `menor distância ${Math.min(...mao).toFixed(2)} m` : 'sem amostras');
    g.phys.removeStatic('t');
    H.bloco('t', P.x, y - 0.2, P.z, 2, 1.5, 0.4);
    vai(110);
    H.key('up', 1);
    H.tap('jump');
    H.run(70);
    H.key('up', 0);
    H.ok('muro de 2,8 m não se escala nem se atravessa', c.pos.z < P.z - 0.6 && c.pos.y - y < 0.2, `z ${(c.pos.z - P.z).toFixed(2)}`);
    g.phys.removeStatic('t');
    // Contra uma parede fina em corrida: nada de atravessar
    H.bloco('t', P.x, y - 0.2, P.z, 2, 1.6, 0.03);
    vai(140, true);
    H.ok('correr contra uma chapa de 6 cm não atravessa', c.pos.z < P.z - 0.25, (c.pos.z - P.z).toFixed(2));
    g.phys.removeStatic('t');
    // Rampas: 30° se sobe; 62° escorrega
    const rampa = (gr) => {
      const a = (gr * Math.PI) / 180;
      H.bloco('t', P.x, y - 1 + Math.sin(a) * 4 - Math.cos(a) * 0, P.z + Math.cos(a) * 4 - 1.2, 2.5, 1, 5, -a);
      const h = vai(170);
      const r = { h, z: c.pos.z - P.z };
      H.run(120);
      r.fica = c.pos.y - y;
      g.phys.removeStatic('t');
      return r;
    };
    const r1 = rampa(30), r2 = rampa(62);
    H.ok('rampa de 30° se sobe andando', r1.h > 1.2 && Math.abs(r1.fica - r1.h) < 0.12, `subiu ${r1.h.toFixed(2)} m e ficou em ${r1.fica.toFixed(2)}`);
    H.ok('ladeira de 62° devolve o jogador', r2.fica < 0.6, `ficou em ${r2.fica.toFixed(2)} m`);
  }],
  ['câmera desvia de paredes, chão e teto', async (H, g) => {
    const P = H.plano(-600, 215, 9), c = g.player.ctrl, K = g.player.cam, y = P.y, cam = g.camera.position;
    H.at(P.x, P.z, 0);
    K.first = false;
    K.pitch = -0.1;
    K.yaw = Math.PI;
    H.run(120);
    const longe = Math.hypot(cam.x - c.pos.x, cam.z - c.pos.z);
    H.ok('em campo aberto fica atrás do ombro', longe > 2.6 && longe < 4.2 && cam.z < c.pos.z, longe.toFixed(2));
    // Parede encostada nas costas
    H.bloco('t', P.x, y - 0.2, P.z - 1.2, 5, 2.2, 0.25);
    H.run(60);
    H.ok('parede atrás encolhe a câmera sem atravessar', cam.z > P.z - 0.95, (cam.z - P.z).toFixed(2));
    let pior = 0;
    for (let i = 0; i < 80; i++) {
      K.yaw += 0.08;
      H.run(2);
      const q = K.pivot, d = [cam.x - q.x, cam.y - q.y, cam.z - q.z], L = Math.hypot(...d), h = g.phys.cast(q.x, q.y, q.z, d[0] / L, d[1] / L, d[2] / L, L, undefined, c.col);
      if (h && h.info?.type === 'teste') pior = Math.max(pior, L - h.d);
    }
    H.ok('girando 360° junto à parede nunca passa para o outro lado', pior < 0.03, pior.toFixed(3));
    // Parede colada: a câmera encosta na cabeça e some o corpo inteiro, com a tocha e a chama; a luz continua
    g.phys.removeStatic('t');
    H.pop();
    H.give('tocha', 1);
    if (!g.equip.lit) g.equip.toggle();
    K.yaw = Math.PI;
    H.run(60);
    let chamas = 0;
    const put = g.flames.put;
    g.flames.put = function (...a) {
      chamas++;
      return put.apply(this, a);
    };
    H.run(1);
    const livre = [chamas, g.player.itemMesh.visible, !!g.equip.light];
    H.bloco('t', P.x, y - 0.2, P.z - 0.75, 5, 2.2, 0.25);
    H.run(60);
    chamas = 0;
    H.run(1);
    const colada = [chamas, g.player.itemMesh.visible, !!g.equip.light, +g.player.near.value.toFixed(2)];
    g.flames.put = put;
    H.ok('de longe se vê a tocha acesa na mão', livre[0] > 0 && livre[1] && livre[2], livre);
    H.ok('com a câmera colada a tocha some junto com o corpo e a luz fica', colada[0] === 0 && !colada[1] && colada[2] && colada[3] > 0.45, colada);
    g.inv.clear();
    H.run(5);
    g.phys.removeStatic('t');
    H.run(90);
    H.ok('sem a parede ela volta ao lugar', Math.hypot(cam.x - c.pos.x, cam.z - c.pos.z) > 2.4);
    // Olhando para cima: a câmera não entra no chão
    let baixo = 9;
    for (const [x, z] of [[P.x, P.z], [-380, -560], [240, 20], [340, -380]]) {
      H.at(x, z, 0);
      K.pitch = 0.9;
      for (let i = 0; i < 24; i++) {
        K.yaw += 0.26;
        H.run(5);
        baixo = Math.min(baixo, cam.y - g.world.heightAt(cam.x, cam.z));
      }
    }
    H.ok('mirando para cima não entra no terreno', baixo > 0.08, baixo.toFixed(2) + ' m do chão');
    K.pitch = -0.1;
    // Primeira pessoa: altura dos olhos, agachar e troca suave
    H.at(P.x, P.z, 0);
    H.tap('view');
    const passos = [];
    for (let i = 0; i < 60; i++) {
      const a = cam.clone();
      H.run(1);
      passos.push(a.distanceTo(cam));
    }
    H.ok('troca para primeira pessoa', K.first && K.k1 > 0.98);
    H.ok('a troca é contínua, sem corte', Math.max(...passos) < 0.6, Math.max(...passos).toFixed(2));
    H.perto('altura dos olhos', cam.y - c.pos.y, 1.62, 0.12);
    H.low(true);
    H.run(30);
    H.ok('agachado, os olhos descem', cam.y - c.pos.y < 1.19 && c.low, (cam.y - c.pos.y).toFixed(2));
    H.low(false);
    H.tap('view');
    H.run(60);
    H.ok('volta à terceira pessoa', !K.first && K.k1 < 0.02);
  }],
  // A câmera baixa sai da areia seca e chega rente à água: a altura dela não pode virar número inválido (tela preta)
  ['na beira da água a câmera nunca some', async (H, g) => {
    const w = g.world, cam = g.player.cam, e = g.camera.matrixWorld.elements, ruim = [];
    g.wild.blind = true;
    g.god = true;
    let pontos = 0, quadros = 0, rente = 0;
    const lagos = w.meta.lakes.filter((l) => !l.hot).map((l) => [l.x, l.z, l.r * 1.6, -1]);
    for (const [cx, cz, R, dir] of [[0, 0, 1000, 1], ...lagos]) for (let a = 0; a < 6.28; a += dir > 0 ? 0.16 : 0.8) {
      // Da água para a terra até a margem: o último ponto molhado
      let r = R, m = null;
      const X = (q) => cx + Math.sin(a) * q, Z = (q) => cz + Math.cos(a) * q, molhado = (q) => Number.isFinite(g.waterY(X(q), Z(q))) && w.waterLevel(X(q), Z(q)) > w.heightAt(X(q), Z(q));
      for (; r > 0; r -= 0.5) if (molhado(r) !== molhado(r - 0.5)) {
        m = r;
        break;
      }
      if (m === null || w.slopeAt(X(m), Z(m)) > 0.5) continue;
      pontos++;
      // O jogador fica em terra, de costas para a água, com a câmera baixa atrás dele, e recua
      const mar = molhado(m) ? 1 : -1, px = X(m - mar * 2.2), pz = Z(m - mar * 2.2), y0 = Math.atan2(X(m) - px, Z(m) - pz);
      g.goto(px, pz, y0 + Math.PI);
      cam.yaw = y0;
      cam.pitch = 0.42;
      H.key('down', 1);
      for (let k = 0; k < 75; k++) {
        cam.pitch = 0.42 + 0.2 * Math.sin(k * 0.3);
        H.run(1, 1 / 30);
        quadros++;
        const wl = g.waterY(e[12], e[14]);
        if (Number.isFinite(wl) && Math.abs(e[13] - wl) < 0.3) rente++;
        if (!Number.isFinite(e[12] + e[13] + e[14])) {
          ruim.push([X(m) | 0, Z(m) | 0, k]);
          break;
        }
      }
      H.key('down', 0);
    }
    // Carregar uma partida salva nadando, estando em terra seca: a câmera cai direto na linha da água
    let saltos = 0;
    for (let k = 0; k < 60; k++) {
      g.goto(-600, 215, 0);
      cam.pitch = 0;
      H.run(3);
      const a = k * 0.35, R = 860 + (k % 5) * 14;
      if (w.heightAt(Math.sin(a) * R, Math.cos(a) * R) > -3) continue;
      saltos++;
      g.goto(Math.sin(a) * R, Math.cos(a) * R, a);
      cam.pitch = -0.3 + (k % 13) * 0.06;
      for (let q = 0; q < 20; q++) {
        H.run(1);
        if (!Number.isFinite(e[12] + e[13] + e[14])) {
          ruim.push(['salto', k, q]);
          break;
        }
      }
    }
    H.ok('andou por muitas margens com a câmera rente à água', pontos > 20 && rente > 60, { pontos, quadros, rente });
    H.ok('foi da terra seca direto para o mar', saltos > 20, saltos);
    H.ok('a câmera sempre tem um lugar válido', !ruim.length, ruim.slice(0, 8));
  }],
  ['nadar, mergulhar e voltar à tona', async (H, g) => {
    const c = g.player.ctrl, W = g.world, S = g.surv;
    H.at(-82, 352, 0);
    g.player.cam.yaw = Math.PI;
    H.pop();
    H.key('up', 1);
    const n = H.until(() => c.swim, 900);
    H.ok('entrar no mar vira nado', c.swim && n < 900 && H.pop(['swimStart']).length === 1, `${(n / 60).toFixed(1)} s`);
    H.run(420);
    H.key('up', 0);
    const fundo = g.waterY(c.pos.x, c.pos.z) - W.heightAt(c.pos.x, c.pos.z);
    H.run(120);
    const tona = g.waterY(c.pos.x, c.pos.z) - c.pos.y;
    H.ok('boia com a cabeça fora da água', !c.under && tona > 1.1 && tona < 1.75, `${tona.toFixed(2)} m submerso, fundo a ${fundo.toFixed(1)} m`);
    S.air = 100;
    H.key('crouch', 1);
    g.player.cam.pitch = -0.9;
    H.key('up', 1);
    H.until(() => c.under, 200);
    H.run(80);
    H.ok('mergulha e gasta o ar', c.under && S.air < 98, `ar ${S.air.toFixed(0)}`);
    H.ok('a câmera entra na água com ele', g.camUnder);
    // Afogamento: sem ar perde vida, e avisa
    S.air = 0.5;
    S.hp = 100;
    H.pop();
    H.run(200);
    const e = H.pop(['hurt']);
    H.ok('sem ar, afoga aos poucos', e.length >= 2 && e.every((q) => q[1].cause === 'afogamento') && S.hp < 80, `vida ${S.hp.toFixed(0)}`);
    H.key('crouch', 0);
    H.key('up', 0);
    S.hp = 100;
    H.pop();
    const k = H.until(() => !c.under, 900);
    H.ok('solta tudo e o corpo sobe sozinho', !c.under, `${(k / 60).toFixed(1)} s`);
    H.run(180);
    H.ok('na superfície o fôlego volta, com um arquejo', S.air > 60 && H.pop(['gasp']).length === 1, `ar ${S.air.toFixed(0)}`);
    g.player.cam.pitch = -0.1;
    // Volta à praia andando
    g.player.cam.yaw = 0;
    H.key('up', 1);
    H.until(() => !c.swim && c.depth < 0.1, 3000);
    H.key('up', 0);
    H.run(20);
    H.ok('sai da água andando e molhado', !c.swim && c.grounded && g.player.wet.y > 0.5, `molhado ${g.player.wet.y.toFixed(2)}`);
  }],
  ['objetos soltos: gravidade, repouso e boiar', async (H, g) => {
    const P = H.plano(), W = g.world;
    H.at(P.x, P.z, 0);
    const L = ['pedra', 'galho', 'coco', 'machado', 'ferro'].map((id, i) => g.drops.spawn(id, 1, P.x + 1.5 + i * 0.5, P.y + 2.2, P.z + 1, [0, 0, 0]));
    H.run(20);
    const v = L.map((d) => d.body.rb.linvel().y);
    H.ok('caem com a gravidade', v.every((q) => q < -2 && q > -3.6), v.map((q) => q.toFixed(1)).join(' '));
    H.run(420);
    const h = L.map((d) => {
      const t = d.body.rb.translation();
      return t.y - W.heightAt(t.x, t.z);
    });
    H.ok('repousam no chão, nem flutuando nem enterrados', h.every((q) => q > -0.06 && q < 0.3), h.map((q) => q.toFixed(2)).join(' '));
    // No mar: madeira boia, pedra afunda
    let mx = -82, mz = 352;
    while (g.waterY(mx, mz) - W.heightAt(mx, mz) < 2.6) mz += 2;
    H.at(mx, mz - 4, 0);
    const B = ['galho', 'pedra'].map((id, i) => g.drops.spawn(id, 1, mx + i, g.waterY(mx, mz) + 1, mz, [0, 0, 0]));
    H.pop();
    H.run(420);
    const d = B.map((q) => {
      const t = q.body.rb.translation();
      return g.waterY(t.x, t.z) - t.y;
    });
    H.ok('galho boia', Math.abs(d[0]) < 0.35, d[0].toFixed(2));
    H.ok('pedra vai ao fundo', d[1] > 1.6, d[1].toFixed(2));
  }],
  ['derrubar árvore, cortar e deixar para trás', async (H, g) => {
    const v = g.veg, c = g.player.ctrl, acha = (x, z) => {
      let b = null;
      v.treesNear(x, z, 70, (t) => {
        const s = __SP(v.tk[t]);
        if (!b && s.id === 'jatoba' && !v.tst[t] && v.ts[t] > 0.8 && g.world.slopeAt(v.tx[t], v.tz[t]) < 0.25) b = t;
      });
      return b;
    };
    const corta = (t) => {
      const x = v.tx[t], z = v.tz[t], r = v.treeRadius(t);
      H.at(x, z + r + 1, Math.PI);
      H.give('machado', 1);
      H.face(x, z);
      H.pop();
      H.key('attack', 1);
      const n = H.until(() => {
        g.surv.st = 100;
        if (g.inv.held) g.inv.held.d = 99;
        return H.ev.some((e) => e[0] === 'treeFall');
      }, 2600);
      H.key('attack', 0);
      return n;
    };
    const t1 = acha(-60, 200);
    if (!H.ok('achou um jatobá', t1 !== null)) return;
    const n = corta(t1), ev = H.pop(['chop', 'treeFall']);
    H.ok('cai depois de vários golpes, não some', n < 2600 && ev.filter((e) => e[0] === 'chop').length > 8, `${ev.filter((e) => e[0] === 'chop').length} golpes`);
    H.ok('existe um tronco caindo de verdade', g.trees.falling.size === 1 && g.trees.logs.size === 1);
    H.run(330);
    const imp = H.pop(['treeImpact', 'treeShake']);
    H.ok('bate no chão com impacto', imp.some((e) => e[0] === 'treeImpact'));
    H.until(() => [...g.trees.logs][0].rest, 900);
    const L = [...g.trees.logs][0], a = g.trees.at(L, L.y0 + 2, L.m.position.clone());
    H.ok('o tronco deitado encosta no terreno', Math.abs(a.y - g.world.heightAt(a.x, a.z)) < 1.2, (a.y - g.world.heightAt(a.x, a.z)).toFixed(2));
    H.at(a.x + 1.3, a.z, -Math.PI / 2);
    H.face(a.x, a.z);
    H.key('attack', 1);
    H.until(() => {
      g.surv.st = 100;
      if (g.inv.held) g.inv.held.d = 99;
      return H.ev.filter((e) => e[0] === 'logCut').length >= 2;
    }, 2400);
    H.key('attack', 0);
    H.ok('o tronco vira toras', H.pop(['logCut']).length >= 2 && [...g.drops.list].some((d) => ['madeira', 'galhoG', 'galho', 'folhas', 'casca'].includes(d.id)) || g.inv.count('madeira') > 0 || (g.trees.pieces?.size ?? g.trees.bits?.size ?? 1) > 0);
    // Vai embora no meio da queda: nada pode travar nem sumir
    const t2 = acha(-20, 230);
    if (!H.ok('achou outro jatobá', t2 !== null && t2 !== t1)) return;
    corta(t2);
    H.run(20);
    H.at(300, 100, 0);
    H.run(500);
    H.ok('longe, a árvore termina de cair e o jogo segue', g.trees.falling.size === 0 && Number.isFinite(c.pos.y));
    H.at(v.tx[t2] + 6, v.tz[t2], 0);
    H.run(120);
    const M = [...g.trees.logs].map((q) => q.m.position).filter((q) => Math.hypot(q.x - v.tx[t2], q.z - v.tz[t2]) < 25);
    H.ok('ao voltar, o tronco está deitado lá', M.length >= 1 && M.every((q) => q.y > g.world.heightAt(q.x, q.z) - 1.5), M.length);
  }],
  // A mão esquerda já esteve espelhada: palma para fora e objetos presos pelo dorso
  ['mãos do lado certo: palma, polegar e empunhadura', async (H, g) => {
    const P = H.plano(), an = g.player.anim, rig = an.rig, V = g.player.eye.constructor, M4 = g.player.anim.rootM.constructor;
    H.at(P.x, P.z, 0);
    g.inv.s.fill(null);
    g.equip.sel = -1;
    H.run(120);
    for (const A of an.arm) {
      const q = rig.gq[A.h], n = A.hN.clone().applyQuaternion(q), t = A.hT.clone().applyQuaternion(q), d = A.hD.clone().applyQuaternion(q), nome = A.s > 0 ? 'esquerda' : 'direita';
      H.ok(`${nome}: a palma olha para o corpo`, -A.s * n.x > 0.6, n.toArray().map((v) => +v.toFixed(2)));
      H.ok(`${nome}: o polegar fica na frente e os dedos para baixo`, t.z > 0.5 && d.y < -0.7, [t.z, d.y].map((v) => +v.toFixed(2)));
    }
    // Com cada objeto: o cabo passa pela palma, os dedos dão a volta por um lado e o polegar pelo outro
    const A = an.arm[1], pt = (l) => l.map((p) => new V(-p[0], p[1], p[2])), junta = (L, b, j) => L[j + 1].clone().sub(L[j]).applyQuaternion(rig.gq[b[j]]).add(rig.gp[b[j]]);
    const TH = pt(rig.pts.th), IX = pt(rig.pts.ix), MD = pt(rig.pts.md), R = [];
    for (const id of ['machado', 'machadoF', 'picareta', 'enxada', 'martelo', 'clava', 'lanca', 'tocha', 'vara']) {
      g.inv.s.fill(null);
      H.give(id, 1);
      H.run(60);
      const L = new M4().copy(an.rootM).invert().multiply(an.itemM), o = new V().setFromMatrixPosition(L), e = new V(0, 1, 0).transformDirection(L), q = rig.gq[A.h], N = A.hN.clone().applyQuaternion(q), D = A.hD.clone().applyQuaternion(q), w = rig.gp[A.h];
      // Coordenadas em volta do cabo: d ao longo dos dedos, n para fora da palma
      const vol = (p) => {
        const v = p.clone().sub(o);
        v.addScaledVector(e, -v.dot(e));
        return { r: v.length(), d: v.dot(D), n: v.dot(N) };
      };
      const r = A.gr.r, dedos = [[IX, A.ix], [MD, A.md]].map(([l, b]) => [0, 1, 2].map((j) => vol(junta(l, b, j)))), pol = vol(junta(TH, A.th, 2)), palma = o.clone().sub(w).dot(N);
      const encosta = dedos.every((f) => f.every((k) => k.r > r - 0.002 && k.r < r + 0.034)), volta = dedos.every((f) => f[1].n > 0 && f[2].d < f[0].d), oposto = pol.n > 0 && pol.d < Math.max(...dedos.map((f) => f[1].d));
      R.push([id, palma > 0.012 && palma < 0.06 && encosta && volta && oposto, +palma.toFixed(3), dedos.map((f) => f.map((k) => +(k.r - r).toFixed(3))), +pol.n.toFixed(3)]);
    }
    H.ok('cada objeto fica na palma, com os dedos e o polegar fechados em volta', R.every((l) => l[1]), R.filter((l) => !l[1]).length ? R.filter((l) => !l[1]) : R.length);
  }],
  // Parte da pele do rosto seguia o pescoço: com a cabeça virada, olhos e sobrancelhas saíam do lugar
  ['o rosto é uma peça só, para qualquer lado que se olhe', async (H, g) => {
    const an = g.player.anim, id = an.rig.id, cab = new Set(['head', 'eyeL', 'eyeR', 'lids'].map((k) => id[k])), L = [];
    g.scene.traverse((o) => o.isMesh && o.geometry.attributes.skinIndex && o.geometry.attributes.position.count > 6000 && L.push(o.geometry));
    H.ok('achou as malhas de perto e de longe', L.length >= 2, L.map((q) => q.attributes.position.count));
    let n = 0, pior = 1;
    for (const q of new Set(L)) {
      const p = q.attributes.position, J = q.attributes.skinIndex, W = q.attributes.skinWeight, k = W.normalized || W.getX(0) <= 1 ? 1 : 1 / 255;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < 1.612 || p.getY(i) > 1.80 || Math.abs(p.getX(i)) > 0.12 || p.getZ(i) < -0.10) continue;
        let w = 0;
        for (let c = 0; c < 4; c++) if (cab.has(J.getComponent(i, c))) w += W.getComponent(i, c) * k;
        n++;
        pior = Math.min(pior, w);
      }
    }
    H.ok('toda a pele acima do queixo segue só a cabeça', n > 4000 && pior > 0.99, [n, +pior.toFixed(3)]);
  }],
  // Antes: ajoelhava, esperava e só então levantava
  ['apanhar é rápido, de pé, andando e em sequência', async (H, g) => {
    const P = H.plano(), c = g.player.ctrl, an = g.player.anim, I = g.inv, head = an.rig.id.head;
    g.wild.blind = true;
    g.god = true;
    I.s.fill(null);
    g.equip.sel = -1;
    const solta = (n, passo = 0) => {
      for (const d of [...g.drops.list]) g.drops.remove?.(d);
      for (let i = 0; i < n; i++) g.drops.spawn('pedra', 1, P.x + (i - (n - 1) / 2) * 0.34, P.y + 0.35, P.z + 0.9 + passo * i, [0, 0, 0]);
      H.run(80);
    };
    H.at(P.x, P.z, 0);
    H.face(P.x, P.z + 1);
    solta(1);
    H.run(12);
    const h0 = an.rig.gp[head].y;
    let t = 0, baixo = 9, voou = 0, nela = 9;
    H.tap('interact');
    if (!H.ok('começa a apanhar', g.busy, g.inter.cur?.text)) return;
    for (; g.busy && t < 200; t++) {
      baixo = Math.min(baixo, an.rig.gp[head].y);
      H.run(1);
      voou = Math.max(voou, g.grab.list.length);
      if (voou && nela > 8) nela = t / 60;
    }
    H.ok('o objeto entra na mochila', I.count('pedra') === 1);
    H.ok('a pessoa fica livre em menos de 0,35 s', t / 60 < 0.35, `${(t / 60).toFixed(2)} s`);
    H.ok('sem ajoelhar', h0 - baixo < 0.42, `${((h0 - baixo) * 100).toFixed(0)} cm`);
    H.ok('o objeto vai do chão à mão', voou === 1, `${nela.toFixed(2)} s`);
    H.run(40);
    H.ok('e some da mão depois', g.grab.list.length === 0);
    // Andando, sem parar
    solta(1);
    H.face(P.x, P.z + 1);
    H.run(12);
    H.key('up', 1);
    g.player.cam.yaw = Math.PI;
    H.run(3);
    const z0 = c.pos.z;
    H.tap('interact');
    const q = H.until(() => !g.busy, 60);
    H.ok('dá para apanhar andando', I.count('pedra') === 2 && c.pos.z - z0 > 0.25, `${(c.pos.z - z0).toFixed(2)} m em ${(q / 60).toFixed(2)} s`);
    H.key('up', 0);
    // Botão segurado: limpa o que estiver em volta
    H.at(P.x, P.z, 0);
    H.face(P.x, P.z + 1);
    solta(4);
    H.key('interact', 1);
    const n = H.until(() => I.count('pedra') === 6, 240);
    H.key('interact', 0);
    H.ok('segurar o botão apanha tudo em volta', I.count('pedra') === 6 && n < 150, `${(n / 60).toFixed(1)} s para quatro`);
    H.until(() => !g.busy, 60);
    // Com ferramenta na mão direita, quem pega é a esquerda
    solta(1);
    H.give('machado', 1);
    H.run(50);
    const antes = I.count('pedra');
    H.tap('interact');
    H.run(4);
    H.ok('armado, apanha com a mão livre', g.busy && an.esq === true, [g.busy, an.esq]);
    H.until(() => !g.busy, 60);
    H.ok('sem largar a ferramenta', I.count('pedra') === antes + 1 && I.held?.id === 'machado', I.held?.id);
  }],
  // Dois polegares: um segura o golpe forte, o outro mexe nos atalhos. As mãos não podem ficar presas
  ['golpe forte interrompido não trava as mãos', async (H, g) => {
    const P = H.plano(-600, 215, 8), I = g.inv, R = [], presos = [];
    g.wild.blind = true;
    const itens = ['clava', 'lanca', 'machado', 'tocha', 'cantil', 'vara', 'banana', 'galho', 's_milho', 'sinalizador'];
    H.at(P.x, P.z, 0);
    for (const arma of ['clava', 'lanca', 'machado']) for (const outro of [...itens.filter((k) => k !== arma), null]) {
      I.s.fill(null);
      I.s[0] = null;
      I.add(arma, 1);
      if (outro) I.add(outro, 1);
      const a = I.s.findIndex((s) => s?.id === arma), b = outro ? I.s.findIndex((s) => s?.id === outro) : a;
      I.sel = a;
      g.surv.st = 100;
      H.run(5);
      H.key('attack', 1);
      H.run(45);
      R.push(g.combat.charging);
      H.tap('slot' + b);
      H.run(20);
      H.key('attack', 0);
      H.run(150);
      if (g.busy || g.combat.charging || g.combat.holding !== null) presos.push([arma, outro, g.busy]);
    }
    H.ok('o golpe forte estava armado em todas as trocas', R.length === 30 && R.every(Boolean), R.length);
    H.ok('trocar de item solta as mãos', !presos.length, presos);
    // Pular e cair na água também desistem do golpe
    const arma = () => {
      I.s.fill(null);
      I.add('clava', 1);
      I.sel = 0;
      g.surv.st = 100;
      H.run(5);
      H.key('attack', 1);
      H.run(45);
    };
    arma();
    H.pop();
    H.tap('jump');
    H.run(10);
    H.key('attack', 0);
    H.run(90);
    H.ok('pular desiste do golpe, sem bater no ar', !H.pop(['swing']).length && !g.busy);
    arma();
    H.pop();
    H.key('attack', 0);
    H.run(90);
    const e = H.pop(['swing']);
    H.ok('sem interrupção, sai um golpe forte e as mãos ficam livres', e.length === 1 && e[0][1].heavy && !g.busy, e.map((x) => x[1]));
    // Guarda erguida: a pose e o efeito andam sempre juntos
    const C = g.combat, junto = () => C.blocking === (g.busy === 'block');
    I.add('lanca', 1);
    H.key('block', 1);
    H.run(20);
    const g1 = C.blocking && junto();
    H.tap('slot1');
    H.run(3);
    H.ok('trocar de arma com a guarda erguida mantém a guarda na arma nova', g1 && C.blocking && junto() && g.held.id === 'lanca', [g1, C.blocking, g.busy, g.held?.id]);
    H.tap('jump');
    let ar = 0, ok = 0;
    for (let k = 0; k < 90; k++) {
      H.run(1);
      if (!g.player.ctrl.grounded) {
        ar++;
        ok += !C.blocking && junto();
      }
    }
    H.ok('no pulo a guarda baixa e volta ao pousar', ar > 10 && ok === ar && C.blocking && junto(), [ar, ok, C.blocking]);
    // Aparo: só com a guarda erguida na hora certa, não apertando sem parar
    const c = g.player.ctrl, bate = () => {
      g.surv.hp = 100;
      C.iframe = 0;
      return C.hurt(20, c.pos.x + Math.sin(c.yaw), c.pos.z + Math.cos(c.yaw), {});
    };
    H.key('block', 0);
    H.run(60);
    H.key('block', 1);
    H.run(4);
    const limpo = bate();
    H.run(40);
    const tarde = bate();
    let aparos = 0;
    for (let k = 0; k < 6; k++) {
      H.key('block', 0);
      H.run(6);
      H.key('block', 1);
      H.run(4);
      aparos += bate() === -1;
    }
    H.key('block', 0);
    H.run(30);
    H.ok('erguer a guarda na hora do golpe apara; segurar só reduz', limpo === -1 && tarde > 0 && tarde < 20, [limpo, tarde]);
    H.ok('apertar defesa sem parar não apara', aparos === 0, aparos);
  }],
  ['controle de videogame joga de verdade', async (H, g) => {
    g.wild.blind = true;
    const P = H.plano(-600, 215, 10), bt = Array.from({ length: 16 }, () => ({ pressed: false })), pad = { axes: [0, 0, 0, 0], buttons: bt };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    H.at(P.x, P.z, 0);
    const c = g.player.ctrl, cam = g.player.cam, x0 = c.pos.x, z0 = c.pos.z, yaw0 = cam.yaw;
    pad.axes[1] = -1;
    H.run(60);
    H.ok('o analógico esquerdo anda', Math.hypot(c.pos.x - x0, c.pos.z - z0) > 2, +Math.hypot(c.pos.x - x0, c.pos.z - z0).toFixed(1));
    pad.axes[1] = 0.1;
    H.run(40);
    H.ok('a folga do analógico não faz andar', Math.hypot(c.vel.x, c.vel.z) < 0.05);
    pad.axes[2] = 1;
    H.run(20);
    pad.axes[2] = 0;
    H.ok('o analógico direito gira a câmera', Math.abs(cam.yaw - yaw0) > 0.3, +(cam.yaw - yaw0).toFixed(2));
    const aperta = (i, n = 2) => {
      bt[i].pressed = true;
      H.run(n);
      bt[i].pressed = false;
      H.run(2);
    };
    H.pop();
    aperta(0);
    H.ok('A pula', H.pop(['jump']).length === 1);
    H.run(80);
    const s0 = g.inv.sel;
    aperta(15);
    const s1 = g.inv.sel;
    aperta(14);
    aperta(14);
    H.ok('o direcional troca de atalho nos dois sentidos', s1 === (Math.max(0, s0) + 1) % 6 && g.inv.sel === (Math.max(0, s0) + 5) % 6, [s0, s1, g.inv.sel]);
    H.run(30);
    H.pop();
    aperta(7, 6);
    H.run(30);
    H.ok('o gatilho direito golpeia', H.pop(['swing']).length >= 1);
    H.run(60);
    bt[6].pressed = true;
    H.run(20);
    H.ok('o gatilho esquerdo bloqueia', g.combat.blocking === true);
    bt[6].pressed = false;
    H.run(10);
    delete navigator.getGamepads;
  }],
  ['relógio no pulso: sobe à frente dos olhos, mostra os valores reais e troca as cinco páginas', async (H, g) => {
    await H.plano();
    const w = g.player.watch;
    H.ok(w.m.every((m) => m.visible || g.player.close), 'o relógio aparece no braço');
    g.surv.water = 41;
    g.player.cam.first = false;
    H.run(20);
    H.tap('watch');
    H.run(90);
    H.ok(w.on && g.busy === 'watch' && g.player.cam.first, 'o braço sobe e a câmera vai para os olhos');
    H.run(240);
    H.ok(w.on && g.player.anim.clip?.name === 'relogio', 'o braço fica parado enquanto se lê');
    const v = new (g.player.eye.constructor)(0, 0, 0.0044).applyMatrix4(w.m[1].matrixWorld).project(g.camera);
    H.ok(Math.abs(v.x) < 0.12 && Math.abs(v.y) < 0.2, `a tela fica no meio da vista (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
    const ks = new Set();
    for (let i = 0; i < 5; i++) {
      ks.add(w.visor.k);
      if (i === 1) H.ok(w.visor.k.includes('"ÁGUA",41') || w.visor.k.includes('"ÁGUA",40'), 'a barra de água é a do jogador: ' + w.visor.k);
      H.tap('watchPage');
      H.run(20);
    }
    H.ok(ks.size === 5 && w.page === 0, 'cinco páginas diferentes e volta à primeira');
    H.tap('watch');
    H.run(90);
    H.ok(!w.on && !g.busy && !g.player.cam.first, 'o braço desce e a câmera volta');
  }],
];
