import type { CharId, Scene, StoryCtx } from './engine'

/**
 * The people of the neighborhood have lives: routines (which weekdays they come by),
 * life events (a cold, a trip, an inspection week) and an affinity that grows when you chat.
 * Foundation: small on purpose. It adds flavor and choices without taking focus off buying and selling.
 */
export type NpcId = Exclude<CharId, 'player'>

export const NPC_IDS: readonly NpcId[] = ['tio-ze', 'dona-marta', 'fiscal-moura', 'rival-tigrao']

/** 1 September 1999 was a Wednesday (0 = Sunday). */
export function weekdayOf(day: number): number {
  return (((3 + day - 1) % 7) + 7) % 7
}
export const WEEKDAY_NAME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const

export interface Life {
  readonly role: string
  readonly bio: string
  /** Weekdays (0-6) they usually come by the shop. */
  readonly visits: readonly number[]
  /** Where they are on the other days. */
  readonly elsewhere: string
}

export const LIVES: Readonly<Record<NpcId, Life>> = {
  'tio-ze': { role: 'Dono da garagem', bio: 'Perdeu a loja antiga e empenhou a garagem. Esconde a dívida atrás de piadas.', visits: [6], elsewhere: 'Fazendo bicos pela cidade' },
  'dona-marta': { role: 'Freguesa', bio: 'Viúva do Armando. Olha vitrine toda semana, e procura um radinho de ponteiro vermelho.', visits: [2, 5], elsewhere: 'Em casa, na casa amarela da esquina' },
  'fiscal-moura': { role: 'Fiscal municipal', bio: 'Rígido com a lei, mas colecionava portáteis de tijolinho verde.', visits: [3], elsewhere: 'Fazendo a ronda do comércio' },
  'rival-tigrao': { role: 'Dono da Tigrão Eletro', bio: 'Barulhento, corrente de ouro, olho no ponto da garagem.', visits: [1, 4], elsewhere: 'Tocando a loja na Rua 7' },
}

interface LifeEvent {
  readonly id: string
  readonly who: NpcId
  readonly from: number
  readonly to: number
  /** Absent while it lasts. */
  readonly away: boolean
  readonly news: string
  readonly status: string
}

/** Things that happen to people regardless of what you do (deterministic, so saves stay stable). */
export const LIFE_EVENTS: readonly LifeEvent[] = [
  { id: 'marta-cold', who: 'dona-marta', from: 20, to: 26, away: true, news: 'Dona Marta pegou um resfriado e não deve aparecer esta semana.', status: 'Resfriada, de cama' },
  { id: 'ze-sister', who: 'tio-ze', from: 30, to: 34, away: true, news: 'Tio Zé foi ajudar a irmã na mudança. Volta no fim de semana.', status: 'Ajudando na mudança da irmã' },
  { id: 'tigrao-fair', who: 'rival-tigrao', from: 44, to: 50, away: true, news: 'O Tigrão viajou para uma feira de eletrônicos. A Rua 7 está mais calma.', status: 'Viajando para a feira' },
  { id: 'moura-blitz', who: 'fiscal-moura', from: 58, to: 62, away: false, news: 'Semana de blitz da fiscalização: fiscais pelo comércio todo.', status: 'Semana de blitz: dobrando as rondas' },
]

export function activeEvent(who: NpcId, day: number): LifeEvent | undefined {
  return LIFE_EVENTS.find((e) => e.who === who && day >= e.from && day <= e.to)
}

/** Who is at the shop today: their weekday, not away. */
export function visitorsToday(day: number): readonly NpcId[] {
  const wd = weekdayOf(day)
  return NPC_IDS.filter((id) => {
    const ev = activeEvent(id, day)
    if (ev?.away) return false
    const blitz = ev && !ev.away
    return LIVES[id].visits.includes(wd) || Boolean(blitz && wd % 2 === 0)
  })
}

/** Where a person is today (for the People tab). */
export function whereabouts(who: NpcId, day: number): { here: boolean; text: string } {
  const ev = activeEvent(who, day)
  if (visitorsToday(day).includes(who)) return { here: true, text: ev ? `Hoje na loja (${ev.status.toLowerCase()})` : 'Hoje na loja' }
  if (ev) return { here: false, text: ev.status }
  const next = [...LIVES[who].visits].map((wd) => ((wd - weekdayOf(day) + 7) % 7 || 7)).sort((a, b) => a - b)[0] ?? 7
  return { here: false, text: `${LIVES[who].elsewhere}. Volta em ${next} dia(s)` }
}

/** Lines for the morning news: the day a life event starts. */
export function lifeNotes(day: number): readonly string[] {
  return LIFE_EVENTS.filter((e) => e.from === day).map((e) => e.news)
}

