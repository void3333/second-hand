import { useEffect, useState } from 'react'
import { WEATHER_LABEL, runEffect, weatherOf } from '../sim'
import { play } from '../audio/engine'
import { onGameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { WEEKDAY_FULL, longDate, moodLine } from '../store/moods'
import { weekdayOf } from '../story/lives'
import { useTypewriter } from './useTypewriter'

const WEATHER_ICON = { clear: '☀', cloudy: '☁', rain: '☂' } as const
/** Closing: the roll-up door comes down (0.9 s), the night holds, then it fades into the recap. */
const NIGHT_MS = 4200
/** Morning: the door rolls up over the day card; the card stays until the line is read. */
const MORNING_MS = 6500

/** What Tio Zé leaves on the counter at closing time (picked by day). */
const GOODNIGHT = [
  'Tio Zé apaga a luz da garagem. "Amanhã tem mais, chefe."',
  'O cadeado faz clique. A rua fica com cheiro de pão de amanhã.',
  'O rádio da vizinha toca a Voz do Brasil. É hora de fechar.',
  'Você conta o caixa duas vezes. Dá o mesmo número. Milagre.',
  'Um cachorro late na esquina. Outro responde. A rua dorme.',
  'A TV de demonstração fica ligada no chiado. Ninguém desliga.',
  'Tio Zé passa o pano no balcão. "Loja limpa vende mais."',
]

/**
 * The turn of the day, Stardew-style but with a 1999 garage: closing, the metal roll-up door
 * comes down over the shop and the night passes (moon, stars, the clock running); in the
 * morning the door rolls up on a day card (big day number, date, weather, a line from the
 * street). Click/tap/Enter skips. Respects reduced motion (CSS).
 */
export function DayTransition() {
  const [night, setNight] = useState<{ readonly n: number; readonly day: number } | null>(null)
  const [morning, setMorning] = useState<number | null>(null)

  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type === 'shop' && !e.open) {
          setNight((cur) => ({ n: (cur?.n ?? 0) + 1, day: useGameStore.getState().game.day }))
          play('night')
        }
        if (e.type === 'newDay') {
          setMorning(e.day)
          play('day')
        }
      }),
    [],
  )

  useEffect(() => {
    if (!night) return
    const t = window.setTimeout(() => setNight(null), NIGHT_MS)
    return () => clearTimeout(t)
  }, [night])

  useEffect(() => {
    if (morning === null) return
    const t = window.setTimeout(() => setMorning(null), MORNING_MS)
    return () => clearTimeout(t)
  }, [morning])

  useEffect(() => {
    if (!night && morning === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return
      setNight(null)
      setMorning(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [night, morning])

  return (
    <>
      {night && <Night key={night.n} day={night.day} onDone={() => setNight(null)} />}
      {morning !== null && <Morning key={morning} day={morning} onDone={() => setMorning(null)} />}
    </>
  )
}

function Shutter({ mode }: { readonly mode: 'down' | 'up' }) {
  return (
    <div className={`shutter shutter--${mode}`} aria-hidden="true">
      <span className="shutter__lock" />
      <span className="shutter__sign">SECOND HAND · ELETRÔNICOS USADOS</span>
    </div>
  )
}

function Night({ day, onDone }: { readonly day: number; readonly onDone: () => void }) {
  const line = GOODNIGHT[(day * 7 + 3) % GOODNIGHT.length]!
  return (
    <div className="daytr daytr--night" onClick={onDone} role="status" aria-live="polite">
      <Shutter mode="down" />
      <div className="night__sky" aria-hidden="true">
        <span className="night__moon" />
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} className="night__star" style={{ left: `${(i * 53) % 97}%`, top: `${(i * 31) % 45}%`, animationDelay: `${(i % 6) * 0.35}s` }} />
        ))}
      </div>
      <div className="night__text">
        <span className="night__clock">
          <b>19:00</b>
          <b>21:00</b>
          <b>23:00</b>
          <b>02:00</b>
        </span>
        <p>Fim do dia {day}.</p>
        <small>{line}</small>
      </div>
    </div>
  )
}

function Morning({ day, onDone }: { readonly day: number; readonly onDone: () => void }) {
  const buyers = useGameStore((s) => s.buyers.length)
  const sellers = useGameStore((s) => s.sellers.length)
  const rainPts = useGameStore((s) => runEffect(s.game, 'rainChancePts'))
  const weather = weatherOf(day, rainPts)
  const wd = weekdayOf(day)
  const { shown } = useTypewriter(moodLine(day, weather, wd))
  return (
    <div className={`daytr daytr--morning wx--${weather}`} onClick={onDone} role="status" aria-live="polite">
      <Shutter mode="up" />
      <div className="daytr__card">
        <span className="daytr__wx" aria-hidden="true">
          {WEATHER_ICON[weather]}
        </span>
        <span className="daytr__day">
          <small>dia</small>
          {day}
        </span>
        <span className="daytr__when">
          <b>{WEEKDAY_FULL[wd]}</b>
          <span>{longDate(day)}</span>
          <span className="daytr__weather">{WEATHER_LABEL[weather]}</span>
        </span>
        <p className="daytr__mood">“{shown}”</p>
        <span className="daytr__plan">
          {sellers} vendedor{sellers === 1 ? '' : 'es'} na fila · {buyers} cliente{buyers === 1 ? '' : 's'} deve{buyers === 1 ? '' : 'm'} passar hoje
        </span>
        <span className="daytr__skip">toque para abrir a loja</span>
      </div>
    </div>
  )
}
