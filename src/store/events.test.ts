import { describe, expect, it } from 'vitest'
import { emit, onGameEvent } from './events'

describe('game events', () => {
  it('delivers to listeners, stops after unsubscribe, and survives a throwing listener', () => {
    const seen: string[] = []
    const off = onGameEvent(() => {
      throw new Error('boom')
    })
    const off2 = onGameEvent((e) => seen.push(e.type))
    emit({ type: 'goal' })
    off2()
    emit({ type: 'goal' })
    off()
    expect(seen).toEqual(['goal'])
  })
})
