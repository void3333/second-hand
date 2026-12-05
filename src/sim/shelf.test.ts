import { describe, expect, it } from 'vitest'
import { buyItem } from './actions'
import { dropItem, footprintOf, normalizeShelf, planDrop, shelfSize } from './shelf'
import { createInitialState } from './state'
import { comboBonus } from './synergy'
import type { GameState, ItemDef } from './types'

function def(id: string, category: ItemDef['category'], rarity: ItemDef['rarity'] = 'common'): ItemDef {
  return { id, name: id, category, basePrice: 100, rarity, defectChance: 0, fakeChance: 0, image: `${id}.png` }
}

const radio = def('radio', 'audio') // 2x1
const tv = def('tv', 'video') // 2x2
const game = def('game', 'games') // 1x1
const defs = [radio, tv, game]
const byId = (id: string) => defs.find((d) => d.id === id)

function buy(state: GameState, d: ItemDef): GameState {
  const r = buyItem(state, d, 10)
  if (!r.ok) throw new Error(r.error)
  return r.state
}

describe('shelf grid', () => {
  it('grows with capacity and is empty at zero', () => {
    expect(shelfSize(0)).toEqual({ cols: 0, rows: 0 })
    const small = shelfSize(6)
    const big = shelfSize(30)
    expect(small.cols * small.rows).toBeGreaterThanOrEqual(6 * 2)
    expect(big.cols * big.rows).toBeGreaterThan(small.cols * small.rows)
  })




  it('normalizeShelf places units from an old save', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, tv)
    s = buy(s, radio)
    const old = { ...s, stock: s.stock.map((u) => ({ ...u, slot: undefined })) }
    const fixed = normalizeShelf(old, byId)
    expect(fixed.stock.every((u) => u.slot)).toBe(true)
    expect(fixed.stock[0]?.slot).toMatchObject(footprintOf(tv))
    expect(normalizeShelf(fixed, byId)).toBe(fixed)
  })

})

describe('combos and window', () => {
  it('bonus grows with group size', () => {
    expect([1, 2, 3, 4, 5, 9].map(comboBonus)).toEqual([0, 0.02, 0.04, 0.07, 0.1, 0.1])
  })



})

describe('drop: move or swap', () => {
  function place(state: GameState, uid: string, x: number, y: number, w: number, h: number): GameState {
    return { ...state, stock: state.stock.map((s) => (s.uid === uid ? { ...s, slot: { x, y, w, h } } : s)) }
  }
  function two(): { s: GameState; a: string; b: string } {
    let s = createInitialState(7)
    s = buy(buy(s, game), game)
    const [a, b] = s.stock.map((u) => u.uid) as [string, string]
    s = place(place(s, a, 0, 0, 1, 1), b, 2, 0, 1, 1)
    return { s, a, b }
  }

  it('moves to a free spot', () => {
    const { s, a } = two()
    expect(planDrop(s, a, { x: 1, y: 0, w: 1, h: 1 }).kind).toBe('move')
    const r = dropItem(s, a, 1, 0, false)
    expect(r.ok && r.state.stock.find((u) => u.uid === a)?.slot).toEqual({ x: 1, y: 0, w: 1, h: 1 })
  })

  it('swaps two units when dropped on one that fits back', () => {
    const { s, a, b } = two()
    const plan = planDrop(s, a, { x: 2, y: 0, w: 1, h: 1 })
    expect(plan.kind).toBe('swap')
    const r = dropItem(s, a, 2, 0, false)
    if (!r.ok) throw new Error('expected ok')
    expect(r.state.stock.find((u) => u.uid === a)?.slot).toEqual({ x: 2, y: 0, w: 1, h: 1 })
    expect(r.state.stock.find((u) => u.uid === b)?.slot).toEqual({ x: 0, y: 0, w: 1, h: 1 })
  })

  it('is blocked outside the shelf or over two units', () => {
    const { s, a } = two()
    expect(planDrop(s, a, { x: -1, y: 0, w: 1, h: 1 }).kind).toBe('blocked')
    const size = shelfSize(s.capacity)
    expect(planDrop(s, a, { x: size.cols, y: 0, w: 1, h: 1 }).kind).toBe('blocked')
    expect(dropItem(s, a, 0.5, 0, false).ok).toBe(false)
  })
})

describe('fine grid migration', () => {
  it('old saves (1 cell per item) grow 2× in place', () => {
    const s = createInitialState(1, { capacity: 40 })
    const old = { ...s, shelfGrid: undefined, stock: [{ uid: 'a', defId: 'x', slot: { x: 1, y: 0, w: 2, h: 1 } }] } as unknown as typeof s
    const fixed = normalizeShelf(old, () => undefined)
    expect(fixed.shelfGrid).toBe(2)
    expect(fixed.stock[0]?.slot).toEqual({ x: 2, y: 0, w: 4, h: 2 })
  })
})
