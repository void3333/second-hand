import { describe, expect, it } from 'vitest'
import { CAST, buyerResident, offerKey, residentPortrait, sellerResident } from './residents'

describe('residents (the cast plays the sellers and customers)', () => {
  it('has hundreds of residents with unique ids and voices', () => {
    expect(CAST.length).toBeGreaterThanOrEqual(200)
    expect(new Set(CAST.map((r) => r.id)).size).toBe(CAST.length)
    for (const r of CAST) {
      expect(r.name.length).toBeGreaterThan(0)
      expect(r.voice.catchphrases.length).toBeGreaterThan(0)
    }
  })

  it('the same key is always the same person, of a matching role', () => {
    const key = offerKey(3, { def: { id: 'audio-001' }, askingPrice: 80 })
    const a = sellerResident('shady', key)
    expect(a).not.toBeNull()
    expect(sellerResident('shady', key)?.id).toBe(a?.id)
    expect(a?.role).toBe('seller-shady')
    expect(['seller-honest', 'trader']).toContain(sellerResident('honest', key)?.role)
    expect(buyerResident('collector', 'b1')?.role).toBe('buyer-collector')
  })

  it('different keys spread over many faces', () => {
    const ids = new Set(Array.from({ length: 200 }, (_, i) => buyerResident('haggler', `buyer-${i}`)?.id))
    expect(ids.size).toBeGreaterThan(20)
  })

  it('portraits fall back to neutral for missing expressions', () => {
    const r = CAST[0]
    expect(r).toBeDefined()
    if (!r) return
    expect(residentPortrait(r, 'happy')).toBe(`${r.id}-happy`)
    expect(residentPortrait({ ...r, expressions: ['neutral'] }, 'angry')).toBe(`${r.id}-neutral`)
  })
})

describe('stand-in portraits match the gender', () => {
  it('never shows a man for a woman or a woman for a man', async () => {
    const { CAST, typePortrait } = await import('./residents')
    const women = new Set(['seller-desperate-a', 'seller-shady-b', 'haggler-a', 'collector-b'])
    for (const r of CAST) {
      for (const type of ['seller-honest', 'seller-desperate', 'seller-shady', 'haggler', 'collector', 'hurried']) {
        const file = typePortrait(type, r, 'neutral').replace(/-neutral$/, '')
        expect(women.has(file), `${r.name} (${r.gender}) → ${file}`).toBe(r.gender === 'f')
      }
    }
  })
})
