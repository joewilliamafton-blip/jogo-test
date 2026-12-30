// Pós-processamento: HDR, oclusão em tela, névoa volumétrica, brilho, profundidade de campo, tom de filme e suavização.
import { WebGLRenderTarget, DepthTexture, UnsignedIntType, UnsignedByteType, RGBAFormat, RGFormat, NearestFilter, LinearFilter, HalfFloatType, Matrix4, Vector2, Vector3, Vector4 } from 'three';
import { Pass, makeRT, HDR } from './gpu.js';
import { BUDGET, mobile } from './budget.js';
import { U } from './uniforms.js';
import { PARS, FRAG } from './glsl.js';

const DEPTH = /* glsl */ `
uniform sampler2D uDepth; uniform vec4 uNF; uniform mat4 uInvVP; uniform vec3 uCP;
float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 worldAt(vec2 uv, float d) { vec4 p = uInvVP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`;

// Sombra de contato: ao ar livre alcança meio metro; dentro do avião, um palmo, senão tudo perto da câmera fica encardido
export const ALCANCE = { fora: [0.55, 1.7, 1e3, 0.30], dentro: [0.13, 0.045, 26, 0.24] };
export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.nf = new Vector4(0.1, 3000, 0, 0);
    this.inv = new Matrix4();
    this.texel = new Vector2();
    this.vol = 1; // intensidade da névoa volumétrica
    this.exposure = 1;
    this.dof = new Vector4(0, 10, 40, 0); // intensidade, foco, alcance, desfoque perto
    this.fx = new Vector4(0, 0, 0, 0); // dano, frio, calor, escuridão
    this.tint = new Vector3(1, 1, 1);
    this.grade = new Vector4(1.42, 1.10, 0.0, 0.24); // brilho, saturação, contraste extra, vinheta
    const D = { uDepth: { value: null }, uNF: { value: this.nf }, uInvVP: { value: this.inv }, uCP: { value: new Vector3() } };
    this.D = D;
    const fogU = {};
    for (const k of ['uTime', 'uWind', 'uWeather', 'uCam', 'uPlayerPos', 'uNoise', 'uHeightTex', 'uNormTex', 'uSunDir', 'uSunCol', 'uAmb', 'uFog', 'uFogTint', 'uUnder', 'uUnderCol', 'uSkyLut', 'uTerrSh', 'uShN', 'uShF', 'uShNM', 'uShFM', 'uShNP', 'uShFP', 'uCloudSh', 'uPN', 'uPL', 'uPC', 'uAmbK', 'uCvT', 'uCvO', 'uCvS', 'uCvK', 'uCvW']) fogU[k] = U[k];
    this.uVol = { ...D, ...fogU, uVolK: { value: 1 }, uFrame: { value: 0 } };
    this.pVol = new Pass(PARS + FRAG + DEPTH + `uniform float uVolK; uniform float uFrame;
      void main() {
        float d = textureLod(uDepth, vUv, 0.0).r; vec3 wp = worldAt(vUv, d); vec3 rd = wp - uCP; float L = length(rd); rd /= L; float sky = step(0.99999, d); L = min(L, uUnder.x > 0.5 ? 34.0 : 420.0);
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uFrame * 0.61803);
        float c = dot(rd, uSunDir); float ph = hgPhase(c, 0.62) * 0.75 + 0.02; vec3 acc = vec3(0.0); float T = 1.0; float pt = 0.0;
        const int N = VSTEPS;
        for (int i = 0; i < N; i++) {
          float f = (float(i) + j) / float(N); float t = L * f * f; float dt = L * (2.0 * f + 1.0 / float(N)) / float(N); vec3 p = uCP + rd * t;
          float den = uUnder.x > 0.5 ? 0.020 : uVolK * (0.0022 * exp(-max(p.y - 4.0, 0.0) * 0.016) + uFog.x * 1.1 * exp(-uFog.y * max(p.y, 0.0)));
          if (uUnder.x < 0.5) { float n = textureLod(uNoise, p.xz * 0.012 + vec2(p.y * 0.021, 0.0) - uWind.xy * uWind.w * 0.004, 0.0).r; den *= 0.35 + 1.5 * n * n; }
          float v = 1.0; vec2 tuv = p.xz / 2048.0 + 0.5; float sh = textureLod(uTerrSh, tuv, 0.0).r; v = smoothstep(sh - 1.0, sh + 3.0, p.y);
          float bu = uUnder.x > 0.5 ? 0.0 : buried(p); if (bu > 0.0) { float dn = uCvK.y * (0.45 + 1.1 * textureLod(uNoise, p.xz * 0.05 + vec2(p.y * 0.07, uTime * 0.004), 0.0).g); den = mix(den, dn, bu); if (bu > 0.5) v = caveSun(p) * mix(1.2, 7.0, uCvK.x); vec4 c = caveL(p, vec3(0.0)); acc += (c.rgb * 0.8 + uAmb[2] * uAmbK * c.a * 0.22) * den * T * dt * bu; }
          if (v > 0.0) { vec3 q = (uShNM * vec4(p, 1.0)).xyz; if (all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0)))) v *= texture(uShN, vec3(q.xy, q.z - uShNP.z));
            #if FAR_SHADOW == 1
            else { q = (uShFM * vec4(p, 1.0)).xyz; if (all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0)))) v *= texture(uShF, vec3(q.xy, q.z - uShFP.z)); }
            #endif
          }
          if (uUnder.x > 0.5) { float up = max(uUnder.z - p.y, 0.0); float ca = textureLod(uNoise, (p.xz + uSunDir.xz / max(uSunDir.y, 0.3) * up) * 0.09 + uTime * 0.012, 0.0).b; v *= pow(saturate(1.25 - ca * 1.6), 3.0) * 2.4 * exp(-up * 0.16); }
          acc += uSunCol * v * ph * den * T * dt; T *= exp(-den * dt);
        }
        if (uUnder.x > 0.5) acc *= uUnderCol * 5.0;
        for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 q = uPL[i].xyz - uCP; float t0 = dot(q, rd), h = sqrt(max(dot(q, q) - t0 * t0, 0.02)); float k = 1.75; float hh = sqrt(h * h + k); float I = (atan((L - t0) / hh) - atan(-t0 / hh)) / hh; I *= smoothstep(uPL[i].w, uPL[i].w * 0.25, h); acc += uPC[i] * I * mix(0.0010 + uVolK * 0.0009 + uFog.x * 0.8, 0.0010 + uCvK.y * 0.55, uCvK.x); }
        gl_FragColor = vec4(min(acc, vec3(8.0)), min(lin(d), 6e4));
      }`, this.uVol, { defines: { VSTEPS: 16, FAR_SHADOW: 1, SHADOW_Q: 1 } });
    // uAr: alcance em metros, corte da distância ao quadrado, suavidade do corte e força. Cabines apertadas usam ALCANCE.dentro
    this.uAO = { ...D, uTx: { value: new Vector2() }, uPS: { value: 1 }, uFrame: this.uVol.uFrame, uUnder: U.uUnder, uAr: { value: new Vector4(...ALCANCE.fora) } };
    // Meia resolução: o centro de cada ponto cai na divisa entre dois pontos da profundidade. Sem escolher um deles
    // o arredondamento muda de lado em algumas linhas da tela, e a água lisa ganhava riscos escuros.
    // Vista de dentro d'água, a superfície fica logo acima de quem nada: ela não recebe sombra de contato.
    this.pAO = new Pass(DEPTH + `uniform vec2 uTx; uniform float uPS; uniform float uFrame; uniform vec4 uUnder, uAr;
      vec3 at(vec2 u) { return worldAt(u, textureLod(uDepth, u, 0.0).r); }
      void main() {
        vec2 c = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTx, tx = vec2(uTx.x, 0.0), ty = vec2(0.0, uTx.y);
        float d = textureLod(uDepth, c, 0.0).r; float z = lin(d); if (d > 0.99999) { gl_FragColor = vec4(1.0, min(z, 6e4), 0.0, 1.0); return; } vec3 P = worldAt(c, d);
        vec3 A = at(c + tx) - P, A2 = P - at(c - tx); if (dot(A2, A2) < dot(A, A)) A = A2;
        vec3 B = at(c + ty) - P, B2 = P - at(c - ty); if (dot(B2, B2) < dot(B, B)) B = B2;
        vec3 N = normalize(cross(A, B)); float R = clamp(uAr.x * uPS / z, 3.0 * uTx.y, 0.16); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; float o = 0.0;
        for (int i = 0; i < 9; i++) { float a = j + float(i) * 2.39996; float r = R * sqrt((float(i) + 0.6) / 9.0); vec2 uv = (floor((c + vec2(cos(a) * uTx.x / uTx.y, sin(a)) * r) / uTx) + 0.5) * uTx; vec3 Q = at(uv) - P; float l2 = dot(Q, Q); o += max(dot(Q, N) - 0.025 - z * 0.002, 0.0) / (l2 + 0.06) * clamp((uAr.y - l2) * uAr.z, 0.0, 1.0); }
        if (uUnder.x > 0.5) o *= smoothstep(uUnder.z - 0.25, uUnder.z - 1.1, P.y);
        gl_FragColor = vec4(clamp(1.0 - o * uAr.w, 0.0, 1.0), min(z, 6e4), 0.0, 1.0); }`, this.uAO);
    // Junta névoa com luz (1/4) e oclusão (1/2) numa imagem só de meia resolução, já alisadas e sem vazar pelas bordas dos objetos.
    // A composição final lê um ponto dela em vez de vinte e seis
    this.uMix = { ...D, uTx: this.uAO.uTx, uVo: { value: null }, uAo: { value: null }, uVx: { value: new Vector2() } };
    this.pMix = new Pass(DEPTH + `uniform sampler2D uVo, uAo; uniform vec2 uTx, uVx;
      void main() {
        #if AO == 1
        float z = textureLod(uAo, vUv, 0.0).g;
        #else
        float z = lin(textureLod(uDepth, (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTx, 0.0).r);
        #endif
        vec3 vo = vec3(0.0); float vw = 0.0, zs = 1.0 / (z * 0.2 + 0.2);
        for (int i = 0; i < 4; i++) { vec4 v = textureLod(uVo, vUv + (vec2(i & 1, i >> 1) - 0.5) * uVx * 1.3, 0.0); float w = 1.0 / (0.06 + abs(v.a - z) * zs); vo += v.rgb * w; vw += w; }
        float ao = 1.0;
        #if AO == 1
        if (z < 90.0) { ao = 0.0; float aw = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 a = textureLod(uAo, vUv + vec2(x, y) * uTx * 2.0, 0.0).rg; float w = 1.0 / (0.02 + abs(a.g - z)); ao += a.r * w; aw += w; } ao = mix(1.0, ao / aw, smoothstep(90.0, 30.0, z)); }
        #endif
        gl_FragColor = vec4(vo / vw, ao); }`, this.uMix, { defines: { AO: 1 } });
    this.uDown = { uT: { value: null }, uTx: { value: new Vector2() }, uFirst: { value: 0 }, uEx: { value: 1 } };
    this.pDown = new Pass(`uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst; uniform float uEx;
      vec3 s(vec2 o) { return textureLod(uT, vUv + o * uTx, 0.0).rgb; } vec3 k(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b)) * uEx * 0.25); }
      void main() { vec3 a = s(vec2(-1.0, -1.0)), b = s(vec2(1.0, -1.0)), c = s(vec2(-1.0, 1.0)), d = s(vec2(1.0, 1.0)), e = s(vec2(0.0)); vec3 r;
        if (uFirst > 0.5) { a = k(a); b = k(b); c = k(c); d = k(d); e = k(e); r = e * 0.4 + (a + b + c + d) * 0.15; float l = max(r.r, max(r.g, r.b)) * uEx; float q = clamp(l - 0.62, 0.0, 0.55); q = q * q / 1.2; r *= max(q, l - 0.92) / max(l, 1e-4); r = max(r, 0.0); }
        else r = e * 0.25 + (a + b + c + d) * 0.125 + (s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0))) * 0.0625;
        gl_FragColor = vec4(min(r, vec3(40.0)), 1.0); }`, this.uDown);
    this.uUp = { uT: { value: null }, uB: { value: null }, uTx: { value: new Vector2() }, uK: { value: 0.7 } };
    this.pUp = new Pass(`uniform sampler2D uT; uniform sampler2D uB; uniform vec2 uTx; uniform float uK; vec3 s(vec2 o) { return textureLod(uT, vUv + o * uTx, 0.0).rgb; }
      void main() { vec3 r = s(vec2(0.0)) * 0.25 + (s(vec2(1.0, 0.0)) + s(vec2(-1.0, 0.0)) + s(vec2(0.0, 1.0)) + s(vec2(0.0, -1.0))) * 0.125 + (s(vec2(1.0)) + s(vec2(-1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0))) * 0.0625; gl_FragColor = vec4(textureLod(uB, vUv, 0.0).rgb + r * uK, 1.0); }`, this.uUp);
    this.uDof = { ...D, uT: { value: null }, uDf: { value: this.dof }, uAsp: { value: 1 } };
    const COC = `uniform vec4 uDf; float coc(float z) { float f = clamp((z - uDf.y - uDf.z * 0.15) / uDf.z, 0.0, 1.0); float n = clamp((uDf.y * 0.72 - z) / max(uDf.y * 0.6, 0.05), 0.0, 1.0) * uDf.w; return max(f, n) * uDf.x; }`;
    this.pDof = new Pass(DEPTH + COC + `uniform sampler2D uT; uniform float uAsp;
      void main() { float z = lin(textureLod(uDepth, vUv, 0.0).r); float c = coc(z); vec3 a = min(textureLod(uT, vUv, 0.0).rgb, vec3(12.0)); float w = 1.0; const float G = 2.39996;
        for (int i = 1; i < 26; i++) { float r = sqrt(float(i) / 25.0); vec2 o = vec2(cos(float(i) * G) / uAsp, sin(float(i) * G)) * r * 0.013; vec2 uv = vUv + o * max(c, 0.25); float zc = coc(lin(textureLod(uDepth, uv, 0.0).r)); float k = smoothstep(0.0, 0.35, zc) * step(r * 0.6, max(zc, c)) + 0.001; vec3 q = min(textureLod(uT, uv, 0.0).rgb, vec3(12.0)); k *= 1.0 + dot(q, vec3(0.2)); a += q * k; w += k; }
        gl_FragColor = vec4(a / w, c); }`, this.uDof);
    this.uFin = { ...D, uNt: { value: 0 }, uPN: U.uPN, uPL: U.uPL, uPC: U.uPC, uT: { value: null }, uBl: { value: null }, uMx: { value: null }, uDo: { value: null }, uEx: { value: 1 }, uFx: { value: this.fx }, uGr: { value: this.grade }, uTi: { value: this.tint }, uTime: U.uTime, uUnder: U.uUnder, uNoise: U.uNoise, uDf: { value: this.dof }, uBloomK: { value: 0.11 }, uFade: { value: 0 }, uLid: { value: 0 }, uFadeC: { value: new Vector3() }, uSh: { value: 0 } };
    this.pFin = new Pass(DEPTH + COC + `uniform int uPN; uniform vec4 uPL[4]; uniform vec3 uPC[4]; uniform sampler2D uT, uBl, uMx, uDo, uNoise; uniform float uEx, uTime, uBloomK, uFade, uSh, uNt, uLid; uniform vec4 uFx, uGr, uUnder; uniform vec3 uTi, uFadeC;
      vec3 aces(vec3 v) { v = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0); }
      void main() {
        vec2 uv = vUv; vec2 q = uv - 0.5; float e2 = dot(q, q);
        if (uUnder.x > 0.5) uv += vec2(sin(uv.y * 21.0 + uTime * 1.7), cos(uv.x * 17.0 + uTime * 1.3)) * 0.0022 * (1.0 - e2);
        if (uFx.z > 0.01) uv += (texture(uNoise, vec2(uv.x * 1.4, uv.y * 0.9 - uTime * 0.12)).rg - 0.5) * 0.006 * uFx.z * smoothstep(0.75, 0.2, uv.y);
        float d = textureLod(uDepth, uv, 0.0).r; vec3 c = textureLod(uT, uv, 0.0).rgb;
        #if CHROMA == 1
        // Franja de cor da lente: só perto dos cantos, onde ela passa de meio ponto
        float ck = e2 * (0.0028 + uFx.x * 0.02 + uUnder.x * 0.008); if (e2 * ck * ck > 1e-7) { vec2 ca = q * ck; c.r = textureLod(uT, uv + ca, 0.0).r; c.b = textureLod(uT, uv - ca, 0.0).b; }
        #endif
        vec4 mx = textureLod(uMx, uv, 0.0);
        #if AO == 1
        if (d < 0.99999) c *= mix(vec3(mx.a), vec3(1.0), clamp(c * 0.25, 0.0, 0.6));
        #endif
        #if DOF == 1
        if (uDf.x > 0.001) { vec4 b = textureLod(uDo, uv, 0.0); c = mix(c, b.rgb, smoothstep(0.02, 0.30, max(coc(lin(d)), b.a * 0.7))); }
        #endif
        c += mx.rgb + textureLod(uBl, uv, 0.0).rgb * uBloomK;
        c *= uEx * uGr.x * uTi; c *= 1.0 - uGr.w * smoothstep(0.08, 0.62, e2);
        c = aces(c * 1.12);
        // Cor de filme: sombras levemente frias, luzes quentes, saturação controlada
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uGr.y);
        // No escuro o olho perde a cor: só o que brilha, ou o que está perto de um fogo, continua colorido
        if (uNt > 0.01) {
          vec3 wp = worldAt(uv, d); float fo = 0.0;
          for (int i = 0; i < 4; i++) { if (i >= uPN) break; vec3 a = uPL[i].xyz - wp; float l2 = dot(a, a), w = clamp(1.0 - l2 / (uPL[i].w * uPL[i].w), 0.0, 1.0); fo += max(uPC[i].r, max(uPC[i].g, uPC[i].b)) * w * w / (1.0 + l2 * 0.35); }
          c = mix(c, vec3(l) * vec3(0.78, 0.96, 1.30), uNt * 0.66 * (1.0 - 0.9 * smoothstep(0.02, 0.55, fo)) * (1.0 - 0.85 * smoothstep(0.18, 0.42, (max(c.r, c.b) - c.g) / (max(c.r, c.b) + 0.004))) * (1.0 - smoothstep(0.35, 0.90, l)));
        }
        c += vec3(-0.0010, 0.0002, 0.0022) * (1.0 - l) + vec3(0.016, 0.007, -0.014) * l; c = mix(c, c * c * (3.0 - 2.0 * c), 0.10 + uGr.z); c += c * (1.0 - c) * (1.0 - c) * 0.30;
        // Efeitos de estado: dano, frio, fumaça
        if (uFx.x > 0.001) { float n = texture(uNoise, uv * 1.7).r; c = mix(c, vec3(0.32, 0.012, 0.01) * (0.4 + l), clamp(uFx.x * smoothstep(0.10, 0.55, e2 + (n - 0.5) * 0.18), 0.0, 0.85)); }
        if (uFx.y > 0.001) { float n = texture(uNoise, uv * 2.6).b; float f = smoothstep(0.16, 0.62, e2 + (0.5 - n) * 0.22) * uFx.y; c = mix(c, vec3(0.80, 0.90, 1.0) * (0.55 + 0.5 * n), f * 0.7); }
        c *= 1.0 - uFx.w;
        // Pálpebras: fecham de cima e de baixo, curvas, com a borda desfocada de quem mal enxerga
        if (uLid > 0.001) { float o = (1.0 - uLid) * 1.35, y = abs(q.y + 0.03) * 2.0 + q.x * q.x * 0.9; c *= (1.0 - smoothstep(o - 0.22, o + 0.10, y)) * smoothstep(0.0, 0.05, o); }
        c = mix(c, uFadeC, uFade);
        c = pow(max(c, 0.0), vec3(1.0 / 2.2)); float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; c += g * (0.007 + 0.010 * (1.0 - l));
        /* No canal alfa vai o brilho para o antisserrilhado: metade de cima só para o céu, onde estrelas e brasas ficam como estão */
        gl_FragColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)) * 0.498 + (d > 0.999999 ? 0.502 : 0.0)); }`, this.uFin, { defines: { CHROMA: 1, AO: 1, DOF: 1 } });
    // Última passada, já no tamanho da tela: suaviza as bordas serrilhadas e afia o resto, que chega ampliado e um pouco mole.
    // As quatro leituras em volta servem às duas contas
    this.uAA = { uT: { value: null }, uTx: { value: new Vector2() } };
    this.pAA = new Pass(`uniform sampler2D uT; uniform vec2 uTx;
      void main() { vec2 uv = vUv; vec4 M = textureLod(uT, uv, 0.0);
        #if FXAA == 1
        vec4 A = textureLod(uT, uv + vec2(-1.0, -1.0) * uTx, 0.0), B = textureLod(uT, uv + vec2(1.0, -1.0) * uTx, 0.0), C = textureLod(uT, uv + vec2(-1.0, 1.0) * uTx, 0.0), D = textureLod(uT, uv + vec2(1.0, 1.0) * uTx, 0.0); float a = A.a, b = B.a, c = C.a, d = D.a, mn = min(M.a, min(min(a, b), min(c, d))), mx = max(M.a, max(max(a, b), max(c, d)));
        if (mn < 0.5) {
          vec4 s = M;
          if (mx - mn > max(0.0175, mx * 0.11)) { vec2 dr = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float rd = max((a + b + c + d) * 0.03125, 0.0078125); float rm = 1.0 / (min(abs(dr.x), abs(dr.y)) + rd); dr = clamp(dr * rm, -8.0, 8.0) * uTx; vec4 P = 0.5 * (textureLod(uT, uv - dr * 0.1667, 0.0) + textureLod(uT, uv + dr * 0.1667, 0.0)); vec4 Q = P * 0.5 + 0.25 * (textureLod(uT, uv - dr * 0.5, 0.0) + textureLod(uT, uv + dr * 0.5, 0.0)); s = (Q.a < mn || Q.a > mx) ? P : Q; }
          // Nitidez: mais onde o contraste em volta é pouco, sem passar dos vizinhos mais claro e mais escuro
          vec3 av = (A.rgb + B.rgb + C.rgb + D.rgb) * 0.25, lo = min(M.rgb, min(min(A.rgb, B.rgb), min(C.rgb, D.rgb))), hi = max(M.rgb, max(max(A.rgb, B.rgb), max(C.rgb, D.rgb)));
          M.rgb = clamp(s.rgb + (M.rgb - av) * SHARP * (1.0 - smoothstep(0.08, 0.45, mx - mn)), lo - 0.015, hi + 0.015);
        }
        #endif
        gl_FragColor = vec4(M.rgb, 1.0); }`, this.uAA, { defines: { FXAA: 1, SHARP: '0.45' } });
    this.q = 2;
    this.frame = 0;
  }

  setQuality(q) {
    this.q = q;
    const set = (p, d) => {
      Object.assign(p.mat.defines, d);
      p.mat.needsUpdate = true;
    };
    set(this.pFin, { AO: q >= 2 ? 1 : 0, CHROMA: q >= 1 ? 1 : 0 });
    set(this.pMix, { AO: q >= 2 ? 1 : 0 });
    set(this.pVol, { VSTEPS: BUDGET.vol[q], FAR_SHADOW: q > 0 ? 1 : 0 });
    set(this.pAA, { FXAA: 1, SHARP: mobile ? '0.60' : '0.45' });
    this.w = 0;
  }

  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const t of [this.hdr, this.ldr, this.vo, this.ao, this.mx, this.df, ...(this.bl || []), ...(this.bu || [])]) t?.dispose();
    const depth = new DepthTexture(w, h, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.hdr = new WebGLRenderTarget(w, h, { ...HDR, depthTexture: depth, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
    this.D.uDepth.value = depth;
    this.ldr = makeRT(w, h, { type: UnsignedByteType, format: RGBAFormat });
    const v = this.q === 0 ? 5 : 4;
    this.vo = makeRT(w / v, h / v);
    this.ao = this.q >= 2 ? makeRT(w / 2, h / 2, { format: RGFormat }) : null;
    this.mx = makeRT(w / 2, h / 2);
    this.df = null; // só nasce se alguma cena usar o desfoque
    this.bl = [];
    this.bu = [];
    // Brilho: cinco ou seis reduções, começando em 1/4 no celular
    let bw = w, bh = h;
    const f = this.q === 0 ? 4 : BUDGET.bloom, n = (this.bn = f === 4 ? 5 : 6);
    for (let i = 0; i < n; i++) {
      bw = Math.max(2, Math.round(bw / (i ? 2 : f)));
      bh = Math.max(2, Math.round(bh / (i ? 2 : f)));
      this.bl.push(makeRT(bw, bh, HDR));
      this.bu.push(i < n - 1 ? makeRT(bw, bh, HDR) : null);
    }
    this.texel.set(1 / w, 1 / h);
  }

  render(camera, target = null) {
    const r = this.r;
    this.frame = (this.frame + 1) % 64;
    this.nf.set(camera.near, camera.far, 0, 0);
    this.inv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    this.D.uCP.value.setFromMatrixPosition(camera.matrixWorld);
    this.uVol.uFrame.value = this.frame;
    this.uVol.uVolK.value = this.vol;
    if (this.vol > 0) this.pVol.render(r, this.vo);
    else if (this.vazio !== this.vo) {
      r.setRenderTarget(this.vo);
      r.clear(true, false, false);
    }
    this.vazio = this.vol > 0 ? null : this.vo;
    if (this.ao) {
      this.uAO.uTx.value.copy(this.texel);
      this.uAO.uPS.value = 1 / Math.tan((camera.fov * Math.PI) / 360) / 2;
      this.pAO.render(r, this.ao);
    }
    const M = this.uMix;
    M.uTx.value.copy(this.texel);
    M.uVo.value = this.vo.texture;
    M.uAo.value = this.ao?.texture ?? null;
    M.uVx.value.set(1 / this.vo.width, 1 / this.vo.height);
    this.pMix.render(r, this.mx);
    if (this.dof.x > 0.001) {
      this.df ??= makeRT(this.w / 2, this.h / 2, { type: HalfFloatType });
      this.uDof.uT.value = this.hdr.texture;
      this.uDof.uAsp.value = this.w / this.h;
      this.pDof.render(r, this.df);
    }
    // Brilho em pirâmide
    let src = this.hdr;
    this.uDown.uEx.value = this.exposure;
    for (let i = 0; i < this.bl.length; i++) {
      this.uDown.uT.value = src.texture;
      this.uDown.uTx.value.set(1 / src.width, 1 / src.height);
      this.uDown.uFirst.value = i === 0 ? 1 : 0;
      this.pDown.render(r, this.bl[i]);
      src = this.bl[i];
    }
    let up = this.bl[this.bn - 1];
    for (let i = this.bn - 2; i >= 0; i--) {
      this.uUp.uT.value = up.texture;
      this.uUp.uB.value = this.bl[i].texture;
      this.uUp.uTx.value.set(1 / up.width, 1 / up.height);
      this.uUp.uK.value = 0.92;
      this.pUp.render(r, this.bu[i]);
      up = this.bu[i];
    }
    const f = this.uFin;
    f.uT.value = this.hdr.texture;
    f.uBl.value = up.texture;
    f.uMx.value = this.mx.texture;
    f.uDo.value = this.df?.texture ?? null;
    f.uEx.value = this.exposure;
    this.pFin.render(r, this.ldr);
    this.uAA.uT.value = this.ldr.texture;
    this.uAA.uTx.value.copy(this.texel);
    this.pAA.render(r, target);
  }
}
