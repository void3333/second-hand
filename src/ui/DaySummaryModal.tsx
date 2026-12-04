import { useEffect, useState } from 'react'
import { dateOf, rankProgress } from '../sim'
import { play } from '../audio/engine'
import { useGameStore } from '../store/gameStore'
import { CountUp } from './CountUp'
import { formatMoney } from './format'
import { Modal } from './Modals'

const LINES: readonly string[] = [
  'Dia devagar. Amanhã a clientela aparece.',
  'Um dia honesto de trabalho. Deu para o café.',
  'Foi um bom dia! O caixa agradece.',
  'Dia de ouro! O Tio Zé ficaria orgulhoso.',
]

/** Evening recap: numbers roll up, stars pop one by one with rising notes. */
export function DaySummaryModal() {
  const summary = useGameStore((s) => s.summary)
  const game = useGameStore((s) => s.game)
  const close = useGameStore((s) => s.closeSummary)
  const [shownStars, setShownStars] = useState(0)

  useEffect(() => {
    if (!summary) return
    const timers: number[] = []
    for (let i = 1; i <= summary.stars; i++) {
      timers.push(
        window.setTimeout(() => {
          setShownStars(i)
          play(i === 1 ? 'star1' : i === 2 ? 'star2' : 'star3')
        }, 700 + i * 520),
      )
    }
    return () => timers.forEach((t) => clearTimeout(t))
  }, [summary])

  if (!summary) return null
  const rank = rankProgress(game)

  return (
    <Modal title={`Fim do dia · ${dateOf(summary.day)}`} onClose={close}>
      <div className="recap">
        <div className="recap__stars" aria-label={`${summary.stars} de 3 estrelas`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`recap__star${shownStars >= n ? ' recap__star--on' : ''}`} aria-hidden="true" />
          ))}
        </div>
        <p className="recap__line">{LINES[summary.stars]}</p>
        <dl className="recap__rows">
          <div>
            <dt>Vendas</dt>
            <dd>
              <CountUp from={0} value={summary.sold} format={(n) => String(n)} />
            </dd>
          </div>
          <div>
            <dt>Compras</dt>
            <dd>
              <CountUp from={0} value={summary.bought} format={(n) => String(n)} />
            </dd>
          </div>
          <div className="recap__big">
            <dt>Lucro do dia</dt>
            <dd className={summary.profit < 0 ? 'tone--danger' : 'tone--good'}>
              <CountUp from={0} value={summary.profit} format={formatMoney} />
            </dd>
          </div>
          {summary.night !== 0 && (
            <div>
              <dt>Despesas da noite</dt>
              <dd className="tone--danger">{formatMoney(summary.night)}</dd>
            </div>
          )}
          <div>
            <dt>Caixa agora</dt>
            <dd>
              <CountUp from={Math.max(0, summary.money - summary.profit)} value={summary.money} format={formatMoney} />
            </dd>
          </div>
        </dl>
        <div className="recap__rank">
          <span>
            {rank.rank.name}
            {rank.next ? ` → ${rank.next.name}` : ''}
          </span>
          <div className="recap__bar" role="progressbar" aria-valuenow={Math.round(rank.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${Math.round(rank.progress * 100)}%` }} />
          </div>
        </div>
      </div>
      <div className="button-row">
        <button type="button" className="btn btn--primary" onClick={close} data-nosfx>
          Dormir e abrir a loja amanhã
        </button>
      </div>
    </Modal>
  )
}
