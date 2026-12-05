import { describe, expect, it } from 'vitest'
import { buyItem } from './actions'
import { FIRST_FIND_ASK, FIRST_FIND_PRICE, buyOptionsFor, makeSellerQueue, withFirstFind } from './sellers'
import { createInitialState } from './state'
import type { ItemDef } from './types'
import catalog from '../data/items.json'

const ITEMS = (catalog as unknown as ItemDef[]).filter((i) => i.hasArt)

describe('first find (the first ten minutes need a peak)', () => {
  it.each([1, 2, 3, 42, 999, 123456])('seed %i: the first seller of the game brings a cheap, sound, genuine rare unit', (seed) => {
    const state = createInitialState(seed)
    const queue = makeSellerQueue(state, ITEMS, 4)
    const { offers, rngState } = withFirstFind({ ...state, rngState: queue.rngState }, ITEMS, queue.offers)
    const first = offers[0]
    expect(first).toBeDefined()
    if (!first) return
    expect(first.find).toBe(true)
    expect(first.def.rarity).toBe('rare')
    expect(first.def.basePrice).toBeGreaterThanOrEqual(FIRST_FIND_PRICE.min)
    expect(first.def.basePrice).toBeLessThanOrEqual(FIRST_FIND_PRICE.max)
    expect(first.askingPrice).toBe(Math.round(first.def.basePrice * FIRST_FIND_ASK))
    // Affordable with the starting cash, the rest of the queue is untouched.
    expect(first.askingPrice).toBeLessThan(state.money)
    expect(offers.slice(1)).toEqual(queue.offers.slice(1))
    // Bought at the asking price, it is never defective, fake or stolen.
    const bought = buyItem({ ...state, rngState }, first.def, first.askingPrice, buyOptionsFor(state, first))
    expect(bought.ok).toBe(true)
    if (!bought.ok) return
    const unit = bought.state.stock.at(-1)
    expect(unit?.hasDefect).toBe(false)
    expect(unit?.isFake).toBe(false)
    expect(unit?.stolen).toBe(false)
  })
})
