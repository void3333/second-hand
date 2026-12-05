import { describe, expect, it } from 'vitest'
import { buyItem } from './actions'
import { generateBuyers } from './buyers'
import { createInitialState } from './state'
import { autoFillStands, bestStand, exposeUnit, normalizeStands, standFits, standSlots, standUnits, storeUnit, totalStandSlots } from './stands'
import { findCombos } from './synergy'
import { spotBonus } from './spots'
import type { GameState, ItemDef } from './types'

function def(id: string, category: ItemDef['category'], basePrice = 150, rarity: ItemDef['rarity'] = 'common'): ItemDef {
  return { id, name: id, category, basePrice, rarity, defectChance: 0, fakeChance: 0, image: `${id}.png` }
}

const cheap = def('cheap', 'audio', 50)
const rare = def('rare', 'video', 900, 'rare')
const toy = def('toy', 'toys', 150)
const radio = def('radio', 'audio', 150)
const defs = [cheap, rare, toy, radio]
const byId = (id: string) => defs.find((d) => d.id === id)

function buy(s: GameState, d: ItemDef): GameState {
  const r = buyItem(s, d, 10)
  if (!r.ok) throw new Error(r.error)
  return r.state
}

const base = () => createInitialState(3, { money: 5000, capacity: 40 })

describe('window furniture (vitrine) and stockroom (depósito)', () => {
  it('the garage has 9 slots; the Vitrine upgrade adds two to the front shelf', () => {
    expect(totalStandSlots(base())).toBe(9)
    expect(standSlots({ ...base(), upgrades: ['window'] }, 'front')).toBe(standSlots(base(), 'front') + 2)
  })

  it('a bought unit goes straight to the piece that fits it best', () => {
    let s = buy(base(), rare)
    expect(s.stock[0]).toMatchObject({ stand: 'spotlight', standSlot: 0 })
    s = buy(s, toy)
    expect(s.stock[1]?.stand).toBe('register')
    s = buy(s, cheap)
    expect(s.stock[2]?.stand).toBe('door')
    s = buy(s, radio)
    expect(s.stock[3]?.stand).toBe('front')
  })

  it('when the window is full, new units wait in the stockroom', () => {
    let s = base()
    for (let i = 0; i < 12; i++) s = buy(s, radio)
    expect(s.stock.filter((u) => u.stand).length).toBe(standSlots(s, 'front'))
    expect(s.stock.some((u) => u.stand === undefined)).toBe(true)
  })

  it('customers only pick units on display', () => {
    let s = buy(base(), radio)
    s = buy(s, radio)
    const r = storeUnit(s, s.stock[0]!.uid)
    if (!r.ok) throw new Error(r.error)
    for (let seed = 1; seed < 60; seed++) {
      const out = generateBuyers({ ...r.state, rngState: seed * 7919 }, byId, 2)
      for (const b of out.buyers) expect([r.state.stock[1]!.uid, '']).toContain(b.stockUid)
    }
  })

  it('placing on a taken slot swaps; storing frees the slot', () => {
    let s = buy(base(), radio)
    s = buy(s, radio)
    const [a, b] = s.stock
    const r = exposeUnit(s, b!.uid, a!.stand!, a!.standSlot)
    if (!r.ok) throw new Error(r.error)
    expect(r.state.stock.find((u) => u.uid === b!.uid)).toMatchObject({ stand: a!.stand, standSlot: a!.standSlot })
    expect(r.state.stock.find((u) => u.uid === a!.uid)).toMatchObject({ stand: b!.stand, standSlot: b!.standSlot })
    const back = storeUnit(r.state, a!.uid)
    if (!back.ok) throw new Error(back.error)
    expect(back.state.stock.find((u) => u.uid === a!.uid)?.stand).toBeUndefined()
  })

  it('same category on the same piece is a combo; the special pieces give their bonus only to items that fit', () => {
    let s = base()
    for (let i = 0; i < 3; i++) s = buy(s, radio)
    expect(findCombos(s.stock, byId)[0]?.uids.length).toBe(3)
    const onDoor = exposeUnit(s, s.stock[0]!.uid, 'door', 0)
    if (!onDoor.ok) throw new Error(onDoor.error)
    expect(spotBonus(onDoor.state, s.stock[0]!.uid, byId)).toBe(0) // R$ 150 is not an impulse buy
    let c = buy(base(), cheap)
    expect(spotBonus(c, c.stock[0]!.uid, byId)).toBeGreaterThan(0)
    c = buy(c, rare)
    expect(spotBonus(c, c.stock[1]!.uid, byId)).toBeGreaterThan(0)
    expect(standFits('register', toy)).toBe(true)
    expect(standFits('register', radio)).toBe(false)
  })

  it('auto-fill puts the rarest under the light and never shows a unit under repair', () => {
    let s = base()
    for (let i = 0; i < 9; i++) s = buy(s, radio)
    s = buy(s, rare)
    s = { ...s, stock: s.stock.map((u) => ({ ...u, stand: undefined, standSlot: undefined })) }
    s = { ...s, stock: s.stock.map((u, i) => (i === 0 ? { ...u, repairDaysLeft: 2 } : u)) }
    const filled = autoFillStands(s, byId)
    expect(standUnits(filled, 'spotlight')[0]?.defId).toBe('rare')
    expect(filled.stock[0]?.stand).toBeUndefined()
    expect(bestStand(filled, radio)).toBeNull()
  })

  it('normalize drops impossible slots (moved to a smaller place, two in one slot)', () => {
    let s = buy(base(), radio)
    s = { ...s, stock: [...s.stock, { ...s.stock[0]!, uid: 'dup' }, { ...s.stock[0]!, uid: 'far', standSlot: 99 }] }
    const n = normalizeStands(s)
    expect(n.stock.filter((u) => u.stand !== undefined)).toHaveLength(1)
  })
})
