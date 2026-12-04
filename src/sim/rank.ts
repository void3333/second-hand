import type { GameState } from './types'

export interface Rank {
  readonly name: string
  /** Points needed to reach it. */
  readonly from: number
}

export const RANKS: readonly Rank[] = [
  { name: 'Aprendiz de garagem', from: 0 },
  { name: 'Garimpeiro', from: 40 },
  { name: 'Comerciante', from: 110 },
  { name: 'Negociante', from: 220 },
  { name: 'Mestre do balcão', from: 380 },
]

/** Career points: sales, profit, goals and good name all count; losses never subtract. */
export function rankPoints(state: GameState): number {
  const s = state.stats
  return Math.round(s.sold * 2 + Math.max(0, s.profit) / 12 + state.goalsDone.length * 12 + s.ordersDone * 6 + state.reputation / 5)
}

export function rankIndex(state: GameState): number {
  const pts = rankPoints(state)
  let idx = 0
  RANKS.forEach((r, i) => {
    if (pts >= r.from) idx = i
  })
  return idx
}

/** Current rank and progress (0..1) toward the next one (1 at the top). */
export function rankProgress(state: GameState): { rank: Rank; index: number; next: Rank | null; progress: number } {
  const index = rankIndex(state)
  const rank = RANKS[index] ?? RANKS[0]!
  const next = RANKS[index + 1] ?? null
  const pts = rankPoints(state)
  const progress = next ? Math.min(1, (pts - rank.from) / (next.from - rank.from)) : 1
  return { rank, index, next, progress }
}
