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

/**
 * Light over the whole shop (panels too), as a multiply color: white changes nothing, warm in
 * the morning, neutral at noon, orange at sunset, blue at night.
 */
const ROOM: readonly (readonly [number, number, number, number])[] = [
  [8 * 60, 255, 234, 210],
  [10 * 60, 255, 252, 246],
  [15 * 60, 255, 252, 244],
  [17 * 60 + 30, 255, 222, 182],
  [19 * 60, 236, 186, 158],
  [20 * 60 + 30, 150, 160, 210],
  [23 * 60 + 30, 118, 128, 186],
]

/** Multiply color and how strong the garage lamp glows (0..1) at a given minute; rain greys it. */
export function roomLightAt(minutes: number, rain: boolean): { readonly color: string; readonly lamp: number } {
  let c: readonly number[] = ROOM[ROOM.length - 1]!.slice(1)
  if (minutes <= ROOM[0]![0]) c = ROOM[0]!.slice(1)
  else
    for (let i = 1; i < ROOM.length; i++) {
      const p = ROOM[i - 1]!
      const n = ROOM[i]!
      if (minutes <= n[0]) {
        const k = (minutes - p[0]) / (n[0] - p[0])
        c = [1, 2, 3].map((j) => p[j]! + (n[j]! - p[j]!) * k)
        break
      }
    }
  const grey = rain ? [0.88, 0.91, 0.95] : [1, 1, 1]
  const [r, g, b] = c.map((v, i) => Math.round(v * grey[i]!))
  const lamp = Math.max(0, Math.min(1, (minutes - (18 * 60 + 30)) / 90)) * 0.9 + (rain ? 0.25 : 0)
  return { color: `rgb(${r},${g},${b})`, lamp: Math.min(1, lamp) }
}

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

/** Clock speeds the player picks: paused, normal, fast, very fast. */
export const SPEEDS = [0, 1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

interface AmbientStore {
  readonly minutes: number
  /** 0 = paused. Multiplies how fast the day runs (customers' patience follows the clock). */
  readonly speed: Speed
  /** Real seconds passed (the clock applies the speed). */
  advance: (seconds: number) => void
  reset: () => void
  setSpeed: (speed: Speed) => void
  /** True while the clock races through a quiet stretch (nobody in the shop, nothing going on). */
  readonly skipping: boolean
  setSkipping: (on: boolean) => void
}

export const useAmbient = create<AmbientStore>()((set) => ({
  minutes: OPEN_MINUTE,
  speed: 1,
  advance: (seconds) =>
    set((s) => (s.speed === 0 ? s : { minutes: Math.min(LAST_MINUTE, s.minutes + seconds * s.speed * MINUTES_PER_SECOND) })),
  reset: () => set({ minutes: OPEN_MINUTE }),
  setSpeed: (speed) => set({ speed }),
  skipping: false,
  setSkipping: (skipping) => set((s) => (s.skipping === skipping ? s : { skipping })),
}))

// A new day (or a new game) starts the clock again at opening time.
onGameEvent((e) => {
  if (e.type === 'newDay' || e.type === 'start') useAmbient.getState().reset()
})
