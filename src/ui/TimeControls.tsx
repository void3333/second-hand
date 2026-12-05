import { useEffect } from 'react'
import { SPEEDS, useAmbient } from '../store/ambient'
import type { Speed } from '../store/ambient'
import { useGameStore } from '../store/gameStore'

const LABEL: Readonly<Record<Speed, { readonly icon: string; readonly name: string }>> = {
  0: { icon: '⏸', name: 'Pausa' },
  1: { icon: '▶', name: 'Normal' },
  2: { icon: '▶▶', name: 'Rápido (2×)' },
  4: { icon: '▶▶▶', name: 'Muito rápido (4×)' },
}

/** True when typing in a field or a story scene is on (keys belong to them then). */
function keysBusy(e: KeyboardEvent): boolean {
  const t = e.target instanceof HTMLElement ? e.target : null
  if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return true
  return Boolean(useGameStore.getState().dialog)
}

/**
 * Four clock speeds: pause, normal, 2× and 4×. Keys: P pauses/resumes (back to the last
 * speed), 1-4 pick a speed. Paused, the clock, the customers' patience and the rushes stop;
 * the shelf can still be arranged.
 */
export function TimeControls() {
  const speed = useAmbient((s) => s.speed)
  const setSpeed = useAmbient((s) => s.setSpeed)
  const skipping = useAmbient((s) => s.skipping)

  useEffect(() => {
    let resumeTo: Speed = 1
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || keysBusy(e)) return
      const { speed: now, setSpeed: set } = useAmbient.getState()
      if (e.key === 'p' || e.key === 'P') {
        if (now === 0) set(resumeTo)
        else {
          resumeTo = now
          set(0)
        }
        e.preventDefault()
        return
      }
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (i >= 0) {
        if (now !== 0) resumeTo = now
        set(SPEEDS[i]!)
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <span className={`timectl${speed === 0 ? ' timectl--paused' : ''}`} role="radiogroup" aria-label="Velocidade do tempo">
      {SPEEDS.map((s, i) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={speed === s}
          className={`timectl__btn${speed === s ? ' timectl__btn--on' : ''}${skipping && s === 4 ? ' timectl__btn--auto' : ''}`}
          onClick={() => setSpeed(s)}
          data-tip={skipping && s === 4 ? 'Rua calma: ninguém na loja, o tempo corre sozinho até alguém entrar' : `${LABEL[s].name} · tecla ${i + 1}${s === 0 ? ' ou P' : ''}`}
        >
          {LABEL[s].icon}
        </button>
      ))}
    </span>
  )
}

/** Shown while the clock races through a quiet stretch. */
export function SkipTag() {
  const skipping = useAmbient((s) => s.skipping)
  if (!skipping) return null
  return <span className="skiptag" data-tip="Ninguém na loja: o tempo corre 4× até alguém entrar">⏩ rua calma</span>
}

/** A quiet "paused" tag over the scene while the clock is stopped. */
export function PausedTag() {
  const paused = useAmbient((s) => s.speed === 0)
  if (!paused) return null
  return (
    <div className="pausedtag" role="status">
      ⏸ PAUSADO <span>P ou ▶ para continuar · dá para arrumar a prateleira</span>
    </div>
  )
}
