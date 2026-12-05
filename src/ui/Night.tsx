import { useEffect } from 'react'
import { SPOTS, riskWord, tonight } from '../sim'
import type { NightOutcome } from '../sim'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'

const SPOT_ICON: Readonly<Record<string, string>> = { dump: '🔩', fair: '🏮', mansion: '🏚' }

function Deltas({ o, item }: { readonly o: NightOutcome; readonly item: string | null }) {
  const chips: { readonly text: string; readonly tone: 'good' | 'bad' }[] = []
  if (o.money) chips.push({ text: `${o.money > 0 ? '+' : '−'}${formatMoney(Math.abs(o.money))}`, tone: o.money > 0 ? 'good' : 'bad' })
  if (o.rep) chips.push({ text: `${o.rep > 0 ? '+' : '−'}${Math.abs(o.rep)} reputação`, tone: o.rep > 0 ? 'good' : 'bad' })
  if (o.heat) chips.push({ text: `${o.heat > 0 ? '+' : '−'}${Math.abs(o.heat)} polícia`, tone: o.heat > 0 ? 'bad' : 'good' })
  if (item) chips.push({ text: `+ ${item}`, tone: 'good' })
  if (chips.length === 0) return null
  return (
    <p className="oddity__deltas">
      {chips.map((c) => (
        <span key={c.text} className={`oddity__chip oddity__chip--${c.tone}`}>{c.text}</span>
      ))}
    </p>
  )
}

/**
 * The night (madrugada): under the stars, one scavenging trip AND one of tonight's two
 * situations (Codex's night events). Every choice shows its risk; the dice decide.
 */
export function NightScreen() {
  const game = useGameStore((s) => s.game)
  const nightDone = useGameStore((s) => s.nightDone)
  const story = useGameStore((s) => s.nightStory)
  const scavenge = useGameStore((s) => s.scavenge)
  const live = useGameStore((s) => s.liveNightChoice)
  const setModal = useGameStore((s) => s.setModal)
  const stockFull = game.stock.length >= game.capacity
  const events = tonight(game)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setModal])

  return (
    <div className="night" role="dialog" aria-modal="true" aria-label="Madrugada">
      <section className="night__sky">
        <i className="night__moon" aria-hidden="true" />
        <header className="night__head">
          <h2>🌙 Madrugada</h2>
          <span>O bairro dorme. Uma saída de garimpo e uma aventura por noite.</span>
          <button type="button" className="btn btn--small night__close" onClick={() => setModal(null)}>Voltar (Esc)</button>
        </header>
        <div className="night__body">
          <div className="night__col">
            <h3>Garimpo {nightDone && <small>· feito esta noite</small>}</h3>
            {stockFull && <p className="night__warn">Estoque cheio: não dá para trazer nada.</p>}
            <ul className="night__spots">
              {SPOTS.map((spot) => (
                <li key={spot.id}>
                  <button type="button" className="night__spot" disabled={nightDone || stockFull} onClick={() => scavenge(spot.id)}>
                    <span className="night__spoticon" aria-hidden="true">{SPOT_ICON[spot.id] ?? '🔦'}</span>
                    <span>
                      <b>{spot.name}</b>
                      <small>{spot.description}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="night__col night__col--events">
            <h3>Esta noite {story && <small>· já aconteceu</small>}</h3>
            {story ? (
              <article className={`night__story night__story--${story.good ? 'good' : 'bad'}`}>
                <h4>{story.title}</h4>
                <p>{story.outcome.text}</p>
                <Deltas o={story.outcome} item={story.itemName} />
                <p className="small">Amanhã tem mais. Feche a noite quando quiser.</p>
              </article>
            ) : (
              events.map((ev) => (
                <article key={ev.id} className="night__event">
                  <h4>{ev.title}</h4>
                  <p>{ev.text}</p>
                  <div className="night__choices">
                    {ev.choices.map((c, i) => (
                      <button key={c.label} type="button" className="btn btn--small night__choice" onClick={() => live(ev.id, i)}>
                        {c.label} <span className={`night__risk night__risk--${riskWord(c.risk)}`}>risco {riskWord(c.risk)}</span>
                      </button>
                    ))}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
