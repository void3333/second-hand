import type { ReactNode } from 'react'

export type BalloonKind = 'say' | 'shout' | 'think' | 'whisper'

interface Props {
  readonly kind?: BalloonKind
  /** Where the little tail points. */
  readonly tail?: 'left' | 'right' | 'down' | 'none'
  readonly children: ReactNode
  readonly className?: string
}

/**
 * A manga-style balloon: speech, shout (spiky), thought (cloud) or whisper (dashed).
 * Pure CSS so it works on any tier; the look is in game.css (.balloon*).
 */
export function SpeechBalloon({ kind = 'say', tail = 'down', children, className = '' }: Props) {
  return (
    <div className={`balloon balloon--${kind} balloon--tail-${tail} ${className}`.trim()}>
      <div className="balloon__body">{children}</div>
    </div>
  )
}
