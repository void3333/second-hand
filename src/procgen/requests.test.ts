import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '../sim/types'
import { customerRequest } from './requests'
import { expectCleanText } from './testText'

describe('pedidos de clientes', () => {
  it('repete a mesma semente e gera motivos e vozes distintas em pelo menos 65% de 1.000 sementes', () => {
    const ctx = { day: 20, reputation: 25 }
    const generate = () => Array.from({ length: 1000 }, (_, seed) => customerRequest(seed, ctx))
    const requests = generate()
    expect(requests).toEqual(generate())
    expect(new Set(requests.map(request => request.text)).size).toBeGreaterThanOrEqual(650)
    expect(new Set(requests.map(request => request.wants.category))).toEqual(new Set(CATEGORIES))
    expect(new Set(requests.map(request => request.mood)).size).toBe(4)
    expect(requests.some(request => request.wants.rarityMin === 'rare')).toBe(true)
    for (const request of requests) {
      expectCleanText(request.text)
      expect(request.wants.maxPrice).toBeGreaterThan(0)
      expect(request.deadlineDays).toBeGreaterThanOrEqual(1)
      expect(request.tipPct).toBeGreaterThan(0)
      if (request.mood === 'hurried') expect(request.deadlineDays).toBeLessThanOrEqual(3)
    }
  })

  it('mantém a categoria solicitada e evita exigência de raridade no começo', () => {
    for (const category of CATEGORIES) {
      const request = customerRequest(8, { day: 1, reputation: 0, category })
      expect(request.wants.category).toBe(category)
      expect(request.wants.rarityMin).toBeUndefined()
    }
  })
})
