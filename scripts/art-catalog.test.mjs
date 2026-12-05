import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
  buildAssetCommands, buildAssetPrompt, buildCommands, buildCommit, buildPrompt, buildState, groupBatches,
} from '../art/lib.mjs'

const catalog = JSON.parse(await readFile(new URL('../art/catalog.json', import.meta.url), 'utf8'))
const assets = JSON.parse(await readFile(new URL('../art/assets.json', import.meta.url), 'utf8'))
const exported = JSON.parse(await readFile(new URL('../src/data/items.json', import.meta.url), 'utf8'))

const BANNED = [
  'sony', 'nintendo', 'sega', 'playstation', 'game boy', 'gameboy', 'walkman', 'discman', 'atari',
  'nokia', 'motorola', 'philips', 'panasonic', 'ibm', 'apple', 'microsoft', 'intel', 'kodak',
  'polaroid', 'casio', 'technics', 'tamagotchi', 'iomega', 'minidisc', 'laserdisc', 'logo', 'label',
]
const CATEGORIES = ['audio', 'video', 'games', 'phones', 'computing', 'photo', 'office', 'toys', 'tools', 'home', 'music', 'car']

describe('art/catalog.json', () => {
  it('has exactly 1001 items with unique ids, names and images', () => {
    expect(catalog).toHaveLength(1001)
    for (const key of ['id', 'name', 'image']) {
      expect(new Set(catalog.map((i) => i[key].toLowerCase())).size).toBe(1001)
    }
  })

  it('has valid game fields', () => {
    for (const i of catalog) {
      expect(i.id).toMatch(/^[a-z]+-\d{3}$/)
      expect(CATEGORIES).toContain(i.category)
      expect(i.id.startsWith(`${i.category}-`)).toBe(true)
      expect(['common', 'uncommon', 'rare', 'epic', 'legendary']).toContain(i.rarity)
      expect(i.basePrice).toBeGreaterThan(0)
      expect(i.defectChance).toBeGreaterThanOrEqual(0)
      expect(i.defectChance).toBeLessThanOrEqual(1)
      expect(i.fakeChance).toBeGreaterThanOrEqual(0)
      expect(i.fakeChance).toBeLessThanOrEqual(1)
      expect(i.subject.length).toBeGreaterThan(10)
    }
  })

  it('marks the 30 already-drawn items as done, keeping their old image files', () => {
    const old = catalog.filter((i) => i.legacyId)
    expect(old).toHaveLength(30)
    for (const item of old) {
      expect(item.art).toBe('done')
      expect(item.image).toBe(item.legacyId + '.png')
      expect(item.batch).toBeGreaterThanOrEqual(1)
      expect(item.batch).toBeLessThanOrEqual(6)
    }
  })

  it('src/data/items.json is the in-sync export of the catalog (run npm run art:export)', () => {
    expect(exported.map(({ hasArt: _hasArt, ...rest }) => rest)).toEqual(
      catalog.map(({ id, name, category, basePrice, rarity, defectChance, fakeChance, image }) => ({
        id, name, category, basePrice, rarity, defectChance, fakeChance, image,
      })),
    )
  })

  it('has no brand names, logos or labels in subjects and names', () => {
    for (const i of catalog) {
      const text = `${i.name} ${i.subject}`.toLowerCase()
      for (const word of BANNED) expect(text, `${i.id} contains "${word}"`).not.toContain(word)
    }
  })

  it('groups all items into consecutive batches of at most 5, slots 1..n (1-6 already done)', () => {
    const batches = groupBatches(catalog)
    expect(batches[0].batch).toBe(1)
    batches.forEach((b, i) => {
      expect(b.batch).toBe(1 + i)
      expect(b.items.every((x) => x.art === 'done')).toBe(b.batch <= 6)
      expect(b.items.length).toBeLessThanOrEqual(5)
      expect(b.items.map((x) => x.slot)).toEqual(b.items.map((_, n) => n + 1))
    })
    expect(batches.flatMap((b) => b.items)).toHaveLength(1001)
  })
})

