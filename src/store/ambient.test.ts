import { describe, expect, it } from 'vitest'
import { OPEN_MINUTE, clockText, tintAt, useAmbient } from './ambient'
import { emit } from './events'

describe('ambient clock', () => {
  it('formats time', () => {
    expect(clockText(8 * 60)).toBe('08:00')
    expect(clockText(14 * 60 + 5.7)).toBe('14:05')
  })
  it('is clear at midday and dark at night', () => {
    const alpha = (s: string) => Number(s.replace(/.*,/, '').replace(')', ''))
    expect(alpha(tintAt(12 * 60))).toBeLessThan(0.05)
    expect(alpha(tintAt(22 * 60))).toBeGreaterThan(0.3)
    expect(alpha(tintAt(3 * 60))).toBeCloseTo(alpha(tintAt(8 * 60)))
  })
  it('advances, caps before midnight and resets on a new day', () => {
    useAmbient.getState().advance(60)
    expect(useAmbient.getState().minutes).toBeGreaterThan(OPEN_MINUTE)
    useAmbient.getState().advance(99999)
    expect(useAmbient.getState().minutes).toBeLessThan(24 * 60)
    emit({ type: 'newDay', day: 2 })
    expect(useAmbient.getState().minutes).toBe(OPEN_MINUTE)
  })
})
