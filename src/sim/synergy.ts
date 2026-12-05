import { shelfSize, touches, WINDOW_ROWS, WINDOW_WEIGHT } from './shelf'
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

/** Groups of 2+ same-category units that touch (connected through chains of neighbours). */
export function findCombos(
  stock: readonly StockItem[],
  defById: (id: string) => ItemDef | undefined,
): Combo[] {
  const items = stock.flatMap((s) => {
    const def = defById(s.defId)
    return s.slot && def ? [{ uid: s.uid, slot: s.slot, category: def.category }] : []
  })
  const parent = items.map((_, i) => i)
  const root = (i: number): number => {
    let r = i
    while (parent[r] !== r) r = parent[r] ?? r
    return r
  }
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]
      const b = items[j]
      if (a && b && a.category === b.category && touches(a.slot, b.slot)) parent[root(i)] = root(j)
    }
  }
  const groups = new Map<number, typeof items>()
  items.forEach((it, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), it]))
  const combos: Combo[] = []
  for (const g of groups.values()) {
    if (g.length < 2) continue
    combos.push({ category: g[0]?.category ?? '', uids: g.map((x) => x.uid), bonus: comboBonus(g.length) })
  }
  return combos
}

/** Sale-price bonus (0..0.1) of one unit from the combo it belongs to. */
export function bonusFor(combos: readonly Combo[], uid: string): number {
  return combos.find((c) => c.uids.includes(uid))?.bonus ?? 0
}

/** Units in the front row (the window). */
export function inWindow(item: StockItem): boolean {
  return item.slot !== undefined && item.slot.y < WINDOW_ROWS
}

export function pickWeight(item: StockItem): number {
  return inWindow(item) ? WINDOW_WEIGHT : 1
}

export interface ShelfScore {
  /** 0..100: share of the grid that is covered. */
  readonly fill: number
  /** 0..100: share of units that are in a combo. */
  readonly grouped: number
  /** 0..100 */
  readonly score: number
}

export function shelfScore(state: GameState, defById: (id: string) => ItemDef | undefined): ShelfScore {
  const size = shelfSize(state.capacity)
  const total = size.cols * size.rows
  const placed = state.stock.filter((s) => s.slot)
  const covered = placed.reduce((sum, s) => sum + (s.slot ? s.slot.w * s.slot.h : 0), 0)
  const inCombo = new Set(findCombos(state.stock, defById).flatMap((c) => c.uids)).size
  const fill = total > 0 ? Math.round((covered / total) * 100) : 0
  const grouped = placed.length > 0 ? Math.round((inCombo / placed.length) * 100) : 0
  return { fill, grouped, score: Math.round((fill + grouped) / 2) }
}
