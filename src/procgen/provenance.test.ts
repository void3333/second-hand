import { describe, expect, it } from 'vitest'
import { provenanceFor } from './provenance'
import { expectCleanText } from './testText'

describe('procedência por unidade', () => {
  it('é determinística e gera pelo menos 65% de registros distintos em 1.000 sementes', () => {
    const ctx = { category: 'games', rarity: 'rare' } as const
    const generate = () => Array.from({ length: 1000 }, (_, seed) => provenanceFor(seed, ctx))
    const output = generate()
    expect(output).toEqual(generate())
    expect(new Set(output.map(record => JSON.stringify(record))).size).toBeGreaterThanOrEqual(650)
    for (const record of output) for (const text of Object.values(record)) expectCleanText(text)
    const secrets = output.filter(record => record.secret).length
    expect(secrets).toBeGreaterThan(10)
    expect(secrets).toBeLessThan(90)
  })

  it('deixa as duas pistas presentes quando os dois sinais chegam juntos', () => {
    const ctx = { category: 'phones', rarity: 'common' } as const
    for (let seed = 0; seed < 100; seed++) {
      const clean = provenanceFor(seed, ctx)
      const suspect = provenanceFor(seed, { ...ctx, stolen: true })
      const imitation = provenanceFor(seed, { ...ctx, fake: true })
      const both = provenanceFor(seed, { ...ctx, fake: true, stolen: true })
      expect(both.origin).toBe(suspect.origin)
      expect(both.wear).toBe(imitation.wear)
      expect(both.origin).not.toBe(clean.origin)
      expect(both.wear).not.toBe(clean.wear)
      for (const text of Object.values(both)) {
        expectCleanText(text)
        expect(text).not.toMatch(/roubad|furtad|fals|contrafeit/iu)
      }
    }
  })
})
