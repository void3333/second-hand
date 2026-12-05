import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { WINDOW_SPOTS, inWindow, spotEffect, spotOf } from '../sim'
import type { StockItem } from '../sim'
import { bonusFor, findCombos, repairCostFor, repairDays, repairDaysFor, scrapValue, shelfScore, shelfSize } from '../sim'
import { itemById } from '../store/catalog'
import { repairCost, useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { Icon } from './Icon'
import { ItemCard } from './ItemCard'
import { getUiScale } from './uiScale'
import { ShelfGrid } from './ShelfGrid'
import type { ShelfAnchor } from './ShelfGrid'


/**
 * Cell size that makes the whole shelf fit its box (no scrolling, ever): measured from the
 * container, so it adapts to the window and to bigger shelves after upgrades.
 */
function useFitCell(cols: number, rows: number): { ref: (el: HTMLDivElement | null) => void; cell: number } {
  const [box, setBox] = useState({ w: 0, h: 0 })
  const observer = useRef<ResizeObserver | null>(null)
  const ref = (el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    if (!el || typeof ResizeObserver === 'undefined') return
    observer.current = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      setBox((old) => (Math.abs(old.w - width) < 1 && Math.abs(old.h - height) < 1 ? old : { w: width, h: height }))
    })
    observer.current.observe(el)
  }
  useEffect(() => () => observer.current?.disconnect(), [])
  if (box.w === 0 || box.h === 0 || cols === 0 || rows === 0) return { ref, cell: 24 }
  // Fits both ways (minus the shelf frame), so the whole shelf is always in view.
  const cell = Math.floor(Math.min((box.w - 8) / cols, (box.h - 8) / rows))
  return { ref, cell: Math.max(10, Math.min(72, cell)) }
}

/** The buttons of a pinned card. */
function UnitActions({ item, onRotate }: { readonly item: StockItem; readonly onRotate: () => void }) {
  const def = itemById(item.defId)
  const inspect = useGameStore((s) => s.inspect)
  const repair = useGameStore((s) => s.repair)
  const scrap = useGameStore((s) => s.scrap)
  const finding = useGameStore((s) => s.findings[item.uid])
  const days = useGameStore((s) => repairDaysFor(s.game, repairDays(s.game)))
  const cost = useGameStore((s) => (def ? repairCostFor(s.game, repairCost(def)) : 0))
  if (!def) return null
  const inRepair = item.repairDaysLeft > 0
  return (
    <>
      <button type="button" className="btn btn--small" onClick={onRotate} data-tip="Girar (tecla R)">
        Girar
      </button>
      {!finding && !item.repaired && (
        <button type="button" className="btn btn--small btn--primary" onClick={() => inspect(item.uid)}>
          Inspecionar
        </button>
      )}
      {finding === 'defect' && !inRepair && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => repair(item.uid)}>
          Reparar ({formatMoney(cost)}, {days} d)
        </button>
      )}
      {(finding === 'fake' || finding === 'stolen') && !inRepair && (
        <button type="button" className="btn btn--small btn--danger" onClick={() => scrap(item.uid)}>
          Ferro-velho (+{formatMoney(scrapValue(def))})
        </button>
      )}
    </>
  )
}

/** Badges about where the unit sits now: combo, spot, repair. */
function UnitBadges({ item, bonus }: { readonly item: StockItem; readonly bonus: number }) {
  const def = itemById(item.defId)
  const game = useGameStore((s) => s.game)
  if (!def) return null
  const spotId = spotOf(game, item)
  const spot = spotEffect(game, item, def)
  const inRepair = item.repairDaysLeft > 0
  if (!(bonus > 0) && !inWindow(item) && !spotId && !inRepair) return null
  return (
    <div className="badges">
      {bonus > 0 && <span className="badge badge--combo">combo +{Math.round(bonus * 100)}%</span>}
      {inWindow(item) && <span className="badge badge--window">na vitrine</span>}
      {spotId && (spot ? (
        <span className="badge badge--spot">{spot.icon} {spot.name}{spot.price > 0 ? ` +${Math.round(spot.price * 100)}%` : ''}</span>
      ) : (
        <span className="badge badge--spotoff">{WINDOW_SPOTS[spotId].icon} {WINDOW_SPOTS[spotId].name}: não combina</span>
      ))}
      {inRepair && <span className="badge badge--repair"><Icon name="badge-repair" />em reparo · {item.repairDaysLeft} d</span>}
    </div>
  )
}

