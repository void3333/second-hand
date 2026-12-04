import { describe, expect, it } from 'vitest'
import { PARTICLE_CAP, burstCount, signedMoney } from './fxMath'

describe('fx math', () => {
  it('low spawns nothing, medium half, high all', () => {
    expect(burstCount(20, 'low')).toBe(0)
    expect(burstCount(20, 'medium')).toBe(10)
    expect(burstCount(7, 'medium')).toBe(4)
    expect(burstCount(20, 'high')).toBe(20)
  })
  it('caps grow with the tier', () => {
    expect(PARTICLE_CAP.low).toBe(0)
    expect(PARTICLE_CAP.medium).toBeLessThan(PARTICLE_CAP.high)
  })
  it('formats signed money', () => {
    expect(signedMoney(42)).toBe('+R$ 42')
    expect(signedMoney(-7.4)).toBe('-R$ 7')
    expect(signedMoney(0)).toBe('+R$ 0')
  })
})
