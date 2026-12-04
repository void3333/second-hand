import { useState } from 'react'
import {
  LAST_DAY,
  PREMISES,
  WEATHER_LABEL,
  weatherOf,
  PROSPER_NET_WORTH,
  activeEvent,
  dateOf,
  daysUntilPayday,
  netWorth,
  rentForWeek,
  weekOf,
} from '../sim'
import { itemById } from '../store/catalog'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { rankProgress } from '../sim'
import { clockText, useAmbient } from '../store/ambient'
import { CountUp } from './CountUp'
import { Icon } from './Icon'

/** Color meaning used everywhere: good = green, caution = amber, danger = red, brand = teal. */
export type Tone = 'good' | 'caution' | 'danger' | 'brand'

function Meter({ value, tone, label }: { value: number; tone: Tone; label: string }) {
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <div className={`meter__fill tone-bg--${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

/** Money at the start of the current day, to show today's gain or loss. */
function useDayStart(day: number, money: number): number {
  const [mark, setMark] = useState({ day, money })
  if (mark.day !== day) {
    setMark({ day, money }) // new day: derived state, React re-renders once
    return money
  }
  return mark.money
}

export function Hud() {
  const game = useGameStore((s) => s.game)
  const clock = useAmbient((s) => clockText(s.minutes))
  const weather = weatherOf(game.day)
  const event = activeEvent(game)
  const rent = rentForWeek(game.premises, weekOf(game.day))
  const until = daysUntilPayday(game.day)
  const start = useDayStart(game.day, game.money)
  const delta = game.money - start
  const worth = netWorth(game, (id) => itemById(id))

  // Rent: the most stressful number in the game, so it carries the strongest color cue.
  const covered = game.money >= rent
  const rentTone: Tone = covered ? (game.money >= rent * 2 ? 'good' : 'caution') : until <= 2 ? 'danger' : 'caution'
  const moneyTone: Tone = covered ? 'brand' : rentTone
  const repTone: Tone = game.reputation >= 45 ? 'good' : game.reputation >= 25 ? 'caution' : 'danger'
  const heatTone: Tone = game.heat >= 60 ? 'danger' : game.heat >= 30 ? 'caution' : 'good'
  const heatText = game.heat >= 60 ? 'perigo: nada de roubado' : game.heat >= 30 ? 'de olho em você' : 'tranquilo'
  const goal = Math.round((worth / PROSPER_NET_WORTH) * 100)
  const nextPlace = game.premises === 'garage' ? PREMISES.shop : game.premises === 'shop' ? PREMISES.gallery : null

  return (
    <header className="hud window">
      <div className="hud__block">
        <span className="hud__label"><Icon name="icon-calendar" />{PREMISES[game.premises].name}</span>
        <span className="hud__value">{dateOf(game.day)}</span>
        <span className="hud__sub">
          Dia {game.day} de {LAST_DAY}
        </span>
        <span className={`hud__sub hud__clock wx--${weather}`} title="Hora e tempo (só ambiente)">
          <b>{clock}</b> · {WEATHER_LABEL[weather]}
        </span>
      </div>
      <div className="hud__block">
        <span className="hud__label"><Icon name="icon-money" />Dinheiro</span>
        <span className={`hud__value tone--${moneyTone}`}><CountUp value={game.money} format={formatMoney} /></span>
        <span className={`hud__sub ${delta > 0 ? 'tone--good' : delta < 0 ? 'tone--danger' : ''}`}>
          {delta === 0 ? 'hoje: R$ 0' : `hoje: ${delta > 0 ? '+' : '−'}${formatMoney(Math.abs(delta))}`}
        </span>
      </div>
      <div className={`hud__block hud__block--rent tone-frame--${rentTone}`}>
        <span className="hud__label"><Icon name="icon-rent" />Aluguel · {until === 0 ? 'vence hoje à noite' : `em ${until} dia(s)`}</span>
        <span className="hud__value">{formatMoney(rent)}</span>
        <span className={`hud__sub tone--${rentTone}`}>
          {covered ? (rentTone === 'good' ? 'garantido ✓' : 'cobre, mas apertado') : `faltam ${formatMoney(rent - game.money)}`}
        </span>
      </div>
      <div className="hud__block">
        <span className="hud__label"><Icon name="icon-reputation" />Reputação</span>
        <span className="hud__value">{game.reputation}/100</span>
        <Meter value={game.reputation} tone={repTone} label="Reputação" />
        <span className="hud__sub" title="Posto na carreira: vendas, lucro, metas e reputação">
          {rankProgress(game).rank.name} {Math.round(rankProgress(game).progress * 100)}%
        </span>
        {nextPlace && (
          <span className="hud__sub">
            {nextPlace.name.split(' ')[0]} pede {nextPlace.minReputation} e {formatMoney(nextPlace.cost)}
          </span>
        )}
      </div>
      <div className="hud__block">
        <span className="hud__label"><Icon name="icon-heat" />Atenção da polícia</span>
        <span className="hud__value">{game.heat}/100</span>
        <Meter value={game.heat} tone={heatTone} label="Atenção da polícia" />
        <span className={`hud__sub tone--${heatTone}`}>{heatText}</span>
      </div>
      <div className="hud__block">
        <span className="hud__label"><Icon name="icon-goals" />Meta do ano · patrimônio</span>
        <span className="hud__value hud__value--small">
          {formatMoney(worth)} <span className="small">/ {formatMoney(PROSPER_NET_WORTH)}</span>
        </span>
        <Meter value={goal} tone={goal >= 100 ? 'good' : 'brand'} label="Meta de patrimônio" />
        <span className="hud__sub">caixa + estoque, em 31/12</span>
      </div>
      <div className="hud__block hud__block--wide">
        <span className="hud__label"><Icon name="icon-news" />Notícia do dia</span>
        {event ? (
          <>
            <span className="hud__value hud__value--small">{event.name}</span>
            <span className="hud__sub">{event.text}</span>
          </>
        ) : (
          <span className="hud__sub">Nada de especial no bairro.</span>
        )}
      </div>
    </header>
  )
}
