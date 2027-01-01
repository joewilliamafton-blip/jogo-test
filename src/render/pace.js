// Ritmo da imagem. Duas decisões, sem depender de nada do jogo (por isso os testes simulam aparelhos inteiros aqui):
// 1. Quando desenhar: a tela do celular bate 60, 90 ou 120 vezes por segundo, e o jogo desenha sempre a cada tantas batidas iguais.
//    Sem isso, numa tela de 120 Hz os quadros saem ora com 16, ora com 25 ms, e a imagem treme mesmo com média alta.
// 2. Com quantas linhas: se o aparelho não acompanha, cai a resolução; com a resolução no mínimo, o ritmo desce um degrau
//    e fica constante (120 Hz: 60 → 40 → 30). Uma subida que não se sustenta só é tentada de novo depois de uma espera maior.
const HZ = [60, 72, 75, 90, 100, 120, 144, 165];

export class Pace {
  constructor() {
    this.R = 1000 / 60; // batida da tela em ms
    this.gaps = [];
    this.last = this.prev = 0;
    this.fps = 60;
    this.slow = 0; // degraus a menos no ritmo
    this.reset();
  }
  // Mudou o nível, a resolução ou a cena: as medidas anteriores não valem mais
  reset(wait = 2500) {
    this.sum = this.n = this.worst = this.bad = this.trial = 0;
    this.calm = -wait;
    this.hold ??= 4000;
  }
  // Batidas da tela por quadro do jogo
  get step() {
    return Math.max(1, Math.floor(1000 / this.fps / this.R + 0.25)) + this.slow;
  }
  get target() {
    return this.step * this.R;
  }
  // Chamado a cada aviso do navegador: é hora de desenhar?
  due(now) {
    const gap = now - this.prev;
    this.prev = now;
    if (gap > 3 && gap < 60) {
      this.gaps.push(gap);
      if (this.gaps.length >= 90) {
        const g = this.gaps.sort((a, b) => a - b), q = g[18], hz = HZ.find((h) => Math.abs(1000 / h - q) < 0.05 * q);
        // Um jogo pesado atrasa os avisos: a batida só fica mais lenta se todos eles forem lentos
        const r = Math.min(17.5, Math.max(6, hz ? 1000 / hz : q));
        this.R = r < this.R ? r : this.R + (r - this.R) * 0.25;
        this.gaps = [];
      }
    }
    if (now - this.last < (this.step - 0.4) * this.R) return false;
    // Guarda o resto da conta para o ritmo não escorregar
    this.last = now;
    return true;
  }
  // Um quadro levou ms. Devolve a escala nova quando ela deve mudar, senão null
  feed(ms, scale, min, top) {
    // Um engasgo isolado (abrir um lugar, salvar) não é lentidão: fica fora da conta
    if (ms > 250) return null;
    this.sum += ms;
    this.worst = Math.max(this.worst, ms);
    if (++this.n < 8 || this.sum < 900) return null;
    const span = this.sum, avg = (span - this.worst) / (this.n - 1), over = avg / this.target;
    this.sum = this.n = this.worst = 0;
    this.trial = Math.max(0, this.trial - span);
    if (over > 1.12) {
      this.calm = 0;
      // Subiu há pouco e não aguentou: volta e espera o dobro antes de tentar de novo
      if (this.trial > 0) {
        this.trial = 0;
        this.hold = Math.min(240000, this.hold * 2);
        if (this.up === 'ritmo') {
          this.slow++;
          return null;
        }
      }
      if (scale > min + 0.001) return Math.max(min, Math.round(scale * Math.min(0.94, Math.max(0.8, over ** -0.55)) * 40) / 40);
      // Já está nas linhas mínimas: um ritmo menor e constante cansa menos que um que oscila
      if (++this.bad >= 3 && avg > (this.step + 0.5) * this.R && (this.step + 1) * this.R < 34) {
        this.slow++;
        this.bad = 0;
      }
      return null;
    }
    this.bad = 0;
    this.calm = over > 1.06 ? Math.max(0, this.calm - span) : this.calm + span;
    if (this.calm < this.hold) return null;
    // Folga por bastante tempo: tenta um degrau, e as linhas e o ritmo se revezam
    const linhas = scale < top - 0.001;
    if (!linhas && !this.slow) return null;
    this.up = this.slow && (this.up !== 'ritmo' || !linhas) ? 'ritmo' : 'linhas';
    this.calm = 0;
    this.trial = 3500;
    if (this.up === 'ritmo') {
      this.slow--;
      return null;
    }
    return Math.min(top, Math.round((scale + 0.05) * 40) / 40);
  }
}
