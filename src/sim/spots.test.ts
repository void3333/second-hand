import { describe, expect, it } from 'vitest'
import { generateBuyers } from './buyers'
import { shelfSize } from './shelf'
import { WINDOW_SPOTS, spotBonus, spotOf, spotZones } from './spots'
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
const unit = (uid: string, defId: string, x: number, y = 0, w = 2, h = 2): StockItem =>
  ({ uid, defId, paid: 10, hasDefect: false, isFake: false, stolen: false, repairDaysLeft: 0, slot: { x, y, w, h } }) as unknown as StockItem

describe('window spots (door, spotlight, register)', () => {
  const base = createInitialState(7)
  const cols = shelfSize(base.capacity).cols
  const z = spotZones(cols)
  const cells = { door: z.door.x, spotlight: z.spotlight.x, register: z.register.x + z.register.w - 2 }

  it('door on the left, register on the right, spotlight in the middle, all in the window band', () => {
    expect(z.door.x).toBe(0)
    expect(z.register.x + z.register.w).toBe(cols)
    expect(z.spotlight.x).toBeGreaterThan(z.door.x + z.door.w - 1)
    expect(z.spotlight.x + z.spotlight.w).toBeLessThanOrEqual(z.register.x)
    for (const r of Object.values(z)) expect(r.y).toBe(0)
  })

  it('items of any size count when they touch the spot area', () => {
    const s: GameState = {
      ...base,
      stock: [unit('a', 'rare', z.spotlight.x - 2, 0, 4, 4), unit('b', 'cheap', 0, 6), unit('c', 'cheap', z.register.x + 1, 1, 4, 2)],
    }
    expect(spotOf(s, s.stock[0]!)).toBe('spotlight')
    expect(spotOf(s, s.stock[1]!)).toBeNull()
    expect(spotOf(s, s.stock[2]!)).toBe('register')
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
      const s: GameState = { ...base, rngState: seed, stock: [unit('door', 'cheap', cells.door), unit('back', 'cheap', 2, 8)] }
      const r = generateBuyers(s, byId, 1)
      if (r.buyers[0]?.stockUid === 'door') atDoor++
    }
    expect(atDoor).toBeGreaterThan(200)
  })
})
