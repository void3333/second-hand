import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../store/settings'

/**
 * Shows a number that rolls up/down to its new value and flashes green (gain) or red (loss).
 * On the low tier it just shows the value.
 */
export function CountUp({ value, format, from: initial }: { readonly value: number; readonly format: (n: number) => string; readonly from?: number }) {
  const tier = useSettings((s) => s.tier)
  const [shown, setShown] = useState(initial ?? value)
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)
  const from = useRef(initial ?? value)

  useEffect(() => {
    const start = from.current
    if (start === value) return
    if (tier === 'low') {
      from.current = value
      return
    }
    setFlash(value > start ? 'up' : 'down')
    const t0 = performance.now()
    const dur = Math.min(900, 350 + Math.abs(value - start) * 2)
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur)
      const eased = 1 - (1 - k) ** 3
      from.current = start + (value - start) * eased
      setShown(Math.round(from.current))
      if (k < 1) raf = requestAnimationFrame(step)
      else {
        from.current = value
        setShown(value)
      }
    }
    raf = requestAnimationFrame(step)
    const off = setTimeout(() => setFlash(null), dur + 250)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(off)
    }
  }, [value, tier])

  return <span className={flash ? `countup countup--${flash}` : 'countup'}>{format(tier === 'low' ? value : shown)}</span>
}
