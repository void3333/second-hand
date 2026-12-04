import { describe, expect, it } from 'vitest'
import { RANKS } from './rank'
import type { Buyer } from './buyers'
import { MOOD_FUZZ, buyerMood, moodNoise, sellerMood } from './mood'
import type { Negotiation } from './negotiate'

const neg: Negotiation = { ask: 100, reserve: 80, round: 0 }
const order = ['insulted', 'cold', 'warm', 'hot'] as const
const rank = (m: (typeof order)[number]) => order.indexOf(m)

describe('mood hints', () => {
  it('noise is deterministic and bounded', () => {
    for (let seed = 0; seed < 500; seed++) {
      const n = moodNoise(seed)
      expect(Math.abs(n)).toBeLessThanOrEqual(MOOD_FUZZ)
      expect(moodNoise(seed)).toBe(n)
    }
  })

  it('seller: insulted below half the ask, warmer as the offer rises, hot well above the reserve', () => {
    expect(sellerMood(neg, 40)).toBe('insulted')
    let last = -1
    for (let p = 50; p <= 100; p++) {
      const r = rank(sellerMood(neg, p))
      expect(r).toBeGreaterThanOrEqual(last)
      last = r
    }
    expect(sellerMood(neg, 100)).toBe('hot')
    expect(sellerMood(neg, Math.round(neg.reserve * (1 + MOOD_FUZZ) + 1))).toBe('hot')
  })

  it('seller hint can be wrong near the reserve, but never far from it', () => {
    expect(sellerMood(neg, Math.round(neg.reserve * (1 - MOOD_FUZZ - 0.1)))).not.toBe('hot')
  })

  it('customer: cold/insulted when the ask is far above his max, hot when far below', () => {
    const buyer: Buyer = { id: 'b', stockUid: 's1', type: 'haggler', patience: 2, maxPrice: 100 }
    expect(buyerMood(buyer, 60)).toBe('hot')
    expect(buyerMood(buyer, 300)).toBe('insulted')
    let last = 4
    for (let p = 50; p <= 200; p += 5) {
      const r = rank(buyerMood(buyer, p))
      expect(r).toBeLessThanOrEqual(last)
      last = r
    }
  })

  it('a shelf combo raises what the customer tolerates', () => {
    const buyer: Buyer = { id: 'b', stockUid: 's1', type: 'haggler', patience: 2, maxPrice: 100 }
    expect(rank(buyerMood(buyer, 125, 0.1))).toBeGreaterThanOrEqual(rank(buyerMood(buyer, 125, 0)))
  })
})

describe('rank and mood fuzz', () => {
  it('higher ranks read people better (smaller fuzz), never zero', () => {
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i]!.moodFuzz).toBeLessThan(RANKS[i - 1]!.moodFuzz)
    expect(RANKS[RANKS.length - 1]!.moodFuzz).toBeGreaterThan(0)
  })
  it('a smaller fuzz keeps the noise inside its range', () => {
    for (let seed = 1; seed < 200; seed++) expect(Math.abs(moodNoise(seed, 0.04))).toBeLessThanOrEqual(0.04)
  })
})
