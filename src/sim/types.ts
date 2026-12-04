export type Category = 'audio' | 'video' | 'games' | 'phones' | 'computing'

export type Rarity = 'common' | 'uncommon' | 'rare'

/** Item definition (comes from src/data/items.json). */
export interface ItemDef {
  readonly id: string
  readonly name: string
  readonly category: Category
  readonly basePrice: number
  readonly rarity: Rarity
  /** 0..1 chance the bought unit has a hidden defect. */
  readonly defectChance: number
  /** 0..1 chance the bought unit is a counterfeit. */
  readonly fakeChance: number
  readonly image: string
}

/** One physical unit in the shop's stock. */
export interface StockItem {
  readonly uid: string
  readonly defId: string
  readonly paid: number
  readonly hasDefect: boolean
  readonly isFake: boolean
  readonly repaired: boolean
  /** > 0 while a repair is in progress. */
  readonly repairDaysLeft: number
}

export interface GameState {
  readonly day: number
  readonly money: number
  /** 0..100 */
  readonly reputation: number
  /** Max number of units in stock. */
  readonly capacity: number
  readonly stock: readonly StockItem[]
  readonly rngState: number
  readonly nextUid: number
}

export type SimError =
  | 'INVALID_PRICE'
  | 'INVALID_REPAIR'
  | 'INSUFFICIENT_FUNDS'
  | 'STOCK_FULL'
  | 'ITEM_NOT_FOUND'
  | 'NOT_REPAIRABLE'
  | 'REPAIR_IN_PROGRESS'

export type Result =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: SimError }
