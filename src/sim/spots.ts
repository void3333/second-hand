import { SUB, WINDOW_ROWS, overlaps, shelfSize } from './shelf'
import type { GameState, ItemDef, Slot, StockItem } from './types'

/**
 * Window spots: three marked places in the window row, each with its own rule. The player
 * chooses what goes where; the right item on the right spot sells faster and for more.
 *  - Porta (first cell): impulse buys. Cheap things by the door catch whoever walks by.
 *  - Holofote (middle cell): the showcase. Rare pieces under the light make people pay.
 *  - Caixa (last cell): small things next to the register, "leva junto".
 */
export type SpotId = 'door' | 'spotlight' | 'register'

export interface SpotRule {
  readonly id: SpotId
  readonly name: string
  readonly icon: string
  readonly hint: string
  /** True when this item is the right kind for the spot. */
  readonly fits: (def: ItemDef) => boolean
  /** Customer pick weight multiplier when it fits (stacks with the window). */
  readonly pick: number
  /** Extra price the customer accepts when it fits (0.15 = +15%). */
  readonly price: number
}

/** Cheap enough for an impulse buy at the door. */
export const IMPULSE_MAX_PRICE = 100
const SMALL: ReadonlySet<string> = new Set(['games', 'phones', 'photo', 'toys'])

export const WINDOW_SPOTS: Readonly<Record<SpotId, SpotRule>> = {
  door: {
    id: 'door',
    name: 'Porta',
    icon: '🚪',
    hint: `Compra por impulso: item de até R$ ${IMPULSE_MAX_PRICE} aqui chama 2,5× mais clientes.`,
    fits: (d) => d.basePrice <= IMPULSE_MAX_PRICE,
    pick: 2.5,
    price: 0.05,
  },
  spotlight: {
    id: 'spotlight',
    name: 'Holofote',
    icon: '💡',
    hint: 'Peça rara (raro ou melhor) sob a luz: 2× mais olhares e o cliente paga +15%.',
    fits: (d) => d.rarity === 'rare' || d.rarity === 'epic' || d.rarity === 'legendary',
    pick: 2,
    price: 0.15,
  },
  register: {
    id: 'register',
    name: 'Caixa',
    icon: '🧾',
    hint: 'Coisa pequena (jogo, telefone, foto, brinquedo) do lado do caixa: o cliente leva junto e paga +10%.',
    fits: (d) => SMALL.has(d.category),
    pick: 1.5,
    price: 0.1,
  },
}

/**
 * Area of each spot in the window band: about a quarter of the shelf wide (at least two base
 * cells) and the whole band tall, so a TV fits whole and a few small things fit together.
 * Door on the left, spotlight in the middle, register on the right.
 */
export function spotZones(cols: number): Readonly<Record<SpotId, Slot>> {
  const base = Math.floor(cols / SUB)
  const w = Math.min(cols, Math.max(2, Math.floor(base / 4)) * SUB)
  const mid = Math.floor((cols - w) / 2 / SUB) * SUB
  return {
    door: { x: 0, y: 0, w, h: WINDOW_ROWS },
    spotlight: { x: mid, y: 0, w, h: WINDOW_ROWS },
    register: { x: Math.max(0, cols - w), y: 0, w, h: WINDOW_ROWS },
  }
}

/** The spot a unit sits on (its footprint touches the spot's area), if any. Spotlight wins ties. */
export function spotOf(state: GameState, unit: StockItem): SpotId | null {
  const slot = unit.slot
  if (!slot) return null
  const zones = spotZones(shelfSize(state.capacity).cols)
  for (const id of ['spotlight', 'door', 'register'] as const) if (overlaps(slot, zones[id])) return id
  return null
}

/** The spot's effect on this unit: null when it is not on a spot or does not fit it. */
export function spotEffect(state: GameState, unit: StockItem, def: ItemDef | undefined): SpotRule | null {
  const id = spotOf(state, unit)
  if (!id || !def) return null
  const rule = WINDOW_SPOTS[id]
  return rule.fits(def) ? rule : null
}

/** Extra price (0..0.15) a customer accepts for this unit thanks to its spot. */
export function spotBonus(state: GameState, uid: string, defById: (id: string) => ItemDef | undefined): number {
  const unit = state.stock.find((s) => s.uid === uid)
  return unit ? (spotEffect(state, unit, defById(unit.defId))?.price ?? 0) : 0
}
