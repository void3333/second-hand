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
export function weatherOf(day: number): Weather {
  let h = Math.imul(day + 13, 2654435761) ^ 0x9e3779b9
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  const roll = ((h ^ (h >>> 13)) >>> 0) / 4294967296
  if (roll < 0.58) return 'clear'
  if (roll < 0.8) return 'cloudy'
  return 'rain'
}
