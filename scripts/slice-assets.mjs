// Fatiador de assets que NÃO são os itens do catálogo (esses usam slice-sheet.mjs).
//
// Uso:
//   node scripts/slice-assets.mjs <modo> <imagem> <nome> <nome> ... --out <pasta> [opções]
//
// Modos:
//   keyed   Objetos soltos em fundo magenta (UI, props, retratos). Acha cada objeto sozinho
//           (grade livre, várias linhas), recorta justo, tira o magenta e redimensiona
//           mantendo a proporção. Nomes na ordem de leitura (esquerda->direita, cima->baixo).
//           Opções: --max 512 (maior lado)  --pad 8  --grid 3x2 (força grade igual, para
//           objetos que se encostam)
//   frames  Quadros de animação em grade igual (--cols N, --rows M; padrão: 1 linha com
//           tantas colunas quanto nomes). Tira o magenta e usa a MESMA caixa em todos os
//           quadros, para a animação não tremer. Opções: --max 512
//   layer   Camada de cenário em fundo magenta: tira o magenta e mantém o quadro inteiro
//           (--size 1920x1080), para as camadas se alinharem.
//   opaque  Imagem cheia, sem tirar cor (cenários, texturas): redimensiona para --size
//           (cobre o quadro, recorta o excesso). Texturas: avisa se a emenda não fecha.
//
// Exemplo:
//   node scripts/slice-assets.mjs keyed raw/ui-btn-01.png btn-primary-normal btn-primary-hover --out public/assets/ui

import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const KEY_START = 20
const KEY_RANGE = 235
const ALPHA_CUT = 0.15
const ALPHA_FULL = 0.9
const SCALE = 4 // a detecção de objetos roda em 1/4 da resolução
const MERGE_GAP = 6 // (em células da detecção) objetos mais perto que isso viram um só
const MIN_AREA = 12 // (em células) abaixo disso é ruído
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

const magentaness = (r, g, b) => Math.max(0, Math.min(r, b) - g)
const isBackground = (r, g, b) => r > 200 && b > 200 && g < 80

async function loadRaw(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** Recorta uma caixa e troca o magenta por transparência (mesma lógica do slice-sheet). */
function keyOut(data, width, box) {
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
      const alpha = 1 - Math.min(1, Math.max(0, (magentaness(r, g, b) - KEY_START) / KEY_RANGE))
      if (alpha < ALPHA_CUT) continue
      const unmix = (p, bg) => Math.max(0, Math.min(255, Math.round((p - (1 - alpha) * bg) / alpha)))
      out[di] = unmix(r, 255)
      out[di + 1] = unmix(g, 0)
      out[di + 2] = unmix(b, 255)
      const clean = alpha >= ALPHA_FULL ? 1 : (alpha - ALPHA_CUT) / (ALPHA_FULL - ALPHA_CUT)
      out[di + 3] = Math.round(clean * 255)
    }
  }
  return { buffer: out, width: w, height: h }
}

