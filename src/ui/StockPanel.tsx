import { useEffect, useMemo, useRef, useState } from 'react'
import { WINDOW_SPOTS, inWindow, spotEffect, spotOf } from '../sim'
import type { Finding, StockItem } from '../sim'
import { bonusFor, findCombos, repairCostFor, repairDays, repairDaysFor, scrapValue, shelfScore, shelfSize } from '../sim'
import { itemById } from '../store/catalog'
import { repairCost, useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { Icon } from './Icon'
import { ItemArt, ItemMeta, RarityTag } from './ItemArt'
import { ShelfGrid } from './ShelfGrid'

const FINDING_BADGE: Record<Finding, string> = {
  defect: 'suspeito: defeito',
  fake: 'suspeito: falso',
  stolen: 'suspeito: roubado',
  nothing: 'sem sinais',
}

/** Cell size follows the screen: small on tablets, bigger on a full-HD monitor. */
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
  if (box.w === 0 || box.h === 0) return { ref, cell: typeof window === 'undefined' || window.innerWidth >= 1500 ? 80 : 64 }
  // minus the shelf frame (border + padding) so the last column never clips
  // Fits the width; the shelf scrolls down when it is taller than the panel.
  void rows
  const cell = Math.floor((box.w - 8) / cols)
  return { ref, cell: Math.max(14, Math.min(48, cell)) }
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
  const game = useGameStore.getState().game
  const spotId = spotOf(game, item)
  const spot = spotEffect(game, item, def)

  return (
    <article className={`card rcard rar--${def.rarity}${finding && finding !== 'nothing' && !item.repaired ? ` card--${finding}` : ''}`}>
      <ItemArt def={def} />
      <h3 className="card__name">{def.name}</h3>
      <RarityTag rarity={def.rarity} />
      <ItemMeta def={def} short />
      <p className="card__paid">
        pago {item.paid === 0 ? 'achado' : formatMoney(item.paid)} · tabela {formatMoney(def.basePrice)}
      </p>
      <div className="badges">
        {bonus > 0 && <span className="badge badge--combo">combo +{Math.round(bonus * 100)}%</span>}
        {inWindow(item) && <span className="badge badge--window">na vitrine</span>}
        {spotId && (spot ? (
          <span className="badge badge--spot" title={spot.hint}>{spot.icon} {spot.name}{spot.price > 0 ? ` +${Math.round(spot.price * 100)}%` : ''}</span>
        ) : (
          <span className="badge badge--spotoff" title={WINDOW_SPOTS[spotId].hint}>{WINDOW_SPOTS[spotId].icon} {WINDOW_SPOTS[spotId].name}: não combina</span>
        ))}
        {inRepair && <span className="badge badge--repair"><Icon name="badge-repair" />em reparo · {item.repairDaysLeft} d</span>}
        {item.repaired && <span className="badge badge--done">reparado</span>}
        {finding && !item.repaired && (
          <span className={`badge badge--${finding}`}>{finding !== 'nothing' && <Icon name={`badge-${finding}`} />}{FINDING_BADGE[finding]}</span>
        )}
      </div>
      <div className="card__actions">
      <button type="button" className="btn btn--small" onClick={onRotate} title="Girar (tecla R)">
        Girar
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
      </div>
    </article>
  )
}

export function StockPanel() {
  const stock = useGameStore((s) => s.game.stock)
  const capacity = useGameStore((s) => s.game.capacity)
  const game = useGameStore((s) => s.game)
  const moveStock = useGameStore((s) => s.moveStock)
  const arrange = useGameStore((s) => s.arrange)
  const size = shelfSize(capacity)
  const { ref: fitRef, cell: CELL } = useFitCell(size.cols, size.rows)
  const [selected, setSelected] = useState<string | null>(null)
  const combos = useMemo(() => findCombos(stock, (id) => itemById(id)), [stock])
  const score = shelfScore(game, (id) => itemById(id))
  const current = stock.find((s) => s.uid === selected) ?? stock[0]

  /** Rotates a unit in place (anchored at its top-left cell). */
  function rotateInPlace(item: StockItem | undefined) {
    if (item?.slot) moveStock(item.uid, item.slot.x, item.slot.y, true)
  }

  return (
    <section className="window stock" aria-label="Estoque">
      <div className="titlebar">
        Estoque ({stock.length}/{capacity})
      </div>
      <div className="shelf-bar">
        <span title="Cobertura da prateleira e itens em combo">
          Nota de arrumação: <b>{score.score}</b> (espaço {score.fill}% · combos {score.grouped}%)
        </span>
        <button type="button" className="btn btn--small" onClick={arrange} title="Arrumar por categoria">
          Arrumar
        </button>
      </div>
      <div className="shelf-body">
        <div className="shelf-scroll" ref={fitRef} title="Arraste para mover. R gira. Itens iguais lado a lado vendem mais caro; a fileira de cima é a vitrine.">
          <ShelfGrid game={game} stock={stock} size={size} cell={CELL} combos={combos} selected={current?.uid ?? null} onSelect={setSelected} onDrop={moveStock} />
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
        </div>
      </div>
    </section>
  )
}
