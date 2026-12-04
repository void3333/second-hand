import { describe, expect, it } from 'vitest'
import { createInitialState } from './state'
import { MAX_SKILL_LEVEL, SKILLS, XP_FOR_LEVEL, addSkillXp, hasPerk, levelFromXp, maxRoundsFor, moodFuzzFor, repairCostFor, repairDaysFor, skillLevel, skillProgress } from './skills'

const base = createInitialState(1)

describe('skills', () => {
  it('levels follow the xp table and cap at the top', () => {
    expect(levelFromXp(0)).toBe(1)
    expect(levelFromXp(29)).toBe(1)
    expect(levelFromXp(30)).toBe(2)
    expect(levelFromXp(99999)).toBe(MAX_SKILL_LEVEL)
    expect(XP_FOR_LEVEL.every((v, i) => i === 0 || v > XP_FOR_LEVEL[i - 1]!)).toBe(true)
  })

  it('adding xp raises the level and reports unlocked live perks', () => {
    const a = addSkillXp(base, 'haggle', 30)
    expect(skillLevel(a.state, 'haggle')).toBe(2)
    expect(a.leveledTo).toBe(2)
    expect(a.unlocked.map((p) => p.id)).toEqual(['haggle-read'])
    const b = addSkillXp(a.state, 'haggle', 1)
    expect(b.leveledTo).toBeNull()
  })

  it('planned perks never count as unlocked', () => {
    const a = addSkillXp(base, 'appraisal', 99999)
    expect(a.unlocked).toEqual([])
    expect(hasPerk(a.state, 'appraisal-eye')).toBe(false)
  })

  it('ignores zero or negative xp', () => {
    expect(addSkillXp(base, 'repair', 0).state).toBe(base)
    expect(addSkillXp(base, 'repair', -5).state).toBe(base)
  })

  it('progress is 0..1 inside a level and 1 at the top', () => {
    expect(skillProgress(base, 'haggle')).toBe(0)
    expect(skillProgress(addSkillXp(base, 'haggle', 15).state, 'haggle')).toBeCloseTo(0.5)
    expect(skillProgress(addSkillXp(base, 'haggle', 99999).state, 'haggle')).toBe(1)
  })

  it('live perks change the numbers', () => {
    const low = base
    const high = addSkillXp(addSkillXp(addSkillXp(base, 'haggle', 600).state, 'repair', 600).state, 'scavenge', 0).state
    expect(moodFuzzFor(low)).toBeGreaterThan(moodFuzzFor(high))
    expect(maxRoundsFor(high, 3)).toBe(4)
    expect(maxRoundsFor(low, 3)).toBe(3)
    expect(repairCostFor(high, 100)).toBe(85)
    expect(repairDaysFor(high, 3)).toBe(2)
    expect(repairDaysFor(high, 1)).toBe(1)
    expect(repairCostFor(low, 100)).toBe(100)
  })

  it('every skill has perks at valid levels', () => {
    for (const s of Object.values(SKILLS)) for (const p of s.perks) expect(p.level).toBeLessThanOrEqual(MAX_SKILL_LEVEL)
  })
})
