// Partituras originais da ilha. Tudo em ré dórico: a trilha, os cristais e os pilares do altar conversam na mesma escala.
// O motivo principal é ré, fá, lá, dó: quem escuta com atenção reconhece a ordem dos pilares.
//
// Notas: "D4" vale um tempo, "D4/1.5" vale um e meio, "-" é pausa, "+" soma notas, "!" acentua e "," suaviza. "|" separa compassos.
const NOTE = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
export const midi = (s) => {
  const m = /^([A-G](?:#|b)?)(\d)$/.exec(s);
  if (!m || !(m[1] in NOTE)) throw new Error('Nota inválida: ' + s);
  return NOTE[m[1]] + 12 * (+m[2] + 1);
};
// Acordes: baixo primeiro, depois as vozes de cima
const CH = Object.fromEntries(Object.entries({
  Dm: 'D3 A3 D4 F4', Dm7: 'D3 A3 C4 F4', Dm9: 'D3 A3 C4 E4', D5: 'D3 A3 D4 A4', D: 'D3 A3 D4 F#4', G: 'G2 D3 B3 D4', 'G/B': 'B2 G3 D4 G4', G6: 'G2 D3 B3 E4',
  F: 'F2 C3 A3 C4', Fmaj7: 'F2 C3 A3 E4', C: 'C3 G3 C4 E4', C9: 'C3 G3 D4 E4', Em7: 'E2 B2 G3 D4', Am: 'A2 E3 A3 C4', Am7: 'A2 E3 G3 C4', Am9: 'A2 E3 G3 B3',
  Bb: 'Bb2 F3 Bb3 D4', Gm: 'G2 D3 Bb3 D4', Eb: 'Eb3 Bb3 D4 G4', E5: 'E3 B3 E4 B4',
}).map(([k, v]) => [k, v.split(' ').map(midi)]));

// ---- Melodias ----
const A1 = 'D4 F4 A4 | C5/2 B4 | A4/1.5 G4/.5 F4 | E4/3', A2 = 'D4 F4 A4 | D5/2 C5 | B4 A4 G4 | A4/3', B1 = 'A4 C5 D5 | E5/2 D5 | C5/1.5 B4/.5 A4 | G4/3', B2 = 'F4 G4 A4 | C5 A4 G4 | E4/1.5 F4/.5 E4 | D4/3';
const TEMA_A = A1 + ' | ' + A2, TEMA_B = B1 + ' | ' + B2, CA = 'Dm7 G/B F C Dm G Em7 Am', CB = 'F C Am G F Am7 C Dm';
// Toca a melodia uma oitava acima ou abaixo
const oit = (s, k) => s.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (+o + k));

// Cada seção: [acordes, um por compasso; partes]. Partes: melodia escrita ou estilo que segue os acordes:
//   arp: dedilhado (graus do acorde por colcheia) · pad: acorde sustentado · baixo: nota grave · gotas: notas soltas ao acaso · bat: batida
export const SCORES = {
  // Tela de título: o mar balança em três
  tema: {
    bpm: 78, m: 3, v: 0.433,
    sec: [
      ['Dm7 Dm7 G/B G/B', { violao: ['arp', '0 1 2 3 2 1', 0.62], vidro: ['gotas', 0.12, 0.34, 1] }],
      [CA, { violao: ['arp', '0 1 2 3 2 1', 0.6], flauta: [TEMA_A, 0.62] }],
      [CB, { violao: ['arp', '0 2 1 3 2 1', 0.6], flauta: [TEMA_B, 0.66], cello: ['baixo', 0.5] }],
      [CA, { violao: ['arp', '0 1 2 3 2 1', 0.52], cello: [oit(TEMA_A, -1), 0.78], flauta: ['A4/3 | D5/3 | C5/3 | G4/3 | F4/3 | B4/3 | D5/3 | C5/2 E5', 0.4], cordas: ['pad', [1, 2, 3], 0.26], caxixi: ['bat', 'x--.-.', 0.3] }],
      [CB, { violao: ['arp', '0 2 1 3 2 1', 0.56], kalimba: [oit(TEMA_B, 1), 0.5], cordas: ['pad', [1, 2, 3], 0.3], cello: ['baixo', 0.5] }],
      ['Dm7 G/B Dm7 D5', { violao: ['arp', '0 1 2 3 - -', 0.5], kalimba: ['- - D5 | F5/2 A5 | C6/3 | -/3', 0.4], vidro: ['pad', [2, 3], 0.2] }],
    ],
  },
  // Praias e ilhas: dedilhado leve, sol e brisa
  praia: {
    bpm: 88, m: 4, v: 0.277,
    sec: [
      ['Fmaj7 Fmaj7 G6 G6', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.55], caxixi: ['bat', 'x.x.x.x.', 0.28] }],
      ['Fmaj7 Fmaj7 G6 G6 Em7 Am7 Dm7 Dm7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.52], kalimba: ['- A4/.5 C5/.5 D5 C5/.5 A4/.5 | -/.5 G4/.5 A4/3 | - B4/.5 D5/.5 E5 D5/.5 B4/.5 | G4/1.5 A4/2.5 | - G4/.5 B4/.5 D5 B4/.5 G4/.5 | -/.5 E4/.5 G4 A4/2 | F4/1.5 A4/.5 D5/2 | C5/1.5 A4/2.5', 0.74], caxixi: ['bat', 'x.x.x.x.', 0.3], udu: ['bat', 'x--x--o-', 0.34] }],
      ['Fmaj7 C9 Dm7 Am7 Fmaj7 G6 Dm9 Dm9', { violao: ['arp', '0 2 3 1 3 2 3 1', 0.5], flauta: ['A4/3 C5 | G4/3 E4 | F4/2 A4/2 | E4/4 | A4/3 C5 | B4/2 D5/2 | D5/1.5 C5/.5 A4/2 | D4/4', 0.55], cello: ['baixo', 0.4], caxixi: ['bat', 'x.x.x.x.', 0.26] }],
      ['Fmaj7 Fmaj7 G6 G6 Em7 Am7 Dm7 Dm7', { violao: ['arp', '0 3 2 3 1 3 2 3', 0.5], kalimba: ['C5/1.5 A4/.5 G4/2 | -/.5 A4/.5 C5/3 | D5/1.5 B4/.5 G4/2 | -/.5 B4/.5 D5/3 | E5/1.5 D5/.5 B4 G4 | A4/4 | F4 A4 C5 D5 | A4/4', 0.7], flauta: ['-/4 | -/2 A4 G4 | B4/4 | -/4 | -/4 | -/2 C5 B4 | A4/4 | -/4', 0.36], udu: ['bat', 'x--x--o-', 0.34], caxixi: ['bat', 'x.x.x.x.', 0.3] }],
      ['Fmaj7 G6 Dm9 Dm9', { violao: ['arp', '0 3 2 3 1 - - -', 0.45], kalimba: ['A4/2 C5/2 | B4/4 | A4/4 | -/4', 0.42] }],
    ],
  },
  // Selva: kalimba em ciclo, barro e sopro que imita ave
  selva: {
    bpm: 98, m: 3, v: 0.214,
    sec: [
      ['Dm9 Dm9 G6 G6', { kalimba: ['arp', '4 6 7 5 7 6', 0.5], udu: ['bat', 'x--.--', 0.36] }],
      ['Dm9 Dm9 G6 G6 Dm9 Am7 Fmaj7 Fmaj7', { kalimba: ['arp', '4 6 7 5 7 6', 0.46], udu: ['bat', 'x--o-.', 0.42], flauta: ['A4/3 | C5/1.5 A4/.5 G4 | A4/3 | -/3 | D5/2 C5 | A4/1.5 G4/.5 E4 | F4/3 | -/3', 0.55] }],
      ['Dm9 Dm9 G6 G6 Dm9 Am7 Fmaj7 Fmaj7', { kalimba: ['arp', '4 6 7 5 7 6', 0.46], udu: ['bat', 'x-.o-.', 0.46], caxixi: ['bat', '--x--x', 0.3], cello: ['baixo', 0.5], flauta: ['D5/3 | E5/1.5 D5/.5 B4 | D5/3 | -/3 | F5/2 E5 | C5/1.5 A4/.5 G4 | A4/3 | -/3', 0.52] }],
      ['Dm9 G6 Dm9 G6 Fmaj7 Em7 Am7 Dm9', { kalimba: ['arp', '4 7 6 5 7 6', 0.44], udu: ['bat', 'x-.o-.', 0.44], caxixi: ['bat', '--x--x', 0.3], cello: ['D3/2 F3 | G3/3 | A3/2 F3 | E3/3 | F3 A3 G3 | E3/3 | C3/2 E3 | D3/3', 0.62], cordas: ['pad', [2, 3], 0.18] }],
      ['Dm9 Dm9 G6 Dm9', { kalimba: ['arp', '4 6 7 5 - -', 0.4], udu: ['bat', 'x-----', 0.34], flauta: ['-/3 | A4/3 | B4/2 A4 | D4/3', 0.36] }],
    ],
  },
  // Campos altos: valsa de caminhada
  campina: {
    bpm: 102, m: 3, v: 0.223,
    sec: [
      ['G F C G', { violao: ['arp', '0 2 3 1 3 2', 0.56] }],
      ['G F C G G F Dm G', { violao: ['arp', '0 2 3 1 3 2', 0.54], flauta: ['D5 B4 G4 | A4/2 C5 | E5 D5 C5 | B4/3 | D5 B4 G4 | A4/2 F4 | A4 G4 F4 | G4/3', 0.58] }],
      ['C Em7 F C Dm Am7 F G', { violao: ['arp', '0 2 3 1 3 2', 0.52], kalimba: ['G4/1.5 A4/.5 G4 | E4/2 D4 | F4 A4 C5 | G4/3 | A4/1.5 B4/.5 C5 | E5/2 C5 | D5 C5 A4 | B4/3', 0.58], cello: ['baixo', 0.44] }],
      ['G F C G G F Dm G', { violao: ['arp', '0 2 3 1 3 2', 0.5], flauta: ['D5 B4 G4 | A4/2 C5 | E5 D5 C5 | B4/3 | D5 B4 G4 | A4/2 F4 | A4 G4 F4 | G4/3', 0.5], cello: ['G3/3 | F3/3 | E3/2 G3 | D3/3 | B3/3 | C4/2 A3 | F3 E3 D3 | G3/3', 0.52], cordas: ['pad', [2, 3], 0.18], caxixi: ['bat', 'x-.-.-', 0.26] }],
      ['F C Dm G', { violao: ['arp', '0 2 3 1 - -', 0.46], flauta: ['A4/2 C5 | G4/3 | F4 E4 D4 | G4/3', 0.36] }],
    ],
  },
  // Mata fechada: quase nada se move, e o que se move não explica
  escura: {
    bpm: 54, m: 4, v: 0.254,
    sec: [
      ['Dm Eb Dm Gm', { cello: ['D3/1.5 F3/.5 E3/2 | Eb3/4 | D3/1.5 F3/.5 A3/2 | G3/2 D3/2', 0.62], vidro: ['pad', [3], 0.24], bordao: ['pedal', 'D2', 0.34], arco: ['bat', '----x---', 0.2] }],
      ['Dm Bb Eb Dm', { cello: ['A3/2 F3/2 | D3/3 F3 | Eb3/2 G3/2 | D3/4', 0.58], kalimba: ['-/3 A5 | -/2 F5/2 | -/3 G5 | -/2 E5 D5', 0.34], vidro: ['pad', [2, 3], 0.2], bordao: ['pedal', 'D2', 0.34], pele: ['bat', 'x-------', 0.24] }],
      ['Dm Eb Gm Dm', { cello: ['baixo', 0.56], flauta: ['-/4 | -/2 G4/1.5 F4/.5 | D4/4 | -/4', 0.36], vidro: ['gotas', 0.16, 0.3, 1], bordao: ['pedal', 'D2', 0.3], arco: ['bat', '------x-', 0.2] }],
    ],
  },
  // Noite: o céu cabe entre uma nota e outra
  noite: {
    bpm: 60, m: 4, v: 0.302,
    sec: [
      ['Dm9 Am9 Fmaj7 Em7', { violao: ['arp', '0 - 2 - 3 - 1 -', 0.5], vidro: ['pad', [2, 3], 0.2] }],
      ['Dm9 Am9 F Em7 Dm7 G6 Fmaj7 Am9', { violao: ['arp', '0 - 2 - 3 - 1 -', 0.48], vidro: ['pad', [3], 0.2], flauta: ['A4/3 G4 | E4/4 | -/2 F4 A4 | G4/3 E4 | F4/3 E4 | D4/4 | - C5/2 A4 | B4/2 A4/2', 0.44] }],
      ['Fmaj7 C9 Dm9 Am9 Fmaj7 G6 Dm9 Dm9', { violao: ['arp', '0 - 2 3 - 1 3 -', 0.44], cordas: ['pad', [1, 2, 3], 0.2], kalimba: ['gotas', 0.14, 0.4, 1], cello: ['-/4 | -/4 | A3/3 F3 | E3/4 | C4/3 A3 | B3/2 D4/2 | A3/4 | -/4', 0.46] }],
      ['Dm9 Am9 Dm9', { violao: ['arp', '0 - 2 - 3 - - -', 0.42], vidro: ['pad', [2, 3], 0.18] }],
    ],
  },
  // Bosque de cristal: cinco tempos e o motivo dos pilares em notas longas
  cristal: {
    bpm: 72, m: 5, v: 0.263,
    sec: [
      ['Dm9 Dm9 Fmaj7 Fmaj7', { vidro: ['pad', [2, 3], 0.24], kalimba: ['arp', '4 6 7 5 6 - 7 - 6 -', 0.38] }],
      ['Dm9 F Am7 C9', { vidro: ['pad', [1, 3], 0.2], kalimba: ['arp', '4 6 7 5 6 7 5 6 4 -', 0.36], cordas: ['D4/5 | F4/5 | A4/5 | C5/5', 0.34] }],
      ['G6 Em7 Fmaj7 Dm9 Dm9 F Am7 C9', { vidro: ['pad', [2, 3], 0.2], kalimba: ['arp', '4 7 6 5 7 6 4 6 - -', 0.36], flauta: ['B4/3 D5/2 | G4/5 | A4/3 C5/2 | A4/5 | D4/5 | F4/5 | A4/5 | C5/5', 0.4], cello: ['baixo', 0.4] }],
      ['Dm9 Dm9', { vidro: ['pad', [1, 2, 3], 0.2], kalimba: ['arp', '4 - 6 - 7 - - - - -', 0.32] }],
    ],
  },
  // Neve: violoncelo sozinho num espaço grande
  neve: {
    bpm: 56, m: 3, v: 0.311,
    sec: [
      ['D5 E5 C9 G', { vidro: ['pad', [1, 3], 0.24] }],
      ['D5 Em7 C9 G Dm Am7 C D5', { vidro: ['pad', [1, 3], 0.2], cello: ['A3/2 D3 | E3/3 | G3/2 C4 | B3/3 | A3/2 F3 | E3/2 D3 | C3/2 E3 | D3/3', 0.68] }],
      ['F C G D5 F C Em7 D5', { cordas: ['pad', [1, 2, 3], 0.2], cello: ['C4/2 A3 | G3/3 | B3/2 G3 | A3/3 | C4/2 D4 | E4/2 C4 | B3 G3 E3 | D3/3', 0.62], kalimba: ['gotas', 0.12, 0.32, 1] }],
      ['D5 C9 D5', { vidro: ['pad', [1, 2, 3], 0.2] }],
    ],
  },
  // Deserto: berimbau e pele, sopro sobre a poeira
  deserto: {
    bpm: 82, m: 4, v: 0.228,
    sec: [
      ['Dm Dm Dm Dm', { berimbau: ['bat', '..x-o-x-', 0.5], pele: ['bat', 'x--.x-.-', 0.34], bordao: ['pedal', 'D2', 0.26] }],
      ['Dm Dm Gm Dm Dm C Eb Dm', { berimbau: ['bat', '..x-o-x-', 0.44], pele: ['bat', 'x--.x-.-', 0.36], bordao: ['pedal', 'D2', 0.26], flauta: ['D5/2 C5/.5 A4/1.5 | A4/4 | Bb4 A4 G4/.5 A4/.5 F4 | D4/4 | D5/1.5 E5/.5 F5 E5 | C5/3 G4 | Bb4 G4 Eb5 D5 | D5/4', 0.52] }],
      ['Dm Dm C Dm', { berimbau: ['bat', '..x-o-x-', 0.44], pele: ['bat', 'x-.xx-.-', 0.4], caxixi: ['bat', '..x...x.', 0.3], cello: ['D3/2 F3 E3 | D3/3 A2 | C3/2 E3 G3 | D3/4', 0.6] }],
      ['Dm Dm', { berimbau: ['bat', 'x---o---', 0.38], pele: ['bat', 'x-------', 0.3], bordao: ['pedal', 'D2', 0.24] }],
    ],
  },
  // Vulcão: o chão respira por baixo
  vulcao: {
    bpm: 70, m: 4, v: 0.233,
    sec: [
      ['Dm Dm Eb Dm', { bordao: ['pedal', 'D2', 0.46], surdo: ['bat', 'x-----x-', 0.44], arco: ['bat', '----x---', 0.24] }],
      ['Dm Dm Eb Dm Gm Dm Eb Dm', { bordao: ['pedal', 'D2', 0.44], surdo: ['bat', 'x--x--x-', 0.46], pele: ['bat', '--.-o-..', 0.36], cello: ['D2/1.5 D2/.5 F2 E2 | D2/4 | Eb2/1.5 Eb2/.5 G2 F2 | D2/4 | G2/1.5 G2/.5 Bb2 A2 | D2/2 F2/2 | Eb2/2 G2 F2 | D2/4', 0.66], cordas: ['pad', [2, 3], 0.18] }],
      ['Dm Bb Eb Dm', { bordao: ['pedal', 'D2', 0.4], surdo: ['bat', 'x-----x-', 0.42], cello: ['A2/3 F2 | D2/4 | G2/3 Eb2 | D2/4', 0.62], vidro: ['pad', [3], 0.2], arco: ['bat', '------x-', 0.24] }],
    ],
  },
  // Cavernas: ecos soltos, sem pulso
  gruta: {
    bpm: 50, m: 4, v: 0.341,
    sec: [['Dm9 Dm9 Fmaj7 Fmaj7 Am9 Am9 Dm9 Dm9', { bordao: ['pedal', 'D2', 0.24], vidro: ['pad', [3], 0.22], kalimba: ['gotas', 0.17, 0.42, 1], cello: ['-/4 | -/4 | A2/4 | -/4 | -/4 | E3/3 D3 | -/4 | D3/4', 0.4], arco: ['bat', '--------------------------------x-------------------------------', 0.18] }]],
  },
  // Despertar na praia
  acordar: {
    bpm: 58, m: 3, v: 0.407,
    sec: [[CA, { flauta: [TEMA_A, 0.5], vidro: ['pad', [1, 2], 0.2], violao: ['arp', '- - 1 2 3 -', 0.34] }], ['Dm9 D5', { vidro: ['pad', [1, 2, 3], 0.18] }]],
  },
  // Travessia final: o tema inteiro, terminando em ré maior com o sol
  final: {
    bpm: 80, m: 3, v: 0.397,
    sec: [
      ['Dm7 Dm7 G/B G/B', { violao: ['arp', '0 1 2 3 2 1', 0.56], vidro: ['pad', [2, 3], 0.16] }],
      ['Dm7 G/B F C', { violao: ['arp', '0 1 2 3 2 1', 0.56], flauta: [A1, 0.58], cello: ['baixo', 0.44], cordas: ['pad', [1, 2, 3], 0.2] }],
      [CB, { violao: ['arp', '0 2 1 3 2 1', 0.6], flauta: [TEMA_B, 0.68], cello: [oit('F4/3 | G4/2 E4 | A4/3 | B4/3 | A4/3 | G4/2 E4 | G4/3 | F4/3', -1), 0.68], cordas: ['pad', [1, 2, 3], 0.36], surdo: ['bat', 'x-----', 0.4], caxixi: ['bat', 'x.x.x.', 0.3], prato: ['bat', 'x-----------------------------------------------', 0.3] }],
      ['Bb C D D', { violao: ['arp', '0 1 2 3 2 1', 0.6], flauta: ['D5/3 | E5/3 | F#5/3 | F#5/3', 0.64], cello: ['Bb2/3 | C3/3 | D3/3 | D3/3', 0.66], kalimba: ['F5 D5 Bb4 | G5 E5 C5 | A5 F#5 D5 | D6/3', 0.42], cordas: ['pad', [1, 2, 3], 0.38], surdo: ['bat', 'x-----', 0.4] }],
      ['D D', { violao: ['D3+A3+D4+F#4+A4/3 | -/3', 0.6], cordas: ['pad', [1, 2, 3], 0.26], vidro: ['pad', [2, 3], 0.2] }],
    ],
  },
  // ---- Frases curtas ----
  achado: { bpm: 92, m: 4, v: 0.46, curta: 1, sec: [['Dm9 Dm9', { kalimba: ['D5/.5 F5/.5 A5/.5 C6/2.5 | -/4', 0.56], vidro: ['pad', [2, 3], 0.26], cello: ['D3/4 | -/4', 0.42] }]] },
  achado2: { bpm: 92, m: 4, v: 0.471, curta: 1, sec: [['Fmaj7 Dm9', { kalimba: ['A4/.5 C5/.5 E5/.5 G5/2.5 | A5/4', 0.54], vidro: ['pad', [2, 3], 0.26], cello: ['F3/4 | D3/4', 0.4] }]] },
  segredo: { bpm: 66, m: 4, v: 0.401, curta: 1, sec: [['Dm9 G6', { cello: ['D3/2 F3 A3 | B3/4', 0.56], vidro: ['pad', [2, 3], 0.26], arco: ['bat', 'x---------------', 0.16] }]] },
  manha: { bpm: 80, m: 3, v: 0.388, curta: 1, sec: [['F C Dm9 Dm9', { violao: ['arp', '0 1 2 3 2 1', 0.54], flauta: ['A4 C5 D5 | E5/2 D5 | A4/3 | -/3', 0.44] }]] },
  morte: { bpm: 52, m: 4, v: 0.44, curta: 1, sec: [['Dm C Bb Am', { cello: ['D3/3 F3 | C3/4 | Bb2/4 | A2/4', 0.62], bordao: ['pedal', 'D2', 0.3], vidro: ['pad', [3], 0.16] }]] },
  luz: { bpm: 84, m: 3, v: 0.379, curta: 1, sec: [['Dm7 G/B F C', { violao: ['arp', '0 1 2 3 2 1', 0.6], flauta: [A1, 0.62], cello: ['baixo', 0.5], cordas: ['pad', [1, 2, 3], 0.3], prato: ['bat', 'x-----------------------', 0.26] }], ['D D', { cordas: ['pad', [1, 2, 3], 0.3], violao: ['D3+A3+D4+F#4/3 | -/3', 0.6], kalimba: ['D5 F#5 A5 | D6/3', 0.44] }]] },
};

