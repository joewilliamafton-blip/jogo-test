// Letreiros e marcas pintadas: um atlas desenhado em canvas, aplicado como decalque recortado.
import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter } from 'three';
import { makeMat, U } from '../../render/materials.js';

const W = 1024, H = 1152;
// nome: [x, y, largura, altura] em pixels
const R = {
  rotasul: [0, 0, 1024, 170], estrela: [0, 1030, 700, 110], tug: [710, 1030, 300, 110], matricula: [0, 176, 420, 110], saida: [430, 176, 200, 90], logo: [640, 176, 256, 256], voo: [430, 276, 200, 70],
  albatroz: [0, 300, 420, 96], exp: [0, 404, 420, 120], fragil: [430, 356, 200, 110], est: [0, 532, 420, 110], perigo: [430, 476, 200, 200], farol: [0, 650, 420, 90],
  mapa: [640, 440, 384, 288], onda: [0, 750, 150, 150], vento: [154, 750, 150, 150], chama: [308, 750, 150, 150], lua: [462, 750, 150, 150],
  seta: [620, 750, 150, 90], risco: [780, 740, 240, 160], quadro: [0, 906, 400, 116], n1: [410, 906, 100, 100], n2: [512, 906, 100, 100], n3: [614, 906, 100, 100], n4: [716, 906, 100, 100], sol: [820, 906, 116, 116],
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
  plate('quadro', '#2f3f38', '#8d8576');
  x.strokeStyle = '#dfe6dc';
  x.lineWidth = 3;
  x.beginPath();
  for (let i = 0; i < 60; i++) x.lineTo(R.quadro[0] + 24 + i * 6, R.quadro[1] + 62 + Math.sin(i * 0.5) * (6 + i * 0.5) * Math.cos(i * 0.21));
  x.stroke();
  return c;
}
export function decalTexture(aniso = 4) {
  if (tex) return tex;
  tex = new CanvasTexture(paint());
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = aniso;
  tex.flipY = false;
  return tex;
}
// Tinta gasta sobre qualquer superfície. glow acende as gravuras
export function decalMat(o = {}) {
  return makeMat({
    name: 'decalque', shadow: false, polygonOffset: -2,
    varyings: 'varying vec2 vUv; varying vec4 vCol; varying float vGl;',
    vpars: 'attribute vec4 color; attribute vec4 aMat;',
    vert: 'vUv = uv; vCol = color; vGl = aMat.w; wp = (M * vec4(pos, 1.0)).xyz; wn = nmul(M, nor);',
    fpars: 'uniform sampler2D uDec; uniform float uGlowK;',
    frag: `vec4 t = texture(uDec, vUv); float n = textureLod(uNoise, vWP.xz * 0.9 + vWP.y * 0.7, 0.0).g; if (t.a * vCol.a < mix(0.34, 0.62, n)) discard;
      s.alb = t.rgb * vCol.rgb * (0.72 + 0.4 * n); s.rough = 0.62; s.metal = 0.0; s.ao = 1.0; s.emis = t.rgb * vCol.rgb * vGl * uGlowK;`,
    uniforms: { uDec: { value: decalTexture() }, uGlowK: o.glow || { value: 1 }, uNoise: U.uNoise },
  });
}
export const dRect = (k) => {
  const [a, b, w, h] = R[k];
  return [(a + 1) / W, (b + 1) / H, (a + w - 1) / W, (b + h - 1) / H];
};
export const dAspect = (k) => R[k][2] / R[k][3];
