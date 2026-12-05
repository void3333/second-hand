import { useEffect } from 'react'
import { useAmbient } from '../store/ambient'
import { useGameStore } from '../store/gameStore'

/** How much faster a quiet stretch runs (nobody to serve, nothing on screen). */
export const QUIET_SPEEDUP = 4

/** True when the player has nothing to do right now, so the clock may race ahead. */
function quiet(minutes: number): boolean {
  const s = useGameStore.getState()
  if (s.screen !== 'playing' || s.modal || s.dialog || s.oddity || (s.tension && !s.tension.result)) return false
  const seller = s.sellers[0]
  if (seller && (seller.arriveAt ?? 0) <= minutes) return false
  if (s.buyers.some((b) => (b.arriveAt ?? 0) <= minutes)) return false
  return true
}

/** Runs the in-game clock while the shop is on screen and the tab is visible (paused during an oddity). */
export function useClock(): void {
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden || useGameStore.getState().oddity) return
      const amb = useAmbient.getState()
      // Never idle: an empty shop fast-forwards to the next person walking in.
      const skip = amb.speed > 0 && amb.speed < QUIET_SPEEDUP && quiet(amb.minutes)
      amb.setSkipping(skip)
      amb.advance(skip ? QUIET_SPEEDUP / amb.speed : 1)
    }, 1000)
    return () => clearInterval(id)
  }, [])
}
