import { useEffect, useRef } from 'react'
import { play } from '../audio'
import { waitLeft } from '../sim'
import type { Buyer } from '../sim'
import { useAmbient } from '../store/ambient'
import { buyerResident } from '../store/residents'

/** Patience left as a word, for screen readers and the tip. */
function patienceWord(left: number): string {
  return left > 0.6 ? 'tranquilo' : left > 0.3 ? 'olhando o relógio' : left > 0.12 ? 'impaciente' : 'indo embora'
}

/**
 * The customer's patience: a bar that drains while you take your time. Below a quarter it
 * turns red, pulses and ticks, louder as it empties.
 */
export function PatienceBar({ buyer }: { readonly buyer: Buyer }) {
  const minutes = useAmbient((s) => s.minutes)
  const left = waitLeft(buyer, minutes)
  const lastTick = useRef(0)
  useEffect(() => {
    if (left <= 0 || left > 0.25) return
    const now = performance.now()
    // Faster ticks as time runs out (every 1.2 s down to every 0.4 s).
    const gap = 400 + left * 3200
    if (now - lastTick.current < gap) return
    lastTick.current = now
    play('tick', -5 + Math.round((0.25 - left) * 40))
  }, [left])
  const tone = left > 0.5 ? 'ok' : left > 0.25 ? 'warn' : 'bad'
  return (
    <div className={`patience patience--${tone}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(left * 100)} aria-label={`Paciência: ${patienceWord(left)}`}>
      <span className="patience__fill" style={{ width: `${left * 100}%` }} />
      <span className="patience__label">{patienceWord(left)}</span>
    </div>
  )
}

/** Every customer in the shop at a glance: a mini bar each; click to jump to them. */
export function WaitStrip({ buyers, current, onPick }: { readonly buyers: readonly Buyer[]; readonly current: number; readonly onPick: (index: number) => void }) {
  const minutes = useAmbient((s) => s.minutes)
  if (buyers.length < 2) return null
  return (
    <div className="waitstrip" aria-label="Clientes esperando">
      {buyers.map((b, i) => {
        const left = waitLeft(b, minutes)
        const tone = left > 0.5 ? 'ok' : left > 0.25 ? 'warn' : 'bad'
        const name = buyerResident(b.type, b.id)?.name ?? `Cliente ${i + 1}`
        return (
          <button key={b.id} type="button" className={`waitstrip__who waitstrip__who--${tone}${i === current ? ' waitstrip__who--on' : ''}`} onClick={() => onPick(i)} data-tip={`${name}: ${patienceWord(left)}`} data-nosfx>
            <span className="waitstrip__n">{i + 1}</span>
            <span className="waitstrip__bar"><i style={{ width: `${left * 100}%` }} /></span>
          </button>
        )
      })}
    </div>
  )
}
