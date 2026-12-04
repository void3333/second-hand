import { create } from 'zustand'
import { onGameEvent } from './events'

/** The shop opens at 08:00; the clock runs on its own so the day feels like it passes. */
export const OPEN_MINUTE = 8 * 60
export const NIGHT_MINUTE = 19 * 60
const LAST_MINUTE = 23 * 60 + 30
/** Game minutes per real second: 08:00 to night in about 8 minutes. */
const MINUTES_PER_SECOND = 1.5

export function clockText(minutes: number): string {
  const m = Math.floor(minutes)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

type Key = readonly [minute: number, r: number, g: number, b: number, a: number]

/** Light over the scene through the day: warm dawn, clear midday, orange sunset, blue night. */
const TINT: readonly Key[] = [
  [8 * 60, 255, 205, 150, 0.16],
  [10 * 60, 255, 240, 220, 0.02],
  [15 * 60, 255, 245, 230, 0],
  [17 * 60 + 30, 255, 160, 80, 0.16],
  [19 * 60, 255, 120, 70, 0.22],
  [20 * 60 + 30, 24, 34, 84, 0.4],
  [23 * 60 + 30, 16, 24, 70, 0.5],
]

/** rgba() color of the day-light overlay at a given minute (interpolated, never abrupt). */
export function tintAt(minutes: number): string {
  const first = TINT[0]!
  const last = TINT[TINT.length - 1]!
  if (minutes <= first[0]) return `rgba(${first[1]},${first[2]},${first[3]},${first[4]})`
  if (minutes >= last[0]) return `rgba(${last[1]},${last[2]},${last[3]},${last[4]})`
  for (let i = 1; i < TINT.length; i++) {
    const a = TINT[i - 1]!
    const b = TINT[i]!
    if (minutes <= b[0]) {
      const k = (minutes - a[0]) / (b[0] - a[0])
      const mix = (x: number, y: number) => x + (y - x) * k
      return `rgba(${Math.round(mix(a[1], b[1]))},${Math.round(mix(a[2], b[2]))},${Math.round(mix(a[3], b[3]))},${mix(a[4], b[4]).toFixed(3)})`
    }
  }
  return `rgba(${last[1]},${last[2]},${last[3]},${last[4]})`
}

interface AmbientStore {
  readonly minutes: number
  advance: (seconds: number) => void
  reset: () => void
}

export const useAmbient = create<AmbientStore>()((set) => ({
  minutes: OPEN_MINUTE,
  advance: (seconds) => set((s) => ({ minutes: Math.min(LAST_MINUTE, s.minutes + seconds * MINUTES_PER_SECOND) })),
  reset: () => set({ minutes: OPEN_MINUTE }),
}))

// A new day (or a new game) starts the clock again at opening time.
onGameEvent((e) => {
  if (e.type === 'newDay' || e.type === 'start') useAmbient.getState().reset()
})
