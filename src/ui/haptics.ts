import { useSettings } from '../store/settings'

/** Short vibration on big moments (Android phones/tablets; iOS and desktop just ignore it). */
export function buzz(pattern: number | readonly number[]): void {
  if (!useSettings.getState().haptics) return
  try {
    navigator.vibrate?.(pattern as number | number[])
  } catch {
    // Not allowed here: no vibration.
  }
}
