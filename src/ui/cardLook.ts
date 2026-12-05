import type { Finding, ItemDef, Rarity, StockItem } from '../sim'

/**
 * The look of an item's card: every item gets its own pattern, colors, stamp and tilt (seeded
 * by its id), and every physical unit its own wear (seeded by its uid). Rare pieces shine;
 * junk comes dirty, creased and torn. Only what the player knows shows: a hidden defect
 * never cracks the card before an inspection finds it.
 */

export type Condition = 'lixo' | 'usado' | 'bom' | 'impecavel' | 'defeito' | 'falso' | 'reparado'
export type Frame = 'papelao' | 'cartolina' | 'metal' | 'ouro' | 'holo'

export interface Stain {
  readonly x: number
  readonly y: number
  readonly size: number
  readonly rot: number
  readonly kind: 'cafe' | 'graxa' | 'dedo' | 'mofo'
}

export interface CardLook {
  readonly condition: Condition
  readonly frame: Frame
  /** 0 clean … 3 filthy. */
  readonly grime: number
  readonly pattern: number
  readonly hue: number
  readonly tilt: number
  readonly stains: readonly Stain[]
  /** Torn corner: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left; null = whole. */
  readonly tear: number | null
  readonly crack: boolean
  readonly tape: boolean
  readonly crease: boolean
  readonly stamp: string | null
  readonly foil: boolean
  readonly holo: boolean
  readonly ornament: number
}

export const PATTERNS = 12
export const ORNAMENTS = 5

const CATEGORY_HUE: Readonly<Record<string, number>> = {
  audio: 18, video: 205, games: 280, phones: 160, computing: 190, photo: 330,
  office: 45, toys: 0, tools: 30, home: 95, music: 260, car: 220,
}

const FRAME: Readonly<Record<Rarity, Frame>> = {
  common: 'papelao',
  uncommon: 'cartolina',
  rare: 'metal',
  epic: 'ouro',
  legendary: 'holo',
}

export const CONDITION_LABEL: Readonly<Record<Condition, string>> = {
  lixo: 'Caindo aos pedaços',
  usado: 'Usado',
  bom: 'Bom estado',
  impecavel: 'Impecável',
  defeito: 'Com defeito',
  falso: 'Falsificado',
  reparado: 'Reparado',
}

/** FNV-1a: stable 32-bit hash of a string. */
export function hashOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Small seeded generator (one stream per card). */
function stream(seed: number): () => number {
  let s = seed || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** What the player can tell about this unit right now. */
export function conditionOf(def: Pick<ItemDef, 'rarity'>, unit: Pick<StockItem, 'uid' | 'repaired' | 'paid'> | null, finding: Finding | undefined): Condition {
  if (finding === 'fake') return 'falso'
  if (unit?.repaired) return 'reparado'
  if (finding === 'defect') return 'defeito'
  const r = hashOf(unit?.uid ?? 'x') % 100
  switch (def.rarity) {
    case 'common':
      return r < (unit?.paid === 0 ? 55 : 35) ? 'lixo' : 'usado'
    case 'uncommon':
      return r < 15 ? 'lixo' : r < 70 ? 'usado' : 'bom'
    case 'rare':
      return r < 40 ? 'usado' : 'bom'
    case 'epic':
      return r < 30 ? 'bom' : 'impecavel'
    case 'legendary':
      return 'impecavel'
  }
}

const GRIME: Readonly<Record<Condition, readonly [number, number]>> = {
  lixo: [2, 3],
  usado: [1, 2],
  bom: [0, 1],
  impecavel: [0, 0],
  defeito: [2, 3],
  falso: [1, 2],
  reparado: [1, 1],
}

const STAMPS: Readonly<Record<Condition, readonly string[]>> = {
  lixo: ['NO ESTADO', 'SEM GARANTIA', 'SALDÃO', 'LEVA LOGO'],
  usado: ['TESTADO', 'SEMINOVO', 'REVISADO', 'GARANTIA VENCIDA'],
  bom: ['TESTADO', 'IMPORTADO', 'CONFERIDO', 'REVISADO'],
  impecavel: ['LACRADO', 'COLECIONADOR', 'ORIGINAL', 'PRIMEIRA SÉRIE'],
  defeito: ['COM DEFEITO', 'PARA PEÇAS', 'NÃO LIGA'],
  falso: ['FALSO'],
  reparado: ['REPARADO'],
}

export function cardLook(def: Pick<ItemDef, 'id' | 'rarity' | 'category'>, unit: Pick<StockItem, 'uid' | 'repaired' | 'paid'> | null, finding: Finding | undefined): CardLook {
  const condition = conditionOf(def, unit, finding)
  // The item decides the design; the unit decides the wear.
  const design = stream(hashOf(def.id))
  const wear = stream(hashOf(unit?.uid ?? def.id) ^ 0x9e3779b9)
  const pattern = Math.floor(design() * PATTERNS)
  const hue = ((CATEGORY_HUE[def.category] ?? 0) + Math.round((design() - 0.5) * 40) + 360) % 360
  const ornament = Math.floor(design() * ORNAMENTS)
  const [gMin, gMax] = GRIME[condition]
  const grime = gMin + Math.floor(wear() * (gMax - gMin + 1))
  const kinds: readonly Stain['kind'][] = ['cafe', 'graxa', 'dedo', 'mofo']
  const stains = Array.from({ length: grime === 0 ? 0 : grime + Math.floor(wear() * 2) }, (): Stain => ({
    x: Math.round(wear() * 90),
    y: Math.round(wear() * 90),
    size: 14 + Math.round(wear() * 30),
    rot: Math.round(wear() * 360),
    kind: kinds[Math.floor(wear() * kinds.length)]!,
  }))
  const broken = condition === 'lixo' || condition === 'defeito'
  const tear = broken && wear() < 0.75 ? Math.floor(wear() * 4) : null
  const stampList = STAMPS[condition]
  const mustStamp = condition === 'falso' || condition === 'reparado' || condition === 'defeito'
  const stamp = mustStamp || wear() < 0.45 ? stampList[Math.floor(wear() * stampList.length)]! : unit?.paid === 0 ? 'ACHADO' : null
  const wild = condition === 'lixo' ? 5 : condition === 'impecavel' ? 1.2 : 2.5
  return {
    condition,
    frame: FRAME[def.rarity],
    grime,
    pattern,
    hue,
    tilt: Math.round((wear() - 0.5) * wild * 10) / 10,
    stains,
    tear,
    crack: condition === 'defeito',
    tape: condition === 'reparado' || (condition === 'lixo' && wear() < 0.5),
    crease: grime >= 2 && wear() < 0.7,
    stamp,
    foil: def.rarity === 'rare' || def.rarity === 'epic' || def.rarity === 'legendary',
    holo: def.rarity === 'legendary',
    ornament,
  }
}
