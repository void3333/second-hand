import type { Buyer } from './buyers'

/** What a buyer offers when the ask is too high (fraction of his hidden max). */
export const BID_RATIO = 0.92

export type HaggleOutcome =
  | { readonly kind: 'buy'; readonly price: number }
  | { readonly kind: 'counter'; readonly bid: number; readonly buyer: Buyer }
  | { readonly kind: 'leave' }

/**
 * The player asks `ask`. At or below the buyer's max he buys. Above it, a buyer
 * with patience left counters with a bid (and loses 1 patience); one without leaves.
 * The bid is never above the max, so it is always safe to accept.
 */
export function answerAsk(buyer: Buyer, ask: number): HaggleOutcome {
  if (!Number.isFinite(ask) || ask <= 0) return { kind: 'leave' }
  if (ask <= buyer.maxPrice) return { kind: 'buy', price: ask }
  if (buyer.patience <= 0) return { kind: 'leave' }
  const bid = Math.max(1, Math.round(buyer.maxPrice * BID_RATIO))
  return { kind: 'counter', bid, buyer: { ...buyer, patience: buyer.patience - 1 } }
}
