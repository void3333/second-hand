import { nextRandom } from './rng'
import type { Offer } from './offers'

/** Seller's hidden minimum, as a fraction of the first asking price. */
export const RESERVE_MIN = 0.7
export const RESERVE_MAX = 0.9
/** A counter below this fraction of the current ask makes the seller leave. */
export const INSULT_RATIO = 0.5
/** Counter-offers the seller tolerates before leaving. */
export const MAX_ROUNDS = 3

export interface Negotiation {
  /** Current asking price (only goes down). */
  readonly ask: number
  /** Hidden: the lowest price the seller accepts. Never show in the UI. */
  readonly reserve: number
  /** Counter-offers already made. */
  readonly round: number
  /** Offers already tried this negotiation and how the seller reacted (shown as marks on the bar). */
  readonly tries?: readonly { readonly price: number; readonly mood: string }[]
}

export type CounterOutcome =
  | { readonly kind: 'accepted'; readonly price: number }
  | { readonly kind: 'countered'; readonly negotiation: Negotiation }
  | { readonly kind: 'walked' }

/** Rolls the seller's hidden reserve. Put the returned rngState back in GameState. */
export function openNegotiation(
  rngState: number,
  offer: Offer,
): { negotiation: Negotiation; rngState: number } {
  const [roll, next] = nextRandom(rngState)
  const reserve = Math.max(1, Math.round(offer.askingPrice * (RESERVE_MIN + (RESERVE_MAX - RESERVE_MIN) * roll)))
  return { negotiation: { ask: offer.askingPrice, reserve, round: 0 }, rngState: next }
}

/**
 * The player proposes `price`. Accepted if it reaches the reserve; the seller
 * walks if it is insulting or the rounds run out; otherwise the seller lowers
 * the ask to the midpoint (never below the reserve).
 */
export function counterOffer(neg: Negotiation, price: number, opts: { maxRounds?: number; mood?: string } = {}): CounterOutcome {
  if (!Number.isFinite(price) || price <= 0) return { kind: 'walked' }
  if (price >= neg.reserve) return { kind: 'accepted', price: Math.min(price, neg.ask) }
  if (price < neg.ask * INSULT_RATIO) return { kind: 'walked' }
  const round = neg.round + 1
  if (round >= (opts.maxRounds ?? MAX_ROUNDS)) return { kind: 'walked' }
  const ask = Math.min(neg.ask, Math.max(neg.reserve, Math.round((neg.ask + price) / 2)))
  return { kind: 'countered', negotiation: { ask, reserve: neg.reserve, round, tries: [...(neg.tries ?? []), { price, mood: opts.mood ?? 'cold' }] } }
}
