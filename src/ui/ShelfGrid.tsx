import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Combo, GameState, ShelfSize, Slot, StockItem } from '../sim'
import { WINDOW_ROWS, WINDOW_SPOTS, bonusFor, planDrop, spotEffect, spotZones } from '../sim'
import type { SpotId } from '../sim'
import { play } from '../audio/engine'
import { itemById } from '../store/catalog'
import { ItemArt, RarityPips } from './ItemArt'
import { getUiScale } from './uiScale'

/**
 * Shelf grid with "item in hand" manipulation:
 * - press and drag: the item lifts and floats above everything, held by the exact point you grabbed;
 * - the grid shows where it will land: green (fits), yellow (swaps with the one under it), red (no);
 * - R, right click, mouse wheel or the ↻ button turn it while held (around the grab point);
 * - release: it flies into the cell and settles; a blocked drop flies back home and shakes;
 * - Esc cancels; a tap without dragging just selects; arrow keys nudge the selected item.
 */

interface Held {
  readonly uid: string
  readonly rotated: boolean
  /** Grab point inside the item, in cells, in its current orientation. */
  readonly gx: number
  readonly gy: number
  readonly px: number
  readonly py: number
  readonly sx: number
  readonly sy: number
  readonly lifted: boolean
  /** Shelf position on screen, taken when the item was picked up (the shelf does not move meanwhile). */
  readonly rx: number
  readonly ry: number
}

interface Landing {
  readonly fx: number
  readonly fy: number
  readonly bad: boolean
  readonly n: number
}

/** Where an item sits on screen (in UI units), for the card that floats beside it. */
export interface ShelfAnchor {
  readonly uid: string
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

interface Props {
  readonly game: GameState
  readonly stock: readonly StockItem[]
  readonly size: ShelfSize
  readonly cell: number
  readonly combos: readonly Combo[]
  readonly selected: string | null
  readonly onSelect: (uid: string) => void
  readonly onDrop: (uid: string, x: number, y: number, rotate: boolean) => boolean
  /** Mouse over an item (null = left it, or picked it up). */
  readonly onHover?: (anchor: ShelfAnchor | null) => void
  /** A tap without dragging: pin the item's card. */
  readonly onPin?: (anchor: ShelfAnchor) => void
}

function anchorOf(uid: string, el: Element): ShelfAnchor {
  const z = getUiScale()
  const r = el.getBoundingClientRect()
  return { uid, left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z }
}

const LIFT_PX = 5

export function ShelfGrid({ game, stock, size, cell, combos, selected, onSelect, onDrop, onHover, onPin }: Props) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [held, setHeldState] = useState<Held | null>(null)
  const heldRef = useRef<Held | null>(null)
  const [landing, setLanding] = useState<Readonly<Record<string, Landing>>>({})
  const lastCell = useRef('')
  const landN = useRef(0)

  function setHeld(h: Held | null) {
    heldRef.current = h
    setHeldState(h)
  }

  const item = held ? stock.find((s) => s.uid === held.uid) : undefined
  const dims = (it: StockItem, rotated: boolean) => (it.slot ? (rotated ? { w: it.slot.h, h: it.slot.w } : { w: it.slot.w, h: it.slot.h }) : { w: 1, h: 1 })

  /** Where the floating item sits on screen, and the cell it snaps to. */
  function geometry(h: Held, it: StockItem) {
    const d = dims(it, h.rotated)
    const left = h.px - h.gx * cell
    const top = h.py - h.gy * cell
    const x = Math.round((left - h.rx) / cell)
    const y = Math.round((top - h.ry) / cell)
    return { left, top, slot: { x, y, w: d.w, h: d.h } as Slot, rect: { left: h.rx, top: h.ry } }
  }

  const geo = held?.lifted && item ? geometry(held, item) : null
  const plan = geo && held ? planDrop(game, held.uid, geo.slot) : null

  function land(entries: Readonly<Record<string, Omit<Landing, 'n'>>>) {
    const n = ++landN.current
    const next: Record<string, Landing> = {}
    for (const [uid, l] of Object.entries(entries)) next[uid] = { ...l, n }
    setLanding((old) => ({ ...old, ...next }))
    window.setTimeout(() => setLanding((old) => Object.fromEntries(Object.entries(old).filter(([, l]) => l.n !== n))), 420)
  }

  function rotate() {
    const h = heldRef.current
    if (!h?.lifted) return
    play('tick')
    setHeld({ ...h, rotated: !h.rotated, gx: h.gy, gy: h.gx })
  }

  function cancel(h: Held, it: StockItem) {
    const g = geometry(h, it)
    if (it.slot) land({ [it.uid]: { fx: g.left - (g.rect.left + it.slot.x * cell), fy: g.top - (g.rect.top + it.slot.y * cell), bad: false } })
    setHeld(null)
  }

