import { useState } from 'react'
import { CATEGORY_LABEL } from './format'

interface Props {
  readonly src: string
  readonly alt: string
  readonly className?: string
  /** Shown in the placeholder while the art does not exist yet. */
  readonly category?: string
}

/**
 * An image with a plain placeholder until the real art is generated.
 * The placeholder is a neutral block (no drawing), so missing art is obvious.
 */
export function Picture({ src, alt, className = '', category }: Props) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <div className={`placeholder ${className}`} role="img" aria-label={alt} title={alt}>
        <span>{category ? (CATEGORY_LABEL[category] ?? category) : 'sem arte'}</span>
      </div>
    )
  }
  return <img className={`sprite ${className}`} src={src} alt={alt} onError={() => setFailed(true)} draggable={false} />
}
