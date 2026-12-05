import { autoFillStands, normalizeStands } from './stands'
import type { Category, GameState, ItemDef, Result, Slot, StockItem } from './types'

/**
 * The shelf is a grid. Each unit covers a rectangle (its footprint) and can be
 * rotated. Capacity still caps the number of units; the grid caps the space.
 * PROVISIONAL sizes: the data owner reviews them (they belong in src/data later).
 */
export const FOOTPRINT: Readonly<Record<Category, { readonly w: number; readonly h: number }>> = {
  audio: { w: 2, h: 1 },
  video: { w: 2, h: 2 },
  games: { w: 1, h: 1 },
  phones: { w: 1, h: 1 },
  computing: { w: 2, h: 2 },
  photo: { w: 1, h: 1 },
  office: { w: 2, h: 1 },
  toys: { w: 1, h: 1 },
  tools: { w: 1, h: 2 },
  home: { w: 2, h: 1 },
  music: { w: 1, h: 2 },
  car: { w: 2, h: 1 },
}

/** Each base cell is split SUB×SUB: an item that took 1 cell now takes 4 small ones (finer placement, bigger art). */
export const SUB = 2
/** The window: the top band of the shelf, two base rows tall, so a TV fits whole on a spot. */
export const WINDOW_ROWS = 2 * SUB

/** Base cells per unit of capacity. Lower = tighter shelf = harder puzzle. */
export const SPACE_PER_SLOT = 2.2
/** Units in the front row (the window) are this many times more likely to be picked by a customer. */
export const WINDOW_WEIGHT = 2
/** Shelf width / height in cells: landscape, so it fills the stock panel without scrolling. */
export const SHELF_ASPECT = 2.2

export interface ShelfSize {
  readonly cols: number
  readonly rows: number
}

export function footprintOf(def: Pick<ItemDef, 'category'>): { w: number; h: number } {
  const f = FOOTPRINT[def.category]
  return { w: f.w * SUB, h: f.h * SUB }
}

export function shelfSize(capacity: number): ShelfSize {
  if (capacity <= 0) return { cols: 0, rows: 0 }
  // Laid out in base cells, wide like the panel it lives in (never scrolls), then split SUB×SUB.
  // At least 3 base rows: the window (2) plus one row of back shelf.
  const cells = Math.ceil(capacity * SPACE_PER_SLOT)
  const cols = Math.max(4, Math.ceil(Math.sqrt(cells * SHELF_ASPECT)))
  return { cols: cols * SUB, rows: Math.max(3, Math.ceil(cells / cols)) * SUB }
}

export function overlaps(a: Slot, b: Slot): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

/** True when the rectangles share part of an edge. */
export function touches(a: Slot, b: Slot): boolean {
  const sideBySide = (a.x + a.w === b.x || b.x + b.w === a.x) && a.y < b.y + b.h && b.y < a.y + a.h
  const stacked = (a.y + a.h === b.y || b.y + b.h === a.y) && a.x < b.x + b.w && b.x < a.x + a.w
  return sideBySide || stacked
}

export function fits(size: ShelfSize, others: readonly Slot[], slot: Slot): boolean {
  if (slot.w < 1 || slot.h < 1 || slot.x < 0 || slot.y < 0) return false
  if (slot.x + slot.w > size.cols || slot.y + slot.h > size.rows) return false
  return !others.some((o) => overlaps(o, slot))
}

export function placedSlots(stock: readonly StockItem[], exceptUid?: string): Slot[] {
  const out: Slot[] = []
  for (const s of stock) if (s.slot && s.uid !== exceptUid) out.push(s.slot)
  return out
}

/** First free spot, scanning row by row; tries the footprint as given, then rotated. */
export function findSpot(size: ShelfSize, others: readonly Slot[], w: number, h: number): Slot | null {
  const shapes = w === h ? [{ w, h }] : [{ w, h }, { w: h, h: w }]
  for (let y = 0; y < size.rows; y++) {
    for (let x = 0; x < size.cols; x++) {
      for (const shape of shapes) {
        const slot = { x, y, ...shape }
        if (fits(size, others, slot)) return slot
      }
    }
  }
  return null
}

