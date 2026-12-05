import { seededRandom } from './random'

export type CommentSituation = keyof typeof remarks

export interface CommentContext {
  readonly day: number
  /** ID of a visible neighbor from CAST_WITH_ART who witnessed the event. */
  readonly neighborId?: string
}

export interface ShopComment {
  readonly who: string
  readonly text: string
}

const remarks = {
  "lostCustomer": [
    "O freguês já pegou a rua.",
    "Essa campainha tocou só na saída.",
    "O próximo merece o primeiro alô.",
    "Se voltar, tem café e conversa."
  ],
  "bigSale": [
    "Essa venda precisou de duas folhas.",
    "O recibo ficou com cara de feriado.",
    "A gaveta acordou de vez.",
    "O balcão até parece maior depois dessa."
  ],
  "combo": [
    "Alguém reparou que as peças conversam.",
    "A prateleira fez parte do negócio.",
    "Um aparelho mostrou o outro.",
    "O embrulho já saiu combinado."
  ],
  "perfectDay": [
    "O relatório marcou as três estrelas.",
    "Dia desses dá para fechar devagar.",
    "Tudo coube no caderno sem rasura.",
    "Hoje até a chave girou macio."
  ],
  "rushStart": [
    "A porta não vai parar agora.",
    "A fila deu a volta no balcão.",
    "Já tem gente olhando pelo vidro.",
    "Guarda a conversa comprida para depois."
  ],
  "rushWin": [
    "A fila saiu no mesmo passo que entrou.",
    "Sobrou tempo até para passar o pano.",
    "O último freguês ainda agradeceu.",
    "O vidro já voltou a mostrar a rua."
  ],
  "rushLoss": [
    "A fila resmungou até a esquina.",
    "Teve campainha sem venda.",
    "O corredor ficou vazio de repente.",
    "O balanço do rush ficou para o café."
  ],
  "rentSoon": [
    "O envelope do aluguel já está na mesa.",
    "Reserva o canhoto antes de fechar o caixa.",
    "A semana do aluguel passa depressa.",
    "A gaveta já tem compromisso."
  ],
  "fakeFound": [
    "A etiqueta tinha uma história a mais.",
    "Foi bom pôr na mesa de teste.",
    "O papel prometia outra coisa.",
    "Ainda bem que a lupa saiu da gaveta."
  ],
  "robbery": [
    "O susto chegou antes do silêncio.",
    "Primeiro confere se todo mundo está bem.",
    "A vizinhança viu a porta bater.",
    "A loja fica aberta quando der para respirar."
  ],
  "loss": [
    "Hoje a conta virou para baixo.",
    "Guarda o recibo, mesmo dando prejuízo.",
    "O caderno aceita dia ruim também.",
    "Um tropeço aparece no caixa na hora."
  ],
  "bigAchievement": [
    "Essa vai para o melhor lugar do mural.",
    "O bairro vai lembrar dessa.",
    "Até o balcão podia ganhar uma moldura.",
    "Dessa vez dá para guardar o recorte."
  ],
  "oddity": [
    "Essa rua inventa assunto sozinha.",
    "Se contar amanhã, ninguém acredita.",
    "A campainha nunca avisa o que vem.",
    "Essa eu anoto no outro caderno."
  ]
} as const
const closings = {
  "uncle": [
    "Eu aposto um café nisso.",
    "Põe a data no caderno.",
    "Pode escrever o que eu tô dizendo.",
    "Quem abre cedo aprende essas coisas.",
    "Depois me conta como ficou.",
    "Pois é, a garagem já viu de tudo."
  ],
  "neighbor": [
    "Vou falar disso ali na calçada.",
    "Da minha janela deu para ver.",
    "Ainda vai virar assunto no ponto.",
    "Eu soube antes de passar aqui.",
    "O pessoal da rua pergunta depois.",
    "Guardei um minuto para ouvir."
  ]
} as const

// Dá voz ao Tio Zé ou a um vizinho presente depois de um acontecimento da loja.
// O contexto informa a testemunha e mantém a escolha previsível por semente.
export function commentFor(seed: number, situation: CommentSituation, { day, neighborId }: CommentContext): ShopComment {
  const random = seededRandom(seed ^ Math.imul(day, 0x9e3779b1))
  const who = neighborId && random() < 0.45 ? neighborId : 'tio-ze'
  const pick = (pool: readonly string[]) => pool[Math.floor(random() * pool.length)]
  return {
    who,
    text: `${pick(remarks[situation])} ${pick(who === 'tio-ze' ? closings.uncle : closings.neighbor)}`,
  }
}
