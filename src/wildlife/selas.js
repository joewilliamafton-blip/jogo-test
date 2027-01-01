// Medidas dos arreios no espaço do modelo de cada bicho: servem para esculpir a sela e para sentar o cavaleiro nela.
// senta: topo do assento; estribo: onde o pé apoia (lado esquerdo); mao: mãos nas rédeas; argola: onde a rédea prende no cabresto; solta: ponta da rédea sem ninguém
export const SELA = {
  cavalo: { senta: [0, 1.432, -0.030], estribo: [0.292, 0.735, 0.085], mao: [0.070, 1.690, 0.340], argola: [0.0640, 1.5150, 1.1050], solta: [0.045, 1.520, 0.300], abre: 0.40 },
  camelo: { senta: [0, 1.835, 0.400], estribo: [0.275, 1.330, 0.800], mao: [0.075, 2.060, 0.740], argola: [0.0640, 1.7900, 1.3900], solta: [0.060, 1.900, 0.500], abre: 0.62 },
  lhama: { argola: [0.0420, 1.4660, 0.6550] },
};
