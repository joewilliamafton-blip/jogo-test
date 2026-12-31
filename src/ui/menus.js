// Menus de tela inteira: capa, pausa, configurações, salvamentos, fim de jogo e confirmação.
import { SLOTS } from '../systems/save.js';
import { $, $$, el, glyph, esc, chips } from './dom.js';
import { clock } from './hud.js';
import { slide } from '../utils/view.js';

export const NOSTORE = 'O navegador bloqueou o armazenamento. O progresso vale só até fechar a página.';
const Q3 = [[0, 'Baixo'], [1, 'Médio'], [2, 'Alto']], YN = [[true, 'Sim'], [false, 'Não']];
const OPS = {
  Gráficos: [
    ['preset', 'Qualidade geral', 'Automática escolhe pelo aparelho', [['auto', 'Automática'], ['0', 'Baixa'], ['1', 'Média'], ['2', 'Alta']]],
    ['resolucao', 'Resolução', 'Menor resolução deixa o jogo mais leve', 'r', 50, 100, 5, '%'],
    ['dinamica', 'Ajustar resolução sozinho', 'Baixa um pouco quando o aparelho não acompanha', YN],
    ['fps', 'Limite de quadros por segundo', '30 gasta menos bateria', [[30, '30'], [60, '60']]],
    ['sombras', 'Sombras', '', Q3], ['vegetacao', 'Vegetação', 'Quantidade de grama e de plantas', Q3],
    ['distancia', 'Distância de visão', 'Até onde árvores, plantas, construções e bichos aparecem inteiros', [[0, 'Curta'], [1, 'Média'], [2, 'Longa']]], ['relevo', 'Detalhe do relevo', '', Q3],
    ['efeitos', 'Efeitos de imagem', 'Brilho, névoa com luz e desfoque', Q3], ['agua', 'Reflexos na água', '', [[0, 'Simples'], [1, 'Médios'], [2, 'Completos']]],
    ['mostrarFps', 'Mostrar desempenho', '', YN],
  ],
  Som: [['musica', 'Música', '', 'r', 0, 100, 5, ''], ['ambiente', 'Ambiente', 'Vento, mar, rios e bichos', 'r', 0, 100, 5, ''], ['efeitosSom', 'Efeitos', 'Passos, ferramentas e golpes', 'r', 0, 100, 5, ''], ['interface', 'Interface', '', 'r', 0, 100, 5, '']],
  Controles: [
    ['sens', 'Sensibilidade da câmera', '', 'r', 30, 220, 5, '%'], ['sensMira', 'Sensibilidade ao mirar', '', 'r', 30, 150, 5, '%'], ['inverterY', 'Inverter eixo vertical', '', YN],
    ['manche', 'Manche', 'Livre aparece onde o dedo encostar', [['fixo', 'Fixo'], ['livre', 'Livre']]], ['mancheSens', 'Sensibilidade do manche', 'Mais alta corre com menos movimento do dedo', 'r', 60, 160, 5, '%'], ['tamanho', 'Tamanho dos botões', 'Em tela pequena, crescem até onde couber', 'r', 75, 135, 5, '%'], ['opacidade', 'Opacidade dos botões', '', 'r', 25, 100, 5, '%'],
    ['canhoto', 'Trocar os lados', 'Manche à direita, botões à esquerda', YN], ['vibrar', 'Vibração', 'Nos aparelhos que permitem', YN],
  ],
  Jogo: [
    ['dia', 'Duração de um dia', 'Em minutos reais', [[20, '20'], [30, '30'], [45, '45'], [60, '60']]], ['ritmo', 'Fome, sede e cansaço', '', [['calmo', 'Calmo'], ['normal', 'Normal'], ['duro', 'Duro']]],
    ['medidores', 'Fome, sede e descanso na tela', '', [['sempre', 'Sempre'], ['precisar', 'Quando precisar']]],
    ['autosalvar', 'Salvar sozinho', 'A cada três minutos e ao sair. Dormir sempre salva', YN], ['legendas', 'Legendas da história', '', YN],
  ],
};
const HELP = [
  ['mao', 'Interagir', 'Botão amarelo que surge perto de algo útil. No teclado, E.'], ['soco', 'Atacar e trabalhar', 'O mesmo botão corta, minera, ara, pesca e golpeia, conforme o item da mão. Segure para um golpe forte.'],
  ['bloquear', 'Bloquear', 'Segure pouco antes do golpe para aparar.'], ['correr', 'Correr', 'Toque no corredor ou puxe o manche bem para cima.'], ['mochila', 'Roda de itens', 'Segure o botão Mochila, deslize até o item e solte. Um toque curto abre a mochila inteira.'], ['criar', 'Criação rápida', 'Segure o botão Criar, deslize até a receita e solte. Andar interrompe o trabalho.'], ['sede', 'Água', 'A de rio e lago pode fazer mal. Ferva na fogueira com a cuia na mão, ou junte água da chuva. A do mar nunca serve.'],
  ['construir', 'Construir', 'Abra a mochila e vá em Construir. Escolha o lugar, gire e confirme.'], ['mapa', 'Mapa', 'Toque para marcar um ponto. Ele aparece na bússola.'], ['olho', 'Câmera', 'Alterna entre terceira e primeira pessoa.'],
];

