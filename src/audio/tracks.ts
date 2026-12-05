import type { MusicMode } from './music'

/**
 * Recorded music (CC0, see public/audio/CREDITS.md). Scenes listed here play these tracks as a
 * shuffled playlist; the others keep the generated music. 'novel' keeps whatever is playing.
 */
export const TRACKS: Partial<Record<MusicMode, readonly string[]>> = {
  title: ['title-letting-go'],
  calm: ['day-poor-but-happy', 'day-blue-skies', 'day-new-shoes', 'day-clouds'],
  morning: ['day-new-shoes', 'day-blue-skies'],
  afternoon: ['day-poor-but-happy', 'day-clouds'],
  rain: ['rain-fire-place', 'rain-winter-blues'],
  night: ['night-small-towns', 'night-a-little-off'],
  tense: ['tense-shut-in'],
  summary: ['summary-puppy-love'],
  shop: ['shop-bossa'],
}

/** Recorded rain loop (CC0). */
export const RAIN_LOOP = 'amb-rain'

export function audioUrl(name: string): string {
  return `${import.meta.env.BASE_URL}audio/${name}.mp3`
}
