import { describe, expect, it } from 'vitest'
import {
  advanceDay,
  buyItem,
  createInitialState,
  estimateValue,
  nextRandom,
  sellItem,
  startRepair,
} from './index'
import type { GameState, ItemDef, Result } from './index'

const radio: ItemDef = {
  id: 'radio-01',
  name: 'Portable cassette player',
  category: 'audio',
  basePrice: 100,
  rarity: 'common',
  defectChance: 0,
  fakeChance: 0,
  image: 'radio-01.png',
}
const defective: ItemDef = { ...radio, id: 'radio-02', defectChance: 1 }
const fake: ItemDef = { ...radio, id: 'radio-03', fakeChance: 1 }

function ok(result: Result): GameState {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`)
  return result.state
}

describe('rng', () => {
  it('is deterministic and within [0, 1)', () => {
    const [a, sa] = nextRandom(123)
    const [b, sb] = nextRandom(123)
    expect(a).toBe(b)
    expect(sa).toBe(sb)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(1)
  })
})

describe('buyItem', () => {
  it('adds the unit to stock and deducts money', () => {
    const s = ok(buyItem(createInitialState(1), radio, 60))
    expect(s.money).toBe(440)
    expect(s.stock).toHaveLength(1)
    expect(s.stock[0].defId).toBe('radio-01')
    expect(s.stock[0].paid).toBe(60)
  })

  it('does not mutate the previous state', () => {
    const before = createInitialState(1)
    buyItem(before, radio, 60)
    expect(before.money).toBe(500)
    expect(before.stock).toHaveLength(0)
  })

  it('fails with insufficient funds', () => {
    const r = buyItem(createInitialState(1, { money: 50 }), radio, 60)
    expect(r).toEqual({ ok: false, error: 'INSUFFICIENT_FUNDS' })
  })

  it('fails when stock is full', () => {
    let s = createInitialState(1, { capacity: 2 })
    s = ok(buyItem(s, radio, 10))
    s = ok(buyItem(s, radio, 10))
    expect(buyItem(s, radio, 10)).toEqual({ ok: false, error: 'STOCK_FULL' })
  })

  it('rejects invalid prices', () => {
    const s = createInitialState(1)
    expect(buyItem(s, radio, 0)).toEqual({ ok: false, error: 'INVALID_PRICE' })
    expect(buyItem(s, radio, -5)).toEqual({ ok: false, error: 'INVALID_PRICE' })
    expect(buyItem(s, radio, Number.NaN)).toEqual({ ok: false, error: 'INVALID_PRICE' })
  })

  it('assigns unique uids', () => {
    let s = createInitialState(1)
    s = ok(buyItem(s, radio, 10))
    s = ok(buyItem(s, radio, 10))
    expect(s.stock[0].uid).not.toBe(s.stock[1].uid)
  })

  it('respects defectChance and fakeChance extremes', () => {
    const d = ok(buyItem(createInitialState(7), defective, 10)).stock[0]
    expect(d.hasDefect).toBe(true)
    expect(d.isFake).toBe(false)
    const f = ok(buyItem(createInitialState(7), fake, 10)).stock[0]
    expect(f.isFake).toBe(true)
    expect(f.hasDefect).toBe(false)
  })

  it('is deterministic for the same seed', () => {
    const half: ItemDef = { ...radio, defectChance: 0.5, fakeChance: 0.5 }
    const a = ok(buyItem(createInitialState(42), half, 10))
    const b = ok(buyItem(createInitialState(42), half, 10))
    expect(a).toEqual(b)
  })
})

describe('repair', () => {
  function withDefective(): GameState {
    return ok(buyItem(createInitialState(1), defective, 40))
  }

  it('charges the cost and marks the repair in progress', () => {
    const s0 = withDefective()
    const s1 = ok(startRepair(s0, s0.stock[0].uid, 30, 2))
    expect(s1.money).toBe(s0.money - 30)
    expect(s1.stock[0].repairDaysLeft).toBe(2)
  })

  it('completes after the right number of days', () => {
    const s0 = withDefective()
    let s = ok(startRepair(s0, s0.stock[0].uid, 30, 2))
    s = advanceDay(s)
    expect(s.stock[0].hasDefect).toBe(true)
    expect(s.stock[0].repairDaysLeft).toBe(1)
    s = advanceDay(s)
    expect(s.stock[0].hasDefect).toBe(false)
    expect(s.stock[0].repaired).toBe(true)
    expect(s.stock[0].repairDaysLeft).toBe(0)
    expect(s.day).toBe(3)
  })

  it('fails when the unit has no defect', () => {
    const s0 = ok(buyItem(createInitialState(1), radio, 40))
    expect(startRepair(s0, s0.stock[0].uid, 10, 1)).toEqual({ ok: false, error: 'NOT_REPAIRABLE' })
  })

  it('fails with insufficient funds, unknown uid, or repair already running', () => {
    const s0 = withDefective()
    const uid = s0.stock[0].uid
    expect(startRepair({ ...s0, money: 5 }, uid, 30, 1)).toEqual({
      ok: false,
      error: 'INSUFFICIENT_FUNDS',
    })
    expect(startRepair(s0, 'nope', 30, 1)).toEqual({ ok: false, error: 'ITEM_NOT_FOUND' })
    const s1 = ok(startRepair(s0, uid, 30, 2))
    expect(startRepair(s1, uid, 30, 2)).toEqual({ ok: false, error: 'REPAIR_IN_PROGRESS' })
  })

  it('rejects invalid cost or days', () => {
    const s0 = withDefective()
    const uid = s0.stock[0].uid
    expect(startRepair(s0, uid, -1, 1)).toEqual({ ok: false, error: 'INVALID_REPAIR' })
    expect(startRepair(s0, uid, 10, 0)).toEqual({ ok: false, error: 'INVALID_REPAIR' })
    expect(startRepair(s0, uid, 10, 1.5)).toEqual({ ok: false, error: 'INVALID_REPAIR' })
  })
})

describe('sellItem', () => {
  it('removes the unit, adds money and rewards honest sales', () => {
    const s0 = ok(buyItem(createInitialState(1), radio, 60))
    const s1 = ok(sellItem(s0, s0.stock[0].uid, 100))
    expect(s1.money).toBe(500 - 60 + 100)
    expect(s1.stock).toHaveLength(0)
    expect(s1.reputation).toBe(51)
  })

  it('penalizes selling a defective unit', () => {
    const s0 = ok(buyItem(createInitialState(1), defective, 40))
    const s1 = ok(sellItem(s0, s0.stock[0].uid, 50))
    expect(s1.reputation).toBe(47)
  })

  it('penalizes selling a fake more heavily', () => {
    const s0 = ok(buyItem(createInitialState(1), fake, 40))
    const s1 = ok(sellItem(s0, s0.stock[0].uid, 50))
    expect(s1.reputation).toBe(40)
  })

  it('clamps reputation to 0..100', () => {
    const low = ok(buyItem(createInitialState(1, { reputation: 3 }), fake, 40))
    expect(ok(sellItem(low, low.stock[0].uid, 10)).reputation).toBe(0)
    const high = ok(buyItem(createInitialState(1, { reputation: 100 }), radio, 40))
    expect(ok(sellItem(high, high.stock[0].uid, 10)).reputation).toBe(100)
  })

  it('cannot sell while repairing, unknown uid, or invalid price', () => {
    const s0 = ok(buyItem(createInitialState(1), defective, 40))
    const uid = s0.stock[0].uid
    const s1 = ok(startRepair(s0, uid, 10, 2))
    expect(sellItem(s1, uid, 50)).toEqual({ ok: false, error: 'REPAIR_IN_PROGRESS' })
    expect(sellItem(s0, 'nope', 50)).toEqual({ ok: false, error: 'ITEM_NOT_FOUND' })
    expect(sellItem(s0, uid, 0)).toEqual({ ok: false, error: 'INVALID_PRICE' })
  })

  it('frees a stock slot', () => {
    let s = createInitialState(1, { capacity: 1 })
    s = ok(buyItem(s, radio, 10))
    expect(buyItem(s, radio, 10)).toEqual({ ok: false, error: 'STOCK_FULL' })
    s = ok(sellItem(s, s.stock[0].uid, 20))
    expect(buyItem(s, radio, 10).ok).toBe(true)
  })
})

describe('estimateValue', () => {
  it('values fake < defective < good', () => {
    const good = ok(buyItem(createInitialState(1), radio, 10)).stock[0]
    const bad = ok(buyItem(createInitialState(1), defective, 10)).stock[0]
    const fk = ok(buyItem(createInitialState(1), fake, 10)).stock[0]
    expect(estimateValue(radio, good)).toBe(100)
    expect(estimateValue(defective, bad)).toBe(60)
    expect(estimateValue(fake, fk)).toBe(25)
  })
})
