import { describe, expect, it } from 'vitest'
import { generateBuyers } from './buyers'
import { shelfSize } from './shelf'
import { WINDOW_SPOTS, spotBonus, spotCells, spotOf } from './spots'
import { createInitialState } from './state'
import type { GameState, ItemDef, StockItem } from './types'

const def = (over: Partial<ItemDef>): ItemDef =>
  ({ id: 'x', name: 'X', category: 'games', basePrice: 50, rarity: 'common', defectChance: 0, fakeChance: 0, image: 'x.png', ...over }) as ItemDef
const DEFS: Record<string, ItemDef> = {
  cheap: def({ id: 'cheap', basePrice: 40, category: 'audio' }),
  rare: def({ id: 'rare', basePrice: 400, category: 'video', rarity: 'rare' }),
  small: def({ id: 'small', basePrice: 150, category: 'games' }),
}
const byId = (id: string) => DEFS[id]
const unit = (uid: string, defId: string, x: number, y = 0, w = 1): StockItem =>
  ({ uid, defId, paid: 10, hasDefect: false, isFake: false, stolen: false, repairDaysLeft: 0, slot: { x, y, w, h: 1 } }) as unknown as StockItem

describe('window spots (door, spotlight, register)', () => {
  const base = createInitialState(7)
  const cols = shelfSize(base.capacity).cols
  const cells = spotCells(cols)

  it('door is the first cell, register the last, spotlight in the middle', () => {
    expect(cells.door).toBe(0)
    expect(cells.register).toBe(cols - 1)
    expect(cells.spotlight).toBeGreaterThan(0)
    expect(cells.spotlight).toBeLessThan(cols - 1)
  })

  it('a unit is on a spot when its footprint covers the spot cell of the window row', () => {
    const s: GameState = { ...base, stock: [unit('a', 'rare', cells.spotlight - 1, 0, 2), unit('b', 'cheap', 0, 1)] }
    expect(spotOf(s, s.stock[0]!)).toBe('spotlight')
    expect(spotOf(s, s.stock[1]!)).toBeNull()
  })

  it('only the right kind of item gets the bonus', () => {
    const s: GameState = { ...base, stock: [unit('r', 'rare', cells.spotlight), unit('c', 'cheap', cells.register), unit('d', 'small', cells.door)] }
    expect(spotBonus(s, 'r', byId)).toBe(WINDOW_SPOTS.spotlight.price)
    expect(spotBonus(s, 'c', byId)).toBe(0) // audio is not small
    expect(spotBonus(s, 'd', byId)).toBe(0) // R$ 150 is no impulse buy
  })

  it('a cheap item by the door draws more customers than the same item at the back', () => {
    let atDoor = 0
    for (let seed = 1; seed <= 300; seed++) {
      const s: GameState = { ...base, rngState: seed, stock: [unit('door', 'cheap', cells.door), unit('back', 'cheap', 1, 2)] }
      const r = generateBuyers(s, byId, 1)
      if (r.buyers[0]?.stockUid === 'door') atDoor++
    }
    expect(atDoor).toBeGreaterThan(200)
  })
})
