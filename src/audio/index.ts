import { onGameEvent } from '../store/events'
import type { GameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { useSettings } from '../store/settings'
import { weatherOf } from '../sim'
import { play, setHidden, setLevels, setLite, setMusicMode, setRain, unlock } from './engine'
import type { Sfx } from './engine'
import type { MusicMode } from './music'

export { play, unlock }
export type { Sfx }

function sfxFor(e: GameEvent): Sfx | null {
  switch (e.type) {
    case 'buy': return 'buy'
    case 'sale': return null // handled in startAudio (pitch rises with the streak)
    case 'error': return 'error'
    case 'goal': return 'goal'
    case 'newDay': return 'day'
    case 'haggle': return e.outcome === 'walked' ? 'walked' : 'counter'
    case 'shelfMove': return 'snap'
    case 'combo': return 'combo'
    case 'inspect': return e.bad ? 'inspectBad' : 'inspect'
    case 'repair': return 'repair'
    case 'scrap': return 'scrap'
    case 'rankup': return 'rankup'
    case 'skillup': return 'goal'
    case 'ending': return e.win ? 'win' : 'lose'
    case 'start': return 'start'
  }
}

/** Title/intro get the soft loop; in the shop it is calm, and tense when the police or the rent press. */
function modeNow(): MusicMode {
  const { screen, game } = useGameStore.getState()
  if (screen === 'title' || screen === 'intro') return 'title'
  if (screen === 'ended') return 'off'
  return game.heat >= 60 ? 'tense' : 'calm'
}

/** Semitones above normal for sale #1, #2, #3...: a major scale going up, so a streak sounds like a melody. */
const STREAK_STEPS = [0, 2, 4, 5, 7, 9, 11, 12]

let started = false

/** Wires events -> sounds, store/settings -> music and levels, and the first tap -> audio unlock. */
export function startAudio(): void {
  if (started || typeof window === 'undefined') return
  started = true

  const gesture = () => unlock()
  window.addEventListener('pointerdown', gesture, { passive: true })
  window.addEventListener('keydown', gesture)

  // Every enabled button makes a tiny click (opt out with data-nosfx).
  document.addEventListener(
    'click',
    (ev) => {
      const el = (ev.target as Element | null)?.closest?.('button')
      if (el && !el.disabled && !el.hasAttribute('data-nosfx')) play('click')
    },
    true,
  )

  onGameEvent((e) => {
    if (e.type === 'sale') {
      play('cash', STREAK_STEPS[Math.min(STREAK_STEPS.length, Math.max(1, e.streak)) - 1] ?? 0)
      return
    }
    const s = sfxFor(e)
    if (s) play(s)
  })

  const syncLevels = () => {
    const { music, sfx, tier } = useSettings.getState()
    setLevels(music, sfx)
    setLite(tier === 'low')
  }
  syncLevels()
  useSettings.subscribe(syncLevels)

  const syncAudio = () => {
    setMusicMode(modeNow())
    const { screen, game } = useGameStore.getState()
    setRain(screen === 'playing' && weatherOf(game.day) === 'rain')
  }
  syncAudio()
  useGameStore.subscribe(syncAudio)
  document.addEventListener('visibilitychange', () => setHidden(document.hidden))
}
