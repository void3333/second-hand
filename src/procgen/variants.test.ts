import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../sim/types'
import { variantFor } from './variants'
import { expectCleanText } from './testText'

describe('variações de unidade', () => {
  it('é determinístico, mantém o ajuste entre -30% e +50% e varia pelo menos 95% em 1.000 sementes', () => {
    const ctx = { category: 'computing', rarity: 'legendary' } as const
    const generate = () => Array.from({ length: 1000 }, (_, seed) => variantFor(seed, ctx))
    const sample = generate()
    expect(sample).toEqual(generate())
    expect(new Set(sample.map(value => JSON.stringify(value))).size).toBeGreaterThanOrEqual(950)
    expect(sample.some(value => value.pricePct === 50)).toBe(true)
    expect(sample.some(value => value.accessories.length === 0)).toBe(true)
    for (const category of CATEGORIES) for (let seed = 0; seed < 50; seed++) {
      for (const knownDefect of [false, true]) {
        const item = variantFor(seed, { ...ctx, category, knownDefect })
        expect(item.pricePct).toBeGreaterThanOrEqual(-30)
        expect(item.pricePct).toBeLessThanOrEqual(50)
        for (const text of [item.color, item.edition, item.serial, ...item.accessories, item.defect ?? '']) expectCleanText(text)
      }
    }
  })

  it('preserva a identidade ao revelar um defeito e não consulta flags escondidas', () => {
    const ctx = { category: 'audio', rarity: 'common' } as const
    const extra = { ...ctx, hasDefect: true, stolen: true, isFake: true }
    const base = variantFor(5, ctx)
    expect(variantFor(5, extra)).toEqual(base)
    expect(base).not.toHaveProperty('defect')
    const { defect, pricePct, ...visible } = variantFor(5, { ...ctx, knownDefect: true })
    const { pricePct: original, ...identity } = base
    expect(visible).toEqual(identity)
    expect(pricePct).toBeLessThan(original)
    expect(defect).toMatch(/chiado|mau contato/)
  })
})
