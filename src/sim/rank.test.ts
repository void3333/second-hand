import { describe, expect, it } from 'vitest'
import { RANKS, rankIndex, rankPoints, rankProgress } from './rank'
import { createInitialState } from './state'

describe('rank', () => {
  it('starts at the first rank with no progress', () => {
    const g = createInitialState(1)
    expect(rankIndex(g)).toBe(0)
    expect(rankProgress(g).next?.name).toBe(RANKS[1]?.name)
  })
  it('rises with sales and goals, and never goes down with losses', () => {
    const g = createInitialState(1)
    const worked = { ...g, stats: { ...g.stats, sold: 25, profit: 600 }, goalsDone: ['a', 'b'] }
    expect(rankIndex(worked)).toBeGreaterThan(0)
    const loss = { ...g, stats: { ...g.stats, profit: -999 } }
    expect(rankPoints(loss)).toBe(rankPoints(g))
  })
  it('tops out with full progress', () => {
    const g = createInitialState(1)
    const top = { ...g, stats: { ...g.stats, sold: 500, profit: 99999 } }
    const p = rankProgress(top)
    expect(p.next).toBeNull()
    expect(p.progress).toBe(1)
  })
})
