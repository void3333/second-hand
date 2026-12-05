import { useEffect, useMemo, useRef, useState } from 'react'
import { chatterFor, commentFor, radioBulletin } from '../procgen'
import type { ChatterMood, ChatterSituation, CommentSituation } from '../procgen/index'
import { isRush, phaseAt, waitLeft, weatherFor } from '../sim'
import type { Buyer } from '../sim'
import { useAmbient } from '../store/ambient'
import { onGameEvent } from '../store/events'
import { useGameStore } from '../store/gameStore'
import { CAST, buyerResident } from '../store/residents'
import { CHARACTERS } from '../story/characters'

/** Stable 32-bit hash for seeds. */
function hashOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

const PERSONA = { haggler: 'pechinchador', collector: 'colecionador', hurried: 'apressado' } as const

/**
 * What a waiting customer says right now (Codex's chatter): it changes as their patience runs
 * out, in their own temper and with their own traits.
 */
export function BuyerLine({ buyer }: { readonly buyer: Buyer }) {
  const minutes = useAmbient((s) => s.minutes)
  const left = waitLeft(buyer, minutes)
  const situation: ChatterSituation = left > 0.85 ? 'chegando' : left > 0.3 ? 'esperando' : 'impaciente'
  const mood: ChatterMood = left < 0.3 ? 'nervoso' : buyer.type === 'collector' ? 'animado' : buyer.type === 'haggler' ? 'desconfiado' : 'calmo'
  const resident = buyerResident(buyer.type, buyer.id)
  const line = useMemo(
    () => chatterFor(hashOf(`${buyer.id}|${situation}`), { speaker: 'cliente', persona: PERSONA[buyer.type], mood, situation, traits: resident?.traits }),
    [buyer.id, buyer.type, situation, mood, resident],
  )
  return <p className={`buyer__say buyer__say--${situation}`}>“{line}”</p>
}

/** Which comment fits a game event (null = nothing worth saying). */
function situationOf(e: Parameters<Parameters<typeof onGameEvent>[0]>[0]): CommentSituation | null {
  switch (e.type) {
    case 'buyerLeft': return 'lostCustomer'
    case 'sale': return e.profit < 0 ? 'loss' : e.profit >= 120 ? 'bigSale' : null
    case 'combo': return 'combo'
    case 'fakeFound': return 'fakeFound'
    case 'dayEnd': return e.stars >= 3 ? 'perfectDay' : null
    case 'rush': return e.lost === 0 && e.served > 0 ? 'rushWin' : e.lost > 0 ? 'rushLoss' : null
    case 'tension': return e.phase === 'end' && !e.ok && e.kind === 'ladrao' ? 'robbery' : null
    case 'achievement': return e.tier === 'grande' || e.tier === 'secreta' ? 'bigAchievement' : null
    case 'oddityResult': return 'oddity'
    default: return null
  }
}

const COOLDOWN_MS = 20000

/** The commentary gives an id (tio-ze, a resident): show the person's name. */
function nameOfSpeaker(who: string): string {
  const char = (CHARACTERS as Readonly<Record<string, { readonly name: string }>>)[who]
  if (char) return char.name
  return CAST.find((r) => r.id === who)?.name ?? who
}

/**
 * Tio Zé and the neighbours react to what just happened (Codex's commentary), in a speech
 * balloon over the message log: at most one every 20 s, so it stays a voice, not a flood.
 * A rush starting always gets a word.
 */
export function ShopTalk() {
  const [say, setSay] = useState<{ readonly who: string; readonly text: string; readonly n: number } | null>(null)
  const last = useRef(0)
  const n = useRef(0)

  useEffect(() => {
    const speak = (situation: CommentSituation, force = false) => {
      const now = Date.now()
      if (!force && now - last.current < COOLDOWN_MS) return
      const s = useGameStore.getState()
      if (s.screen !== 'playing') return
      last.current = now
      const c = commentFor(hashOf(`${s.game.day}|${situation}|${now}`), situation, { day: s.game.day })
      const id = ++n.current
      setSay({ who: nameOfSpeaker(c.who), text: c.text, n: id })
      window.setTimeout(() => setSay((x) => (x?.n === id ? null : x)), 6000)
    }
    const offEvents = onGameEvent((e) => {
      const sit = situationOf(e)
      if (sit) speak(sit)
    })
    let wasRush = isRush(phaseAt(useAmbient.getState().minutes))
    const offClock = useAmbient.subscribe(({ minutes }) => {
      const rush = isRush(phaseAt(minutes))
      if (rush && !wasRush) speak('rushStart', true)
      wasRush = rush
    })
    return () => {
      offEvents()
      offClock()
    }
  }, [])

  if (!say) return null
  return (
    <div className="shoptalk" role="status" aria-live="polite">
      <b className="shoptalk__who">{say.who}</b>
      <span className="shoptalk__text">{say.text}</span>
    </div>
  )
}

/** The neighbourhood AM radio (Codex's bulletins): a new one every two game hours, one item at a time. */
export function RadioTicker() {
  const minutes = useAmbient((s) => s.minutes)
  const game = useGameStore((s) => s.game)
  const slot = Math.floor(minutes / 120)
  const weather = weatherFor(game)
  const bulletin = useMemo(() => radioBulletin(hashOf(`${game.mailSeed ?? 0}|${game.day}|${slot}`), { day: game.day, weather, hour: slot * 2 }), [game.mailSeed, game.day, slot, weather])
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setI((x) => x + 1), 9000)
    return () => clearInterval(id)
  }, [])
  const items = bulletin.news.length > 0 ? bulletin.news : [{ text: bulletin.jingle }]
  const item = items[i % items.length]!
  return <span className="radio" data-tip={bulletin.jingle}>📻 {item.text}</span>
}
