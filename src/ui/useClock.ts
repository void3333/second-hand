import { useEffect } from 'react'
import { useAmbient } from '../store/ambient'
import { useGameStore } from '../store/gameStore'

/** Runs the in-game clock while the shop is on screen and the tab is visible (paused during an oddity). */
export function useClock(): void {
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden && !useGameStore.getState().oddity) useAmbient.getState().advance(1)
    }, 1000)
    return () => clearInterval(id)
  }, [])
}
