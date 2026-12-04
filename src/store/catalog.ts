import rawItems from '../data/items.json'
import type { ItemDef } from '../sim'

/** Full item catalog (src/data/items.json). */
export const ALL_ITEMS: readonly ItemDef[] = rawItems as readonly ItemDef[]

/** Below this many items with art, the game uses the whole catalog (placeholders included). */
export const MIN_ITEMS_WITH_ART = 25

/**
 * What sellers can offer. While the art is being generated, only items that already
 * have a sprite are drawn, so the game looks complete; the pool grows with each batch.
 */
const withArt = ALL_ITEMS.filter((item) => item.hasArt)
export const ITEMS: readonly ItemDef[] = withArt.length >= MIN_ITEMS_WITH_ART ? withArt : ALL_ITEMS

const BY_ID: ReadonlyMap<string, ItemDef> = new Map(ALL_ITEMS.map((item) => [item.id, item]))

export function itemById(id: string): ItemDef | undefined {
  return BY_ID.get(id)
}
