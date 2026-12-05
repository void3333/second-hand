import { useAmbient } from '../store/ambient'
import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { play } from '../audio/engine'
import { visitorsToday } from '../story/lives'
import { CHARACTERS, portraitFile } from '../story/characters'
import { assetUrl } from './format'
import { Picture } from './Picture'

interface Figure {
  readonly id: string
  readonly image: string
  readonly role: 'seller' | 'buyer'
}

/**
 * The shop front: the scene stays visible and the people waiting for you stand at the counter.
 * Whoever is first in the seller line is at the counter; buyers wait behind. The door bell rings
 * when someone new walks in.
 */
export function ShopWindow() {
  const sellers = useGameStore((s) => s.sellers)
  const buyers = useGameStore((s) => s.buyers)
  const seen = useRef<string>('')
  const day = useGameStore((s) => s.game.day)
  const talkTo = useGameStore((s) => s.talkTo)
  const chatted = useGameStore((s) => s.story.chats)
  const visitors = visitorsToday(day)

  const minute = useAmbient((s) => Math.floor(s.minutes))
  // Only people who already walked in stand at the door (unique keys even for twin offers).
  const figures: Figure[] = [
    ...sellers.filter((s) => (s.arriveAt ?? 0) <= minute).slice(0, 3).map((s, i) => ({ id: `s${i}-${s.def.id}-${s.askingPrice}-${s.seller}`, image: `seller-${s.seller}-a-neutral`, role: 'seller' as const })),
    ...buyers.filter((b) => (b.arriveAt ?? 0) <= minute).slice(0, 4).map((b) => ({ id: `b-${b.id}`, image: `${b.type}-a-neutral`, role: 'buyer' as const })),
  ]
  const key = figures.map((f) => f.id).join('|')

  useEffect(() => {
    const before = new Set(seen.current.split('|'))
    if (seen.current !== '' && figures.some((f) => !before.has(f.id))) play('bell')
    seen.current = key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <section className="shopwin" aria-label="Clientes na porta">
      <div className="shopwin__people">
        {figures.map((f, i) => (
          <div key={f.id} className={`shopwin__person shopwin__person--${f.role}`} style={{ animationDelay: `${i * 140}ms` }}>
            <span className={i % 2 === 1 ? 'shopwin__flip' : undefined}>
              <Picture className="shopwin__sprite" src={assetUrl('characters', f.image)} alt="" />
            </span>
          </div>
        ))}
      </div>
      <div className="shopwin__visitors">
        {visitors.map((id) => (
          <button key={id} type="button" className="shopwin__person shopwin__visitor" onClick={() => talkTo(id)} title={`Conversar com ${CHARACTERS[id].name}`} data-nosfx={(chatted[id] ?? 0) === day ? true : undefined}>
            <span className="shopwin__tag" style={{ background: CHARACTERS[id].color }}>{CHARACTERS[id].name}{(chatted[id] ?? 0) === day ? '' : ' ●'}</span>
            <Picture className="shopwin__sprite" src={assetUrl('characters', portraitFile(id, 'neutral'))} alt={CHARACTERS[id].name} />
          </button>
        ))}
      </div>
      <div className="shopwin__counter" />
    </section>
  )
}
