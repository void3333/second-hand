import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { ACHIEVEMENTS } from './index'

const root = new URL('../../', import.meta.url)

it('tem uma cartela por tema e um PNG transparente e único por conquista', async () => {
  const manifest = JSON.parse(await readFile(new URL('tools/art-board/achievement-batches.json', root), 'utf8')) as {
    id: string; names: string[]
  }[]
  expect(manifest).toHaveLength(10)
  expect(manifest.flatMap(sheet => sheet.names)).toEqual(ACHIEVEMENTS.map(badge => badge.id))
  for (const sheet of manifest) {
    expect(sheet.names).toHaveLength(10)
    const original = await readFile(new URL(`tools/art-board/achievement-sheets/${sheet.id}.png`, root))
    const { width, height } = await sharp(original).metadata()
    expect(width).toBeGreaterThan(height)
  }
  const hashes = await Promise.all(ACHIEVEMENTS.map(async ({ icon }) => {
    const image = await readFile(new URL(`public/${icon}`, root))
    const metadata = await sharp(image).metadata()
    expect(metadata.format).toBe('png')
    expect(metadata.hasAlpha).toBe(true)
    expect(Math.max(metadata.width, metadata.height)).toBeLessThanOrEqual(144)
    return createHash('sha256').update(image).digest('hex')
  }))
  expect(new Set(hashes).size).toBe(100)
})
