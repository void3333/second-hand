import { describe, expect, it } from 'vitest'
import { runModifiers } from './runs'
import { expectCleanText } from './testText'

describe('modificadores de partida', () => {
  it('é determinístico e produz pelo menos 70% de conjuntos diferentes em 1.000 sementes', () => {
    const generate = () => Array.from({ length: 1000 }, (_, seed) => runModifiers(seed))
    const samples = generate()
    expect(samples).toEqual(generate())
    const distinct = new Set(samples.map(run => run.map(mod => mod.id).sort().join(',')))
    expect(distinct.size).toBeGreaterThanOrEqual(700)
    expect(new Set(samples.map(run => run.length))).toEqual(new Set([2, 3]))
    expect(new Set(samples.flat().map(mod => mod.id)).size).toBeGreaterThanOrEqual(30)
    for (const run of samples) for (const mod of run) {
      expectCleanText(mod.name)
      expectCleanText(mod.description)
    }
  })

  it('nunca combina efeitos concorrentes sobre o mesmo eixo', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const effects = runModifiers(seed).flatMap(mod => mod.effects)
      expect(new Set(effects.map(effect => effect.key)).size).toBe(effects.length)
      for (const effect of effects.filter(effect => effect.key === 'fairWeekday')) {
        expect([0, 4, 6]).toContain(effect.value)
      }
    }
    const original = runModifiers(9)
    const mutable = runModifiers(9)
    mutable[0].effects[0].value = 500
    expect(runModifiers(9)).toEqual(original)
  })
})
