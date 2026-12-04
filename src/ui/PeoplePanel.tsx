import { useGameStore } from '../store/gameStore'
import { CHARACTERS, portraitFile } from '../story/characters'
import { LIVES, NPC_IDS, whereabouts } from '../story/lives'
import { assetUrl } from './format'
import { Picture } from './Picture'

/** "Pessoas" tab: who they are, where they are today, and how much they like you. */
export function PeoplePanel() {
  const day = useGameStore((s) => s.game.day)
  const affinity = useGameStore((s) => s.story.affinity)
  const talkTo = useGameStore((s) => s.talkTo)
  const chatted = useGameStore((s) => s.story.chats)
  return (
    <div className="people">
      {NPC_IDS.map((id) => {
        const info = CHARACTERS[id]
        const life = LIVES[id]
        const where = whereabouts(id, day)
        const value = affinity[id] ?? 0
        const talked = (chatted[id] ?? 0) === day
        return (
          <section key={id} className={`person${where.here ? ' person--here' : ''}`}>
            {/* PLACEHOLDER-ART: small round portrait frame to be drawn (public/assets/ui/portrait-frame.png) */}
            <Picture className="person__face" src={assetUrl('characters', portraitFile(id, 'neutral'))} alt={info.name} category={info.name} />
            <div className="person__main">
              <p className="person__name">
                <b style={{ color: '#26231d' }}>{info.name}</b> <span className="small">· {life.role}</span>
              </p>
              <p className="small person__where">{where.text}</p>
              <div className="person__bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`Afinidade com ${info.name}`} title="Afinidade">
                <i style={{ width: `${value}%`, background: info.color }} />
              </div>
              <p className="small person__bio">{life.bio}</p>
              {where.here && (
                <button type="button" className="btn btn--small" disabled={talked} onClick={() => talkTo(id)}>
                  {talked ? 'Já conversamos hoje' : 'Conversar'}
                </button>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
