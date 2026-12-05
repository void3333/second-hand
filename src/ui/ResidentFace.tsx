import { useState } from 'react'
import type { Resident } from '../store/residents'
import { residentMeta, residentPortrait } from '../store/residents'
import { assetUrl } from './format'
import { Picture } from './Picture'

type Face = 'neutral' | 'happy' | 'angry'

const RARITY_MARK: Readonly<Record<Resident['rarity'], string>> = { comum: '', incomum: '◆', raro: '◆◆', 'lendário': '★' }

/**
 * A resident's face with a name plate. Uses their own portrait when the art exists
 * (public/assets/characters/cast), otherwise the portrait of their type. Click: their card.
 */
export function ResidentFace({
  resident,
  face,
  typePortrait,
  size = 'medium',
  className = '',
}: {
  readonly resident: Resident | null
  readonly face: Face
  /** Fallback portrait name in assets/characters (e.g. seller-shady-a-angry). */
  readonly typePortrait: string
  readonly size?: 'small' | 'medium'
  readonly className?: string
}) {
  const [open, setOpen] = useState(false)
  const fallback = assetUrl('characters', typePortrait)
  if (!resident) return <Picture className={`portrait portrait--${size} ${className}`} src={fallback} alt="" category="pessoa" />
  return (
    <span className={`resident resident--${size} resident--${resident.rarity === 'lendário' ? 'legend' : resident.rarity === 'raro' ? 'rare' : 'plain'}`}>
      <button
        type="button"
        className="resident__btn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={`${resident.name}: clique para conhecer`}
      >
        <Picture
          key={face}
          className={`portrait portrait--${size} ${className}`}
          src={assetUrl('characters/cast', residentPortrait(resident, face))}
          fallback={fallback}
          alt={resident.name}
          category={resident.name}
        />
        {RARITY_MARK[resident.rarity] && <span className="resident__mark" aria-hidden="true">{RARITY_MARK[resident.rarity]}</span>}
      </button>
      {open && (
        <span className="resident__card" role="dialog" aria-label={resident.name} onClick={() => setOpen(false)}>
          <b>{resident.name}</b>
          <small>{residentMeta(resident)}</small>
          <span className="resident__traits">{resident.traits.join(' · ')}</span>
          <span className="resident__story">{resident.backstory}</span>
          <q>{resident.voice.catchphrases[0] ?? resident.voice.greeting}</q>
        </span>
      )}
    </span>
  )
}
