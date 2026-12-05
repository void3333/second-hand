import { describe, expect, it } from 'vitest'
import { CAST_WITH_ART } from '../store/castArt.gen'
import { CATEGORIES } from '../sim/types'
import cast from '../data/cast.json'
import { residentRoutine } from './routines'
import { expectCleanText } from './testText'

describe('rotina dos moradores', () => {
  it('gera uma rotina estável por morador ilustrado e pula os que ainda não têm retrato', () => {
    const routines = cast.map(resident => residentRoutine(1999, resident, CAST_WITH_ART))
    expect(routines.filter(Boolean)).toHaveLength(CAST_WITH_ART.size)
    for (const [index, resident] of cast.entries()) {
      if (!CAST_WITH_ART.has(resident.id)) expect(routines[index]).toBeUndefined()
      else expect(routines[index]).toEqual(residentRoutine(1999, resident, CAST_WITH_ART))
    }
  })

  it('varia ao menos 85% em 1.000 sementes e cobre os turnos, dias e categorias', () => {
    const resident = { id: [...CAST_WITH_ART][0], traits: ['metódico'] }
    const routines = Array.from({ length: 1000 }, (_, seed) => residentRoutine(seed, resident, CAST_WITH_ART)!)
    expect(new Set(routines.map(value => JSON.stringify(value))).size).toBeGreaterThanOrEqual(850)
    expect(new Set(routines.map(value => value.phase)).size).toBe(5)
    expect(new Set(routines.map(value => value.weekday)).size).toBe(7)
    expect(new Set(routines.map(value => value.category))).toEqual(new Set(CATEGORIES))
    expect(routines.some(value => value.habit.startsWith('Dobra o recibo'))).toBe(true)
    for (const routine of routines) {
      expect(routine.memoryHooks.map(hook => hook.kind)).toEqual(['bought', 'declined', 'waited', 'talked'])
      for (const line of [routine.habit, ...routine.memoryHooks.map(hook => hook.text)]) expectCleanText(line)
    }
  })
})