/** Where a new unit of `def` would go, or null when there is no room. */
export function spotFor(state: GameState, def: Pick<ItemDef, 'category'>): Slot | null {
  const f = footprintOf(def)
  return findSpot(shelfSize(state.capacity), placedSlots(state.stock), f.w, f.h)
}

/** Move a unit to (x, y), optionally rotating it a quarter turn. Fails when it does not fit. */
export function moveItem(state: GameState, uid: string, x: number, y: number, rotate: boolean): Result {
  const item = state.stock.find((s) => s.uid === uid)
  if (!item?.slot) return { ok: false, error: 'ITEM_NOT_FOUND' }
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { ok: false, error: 'NO_SPACE' }
  const slot: Slot = rotate ? { x, y, w: item.slot.h, h: item.slot.w } : { x, y, w: item.slot.w, h: item.slot.h }
  if (!fits(shelfSize(state.capacity), placedSlots(state.stock, uid), slot)) return { ok: false, error: 'NO_SPACE' }
  return {
    ok: true,
    state: { ...state, stock: state.stock.map((s) => (s.uid === uid ? { ...s, slot } : s)) },
  }
}

/**
 * Makes every unit have a valid, non-overlapping slot (old saves, a bigger or
 * smaller shelf). A unit that cannot be placed as is gets squeezed to 1x1.
 */
export function normalizeShelf(state: GameState, defById: (id: string) => ItemDef | undefined): GameState {
  // Window furniture: keep its slots valid; a save from before it gets its window filled once.
  state = normalizeStands(state)
  if ((state.standsVersion ?? 0) < 1) state = { ...autoFillStands(state, defById), standsVersion: 1 }
  return normalizeGrid(state, defById)
}

function normalizeGrid(state: GameState, defById: (id: string) => ItemDef | undefined): GameState {
  // Saves from before the fine grid: every slot grows SUB× in place.
  if ((state.shelfGrid ?? 1) !== SUB) {
    const k = SUB / (state.shelfGrid ?? 1)
    const scale = (v: number) => Math.round(v * k)
    state = {
      ...state,
      shelfGrid: SUB,
      stock: state.stock.map((s) => (s.slot ? { ...s, slot: { x: scale(s.slot.x), y: scale(s.slot.y), w: scale(s.slot.w), h: scale(s.slot.h) } } : s)),
    }
  }
  const size = shelfSize(state.capacity)
  const taken: Slot[] = []
  const valid = new Set<string>()
  for (const s of state.stock) {
    if (s.slot && fits(size, taken, s.slot)) {
      taken.push(s.slot)
      valid.add(s.uid)
    }
  }
  if (valid.size === state.stock.length) return state

  const stock = state.stock.map((s): StockItem => {
    if (valid.has(s.uid)) return s
    const def = defById(s.defId)
    const base = s.slot ?? (def ? footprintOf(def) : { w: 1, h: 1 })
    const slot = findSpot(size, taken, base.w, base.h) ?? findSpot(size, taken, 1, 1)
    if (!slot) return { ...s, slot: undefined }
    taken.push(slot)
    return { ...s, slot }
  })
  return { ...state, stock }
}

/** Free spot touching the most same-category units already placed (ties: first in reading order). */
function bestSpot(
  size: ShelfSize,
  taken: readonly { readonly slot: Slot; readonly category: string }[],
  category: string,
  w: number,
  h: number,
): Slot | null {
  const others = taken.map((t) => t.slot)
  const shapes = w === h ? [{ w, h }] : [{ w, h }, { w: h, h: w }]
  let best: Slot | null = null
  let bestScore = -1
  for (let y = 0; y < size.rows; y++) {
    for (let x = 0; x < size.cols; x++) {
      for (const shape of shapes) {
        const slot = { x, y, ...shape }
        if (!fits(size, others, slot)) continue
        const score = taken.filter((t) => t.category === category && touches(t.slot, slot)).length
        if (score > bestScore) {
          best = slot
          bestScore = score
        }
      }
    }
  }
  return best
}

