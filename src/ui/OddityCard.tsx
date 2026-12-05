import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import type { OddOutcome } from '../sim'

/** Chips with what changed: money, reputation, police, items. */
function Deltas({ o }: { readonly o: OddOutcome }) {
  const chips: { readonly text: string; readonly tone: 'good' | 'bad' }[] = []
  if (o.money) chips.push({ text: `${o.money > 0 ? '+' : '−'}${formatMoney(Math.abs(o.money))}`, tone: o.money > 0 ? 'good' : 'bad' })
  if (o.rep) chips.push({ text: `${o.rep > 0 ? '+' : '−'}${Math.abs(o.rep)} reputação`, tone: o.rep > 0 ? 'good' : 'bad' })
  if (o.heat) chips.push({ text: `+${o.heat} polícia`, tone: 'bad' })
  if (o.item) chips.push({ text: '+1 item de graça', tone: 'good' })
  if (o.loseItem) chips.push({ text: '−1 item da prateleira', tone: 'bad' })
  if (chips.length === 0) return <p className="oddity__none">Nada mudou. Só ficou a história.</p>
  return (
    <p className="oddity__deltas">
      {chips.map((c) => (
        <span key={c.text} className={`oddity__chip oddity__chip--${c.tone}`}>{c.text}</span>
      ))}
    </p>
  )
}

/**
 * A bizarre happening, in a tabloid-style card over the shop: pick with a click or keys 1-3.
 * With a countdown, the last choice happens on its own when time runs out. The clock and the
 * customers wait while it is open.
 */
export function OddityCard() {
  const oddity = useGameStore((s) => s.oddity)
  const choose = useGameStore((s) => s.chooseOddity)
  const close = useGameStore((s) => s.closeOddity)
  const [left, setLeft] = useState(1)
  const started = useRef(0)
  const id = oddity?.event.id
  const seconds = oddity?.event.seconds
  const resolved = Boolean(oddity?.result)

  // Countdown (real seconds): a bar that drains; at zero the last choice happens.
  useEffect(() => {
    if (!id || !seconds || resolved) return
    started.current = performance.now()
    const timer = window.setInterval(() => {
      const k = 1 - (performance.now() - started.current) / (seconds * 1000)
      setLeft(Math.max(0, k))
      if (k <= 0) {
        clearInterval(timer)
        const st = useGameStore.getState()
        if (st.oddity && !st.oddity.result) st.chooseOddity(st.oddity.event.choices.length - 1)
      }
    }, 100)
    return () => {
      clearInterval(timer)
      setLeft(1)
    }
  }, [id, seconds, resolved])

  useEffect(() => {
    if (!id) return
    const onKey = (e: KeyboardEvent) => {
      const st = useGameStore.getState()
      if (!st.oddity) return
      if (st.oddity.result) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault()
          st.closeOddity()
        }
        return
      }
      const n = Number(e.key)
      if (n >= 1 && n <= st.oddity.event.choices.length) {
        e.preventDefault()
        st.chooseOddity(n - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])

  if (!oddity) return null
  const { event, result } = oddity
  const urgent = seconds && !result && left < 0.3
  return (
    <div className="oddity" role="dialog" aria-modal="true" aria-label={event.title}>
      <article className={`oddity__card${result ? ' oddity__card--done' : ''}${urgent ? ' oddity__card--urgent' : ''}`}>
        <header className="oddity__head">
          <span className="oddity__kicker">ACONTECEU NA LOJA</span>
          <span className="oddity__icon" aria-hidden="true">{event.icon}</span>
          <h2 className="oddity__title">{event.title}</h2>
        </header>
        <p className="oddity__text">{event.text}</p>
        {seconds && !result && (
          <div className="oddity__timer" role="timer" aria-label="Tempo para decidir">
            <i style={{ width: `${left * 100}%` }} />
            <span>{Math.ceil(left * seconds)} s</span>
          </div>
        )}
        {!result ? (
          <ol className="oddity__choices">
            {event.choices.map((c, i) => (
              <li key={c.label}>
                <button type="button" className={`btn${i === 0 ? ' btn--primary' : ''}`} onClick={() => choose(i)}>
                  <b>{i + 1}</b> {c.label}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <div className="oddity__result">
            <p className="oddity__outcome">{result.text}</p>
            <Deltas o={result} />
            <button type="button" className="btn btn--primary" onClick={close} autoFocus>
              Continuar
            </button>
          </div>
        )}
      </article>
    </div>
  )
}