const CARD_W = 300

/** Places the card beside the item: to the right when there is room, else to the left. */
function cardPos(a: ShelfAnchor): { left: number; top: number } {
  const z = getUiScale()
  const vw = window.innerWidth / z
  const vh = window.innerHeight / z
  const left = a.right + 12 + CARD_W < vw ? a.right + 12 : Math.max(8, a.left - 12 - CARD_W)
  const top = Math.max(8, Math.min(vh - 540, a.top - 40))
  return { left, top }
}

export function StockPanel() {
  const stock = useGameStore((s) => s.game.stock)
  const capacity = useGameStore((s) => s.game.capacity)
  const game = useGameStore((s) => s.game)
  const findings = useGameStore((s) => s.findings)
  const moveStock = useGameStore((s) => s.moveStock)
  const arrange = useGameStore((s) => s.arrange)
  const size = shelfSize(capacity)
  const { ref: fitRef, cell: CELL } = useFitCell(size.cols, size.rows)
  const [pinned, setPinned] = useState<ShelfAnchor | null>(null)
  const [hover, setHover] = useState<ShelfAnchor | null>(null)
  const combos = useMemo(() => findCombos(stock, (id) => itemById(id)), [stock])
  const score = shelfScore(game, (id) => itemById(id))

  /** Rotates a unit in place (anchored at its top-left cell). */
  function rotateInPlace(item: StockItem | undefined) {
    if (item?.slot) moveStock(item.uid, item.slot.x, item.slot.y, true)
  }

  // Esc or a click outside the shelf and the card unpins it.
  useEffect(() => {
    if (!pinned) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(null)
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null
      if (!t?.closest('.icard--pinned, .shelf-item')) setPinned(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [pinned])

  // A pinned card stays up (with its buttons) while the mouse travels to it.
  const shown = pinned ?? hover
  const unit = shown ? stock.find((s) => s.uid === shown.uid) : undefined
  const def = unit ? itemById(unit.defId) : undefined
  const viewport = typeof document === 'undefined' ? null : (document.querySelector('.viewport') ?? document.body)

  return (
    <section className="window stock" aria-label="Estoque">
      <div className="titlebar">
        Estoque ({stock.length}/{capacity})
      </div>
      <div className="shelf-bar">
        <span data-tip="Cobertura da prateleira e itens em combo">
          Nota de arrumação: <b>{score.score}</b> (espaço {score.fill}% · combos {score.grouped}%)
        </span>
        <span className="shelf-bar__hint">mouse em cima: carta · clique: fixa · arraste: move · R: gira</span>
        <button type="button" className="btn btn--small" onClick={arrange} data-tip="Arrumar por categoria">
          Arrumar
        </button>
      </div>
      <div className="shelf-body">
        <div className="shelf-fit" ref={fitRef}>
          <ShelfGrid
            game={game}
            stock={stock}
            size={size}
            cell={CELL}
            combos={combos}
            selected={pinned?.uid ?? null}
            onSelect={() => undefined}
            onDrop={moveStock}
            onHover={setHover}
            onPin={(a) => setPinned((old) => (old?.uid === a.uid ? null : a))}
          />
          {stock.length === 0 && <p className="shelf-empty">Prateleira vazia. Compre itens no balcão e arraste para arrumar.</p>}
        </div>
      </div>
      {shown && unit && def && viewport &&
        createPortal(
          <ItemCard
            key={unit.uid}
            def={def}
            unit={unit}
            finding={findings[unit.uid]}
            className={`icard--float${pinned ? ' icard--pinned' : ''}`}
            style={{ ...cardPos(shown), width: CARD_W }}
            extra={<UnitBadges item={unit} bonus={bonusFor(combos, unit.uid)} />}
            actions={pinned ? <UnitActions item={unit} onRotate={() => rotateInPlace(unit)} /> : undefined}
          />,
          viewport,
        )}
    </section>
  )
}
