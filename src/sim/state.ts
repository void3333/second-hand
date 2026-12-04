import type { GameState } from './types'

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
    capacity: options.capacity ?? 6,
    stock: [],
    rngState: seed >>> 0,
    nextUid: 1,
  }
}
