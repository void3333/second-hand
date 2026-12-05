import { useState } from 'react'
import { CATEGORY_LABEL, originalOf } from './format'

interface Props {
  readonly src: string
  readonly alt: string
  readonly className?: string
  /** Shown in the placeholder while the art does not exist yet. */
  readonly category?: string
  /** Tried when src does not exist yet (e.g. a resident's own portrait before its art is made). */
  readonly fallback?: string
}

/**
 * An image with a plain placeholder until the real art is generated.
 * The placeholder is a neutral block (no drawing), so missing art is obvious.
 */
export function Picture({ src, alt, className = '', category, fallback }: Props) {
  const [missing, setMissing] = useState<string | null>(null)
  if (fallback && missing === src) return <Picture src={fallback} alt={alt} className={className} category={category} />
  return <Img key={src} src={src} alt={alt} className={className} category={category} onMissing={fallback ? () => setMissing(src) : undefined} />
}

function Img({ src, alt, className = '', category, onMissing }: Props & { readonly onMissing?: () => void }) {
  const [failed, setFailed] = useState(false)
  const [useOriginal, setUseOriginal] = useState(false)
  if (failed) {
    return (
      <div className={`placeholder ${className}`} role="img" aria-label={alt} title={alt}>
        <span>{category ? (CATEGORY_LABEL[category] ?? category) : 'sem arte'}</span>
      </div>
    )
  }
  return <img className={`sprite ${className}`} src={useOriginal ? originalOf(src) : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => (useOriginal || originalOf(src) === src ? (onMissing ? onMissing() : setFailed(true)) : setUseOriginal(true))}
      draggable={false}
    />
}
