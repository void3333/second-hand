import { crowdMinute } from './dayparts'
import { originOf, runPct } from './runmods'
import { makeOffer } from './offers'
import type { Offer } from './offers'
import { nextRandom } from './rng'
import { askMultiplier, defectAdd, fakeMultiplier, priceMultiplier } from './events'
import { RARE_TIERS } from './types'
import type { Category, GameState, ItemDef } from './types'
import type { BuyOptions } from './actions'

export type SellerType = 'honest' | 'desperate' | 'shady'

export interface SellerRules {
  readonly weight: number
  /** Multiplies the asking price. */
  readonly ask: number
  /** Chance that the unit is stolen. */
  readonly stolenChance: number
  /** Multiplies the item's fakeChance. */
  readonly fakeMult: number
}

export const SELLER_TYPES: Readonly<Record<SellerType, SellerRules>> = {
  honest: { weight: 6, ask: 1, stolenChance: 0, fakeMult: 1 },
  desperate: { weight: 2, ask: 0.8, stolenChance: 0.05, fakeMult: 1 },
  shady: { weight: 3, ask: 0.65, stolenChance: 0.55, fakeMult: 2 },
}

const SELLER_ORDER: readonly SellerType[] = ['honest', 'desperate', 'shady']

/** Categories on sale at each place. */
const CATEGORIES_BY_PREMISES: Readonly<Record<string, readonly Category[]>> = {
  garage: ['audio', 'video', 'games', 'phones', 'computing', 'toys'],
  shop: ['audio', 'video', 'games', 'phones', 'computing', 'toys', 'office', 'home', 'photo', 'tools', 'music'],
  gallery: ['audio', 'video', 'games', 'phones', 'computing', 'toys', 'office', 'home', 'photo', 'tools', 'music', 'car'],
}

/** Rare units only show up once the shop has a name. */
export const RARE_MIN_REPUTATION = 35

export const STOLEN_CLUES: readonly string[] = [
  'O número de série foi raspado.',
  'Tem etiqueta de outra loja arrancada na lateral.',
  'O vendedor não tem nota nem caixa e olha para a porta.',
  'A capa tem um nome riscado com caneta.',
]
/** Chance the stolen unit shows a clue at the counter. */
export const CLUE_CHANCE = 0.55

/** A seller at the counter. The hidden fields drive what the bought unit becomes. */
export interface SellerOffer extends Offer {
  readonly seller: SellerType
  /** Hidden to the player. */
  readonly stolen: boolean
  readonly clue: string | null
  /** The game's first find: sound, genuine and cheap (never defective, fake or stolen). */
  readonly find?: boolean
  /** Minute of the day this seller walks in (absent = already at the counter). */
  readonly arriveAt?: number
}

/** Spreads the day's sellers along the crowd curve: the first at opening, the rest through the day. */
export function scheduleSellers<T extends { readonly arriveAt?: number }>(offers: readonly T[], seed: number): readonly T[] {
  let rng = seed >>> 0 || 1
  return offers.map((o, i) => {
    // Two sellers right at the opening, so the morning starts busy.
    if (i === 0) return { ...o, arriveAt: 8 * 60 }
    if (i === 1) return { ...o, arriveAt: 8 * 60 + 25 }
    const [roll, next] = nextRandom(rng)
    rng = next
    const u = (i + (roll - 0.5) * 0.7) / offers.length
    return { ...o, arriveAt: Math.round(crowdMinute(u, 8 * 60 + 20, 18 * 60 + 15)) }
  })
}

export function categoriesFor(premises: string): readonly Category[] {
  return CATEGORIES_BY_PREMISES[premises] ?? []
}

export function availablePool(state: GameState, items: readonly ItemDef[]): readonly ItemDef[] {
  const allowed = CATEGORIES_BY_PREMISES[state.premises] ?? []
  const pool = items.filter(
    (i) => allowed.includes(i.category) && (state.reputation >= RARE_MIN_REPUTATION || !RARE_TIERS.includes(i.rarity)),
  )
  return pool.length > 0 ? pool : items
}

