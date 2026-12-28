// Uniforms globais: um único objeto compartilhado por todos os materiais do jogo.
import { Vector2, Vector3, Vector4, Matrix4 } from 'three';

const v3 = (x = 0, y = 0, z = 0) => ({ value: new Vector3(x, y, z) });
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new Vector4(x, y, z, w) });
const tex = () => ({ value: null });

export const U = {
  uTime: { value: 0 },
  uWind: v4(0.85, 0.52, 0.4, 0), // dir.xz, força, distância acumulada
  uWeather: v4(0, 0, 0, 0), // umidade do solo, chuva, neve fresca, cinza
  uCam: v3(),
  uPlayerPos: v4(0, 0, 0, 0),
  uNoise: tex(),
  uN3: tex(), // relevo 3D das rochas de caverna
  uHeightTex: tex(),
  uNormTex: tex(),
  uSunDir: v3(0.4, 0.7, 0.3),
  uSunCol: v3(4, 3.8, 3.4),
  uAmb: { value: Array.from({ length: 6 }, () => new Vector3(0.4, 0.5, 0.6)) },
  uFog: v4(0.0006, 0.012, 60, 0.000035), // densidade, queda por altura, início, ar
  uFogTint: v4(1, 1, 1, 0),
  uUnder: v4(0, 1, 0, 0), // submerso, densidade, nível
  uUnderCol: v3(0.02, 0.18, 0.22),
  uSkyLut: tex(),
  uTerrSh: tex(),
  uShN: tex(),
  uShF: tex(),
  uShNM: { value: new Matrix4() },
  uShFM: { value: new Matrix4() },
  uShNP: v4(1 / 1024, 1, 0.0008, 0.05), // texel, força, bias, bias normal
  uShFP: v4(1 / 1024, 1, 0.0012, 0.25),
  uCloudSh: v4(0, 0, 0.5, 0.4),
  uPN: { value: 0 },
  uPL: { value: Array.from({ length: 4 }, () => new Vector4()) },
  uPC: { value: Array.from({ length: 4 }, () => new Vector3()) },
  uAmbK: { value: 1 },
  uVio: { value: 0 }, // clarão do altar: todo cristal da ilha acende junto
  uCvT: tex(), // caverna: volume de luz assada (rgb luz própria, a céu que entra)
  uCvO: v4(0, 0, 0, 0), // canto do volume, ligado
  uCvS: v4(1, 1, 1, 1), // 1/tamanho, brilho máximo
  uCvK: v4(0, 0, 0, 0), // câmera debaixo da terra, névoa, tipo, chão do nível d'água
  uCvW: { value: Array.from({ length: 6 }, () => new Vector4(0, 0, 0, 0)) }, // boca no relevo, começo do túnel, claraboia: centro + ligada; normal xz + meia largura + altura
  uCvF: tex(), // altura do piso da caverna, para a água
  uCvG: v4(0, 0, 0, 0), // canto xz e 1/tamanho dessa grade; w 0 = sem mar lá dentro
  uRefl: tex(), // reflexo planar
  uReflP: v4(0, 0, 0, 0), // altura do plano, peso, 1/largura, 1/altura da tela
  uTrample: tex(),
  uTrampleP: v4(0, 0, 1 / 40, 0), // centro xz, 1/tamanho
  uPrints: tex(),
  uPrintsP: v4(0, 0, 1 / 40, 0),
  uWaterTex: tex(),
  uRes: { value: new Vector2(1, 1) },
  uClr: { value: Array.from({ length: 16 }, () => new Vector4(0, 0, -1, 0)) }, // áreas sem grama: x, z, raio
  uClrN: { value: 0 },
};

export const pick = (...names) => {
  const o = {};
  for (const n of names) o[n] = U[n];
  return o;
};
