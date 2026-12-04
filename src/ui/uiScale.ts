import { useEffect, useState } from 'react'

/**
 * The whole UI is laid out at a base size and scaled up to fill big screens (like a game's
 * render resolution), so a 1080p monitor gets the same composition as a 720p tablet, only bigger.
 * Never scales down: small screens keep 1:1 so text stays at least 14 px.
 */
export const BASE_W = 1280
export const BASE_H = 760

export function scaleFor(w: number, h: number): number {
  return Math.max(1, Math.min(w / BASE_W, h / BASE_H))
}

/** Current UI scale (for code that converts screen pointer coordinates to layout pixels). */
export function getUiScale(): number {
  return typeof window === 'undefined' ? 1 : scaleFor(window.innerWidth, window.innerHeight)
}

export function useUiScale(): { z: number; w: number; h: number } {
  const read = () => {
    const w = typeof window === 'undefined' ? BASE_W : window.innerWidth
    const h = typeof window === 'undefined' ? BASE_H : window.innerHeight
    return { w, h, z: scaleFor(w, h) }
  }
  const [s, setS] = useState(read)
  useEffect(() => {
    const on = () => setS(read())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return { z: s.z, w: s.w / s.z, h: s.h / s.z }
}
