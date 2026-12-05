import { tensionEvent } from '../procgen/tension'
import type { TensionEvent, TensionKind } from '../procgen/tension'
import { addFoundItem } from './actions'
import { FINE_PER_UNIT } from './day'
import { nextRandom } from './rng'
import type { Category, GameState, ItemDef } from './types'

/**
 * Tension events with a countdown (Codex's texts: src/procgen/tension.ts). One may strike in a
 * busy hour; the player has a few real seconds to act on the shop itself:
 *  - fiscal (esconder): take suspicious pieces off the window; exposed stolen ones are seized.
 *  - ladrão (clicar): click the marked piece enough times or it walks out the door.
 *  - mudança (escolher): pick one of three cheap finds from the neighbour's boxes.
 *  - blecaute (clicar): crank the generator or the customers inside leave.
 *  - goteira (mover): move the marked piece off its slot or it is ruined.
 *  - rival (escolher): answer the shop on the other corner.
 * Pure: start rolls the target/offers, finish applies the result.
 */
export type { TensionEvent, TensionKind }

export interface TensionOffer {
  readonly defId: string
  readonly price: number
}

export interface Tension {
  readonly event: TensionEvent
  /** The piece in danger (ladrão, goteira): where it sat when the event began. */
  readonly targetUid?: string
  readonly targetStand?: string
  readonly targetSlot?: number
  /** Clicks needed (ladrão, blecaute). */
  readonly need?: number
  /** The neighbour's boxes (mudança). */
  readonly offers?: readonly TensionOffer[]
  /** Choices for the rival (label + what it does). */
  readonly answers?: readonly string[]
}

export const RIVAL_ANSWERS = ['Promoção relâmpago (−R$ 30, +3 reputação)', 'Mandar o sobrinho espiar (pode render, pode dar polícia)', 'Ignorar (−2 reputação)'] as const

/** Hour (game minutes) of today's tension event, or null (none today). In a rush when it can. */
export function tensionPlan(seed: number, day: number): number | null {
  if (day < 3) return null
  let rng = (seed ^ Math.imul(day, 0x2545f491)) >>> 0 || 1
  const roll = () => {
    const [v, n] = nextRandom(rng)
    rng = n
    return v
  }
  if (roll() < 0.35) return null
  const lunch = roll() < 0.5
  return lunch ? 11 * 60 + 40 + Math.floor(roll() * 120) : 17 * 60 + 10 + Math.floor(roll() * 90)
}

export function startTension(state: GameState, items: readonly ItemDef[], allowed: readonly Category[], weather: 'clear' | 'cloudy' | 'rain'): { state: GameState; tension: Tension } {
  const event = tensionEvent(state.rngState, { day: state.day, heat: state.heat, premises: state.premises, weather })
  let rng = state.rngState
  const roll = () => {
    const [v, n] = nextRandom(rng)
    rng = n
    return v
  }
  const shown = state.stock.filter((u) => u.stand !== undefined && u.repairDaysLeft <= 0)
  const target = shown.length > 0 ? shown[Math.floor(roll() * shown.length)] : undefined
  let tension: Tension = { event }
  if (event.kind === 'ladrao' || event.kind === 'goteira') {
    tension = target ? { event, targetUid: target.uid, targetStand: target.stand, targetSlot: target.standSlot, need: 5 } : { event, need: 5 }
  } else if (event.kind === 'blecaute') {
    tension = { event, need: 8 }
  } else if (event.kind === 'mudanca') {
    const pool = items.filter((d) => allowed.includes(d.category) && d.rarity !== 'legendary')
    const offers: TensionOffer[] = []
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const def = pool[Math.floor(roll() * pool.length)]!
      offers.push({ defId: def.id, price: Math.max(5, Math.round(def.basePrice * (0.35 + roll() * 0.25))) })
    }
    tension = { event, offers }
  } else if (event.kind === 'rival') {
    tension = { event, answers: [...RIVAL_ANSWERS] }
  }
  return { state: { ...state, rngState: rng }, tension }
}

export interface TensionInput {
  readonly clicks?: number
  /** Index of the offer / answer picked (undefined = time ran out). */
  readonly choice?: number
}

