import { useEffect, useState } from 'react'
import { WEATHER_LABEL, weatherOf } from '../sim'
import { play } from '../audio/engine'
import { onGameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { WEEKDAY_FULL, longDate, moodLine } from '../store/moods'
import { weekdayOf } from '../story/lives'

const WEATHER_ICON = { clear: '☀', cloudy: '☁', rain: '☂' } as const
const NIGHT_MS = 1500
const MORNING_MS = 3600

/**
 * The turn of the day, Stardew-style: closing the shop, night falls over the screen
 * (moon, crickets) and fades into the day's recap; after the recap a morning card brings the
 * date, the weather and a line from the street. Click/tap skips. No input is blocked after.
 */
export function DayTransition() {
  const [night, setNight] = useState(0)
  const [morning, setMorning] = useState<number | null>(null)

  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type === 'shop' && !e.open) {
          setNight((n) => n + 1)
          play('night')
        }
        if (e.type === 'newDay') {
          setMorning(e.day)
          play('day')
        }
      }),
    [],
  )

  useEffect(() => {
    if (!night) return
    const t = window.setTimeout(() => setNight(0), NIGHT_MS)
    return () => clearTimeout(t)
  }, [night])

  useEffect(() => {
    if (morning === null) return
    const t = window.setTimeout(() => setMorning(null), MORNING_MS)
    return () => clearTimeout(t)
  }, [morning])

  return (
    <>
      {night > 0 && (
        <div key={night} className="daytr daytr--night" onClick={() => setNight(0)} aria-hidden="true">
          <span className="daytr__moon" />
          <p className="daytr__bye">A porta de enrolar desce. Boa noite.</p>
        </div>
      )}
      {morning !== null && <Morning day={morning} onDone={() => setMorning(null)} />}
    </>
  )
}

function Morning({ day, onDone }: { readonly day: number; readonly onDone: () => void }) {
  const buyers = useGameStore((s) => s.buyers.length)
  const sellers = useGameStore((s) => s.sellers.length)
  const weather = weatherOf(day)
  const wd = weekdayOf(day)
  return (
    <div className={`daytr daytr--morning wx--${weather}`} onClick={onDone} role="status" aria-live="polite">
      <div className="daytr__card">
        <span className="daytr__wx" aria-hidden="true">
          {WEATHER_ICON[weather]}
        </span>
        <small>{WEEKDAY_FULL[wd]}</small>
        <b>{longDate(day)}</b>
        <span className="daytr__weather">{WEATHER_LABEL[weather]}</span>
        <p className="daytr__mood">{moodLine(day, weather, wd)}</p>
        <span className="daytr__plan">
          {sellers} vendedor{sellers === 1 ? '' : 'es'} na fila · {buyers} cliente{buyers === 1 ? '' : 's'} deve{buyers === 1 ? '' : 'm'} passar hoje
        </span>
      </div>
    </div>
  )
}
