import { describe, expect, it } from 'vitest'
import { CALM_WAIT, RUSH_WAIT, gaveUp, waitLeft, waitLimit } from './buyers'

const b = (type: 'haggler' | 'collector' | 'hurried', arriveAt: number, waitFrom?: number) => ({ type, arriveAt, waitFrom })

describe('customer patience', () => {
  it('is short in a rush, shorter for the hurried, longer for collectors', () => {
    expect(waitLimit(b('haggler', 12 * 60))).toBe(RUSH_WAIT)
    expect(waitLimit(b('haggler', 9 * 60))).toBe(CALM_WAIT)
    expect(waitLimit(b('hurried', 12 * 60))).toBeLessThan(RUSH_WAIT)
    expect(waitLimit(b('collector', 9 * 60))).toBeGreaterThan(CALM_WAIT)
  })
  it('drains while inside and is full before arriving', () => {
    const c = b('haggler', 12 * 60)
    expect(waitLeft(c, 11 * 60)).toBe(1)
    expect(waitLeft(c, 12 * 60)).toBe(1)
    expect(waitLeft(c, 12 * 60 + RUSH_WAIT / 2)).toBeCloseTo(0.5)
    expect(gaveUp(c, 12 * 60 + RUSH_WAIT - 1)).toBe(false)
    expect(gaveUp(c, 12 * 60 + RUSH_WAIT)).toBe(true)
  })
  it('a counter-offer restarts the waiting clock', () => {
    const c = b('haggler', 12 * 60, 12 * 60 + 40)
    expect(gaveUp(c, 12 * 60 + RUSH_WAIT)).toBe(false)
  })
})
