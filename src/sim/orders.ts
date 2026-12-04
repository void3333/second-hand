import { nextRandom } from './rng'
import type { GameState, ItemDef, Order, Result, SimError } from './types'

export const ORDER_PREMIUM_MIN = 1.25
export const ORDER_PREMIUM_MAX = 1.6
export const ORDER_DAYS_MIN = 5
export const ORDER_DAYS_MAX = 10
export const MAX_ORDERS = 2
/** Chance per day that a new order comes in. */
export const ORDER_CHANCE = 0.35
const REP_ORDER_DONE = 3
const REP_ORDER_WRONG = -4

function fail(error: SimError): Result {
  return { ok: false, error }
}

/** Maybe a customer leaves an order for a specific model. Uses the state's RNG. */
export function rollOrder(state: GameState, pool: readonly ItemDef[]): GameState {
  const [chance, r1] = nextRandom(state.rngState)
  const [pick, r2] = nextRandom(r1)
  const [premium, r3] = nextRandom(r2)
  const [days, r4] = nextRandom(r3)
  const base = { ...state, rngState: r4 }
  if (chance >= ORDER_CHANCE || state.orders.length >= MAX_ORDERS || pool.length === 0) return base

  const def = pool[Math.floor(pick * pool.length)] as ItemDef
  const order: Order = {
    id: `o${state.nextUid}`,
    defId: def.id,
    price: Math.round(def.basePrice * (ORDER_PREMIUM_MIN + (ORDER_PREMIUM_MAX - ORDER_PREMIUM_MIN) * premium)),
    deadline: state.day + ORDER_DAYS_MIN + Math.floor((ORDER_DAYS_MAX - ORDER_DAYS_MIN + 1) * days),
  }
  return { ...base, orders: [...state.orders, order], nextUid: state.nextUid + 1 }
}

/** Orders past their deadline disappear (no penalty). */
export function expireOrders(state: GameState): GameState {
  return { ...state, orders: state.orders.filter((o) => o.deadline >= state.day) }
}

/**
 * Deliver a unit for an order. It must be the right model. A fake or defective
 * unit is refused by the customer: you lose reputation and the order stays open.
 */
export function deliverOrder(
  state: GameState,
  orderId: string,
  uid: string,
): Result {
  const order = state.orders.find((o) => o.id === orderId)
  if (!order) return fail('ORDER_NOT_FOUND')
  const item = state.stock.find((s) => s.uid === uid)
  if (!item) return fail('ITEM_NOT_FOUND')
  if (item.defId !== order.defId || item.repairDaysLeft > 0) return fail('WRONG_ITEM')

  if (item.isFake || item.hasDefect) {
    return {
      ok: true,
      state: { ...state, reputation: Math.max(0, state.reputation + REP_ORDER_WRONG) },
    }
  }
  return {
    ok: true,
    state: {
      ...state,
      money: state.money + order.price,
      reputation: Math.min(100, state.reputation + REP_ORDER_DONE),
      heat: Math.min(100, state.heat + (item.stolen ? 10 : 0)),
      stock: state.stock.filter((s) => s.uid !== uid),
      orders: state.orders.filter((o) => o.id !== orderId),
      stats: {
        ...state.stats,
        sold: state.stats.sold + 1,
        ordersDone: state.stats.ordersDone + 1,
        profit: state.stats.profit + order.price - item.paid,
      },
    },
  }
}
