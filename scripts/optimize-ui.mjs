// Gera cópias leves da arte de UI para o jogo: public/assets/ui -> public/assets/ui-web.
// As originais (grandes) continuam intactas; o CSS e os componentes usam só ui-web.
//
// Uso: node scripts/optimize-ui.mjs   (ou npm run ui:optimize)

import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SRC = 'public/assets/ui'
const OUT = 'public/assets/ui-web'

/** Largura/altura máxima (px) por prefixo do nome. Molduras 256 mantêm o corte de 9 fatias nítido. */
const MAX = [
  ['cursor-', 32],
  ['icon-', 128],
  ['badge-', 96],
  ['stamp-', 192],
  ['price-tag-', 256],
  ['balloon-', 320],
  ['btn-', 256],
  ['panel-', 256],
  ['meter-', 256],
  ['tab-', 192],
]

const maxFor = (name) => MAX.find(([p]) => name.startsWith(p))?.[1] ?? 128

await mkdir(OUT, { recursive: true })
let before = 0
let after = 0
for (const file of (await readdir(SRC)).filter((f) => f.endsWith('.png'))) {
  const size = maxFor(file)
  const input = path.join(SRC, file)
  const output = path.join(OUT, file)
  const info = await sharp(input)
    .resize(size, size, { fit: 'inside', kernel: 'lanczos3', withoutEnlargement: true })
    .png({ palette: true, quality: 90, compressionLevel: 9 })
    .toFile(output)
  const orig = (await sharp(input).metadata()).size ?? 0
  before += orig
  after += info.size
  console.log(`${file}: ${info.width}x${info.height} ${(info.size / 1024).toFixed(1)} KB`)
}
console.log(`total: ${(after / 1024).toFixed(0)} KB (originais ${(before / 1024).toFixed(0)} KB)`)
