import { priceMultiplier } from './events'
import { crowdMinute, isRush, phaseAt } from './dayparts'
import { nextRandom } from './rng'
import { pickWeight } from './synergy'
import { spotEffect } from './spots'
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
  /** Minute of the day the customer walks in (08:15-18:45). Absent = already in the shop. */
  readonly arriveAt?: number
  /** Minute the waiting clock (re)started: a counter-offer buys a little more patience. */
  readonly waitFrom?: number
  /** Share of the table price this customer would pay (kept so they can pick another piece on arrival). */
  readonly priceFraction?: number
}

/** Game minutes a customer waits once inside: short in the rushes, shorter for the hurried. */
export function waitLimit(buyer: Pick<Buyer, 'type' | 'arriveAt'>): number {
  const phase = phaseAt(buyer.arriveAt ?? ARRIVAL_WINDOW.from)
  const base = isRush(phase) ? RUSH_WAIT : CALM_WAIT
  const k = buyer.type === 'hurried' ? 0.6 : buyer.type === 'collector' ? 1.3 : 1
  return Math.round(base * k)
}

/** Game minutes of patience in a rush and in the calm parts (1.5 game minutes = 1 real second). */
export const RUSH_WAIT = 50
export const CALM_WAIT = 140

/** Patience left, 1 (just walked in) … 0 (leaving now). Not yet inside = 1. */
export function waitLeft(buyer: Pick<Buyer, 'type' | 'arriveAt' | 'waitFrom'>, minute: number): number {
  const start = buyer.waitFrom ?? buyer.arriveAt ?? 0
  if (minute < (buyer.arriveAt ?? 0)) return 1
  return Math.max(0, Math.min(1, 1 - (minute - start) / waitLimit(buyer)))
}

/** True when the customer is inside and ran out of patience. */
export function gaveUp(buyer: Pick<Buyer, 'type' | 'arriveAt' | 'waitFrom'>, minute: number): boolean {
  return minute >= (buyer.arriveAt ?? 0) && waitLeft(buyer, minute) <= 0
}

/** First and last arrival of the day, in minutes after midnight. */
export const ARRIVAL_WINDOW = { from: 8 * 60 + 15, to: 18 * 60 + 45 } as const

/**
 * Customers come in through the day, not all at the opening: the day has a rhythm
 * (a calm morning, a lunch rush, a lazy afternoon, the after-work rush). Sorted.
 */
export function scheduleArrivals(buyers: readonly Buyer[], seed: number): readonly Buyer[] {
  const n = buyers.length
  if (n === 0) return buyers
  let rng = seed >>> 0 || 1
  // Equal steps along the crowd curve (dayparts): the lunch and after-work rushes fill up.
  return buyers.map((b, i) => {
    const [roll, next] = nextRandom(rng)
    rng = next
    const u = i === 0 ? 0 : (i + (roll - 0.5) * 0.8) / n
    const at = crowdMinute(u, ARRIVAL_WINDOW.from, ARRIVAL_WINDOW.to)
    return { ...b, arriveAt: Math.round(Math.max(ARRIVAL_WINDOW.from, Math.min(ARRIVAL_WINDOW.to, at))) }
  })
}

export interface BuyersResult {
  readonly buyers: readonly Buyer[]
  /** Put back in GameState.rngState. */
  readonly rngState: number
}

/** Units in the window (front row) are likelier to catch a customer's eye. */
function pickWeighted(list: readonly StockItem[], roll: number, weight: (u: StockItem) => number = pickWeight): StockItem | undefined {
  const total = list.reduce((sum, u) => sum + weight(u), 0)
  let acc = 0
  for (const u of list) {
    acc += weight(u)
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
  // Customers only see what is on display in the window.
  const pool = state.stock.filter((s) => s.repairDaysLeft <= 0 && s.stand !== undefined && defById(s.defId))
  const buyers: Buyer[] = []
  let rng = state.rngState

  for (let i = 0; i < count; i++) {
    const [typeRoll, afterType] = nextRandom(rng)
    const [pickRoll, afterPick] = nextRandom(afterType)
    const [priceRoll, afterPrice] = nextRandom(afterPick)
    rng = afterPrice

    const type = pickType(typeRoll, pool, defById)
    const rules = BUYER_TYPES[type]
    const candidates = pool.filter((u) => !rules.onlyRare || isRare(defById(u.defId)))
    // The window draws the eye; a fitting window spot (door, spotlight, register) even more.
    const picked = pickWeighted(candidates, pickRoll, (u) => pickWeight(u) * (spotEffect(state, u, defById(u.defId))?.pick ?? 1))
    const def = picked && defById(picked.defId)
    const fraction = rules.maxMin + (rules.maxMax - rules.maxMin) * priceRoll
    if (!picked || !def) {
      // Nothing on display yet (an empty shop in the morning): the customer still comes and
      // chooses from the window when they walk in.
      buyers.push({ id: `d${state.day}b${i + 1}`, stockUid: '', type, patience: rules.patience, maxPrice: 0, priceFraction: fraction })
      continue
    }
    pool.splice(pool.indexOf(picked), 1)

    buyers.push({
      id: `d${state.day}b${i + 1}`,
      stockUid: picked.uid,
      type,
      patience: rules.patience,
      maxPrice: Math.max(1, Math.round(def.basePrice * fraction * priceMultiplier(state, def.category))),
      priceFraction: fraction,
    })
  }

  return { buyers, rngState: rng }
}

/** The buyer agrees to pay `ask` only if it does not exceed his max. */
export function willBuy(buyer: Buyer, ask: number): boolean {
  return Number.isFinite(ask) && ask > 0 && ask <= buyer.maxPrice
}
