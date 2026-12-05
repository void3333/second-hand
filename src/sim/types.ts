export const CATEGORIES = [
  'audio', 'video', 'games', 'phones', 'computing', 'photo',
  'office', 'toys', 'tools', 'home', 'music', 'car',
] as const

export type Category = (typeof CATEGORIES)[number]

/** Five tiers, like loot games: common, uncommon, rare, epic, legendary. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

/** Rare and above (gated by reputation, wanted by collectors). */
export const RARE_TIERS: readonly Rarity[] = ['rare', 'epic', 'legendary']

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
  /** The sprite file exists (set by npm run art:export). */
  readonly hasArt?: boolean
  /** Optional metadata (collector's info). Missing values are derived in the UI until the data is filled in. */
  readonly year?: number
  readonly tags?: readonly string[]
  readonly origin?: string
}

/** A rectangle on the shelf grid (already rotated: w/h are the cells it covers). */
export interface Slot {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** One physical unit in the shop's stock. */
export interface StockItem {
  readonly uid: string
  readonly defId: string
  readonly paid: number
  readonly hasDefect: boolean
  readonly isFake: boolean
  /** Hidden: the unit is stolen (attracts heat, can be seized in an inspection). */
  readonly stolen: boolean
  readonly repaired: boolean
  /** > 0 while a repair is in progress. */
  readonly repairDaysLeft: number
  /** Where it sits on the shelf grid (see shelf.ts). Missing in old saves: normalizeShelf places it. */
  readonly slot?: Slot
  /** On display in the window (see stands.ts). Absent = in the stockroom, not for sale. */
  readonly stand?: import('./stands').StandId
  readonly standSlot?: number
}

export type PremisesId = 'garage' | 'shop' | 'gallery'

export interface GameStats {
  readonly bought: number
  readonly sold: number
  /** Sum of (sale price - paid). */
  readonly profit: number
  readonly inspections: number
  readonly repairs: number
  readonly scavenged: number
  readonly stolenSold: number
  readonly fakesSold: number
  readonly ordersDone: number
}

export interface ActiveEvent {
  readonly id: string
  readonly daysLeft: number
}

/** A customer order: deliver a specific unit by a deadline for a premium. */
export interface Order {
  readonly id: string
  readonly defId: string
  readonly price: number
  /** Last day the order can be delivered. */
  readonly deadline: number
}

export interface GameState {
  readonly day: number
  readonly money: number
  /** 0..100 */
  readonly reputation: number
  /** Max number of units in stock. */
  readonly capacity: number
  /** Fine cells per base cell side of the shelf grid (missing = 1, old saves). */
  readonly shelfGrid?: number
  readonly stock: readonly StockItem[]
  readonly rngState: number
  readonly nextUid: number
  readonly premises: PremisesId
  /** 0..100: police attention. Decays daily. */
  readonly heat: number
  readonly upgrades: readonly string[]
  readonly event: ActiveEvent | null
  readonly stats: GameStats
  readonly goalsDone: readonly string[]
  readonly orders: readonly Order[]
  /** The landlord forgave one short payment already. */
  readonly graceUsed: boolean
  /** Experience per skill (see skills.ts). Missing in old saves = zero. */
  readonly skills?: Readonly<Partial<Record<'haggle' | 'appraisal' | 'repair' | 'scavenge', number>>>
  /** 1 once the save uses the window furniture (older saves get their window filled on load). */
  readonly standsVersion?: number
  /** The year's rules, rolled at New Game (see runmods.ts). Missing in old saves = none. */
  readonly runMods?: readonly import('../procgen/runs').RunModifier[]
  /** Morning mail (see mail.ts): the seed of this run's letters and stories, the inbox and how far each story went. */
  readonly mailSeed?: number
  readonly inbox?: readonly import('./mail').Letter[]
  readonly chainProgress?: Readonly<Record<string, import('./mail').ChainProgress>>
  /** Categories sold, in order (the mail stories ask for some). */
  readonly soldCats?: readonly Category[]
}

export type SimError =
  | 'INVALID_PRICE'
  | 'INVALID_REPAIR'
  | 'INSUFFICIENT_FUNDS'
  | 'STOCK_FULL'
  | 'ITEM_NOT_FOUND'
  | 'NOT_REPAIRABLE'
  | 'REPAIR_IN_PROGRESS'
  | 'LOCKED'
  | 'ALREADY_OWNED'
  | 'ORDER_NOT_FOUND'
  | 'WRONG_ITEM'
  | 'NO_SPACE'

export type Result =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: SimError }
