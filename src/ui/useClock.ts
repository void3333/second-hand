import { useEffect } from 'react'
import { useAmbient } from '../store/ambient'

/** Runs the in-game clock while the shop is on screen and the tab is visible. */
export function useClock(): void {
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) useAmbient.getState().advance(1)
    }, 1000)
    return () => clearInterval(id)
  }, [])
}
