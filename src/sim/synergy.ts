import type { GameState, ItemDef, StockItem } from './types'

/** Price bonus for a group of same-category units sitting edge to edge. */
export function comboBonus(size: number): number {
  if (size >= 5) return 0.1
  if (size === 4) return 0.07
  if (size === 3) return 0.04
  if (size === 2) return 0.02
  return 0
}

export interface Combo {
  readonly category: string
  readonly uids: readonly string[]
  readonly bonus: number
}

/** Groups of 2+ same-category units on the same piece of window furniture (see stands.ts). */
export function findCombos(
  stock: readonly StockItem[],
  defById: (id: string) => ItemDef | undefined,
): Combo[] {
  const groups = new Map<string, { category: string; uids: string[] }>()
  for (const s of stock) {
    const def = defById(s.defId)
    if (!def || s.stand === undefined) continue
    const key = `${s.stand}|${def.category}`
    const g = groups.get(key) ?? { category: def.category, uids: [] }
    g.uids.push(s.uid)
    groups.set(key, g)
  }
  return [...groups.values()].filter((g) => g.uids.length >= 2).map((g) => ({ category: g.category, uids: g.uids, bonus: comboBonus(g.uids.length) }))
}

/** Sale-price bonus (0..0.1) of one unit from the combo it belongs to. */
export function bonusFor(combos: readonly Combo[], uid: string): number {
  return combos.find((c) => c.uids.includes(uid))?.bonus ?? 0
}

/** On display in the window (customers only buy these). */
export function inWindow(item: StockItem): boolean {
  return item.stand !== undefined
}

/** Customers only pick what is on display. */
export function pickWeight(item: StockItem): number {
  return inWindow(item) ? 1 : 0
}

export interface ShelfScore {
  /** 0..100: share of the grid that is covered. */
  readonly fill: number
  /** 0..100: share of units that are in a combo. */
  readonly grouped: number
  /** 0..100 */
  readonly score: number
}

/** How good the window looks: how full it is and how much of it forms combos. */
export function shelfScore(state: GameState, defById: (id: string) => ItemDef | undefined, totalSlots = 9): ShelfScore {
  const shown = state.stock.filter((s) => s.stand !== undefined)
  const inCombo = new Set(findCombos(state.stock, defById).flatMap((c) => c.uids)).size
  const fill = totalSlots > 0 ? Math.min(100, Math.round((shown.length / totalSlots) * 100)) : 0
  const grouped = shown.length > 0 ? Math.round((inCombo / shown.length) * 100) : 0
  return { fill, grouped, score: Math.round((fill + grouped) / 2) }
}