const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// Melodia escrita → [[início, duração, notas, força]…] em tempos; recusa compasso que não fecha
export function read(s, m) {
  const o = [];
  let bar = 0;
  for (const b of s.split('|')) {
    let t = 0;
    for (const w of b.trim().split(/\s+/)) {
      const [x, d] = w.split('/'), n = d === undefined ? 1 : +d, k = x.endsWith('!') ? 1.25 : x.endsWith(',') ? 0.7 : 1, q = x.replace(/[!,]$/, '');
      if (!(n > 0)) throw new Error('Duração inválida: ' + w);
      if (q !== '-') o.push([bar * m + t, n, q.split('+').map(midi), k]);
      t += n;
    }
    if (Math.abs(t - m) > 1e-6) throw new Error(`Compasso ${bar + 1} tem ${t} tempos, não ${m}: ${b}`);
    bar++;
  }
  o.bars = bar;
  return o;
}
const PAN = { violao: -0.3, kalimba: 0.42, flauta: 0.14, cello: -0.12, cordas: 0, vidro: 0.05, bordao: 0, surdo: 0, udu: -0.3, caxixi: 0.42, pele: 0.18, berimbau: -0.26, prato: 0.2, arco: -0.4 };

// Partitura → notas em segundos, já com respiração humana
export function compile(id, seed = 1) {
  const P = SCORES[id], R = rand(seed * 7919 + 13), ev = [], m = P.m, spb = 60 / P.bpm;
  let at = 0;
  for (const [cs, parts] of P.sec) {
    const L = cs.split(' ').map((c) => {
      if (!CH[c]) throw new Error('Acorde inválido: ' + c);
      return CH[c];
    }), n = L.length, add = (b, inst, note, d, v, o) => ev.push({ b: at + b, inst, n: note, d, v, p: PAN[inst] ?? 0, ...o });
    const up = (c, k) => c[k % c.length] + 12 * Math.floor(k / c.length);
    for (const inst in parts) {
      const q = parts[inst], [k, a, v] = q;
      if (k === 'arp') {
        const W = a.split(' ');
        for (let i = 0; i < n * m * 2; i++) {
          const w = W[i % W.length];
          if (w === '-') continue;
          const bar = Math.floor(i / (m * 2)), c = L[bar], acc = i % (m * 2) === 0 ? 1.12 : i % 2 ? 0.84 : 0.95;
          add(i / 2 + (inst === 'violao' ? R() * 0.012 : 0), inst, up(c, +w), 1.6, v * acc);
        }
      } else if (k === 'pad') {
        for (let i = 0; i < n; ) {
          let j = i + 1;
          while (j < n && L[j] === L[i] && (j - i) * m * spb < 9) j++;
          for (const d of a) add(i * m, inst, inst === 'vidro' ? up(L[i], d) + (up(L[i], d) < 60 ? 12 : 0) : up(L[i], d), (j - i) * m, v, { pad: 1, p: (d - 2) * 0.62 });
          i = j;
        }
      } else if (k === 'pedal') add(0, inst, midi(a), n * m, v, { pad: 1 });
      else if (k === 'baixo') for (let i = 0; i < n; i++) add(i * m, inst, L[i][0] + (L[i][0] < 40 ? 12 : 0), m * 0.96, a);
      else if (k === 'gotas') {
        for (let i = 0; i < n * m * 2; i++) if (R() < a) {
          const c = L[Math.floor(i / (m * 2))];
          add(i / 2 + R() * 0.2, inst, up(c, 1 + ((R() * 3) | 0)) + 12 * q[3], 2, v * (0.6 + R() * 0.5), { p: R() * 1.2 - 0.6 });
        }
      } else if (k === 'bat') {
        for (let i = 0; i < n * m * 2; i++) {
          const w = a[i % a.length], s = { x: 0, o: 1, '.': 2 }[w];
          if (s !== undefined) add(i / 2, inst, -1, 1, v * (i % 2 ? 0.8 : 1) * (0.88 + R() * 0.24), { s });
        }
      } else {
        const M = read(k, m);
        if (M.bars !== n) throw new Error(`${id}/${inst}: ${M.bars} compassos para ${n} acordes`);
        for (const [b, d, ns, x] of M) ns.forEach((y, i) => add(b + i * 0.03, inst, y, d, a * x, { mel: 1 }));
      }
    }
    at += n * m;
  }
  // Os dois últimos compassos abrandam; ninguém toca exatamente junto
  const end = at, r0 = end - m * 2, T = (b) => (b <= r0 || P.curta ? b * spb : (r0 + (b - r0) * (1 + 0.2 * ((b - r0) / (m * 2)))) * spb);
  for (const e of ev) {
    e.t = Math.max(0, T(e.b) + (e.pad ? 0 : (R() - 0.5) * (e.mel ? 0.026 : 0.016)));
    e.d = T(e.b + e.d) - T(e.b);
    e.v *= P.v * (e.pad ? 1 : 0.93 + R() * 0.14);
  }
  ev.sort((a, b) => a.t - b.t);
  return { id, ev, T: T(end), curta: P.curta };
}
