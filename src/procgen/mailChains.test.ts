import { describe, expect, it } from 'vitest'
import { mailChains, nextChainLetter } from './mailChains'
import type { MailChainContext } from './mailChains'
import { CATEGORIES } from '../sim/types'
import { expectCleanText } from './testText'

describe('histórias do correio', () => {
  it('gera dez arcos com pelo menos 90% de ordens e fechos distintos em mil sementes', () => {
    const generate = () => Array.from({ length: 1000 }, (_, seed) => mailChains(seed))
    const collections = generate()
    expect(collections).toEqual(generate())
    expect(new Set(collections.map(chains => JSON.stringify(chains))).size).toBeGreaterThanOrEqual(900)
    const sample = collections[0]
    expect(new Set(sample.map(c => c.id)).size).toBe(10)
    expect(new Set(sample.map(c => c.reward.kind))).toEqual(new Set(['money', 'item', 'rep']))
    for (const chain of sample) {
      expect(chain.chapters.length).toBeGreaterThanOrEqual(4)
      expect(chain.chapters.length).toBeLessThanOrEqual(6)
      for (const text of [chain.from, chain.title, ...chain.chapters.flatMap(c => [c.subject, c.body])]) expectCleanText(text)
    }
  })

  it('só oferece cada etapa quando sua condição passa e premia apenas a última', () => {
    const blocked: MailChainContext = { day: 1, money: 0, reputation: 0, soldCategories: [] }
    const ready: MailChainContext = { day: 120, money: 1000, reputation: 100, soldCategories: CATEGORIES }
    for (const chain of mailChains(123)) {
      for (let sent = 0; sent < chain.chapters.length; sent++) {
        expect(nextChainLetter(chain, { sent }, blocked)).toBeUndefined()
        expect(nextChainLetter(chain, { sent, lastSentDay: 120 }, ready)).toBeUndefined()
        const letter = nextChainLetter(chain, { sent, lastSentDay: 119 }, ready)
        expect(letter?.id).toBe(`${chain.id}-${sent + 1}`)
        expect(letter?.chainStep).toBe(sent + 1)
        expect(letter?.reward).toEqual(sent === chain.chapters.length - 1 ? chain.reward : undefined)
      }
      expect(nextChainLetter(chain, { sent: chain.chapters.length }, ready)).toBeUndefined()
    }
  })
})
