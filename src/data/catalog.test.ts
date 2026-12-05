import { readdir, stat } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import rawItems from './items.json'

const CATEGORIES = [
  'audio', 'video', 'games', 'phones', 'computing', 'photo',
  'office', 'toys', 'tools', 'home', 'music', 'car',
]
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
const KEYS = ['id', 'name', 'category', 'basePrice', 'rarity', 'defectChance', 'fakeChance', 'image', 'hasArt']
const BRANDS = [
  'sony', 'nintendo', 'sega', 'nokia', 'motorola', 'panasonic', 'philips', 'samsung',
  'toshiba', 'apple', 'ibm', 'microsoft', 'atari', 'playstation', 'game boy', 'gameboy',
  'walkman', 'discman', 'xbox', 'tamagotchi',
]

const items = rawItems as Array<Record<string, unknown>>

describe('items.json (exported from art/catalog.json)', () => {
  it('has exactly 1001 items', () => {
    expect(items).toHaveLength(1001)
  })

  it('every item has exactly the schema keys', () => {
    for (const it of items) {
      expect(Object.keys(it).sort()).toEqual([...KEYS].sort())
    }
  })

  it('ids are unique, lowercase and shaped like "audio-001"', () => {
    const ids = items.map((i) => String(i.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z]+-[0-9]{3}$/)
  })

  it('categories are valid and every one has at least 60 items', () => {
    for (const i of items) expect(CATEGORIES).toContain(i.category)
    for (const c of CATEGORIES) {
      expect(items.filter((i) => i.category === c).length).toBeGreaterThanOrEqual(60)
    }
  })

  it('rarities are valid', () => {
    for (const i of items) expect(RARITIES).toContain(i.rarity)
  })

  it('basePrice is an integer between 5 and 1500', () => {
    for (const i of items) {
      expect(Number.isInteger(i.basePrice)).toBe(true)
      expect(i.basePrice as number).toBeGreaterThanOrEqual(5)
      expect(i.basePrice as number).toBeLessThanOrEqual(1500)
    }
  })

  it('defectChance in 0.05..0.6 and fakeChance in 0..0.35', () => {
    for (const i of items) {
      expect(i.defectChance as number).toBeGreaterThanOrEqual(0.05)
      expect(i.defectChance as number).toBeLessThanOrEqual(0.6)
      expect(i.fakeChance as number).toBeGreaterThanOrEqual(0)
      expect(i.fakeChance as number).toBeLessThanOrEqual(0.35)
    }
  })

  it('image is a png of the same category (the 30 first keep their old 2-digit file)', () => {
    for (const i of items) {
      expect(String(i.image)).toMatch(/^[a-z]+-[0-9]{2,3}\.png$/)
      expect(String(i.image).startsWith(`${String(i.category)}-`)).toBe(true)
      expect((i.name as string).trim().length).toBeGreaterThan(0)
    }
  })

  it('every item marked as illustrated has an exact-case, nonempty source PNG', async () => {
    const assets = new URL('../../public/assets/items/', import.meta.url)
    const names = new Set((await readdir(assets, { withFileTypes: true }))
      .filter(entry => entry.isFile()).map(entry => entry.name))
    const images = items.filter(item => item.hasArt === true).map(item => String(item.image))
    expect(images.length).toBeGreaterThan(0)
    expect(images.filter(name => !names.has(name))).toEqual([])
    const empty = await Promise.all(images.map(async name => (await stat(new URL(name, assets))).size === 0 ? name : null))
    expect(empty.filter(name => name !== null)).toEqual([])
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
      'audio-001',
      'video-001',
      'games-001',
      'phones-001',
      'audio-002',
    ])
  })
})
