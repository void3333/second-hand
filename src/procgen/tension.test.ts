import { describe, expect, it } from 'vitest'
import { tensionEvent } from './tension'
import { expectCleanText } from './testText'

const ctx = { day: 20, heat: 12, premises: 'shop', weather: 'rain' } as const

describe('incidentes cronometrados', () => {
  it('repete a semente e gera ao menos 47% de incidentes diferentes', () => {
    const sample = () => Array.from({ length: 1000 }, (_, seed) => tensionEvent(seed, ctx))
    const events = sample()
    expect(events).toEqual(sample())
    expect(new Set(events.map(e => JSON.stringify(e))).size).toBeGreaterThanOrEqual(470)
    expect(new Set(events.map(e => e.kind)).size).toBe(6)
    for (const kind of new Set(events.map(e => e.kind))) {
      const sameKind = events.filter(e => e.kind === kind)
      for (const field of ['intro', 'success', 'fail'] as const) {
        expect(new Set(sameKind.map(e => e[field])).size).toBe(5)
      }
    }
    for (const { title, intro, success, fail, clues, seconds } of events) {
      for (const text of [title, intro, success, fail, ...clues]) expectCleanText(text)
      expect(seconds).toBeGreaterThan(0)
    }
  })

  it('respeita o tempo e aumenta a frequência do fiscal com a atenção da polícia', () => {
    const clear = Array.from({ length: 1000 }, (_, seed) => tensionEvent(seed, { ...ctx, weather: 'clear', heat: 0 }))
    const hot = Array.from({ length: 1000 }, (_, seed) => tensionEvent(seed, { ...ctx, weather: 'clear', heat: 20 }))
    expect(clear.some(e => e.kind === 'goteira')).toBe(false)
    expect(hot.filter(e => e.kind === 'fiscal').length).toBeGreaterThan(clear.filter(e => e.kind === 'fiscal').length)
    expect(new Set(hot.map(e => e.task))).toEqual(new Set(['esconder', 'clicar', 'escolher']))
  })
})