export interface TensionResult {
  readonly state: GameState
  readonly ok: boolean
  readonly text: string
  /** Units removed (seized, stolen, ruined). */
  readonly lost: readonly string[]
  /** Customers inside should walk out (blackout lost). */
  readonly clearCustomers?: boolean
  readonly bought?: ItemDef | null
}

export function finishTension(state: GameState, t: Tension, input: TensionInput, defById: (id: string) => ItemDef | undefined): TensionResult {
  const e = t.event
  const drop = (s: GameState, uids: readonly string[]): GameState => ({ ...s, stock: s.stock.filter((u) => !uids.includes(u.uid)) })
  switch (e.kind) {
    case 'fiscal': {
      const seized = state.stock.filter((u) => u.stand !== undefined && u.stolen).map((u) => u.uid)
      if (seized.length === 0) return { state: { ...state, reputation: Math.min(100, state.reputation + 1) }, ok: true, text: e.success, lost: [] }
      const fine = seized.length * FINE_PER_UNIT
      const s = drop({ ...state, money: Math.max(0, state.money - fine), heat: Math.min(100, state.heat + 10 * seized.length) }, seized)
      return { state: s, ok: false, text: `${e.fail} Apreenderam ${seized.length} peça(s) da vitrine e a multa foi de R$ ${fine}.`, lost: seized }
    }
    case 'ladrao': {
      if (!t.targetUid || (input.clicks ?? 0) >= (t.need ?? 5)) return { state: { ...state, reputation: Math.min(100, state.reputation + 2) }, ok: true, text: e.success, lost: [] }
      if (!state.stock.some((u) => u.uid === t.targetUid)) return { state, ok: true, text: e.success, lost: [] }
      return { state: drop(state, [t.targetUid]), ok: false, text: e.fail, lost: [t.targetUid] }
    }
    case 'goteira': {
      const u = t.targetUid ? state.stock.find((x) => x.uid === t.targetUid) : undefined
      const stillThere = u && u.stand === t.targetStand && u.standSlot === t.targetSlot
      if (!stillThere) return { state, ok: true, text: e.success, lost: [] }
      return { state: drop(state, [u.uid]), ok: false, text: e.fail, lost: [u.uid] }
    }
    case 'blecaute': {
      if ((input.clicks ?? 0) >= (t.need ?? 8)) return { state, ok: true, text: e.success, lost: [] }
      return { state: { ...state, reputation: Math.max(0, state.reputation - 1) }, ok: false, text: e.fail, lost: [], clearCustomers: true }
    }
    case 'mudanca': {
      const offer = input.choice !== undefined ? t.offers?.[input.choice] : undefined
      const def = offer ? defById(offer.defId) : undefined
      if (!offer || !def) return { state, ok: false, text: e.fail, lost: [] }
      if (state.money < offer.price) return { state, ok: false, text: 'Faltou dinheiro no bolso. O vizinho levou tudo embora.', lost: [] }
      const r = addFoundItem({ ...state, money: state.money - offer.price }, def)
      if (!r.ok) return { state, ok: false, text: 'Sem espaço no estoque. O vizinho levou tudo embora.', lost: [] }
      const s = { ...r.state, stock: r.state.stock.map((u, i) => (i === r.state.stock.length - 1 ? { ...u, paid: offer.price } : u)) }
      return { state: s, ok: true, text: `${e.success} Você ficou com ${def.name} por R$ ${offer.price}.`, lost: [], bought: def }
    }
    case 'rival': {
      const c = input.choice ?? 2
      if (c === 0) return { state: { ...state, money: Math.max(0, state.money - 30), reputation: Math.min(100, state.reputation + 3) }, ok: true, text: e.success, lost: [] }
      if (c === 1) {
        const [roll, rng] = nextRandom(state.rngState)
        if (roll < 0.6) return { state: { ...state, rngState: rng, money: state.money + 40 }, ok: true, text: 'O sobrinho voltou com a lista de preços da outra loja. Você ajustou os seus e lucrou.', lost: [] }
        return { state: { ...state, rngState: rng, heat: Math.min(100, state.heat + 4) }, ok: false, text: 'O sobrinho foi visto. Agora a outra loja reclama de você na polícia.', lost: [] }
      }
      return { state: { ...state, reputation: Math.max(0, state.reputation - 2) }, ok: false, text: e.fail, lost: [] }
    }
  }
}
