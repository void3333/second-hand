import { describe, expect, it } from 'vitest'
import { counterOffer, MAX_ROUNDS, openNegotiation } from './negotiate'
import type { Negotiation } from './negotiate'

const offer = {
  def: { id: 'x', name: 'X', category: 'audio', basePrice: 200, rarity: 'common', defectChance: 0, fakeChance: 0, image: 'x.png' },
  askingPrice: 100,
} as const

describe('negotiation', () => {
  it('rolls a reserve between 70% and 90% of the ask, deterministically', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { negotiation } = openNegotiation(seed, offer)
      expect(negotiation.reserve).toBeGreaterThanOrEqual(70)
      expect(negotiation.reserve).toBeLessThanOrEqual(90)
    }
    expect(openNegotiation(5, offer)).toEqual(openNegotiation(5, offer))
  })

  const neg: Negotiation = { ask: 100, reserve: 80, round: 0 }

  it('accepts a counter at or above the reserve, never above the ask', () => {
    expect(counterOffer(neg, 80)).toEqual({ kind: 'accepted', price: 80 })
    expect(counterOffer(neg, 150)).toEqual({ kind: 'accepted', price: 100 })
  })

  it('walks away from insulting counters and invalid prices', () => {
    expect(counterOffer(neg, 40)).toEqual({ kind: 'walked' })
    expect(counterOffer(neg, 0)).toEqual({ kind: 'walked' })
    expect(counterOffer(neg, Number.NaN)).toEqual({ kind: 'walked' })
  })

  it('lowers the ask toward the counter but never below the reserve', () => {
    const r = counterOffer(neg, 60)
    expect(r).toEqual({ kind: 'countered', negotiation: { ask: 80, reserve: 80, round: 1, tries: [{ price: 60, mood: 'cold' }] } })
    const r2 = counterOffer({ ask: 100, reserve: 70, round: 0 }, 60)
    expect(r2).toEqual({ kind: 'countered', negotiation: { ask: 80, reserve: 70, round: 1, tries: [{ price: 60, mood: 'cold' }] } })
  })

  it('walks after too many rounds', () => {
    expect(counterOffer({ ask: 100, reserve: 80, round: MAX_ROUNDS - 1 }, 60)).toEqual({ kind: 'walked' })
  })
})
