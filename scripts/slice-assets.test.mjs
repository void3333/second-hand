import { mkdtemp, access } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import { readingOrder, sliceAssets, tileSeamScore } from './slice-assets.mjs'

const W = 400
const H = 300

/** Folha magenta com blocos coloridos: [x, y, w, h, [r,g,b]]. */
async function sheet(file, blocks) {
  const data = Buffer.alloc(W * H * 3)
  for (let i = 0; i < data.length; i += 3) {
    data[i] = 255
    data[i + 1] = 0
    data[i + 2] = 255
  }
  for (const [bx, by, bw, bh, c] of blocks) {
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) {
        const i = (y * W + x) * 3
        data[i] = c[0]
        data[i + 1] = c[1]
        data[i + 2] = c[2]
      }
    }
  }
  await sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file)
}

let dir
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'slice-assets-'))
})

const exists = (f) => access(f).then(() => true, () => false)

describe('keyed', () => {
  it('finds objects in several rows and names them in reading order', async () => {
    const file = path.join(dir, 'grid.png')
    // Linha 1: dois blocos (um largo, um estreito). Linha 2: um bloco.
    await sheet(file, [
      [250, 20, 40, 80, [10, 150, 10]],
      [30, 30, 120, 40, [150, 10, 10]],
      [100, 180, 60, 60, [10, 10, 150]],
    ])
    const out = path.join(dir, 'out-keyed')
    const r = await sliceAssets('keyed', file, ['a-left', 'b-right', 'c-below'], out, { max: 128, pad: 4 })
    expect(r.map((x) => x.name)).toEqual(['a-left', 'b-right', 'c-below'])
    const meta = await sharp(path.join(out, 'a-left.png')).metadata()
    // largo (120x40): mantém a proporção, sem virar quadrado
    expect(meta.width).toBeGreaterThan(meta.height)
    const tall = await sharp(path.join(out, 'b-right.png')).metadata()
    expect(tall.height).toBeGreaterThan(tall.width)
    expect(meta.hasAlpha).toBe(true)
  })

  it('explains when the count does not match', async () => {
    const file = path.join(dir, 'two.png')
    await sheet(file, [[20, 20, 40, 40, [9, 9, 9]], [200, 20, 40, 40, [9, 9, 9]]])
    await expect(sliceAssets('keyed', file, ['one'], path.join(dir, 'o2'))).rejects.toThrow(/Achei 2 objeto/)
  })

  it('rejects bad names', async () => {
    const file = path.join(dir, 'two.png')
    await expect(sliceAssets('keyed', file, ['Bad Name'], path.join(dir, 'o3'))).rejects.toThrow(/Nome inválido/)
  })

  it('reading order groups rows by vertical center', () => {
    const boxes = [
      { left: 200, top: 12, right: 220, bottom: 60 },
      { left: 10, top: 20, right: 90, bottom: 50 },
      { left: 50, top: 200, right: 90, bottom: 240 },
    ]
    expect(readingOrder(boxes).map((b) => b.left)).toEqual([10, 200, 50])
  })
})

describe('frames', () => {
  it('cuts equal cells and gives every frame the same size', async () => {
    const file = path.join(dir, 'frames.png')
    // 4 quadros de 100 de largura; o objeto varia de tamanho em cada um.
    await sheet(file, [
      [30, 100, 20, 20, [200, 200, 0]],
      [135, 90, 30, 40, [200, 200, 0]],
      [240, 110, 20, 10, [200, 200, 0]],
      [330, 95, 40, 30, [200, 200, 0]],
    ])
    const out = path.join(dir, 'out-frames')
    await sliceAssets('frames', file, ['f-01', 'f-02', 'f-03', 'f-04'], out, { max: 64 })
    const sizes = []
    for (const n of ['f-01', 'f-02', 'f-03', 'f-04']) {
      const m = await sharp(path.join(out, `${n}.png`)).metadata()
      sizes.push(`${m.width}x${m.height}`)
    }
    expect(new Set(sizes).size).toBe(1)
  })

  it('checks the grid against the number of names', async () => {
    await expect(sliceAssets('frames', path.join(dir, 'frames.png'), ['a', 'b'], path.join(dir, 'o4'), { cols: 3 })).rejects.toThrow(/3x1/)
  })
})

describe('layer and opaque', () => {
  it('layer keeps the full canvas and makes the background transparent', async () => {
    const file = path.join(dir, 'layer.png')
    await sheet(file, [[100, 100, 50, 50, [20, 120, 20]]])
    const out = path.join(dir, 'out-layer')
    await sliceAssets('layer', file, ['wall'], out, { size: [200, 150] })
    const { data, info } = await sharp(path.join(out, 'wall.png')).raw().toBuffer({ resolveWithObject: true })
    expect([info.width, info.height]).toEqual([200, 150])
    expect(data[3]).toBe(0) // canto = magenta -> transparente
    const center = (62 * 200 + 62) * 4
    expect(data[center + 3]).toBe(255)
  })

  it('opaque resizes to cover, warns on a bad tile seam', async () => {
    const file = path.join(dir, 'opaque.png')
    await sheet(file, [[0, 0, 200, 300, [10, 10, 10]]])
    const out = path.join(dir, 'out-opaque')
    const r = await sliceAssets('opaque', file, ['floor'], out, { size: [128, 128], tile: true })
    const meta = await sharp(r[0].file).metadata()
    expect([meta.width, meta.height]).toEqual([128, 128])
    expect(r[0].warning).toMatch(/emenda/)
    expect(await exists(r[0].file)).toBe(true)
  })

  it('tileSeamScore is 0 for a uniform image', () => {
    expect(tileSeamScore(Buffer.alloc(8 * 8 * 4, 90), 8, 8)).toBe(0)
  })
})
