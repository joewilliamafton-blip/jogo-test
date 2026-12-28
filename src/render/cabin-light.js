// Luz de dentro do avião: sancas do teto, sombra do céu lá fora e clarões que entram recortados pelas janelas.
// Um mesmo conjunto de uniforms vale para poltronas, passageiros e atores.
import { Matrix4, Vector4 } from 'three';

export function cabinLight(win0) {
  const u = {
    uCaI: { value: new Matrix4() }, // mundo -> cabine
    uCaF: { value: new Vector4(0.05, 0.036, 0.022, 0.14) }, // teto (rgb) e quanto do céu entra
    uCaV: { value: new Vector4(0, 0, 0, -1) }, // clarão pelas janelas (rgb) e lado: −1 direita
    uCaD: { value: new Vector4(1, -0.4, 0.2, 0) }, // direção do clarão; w: 1 ilumina também o cockpit
    uCaW: { value: new Vector4(win0, 0.86, 0.345, 5.2) }, // primeira janela, passo, altura do centro, meia cabine
  };
  return {
    u,
    fpars: 'uniform mat4 uCaI; uniform vec4 uCaF, uCaV, uCaD, uCaW;\n',
    frag: /* glsl */ `
      { vec3 q = (uCaI * vec4(vWP, 1.0)).xyz, n = normalize(mat3(uCaI) * s.N), d = uCaD.xyz;
        float sala = step(abs(q.z), uCaW.w), dentro = max(sala, uCaD.w) * step(length(q.xy), 1.90), ca = s.ao;
        vec3 l = uCaF.rgb * (0.30 + 0.70 * (0.5 + 0.5 * n.y)) * (0.40 + 0.75 * smoothstep(-0.62, 1.6, q.y));
        // Cada janela recorta um retângulo de luz que corre pela cabine
        float t = (q.x - uCaV.w * 1.80) / d.x; vec3 h = q - d * t;
        float z = mod(h.z - uCaW.x + uCaW.y * 0.5, uCaW.y) - uCaW.y * 0.5;
        float w = (1.0 - smoothstep(0.085, 0.15, abs(z))) * (1.0 - smoothstep(0.14, 0.24, abs(h.y - uCaW.z))) * step(0.0, t) * sala;
        l += uCaV.rgb * (w * max(dot(n, -d), 0.0) * 2.6 + 0.075 * (0.55 - 0.45 * n.x * sign(d.x)));
        s.emis += s.alb * l * ca * dentro;
        s.ao = ca * mix(1.0, uCaF.w, dentro); s.rim *= mix(1.0, uCaF.w * 2.0, dentro); }`,
  };
}
