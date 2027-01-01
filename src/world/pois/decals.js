// Letreiros e marcas pintadas: um atlas desenhado em canvas, aplicado como decalque recortado.
import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter } from 'three';
import { makeMat, U } from '../../render/materials.js';

const W = 1024, H = 1792;
// nome: [x, y, largura, altura] em pixels
const R = {
  rotasul: [0, 0, 1024, 170], estrela: [0, 1030, 700, 110], tug: [710, 1030, 300, 110], matricula: [0, 176, 420, 110], saida: [430, 176, 200, 90], logo: [640, 176, 256, 256], voo: [430, 276, 200, 70],
  albatroz: [0, 300, 420, 96], exp: [0, 404, 420, 120], fragil: [430, 356, 200, 110], est: [0, 532, 420, 110], perigo: [430, 476, 200, 200], farol: [0, 650, 420, 90],
  pista: [430, 680, 204, 64], mapa: [640, 440, 384, 288], onda: [0, 750, 150, 150], vento: [154, 750, 150, 150], chama: [308, 750, 150, 150], lua: [462, 750, 150, 150],
  seta: [620, 750, 150, 90], risco: [780, 740, 240, 160], quadro: [0, 906, 400, 116], n1: [410, 906, 100, 100], n2: [512, 906, 100, 100], n3: [614, 906, 100, 100], n4: [716, 906, 100, 100], sol: [820, 906, 116, 116],
  psu: [0, 1156, 400, 150], machado: [410, 1156, 330, 150], porta: [750, 1156, 270, 150], cartao: [0, 1312, 420, 220], pise: [430, 1312, 290, 44], emerg: [430, 1362, 290, 60], filas: [430, 1428, 290, 104], motor: [740, 1312, 220, 220],
  servico: [0, 1540, 400, 220], capa: [410, 1540, 180, 110], puxe: [410, 1656, 180, 50], colete: [600, 1540, 300, 56], cinto: [600, 1602, 300, 56], peso: [600, 1664, 300, 56], trave: [600, 1726, 300, 56], mao: [410, 1712, 180, 72], luzes: [900, 180, 120, 60],
};
let tex = null;

