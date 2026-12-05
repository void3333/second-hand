import { runEffect, runPct } from './runmods'
import { nextRandom } from './rng'
import type { Category, GameState } from './types'
import { hasUpgrade } from './world'

export interface GameEvent {
  readonly id: string
  readonly name: string
  readonly text: string
  readonly days: number
  /** Price multiplier for buyers' max price and sellers' ask, by category. */
  readonly priceMult?: Readonly<Partial<Record<Category, number>>>
  /** Added to defectChance of units bought while active. */
  readonly defectAdd?: number
  /** Multiplies fakeChance of units bought while active. */
  readonly fakeMult?: number
  /** Multiplies the seller's asking price (desperate market). */
  readonly askMult?: number
  /** Happens once, at the end of the day it starts. */
  readonly instant?: 'inspection' | 'theft'
  /** Earliest game day. */
  readonly fromDay?: number
  /** Relative chance. */
  readonly weight: number
}

export const EVENTS: readonly GameEvent[] = [
  { id: 'natal', name: 'Corrida de Natal', text: 'As famílias procuram presentes: games e brinquedos sobem.', days: 8, priceMult: { games: 1.25, toys: 1.25 }, fromDay: 70, weight: 4 },
  { id: 'feira', name: 'Feira de Informática', text: 'A feira lota a cidade: computação em alta.', days: 4, priceMult: { computing: 1.25, office: 1.15 }, weight: 3 },
  { id: 'novela', name: 'Final da novela', text: 'Todo mundo quer TV nova antes do último capítulo.', days: 5, priceMult: { video: 1.2 }, weight: 3 },
  { id: 'dolar', name: 'Dólar disparou', text: 'Importados ficaram caros: telefones e fotografia valorizam.', days: 6, priceMult: { phones: 1.2, photo: 1.2, computing: 1.1 }, weight: 3 },
  { id: 'chuva', name: 'Chuvas fortes', text: 'Umidade estraga aparelhos: mais defeitos nas compras.', days: 4, defectAdd: 0.1, weight: 3 },
  { id: 'queima', name: 'Queima de estoque do rival', text: 'O Brechó do Tigrão liquida tudo: vendedores aceitam menos.', days: 3, askMult: 0.82, weight: 2 },
  { id: 'golpe', name: 'Onda de falsificados', text: 'Circula muita réplica ruim na cidade.', days: 4, fakeMult: 2, weight: 2 },
  { id: 'y2k', name: 'Pânico do bug do milênio', text: 'Todos querem computadores e geradores "certificados".', days: 10, priceMult: { computing: 1.35, home: 1.15 }, fromDay: 85, weight: 5 },
  { id: 'fiscal', name: 'Fiscalização na rua', text: 'A fiscalização está nas lojas procurando mercadoria roubada.', days: 1, instant: 'inspection', fromDay: 8, weight: 3 },
  { id: 'furto', name: 'Furto na madrugada', text: 'Alguém tentou arrombar a loja.', days: 1, instant: 'theft', fromDay: 5, weight: 2 },
]

export function eventById(id: string): GameEvent | undefined {
  return EVENTS.find((e) => e.id === id)
}

/** Chance that a new event starts on a given day. */
export const EVENT_CHANCE = 0.55

export interface EventRoll {
  readonly state: GameState
  /** The event that just started, if any. */
  readonly started: GameEvent | null
}

/** Counts the running event down and may start a new one. Uses the state's RNG. */
export function rollDailyEvent(state: GameState): EventRoll {
  let running = state.event
  if (running) {
    running = running.daysLeft > 1 ? { ...running, daysLeft: running.daysLeft - 1 } : null
  }
  const [chanceRoll, r1] = nextRandom(state.rngState)
  const [pickRoll, r2] = nextRandom(r1)

  let started: GameEvent | null = null
  if (!running && chanceRoll < EVENT_CHANCE) {
    const pool = EVENTS.filter((e) => (e.fromDay ?? 1) <= state.day)
    const total = pool.reduce((s, e) => s + e.weight, 0)
    let acc = 0
    for (const e of pool) {
      acc += e.weight
      if (pickRoll * total < acc) {
        started = e
        break
      }
    }
    if (started) running = { id: started.id, daysLeft: started.days }
  }
  return { state: { ...state, event: running, rngState: r2 }, started }
}

export function activeEvent(state: GameState): GameEvent | undefined {
  return state.event ? eventById(state.event.id) : undefined
}

/** Price multiplier of the running event for a category (1 when none). */
export function priceMultiplier(state: GameState, category: Category): number {
  const event = activeEvent(state)?.priceMult?.[category] ?? 1
  // The year's rules: radio lovers in town, and a rival on the corner squeezing what people pay.
  const audio = category === 'audio' ? runPct(state, 'audioDemandPct') : 1
  const rival = 1 - (runEffect(state, 'rivalPressurePct') / 100) * 0.3
  return event * audio * rival
}

export function askMultiplier(state: GameState): number {
  return activeEvent(state)?.askMult ?? 1
}

export function defectAdd(state: GameState): number {
  return activeEvent(state)?.defectAdd ?? 0
}

export function fakeMultiplier(state: GameState): number {
  return activeEvent(state)?.fakeMult ?? 1
}

/** Alarm cuts theft and gives the police less to look at. */
export function theftBlocked(state: GameState): boolean {
  return hasUpgrade(state, 'alarm')
}
