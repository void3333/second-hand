import type { DayPhase } from '../sim/dayparts'
import type { EndingId } from '../sim/endings'
import type { SkillId } from '../sim/skills'
import type { Category, GameStats, PremisesId, Rarity } from '../sim/types'
import type { GameEvent } from '../store/events'

export type AchEvent =
  | Exclude<GameEvent, { type: 'ending' | 'oddityResult' }>
  | (Extract<GameEvent, { type: 'ending' }> & { readonly id?: EndingId })
  | (Extract<GameEvent, { type: 'oddityResult' }> & { readonly kind?: string })
  | { readonly type: 'dayEnd'; readonly day: number; readonly profitToday: number; readonly sales: number; readonly stars: number }
  | { readonly type: 'rentPaid'; readonly amount: number; readonly late: boolean }
  | { readonly type: 'moved'; readonly premises: PremisesId }
  | { readonly type: 'upgradeBought'; readonly id: string }
  | { readonly type: 'orderDelivered'; readonly price: number }
  | { readonly type: 'scavenged'; readonly outcome: 'found' | 'junk' | 'hurt'; readonly rarity?: Rarity }
  | { readonly type: 'chat'; readonly residentId: string }
  | { readonly type: 'seized'; readonly count: number; readonly fine: number }
  | { readonly type: 'fakeFound' | 'stolenFound' }
  | { readonly type: 'rush'; readonly phase: DayPhase; readonly served: number; readonly lost: number }

export interface AchSnapshot {
  readonly day: number
  readonly money: number
  readonly reputation: number
  readonly heat: number
  readonly premises: PremisesId
  readonly capacity: number
  readonly upgrades: readonly string[]
  readonly goalsDone: readonly string[]
  readonly graceUsed: boolean
  readonly ending?: EndingId
  readonly stats: GameStats
  readonly skills: Readonly<Record<SkillId, number>>
  readonly rank: number
  readonly stock: readonly {
    readonly defId: string
    readonly paid: number
    readonly repaired: boolean
    readonly rarity: Rarity
    readonly category: Category
  }[]
  readonly story: {
    readonly seen: readonly string[]
    readonly flags: readonly string[]
    readonly affinity: Readonly<Record<string, number>>
    readonly played: Readonly<Record<string, number>>
  }
}

export interface AchMeta {
  readonly runs: number
  readonly wins: number
  readonly endingsSeen: readonly EndingId[]
  readonly totalSold: number
  readonly totalProfit: number
  readonly itemsOwned: readonly string[]
  readonly raritiesFound: Readonly<Partial<Record<Rarity, number>>>
  readonly residentsMet: readonly string[]
  readonly odditiesSeen: readonly string[]
}

/** Pass the snapshot and save-wide totals after accounting for the event. */
export interface AchInput {
  readonly event: AchEvent
  readonly snapshot: AchSnapshot
  readonly meta: AchMeta
}

/** Save this value between runs. The mural may store its display timestamps separately. */
export interface AchProgress {
  readonly version: number
  readonly unlocked: readonly string[]
  readonly counters: Readonly<Partial<Record<string, number>>>
}

export function createAchProgress(): AchProgress {
  return { version: 1, unlocked: [], counters: {} }
}
