import { CountUp } from './CountUp'
import { formatMoney } from './format'

interface Props {
  /** What you pay (buying) or what you paid (selling). */
  readonly cost: number
  /** What it is worth at the table price. */
  readonly worth: number
  /** What you get: the table price when buying, your sale price when selling. */
  readonly gets: number
  readonly mode: 'buy' | 'sell'
  /** One line + bar (the verdict goes to the tooltip): for tight panels. */
  readonly compact?: boolean
}

function verdict(margin: number, mode: 'buy' | 'sell'): { text: string; tone: 'good' | 'caution' | 'danger' } {
  if (margin < 0) return { text: mode === 'buy' ? 'Esse aí dá prejuízo, hein?' : 'Vender assim dói no bolso.', tone: 'danger' }
  if (margin < 0.12) return { text: 'Lucrinho de formiga. Dá pro cafezinho.', tone: 'caution' }
  if (margin < 0.35) return { text: 'Bom negócio, de cabeça tranquila.', tone: 'good' }
  return { text: mode === 'buy' ? 'Achado! Esse a gente guarda com carinho.' : 'Que venda bonita! A casa agradece.', tone: 'good' }
}

/** Receipt-style summary: the two prices on the left, the profit big on the right, a margin bar under them. */
export function DealTicket({ cost, worth, gets, mode, compact = false }: Props) {
  const profit = gets - cost
  const margin = profit / Math.max(1, cost)
  const top = Math.max(cost, gets, worth, 1)
  const costPct = Math.min(100, (Math.min(cost, gets) / top) * 100)
  const gainPct = profit > 0 ? Math.min(100 - costPct, (profit / top) * 100) : 0
  const lossPct = profit < 0 ? Math.min(100, (-profit / top) * 100) : 0
  const v = verdict(margin, mode)
  const bar = (
    <div className="ticket__bar" role="img" aria-label={`Margem de ${Math.round(margin * 100)}%`}>
      <i className="ticket__cost" style={{ width: `${costPct}%` }} />
      <i className="ticket__gain" style={{ width: `${gainPct}%` }} />
      {lossPct > 0 && <i className="ticket__loss" style={{ width: `${lossPct}%` }} />}
    </div>
  )
  if (compact) {
    return (
      <div className={`ticket ticket--compact ticket--${v.tone}`} title={v.text} aria-live="polite">
        <div className="ticket__line">
          <span>
            {formatMoney(cost)} → {formatMoney(mode === 'buy' ? worth : gets)}
          </span>
          <b>
            {profit >= 0 ? 'lucro +' : 'prejuízo −'}
            <CountUp value={Math.abs(profit)} format={formatMoney} />
          </b>
        </div>
        {bar}
      </div>
    )
  }
  return (
    <div className={`ticket ticket--${v.tone}`} aria-live="polite">
      <div className="ticket__row">
        <dl className="ticket__nums">
          <div>
            <dt>{mode === 'buy' ? 'Você paga' : 'Você pagou'}</dt>
            <dd>{formatMoney(cost)}</dd>
          </div>
          <div>
            <dt>{mode === 'buy' ? 'Vale na tabela' : 'Você vende por'}</dt>
            <dd>{formatMoney(mode === 'buy' ? worth : gets)}</dd>
          </div>
        </dl>
        <div className="ticket__profit">
          <span>{profit >= 0 ? 'Lucro' : 'Prejuízo'}</span>
          <b>
            {profit >= 0 ? '+' : '−'}
            <CountUp value={Math.abs(profit)} format={formatMoney} />
          </b>
        </div>
      </div>
      <div className="ticket__bar" role="img" aria-label={`Margem de ${Math.round(margin * 100)}%`}>
        <i className="ticket__cost" style={{ width: `${costPct}%` }} />
        <i className="ticket__gain" style={{ width: `${gainPct}%` }} />
        {lossPct > 0 && <i className="ticket__loss" style={{ width: `${lossPct}%` }} />}
      </div>
      <p className="ticket__verdict">{v.text}</p>
    </div>
  )
}
