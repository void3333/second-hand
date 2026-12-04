import { tintAt, useAmbient } from '../store/ambient'
import { useSettings } from '../store/settings'

/** Light over the scene according to the hour. Lives inside the backdrop, behind the interface. */
export function DayLight() {
  const minutes = useAmbient((s) => s.minutes)
  return <div className="daylight" style={{ backgroundColor: tintAt(minutes) }} />
}

/** Rain streaks over everything (very light, no clicks). Skipped on the low tier. */
export function Rain() {
  const tier = useSettings((s) => s.tier)
  if (tier === 'low') return <div className="rain rain--still" aria-hidden="true" />
  return (
    <div className="rain" aria-hidden="true">
      <i className="rain__a" />
      <i className="rain__b" />
    </div>
  )
}
