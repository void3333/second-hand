import { describe, expect, it } from 'vitest'
import rawItems from '../data/items.json'
import { buyItem, scrapItem, scrapValue } from './actions'
import { answerAsk } from './haggle'
import { eventById, EVENTS, rollDailyEvent } from './events'
import { checkEnding, netWorth, PROSPER_NET_WORTH } from './endings'
import { completeGoals } from './goals'
import { deliverOrder, rollOrder } from './orders'
import { scavenge, SPOTS } from './scavenge'
import { availablePool, makeSellerQueue } from './sellers'
import { createInitialState } from './state'
import { endDay } from './day'
import type { GameState, ItemDef, Order, StockItem } from './types'
import { buyUpgrade, capacityFor, dateOf, LAST_DAY, moveTo, rentForWeek, repairDays, traffic } from './world'

const items = rawItems as readonly ItemDef[]
const byId = (id: string) => items.find((i) => i.id === id)
const first = items[0] as ItemDef

function rich(seed = 1): GameState {
  return createInitialState(seed, { money: 100000, reputation: 80 })
}

describe('world', () => {
  it('has a calendar from 1 Sep to 31 Dec 1999', () => {
    expect(dateOf(1)).toBe('01/09/1999')
    expect(dateOf(LAST_DAY)).toBe('31/12/1999')
  })

  it('charges half rent in the first two weeks, then grows', () => {
    expect(rentForWeek('garage', 1)).toBe(100)
    expect(rentForWeek('garage', 2)).toBe(105)
    expect(rentForWeek('garage', 3)).toBe(220)
    expect(rentForWeek('garage', 10)).toBeGreaterThan(rentForWeek('garage', 3))
  })

  it('scrapyard: frees the slot for a small refund and refuses units under repair', () => {
    const def = first
    const bought = buyItem(createInitialState(3), def, 50, { defectAdd: 0 })
    expect(bought.ok).toBe(true)
    if (!bought.ok) return
    const unit = bought.state.stock[0] as StockItem
    expect(scrapValue(def)).toBeGreaterThanOrEqual(1)
    const out = scrapItem(bought.state, unit.uid, scrapValue(def))
    expect(out.ok && out.state.stock).toHaveLength(0)
    expect(out.ok && out.state.money).toBe(bought.state.money + scrapValue(def))
    expect(scrapItem(bought.state, 'nope', 5)).toEqual({ ok: false, error: 'ITEM_NOT_FOUND' })
    const repairing = { ...bought.state, stock: [{ ...unit, repairDaysLeft: 2 }] }
    expect(scrapItem(repairing, unit.uid, 5)).toEqual({ ok: false, error: 'REPAIR_IN_PROGRESS' })
  })

  it('buys an upgrade once, enforcing money and place', () => {
    const s = rich()
    const r = buyUpgrade(s, 'shelves')
    expect(r.ok && r.state.capacity).toBe(capacityFor('garage', ['shelves']))
    if (!r.ok) throw new Error('x')
    expect(buyUpgrade(r.state, 'shelves')).toEqual({ ok: false, error: 'ALREADY_OWNED' })
    expect(buyUpgrade(s, 'alarm')).toEqual({ ok: false, error: 'LOCKED' })
    expect(buyUpgrade({ ...s, money: 1 }, 'lens')).toEqual({ ok: false, error: 'INSUFFICIENT_FUNDS' })
  })

  it('moves to the next place only in order, with money and reputation', () => {
    expect(moveTo(rich(), 'gallery')).toEqual({ ok: false, error: 'LOCKED' })
    expect(moveTo({ ...rich(), reputation: 10 }, 'shop')).toEqual({ ok: false, error: 'LOCKED' })
    expect(moveTo({ ...rich(), money: 10 }, 'shop')).toEqual({ ok: false, error: 'INSUFFICIENT_FUNDS' })
    const moved = moveTo(rich(), 'shop')
    expect(moved.ok && moved.state.capacity).toBe(capacityFor('shop', []))
  })

  it('bench speeds up repairs and traffic grows with place and upgrades', () => {
    const s = rich()
    expect(repairDays(s)).toBe(2)
    expect(repairDays({ ...s, upgrades: ['bench'] })).toBe(1)
    expect(traffic({ ...s, premises: 'shop', upgrades: ['phone', 'window'] }).buyers).toBeGreaterThan(traffic(s).buyers)
  })
})

