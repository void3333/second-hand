import { mkdtemp, access } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import { sliceSheet } from './slice-sheet.mjs'

const WIDTH = 1200
const HEIGHT = 300

/** Magenta sheet with three solid blocks (grey, teal, charcoal). */
async function makeSheet(dir) {
  const data = Buffer.alloc(WIDTH * HEIGHT * 3)
  for (let i = 0; i < data.length; i += 3) {
    data[i] = 255
    data[i + 1] = 0
    data[i + 2] = 255
  }
  const paint = (x0, y0, w, h, [r, g, b]) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const i = (y * WIDTH + x) * 3
        data[i] = r
        data[i + 1] = g
        data[i + 2] = b
      }
    }
  }
  paint(100, 60, 160, 160, [150, 150, 150])
  paint(500, 80, 140, 120, [105, 140, 130])
  paint(900, 40, 120, 200, [60, 58, 55])
  const file = path.join(dir, 'sheet.png')
  await sharp(data, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
    .png()
    .toFile(file)
  return file
}

async function pixel(file, x, y) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const i = (y * info.width + x) * 4
  return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3], width: info.width, height: info.height }
}

describe('sliceSheet', () => {
  let dir
  let sheet

  beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'slice-'))
    sheet = await makeSheet(dir)
  })

  it('writes one 512x512 PNG per id and skips "skip"', async () => {
    const out = path.join(dir, 'out1')
    const results = await sliceSheet(sheet, ['audio-01', 'skip', 'phones-01'], out)
    expect(results.map((r) => r.id)).toEqual(['audio-01', 'phones-01'])
    await access(path.join(out, 'audio-01.png'))
    await access(path.join(out, 'phones-01.png'))
    await expect(access(path.join(out, 'skip.png'))).rejects.toThrow()
    const p = await pixel(path.join(out, 'audio-01.png'), 0, 0)
    expect(p.width).toBe(512)
    expect(p.height).toBe(512)
  })

  it('makes the background transparent and keeps the item opaque with true colors', async () => {
    const out = path.join(dir, 'out2')
    await sliceSheet(sheet, ['audio-01', 'video-01', 'games-01'], out)
    const file = path.join(out, 'audio-01.png')
    const corner = await pixel(file, 2, 2)
    expect(corner.a).toBe(0)
    const center = await pixel(file, 256, 256)
    expect(center.a).toBe(255)
    expect(Math.abs(center.r - 150)).toBeLessThan(6)
    expect(Math.abs(center.g - 150)).toBeLessThan(6)
    expect(Math.abs(center.b - 150)).toBeLessThan(6)
  })

  it('keeps at least 32 px of transparent padding', async () => {
    const out = path.join(dir, 'out3')
    await sliceSheet(sheet, ['audio-01', 'video-01', 'games-01'], out)
    const { data, info } = await sharp(path.join(out, 'video-01.png'))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const edge = x < 31 || y < 31 || x > info.width - 32 || y > info.height - 32
        if (edge) expect(data[(y * info.width + x) * 4 + 3]).toBe(0)
      }
    }
  })

  it('treats the whole picture as one item when a single id is given', async () => {
    const out = path.join(dir, 'out4')
    const results = await sliceSheet(sheet, ['games-01'], out)
    expect(results).toHaveLength(1)
  })

  it('fails with a clear message when the number of items does not match', async () => {
    await expect(sliceSheet(sheet, ['audio-01', 'video-01'], path.join(dir, 'out5'))).rejects.toThrow(
      /Found 3 item\(s\) .* 2 id\(s\)/,
    )
  })

  it('rejects invalid ids', async () => {
    await expect(sliceSheet(sheet, ['Audio 1', 'b-02', 'c-03'], path.join(dir, 'out6'))).rejects.toThrow(
      /Invalid id/,
    )
  })
})
