/**
 * The shape of a day: each part has its own crowd, tension and mood. Pure data + helpers;
 * the store/audio/ui read it (customer arrivals, music, ambience, the phase banner).
 *
 *  manhã        08:00–11:30  calm: coffee, the radio, few customers, time to arrange the shelf
 *  almoço       11:30–14:00  rush: everybody on lunch break walks in at once
 *  tarde        14:00–17:00  lazy afternoon: the sun on the counter, stragglers
 *  fim de tarde 17:00–19:00  second rush: people leaving work, the light turns orange
 *  noite        19:00–00:00  the shop closes; quiet, crickets, last chats
 *  madrugada    00:00–08:00  the extra hour of the night (scavenging, the bench, the radio)
 */

export type DayPhase = 'manha' | 'almoco' | 'tarde' | 'fimTarde' | 'noite' | 'madrugada'

export interface PhaseInfo {
  readonly id: DayPhase
  readonly name: string
  /** Start minute (inclusive). */
  readonly from: number
  /** End minute (exclusive). */
  readonly to: number
  /** Customers per minute, relative (1 = average). */
  readonly crowd: number
  /** 0 calm … 1 frantic: drives music, ambience and the banner. */
  readonly tension: number
  /** One line for the banner when the phase starts. */
  readonly line: string
}

export const DAY_PHASES: readonly PhaseInfo[] = [
  { id: 'manha', name: 'Manhã', from: 8 * 60, to: 11 * 60 + 30, crowd: 0.55, tension: 0.1, line: 'Café passado, rádio baixinho. Hora de arrumar a vitrine.' },
  { id: 'almoco', name: 'Hora do almoço', from: 11 * 60 + 30, to: 14 * 60, crowd: 1.9, tension: 0.65, line: 'A rua encheu. Todo mundo no intervalo quer ver a loja!' },
  { id: 'tarde', name: 'Tarde', from: 14 * 60, to: 17 * 60, crowd: 0.75, tension: 0.2, line: 'Sol no balcão, a rua cochila. Bom para inspecionar e consertar.' },
  { id: 'fimTarde', name: 'Fim de tarde', from: 17 * 60, to: 19 * 60, crowd: 1.7, tension: 0.7, line: 'Saída do trabalho: última leva do dia. Vitrine cheia, olho aberto!' },
  { id: 'noite', name: 'Noite', from: 19 * 60, to: 24 * 60, crowd: 0, tension: 0.15, line: 'Porta meio baixada. Grilos lá fora e as últimas conversas.' },
  { id: 'madrugada', name: 'Madrugada', from: 0, to: 8 * 60, crowd: 0, tension: 0.35, line: 'O bairro dorme. É agora que as coisas estranhas acontecem.' },
]

const BY_ID = Object.fromEntries(DAY_PHASES.map((p) => [p.id, p])) as Readonly<Record<DayPhase, PhaseInfo>>

export function phaseInfo(id: DayPhase): PhaseInfo {
  return BY_ID[id]
}

/** The part of the day at a clock minute (0..1439; values past midnight wrap). */
export function phaseAt(minute: number): DayPhase {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440
  for (const p of DAY_PHASES) if (m >= p.from && m < p.to) return p.id
  return 'madrugada'
}

/** True in the two rushes. */
export function isRush(phase: DayPhase): boolean {
  return phase === 'almoco' || phase === 'fimTarde'
}

/**
 * Minute at a fraction (0..1) of the day's customers, following the crowd curve between
 * `from` and `to`: equal steps in `u` land more often in the rushes.
 */
export function crowdMinute(u: number, from: number, to: number): number {
  const parts = DAY_PHASES.filter((p) => p.crowd > 0 && p.to > from && p.from < to).map((p) => {
    const a = Math.max(p.from, from)
    const b = Math.min(p.to, to)
    return { a, b, weight: (b - a) * p.crowd }
  })
  const total = parts.reduce((s, p) => s + p.weight, 0)
  if (total <= 0) return from + (to - from) * u
  let target = Math.max(0, Math.min(1, u)) * total
  for (const p of parts) {
    if (target <= p.weight) return p.a + (target / p.weight) * (p.b - p.a)
    target -= p.weight
  }
  return to
}
