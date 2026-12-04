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
  scenes: { ext: 'jpg', make: (img) => img.resize(1280, 720, { fit: 'cover' }).jpeg({ quality: 74, mozjpeg: true, progressive: true }) },
  // Fundo em foco suave: pequeno e borrado; o navegador estica suave. Funciona em qualquer nível de qualidade.
  'scenes-soft': { from: 'scenes', ext: 'jpg', make: (img) => img.resize(480, 270, { fit: 'cover' }).blur(1.6).jpeg({ quality: 70, mozjpeg: true, progressive: true }) },
  characters: { ext: 'png', make: (img) => img.resize(256, 320, { fit: 'inside', withoutEnlargement: true }).png({ palette: true, quality: 85, compressionLevel: 9 }) },
  items: { ext: 'png', make: (img) => img.resize(256, 256, { fit: 'inside', withoutEnlargement: true }).png({ palette: true, quality: 85, compressionLevel: 9 }) },
  fx: { ext: 'png', make: (img) => img.resize(96, 96, { fit: 'inside', withoutEnlargement: true }).png({ palette: true, quality: 85, compressionLevel: 9 }) },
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
