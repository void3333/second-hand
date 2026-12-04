import type { ItemDef, Rarity } from '../sim'

export interface Tier {
  readonly id: Rarity
  readonly label: string
  /** 1..5: how many pips the tag lights up. */
  readonly pips: number
}

/** Loot-game style tiers. Colors live in CSS (.rar--<id> sets --rar and --rar-glow). */
export const TIERS: Readonly<Record<Rarity, Tier>> = {
  common: { id: 'common', label: 'Comum', pips: 1 },
  uncommon: { id: 'uncommon', label: 'Incomum', pips: 2 },
  rare: { id: 'rare', label: 'Raro', pips: 3 },
  epic: { id: 'epic', label: 'Épico', pips: 4 },
  legendary: { id: 'legendary', label: 'Lendário', pips: 5 },
}

export const TIER_LIST: readonly Tier[] = Object.values(TIERS)

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export interface ItemMeta {
  readonly year: number
  readonly origin: string
  readonly tags: readonly string[]
  /** True while year/origin/tags are guessed by the UI (until the data has real values). */
  readonly derived: boolean
}

const ORIGINS = ['Nacional', 'Nacional', 'Importado', 'Importado', 'Paralelo']

const KEYWORD_TAGS: readonly (readonly [RegExp, string])[] = [
  [/port[áa]til/i, 'portátil'],
  [/crt/i, 'tubo'],
  [/\b(8|16|32|64) bits/i, 'bits'],
  [/colorid/i, 'colorido'],
  [/digital/i, 'digital'],
  [/anal[óo]gic/i, 'analógico'],
  [/profissional|alta/i, 'profissional'],
  [/fita|vhs|cassete/i, 'fita'],
  [/cd\b|disco/i, 'mídia'],
]

const TIER_TAG: Readonly<Record<Rarity, string | null>> = {
  common: null,
  uncommon: 'boa procedência',
  rare: 'peça de coleção',
  epic: 'edição especial',
  legendary: 'relíquia',
}

/**
 * Collector's metadata for an item. Real values from the data win; anything missing is derived
 * deterministically from the item id (PLACEHOLDER: items.json should carry year/origin/tags).
 */
export function itemMeta(def: ItemDef): ItemMeta {
  const h = hash(def.id)
  const derivedTags = [...KEYWORD_TAGS.filter(([re]) => re.test(def.name)).map(([, t]) => t), TIER_TAG[def.rarity]].filter((t): t is string => Boolean(t))
  return {
    year: def.year ?? 1985 + (h % 15),
    origin: def.origin ?? ORIGINS[(h >>> 4) % ORIGINS.length] ?? 'Nacional',
    tags: def.tags ?? derivedTags,
    derived: def.year === undefined || def.origin === undefined || def.tags === undefined,
  }
}
