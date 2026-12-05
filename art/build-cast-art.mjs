// Gera src/store/castArt.gen.ts: ids dos moradores que já têm retrato próprio (os 3 rostos).
// Uso: node art/build-cast-art.mjs  (rode de novo quando chegarem retratos novos)
import { readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(ROOT, 'public', 'assets', 'characters', 'cast')
const files = new Set(await readdir(dir).catch(() => []))
const ids = [...files]
  .filter((f) => f.endsWith('-neutral.png'))
  .map((f) => f.slice(0, -'-neutral.png'.length))
  .filter((id) => files.has(`${id}-happy.png`) && files.has(`${id}-angry.png`))
  .sort()
const out = `// Gerado por \`node art/build-cast-art.mjs\`. Não editar à mão.\n/** Residents whose own portraits exist (neutral, happy and angry). */\nexport const CAST_WITH_ART: ReadonlySet<string> = new Set(${JSON.stringify(ids, null, 2)})\n`
await writeFile(path.join(ROOT, 'src', 'store', 'castArt.gen.ts'), out, 'utf8')
console.log(`castArt.gen.ts: ${ids.length} moradores com retrato`)
