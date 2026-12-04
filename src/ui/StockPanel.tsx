import type { Finding, StockItem } from '../sim'
import { repairDays, scrapValue } from '../sim'
import { itemById } from '../store/catalog'
import { repairCost, useGameStore } from '../store/gameStore'
import { formatMoney, itemImageUrl } from './format'
import { Picture } from './Picture'

const FINDING_BADGE: Record<Finding, string> = {
  defect: 'suspeito: defeito',
  fake: 'suspeito: falso',
  stolen: 'suspeito: roubado',
  nothing: 'sem sinais',
}

function StockCard({ item }: { readonly item: StockItem }) {
  const def = itemById(item.defId)
  const inspect = useGameStore((s) => s.inspect)
  const repair = useGameStore((s) => s.repair)
  const scrap = useGameStore((s) => s.scrap)
  const finding = useGameStore((s) => s.findings[item.uid])
  const days = useGameStore((s) => repairDays(s.game))
  if (!def) return null
  const inRepair = item.repairDaysLeft > 0

  return (
    <article className={`card rarity-edge--${def.rarity}${finding && finding !== 'nothing' && !item.repaired ? ` card--${finding}` : ''}`}>
      <Picture src={itemImageUrl(def.image)} alt={def.name} category={def.category} />
      <h3 className="card__name">{def.name}</h3>
      <p className="card__paid">
        Pago {item.paid === 0 ? 'nada (achado)' : formatMoney(item.paid)} · tabela {formatMoney(def.basePrice)}
      </p>
      <div className="badges">
        {inRepair && <span className="badge badge--repair">em reparo · {item.repairDaysLeft} d</span>}
        {item.repaired && <span className="badge badge--done">reparado</span>}
        {finding && !item.repaired && (
          <span className={`badge badge--${finding}`}>{FINDING_BADGE[finding]}</span>
        )}
      </div>
      {!finding && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => inspect(item.uid)}>
          Inspecionar
        </button>
      )}
      {finding === 'defect' && !inRepair && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => repair(item.uid)}>
          Reparar ({formatMoney(repairCost(def))}, {days} d)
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

export function StockPanel() {
  const stock = useGameStore((s) => s.game.stock)
  const capacity = useGameStore((s) => s.game.capacity)
  const empty = Math.max(0, capacity - stock.length)

  return (
    <section className="window stock" aria-label="Estoque">
      <div className="titlebar">
        Estoque ({stock.length}/{capacity})
      </div>
      <div className="grid">
        {stock.map((item) => (
          <StockCard key={item.uid} item={item} />
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <div key={`empty-${i}`} className="card card--empty">
            vazio
          </div>
        ))}
      </div>
    </section>
  )
}
