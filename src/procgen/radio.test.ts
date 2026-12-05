import { describe, expect, it } from 'vitest'
import { radioBulletin } from './radio'
import { expectCleanText } from './testText'

describe('boletim da rádio AM', () => {
  it('gera entre uma e três notícias e varia em pelo menos 55% de 1.000 sementes', () => {
    const ctx = { day: 11, weather: 'rain', hour: 10 } as const
    const generate = () => Array.from({ length: 1000 }, (_, seed) => radioBulletin(seed, ctx))
    const bulletins = generate()
    expect(bulletins).toEqual(generate())
    expect(new Set(bulletins.map(bulletin => JSON.stringify(bulletin))).size).toBeGreaterThanOrEqual(550)
    expect(new Set(bulletins.map(bulletin => bulletin.news.length))).toEqual(new Set([1, 2, 3]))
    for (const { jingle, news } of bulletins) {
      expectCleanText(jingle)
      expect(new Set(news.map(item => item.text)).size).toBe(news.length)
      for (const { text } of news) expectCleanText(text)
    }
  })

  it('oferece efeitos temporários em uma minoria dos boletins e adapta os avisos ao tempo', () => {
    const ctx = { day: 5, weather: 'rain', hour: 16 } as const
    const bulletins = Array.from({ length: 1000 }, (_, seed) => radioBulletin(seed, ctx))
    const effects = bulletins.flatMap(({ news }) => news.flatMap(({ effect }) => effect ? [effect] : []))
    expect(effects.length).toBeGreaterThan(150)
    expect(effects.length).toBeLessThan(300)
    expect(new Set(effects.map(effect => effect.kind))).toEqual(new Set(['demand', 'supply', 'heat']))
    expect(effects.every(effect => effect.days >= 2 && effect.days <= 3)).toBe(true)
    const rainySeed = bulletins.findIndex(({ news }) => news.some(item => item.text.includes('chuva encheu')))
    expect(rainySeed).toBeGreaterThanOrEqual(0)
    const sunny = radioBulletin(rainySeed, { ...ctx, weather: 'clear' })
    expect(sunny.news.some(item => item.text.includes('sol levantou'))).toBe(true)
    expect(radioBulletin(rainySeed, { ...ctx, hour: 18 })).not.toEqual(bulletins[rainySeed])
  })
})
