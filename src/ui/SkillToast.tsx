import { useEffect, useState } from 'react'
import { SKILLS } from '../sim'
import type { SkillId } from '../sim'
import { onGameEvent } from '../store/events'

interface Toast {
  readonly id: number
  readonly name: string
  readonly level: number
  readonly perks: readonly string[]
}

/** Small stack in the corner: "Pechincha subiu para o nível 3" and the perks it unlocked. */
export function SkillToast() {
  const [items, setItems] = useState<readonly Toast[]>([])
  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type !== 'skillup') return
        const id = Date.now() + Math.random()
        const name = SKILLS[e.skill as SkillId]?.name ?? e.skill
        setItems((list) => [...list.slice(-2), { id, name, level: e.level, perks: e.perks }])
        window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 4600)
      }),
    [],
  )
  if (items.length === 0) return null
  return (
    <div className="skilltoasts" role="status">
      {items.map((t) => (
        <div key={t.id} className="skilltoast">
          <b>{t.name} nível {t.level}!</b>
          {t.perks.map((p) => (
            <span key={p}>Nova perícia: {p}</span>
          ))}
        </div>
      ))}
    </div>
  )
}
