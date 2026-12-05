import { useEffect, useRef, useState } from 'react'
import { play } from '../audio'
import { itemById } from '../store/catalog'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { ItemArt } from './ItemArt'

const ICON: Readonly<Record<string, string>> = { fiscal: '🚔', ladrao: '🦹', mudanca: '📦', blecaute: '🕯', goteira: '💧', rival: '🏪' }

const HINT: Readonly<Record<string, string>> = {
  fiscal: 'Tire da vitrine o que for suspeito (duplo clique ou arraste para o depósito). O fiscal não olha o fundo.',
  ladrao: 'Clique no item marcado com 🦹 até espantar o ladrão!',
  goteira: 'Tire o item marcado com 💧 da vaga antes que encharque!',
  blecaute: 'Gire a manivela do gerador!',
  mudanca: 'Escolha uma das caixas do vizinho antes que ele leve tudo.',
  rival: 'Responda à outra loja antes que o bairro tire as conclusões dele.',
}

/**
 * The tension event's strip: title, what to do, a draining red bar and its controls (the
 * generator crank, the neighbour's boxes, the answers to the rival). The ticks speed up as the
 * time runs out; at zero the store settles it. Then the result shows for a moment.
 */
export function TensionBanner() {
  const tension = useGameStore((s) => s.tension)
  const click = useGameStore((s) => s.tensionClick)
  const choose = useGameStore((s) => s.tensionChoose)
  const finish = useGameStore((s) => s.finishTensionNow)
  const close = useGameStore((s) => s.closeTension)
  const money = useGameStore((s) => s.game.money)
  const [left, setLeft] = useState(1)
  const lastTick = useRef(0)
  const endsAt = tension?.endsAt ?? 0
  const seconds = tension?.t.event.seconds ?? 1
  const done = Boolean(tension?.result)

  useEffect(() => {
    if (!tension || done) return
    const id = window.setInterval(() => {
      const k = Math.max(0, (endsAt - Date.now()) / (seconds * 1000))
      setLeft(k)
      const gap = 250 + k * 900
      const now = performance.now()
      if (now - lastTick.current > gap) {
        lastTick.current = now
        play('tick', k < 0.3 ? 6 : 0)
      }
      if (k <= 0) {
        clearInterval(id)
        finish()
      }
    }, 100)
    return () => clearInterval(id)
  }, [tension !== null, done, endsAt, seconds, finish]) // eslint-disable-line react-hooks/exhaustive-deps

  // The result stays up for a few seconds, then leaves on its own.
  useEffect(() => {
    if (!done) return
    const id = window.setTimeout(close, 4200)
    return () => clearTimeout(id)
  }, [done, close])

  if (!tension) return null
  const { t, clicks, result } = tension
  const e = t.event
  return (
    <div className={`tension tension--${e.kind}${result ? (result.ok ? ' tension--ok' : ' tension--fail') : ''}${!result && left < 0.3 ? ' tension--urgent' : ''}`} role="alert">
      <span className="tension__icon" aria-hidden="true">{ICON[e.kind] ?? '⚠'}</span>
      <div className="tension__body">
        <b className="tension__title">{e.title}</b>
        {result ? (
          <p className="tension__text">{result.ok ? '✓ ' : '✗ '}{result.text}</p>
        ) : (
          <>
            <p className="tension__text">{e.intro}</p>
            <p className="tension__hint">{HINT[e.kind]}</p>
            <div className="tension__bar"><i style={{ width: `${left * 100}%` }} /><span>{Math.ceil(left * seconds)} s</span></div>
            {e.kind === 'blecaute' && (
              <button type="button" className="btn btn--primary tension__crank" onClick={click} data-nosfx onPointerDown={() => play('tick', clicks)}>
                🔧 Girar a manivela ({clicks}/{t.need ?? 8})
              </button>
            )}
            {e.kind === 'ladrao' && <p className="tension__count">Cliques: {clicks}/{t.need ?? 5}</p>}
            {e.kind === 'mudanca' && t.offers && (
              <div className="tension__offers">
                {t.offers.map((o, i) => {
                  const def = itemById(o.defId)
                  if (!def) return null
                  return (
                    <button key={o.defId + i} type="button" className="tension__offer" disabled={money < o.price} onClick={() => choose(i)}>
                      <span className="tension__offerart"><ItemArt def={def} framed={false} /></span>
                      <small>{def.name}</small>
                      <b>{formatMoney(o.price)}</b>
                    </button>
                  )
                })}
              </div>
            )}
            {e.kind === 'rival' && t.answers && (
              <div className="tension__answers">
                {t.answers.map((a, i) => (
                  <button key={a} type="button" className="btn btn--small" onClick={() => choose(i)}>{a}</button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {result && <button type="button" className="btn btn--small tension__close" onClick={close}>Ok</button>}
    </div>
  )
}
