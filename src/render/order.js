// Ordem de desenho do que é transparente. O mar cobre tudo o que vier antes dele: fumaça, chuva,
// vidros e luzes precisam vir depois, senão somem quando há água atrás.
export const ORDER = {
  TAMPA: 99, // fundo do bote: impede o mar de aparecer lá dentro
  MAR: 100,
  RIO: 101,
  CACHOEIRA: 103,
  ESTEIRA: 104,
  PLUMA: 105, // fumaça do vulcão
  VIDRO: 106,
  PREVIA: 108, // construção em posicionamento
  PARTICULA: 110,
  CHUVA: 111,
  FACHO: 120,
  LUZ: 121,
};