/** Caixa justa do conteúdo (pixels que não são fundo) dentro de uma região. */
function contentBox(data, width, region) {
  let left = Infinity
  let top = Infinity
  let right = -1
  let bottom = -1
  for (let y = region.top; y <= region.bottom; y++) {
    for (let x = region.left; x <= region.right; x++) {
      const i = (y * width + x) * 4
      if (isBackground(data[i], data[i + 1], data[i + 2])) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  return right < 0 ? null : { left, top, right, bottom }
}

/** Acha os objetos: componentes conexos numa grade reduzida, depois funde os vizinhos. */
export function detectObjects(data, width, height) {
  const gw = Math.ceil(width / SCALE)
  const gh = Math.ceil(height / SCALE)
  const mask = new Uint8Array(gw * gh)
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let on = 0
      for (let dy = 0; dy < SCALE && !on; dy++) {
        for (let dx = 0; dx < SCALE; dx++) {
          const x = gx * SCALE + dx
          const y = gy * SCALE + dy
          if (x >= width || y >= height) continue
          const i = (y * width + x) * 4
          if (!isBackground(data[i], data[i + 1], data[i + 2])) {
            on = 1
            break
          }
        }
      }
      mask[gy * gw + gx] = on
    }
  }

  const seen = new Uint8Array(gw * gh)
  let boxes = []
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue
    const stack = [start]
    seen[start] = 1
    let l = gw
    let t = gh
    let r = -1
    let b = -1
    let area = 0
    while (stack.length > 0) {
      const cur = stack.pop()
      const cx = cur % gw
      const cy = (cur - cx) / gw
      area++
      if (cx < l) l = cx
      if (cx > r) r = cx
      if (cy < t) t = cy
      if (cy > b) b = cy
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue
        const ni = ny * gw + nx
        if (mask[ni] && !seen[ni]) {
          seen[ni] = 1
          stack.push(ni)
        }
      }
    }
    if (area >= MIN_AREA) boxes.push({ l, t, r, b })
  }

  // Funde caixas próximas (peças de um mesmo objeto, ex.: antena separada do corpo).
  let merged = true
  while (merged) {
    merged = false
    outer: for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const c = boxes[j]
        const gapX = Math.max(0, Math.max(a.l, c.l) - Math.min(a.r, c.r) - 1)
        const gapY = Math.max(0, Math.max(a.t, c.t) - Math.min(a.b, c.b) - 1)
        if (gapX < MERGE_GAP && gapY < MERGE_GAP) {
          boxes[i] = { l: Math.min(a.l, c.l), t: Math.min(a.t, c.t), r: Math.max(a.r, c.r), b: Math.max(a.b, c.b) }
          boxes.splice(j, 1)
          merged = true
          break outer
        }
      }
    }
  }

  const px = boxes.map((b) => ({
    left: b.l * SCALE,
    top: b.t * SCALE,
    right: Math.min(width - 1, (b.r + 1) * SCALE - 1),
    bottom: Math.min(height - 1, (b.b + 1) * SCALE - 1),
  }))
  return readingOrder(px)
}

/** Agrupa em linhas (centros verticais próximos) e ordena cada linha da esquerda para a direita. */
export function readingOrder(boxes) {
  const sorted = [...boxes].sort((a, b) => a.top + a.bottom - (b.top + b.bottom))
  const rows = []
  for (const box of sorted) {
    const cy = (box.top + box.bottom) / 2
    const row = rows.find((r) => Math.abs(r.cy - cy) < r.h / 2)
    if (row) {
      row.boxes.push(box)
      row.cy = row.boxes.reduce((s, b) => s + (b.top + b.bottom) / 2, 0) / row.boxes.length
      row.h = Math.max(row.h, box.bottom - box.top + 1)
    } else {
      rows.push({ cy, h: box.bottom - box.top + 1, boxes: [box] })
    }
  }
  return rows.sort((a, b) => a.cy - b.cy).flatMap((r) => r.boxes.sort((a, b) => a.left - b.left))
}

function parseGrid(text) {
  const m = /^(\d+)x(\d+)$/.exec(text ?? '')
  return m ? { cols: Number(m[1]), rows: Number(m[2]) } : null
}

function gridCells(width, height, cols, rows) {
  const cells = []
  const cw = Math.floor(width / cols)
  const ch = Math.floor(height / rows)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ left: c * cw, top: r * ch, right: (c + 1) * cw - 1, bottom: (r + 1) * ch - 1 })
    }
  }
  return cells
}

const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }

async function writeKeyed(data, width, box, file, max, pad) {
  const keyed = keyOut(data, width, box)
  await sharp(keyed.buffer, { raw: { width: keyed.width, height: keyed.height, channels: 4 } })
    .resize(max - pad * 2, max - pad * 2, { fit: 'inside', withoutEnlargement: false })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: CLEAR })
    .png()
    .toFile(file)
}

