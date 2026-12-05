import { runEffect } from './runmods'
import type { GameState } from './types'

export type Weather = 'clear' | 'cloudy' | 'rain'

export const WEATHER_LABEL: Readonly<Record<Weather, string>> = {
  clear: 'Céu limpo',
  cloudy: 'Nublado',
  rain: 'Chuva',
}

/**
 * Weather of a day: only atmosphere (no effect on sales), so it uses its own hash
 * and never touches the game's RNG. The same day always has the same weather.
 */
export function weatherOf(day: number, rainPts = 0): Weather {
  let h = Math.imul(day + 13, 2654435761) ^ 0x9e3779b9
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  const roll = ((h ^ (h >>> 13)) >>> 0) / 4294967296
  // rainPts (the year's rain rule) moves the rain line: +20 = 20 points more rainy days.
  const rainFrom = Math.min(0.95, Math.max(0.3, 0.8 - rainPts / 100))
  if (roll >= rainFrom) return 'rain'
  if (roll < Math.min(0.58, rainFrom - 0.1)) return 'clear'
  return 'cloudy'
}

/** Weather of the run's current day (with its rain rule). */
export function weatherFor(state: { readonly day: number; readonly runMods?: GameState['runMods'] }): Weather {
  return weatherOf(state.day, runEffect(state, 'rainChancePts'))
}
