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

describe('the day roster', () => {
  it('never puts the same person or the same face twice on one day', async () => {
    const { rosterFor, sellerResident, buyerResident, typePortrait } = await import('./residents')
    const { CAST_WITH_ART } = await import('./castArt.gen')
    rosterFor(42)
    const people = [
      ...Array.from({ length: 8 }, (_, i) => ({ r: sellerResident(i % 2 ? 'honest' : 'desperate', `42:item${i}:${i * 10}`), type: i % 2 ? 'seller-honest' : 'seller-desperate' })),
      ...Array.from({ length: 10 }, (_, i) => ({ r: buyerResident(i % 3 ? 'haggler' : 'hurried', `b${i}`), type: i % 3 ? 'haggler' : 'hurried' })),
    ]
    const ids = people.map((p) => p.r!.id)
    expect(new Set(ids).size).toBe(ids.length)
    const faces = people.map((p) => (CAST_WITH_ART.has(p.r!.id) ? p.r!.id : typePortrait(p.type, p.r, 'neutral')))
    expect(new Set(faces).size).toBe(faces.length)
  })
})

describe('names', () => {
  it('no two residents share a name', () => {
    const names = CAST.map((r) => r.name)
    expect(new Set(names).size).toBe(names.length)
  })
})
