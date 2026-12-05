import { useEffect, useRef } from 'react'
import { onGameEvent } from '../store/events'
import type { GameEvent } from '../store/events'
import { useSettings } from '../store/settings'
import { assetUrl } from './format'
import { PARTICLE_CAP, burstCount } from './fxMath'

type Kind = 'square' | 'coin' | 'text'

interface Particle {
  kind: Kind
  x: number
  y: number
  vx: number
  vy: number
  /** Gravity (px/s^2). */
  g: number
  life: number
  max: number
  size: number
  color: string
  text?: string
  spin: number
}

const COIN_FRAMES = 6
const CONFETTI = ['#e0a83c', '#5bbd7b', '#8fd0c0', '#f3e3a6', '#d98f4a', '#c9736a']

/**
 * Particles and floating text on one canvas. It draws only while something is alive
 * (no idle cost), caps the live count by quality tier and uses integer pixel squares
 * to match the PS1 look.
 */
export function FxLayer() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const parts: Particle[] = []
    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    let raf = 0
    let last = 0
    let coins: HTMLImageElement[] | null = null

    const resize = () => {
      el.width = window.innerWidth
      el.height = window.innerHeight
      ctx.imageSmoothingEnabled = false
    }
    resize()
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
    }
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })

    const tier = () => useSettings.getState().tier
    const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    function loadCoins() {
      if (coins) return
      coins = Array.from({ length: COIN_FRAMES }, (_, i) => {
        const img = new Image()
        img.src = assetUrl('fx', `coin-spin-0${i + 1}`)
        return img
      })
    }

    function spawn(p: Omit<Particle, 'life' | 'spin'> & { spin?: number }) {
      if (p.kind !== 'text' && parts.filter((q) => q.kind !== 'text').length >= PARTICLE_CAP[tier()]) return
      parts.push({ ...p, life: 0, spin: p.spin ?? Math.random() * 6 })
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    function burst(x: number, y: number, base: number, opts: { colors: string[]; speed: number; up: number; g: number; size: number; life: number }) {
      const n = burstCount(base, tier())
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const s = opts.speed * (0.4 + Math.random() * 0.8)
        spawn({
          kind: 'square', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - opts.up, g: opts.g,
          max: opts.life * (0.7 + Math.random() * 0.6), size: opts.size, color: opts.colors[i % opts.colors.length] ?? '#fff',
        })
      }
    }

    function text(x: number, y: number, value: string, color: string) {
      spawn({ kind: 'text', x, y, vx: 0, vy: reduced() ? 0 : -46, g: 0, max: 1.3, size: 24, color, text: value })
    }

    function confetti(x: number, y: number, base: number) {
      burst(x, y, base, { colors: CONFETTI, speed: 260, up: 220, g: 520, size: 6, life: 1.6 })
    }

    const handle = (e: GameEvent) => {
      if (tier() === 'low' && e.type !== 'sale' && e.type !== 'buy') return
      const { x, y } = pointer
      switch (e.type) {
        case 'sale': {
          // The numbers are told by the sale sequence (SaleBurst); here only coins and confetti.
          if (e.streak >= 5 && e.streak % 5 === 0) confetti(x, y, 30)
          if (e.profit > 0) {
            loadCoins()
            const n = burstCount(Math.min(14, 5 + Math.round(e.profit / 20)), tier())
            for (let i = 0; i < n; i++) {
              spawn({
                kind: 'coin', x, y, vx: (Math.random() - 0.5) * 340, vy: -200 - Math.random() * 260, g: 760,
                max: 1.1 + Math.random() * 0.4, size: 22, color: '#e0a83c',
              })
            }
          }
          break
        }
        case 'shelfMove':
          burst(x, y + 10, 7, { colors: ['#b8b29f', '#8d8670', '#d6cfb6'], speed: 90, up: 20, g: 120, size: 4, life: 0.45 })
          break
        case 'combo':
          burst(x, y, 12, { colors: ['#e0a83c', '#f3e3a6', '#ffffff'], speed: 150, up: 40, g: 40, size: 5, life: 0.7 })
          text(x, y - 36, `combo x${e.size}!`, '#e0a83c')
          break
        case 'goal':
          confetti(window.innerWidth / 2, window.innerHeight * 0.3, 40)
          break
        case 'achievement':
          // Out of the toast's corner: confetti for the big ones, a gold spark for the rest.
          if (e.tier === 'grande' || e.tier === 'secreta') confetti(window.innerWidth - 220, 110, e.tier === 'grande' ? 60 : 40)
          else burst(window.innerWidth - 220, 110, e.tier === 'media' ? 18 : 10, { colors: ['#f3d98a', '#fff6d8', '#e0a83c'], speed: 180, up: 60, g: 80, size: 5, life: 0.8 })
          break
        case 'rankup':
          confetti(window.innerWidth / 2, window.innerHeight * 0.35, 70)
          break
        case 'ending':
          if (e.win) confetti(window.innerWidth / 2, window.innerHeight * 0.4, 80)
          break
        case 'haggle':
          if (e.outcome === 'walked') burst(x, y, 8, { colors: ['#a8432b', '#d98f4a'], speed: 140, up: 0, g: 0, size: 4, life: 0.35 })
          break
        default:
      }
    }

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx!.clearRect(0, 0, el!.width, el!.height)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        if (!p) continue
        p.life += dt
        if (p.life >= p.max) {
          parts.splice(i, 1)
          continue
        }
        p.vy += p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        const t = p.life / p.max
        ctx!.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1
        if (p.kind === 'square') {
          ctx!.fillStyle = p.color
          ctx!.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size)
        } else if (p.kind === 'coin' && coins) {
          const img = coins[Math.floor(p.life * 14 + p.spin) % COIN_FRAMES]
          if (img?.complete && img.naturalWidth > 0) ctx!.drawImage(img, Math.round(p.x), Math.round(p.y), p.size, p.size)
          else {
            ctx!.fillStyle = p.color
            ctx!.fillRect(Math.round(p.x), Math.round(p.y), 8, 8)
          }
        } else if (p.kind === 'text' && p.text) {
          ctx!.font = `bold ${p.size}px 'SH Pixel', monospace`
          ctx!.textAlign = 'center'
          ctx!.lineWidth = 4
          ctx!.strokeStyle = '#101414'
          ctx!.strokeText(p.text, Math.round(p.x), Math.round(p.y))
          ctx!.fillStyle = p.color
          ctx!.fillText(p.text, Math.round(p.x), Math.round(p.y))
        }
      }
      ctx!.globalAlpha = 1
      if (parts.length > 0) raf = requestAnimationFrame(frame)
      else {
        raf = 0
        ctx!.clearRect(0, 0, el!.width, el!.height)
      }
    }

    const off = onGameEvent(handle)
    return () => {
      off()
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
    }
  }, [])

  return <canvas ref={canvas} className="fx" aria-hidden="true" />
}
