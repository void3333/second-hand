import type { Category, Rarity } from '../sim/types'
import { createGrammar } from './grammar'
import { seededRandom } from './random'

export interface RequestContext {
  day: number
  reputation: number
  category?: Category
}

export type RequestMood = 'calm' | 'hurried' | 'nostalgic' | 'careful'

export interface CustomerRequest {
  text: string
  wants: { category?: Category; tag?: string; maxPrice?: number; rarityMin?: Rarity }
  deadlineDays: number
  tipPct: number
  mood: RequestMood
}

interface Motive {
  category: Category
  budget: number
  text: string
}

const motives: readonly Motive[] = [
  { category: 'audio', budget: 110, text: 'Meu pai faz sessenta anos. Queria um rádio que pegue o jogo sem antena na janela.' },
  { category: 'audio', budget: 150, text: 'Tenho uma gaveta de fitas da minha irmã. Preciso de aparelho para ouvir do começo ao fim.' },
  { category: 'video', budget: 160, text: 'O casamento é logo ali. Queria uma fita para gravar a cerimônia inteira.' },
  { category: 'video', budget: 290, text: 'A tia guardou o vídeo da formatura. Falta aparelho para mostrar no almoço.' },
  { category: 'games', budget: 90, text: 'Meu vizinho emprestou o jogo. Preciso de um controle para a gente jogar em dupla.' },
  { category: 'games', budget: 240, text: 'A turma da rua juntou dinheiro para um videogame. Já temos onde ligar.' },
  { category: 'phones', budget: 85, text: 'O telefone da cozinha parou de tocar. A freguesia está ligando para encomendar bolo.' },
  { category: 'phones', budget: 135, text: 'Abri um escritório no quarto dos fundos. Preciso de telefone que dê para ouvir da porta.' },
  { category: 'computing', budget: 105, text: 'O curso mudou a prova para o computador. Preciso de um teclado que aguente treino todo dia.' },
  { category: 'computing', budget: 210, text: 'A planilha da mercearia está em disquete. Procuro uma unidade para ler o movimento do mês.' },
  { category: 'photo', budget: 130, text: 'Minha sobrinha está montando um álbum da rua. Ela precisa de câmera para rolo comum.' },
  { category: 'photo', budget: 200, text: 'A igreja quer retrato de todo mundo antes da pintura. Precisa de flash que ilumine o salão.' },
  { category: 'office', budget: 80, text: 'O armarinho vai trocar as etiquetas. Preciso de calculadora que aguente a tarde no caixa.' },
  { category: 'office', budget: 135, text: 'A associação vai dar recibo das mensalidades. Procuro algo que ajude a emitir duas vias.' },
  { category: 'toys', budget: 70, text: 'O prêmio da pescaria ficou pequeno. Queria um brinquedo que desse para embrulhar no balcão.' },
  { category: 'toys', budget: 115, text: 'O carrinho da creche perdeu uma roda. Queria levar outro antes de devolverem as caixas.' },
  { category: 'tools', budget: 120, text: 'A estante ficou torta na mudança. Procuro ferramenta para aprumar sem desmontar tudo.' },
  { category: 'tools', budget: 210, text: 'Vou firmar as telhas da varanda. Preciso de ferramenta que aguente tijolo antigo.' },
  { category: 'home', budget: 95, text: 'A cozinha esquenta antes do almoço. Procuro um ventilador que caiba perto da porta.' },
  { category: 'home', budget: 145, text: 'Vou fazer bolo para a feira. Preciso de aparelho que aguente bater massa de manhã cedo.' },
  { category: 'music', budget: 155, text: 'O baile trocou de salão e o teclado ficou sem cabo. Queria resolver antes do ensaio.' },
  { category: 'music', budget: 220, text: 'A banda vai tocar de frente para a rua. Precisa de uma peça que aguente o som do palco.' },
  { category: 'car', budget: 110, text: 'Dirijo cedo para a feira. Queria som que acompanhe a viagem inteira sem falhar.' },
  { category: 'car', budget: 165, text: 'A perua vai levar a família toda. Preciso de algo para passar o tempo até o pedágio.' },
]

const voices = {
  calm: {
    hello: ['Passei sem pressa.', 'Aproveitei que estava perto.', 'Pode olhar com calma.', 'Vim antes de fechar.'],
    close: ['Volto de passagem.', 'Me avise quando separar.', 'Qualquer tarde serve.', 'Deixo meu número no balcão.'],
    days: 5, tip: 7,
  },
  hurried: {
    hello: ['Dá para ver hoje?', 'Ainda pego o último ônibus.', 'Tenho pouco tempo.', 'Passei correndo.'],
    close: ['Volto assim que sair do serviço.', 'Guarda para mim se achar.', 'Tenho hora para voltar.', 'Se der certo, acerto logo.'],
    days: 1, tip: 14,
  },
  nostalgic: {
    hello: ['Isso me trouxe uma lembrança.', 'Faz tempo que eu procuro.', 'Vi um desses quando era pequeno.', 'O balcão me lembrou de casa.'],
    close: ['Quero mostrar para o pessoal de casa.', 'Até guardei a caixa antiga.', 'Minha família vai lembrar disso.', 'Pode separar que eu busco.'],
    days: 6, tip: 10,
  },
  careful: {
    hello: ['Antes de fechar, me tira uma dúvida.', 'Dá para testar aqui?', 'Queria conferir uma coisa.', 'O orçamento está contado.'],
    close: ['Deixa o recibo separado.', 'Se tiver manual, eu agradeço.', 'Quero testar no balcão.', 'Anote o preço para mim.'],
    days: 3, tip: 5,
  },
} satisfies Record<RequestMood, { hello: string[]; close: string[]; days: number; tip: number }>

const moods = Object.keys(voices) as RequestMood[]

// Gera uma encomenda com pedido, motivo, prazo e gorjeta sugeridos.
// A categoria pode ser restringida pela integração conforme a oferta da loja.
export function customerRequest(seed: number, { day, reputation, category }: RequestContext): CustomerRequest {
  const random = seededRandom(seed ^ Math.imul(day, 0x9e3779b1))
  const candidates = category ? motives.filter(motive => motive.category === category) : motives
  const motive = candidates[Math.floor(random() * candidates.length)]
  const mood = moods[Math.floor(random() * moods.length)]
  const voice = voices[mood]
  const grammar = createGrammar({ hello: voice.hello, close: voice.close }, Math.floor(random() * 0x100000000))
  const premium = reputation >= 20 && random() < 0.18
  const priceVariation = 5 * Math.floor(random() * 11)
  return {
    text: `${grammar.expand('#hello#')} ${motive.text} ${grammar.expand('#close#')}`,
    wants: {
      category: motive.category,
      maxPrice: motive.budget + priceVariation + (premium ? 100 : 0),
      ...(premium ? { rarityMin: 'rare' as const } : {}),
    },
    deadlineDays: voice.days + Math.floor(random() * 3),
    tipPct: voice.tip + Math.floor(random() * 5),
    mood,
  }
}
