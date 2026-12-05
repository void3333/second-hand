import type { Choice, Deal, Effect, Face, Line, Scene, Step, StoryCtx } from './engine'

/**
 * ENCOUNTERS: the conversations you have with the residents at the counter and with customers.
 * Each one revolves around the deal on the table (what is being sold or bought), and the
 * choices change it: the price, who leaves, a gift, the police's attention, and scenes that come
 * back days later (follow-ups). Tones: causo (funny), vida real, tragédia, crime and coisa
 * estranha (psychological horror, slow and quiet).
 *
 * Writing kit:
 *  - {nome} the resident, {item} the thing on the table, {preco} its price, {tabela} table price.
 *  - {a|b|c} picks one variant per conversation (same day, same pick).
 *  - g(face, text) = the guest talks; me(...) = you; nar(...) = narrator.
 *  - opt(text, reply, { deal, effect, flag, schedule }) = a choice and its consequences.
 */
export type Tone = 'causo' | 'vida' | 'tragedia' | 'crime' | 'estranho'

export interface Encounter {
  readonly id: string
  readonly title: string
  readonly tone: Tone
  /** Who it can happen with: the seller at the counter, a customer, or both. */
  readonly with: 'seller' | 'buyer' | 'any'
  /** Resident roles allowed (cast roles, e.g. 'seller-shady'); absent = any. */
  readonly roles?: readonly string[]
  /** Plays at most once per game. */
  readonly once?: boolean
  readonly minDay?: number
  readonly when?: (c: StoryCtx) => boolean
  readonly steps: readonly Step[]
}

export const TONE_LABEL: Readonly<Record<Tone, string>> = {
  causo: 'Causo de balcão',
  vida: 'Vida real',
  tragedia: 'Coisas da vida',
  crime: 'Caso de polícia',
  estranho: 'Coisa estranha',
}

type Kind = Line['kind']
const g = (face: Face, text: string, kind?: Kind): Line => ({ who: 'guest', face, text, kind })
const me = (face: Face, text: string, kind?: Kind): Line => ({ who: 'player', face, text, kind })
const nar = (text: string): Line => ({ who: 'narrator', text })
interface OptExtra {
  readonly deal?: Deal
  readonly effect?: Effect
  readonly flag?: string
  readonly schedule?: { readonly scene: string; readonly inDays: number }
}
const opt = (text: string, reply: readonly Line[], extra: OptExtra = {}): Choice => ({ text, reply, ...extra })
const has = (flag: string) => (c: StoryCtx) => c.flags.has(flag)

const SELLERS_SHADY = ['seller-shady']
const SELLERS_POOR = ['seller-desperate']
const SELLERS_OK = ['seller-honest', 'trader']

