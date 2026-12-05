import { runModifiers } from '../procgen/runs'
import type { RunEffectKey, RunModifier } from '../procgen/runs'
import type { GameState, ItemDef } from './types'

/**
 * Run modifiers (Codex's generator, src/procgen/runs.ts): each new game rolls 2-3 rules that
 * bend the year (dollar up, rainy block, rival on the corner, generous uncle...). They live in
 * the save, so a reload keeps the same year. Old saves have none.
 */
export type { RunModifier }

export function rollRunModifiers(seed: number): readonly RunModifier[] {
  return runModifiers(seed)
}

/** Sum of one effect over the run's modifiers (0 when none). */
export function runEffect(state: Pick<GameState, 'runMods'>, key: RunEffectKey): number {
  let total = 0
  for (const m of state.runMods ?? []) for (const e of m.effects) if (e.key === key) total += e.value
  return total
}

/** Percent effect as a multiplier (20 -> 1.2). */
export function runPct(state: Pick<GameState, 'runMods'>, key: RunEffectKey): number {
  return 1 + runEffect(state, key) / 100
}

/** Weekday of a game day (0 = Sunday). Day 1 is Wednesday, 1 September 1999. */
export function weekdayOf(day: number): number {
  return new Date(Date.UTC(1999, 8, day)).getUTCDay()
}

/** True when the run has a fair weekday and today is it. */
export function isFairDay(state: Pick<GameState, 'runMods' | 'day'>): boolean {
  const has = (state.runMods ?? []).some((m) => m.effects.some((e) => e.key === 'fairWeekday'))
  return has && weekdayOf(state.day) === runEffect(state, 'fairWeekday')
}

const ORIGINS = ['Nacional', 'Nacional', 'Importado', 'Importado', 'Paralelo'] as const

/** FNV-1a, the same the item card uses, so "Importado" means the same thing everywhere. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Where an item comes from (catalog value, or derived from its id until the data has it). */
export function originOf(def: Pick<ItemDef, 'id' | 'origin'>): string {
  return def.origin ?? ORIGINS[(hash(def.id) >>> 4) % ORIGINS.length] ?? 'Nacional'
}
