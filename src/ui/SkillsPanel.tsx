import { MAX_SKILL_LEVEL, SKILLS, SKILL_IDS, skillLevel, skillProgress } from '../sim'
import { useGameStore } from '../store/gameStore'

/** Skills tab: level, progress and perks (live ones unlock; planned ones are shown as "em breve"). */
export function SkillsPanel() {
  const game = useGameStore((s) => s.game)
  return (
    <div className="skills">
      <p className="small skills__intro">Você melhora no que mais faz. Cada nível libera perícias novas.</p>
      {SKILL_IDS.map((id) => {
        const def = SKILLS[id]
        const level = skillLevel(game, id)
        const pct = Math.round(skillProgress(game, id) * 100)
        return (
          <section key={id} className="skill">
            {/* PLACEHOLDER-ART: replace the glyph with public/assets/ui/<def.icon>.png when the art exists */}
            <div className="skill__icon" aria-hidden="true" data-art={def.icon}>
              {def.name[0]}
            </div>
            <div className="skill__main">
              <p className="skill__head">
                <b>{def.name}</b> <span className="skill__lvl">nível {level}{level >= MAX_SKILL_LEVEL ? ' (máx.)' : ''}</span>
              </p>
              <div className="skill__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${def.name}: ${pct}%`}>
                <i style={{ width: `${pct}%` }} />
              </div>
              <ul className="skill__perks">
                {def.perks.map((p) => {
                  const on = !p.planned && level >= p.level
                  return (
                    <li key={p.id} className={on ? 'perk perk--on' : p.planned ? 'perk perk--planned' : 'perk'} title={p.text}>
                      <span className="perk__lvl">{p.level}</span>
                      <span>
                        <b>{p.name}</b>
                        {p.planned ? ' · em breve' : ''}
                        <br />
                        <small>{p.text}</small>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        )
      })}
    </div>
  )
}
