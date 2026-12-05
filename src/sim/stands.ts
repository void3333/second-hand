import { comboBonus } from './synergy'
import type { GameState, ItemDef, PremisesId, Result, StockItem } from './types'
import { hasUpgrade } from './world'

/**
 * The shop window: four pieces of furniture with a few slots each. Customers only buy what is
 * on display; everything else waits in the stockroom (depósito). A sale leaves a hole, and
 * filling holes fast (above all in a rush) is the job.
 *  - Porta (cesto na porta): cheap impulse buys.
 *  - Holofote (pedestal com luz): the showcase for rare pieces.
 *  - Caixa (balcão do caixa): small things, "leva junto".
 *  - Prateleira da frente: anything, no special rule.
 * Same-category units on the same piece form a combo (customers pay a little more).
 */
export type StandId = 'door' | 'spotlight' | 'register' | 'front'

export const STAND_ORDER: readonly StandId[] = ['door', 'spotlight', 'register', 'front']

const SLOTS: Readonly<Record<PremisesId, Readonly<Record<StandId, number>>>> = {
  garage: { door: 2, spotlight: 1, register: 2, front: 4 },
  shop: { door: 3, spotlight: 2, register: 3, front: 6 },
  gallery: { door: 4, spotlight: 3, register: 4, front: 9 },
}

/** Slots of one piece of furniture here (the "Vitrine" upgrade adds two to the front shelf). */
export function standSlots(state: Pick<GameState, 'premises' | 'upgrades'>, stand: StandId): number {
  const base = SLOTS[state.premises][stand]
  return stand === 'front' && hasUpgrade(state as GameState, 'window') ? base + 2 : base
}

export function totalStandSlots(state: Pick<GameState, 'premises' | 'upgrades'>): number {
  return STAND_ORDER.reduce((s, id) => s + standSlots(state, id), 0)
}

/** On display (customers can see and buy it). */
export function isExposed(unit: Pick<StockItem, 'stand'>): boolean {
  return unit.stand !== undefined
}

/** Units on one piece, by slot. */
export function standUnits(state: GameState, stand: StandId): readonly (StockItem | undefined)[] {
  const out: (StockItem | undefined)[] = Array.from({ length: standSlots(state, stand) })
  for (const u of state.stock) if (u.stand === stand && u.standSlot !== undefined && u.standSlot < out.length) out[u.standSlot] = u
  return out
}

export function freeSlot(state: GameState, stand: StandId): number | null {
  const i = standUnits(state, stand).findIndex((u) => !u)
  return i < 0 ? null : i
}

const RARE = new Set(['rare', 'epic', 'legendary'])
const SMALL = new Set(['games', 'phones', 'photo', 'toys'])
/** Cheap enough for an impulse buy at the door. */
export const IMPULSE_MAX = 100

/** True when the item is the right kind for that piece (the front shelf takes anything). */
export function standFits(stand: StandId, def: Pick<ItemDef, 'basePrice' | 'rarity' | 'category'>): boolean {
  switch (stand) {
    case 'door': return def.basePrice <= IMPULSE_MAX
    case 'spotlight': return RARE.has(def.rarity)
    case 'register': return SMALL.has(def.category)
    case 'front': return true
  }
}

/** The best free place for this item: a fitting special piece first, then the front shelf. */
export function bestStand(state: GameState, def: Pick<ItemDef, 'basePrice' | 'rarity' | 'category'>): { stand: StandId; slot: number } | null {
  for (const stand of ['spotlight', 'register', 'door', 'front'] as const) {
    if (stand !== 'front' && !standFits(stand, def)) continue
    const slot = freeSlot(state, stand)
    if (slot !== null) return { stand, slot }
  }
  return null
}

const place = (u: StockItem, stand: StandId | undefined, slot: number | undefined): StockItem => {
  const { stand: _s, standSlot: _i, ...rest } = u
  void _s
  void _i
  return stand === undefined ? rest : { ...rest, stand, standSlot: slot }
}

/**
 * Puts a unit on a piece of furniture. An occupied slot swaps: the unit there goes to where the
 * moved one came from (another slot, or the stockroom).
 */
