import { useEffect, useMemo, useRef, useState } from 'react'
import type { Finding, StockItem } from '../sim'
import { bonusFor, findCombos, repairCostFor, repairDays, repairDaysFor, scrapValue, shelfScore, shelfSize } from '../sim'
import { itemById } from '../store/catalog'
import { repairCost, useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { play } from '../audio/engine'
import { Icon } from './Icon'
import { ItemArt, ItemMeta, RarityPips, RarityTag } from './ItemArt'

const FINDING_BADGE: Record<Finding, string> = {
  defect: 'suspeito: defeito',
  fake: 'suspeito: falso',
  stolen: 'suspeito: roubado',
  nothing: 'sem sinais',
}

/** Cell size follows the screen: small on tablets, bigger on a full-HD monitor. */
function useCell(): number {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth))
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return width >= 1800 ? 120 : width >= 1500 ? 96 : width >= 1200 ? 80 : 64
}

function StockCard({ item, bonus, onRotate }: { readonly item: StockItem; readonly bonus: number; readonly onRotate: () => void }) {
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
    <article className={`card rcard rar--${def.rarity}${finding && finding !== 'nothing' && !item.repaired ? ` card--${finding}` : ''}`}>
      <ItemArt def={def} />
      <h3 className="card__name">{def.name}</h3>
      <RarityTag rarity={def.rarity} />
      <ItemMeta def={def} />
      <p className="card__paid">
        Pago {item.paid === 0 ? 'nada (achado)' : formatMoney(item.paid)} · tabela {formatMoney(def.basePrice)}
      </p>
      <div className="badges">
        {bonus > 0 && <span className="badge badge--combo">combo +{Math.round(bonus * 100)}%</span>}
        {item.slot && item.slot.y === 0 && <span className="badge badge--window">na vitrine</span>}
        {inRepair && <span className="badge badge--repair"><Icon name="badge-repair" />em reparo · {item.repairDaysLeft} d</span>}
        {item.repaired && <span className="badge badge--done">reparado</span>}
        {finding && !item.repaired && (
          <span className={`badge badge--${finding}`}>{finding !== 'nothing' && <Icon name={`badge-${finding}`} />}{FINDING_BADGE[finding]}</span>
        )}
      </div>
      <button type="button" className="btn btn--small" onClick={onRotate}>
        Girar (R)
      </button>
      {!finding && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => inspect(item.uid)}>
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
    </article>
  )
}

interface Drag {
  readonly uid: string
  readonly dx: number
  readonly dy: number
  readonly rotated: boolean
  readonly moved: boolean
}

