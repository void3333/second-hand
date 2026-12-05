import { nextRandom } from '../sim/rng'

export function seedForKey(seed: number, key: string): number {
  let result = seed ^ 0x811c9dc5
  for (const letter of key) result = Math.imul(result ^ (letter.codePointAt(0) ?? 0), 0x01000193)
  return result >>> 0
}

export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    const [value, next] = nextRandom(state)
    state = next
    return value
  }
}