function paint() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d'), F = "'Fuselagem', 'Saira Stencil One', Impact, sans-serif", B = "'B612', sans-serif";
  const text = (k, t, size, col, font = F, o = {}) => {
    const [a, b, w, h] = R[k];
    x.save();
    x.beginPath();
    x.rect(a, b, w, h);
    x.clip();
    x.font = `${o.w || ''} ${size}px ${font}`;
    x.fillStyle = col;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const l = t.split('\n');
    l.forEach((q, i) => {
      const y = b + h / 2 + (i - (l.length - 1) / 2) * size * 1.06, m = x.measureText(q).width, s = Math.min(1, (w - 12) / m);
      x.save();
      x.translate(a + w / 2, y + size * 0.05);
      x.scale(s, 1);
      x.fillText(q, 0, 0);
      x.restore();
    });
    x.restore();
  };
  const plate = (k, col, bd) => {
    const [a, b, w, h] = R[k];
    x.fillStyle = col;
    x.fillRect(a, b, w, h);
    if (bd) {
      x.strokeStyle = bd;
      x.lineWidth = 6;
      x.strokeRect(a + 6, b + 6, w - 12, h - 12);
    }
  };
  text('rotasul', 'ROTASUL', 176, '#1f6f72');
  text('matricula', 'PR-RSL', 96, '#27384e');
  text('estrela', 'ESTRELA DO SUL', 104, '#fbf6e6');
  text('tug', 'RESGATE', 92, '#c2461c');
  text('voo', 'VOO 417', 52, '#27384e');
  plate('saida', '#b9452f');
  text('saida', 'SAÍDA', 64, '#fff3df', B, { w: 'bold' });
  {
    const [a, b, w] = R.logo;
    x.save();
    x.translate(a + w / 2, b + w / 2);
    const band = (dy, col, t) => {
      x.fillStyle = col;
      x.beginPath();
      x.moveTo(-118, 60 + dy);
      x.quadraticCurveTo(-10, 40 + dy, 118, -78 + dy);
      x.lineTo(118, -78 + dy + t);
      x.quadraticCurveTo(-4, 58 + dy, -118, 60 + dy + t * 0.5);
      x.fill();
    };
    band(-22, '#e07b2a', 40);
    band(26, '#f2ead6', 26);
    band(60, '#1f6f72', 34);
    x.restore();
  }
  text('albatroz', 'ALBATROZ', 92, '#e6dfca');
  text('exp', 'EXPEDIÇÃO\nALBATROZ 1979', 52, '#2b2a26');
  text('pista', 'PISTA DA\nNOEMI', 30, '#33261a');
  text('fragil', 'FRÁGIL\nINSTRUMENTOS', 40, '#7c2a1c');
  plate('est', '#d8d2bd', '#6b6455');
  text('est', 'ESTAÇÃO SERRA\n1.140 HPA', 44, '#3a3a36', B, { w: 'bold' });
  plate('farol', '#d8d2bd', '#6b6455');
  text('farol', 'FAROL DO CABO SÓ', 44, '#3a3a36', B, { w: 'bold' });
  {
    const [a, b, w, h] = R.perigo;
    x.fillStyle = '#e9b62e';
    x.beginPath();
    x.moveTo(a + w / 2, b + 8);
    x.lineTo(a + w - 6, b + h - 14);
    x.lineTo(a + 6, b + h - 14);
    x.fill();
    x.fillStyle = '#26262a';
    x.beginPath();
    x.moveTo(a + w / 2, b + 38);
    x.lineTo(a + w - 34, b + h - 30);
    x.lineTo(a + 34, b + h - 30);
    x.fill();
    x.fillStyle = '#e9b62e';
    x.fillRect(a + w / 2 - 8, b + 78, 16, 56);
    x.fillRect(a + w / 2 - 8, b + 144, 16, 16);
  }
  // Carta rabiscada
  {
    const [a, b, w, h] = R.mapa;
    x.fillStyle = '#ddd0a8';
    x.fillRect(a, b, w, h);
    x.strokeStyle = '#5a6f74';
    x.lineWidth = 3;
    for (let q = 0; q < 4; q++) {
      x.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * 6.283, r = (0.30 - q * 0.055) * (1 + 0.16 * Math.sin(t * 3 + 1) + 0.09 * Math.sin(t * 7 + q));
        x.lineTo(a + w * (0.5 + Math.cos(t) * r * 1.15), b + h * (0.5 + Math.sin(t) * r * 1.35));
      }
      x.closePath();
      x.stroke();
    }
    x.strokeStyle = '#a63a28';
    x.lineWidth = 4;
    for (const [u, v] of [[0.32, 0.3], [0.62, 0.26], [0.44, 0.82], [0.3, 0.55]]) {
      x.beginPath();
      x.arc(a + w * u, b + h * v, 11, 0, 7);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(a + w * 0.32, b + h * 0.3);
    x.lineTo(a + w * 0.3, b + h * 0.55);
    x.lineTo(a + w * 0.44, b + h * 0.82);
    x.lineTo(a + w * 0.62, b + h * 0.26);
    x.stroke();
  }
  // Glifos gravados pelos antigos
  const gl = (k, f) => {
    const [a, b, w, h] = R[k];
    x.save();
    x.translate(a + w / 2, b + h / 2);
    x.strokeStyle = x.fillStyle = '#ffffff';
    x.lineWidth = 9;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    x.arc(0, 0, Math.min(w, h) / 2 - 9, 0, 7);
    x.lineWidth = 5;
    x.stroke();
    x.lineWidth = 9;
    x.beginPath();
    f();
    x.stroke();
    x.restore();
  };
  gl('onda', () => {
    for (const y of [-22, 4, 30]) {
      x.moveTo(-42, y);
      x.bezierCurveTo(-24, y - 26, -14, y + 22, 2, y);
      x.bezierCurveTo(16, y - 22, 26, y + 20, 42, y - 4);
    }
  });
  gl('vento', () => {
    x.moveTo(-44, -14);
    x.lineTo(14, -14);
    x.arc(14, -28, 14, Math.PI / 2, -Math.PI * 0.8, true);
    x.moveTo(-34, 8);
    x.lineTo(36, 8);
    x.moveTo(-44, 28);
    x.lineTo(8, 28);
    x.arc(8, 40, 12, -Math.PI / 2, Math.PI * 0.7);
  });
  gl('chama', () => {
    x.moveTo(0, 46);
    x.bezierCurveTo(-44, 36, -30, -8, -6, -24);
    x.bezierCurveTo(-8, -36, -4, -44, 6, -50);
    x.bezierCurveTo(4, -28, 38, -8, 30, 20);
    x.bezierCurveTo(26, 38, 14, 44, 0, 46);
    x.moveTo(2, 30);
    x.lineTo(2, 6);
  });
  gl('lua', () => {
    x.arc(0, 0, 40, Math.PI * 0.32, Math.PI * 1.68);
    x.bezierCurveTo(-14, -22, -14, 22, Math.cos(Math.PI * 0.32) * 40, Math.sin(Math.PI * 0.32) * 40);
  });
  gl('sol', () => {
    x.arc(0, 0, 20, 0, 7);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * 6.283;
      x.moveTo(Math.cos(t) * 32, Math.sin(t) * 32);
      x.lineTo(Math.cos(t) * 46, Math.sin(t) * 46);
    }
  });
  for (let n = 1; n <= 4; n++) {
    const [a, b, w, h] = R['n' + n];
    x.fillStyle = '#ffffff';
    for (let i = 0; i < n; i++) {
      x.beginPath();
      x.arc(a + w / 2 + (i - (n - 1) / 2) * 23, b + h / 2, 9, 0, 7);
      x.fill();
    }
  }
  {
    const [a, b, w, h] = R.seta;
    x.fillStyle = '#e9b62e';
    x.beginPath();
    x.moveTo(a + 8, b + h * 0.34);
    x.lineTo(a + w * 0.6, b + h * 0.34);
    x.lineTo(a + w * 0.6, b + 6);
    x.lineTo(a + w - 6, b + h / 2);
    x.lineTo(a + w * 0.6, b + h - 6);
    x.lineTo(a + w * 0.6, b + h * 0.66);
    x.lineTo(a + 8, b + h * 0.66);
    x.fill();
  }
  // Riscos de contagem de dias
  {
    const [a, b] = R.risco;
    x.strokeStyle = '#d9d2bd';
    x.lineWidth = 4;
    for (let r = 0; r < 4; r++) for (let g = 0; g < 6; g++) {
      const X = a + 8 + g * 38, Y = b + 8 + r * 38;
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.moveTo(X + i * 7, Y + (i % 2));
        x.lineTo(X + i * 7 - 1, Y + 27);
        x.stroke();
      }
      x.beginPath();
      x.moveTo(X - 4, Y + 22);
      x.lineTo(X + 27, Y + 4);
      x.stroke();
    }
  }
  aviao(x, R, text, plate, F, B);
  plate('quadro', '#2f3f38', '#8d8576');
  x.strokeStyle = '#dfe6dc';
  x.lineWidth = 3;
  x.beginPath();
  for (let i = 0; i < 60; i++) x.lineTo(R.quadro[0] + 24 + i * 6, R.quadro[1] + 62 + Math.sin(i * 0.5) * (6 + i * 0.5) * Math.cos(i * 0.21));
  x.stroke();
  return c;
}
// Letreiros de dentro do avião: painel sobre as poltronas, placas de emergência, cartão de segurança e números das fileiras
function aviao(x, R, text, plate, F, B) {
  const disco = (cx, cy, r, col, anel) => {
    x.fillStyle = col;
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.fill();
    if (anel) {
      x.strokeStyle = anel;
      x.lineWidth = 4;
      x.stroke();
    }
  };
  {
    const [a, b, w, h] = R.psu;
    x.fillStyle = '#d3cfc0';
    x.fillRect(a, b, w, h);
    x.strokeStyle = '#8f8b7c';
    x.lineWidth = 3;
    x.strokeRect(a + 4, b + 4, w - 8, h - 8);
    x.strokeRect(a + 206, b + 18, 92, h - 36);
    for (let i = 0; i < 3; i++) {
      disco(a + 38 + i * 54, b + 46, 17, '#f3ead0', '#6e6b60');
      disco(a + 38 + i * 54, b + 106, 16, '#2b2c2e', '#a9a594');
      disco(a + 38 + i * 54, b + 106, 6, '#5a5b5d');
    }
    x.fillStyle = '#7f7b6d';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) x.fillRect(a + 316 + i * 11, b + 92 + j * 9, 4, 4);
    // Avisos: cinto e cigarro
    x.fillStyle = '#26262a';
    x.fillRect(a + 312, b + 22, 72, 52);
    x.strokeStyle = '#ffb13a';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(a + 320, b + 58);
    x.lineTo(a + 332, b + 44);
    x.lineTo(a + 344, b + 58);
    x.moveTo(a + 326, b + 34);
    x.lineTo(a + 338, b + 34);
    x.stroke();
    x.beginPath();
    x.arc(a + 367, b + 48, 11, 0, 7);
    x.moveTo(a + 359, b + 40);
    x.lineTo(a + 375, b + 56);
    x.stroke();
  }
  {
    const [a, b, w, h] = R.machado;
    plate('machado', '#b3261c', '#f6ead2');
    x.fillStyle = '#f6ead2';
    x.save();
    x.translate(a + 62, b + h / 2);
    x.rotate(-0.5);
    x.fillRect(-5, -44, 10, 96);
    x.beginPath();
    x.moveTo(4, -42);
    x.lineTo(34, -52);
    x.quadraticCurveTo(44, -30, 34, -6);
    x.lineTo(4, -18);
    x.fill();
    x.beginPath();
    x.moveTo(-4, -40);
    x.lineTo(-34, -28);
    x.lineTo(-4, -24);
    x.fill();
    x.restore();
    x.font = `bold 40px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.save();
    x.translate(a + 212, 0);
    x.scale(0.82, 1);
    x.fillText('MACHADO DE', 0, b + 54);
    x.fillText('EMERGÊNCIA', 0, b + 102);
    x.restore();
    void w;
  }
  {
    const [a, b, w, h] = R.porta;
    x.strokeStyle = '#b9452f';
    x.lineWidth = 7;
    x.strokeRect(a + 6, b + 6, w - 12, h - 12);
    x.fillStyle = '#b9452f';
    x.font = `bold 44px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('ABRIR', a + w / 2, b + 44);
    x.beginPath();
    x.arc(a + w / 2, b + 132, 46, Math.PI * 1.12, Math.PI * 1.8);
    x.lineWidth = 13;
    x.stroke();
    x.beginPath();
    x.moveTo(a + w / 2 + 62, b + 122);
    x.lineTo(a + w / 2 + 20, b + 104);
    x.lineTo(a + w / 2 + 52, b + 82);
    x.fill();
  }
  // Cartão de segurança: seis quadros desenhados
  {
    const [a, b, w, h] = R.cartao, cw = w / 3, ch = (h - 26) / 2;
    x.fillStyle = '#f4efe0';
    x.fillRect(a, b, w, h);
    x.fillStyle = '#1f6f72';
    x.fillRect(a, b, w, 26);
    x.fillStyle = '#f4efe0';
    x.font = `bold 17px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('INSTRUÇÕES DE SEGURANÇA', a + w / 2, b + 14);
    const pele = '#c98f62', roupa = '#2f5a73', cad = '#8f9aa0', tr = '#26384a';
    const gente = (cx, cy, curva) => {
      x.fillStyle = cad;
      x.fillRect(cx - 26, cy - 34, 9, 52);
      x.fillRect(cx - 26, cy + 10, 40, 9);
      x.save();
      x.translate(cx - 6, cy + 8);
      x.rotate(curva);
      x.fillStyle = roupa;
      x.fillRect(-9, -32, 18, 34);
      disco(0, -42, 10, pele);
      x.restore();
      x.fillStyle = tr;
      x.fillRect(cx - 12, cy - 1, 34, 11);
      x.fillRect(cx + 14, cy + 2, 9, 30);
    };
    for (let i = 0; i < 6; i++) {
      const X = a + (i % 3) * cw, Y = b + 26 + ((i / 3) | 0) * ch, cx = X + cw / 2, cy = Y + ch / 2 + 6;
      x.strokeStyle = '#b9b29a';
      x.lineWidth = 2;
      x.strokeRect(X + 3, Y + 3, cw - 6, ch - 6);
      if (i < 3) gente(cx, cy, i === 2 ? 1.05 : 0);
      x.strokeStyle = '#c2461c';
      x.lineWidth = 5;
      x.beginPath();
      if (i === 0) {
        // Cinto
        x.moveTo(cx - 16, cy - 2);
        x.lineTo(cx + 8, cy - 2);
      } else if (i === 1) {
        // Máscara
        x.moveTo(cx + 4, cy - 48);
        x.lineTo(cx + 2, cy - 36);
      } else if (i === 2) {
        x.moveTo(cx + 34, cy - 42);
        x.lineTo(cx + 34, cy - 18);
      }
      x.stroke();
      if (i === 1) disco(cx + 3, cy - 32, 6, '#e9b62e');
      if (i === 2) {
        x.fillStyle = '#c2461c';
        x.beginPath();
        x.moveTo(cx + 24, cy - 20);
        x.lineTo(cx + 44, cy - 20);
        x.lineTo(cx + 34, cy - 6);
        x.fill();
      }
      if (i === 3) {
        // Avião visto de cima com as saídas
        x.fillStyle = '#d8d2bd';
        x.fillRect(cx - 7, cy - 40, 14, 80);
        x.fillRect(cx - 46, cy - 8, 92, 14);
        x.fillRect(cx - 18, cy + 28, 36, 8);
        x.fillStyle = '#c2461c';
        for (const yy of [-32, -4, 24]) for (const q of [-1, 1]) x.fillRect(cx + q * 13 - 5, cy + yy, 10, 6);
      } else if (i === 4) {
        // Colete
        x.fillStyle = '#e9b62e';
        x.fillRect(cx - 24, cy - 30, 18, 56);
        x.fillRect(cx + 6, cy - 30, 18, 56);
        x.fillRect(cx - 24, cy - 34, 48, 12);
        x.fillStyle = '#26262a';
        x.fillRect(cx - 28, cy + 6, 56, 7);
      } else if (i === 5) {
        // Mala não
        x.fillStyle = '#7a4a68';
        x.fillRect(cx - 24, cy - 16, 48, 36);
        x.fillRect(cx - 9, cy - 26, 18, 8);
        x.beginPath();
        x.moveTo(cx - 32, cy - 32);
        x.lineTo(cx + 32, cy + 30);
        x.moveTo(cx + 32, cy - 32);
        x.lineTo(cx - 32, cy + 30);
        x.stroke();
      }
    }
  }
  text('pise', 'NÃO PISE FORA DA LINHA', 30, '#8f2a1c', B, { w: 'bold' });
  plate('emerg', '#f4efe0', '#b9452f');
  text('emerg', 'SAÍDA DE EMERGÊNCIA', 30, '#b9452f', B, { w: 'bold' });
  // Avisos do mostrador quando acendem: cinto e proibido fumar, em traço claro sobre nada
  {
    const [a, b] = R.luzes;
    x.save();
    x.strokeStyle = x.fillStyle = '#ffffff';
    x.lineCap = x.lineJoin = 'round';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(a + 14, b + 50);
    x.lineTo(a + 46, b + 50);
    x.moveTo(a + 14, b + 44);
    x.lineTo(a + 22, b + 28);
    x.lineTo(a + 40, b + 34);
    x.lineTo(a + 46, b + 46);
    x.stroke();
    disco(a + 24, b + 14, 8, '#ffffff');
    x.beginPath();
    x.arc(a + 90, b + 30, 21, 0, 7);
    x.moveTo(a + 76, b + 16);
    x.lineTo(a + 104, b + 44);
    x.stroke();
    x.fillRect(a + 80, b + 28, 22, 5);
    x.restore();
  }
  // Painel de serviço novo: só os sinais, porque lâmpadas, saídas de ar e botões são modelados. O comprido do painel corre no
  // sentido do voo; nada aqui tem letra, porque o lado direito do avião espelha o esquerdo
  {
    const [a, b] = R.servico, traco = (f, col, l = 3) => {
      x.strokeStyle = col;
      x.lineWidth = l;
      x.lineCap = 'round';
      x.beginPath();
      f();
      x.stroke();
    }, lampada = (cx, cy) => {
      disco(cx, cy, 5, '#5b6266');
      for (let i = 0; i < 8; i++) traco(() => {
        const t = (i / 8) * Math.PI * 2;
        x.moveTo(cx + Math.cos(t) * 8, cy + Math.sin(t) * 8);
        x.lineTo(cx + Math.cos(t) * 11, cy + Math.sin(t) * 11);
      }, '#5b6266', 2);
    };
    for (const px of [63.75, 112.5, 161.25]) lampada(a + px, b + 72);
    // Chamada: silhueta com a bandeja
    x.fillStyle = '#5b6266';
    disco(a + 26, b + 34, 5, '#5b6266');
    x.fillRect(a + 21, b + 41, 10, 13);
    traco(() => {
      x.moveTo(a + 16, b + 41);
      x.lineTo(a + 36, b + 41);
    }, '#5b6266', 2.5);
    // Avisos apagados no mostrador: cinto e proibido fumar
    traco(() => {
      x.arc(a + 359, b + 36, 9, 0, 7);
      x.moveTo(a + 352.6, b + 29.6);
      x.lineTo(a + 365.4, b + 42.4);
    }, '#7d6a4c', 2.4);
    traco(() => {
      x.moveTo(a + 351, b + 78);
      x.lineTo(a + 356, b + 67);
      x.lineTo(a + 367, b + 72);
      x.moveTo(a + 352, b + 80);
      x.lineTo(a + 367, b + 80);
    }, '#7d6a4c', 2.6);
    disco(a + 356, b + 60, 3.6, '#7d6a4c');
    // Grade do alto-falante
    x.fillStyle = '#3c4144';
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j < 19) {
      x.beginPath();
      x.arc(a + 359 + i * 6, b + 158 + j * 6, 1.9, 0, 7);
      x.fill();
    }
  }
  {
    // Marca da companhia bordada na capa da poltrona
    const [a, b, w] = R.capa, [la, lb, lw] = R.logo;
    x.drawImage(x.canvas, la, lb, lw, lw, a + w / 2 - 38, b - 2, 76, 76);
    x.font = `26px ${F}`;
    x.fillStyle = '#1f6f72';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('ROTASUL', a + w / 2, b + 88);
  }
  const aviso = (k, l, col, bg, icone) => {
    const [a, b, w, h] = R[k];
    x.fillStyle = bg;
    x.fillRect(a, b, w, h);
    x.fillStyle = col;
    x.textAlign = 'left';
    x.textBaseline = 'middle';
    x.font = `bold 17px ${B}`;
    const x0 = a + (icone ? 58 : 12);
    l.forEach((t, i) => x.fillText(t, x0, b + h / 2 + (i - (l.length - 1) / 2) * 20 + 1, w - (icone ? 66 : 24)));
    if (!icone) return;
    x.strokeStyle = col;
    x.lineWidth = 3;
    x.strokeRect(a + 7, b + 7, 42, h - 14);
    icone(a + 28, b + h / 2, col);
  };
  aviso('colete', ['COLETE SALVA-VIDAS', 'SOB O SEU ASSENTO'], '#f7f3e6', '#b9452f', (cx, cy, c) => {
    x.fillStyle = c;
    x.fillRect(cx - 11, cy - 14, 8, 28);
    x.fillRect(cx + 3, cy - 14, 8, 28);
    x.fillRect(cx - 11, cy + 2, 22, 5);
  });
  aviso('cinto', ['MANTENHA O CINTO', 'AFIVELADO SENTADO'], '#d9d6ca', '#2b3136', (cx, cy, c) => {
    x.fillStyle = c;
    x.fillRect(cx - 17, cy - 4, 13, 8);
    x.fillRect(cx + 4, cy - 4, 13, 8);
    x.fillRect(cx - 6, cy - 8, 12, 16);
  });
  aviso('peso', ['CARGA MÁXIMA 35 kg', 'CUIDADO AO ABRIR'], '#2b3136', '#e4e1d6', (cx, cy, c) => {
    x.fillStyle = c;
    x.fillRect(cx - 14, cy - 7, 28, 19);
    x.strokeRect(cx - 6, cy - 14, 12, 8);
  });
  aviso('trave', ['TRAVE A MESA', 'EM POUSO E DECOLAGEM'], '#d9d6ca', '#2b3136', (cx, cy, c) => {
    x.fillStyle = c;
    x.fillRect(cx - 14, cy - 10, 28, 5);
    x.fillRect(cx - 3, cy - 5, 5, 17);
  });
  plate('puxe', '#b03024');
  text('puxe', 'PUXE', 34, '#fbf3e2', B, { w: 'bold' });
  {
    // Porta-revistas e lixeira dos sanitários: seta para dentro
    const [a, b, w, h] = R.mao;
    x.fillStyle = '#e4e1d6';
    x.fillRect(a, b, w, h);
    x.fillStyle = '#2b3136';
    x.font = `bold 24px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('EMPURRE', a + w / 2, b + h / 2 + 1);
  }
  {
    const [a, b, w, h] = R.filas;
    x.fillStyle = '#dbd9d1';
    x.fillRect(a, b, w, h);
    x.fillStyle = '#27384e';
    x.font = `bold 21px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (let i = 0; i < 28; i++) x.fillText(String(i + 1), a + ((i % 7) + 0.5) * (w / 7), b + (((i / 7) | 0) + 0.54) * (h / 4));
  }
  {
    const [a, b, w, h] = R.motor;
    x.strokeStyle = '#b3261c';
    x.lineWidth = 12;
    x.beginPath();
    x.arc(a + w / 2, b + h / 2, w / 2 - 12, 0, 7);
    x.stroke();
    x.fillStyle = '#b3261c';
    x.font = `bold 46px ${B}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('PERIGO', a + w / 2, b + h / 2 - 14, w - 48);
    x.font = `bold 21px ${B}`;
    x.fillText('NÃO SE APROXIME', a + w / 2, b + h / 2 + 24, w - 52);
  }
  void F;
}
function decalTexture(aniso = 4) {
  if (tex) return tex;
  tex = new CanvasTexture(paint());
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = aniso;
  tex.flipY = false;
  return tex;
}
// Tinta gasta sobre qualquer superfície. glow acende as gravuras; fpars, frag e uniforms levam a luz da cabine até elas
export function decalMat(o = {}) {
  return makeMat({
    name: 'decalque', shadow: false, polygonOffset: -2,
    varyings: 'varying vec2 vUv; varying vec4 vCol; varying float vGl;',
    vpars: 'attribute vec4 color; attribute vec4 aMat;',
    vert: 'vUv = uv; vCol = color; vGl = aMat.w; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    fpars: 'uniform sampler2D uDec; uniform float uGlowK;\n' + (o.fpars || ''),
    frag: `vec4 t = texture(uDec, vUv); float n = textureLod(uNoise, vWP.xz * 0.9 + vWP.y * 0.7, 0.0).g; if (t.a * vCol.a < mix(0.34, 0.62, n)) discard;
      s.alb = t.rgb * vCol.rgb * (0.72 + 0.4 * n); s.rough = 0.62; s.metal = 0.0; s.ao = 1.0; s.emis = t.rgb * vCol.rgb * vGl * uGlowK;` + (o.frag || ''),
    uniforms: { uDec: { value: decalTexture() }, uGlowK: o.glow || { value: 1 }, uNoise: U.uNoise, ...o.uniforms },
  });
}
export const dRect = (k) => {
  const [a, b, w, h] = R[k];
  return [(a + 1) / W, (b + 1) / H, (a + w - 1) / W, (b + h - 1) / H];
};
export const dAspect = (k) => R[k][2] / R[k][3];
// Uma casa de um letreiro dividido em grade, como os números das fileiras
export const dCell = (k, i, nx, ny) => {
  const [a, b, w, h] = R[k], cw = w / nx, ch = h / ny, X = a + (i % nx) * cw, Y = b + ((i / nx) | 0) * ch;
  return [(X + 1) / W, (Y + 1) / H, (X + cw - 1) / W, (Y + ch - 1) / H];
};
