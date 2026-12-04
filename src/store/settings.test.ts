import { describe, expect, it } from 'vitest'
import { detectTier } from './settings'

const base = { coarse: false, width: 1920, reducedMotion: false }

describe('detectTier', () => {
  it('desktop with plenty of memory and cores is high', () => {
    expect(detectTier({ ...base, memory: 8, cores: 8 })).toBe('high')
  })
  it('two cores or 2 GB is low (old tablets)', () => {
    expect(detectTier({ ...base, cores: 2 })).toBe('low')
    expect(detectTier({ ...base, memory: 2, cores: 8 })).toBe('low')
  })
  it('average devices, small touch screens and reduced motion are medium', () => {
    expect(detectTier({ ...base, memory: 4, cores: 8 })).toBe('medium')
    expect(detectTier({ ...base, memory: 8, cores: 4 })).toBe('medium')
    expect(detectTier({ ...base, memory: 8, cores: 8, coarse: true, width: 1024 })).toBe('medium')
    expect(detectTier({ ...base, memory: 8, cores: 8, reducedMotion: true })).toBe('medium')
  })
  it('unknown memory (Safari) counts as 4 GB, not as high', () => {
    expect(detectTier({ ...base, cores: 8 })).toBe('medium')
  })
})
