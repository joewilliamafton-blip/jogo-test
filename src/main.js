// Partida: carrega tudo com progresso, cria o jogo e a interface e mantém o ciclo de quadros.
import { boot } from './boot.js';
import { Game } from './game.js';
import { Controls } from './player/controls.js';
import { detectQuality } from './engine.js';
import { AudioManager } from './audio/audio-manager.js';
import { Settings } from './settings.js';
import { Saves, collect, restore, valid } from './systems/save.js';
import { makeIcons } from './ui/icons.js';
import { makeChart } from './ui/map-ui.js';
import { UI } from './ui/ui.js';
import { bus } from './utils/events.js';
import { U } from './render/uniforms.js';
import { testKit } from './testkit.js';
import { Warm } from './render/warm.js';
import { lateMats } from './render/late-mats.js';
import { settle } from './render/gpu.js';
import { view } from './utils/view.js';

const Q = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), test = Q.has('q') || Q.has('teste');

$('deita').onclick = () => view.lay();

async function start(hot) {
  const canvas = $('tela'), load = $('carga'), bar = (k, t) => {
    load.style.setProperty('--k', Math.min(1, k).toFixed(3));
    $('cargaN').textContent = `${Math.round(Math.min(1, k) * 100)}%`;
    if (t) $('cargaT').textContent = t;
  };
  const rest = () => new Promise((r) => setTimeout(r, 0));
  try {
    const cfg = new Settings(detectQuality()), q = Q.has('q') ? +Q.get('q') : cfg.base;
    if (Q.has('q')) cfg.v.preset = String(q), ['sombras', 'vegetacao', 'distancia', 'relevo', 'efeitos', 'agua'].forEach((k) => (cfg.v[k] = q));
    const saves = new Saves(), si = saves.init(), ctx = await boot(canvas, q, bar);
    if (Q.has('quente')) ctx.veg.warm = true;
    bar(0.93, 'Fotografando as ferramentas');
    await rest();
    await makeIcons(ctx.eng.renderer, q ? 128 : 96);
    bar(0.95, 'Arrumando a mochila');
    await rest();
    const g = new Game(ctx, new Controls(canvas));
    for (const _ of g.pois.prepare()) await rest();
    const w = g.pois.spot('queda', 'acordar');
    if (w) g.spawn = { x: w.x, y: w.y, z: w.z, yaw: w.yaw };
    await si;
    g.audio = new AudioManager(g);
    g.audio.bank.open();
    g.audio.auto = !test;
    const ui = new UI(g, cfg, saves);
    cfg.bind(g);
    bar(0.97, 'Desenhando a carta');
    await rest();
    ui.chart = await makeChart(ctx.world, rest);
    g.ui = ui;
    if (!test || Q.has('aquece')) {
      bar(0.975, 'Afinando a luz');
      g.warm = new Warm(g, lateMats(g));
      await g.warm.run((k) => bar(0.975 + k * 0.015));
    }
    if (test) return testKit(g, ui, { U, bus, collect, restore, valid });
    ui.title();
    if (hot?.save) {
      restore(g, hot.save);
      ui.menus.clear();
      ui.enter();
    }
    try {
      window.claude?.hot?.snapshot?.(() => (ui.state === 'jogo' && !g.cine && !g.dead ? { save: collect(g) } : {}));
    } catch {}
    // Dois quadros escondidos assentam céu, sombras e vegetação antes de abrir a cortina
    for (let i = 0; i < 2; i++) {
      ui.frame(1 / 60);
      bar(0.99 + i * 0.01, 'Abrindo os olhos');
      await settle(g.eng.renderer);
    }
    let last = performance.now(), bad = 0;
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (!g.eng.pace.due(now)) return;
      const ms = now - last;
      last = now;
      if (document.hidden) return;
      try {
        // Quadro sem desenho (painel aberto, pausa) é leve demais para servir de medida
        const drawn = ui.drawn;
        ui.frame(Math.min(0.066, ms / 1000));
        if (ms < 400 && !ui.tuning && drawn) {
          g.eng.adapt(ms);
          ui.watch(ms);
        }
        bad = 0;
      } catch (e) {
        console.error(e);
        if (++bad === 30) ui.confirm('Algo deu errado no jogo. Recarregue para voltar ao último salvamento.', 'Recarregar', () => location.reload());
      }
    };
    requestAnimationFrame(loop);
    load.classList.add('some');
    setTimeout(() => load.remove(), 900);
  } catch (e) {
    console.error(e);
    const s = String(e), why = [
      [/webgl/i, 'Este navegador não abriu o WebGL 2, necessário para o jogo. Atualize o Chrome e tente de novo.'],
      [/webassembly/i, 'Esta página não permite WebAssembly, que a física do jogo usa. Abra o arquivo direto no Chrome.'],
      [/ponto flutuante/, 'A placa de vídeo deste aparelho não desenha cores em alta precisão, e o jogo precisa disso. Tente em outro celular ou em um computador.'],
      [/memory|allocation/i, 'Faltou memória para abrir o jogo. Feche outros aplicativos e abas e recarregue a página.'],
    ].find(([r]) => r.test(s));
    $('carga').classList.add('erro');
    $('cargaT').textContent = why ? why[1] : `Não consegui abrir o jogo: ${e.message || e}`;
  }
}
const H = window.claude?.hot;
if (H?.ready) H.ready((d) => start(d || {}));
else start(H?.data ?? {});
