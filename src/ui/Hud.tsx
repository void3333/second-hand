import { RadioTicker } from './ShopTalk'
import { useState } from 'react'
import {
  LAST_DAY,
  PREMISES,
  WEATHER_LABEL,
  weatherFor,
  PROSPER_NET_WORTH,
  prosperGoal,
  activeEvent,
  dateOf,
  daysUntilPayday,
  netWorth,
  rentDue,
} from '../sim'
import { itemById } from '../store/catalog'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { rankProgress } from '../sim'
import { CountUp } from './CountUp'
import { Icon } from './Icon'
import { PhaseChip } from './PhaseBanner'
import { TimeControls } from './TimeControls'

const WEATHER_ICON = { clear: '☀', cloudy: '☁', rain: '🌧' } as const
import { ClockDial } from './ClockDial'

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
  const weather = weatherFor(game)
  const event = activeEvent(game)
  const rent = rentDue(game)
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
  const target = prosperGoal(game)
  const goal = Math.round((worth / target) * 100)
  const nextPlace = game.premises === 'garage' ? PREMISES.shop : game.premises === 'shop' ? PREMISES.gallery : null

  const rank = rankProgress(game)
  const nextText = nextPlace ? `${nextPlace.name.split(' ')[0]} pede ${nextPlace.minReputation} de reputação e ${formatMoney(nextPlace.cost)}` : undefined

  // Three lines per block at most (label, value, one detail): the HUD must stay short so every panel fits.
  return (
    <header className="hud window">
      <div className="hud__block hud__block--clock">
        <ClockDial />
        <div className="hud__clockinfo" data-tip={`Dia ${game.day} de ${LAST_DAY}`}>
          <span className="hud__label"><Icon name="icon-calendar" />{PREMISES[game.premises].name}</span>
          <span className="hud__value">{dateOf(game.day)}</span>
          <span className={`hud__sub hud__clock hud__clockrow wx--${weather}`}>
            <TimeControls />
            <PhaseChip />
            <span className={`wxchip wxchip--${weather}`} data-tip={`Tempo: ${WEATHER_LABEL[weather]}`} aria-label={WEATHER_LABEL[weather]}>{WEATHER_ICON[weather]}</span>
          </span>
        </div>
      </div>
      <div className="hud__block" data-hud="money">
        <span className="hud__label"><Icon name="icon-money" />Dinheiro</span>
        <span className={`hud__value tone--${moneyTone}`}><CountUp value={game.money} format={formatMoney} /></span>
        <span className={`hud__sub ${delta > 0 ? 'tone--good' : delta < 0 ? 'tone--danger' : ''}`}>
          {delta === 0 ? 'hoje: R$ 0' : `hoje: ${delta > 0 ? '+' : '−'}${formatMoney(Math.abs(delta))}`}
        </span>
      </div>
      <div className={`hud__block hud__block--rent tone-frame--${rentTone}`}>
        <span className="hud__label"><Icon name="icon-rent" />Aluguel · {until === 0 ? 'hoje à noite' : `em ${until}d`}</span>
        <span className="hud__value">{formatMoney(rent)}</span>
        <span className={`hud__sub tone--${rentTone}`}>
          {covered ? (rentTone === 'good' ? 'garantido ✓' : 'cobre, mas apertado') : `faltam ${formatMoney(rent - game.money)}`}
        </span>
      </div>
      <div className="hud__block" title={nextText} data-hud="rep">
        <span className="hud__label"><Icon name="icon-reputation" />Reputação · <CountUp value={game.reputation} format={String} />/100</span>
        <Meter value={game.reputation} tone={repTone} label="Reputação" />
        <span className="hud__sub" title="Posto na carreira: vendas, lucro, metas e reputação" data-hud="rank">
          {rank.rank.name} <CountUp value={Math.round(rank.progress * 100)} format={(n) => `${n}%`} />
        </span>
      </div>
      <div className="hud__block" data-hud="heat">
        <span className="hud__label"><Icon name="icon-heat" />Polícia · <CountUp value={game.heat} format={String} />/100</span>
        <Meter value={game.heat} tone={heatTone} label="Atenção da polícia" />
        <span className={`hud__sub tone--${heatTone}`}>{heatText}</span>
      </div>
      <div className="hud__block" title={`Patrimônio = caixa + estoque, em 31/12. ${game.premises === 'garage' ? `Na garagem a meta é ${formatMoney(target)}; numa loja de verdade cai para ${formatMoney(PROSPER_NET_WORTH)}.` : 'Meta de loja de verdade.'}`}>
        <span className="hud__label"><Icon name="icon-goals" />Meta · {formatMoney(target)}</span>
        <Meter value={goal} tone={goal >= 100 ? 'good' : 'brand'} label="Meta de patrimônio" />
        <span className="hud__sub">patrimônio {formatMoney(worth)}</span>
      </div>
      <div className="hud__block hud__block--wide" data-tip={[event ? `${event.name}: ${event.text}` : '', ...(game.runMods ?? []).map((m) => `🎲 ${m.name}: ${m.description}`)].filter(Boolean).join(' · ') || undefined}>
        <span className="hud__label"><Icon name="icon-news" />Notícia · <b>{event ? event.name : 'bairro tranquilo'}</b></span>
        <span className="hud__sub hud__news">{event ? event.text : <RadioTicker />}</span>
      </div>
    </header>
  )
}