describe('events', () => {
  it('is deterministic, counts down and respects fromDay', () => {
    const s = rich(3)
    expect(rollDailyEvent(s)).toEqual(rollDailyEvent(s))
    const running = rollDailyEvent({ ...s, event: { id: 'chuva', daysLeft: 2 } })
    expect(running.state.event).toEqual({ id: 'chuva', daysLeft: 1 })
    for (let seed = 1; seed <= 200; seed++) {
      const r = rollDailyEvent({ ...rich(seed), day: 2 })
      if (r.started) expect(eventById(r.started.id)?.fromDay ?? 1).toBeLessThanOrEqual(2)
    }
    expect(EVENTS.every((e) => e.weight > 0)).toBe(true)
  })
})

describe('sellers', () => {
  it('only offers allowed categories and no rares with a bad reputation', () => {
    const s = { ...rich(5), reputation: 10 }
    const pool = availablePool(s, items)
    expect(pool.every((i) => ['audio', 'video', 'games', 'phones', 'computing', 'toys'].includes(i.category))).toBe(true)
    expect(pool.some((i) => i.rarity === 'rare')).toBe(false)
  })

  it('builds a deterministic queue; shady sellers sometimes bring stolen units with clues', () => {
    const s = rich(9)
    expect(makeSellerQueue(s, items, 3)).toEqual(makeSellerQueue(s, items, 3))
    let stolen = 0
    let clues = 0
    let honestStolen = 0
    for (let seed = 1; seed <= 300; seed++) {
      for (const o of makeSellerQueue(rich(seed), items, 3).offers) {
        if (o.stolen) stolen++
        if (o.clue) clues++
        if (o.stolen && o.seller === 'honest') honestStolen++
        expect(o.askingPrice).toBeGreaterThan(0)
        if (o.clue) expect(o.stolen).toBe(true)
      }
    }
    expect(stolen).toBeGreaterThan(20)
    expect(clues).toBeGreaterThan(0)
    expect(honestStolen).toBe(0)
  })
})

describe('haggle', () => {
  const buyer = { id: 'b', stockUid: 's1', type: 'haggler', patience: 1, maxPrice: 100 } as const
  it('buys at or under max; counters once with a safe bid; then leaves', () => {
    expect(answerAsk(buyer, 100)).toEqual({ kind: 'buy', price: 100 })
    const c = answerAsk(buyer, 150)
    expect(c.kind).toBe('counter')
    if (c.kind !== 'counter') throw new Error('x')
    expect(c.bid).toBeLessThanOrEqual(100)
    expect(c.buyer.patience).toBe(0)
    expect(answerAsk(c.buyer, 150)).toEqual({ kind: 'leave' })
    expect(answerAsk(buyer, Number.NaN)).toEqual({ kind: 'leave' })
  })
})

function withUnit(flags: Partial<GameState['stock'][number]> = {}): GameState {
  const bought = buyItem(rich(2), first, 10)
  if (!bought.ok) throw new Error('x')
  return { ...bought.state, stock: bought.state.stock.map((u) => ({ ...u, ...flags })) }
}

describe('orders', () => {
  it('rolls orders for models in the pool, never past the max', () => {
    let any = false
    for (let seed = 1; seed <= 200; seed++) {
      const r = rollOrder(rich(seed), items)
      any ||= r.orders.length > 0
      expect(r.orders.length).toBeLessThanOrEqual(2)
    }
    expect(any).toBe(true)
  })

  it('delivers the right model for the premium; refuses fakes with a penalty', () => {
    const order: Order = { id: 'o1', defId: first.id, price: 500, deadline: 20 }
    const s = { ...withUnit(), orders: [order] }
    const uid = s.stock[0]?.uid as string
    const ok = deliverOrder(s, 'o1', uid)
    expect(ok.ok && ok.state.money).toBe(s.money + 500)
    expect(ok.ok && ok.state.orders).toHaveLength(0)
    const bad = deliverOrder({ ...s, stock: s.stock.map((u) => ({ ...u, isFake: true })) }, 'o1', uid)
    expect(bad.ok && bad.state.reputation).toBeLessThan(s.reputation)
    expect(bad.ok && bad.state.orders).toHaveLength(1)
    expect(deliverOrder(s, 'zzz', uid)).toEqual({ ok: false, error: 'ORDER_NOT_FOUND' })
    expect(deliverOrder({ ...s, orders: [{ ...order, defId: 'other' }] }, 'o1', uid)).toEqual({ ok: false, error: 'WRONG_ITEM' })
  })
})

