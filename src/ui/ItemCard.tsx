import type { CSSProperties, ReactNode } from 'react'
import { WINDOW_SPOTS, footprintOf, SUB } from '../sim'
import type { Finding, ItemDef, StockItem } from '../sim'
import type { SpotId } from '../sim'
import { CONDITION_LABEL, cardLook } from './cardLook'
import { flavorFor, provenanceOf } from './flavor'
import { CATEGORY_LABEL, formatMoney } from './format'
import { ItemArt, RarityTag } from './ItemArt'
import { itemMeta } from './rarity'

const FINDING_LINE: Readonly<Record<Finding, string>> = {
  defect: 'Inspeção: achou defeito',
  fake: 'Inspeção: é falso',
  stolen: 'Inspeção: cheiro de roubado',
  nothing: 'Inspeção: sem sinais',
}

/** Spots this item would shine on (by the spot rules, not by where it sits now). */
function idealSpots(def: ItemDef): readonly SpotId[] {
  return (Object.keys(WINDOW_SPOTS) as SpotId[]).filter((id) => WINDOW_SPOTS[id].fits(def))
}

interface Props {
  readonly def: ItemDef
  readonly unit: StockItem | null
  readonly finding?: Finding
  /** Badges about where it sits now (combo, spot). */
  readonly extra?: ReactNode
  /** Buttons (inspect, repair...) when the card is pinned. */
  readonly actions?: ReactNode
  readonly className?: string
  readonly style?: CSSProperties
}

/**
 * The item's card: big art, every fact a collector wants, a line of flavor, and a look of its
 * own (see cardLook). Rare pieces shine; junk comes stained and torn.
 */
export function ItemCard({ def, unit, finding, extra, actions, className = '', style }: Props) {
  const look = cardLook(def, unit, finding)
  const meta = itemMeta(def)
  const size = footprintOf(def)
  const spots = idealSpots(def)
  const serial = String(hashSerial(def.id)).padStart(4, '0')
  const flavor = flavorFor(def.id, unit?.uid ?? '', def.category, def.rarity, look.condition, def.name)
  const prov = unit ? provenanceOf(unit, def.category, def.rarity) : null
  const profit = unit && unit.paid > 0 ? def.basePrice - unit.paid : null

  return (
    <article
      className={[
        'icard',
        `rar--${def.rarity}`,
        `icard--${look.frame}`,
        `icard--${look.condition}`,
        `icard--grime${look.grime}`,
        `icard--pat${look.pattern}`,
        `icard--orn${look.ornament}`,
        look.foil ? 'icard--foil' : '',
        look.holo ? 'icard--holo' : '',
        look.crease ? 'icard--crease' : '',
        look.tear !== null ? `icard--tear${look.tear}` : '',
        className,
      ].join(' ')}
      style={{ ...style, ['--hue' as string]: look.hue, ['--tilt' as string]: `${look.tilt}deg` }}
      aria-label={`${def.name}, ${CONDITION_LABEL[look.condition]}`}
    >
      <div className="icard__inner">
        <header className="icard__top">
          <span className="icard__cat">{CATEGORY_LABEL[def.category] ?? def.category}</span>
          <span className="icard__serial">Nº {serial}</span>
        </header>
        <h3 className="icard__name">{def.name}</h3>
        <div className="icard__art">
          <ItemArt def={def} framed={false} />
          {look.stamp && <span className={`icard__stamp icard__stamp--${look.condition}`}>{look.stamp}</span>}
          {/* Wear marks live on the picture, never over the text. */}
          {look.stains.map((st, i) => (
            <i
              key={i}
              className={`icard__stain icard__stain--${st.kind}`}
              style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.size, height: st.size * 0.8, transform: `translate(-50%, -50%) rotate(${st.rot}deg)` }}
              aria-hidden="true"
            />
          ))}
          {look.crack && <i className="icard__crack" aria-hidden="true" />}
          {look.tape && <i className="icard__tape" aria-hidden="true" />}
        </div>
        <div className="icard__row">
          <RarityTag rarity={def.rarity} />
          <span className={`icard__cond icard__cond--${look.condition}`}>{CONDITION_LABEL[look.condition]}</span>
        </div>
        <dl className="icard__facts">
          <div><dt>Ano</dt><dd>{meta.year}</dd></div>
          <div><dt>Origem</dt><dd>{meta.origin}</dd></div>
          <div><dt>Tabela</dt><dd>{formatMoney(def.basePrice)}</dd></div>
          {unit && <div><dt>Pago</dt><dd>{unit.paid === 0 ? 'achado' : formatMoney(unit.paid)}</dd></div>}
          {profit !== null && (
            <div><dt>Margem</dt><dd className={profit >= 0 ? 'icard__up' : 'icard__down'}>{profit >= 0 ? '+' : '−'}{formatMoney(Math.abs(profit))}</dd></div>
          )}
          <div><dt>Tamanho</dt><dd>{size.w / SUB}×{size.h / SUB}</dd></div>
        </dl>
        {spots.length > 0 && (
          <p className="icard__spots">
            Brilha em: {spots.map((id) => `${WINDOW_SPOTS[id].icon} ${WINDOW_SPOTS[id].name}`).join(' · ')}
          </p>
        )}
        {meta.tags.length > 0 && (
          <p className="icard__tags">
            {meta.tags.map((t) => (
              <span key={t}>#{t}</span>
            ))}
          </p>
        )}
        {prov && (
          <p className="icard__prov">
            <span>{prov.origin}</span> <span className="icard__wear">{prov.wear}</span>
            {prov.secret && <span className="icard__secret"> {prov.secret}</span>}
          </p>
        )}
        {finding && <p className={`icard__finding icard__finding--${finding}`}>{FINDING_LINE[finding]}</p>}
        {extra && <div className="icard__extra">{extra}</div>}
        <p className="icard__flavor">“{flavor}”</p>
        {actions && <div className="icard__actions">{actions}</div>}
      </div>
      {look.holo && <i className="icard__holo" aria-hidden="true" />}
      {look.foil && <i className="icard__shine" aria-hidden="true" />}
    </article>
  )
}

function hashSerial(id: string): number {
  const n = Number(id.replace(/\D/g, ''))
  return Number.isFinite(n) && n > 0 ? n : id.length * 97
}