/** Casual chats: short scenes you can start by talking to someone in the shop. +affinity when done. */
export interface Chat extends Scene {
  readonly chat: NpcId
}

const t = (who: NpcId, face: 'neutral' | 'happy' | 'angry' | 'worried' | 'surprised', text: string) => ({ who, face, text }) as const
const p = (text: string) => ({ who: 'player' as const, face: 'neutral' as const, text })

export const CHATS: readonly Chat[] = [
  {
    id: 'chat-ze-1', chat: 'tio-ze', chapter: 'Conversa', title: 'Café na garagem', affinity: { who: 'tio-ze', amount: 4 },
    when: () => true,
    steps: [t('tio-ze', 'happy', 'Café fresco, chefe! Do jeito que a tia faz: forte e com pouco açúcar.'), p('Tá ótimo, tio.'), t('tio-ze', 'neutral', 'Dica de velho: aparelho que cheira a queimado, desconfia. Aparelho que cheira a cigarro, negocia.')],
  },
  {
    id: 'chat-ze-2', chat: 'tio-ze', chapter: 'Conversa', title: 'Histórias de oficina', affinity: { who: 'tio-ze', amount: 4 },
    when: (c: StoryCtx) => (c.affinity['tio-ze'] ?? 0) >= 4,
    steps: [t('tio-ze', 'happy', 'Já te contei do dia em que consertei um rádio com um palito de dente?'), p('Duas vezes.'), t('tio-ze', 'surprised', 'Então é a terceira que vale!')],
  },
  {
    id: 'chat-marta-1', chat: 'dona-marta', chapter: 'Conversa', title: 'Novidades do bairro', affinity: { who: 'dona-marta', amount: 4 },
    when: () => true,
    steps: [t('dona-marta', 'happy', 'Meu bem, sabia que a padaria da esquina vai passar a abrir domingo?'), p('Boa notícia!'), t('dona-marta', 'neutral', 'Mais gente na rua, mais gente aqui na sua porta. Eu falo isso por experiência.')],
  },
  {
    id: 'chat-marta-2', chat: 'dona-marta', chapter: 'Conversa', title: 'A casa amarela', affinity: { who: 'dona-marta', amount: 4 },
    when: (c: StoryCtx) => (c.affinity['dona-marta'] ?? 0) >= 4,
    steps: [t('dona-marta', 'neutral', 'Nunca fui de ficar sozinha. O Armando falava pelos cotovelos. Hoje a casa só tem eco.'), p('A senhora sempre pode vir aqui.'), t('dona-marta', 'happy', 'Eu sei, meu bem. É por isso que eu venho.')],
  },
  {
    id: 'chat-moura-1', chat: 'fiscal-moura', chapter: 'Conversa', title: 'Regra é regra', affinity: { who: 'fiscal-moura', amount: 3 },
    when: () => true,
    steps: [t('fiscal-moura', 'neutral', 'Só passando. Nota fiscal na gaveta, aparelho sem raspadura. Sua loja tá em ordem.'), p('Obrigado, seu Moura.'), t('fiscal-moura', 'neutral', 'Não é elogio. É constatação.')],
  },
  {
    id: 'chat-moura-2', chat: 'fiscal-moura', chapter: 'Conversa', title: 'Um café sem prancheta', affinity: { who: 'fiscal-moura', amount: 3 },
    when: (c: StoryCtx) => (c.affinity['fiscal-moura'] ?? 0) >= 3,
    steps: [t('fiscal-moura', 'happy', 'Minha filha quer entrar no curso de eletrônica. Eu disse que ela puxou ao pai.'), p('Orgulho de pai.'), t('fiscal-moura', 'neutral', 'Pigarro. Vamos ao trabalho.')],
  },
  {
    id: 'chat-tigrao-1', chat: 'rival-tigrao', chapter: 'Conversa', title: 'Espiada na concorrência', affinity: { who: 'rival-tigrao', amount: 3 },
    when: () => true,
    steps: [t('rival-tigrao', 'happy', 'Só vim ver como anda o pequeno comércio. Tá bonitinho!'), p('A porta é grande o bastante para sair.'), t('rival-tigrao', 'angry', 'Ha! Gosto de quem responde.')],
  },
  {
    id: 'chat-tigrao-2', chat: 'rival-tigrao', chapter: 'Conversa', title: 'Negócio é negócio', affinity: { who: 'rival-tigrao', amount: 3 },
    when: (c: StoryCtx) => (c.affinity['rival-tigrao'] ?? 0) >= 3,
    steps: [t('rival-tigrao', 'neutral', 'Eu comecei vendendo pilha na feira. Ninguém me deu loja.'), p('E o que mudou?'), t('rival-tigrao', 'happy', 'Aprendi que quem não corre, o preço corre por ele.')],
  },
]
