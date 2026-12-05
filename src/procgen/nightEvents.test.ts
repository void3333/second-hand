import { describe, expect, it } from 'vitest'
import { nightEvents } from './nightEvents'
import { expectCleanText } from './testText'

describe('atividades da madrugada', () => {
  it('é determinístico, cobre cinco situações e produz pelo menos 55% de tabelas distintas em 1.000 sementes', () => {
    const generate = () => Array.from({ length: 1000 }, (_, seed) => nightEvents(seed))
    const tables = generate()
    expect(tables).toEqual(generate())
    expect(new Set(tables.map(table => table.map(event => event.text).join('|'))).size).toBeGreaterThanOrEqual(550)
    expect(new Set(tables[0].map(event => event.id)).size).toBe(5)
    for (const table of tables) for (const event of table) {
      expectCleanText(event.title)
      expectCleanText(event.text)
      expect([2, 3]).toContain(event.choices.length)
    }
  })

  it('normaliza as chances e mantém o risco igual à soma dos resultados adversos', () => {
    for (const { choices } of nightEvents(19)) for (const { label, risk, outcomes } of choices) {
      expectCleanText(label)
      expect(risk).toBeGreaterThanOrEqual(0)
      expect(risk).toBeLessThanOrEqual(1)
      expect(outcomes.reduce((sum, result) => sum + result.chance, 0)).toBeCloseTo(1)
      expect(outcomes.slice(1).reduce((sum, result) => sum + result.chance, 0)).toBeCloseTo(risk)
      for (const outcome of outcomes) {
        expectCleanText(outcome.text)
        expect(outcome.chance).toBeGreaterThan(0)
        expect(outcome.chance).toBeLessThanOrEqual(1)
      }
    }
  })
})
