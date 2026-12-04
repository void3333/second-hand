import { useState } from 'react'
import { useGameStore } from '../store/gameStore'
import { CHARACTERS, portraitFile } from '../story/characters'
import { LIVES, NPC_IDS, whereabouts, type NpcId } from '../story/lives'
import { assetUrl } from './format'
import { Picture } from './Picture'

/**
 * "Pessoas" tab, without scrolling: four portraits on top (a dot marks who is at the shop today),
 * the chosen person's life underneath.
 */
export function PeoplePanel() {
  const day = useGameStore((s) => s.game.day)
  const affinity = useGameStore((s) => s.story.affinity)
  const talkTo = useGameStore((s) => s.talkTo)
  const chatted = useGameStore((s) => s.story.chats)
  const [pick, setPick] = useState<NpcId>(() => NPC_IDS.find((id) => whereabouts(id, day).here) ?? 'tio-ze')
  const info = CHARACTERS[pick]
  const life = LIVES[pick]
  const where = whereabouts(pick, day)
  const value = affinity[pick] ?? 0
  const talked = (chatted[pick] ?? 0) === day
  return (
    <div className="people">
      <div className="chooser" role="tablist" aria-label="Pessoas">
        {NPC_IDS.map((id) => {
          const here = whereabouts(id, day).here
          return (
            <button key={id} type="button" role="tab" aria-selected={id === pick} className={id === pick ? 'chooser__chip chooser__chip--on' : 'chooser__chip'} onClick={() => setPick(id)}>
              <Picture className="chooser__face" src={assetUrl('characters', portraitFile(id, 'neutral'))} alt="" category={CHARACTERS[id].name} />
              <span className="chooser__name">{CHARACTERS[id].name.split(' ').slice(-1)[0]}</span>
              <span className={here ? 'chooser__sub chooser__sub--here' : 'chooser__sub'}>{here ? '● na loja' : 'fora'}</span>
            </button>
          )
        })}
      </div>
      {/* PLACEHOLDER-ART: small round portrait frame (public/assets/ui/portrait-frame.png) */}
      <section className={`person${where.here ? ' person--here' : ''}`}>
        <p className="person__name">
          <b>{info.name}</b> <span className="small">· {life.role}</span>
        </p>
        <p className="small person__where">{where.text}</p>
        <div className="person__aff">
          <span className="small">Afinidade</span>
          <div className="person__bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`Afinidade com ${info.name}`}>
            <i style={{ width: `${value}%`, background: info.color }} />
          </div>
          <span className="small">{value}</span>
        </div>
        <p className="person__bio">{life.bio}</p>
        {where.here && (
          <button type="button" className="btn btn--small" disabled={talked} onClick={() => talkTo(pick)}>
            {talked ? 'Já conversamos hoje' : 'Conversar'}
          </button>
        )}
      </section>
    </div>
  )
}
