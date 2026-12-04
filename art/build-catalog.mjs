// Gera art/catalog.json: o catálogo-mestre de 1001 itens (30 existentes + 971 novos).
//
// Entrada: art/bases/<categoria>.txt (famílias de itens com 3 variações cada) e
// src/data/items.json (os 30 itens já desenhados).
// Saída: art/catalog.json (um objeto por item, com metadados de jogo e de arte).
//
// Uso: node art/build-catalog.mjs
// ATENÇÃO: sobrescreve art/catalog.json. Depois de gerado, o catálogo pode ser
// editado à mão; só rode de novo se quiser recomeçar do zero.

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const TARGET_TOTAL = 1001
export const FIRST_NEW_BATCH = 7
export const BATCH_SIZE = 5

/** Ordem das categorias (também a ordem do rodízio entre lotes). */
export const CATEGORIES = [
  'audio', 'video', 'games', 'phones', 'computing', 'photo',
  'office', 'toys', 'tools', 'home', 'music', 'car',
]

const CATEGORY_PT = {
  audio: 'áudio', video: 'vídeo', games: 'games', phones: 'telefones',
  computing: 'informática', photo: 'foto', office: 'escritório', toys: 'brinquedos',
  tools: 'ferramentas', home: 'casa', music: 'música', car: 'carro',
}

const DEFECT_BASE = {
  audio: 0.2, video: 0.18, games: 0.22, phones: 0.22, computing: 0.2, photo: 0.18,
  office: 0.15, toys: 0.2, tools: 0.15, home: 0.17, music: 0.18, car: 0.17,
}
const FAKE_BASE = {
  audio: 0.04, video: 0.02, games: 0.1, phones: 0.06, computing: 0.03, photo: 0.04,
  office: 0.01, toys: 0.08, tools: 0.02, home: 0.01, music: 0.04, car: 0.03,
}
const RARITY_DEFECT_ADD = { common: 0, uncommon: 0.03, rare: 0.05 }
const RARITY_FAKE_MULT = { common: 1, uncommon: 2.2, rare: 3 }
const RARITY_ORDER = ['common', 'uncommon', 'rare']
const RARITY_CODE = { c: 'common', u: 'uncommon', r: 'rare' }

/** Descrição em inglês dos 30 itens já desenhados (para o prompt, caso precisem refazer). */
const LEGACY_SUBJECT = {
  'audio-01': 'portable cassette player with a belt clip and a small speaker grille',
  'video-01': '14-inch CRT computer monitor with a tilt base',
  'games-01': 'tower-shaped 32-bit disc console in teal and grey with one controller',
  'phones-01': 'brick mobile phone with a stub antenna and a number pad',
  'audio-02': 'portable CD player with a flip lid',
  'audio-03': 'portable AM/FM radio with a telescopic antenna and a carry strap',
  'audio-04': 'stereo headphones with a padded headband',
  'audio-05': 'radio boombox with a CD lid and a cassette door',
  'audio-06': 'modular stereo system tower with separate component decks and side speakers',
  'video-02': '14-inch CRT television with knobs and a rabbit-ear antenna',
  'video-03': 'VHS cassette recorder with a flap door and a row of buttons',
  'video-04': '20-inch CRT television in a wood-look cabinet',
  'video-05': 'compact VHS camcorder with a flip viewfinder',
  'video-06': '8 mm film camcorder with a large lens and a hand strap',
  'games-02': '8-bit cartridge console with a front cartridge slot and two controllers',
  'games-03': '16-bit cartridge console with a wide slot and a controller',
  'games-04': 'wired game controller with a cross pad and four buttons',
  'games-05': 'monochrome handheld game console with a small screen and a cross pad',
  'games-06': '64-bit cartridge console with a top slot and a three-pronged controller',
  'phones-02': 'corded desk telephone with a coiled handset cord',
  'phones-03': 'small message pager with a tiny blank screen and a belt clip',
  'phones-04': 'cordless home phone with a short antenna and a charging base',
  'phones-05': 'compact digital mobile phone with a stub antenna',
  'phones-06': 'foldable digital mobile phone with a flip cover and a short antenna',
  'computing-01': 'ball mouse with a cable and two buttons',
  'computing-02': 'computer keyboard with a coiled cable',
  'computing-03': 'external dial-up modem with a row of dark indicator windows',
  'computing-04': 'desktop inkjet printer with a paper tray',
  'computing-05': 'beige desktop tower computer with a floppy slot and a CD drive',
  'computing-06': 'laptop with a monochrome LCD screen and a thick body',
}

/** Em que folha (lote 1 a 6) cada item antigo foi gerado, da esquerda para a direita. */
const LEGACY_BATCHES = [
  ['audio-01', 'video-01', 'games-01', 'phones-01', 'audio-02'],
  ['audio-03', 'audio-04', 'audio-05', 'audio-06', 'video-02'],
  ['games-02', 'video-03', 'video-04', 'video-05', 'video-06'],
  ['games-03', 'games-04', 'games-05', 'games-06', 'phones-02'],
  ['phones-03', 'phones-04', 'phones-05', 'phones-06', 'computing-01'],
  ['computing-02', 'computing-03', 'computing-04', 'computing-05', 'computing-06'],
]

function hashUnit(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000 // 0..1
}

function roundPrice(value) {
  if (value < 100) return Math.max(5, Math.round(value / 5) * 5)
  if (value < 500) return Math.round(value / 10) * 10
  return Math.round(value / 25) * 25
}

function round2(value) {
  return Math.round(value * 100) / 100
}

