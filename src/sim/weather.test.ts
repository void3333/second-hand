import { describe, expect, it } from 'vitest'
import { weatherOf } from './weather'

describe('weatherOf', () => {
  it('is deterministic per day', () => {
    for (let d = 1; d <= 30; d++) expect(weatherOf(d)).toBe(weatherOf(d))
  })
  it('mixes weathers over a season, mostly clear', () => {
    const counts = { clear: 0, cloudy: 0, rain: 0 }
    for (let d = 1; d <= 122; d++) counts[weatherOf(d)]++
    expect(counts.rain).toBeGreaterThan(8)
    expect(counts.cloudy).toBeGreaterThan(8)
    expect(counts.clear).toBeGreaterThan(counts.rain)
  })
})
