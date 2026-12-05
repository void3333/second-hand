import { describe, expect, it } from 'vitest'
import { chatterFor } from './chatter'
import { expectCleanText } from './testText'

const speakers = ['cliente', 'vendedor'] as const
const personas = ['pechinchador', 'colecionador', 'apressado', 'honesto', 'apertado', 'esquisito'] as const
const moods = ['calmo', 'animado', 'nervoso', 'desconfiado'] as const
const situations = ['chegando', 'esperando', 'impaciente', 'indoEmboraBravo', 'comprandoFeliz', 'pechinchando', 'achouCaro', 'achouBarato'] as const

describe('falas de balcão', () => {
  it('tem mais de cinco mil combinações e varia a resposta conforme o contexto', () => {
    const lines = new Set<string>()
    for (const speaker of speakers) for (const persona of personas) {
      for (const mood of moods) for (const situation of situations) {
        const ctx = { speaker, persona, mood, situation }
        for (let seed = 0; seed < 45; seed++) lines.add(chatterFor(seed, ctx))
      }
    }
    expect(lines.size).toBeGreaterThan(5000)
    for (const line of lines) expectCleanText(line)
  })

  it('repete a fala pela semente e usa o traço do morador quando fornecido', () => {
    const ctx = { speaker: 'cliente', persona: 'honesto', mood: 'calmo', situation: 'esperando' } as const
    const sample = () => Array.from({ length: 1000 }, (_, seed) => chatterFor(seed, ctx))
    const lines = sample()
    expect(lines).toEqual(sample())
    expect(new Set(lines).size).toBeGreaterThanOrEqual(20)
    expect(chatterFor(13, { ...ctx, traits: ['metódico'] })).toContain('valor e data em colunas')
    expect(chatterFor(13, { ...ctx, traits: ['nostálgico'] })).toContain('casa da minha avó')
    expect(chatterFor(13, { ...ctx, mood: 'nervoso', traits: ['metódico'] }))
      .not.toBe(chatterFor(13, { ...ctx, traits: ['metódico'] }))
  })
})