export class Menus {
  constructor(ui) {
    this.ui = ui;
    this.host = $('#menus');
  }
  btn(at, t, gl, c, f, sub) {
    const b = el('button', 'btn ' + c, `${gl ? glyph(gl) : ''}<span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}`, at);
    b.onclick = () => {
      this.ui.sfx('toque');
      f();
    };
    return b;
  }
  page(id, html) {
    this.host.innerHTML = '';
    this.back = null;
    const p = el('section', 'cheio', html, this.host);
    p.id = id;
    queueMicrotask(() => $$('.menu .btn', p).forEach((b, i) => b.style.setProperty('--i', i)));
    return p;
  }
  clear() {
    this.host.innerHTML = '';
    this.at = this.back = null;
  }
  // Esc e o gesto de voltar do Android desfazem o que estiver por cima
  esc() {
    if (this.dlg?.isConnected) this.dlg.out?.();
    else if (this.at === 'pausa') this.ui.resume();
    else this.back?.();
  }
  title() {
    const ui = this.ui, p = this.page('capa', '<i class="ramo a"></i><i class="ramo b"></i><h1><span>Island</span><br><span>Survival 3D</span></h1><div class="menu"></div><p class="pe"></p>'), m = $('.menu', p), L = ui.saves.last, i = L && ui.saves.meta[L];
    this.at = 'capa';
    if (i) this.btn(m, 'Continuar', 'tocar', 'forte', () => ui.load(L), `Dia ${i.day}, ${clock(i.h)}`);
    this.btn(m, 'Novo jogo', 'aviao', i ? '' : 'forte', () => ui.newGame());
    if (i) this.btn(m, 'Carregar', 'salvar', '', () => this.saves('carregar', () => this.title()));
    this.btn(m, 'Configurações', 'engrenagem', '', () => this.settings(() => this.title()));
    this.btn(m, 'Como jogar', 'info', '', () => this.help(() => this.title()));
    $('.pe', p).textContent = ui.saves.kind === 'memoria' ? 'Este navegador bloqueou o armazenamento: o progresso vale só enquanto a página estiver aberta.' : 'Use fones de ouvido e jogue com o celular deitado.';
  }
  pause() {
    const ui = this.ui, p = this.page('pausa', '<h2>Jogo pausado</h2><div class="menu"></div>'), m = $('.menu', p);
    this.at = 'pausa';
    m.style.gridTemplateColumns = 'repeat(2, max-content)';
    this.btn(m, 'Continuar', 'tocar', 'forte', () => ui.resume());
    this.btn(m, 'Salvar jogo', 'salvar', '', () => this.saves('salvar', () => this.pause()));
    this.btn(m, 'Configurações', 'engrenagem', '', () => this.settings(() => this.pause()));
    this.btn(m, 'Carregar', 'recolher', '', () => this.saves('carregar', () => this.pause()));
    this.btn(m, 'Como jogar', 'info', '', () => this.help(() => this.pause()));
    if (ui.canFull) this.btn(m, document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia', 'tela_cheia', '', () => ui.fullscreen(true));
    this.btn(m, 'Sair para a capa', 'nao', '', () => ui.confirm('Sair para a capa? O jogo será salvo antes.', 'Sair', () => ui.toTitle()));
  }
  over(cause) {
    const ui = this.ui, T = { queda: 'A queda foi alta demais.', fome: 'A fome venceu.', sede: 'Faltou água.', afogamento: 'O ar acabou debaixo d’água.', frio: 'O frio foi mais forte.', calor: 'O calor derrubou você.', veiculo: 'A batida foi forte demais.', lava: 'A lava não perdoa.', fogo: 'As chamas fecharam o caminho.', javali: 'O javali acertou em cheio.', onca: 'A onça foi mais rápida.', cabra: 'A cabrada foi forte demais.', tronco: 'O tronco caiu em cima de você.' };
    const p = this.page('fim', `<h2>Você desmaiou</h2><p>${esc(T[cause] || 'Seu corpo não aguentou.')} Algumas horas depois você pode acordar no último lugar seguro, mais fraco e com parte dos recursos soltos perdida.</p><div class="menu"></div>`), m = $('.menu', p), L = ui.saves.last;
    this.at = 'fim';
    this.btn(m, 'Acordar', 'tocar', 'forte', () => ui.revive());
    if (L) this.btn(m, 'Carregar salvamento', 'salvar', '', () => this.saves('carregar', () => this.over(cause)));
    this.btn(m, 'Sair para a capa', 'nao', '', () => ui.toTitle(true));
  }
  ending() {
    const ui = this.ui, g = ui.g, s = g.stats, X = g.explore, R = g.story.read.size, min = Math.floor((g.played || 0) / 60), row = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
    const p = this.page('final', `<div class="rola"><h1>Sessenta e três</h1><p>Ethan saiu da ilha no dia ${g.time.day}, com a luz do farol ainda acesa nas costas. A primeira ligação foi para a mãe.</p><ul class="dados">${[
      row('Tempo de jogo', min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`), row('Lugares encontrados', `${X.seen.size} de ${X.places.length}`), row('Mapa revelado', `${Math.round(X.pct * 100)}%`), row('Anotações lidas', R),
      row('Distância a pé', `${(s.walked / 1000).toFixed(1).replace('.', ',')} km`), row('Estruturas erguidas', s.built), row('Peixes pescados', s.fish ?? 0), row('Desmaios', s.deaths ?? 0),
    ].join('')}</ul></div><div class="menu"></div>`), m = $('.menu', p);
    this.at = 'final';
    this.btn(m, 'Continuar na ilha', 'tocar', 'forte', () => ui.stay());
    this.btn(m, 'Voltar à capa', 'nao', '', () => {
      ui.g.cine = null;
      ui.toTitle();
    });
  }
  frame(id, title, back) {
    const p = this.page(id, `<div class="topo"><h2>${title}</h2><div class="fichas"></div></div><button class="fecha" aria-label="Voltar">${glyph('nao')}</button>`);
    $('.fecha', p).onclick = () => {
      this.ui.sfx('toque');
      back();
    };
    this.back = back;
    return p;
  }
  help(back) {
    const p = this.frame('cfg', 'Como jogar', back);
    this.at = 'ajuda';
    el('div', 'rola', `<ul class="metas" style="grid-template-columns:repeat(2,minmax(0,1fr));padding-top:calc(var(--u)*12)">${HELP.map(([g, t, d]) => `<li>${glyph(g)}<div>${t}<small>${d}</small></div></li>`).join('')}</ul>`, p);
  }
  settings(back) {
    const ui = this.ui, p = this.frame('cfg', 'Configurações', back), f = chips($('.fichas', p)), at = el('div', 'opcoes rola', '', p);
    this.at = 'cfg';
    this.tab ??= 'Gráficos';
    const draw = () => {
      const V = ui.cfg.v, y = at.scrollTop;
      f.innerHTML = at.innerHTML = '';
      for (const k in OPS) {
        const b = el('button', k === this.tab ? 'on' : '', k, f);
        b.onclick = () => {
          this.tab = k;
          ui.sfx('toque');
          at.scrollTop = 0;
          draw();
        };
      }
      for (const [k, n, sub, kind, a, b, st, un] of OPS[this.tab]) {
        const o = el('div', 'op', `<div>${n}${sub ? `<small>${sub}</small>` : ''}</div>`, at), v = el('div', 'val', '', o);
        if (kind === 'r') {
          const i = el('input', '', '', v), out = el('output', '', '', v), show = () => {
            out.textContent = i.value + un;
            i.style.setProperty('--p', `${((i.value - a) / (b - a)) * 100}%`);
          };
          Object.assign(i, { type: 'range', min: a, max: b, step: st, value: V[k], id: 'op-' + k });
          i.setAttribute('aria-label', n);
          slide(i, () => parseFloat(getComputedStyle(i).height) * 0.7);
          show();
          i.oninput = () => {
            show();
            if (k !== 'resolucao') ui.set(k, +i.value);
          };
          i.onchange = () => {
            ui.set(k, +i.value);
            ui.sfx('toque');
          };
        } else {
          const s = el('div', 'segm', '', v);
          for (const [val, t] of kind) {
            const q = el('button', V[k] === val ? 'on' : '', t, s);
            q.onclick = () => {
              ui.sfx('toque');
              ui.set(k, val);
              draw();
            };
          }
        }
      }
      at.scrollTop = y;
    };
    draw();
  }
  saves(mode, back) {
    const ui = this.ui, p = this.frame('saves', mode === 'salvar' ? 'Salvar jogo' : 'Carregar jogo', back), at = el('div', 'fendas rola', '', p);
    this.at = 'saves';
    const draw = () => {
      at.innerHTML = '';
      for (const s of SLOTS) {
        if (s === 'auto' && mode === 'salvar') continue;
        const m = ui.saves.meta[s], c = el('div', 'fenda', `<div class="foto"></div><div><div><b>${s === 'auto' ? 'Automático' : `Espaço ${s[1]}`}</b>${m ? `<div class="fraco">Dia ${m.day}, ${clock(m.h)}. ${esc(m.place || '')}</div><div class="fraco">${new Date(m.when).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>` : '<div class="fraco">Vazio</div>'}</div><div class="acoes"></div></div>`, at), a = $('.acoes', c);
        if (m?.foto) $('.foto', c).style.backgroundImage = `url(${m.foto})`;
        if (mode === 'salvar') this.btn(a, 'Salvar aqui', 'salvar', 'forte', () => {
          const go = async () => {
            const ok = await ui.save(s);
            ui.hud.toast(ok ? 'Jogo salvo.' : NOSTORE, ok ? 'good' : 'warn');
            draw();
          };
          m ? ui.confirm('Substituir este salvamento?', 'Substituir', go) : go();
        });
        else if (m) this.btn(a, 'Carregar', 'tocar', 'forte', () => ui.load(s));
        if (m) this.btn(a, 'Apagar', 'lixo', 'ruim', () => ui.confirm('Apagar este salvamento? Não dá para desfazer.', 'Apagar', async () => {
          await ui.saves.remove(s);
          draw();
        }));
      }
    };
    draw();
  }
  confirm(t, yes, f, no) {
    const c = el('div', 'confirma', `<div role="alertdialog"><p>${esc(t)}</p><div class="acoes"></div></div>`, document.body), a = $('.acoes', c);
    // no = null: não há para onde voltar, só um caminho
    if (no !== null) {
      c.out = () => {
        c.remove();
        no?.();
      };
      this.btn(a, 'Voltar', '', '', c.out);
    }
    this.btn(a, yes, '', 'forte', () => {
      c.remove();
      f();
    });
    this.dlg = c;
  }
}
