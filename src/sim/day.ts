import { runEffect } from './runmods'
import { advanceDay } from './actions'
import { checkEnding } from './endings'
import type { EndingId } from './endings'
import { eventById, rollDailyEvent, theftBlocked } from './events'
import { completeGoals } from './goals'
import { expireOrders, rollOrder } from './orders'
import { nextRandom } from './rng'
import type { GameState, ItemDef } from './types'
import { hasUpgrade, isPayday, rentDue } from './world'

/** What happened overnight. The UI turns each note into a message. */
export type DayNote =
  | { readonly kind: 'rent-paid'; readonly amount: number }
  | { readonly kind: 'rent-forgiven'; readonly amount: number }
  | { readonly kind: 'event-started'; readonly id: string }
  | { readonly kind: 'inspection-clean' }
  | { readonly kind: 'inspection-seized'; readonly units: number; readonly fine: number; readonly hidden: number }
  | { readonly kind: 'theft'; readonly defId: string }
  | { readonly kind: 'theft-blocked' }
  | { readonly kind: 'order-new'; readonly defId: string; readonly price: number; readonly deadline: number }
  | { readonly kind: 'orders-expired'; readonly count: number }
  | { readonly kind: 'goal'; readonly id: string }

export interface DayResult {
  readonly state: GameState
  readonly notes: readonly DayNote[]
  readonly ending: EndingId | null
}

export const FINE_PER_UNIT = 150
export const HEAT_DECAY = 3
export const HEAT_DECAY_ALARM = 5
export const HEAT_AFTER_SEIZURE = 15
/** With at least this much heat, a seizure means arrest. */
export const ARREST_HEAT = 60

/**
 * Closes the day: rent (every 7th day), repairs, the new day's event, police
 * inspection or theft, heat decay, orders and goals. Pure; uses the state's RNG.
 */
export function endDay(
  start: GameState,
  defById: (id: string) => ItemDef | undefined,
  orderPool: readonly ItemDef[],
): DayResult {
  const notes: DayNote[] = []
  let state = start

  // 1) Rent.
  if (isPayday(state.day)) {
    const rent = rentDue(state)
    if (state.money >= rent) {
      state = { ...state, money: state.money - rent }
      notes.push({ kind: 'rent-paid', amount: rent })
    } else if (!state.graceUsed) {
      state = { ...state, graceUsed: true }
      notes.push({ kind: 'rent-forgiven', amount: rent })
    } else {
      return { state, notes, ending: 'evicted' }
    }
  }

  // 2) Next morning + event.
  state = advanceDay(state)
  const rolled = rollDailyEvent(state)
  state = rolled.state
  if (rolled.started) notes.push({ kind: 'event-started', id: rolled.started.id })

  // 3) Instant events.
  let instant = rolled.started ? eventById(rolled.started.id)?.instant : undefined
  // The year's inspection rule: a busier office adds surprise inspections, a quieter one skips some.
  const inspPts = runEffect(state, 'inspectionChancePts')
  if (inspPts !== 0 && state.day >= 8) {
    const [roll, next] = nextRandom(state.rngState)
    state = { ...state, rngState: next }
    if (!instant && inspPts > 0 && roll < inspPts / 100) instant = 'inspection'
    else if (instant === 'inspection' && inspPts < 0 && roll < (-inspPts * 4) / 100) instant = undefined
  }
  if (instant === 'inspection') {
    const stolen = state.stock.filter((s) => s.stolen)
    const hidden = hasUpgrade(state, 'safe') ? Math.min(1, stolen.length) : 0
    const seized = stolen.slice(hidden)
    if (seized.length === 0) {
      notes.push({ kind: 'inspection-clean' })
    } else {
      const fine = Math.round(seized.length * FINE_PER_UNIT * (hasUpgrade(state, 'lawyer') ? 0.5 : 1))
      const ids = new Set(seized.map((s) => s.uid))
      const arrested = state.heat >= ARREST_HEAT
      state = {
        ...state,
        money: Math.max(0, state.money - fine),
        heat: Math.min(100, state.heat + HEAT_AFTER_SEIZURE),
        stock: state.stock.filter((s) => !ids.has(s.uid)),
      }
      notes.push({ kind: 'inspection-seized', units: seized.length, fine, hidden })
      if (arrested) return { state, notes, ending: 'arrested' }
    }
  } else if (instant === 'theft') {
    if (theftBlocked(state)) {
      notes.push({ kind: 'theft-blocked' })
    } else if (state.stock.length > 0) {
      const [roll, rng] = nextRandom(state.rngState)
      const victim = state.stock[Math.floor(roll * state.stock.length)]
      if (victim) {
        state = { ...state, rngState: rng, stock: state.stock.filter((s) => s.uid !== victim.uid) }
        notes.push({ kind: 'theft', defId: victim.defId })
      }
    }
  }

  // 4) Heat decays; a maxed-out heat is an arrest.
  state = { ...state, heat: Math.max(0, state.heat - (hasUpgrade(state, 'alarm') ? HEAT_DECAY_ALARM : HEAT_DECAY)) }

  // 5) Orders.
  const before = state.orders.length
  state = expireOrders(state)
  if (state.orders.length < before) notes.push({ kind: 'orders-expired', count: before - state.orders.length })
  const withOrders = rollOrder(state, orderPool)
  const created = withOrders.orders.find((o) => !state.orders.some((x) => x.id === o.id))
  state = withOrders
  if (created) notes.push({ kind: 'order-new', defId: created.defId, price: created.price, deadline: created.deadline })

  // 6) Goals.
  const goals = completeGoals(state)
  state = goals.state
  for (const g of goals.done) notes.push({ kind: 'goal', id: g.id })

  return { state, notes, ending: checkEnding(state, defById) }
}
