import { seededRandom } from './random'

export type ChatterSpeaker = 'cliente' | 'vendedor'
export type ChatterPersona = keyof typeof personas
export type ChatterMood = keyof typeof moods
export type ChatterSituation = keyof typeof situations

export interface ChatterContext {
  readonly speaker: ChatterSpeaker
  readonly persona: ChatterPersona
  readonly mood: ChatterMood
  readonly situation: ChatterSituation
  /** Pass the traits of the on-screen resident selected from CAST_WITH_ART. */
  readonly traits?: readonly string[]
}

const situations = {
  "chegando": [
    [
      "Bom dia, dá para dar uma olhada?",
      "Licença, ainda atende?",
      "Opa, a vitrine me trouxe para dentro."
    ],
    [
      "Trouxe uma coisa para mostrar no balcão.",
      "Tenho um aparelho na sacola, dá para avaliar?",
      "Cheguei da feira com um negócio na mão."
    ]
  ],
  "esperando": [
    [
      "Posso continuar olhando daqui.",
      "Guardo meu lugar perto do balcão.",
      "Enquanto isso, vejo o que chegou."
    ],
    [
      "Deixo a caixa aqui enquanto espero.",
      "Posso separar o aparelho enquanto isso.",
      "Fico de olho na sacola até chegar a vez."
    ]
  ],
  "impaciente": [
    [
      "Minha vez demora muito?",
      "O ônibus logo passa de novo.",
      "Dá para fechar antes da fila crescer?"
    ],
    [
      "Já posso abrir a caixa para você?",
      "Meu almoço já está quase no fim.",
      "Dá para avaliar antes de eu sair?"
    ]
  ],
  "indoEmboraBravo": [
    [
      "Vou ver se acho na outra rua.",
      "Pode tirar da reserva. Já deu.",
      "Fica no balcão. Eu vou embora."
    ],
    [
      "Põe de volta na sacola. Vou levar embora.",
      "Deixa o aparelho comigo. Já deu de esperar.",
      "Eu trouxe para vender, mas vou sair com ele."
    ]
  ],
  "comprandoFeliz": [
    [
      "Pode embrulhar, eu levo.",
      "Fecha a compra. Já sei onde vou pôr.",
      "Pode separar o troco, ficou ótimo."
    ],
    [
      "Fechado, o aparelho fica com você.",
      "Pode guardar a caixa. Negócio fechado.",
      "Recebi certinho. Foi bom negociar."
    ]
  ],
  "pechinchando": [
    [
      "Se baixar um pouco, pago agora.",
      "Que tal fechar no meio do caminho?",
      "Dá para mudar a pedida antes de eu levar?"
    ],
    [
      "Se subir um pouco, deixo aqui agora.",
      "Por esse preço aperta. Tem como melhorar?",
      "Dá para ajustar a oferta antes de eu abrir a caixa?"
    ]
  ],
  "achouCaro": [
    [
      "Isso já passou do que trouxe.",
      "Por esse preço, vou ter de pensar.",
      "A etiqueta ficou bem acima da minha conta."
    ],
    [
      "Com esse desconto, o valor do aparelho despenca.",
      "Descontar tudo isso do meu preço fica difícil.",
      "Esse reparo todo sai mais caro do que imaginei."
    ]
  ],
  "achouBarato": [
    [
      "Por esse preço até sobra para a passagem.",
      "A etiqueta baixou? Eu tinha contado mais.",
      "Achei que ia precisar tirar mais do bolso."
    ],
    [
      "Seu valor de revenda ficou abaixo do que imaginei.",
      "Se consegue vender por esse valor, retiro a pedida.",
      "O conserto ficou bem mais em conta do que pensei."
    ]
  ]
} as const

