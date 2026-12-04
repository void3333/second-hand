import { describe, expect, it } from 'vitest'
import { INTRO } from './intro'
import { useGameStore } from './gameStore'

describe('intro', () => {
  it('has slides with text and a known scene', () => {
    expect(INTRO.length).toBeGreaterThan(2)
    for (const s of INTRO) {
      expect(s.text.length).toBeGreaterThan(10)
      expect(['title-key-art', 'garage-day']).toContain(s.scene)
    }
  })

  it('New game goes to the intro with a fresh game; finishing it starts playing', () => {
    useGameStore.getState().beginIntro()
    expect(useGameStore.getState().screen).toBe('intro')
    expect(useGameStore.getState().game.day).toBe(1)
    useGameStore.getState().finishIntro()
    expect(useGameStore.getState().screen).toBe('playing')
  })
})
