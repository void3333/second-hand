import { describe, expect, it } from 'vitest'
import rawItems from './items.json'

const CATEGORIES = ['audio', 'video', 'games', 'phones', 'computing']
const RARITIES = ['common', 'uncommon', 'rare']
const KEYS = ['id', 'name', 'category', 'basePrice', 'rarity', 'defectChance', 'fakeChance', 'image']
const BRANDS = [
  'sony',
  'nintendo',
  'sega',
  'nokia',
  'motorola',
  'panasonic',
  'philips',
  'samsung',
  'toshiba',
  'apple',
  'ibm',
  'microsoft',
  'atari',
  'playstation',
  'game boy',
  'gameboy',
  'walkman',
  'discman',
  'xbox',
  'tamagotchi',
]

const items = rawItems as Array<Record<string, unknown>>

describe('items.json', () => {
  it('has exactly 30 items', () => {
    expect(items).toHaveLength(30)
  })

  it('every item has exactly the schema keys', () => {
    for (const it of items) {
      expect(Object.keys(it).sort()).toEqual([...KEYS].sort())
    }
  })

  it('ids are unique, lowercase and shaped like "audio-01"', () => {
    const ids = items.map((i) => String(i.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+-\d{2}$/)
  })

  it('categories are valid, 6 items each', () => {
    for (const i of items) expect(CATEGORIES).toContain(i.category)
    for (const c of CATEGORIES) {
      expect(items.filter((i) => i.category === c)).toHaveLength(6)
    }
  })

  it('rarities are valid', () => {
    for (const i of items) expect(RARITIES).toContain(i.rarity)
  })

  it('basePrice is an integer between 15 and 900', () => {
    for (const i of items) {
      expect(Number.isInteger(i.basePrice)).toBe(true)
      expect(i.basePrice as number).toBeGreaterThanOrEqual(15)
      expect(i.basePrice as number).toBeLessThanOrEqual(900)
    }
  })

  it('defectChance in 0.05..0.45 and fakeChance in 0..0.35', () => {
    for (const i of items) {
      expect(i.defectChance as number).toBeGreaterThanOrEqual(0.05)
      expect(i.defectChance as number).toBeLessThanOrEqual(0.45)
      expect(i.fakeChance as number).toBeGreaterThanOrEqual(0)
      expect(i.fakeChance as number).toBeLessThanOrEqual(0.35)
    }
  })

  it('image is the id plus .png and names are non-empty', () => {
    for (const i of items) {
      expect(i.image).toBe(`${String(i.id)}.png`)
      expect(typeof i.name).toBe('string')
      expect((i.name as string).trim().length).toBeGreaterThan(0)
    }
  })

  it('names contain no brand or real product names', () => {
    for (const i of items) {
      const name = String(i.name).toLowerCase()
      for (const brand of BRANDS) {
        expect(name, `"${String(i.name)}" contains "${brand}"`).not.toMatch(
          new RegExp(`\\b${brand}\\b`),
        )
      }
    }
  })

  it('starts with the 5 already-designed items, in order', () => {
    expect(items.slice(0, 5).map((i) => i.id)).toEqual([
      'audio-01',
      'video-01',
      'games-01',
      'phones-01',
      'audio-02',
    ])
  })
})