export const ENCOUNTERS: readonly Encounter[] = [
  // ------------------------------------------------------------------ CAUSOS (engraçados)
  {
    id: 'pave',
    title: 'É pra ver ou pra comprar?',
    tone: 'causo',
    with: 'any',
    steps: [
      g('happy', '{Opa|Ô de casa|Fala, chefia}! Me diz uma coisa: esse {item} aqui... é pra ver ou pra comprar?'),
      me('neutral', 'É pra vender.'),
      g('happy', 'Então é PAVÊ! Pa-vê! Entendeu? Pra ver!', 'shout'),
      nar('{nome} ri sozinho por uns bons dez segundos. Bate na própria coxa.'),
      {
        choice: [
          opt('Rir junto (de pena).', [g('happy', 'Gostei de você! Gente que ri de piada ruim é gente boa de negócio.')], { deal: { ask: 0.9, max: 1.1 }, effect: { reputation: 1 } }),
          opt('"Essa é de 1983."', [g('angry', 'Piada boa não tem idade, rapaz. Agora o preço também não vai ter desconto.')], { deal: { ask: 1.08, max: 0.95 } }),
          opt('Contar uma pior.', [me('happy', 'Sabe por que o rádio foi ao médico? Tava com chiado no peito.'), g('surprised', '...', 'think'), g('happy', 'Que horror. Você venceu. Faço um precinho.')], { deal: { ask: 0.85, max: 1.15 }, effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'controles',
    title: 'O homem dos quarenta controles',
    tone: 'causo',
    with: 'seller',
    steps: [
      nar('{nome} chega com o {item} debaixo do braço e um saco de supermercado tilintando.'),
      g('neutral', 'Junto com o {item} eu trago de brinde isso aqui: quarenta controles remotos. Quarenta.'),
      me('surprised', 'De quê?'),
      g('happy', 'Ninguém sabe. Achei o controle de tudo nessa vida, menos da minha {mulher|sogra|vida financeira}.'),
      {
        choice: [
          opt('Levo o saco também (mais R$ 10).', [g('happy', 'Negócio fechado! Se algum abrir portão, não me conta.'), nar('No fundo do saco, enrolado num pano, tem uma coisa que não é controle.')], { effect: { money: -10, gift: 'common' } }),
          opt('Só o {item}, obrigado.', [g('neutral', 'Tá bom. Vou tentar na Tigrão. Lá eles aceitam até controle de garagem.')]),
          opt('"Você tá me zoando."', [g('angry', 'Zoando é o preço que você ia me oferecer. Pode pagar o que eu pedi.')], { deal: { ask: 1.1 } }),
        ],
      },
    ],
  },
  {
    id: 'trote',
    title: 'É da padaria?',
    tone: 'causo',
    with: 'any',
    steps: [
      nar('O telefone da garagem toca no meio da conversa com {nome}.'),
      me('neutral', 'Second Hand, bom dia.'),
      nar('Do outro lado: "{É da padaria? Tem pão de ontem? Então por que não vendeu ontem?|Aí tem rádio? Então desliga que eu quero dormir!|É do açougue? Tem pé de porco? Então anda de sapato!}" Risadinha de criança. Tu-tu-tu.'),
      g('happy', 'Hahaha! Isso fui eu em 1987, no orelhão da escola. A gente achava que era o auge da comédia.'),
      {
        choice: [
          opt('Dar risada.', [g('happy', 'Pelo menos o seu telefone funciona. Isso aqui também funciona, olha só o {item}.')], { deal: { ask: 0.95, max: 1.05 } }),
          opt('Ligar de volta e dar um susto no moleque.', [nar('Você liga de volta. Uma voz de senhora atende: "Quem é? Meu neto tá de castigo agora, obrigado." Sucesso.'), g('happy', 'Isso! Justiça!')], { effect: { reputation: 1 } }),
        ],
      },
    ],
  },
  {
    id: 'sogra',
    title: 'A TV da sogra',
    tone: 'causo',
    with: 'seller',
    roles: [...SELLERS_OK, ...SELLERS_POOR],
    once: true,
    steps: [
      g('neutral', 'Preciso vender esse {item} rápido. Bem rápido.'),
      me('neutral', 'Por quê a pressa?'),
      g('surprised', 'É da minha sogra. Ela foi pra Aparecida e volta {domingo|sábado|amanhã à noite}. Se ela ver isso em casa, me põe pra fora.', 'whisper'),
      g('neutral', 'Ela diz que o aparelho "puxa energia ruim". Eu digo que puxa é energia da tomada mesmo.'),
      {
        choice: [
          opt('Comprar bem barato (é ilegal ter pressa).', [g('happy', 'Leva! Leva logo! Ela não pode saber que foi pra cá!'), nar('Você tem um pressentimento de que ela vai saber.')], { deal: { ask: 0.65 }, schedule: { scene: 'fu-sogra', inDays: 3 } }),
          opt('Pagar o justo.', [g('happy', 'Você é um santo. Se ela aparecer, você nunca me viu.')], { schedule: { scene: 'fu-sogra', inDays: 3 } }),
          opt('Não quero briga com sogra alheia.', [g('worried', 'Ninguém quer. Esse é o problema.')], { deal: { leave: true } }),
        ],
      },
    ],
  },
  {
    id: 'y2k',
    title: 'À prova do bug do milênio',
    tone: 'causo',
    with: 'buyer',
    once: true,
    steps: [
      g('worried', 'Esse {item} aqui... ele sobrevive ao bug do milênio?'),
      me('neutral', 'Como assim?'),
      g('worried', 'Deu no jornal! Dia primeiro de janeiro os computadores vão achar que é 1900. Os aviões vão cair. O banco vai sumir com o meu dinheiro. Eu tô estocando {pilha|água|bolacha}.'),
      {
        choice: [
          opt('"Esse aqui é certificado anti-bug."', [g('happy', 'EU SABIA! Pago o que for!'), nar('Não existe certificado anti-bug. Você também não sabe o que vai acontecer em janeiro.')], { deal: { max: 1.35 }, flag: 'y2k-lie', schedule: { scene: 'fu-y2k', inDays: 5 } }),
          opt('"Isso nem tem relógio, senhor."', [g('neutral', 'Ah... então ele nem sabe que ano é. Isso é bom, né?'), me('happy', 'É ótimo.')], { effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'limoes',
    title: 'Troco por limão',
    tone: 'causo',
    with: 'seller',
    roles: ['trader', 'seller-honest'],
    steps: [
      g('happy', 'Olha, dinheiro eu não preciso. Eu troco esse {item} por limão.'),
      me('surprised', 'Limão?'),
      g('happy', 'Três dúzias. Eu tenho um pé no quintal que não para de dar. E esse {item} não para de ocupar espaço. Fecha o ciclo da vida!'),
      {
        choice: [
          opt('Pagar metade em dinheiro e prometer limões.', [g('happy', 'Dá pra fazer caipirinha com promessa? Dá. Fechado.')], { deal: { ask: 0.55 } }),
          opt('"Aqui é loja, não feira."', [g('neutral', 'Toda loja é feira de alguém, meu filho.')], { deal: { ask: 1.05 } }),
        ],
      },
    ],
  },
  {
    id: 'escondido',
    title: '"Se minha mulher perguntar..."',
    tone: 'causo',
    with: 'buyer',
    once: true,
    steps: [
      g('neutral', 'Vou levar o {item}. Mas faz um favor: se a minha esposa passar aqui e perguntar, foi vinte reais.'),
      me('neutral', 'E quanto foi?'),
      g('happy', 'O que você cobrar. Mas pra ela, vinte. Casamento é uma negociação contínua, rapaz.'),
      {
        choice: [
          opt('"Combinado. Vinte."', [g('happy', 'Homem de palavra! Vou até pagar um pouquinho a mais pelo silêncio.')], { deal: { max: 1.2 }, schedule: { scene: 'fu-esposa', inDays: 2 } }),
          opt('"Eu não minto pra cliente."', [g('worried', 'Nem pra cliente do cliente? Que mundo.')], { effect: { reputation: 1 } }),
        ],
      },
    ],
  },
  {
    id: 'aleluia',
    title: 'Aleluia em estéreo',
    tone: 'causo',
    with: 'buyer',
    steps: [
      g('happy', 'A paz! Eu quero o {item} para o culto. O irmão Valdir canta muito alto e o som velho não aguenta.'),
      g('neutral', 'Mas olha, é para a obra. A obra merece {um desconto|uma bênção no preço|um precinho de irmão}.'),
      {
        choice: [
          opt('Fazer preço de irmão.', [g('happy', 'Deus lhe pague! E vai pagar mesmo: vou falar da loja no culto de domingo.')], { deal: { max: 0.85 }, effect: { reputation: 4 } }),
          opt('"A obra paga a tabela."', [g('neutral', 'Tá certo. Até o céu tem tabela, eu imagino.')]),
        ],
      },
    ],
  },
  {
    id: 'grave',
    title: 'Grave que treme a rua',
    tone: 'causo',
    with: 'buyer',
    steps: [
      g('happy', 'Esse {item} aqui tem grave? Eu quero grave que faça o copo andar na mesa. O baile é sábado.'),
      {
        choice: [
          opt('"Esse treme até o fiscal."', [g('happy', 'É disso que eu tô falando! Embrulha!'), nar('Sábado à noite, o bairro inteiro vai lembrar da sua loja. Nem todos com carinho.')], { deal: { max: 1.2 }, effect: { heat: 3, reputation: 1 } }),
          opt('"Pega leve, o vizinho é idoso."', [g('neutral', 'Ele dança também, tá? Mas tá bom, mais baixinho.')], { effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'futuro',
    title: 'A TV que pega o futuro',
    tone: 'causo',
    with: 'seller',
    roles: ['trader', 'seller-honest', 'visitor'],
    once: true,
    minDay: 4,
    steps: [
      g('surprised', 'Esse {item} eu mexi por dentro. Agora ele pega o canal de amanhã.'),
      me('neutral', 'O canal de amanhã.'),
      g('happy', 'O jornal de amanhã, hoje. Eu já sei quem ganha o jogo de quarta. Mas ninguém acredita em mim.'),
      {
        choice: [
          opt('Comprar "por curiosidade".', [g('happy', 'Daqui a cinco dias você me agradece.')], { flag: 'tv-futuro', schedule: { scene: 'fu-futuro', inDays: 5 } }),
          opt('"Quem ganha quarta?"', [g('neutral', 'Isso é informação paga, meu amigo.')], { deal: { ask: 1.15 } }),
          opt('Recusar educadamente.', [g('angry', 'Amanhã você vai se arrepender. Eu sei. Eu vi.')], { deal: { leave: true } }),
        ],
      },
    ],
  },
  {
    id: 'figurinha',
    title: 'Pago em figurinha',
    tone: 'causo',
    with: 'buyer',
    steps: [
      g('happy', 'Moço, eu pago o {item} em figurinha. Tenho {três brilhantes|o goleiro que ninguém tem|o álbum quase completo}.'),
      me('neutral', 'Aqui é dinheiro, campeão.'),
      g('worried', 'Minha mãe deu dinheiro também. Mas figurinha vale mais, todo mundo sabe.'),
      {
        choice: [
          opt('Aceitar o dinheiro e ganhar a figurinha.', [g('happy', 'Você é o melhor lojista do mundo! Vou contar pra escola inteira.')], { deal: { max: 0.9 }, effect: { reputation: 3 } }),
          opt('Só dinheiro.', [g('neutral', 'Tá. Mas o goleiro não vai voltar.')]),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ VIDA REAL
  {
    id: 'casamento',
    title: 'A primeira TV do casal',
    tone: 'vida',
    with: 'buyer',
    once: true,
    steps: [
      nar('{nome} chega de mãos dadas com alguém que fica do lado de fora, encostado no poste, sorrindo.'),
      g('happy', 'A gente casa no sábado. É a primeira coisa da casa que não é emprestada.'),
      g('neutral', 'O {item} é pra sala. Ainda não tem sofá. Mas tem o {item}.'),
      {
        choice: [
          opt('Dar um desconto de presente de casamento.', [g('happy', 'Sério? Ai, você nem sabe... Vou trazer bolo. Juro que vou trazer bolo.')], { deal: { max: 0.8 }, effect: { reputation: 4 }, schedule: { scene: 'fu-casamento', inDays: 6 } }),
          opt('Desejar felicidades e cobrar normal.', [g('happy', 'Obrigado! Felicidade a gente parcela, o resto a gente paga.')]),
        ],
      },
    ],
  },
  {
    id: 'demitido',
    title: 'Quinze anos de fábrica',
    tone: 'vida',
    with: 'seller',
    roles: SELLERS_POOR,
    steps: [
      g('neutral', 'Quinze anos na fábrica de {parafuso|tecido|embalagem}. Mandaram meia fábrica embora na sexta.'),
      g('worried', 'Esse {item} é do meu filho. Ele não sabe que eu tô vendendo. Vou dizer que quebrou.'),
      {
        choice: [
          opt('Pagar um pouco mais do que ele pede.', [g('surprised', 'Mais? Por quê?'), me('neutral', 'Porque vale. E porque um dia o senhor volta aqui pra comprar outro.'), g('happy', 'Deus te ouça.')], { deal: { ask: 1.15 }, effect: { reputation: 3 }, schedule: { scene: 'fu-demitido', inDays: 7 } }),
          opt('Apertar o preço. Negócio é negócio.', [g('neutral', 'É. Negócio é negócio. Foi o que o gerente disse também.')], { deal: { ask: 0.7 }, flag: 'squeezed', effect: { reputation: -1 } }),
          opt('Indicar a oficina do Tio Zé, que precisa de ajudante.', [g('surprised', 'Precisa? Mesmo?'), nar('Você não sabe se precisa. Mas o Tio Zé nunca disse não pra ninguém.')], { effect: { reputation: 2 }, schedule: { scene: 'fu-demitido', inDays: 5 } }),
        ],
      },
    ],
  },
  {
    id: 'enchente',
    title: 'Tudo que a água deixou',
    tone: 'vida',
    with: 'seller',
    steps: [
      g('neutral', 'Isso aqui foi o que sobrou da enchente de {março|janeiro|noventa e sete}. Secou no varal.'),
      nar('O {item} tem uma linha de barro seco na altura exata em que a água parou.'),
      g('worried', 'Pode até funcionar. A gente não tem mais tomada pra testar. Nem casa.'),
      {
        choice: [
          opt('Comprar mesmo assim, pelo preço dele.', [g('happy', 'Obrigado. É o primeiro dinheiro que entra desde o dia da água.')], { effect: { reputation: 3 } }),
          opt('Comprar barato: é risco.', [g('neutral', 'Entendo. Tudo agora é risco.')], { deal: { ask: 0.6 } }),
          opt('Recusar.', [g('neutral', 'Tudo bem. Tem o ferro-velho.')], { deal: { leave: true } }),
        ],
      },
    ],
  },
  {
    id: 'moedinhas',
    title: 'Pago em moeda',
    tone: 'vida',
    with: 'buyer',
    steps: [
      nar('{nome} despeja na bancada um saquinho de moedas. Um cheiro de gaveta antiga sobe.'),
      g('neutral', 'Eu juntei o ano todo. Pode contar, tá certinho. Eu contei três vezes.'),
      {
        choice: [
          opt('Contar tudo, moeda por moeda, sem pressa.', [nar('Faltam {dez centavos|cinco centavos|nada}. Você finge que não viu.'), g('happy', 'Viu? Eu disse que tava certinho.')], { effect: { reputation: 3 } }),
          opt('"Tem nota não?"', [g('worried', 'Nota é coisa de quem tem, meu filho.')], { effect: { reputation: -1 } }),
        ],
      },
    ],
  },
  {
    id: 'metade',
    title: 'A metade que é dela',
    tone: 'vida',
    with: 'seller',
    once: true,
    steps: [
      g('neutral', 'Só tenho a metade do {item}. A outra metade ficou com ela. Separação, sabe como é.'),
      g('neutral', 'O juiz dividiu tudo. O cachorro, o som, a coleção de disco. Ela ficou com o lado esquerdo.'),
      me('surprised', 'Do som?'),
      g('angry', 'Do som, da cama, da vida. Eu fiquei com o direito. Que nem é o melhor lado.'),
      {
        choice: [
          opt('Comprar a metade. Vai que a outra aparece.', [g('neutral', 'Se ela aparecer, não fala de mim. Ou fala. Sei lá.')], { deal: { ask: 0.6 }, schedule: { scene: 'fu-metade', inDays: 4 } }),
          opt('"Metade não vende."', [g('neutral', 'Nem metade de gente, pelo visto.')], { deal: { leave: true } }),
        ],
      },
    ],
  },
  {
    id: 'golpe-carro',
    title: '"A senhora ganhou um carro!"',
    tone: 'vida',
    with: 'buyer',
    steps: [
      g('happy', 'Vou levar o {item}, que hoje eu tô rica! Me ligaram dizendo que eu ganhei um carro no sorteio da rádio!'),
      g('neutral', 'Só preciso depositar a taxa da documentação até as cinco. Coisa pouca.'),
      {
        choice: [
          opt('Avisar que é golpe.', [g('surprised', 'Golpe? Mas o moço foi tão educado...'), me('neutral', 'Golpista é sempre educado.'), g('worried', 'Meu Deus. Eu ia tirar da poupança.'), nar('Ela compra o {item} assim mesmo. E sai prometendo contar pra todo mundo da rua quem salvou a poupança dela.')], { effect: { reputation: 4 }, schedule: { scene: 'fu-golpe', inDays: 3 } }),
          opt('Não se meter.', [g('happy', 'Semana que vem eu volto de carro!'), nar('Ela não volta de carro.')]),
        ],
      },
    ],
  },
  {
    id: 'sozinho',
    title: 'Só pra conversar',
    tone: 'vida',
    with: 'any',
    steps: [
      g('neutral', 'Eu nem vou comprar nada hoje. Desde que a {Neusa|Cida|Odete} se foi, a casa ficou muito quieta.'),
      g('neutral', 'Aqui tem barulho de rádio, de gente pechinchando. Me lembra de quando a casa tinha barulho.'),
      {
        choice: [
          opt('Puxar um banquinho e ouvir.', [nar('Ele fala do casamento, de um Fusca azul, de uma viagem a Santos. Vinte minutos passam e você não sente.'), g('happy', 'Obrigado. Amanhã eu compro alguma coisa, prometo.')], { deal: { max: 1.15, ask: 0.9 }, effect: { reputation: 3 } }),
          opt('"Hoje tá corrido, seu..."', [g('neutral', 'Tá certo. Tá todo mundo correndo.')]),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ TRAGÉDIAS
  {
    id: 'filho',
    title: 'O videogame do Rafael',
    tone: 'tragedia',
    with: 'seller',
    once: true,
    minDay: 3,
    steps: [
      nar('{nome} segura o {item} com as duas mãos, como se fosse quebrar.'),
      g('neutral', 'Era do meu filho. O Rafael. Ele tinha {catorze|dezesseis|dezenove} anos.'),
      g('neutral', 'Faz um ano em {agosto|julho|setembro}. O quarto tá igual. Eu não consigo mais entrar e ver isso ligado na tomada.'),
      {
        choice: [
          opt('Pagar o que ela pede e ouvir sobre ele.', [g('neutral', 'Ele zerou tudo. Ficava acordado até as três. Eu brigava.'), g('happy', 'Hoje eu daria tudo pra brigar de novo.')], { effect: { reputation: 4 } }),
          opt('Pagar mais do que ela pede.', [g('surprised', 'Não precisa...'), me('neutral', 'Precisa sim.'), g('happy', 'Ele ia gostar de você. Ele gostava de quem cuida das coisas.')], { deal: { ask: 1.3 }, effect: { reputation: 6 }, schedule: { scene: 'fu-filho', inDays: 9 } }),
          opt('"Não compro isso. Guarda com a senhora."', [g('neutral', 'Talvez você tenha razão. Talvez ainda não seja a hora.')], { deal: { leave: true }, effect: { reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'remedio',
    title: 'A farmácia fecha às seis',
    tone: 'tragedia',
    with: 'seller',
    roles: SELLERS_POOR,
    steps: [
      g('worried', 'Moço, é rápido: o remédio da minha {mãe|filha|esposa} custa {preco} e a farmácia fecha às seis.'),
      g('worried', 'O {item} vale mais, eu sei. Mas eu preciso exatamente disso. Agora.'),
      {
        choice: [
          opt('Pagar o que ele pede, sem pechinchar.', [g('happy', 'Deus te pague. Eu corro!'), nar('Ele sai correndo sem fechar a porta. O sino balança muito tempo.')], { effect: { reputation: 3 } }),
          opt('Pechinchar. Todo mundo tem um motivo.', [g('angry', 'Tá. Tá bom. Só me dá o dinheiro.')], { deal: { ask: 0.75 }, effect: { reputation: -2 } }),
        ],
      },
    ],
  },
  {
    id: 'despejo',
    title: 'Tudo tem que sair até sexta',
    tone: 'tragedia',
    with: 'seller',
    steps: [
      g('neutral', 'O dono da casa deu até sexta. Tudo que não couber na Kombi do meu cunhado tem que sair.'),
      g('neutral', 'Esse {item}, uma caixa de fios, um ventilador sem hélice. Leva tudo junto pelo preço do {item}?'),
      {
        choice: [
          opt('Levar o lote todo (mais R$ 40).', [g('happy', 'Uma coisa a menos pra carregar. E um dinheiro a mais pra gasolina.'), nar('Na caixa de fios tem um aparelho embrulhado em jornal de 1994.')], { effect: { money: -40, gift: 'uncommon' } }),
          opt('Só o {item}.', [g('neutral', 'Tá. O resto vai pra calçada mesmo.')]),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ CRIME
  {
    id: 'caminhao',
    title: 'Caiu do caminhão',
    tone: 'crime',
    with: 'seller',
    roles: SELLERS_SHADY,
    steps: [
      g('neutral', 'Tenho mais dez desse {item} na Kombi. Novinhos. Caíram do caminhão.'),
      me('neutral', 'Caíram.'),
      g('happy', 'Caíram. Lei da gravidade. Eu só ajudei a gravidade a encontrar um comprador.'),
      {
        choice: [
          opt('Comprar sem perguntar nada.', [g('happy', 'Gostei. Gente que não pergunta vive mais.'), nar('Você sente o olhar de alguém do outro lado da rua.')], { deal: { ask: 0.5 }, effect: { heat: 8 }, flag: 'fence-friend', schedule: { scene: 'fu-caminhao', inDays: 3 } }),
          opt('"Aqui não, irmão."', [g('angry', 'Tá bom, santinho. A Tigrão compra.')], { deal: { leave: true }, effect: { reputation: 2 } }),
          opt('Ligar para a polícia na frente dele.', [g('angry', 'Tá maluco?!', 'shout'), nar('{nome} some antes do segundo toque. Ficou só o cheiro de cigarro.')], { deal: { leave: true }, effect: { heat: -6, reputation: 3 }, schedule: { scene: 'fu-denuncia', inDays: 4 } }),
        ],
      },
    ],
  },
  {
    id: 'cheque',
    title: 'Cheque de outra praça',
    tone: 'crime',
    with: 'buyer',
    steps: [
      g('happy', 'Levo o {item} e pago com cheque. É de {Goiânia|Recife|Curitiba}, mas é bom. Pré-datado pra dia 15.'),
      {
        choice: [
          opt('Aceitar o cheque (ele paga bem mais).', [g('happy', 'Fechado! Assina aqui, ó... digo, eu assino.')], { deal: { max: 1.4 }, schedule: { scene: 'fu-cheque', inDays: 2 } }),
          opt('"Só dinheiro."', [g('neutral', 'Que falta de confiança no sistema bancário nacional.')], { deal: { max: 0.95 } }),
        ],
      },
    ],
  },
  {
    id: 'nota50',
    title: 'A nota de cinquenta',
    tone: 'crime',
    with: 'buyer',
    steps: [
      nar('{nome} paga com uma nota de cinquenta novinha. Novinha demais. A tinta sai um pouco no seu dedo.'),
      {
        choice: [
          opt('Passar a caneta de teste na frente dele.', [g('angry', 'Tá me chamando de quê?'), nar('A caneta risca preto. É falsa. {nome} pega a nota de volta e paga com duas de vinte e uma de dez, resmungando.')], { effect: { reputation: 1 } }),
          opt('Aceitar. Não quero confusão.', [nar('Você guarda a nota. Mais tarde, o banco não aceita.')], { effect: { money: -50 } }),
        ],
      },
    ],
  },
  {
    id: 'protecao',
    title: '"O Jacaré mandou lembrança"',
    tone: 'crime',
    with: 'any',
    once: true,
    minDay: 6,
    steps: [
      g('neutral', 'Bonita a loja. Seria uma pena se pegasse fogo. Garagem pega fogo fácil, né? Muito fio.'),
      g('happy', 'O Jacaré cuida da rua. Por cinquenta por semana, nada acontece. É um seguro.'),
      {
        choice: [
          opt('Pagar os R$ 50.', [g('happy', 'Viu? Negócio entre amigos.'), nar('Você sabe que vai ter semana que vem. E a outra.')], { effect: { money: -50 }, flag: 'paid-jacare' }),
          opt('Mandar embora.', [g('angry', 'Tá bom. Vamos ver.'), nar('Ele sai devagar, olhando o teto. Contando os fios.')], { schedule: { scene: 'fu-jacare', inDays: 3 } }),
          opt('"O Fiscal Moura vai adorar saber disso."', [g('surprised', 'Moura? Aquele do caderninho?'), nar('{nome} some. O nome do Moura ainda assusta mais que o do Jacaré.')], { effect: { heat: 4, reputation: 2 } }),
        ],
      },
    ],
  },
  {
    id: 'paisana',
    title: 'O cliente que pergunta demais',
    tone: 'crime',
    with: 'buyer',
    minDay: 5,
    steps: [
      g('neutral', 'Bonito esse {item}. Vem com nota? Você sabe de onde veio? Quem te vendeu?'),
      nar('Ele não olha o {item}. Olha as prateleiras. Conta as coisas com o dedo.'),
      {
        choice: [
          opt('Responder tudo, com as notas na mão.', [g('happy', 'Muito bem. Muito bem. Bom dia.'), nar('Na porta, ele guarda um caderninho no bolso de trás. É polícia à paisana.')], { effect: { heat: -8 } }),
          opt('"Por que tanta pergunta?"', [g('neutral', 'Curiosidade. Só curiosidade.'), nar('Ele vai embora sem comprar. Você tem a sensação de que vai voltar com amigos.')], { deal: { leave: true }, effect: { heat: 5 } }),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ COISA ESTRANHA (terror psicológico)
  {
    id: 'radio333',
    title: 'O homem das 3:33',
    tone: 'estranho',
    with: 'seller',
    once: true,
    minDay: 3,
    steps: [
      nar('O relógio da garagem marca 3:33 da tarde quando {nome} entra. Você não ouviu o sino.'),
      g('neutral', 'Eu vim devolver.'),
      me('neutral', 'Devolver o quê? O senhor nunca comprou nada aqui.'),
      g('neutral', 'Ainda não. Mas vai. Esse {item} é seu. Sempre foi.'),
      nar('O {item} está morno, como se tivesse ficado ligado a noite inteira.'),
      {
        choice: [
          opt('Comprar. Quase de graça.', [g('happy', 'Viu? Agora tá certo. Agora tá na ordem.'), nar('Ele sai. O sino toca duas vezes, mas a porta só abriu uma.')], { deal: { ask: 0.3 }, flag: 'radio333', schedule: { scene: 'eerie-2', inDays: 3 } }),
          opt('"Não, obrigado."', [g('neutral', 'Tudo bem. Ele volta sozinho.'), nar('Você olha para a porta. Quando olha de novo, ele já não está mais ali.')], { deal: { leave: true }, schedule: { scene: 'eerie-2', inDays: 4 } }),
        ],
      },
    ],
  },
  {
    id: 'fita',
    title: 'A fita com o seu nome',
    tone: 'estranho',
    with: 'seller',
    once: true,
    minDay: 5,
    steps: [
      g('neutral', 'Junto com o {item} veio essa fita. Está escrito o nome da sua loja. Com a sua letra.'),
      nar('É a sua letra. Você nunca escreveu nesta fita.'),
      {
        choice: [
          opt('Ficar com a fita e assistir à noite.', [g('neutral', 'Assiste sozinho. Ela não gosta de plateia.')], { flag: 'fita', schedule: { scene: 'fu-fita', inDays: 1 } }),
          opt('Jogar a fita no lixo na frente dele.', [g('happy', 'Pode jogar. Ela já foi gravada.'), nar('À noite, a fita está de novo em cima do balcão.')], { effect: { reputation: 0 } }),
        ],
      },
    ],
  },
  {
    id: 'palhaco',
    title: 'O boneco do palhaço da TV',
    tone: 'estranho',
    with: 'seller',
    steps: [
      g('worried', 'Junto com o {item} tem esse boneco. Era de um programa infantil dos anos 80. Minha filha não dorme com ele no quarto.'),
      g('worried', 'Dizem que tinha uma faca dentro. Lenda, né? {Lenda.|Eu acho.|Deve ser.}'),
      {
        choice: [
          opt('Abrir o boneco ali mesmo.', [nar('Você abre a costura das costas. Dentro: espuma amarela, uma nota de dez enrolada e um bilhete escrito "obrigado por me tirar daqui".'), g('surprised', 'Eu não coloquei isso aí.')], { effect: { money: 10 } }),
          opt('Ficar com o boneco fechado. Colecionador paga bem.', [nar('Na prateleira, o boneco está virado para a parede. Você não virou.')], { effect: { gift: 'uncommon', heat: 0 } }),
          opt('Não quero o boneco.', [g('neutral', 'Ninguém quer. Por isso ele sempre volta.')]),
        ],
      },
    ],
  },
  {
    id: 'mesma-cliente',
    title: 'Ela de novo',
    tone: 'estranho',
    with: 'buyer',
    once: true,
    minDay: 4,
    steps: [
      g('happy', 'Bom dia! É a primeira vez que eu venho aqui. Que loja bonita!'),
      nar('Ela disse a mesma frase ontem. E anteontem. Com a mesma roupa. A mesma bolsa. O mesmo arranhão no dedo.'),
      g('happy', 'Vou levar o {item}. Ele parece familiar, né?'),
      {
        choice: [
          opt('"A senhora veio ontem."', [g('neutral', 'Ontem?', 'think'), g('neutral', 'Não existe ontem pra mim, querido. Só hoje. Sempre hoje.'), nar('Ela paga com moedas de 1999. Todas com o ano de amanhã.')], { deal: { max: 1.25 } }),
          opt('Vender e não pensar nisso.', [g('happy', 'Até amanhã! Digo... prazer!')]),
        ],
      },
    ],
  },
  {
    id: 'vizinho',
    title: 'O homem do outro lado da rua',
    tone: 'estranho',
    with: 'any',
    once: true,
    minDay: 7,
    steps: [
      g('worried', 'Você já reparou no homem parado do outro lado da rua?'),
      g('worried', 'Ele tá ali desde de manhã. Não olha pra loja. Mas sempre que alguém sai daqui, ele anota alguma coisa.'),
      nar('Você olha pela vitrine. Não tem ninguém. Só um caderninho em cima do muro.'),
      {
        choice: [
          opt('Atravessar e pegar o caderninho.', [nar('Cada página tem uma data. Cada data, uma lista com os nomes dos seus clientes. A última página está em branco, com a data de amanhã.')], { flag: 'caderno', effect: { heat: 2 } }),
          opt('"Deve ser pesquisa do IBGE."', [g('neutral', 'IBGE de madrugada?')]),
        ],
      },
    ],
  },
  {
    id: 'telefone3h',
    title: 'O telefone que liga sozinho',
    tone: 'estranho',
    with: 'buyer',
    steps: [
      g('neutral', 'Eu quero um aparelho que não toque às três da manhã.'),
      me('neutral', 'Qualquer um não toca, se ninguém ligar.'),
      g('worried', 'O meu toca. Toda noite. Eu atendo e é a minha voz do outro lado, pedindo pra eu não atender.'),
      {
        choice: [
          opt('Vender o {item} e "desligar a campainha" de brinde.', [g('happy', 'Isso! Silêncio! É só isso que eu quero.')], { deal: { max: 1.1 } }),
          opt('"Já pensou em atender e ouvir até o fim?"', [g('neutral', '...', 'think'), g('neutral', 'Ninguém nunca me perguntou isso.'), nar('{nome} vai embora sem comprar, olhando o relógio.')], { deal: { leave: true } }),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ RIVAL
  {
    id: 'espiao',
    title: 'Pesquisa de preço',
    tone: 'crime',
    with: 'buyer',
    minDay: 8,
    steps: [
      g('neutral', 'Quanto é esse {item}? E aquele? E o da vitrine? Anota aí... digo, só curiosidade.'),
      nar('No bolso da camisa de {nome} dá para ver um crachá com uma onça desenhada: Tigrão Eletro.'),
      {
        choice: [
          opt('Dar preços inventados, bem baixos.', [g('happy', 'Ótimo! Ótimo...'), nar('Amanhã a Tigrão vai baixar o preço errado. Hahaha.')], { deal: { leave: true }, flag: 'tigrao-fooled', effect: { reputation: 1 } }),
          opt('"Fala pro Tigrão vir pessoalmente."', [g('surprised', 'Como você sabe?!'), nar('Ele sai tropeçando no capacho.')], { deal: { leave: true }, effect: { reputation: 2 } }),
        ],
      },
    ],
  },
]

/**
 * FOLLOW-UPS: scenes that come back days later because of a choice (Choice.schedule).
 * 'guest' here is the same resident who started it.
 */
const due = (id: string) => (c: StoryCtx) => (c.due?.[id] ?? Number.POSITIVE_INFINITY) <= c.game.day

const followUp = (id: string, title: string, tone: Tone, steps: readonly Step[]): Scene => ({
  id,
  chapter: TONE_LABEL[tone],
  title,
  when: due(id),
  steps,
})

export const FOLLOWUPS: readonly Scene[] = [
  followUp('fu-sogra', 'A sogra voltou de Aparecida', 'causo', [
    nar('Uma senhora de terço na mão entra na loja como quem entra numa delegacia.'),
    nar('"Onde está o aparelho do meu genro? O meu aparelho. Eu sei que está aqui. A santa me mostrou."'),
    {
      choice: [
        opt('Devolver o dinheiro dela (R$ 40) e fazer as pazes.', [nar('Ela aceita, benze a loja três vezes e sai dizendo que você "tem cara de quem vai longe".')], { effect: { money: -40, reputation: 3 } }),
        opt('"A senhora tá enganada."', [nar('Ela te olha por cima dos óculos por um minuto inteiro. Depois diz: "Vou rezar por você." Soa como ameaça.')], { effect: { reputation: -2 } }),
      ],
    },
  ]),
  followUp('fu-y2k', 'O certificado anti-bug', 'causo', [
    g('angry', 'Contei pra minha cunhada que o {item} é anti-bug. Ela riu de mim na frente da família inteira!', 'shout'),
    {
      choice: [
        opt('Confessar e devolver um pouco (R$ 30).', [g('neutral', 'Pelo menos você é honesto agora. Antes tarde.')], { effect: { money: -30, reputation: 2 } }),
        opt('"Em janeiro a gente vê quem ri."', [g('happy', 'É isso! Em janeiro eu rio por último!')], { effect: { reputation: -1 } }),
      ],
    },
  ]),
  followUp('fu-casamento', 'O bolo prometido', 'vida', [
    nar('{nome} entra equilibrando uma travessa coberta com pano de prato.'),
    g('happy', 'Eu disse que ia trazer bolo! E contei pra família inteira onde a gente comprou a TV. Minha tia quer uma também!'),
  ]),
  followUp('fu-demitido', 'Carteira assinada', 'vida', [
    g('happy', 'Lembra de mim? Arrumei serviço! E a primeira coisa que eu fiz foi vir aqui.'),
    g('happy', 'Trouxe uma coisa que tava encostada na casa da minha mãe. É sua. Não aceito não.'),
  ]),
  followUp('fu-metade', 'A outra metade', 'vida', [
    nar('Uma mulher entra com a outra metade do aparelho debaixo do braço.'),
    nar('"Ele vendeu a parte dele aqui, né? Eu sabia. Ele nunca soube ficar com nada inteiro. Fica com a minha também. De graça. Quero ver ele passar aqui e ver o som inteiro sem ele."'),
  ]),
  followUp('fu-golpe', 'A rua inteira sabe', 'vida', [
    g('happy', 'Contei pra rua inteira que você salvou a minha poupança! Olha, trouxe a minha vizinha, o filho dela e o cunhado.'),
    nar('Três pessoas entram atrás dela, olhando as prateleiras com interesse.'),
  ]),
  followUp('fu-filho', 'Uma carta', 'tragedia', [
    nar('{nome} volta. Está mais leve, de algum jeito.'),
    g('neutral', 'Achei isso no fundo do armário dele. Uma carta. Escrita aos doze anos, endereçada "pra quem cuidar das minhas coisas depois".'),
    g('happy', 'Ele pedia pra cuidar bem. E pedia pra quem cuidasse ficar com isto aqui também.'),
  ]),
  followUp('fu-caminhao', 'A viatura na porta', 'crime', [
    nar('Uma viatura para na porta. Dois policiais descem devagar.'),
    nar('"Recebemos denúncia de carga roubada sendo vendida no bairro. O senhor comprou alguma coisa de uma Kombi branca?"'),
    {
      choice: [
        opt('Mentir com cara de paisagem.', [nar('Eles se olham. Anotam alguma coisa. "A gente volta." Eles sempre voltam.')], { effect: { heat: 12 } }),
        opt('Contar a verdade e entregar a nota (se tiver).', [nar('Eles levam o depoimento e uma advertência. Você paga uma multa, mas dorme melhor.')], { effect: { money: -80, heat: -10, reputation: 2 } }),
      ],
    },
  ]),
  followUp('fu-denuncia', 'Pedra na vitrine', 'crime', [
    nar('De manhã, a vitrine amanhece trincada. Uma pedra no chão, enrolada num papel: "X9".'),
    nar('O vidraceiro cobra R$ 30. A vizinha da frente te traz um café e diz baixinho: "Fez certo."'),
  ]),
  followUp('fu-cheque', 'O cheque voltou', 'crime', [
    nar('O banco liga: o cheque de {nome} voltou. Sem fundos. A conta foi encerrada em 1997.'),
    nar('Pelo menos agora você tem um autógrafo bonito.'),
  ]),
  followUp('fu-jacare', 'Fios cortados', 'crime', [
    nar('Você chega de manhã e a luz da garagem não acende. Alguém cortou os fios do poste durante a noite.'),
    nar('O eletricista cobra R$ 60 e diz: "Isso aqui não foi rato, não. Rato não usa alicate."'),
  ]),
  followUp('eerie-2', 'Ele voltou', 'estranho', [
    nar('3:33 da tarde. O sino não toca. {nome} está parado na frente do balcão.'),
    g('neutral', 'Você ainda não entendeu. Tudo aqui é devolvido. As coisas não são vendidas, só mudam de mão até voltar pra quem é.'),
    nar('Ele coloca sobre o balcão um rádio idêntico ao primeiro. Desta vez, ligado. Tocando uma estação que só tem a sua respiração.', ),
    {
      choice: [
        opt('Desligar o rádio.', [nar('O botão não gira. O som para sozinho quando você tira a mão. {nome} já não está ali. O rádio, sim.')], { effect: { gift: 'rare' }, flag: 'eerie-kept' }),
        opt('Perguntar quem ele é.', [g('neutral', 'Eu sou quem vende pra você. Você é quem vende pra mim. A loja é só o meio.'), nar('Ele sai. Na calçada, ninguém viu ninguém sair.')], { effect: { reputation: -1 } }),
      ],
    },
  ]),
  followUp('fu-fita', 'O que tinha na fita', 'estranho', [
    nar('Meia-noite. Você coloca a fita no videocassete da loja.'),
    nar('A imagem mostra a garagem. Esta garagem. De um ângulo do teto. Você, de costas, colocando uma fita num videocassete.'),
    nar('Você se vira para o teto. Não tem nada lá. Na tela, a sua versão também se vira para o teto.'),
    {
      choice: [
        opt('Tirar a fita e quebrar.', [nar('Dentro da caixa da fita não há fita. Só um papel: "a próxima é ao vivo".')], { effect: { heat: 2 } }),
        opt('Continuar assistindo.', [nar('Na tela, a garagem amanhece. Clientes entram. Compram. Muitos. Você vê o dia de amanhã inteiro. Lucro. A fita acaba com você olhando para a câmera e dizendo "valeu a pena".')], { effect: { money: 120, reputation: -2 }, flag: 'watched-tape' }),
      ],
    },
  ]),
  followUp('fu-futuro', 'O jornal de amanhã', 'causo', [
    nar('A TV que "pega o futuro" liga sozinha. Passa o jornal da noite.'),
    nar('O apresentador diz o resultado do jogo de quarta. Na quarta, o placar é exatamente aquele.'),
    nar('Você ganha o bolão da rua. Não conta para ninguém de onde veio o palpite.'),
  ]),
  followUp('fu-esposa', 'Vinte reais', 'causo', [
    nar('Uma senhora entra com as mãos na cintura.'),
    nar('"O meu marido comprou um aparelho aqui. Ele disse que foi vinte reais. Foi vinte reais?"'),
    {
      choice: [
        opt('"Foi vinte, senhora."', [nar('Ela estreita os olhos. "Então eu quero dois." Ela leva a nota fiscal e uma má impressão.')], { effect: { reputation: -1, money: 15 } }),
        opt('Contar a verdade.', [nar('"EU SABIA!" Ela sai pisando forte. Do lado de fora, ouve-se um nome sendo gritado. Depois, um "obrigada, moço" lá de longe.')], { effect: { reputation: 3 } }),
      ],
    },
  ]),
]

/** Effects that close a follow-up on their own (no choice): gifts, money, people. */
export const FOLLOWUP_EFFECTS: Readonly<Record<string, Effect>> = {
  'fu-casamento': { reputation: 3, gift: 'common' },
  'fu-demitido': { reputation: 2, gift: 'uncommon' },
  'fu-metade': { gift: 'uncommon' },
  'fu-golpe': { reputation: 4, money: 30 },
  'fu-filho': { reputation: 4, gift: 'rare' },
  'fu-denuncia': { money: -30, reputation: 3 },
  'fu-cheque': { money: -70 },
  'fu-jacare': { money: -60, heat: 3 },
  'fu-futuro': { money: 80 },
}

/** Encounters as playable scenes (id "enc:<id>"). */
export const ENCOUNTER_SCENES: readonly Scene[] = ENCOUNTERS.map((e) => ({
  id: `enc:${e.id}`,
  chapter: `${TONE_LABEL[e.tone]} · {nome}`,
  title: e.title,
  when: () => true,
  steps: e.steps,
}))

export const FOLLOWUP_SCENES: readonly Scene[] = FOLLOWUPS.map((s) => (FOLLOWUP_EFFECTS[s.id] ? { ...s, effect: FOLLOWUP_EFFECTS[s.id] } : s))

/** Encounters possible with this resident now, least played first. */
export function encountersFor(
  side: 'seller' | 'buyer',
  role: string,
  ctx: StoryCtx,
  played: Readonly<Record<string, number>>,
): readonly Encounter[] {
  const ok = ENCOUNTERS.filter(
    (e) =>
      (e.with === 'any' || e.with === side) &&
      (!e.roles || e.roles.includes(role)) &&
      (e.minDay ?? 1) <= ctx.game.day &&
      (!e.once || !played[e.id]) &&
      (!e.when || e.when(ctx)),
  )
  const least = Math.min(...ok.map((e) => played[e.id] ?? 0))
  return ok.filter((e) => (played[e.id] ?? 0) === least)
}

export const _internal = { has }
