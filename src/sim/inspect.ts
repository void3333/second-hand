import { nextRandom } from './rng'
import type { GameState } from './types'

/** Chance that an inspection notices a counterfeit / a hidden defect. */
export const DETECT_FAKE = 0.6
export const DETECT_DEFECT = 0.7
export const DETECT_STOLEN = 0.5
/** Bonus from the magnifier upgrade. */
export const LENS_BONUS = 0.15

/** What the player learns. 'nothing' is NOT proof the unit is fine. */
export type Finding = 'defect' | 'fake' | 'stolen' | 'nothing'

export type InspectResult =
  | { readonly ok: true; readonly finding: Finding; readonly rngState: number }
  | { readonly ok: false; readonly error: 'ITEM_NOT_FOUND' }

/**
 * Inspect a stock unit. A fake is noticed with DETECT_FAKE, else a defect with
 * DETECT_DEFECT; clean units (and misses) always give 'nothing'. Does not
 * change the state: the caller stores the finding and the returned rngState.
 */
export function inspectItem(state: GameState, uid: string): InspectResult {
  const item = state.stock.find((s) => s.uid === uid)
  if (!item) return { ok: false, error: 'ITEM_NOT_FOUND' }

  const [roll, rngState] = nextRandom(state.rngState)

  const bonus = state.upgrades.includes('lens') ? LENS_BONUS : 0
  let finding: Finding = 'nothing'
  if (item.stolen && roll < DETECT_STOLEN + bonus) finding = 'stolen'
  else if (item.isFake) {
    if (roll < DETECT_FAKE + bonus) finding = 'fake'
  } else if (item.hasDefect) {
    if (roll < DETECT_DEFECT + bonus) finding = 'defect'
  }
  return { ok: true, finding, rngState }
}