describe('art/lib.mjs', () => {
  const batch = groupBatches(catalog)[6]

  it('builds a prompt with every item in order and the art direction', () => {
    const prompt = buildPrompt(batch.items)
    expect(prompt).toContain('2560x512')
    batch.items.forEach((item, n) => expect(prompt).toContain(`${n + 1}. ${item.subject.charAt(0).toUpperCase()}`))
    expect(prompt).toContain('#FF00FF')
  })

  it('builds slice and commit commands with the ids left to right', () => {
    const cmd = buildCommands(batch.batch, batch.items)
    expect(cmd).toContain(`npm run slice -- raw/lote${batch.batch}.png ${batch.items.map((i) => i.id).join(' ')}`)
    expect(cmd).not.toContain('git commit')
    expect(buildCommit(batch.batch, batch.items)).toContain('git commit -m "feat(assets): lote 7')
  })

  it('reports progress state', () => {
    const state = buildState(catalog, { done: { 7: '2026-12-04' } })
    expect(state.total).toBe(1001)
    expect(state.batches[0].done).toBe(true) // lote 1: arte antiga
    expect(state.batches[6].done).toBe(true)
    expect(state.batches[7].done).toBe(false)
  })
})

describe('art/assets.json', () => {
  const names = assets.batches.flatMap((b) => b.names)

  it('has unique batch ids and unique asset names per group', () => {
    expect(new Set(assets.batches.map((b) => b.id)).size).toBe(assets.batches.length)
    for (const group of Object.keys(assets.groups)) {
      const list = assets.batches.filter((b) => b.group === group).flatMap((b) => b.names)
      expect(new Set(list).size, group).toBe(list.length)
    }
    expect(names.length).toBeGreaterThan(200)
  })

  it('every batch is consistent with its slicing mode', () => {
    for (const b of assets.batches) {
      expect(Object.keys(assets.groups)).toContain(b.group)
      expect(['keyed', 'frames', 'layer', 'opaque']).toContain(b.mode)
      for (const n of b.names) expect(n).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      if (b.mode === 'keyed' || b.mode === 'frames') expect(b.layout.cols * b.layout.rows).toBe(b.names.length)
      if (b.mode === 'layer' || b.mode === 'opaque') {
        expect(b.names).toHaveLength(1)
        expect(b.size).toHaveLength(2)
      }
    }
  })

  it('has no brand names or readable-text requests in the prompts', () => {
    for (const b of assets.batches) {
      const text = (b.subjects.join(' ') + ' ' + b.title).toLowerCase()
      for (const word of BANNED) expect(text, b.id + ' contains ' + word).not.toContain(word)
    }
  })

  it('builds a prompt and commands for every batch', () => {
    for (const b of assets.batches) {
      const prompt = buildAssetPrompt(b)
      expect(prompt).toContain('No text, letters, numbers, logos or brands')
      if (b.mode !== 'opaque') expect(prompt).toContain('#FF00FF')
      const cmd = buildAssetCommands(assets.groups, b)
      expect(cmd).toContain('npm run slice:assets -- ' + b.mode + ' raw/' + b.id + '.png')
      expect(cmd).toContain('public/assets/' + assets.groups[b.group].dir)
      expect(cmd).not.toContain('git commit')
    }
  })

  it('has a roadmap of milestones: tier = milestone, ordered, title and garage first', () => {
    expect(assets.batches.every((b) => [1, 2, 3, 4, 5, 6, 7, 9].includes(b.tier))).toBe(true)
    const m1 = assets.batches.filter((b) => b.tier === 1).sort((a, b) => a.rank - b.rank)
    expect(m1.map((b) => b.names[0])).toEqual(['title-key-art', 'garage-day', 'tio-ze-neutral'])
    expect(assets.batches.filter((b) => b.tier === 2)).toHaveLength(6)
    expect(assets.batches.filter((b) => b.tier === 3)).toHaveLength(6)
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(assets.tiers[n].label).toBeTruthy()
      expect(assets.tiers[n].test).toBeTruthy()
    }
  })

  it('buildState exposes both tabs', () => {
    const state = buildState(catalog, { done: {}, assets: { 'scenes-01': '2026-12-04' } }, assets)
    expect(state.assetBatches).toHaveLength(assets.batches.length)
    expect(state.assetBatches.find((b) => b.id === 'scenes-01').done).toBe(true)
    expect(state.assetBatches.find((b) => b.id === 'scenes-02').done).toBe(false)
  })
})