function bumpRarity(rarity, mult) {
  if (mult < 1.7) return rarity
  const i = Math.min(RARITY_ORDER.length - 1, RARITY_ORDER.indexOf(rarity) + 1)
  return RARITY_ORDER[i]
}

function chances(category, rarity, key) {
  const j = hashUnit(key)
  const defect = DEFECT_BASE[category] + RARITY_DEFECT_ADD[rarity] + (j - 0.5) * 0.06
  const fake = FAKE_BASE[category] * RARITY_FAKE_MULT[rarity] * (0.8 + 0.4 * hashUnit(`${key}#fake`))
  return {
    defectChance: round2(Math.min(0.6, Math.max(0.05, defect))),
    fakeChance: round2(Math.min(0.35, Math.max(0, fake))),
  }
}

async function readBases(category) {
  const text = await readFile(path.join(ROOT, 'art', 'bases', `${category}.txt`), 'utf8')
  const families = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const [name, subject, price, code, variantsText = ''] = line.split('|')
    const rarity = RARITY_CODE[code]
    if (!name || !subject || !rarity || !(Number(price) > 0)) {
      throw new Error(`Linha inválida em ${category}.txt: ${line}`)
    }
    const variants = variantsText
      .split(';')
      .filter(Boolean)
      .map((v) => {
        const [suffix, extra, mult] = v.split('~')
        if (!suffix || !extra || !(Number(mult) > 0)) throw new Error(`Variação inválida: ${line}`)
        return { suffix, extra, mult: Number(mult) }
      })
    families.push({ name, subject, price: Number(price), rarity, variants })
  }
  return families
}

function makeItem({ category, number, name, subject, price, rarity, family, variant }) {
  const id = `${category}-${String(number).padStart(3, '0')}`
  return {
    id,
    name,
    category,
    basePrice: roundPrice(price),
    rarity,
    ...chances(category, rarity, id),
    image: `${id}.png`,
    subject,
    family,
    variant,
  }
}

export async function buildCatalog() {
  const legacy = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'items.json'), 'utf8'))

  /** @type {Record<string, any[]>} */
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, []]))
  const existing = []

  // 1) Os 30 itens já desenhados. Mantêm os números de jogo; o id ganha 3 dígitos.
  const counters = Object.fromEntries(CATEGORIES.map((c) => [c, 0]))
  for (const item of legacy) {
    counters[item.category] += 1
    const id = `${item.category}-${String(counters[item.category]).padStart(3, '0')}`
    existing.push({
      id,
      legacyId: item.id,
      name: item.name,
      category: item.category,
      basePrice: item.basePrice,
      rarity: item.rarity,
      defectChance: item.defectChance,
      fakeChance: item.fakeChance,
      image: item.image, // arquivo antigo (2 dígitos) até a migração de nomes
      subject: LEGACY_SUBJECT[item.id] ?? item.name,
      family: item.name,
      variant: 0,
      batch: LEGACY_BATCHES.findIndex((l) => l.includes(item.id)) + 1,
      slot: LEGACY_BATCHES.find((l) => l.includes(item.id)).indexOf(item.id) + 1,
      art: 'done',
    })
  }
  const usedNames = new Set(existing.map((i) => i.name.toLowerCase()))

  // 2) Os itens novos, por categoria.
  for (const category of CATEGORIES) {
    let number = counters[category]
    for (const fam of await readBases(category)) {
      const all = [
        { suffix: '', extra: '', mult: 1 },
        ...fam.variants,
      ]
      all.forEach((v, index) => {
        number += 1
        const name = v.suffix ? `${fam.name} ${v.suffix}` : fam.name
        const subject = v.extra ? `${fam.subject}, ${v.extra}` : fam.subject
        byCategory[category].push(
          makeItem({
            category,
            number,
            name,
            subject,
            price: fam.price * v.mult,
            rarity: bumpRarity(fam.rarity, v.mult),
            family: fam.name,
            variant: index,
          }),
        )
      })
    }
  }

  // 3) Ajusta para exatamente 1001: tira variações do fim das categorias maiores.
  let total = existing.length + CATEGORIES.reduce((s, c) => s + byCategory[c].length, 0)
  while (total > TARGET_TOTAL) {
    const biggest = CATEGORIES.reduce((a, b) => (byCategory[b].length > byCategory[a].length ? b : a))
    byCategory[biggest].pop()
    total -= 1
  }
  if (total < TARGET_TOTAL) throw new Error(`Faltam ${TARGET_TOTAL - total} itens nas bases.`)

  // 4) Nomes únicos.
  for (const category of CATEGORIES) {
    for (const item of byCategory[category]) {
      const key = item.name.toLowerCase()
      if (usedNames.has(key)) throw new Error(`Nome repetido: ${item.name}`)
      usedNames.add(key)
    }
  }

  // 5) Lotes de 5 em rodízio entre categorias (cada lote varia de categoria).
  const queues = CATEGORIES.map((c) => [...byCategory[c]])
  const order = []
  while (queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const next = q.shift()
      if (next) order.push(next)
    }
  }
  order.forEach((item, i) => {
    item.batch = FIRST_NEW_BATCH + Math.floor(i / BATCH_SIZE)
    item.slot = (i % BATCH_SIZE) + 1
    item.art = 'pending'
  })

  return [...existing, ...order]
}

export { CATEGORY_PT }

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const catalog = await buildCatalog()
  await writeFile(path.join(ROOT, 'art', 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  const batches = new Set(catalog.map((i) => i.batch).filter((b) => b !== null))
  console.log(`catalog.json: ${catalog.length} itens, ${batches.size} lotes (1-6 já prontos)`)
}
