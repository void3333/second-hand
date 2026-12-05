import { nightEvents } from '../procgen/nightEvents'
import type { NightEvent, NightOutcome } from '../procgen/nightEvents'
import { addFoundItem } from './actions'
import { nextRandom } from './rng'
import type { Category, GameState, ItemDef } from './types'

/**
 * The night's situations (Codex's generator, src/procgen/nightEvents.ts): every night two of
 * them knock on the door; you live one. Each choice has a risk: the good outcome or the bad
 * one is rolled with the state's RNG. Pure.
 */
export type { NightEvent, NightOutcome }

export const NIGHT_SITUATIONS = 2

/** Tonight's situations (stable for the day, different every night). */
export function tonight(state: Pick<GameState, 'day' | 'mailSeed' | 'rngState'>): readonly NightEvent[] {
  const seed = ((state.mailSeed ?? 1) ^ Math.imul(state.day, 2246822519)) >>> 0
  const all = nightEvents(seed)
  // A rotating pair, so every situation comes back now and then.
  const start = (state.day * 3) % all.length
  return Array.from({ length: Math.min(NIGHT_SITUATIONS, all.length) }, (_, i) => all[(start + i * 2) % all.length]!)
}

export function riskWord(risk: number): 'baixo' | 'médio' | 'alto' {
  return risk < 0.25 ? 'baixo' : risk < 0.5 ? 'médio' : 'alto'
}

export interface NightResult {
  readonly state: GameState
  readonly outcome: NightOutcome
  readonly good: boolean
  readonly item: ItemDef | null
}

/** Lives one choice of one situation: rolls the outcome and applies it. */
export function liveNight(state: GameState, event: NightEvent, choiceIndex: number, items: readonly ItemDef[], allowed: readonly Category[]): NightResult | null {
  const choice = event.choices[choiceIndex]
  if (!choice) return null
  const [roll, rng] = nextRandom(state.rngState)
  let acc = 0
  let outcome = choice.outcomes[choice.outcomes.length - 1]!
  for (const o of choice.outcomes) {
    acc += o.chance
    if (roll < acc) {
      outcome = o
      break
    }
  }
  const good = outcome === choice.outcomes[0]
  let s: GameState = {
    ...state,
    rngState: rng,
    money: Math.max(0, state.money + (outcome.money ?? 0)),
    reputation: Math.max(0, Math.min(100, state.reputation + (outcome.rep ?? 0))),
    heat: Math.max(0, Math.min(100, state.heat + (outcome.heat ?? 0))),
  }
  let item: ItemDef | null = null
  if (outcome.item) {
    const want = outcome.item
    let pool = items.filter((d) => d.rarity === want.rarity && d.category === want.category && allowed.includes(d.category))
    if (pool.length === 0) pool = items.filter((d) => d.rarity === want.rarity && allowed.includes(d.category))
    const [r2, rng2] = nextRandom(s.rngState)
    s = { ...s, rngState: rng2 }
    const def = pool[Math.floor(r2 * pool.length)]
    if (def) {
      const r = addFoundItem(s, def)
      if (r.ok) {
        s = r.state
        item = def
      }
    }
  }
  return { state: s, outcome, good, item }
}
