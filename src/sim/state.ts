import type { GameState, GameStats } from './types'

export const EMPTY_STATS: GameStats = {
  bought: 0,
  sold: 0,
  profit: 0,
  inspections: 0,
  repairs: 0,
  scavenged: 0,
  stolenSold: 0,
  fakesSold: 0,
  ordersDone: 0,
}

export interface InitialOptions {
  readonly money?: number
  readonly capacity?: number
  readonly reputation?: number
}

export function createInitialState(seed: number, options: InitialOptions = {}): GameState {
  return {
    day: 1,
    money: options.money ?? 500,
    reputation: options.reputation ?? 50,
    capacity: options.capacity ?? 40,
    shelfGrid: 2,
    stock: [],
    rngState: seed >>> 0,
    nextUid: 1,
    premises: 'garage',
    heat: 0,
    upgrades: [],
    event: null,
    stats: EMPTY_STATS,
    goalsDone: [],
    orders: [],
    graceUsed: false,
  }
}
