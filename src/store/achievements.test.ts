import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../achievements'
import { EMPTY_META, nextMeta, snapshotOf, useAchievements } from './achievements'
import { emit } from './events'

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('achievements wiring', () => {
  it('a sale unlocks the first-sale badge once, queues a toast and records when', async () => {
    const saleBadge = ACHIEVEMENTS.find((a) => a.id === 'balcao-campainha')!
    emit({ type: 'sale', price: 30, profit: 10, streak: 1, paid: 20 })
    await tick()
    const st = useAchievements.getState()
    expect(Object.keys(st.unlocked)).toContain(saleBadge.id)
    expect(st.toasts).toContain(saleBadge.id)
    expect(st.unlocked[saleBadge.id]?.day).toBeGreaterThanOrEqual(1)
    const before = st.toasts.length
    emit({ type: 'sale', price: 30, profit: 10, streak: 2, paid: 20 })
    await tick()
    expect(useAchievements.getState().toasts.filter((t) => t === saleBadge.id)).toHaveLength(1)
    expect(useAchievements.getState().toasts.length).toBeGreaterThanOrEqual(before)
  })

  it('opening the mural freezes what is new and marks everything seen', () => {
    useAchievements.getState().openMural(true)
    const st = useAchievements.getState()
    expect(st.fresh.length).toBeGreaterThan(0)
    expect(st.seen).toEqual(Object.keys(st.unlocked))
    useAchievements.getState().openMural(false)
  })

  it('meta counts runs, wins, endings, sales and people', () => {
    let m = nextMeta(EMPTY_META, { type: 'start' }, () => undefined)
    m = nextMeta(m, { type: 'ending', win: true, id: 'prosper' }, () => undefined)
    m = nextMeta(m, { type: 'sale', price: 50, profit: 20, streak: 1 }, () => undefined)
    m = nextMeta(m, { type: 'buy', price: 10, uid: 's1', rarity: 'rare' }, () => 'audio-001')
    m = nextMeta(m, { type: 'chat', residentId: 'cast-x' }, () => undefined)
    m = nextMeta(m, { type: 'chat', residentId: 'cast-x' }, () => undefined)
    expect(m).toMatchObject({ runs: 1, wins: 1, endingsSeen: ['prosper'], totalSold: 1, totalProfit: 20, itemsOwned: ['audio-001'], residentsMet: ['cast-x'] })
    expect(m.raritiesFound.rare).toBe(1)
  })

  it('the snapshot never carries hidden flags', () => {
    const snap = snapshotOf()
    for (const u of snap.stock) {
      expect(u).not.toHaveProperty('stolen')
      expect(u).not.toHaveProperty('isFake')
      expect(u).not.toHaveProperty('hasDefect')
    }
  })
})
