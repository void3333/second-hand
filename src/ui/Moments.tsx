import { useEffect, useRef, useState } from 'react'
import { duck, play } from '../audio'
import { onGameEvent } from '../store/events'
import type { GameEvent } from '../store/events'

/** Sale streak tiers: the name the meter shouts at each step. */
const TIERS: readonly (readonly [number, string])[] = [
  [8, 'Lenda do balcão!'],
  [5, 'Pegando fogo!'],
  [3, 'Embalado!'],
  [2, 'Engrenando'],
]

/** What breaks a streak: someone left unhappy, a haggle that blew up, a lost tension event, a new day. */
function breaks(e: GameEvent): boolean {
  return e.type === 'buyerLeft' || (e.type === 'haggle' && e.outcome === 'walked') || (e.type === 'tension' && e.phase === 'end' && e.ok === false) || e.type === 'newDay'
}

/**
 * The sale streak meter: every sale in a row adds a flame; a lost customer puts it out (with a
 * hiss). Shouts a name at 2, 3, 5 and 8.
 */
export function StreakMeter() {
  const [streak, setStreak] = useState(0)
  const [pop, setPop] = useState(0)
  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type === 'sale') {
          setStreak(e.streak)
          setPop((p) => p + 1)
        } else if (breaks(e)) {
          setStreak((s) => {
            if (s >= 3 && e.type !== 'newDay') play('scrap')
            return 0
          })
        }
      }),
    [],
  )
  if (streak < 2) return null
  const tier = TIERS.find(([n]) => streak >= n)?.[1] ?? ''
  return (
    <span key={pop} className={`streak streak--${streak >= 8 ? 'legend' : streak >= 5 ? 'fire' : streak >= 3 ? 'hot' : 'warm'}`} data-tip="Vendas seguidas: um cliente perdido apaga o fogo">
      🔥 ×{streak} <b>{tier}</b>
    </span>
  )
}

/** A sale worth a moment: big profit or a rare-and-up piece. */
function isBig(e: GameEvent): boolean {
  return e.type === 'sale' && (e.profit >= 150 || e.rarity === 'epic' || e.rarity === 'legendary')
}

/** Something that should hurt. */
function isLoss(e: GameEvent): boolean {
  switch (e.type) {
    case 'buyerLeft': return true
    case 'sale': return e.profit < 0
    case 'tension': return e.phase === 'end' && e.ok === false
    case 'oddityResult': return e.lost || e.tone === 'bad'
    case 'seized': return true
    case 'mail': return e.late > 0
    case 'night': return !e.good
    default: return false
  }
}

/**
 * Feel layer for the big moments: a big sale slows time for a breath (the edges darken, the
 * music ducks, then it lands); a loss thumps and a soft red closes in at the edges while the
 * music sags. Never a strong flash (project rule); reduced motion keeps only the colour.
 */
export function MomentFx() {
  const [moment, setMoment] = useState<{ readonly kind: 'big' | 'loss'; readonly n: number } | null>(null)
  const n = useRef(0)
  const last = useRef(0)
  useEffect(
    () =>
      onGameEvent((e) => {
        const kind = isBig(e) ? 'big' : isLoss(e) ? 'loss' : null
        if (!kind) return
        const now = Date.now()
        // One moment at a time: a loss right after another stays a sound, not a second wave.
        if (now - last.current < 900) return
        last.current = now
        const id = ++n.current
        setMoment({ kind, n: id })
        if (kind === 'big') {
          duck(900)
          play('slowmo')
        } else {
          duck(1500)
          window.setTimeout(() => play('ouch'), 60)
        }
        window.setTimeout(() => setMoment((m) => (m?.n === id ? null : m)), kind === 'big' ? 1500 : 1100)
      }),
    [],
  )
  if (!moment) return null
  return <div key={moment.n} className={`moment moment--${moment.kind}`} aria-hidden="true" />
}
