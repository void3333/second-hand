import type { ItemDef, Rarity } from '../sim'
import { itemImageUrl } from './format'
import { Picture } from './Picture'
import { TIERS, itemMeta } from './rarity'

/**
 * Item picture inside a rarity frame. Rarity is told by structure, not light: a solid strip,
 * an inner line from Rare up, corner brackets on Epic and Legendary, and pips. No glow or blur,
 * so it reads in grayscale and never covers the item. `framed={false}` when the parent is the frame.
 */
export function ItemArt({ def, className = '', framed = true }: { readonly def: ItemDef; readonly className?: string; readonly framed?: boolean }) {
  const pic = <Picture className={className} src={itemImageUrl(def.image)} alt={def.name} category={def.category} />
  if (!framed) return pic
  return (
    <span className={`rframe rar--${def.rarity}`}>
      {pic}
      <RarityPips rarity={def.rarity} />
    </span>
  )
}

/** Tiny pips in the corner of a frame (nothing for Common). */
export function RarityPips({ rarity }: { readonly rarity: Rarity }) {
  const n = TIERS[rarity].pips
  if (n <= 1) return null
  return (
    <span className="rpips" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  )
}

/** Rarity tag: solid label with five pips, readable on any background. */
export function RarityTag({ rarity }: { readonly rarity: Rarity }) {
  const tier = TIERS[rarity]
  return (
    <span className={`rtag rar--${rarity}`} title={`Raridade: ${tier.label} (${tier.pips} de 5)`}>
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
export function ItemMeta({ def, short = false }: { readonly def: ItemDef; readonly short?: boolean }) {
  const meta = itemMeta(def)
  return (
    <p className="imeta" title={meta.tags.map((t) => `#${t}`).join(' ') || undefined}>
      <span>{meta.year}</span>
      <span>{meta.origin}</span>
      {!short && meta.tags.map((t) => (
        <span key={t} className="imeta__tag">
          #{t}
        </span>
      ))}
    </p>
  )
}
