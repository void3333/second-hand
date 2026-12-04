import { describe, expect, it } from 'vitest'
import { DETECT_DEFECT, DETECT_FAKE, inspectItem } from './inspect'
import { createInitialState } from './state'
import type { GameState, StockItem } from './types'

function stateWith(seed: number, flags: Partial<StockItem>): GameState {
  const item: StockItem = {
    uid: 's1',
    defId: 'audio-01',
    paid: 10,
    hasDefect: false,
    isFake: false,
    stolen: false,
    repaired: false,
    repairDaysLeft: 0,
    ...flags,
  }
  return { ...createInitialState(seed), stock: [item] }
}

function rate(flags: Partial<StockItem>, target: string): number {
  let hits = 0
  const n = 2000
  for (let seed = 1; seed <= n; seed++) {
    const r = inspectItem(stateWith(seed, flags), 's1')
    if (r.ok && r.finding === target) hits++
  }
  return hits / n
}

describe('inspectItem', () => {
  it('is deterministic for the same state', () => {
    const s = stateWith(42, { hasDefect: true })
    expect(inspectItem(s, 's1')).toEqual(inspectItem(s, 's1'))
  })

  it('advances the rng state', () => {
    const s = stateWith(42, {})
    const r = inspectItem(s, 's1')
    expect(r.ok && r.rngState).not.toBe(s.rngState)
  })

  it('never flags a clean unit', () => {
    expect(rate({}, 'nothing')).toBe(1)
  })

  it('detects defects only some of the time', () => {
    const r = rate({ hasDefect: true }, 'defect')
    expect(r).toBeGreaterThan(DETECT_DEFECT - 0.05)
    expect(r).toBeLessThan(DETECT_DEFECT + 0.05)
    expect(rate({ hasDefect: true }, 'fake')).toBe(0)
  })

  it('detects fakes only some of the time, fake wins over defect', () => {
    const r = rate({ isFake: true, hasDefect: true }, 'fake')
    expect(r).toBeGreaterThan(DETECT_FAKE - 0.05)
    expect(r).toBeLessThan(DETECT_FAKE + 0.05)
    expect(rate({ isFake: true, hasDefect: true }, 'defect')).toBe(0)
  })

  it('reports an unknown uid', () => {
    expect(inspectItem(stateWith(1, {}), 'nope')).toEqual({ ok: false, error: 'ITEM_NOT_FOUND' })
  })
})
