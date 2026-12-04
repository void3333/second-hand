/**
 * Frame-rate watchdog: measures a few seconds of real frames and calls onSlow
 * when the game runs under TARGET_FPS, so "auto" quality can step down on old tablets.
 */
const TARGET_FPS = 38
const WINDOW_MS = 3500
/** Ignore the first frames: loading and decoding images always hiccups. */
const WARMUP_MS = 2500

export function watchFps(onSlow: () => void): () => void {
  if (typeof requestAnimationFrame === 'undefined') return () => undefined
  let raf = 0
  let stopped = false
  let start = 0
  let frames = 0
  let windowStart = 0

  function tick(now: number): void {
    if (stopped) return
    if (document.hidden) {
      // Do not count time spent in the background.
      start = 0
      frames = 0
      windowStart = 0
      raf = requestAnimationFrame(tick)
      return
    }
    if (start === 0) start = now
    if (now - start >= WARMUP_MS) {
      if (windowStart === 0) windowStart = now
      frames++
      const elapsed = now - windowStart
      if (elapsed >= WINDOW_MS) {
        const fps = (frames * 1000) / elapsed
        if (fps < TARGET_FPS) onSlow()
        frames = 0
        windowStart = now
        start = now - WARMUP_MS + 1500 // short pause before the next measurement
      }
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
  }
}
