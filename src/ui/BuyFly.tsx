import { useEffect } from 'react'
import { play } from '../audio'
import { onGameEvent } from '../store/events'
import { buzz } from './haptics'

/**
 * Buying has weight: the item's picture leaves the counter, arcs over to its new spot on the
 * shelf and lands there (the real shelf item stays hidden until the copy arrives).
 * Pure DOM + Web Animations: no React state, nothing blocks clicks.
 */
const FLY_MS = 520

function reduced(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function BuyFly() {
  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type !== 'buy' || !e.uid) return
        // Still the old counter on screen: the store re-renders after the event.
        const from = document.querySelector<HTMLElement>('.counter__item .rframe')
        const img = from?.querySelector('img')
        if (!from || !img || reduced()) return
        const a = from.getBoundingClientRect()
        const src = img.currentSrc || img.src
        const uid = e.uid
        const rare = e.rarity === 'rare' || e.rarity === 'epic' || e.rarity === 'legendary'
        // Two frames later the new item is on the shelf.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const target = document.querySelector<HTMLElement>(`.shelf-item[data-uid="${uid}"]`)
            if (!target) return
            const b = target.getBoundingClientRect()
            const ghost = document.createElement('img')
            ghost.src = src
            ghost.className = `buyfly rar--${e.rarity ?? 'common'}`
            Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` })
            document.body.appendChild(ghost)
            target.style.visibility = 'hidden'
            const dx = b.left + b.width / 2 - (a.left + a.width / 2)
            const dy = b.top + b.height / 2 - (a.top + a.height / 2)
            const s = Math.min(b.width, b.height) / Math.max(1, Math.min(a.width, a.height))
            const lift = -Math.min(90, Math.max(36, Math.abs(dx) * 0.14))
            const anim = ghost.animate(
              [
                { transform: 'translate(0,0) scale(1) rotate(0deg)', offset: 0 },
                { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + lift}px) scale(${(1 + s) / 2 + 0.12}) rotate(-8deg)`, offset: 0.55 },
                { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)`, offset: 1 },
              ],
              { duration: FLY_MS, easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)' },
            )
            const land = () => {
              ghost.remove()
              target.style.visibility = ''
              target.classList.remove('shelf-item--arrive')
              void target.offsetWidth
              target.classList.add('shelf-item--arrive')
              play('snap', rare ? 5 : 0)
              buzz(12)
            }
            anim.onfinish = land
            anim.oncancel = land
          }),
        )
      }),
    [],
  )
  return null
}
