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
    /** Moves an element's `title` to `data-tip`, so the browser never draws its own box. */
    const convert = (el: Element) => {
      const t = el.getAttribute('title')
      if (t === null) return
      el.removeAttribute('title')
      if (t) {
        el.setAttribute('data-tip', t)
        if (!el.hasAttribute('aria-label')) el.setAttribute('aria-description', t)
      } else el.removeAttribute('data-tip')
    }
    // Every title, anywhere, as soon as it appears or React writes it again (a parent's title
    // would otherwise still show the grey box over its children).
    document.querySelectorAll('[title]').forEach(convert)
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes' && r.target instanceof Element) convert(r.target)
        r.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return
          convert(node)
          node.querySelectorAll('[title]').forEach(convert)
        })
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] })
    const onOver = (e: MouseEvent) => {
      let el = e.target instanceof Element ? e.target : null
      // Safety net: strip any title left on the way up.
      for (let up = el; up; up = up.parentElement) if (up.hasAttribute('title')) convert(up)
      el = el?.closest('[data-tip]') ?? null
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
      observer.disconnect()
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
