import { nextRandom } from '../sim/rng'

export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    const [value, next] = nextRandom(state)
    state = next
    return value
  }
}
