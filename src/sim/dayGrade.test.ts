import { describe, expect, it } from 'vitest'
import { DAY_GOALS, gradeDay, tidyScore } from './dayGrade'

const quiet = { sold: 0, bought: 0, profit: 0, bargains: 0, shelfScore: 0, windowItems: 0 }

describe('day grade (three named stars)', () => {
  it('a quiet day earns nothing and says why', () => {
    const g = gradeDay(quiet)
    expect(g.stars).toBe(0)
    expect(g.checks.map((c) => c.id)).toEqual(['deal', 'busy', 'tidy'])
    expect(g.checks.every((c) => !c.ok && c.detail.length > 0)).toBe(true)
  })

  it('day 1 shines on buying alone: the first find counts as a bargain', () => {
    // Bought the find (table 200, paid 80) and another unit, both in the window.
    const g = gradeDay({ ...quiet, bought: 2, bargains: 120, shelfScore: 10, windowItems: 2 })
    expect(g.stars).toBe(3)
  })

  it('each star is independent', () => {
    expect(gradeDay({ ...quiet, profit: DAY_GOALS.deal }).checks.filter((c) => c.ok).map((c) => c.id)).toEqual(['deal'])
    expect(gradeDay({ ...quiet, sold: 1, bought: 1 }).checks.filter((c) => c.ok).map((c) => c.id)).toEqual(['busy'])
    expect(gradeDay({ ...quiet, shelfScore: DAY_GOALS.tidy }).checks.filter((c) => c.ok).map((c) => c.id)).toEqual(['tidy'])
  })

  it('a loss is not hidden by bargains turning negative', () => {
    expect(gradeDay({ ...quiet, profit: -50, bargains: -30 }).checks[0]?.ok).toBe(false)
  })

  it('the window bonus is capped at three units', () => {
    expect(tidyScore(0, 10)).toBe(tidyScore(0, 3))
  })
})