  function release() {
    const h = heldRef.current
    const it = h ? stock.find((s) => s.uid === h.uid) : undefined
    setHeld(null)
    if (!h || !it?.slot) return
    if (!h.lifted) {
      // A tap: pin the card.
      const el = gridRef.current?.querySelector(`[data-uid="${it.uid}"]`)
      if (el) onPin?.(anchorOf(it.uid, el))
      return
    }
    const g = geometry(h, it)
    const p = planDrop(game, h.uid, g.slot)
    const from = (s: Slot) => ({ fx: g.left - (g.rect.left + s.x * cell), fy: g.top - (g.rect.top + s.y * cell) })
    if (p.kind === 'blocked' || !onDrop(h.uid, g.slot.x, g.slot.y, h.rotated)) {
      play('error')
      land({ [it.uid]: { ...from(it.slot), bad: true } })
      return
    }
    play('snap')
    const entries: Record<string, Omit<Landing, 'n'>> = { [it.uid]: { ...from(p.slot), bad: false } }
    if (p.kind === 'swap') {
      const other = stock.find((s) => s.uid === p.otherUid)
      if (other?.slot) entries[other.uid] = { fx: (other.slot.x - p.otherSlot.x) * cell, fy: (other.slot.y - p.otherSlot.y) * cell, bad: false }
      window.setTimeout(() => play('snap', 3), 90)
    }
    land(entries)
  }

  // While an item is held, the whole window follows the pointer (the item may leave the shelf).
  useEffect(() => {
    if (!held) return
    const move = (e: PointerEvent) => {
      const h = heldRef.current
      if (!h) return
      const lifted = h.lifted || Math.abs(e.clientX / getUiScale() - h.sx) + Math.abs(e.clientY / getUiScale() - h.sy) > LIFT_PX
      if (lifted && !h.lifted) play('pickup')
      setHeld({ ...h, px: e.clientX / getUiScale(), py: e.clientY / getUiScale(), lifted })
    }
    const up = () => release()
    const key = (e: KeyboardEvent) => {
      const h = heldRef.current
      const it = h ? stock.find((s) => s.uid === h.uid) : undefined
      if (!h || !it) return
      if (e.key === 'r' || e.key === 'R') rotate()
      if (e.key === 'Escape') cancel(h, it)
    }
    const menu = (e: MouseEvent) => {
      if (!heldRef.current?.lifted) return
      e.preventDefault()
      rotate()
    }
    const wheel = (e: WheelEvent) => {
      if (!heldRef.current?.lifted) return
      e.preventDefault()
      rotate()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', key)
    window.addEventListener('contextmenu', menu)
    window.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', key)
      window.removeEventListener('contextmenu', menu)
      window.removeEventListener('wheel', wheel)
    }
  })

  // A tick each time the snap cell changes, so you feel the grid.
  useEffect(() => {
    const k = geo ? `${geo.slot.x},${geo.slot.y},${geo.slot.w}` : ''
    if (k && lastCell.current && k !== lastCell.current) play('tick')
    lastCell.current = k
  })

