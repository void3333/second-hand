import { nextRandom } from './rng'
import type { GameState, ItemDef, Result, SimError, StockItem } from './types'

const REPUTATION_MIN = 0
const REPUTATION_MAX = 100
const REP_SELL_GOOD = 1
const REP_SELL_DEFECTIVE = -3
const REP_SELL_FAKE = -10

const VALUE_FAKE = 0.25
const VALUE_DEFECTIVE = 0.6

function fail(error: SimError): Result {
  return { ok: false, error }
}

function clampReputation(value: number): number {
  return Math.min(REPUTATION_MAX, Math.max(REPUTATION_MIN, value))
}

function isValidMoney(value: number): boolean {
  return Number.isFinite(value) && value > 0
}

/** Estimated market value of a unit (ignores what the player paid). */
export function estimateValue(def: ItemDef, item: StockItem): number {
  if (item.isFake) return Math.round(def.basePrice * VALUE_FAKE)
  if (item.hasDefect) return Math.round(def.basePrice * VALUE_DEFECTIVE)
  return def.basePrice
}

/** Reputation change caused by selling this unit. */
export function reputationDelta(item: StockItem): number {
  if (item.isFake) return REP_SELL_FAKE
  if (item.hasDefect) return REP_SELL_DEFECTIVE
  return REP_SELL_GOOD
}

/**
 * Buy a unit at `price`. Hidden defect/fake flags are rolled here using the
 * state's own RNG, so results are deterministic for a given seed.
 */
export function buyItem(state: GameState, def: ItemDef, price: number): Result {
  if (!isValidMoney(price)) return fail('INVALID_PRICE')
  if (state.stock.length >= state.capacity) return fail('STOCK_FULL')
  if (state.money < price) return fail('INSUFFICIENT_FUNDS')

  const [defectRoll, afterDefect] = nextRandom(state.rngState)
  const [fakeRoll, afterFake] = nextRandom(afterDefect)

  const item: StockItem = {
    uid: `s${state.nextUid}`,
    defId: def.id,
    paid: price,
    hasDefect: defectRoll < def.defectChance,
    isFake: fakeRoll < def.fakeChance,
    repaired: false,
    repairDaysLeft: 0,
  }

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - price,
      stock: [...state.stock, item],
      rngState: afterFake,
      nextUid: state.nextUid + 1,
    },
  }
}

/** Start repairing a defective unit. Finishes after `days` calls to advanceDay. */
export function startRepair(state: GameState, uid: string, cost: number, days: number): Result {
  if (!Number.isFinite(cost) || cost < 0 || !Number.isInteger(days) || days < 1) {
    return fail('INVALID_REPAIR')
  }
  const item = state.stock.find((s) => s.uid === uid)
  if (!item) return fail('ITEM_NOT_FOUND')
  if (item.repairDaysLeft > 0) return fail('REPAIR_IN_PROGRESS')
  if (!item.hasDefect) return fail('NOT_REPAIRABLE')
  if (state.money < cost) return fail('INSUFFICIENT_FUNDS')

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - cost,
      stock: state.stock.map((s) => (s.uid === uid ? { ...s, repairDaysLeft: days } : s)),
    },
  }
}

/** Sell a unit at `price`. Cannot sell while it is being repaired. */
export function sellItem(state: GameState, uid: string, price: number): Result {
  if (!isValidMoney(price)) return fail('INVALID_PRICE')
  const item = state.stock.find((s) => s.uid === uid)
  if (!item) return fail('ITEM_NOT_FOUND')
  if (item.repairDaysLeft > 0) return fail('REPAIR_IN_PROGRESS')

  return {
    ok: true,
    state: {
      ...state,
      money: state.money + price,
      reputation: clampReputation(state.reputation + reputationDelta(item)),
      stock: state.stock.filter((s) => s.uid !== uid),
    },
  }
}

/** Advance one day and complete repairs that reach zero days left. */
export function advanceDay(state: GameState): GameState {
  return {
    ...state,
    day: state.day + 1,
    stock: state.stock.map((s) => {
      if (s.repairDaysLeft <= 0) return s
      const left = s.repairDaysLeft - 1
      return left === 0
        ? { ...s, repairDaysLeft: 0, hasDefect: false, repaired: true }
        : { ...s, repairDaysLeft: left }
    }),
  }
}
