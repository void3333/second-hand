import { nextRandom } from './rng'
import type { GameState, ItemDef, Rarity } from './types'

/** Asking price range, as a fraction of the item's basePrice. */
export const ASK_MIN = 0.5
export const ASK_MAX = 0.9

/** Relative chance of each rarity being picked (rarer = less often). */
const RARITY_WEIGHT: Record<Rarity, number> = {
  common: 6,
  uncommon: 3,
  rare: 1,
  epic: 0.4,
  legendary: 0.15,
}

/** A seller offering one unit of `def` for `askingPrice`. */
export interface Offer {
  readonly def: ItemDef
  readonly askingPrice: number
}

export interface OfferResult {
  readonly offer: Offer
  /** The state's rngState after rolling this offer. Store it back in GameState. */
  readonly rngState: number
}

/**
 * Pick an item from `items` (weighted by rarity) and an asking price between
 * 50% and 90% of its basePrice. Uses (and advances) the state's own RNG; the
 * caller must put the returned rngState back into the GameState.
 */
export function makeOffer(state: GameState, items: readonly ItemDef[]): OfferResult {
  if (items.length === 0) throw new RangeError('makeOffer: empty catalog')

  const [pickRoll, afterPick] = nextRandom(state.rngState)
  const [priceRoll, afterPrice] = nextRandom(afterPick)

  const total = items.reduce((sum, item) => sum + RARITY_WEIGHT[item.rarity], 0)
  const target = pickRoll * total

  let chosen: ItemDef = items[items.length - 1] as ItemDef
  let acc = 0
  for (const item of items) {
    acc += RARITY_WEIGHT[item.rarity]
    if (target < acc) {
      chosen = item
      break
    }
  }

  const fraction = ASK_MIN + (ASK_MAX - ASK_MIN) * priceRoll
  const askingPrice = Math.max(1, Math.round(chosen.basePrice * fraction))

  return { offer: { def: chosen, askingPrice }, rngState: afterPrice }
}
