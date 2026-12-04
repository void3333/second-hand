import { addFoundItem } from './actions'
import { nextRandom } from './rng'
import type { Category, GameState, ItemDef, Result } from './types'

export interface Spot {
  readonly id: string
  readonly name: string
  readonly description: string
  /** Chances of each outcome (the rest is junk). */
  readonly findChance: number
  readonly rareChance: number
  readonly injuryChance: number
  readonly injuryCost: number
  /** Extra defect chance on what you find. */
  readonly defectAdd: number
  readonly stolenChance: number
}

export const SPOTS: readonly Spot[] = [
  { id: 'dump', name: 'Ferro-velho', description: 'Barato e seguro, mas quase tudo está estragado.', findChance: 0.6, rareChance: 0.05, injuryChance: 0.1, injuryCost: 40, defectAdd: 0.3, stolenChance: 0.05 },
  { id: 'fair', name: 'Feira da madrugada', description: 'Achados melhores, mas muita coisa de origem duvidosa.', findChance: 0.5, rareChance: 0.15, injuryChance: 0.05, injuryCost: 30, defectAdd: 0.1, stolenChance: 0.35 },
  { id: 'mansion', name: 'Mudança de mansão', description: 'Difícil de achar, mas raridades em bom estado.', findChance: 0.3, rareChance: 0.4, injuryChance: 0.02, injuryCost: 60, defectAdd: 0, stolenChance: 0 },
]

export type ScavengeOutcome =
  | { readonly kind: 'found'; readonly def: ItemDef }
  | { readonly kind: 'junk' }
  | { readonly kind: 'injury'; readonly cost: number }


/** Night outing. Success puts a free unit in the stock (needs a free slot). */
export function scavenge(
  state: GameState,
  spotId: string,
  pool: readonly ItemDef[],
  allowed: readonly Category[],
): Result & { outcome?: ScavengeOutcome } {
  const spot = SPOTS.find((s) => s.id === spotId)
  if (!spot) return { ok: false, error: 'ITEM_NOT_FOUND' }
  if (state.stock.length >= state.capacity) return { ok: false, error: 'STOCK_FULL' }

  const [outcomeRoll, r1] = nextRandom(state.rngState)
  const [rareRoll, r2] = nextRandom(r1)
  const [pickRoll, r3] = nextRandom(r2)
  const [stolenRoll, r4] = nextRandom(r3)
  const base = { ...state, rngState: r4 }

  if (outcomeRoll < spot.injuryChance) {
    const cost = Math.min(spot.injuryCost, base.money)
    return { ok: true, state: { ...base, money: base.money - cost }, outcome: { kind: 'injury', cost } }
  }
  if (outcomeRoll >= spot.injuryChance + spot.findChance) {
    return { ok: true, state: base, outcome: { kind: 'junk' } }
  }

  const candidates = pool.filter(
    (i) => allowed.includes(i.category) && (rareRoll < spot.rareChance ? i.rarity !== 'common' : i.rarity === 'common'),
  )
  const list = candidates.length > 0 ? candidates : pool.filter((i) => allowed.includes(i.category))
  const def = list[Math.floor(pickRoll * list.length)]
  if (!def) return { ok: true, state: base, outcome: { kind: 'junk' } }

  const added = addFoundItem(base, def, { defectAdd: spot.defectAdd, stolen: stolenRoll < spot.stolenChance })
  if (!added.ok) return added
  return { ok: true, state: added.state, outcome: { kind: 'found', def } }
}