function checkNames(names) {
  if (names.length === 0) throw new Error('Informe pelo menos um nome.')
  for (const n of names) {
    if (n !== 'skip' && !NAME_PATTERN.test(n)) {
      throw new Error(`Nome inválido "${n}". Use minúsculas, números e hífens (ex.: btn-primary-normal), ou "skip".`)
    }
  }
}

/** Mede se as bordas opostas de uma textura combinam (0 = emenda perfeita). */
export function tileSeamScore(data, width, height) {
  let diff = 0
  let n = 0
  for (let y = 0; y < height; y++) {
    const a = (y * width) * 4
    const b = (y * width + width - 1) * 4
    for (let k = 0; k < 3; k++) diff += Math.abs(data[a + k] - data[b + k])
    n += 3
  }
  for (let x = 0; x < width; x++) {
    const a = x * 4
    const b = ((height - 1) * width + x) * 4
    for (let k = 0; k < 3; k++) diff += Math.abs(data[a + k] - data[b + k])
    n += 3
  }
  return diff / n
}

export async function sliceAssets(mode, input, names, outDir, options = {}) {
  checkNames(names)
  await mkdir(outDir, { recursive: true })
  const max = options.max ?? 512
  const pad = options.pad ?? 8
  const results = []

  if (mode === 'opaque') {
    if (names.length !== 1) throw new Error('O modo opaque recebe exatamente 1 nome.')
    const [w, h] = options.size ?? [null, null]
    const file = path.join(outDir, `${names[0]}.png`)
    let pipe = sharp(input)
    if (w && h) pipe = pipe.resize(w, h, { fit: 'cover' })
    await pipe.png().toFile(file)
    let warning = null
    if (options.tile) {
      const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      const score = tileSeamScore(data, info.width, info.height)
      if (score > 28) warning = `a emenda da textura não fecha direito (diferença ${score.toFixed(1)}); teste repetindo a imagem.`
    }
    results.push({ name: names[0], file, warning })
    return results
  }

  const { data, width, height } = await loadRaw(input)

  if (mode === 'layer') {
    if (names.length !== 1) throw new Error('O modo layer recebe exatamente 1 nome.')
    const keyed = keyOut(data, width, { left: 0, top: 0, right: width - 1, bottom: height - 1 })
    const file = path.join(outDir, `${names[0]}.png`)
    let pipe = sharp(keyed.buffer, { raw: { width, height, channels: 4 } })
    if (options.size) pipe = pipe.resize(options.size[0], options.size[1], { fit: 'fill' })
    await pipe.png().toFile(file)
    results.push({ name: names[0], file })
    return results
  }

  if (mode === 'frames') {
    const cols = options.cols ?? names.length
    const rows = options.rows ?? 1
    if (cols * rows !== names.length) {
      throw new Error(`A grade ${cols}x${rows} tem ${cols * rows} quadros, mas ${names.length} nome(s) foram dados.`)
    }
    const cells = gridCells(width, height, cols, rows)
    // Caixa única (união) para que todos os quadros fiquem alinhados.
    const boxes = cells.map((c) => contentBox(data, width, c))
    if (boxes.some((b) => b === null)) throw new Error('Algum quadro está vazio (só magenta). Confira a grade.')
    const rel = boxes.map((b, i) => ({
      left: b.left - cells[i].left, top: b.top - cells[i].top,
      right: b.right - cells[i].left, bottom: b.bottom - cells[i].top,
    }))
    const union = {
      left: Math.min(...rel.map((b) => b.left)), top: Math.min(...rel.map((b) => b.top)),
      right: Math.max(...rel.map((b) => b.right)), bottom: Math.max(...rel.map((b) => b.bottom)),
    }
    const ratio = Math.min(1, (max - pad * 2) / Math.max(union.right - union.left + 1, union.bottom - union.top + 1))
    for (let i = 0; i < names.length; i++) {
      if (names[i] === 'skip') continue
      const box = {
        left: cells[i].left + union.left, top: cells[i].top + union.top,
        right: cells[i].left + union.right, bottom: cells[i].top + union.bottom,
      }
      const keyed = keyOut(data, width, box)
      const file = path.join(outDir, `${names[i]}.png`)
      await sharp(keyed.buffer, { raw: { width: keyed.width, height: keyed.height, channels: 4 } })
        .resize(Math.round(keyed.width * ratio), Math.round(keyed.height * ratio))
        .png()
        .toFile(file)
      results.push({ name: names[i], file })
    }
    return results
  }

  if (mode === 'keyed') {
    const grid = options.grid
    let boxes
    if (grid) {
      if (grid.cols * grid.rows !== names.length) {
        throw new Error(`A grade ${grid.cols}x${grid.rows} tem ${grid.cols * grid.rows} células, mas ${names.length} nome(s) foram dados.`)
      }
      boxes = gridCells(width, height, grid.cols, grid.rows).map((c) => contentBox(data, width, c))
      if (boxes.some((b) => b === null)) throw new Error('Alguma célula da grade está vazia.')
    } else {
      boxes = detectObjects(data, width, height)
      if (boxes.length !== names.length) {
        const found = boxes.map((b) => `(${b.left},${b.top})-(${b.right},${b.bottom})`).join(' ')
        throw new Error(
          `Achei ${boxes.length} objeto(s) na imagem, mas ${names.length} nome(s) foram dados. ` +
            `Caixas: ${found || 'nenhuma'}. Se há objetos encostados, use --grid CxL; se o fundo não é magenta puro, gere de novo.`,
        )
      }
    }
    for (let i = 0; i < names.length; i++) {
      if (names[i] === 'skip') continue
      const file = path.join(outDir, `${names[i]}.png`)
      await writeKeyed(data, width, boxes[i], file, max, pad)
      results.push({ name: names[i], file, box: boxes[i] })
    }
    return results
  }

  throw new Error(`Modo desconhecido "${mode}". Use keyed, frames, layer ou opaque.`)
}

