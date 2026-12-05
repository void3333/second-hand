import { beforeEach, describe, expect, it, vi } from 'vitest'
import { onGameEvent } from './events'
import { LAST_DAY } from '../sim'
import { useGameStore } from './gameStore'

// Node has no localStorage: a tiny in-memory stand-in so autosave is exercised.
const memory = new Map<string, string>()
;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
}

const store = () => useGameStore.getState()

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(1000) // fixed seed: no flaky runs
  memory.clear()
  store().newGame()
})

/** A simple shopkeeper: haggles for 70%, inspects, sells at table price. */
function playOneDay(): void {
  const s = store()
  if (s.modal) s.setModal(null)
  for (let guard = 0; guard < 8 && store().sellers[0]; guard++) {
    const offer = store().sellers[0]
    const neg = store().negotiation
    if (!offer || !neg) break
    if (store().game.money < neg.ask || store().game.stock.length >= store().game.capacity) {
      store().declineOffer()
    } else {
      store().counter(Math.round(neg.ask * 0.75))
      if (store().sellers[0] === offer && store().negotiation) store().acceptOffer()
    }
  }
  for (const unit of store().game.stock) {
    if (!store().findings[unit.uid]) store().inspect(unit.uid)
  }
  for (const buyer of store().buyers) {
    const unit = store().game.stock.find((u) => u.uid === buyer.stockUid)
    if (!unit) continue
    const f = store().findings[unit.uid]
    if (f === 'fake' || f === 'stolen') continue
    store().askBuyer(buyer.id, Math.round(buyer.maxPrice * 0.95))
    const bid = store().bids[buyer.id]
    if (bid !== undefined) store().acceptBid(buyer.id)
  }
  store().nextDay()
}

describe('game store', () => {
  it('announces sales with a streak that counts up', () => {
    const streaks: number[] = []
    const off = onGameEvent((e) => e.type === 'sale' && streaks.push(e.streak))
    for (let d = 0; d < 6; d++) playOneDay()
    off()
    expect(streaks.length).toBeGreaterThan(0)
    expect(streaks[0]).toBe(1)
    expect(streaks.every((n) => n >= 1)).toBe(true)
  })

  it('starts on day 1 with a gentle queue and the tutorial on', () => {
    const s = store()
    expect(s.screen).toBe('playing')
    expect(s.game.day).toBe(1)
    expect(s.sellers.length).toBeGreaterThanOrEqual(2)
    expect(s.sellers.every((o) => o.seller === 'honest' && !o.stolen)).toBe(true)
    expect(s.tutorialOn).toBe(true)
    expect(s.tutorialStep).toBe(0)
  })

  it('buying advances the tutorial and the queue', () => {
    store().tutorialNext() // welcome
    store().tutorialNext() // clock
    store().tutorialNext() // counter
    expect(store().tutorialStep).toBe(3)
    const before = store().sellers.length
    store().acceptOffer()
    expect(store().game.stats.bought).toBe(1)
    expect(store().sellers.length).toBe(before - 1)
    expect(store().tutorialStep).toBeGreaterThanOrEqual(4) // 'buy' satisfied -> 'stock' (or past it)
    store().tutorialBack()
    expect(store().tutorialStep).toBeGreaterThanOrEqual(3)
    store().tutorialSkip()
    store().tutorialRestart()
    expect(store().tutorialOn).toBe(true)
  })

  it('a haggle below the floor annoys the seller; the queue moves on', () => {
    const first = store().sellers[0]
    store().counter(1)
    expect(store().sellers[0]).not.toBe(first)
    expect(store().game.stats.bought).toBe(0)
  })

  it('autosaves and can continue', () => {
    store().acceptOffer()
    const day = store().game.day
    const money = store().game.money
    store().toTitle()
    expect(store().hasSave).toBe(true)
    store().continueGame()
    expect(store().game.day).toBe(day)
    expect(store().game.money).toBe(money)
    expect(store().game.stock).toHaveLength(1)
  })

  it('ignores a corrupt save', () => {
    memory.set('second-hand-save', '{not json')
    store().toTitle()
    expect(store().hasSave).toBe(false)
  })

  it('rolls a fresh crowd and a morning report each day', () => {
    store().nextDay()
    expect(store().game.day).toBe(2)
    expect(store().modal).toBe('summary')
    expect(store().summary?.day).toBe(1)
    store().closeSummary()
    expect(store().modal).toBe('news')
    expect(store().news.length).toBeGreaterThan(0)
    expect(store().sellers.length).toBeGreaterThanOrEqual(2)
  })

  it('a shop that never buys is evicted when the rent comes due twice unpaid', () => {
    store().tutorialSkip()
    store().setModal(null)
    // Spend the money so the rent cannot be paid, then run the days.
    const g = store().game
    useGameStore.setState({ game: { ...g, money: 0 } })
    for (let i = 0; i < 20 && store().screen === 'playing'; i++) store().nextDay()
    expect(store().screen).toBe('ended')
    expect(store().ending).toBe('evicted')
  })

  it('the bot plays whole runs without crashing and every run reaches an ending', () => {
    const endings = new Set<string>()
    for (let run = 0; run < 12; run++) {
      store().newGame()
      store().tutorialSkip()
      let days = 0
      while (store().screen === 'playing' && days < LAST_DAY + 5) {
        playOneDay()
        days++
      }
      expect(store().screen).toBe('ended')
      expect(store().ending).not.toBeNull()
      endings.add(store().ending as string)
      expect(store().game.money).toBeGreaterThanOrEqual(0)
      expect(Number.isFinite(store().game.money)).toBe(true)
    }
    // eslint-disable-next-line no-console
    console.log('endings reached by the bot:', [...endings].join(', '))
  }, 30_000)
})
