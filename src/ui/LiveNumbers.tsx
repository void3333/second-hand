import { useEffect } from 'react'
import { SKILLS, SKILL_IDS } from '../sim'
import type { GameState, SkillId } from '../sim'
import { onGameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'

/**
 * Live numbers: every change of money, reputation, police attention and skill XP shows a
 * "+R$ 40" that pops where it happened (the last tap/click) and flies to its spot in the HUD,
 * which bumps when it lands. Pure DOM + Web Animations, nothing blocks clicks.
 */
type Target = 'money' | 'rep' | 'heat' | 'rank'
interface Change {
  readonly text: string
  readonly good: boolean
  readonly target: Target
}

/** A tap older than this does not count as "where it came from": the number rises from the HUD. */
const ORIGIN_MS = 1500
const FLY_MS = 620
const STAGGER_MS = 90

let lastTap: { x: number; y: number; t: number } | null = null
let saleAt = 0
/** Goal rewards paid in the same change: shown apart from the action's own money. */
let goalMoney = 0

function reduced(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function sign(n: number): string {
  return n > 0 ? '+' : '−'
}

function changesBetween(a: GameState, b: GameState, reward = 0): Change[] {
  const out: Change[] = []
  const dm = b.money - a.money - reward
  if (dm !== 0) out.push({ text: `${sign(dm)}${formatMoney(Math.abs(dm))}`, good: dm > 0, target: 'money' })
  if (reward > 0) out.push({ text: `+${formatMoney(reward)} meta!`, good: true, target: 'money' })
  const dr = b.reputation - a.reputation
  if (dr !== 0) out.push({ text: `${sign(dr)}${Math.abs(dr)} reputação`, good: dr > 0, target: 'rep' })
  const dh = b.heat - a.heat
  if (dh !== 0) out.push({ text: `${sign(dh)}${Math.abs(dh)} polícia`, good: dh < 0, target: 'heat' })
  for (const id of SKILL_IDS as readonly SkillId[]) {
    const dx = (b.skills?.[id] ?? 0) - (a.skills?.[id] ?? 0)
    if (dx > 0) out.push({ text: `+${dx} XP ${SKILLS[id].name}`, good: true, target: 'rank' })
  }
  return out
}

function bump(el: HTMLElement, good: boolean): void {
  el.classList.remove('hud-bump--up', 'hud-bump--down')
  void el.offsetWidth
  el.classList.add(good ? 'hud-bump--up' : 'hud-bump--down')
  window.setTimeout(() => el.classList.remove('hud-bump--up', 'hud-bump--down'), 600)
}

function launch(c: Change, i: number, n: number): void {
  const target = document.querySelector<HTMLElement>(`[data-hud="${c.target}"]`)
  if (!target) return
  if (reduced()) return bump(target, c.good)
  const t = target.getBoundingClientRect()
  const recent = lastTap && performance.now() - lastTap.t < ORIGIN_MS
  // From the tap, or rising from just under the HUD block.
  // Several at once fan out in a column above the origin, so none covers another.
  const ox = recent && lastTap ? lastTap.x : t.left + t.width / 2
  const oy = (recent && lastTap ? lastTap.y : t.bottom + 46) - (n - 1 - i) * 34
  const el = document.createElement('span')
  el.className = `livenum livenum--${c.good ? 'up' : 'down'}`
  el.textContent = c.text
  Object.assign(el.style, { left: `${ox}px`, top: `${oy}px` })
  document.body.appendChild(el)
  const dx = t.left + t.width / 2 - ox
  const dy = t.top + t.height / 2 - oy
  const anim = el.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0, offset: 0 },
      { transform: 'translate(-50%, -110%) scale(1.15)', opacity: 1, offset: 0.18 },
      { transform: 'translate(-50%, -130%) scale(1)', opacity: 1, offset: 0.5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.55)`, opacity: 0.2, offset: 1 },
    ],
    { duration: FLY_MS + 500, delay: i * STAGGER_MS, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'backwards' },
  )
  const done = () => {
    el.remove()
    bump(target, c.good)
  }
  anim.onfinish = done
  anim.oncancel = done
}

export function LiveNumbers() {
  useEffect(() => {
    const tap = (e: PointerEvent) => {
      lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }
    }
    window.addEventListener('pointerdown', tap, true)
    let prev = useGameStore.getState().game
    let skip = false
    const offEvents = onGameEvent((e) => {
      // The sale card tells the money itself; new game / load are not "changes".
      if (e.type === 'sale') saleAt = performance.now()
      if (e.type === 'goal') goalMoney += e.money ?? 0
      if (e.type === 'start' || e.type === 'load') skip = true
    })
    const unsub = useGameStore.subscribe((s) => {
      const game = s.game
      if (game === prev) return
      const before = prev
      prev = game
      if (skip || s.screen !== 'playing' || game.day !== before.day) {
        skip = false
        goalMoney = 0
        return
      }
      const fromSale = performance.now() - saleAt < 400
      const reward = goalMoney
      goalMoney = 0
      const list = changesBetween(before, game, reward).filter((c) => !(fromSale && c.target === 'money' && !c.text.endsWith('meta!')))
      list.forEach((c, i) => launch(c, i, list.length))
    })
    return () => {
      window.removeEventListener('pointerdown', tap, true)
      offEvents()
      unsub()
    }
  }, [])
  return null
}
