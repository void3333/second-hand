import type { CharId, Choice, Face, Line, Scene } from './engine'

/** Short builders so the writing stays readable. */
const say = (who: CharId | 'narrator', face: Face | undefined, text: Line['text'], kind: Line['kind'] = 'say'): Line => ({ who, face, text, kind })
const nar = (text: string): Line => ({ who: 'narrator', text })
const ze = (face: Face, text: Line['text'], kind?: Line['kind']) => say('tio-ze', face, text, kind)
const marta = (face: Face, text: Line['text'], kind?: Line['kind']) => say('dona-marta', face, text, kind)
const moura = (face: Face, text: Line['text'], kind?: Line['kind']) => say('fiscal-moura', face, text, kind)
const tigrao = (face: Face, text: Line['text'], kind?: Line['kind']) => say('rival-tigrao', face, text, kind)
const you = (face: Face, text: Line['text'], kind?: Line['kind']) => say('player', face, text, kind)
const pick = (text: string, reply: Line[], extra: Partial<Choice> = {}): Choice => ({ text, reply, ...extra })

/**
 * The story of Second Hand, September to December 1999.
 * Arc: Tio Zé pawned the garage to Tigrão, so the year goal is really "save the garage".
 * Along the way: Dona Marta and a lost radio, Fiscal Moura and his secret hobby, and the turn of the century.
 * Order matters: the first unseen scene whose condition holds is played (one per moment).
 */
