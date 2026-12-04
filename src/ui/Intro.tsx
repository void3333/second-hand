import { useEffect, useState } from 'react'
import { PROSPER_NET_WORTH } from '../sim'
import { play } from '../audio/engine'
import { useGameStore } from '../store/gameStore'
import { INTRO } from '../store/intro'
import { assetUrl, formatMoney } from './format'
import { Picture } from './Picture'
import { SceneBackdrop } from './SceneBackdrop'

const CHARS_PER_TICK = 1
const TICK_MS = 24

/** Types the text out. Remount (key) to restart; `skip` shows everything at once. */
function Typewriter({ text, onDone }: { readonly text: string; readonly onDone: (done: boolean) => void }) {
  const [count, setCount] = useState(0)
  const done = count >= text.length

  useEffect(() => {
    if (done) return
    const id = setInterval(() => {
      setCount((c) => Math.min(text.length, c + CHARS_PER_TICK))
      play('type')
    }, TICK_MS)
    return () => clearInterval(id)
  }, [done, text])

  useEffect(() => onDone(done), [done, onDone])

  return (
    <p className="intro__text" onClick={() => setCount(text.length)}>
      {text.slice(0, count)}
      {!done && <span className="intro__caret" aria-hidden="true">▌</span>}
    </p>
  )
}

/** Cinematic opening: scene + dialogue, click/Enter/Space to go on, Esc to skip. */
export function Intro() {
  const finish = useGameStore((s) => s.finishIntro)
  const index = useGameStore((s) => s.introIndex)
  const setIndex = useGameStore((s) => s.setIntroIndex)
  const toTitle = useGameStore((s) => s.toTitle)
  const [typed, setTyped] = useState(false)
  const slide = INTRO[index]
  const last = index === INTRO.length - 1

  function advance() {
    if (last) finish()
    else setIndex(index + 1)
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') finish()
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (typed) advance()
        else setTyped(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!slide) return null
  const text = slide.text.replace('{meta}', formatMoney(PROSPER_NET_WORTH))

  return (
    <main className="intro" aria-label="Introdução">
      <div key={`bg${index}`} className="intro__scene">
        <SceneBackdrop soft src={assetUrl('scenes', slide.scene)} />
      </div>
      <div className="intro__vignette" />
      <div className="intro__skip">
        <button type="button" className="btn btn--small" onClick={toTitle}>
          Menu
        </button>
        <button type="button" className="btn btn--small" onClick={finish}>
          Pular (Esc)
        </button>
      </div>
      <section key={`s${index}`} className="intro__box window" onClick={() => typed && advance()}>
        <div className="titlebar">{slide.speaker ?? 'Setembro de 1999'}</div>
        <div className="intro__row">
          {slide.portrait && (
            <Picture className="intro__portrait" src={assetUrl('characters', slide.portrait)} alt={slide.speaker ?? ''} category={slide.speaker} />
          )}
          <div className="intro__main">
            <Typewriter key={index} text={text} onDone={setTyped} />
            <div className="intro__foot">
              <span className="intro__dots" aria-hidden="true">
                {INTRO.map((_, i) => (
                  <i key={i} className={i === index ? 'on' : i < index ? 'past' : ''} />
                ))}
              </span>
              {typed ? (
                <button type="button" className="btn btn--primary" onClick={(e) => { e.stopPropagation(); advance() }}>
                  {last ? 'Abrir a loja' : 'Continuar ▶'}
                </button>
              ) : (
                <span className="small">clique para acelerar</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