function pickSeller(roll: number, heat: number): SellerType {
  // The shadier crowd keeps coming when the shop already has a reputation for it.
  const weights = SELLER_ORDER.map((t) => SELLER_TYPES[t].weight + (t === 'shady' ? heat / 25 : 0))
  const total = weights.reduce((a, b) => a + b, 0)
  let acc = 0
  for (let i = 0; i < SELLER_ORDER.length; i++) {
    acc += weights[i] ?? 0
    if (roll * total < acc) return SELLER_ORDER[i] as SellerType
  }
  return 'honest'
}

/** Today's queue of sellers. Put the returned rngState back in GameState. */
export function makeSellerQueue(
  state: GameState,
  items: readonly ItemDef[],
  count: number,
): { offers: readonly SellerOffer[]; rngState: number } {
  const pool = availablePool(state, items)
  let current: GameState = state
  const offers: SellerOffer[] = []

  for (let i = 0; i < count; i++) {
    const rolled = makeOffer(current, pool)
    const [typeRoll, a] = nextRandom(rolled.rngState)
    const [stolenRoll, b] = nextRandom(a)
    const [clueRoll, c] = nextRandom(b)
    const [clueIdxRoll, d] = nextRandom(c)
    current = { ...current, rngState: d }

    const seller = pickSeller(typeRoll, state.heat)
    const rules = SELLER_TYPES[seller]
    const stolen = stolenRoll < rules.stolenChance
    const clue =
      stolen && clueRoll < CLUE_CHANCE
        ? (STOLEN_CLUES[Math.floor(clueIdxRoll * STOLEN_CLUES.length)] ?? null)
        : null
    const ask = Math.max(
      1,
      Math.round(
        rolled.offer.askingPrice *
          rules.ask *
          askMultiplier(state) *
          priceMultiplier(state, rolled.offer.def.category) *
          // The year's dollar: imported pieces cost more (or less) to buy.
          (originOf(rolled.offer.def) === 'Importado' ? runPct(state, 'importPricePct') : 1),
      ),
    )
    offers.push({ def: rolled.offer.def, askingPrice: ask, seller, stolen, clue })
  }
  return { offers, rngState: current.rngState }
}

/** What the purchase from this seller does to the unit (events + seller type). */
export function buyOptionsFor(state: GameState, offer: SellerOffer): BuyOptions {
  if (offer.find) return { stolen: false, defectAdd: -1, fakeMult: 0 }
  return {
    stolen: offer.stolen,
    defectAdd: defectAdd(state),
    fakeMult: fakeMultiplier(state) * SELLER_TYPES[offer.seller].fakeMult,
  }
}

/** The first find asks this fraction of the table price: a clear bargain the player can afford. */
export const FIRST_FIND_ASK = 0.4
/** Table price range for the first find (cheap enough to buy with the starting cash, rare enough to feel). */
export const FIRST_FIND_PRICE = { min: 80, max: 450 } as const

/**
 * The first ten minutes need a peak: the game's very first seller brings a rare unit, sound
 * and genuine, at a bargain. Replaces the first offer of the queue. Deterministic (game RNG).
 */
export function withFirstFind(
  state: GameState,
  items: readonly ItemDef[],
  offers: readonly SellerOffer[],
): { offers: readonly SellerOffer[]; rngState: number } {
  const allowed = CATEGORIES_BY_PREMISES[state.premises] ?? []
  const inRange = (i: ItemDef) => allowed.includes(i.category) && i.basePrice >= FIRST_FIND_PRICE.min && i.basePrice <= FIRST_FIND_PRICE.max
  const rares = items.filter((i) => i.rarity === 'rare' && inRange(i))
  const pool = rares.length > 0 ? rares : items.filter((i) => i.rarity === 'uncommon' && inRange(i))
  if (pool.length === 0) return { offers, rngState: state.rngState }
  const [roll, rngState] = nextRandom(state.rngState)
  const def = pool[Math.floor(roll * pool.length)] as ItemDef
  const find: SellerOffer = {
    def,
    askingPrice: Math.max(1, Math.round(def.basePrice * FIRST_FIND_ASK)),
    seller: 'honest',
    stolen: false,
    clue: null,
    find: true,
  }
  return { offers: [find, ...offers.slice(1)], rngState }
}
