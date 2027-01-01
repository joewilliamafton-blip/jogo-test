// Papéis e gravações espalhados pela ilha. Cada texto só afirma coisas que existem no mapa: direções, números e nomes conferem.
const C = 'Caetano Brandt, radiotelegrafista', I = 'Irene Vasconcelos, geóloga', N = 'Noemi Sá, meteorologista';

export const NOTES = {
  // ---- Voo 417 ----
  carta: { title: 'Carta de navegação', who: 'Comandante Arantes, voo 417', text: `Ilha sem nome. Não está nesta carta nem em nenhuma outra que eu tenha visto.

Desenhei a costa pelo radar antes de ele apagar.

03h12. Bússola girando. O motor esquerdo engoliu alguma coisa e explodiu. Não era pássaro. Veio lá de baixo, e brilhava.

Tem uma torre no cabo a sudoeste. Parece um farol. Está apagado.` },
  marina: { title: 'Recado para o 6A', who: 'Marina Teles, comissária', text: `Para o passageiro da 6A:

Quando voltei para buscar você, o teto da parte da frente tinha descido e fechado a passagem. Bati na chapa e chamei até perder a voz. Ninguém respondeu. O machado de emergência ficou aí dentro, no cockpit.

A maré quer levar a segunda balsa. Já está todo mundo a bordo das duas. A corrente puxa para leste, e eu não posso deixar sessenta e duas pessoas sozinhas no mar.

Se você acordou: deixei água e remédio nesta mala. Vi barracas velhas ao norte, subindo a trilha. Alguém já viveu aqui.

Faça luz. A primeira pessoa que me ouvir vai saber onde você está.` },
  assento: { title: 'Lista no bolso da poltrona', who: 'Sua própria letra', text: `Luanda, segunda-feira.

1. Pegar a chave da torre 3 com dona Filomena.
2. Trocar o módulo de rádio.
3. Alinhar a antena sem pressa de ir almoçar.
4. Ligar para a mãe quando chegar.

Não esquecer de ligar para a mãe.` },
  cracha: { title: 'Seu crachá', who: 'Preso na alça da mochila', text: `ETHAN BRANDT, 27 anos
Técnico de torres de rádio
Salvador, Bahia

No verso, o contrato: seis meses em Luanda, torre 3. Primeiro trabalho fora do Brasil.

Você aceitou no mesmo dia em que viu a rota do voo.` },
  avo: { title: 'Foto do seu avô', who: 'Verso da foto', text: `Caetano e o rádio dele no convés do Albatroz, setembro de 1978. “Volto antes do seu aniversário, Lúcia.”

Embaixo, na letra da sua mãe:

Ethan, leve o vovô com você. Eu tinha oito anos. As duas colegas dele voltaram e contaram que ele quis ficar, numa ilha que nenhum mapa mostra. Ninguém acreditou nelas. Tirei o seu nome do meio do nome dele.

E, na sua letra, uma conta: a última mensagem do rádio veio do meio do Atlântico Sul, em 13 de janeiro de 1979. O voo para Luanda passa bem em cima.` },
  caixa: { title: 'Gravador de voz da cabine', who: 'Voo 417, últimos minutos', text: `03h09
— Que luz é aquela?
— Relâmpago.
— Relâmpago não é roxo.

03h11
— Entrou alguma coisa no motor um!
— Fogo no motor um. Não apaga.
— Perdi as duas telas. A bússola está girando.
— Controle, Rotasul quatro um sete. Controle?

03h12
— Terra. Tem terra embaixo.
— Então vai ser na água rasa. Avisa a cabine.

03h14
Fim da gravação.` },

  // ---- Expedição de 1978 ----
  irene1: { title: 'Diário de Irene, novembro', who: I, text: `3 de novembro de 1978.

Acampamento montado. Noemi subiu a serra para abrir a estação, Caetano cuida do rádio e eu fico com as pedras.

O cristal violeta do oeste zumbe. Não é jeito de falar: encoste o ouvido. Algumas noites o bosque inteiro solta um clarão de uma vez só, e a agulha da bússola dá uma volta completa.

Caetano quer acender o velho farol do cabo e usar como referência para o navio. Pedi que ele esperasse eu entender o clarão. Ele disse que espera até janeiro.` },
  rota: { title: 'Quadro da expedição', who: 'Expedição Vasconcelos, 1978', text: `BASE: aqui.

ESTAÇÃO (Noemi): na serra, ao norte. Levar agasalho.

POSTO 3 (revezamento): nordeste, na beira da cinza do vulcão. Levar água.

FAROL (Caetano): no cabo a sudoeste. Passar pela cabana da margem e descer a trilha.

ALTAR (Irene): no bosque violeta, a oeste do lago.

Ninguém anda sozinho depois das seis.` },
  foto: { title: 'Foto da expedição', who: 'Verso da foto', text: `Irene, Noemi e eu no dia da chegada.

O quarto é o cozinheiro do Albatroz, que não quis descer do bote nem para a foto.

C. B., outubro de 1978.` },
  noemi: { title: 'Gravação da estação', who: N, text: `Gravando. Nove de fevereiro de setenta e nove. Sete abaixo de zero, vento sul.

O barômetro pula toda vez que o bosque pisca. Não é tempo. É a pedra.

Caetano trouxe o módulo do rádio e pediu que ele ficasse aqui em cima, longe do farol. Está na bancada. Ele diz que, se um dia alguém precisar pedir socorro, vai precisar deste módulo. Mas só depois de calar o altar.

Desço amanhã para o bote. Deixo lenha e a porta aberta.` },
  tempo: { title: 'Quadro de observações', who: N, text: `Dia 12: neve fraca, −5. Clarão às 21h10.

Dia 13: limpo, −9. Clarão às 21h02, o maior até agora. O farol tinha acabado de acender.

Dia 14: vento de 70 km/h. A fenda atrás do morro assobiou a noite inteira.

Dia 15: nevasca. Não saí.

Obs.: quem for à fenda leve picareta. O gelo fecha até caixa de ferro.` },
  posto: { title: 'Gravação do posto 3', who: C, text: `Posto três, Caetano falando. Dois de março.

A encosta desceu ontem e levou metade da casa. O mastro caiu para o lado certo e a antena está inteira. Aparafusei bem firme no lugar onde ela está. É de propósito.

O módulo na serra, a antena no vulcão. Assim ninguém acende aquele farol por engano.

Tem uma garganta na rocha a oeste daqui, quente feito forno. Dá para trabalhar ferro lá dentro.

Se tiver alguém me ouvindo: não acende o farol. Não antes de calar o altar.` },
  jipe: { title: 'Recado sobre o jipe', who: C, text: `O jipe desceu do Albatroz em outubro de 1978 e está aí fora, debaixo da árvore grande. Quem parou fui eu: não tenho mais aonde chegar com pressa.

Tirei as peças para ninguém sair rodando atrás da luz, de noite. Estão guardadas:

PNEUS e CORREIA: no posto 3, na beira da cinza.
BATERIA: na estação da serra. Foi ela que acendeu a lâmpada no inverno em que dormi lá.
VELAS: no farol, na mesa da casa. No seco, para não enferrujar.
COMBUSTÍVEL: o que sobrou na praia do Albatroz. Um galão no acampamento, outro no gerador do farol.

Se você juntar tudo, ele é seu. Na descida, puxe o freio de mão.` },
  pista: { title: 'Caderno de voo', who: N, text: `18 de dezembro de 1978.

Os urubus do Areal sobem sem bater asa: onde eles giram, o ar quente sobe. Quis ver isso de perto e montei esta pista.

A asa veio dobrada no porão do Albatroz. O motor é do kart do meu irmão, que ainda não deu falta. O comandante Pires jurou que aquilo não saía do chão. Saiu onze vezes. Na décima segunda, a hélice achou uma pedra.

O que falta para voar de novo:

HÉLICE: tábuas coladas com resina e cobre nas pontas. Dá para fazer nesta bancada.
CORREIA: a reserva está na caixa, aqui na sombra.
VELAS: levei as duas para a estação da serra. No frio seco não enferrujam.
ASA: três remendos de couro.

Motor todo, corra reto entre as pedras brancas e só então levante o nariz. Na volta, pouse contra o vento e olhe a biruta.

Deixei birutas iguais a esta nos morros de onde dá para saltar com a asa-delta. Procure o pano laranja.` },
  mirante: { title: 'Do alto do mirante', who: I, text: `Daqui se vê quase tudo. A luneta é da Noemi, por favor não tirem do lugar.

Contei quatro bocas de caverna: uma na praia do sul, uma no bosque violeta, uma na neve e uma ao pé do vulcão.

Caetano entrou em duas. Diz que no fundo de cada uma tem uma pedra riscada, com um desenho e uns traços.

Quatro pedras. Quatro pilares no altar. Não pode ser coincidência.` },
  bordo: { title: 'Diário de bordo do Albatroz', who: 'Comandante Osvaldo Pires', text: `13/01/1979, 21h00. Avistada a luz do farol, como combinado.

21h02. Clarão violeta sobre a ilha. Agulha girando. Leme sem resposta. Rádio mudo.

21h20. Encalhamos. Casco aberto no porão 2. Contados todos a bordo: dezessete, sem feridos.

10/02. Partimos no bote grande com a doutora Irene e a senhorita Noemi. O radiotelegrafista Brandt recusou o embarque. Disse que alguém tem de ficar para não deixar acenderem o farol.` },
  altar: { title: 'Última página de Irene', who: I, text: `9 de fevereiro de 1979.

O altar é uma fechadura. Quatro pilares, uma ordem certa, e a lente do centro se solta sem quebrar. Sem ela, acaba o clarão.

A ordem está nas cavernas. Cada pedra riscada tem um sinal e uma conta. A do vulcão é a chama, um risco. A da praia é a onda, dois riscos.

Faltam a do bosque e a da neve, e o bote sai amanhã com a maré. Caetano vai ficar. Discuti, chorei, não adiantou.

Quem vier depois: as duas que faltam são suas.` },
  aneis: { title: 'Os anéis de pedra', who: I, text: `Dezembro.

As fundações são muito mais velhas que as torres. Quem ergueu o castelo achou os cristais no lugar e construiu em volta, como quem faz casa em cima de poço.

Nos anéis há sempre os mesmos quatro sinais: chama, onda, lua, vento. Aparecem juntos em toda parte, nunca na mesma ordem.

Isso me irrita mais do que devia.` },
  torre: { title: 'Bilhete na torre', who: C, text: `Subi para ver o clarão de longe. O altar fica ao norte daqui.

Os quatro pilares acendem fraco, um de cada vez, e apagam. Hoje cedo fui lá e pus a mão em todos.

Na ordem errada eles cospem faísca, apagam juntos e começam do zero. Fiquei com o braço dormente até o almoço.

Irene riu. Depois ficou séria e anotou tudo.` },
  glifos: { title: 'Contagem dos riscos', who: I, text: `Chama: 1
Onda: 2
Lua: ?
Vento: ?

A gruta do bosque eu ainda não percorri inteira, e a fenda da neve deixei para a Noemi.

A conta é a ordem. Tenho quase certeza.` },
  murais: { title: 'O que mostram os murais', who: I, text: `Primeira parede: gente em volta de uma luz.

Segunda: barcos virados no mar.

Terceira: quatro pessoas, cada uma com a mão em um pilar. A luz vai embora.

Quarta: os barcos voltam.

Não é um templo. É um aviso.` },
  fonte: { title: 'Placa da fonte', who: 'Tradução a lápis, I. V.', text: `Quem chega com frio, entre.

Quem chega com sede, beba.

Quem chega com pressa, sente.` },
  escalador: { title: 'Caderno molhado', who: 'Zé Rufino, marinheiro do Albatroz', text: `Subi na mais alta por aposta. Ganhei duas latas de pêssego.

Lá de cima se vê areia até o mar, para o lado do nascente. Tem água em dois pontos verdes, no meio das palmeiras. O resto é osso e pedra vermelha.

Desci bem mais devagar do que subi. O Tonho filmou tudo, mas não tinha filme na câmera.` },

  // ---- Caetano, os anos sozinho ----
  manual: { title: 'Como acender o farol', who: C, text: `1. Bateria de 24 volts no berço.
2. Módulo de rádio na caixa cinza.
3. Antena no suporte da galeria, com fio novo.
4. Lente no aro do conjunto giratório.
5. Alavanca vermelha.

De noite o feixe alcança vinte milhas. De dia não adianta.

Antes de tudo isso, leia o que deixei na casa.` },
  caetano: { title: 'Por que o farol está apagado', who: C, text: `14 de janeiro de 1979.

Acendi ontem às nove da noite. O altar respondeu na mesma hora. O céu ficou roxo de ponta a ponta e o Albatroz, que vinha nos buscar, perdeu leme, rádio e bússola. Está nas pedras ao norte daqui com o casco aberto. Ninguém morreu. Ninguém me culpou. Preferia que culpassem.

A lente do farol virou pó. A do altar tem o mesmo diâmetro, medi duas vezes.

Então é assim: tire a lente de lá primeiro. O altar se cala, e o farol ganha um olho novo. Nunca ao contrário.

Março. O módulo do rádio está na estação da serra e a antena, no posto do vulcão. A bateria morreu com o resto.` },
  caetano2: { title: 'Quarto ano', who: C, text: `Acho que é 1983. Perdi a conta dos meses, não das luas.

Fiz horta. Fiz forno. Fiz amizade com um graxaim. Ele rouba o que eu deixo no chão e volta no dia seguinte com a cara mais limpa do mundo.

Todo dia vou até o cabo ver se passa navio, e todo dia agradeço por não passar perto demais.

Estou fazendo um barco na gruta da praia. Se der certo, mando alguém desligar aquele altar. Se não der, está tudo escrito.` },
  mare: { title: 'O barco', who: C, text: `Casco pronto. Vedei com resina e casca, do jeito que meu avô fazia no Recôncavo.

Cravos da garganta de fogo, corda do Albatroz, vela de lona de barraca.

A maré de março sobe até a rampa.

Se você achou esta página e o barco não está aqui, é bom sinal.` },
  veio: { title: 'A gruta do bosque', who: I, text: `O cristal cresce a partir da água morna. Medi: dois dedos em quarenta dias. Nenhum mineral faz isso.

A água fecha corte. Testei no meu dedo, depois no da Noemi, que não gostou.

Não sei explicar e não vou publicar.

Deve haver uma pedra riscada aqui também, e eu ainda não achei. Atrás do salão há uma passagem alta que sobe e outra tão baixa que só dá para ir agachado. Volto com uma lanterna melhor.` },
  gelo: { title: 'Diário da fenda', who: N, text: `O assobio vem de um furo no teto da sala de cima. Quando venta lá fora, os pingentes cantam aqui dentro.

Subi. Tem uma pedra riscada com o sinal do vento.

Contei os riscos de luva. Contei de novo sem ela. Quatro.

Desço amanhã e conto para a Irene, se o rádio deixar.` },
  forja: { title: 'Aviso na forja', who: C, text: `Quem usar o forno, apague depois.

Brincadeira. Não apaga. Ele puxa ar da garganta e nunca esfria.

Dois de minério para um de carvão. Vale para o ferro e para o cobre.

A pedra riscada fica no fundo, depois da ponte. Atravesse pelo meio e não olhe para baixo com a boca aberta.` },
  sombra: { title: 'Água debaixo da areia', who: C, text: `Segui um graxaim no pior calor da tarde. No deserto, focinho molhado é endereço.

A fenda fica no paredão ao sul do templo. Lá de cima só se vê um buraco na areia com umas pedras em volta. Do mirante a Irene contou quatro bocas de caverna e jurou que eram todas. Esta não se vê de lugar nenhum.

A água é doce e não acaba. Deixei um saco de dormir e o meu chapéu para quem vier de fora. O sol e eu já somos parentes.

No fundo do poço tem um pote inteiro. Nunca tive fôlego.

Pela galeria se chega embaixo do templo. Ande devagar: a areia ainda está caindo.` },
  // Registro que o próprio jogador vai completando
  gravuras: { title: 'As pedras riscadas', who: 'Suas anotações', text: '' },
};

export const SIGN = {
  chama: { n: 1, cave: 'c_fogo', nome: 'da chama', onde: 'Garganta de Fogo' },
  onda: { n: 2, cave: 'c_mar', nome: 'da onda', onde: 'Gruta da Maré' },
  lua: { n: 3, cave: 'c_violeta', nome: 'da lua', onde: 'Gruta Violeta' },
  vento: { n: 4, cave: 'c_gelo', nome: 'do vento', onde: 'Fenda do Assobio' },
};
export const risks = (n) => ['', 'um risco', 'dois riscos', 'três riscos', 'quatro riscos'][n];
