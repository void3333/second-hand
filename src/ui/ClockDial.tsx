import { phaseAt } from '../sim'
import { clockText, useAmbient } from '../store/ambient'

/**
 * The shop clock as an old valve gauge: a half-dial painted with the sky of the whole day
 * (dawn, sun, orange dusk, starry night) and a brass needle that sweeps through it.
 * The dial covers 24 hours from 05:00 (left) to 05:00 the next day (right).
 */
const START = 5 * 60
const CX = 60
const CY = 62
const R = 50
const BAND = 13

/** Point on the arc for a minute of the day (0 = left end … 1440 = right end). */
function at(minute: number, radius = R): { x: number; y: number } {
  const frac = (((minute - START) % 1440) + 1440) % 1440 / 1440
  const a = Math.PI * (1 - frac)
  return { x: CX + radius * Math.cos(a), y: CY - radius * Math.sin(a) }
}

/** SVG path of the band between two minutes. */
function arc(from: number, to: number, radius = R): string {
  const a = at(from, radius)
  const b = at(to === START + 1440 ? to - 0.01 : to, radius)
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
}

const h = (hours: number) => hours * 60

/** The sky painted on the band: [from, to, color]. */
const SKY: readonly (readonly [number, number, string])[] = [
  [h(5), h(6), '#4b3d6e'],
  [h(6), h(7), '#d9708a'],
  [h(7), h(8), '#f2a65e'],
  [h(8), h(11), '#8fc7e8'],
  [h(11), h(15), '#a9dcf5'],
  [h(15), h(17), '#8fc7e8'],
  [h(17), h(18), '#f2b057'],
  [h(18), h(19), '#e8743b'],
  [h(19), h(20), '#a8455a'],
  [h(20), h(22), '#2d3270'],
  [h(22), h(29), '#191c4a'],
]

const STARS: readonly (readonly [number, number])[] = [
  [h(20.6), 0], [h(21.4), 5], [h(22.3), -4], [h(23.2), 3], [h(24.1), -3], [h(25), 4], [h(26), -2], [h(27), 3], [h(28), -4],
]

export function ClockDial() {
  const minutes = useAmbient((s) => s.minutes)
  const speed = useAmbient((s) => s.speed)
  const frac = (((minutes - START) % 1440) + 1440) % 1440 / 1440
  const angle = -90 + frac * 180
  const phase = phaseAt(minutes)
  const sunrise = at(h(6.5), R)
  const sun = at(h(12.5), R)
  const dusk = at(h(18.3), R)
  const moon = at(h(22.8), R)

  return (
    <span className={`clockdial clockdial--${phase}${speed === 0 ? ' clockdial--paused' : ''}`} role="img" aria-label={`Relógio: ${clockText(minutes)}`}>
      <svg viewBox="0 0 120 70" width="120" height="70" aria-hidden="true">
        <defs>
          <radialGradient id="cd-face" cx="50%" cy="100%" r="90%">
            <stop offset="0%" stopColor="#f6edd2" />
            <stop offset="100%" stopColor="#d9c9a0" />
          </radialGradient>
          <linearGradient id="cd-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3d98a" />
            <stop offset="45%" stopColor="#a8792a" />
            <stop offset="70%" stopColor="#f0cd73" />
            <stop offset="100%" stopColor="#7d5618" />
          </linearGradient>
          <linearGradient id="cd-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="60%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* brass bezel and the cream face */}
        <path d={`M ${CX - R - 10} ${CY} A ${R + 10} ${R + 10} 0 0 1 ${CX + R + 10} ${CY} Z`} fill="url(#cd-brass)" stroke="#3b2a10" strokeWidth="1.5" />
        <path d={`M ${CX - R - 6} ${CY} A ${R + 6} ${R + 6} 0 0 1 ${CX + R + 6} ${CY} Z`} fill="url(#cd-face)" />
        {/* the sky band */}
        {SKY.map(([a, b, color]) => (
          <path key={a} d={arc(a, b)} stroke={color} strokeWidth={BAND} fill="none" />
        ))}
        {/* hour ticks every 3 h, small ones every hour */}
        {Array.from({ length: 25 }, (_, i) => {
          const m = START + i * 60
          const big = i % 3 === 1
          const p1 = at(m, R - BAND / 2 - 1)
          const p2 = at(m, R - BAND / 2 - (big ? 6 : 3))
          return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#4a3a20" strokeWidth={big ? 1.4 : 0.7} />
        })}
        {/* stars over the night */}
        {STARS.map(([m, off], i) => {
          const p = at(m, R + off * 0.6)
          return <path key={i} className="clockdial__star" style={{ animationDelay: `${i * 0.37}s` }} d={`M ${p.x} ${p.y - 1.8} L ${p.x + 0.6} ${p.y - 0.6} L ${p.x + 1.8} ${p.y} L ${p.x + 0.6} ${p.y + 0.6} L ${p.x} ${p.y + 1.8} L ${p.x - 0.6} ${p.y + 0.6} L ${p.x - 1.8} ${p.y} L ${p.x - 0.6} ${p.y - 0.6} Z`} fill="#fff4c2" />
        })}
        {/* dawn: a half sun on the horizon */}
        <path d={`M ${sunrise.x - 4.5} ${sunrise.y + 1.5} A 4.5 4.5 0 0 1 ${sunrise.x + 4.5} ${sunrise.y + 1.5} Z`} fill="#ffd27a" stroke="#c9542f" strokeWidth="0.8" />
        {/* day: the sun with rays */}
        <g className="clockdial__sun" style={{ transformOrigin: `${sun.x}px ${sun.y}px` }}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4
            return <line key={i} x1={sun.x + Math.cos(a) * 5} y1={sun.y + Math.sin(a) * 5} x2={sun.x + Math.cos(a) * 7.2} y2={sun.y + Math.sin(a) * 7.2} stroke="#f0a020" strokeWidth="1.1" />
          })}
          <circle cx={sun.x} cy={sun.y} r="3.8" fill="#ffd84a" stroke="#e08a10" strokeWidth="0.8" />
        </g>
        {/* dusk: a big orange sun */}
        <circle cx={dusk.x} cy={dusk.y} r="4.6" fill="#ff8a3a" stroke="#b8401a" strokeWidth="0.8" />
        {/* night: crescent moon */}
        <path d={`M ${moon.x + 1} ${moon.y - 4.2} A 4.2 4.2 0 1 0 ${moon.x + 1} ${moon.y + 4.2} A 3.2 3.2 0 1 1 ${moon.x + 1} ${moon.y - 4.2} Z`} fill="#f4efd0" />
        {/* the needle */}
        <g className="clockdial__needle" style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <path d={`M ${CX - 1.6} ${CY} L ${CX} ${CY - R + 4} L ${CX + 1.6} ${CY} Z`} fill="#8a1f14" stroke="#3b0f08" strokeWidth="0.5" />
        </g>
        <circle cx={CX} cy={CY} r="4.2" fill="url(#cd-brass)" stroke="#3b2a10" strokeWidth="1" />
        {/* glass glare */}
        <path d={`M ${CX - R - 4} ${CY - 2} A ${R + 4} ${R + 4} 0 0 1 ${CX + R * 0.2} ${CY - R - 2} L ${CX + R * 0.1} ${CY - R + 8} A ${R - 8} ${R - 8} 0 0 0 ${CX - R + 6} ${CY - 2} Z`} fill="url(#cd-glass)" pointerEvents="none" />
      </svg>
      <b className="clockdial__time">{clockText(minutes)}</b>
    </span>
  )
}