export const SCENES: readonly Scene[] = [
  {
    id: 'marta-1',
    chapter: 'Capítulo 1 · Setembro',
    title: 'A senhora do cardigã lilás',
    when: (c) => c.game.day >= 2,
    steps: [
      nar('O sino da porta toca. Uma senhora de cardigã lilás entra devagar, segurando a bolsa com as duas mãos.'),
      marta('neutral', 'Bom dia, meu bem. Você é o rapaz novo do Zé? Ele disse que tinha gente boa mexendo aqui.'),
      you('happy', 'Bom dia! Pode deixar, eu cuido da senhora.'),
      marta('happy', 'Que educado! Eu sou a Marta, moro na casa amarela da esquina. Venho olhar vitrine toda semana. Já virou hábito.'),
      marta('neutral', 'Procuro um radinho de pilha, desses antigos, com dial de ponteiro. Era do meu falecido Armando. Quebrou na enchente de noventa e sete e... bom. Nunca achei igual.'),
      nar('Ela sorri, mas os olhos ficam um pouco longe dali.'),
      {
        choice: [
          pick('Vou procurar um para a senhora.', [
            marta('surprised', 'Ai! Que susto bom!', 'shout'),
            marta('happy', 'Deus lhe pague, meu bem. Não precisa ter pressa. Eu volto toda terça.'),
          ], { flag: 'marta-promise', effect: { reputation: 2 } }),
          pick('Rádio antigo vale pouco, senhora.', [
            marta('neutral', 'Para os outros, talvez. Para mim vale... bom. Deixa pra lá. Bom dia, meu bem.'),
            nar('A porta fecha. O sino demora a parar de tremer.'),
          ], { flag: 'marta-cold' }),
        ],
      },
    ],
  },
  {
    id: 'ze-phone-1',
    chapter: 'Capítulo 1 · Setembro',
    title: 'Ligação do orelhão',
    when: (c) => c.game.day >= 4,
    steps: [
      nar('O telefone da garagem toca. Dá para ouvir ônibus e buzina ao fundo: é ligação de orelhão.'),
      ze('happy', 'Fala, chefe! Tá vendendo? Tá comendo direito? Sua tia mandou perguntar!'),
      you('neutral', 'Tá tudo certo, tio. Aluguel em dia.'),
      ze('worried', '...Que bom. Escuta, se aparecer um homem de camisa de tigre, daqueles de corrente grossa, você não comenta nada sobre o contrato da garagem, tá?'),
      you('surprised', 'Contrato? Que contrato?'),
      ze('surprised', 'Nada! Nada! Coisa de velho! Depois eu explico! Tchau, chefe, acabou a ficha!', 'shout'),
      nar('Tu-tu-tu-tu. A linha cai. Tem alguma coisa nessa história que não bate.'),
    ],
    flags: ['ze-secret'],
  },
  {
    id: 'tigrao-1',
    chapter: 'Capítulo 2 · Outubro',
    title: 'O homem de camisa de tigre',
    when: (c) => c.game.day >= 9 && (c.game.stats.sold >= 4 || c.game.reputation >= 55),
    steps: [
      nar('Uma sombra comprida cai sobre o balcão. Corrente dourada, camisa de tigre, óculos escuros dentro de casa.'),
      tigrao('neutral', 'Então é você. O garoto que o Zé arranjou para segurar a garagem. Eu sou o Tigrão, da Tigrão Eletro, ali na Rua 7. Já ouviu falar?'),
      you('worried', 'Já... passei na frente.'),
      tigrao('happy', 'Claro que passou! Todo mundo passa! Vou ser direto: compro o seu estoque inteiro. À vista. Metade do preço, mas sem dor de cabeça.'),
      {
        choice: [
          pick('Não está à venda.', [
            tigrao('angry', 'Hm. Orgulho de garagem. Bonito de ver.'),
            tigrao('neutral', 'A gente se vê, garoto. Em breve.'),
            nar('Ele sai e o sino quase cai da porta.'),
          ], { flag: 'tigrao-defied', effect: { reputation: 1 } }),
          pick('Qual o preço mesmo?', [
            tigrao('happy', 'Gostei! Pensa com carinho. Meu cartão fica aqui.'),
            nar('Um cartão com um tigre piscando para você. Você guarda. Só por guardar.'),
          ], { flag: 'tigrao-tempted' }),
        ],
      },
    ],
  },
  {
    id: 'rain-1',
    chapter: 'Capítulo 2 · Outubro',
    title: 'Chuva de zinco',
    when: (c) => c.weather === 'rain' && c.game.day >= 10,
    steps: [
      nar('A chuva bate no telhado de zinco. Dentro da garagem cheira a café e a fita velha.'),
      ze('neutral', 'Chuva assim me lembra a oficina do meu pai. A gente consertava rádio com a goteira caindo na lata.'),
      you('happy', 'O senhor consertava?'),
      ze('happy', 'Consertava? Eu consertava até o que não tinha conserto!', 'shout'),
      ze('neutral', 'Escuta, chefe. Aparelho velho não é lixo. Cada um já fez alguém sorrir uma vez. Só falta achar quem sorri de novo.'),
      nar('Lá fora a chuva engrossa. Aqui dentro, por um instante, o mundo fica do tamanho da garagem.'),
    ],
    effect: { reputation: 1 },
  },
  {
    id: 'moura-1',
    chapter: 'Capítulo 2 · Outubro',
    title: 'Fiscalização',
    when: (c) => c.game.day >= 14 || c.game.heat >= 15,
    steps: [
      nar('Um homem de prancheta e crachá desbotado para na porta. Olha cada prateleira como quem lê uma bula.'),
      moura('neutral', 'Fiscalização municipal. Moura, matrícula 3318. Fique à vontade, vim só ver como o senhor guarda a mercadoria.'),
      you('worried', '(É agora...)', 'think'),
      moura('angry', 'Aparelho com número de série raspado eu apreendo. Sem choro, sem conversa.'),
      moura('neutral', 'Mas vejo que mantém tudo arrumado por categoria. Gosto de ordem.'),
      {
        choice: [
          pick('Pode olhar o que quiser.', [
            moura('happy', 'Sinceridade. Isso leva longe, rapaz.'),
          ], { flag: 'moura-open', effect: { reputation: 1 } }),
          pick('Isso é perseguição!', [
            moura('angry', 'Perseguição é o que vão fazer com quem vender coisa roubada. Passar bem.', 'shout'),
          ], { flag: 'moura-hostile', effect: { heat: 5 } }),
        ],
      },
    ],
  },
  {
    id: 'marta-2',
    chapter: 'Capítulo 2 · Outubro',
    title: 'Pão de queijo e uma fotografia',
    when: (c) => c.flags.has('marta-promise') && c.game.stats.sold >= 6 && c.game.day >= 16,
    steps: [
      marta('happy', 'Voltei! Trouxe pão de queijo ainda quentinho!'),
      nar('Ela tira da bolsa um embrulho de papel pardo e uma fotografia gasta nas pontas.'),
      marta('neutral', 'Este é o Armando. Ligava o rádio de manhã e só desligava na hora do jantar. Quando o chiado acabou, a casa ficou quieta demais.'),
      {
        choice: [
          pick('Aceitar o pão de queijo.', [
            marta('happy', 'Esse é dos meus!'),
            you('happy', 'Tá uma delícia, dona Marta.'),
          ], { effect: { reputation: 1 } }),
          pick('Recusar por educação.', [
            marta('angry', 'Ah, não! Prova ao menos um! Eu não saio daqui sem você provar!', 'shout'),
            you('surprised', 'T-tá bom, tá bom!'),
          ]),
        ],
      },
      marta('neutral', 'Se achar o radinho, você me avisa? Eu reconheço pelo ponteiro vermelho.'),
    ],
    flags: ['marta-hope'],
  },
  {
    id: 'rank-2',
    chapter: 'Capítulo 2 · Outubro',
    title: 'Orgulho de tio',
    when: (c) => c.rank >= 2,
    steps: [
      nar('O telefone toca. Dá para ouvir o Tio Zé rindo antes de dizer qualquer coisa.'),
      ze('happy', 'Chefe, a Marta contou pra rua inteira! Tão te chamando de "comerciante"! Comerciante!', 'shout'),
      you('happy', 'É exagero, tio.'),
      ze('happy', 'Exagero nada. Eu levei três anos pra ouvir isso. Continua assim, tá?'),
      ze('worried', '...E se algum dia eu sumir uns dias, não se assusta. É coisa de velho.'),
    ],
  },
  {
    id: 'moura-2',
    chapter: 'Capítulo 3 · Novembro',
    title: 'O hobby do fiscal',
    when: (c) => c.flags.has('moura-open') && c.game.heat < 10 && c.game.day >= 36,
    steps: [
      nar('Moura entra de novo, mas sem a prancheta. Só um embrulho e um pigarro envergonhado.'),
      moura('neutral', 'Não é visita oficial. Eu... queria ver as prateleiras de novo.'),
      you('surprised', 'O senhor gosta de aparelho velho?'),
      moura('happy', 'Gosto! Colecionava aqueles portáteis de tijolinho verde. Perdi a coleção numa mudança. Minha filha ainda me cobra.'),
      moura('neutral', 'Se aparecer um desses por aqui, guarda pra mim. Pago preço justo. E fica de olho: ouvi que alguém anda espalhando mercadoria de origem ruim pelo bairro.'),
      you('happy', 'Pode deixar, seu Moura.'),
    ],
    flags: ['moura-ally'],
    effect: { reputation: 2 },
  },
  {
    id: 'shop-move',
    chapter: 'Capítulo 3 · Novembro',
    title: 'A lojinha da Rua 7',
    when: (c) => c.game.premises !== 'garage',
    steps: [
      nar('A chave gira numa fechadura que ainda cheira a tinta fresca. Vitrine de vidro, letreiro apagado, luz entrando pela porta.'),
      ze('happy', 'Olha só! Uma lojinha de verdade! Sua tia vai chorar!'),
      ze('worried', 'Chefe, eu preciso te contar uma coisa. A garagem... eu empenhei.'),
      you('surprised', 'Empenhou?!', 'shout'),
      ze('neutral', 'Peguei um dinheiro emprestado com o Tigrão quando a loja antiga quebrou. A garagem é a garantia. Se eu não pagar até o fim do ano, ela é dele.'),
      {
        choice: [
          pick('Quanto o senhor deve?', [
            ze('worried', 'Uns nove mil e pouco. Mais ou menos a sua meta, chefe. Eu não escolhi o número à toa.'),
            you('neutral', 'Então a meta... sempre foi isso.'),
            ze('happy', 'Sempre foi salvar a garagem. Desculpa não ter dito antes.'),
          ], { flag: 'ze-debt' }),
          pick('Não quero saber. Só quero vender.', [
            ze('surprised', 'Chefe...'),
            ze('happy', 'Esse é o meu garoto. Mas eu conto mesmo assim: nove mil e pouco, até 31 de dezembro.'),
          ], { flag: 'ze-debt' }),
        ],
      },
      ze('neutral', 'Eu te ajudo como der. Mas o mérito é todo seu.'),
    ],
    flags: ['ze-debt'],
  },
  {
    id: 'tigrao-2',
    chapter: 'Capítulo 3 · Novembro',
    title: 'O prazo',
    when: (c) => c.flags.has('ze-debt') && c.game.day >= 50,
    steps: [
      tigrao('neutral', 'Então ele contou. Melhor. Eu odeio segredo.'),
      tigrao('neutral', 'Eu não quero o dinheiro do Zé, garoto. Eu quero o ponto. A esquina da garagem vale mais que o contrato.'),
      {
        choice: [
          pick('O Zé vai pagar até 31 de dezembro.', [
            tigrao('happy', 'Apostado! Mas olha o calendário, garoto.', 'shout'),
          ], { flag: 'tigrao-deadline' }),
          pick('Joga limpo e eu jogo limpo.', [
            tigrao('neutral', '...Hm.'),
            tigrao('happy', 'Respeito. Não esperava isso de garagem.'),
          ], { flag: 'tigrao-fairplay', effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'marta-3',
    chapter: 'Capítulo 3 · Novembro',
    title: 'O ponteiro vermelho',
    when: (c) => c.flags.has('marta-promise') && c.game.day >= 70,
    steps: [
      nar('Dona Marta aparece com a bolsa no colo, apertando um pano de prato dobrado.'),
      marta('surprised', 'Meu bem! Achei! Estava no fundo do armário, enrolado numa toalha!', 'shout'),
      nar('Ela desembrulha o pano: um radinho de pilha, ponteiro vermelho, uma rachadura no canto.'),
      marta('neutral', 'Só que não liga. Dá pra consertar?'),
      {
        choice: [
          pick('Deixa comigo, dona Marta.', [
            marta('happy', 'Você é um anjo!'),
            nar('Ela chora e ri ao mesmo tempo. Você pega o radinho como quem pega um bebê.'),
          ], { flag: 'marta-radio', effect: { reputation: 3 } }),
          pick('Eu aviso quando ficar pronto.', [
            marta('happy', 'Eu espero! Já esperei dois anos, posso esperar mais uns dias.'),
          ], { flag: 'marta-radio', effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'tigrao-3',
    chapter: 'Capítulo 4 · Dezembro',
    title: 'Faltam poucos dias',
    when: (c) => c.game.day >= 100 && c.flags.has('ze-debt'),
    steps: [
      tigrao('neutral', (c) => `Faltam ${122 - c.game.day} dias para o ano acabar, garoto.`),
      tigrao('happy', 'Eu estou tranquilo.', 'say'),
      tigrao('neutral', 'Estou tranquilo demais, na verdade. Você me dá nervoso.', 'whisper'),
      you('neutral', 'Eu sei contar também.'),
      tigrao('happy', 'Gostei de você. Que pena que vai perder.', 'shout'),
      tigrao('neutral', 'Brincadeira. Mais ou menos.', 'whisper'),
    ],
  },
  {
    id: 'xmas',
    chapter: 'Capítulo 4 · Dezembro',
    title: 'Noite de Natal',
    bg: 'street-night',
    when: (c) => c.game.day >= 114,
    steps: [
      nar('Luzinhas piscam no poste. O bairro inteiro cheira a peru e a pólvora de rojão adiantado.'),
      ze('happy', 'Feliz Natal, chefe! Trouxe panetone, o de fruta que você odeia!'),
      you('happy', 'Eu como!'),
      marta('happy', 'Eu trouxe a rabanada. Cuidado que escorre.', 'say'),
      say('dona-marta', 'happy', 'E olha só quem tá tocando lá no balcão!', 'shout', ),
      nar('No balcão, o radinho de ponteiro vermelho chia e então canta uma música antiga.'),
      marta('neutral', 'Faz dois anos que a casa não tem esse som...', 'whisper'),
      ze('happy', 'Isso é o que eu queria te ensinar, chefe. Não é o lucro. É isto.'),
      nar('Do lado de fora, alguém solta um rojão. A rua inteira comemora.'),
    ],
    effect: { reputation: 2 },
  },
  {
    id: 'y2k',
    chapter: 'Epílogo · Virada',
    title: 'A véspera do século',
    bg: 'street-night',
    when: (c) => c.game.day >= 121,
    steps: [
      nar('30 de dezembro de 1999. Na televisão, todo mundo fala do bug do milênio. Nas ruas, ninguém dorme.'),
      ze('neutral', 'Dizem que os computadores vão ficar doidos meia-noite. Eu acho que só as pessoas é que vão.'),
      you('neutral', 'E se der tudo errado, tio?'),
      ze('happy', 'Já deu errado antes. A gente vende rádio até a luz voltar.'),
      {
        choice: [
          pick('Seja o que for, valeu por tudo.', [
            ze('surprised', 'Eita... não me faz chorar na véspera.'),
            ze('happy', 'Valeu você, chefe. Valeu.'),
          ], { flag: 'y2k-thanks' }),
          pick('A gente vai conseguir.', [
            ze('happy', 'Essa é a atitude!', 'shout'),
          ], { flag: 'y2k-bold' }),
        ],
      },
      nar('Amanhã o ano acaba. Hoje, a garagem acende a luz mais um dia.'),
    ],
  },
]
