/**
 * Things that happen in the game, announced to whoever listens (sound, particles).
 * The store emits; nothing here knows about audio or the screen. No listeners = no cost.
 */
import type { DayPhase, EndingId, PremisesId, Rarity } from '../sim'

export type GameEvent =
  | { readonly type: 'buy'; readonly price: number; readonly uid?: string; readonly rarity?: Rarity }
  | {
      readonly type: 'sale'
      readonly price: number
      readonly profit: number
      readonly streak: number
      readonly name?: string
      readonly rarity?: Rarity
      readonly paid?: number
      /** Shelf combo bonus already inside the price (0.04 = +4%). */
      readonly combo?: number
      /** Sold from the window row. */
      readonly window?: boolean
    }
  | { readonly type: 'error' }
  | { readonly type: 'goal'; readonly money?: number }
  | { readonly type: 'newDay'; readonly day: number }
  | { readonly type: 'haggle'; readonly outcome: 'counter' | 'walked' }
  | { readonly type: 'shelfMove' }
  | { readonly type: 'combo'; readonly size: number }
  | { readonly type: 'inspect'; readonly bad: boolean }
  | { readonly type: 'repair' }
  | { readonly type: 'scrap' }
  | { readonly type: 'rankup'; readonly rank: number }
  | { readonly type: 'skillup'; readonly skill: string; readonly level: number; readonly perks: readonly string[] }
  | { readonly type: 'ending'; readonly win: boolean; readonly id?: EndingId }
  | { readonly type: 'start' }
  | { readonly type: 'shop'; readonly open: boolean }
  | { readonly type: 'save'; readonly manual: boolean }
  | { readonly type: 'load' }
  /** A customer got tired of waiting and left (a lost sale). */
  | { readonly type: 'buyerLeft'; readonly name: string }
  /** Something bizarre walks in. */
  | { readonly type: 'oddity' }
  /** How it ended: good, bad or neutral. */
  | { readonly type: 'oddityResult'; readonly tone: 'good' | 'bad' | 'neutral'; readonly lost: boolean; readonly kind?: string }
  /** End of a day, with its grade (used by achievements and the day card). */
  | { readonly type: 'dayEnd'; readonly day: number; readonly profitToday: number; readonly sales: number; readonly stars: number }
  | { readonly type: 'rentPaid'; readonly amount: number; readonly late: boolean }
  | { readonly type: 'moved'; readonly premises: PremisesId }
  | { readonly type: 'upgradeBought'; readonly id: string }
  | { readonly type: 'orderDelivered'; readonly price: number }
  | { readonly type: 'scavenged'; readonly outcome: 'found' | 'junk' | 'hurt'; readonly rarity?: Rarity }
  | { readonly type: 'chat'; readonly residentId: string }
  | { readonly type: 'seized'; readonly count: number; readonly fine: number }
  /** An inspection revealed it (only then: never before the player knows). */
  | { readonly type: 'fakeFound' }
  | { readonly type: 'stolenFound' }
  /** A rush ended: customers served and lost during it. */
  | { readonly type: 'rush'; readonly phase: DayPhase; readonly served: number; readonly lost: number }
  /** The morning mail arrived (count = new letters, late = bills charged with the fee). */
  | { readonly type: 'mail'; readonly count: number; readonly late: number }
  /** A letter was handled: paid, collected, a parcel opened, a story finished. */
  | { readonly type: 'letter'; readonly kind: 'paid' | 'collected' | 'item' | 'reward' | 'read' }
  /** A timed tension event started or ended (see sim/tension.ts). */
  | { readonly type: 'tension'; readonly phase: 'start' | 'end'; readonly kind: string; readonly ok?: boolean }
  /** A night situation ended well or badly. */
  | { readonly type: 'night'; readonly good: boolean; readonly id: string }
  /** An achievement unlocked (the toast and the sound listen to this). */
  | { readonly type: 'achievement'; readonly id: string; readonly tier: 'pequena' | 'media' | 'grande' | 'secreta' }

type Listener = (event: GameEvent) => void

const listeners = new Set<Listener>()

export function emit(event: GameEvent): void {
  for (const l of listeners) {
    try {
      l(event)
    } catch {
      // A broken listener (audio/fx) must never break the game.
    }
  }
}

export function onGameEvent(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
