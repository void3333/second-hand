import { useEffect, useState } from 'react'
import { onGameEvent } from '../store/events'
import { dateOf } from '../sim'

/** A short "new day" card: the shop opens with a little ceremony instead of numbers just changing. */
export function DayBanner() {
  const [day, setDay] = useState<number | null>(null)
  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type !== 'newDay') return
        setDay(e.day)
        window.setTimeout(() => setDay((d) => (d === e.day ? null : d)), 1700)
      }),
    [],
  )
  if (day === null) return null
  return (
    <div className="daybanner" aria-live="polite">
      <div className="daybanner__card">
        <span className="daybanner__sun" aria-hidden="true" />
        <b>{dateOf(day)}</b>
        <span>A loja abriu. Bom dia!</span>
      </div>
    </div>
  )
}
