import { estimateValue } from './actions'
import type { GameState, ItemDef } from './types'
import { LAST_DAY, PREMISES } from './world'

export type EndingId = 'buyout' | 'prosper' | 'survivor' | 'evicted' | 'arrested' | 'shutdown'

export interface Ending {
  readonly id: EndingId
  readonly win: boolean
  readonly title: string
  readonly text: string
}

export const ENDINGS: Readonly<Record<EndingId, Ending>> = {
  buyout: {
    id: 'buyout',
    win: true,
    title: 'Dono do Ponto',
    text: 'Você comprou o box da Galeria Central. Ninguém mais cobra aluguel de você. A Second Hand virou nome de verdade.',
  },
  prosper: {
    id: 'prosper',
    win: true,
    title: 'Virada Próspera',
    text: 'Na meia-noite de 1999, o bug do milênio não derrubou nada, e seu caixa só cresceu. Em 2000 a loja abre filial.',
  },
  survivor: {
    id: 'survivor',
    win: false,
    title: 'Virada no Vermelho',
    text: 'Você chegou ao Ano-Novo, mas sem fôlego para 2000. A loja fecha em janeiro. Dá para tentar de novo.',
  },
  evicted: {
    id: 'evicted',
    win: false,
    title: 'Despejado',
    text: 'Faltou dinheiro no dia do aluguel. O proprietário trocou o cadeado e levou seu estoque.',
  },
  arrested: {
    id: 'arrested',
    win: false,
    title: 'Preso por Receptação',
    text: 'A fiscalização achou mercadoria roubada com a polícia já de olho em você. A Second Hand fechou as portas.',
  },
  shutdown: {
    id: 'shutdown',
    win: false,
    title: 'Loja Interditada',
    text: 'De tanto vender lixo e falsificado, ninguém mais confia em você. O Procon fechou a loja.',
  },
}

/** Goal for the "buyout" ending and the money needed to claim the new year win. */
export const BUYOUT_COST = 22000
export const PROSPER_NET_WORTH = 10500
/**
 * Staying in the garage the whole year must not be the safe way to win ("poupar não basta"):
 * from the garage the New Year goal is higher. Moving to a real shop brings it back down.
 */
export const PROSPER_GARAGE_NET_WORTH = 17500

/** The New Year net-worth goal for where the shop is now. */
export function prosperGoal(state: Pick<GameState, 'premises'>): number {
  return state.premises === 'garage' ? PROSPER_GARAGE_NET_WORTH : PROSPER_NET_WORTH
}

/**
 * Share of the move-in price that the shop's commercial point is worth ("passar o ponto"):
 * growing into a bigger place is an investment, not money thrown away.
 */
export const POINT_VALUE_SHARE = 0.3

/** What the commercial point is worth if you passed it on today. */
export function pointValue(state: Pick<GameState, 'premises'>): number {
  return Math.round(PREMISES[state.premises].cost * POINT_VALUE_SHARE)
}

export function netWorth(state: GameState, defById: (id: string) => ItemDef | undefined): number {
  const stockValue = state.stock.reduce((sum, s) => {
    const def = defById(s.defId)
    return sum + (def ? Math.round(estimateValue(def, s) * 0.8) : 0)
  }, 0)
  return state.money + stockValue + pointValue(state)
}

export function canBuyout(state: GameState): boolean {
  return state.premises === 'gallery' && state.money >= BUYOUT_COST
}

/** Ending reached right now (or null). `lost` endings are set by the day-end logic too. */
export function checkEnding(
  state: GameState,
  defById: (id: string) => ItemDef | undefined,
): EndingId | null {
  if (state.reputation <= 0) return 'shutdown'
  if (state.heat >= 100) return 'arrested'
  if (state.day > LAST_DAY) {
    return netWorth(state, defById) >= prosperGoal(state) ? 'prosper' : 'survivor'
  }
  return null
}
