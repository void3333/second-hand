import { useRef } from 'react'
import type { PointerEvent } from 'react'
import { play } from '../audio/engine'
import type { ItemDef } from '../sim'
import { itemImageUrl } from './format'
import { Picture } from './Picture'
import { TIERS, itemMeta } from './rarity'

/** Item picture with a rarity aura behind it (none for common, rays and sparkles for legendary). */
export function ItemArt({ def, className = '' }: { readonly def: ItemDef; readonly className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  // Balatro-style: the picture leans toward the pointer; rarer tiers lean more and shine.
  const tilt = (e: PointerEvent<HTMLSpanElement>) => {
    const el = ref.current
    if (!el || def.rarity === 'common') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / Math.max(1, r.width) - 0.5
    const y = (e.clientY - r.top) / Math.max(1, r.height) - 0.5
    el.style.setProperty('--rx', `${(-y * 22).toFixed(1)}deg`)
    el.style.setProperty('--ry', `${(x * 22).toFixed(1)}deg`)
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(0)}%`)
  }
  const reset = () => {
    ref.current?.style.setProperty('--rx', '0deg')
    ref.current?.style.setProperty('--ry', '0deg')
  }
  return (
    <span ref={ref} className={`itemart rar--${def.rarity}`} onPointerMove={tilt} onPointerLeave={reset} onPointerEnter={() => def.rarity !== 'common' && play('tick')}>
      <span className="itemart__aura" aria-hidden="true" />
      <span className="itemart__card">
        <Picture className={className} src={itemImageUrl(def.image)} alt={def.name} category={def.category} />
        <span className="itemart__shine" aria-hidden="true" />
      </span>
      {(def.rarity === 'epic' || def.rarity === 'legendary') && (
        <span className="itemart__sparks" aria-hidden="true">
          <i /><i /><i />
        </span>
      )}
    </span>
  )
}

/** Rarity tag: colored label with five pips, as in loot games. */
export function RarityTag({ rarity }: { readonly rarity: ItemDef['rarity'] }) {
  const tier = TIERS[rarity]
  return (
    <span className={`rtag rar--${rarity}`} title={`Raridade: ${tier.label}`}>
      <span className="rtag__pips" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={n <= tier.pips ? 'on' : ''} />
        ))}
      </span>
      {tier.label}
    </span>
  )
}

/** Year, origin and tags (collector's card). */
export function ItemMeta({ def }: { readonly def: ItemDef }) {
  const meta = itemMeta(def)
  return (
    <p className="imeta" title={meta.derived ? 'Metadados provisórios (derivados do item)' : undefined}>
      <span>{meta.year}</span>
      <span>{meta.origin}</span>
      {meta.tags.map((t) => (
        <span key={t} className="imeta__tag">
          #{t}
        </span>
      ))}
    </p>
  )
}