const personas = {
  "pechinchador": [
    [
      "Se fechar redondo, ajuda.",
      "Eu gosto de fazer a conta no dedo."
    ],
    [
      "Só me diz quanto dá de troco.",
      "Cem centavos ainda fazem um real."
    ]
  ],
  "colecionador": [
    [
      "Tenho prateleira para esse tipo de coisa.",
      "Guardo até o papel da caixa."
    ],
    [
      "Guardei o manual no saquinho.",
      "Quem gosta do modelo repara até no parafuso."
    ]
  ],
  "apressado": [
    [
      "Ainda preciso pegar o ônibus.",
      "Tenho de voltar antes do fim do almoço."
    ],
    [
      "A perua está parada lá fora.",
      "Passei aqui no caminho do serviço."
    ]
  ],
  "honesto": [
    [
      "Prefiro saber como foi usado.",
      "Com recibo, todo mundo fica tranquilo."
    ],
    [
      "Se tiver marca, eu mostro onde foi.",
      "O que eu sei do aparelho está no papel."
    ]
  ],
  "apertado": [
    [
      "O dinheiro da feira já está separado.",
      "Tenho de fechar a semana com o que trouxe."
    ],
    [
      "A conta de luz ficou para sexta.",
      "Esse dinheiro já tem endereço."
    ]
  ],
  "esquisito": [
    [
      "Todo botão tem seu dia de sorte.",
      "Acordei sonhando com um aparelho desses."
    ],
    [
      "Guardei a caixa virada para a janela.",
      "Ele tem um barulho que parece de elevador."
    ]
  ]
} as const

const moods = {
  "calmo": [
    "Veja com calma.",
    "Tudo tem sua hora.",
    "Fica à vontade.",
    "Pois bem."
  ],
  "animado": [
    "Hoje eu acordei de bom humor.",
    "Essa até me deu assunto.",
    "Olha só.",
    "Pois é, deu o que falar."
  ],
  "nervoso": [
    "Eu tenho pouca paciência hoje.",
    "Olha, já estou fazendo esforço.",
    "Eu preciso decidir logo.",
    "A rua me cansou hoje."
  ],
  "desconfiado": [
    "Eu confiro duas vezes.",
    "Vale olhar com cuidado.",
    "Tem detalhe que passa batido.",
    "Vou guardar essa conversa."
  ]
} as const

const traitLines: Readonly<Partial<Record<string, string>>> = {
  "brincalhão": "Daqui a pouco o troco pede troco.",
  "sentimental": "Eu guardo lembrança até no papel da caixa.",
  "competitivo": "No meu caderno sempre tem um recorde para bater.",
  "esperto": "Fiz a conta antes de entrar.",
  "fofoqueiro": "Disso a rua fica sabendo antes do almoço.",
  "generoso": "Se faltar papel para embrulhar, eu arrumo.",
  "ansioso": "Já contei três vezes a demora.",
  "desconfiado": "Gosto de ouvir as duas versões da história.",
  "religioso": "Hoje eu saí cedo da paróquia.",
  "vaidoso": "De uma caixa bem feita eu lembro.",
  "metódico": "Eu anoto item, valor e data em colunas.",
  "tímido": "Posso falar baixinho mesmo.",
  "mão de vaca": "Centavo arredondado também faz falta.",
  "sonhador": "Na minha cabeça já virou um negócio de outro tamanho.",
  "paciente": "Já encarei fila maior na rodoviária.",
  "esquentado": "Melhor tratar disso antes que eu perca a calma.",
  "falante": "Tenho história até para a etiqueta.",
  "nostálgico": "Um desses me leva de volta à casa da minha avó.",
  "teimoso": "Se eu mudar de ideia, aviso.",
  "grosso": "Fala direto, que eu entendo.",
  "ingênuo": "Eu costumo pegar a palavra pelo valor dela.",
  "orgulhoso": "Eu faço questão de acertar tudo no balcão.",
  "supersticioso": "Entrei com o pé direito, por via das dúvidas.",
  "distraído": "Ainda bem que eu anotei no papel de pão.",
  "educado": "Obrigado por me escutar."
}

// Escreve um balão curto para cliente ou vendedor, com voz própria de cada papel.
// Quando o residente tem traços conhecidos, um deles aparece na fala.
export function chatterFor(seed: number, ctx: ChatterContext): string {
  const random = seededRandom(seed)
  const speaker = ctx.speaker === 'cliente' ? 0 : 1
  const pick = (pool: readonly string[]) => pool[Math.floor(random() * pool.length)]
  const traits = (ctx.traits ?? []).flatMap(trait => traitLines[trait] ? [traitLines[trait]] : [])
  return [
    pick(situations[ctx.situation][speaker]),
    pick(personas[ctx.persona][speaker]),
    pick(moods[ctx.mood]),
    ...(traits.length ? [pick(traits)] : []),
  ].join(' ')
}
