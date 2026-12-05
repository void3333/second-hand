import { describe, expect, it } from 'vitest'
import rawItems from '../data/items.json'
import { buyItem } from './actions'
import { BUYER_TYPES, generateBuyers, willBuy } from './buyers'
import { createInitialState } from './state'
import type { GameState, ItemDef } from './types'

const items = rawItems as readonly ItemDef[]
const byId = (id: string) => items.find((i) => i.id === id)

function stocked(seed: number, units: number): GameState {
  let state = createInitialState(seed, { money: 1_000_000, capacity: 10 })
  for (let i = 0; i < units; i++) {
    const r = buyItem(state, items[i] as ItemDef, 10)
    if (r.ok) state = r.state
  }
  return state
}

describe('generateBuyers', () => {
  it('an empty shop still gets customers: they choose from the window when they walk in', () => {
    const r = generateBuyers(createInitialState(1), byId)
    expect(r.buyers.length).toBeGreaterThan(0)
    for (const b of r.buyers) {
      expect(b.stockUid).toBe('')
      expect(b.priceFraction).toBeGreaterThan(0)
    }
  })

  it('is deterministic and each buyer targets a different unit', () => {
    const state = stocked(7, 5)
    const a = generateBuyers(state, byId, 3)
    expect(a).toEqual(generateBuyers(state, byId, 3))
    expect(new Set(a.buyers.map((b) => b.stockUid)).size).toBe(3)
  })

  it('never sends two buyers for the same unit; the rest choose on arrival', () => {
    const buyers = generateBuyers(stocked(3, 1), byId, 5).buyers
    expect(buyers).toHaveLength(5)
    expect(buyers.filter((b) => b.stockUid !== '')).toHaveLength(1)
  })

  it('skips units under repair', () => {
    const state = stocked(3, 2)
    const busy = {
      ...state,
      stock: state.stock.map((s, i) => (i === 0 ? { ...s, repairDaysLeft: 2 } : s)),
    }
    for (const b of generateBuyers(busy, byId, 5).buyers) {
      expect(b.stockUid).not.toBe(busy.stock[0]?.uid)
    }
  })

  it('keeps maxPrice within the range of the buyer type', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = stocked(seed, 6)
      for (const b of generateBuyers(state, byId, 3).buyers) {
        const unit = state.stock.find((s) => s.uid === b.stockUid)
        const def = byId(unit?.defId ?? '') as ItemDef
        const rules = BUYER_TYPES[b.type]
        expect(b.maxPrice).toBeGreaterThanOrEqual(Math.round(def.basePrice * rules.maxMin))
        expect(b.maxPrice).toBeLessThanOrEqual(Math.round(def.basePrice * rules.maxMax))
        expect(b.patience).toBe(rules.patience)
      }
    }
  })

  it('collectors only want uncommon/rare units', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 300; seed++) {
      const state = stocked(seed, 8)
      for (const b of generateBuyers(state, byId, 3).buyers) {
        seen.add(b.type)
        if (b.type !== 'collector') continue
        const unit = state.stock.find((s) => s.uid === b.stockUid)
        expect(byId(unit?.defId ?? '')?.rarity).not.toBe('common')
      }
    }
    expect([...seen].sort()).toEqual(['collector', 'haggler', 'hurried'])
  })

  it('never makes a collector when the stock has only common units', () => {
    const common = items.filter((i) => i.rarity === 'common')
    for (let seed = 1; seed <= 100; seed++) {
      let state = createInitialState(seed, { money: 1_000_000, capacity: 10 })
      for (const def of common.slice(0, 4)) {
        const r = buyItem(state, def, 10)
        if (r.ok) state = r.state
      }
      for (const b of generateBuyers(state, byId, 3).buyers) expect(b.type).not.toBe('collector')
    }
  })

  it('advances the rng and gives unique ids', () => {
    const state = stocked(9, 4)
    const r = generateBuyers(state, byId, 2)
    expect(r.rngState).not.toBe(state.rngState)
    expect(new Set(r.buyers.map((b) => b.id)).size).toBe(r.buyers.length)
  })
})

describe('willBuy', () => {
  const buyer = { id: 'x', stockUid: 's1', type: 'haggler', patience: 3, maxPrice: 100 } as const
  it('accepts asks up to maxPrice and refuses above or invalid', () => {
    expect(willBuy(buyer, 100)).toBe(true)
    expect(willBuy(buyer, 101)).toBe(false)
    expect(willBuy(buyer, 0)).toBe(false)
    expect(willBuy(buyer, Number.NaN)).toBe(false)
  })
})

describe('arrivals through the day', () => {
  it('spreads customers from the morning to the late afternoon, in order', async () => {
    const { scheduleArrivals, ARRIVAL_WINDOW } = await import('./buyers')
    const buyers = Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, stockUid: `u${i}`, type: 'haggler' as const, patience: 2, maxPrice: 50 }))
    const out = scheduleArrivals(buyers, 42)
    const times = out.map((b) => b.arriveAt ?? 0)
    expect(times[0]).toBe(ARRIVAL_WINDOW.from)
    expect(times.every((t) => t >= ARRIVAL_WINDOW.from && t <= ARRIVAL_WINDOW.to)).toBe(true)
    expect([...times].sort((a, b) => a - b)).toEqual(times)
    expect(times.at(-1)).toBeGreaterThan(15 * 60)
    expect(scheduleArrivals(buyers, 42)).toEqual(out)
  })
})
