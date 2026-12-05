// Gera as versões leves das imagens do jogo em public/assets/web/<grupo>/.
// As originais (grandes) ficam intactas; o jogo só usa as de web/ (e o build remove as originais do pacote).
// Incremental: só refaz o que mudou. Pensado para tablets antigos (pouca memória, sem WebP no iOS antigo).
//
// Uso: node scripts/optimize-web.mjs   (roda sozinho antes de `npm run dev` e `npm run build`)

import { mkdir, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = 'public/assets'
const OUT = path.join(ROOT, 'web')

/** Cada grupo: extensão final e como redimensionar. */
const GROUPS = {
  // A arte é o charme do jogo: mantém a resolução original (só recomprime). Nada de reduzir para economizar.
  scenes: { ext: 'jpg', make: (img) => img.resize(1920, 1080, { fit: 'cover', withoutEnlargement: true }).jpeg({ quality: 90, mozjpeg: true, progressive: true, chromaSubsampling: '4:4:4' }) },
  // Fundo em foco suave (atrás da interface): meia resolução e borrado; o navegador estica suavizando.
  'scenes-soft': { from: 'scenes', ext: 'jpg', make: (img) => img.resize(960, 540, { fit: 'cover' }).blur(2.4).jpeg({ quality: 82, mozjpeg: true, progressive: true }) },
  characters: { ext: 'png', make: (img) => img.png({ compressionLevel: 9, effort: 8 }) },
  // Retratos do elenco (subpasta): sem esta linha eles não iam para o site publicado.
  'characters/cast': { ext: 'png', make: (img) => img.png({ compressionLevel: 9, effort: 8 }) },
  items: { ext: 'png', make: (img) => img.png({ compressionLevel: 9, effort: 8 }) },
  fx: { ext: 'png', make: (img) => img.png({ compressionLevel: 9, effort: 8 }) },
}

async function mtime(file) {
  try {
    return (await stat(file)).mtimeMs
  } catch {
    return 0
  }
}

async function one(group, file, spec) {
  const src = path.join(ROOT, spec.from ?? group, file)
  const dest = path.join(OUT, group, `${path.parse(file).name}.${spec.ext}`)
  if ((await mtime(dest)) >= (await mtime(src))) return 0
  await spec.make(sharp(src)).toFile(dest)
  return 1
}

let done = 0
let skipped = 0
for (const [group, spec] of Object.entries(GROUPS)) {
  await mkdir(path.join(OUT, group), { recursive: true })
  let files = []
  try {
    files = (await readdir(path.join(ROOT, spec.from ?? group))).filter((f) => f.toLowerCase().endsWith('.png'))
  } catch {
    continue
  }
  for (let i = 0; i < files.length; i += 4) {
    const results = await Promise.all(files.slice(i, i + 4).map((f) => one(group, f, spec)))
    for (const r of results) {
      if (r) done++
      else skipped++
    }
  }
}
console.log(`web: ${done} imagem(ns) gerada(s), ${skipped} já em dia`)
