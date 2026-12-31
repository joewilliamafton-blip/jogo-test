// Barcos primitivos: canoa, caiaque e jangada no lago, na praia e no mar aberto.
export default [
  ['canoa e caiaque: entrar da água, remar, virar para os dois lados, segurar e dar ré', async (H, g) => {
    H.low();
    H.hora(11);
    const V = g.veic, c = g.player.ctrl, X = -37, Z = -107, y = g.waterY(X, Z);
    for (const [k, vel] of [['canoa', 2.2], ['caiaque', 2.6]]) {
      const v = V.cria(k, X, y - 0.05, Z, 0.6, { meu: 1 }), C = v.E.casco;
      H.at(X + 1.3, Z, 0, y - 1.3);
      H.run(60);
      const calado = y - v.pos.y;
      H.ok(`${k}: boia vazio com pouco casco na água`, calado > 0.01 && calado < C.calado, calado);
      g.inter.scan();
      H.ok(`${k}: dá para entrar nadando`, c.swim && g.inter.cur?.text === v.E.sobe, [c.swim, g.inter.cur?.text]);
      H.tap('interact');
      H.run(60);
      H.ok(`${k}: entra, e o casco afunda um pouco com o peso`, V.dono === v && y - v.pos.y > calado + 0.03 && y - v.pos.y < C.calado * 1.6, y - v.pos.y);
      const cam = g.player.cam;
      cam.yaw = V.giro(v) + Math.PI;
      g.surv.st = 100;
      H.pop();
      H.key('up', 1);
      H.run(300);
      H.ok(`${k}: pega velocidade remando`, v.S.v > vel, v.S.v);
      H.ok(`${k}: cada remada faz som`, H.pop(['veic']).filter((e) => e[1].nome === 'remada').length > 3);
      const giro = (lado) => {
        const a = V.giro(v);
        H.key(lado, 1);
        H.run(75);
        H.key(lado, 0);
        const d = V.giro(v) - a;
        return Math.atan2(Math.sin(d), Math.cos(d));
      }, e = giro('left'), d = giro('right');
      H.ok(`${k}: vira para os dois lados`, e > 0.25 && d < -0.25, [e, d]);
      H.ok(`${k}: não deita na curva`, 1 - 2 * (v.G.quaternion.x ** 2 + v.G.quaternion.z ** 2) > 0.98);
      H.run(90);
      const v0 = v.S.v;
      H.key('up', 0);
      H.key('block', 1);
      H.run(75);
      H.ok(`${k}: o remo parado na água segura o barco`, v.S.v < v0 * 0.45, [v0, v.S.v]);
      H.run(200);
      H.ok(`${k}: e depois rema de ré`, v.S.v < -0.15, v.S.v);
      H.key('block', 0);
      H.tap('interact');
      H.run(40);
      H.ok(`${k}: sai para a água ao lado`, !V.dono && c.swim && Math.hypot(c.pos.x - v.pos.x, c.pos.z - v.pos.z) < 2.2);
      const p = [v.pos.x, v.pos.z];
      H.run(400);
      H.ok(`${k}: vazio, fica onde foi deixado`, Math.hypot(v.pos.x - p[0], v.pos.z - p[1]) < 2.5, Math.hypot(v.pos.x - p[0], v.pos.z - p[1]));
      V.remove(v);
    }
  }],
  ['jangada: vela, corda frouxa, zinga, âncora e rumo contra o vento', async (H, g) => {
    H.low();
    H.hora(11);
    g.weather.set('vento', 9);
    g.weather.settle();
    H.run(5);
    const V = g.veic, X = -37, Z = -107, y = g.waterY(X, Z), U = __U.uWind.value, vento = Math.atan2(U.x, U.y);
    // Rumo em relação ao vento: 0 de cara para ele, π com ele nas costas
    const corre = (b, n = 420) => {
      H.at(X, Z, 0, y - 1.3);
      const v = V.cria('jangada', X, y - 0.1, Z, vento + Math.PI - b, { meu: 1 });
      H.run(20);
      V.monta(v);
      H.run(20);
      H.tap('attack');
      H.run(n);
      return v;
    };
    let v = corre(Math.PI / 2);
    const lado = v.S.v;
    H.ok('com vento de lado ela anda bem', lado > 1.6, lado);
    H.ok('de pé, sem deitar com a vela cheia', 1 - 2 * (v.G.quaternion.x ** 2 + v.G.quaternion.z ** 2) > 0.97);
    H.key('block', 1);
    H.run(240);
    H.ok('soltar a corda da vela tira a força', v.S.v < lado * 0.72, [lado, v.S.v]);
    H.key('block', 0);
    H.pop();
    H.tap('use');
    H.run(60);
    H.ok('joga a âncora', v.S.ancora && H.pop(['veic']).some((e) => e[1].nome === 'ancora'), !!v.S.ancora);
    const A = v.S.ancora;
    H.run(700);
    H.ok('presa na âncora, mesmo com a vela aberta', Math.hypot(v.pos.x - A.x, v.pos.z - A.z) < 8 && Math.abs(v.S.v) < 0.6, [Math.hypot(v.pos.x - A.x, v.pos.z - A.z), v.S.v]);
    H.tap('use');
    H.run(30);
    H.ok('recolhe a âncora', !v.S.ancora);
    H.tap('attack');
    H.run(200);
    H.ok('baixa a vela', (v.S.pano ?? v.S.vela ?? 0) < 0.1, [v.S.pano, v.S.vela]);
    V.larga();
    V.remove(v);
    v = corre(0.15, 300);
    H.ok('de cara para o vento ela não avança', v.S.v < 0.25, v.S.v);
    H.tap('attack');
    H.run(150);
    H.key('up', 1);
    H.run(400);
    H.key('up', 0);
    H.ok('sem vela, a zinga leva devagar', v.S.v > 0.5 && v.S.v < 1.7, v.S.v);
    V.larga();
    V.remove(v);
  }],
  ['convés: andar com a jangada em movimento, pular, cair na água sem virar e subir de novo', async (H, g) => {
    H.low();
    H.hora(11);
    const V = g.veic, c = g.player.ctrl, X = -37, Z = -107, y = g.waterY(X, Z), v = V.cria('jangada', X, y - 0.1, Z, 0.6, { meu: 1 });
    const pe = (x, z) => {
      const p = v.pt(x, v.E.conves + 0.04, z);
      H.at(p.x, p.z, 0, p.y);
    }, onde = () => v.local(c.pos), reto = () => 1 - 2 * (v.G.quaternion.x ** 2 + v.G.quaternion.z ** 2), anda = (n, f) => {
      const a = V.giro(v);
      for (let i = 0; i < n; i++) {
        v.rb.setLinvel({ x: Math.sin(a) * 3, y: v.rb.linvel().y, z: Math.cos(a) * 3 }, true);
        f?.(i);
        H.run(1);
      }
    };
    H.run(40);
    pe(-0.4, -0.6);
    H.run(20);
    H.ok('em pé no convés', c.conves === v && c.grounded && !c.swim);
    const a = onde(), ax = a.x, az = a.z, p0 = v.pos.clone();
    anda(150);
    const b = onde();
    H.ok('a jangada leva quem está em cima', v.pos.distanceTo(p0) > 5 && Math.hypot(b.x - ax, b.z - az) < 0.12, [v.pos.distanceTo(p0), Math.hypot(b.x - ax, b.z - az)]);
    const pes = g.player.anim.foot.map((f) => v.local(f.p, new (c.pos.constructor)()));
    H.ok('os pés ficam na madeira', pes.every((q) => Math.abs(q.y - v.E.conves) < 0.06), pes.map((q) => q.y));
    anda(75, (i) => i === 5 && H.tap('jump'));
    const d = onde();
    H.ok('pular em movimento cai no mesmo lugar', c.conves === v && Math.hypot(d.x - ax, d.z - az) < 0.5, [Math.hypot(d.x - ax, d.z - az)]);
    v.rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    H.run(60);
    // Sai pela borda andando
    const lado = v.pt(6, 0, 0);
    H.face(lado.x, lado.z);
    H.key('up', 1);
    H.until(() => c.swim, 200);
    H.key('up', 0);
    H.run(90);
    H.ok('cair na água não vira a jangada', c.swim && reto() > 0.99, reto());
    const l = onde();
    H.ok('e a pessoa fica fora do casco', Math.abs(l.x) > v.E.boca || Math.abs(l.z) > v.E.ponta - 0.3, [l.x, l.z]);
    const q = v.pt(1.8, 0, 0.5);
    H.at(q.x, q.z, 0, y - 1.42);
    H.run(15);
    g.inter.scan();
    H.ok('oferece subir', g.inter.cur?.text === 'Subir na jangada', g.inter.cur?.text);
    H.tap('interact');
    H.run(110);
    H.ok('sobe para o convés', c.conves === v && c.grounded);
    pe(0, -1.2);
    H.run(15);
    g.inter.scan();
    H.ok('perto do leme, assume o leme', g.inter.cur?.text === v.E.sobe, g.inter.cur?.text);
    pe(-0.5, 0.75);
    H.run(15);
    g.inter.scan();
    H.ok('perto da pedra, joga a âncora', /âncora/.test(g.inter.cur?.text || ''), g.inter.cur?.text);
    // Nadando contra a borda, sobe sozinho
    const w = v.pt(2.3, 0, 0.5);
    H.at(w.x, w.z, 0, y - 1.42);
    H.run(15);
    H.face(v.pos.x, v.pos.z);
    H.key('up', 1);
    const n = H.until(() => c.conves === v, 260);
    H.key('up', 0);
    H.ok('nadar contra a borda também sobe', c.conves === v, n);
  }],
  ['na praia: molde só perto da água, empurrar até boiar, desvirar e salvar na âncora', async (H, g) => {
    H.low();
    H.hora(11);
    const V = g.veic, c = g.player.ctrl, W = g.world, X = -712, Z = 492;
    H.at(-640, 170, 0);
    H.run(10);
    H.ok('longe da água, avisa onde montar', /beira da água/.test(V.recusa('canoa', -640, W.heightAt(-640, 170), 170, 0) || ''));
    H.ok('lago congelado não serve', /gelo/.test(V.recusa('canoa', -161, 22.5, -616, 0) || ''));
    H.ok('água quente não serve', /ferve/.test(V.recusa('caiaque', 102, 38, -276, 0) || ''));
    H.at(X, Z, 0);
    H.run(20);
    for (const [k, a, lado] of [['canoa', 1.2, 1.4], ['jangada', -0.4, 1.8], ['caiaque', 2.9, 1.2]]) {
      H.ok(`${k}: a areia da beira serve`, !V.recusa(k, X, W.heightAt(X, Z), Z, a), V.recusa(k, X, W.heightAt(X, Z), Z, a));
      const v = V.poe(k, X, Z, a, { meu: 1 });
      H.run(30);
      const p = v.pt(lado, 0, 0.2), p0 = v.pos.clone();
      H.at(p.x, p.z, 0);
      H.face(v.pos.x, v.pos.z);
      g.surv.st = 100;
      H.run(10);
      g.inter.scan();
      H.ok(`${k}: na areia, oferece empurrar`, /^Empurrar .* para a água$/.test(g.inter.cur?.text || ''), g.inter.cur?.text);
      H.tap('interact');
      let salto = 0;
      const n = H.until(() => {
        salto = Math.max(salto, v.pos.y - Math.max(W.heightAt(v.pos.x, v.pos.z), g.waterY(v.pos.x, v.pos.z)));
        return !V.beira.e && v.pos.distanceTo(p0) > 1;
      }, 1500);
      H.run(50);
      const f = g.waterY(v.pos.x, v.pos.z) - g.floorY(v.pos.x, v.pos.z);
      H.ok(`${k}: um toque leva até boiar`, f > v.E.casco.calado, [n, f, v.pos.distanceTo(p0)]);
      H.ok(`${k}: desliza na areia sem dar salto`, salto < 0.25, salto);
      H.ok(`${k}: e larga o barco no fim`, !g.player.anim.maos && !g.vai && c.face === null);
      V.remove(v);
      H.at(X, Z, 0);
      H.run(10);
    }
    // Virado de casco para cima
    const x = -37, z = -107, y = g.waterY(x, z), v = V.cria('jangada', x, y, z, 0.4, { meu: 1 });
    H.at(x + 1.8, z, 0, y - 1.42);
    H.run(30);
    v.b.place([x, y + 0.1, z], [0, 0, 1, 0]);
    H.run(90);
    H.ok('de cabeça para baixo, fica virada', v.tomba);
    H.at(v.pos.x + 1.7, v.pos.z, 0, y - 1.42);
    H.run(10);
    g.inter.scan();
    H.ok('oferece desvirar', /Desvirar/.test(g.inter.cur?.text || ''), g.inter.cur?.text);
    H.tap('interact');
    H.run(160);
    H.ok('volta a boiar de pé', !v.tomba && Math.abs(y - v.pos.y) < 0.3, y - v.pos.y);
    V.beira.ancora(v);
    v.inv.add('madeira', 5);
    H.run(30);
    const d = JSON.parse(JSON.stringify(V.save())), P = v.pos.clone();
    V.load(d);
    H.run(120);
    const w = V.list.find((q) => q.k === 'jangada');
    H.ok('volta do save no lugar, com âncora e carga', w && w.pos.distanceTo(P) < 1.5 && w.S.ancora && w.inv.count('madeira') === 5, w && [w.pos.distanceTo(P), !!w.S.ancora, w.inv.count('madeira')]);
  }],
  ['mar aberto: os três sobem e descem com a onda sem virar', async (H, g) => {
    H.low();
    H.hora(11);
    const V = g.veic, X = 158, Z = 743;
    for (const k of ['canoa', 'caiaque', 'jangada']) {
      H.at(X, Z, 0, g.waterY(X, Z) - 1.3);
      const v = V.cria(k, X, g.waterY(X, Z), Z, 0.5, { meu: 1 });
      H.run(20);
      V.monta(v);
      let pior = 1, alto = 0, baixo = 0;
      for (let i = 0; i < 1200; i++) {
        H.run(1);
        const q = v.G.quaternion, d = v.pos.y - g.waterY(v.pos.x, v.pos.z);
        pior = Math.min(pior, 1 - 2 * (q.x * q.x + q.z * q.z));
        alto = Math.max(alto, d);
        baixo = Math.min(baixo, d);
      }
      H.ok(`${k}: inclina com a onda, mas não vira`, pior > 0.90, Math.acos(pior) * 57.3);
      H.ok(`${k}: acompanha a água`, alto < 0.12 && baixo > -0.45, [alto, baixo]);
      H.ok(`${k}: o balanço não estraga o casco`, v.hp > v.E.hp - 3, v.hp);
      V.larga();
      V.remove(v);
    }
  }],
  ['cada barco mostra o painel dele, e só o dele', async (H, g) => {
    H.low();
    H.hora(11);
    __ui.enter();
    const V = g.veic, X = -37, Z = -107, y = g.waterY(X, Z), vistos = () => [...document.querySelectorAll('.painelV > *')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 10);
    for (const [k, diz] of [['canoa', /Corrente.*Carga/s], ['caiaque', /Ritmo.*Couro/s], ['jangada', /nós.*Vento/s]]) {
      H.at(X, Z, 0, y - 1.3);
      const v = V.cria(k, X, y - 0.05, Z, 0.6, { meu: 1 });
      H.run(10);
      V.monta(v);
      __frame(12);
      const p = vistos();
      H.ok(`${k}: um painel só, com o que ele precisa`, p.length === 1 && diz.test(p[0].textContent), p.map((e) => e.textContent.replace(/\s+/g, ' ')));
      const r = p[0]?.getBoundingClientRect();
      H.ok(`${k}: cabe na tela`, r && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1, r && [r.left, r.right, r.bottom, innerWidth, innerHeight]);
      V.larga();
      V.remove(v);
      __frame(6);
    }
    H.ok('a pé, nenhum painel', !vistos().length, vistos().length);
  }],
];
