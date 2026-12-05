import { describe, expect, it } from 'vitest'
import { ARRIVAL_WINDOW, scheduleArrivals } from './buyers'
import { DAY_PHASES, crowdMinute, isRush, phaseAt } from './dayparts'
import type { Buyer } from './buyers'

describe('parts of the day', () => {
  it('cover the whole clock without gaps or overlaps', () => {
    for (let m = 0; m < 1440; m += 7) expect(DAY_PHASES.filter((p) => m >= p.from && m < p.to)).toHaveLength(1)
    expect(phaseAt(8 * 60)).toBe('manha')
    expect(phaseAt(12 * 60)).toBe('almoco')
    expect(phaseAt(15 * 60)).toBe('tarde')
    expect(phaseAt(18 * 60)).toBe('fimTarde')
    expect(phaseAt(21 * 60)).toBe('noite')
    expect(phaseAt(3 * 60)).toBe('madrugada')
    expect(phaseAt(1440 + 60)).toBe('madrugada')
  })

  it('rushes are the tense, crowded parts', () => {
    for (const p of DAY_PHASES) {
      if (isRush(p.id)) expect(p.tension).toBeGreaterThan(0.5)
      else expect(p.tension).toBeLessThan(0.5)
    }
  })

  it('the crowd curve stays inside the window and is monotonic', () => {
    let last = -1
    for (let u = 0; u <= 1; u += 0.05) {
      const m = crowdMinute(u, ARRIVAL_WINDOW.from, ARRIVAL_WINDOW.to)
      expect(m).toBeGreaterThanOrEqual(last)
      expect(m).toBeGreaterThanOrEqual(ARRIVAL_WINDOW.from)
      expect(m).toBeLessThanOrEqual(ARRIVAL_WINDOW.to)
      last = m
    }
  })

  it('customers bunch up in the rushes: more per hour at lunch than in the morning', () => {
    const buyers = Array.from({ length: 30 }, (_, i) => ({ id: `b${i}` }) as unknown as Buyer)
    const times = scheduleArrivals(buyers, 1234).map((b) => b.arriveAt ?? 0)
    const perHour = (from: number, to: number) => times.filter((t) => t >= from && t < to).length / ((to - from) / 60)
    expect(perHour(11 * 60 + 30, 14 * 60)).toBeGreaterThan(perHour(8 * 60, 11 * 60 + 30) * 2)
    expect(perHour(17 * 60, 18 * 60 + 45)).toBeGreaterThan(perHour(14 * 60, 17 * 60) * 1.5)
  })
})
