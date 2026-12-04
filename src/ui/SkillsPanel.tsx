import { useState } from 'react'
import type { SkillId } from '../sim'
import { MAX_SKILL_LEVEL, SKILLS, SKILL_IDS, skillLevel, skillProgress } from '../sim'
import { useGameStore } from '../store/gameStore'

/**
 * Skills tab, without scrolling: a row of four skill chips (level and progress at a glance),
 * and the chosen skill's perks in full underneath. Planned perks are shown as "em breve".
 */
export function SkillsPanel() {
  const game = useGameStore((s) => s.game)
  const [pick, setPick] = useState<SkillId>('haggle')
  const def = SKILLS[pick]
  const level = skillLevel(game, pick)
  const pct = Math.round(skillProgress(game, pick) * 100)
  return (
    <div className="skills">
      <div className="chooser" role="tablist" aria-label="Perícias">
        {SKILL_IDS.map((id) => {
          const lv = skillLevel(game, id)
          return (
            <button key={id} type="button" role="tab" aria-selected={id === pick} className={id === pick ? 'chooser__chip chooser__chip--on' : 'chooser__chip'} onClick={() => setPick(id)}>
              {/* PLACEHOLDER-ART: public/assets/ui/<skill icon>.png */}
              <span className="skill__icon" aria-hidden="true" data-art={SKILLS[id].icon}>
                {SKILLS[id].name[0]}
              </span>
              <span className="chooser__name">{SKILLS[id].name}</span>
              <span className="chooser__sub">nível {lv}</span>
              <span className="chooser__bar" aria-hidden="true">
                <i style={{ width: `${Math.round(skillProgress(game, id) * 100)}%` }} />
              </span>
            </button>
          )
        })}
      </div>
      <section className="skill">
        <p className="skill__head">
          <b>{def.name}</b>
          <span className="skill__lvl">
            nível {level}
            {level >= MAX_SKILL_LEVEL ? ' (máx.)' : ` · ${pct}% para o ${level + 1}`}
          </span>
        </p>
        <ul className="skill__perks">
          {def.perks.map((p) => {
            const on = !p.planned && level >= p.level
            return (
              <li key={p.id} className={on ? 'perk perk--on' : p.planned ? 'perk perk--planned' : 'perk'}>
                <span className="perk__lvl">{on ? '✓' : p.level}</span>
                <span>
                  <b>{p.name}</b>
                  {p.planned ? ' · em breve' : ''} <small>{p.text}</small>
                </span>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
