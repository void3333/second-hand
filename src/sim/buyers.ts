import { priceMultiplier } from './events'
import { nextRandom } from './rng'
import { pickWeight } from './synergy'
import type { GameState, ItemDef, StockItem } from './types'

export type BuyerType = 'haggler' | 'collector' | 'hurried'

export interface BuyerTypeRules {
  /** Relative chance of this type showing up. */
  readonly weight: number
  /** Hidden max price range, as a fraction of the item's basePrice. */
  readonly maxMin: number
  readonly maxMax: number
  /** Counter-offer rounds he tolerates (used by the sale negotiation, T5c). */
  readonly patience: number
  /** Only wants uncommon/rare units. */
  readonly onlyRare: boolean
}

export const BUYER_TYPES: Readonly<Record<BuyerType, BuyerTypeRules>> = {
  // Pechinchador: pays little, but argues for a long time.
  haggler: { weight: 5, maxMin: 0.7, maxMax: 1.0, patience: 3, onlyRare: false },
  // Colecionador: pays the most, only for uncommon/rare units, little patience.
  collector: { weight: 2, maxMin: 1.0, maxMax: 1.4, patience: 1, onlyRare: true },
  // Apressado: pays a fair price, no patience at all.
  hurried: { weight: 3, maxMin: 0.9, maxMax: 1.15, patience: 0, onlyRare: false },
}

const TYPE_ORDER: readonly BuyerType[] = ['haggler', 'collector', 'hurried']
/** Buyers arriving per day (capped by how many units can be sold). */
export const BUYERS_PER_DAY = 2

/** A customer who wants one specific unit in stock. */
export interface Buyer {
  readonly id: string
  readonly stockUid: string
  readonly type: BuyerType
  /** Counter-offer rounds he tolerates. Visible only as a type hint. */
  readonly patience: number
  /** Hidden: the most this buyer will pay. Never show in the UI. */
  readonly maxPrice: number
}

export interface BuyersResult {
  readonly buyers: readonly Buyer[]
  /** Put back in GameState.rngState. */
  readonly rngState: number
}

/** Units in the window (front row) are likelier to catch a customer's eye. */
function pickWeighted(list: readonly StockItem[], roll: number): StockItem | undefined {
  const total = list.reduce((sum, u) => sum + pickWeight(u), 0)
  let acc = 0
  for (const u of list) {
    acc += pickWeight(u)
    if (roll * total < acc) return u
  }
  return list[list.length - 1]
}

function isRare(def: ItemDef | undefined): boolean {
  return def !== undefined && def.rarity !== 'common'
}

/** Weighted type pick; a collector is only possible if some unit interests him. */
function pickType(
  roll: number,
  pool: readonly StockItem[],
  defById: (id: string) => ItemDef | undefined,
): BuyerType {
  const hasRare = pool.some((u) => isRare(defById(u.defId)))
  const allowed = TYPE_ORDER.filter((t) => hasRare || !BUYER_TYPES[t].onlyRare)
  const total = allowed.reduce((sum, t) => sum + BUYER_TYPES[t].weight, 0)
  let acc = 0
  for (const t of allowed) {
    acc += BUYER_TYPES[t].weight
    if (roll * total < acc) return t
  }
  return allowed[allowed.length - 1] ?? 'haggler'
}

/**
 * Today's buyers: each picks a different unit that is not under repair.
 * Each buyer has a type (see BUYER_TYPES); a collector with no uncommon/rare
 * unit to want shows up as a haggler. The buyer prices by the catalog value (he cannot see hidden defects or fakes).
 * `day` makes the ids unique across days.
 */
export function generateBuyers(
  state: GameState,
  defById: (id: string) => ItemDef | undefined,
  count: number = BUYERS_PER_DAY,
): BuyersResult {
  const pool = state.stock.filter((s) => s.repairDaysLeft <= 0 && defById(s.defId))
  const buyers: Buyer[] = []
  let rng = state.rngState

  for (let i = 0; i < count && pool.length > 0; i++) {
    const [typeRoll, afterType] = nextRandom(rng)
    const [pickRoll, afterPick] = nextRandom(afterType)
    const [priceRoll, afterPrice] = nextRandom(afterPick)
    rng = afterPrice

    const type = pickType(typeRoll, pool, defById)
    const rules = BUYER_TYPES[type]
    const candidates = pool.filter((u) => !rules.onlyRare || isRare(defById(u.defId)))
    const picked = pickWeighted(candidates, pickRoll)
    const def = picked && defById(picked.defId)
    if (!picked || !def) continue
    pool.splice(pool.indexOf(picked), 1)

    const fraction = rules.maxMin + (rules.maxMax - rules.maxMin) * priceRoll
    buyers.push({
      id: `d${state.day}b${i + 1}`,
      stockUid: picked.uid,
      type,
      patience: rules.patience,
      maxPrice: Math.max(1, Math.round(def.basePrice * fraction * priceMultiplier(state, def.category))),
    })
  }

  return { buyers, rngState: rng }
}

/** The buyer agrees to pay `ask` only if it does not exceed his max. */
export function willBuy(buyer: Buyer, ask: number): boolean {
  return Number.isFinite(ask) && ask > 0 && ask <= buyer.maxPrice
}