function takeFlag(args, flag) {
  const i = args.indexOf(flag)
  if (i < 0) return null
  const value = args[i + 1]
  args.splice(i, 2)
  return value ?? null
}

async function main() {
  const args = process.argv.slice(2)
  const out = takeFlag(args, '--out')
  const max = takeFlag(args, '--max')
  const pad = takeFlag(args, '--pad')
  const size = takeFlag(args, '--size')
  const cols = takeFlag(args, '--cols')
  const rows = takeFlag(args, '--rows')
  const grid = takeFlag(args, '--grid')
  const tileIdx = args.indexOf('--tile')
  const tile = tileIdx >= 0
  if (tile) args.splice(tileIdx, 1)
  const [mode, input, ...names] = args
  if (!mode || !input || !out || names.length === 0) {
    console.error('Uso: node scripts/slice-assets.mjs <keyed|frames|layer|opaque> <imagem> <nome>... --out <pasta> [--max N] [--pad N] [--size WxH] [--cols N --rows M] [--grid CxL] [--tile]')
    process.exit(1)
  }
  const sizeMatch = /^(\d+)x(\d+)$/.exec(size ?? '')
  try {
    const results = await sliceAssets(mode, input, names, out, {
      max: max ? Number(max) : undefined,
      pad: pad ? Number(pad) : undefined,
      size: sizeMatch ? [Number(sizeMatch[1]), Number(sizeMatch[2])] : undefined,
      cols: cols ? Number(cols) : undefined,
      rows: rows ? Number(rows) : undefined,
      grid: parseGrid(grid),
      tile,
    })
    for (const r of results) {
      console.log(`ok  ${r.name}  ->  ${r.file}`)
      if (r.warning) console.log(`AVISO: ${r.warning}`)
    }
  } catch (error) {
    console.error(`ERRO: ${error.message}`)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
