/**
 * End-of-day grade: three named stars, each earned on its own, so the player always knows
 * what to do better tomorrow. Bargains bought today count as profit-to-be, so a day of good
 * buying (like day 1, before any customer shows up) can shine too.
 */
export type DayStarId = 'deal' | 'busy' | 'tidy'

export interface DayStar {
  readonly id: DayStarId
  readonly label: string
  readonly ok: boolean
  /** What counted, in plain words ("lucro + achados R$ 64 de R$ 40"). */
  readonly detail: string
}

export interface DayInput {
  readonly sold: number
  readonly bought: number
  /** Realized profit from today's sales. */
  readonly profit: number
  /** Table value minus price paid, summed over today's purchases (only the positive part). */
  readonly bargains: number
  /** Shelf arrangement score 0-100 (sim/synergy shelfScore). */
  readonly shelfScore: number
  /** Units in the window row. */
  readonly windowItems: number
}

export const DAY_GOALS = {
  /** Profit + bargains to earn the deal star. */
  deal: 40,
  /** Deals (sales + purchases) to earn the busy star. */
  busy: 2,
  /** Shelf score + window bonus to earn the tidy star. */
  tidy: 25,
  /** Each unit in the window adds this to the tidy score (up to 3 units). */
  windowBonus: 8,
} as const

export function tidyScore(shelfScore: number, windowItems: number): number {
  return shelfScore + DAY_GOALS.windowBonus * Math.min(3, Math.max(0, windowItems))
}

export function gradeDay(d: DayInput): { readonly stars: 0 | 1 | 2 | 3; readonly checks: readonly DayStar[] } {
  const value = d.profit + Math.max(0, d.bargains)
  const deals = d.sold + d.bought
  const tidy = tidyScore(d.shelfScore, d.windowItems)
  const checks: DayStar[] = [
    { id: 'deal', label: 'Bom negócio', ok: value >= DAY_GOALS.deal, detail: `lucro + achados R$ ${value} de R$ ${DAY_GOALS.deal}` },
    { id: 'busy', label: 'Balcão movimentado', ok: deals >= DAY_GOALS.busy, detail: `${deals} de ${DAY_GOALS.busy} negócios` },
    { id: 'tidy', label: 'Prateleira caprichada', ok: tidy >= DAY_GOALS.tidy, detail: `capricho ${tidy} de ${DAY_GOALS.tidy}` },
  ]
  return { stars: checks.filter((c) => c.ok).length as 0 | 1 | 2 | 3, checks }
}
