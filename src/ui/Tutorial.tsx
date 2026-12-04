import { useGameStore } from '../store/gameStore'
import { TUTORIAL } from '../store/tutorial'
import { assetUrl } from './format'
import { Picture } from './Picture'

/** Tio Zé's guided steps, pinned over the bottom bar. Skippable. */
export function Tutorial() {
  const on = useGameStore((s) => s.tutorialOn)
  const stepIndex = useGameStore((s) => s.tutorialStep)
  const next = useGameStore((s) => s.tutorialNext)
  const skip = useGameStore((s) => s.tutorialSkip)
  const step = TUTORIAL[stepIndex]
  if (!on || !step) return null
  const manual = !step.done
  const last = stepIndex === TUTORIAL.length - 1

  return (
    <aside className="tutorial window" aria-label="Dica do Tio Zé">
      <Picture className="portrait portrait--small" src={assetUrl('characters', 'tio-ze-neutral')} alt="Tio Zé" category="Tio Zé" />
      <div className="tutorial__main">
        <p className="tutorial__text">{step.text}</p>
        <div className="button-row">
          {manual && (
            <button type="button" className="btn btn--small btn--primary" onClick={last ? skip : next}>
              {last ? 'Entendi' : 'Próximo'}
            </button>
          )}
          <button type="button" className="btn btn--small" onClick={skip}>
            Pular tutorial
          </button>
          <span className="small">
            {stepIndex + 1}/{TUTORIAL.length}
          </span>
        </div>
      </div>
    </aside>
  )
}
