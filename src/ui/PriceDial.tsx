import type { ReactNode } from 'react'
import type { Mood } from '../sim'
import { play } from '../audio/engine'
import { formatMoney } from './format'

export interface Preset {
  readonly label: string
  readonly value: number
}

/** An offer already tried and how it was received (drawn as a mark on the bar). */
export interface Mark {
  readonly value: number
  readonly mood: Mood
}

interface Props {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly onChange: (value: number) => void
  /** Optional quick picks (used when selling: Barato / Tabela / ...). */
  readonly presets?: readonly Preset[]
  /** Current reading of the other side. Only shown live when `reveal` is true. */
  readonly mood: Mood
  readonly lines: Readonly<Record<Mood, string>>
  /** Live mood while dragging: a perk (Pechincha "Olhar atento"). Without it you learn only by offering. */
  readonly reveal: boolean
  /** What the other side said to the last offer (shown while the reading is hidden). */
  readonly lastMood?: Mood
  readonly marks?: readonly Mark[]
  /** Values below this are the "insult" zone (drawn in red on the track). */
  readonly dangerBelow?: number
  readonly label: string
  readonly minLabel: string
  readonly maxLabel: string
  /** Shown beside the speech bubble (the face that reacts). */
  readonly lead?: ReactNode
  /** Bubble text before any offer (the person's own line). */
  readonly idle?: string
  /** A line above the bubble (who is talking), beside the face: costs no extra row. */
  readonly heading?: ReactNode
}

const LEVEL: Record<Mood, number> = { insulted: 0, cold: 1, warm: 2, hot: 3 }
const MARK_GLYPH: Record<Mood, string> = { insulted: '✕', cold: '✕', warm: '◐', hot: '✓' }

/**
 * Offer bar (KCD-style): drag to set your offer, then confirm it. The reaction comes after you
 * offer; only a skilled haggler reads it live. Past offers stay on the bar as marks.
 */
export function PriceDial({ value, min, max, onChange, presets, mood, lines, reveal, lastMood, marks = [], dangerBelow, label, minLabel, maxLabel, lead, idle, heading }: Props) {
  const span = Math.max(1, max - min)
  const pos = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100))
  const danger = dangerBelow === undefined ? 0 : pos(dangerBelow)
  const shown: Mood | null = reveal ? mood : (lastMood ?? null)
  const text = shown ? lines[shown] : (idle ?? 'Quanto você oferece?')
  /** The tick climbs in pitch with the price: you hear how far you are pushing. */
  const tick = (v: number) => play('tick', Math.round((pos(v) / 100) * 12))
  const step = (d: number) => {
    const next = Math.max(min, Math.min(max, value + d))
    tick(next)
    onChange(next)
  }
  return (
    <div className="dial">
      <div className="dial__top">
        {lead}
        <div className="dial__say">
        {heading}
        <p
          className={`dial__bubble dial__bubble--${shown ?? 'idle'}`}
          role="status"
          aria-live="polite"
          title={reveal ? undefined : 'Humor escondido: faça uma oferta para ver a reação (a perícia Pechincha nível 2 mostra ao vivo).'}
        >
          {text}
        </p>
        </div>
      </div>
      <div className="dial__priceRow">
        <button type="button" className="btn btn--small dial__step" onClick={() => step(-1)} aria-label="Menos 1 real">
          −
        </button>
        <div className="dial__price" aria-hidden="true">
          {formatMoney(value)}
        </div>
        <button type="button" className="btn btn--small dial__step" onClick={() => step(1)} aria-label="Mais 1 real">
          +
        </button>
      </div>
      <div className="dial__track">
        <input
          className="dial__range"
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-label={label}
          style={{ ['--danger' as string]: `${danger}%` }}
          onChange={(e) => {
            tick(Number(e.target.value))
            onChange(Number(e.target.value))
          }}
        />
        <div className="dial__marks" aria-hidden="true">
          {marks.map((m, i) => (
            <span key={`${m.value}-${i}`} className={`dial__mark dial__mark--${m.mood}`} style={{ left: `${pos(m.value)}%` }} title={`Você ofereceu ${formatMoney(m.value)}`}>
              {MARK_GLYPH[m.mood]}
            </span>
          ))}
        </div>
      </div>
      <div className="dial__scale">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
      {presets && presets.length > 0 && (
        <div className="dial__presets">
          {presets.map((p) => (
            <button key={p.label} type="button" className="btn btn--small" onClick={() => onChange(Math.max(min, Math.min(max, p.value)))}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {reveal ? (
        <div className={`dial__mood dial__mood--${mood}`} title="Leitura de humor: é um palpite e pode errar.">
          <span className="dial__segs" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={i <= LEVEL[mood] ? 'on' : ''} />
            ))}
          </span>
          <span className="small">leitura de humor (pode errar)</span>
        </div>
      ) : null}
    </div>
  )
}