  // Keyboard when nothing is held: arrows nudge the selected item, R turns it in place.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (heldRef.current || e.target instanceof HTMLInputElement) return
      const it = stock.find((s) => s.uid === selected)
      if (!it?.slot) return
      const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      const d = step[e.key]
      if (d) {
        e.preventDefault()
        if (onDrop(it.uid, it.slot.x + d[0], it.slot.y + d[1], false)) play('snap')
        else play('error')
      } else if (e.key === 'r' || e.key === 'R') {
        if (onDrop(it.uid, it.slot.x, it.slot.y, true)) play('snap')
        else play('error')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  function onDown(e: React.PointerEvent, it: StockItem) {
    if (e.button !== 0 || !it.slot || heldRef.current) return
    e.preventDefault()
    const z = getUiScale()
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const rect = { left: box.left / z, top: box.top / z }
    const gbox = gridRef.current?.getBoundingClientRect()
    const grid = gbox ? { left: gbox.left / z, top: gbox.top / z } : undefined
    const cx = e.clientX / z
    const cy = e.clientY / z
    onSelect(it.uid)
    setHeld({
      uid: it.uid,
      rotated: false,
      gx: Math.max(0, Math.min(it.slot.w, (cx - rect.left) / cell)),
      gy: Math.max(0, Math.min(it.slot.h, (cy - rect.top) / cell)),
      px: cx,
      py: cy,
      sx: cx,
      sy: cy,
      lifted: false,
      rx: grid?.left ?? 0,
      ry: grid?.top ?? 0,
    })
  }

  const heldDef = item ? itemById(item.defId) : undefined
  const tone = plan?.kind === 'move' ? 'ok' : plan?.kind === 'swap' ? 'swap' : 'bad'

  return (
    <div
      ref={gridRef}
      className={`shelf${held?.lifted ? ' shelf--holding' : ''}`}
      style={{ width: size.cols * cell, height: size.rows * cell, backgroundSize: `${cell}px ${cell}px` }}
      aria-label="Prateleira"
    >
      <span className="shelf__window" style={{ width: size.cols * cell, height: WINDOW_ROWS * cell }}>
        VITRINE
      </span>
      {(['door', 'spotlight', 'register'] as readonly SpotId[]).map((id) => {
        const z = spotZones(size.cols)[id]
        const rule = WINDOW_SPOTS[id]
        return (
          <span key={id} className={`shelf__spot shelf__spot--${id}`} style={{ left: z.x * cell, top: z.y * cell, width: z.w * cell, height: z.h * cell }}>
            <b className="shelf__spotTag" data-tip={`${rule.name}: ${rule.hint}`}>
              <i aria-hidden="true">{rule.icon}</i>
              {rule.name}
            </b>
          </span>
        )
      })}
      {held?.lifted && item?.slot && (
        <div className="shelf__origin" style={{ left: item.slot.x * cell, top: item.slot.y * cell, width: item.slot.w * cell, height: item.slot.h * cell }} />
      )}
      {geo && plan && heldDef && (
        <div className={`shelf__ghost shelf__ghost--${tone}`} style={{ left: geo.slot.x * cell, top: geo.slot.y * cell, width: geo.slot.w * cell, height: geo.slot.h * cell }}>
          <ItemArt def={heldDef} framed={false} />
        </div>
      )}
      {plan?.kind === 'swap' && (
        <div className="shelf__ghost shelf__ghost--swapto" style={{ left: plan.otherSlot.x * cell, top: plan.otherSlot.y * cell, width: plan.otherSlot.w * cell, height: plan.otherSlot.h * cell }} />
      )}
      {stock.map((it) => {
        const def = itemById(it.defId)
        if (!def || !it.slot) return null
        const bonus = bonusFor(combos, it.uid)
        const spot = spotEffect(game, it, def)
        const isHeld = held?.lifted && held.uid === it.uid
        const l = landing[it.uid]
        const swapping = plan?.kind === 'swap' && plan.otherUid === it.uid
        return (
          <div
            key={it.uid}
            data-uid={it.uid}
            className={[
              'shelf-item rframe',
              `rar--${def.rarity}`,
              bonus > 0 ? 'shelf-item--combo' : '',
              spot ? `shelf-item--spot shelf-item--spot-${spot.id}` : '',
              selected === it.uid ? 'shelf-item--selected' : '',
              isHeld ? 'shelf-item--lifted' : '',
              swapping ? 'shelf-item--swapping' : '',
              l ? (l.bad ? 'shelf-item--bounce' : 'shelf-item--land') : '',
              it.repairDaysLeft > 0 ? 'shelf-item--repair' : '',
            ].join(' ')}
            style={{
              left: it.slot.x * cell,
              top: it.slot.y * cell,
              width: it.slot.w * cell,
              height: it.slot.h * cell,
              ['--fx' as string]: `${l?.fx ?? 0}px`,
              ['--fy' as string]: `${l?.fy ?? 0}px`,
            }}
            onPointerDown={(e) => {
              onHover?.(null)
              onDown(e, it)
            }}
            onPointerEnter={(e) => {
              if (!heldRef.current?.lifted && e.pointerType === 'mouse') onHover?.(anchorOf(it.uid, e.currentTarget))
            }}
            onPointerLeave={() => onHover?.(null)}
          >
            <ItemArt def={def} framed={false} />
            <RarityPips rarity={def.rarity} />
            {bonus > 0 && <span className="shelf-item__combo">+{Math.round(bonus * 100)}%</span>}
            {spot && (
              <span className="shelf-item__spot" aria-label={spot.name}>
                {spot.icon}
                {spot.price > 0 ? ` +${Math.round(spot.price * 100)}%` : ''}
              </span>
            )}
          </div>
        )
      })}
      {held?.lifted && item && heldDef && geo &&
        createPortal(
          <>
            <div
              className={`shelf-float rframe rar--${heldDef.rarity} shelf-float--${tone}`}
              style={{ left: geo.left, top: geo.top, width: dims(item, held.rotated).w * cell, height: dims(item, held.rotated).h * cell, ['--gx' as string]: `${held.gx * cell}px`, ['--gy' as string]: `${held.gy * cell}px` }}
            >
              <ItemArt def={heldDef} framed={false} />
              <RarityPips rarity={heldDef.rarity} />
            </div>
            <div className="shelf-hint" role="status">
              <span>{plan?.kind === 'swap' ? 'Solte para trocar de lugar' : plan?.kind === 'move' ? 'Solte para encaixar' : 'Não cabe aqui'}</span>
              <span className="shelf-hint__keys">R · clique direito · rodinha: girar</span>
              <span className="shelf-hint__keys">Esc: cancelar</span>
              <button
                type="button"
                className="btn btn--small shelf-hint__rotate"
                onPointerDown={(e) => {
                  e.stopPropagation()
                  rotate()
                }}
              >
                ↻ Girar
              </button>
            </div>
          </>,
          document.querySelector('.viewport') ?? document.body,
        )}
    </div>
  )
}
