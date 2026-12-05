/**
 * Things that happen in the game, announced to whoever listens (sound, particles).
 * The store emits; nothing here knows about audio or the screen. No listeners = no cost.
 */
import type { Rarity } from '../sim'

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
  | { readonly type: 'ending'; readonly win: boolean }
  | { readonly type: 'start' }
  | { readonly type: 'shop'; readonly open: boolean }
  | { readonly type: 'save'; readonly manual: boolean }
  | { readonly type: 'load' }
  /** A customer got tired of waiting and left (a lost sale). */
  | { readonly type: 'buyerLeft'; readonly name: string }
  /** Something bizarre walks in. */
  | { readonly type: 'oddity' }
  /** How it ended: good, bad or neutral. */
  | { readonly type: 'oddityResult'; readonly tone: 'good' | 'bad' | 'neutral'; readonly lost: boolean }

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
