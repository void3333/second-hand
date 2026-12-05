import { describe, expect, it } from 'vitest'
import { NIGHT_SITUATIONS, liveNight, riskWord, tonight } from './nightlife'
import { createInitialState } from './state'
import type { ItemDef } from './types'

const items: ItemDef[] = ['audio', 'video', 'games', 'phones', 'computing', 'photo', 'office', 'toys', 'tools', 'home', 'music', 'car'].flatMap((c, i) =>
  (['common', 'uncommon', 'rare', 'epic', 'legendary'] as const).map((r, j) => ({ id: `${c}-${r}`, name: `${c} ${r}`, category: c as ItemDef['category'], basePrice: 50 + i * 10 + j * 100, rarity: r, defectChance: 0, fakeChance: 0, image: 'x.png' })),
)
const all = items.map((d) => d.category)

describe('night situations', () => {
  it('two situations a night, changing over the week', () => {
    const s = { ...createInitialState(3), mailSeed: 99 }
    const seen = new Set<string>()
    for (let day = 1; day <= 10; day++) {
      const t = tonight({ ...s, day })
      expect(t).toHaveLength(NIGHT_SITUATIONS)
      expect(new Set(t.map((e) => e.id)).size).toBe(NIGHT_SITUATIONS)
      t.forEach((e) => seen.add(e.id))
    }
    expect(seen.size).toBeGreaterThanOrEqual(4)
  })
  it('a choice rolls its outcome and applies it; risky choices fail more', () => {
    const s = { ...createInitialState(3, { money: 300, capacity: 40 }), mailSeed: 99 }
    const ev = tonight(s)[0]!
    const risky = ev.choices.reduce((a, b) => (b.risk > a.risk ? b : a))
    const idx = ev.choices.indexOf(risky)
    let bad = 0
    for (let i = 0; i < 300; i++) {
      const r = liveNight({ ...s, rngState: i * 7919 + 1 }, ev, idx, items, all)
      expect(r).not.toBeNull()
      if (!r!.good) bad++
      expect(r!.state.money).toBeGreaterThanOrEqual(0)
    }
    expect(Math.abs(bad / 300 - risky.risk)).toBeLessThan(0.12)
    expect(['baixo', 'médio', 'alto']).toContain(riskWord(risky.risk))
  })
})