export function StockPanel() {
  const stock = useGameStore((s) => s.game.stock)
  const capacity = useGameStore((s) => s.game.capacity)
  const game = useGameStore((s) => s.game)
  const moveStock = useGameStore((s) => s.moveStock)
  const arrange = useGameStore((s) => s.arrange)
  const size = shelfSize(capacity)
  const CELL = useCell()
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const origin = useRef({ x: 0, y: 0 })
  const dragRef = useRef<Drag | null>(null)
  /** Keeps the ref in step with the state so fast pointer events never read a stale drag. */
  function setDragNow(d: Drag | null) {
    dragRef.current = d
    setDrag(d)
  }

  const combos = useMemo(() => findCombos(stock, (id) => itemById(id)), [stock])
  const score = shelfScore(game, (id) => itemById(id))
  const current = stock.find((s) => s.uid === selected) ?? stock[0]

  /** Rotates a unit in place (anchored at its top-left cell). */
  function rotateInPlace(item: StockItem | undefined) {
    if (item?.slot) moveStock(item.uid, item.slot.x, item.slot.y, true)
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'r' && e.key !== 'R') return
      if (e.target instanceof HTMLInputElement) return
      const d = dragRef.current
      if (d) setDragNow({ ...d, rotated: !d.rotated })
      else rotateInPlace(stock.find((s) => s.uid === selected) ?? stock[0])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function onDown(e: React.PointerEvent<HTMLDivElement>, item: StockItem) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    play('pickup')
    origin.current = { x: e.clientX, y: e.clientY }
    setSelected(item.uid)
    setDragNow({ uid: item.uid, dx: 0, dy: 0, rotated: false, moved: false })
  }

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - origin.current.x
    const dy = e.clientY - origin.current.y
    setDragNow({ ...d, dx, dy, moved: d.moved || Math.abs(dx) + Math.abs(dy) > 6 })
  }

  function target(d: Drag, item: StockItem, cell: number) {
    const slot = item.slot
    if (!slot) return null
    const w = d.rotated ? slot.h : slot.w
    const h = d.rotated ? slot.w : slot.h
    const x = Math.round(slot.x + d.dx / cell)
    const y = Math.round(slot.y + d.dy / cell)
    return { x, y, w, h }
  }

  function onUp(item: StockItem) {
    const d = dragRef.current
    setDragNow(null)
    if (!d || !d.moved) return
    const t = target(d, item, CELL)
    if (t) moveStock(item.uid, t.x, t.y, d.rotated)
  }

  const ghost = (() => {
    const item = drag && drag.moved ? stock.find((s) => s.uid === drag.uid) : undefined
    if (!drag || !item?.slot) return null
    const t = target(drag, item, CELL)
    if (!t) return null
    const others = stock.filter((s) => s.uid !== item.uid && s.slot).map((s) => s.slot as NonNullable<StockItem['slot']>)
    const ok = t.x >= 0 && t.y >= 0 && t.x + t.w <= size.cols && t.y + t.h <= size.rows &&
      !others.some((o) => t.x < o.x + o.w && o.x < t.x + t.w && t.y < o.y + o.h && o.y < t.y + t.h)
    return { ...t, ok }
  })()

  return (
    <section className="window stock" aria-label="Estoque">
      <div className="titlebar">
        Estoque ({stock.length}/{capacity})
      </div>
      <div className="shelf-bar">
        <span title="Cobertura da prateleira e itens em combo">
          Nota de arrumação: <b>{score.score}</b> (espaço {score.fill}% · combos {score.grouped}%)
        </span>
        <button type="button" className="btn btn--small" onClick={arrange}>
          Arrumar por categoria
        </button>
      </div>
      <div className="shelf-body">
        <div className="shelf-scroll">
          <div
            className="shelf"
            style={{ width: size.cols * CELL, height: size.rows * CELL, backgroundSize: `${CELL}px ${CELL}px` }}
            aria-label="Prateleira"
          >
            <span className="shelf__window" style={{ width: size.cols * CELL, height: CELL }}>
              VITRINE
            </span>
            {ghost && (
              <div
                className={`shelf__ghost shelf__ghost--${ghost.ok ? 'ok' : 'bad'}`}
                style={{ left: ghost.x * CELL, top: ghost.y * CELL, width: ghost.w * CELL, height: ghost.h * CELL }}
              />
            )}
            {stock.map((item) => {
              const def = itemById(item.defId)
              if (!def || !item.slot) return null
              const dragging = drag?.uid === item.uid && drag.moved
              const bonus = bonusFor(combos, item.uid)
              const w = dragging && drag.rotated ? item.slot.h : item.slot.w
              const h = dragging && drag.rotated ? item.slot.w : item.slot.h
              return (
                <div
                  key={item.uid}
                  className={`shelf-item rframe rar--${def.rarity}${bonus > 0 ? ' shelf-item--combo' : ''}${current?.uid === item.uid ? ' shelf-item--selected' : ''}${dragging ? ' shelf-item--drag' : ''}${item.repairDaysLeft > 0 ? ' shelf-item--repair' : ''}`}
                  style={{
                    left: item.slot.x * CELL,
                    top: item.slot.y * CELL,
                    width: w * CELL,
                    height: h * CELL,
                    transform: dragging ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
                  }}
                  title={def.name}
                  onPointerDown={(e) => onDown(e, item)}
                  onPointerMove={onMove}
                  onPointerUp={() => onUp(item)}
                  onPointerCancel={() => setDragNow(null)}
                >
                  <ItemArt def={def} framed={false} />
                  <RarityPips rarity={def.rarity} />
                  {bonus > 0 && <span className="shelf-item__combo">+{Math.round(bonus * 100)}%</span>}
                </div>
              )
            })}
          </div>
        </div>
        <div className="shelf-detail">
          {current ? (
            <StockCard
              key={current.uid}
              item={current}
              bonus={bonusFor(combos, current.uid)}
              onRotate={() => rotateInPlace(current)}
            />
          ) : (
            <p className="shelf-detail__empty">Prateleira vazia. Compre itens no balcão e arraste para arrumar.</p>
          )}
          <p className="shelf-detail__hint">Arraste para mover. R gira. Itens iguais lado a lado vendem mais caro; a fileira de cima é a vitrine.</p>
        </div>
      </div>
    </section>
  )
}
