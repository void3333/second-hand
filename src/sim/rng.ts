/**
 * Deterministic RNG (mulberry32). Pure: takes the current state and returns
 * a value in [0, 1) plus the next state, so the state can live in GameState
 * and be saved/restored.
 */
export function nextRandom(state: number): [value: number, nextState: number] {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = Math.imul(next ^ (next >>> 15), next | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, next]
}
