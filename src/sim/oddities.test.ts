import { describe, expect, it } from 'vitest'
import { ODDITY_KINDS, makeOddity, oddityPlan, resolveOddity } from './oddities'

const ctx = { day: 5, shelf: ['Rádio relógio', 'Videogame portátil'], money: 300 }

describe('oddities', () => {
  it('none on the first day; 0 to 2 a day between 09:00 and 18:00', () => {
    expect(oddityPlan(42, 1)).toEqual([])
    let total = 0
    for (let day = 2; day < 200; day++) {
      const plan = oddityPlan(9876, day)
      expect(plan.length).toBeLessThanOrEqual(2)
      for (const m of plan) expect(m >= 9 * 60 && m < 18 * 60).toBe(true)
      total += plan.length
    }
    expect(total).toBeGreaterThan(100)
  })

  it('same seed, same happening; many seeds cover every kind', () => {
    expect(makeOddity(77, ctx)).toEqual(makeOddity(77, ctx))
    const kinds = new Set(Array.from({ length: 600 }, (_, i) => makeOddity(i * 7919 + 1, ctx).id.split('-')[0]))
    expect(kinds.size).toBe(ODDITY_KINDS)
  })

  it('texts are complete, choices are valid, the shelf shows up in the story', () => {
    let mentionsShelf = 0
    for (let i = 0; i < 400; i++) {
      const o = makeOddity(i * 104729 + 3, ctx)
      const all = [o.title, o.text, ...o.choices.flatMap((c) => [c.label, ...c.outcomes.map((x) => x.text)])].join(' ')
      expect(all).not.toMatch(/undefined|NaN|\{|\}/)
      expect(o.choices.length).toBeGreaterThanOrEqual(2)
      for (const c of o.choices) expect(c.outcomes.reduce((s, x) => s + x.chance, 0)).toBeCloseTo(1, 5)
      if (ctx.shelf.some((n) => o.text.includes(n))) mentionsShelf++
    }
    expect(mentionsShelf).toBeGreaterThan(50)
  })

  it('rolls outcomes by chance', () => {
    const choice = { label: 'x', outcomes: [{ chance: 0.25, text: 'a' }, { chance: 0.75, text: 'b' }] }
    expect(resolveOddity(choice, 0.1).text).toBe('a')
    expect(resolveOddity(choice, 0.5).text).toBe('b')
    expect(resolveOddity(choice, 0.9999).text).toBe('b')
  })
})
