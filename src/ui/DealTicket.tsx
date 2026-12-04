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
}

function verdict(margin: number, mode: 'buy' | 'sell'): { text: string; tone: 'good' | 'caution' | 'danger' } {
  if (margin < 0) return { text: mode === 'buy' ? 'Esse aí dá prejuízo, hein?' : 'Vender assim dói no bolso.', tone: 'danger' }
  if (margin < 0.12) return { text: 'Lucrinho de formiga. Dá pro cafezinho.', tone: 'caution' }
  if (margin < 0.35) return { text: 'Bom negócio, de cabeça tranquila.', tone: 'good' }
  return { text: mode === 'buy' ? 'Achado! Esse a gente guarda com carinho.' : 'Que venda bonita! A casa agradece.', tone: 'good' }
}

/** Receipt-style summary: cost, worth, expected profit and a margin bar that fills as the deal gets sweeter. */
export function DealTicket({ cost, worth, gets, mode }: Props) {
  const profit = gets - cost
  const margin = profit / Math.max(1, cost)
  const top = Math.max(cost, gets, worth, 1)
  const costPct = Math.min(100, (Math.min(cost, gets) / top) * 100)
  const gainPct = profit > 0 ? Math.min(100 - costPct, (profit / top) * 100) : 0
  const lossPct = profit < 0 ? Math.min(100, (-profit / top) * 100) : 0
  const v = verdict(margin, mode)
  return (
    <div className={`ticket ticket--${v.tone}`} aria-live="polite">
      <div className="ticket__cols">
        <span>
          <small>{mode === 'buy' ? 'Você paga' : 'Você pagou'}</small>
          <b>{formatMoney(cost)}</b>
        </span>
        <span>
          <small>{mode === 'buy' ? 'Vale (tabela)' : 'Você vende por'}</small>
          <b>{formatMoney(mode === 'buy' ? worth : gets)}</b>
        </span>
        <span className="ticket__profit">
          <small>{profit >= 0 ? 'Lucro' : 'Prejuízo'}</small>
          <b>
            {profit >= 0 ? '+' : '−'}
            <CountUp value={Math.abs(profit)} format={formatMoney} />
          </b>
        </span>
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
