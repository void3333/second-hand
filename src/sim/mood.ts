import type { Buyer } from './buyers'
import { INSULT_RATIO } from './negotiate'
import type { Negotiation } from './negotiate'

/**
 * How a seller/customer seems to react to a price. It is a hint, not the truth:
 * the reading is shifted by a fixed noise of up to +/- MOOD_FUZZ, so the player
 * can feel where the limit is but never knows it exactly.
 */
export type Mood = 'insulted' | 'cold' | 'warm' | 'hot'

export const MOOD_FUZZ = 0.12
/** Within this fraction below the (noisy) limit the other side looks "warm". */
const WARM_BAND = 0.08
/** A customer walks off when the ask is more than this far above his limit. */
const BUYER_INSULT = 1.35

/** Deterministic noise in [-MOOD_FUZZ, +MOOD_FUZZ] from an integer seed. */
export function moodNoise(seed: number, fuzz = MOOD_FUZZ): number {
  const h = Math.imul(Math.round(seed) | 0, 2654435761) >>> 0
  return ((h % 2001) / 1000 - 1) * fuzz
}

/** The seller's reaction when you offer `price` (his hidden reserve is the limit). */
export function sellerMood(neg: Negotiation, price: number, fuzz = MOOD_FUZZ): Mood {
  if (!Number.isFinite(price) || price < neg.ask * INSULT_RATIO) return 'insulted'
  const limit = neg.reserve * (1 + moodNoise(neg.reserve * 131 + neg.round, fuzz))
  const r = price / Math.max(1, limit)
  if (r >= 1) return 'hot'
  if (r >= 1 - WARM_BAND) return 'warm'
  return 'cold'
}

/** A customer's reaction when you ask `ask` (his hidden max, plus any shelf combo, is the limit). */
export function buyerMood(buyer: Buyer, ask: number, bonus = 0, fuzz = MOOD_FUZZ): Mood {
  if (!Number.isFinite(ask) || ask <= 0) return 'insulted'
  const limit = buyer.maxPrice * (1 + bonus) * (1 + moodNoise(buyer.maxPrice * 131 + buyer.patience, fuzz))
  const r = ask / Math.max(1, limit)
  if (r <= 1) return 'hot'
  if (r <= 1 + WARM_BAND) return 'warm'
  if (r <= BUYER_INSULT) return 'cold'
  return 'insulted'
}
