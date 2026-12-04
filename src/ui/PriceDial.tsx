import type { ReactNode } from 'react'
import type { Mood } from '../sim'
import { play } from '../audio/engine'
import { formatMoney } from './format'

export interface Preset {
  readonly label: string
  readonly value: number
}

interface Props {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly onChange: (value: number) => void
  readonly presets: readonly Preset[]
  readonly mood: Mood
  readonly lines: Readonly<Record<Mood, string>>
  /** Values below this are the "insult" zone (drawn in red on the track). */
  readonly dangerBelow?: number
  readonly label: string
  /** Shown beside the speech bubble (the face that reacts). */
  readonly lead?: ReactNode
}

const LEVEL: Record<Mood, number> = { insulted: 0, cold: 1, warm: 2, hot: 3 }

/** Price slider with presets and a mood reading. The reading is a hint and can be wrong. */
export function PriceDial({ value, min, max, onChange, presets, mood, lines, dangerBelow, label, lead }: Props) {
  const span = Math.max(1, max - min)
  const danger = dangerBelow === undefined ? 0 : Math.max(0, Math.min(100, ((dangerBelow - min) / span) * 100))
  return (
    <div className="dial">
      <div className="dial__top">
        {lead}
        <p className={`dial__bubble dial__bubble--${mood}`} role="status" aria-live="polite">
          {lines[mood]}
        </p>
      </div>
      <div className="dial__price" aria-hidden="true">
        {formatMoney(value)}
      </div>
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
          play('tick')
          onChange(Number(e.target.value))
        }}
      />
      <div className="dial__scale">
        <span>{formatMoney(min)}</span>
        <span>{formatMoney(max)}</span>
      </div>
      <div className="dial__presets">
        {presets.map((p) => (
          <button key={p.label} type="button" className="btn btn--small" onClick={() => onChange(Math.max(min, Math.min(max, p.value)))}>
            {p.label}
          </button>
        ))}
      </div>
      <div className={`dial__mood dial__mood--${mood}`} title="Leitura de humor: é um palpite e pode errar.">
        <span className="dial__segs" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={i <= LEVEL[mood] ? 'on' : ''} />
          ))}
        </span>
        <span className="small">palpite do humor (pode errar)</span>
      </div>
    </div>
  )
}
