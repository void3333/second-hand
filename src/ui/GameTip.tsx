import { useEffect, useState } from 'react'

const DELAY_MS = 450

/**
 * In-game tooltip. The native browser tooltip (the grey `title` box) never shows: on hover,
 * an element's `title` moves to `data-tip` (and to `aria-description` for screen readers),
 * and this draws it in the game's style near the cursor after a short pause.
 */
export function GameTip() {
  const [tip, setTip] = useState<{ readonly text: string; readonly x: number; readonly y: number } | null>(null)

  useEffect(() => {
    let timer = 0
    let target: Element | null = null
    let pos = { x: 0, y: 0 }
    const hide = () => {
      clearTimeout(timer)
      target = null
      setTip(null)
    }
    const onOver = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest('[title],[data-tip]') : null
      if (el && el.hasAttribute('title')) {
        const t = el.getAttribute('title') ?? ''
        el.removeAttribute('title')
        if (t) {
          el.setAttribute('data-tip', t)
          if (!el.hasAttribute('aria-label')) el.setAttribute('aria-description', t)
        }
      }
      if (el === target) return
      hide()
      const text = el?.getAttribute('data-tip')
      if (!el || !text) return
      target = el
      timer = window.setTimeout(() => setTip({ text, ...pos }), DELAY_MS)
    }
    const onMove = (e: MouseEvent) => {
      pos = { x: e.clientX, y: e.clientY }
    }
    document.addEventListener('mouseover', onOver, true)
    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('mousedown', hide, true)
    document.addEventListener('wheel', hide, true)
    document.addEventListener('keydown', hide, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mouseover', onOver, true)
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('mousedown', hide, true)
      document.removeEventListener('wheel', hide, true)
      document.removeEventListener('keydown', hide, true)
    }
  }, [])

  if (!tip) return null
  const left = Math.min(tip.x + 14, window.innerWidth - 312)
  const top = tip.y + 22 > window.innerHeight - 60 ? tip.y - 48 : tip.y + 22
  return (
    <div className="gametip" role="tooltip" style={{ left: Math.max(4, left), top }}>
      {tip.text}
    </div>
  )
}
