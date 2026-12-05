import { describe, expect, it } from 'vitest'
import { priceMultiplier } from './events'
import { isFairDay, runEffect, weekdayOf } from './runmods'
import type { RunModifier } from './runmods'
import { repairCostFor } from './skills'
import { createInitialState } from './state'
import { weatherOf } from './weather'
import { rentDue, rentForWeek, traffic } from './world'

const mod = (id: string, key: RunModifier['effects'][number]['key'], value: number): RunModifier => ({ id, name: id, description: id, effects: [{ key, value }] })
const base = () => createInitialState(1)
const withMods = (...m: RunModifier[]) => ({ ...base(), runMods: m })

describe('run modifiers bend the year', () => {
  it('no modifiers = the old rules', () => {
    const s = base()
    expect(rentDue({ ...s, day: 20 })).toBe(rentForWeek(s.premises, 3))
    expect(rentDue({ ...s, day: 3 })).toBe(rentForWeek(s.premises, 1))
    expect(runEffect(s, 'rentPct')).toBe(0)
  })
  it('rent rule and the generous uncle', () => {
    const up = withMods(mod('r', 'rentPct', 18))
    expect(rentDue({ ...up, day: 20 })).toBeGreaterThan(rentForWeek('garage', 3))
    const uncle = withMods(mod('u', 'uncleHelpPct', 25))
    expect(rentDue({ ...uncle, day: 3 })).toBeLessThan(rentForWeek('garage', 1))
  })
  it('traffic, fair day, repairs, demand and rain', () => {
    expect(traffic(withMods(mod('t', 'customerTrafficPct', 18))).buyers).toBeGreaterThan(traffic(base()).buyers)
    // Day 1 is a Wednesday (3); a fair on Wednesdays brings two more sellers.
    expect(weekdayOf(1)).toBe(3)
    const fair = { ...withMods(mod('f', 'fairWeekday', 3)), day: 1 }
    expect(isFairDay(fair)).toBe(true)
    expect(traffic(fair).sellers).toBe(traffic({ ...base(), day: 1 }).sellers + 2)
    expect(repairCostFor(withMods(mod('p', 'repairCostPct', 16)), 100)).toBe(116)
    expect(priceMultiplier(withMods(mod('a', 'audioDemandPct', 22)), 'audio')).toBeCloseTo(1.22)
    expect(priceMultiplier(withMods(mod('v', 'rivalPressurePct', 25)), 'video')).toBeLessThan(1)
    const rainy = (pts: number) => Array.from({ length: 122 }, (_, d) => weatherOf(d + 1, pts)).filter((w) => w === 'rain').length
    expect(rainy(20)).toBeGreaterThan(rainy(0))
    expect(rainy(-15)).toBeLessThan(rainy(0))
  })
})