/**
 * Re-packs the whole shelf: groups by category (so neighbours form combos),
 * biggest units first. Leaves the shelf untouched if the new order does not fit.
 */
export function autoArrange(state: GameState, defById: (id: string) => ItemDef | undefined): GameState {
  const size = shelfSize(state.capacity)
  const order = state.stock
    .map((s, i) => {
      const def = defById(s.defId)
      const f = s.slot ?? (def ? footprintOf(def) : { w: 1, h: 1 })
      return { s, i, category: def?.category ?? '', area: f.w * f.h, w: f.w, h: f.h }
    })
    .sort((a, b) => a.category.localeCompare(b.category) || b.area - a.area || a.i - b.i)

  const taken: { readonly slot: Slot; readonly category: string }[] = []
  const slots = new Map<string, Slot>()
  for (const o of order) {
    const slot = bestSpot(size, taken, o.category, o.w, o.h)
    if (!slot) return state
    taken.push({ slot, category: o.category })
    slots.set(o.s.uid, slot)
  }
  return { ...state, stock: state.stock.map((s) => ({ ...s, slot: slots.get(s.uid) })) }
}

/** What dropping `uid` at `slot` would do: move, swap with one other unit, or nothing (blocked). */
export type DropPlan =
  | { readonly kind: 'move'; readonly slot: Slot }
  | { readonly kind: 'swap'; readonly slot: Slot; readonly otherUid: string; readonly otherSlot: Slot }
  | { readonly kind: 'blocked' }

/**
 * Plans a drop. When the target covers exactly one other unit, that unit goes to where the dragged
 * one was (anchored at its old top-left, as is or rotated), if everything still fits.
 */
export function planDrop(state: GameState, uid: string, slot: Slot): DropPlan {
  const item = state.stock.find((s) => s.uid === uid)
  if (!item?.slot) return { kind: 'blocked' }
  const size = shelfSize(state.capacity)
  const others = state.stock.filter((s) => s.uid !== uid && s.slot)
  if (fits(size, placedSlots(others), slot)) return { kind: 'move', slot }
  if (slot.x < 0 || slot.y < 0 || slot.x + slot.w > size.cols || slot.y + slot.h > size.rows) return { kind: 'blocked' }
  const hit = others.filter((s) => s.slot && overlaps(s.slot, slot))
  if (hit.length !== 1) return { kind: 'blocked' }
  const other = hit[0] as StockItem & { slot: Slot }
  const rest = placedSlots(others, other.uid)
  const old = item.slot
  const shapes = other.slot.w === other.slot.h ? [{ w: other.slot.w, h: other.slot.h }] : [{ w: other.slot.w, h: other.slot.h }, { w: other.slot.h, h: other.slot.w }]
  for (const shape of shapes) {
    const otherSlot = { x: old.x, y: old.y, ...shape }
    if (fits(size, [...rest, slot], otherSlot)) return { kind: 'swap', slot, otherUid: other.uid, otherSlot }
  }
  return { kind: 'blocked' }
}

/** Applies a drop plan (move or swap). */
export function dropItem(state: GameState, uid: string, x: number, y: number, rotate: boolean): Result {
  const item = state.stock.find((s) => s.uid === uid)
  if (!item?.slot) return { ok: false, error: 'ITEM_NOT_FOUND' }
  if (!Number.isInteger(x) || !Number.isInteger(y)) return { ok: false, error: 'NO_SPACE' }
  const slot: Slot = rotate ? { x, y, w: item.slot.h, h: item.slot.w } : { x, y, w: item.slot.w, h: item.slot.h }
  const plan = planDrop(state, uid, slot)
  if (plan.kind === 'blocked') return { ok: false, error: 'NO_SPACE' }
  return {
    ok: true,
    state: {
      ...state,
      stock: state.stock.map((s) => (s.uid === uid ? { ...s, slot: plan.slot } : plan.kind === 'swap' && s.uid === plan.otherUid ? { ...s, slot: plan.otherSlot } : s)),
    },
  }
}
