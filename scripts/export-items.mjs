// Exporta art/catalog.json (1001 itens) para src/data/items.json, o catálogo do jogo.
// Só os campos que o jogo usa. Rode depois de editar o catálogo: npm run art:export
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'

const catalog = JSON.parse(await readFile(new URL('../art/catalog.json', import.meta.url), 'utf8'))
// hasArt: o arquivo do sprite já existe. O jogo só sorteia itens com arte (quando há itens suficientes).
const items = catalog.map(({ id, name, category, basePrice, rarity, defectChance, fakeChance, image }) => ({
  id, name, category, basePrice, rarity, defectChance, fakeChance, image,
  hasArt: existsSync(new URL(`../public/assets/items/${image}`, import.meta.url)),
}))
await writeFile(new URL('../src/data/items.json', import.meta.url), `${JSON.stringify(items, null, 2)}\n`, 'utf8')
console.log(`items.json: ${items.length} itens, ${items.filter((i) => i.hasArt).length} com arte`)
