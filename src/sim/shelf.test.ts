import { describe, expect, it } from 'vitest'
import { buyItem } from './actions'
import { generateBuyers } from './buyers'
import { WINDOW_ROWS, autoArrange, dropItem, fits, footprintOf, moveItem, normalizeShelf, planDrop, shelfSize, spotFor } from './shelf'
import { createInitialState } from './state'
import { bonusFor, comboBonus, findCombos, shelfScore } from './synergy'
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

  it('places a bought unit with its footprint and never overlaps', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, tv)
    s = buy(s, radio)
    s = buy(s, game)
    const slots = s.stock.map((u) => u.slot)
    expect(slots.every((x) => x !== undefined)).toBe(true)
    expect(s.stock[0]?.slot).toMatchObject({ w: 4, h: 4 })
    const size = shelfSize(s.capacity)
    s.stock.forEach((u, i) => {
      const others = s.stock.filter((_, j) => j !== i).flatMap((o) => (o.slot ? [o.slot] : []))
      expect(u.slot && fits(size, others, u.slot)).toBe(true)
    })
  })

  it('refuses a purchase when there is no room even with free count', () => {
    let s = createInitialState(1, { money: 1000, capacity: 3 })
    // 3 slots -> 4x3 base cells: two 2x2 TVs fill it, the third has no room (count still free).
    s = buy(s, tv)
    s = buy(s, tv)
    expect(spotFor(s, tv)).toBeNull()
    expect(buyItem(s, tv, 10)).toEqual({ ok: false, error: 'STOCK_FULL' })
  })

  it('moves and rotates a unit, rejecting overlaps and out-of-bounds', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, radio)
    s = buy(s, game)
    const radioUid = s.stock[0]?.uid ?? ''
    const gameUid = s.stock[1]?.uid ?? ''
    const free = moveItem(s, radioUid, 0, 2, false)
    expect(free.ok && free.state.stock[0]?.slot).toEqual({ x: 0, y: 2, w: 4, h: 2 })
    const spun = moveItem(s, radioUid, 0, 2, true)
    expect(spun.ok && spun.state.stock[0]?.slot).toEqual({ x: 0, y: 2, w: 2, h: 4 })
    const target = s.stock[1]?.slot
    expect(moveItem(s, radioUid, target?.x ?? 0, target?.y ?? 0, false)).toEqual({ ok: false, error: 'NO_SPACE' })
    expect(moveItem(s, gameUid, -1, 0, false)).toEqual({ ok: false, error: 'NO_SPACE' })
    expect(moveItem(s, gameUid, 99, 99, false)).toEqual({ ok: false, error: 'NO_SPACE' })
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

  it('autoArrange groups categories and keeps everything on the shelf', () => {
    let s = createInitialState(1, { money: 1000, capacity: 10 })
    for (const d of [game, radio, game, radio, game]) s = buy(s, d)
    const arranged = autoArrange(s, byId)
    expect(arranged.stock).toHaveLength(5)
    expect(arranged.stock.every((u) => u.slot)).toBe(true)
    const combos = findCombos(arranged.stock, byId)
    expect(combos.map((c) => c.uids.length).sort()).toEqual([2, 3])
  })
})

describe('combos and window', () => {
  it('bonus grows with group size', () => {
    expect([1, 2, 3, 4, 5, 9].map(comboBonus)).toEqual([0, 0.02, 0.04, 0.07, 0.1, 0.1])
  })

  it('only same-category units that touch make a combo', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, game)
    s = buy(s, game)
    s = buy(s, radio)
    const [a, b, c] = s.stock
    const apart = {
      ...s,
      stock: [
        { ...a, slot: { x: 0, y: 1, w: 1, h: 1 } },
        { ...b, slot: { x: 2, y: 1, w: 1, h: 1 } },
        c,
      ].filter((u) => u !== undefined),
    } as GameState
    expect(findCombos(apart.stock, byId)).toEqual([])
    const touching = {
      ...apart,
      stock: apart.stock.map((u) => (u.uid === b?.uid ? { ...u, slot: { x: 1, y: 1, w: 1, h: 1 } } : u)),
    } as GameState
    const combos = findCombos(touching.stock, byId)
    expect(combos).toHaveLength(1)
    expect(bonusFor(combos, a?.uid ?? '')).toBe(0.02)
    expect(bonusFor(combos, c?.uid ?? '')).toBe(0)
  })

  it('score rises when units are grouped', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, game)
    s = buy(s, game)
    const scattered = moveItem(s, s.stock[1]?.uid ?? '', 4, 2, false)
    const together = shelfScore(s, byId).score
    expect(scattered.ok && shelfScore(scattered.state, byId).score).toBeLessThan(together)
  })

  it('window units are picked more often by customers', () => {
    let s = createInitialState(1, { money: 1000, capacity: 8 })
    s = buy(s, game)
    s = buy(s, game)
    const front = s.stock[0]?.uid
    const back = moveItem(s, s.stock[1]?.uid ?? '', 0, WINDOW_ROWS, false)
    if (!back.ok) throw new Error('move failed')
    let frontPicks = 0
    let backPicks = 0
    for (let seed = 1; seed <= 400; seed++) {
      const r = generateBuyers({ ...back.state, rngState: seed * 7919 }, byId, 1)
      const uid = r.buyers[0]?.stockUid
      if (uid === front) frontPicks++
      else if (uid) backPicks++
    }
    expect(frontPicks).toBeGreaterThan(backPicks * 1.4)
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
