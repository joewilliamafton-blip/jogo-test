// Luz de dentro do avião: as sancas que correm junto ao teto, a fita que lava a parede, as lâmpadas de emergência, a sombra do
// céu lá fora e os clarões que entram recortados pelas janelas. É ela que dá também o brilho dos plásticos, do couro e do
// alumínio: as fitas aparecem refletidas em tudo. Um mesmo conjunto de uniforms vale para poltronas, passageiros e atores.
import { Matrix4, Vector3, Vector4 } from 'three';

// win0: z da primeira janela; passo entre elas; alt: altura do centro; centro e meia: trecho da cabine em z; x: plano dos
// vidros; lamp: z da primeira lâmpada de emergência; vao: distância entre elas
export function cabinLight({ win0, passo, alt, centro, meia, x, lamp = 0, vao = 2.132 }) {
  const u = {
    uCaI: { value: new Matrix4() }, // mundo -> avião
    uCaF: { value: new Vector4(0.05, 0.036, 0.022, 0.14) }, // claridade geral (rgb) e quanto do céu entra
    uCaS: { value: new Vector3() }, // sancas do teto
    uCaP: { value: new Vector3() }, // fitas das paredes
    uCaE: { value: new Vector3() }, // lâmpadas de emergência
    uCaV: { value: new Vector4(0, 0, 0, 1) }, // clarão pelas janelas (rgb) e lado: +1 esquerda
    uCaD: { value: new Vector4(-1, 0.3, 0.2, 0) }, // direção do clarão; w: 1 ilumina também o cockpit
    uCaW: { value: new Vector4(win0, passo, alt, meia) },
    uCaZ: { value: new Vector4(centro, x, lamp, vao) },
  };
  return {
    u,
    fpars: /* glsl */ `uniform mat4 uCaI; uniform vec4 uCaF, uCaV, uCaD, uCaW, uCaZ; uniform vec3 uCaS, uCaP, uCaE;
// Fita comprida no sentido do voo, vista de p com a normal n: a é o caminho até ela no corte da cabine
float fita(vec2 a, vec3 n) { float l = inversesqrt(dot(a, a) + 0.004); return max(dot(n.xy, a) * l + 0.30 * abs(n.z), 0.0) * l; }
// O reflexo dela: um risco que acompanha a cabine, largo no fosco e fino no polido
float risco(vec2 a, vec2 r, float k) { float l = inversesqrt(dot(a, a) + 1e-4), c = dot(a, r) * l * inversesqrt(dot(r, r) + 0.03), w = 0.030 * l * sqrt(k); return exp2((c - 1.0) * k) * w / (w + 1.2); }
`,
    frag: /* glsl */ `
      { vec3 q = (uCaI * vec4(vWP, 1.0)).xyz, n = normalize(mat3(uCaI) * s.N), d = uCaD.xyz;
        float sala = step(abs(q.z - uCaZ.x), uCaW.w), dentro = max(sala, uCaD.w) * step(length(q.xy), 1.955), ca = s.ao;
        if (dentro > 0.0) {
          vec3 v = normalize((uCaI * vec4(cameraPosition, 1.0)).xyz - q), r = reflect(-v, n);
          float sd = q.x < 0.0 ? -1.0 : 1.0, px = abs(q.x); vec3 m = vec3(n.x * sd, n.yz); vec2 rr = vec2(r.x * sd, r.y);
          // Sancas: a do outro lado chega à barriga do bagageiro e às poltronas; a deste lado só ao teto e ao meio do corredor
          vec2 a = vec2(-0.925 - px, 1.515 - q.y), b = vec2(0.925 - px, 1.515 - q.y), c = vec2(1.556 - px, 0.897 - q.y);
          float va = mix(1.0, smoothstep(1.04, 0.90, 1.515 - a.y * 1.775 / (0.925 + px)), smoothstep(0.80, 0.92, px) * step(q.y, 1.42)), vb = smoothstep(0.30, 0.62, b.x - b.y * 0.25) * step(px, 0.95) + smoothstep(1.36, 1.50, q.y);
          float vc = smoothstep(0.02, 0.20, c.y) * smoothstep(1.02, 1.30, px + c.y * 0.25) * smoothstep(-0.10, 0.30, c.y / (length(c) + 1e-3)) * sala;
          float baixo = 1.0 - 0.60 * smoothstep(-0.06, -0.48, q.y) * smoothstep(0.30, 0.50, px);
          vec3 l = uCaF.rgb * (0.36 + 0.64 * (0.5 + 0.5 * n.y)) * (0.45 + 0.55 * smoothstep(-0.62, 1.5, q.y)) + uCaS * (fita(a, m) * va + fita(b, m) * min(vb, 1.0));
          l += uCaP * fita(c, m) * vc * smoothstep(0.0, 0.45, c.y / (length(c) + 1e-3));
          // Emergência: uma lâmpada no teto a cada divisão, com poças de luz e escuro entre elas
          vec3 e = vec3(-q.x, 1.60 - q.y, uCaZ.z - q.z); e.z -= uCaZ.w * floor(e.z / uCaZ.w + 0.5); float e2 = dot(e, e);
          float tampa = mix(1.0, smoothstep(1.02, 0.88, 1.60 - e.y * 0.86 / max(px, 0.01)), smoothstep(0.80, 0.92, px));
          l += uCaE * max(dot(n, e), 0.0) * e.y / (e2 * e2 + 0.35) * tampa;
          l *= baixo;
          // Cada janela recorta um retângulo de luz que corre pela cabine
          float t = (q.x - uCaV.w * uCaZ.y) / d.x; vec3 h = q - d * t;
          float z = mod(h.z - uCaW.x + uCaW.y * 0.5, uCaW.y) - uCaW.y * 0.5;
          float w = (1.0 - smoothstep(0.075, 0.140, abs(z))) * (1.0 - smoothstep(0.12, 0.20, abs(h.y - uCaW.z))) * step(0.0, t) * sala;
          l += uCaV.rgb * (w * max(dot(n, -d), 0.0) * 2.6 + 0.075 * (0.55 - 0.45 * n.x * sign(d.x)));
          // Reflexos: o teto claro por cima, o piso escuro por baixo e o risco das fitas
          float nv = max(abs(dot(n, v)), 0.03), rg = max(s.rough, 0.16), k = min(1.4 / (rg * rg * rg * rg + 0.002), 400.0);
          vec2 fr = envBRDF(rg, nv); vec3 f = mix(vec3(0.04), s.alb, s.metal) * fr.x + fr.y;
          vec3 g = uCaF.rgb * (0.30 + 0.70 * smoothstep(-0.5, 0.8, r.y)) + (uCaS * 0.95 + uCaE * 0.25) * smoothstep(0.05, 0.75, r.y) * baixo + uCaP * 0.35 * smoothstep(0.35, 0.95, abs(r.x)) * sala;
          g += uCaS * 15.0 * (risco(a, rr, k) * va + risco(b, rr, k) * min(vb, 1.0)) + uCaP * 13.0 * risco(c, rr, k) * vc;
          g += uCaV.rgb * 0.55 * smoothstep(0.25, 0.8, r.x * uCaV.w) * smoothstep(0.55, 0.1, abs(q.y + r.y / max(abs(r.x), 0.2) * abs(uCaZ.y * uCaV.w - q.x) - uCaW.z));
          s.emis += (s.alb * (1.0 - s.metal) * l + f * g * 0.9) * ca;
        }
        s.ao = ca * mix(1.0, uCaF.w, dentro); s.rim *= mix(1.0, uCaF.w * 2.0, dentro); }`,
  };
}
