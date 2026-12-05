import { onGameEvent } from '../store/events'
import type { GameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { useSettings } from '../store/settings'
import { ENDINGS, weatherOf } from '../sim'
import type { Rarity } from '../sim'
import { NIGHT_MINUTE, useAmbient } from '../store/ambient'
import { play, setHidden, setLevels, setLite, setMuffled, setMusicMode, setRain, setAmbientPart, setAmbientPlace, unlock } from './engine'
import type { Sfx } from './engine'
import type { MusicMode } from './music'

export { play, unlock }

/** The rarity stinger: one sound per level, from a tiny knock (common) to a fanfare (legendary). */
export const STINGER: Readonly<Record<Rarity, Sfx>> = {
  common: 'stCommon',
  uncommon: 'stUncommon',
  rare: 'stRare',
  epic: 'stEpic',
  legendary: 'stLegendary',
}
export { setBooting }
export type { Sfx }

function sfxFor(e: GameEvent): Sfx | null {
  switch (e.type) {
    case 'buy': return 'buy'
    case 'sale': return null // handled in startAudio (pitch rises with the streak)
    case 'error': return 'error'
    case 'goal': return 'goal'
    case 'newDay': return 'open'
    case 'shop': return e.open ? 'open' : 'close'
    case 'save': return e.manual ? 'save' : 'autosave'
    case 'load': return 'load'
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

/**
 * Which music scene fits this moment. Priority: story and reports first, then the danger,
 * then the time of day and weather of the shop.
 */
let booting = false

/** The boot screens play in silence (just their own sounds), then the title music starts. */
function setBooting(on: boolean): void {
  booting = on
  setMusicMode(modeNow())
}

export function modeNow(): MusicMode {
  if (booting) return 'off'
  const { screen, game, modal, dialog, ending } = useGameStore.getState()
  if (screen === 'title') return 'title'
  if (screen === 'intro') return 'intro'
  if (screen === 'ended') return ending ? (ENDINGS[ending].win ? 'win' : 'lose') : 'off'
  if (dialog) return 'novel'
  if (modal === 'summary' || modal === 'news') return 'summary'
  if (modal === 'shop') return 'shop'
  if (modal === 'night') return 'scavenge'
  if (game.heat >= 60) return 'tense'
  if (useAmbient.getState().minutes >= NIGHT_MINUTE) return 'night'
  return weatherOf(game.day) === 'rain' ? 'rain' : 'calm'
}

/** Semitones above normal for sale #1, #2, #3...: a major scale going up, so a streak sounds like a melody. */
export const STREAK_STEPS = [0, 2, 4, 5, 7, 9, 11, 12]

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
    // The sale's sounds are played by the sale sequence on screen (ui/SaleBurst), in time with it.
    if (e.type === 'sale') return
    const s = sfxFor(e)
    if (s) play(s)
  })

  const syncLevels = () => {
    const { music, sfx, ambient, tier } = useSettings.getState()
    setLevels(music, sfx, ambient)
    setLite(tier === 'low')
  }
  syncLevels()
  useSettings.subscribe(syncLevels)

  const syncAudio = () => {
    setMusicMode(modeNow())
    const { screen, game } = useGameStore.getState()
    setRain(screen === 'playing' && weatherOf(game.day) === 'rain')
    syncPart()
  }
  // The shop's own background (garage, Rua 7, gallery) by the hour; silence on menus.
  function syncPart() {
    const m = useAmbient.getState().minutes
    const { screen, game } = useGameStore.getState()
    setAmbientPlace(screen === 'playing' ? game.premises : null)
    setAmbientPart(m < 17 * 60 + 30 ? 'day' : m < 19 * 60 + 30 ? 'evening' : 'night')
  }
  useAmbient.subscribe(syncPart)
  syncAudio()
  useGameStore.subscribe(syncAudio)
  // The hour changes only the scene when night falls, so the cheap check runs on the clock too.
  let wasNight = useAmbient.getState().minutes >= NIGHT_MINUTE
  useAmbient.subscribe((a) => {
    const night = a.minutes >= NIGHT_MINUTE
    if (night === wasNight) return
    wasNight = night
    syncAudio()
    if (night && useGameStore.getState().screen === 'playing') play('night')
  })
  // Options/pause: music goes behind a wall, with a soft whoosh each way.
  let paused = useSettings.getState().open
  setMuffled(paused)
  useSettings.subscribe((st) => {
    if (st.open === paused) return
    paused = st.open
    setMuffled(paused)
    play(paused ? 'pause' : 'resume')
  })
  document.addEventListener('visibilitychange', () => setHidden(document.hidden))
}

/** A stable pitch per speaker (−5…+5 semitones), so each character's murmur is their own. */
export function voicePitch(who: string): number {
  let h = 0
  for (let i = 0; i < who.length; i++) h = (h * 31 + who.charCodeAt(i)) | 0
  return (Math.abs(h) % 11) - 5
}
