import { describe, expect, it } from 'vitest'
import rawItems from '../data/items.json'
import { ASK_MAX, ASK_MIN, makeOffer } from './offers'
import { createInitialState } from './state'
import type { ItemDef } from './types'

const items = rawItems as readonly ItemDef[]

describe('makeOffer', () => {
  it('is deterministic for the same seed', () => {
    const a = makeOffer(createInitialState(1234), items)
    const b = makeOffer(createInitialState(1234), items)
    expect(a).toEqual(b)
  })

  it('differs across seeds (not a constant)', () => {
    const ids = new Set<string>()
    for (let seed = 1; seed <= 50; seed++) {
      ids.add(makeOffer(createInitialState(seed), items).offer.def.id)
    }
    expect(ids.size).toBeGreaterThan(5)
  })

  it('keeps the asking price within 50%-90% of basePrice', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { offer } = makeOffer(createInitialState(seed), items)
      const low = Math.max(1, Math.round(offer.def.basePrice * ASK_MIN))
      const high = Math.round(offer.def.basePrice * ASK_MAX)
      expect(offer.askingPrice).toBeGreaterThanOrEqual(low)
      expect(offer.askingPrice).toBeLessThanOrEqual(high)
      expect(Number.isInteger(offer.askingPrice)).toBe(true)
    }
  })

  it('never returns an item outside the catalog', () => {
    const subset = items.filter((i) => i.category === 'audio')
    const ids = new Set(subset.map((i) => i.id))
    for (let seed = 1; seed <= 300; seed++) {
      const { offer } = makeOffer(createInitialState(seed), subset)
      expect(ids.has(offer.def.id)).toBe(true)
    }
  })

  it('advances the rng state and chains deterministically', () => {
    const s0 = createInitialState(99)
    const first = makeOffer(s0, items)
    expect(first.rngState).not.toBe(s0.rngState)
    const s1 = { ...s0, rngState: first.rngState }
    const second = makeOffer(s1, items)
    const replay = makeOffer({ ...s0, rngState: first.rngState }, items)
    expect(second).toEqual(replay)
  })

  it('offers rare items less often than common ones, per item', () => {
    const counts = new Map<string, number>()
    let state = createInitialState(7)
    for (let i = 0; i < 6000; i++) {
      const { offer, rngState } = makeOffer(state, items)
      state = { ...state, rngState }
      counts.set(offer.def.id, (counts.get(offer.def.id) ?? 0) + 1)
    }
    const avg = (rarity: ItemDef['rarity']): number => {
      const group = items.filter((i) => i.rarity === rarity)
      return group.reduce((s, i) => s + (counts.get(i.id) ?? 0), 0) / group.length
    }
    expect(avg('rare')).toBeLessThan(avg('uncommon'))
    expect(avg('uncommon')).toBeLessThan(avg('common'))
  })

  it('throws on an empty catalog', () => {
    expect(() => makeOffer(createInitialState(1), [])).toThrow(RangeError)
  })
})