export function exposeUnit(state: GameState, uid: string, stand: StandId, slot?: number): Result {
  const unit = state.stock.find((u) => u.uid === uid)
  if (!unit) return { ok: false, error: 'ITEM_NOT_FOUND' }
  if (unit.repairDaysLeft > 0) return { ok: false, error: 'REPAIR_IN_PROGRESS' }
  const target = slot ?? freeSlot(state, stand)
  if (target === null || target < 0 || target >= standSlots(state, stand)) return { ok: false, error: 'NO_SPACE' }
  const there = standUnits(state, stand)[target]
  if (there?.uid === uid) return { ok: true, state }
  const stock = state.stock.map((u) => {
    if (u.uid === uid) return place(u, stand, target)
    if (there && u.uid === there.uid) return place(u, unit.stand, unit.standSlot)
    return u
  })
  return { ok: true, state: { ...state, stock } }
}

/** Back to the stockroom (it stops selling). */
export function storeUnit(state: GameState, uid: string): Result {
  const unit = state.stock.find((u) => u.uid === uid)
  if (!unit) return { ok: false, error: 'ITEM_NOT_FOUND' }
  return { ok: true, state: { ...state, stock: state.stock.map((u) => (u.uid === uid ? place(u, undefined, undefined) : u)) } }
}

/**
 * Fills every free slot from the stockroom: each piece takes the units that fit it best
 * (rarest on the spotlight, cheapest at the door, small ones by the register, the most
 * valuable left on the front shelf). Units under repair stay in the back.
 */
export function autoFillStands(state: GameState, defById: (id: string) => ItemDef | undefined): GameState {
  let s = state
  const waiting = () => s.stock.filter((u) => !isExposed(u) && u.repairDaysLeft <= 0 && defById(u.defId))
  const value = (u: StockItem) => defById(u.defId)?.basePrice ?? 0
  const rank: Readonly<Record<string, number>> = { legendary: 4, epic: 3, rare: 2, uncommon: 1, common: 0 }
  const order: readonly [StandId, (a: StockItem, b: StockItem) => number][] = [
    ['spotlight', (a, b) => (rank[defById(b.defId)?.rarity ?? 'common'] ?? 0) - (rank[defById(a.defId)?.rarity ?? 'common'] ?? 0) || value(b) - value(a)],
    ['register', (a, b) => value(b) - value(a)],
    ['door', (a, b) => value(a) - value(b)],
    ['front', (a, b) => value(b) - value(a)],
  ]
  for (const [stand, by] of order) {
    for (let slot = freeSlot(s, stand); slot !== null; slot = freeSlot(s, stand)) {
      const pick = waiting()
        .filter((u) => {
          const def = defById(u.defId)
          return def ? standFits(stand, def) : false
        })
        .sort(by)[0]
      if (!pick) break
      const r = exposeUnit(s, pick.uid, stand, slot)
      if (!r.ok) break
      s = r.state
    }
  }
  return s
}

/** Keeps the window valid after a move or a load: no slot past the end, no two units in one slot. */
export function normalizeStands(state: GameState): GameState {
  const taken = new Set<string>()
  let changed = false
  const stock = state.stock.map((u) => {
    if (u.stand === undefined) return u
    const key = `${u.stand}:${u.standSlot}`
    const ok = u.standSlot !== undefined && u.standSlot >= 0 && u.standSlot < standSlots(state, u.stand) && !taken.has(key) && u.repairDaysLeft <= 0
    if (ok) {
      taken.add(key)
      return u
    }
    changed = true
    return place(u, undefined, undefined)
  })
  return changed ? { ...state, stock } : state
}

export interface StandCombo {
  readonly stand: StandId
  readonly category: string
  readonly uids: readonly string[]
  readonly bonus: number
}

/** Same-category units on the same piece of furniture (2+): a combo. */
export function standCombos(state: GameState, defById: (id: string) => ItemDef | undefined): StandCombo[] {
  const out: StandCombo[] = []
  for (const stand of STAND_ORDER) {
    const byCat = new Map<string, string[]>()
    for (const u of standUnits(state, stand)) {
      const cat = u && defById(u.defId)?.category
      if (u && cat) byCat.set(cat, [...(byCat.get(cat) ?? []), u.uid])
    }
    for (const [category, uids] of byCat) if (uids.length >= 2) out.push({ stand, category, uids, bonus: comboBonus(uids.length) })
  }
  return out
}
