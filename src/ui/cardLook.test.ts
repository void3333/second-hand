import { describe, expect, it } from 'vitest'
import { cardLook, conditionOf } from './cardLook'
import { flavorFor } from './flavor'

const unit = (uid: string, extra: Partial<{ repaired: boolean; paid: number }> = {}) => ({ uid, repaired: false, paid: 50, ...extra })

describe('item card look', () => {
  it('never reveals a hidden defect: only an inspection finding cracks the card', () => {
    for (let i = 0; i < 200; i++) {
      const look = cardLook({ id: 'video-001', rarity: 'common', category: 'video' }, unit(`u${i}`), undefined)
      expect(look.crack).toBe(false)
      expect(look.condition).not.toBe('defeito')
      expect(look.condition).not.toBe('falso')
    }
    expect(cardLook({ id: 'video-001', rarity: 'common', category: 'video' }, unit('u1'), 'defect').crack).toBe(true)
    expect(cardLook({ id: 'video-001', rarity: 'common', category: 'video' }, unit('u1'), 'fake').stamp).toBe('FALSO')
  })

  it('rare pieces shine, legendary is holo, junk gets dirty', () => {
    expect(cardLook({ id: 'a', rarity: 'rare', category: 'audio' }, unit('x'), undefined).foil).toBe(true)
    expect(cardLook({ id: 'a', rarity: 'legendary', category: 'audio' }, unit('x'), undefined).holo).toBe(true)
    expect(cardLook({ id: 'a', rarity: 'legendary', category: 'audio' }, unit('x'), undefined).grime).toBe(0)
    const junk = Array.from({ length: 100 }, (_, i) => cardLook({ id: 'a', rarity: 'common', category: 'audio' }, unit(`j${i}`), undefined))
    expect(junk.some((l) => l.condition === 'lixo' && l.grime >= 2)).toBe(true)
    expect(junk.every((l) => !l.foil)).toBe(true)
  })

  it('is stable for the same unit and varies between items', () => {
    const a = cardLook({ id: 'games-010', rarity: 'uncommon', category: 'games' }, unit('k'), undefined)
    expect(cardLook({ id: 'games-010', rarity: 'uncommon', category: 'games' }, unit('k'), undefined)).toEqual(a)
    const designs = new Set(Array.from({ length: 300 }, (_, i) => {
      const l = cardLook({ id: `audio-${i}`, rarity: 'common', category: 'audio' }, null, undefined)
      return `${l.pattern}|${l.hue}|${l.ornament}`
    }))
    expect(designs.size).toBeGreaterThan(150)
  })

  it('repaired beats a past defect finding; found items (paid 0) wear more', () => {
    expect(conditionOf({ rarity: 'rare' }, unit('r', { repaired: true }), 'defect')).toBe('reparado')
    const found = Array.from({ length: 300 }, (_, i) => conditionOf({ rarity: 'common' }, unit(`f${i}`, { paid: 0 }), undefined)).filter((c) => c === 'lixo').length
    const bought = Array.from({ length: 300 }, (_, i) => conditionOf({ rarity: 'common' }, unit(`f${i}`), undefined)).filter((c) => c === 'lixo').length
    expect(found).toBeGreaterThan(bought)
  })

  it('flavor always returns a line', () => {
    for (const c of ['lixo', 'usado', 'bom', 'impecavel', 'defeito', 'falso', 'reparado'] as const) {
      expect(flavorFor('toys-003', 'u', 'toys', 'epic', c).length).toBeGreaterThan(5)
    }
  })
})
