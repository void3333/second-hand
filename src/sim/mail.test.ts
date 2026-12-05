import { describe, expect, it } from 'vitest'
import { LATE_FEE, LATE_REP, actOnLetter, deliverMail, letterAction, pendingLetters } from './mail'
import type { Letter } from './mail'
import { createInitialState } from './state'
import type { GameState, ItemDef } from './types'

const items: ItemDef[] = [
  { id: 'a', name: 'Rádio', category: 'audio', basePrice: 50, rarity: 'common', defectChance: 0, fakeChance: 0, image: 'a.png' },
  { id: 'b', name: 'Fita', category: 'video', basePrice: 900, rarity: 'epic', defectChance: 0, fakeChance: 0, image: 'b.png' },
  { id: 'c', name: 'Toca', category: 'audio', basePrice: 200, rarity: 'uncommon', defectChance: 0, fakeChance: 0, image: 'c.png' },
]
const base = (): GameState => ({ ...createInitialState(5, { money: 500, capacity: 40 }), mailSeed: 777 })
const letter = (over: Partial<Letter>): Letter => ({ id: 'x', day: 3, kind: 'bill', from: 'Imóvel', subject: 's', body: 'b', done: false, opened: false, ...over })

describe('morning mail', () => {
  it('letters arrive over the weeks, and a story goes chapter by chapter', () => {
    let s = base()
    let total = 0
    let chain = 0
    for (let day = 2; day <= 60; day++) {
      s = { ...s, day, money: 2000, reputation: 60, soldCats: ['audio', 'video', 'games', 'phones', 'computing', 'photo', 'office', 'toys', 'tools', 'home', 'music', 'car'] }
      const r = deliverMail(s)
      const today = (r.state.inbox ?? []).filter((l) => l.day === day)
      total += today.length
      chain += today.filter((l) => l.kind === 'chain').length
      s = { ...r.state, inbox: (r.state.inbox ?? []).map((l) => ({ ...l, done: true })) }
    }
    expect(total).toBeGreaterThan(40)
    expect(chain).toBeGreaterThan(3)
    expect(Object.values(s.chainProgress ?? {}).some((p) => p.sent >= 2)).toBe(true)
  })

  it('a bill left unpaid costs 50% more the next morning, and some reputation', () => {
    const s = { ...base(), day: 4, inbox: [letter({ money: -40 })] }
    const r = deliverMail(s)
    expect(r.late).toHaveLength(1)
    expect(r.state.money).toBe(500 - Math.round(40 * (1 + LATE_FEE)))
    expect(r.state.reputation).toBe(s.reputation - LATE_REP)
    expect((r.state.inbox ?? []).some((l) => l.id === 'x')).toBe(false)
  })

  it('pay, collect, open a parcel, take a story reward; each only once', () => {
    let s: GameState = { ...base(), inbox: [letter({ id: 'p', money: -40 }), letter({ id: 'c', kind: 'order-payment', money: 30 }), letter({ id: 'k', kind: 'parcel', item: { category: 'audio', rarity: 'common' } }), letter({ id: 'r', kind: 'chain', reward: { kind: 'money', amount: 100 } })] }
    expect(pendingLetters(s)).toBe(4)
    expect(letterAction(s.inbox![0]!)).toBe('pay')
    const pay = actOnLetter(s, 'p', items, ['audio'])
    if (!pay.ok) throw new Error(pay.error)
    expect(pay.state.money).toBe(460)
    s = pay.state
    const again = actOnLetter(s, 'p', items, ['audio'])
    expect(again.ok && again.state.money).toBe(460)
    const col = actOnLetter(s, 'c', items, ['audio'])
    if (!col.ok) throw new Error(col.error)
    s = col.state
    expect(s.money).toBe(490)
    const parcel = actOnLetter(s, 'k', items, ['audio'])
    if (!parcel.ok) throw new Error(parcel.error)
    s = parcel.state
    expect(s.stock).toHaveLength(1)
    expect(s.stock[0]?.paid).toBe(0)
    const reward = actOnLetter(s, 'r', items, ['audio'])
    if (!reward.ok) throw new Error(reward.error)
    expect(reward.state.money).toBe(590)
    expect(pendingLetters(reward.state)).toBe(0)
  })

  it('cannot pay without the money', () => {
    const r = actOnLetter({ ...base(), money: 10, inbox: [letter({ money: -40 })] }, 'x', items, ['audio'])
    expect(r.ok).toBe(false)
  })
})
