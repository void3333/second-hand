import { useEffect, useState } from 'react'
import { RANKS, dateOf, rankProgress } from '../sim'
import { play } from '../audio/engine'
import { itemById } from '../store/catalog'
import { emit } from '../store/events'
import { useGameStore } from '../store/gameStore'
import type { DaySummary } from '../store/gameStore'
import { CountUp } from './CountUp'
import { assetUrl, formatMoney } from './format'
import { buzz } from './haptics'
import { ItemArt } from './ItemArt'
import { Modal } from './Modals'
import { Picture } from './Picture'

const LINES: readonly string[] = [
  'Dia devagar. Amanhã a clientela aparece.',
  'Um dia honesto de trabalho. Deu para o café.',
  'Foi um bom dia! O caixa agradece.',
  'Dia de ouro! O Tio Zé ficaria orgulhoso.',
]

const STAR_MS = 520
const STAR_START = 700

/** What Tio Zé says at the end of the very first day. */
function firstDayLine(s: DaySummary): string {
  const best = s.best
  if (best?.kind === 'find' && best.value > 0) return `Aquele ${best.name} por ${formatMoney(Math.max(0, best.value))} abaixo da tabela? Isso é faro, chefe! Primeiro dia e já tem achado na prateleira.`
  if (s.bought > 0) return 'Primeiro dia e a prateleira já tem mercadoria. Amanhã de manhã chegam os clientes: aí é que a gente vê o dinheiro.'
  return 'Primeiro dia é assim mesmo, chefe: a gente olha, aprende e amanhã compra melhor. Os vendedores voltam de manhã.'
}

/**
 * Evening recap: three named stars pop one by one (each says what counted), the best deal of
 * the day gets a spotlight and the career bar fills on screen. Day 1 is a celebration.
 */
export function DaySummaryModal() {
  const summary = useGameStore((s) => s.summary)
  const game = useGameStore((s) => s.game)
  const close = useGameStore((s) => s.closeSummary)
  const [shown, setShown] = useState(0)
  const [rankFilled, setRankFilled] = useState(false)

  const checks = summary?.checks ?? []
  const starCount = checks.length || 3
  useEffect(() => {
    if (!summary) return
    const timers: number[] = []
    let lit = 0
    for (let i = 1; i <= starCount; i++) {
      timers.push(
        window.setTimeout(() => {
          setShown(i)
          const ok = summary.checks ? summary.checks[i - 1]?.ok : i <= summary.stars
          if (ok) {
            lit += 1
            play(lit === 1 ? 'star1' : lit === 2 ? 'star2' : 'star3')
            buzz(15)
          } else play('tick')
        }, STAR_START + i * STAR_MS),
      )
    }
    const done = STAR_START + (starCount + 1) * STAR_MS
    timers.push(window.setTimeout(() => setRankFilled(true), done))
    // Three stars, or the first day of the shop: confetti.
    if (summary.stars === 3 || summary.first) timers.push(window.setTimeout(() => emit({ type: 'goal' }), done))
    // The perfect-day stamp lands with its own fanfare.
    if (summary.stars === 3) timers.push(window.setTimeout(() => play('achBig'), done + 120))
    return () => timers.forEach((t) => clearTimeout(t))
  }, [summary, starCount])

  if (!summary) return null
  const rank = rankProgress(game)
  const before = summary.rankBefore
  const rankedUp = before !== undefined && rank.index > before.index
  const startWidth = before === undefined ? rank.progress : rankedUp ? 0 : before.progress
  const width = Math.round((rankFilled ? rank.progress : startWidth) * 100)
  const best = summary.best
  const bestDef = best ? itemById(best.defId) : undefined

  return (
    <Modal title={summary.first ? 'Primeiro dia da Second Hand!' : `Fim do dia · ${dateOf(summary.day)}`} onClose={close}>
      <div className={`recap${summary.first ? ' recap--first' : ''}`}>
        {summary.first && (
          <div className="recap__mentor">
            <Picture className="portrait portrait--small" src={assetUrl('characters', summary.stars >= 2 ? 'tio-ze-happy' : 'tio-ze-neutral')} alt="Tio Zé" category="Tio Zé" />
            <p>{firstDayLine(summary)}</p>
          </div>
        )}
        <div className="recap__stars" aria-label={`${summary.stars} de 3 estrelas`}>
          {Array.from({ length: starCount }, (_, i) => {
            const c = checks[i]
            const ok = c ? c.ok : i < summary.stars
            const on = shown > i
            return (
              <div key={c?.id ?? i} className={`recap__check${on ? (ok ? ' recap__check--ok' : ' recap__check--miss') : ''}`}>
                <span className={`recap__star${on && ok ? ' recap__star--on' : ''}`} aria-hidden="true" />
                {c && (
                  <>
                    <b>{c.label}</b>
                    <small>{c.detail}</small>
                  </>
                )}
              </div>
            )
          })}
        </div>
        {summary.stars === 3 && rankFilled && <div className="recap__perfect" aria-label="Dia perfeito">DIA PERFEITO</div>}
        <p className="recap__line">{LINES[summary.stars]}</p>
        {best && bestDef && best.value > 0 && (
          <div className="recap__best">
            <ItemArt className="sprite--tiny" def={bestDef} />
            <div>
              <small>Melhor negócio do dia</small>
              <b>{best.name}</b>
              <span className="tone--good">
                {best.kind === 'sale' ? `lucro de ${formatMoney(best.value)}` : `comprado ${formatMoney(best.value)} abaixo da tabela`}
              </span>
            </div>
          </div>
        )}
        <dl className="recap__rows">
          <div>
            <dt>Vendas · compras</dt>
            <dd>
              <CountUp from={0} value={summary.sold} format={(n) => String(n)} /> · <CountUp from={0} value={summary.bought} format={(n) => String(n)} />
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
            {rankedUp && rankFilled ? <b className="recap__up">Subiu de posto! </b> : null}
            {rankedUp && !rankFilled ? (RANKS[before.index]?.name ?? rank.rank.name) : rank.rank.name}
            {rank.next ? ` → ${rank.next.name}` : ''}
          </span>
          <div className="recap__bar" role="progressbar" aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${width}%` }} />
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
