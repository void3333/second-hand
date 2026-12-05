import { useEffect, useRef, useState } from 'react'
import { isRush, phaseAt, phaseInfo } from '../sim'
import type { DayPhase } from '../sim'
import { clockText, useAmbient } from '../store/ambient'

const ICON: Readonly<Record<DayPhase, string>> = {
  manha: '☕',
  almoco: '⚡',
  tarde: '☀',
  fimTarde: '⚡',
  noite: '☾',
  madrugada: '✶',
}

/**
 * A strip that slides in when the part of the day changes: name, hour and one line of mood.
 * Rushes come in loud (amber, shaking a little); the calm parts drift in softly.
 */
export function PhaseBanner() {
  const [shown, setShown] = useState<{ readonly phase: DayPhase; readonly at: string; readonly n: number } | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    let last = phaseAt(useAmbient.getState().minutes)
    const unsub = useAmbient.subscribe(({ minutes }) => {
      const phase = phaseAt(minutes)
      if (phase === last) return
      last = phase
      // The morning comes with the "new day" card; no second banner on top of it.
      if (phase === 'manha') return
      const n = Date.now()
      setShown({ phase, at: clockText(minutes), n })
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setShown((s) => (s?.n === n ? null : s)), isRush(phase) ? 3600 : 3000)
    })
    return () => {
      unsub()
      clearTimeout(timer.current)
    }
  }, [])

  if (!shown) return null
  const info = phaseInfo(shown.phase)
  return (
    <div className={`phasebanner phasebanner--${shown.phase}${isRush(shown.phase) ? ' phasebanner--rush' : ''}`} role="status" aria-live="polite">
      <span className="phasebanner__icon" aria-hidden="true">{ICON[shown.phase]}</span>
      <div className="phasebanner__text">
        <b>{info.name}</b>
        <span className="phasebanner__at">{shown.at}</span>
        <p>{info.line}</p>
      </div>
    </div>
  )
}

/** Small chip next to the clock: which part of the day it is. */
export function PhaseChip() {
  const phase = useAmbient((s) => phaseAt(s.minutes))
  return (
    <span className={`phasechip phasechip--${phase}${isRush(phase) ? ' phasechip--rush' : ''}`}>
      {ICON[phase]} {phaseInfo(phase).name}
    </span>
  )
}
