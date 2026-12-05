import { describe, expect, it } from 'vitest'
import { buyItem } from './actions'
import { createInitialState } from './state'
import { finishTension, startTension, tensionPlan } from './tension'
import type { Tension } from './tension'
import type { GameState, ItemDef } from './types'

const items: ItemDef[] = [
  { id: 'r', name: 'Rádio', category: 'audio', basePrice: 80, rarity: 'common', defectChance: 0, fakeChance: 0, image: 'r.png' },
  { id: 't', name: 'TV', category: 'video', basePrice: 300, rarity: 'uncommon', defectChance: 0, fakeChance: 0, image: 't.png' },
]
const byId = (id: string) => items.find((d) => d.id === id)
const base = (): GameState => {
  let s = createInitialState(9, { money: 1000, capacity: 40 })
  for (const d of [items[0]!, items[1]!, items[0]!]) {
    const r = buyItem(s, d, 10)
    if (!r.ok) throw new Error(r.error)
    s = r.state
  }
  return s
}
const ev = (kind: Tension['event']['kind']) => ({ kind, title: kind, intro: 'i', seconds: 10, task: 'clicar' as const, success: 'ok', fail: 'falhou', clues: [] })

describe('tension events', () => {
  it('none before day 3; most days have one, in a rush hour', () => {
    expect(tensionPlan(1, 2)).toBeNull()
    const days = Array.from({ length: 60 }, (_, i) => tensionPlan(77, i + 3))
    const on = days.filter((m): m is number => m !== null)
    expect(on.length).toBeGreaterThan(25)
    for (const m of on) expect((m >= 11 * 60 + 30 && m < 14 * 60) || (m >= 17 * 60 && m < 19 * 60)).toBe(true)
  })

  it('start picks a target on display, offers for the move, answers for the rival', () => {
    const s = base()
    const r = startTension(s, items, ['audio', 'video'], 'clear')
    expect(r.tension.event.seconds).toBeGreaterThan(0)
    if (r.tension.targetUid) expect(s.stock.find((u) => u.uid === r.tension.targetUid)?.stand).toBeDefined()
  })

  it('thief: enough clicks save the piece, too few lose it', () => {
    const s = base()
    const target = s.stock[0]!
    const t: Tension = { event: ev('ladrao'), targetUid: target.uid, need: 5 }
    expect(finishTension(s, t, { clicks: 5 }, byId).ok).toBe(true)
    const lost = finishTension(s, t, { clicks: 2 }, byId)
    expect(lost.ok).toBe(false)
    expect(lost.state.stock.some((u) => u.uid === target.uid)).toBe(false)
  })

  it('inspection seizes only stolen pieces left on display', () => {
    const s = base()
    const stolen = { ...s, stock: s.stock.map((u, i) => (i < 2 ? { ...u, stolen: true } : u)) }
    const hidden = { ...stolen, stock: stolen.stock.map((u, i) => (i === 0 ? { ...u, stand: undefined, standSlot: undefined } : u)) }
    const r = finishTension(hidden, { event: ev('fiscal') }, {}, byId)
    expect(r.ok).toBe(false)
    expect(r.lost).toEqual([hidden.stock[1]!.uid])
    expect(r.state.money).toBeLessThan(hidden.money)
    const clean = finishTension({ ...hidden, stock: hidden.stock.map((u) => ({ ...u, stand: undefined, standSlot: undefined })) }, { event: ev('fiscal') }, {}, byId)
    expect(clean.ok).toBe(true)
  })

  it('leak: moving the piece off its slot saves it', () => {
    const s = base()
    const u = s.stock[0]!
    const t: Tension = { event: ev('goteira'), targetUid: u.uid, targetStand: u.stand, targetSlot: u.standSlot }
    expect(finishTension(s, t, {}, byId).ok).toBe(false)
    const moved = { ...s, stock: s.stock.map((x) => (x.uid === u.uid ? { ...x, stand: undefined, standSlot: undefined } : x)) }
    expect(finishTension(moved, t, {}, byId).ok).toBe(true)
  })

  it('neighbour boxes: picking one buys it at the offer price; blackout lost empties the shop', () => {
    const s = base()
    const t: Tension = { event: ev('mudanca'), offers: [{ defId: 't', price: 90 }] }
    const r = finishTension(s, t, { choice: 0 }, byId)
    expect(r.ok).toBe(true)
    expect(r.state.money).toBe(s.money - 90)
    expect(r.state.stock.at(-1)?.paid).toBe(90)
    expect(finishTension(s, t, {}, byId).ok).toBe(false)
    expect(finishTension(s, { event: ev('blecaute'), need: 8 }, { clicks: 3 }, byId).clearCustomers).toBe(true)
  })
})
