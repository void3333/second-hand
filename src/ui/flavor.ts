import { flavorFor as generateFlavor, provenanceFor } from '../procgen'
import type { Provenance } from '../procgen'
import type { Category, Rarity, StockItem } from '../sim'
import type { Condition } from './cardLook'
import { hashOf } from './cardLook'

/** The line at the bottom of an item's card (Codex's generator, seeded by item and unit). */
export function flavorFor(id: string, uid: string, category: Category, rarity: Rarity, condition: Condition, name = ''): string {
  return generateFlavor(hashOf(`${id}|${uid}`), { name, category, rarity, condition })
}

/**
 * Where this unit came from and a mark of use. Stolen and fake units leave subtle clues in
 * the text (never the word itself): reading the card closely is a skill.
 */
export function provenanceOf(unit: Pick<StockItem, 'uid' | 'stolen' | 'isFake'>, category: Category, rarity: Rarity): Provenance {
  return provenanceFor(hashOf(`prov|${unit.uid}`), { category, rarity, stolen: unit.stolen, fake: unit.isFake })
}
