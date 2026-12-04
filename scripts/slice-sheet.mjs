// Slices a sprite sheet (items on a flat magenta #FF00FF background) into
// one transparent 512x512 PNG per item.
//
// Usage:
//   node scripts/slice-sheet.mjs <sheet.png> <id> <id> ... [--out public/assets/items]
// Ids are given left to right. Use "skip" to ignore an item you do not want.
// Example:
//   node scripts/slice-sheet.mjs raw/lote1.png audio-01 video-01 skip phones-01 audio-02

import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const OUT_SIZE = 512
const PADDING = 32
const MIN_RUN = 8 // ignore content narrower than this many pixels (noise)
const MERGE_GAP = 24 // columns closer than this belong to the same item
const KEY_START = 20 // magentaness below this is fully opaque
const KEY_RANGE = 235 // magentaness range mapped from opaque to transparent
const ALPHA_CUT = 0.15 // below this opacity a pixel is background noise
const ALPHA_FULL = 0.9 // above this opacity a pixel is treated as solid
const ID_PATTERN = /^[a-z]+-\d{2,3}$/

/** How magenta a pixel is: both red and blue clearly above green. 0..255 */
function magentaness(r, g, b) {
  return Math.max(0, Math.min(r, b) - g)
}

function isBackground(r, g, b) {
  return r > 200 && b > 200 && g < 80
}

/** Finds the horizontal runs of columns that contain item pixels. */
function findRuns(data, width, height, mergeAll) {
  const hasContent = Array.from({ length: width }, () => false)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (hasContent[x]) continue
      const i = (y * width + x) * 4
      if (!isBackground(data[i], data[i + 1], data[i + 2])) hasContent[x] = true
    }
  }

  const runs = []
  let start = -1
  for (let x = 0; x <= width; x++) {
    const on = x < width && hasContent[x]
    if (on && start < 0) start = x
    if (!on && start >= 0) {
      runs.push([start, x - 1])
      start = -1
    }
  }

  const merged = []
  for (const run of runs) {
    const last = merged[merged.length - 1]
    if (last && (mergeAll || run[0] - last[1] < MERGE_GAP)) last[1] = run[1]
    else merged.push([...run])
  }
  return merged.filter(([a, b]) => b - a + 1 >= MIN_RUN)
}

function rowBounds(data, width, height, x0, x1) {
  let top = height
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * width + x) * 4
      if (!isBackground(data[i], data[i + 1], data[i + 2])) {
        if (y < top) top = y
        if (y > bottom) bottom = y
        break
      }
    }
  }
  return [top, bottom]
}

/** Crops a box and turns magenta into transparency, removing the magenta tint on edges. */
function keyOutMagenta(data, width, box) {
  const w = box.right - box.left + 1
  const h = box.bottom - box.top + 1
  const out = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((box.top + y) * width + (box.left + x)) * 4
      const di = (y * w + x) * 4
      const r = data[si]
      const g = data[si + 1]
      const b = data[si + 2]
      const m = magentaness(r, g, b)
      const alpha = 1 - Math.min(1, Math.max(0, (m - KEY_START) / KEY_RANGE))
      if (alpha < ALPHA_CUT) continue // background noise: stays fully transparent
      // un-mix the background: p = a*c + (1-a)*magenta  =>  c = (p - (1-a)*magenta) / a
      const unmix = (p, bg) => Math.max(0, Math.min(255, Math.round((p - (1 - alpha) * bg) / alpha)))
      out[di] = unmix(r, 255)
      out[di + 1] = unmix(g, 0)
      out[di + 2] = unmix(b, 255)
      // clean alpha: nearly opaque becomes opaque, faint edge pixels are rescaled
      const clean = alpha >= ALPHA_FULL ? 1 : (alpha - ALPHA_CUT) / (ALPHA_FULL - ALPHA_CUT)
      out[di + 3] = Math.round(clean * 255)
    }
  }
  return { buffer: out, width: w, height: h }
}

export async function sliceSheet(inputPath, ids, outDir) {
  for (const id of ids) {
    if (id !== 'skip' && !ID_PATTERN.test(id)) {
      throw new Error(`Invalid id "${id}". Use something like audio-01, or "skip".`)
    }
  }

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info

  const runs = findRuns(data, width, height, ids.length === 1)
  if (runs.length !== ids.length) {
    const found = runs.map(([a, b]) => `${a}-${b}`).join(', ')
    throw new Error(
      `Found ${runs.length} item(s) in the image but ${ids.length} id(s) were given. ` +
        `Detected column ranges: ${found || 'none'}. ` +
        `Items may be touching, or the background is not pure magenta.`,
    )
  }

  await mkdir(outDir, { recursive: true })
  const results = []
  for (let n = 0; n < runs.length; n++) {
    const id = ids[n]
    if (id === 'skip') continue
    const [left, right] = runs[n]
    const [top, bottom] = rowBounds(data, width, height, left, right)
    const box = { left, right, top, bottom }
    const keyed = keyOutMagenta(data, width, box)
    const inner = OUT_SIZE - PADDING * 2
    const clear = { r: 0, g: 0, b: 0, alpha: 0 }
    const file = path.join(outDir, `${id}.png`)
    await sharp(keyed.buffer, { raw: { width: keyed.width, height: keyed.height, channels: 4 } })
      .resize(inner, inner, { fit: 'contain', background: clear })
      .extend({ top: PADDING, bottom: PADDING, left: PADDING, right: PADDING, background: clear })
      .png()
      .toFile(file)
    results.push({ id, file, box })
  }
  return results
}

async function main() {
  const args = process.argv.slice(2)
  const outIndex = args.indexOf('--out')
  let outDir = path.join('public', 'assets', 'items')
  if (outIndex >= 0) {
    outDir = args[outIndex + 1]
    args.splice(outIndex, 2)
  }
  const [input, ...ids] = args
  if (!input || ids.length === 0) {
    console.error('Usage: node scripts/slice-sheet.mjs <sheet.png> <id> <id> ... [--out dir]')
    process.exit(1)
  }
  try {
    const results = await sliceSheet(input, ids, outDir)
    for (const r of results) console.log(`ok  ${r.id}  ->  ${r.file}`)
  } catch (error) {
    console.error(`ERROR: ${error.message}`)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
