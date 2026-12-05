import { useEffect, useRef, useState } from 'react'
import { STINGER, STREAK_STEPS, play } from '../audio'
import type { Rarity } from '../sim'
import { onGameEvent } from '../store/events'
import { formatMoney } from './format'
import { buzz } from './haptics'
import { TIERS } from './rarity'
import { getUiScale } from './uiScale'

/**
 * The sale, told like a Balatro hand: the price counts up with a rising tick, each bonus lands
 * one by one with its own note, then the profit and a "VENDIDO" stamp with the cash sound.
 * Never blocks the game: it does not take clicks, and any tap fast-forwards it to the end.
 */

interface Sale {
  readonly key: number
  readonly price: number
  readonly profit: number
  readonly streak: number
  readonly name: string
  readonly rarity: Rarity
  readonly chips: readonly string[]
  readonly x: number
  readonly y: number
}

const COUNT_MS = 650
const CHIP_MS = 170
const HOLD_MS = 1000
const FADE_MS = 280
const RARE: readonly Rarity[] = ['rare', 'epic', 'legendary']

function chipsFor(e: { combo?: number; window?: boolean; streak: number; rarity?: Rarity }): string[] {
  const out: string[] = []
  if (e.combo && e.combo > 0) out.push(`combo +${Math.round(e.combo * 100)}%`)
  if (e.window) out.push('vitrine')
  if (e.streak >= 2) out.push(`sequência x${e.streak}`)
  if (e.rarity && RARE.includes(e.rarity)) out.push(TIERS[e.rarity].label.toLowerCase())
  return out
}

/** Timeline of one sale (ms from start). */
function plan(chips: number) {
  const chipsAt = COUNT_MS + 80
  const profitAt = chipsAt + chips * CHIP_MS + 60
  const stampAt = profitAt + 200
  const fadeAt = stampAt + HOLD_MS
  return { chipsAt, profitAt, stampAt, fadeAt, endAt: fadeAt + FADE_MS }
}

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function SaleBurst() {
  const [sale, setSale] = useState<Sale | null>(null)
  const [t, setT] = useState(0)
  const pointer = useRef({ x: 0, y: 0 })
  const fired = useRef(new Set<string>())
  const start = useRef(0)
  const skip = useRef(0)

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointerdown', onMove, true)
    let key = 0
    const off = onGameEvent((e) => {
      if (e.type !== 'sale') return
      const z = getUiScale()
      key += 1
      fired.current = new Set()
      skip.current = 0
      start.current = performance.now()
      setT(0)
      setSale({
        key,
        price: e.price,
        profit: e.profit,
        streak: e.streak,
        name: e.name ?? '',
        rarity: e.rarity ?? 'common',
        chips: chipsFor(e),
        x: pointer.current.x / z,
        y: pointer.current.y / z,
      })
    })
    return () => {
      off()
      window.removeEventListener('pointerdown', onMove, true)
    }
  }, [])

  useEffect(() => {
    if (!sale) return
    const p = plan(sale.chips.length)
    if (reduced()) skip.current = p.stampAt
    let raf = 0
    const once = (id: string, fn: () => void) => {
      if (fired.current.has(id)) return
      fired.current.add(id)
      fn()
    }
    const loop = () => {
      const now = performance.now() - start.current + skip.current
      // Rising tick while the price counts (one per 10%).
      const steps = Math.min(10, Math.floor((now / COUNT_MS) * 10))
      for (let i = 1; i <= steps; i++) once(`tick${i}`, () => now < COUNT_MS + 40 && play('tick', i))
      sale.chips.forEach((_, i) => {
        if (now >= p.chipsAt + i * CHIP_MS) once(`chip${i}`, () => play('coin', 5 + i * 2))
      })
      if (now >= p.stampAt)
        once('stamp', () => {
          play('cash', STREAK_STEPS[Math.min(STREAK_STEPS.length, Math.max(1, sale.streak)) - 1] ?? 0)
          if (RARE.includes(sale.rarity)) play(STINGER[sale.rarity])
          buzz(sale.profit > 0 ? [18, 40, 28] : 30)
        })
      setT(now)
      if (now >= p.endAt) {
        setSale(null)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    // Any tap: jump to the stamp (the result stays visible a moment, then goes).
    const ff = () => {
      const now = performance.now() - start.current + skip.current
      if (now < p.stampAt) skip.current += p.stampAt - now
    }
    window.addEventListener('pointerdown', ff)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointerdown', ff)
    }
  }, [sale])

  if (!sale) return null
  const p = plan(sale.chips.length)
  const shown = Math.round(sale.price * Math.min(1, t / COUNT_MS))
  const W = 270
  const vw = window.innerWidth / getUiScale()
  const vh = window.innerHeight / getUiScale()
  const left = Math.max(8, Math.min(vw - W - 8, sale.x - W / 2))
  const top = Math.max(8, Math.min(vh - 230, sale.y - 200))
  return (
    <div
      className={`saleburst rar--${sale.rarity}${t >= p.fadeAt ? ' saleburst--out' : ''}`}
      style={{ left, top, width: W }}
      role="status"
      aria-label={`Vendido ${sale.name} por ${formatMoney(sale.price)}, lucro ${formatMoney(sale.profit)}`}
    >
      <p className="saleburst__name">{sale.name}</p>
      <p className="saleburst__price">{formatMoney(shown)}</p>
      <div className="saleburst__chips">
        {sale.chips.map((c, i) => (t >= p.chipsAt + i * CHIP_MS ? <span key={c} className="saleburst__chip">{c}</span> : null))}
      </div>
      {t >= p.profitAt && (
        <p className={`saleburst__profit ${sale.profit >= 0 ? 'tone--good' : 'tone--danger'}`}>
          {sale.profit >= 0 ? 'lucro +' : 'prejuízo −'}
          {formatMoney(Math.abs(sale.profit))}
        </p>
      )}
      {t >= p.stampAt && <span className="saleburst__stamp">VENDIDO</span>}
    </div>
  )
}