describe('scavenge', () => {
  const allowed = ['audio', 'video', 'games', 'phones', 'computing', 'toys'] as const
  it('yields found / junk / injury, free units, and needs a free slot', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 300; seed++) {
      const r = scavenge(rich(seed), 'dump', items, allowed)
      if (!r.ok || !r.outcome) continue
      seen.add(r.outcome.kind)
      if (r.outcome.kind === 'found') {
        expect(r.state.stock).toHaveLength(1)
        expect(r.state.stock[0]?.paid).toBe(0)
        expect(r.state.money).toBe(rich(seed).money)
      }
    }
    expect([...seen].sort()).toEqual(['found', 'injury', 'junk'])
    const full = { ...rich(), capacity: 0 }
    expect(scavenge(full, SPOTS[0]?.id ?? '', items, allowed)).toEqual({ ok: false, error: 'STOCK_FULL' })
  })
})

describe('goals and endings', () => {
  it('completes met goals once, paying the reward', () => {
    const s = { ...rich(), stats: { ...rich().stats, bought: 1 } }
    const r = completeGoals(s)
    expect(r.done.map((g) => g.id)).toContain('first-buy')
    expect(completeGoals(r.state).done.map((g) => g.id)).not.toContain('first-buy')
  })

  it('ends the year with prosper or survivor, and shuts down at zero reputation', () => {
    const late = { ...rich(), day: LAST_DAY + 1, premises: 'shop' as const }
    expect(netWorth(late, byId)).toBeGreaterThanOrEqual(PROSPER_NET_WORTH)
    expect(checkEnding(late, byId)).toBe('prosper')
    // The same fortune in the garage is not enough: growing is part of winning.
    const garage = { ...late, premises: 'garage' as const, money: late.money + PROSPER_NET_WORTH - netWorth(late, byId) }
    expect(checkEnding(garage, byId)).toBe('survivor')
    expect(checkEnding({ ...late, money: 10 }, byId)).toBe('survivor')
    expect(checkEnding({ ...rich(), reputation: 0 }, byId)).toBe('shutdown')
    expect(checkEnding(rich(), byId)).toBeNull()
  })
})

describe('endDay', () => {
  it('pays rent on payday, evicts when short twice', () => {
    const payday = { ...rich(), day: 7 }
    const r = endDay(payday, byId, items)
    expect(r.notes[0]).toEqual({ kind: 'rent-paid', amount: 100 })
    expect(r.state.day).toBe(8)
    const broke = { ...payday, money: 5 }
    const forgiven = endDay(broke, byId, items)
    expect(forgiven.notes[0]?.kind).toBe('rent-forgiven')
    expect(endDay({ ...broke, graceUsed: true }, byId, items).ending).toBe('evicted')
  })

  it('advances repairs and decays heat', () => {
    const s = { ...withUnit({ hasDefect: true, repairDaysLeft: 1 }), heat: 10 }
    const r = endDay(s, byId, items)
    expect(r.state.stock[0]?.repaired).toBe(true)
    expect(r.state.heat).toBeLessThan(10)
  })

  it('seizes stolen units in an inspection and arrests when heat is high', () => {
    let seized = 0
    let arrested = 0
    for (let seed = 1; seed <= 400; seed++) {
      const base = { ...withUnit({ stolen: true }), rngState: seed, day: 20, event: null }
      const r = endDay(base, byId, items)
      if (r.notes.some((n) => n.kind === 'inspection-seized')) {
        seized++
        expect(r.state.stock).toHaveLength(0)
      }
      if (endDay({ ...base, heat: 90 }, byId, items).ending === 'arrested') arrested++
    }
    expect(seized).toBeGreaterThan(0)
    expect(arrested).toBeGreaterThan(0)
  })
})
