import { achievementRules } from './catalog'
import type { AchEvent, AchInput, AchProgress } from './types'

type Counters = AchProgress['counters']

function track(event: AchEvent, previous: Counters): Counters {
  const counters = { ...previous }
  function increment(key: string, cap: number) {
    counters[key] = Math.min(cap, (counters[key] ?? 0) + 1)
  }

  switch (event.type) {
    case 'start':
      delete counters.perfectStreak
      delete counters.lastGradedDay
      break
    case 'dayEnd': {
      const lastDay = counters.lastGradedDay ?? 0
      if (event.day <= lastDay) return previous
      counters.lastGradedDay = event.day
      const streak = event.day === lastDay + 1 ? counters.perfectStreak ?? 0 : 0
      counters.perfectStreak = event.stars === 3 ? Math.min(streak + 1, 3) : 0
      break
    }
    case 'sale':
      if (event.profit > 0) increment('profitableSales', 15)
      if (event.window) increment('windowSales', 10)
      if ((event.combo ?? 0) > 0) increment('comboSales', 5)
      break
    case 'haggle':
      if (event.outcome === 'counter') increment('counteroffers', 10)
      break
    case 'scrap':
      increment('scraps', 10)
      break
    default:
      return previous
  }
  for (const key of new Set([...Object.keys(previous), ...Object.keys(counters)])) {
    if (previous[key] !== counters[key]) return counters
  }
  return previous
}

/** Consumes one public game event and returns new unlocks in catalog order. */
export function checkAchievements(input: AchInput, progress: AchProgress): { progress: AchProgress; unlocked: string[] } {
  const counters = track(input.event, progress.counters)
  const alreadyUnlocked = new Set(progress.unlocked)
  const unlocked: string[] = []
  for (const { achievement, condition } of achievementRules) {
    if (!alreadyUnlocked.has(achievement.id) && condition(input, counters)) unlocked.push(achievement.id)
  }

  if (!unlocked.length && counters === progress.counters) return { progress, unlocked }
  return { progress: { ...progress, counters, unlocked: [...progress.unlocked, ...unlocked] }, unlocked }
}
