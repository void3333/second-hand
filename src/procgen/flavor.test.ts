import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../sim/types'
import type { Rarity } from '../sim/types'
import { categoryFlavor, flavorFor } from './flavor'
import type { ItemCondition } from './flavor'
import { expectCleanText } from './testText'

const conditions: ItemCondition[] = ['lixo', 'usado', 'bom', 'impecavel', 'defeito', 'falso', 'reparado']
const rarities: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

describe('cartas dos itens', () => {
  it('tem 25 observações próprias em cada categoria', () => {
    for (const category of CATEGORIES) {
      expect(new Set(categoryFlavor[category]).size).toBeGreaterThanOrEqual(25)
    }
    expect(new Set(Object.values(categoryFlavor).flat()).size).toBe(300)
  })

  it('gera mais de 10.000 cartas para um único nome, sem resíduos de formatação', () => {
    const texts = new Set<string>()
    for (const category of CATEGORIES) {
      for (const rarity of rarities) {
        for (const condition of conditions) {
          const ctx = { name: 'Modelo de balcão', category, rarity, condition }
          for (let seed = 0; seed < 100; seed++) texts.add(flavorFor(seed, ctx))
        }
      }
    }
    expect(texts.size).toBeGreaterThan(10_000)
    for (const text of texts) expectCleanText(text)
  })

  it('repete o resultado por semente e varia pelo menos 20% em 1.000 sementes por contexto', () => {
    const ctx = { name: 'Vitrola da Feira', category: 'audio', rarity: 'legendary', condition: 'reparado' } as const
    const texts = Array.from({ length: 1000 }, (_, seed) => flavorFor(seed, ctx))
    expect(texts).toEqual(Array.from({ length: 1000 }, (_, seed) => flavorFor(seed, ctx)))
    expect(new Set(texts).size).toBeGreaterThanOrEqual(200)
    expect(flavorFor(123, { ...ctx, name: '  Vitrola  da Feira ' })).toBe(texts[123])
  })
})
